import { MAX_ERROR_BODY_SIZE as MAX_ERROR_BODY_LIMIT } from '../utils/limits.js';
import { StorageKeys } from '../utils/storage/types.js';
import { DEFAULT_SETTINGS } from '../utils/storage/defaults.js';
import { buildDailyNotePath, composeDailyNotePath, resolveDailyNoteFilename } from '../utils/dailyNotePathBuilder.js';
import { NoteSectionEditor } from './noteSectionEditor.js';
import { Mutex } from '../utils/Mutex.js';
import { LogType } from '../utils/logger/types.js';
import { addLog } from '../utils/logger/core.js';
import { errorMessage, toError } from '../utils/errorUtils.js';
import { CONNECTION_TEST_CACHE_MODE, noRedirectInit, fetchWithTimeout } from '../utils/fetch.js';
import {
    isRetryableNetworkError,
    isRetryableStatus,
    waitForRetry,
    type SleepFn
} from '../utils/retryPredicate.js';
import { backoffDelayMs } from '../utils/backoff.js';
import {
    validateObsidianProtocol,
    validateObsidianHost,
    isIpv6Address,
    validateObsidianPort,
    readBodyWithTimeout,
    handleObsidianError,
    type ObsidianProtocol,
} from '../utils/obsidianConfigValidator.js';
import { buildObsidianConfig, type ObsidianConfig, type ObsidianConfigOverride } from '../utils/obsidianConfigBuilder.js';
import { describeHttpFailure } from '../utils/httpFailureMessages.js';
import {
    createFailure,
    failureFromHttpStatus,
    resolveFailure,
    shouldRetryHttpResponse,
    tagFailure,
    withFailure,
    FailureKind,
    type FailureKindValue,
    type FailureMetadata
} from '../utils/failureTaxonomy.js';
import { readBodyCapped } from '../utils/readBodyCapped.js';
import { isEncryptionLockedError } from '../utils/storage/encryptionLockedError.js';
import { truncateForLog } from '../utils/logTruncate.js';
import { detectStrongEtag, withIfMatch } from '../utils/obsidianConditionalWrite.js';

/**
 * Problem #1: Fetchタイムアウト設定
 */
const FETCH_TIMEOUT_MS = 15000; // 15秒

/**
 * SSOT-derived transient 5xx for GET (`failureTaxonomy.shouldRetryHttpResponse`).
 * The full 500-599 range is the definition source; the connection check below
 * intentionally narrows it to the legacy 4-code subset to keep behavior unchanged.
 */
const SSOT_RETRYABLE_5XX_FOR_GET: readonly number[] = Array.from(
    { length: 100 },
    (_, index) => 500 + index
).filter((status) => shouldRetryHttpResponse(status, 'GET'));

/**
 * Legacy connection-check subset. 501/505-599 stay terminal on purpose:
 * widening to the full SSOT range would change retry behavior, so it is out of
 * scope. Expand this subset only with a behavior-change PBI.
 */
const CONNECTION_CHECK_RETRYABLE_SUBSET: readonly number[] = [500, 502, 503, 504];

export const OBSIDIAN_CONNECTION_RETRY_POLICY = {
    initialDelayMs: 500,
    maxAttempts: 3,
    backoffMultiplier: 2,
    retryableStatusCodes: SSOT_RETRYABLE_5XX_FOR_GET.filter((status) =>
        (CONNECTION_CHECK_RETRYABLE_SUBSET as readonly number[]).includes(status)
    )
} as const;

/**
 * Problem #6: Mutexキューサイズ制限とタイムアウト設定
 */
const MAX_QUEUE_SIZE = 50;
const MUTEX_TIMEOUT_MS = 30000; // 30秒

/**
 * Obsidian Local REST API エンドポイントの一元管理。
 * パス文字列をここに集約することで、API仕様変更時の修正箇所を1箇所に限定する。
 * 詳細は dev-docs/API_ENDPOINTS.md を参照。
 */
const ENDPOINTS = {
    /** ヘルスチェック / 接続確認用のルートエンドポイント */
    root: (baseUrl: string): string => `${baseUrl}/`,
    /** デイリーノートの読み取り・書き込み対象パス。notePath は解決済み
     *  (フォルダ置換 + ファイル名テンプレート解決 + .md 付与済み) の
     *  vault ルート相対パス。拡張子の付与知識は
     *  resolveDailyNoteFilename (dailyNotePathBuilder.ts) のみが持つ。 */
    dailyNote: (baseUrl: string, notePath: string): string => `${baseUrl}/vault/${notePath}`,
} as const;

/**
 * Module singleton by policy, not by accident: an in-memory write mutex holds
 * no durable state, so one shared instance per SW lifetime is sufficient, and
 * MV3 restart (which drops all module state) needs no migration handling.
 * See dev-docs/ADR/2026-09-17-module-singleton-policy.md.
 */
const globalWriteMutex = new Mutex({
    maxQueueSize: MAX_QUEUE_SIZE,
    timeoutMs: MUTEX_TIMEOUT_MS
});

export interface ObsidianConnectionResult {
    success: boolean;
    message: string;
    /**
     * Structured reason, present only on failures. Consumers branch on `kind`;
     * they must never branch on `message`, because this boundary rewrites every
     * transport error into a sanitized sentence before returning it. A message
     * substring test can therefore only ever match a raw browser error string
     * that never reaches the Dashboard (PBI 2026-09-26-09).
     */
    failure?: FailureMetadata;
}

export interface ObsidianClientOptions {
    mutex?: Mutex;
    sleep?: SleepFn;
    /**
     * Config source seam. Defaults to the current global read so production
     * behavior is unchanged; tests and future callers inject a replacement.
     */
    configReader?: (override?: ObsidianConfigOverride) => Promise<ObsidianConfig>;
}

/**
 * Metadata for a connection-test failure. A kind the transport already tagged
 * wins; otherwise the caller's own branch decision (derived from the error
 * *name*, the only structural signal a browser fetch failure carries) is used.
 */
function connectionTestFailure(cause: unknown, kind: FailureKindValue): FailureMetadata {
    return resolveFailure(cause) ?? createFailure(kind, { cause });
}

/**
 * The one place where a connection-test error becomes a message/kind pair, so a
 * new failure pattern is recognized the same way on every testConnection path.
 */
function classifyConnectionFailure(
    e: unknown,
    opts: { errorName: string; transport: boolean; fallbackKind?: FailureKindValue }
): ObsidianConnectionResult {
    const msg = errorMessage(e);
    const configuration = (message: string): ObsidianConnectionResult => withFailure(
        { success: false, message },
        connectionTestFailure(e, FailureKind.CONFIGURATION)
    );

    if (isEncryptionLockedError(e)) {
        return configuration(msg);
    }
    if (opts.transport) {
        if (opts.errorName === 'AbortError' || msg.includes('timed out')) {
            return withFailure(
                { success: false, message: 'Connection timeout. Is Obsidian running?' },
                connectionTestFailure(e, FailureKind.TIMEOUT)
            );
        }
        if (msg.includes('Failed to fetch') || opts.errorName === 'TypeError') {
            return withFailure(
                { success: false, message: 'Cannot connect. Check if Obsidian is running and Local REST API is enabled.' },
                connectionTestFailure(e, FailureKind.NETWORK)
            );
        }
    }
    if (msg.includes('API key is missing')) {
        return configuration('API key is missing. Please enter your Obsidian API key.');
    }
    // No kind is claimed on purpose: an unrecognized error is evidence of no
    // specific cause, and the UI must not offer a targeted remedy (a
    // certificate walkthrough) for it. A caller that has no transport branches
    // to try still tags the build failure as a configuration problem.
    return opts.fallbackKind
        ? withFailure({ success: false, message: msg }, connectionTestFailure(e, opts.fallbackKind))
        : { success: false, message: `Connection error: ${msg}` };
}

export class ObsidianClient {
    private mutex: Mutex;
    private sleep: SleepFn;
    private configReader: (override?: ObsidianConfigOverride) => Promise<ObsidianConfig>;

    /**
     * コンストラクタ
     * @param {Object} options - オプション設定
     * @param {Mutex} options.mutex - カスタムMutexインスタンス（テスト用途）
     * @param {SleepFn} options.sleep - リトライ待機を差し替える関数（テスト用途）
     * @param {Function} options.configReader - config source seam (defaults to the current global read)
     */
    constructor(options: ObsidianClientOptions = {}) {
        this.mutex = options.mutex || globalWriteMutex;
        this.sleep = options.sleep ?? ((ms) => waitForRetry(ms));
        this.configReader = options.configReader ?? ((override) => buildObsidianConfig(override));
    }

    /**
     * 設定オブジェクトを取得する
     */
    async getConfig(): Promise<ObsidianConfig> {
        return this.configReader();
    }

    /**
     * プロトコルの検証
     * @param {string|undefined|null} protocol - Obsidian Local REST API のプロトコル
     * @returns {'http'|'https'} 有効なプロトコル
     * @throws {Error} プロトコルが無効な場合
     */
    validateProtocol(protocol: string | undefined | null): ObsidianProtocol {
        return validateObsidianProtocol(protocol);
    }

    /**
     * ホスト名の検証
     * @param {string|undefined|null} host - Obsidian Local REST API のホスト
     * @returns {string} 有効なホスト名
     */
    validateHost(host: string | undefined | null): string {
        return validateObsidianHost(host);
    }

    /**
     * コロンを含み、16進数・コロン・ドット（IPv4埋め込み）のみで構成される
     * 文字列をIPv6アドレスとして判定する
     * @param {string} host - 判定対象の文字列
     * @returns {boolean} IPv6アドレスの場合true
     */
    isIpv6Address(host: string): boolean {
        return isIpv6Address(host);
    }

    /**
     * ポート番号の検証
     * @param {string|number|undefined} port - ポート番号
     * @returns {string} 有効なポート番号（文字列）
     * @throws {Error} ポート番号が無効な場合
     */
    validatePort(port: string | number | undefined | null): string {
        return validateObsidianPort(port);
    }

    async appendToDailyNote(
        content: string,
        traceId: string = '',
        options: { dedupe?: boolean } = {}
    ): Promise<void> {
        // ロックを取得して競合を回避
        await this.mutex.acquire();

        try {
            const { baseUrl, headers, settings } = await this.getConfig();

            // Settings型は StorageKeys でアクセス可能
            const dailyPathRaw = settings[StorageKeys.OBSIDIAN_DAILY_PATH]
                ?? (DEFAULT_SETTINGS[StorageKeys.OBSIDIAN_DAILY_PATH] as string);
            // ファイル名テンプレート (PBI 2026-12-03-02): 未設定 (空) なら
            // resolveDailyNoteFilename が従来どおり YYYY-MM-DD.md を返すため、
            // 既存設定からの生成 URL は 1 バイトも変わらない。
            const filenameRaw = settings[StorageKeys.OBSIDIAN_DAILY_FILENAME]
                ?? (DEFAULT_SETTINGS[StorageKeys.OBSIDIAN_DAILY_FILENAME] as string);
            // folder と filename は同一の Date インスタンスで解決する
            // (レビュー指摘 1): 個別に new Date() すると真夜前の呼び出しで
            // 日付が分離し、folder と filename が別日になり得る。
            const now = new Date();
            const folder = buildDailyNotePath(dailyPathRaw, now);
            const filename = resolveDailyNoteFilename(filenameRaw, now);
            const notePath = composeDailyNotePath(folder, filename);
            const targetUrl = ENDPOINTS.dailyNote(baseUrl, notePath);

            try {
                let etag: string | null = null;
                const existingContent = await this._fetchExistingContent(targetUrl, headers, traceId, (detected) => {
                    etag = detected;
                });
                const newContent = NoteSectionEditor.insertIntoSection(
                    existingContent,
                    NoteSectionEditor.DEFAULT_SECTION_HEADER,
                    content,
                    options
                );

                await this._writeContent(targetUrl, withIfMatch(headers, etag), newContent, traceId);
            } catch (error: unknown) {
                throw this._handleError(toError(error), targetUrl, traceId);
            }
        } finally {
            // 確実にロックを解放
            this.mutex.release();
        }
    }

    async _fetchExistingContent(
        url: string,
        headers: HeadersInit,
        traceId: string = '',
        onEtag?: (etag: string | null) => void
    ): Promise<string> {
        // Obsidian Local REST はloopback正規用途のため blockLocalhost: false を明示
        // (fetchWithTimeout 既定trueの例外。SSRF面は設定値の事前検証が担う)
        const response = await fetchWithTimeout(url, noRedirectInit({
            method: 'GET',
            headers,
            blockLocalhost: false
        }), FETCH_TIMEOUT_MS);

        if (response.redirected) {
            // `redirect: 'error'` already aborts a 30x before this point, so this
            // is defence in depth: a response the platform marked as redirected is
            // never adopted as note content.
            throw tagFailure(
                new Error('Error: Failed to read daily note. Please check your Obsidian connection.'),
                createFailure(FailureKind.NETWORK)
            );
        }

        if (response.ok) {
            // Detected per response, never assumed from a version: a server that
            // omits (or only weakly issues) the ETag keeps the unconditional PUT.
            onEtag?.(detectStrongEtag(response.headers));
            return await this._readBodyWithTimeout(response);
        } else if (response.status === 404) {
            return '';
        } else {
            const errorText = await this._readBodyWithTimeout(response);
            addLog(LogType.ERROR, `Failed to read daily note: ${response.status} ${truncateForLog(errorText)}`, { traceId });
            // 表示文言は status を出さない。kind / status / method だけを構造化する。
            throw tagFailure(
                new Error('Error: Failed to read daily note. Please check your Obsidian connection.'),
                failureFromHttpStatus(response.status, 'GET')
            );
        }
    }

    /**
     * レスポンスボディをタイムアウト付きで読み込む
     * @param {Response} response - fetchレスポンス
     * @returns {Promise<string>} レスポンスボディ
     * @throws {Error} ボディ読み込みがタイムアウトした場合（name='AbortError'）
     */
    async _readBodyWithTimeout(response: Response): Promise<string> {
        return readBodyWithTimeout(response);
    }

    async _writeContent(url: string, headers: HeadersInit, content: string, traceId: string = ''): Promise<void> {
        // Obsidian Local REST はloopback正規用途のため blockLocalhost: false を明示
        const response = await fetchWithTimeout(url, noRedirectInit({
            method: 'PUT',
            headers,
            body: content,
            blockLocalhost: false
        }), FETCH_TIMEOUT_MS);

        if (response.redirected) {
            // Same defence in depth as the read path: a redirected response is
            // never accepted as a successful write.
            throw tagFailure(
                new Error('Error: Failed to write to daily note. Please check your Obsidian connection.'),
                createFailure(FailureKind.NETWORK)
            );
        }

        if (!response.ok) {
            // Cap the error body on actual bytes; Content-Length is not trusted.
            const MAX_ERROR_BODY_SIZE = MAX_ERROR_BODY_LIMIT; // 1MB (PBI 2026-09-11-08: value lives in limits.ts)
            // 401/403 -> auth, 429 -> rate_limit, 5xx -> http。
            // 5xx の PUT は同一 request 内で再送しない（canResendSameRequest）。
            const failure = failureFromHttpStatus(response.status, 'PUT');
            let errorText: string;
            try {
                errorText = await readBodyCapped(response, MAX_ERROR_BODY_SIZE);
            } catch {
                addLog(LogType.ERROR, `Obsidian API Error: ${response.status} (response body too large or unreadable)`, { traceId });
                throw tagFailure(new Error('Error: Failed to write to daily note. Please check your Obsidian connection.'), failure);
            }
            addLog(LogType.ERROR, `Obsidian API Error: ${response.status} ${truncateForLog(errorText)}`, { traceId });
            throw tagFailure(new Error('Error: Failed to write to daily note. Please check your Obsidian connection.'), failure);
        }
    }

    _handleError(error: Error, targetUrl: string, traceId: string = ''): Error {
        return handleObsidianError(error, targetUrl, traceId);
    }

    /**
     * グローバルMutexへのアクセス（テスト用）
     */
    get _globalWriteMutex(): Mutex {
        return globalWriteMutex;
    }

    private async _fetchConnectionResponse(baseUrl: string, headers: HeadersInit): Promise<Response> {
        const {
            initialDelayMs,
            maxAttempts,
            backoffMultiplier,
            retryableStatusCodes
        } = OBSIDIAN_CONNECTION_RETRY_POLICY;
        // `noRedirectInit` keeps the redirect policy un-overridable here: the
        // wide `RequestInit` annotation this used to carry was the one spot where
        // a trailing `redirect:` would have compiled silently (PBI 2026-10-19-05).
        // Obsidian Local REST はloopback正規用途のため blockLocalhost: false を明示。
        const requestOptions: RequestInit = noRedirectInit({
            method: 'GET',
            headers,
            cache: CONNECTION_TEST_CACHE_MODE,
            blockLocalhost: false
        });

        for (let attempt = 0; attempt < maxAttempts; attempt++) {
            try {
                const response = await fetchWithTimeout(
                    ENDPOINTS.root(baseUrl),
                    requestOptions,
                    FETCH_TIMEOUT_MS
                );
                if (
                    response.ok ||
                    !isRetryableStatus(response.status, retryableStatusCodes) ||
                    attempt === maxAttempts - 1
                ) {
                    return response;
                }
            } catch (error: unknown) {
                if (!isRetryableNetworkError(error) || attempt === maxAttempts - 1) {
                    throw error;
                }
            }

            await this.sleep(backoffDelayMs(attempt, { baseMs: initialDelayMs, multiplier: backoffMultiplier }));
        }

        throw new Error('Connection test retry attempts exhausted');
    }

    async testConnection(override?: { protocol?: string; port?: string | number; apiKey?: string; host?: string }): Promise<ObsidianConnectionResult> {
        try {
            let baseUrl: string;
            let headers: HeadersInit;
            if (override) {
                try {
                    const config = await this.configReader(override);
                    baseUrl = config.baseUrl;
                    headers = config.headers;
                } catch (e: unknown) {
                    // The reader performs no I/O, so this path has no
                    // transport failure to recognize.
                    return classifyConnectionFailure(e, {
                        errorName: e instanceof Error ? e.name : 'Error',
                        transport: false,
                        fallbackKind: FailureKind.CONFIGURATION,
                    });
                }
            } else {
                ({ baseUrl, headers } = await this.getConfig());
            }
            addLog(LogType.DEBUG, `Testing Obsidian connection to: ${baseUrl}`);

            const response = await this._fetchConnectionResponse(baseUrl, headers);

            if (response.redirected) {
                // PBI 2026-10-19-04: defence in depth, symmetric with the read
                // (`_fetchExistingContent`) and write (`_writeContent`) guards.
                // `redirect: 'error'` already aborts a 30x before this point; if a
                // response still arrives marked as redirected it did not come from
                // the configured endpoint, so it is never adopted as success.
                const redirectedMsg = 'Connection failed: response was redirected away from the configured endpoint';
                addLog(LogType.ERROR, `Connection test failed: ${redirectedMsg}`);
                return { success: false, message: redirectedMsg };
            }

            if (response.ok) {
                return { success: true, message: 'Success! Connected to Obsidian. Settings Saved.' };
            } else {
                const errorMsg = `HTTP ${response.status}: ${response.statusText}`;
                addLog(LogType.ERROR, `Connection test failed: ${errorMsg}`);

                // 具体的なHTTPステータスコードに基づくエラーメッセージ
                // 401/403/404 は同一 SSOT 文言のため一本化（分岐が必要になったら再分割する）。
                // Shared-knowledge check: 401/403/404 delegate to describeHttpFailure.
                // Wider delegation (mapHttpConnectionFailure, generic preset) would
                // rewrite the remaining sentences, so it stays local to keep
                // production behavior unchanged.
                if ([401, 403, 404].includes(response.status)) {
                    return { success: false, message: describeHttpFailure(response.status, 'Obsidian') };
                } else {
                    return { success: false, message: `Connection failed: ${errorMsg}` };
                }
            }
        } catch (e: unknown) {
            const msg = errorMessage(e);
            addLog(LogType.ERROR, `Connection test failed: ${msg}`);

            return classifyConnectionFailure(e, {
                errorName: e instanceof Error ? e.name : 'Error',
                transport: true,
            });
        }
    }
}
