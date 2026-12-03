/**
 * piiSanitizer.ts
 * 正規表現による個人情報（PII）の検出とマスキング
 * ReDoS対策: 入力サイズ制限とタイムアウト機能を実装
 * パフォーマンス改善: 1回のスキャンで全パターンを検出
 */

import { MAX_PII_INPUT_SIZE, MAX_PII_OUTPUT_SIZE } from './limits.js';
import { validateLuhn } from './luhn.js';
import { toError } from './errorUtils.js';
import type { MaskedItem } from '../messaging/types.js';
import { pickDefined } from './objectUtils.js';

// 定数設定
export const MAX_INPUT_SIZE = MAX_PII_INPUT_SIZE; // 64KB (65,536 characters)
// Exported so the WASM-first hybrid (piiSanitizeHybrid.ts) can reproduce
// sanitizeRegex's skipSizeLimit error semantics without re-running the scan.
export const MAX_SKIP_SIZE = 512 * 1024; // 512KB - maximum size even with skipSizeLimit
export const MAX_OUTPUT_SIZE = MAX_PII_OUTPUT_SIZE; // 128KB (入力の2倍を許容)
const DEFAULT_TIMEOUT = 5000; // 5秒
const MAX_MATCH_COUNT = 1000; // マッチ件数制限（ReDoS対策）
const TIMEOUT_CHECK_INTERVAL = 5; // タイムアウトチェック間隔（5マッチごと）

// 重なり付きチャンク走査の定数。
// 全チャンクは原文の slice であり置換文字を挿入しないため、検出位置は
// チャンク先頭オフセットの加算で原文位置に1対1で写像できる。
// OVERLAP=200 の根拠: 実体長200字未満のPIIは必ずいずれかのチャンクに
// 完全包含される（bounded パターンの最長はFR/IT IBAN系の23字、emailは
// 200字までカバー。emailの理論最大254字のうち200字超の極端例は残存
// リスクとして受容する）。200字超の bounded パターンを追加する際は
// OVERLAP を同時に見直すこと。
const SCAN_CHUNK_SIZE = 400;
const SCAN_CHUNK_OVERLAP = 200;

interface PiiPattern {
    type: string;
    pattern: RegExp;
}

const PII_PATTERNS: PiiPattern[] = [
    // メールアドレス（最も具体的）
    {
        type: 'email',
        pattern: /[a-zA-Z0-9._%+-]+@[a-zA-Z0-9.-]+\.[a-zA-Z]{2,}/
    },
    // クレジットカード: 16桁または15桁のカード番号（Luhn検証あるので先に検出）
    // 区切り文字を必須にして、数値列との誤検知を抑制
    {
        type: 'creditCard',
        pattern: /\b\d{4}(?:[-\s]\d{4}){3}\b/ // 16桁（4-4-4-4、区切りあり）
    },
    {
        type: 'creditCard',
        pattern: /\b\d{16}\b/ // 16桁（連続、Luhn検証で偽陽性抑制）
    },
    {
        type: 'creditCard',
        pattern: /\b\d{4}[-\s]\d{6}[-\s]\d{5}\b/ // 15桁（区切り2つ）
    },
    // マイナンバー: 12桁（4桁-4桁-4桁、区切り必須）- 連続12桁はdriverLicenseに委譲
    {
        type: 'myNumber',
        pattern: /\b\d{4}[-\s]\d{4}[-\s]\d{4}\b/
    },
    // 電話番号: 0 + 1-4桁 + 1-4桁 + 4桁
    {
        type: 'phoneJp',
        pattern: /\b0\d{1,4}[-\s]?\d{1,4}[-\s]?\d{4}\b/
    },
    // 銀行口座: 7桁数字（注: 7桁のみ。driverLicenseの12桁と重複しない）
    {
        type: 'bankAccount',
        pattern: /\b\d{7}\b/
    },
    // 運転免許番号（日本）: 連続12桁（myNumberはハイフン区切り必須なので衝突しない）
    {
        type: 'driverLicense',
        pattern: /\b\d{12}\b/
    },
    // パスポート番号（日本）: 2文字 + 7桁
    {
        type: 'jpPassport',
        pattern: /\b[A-Z]{2}\d{7}\b/
    },
    // IPv4アドレス（プライベートレンジのみ: 10.x.x.x / 172.16-31.x.x / 192.168.x.x）
    // プレフィックス長が異なるため3パターンに分割しバックトラッキングを排除
    {
        type: 'ipv4',
        pattern: /\b(?:10\.(?:25[0-5]|2[0-4]\d|[01]?\d\d?)\.(?:25[0-5]|2[0-4]\d|[01]?\d\d?)\.(?:25[0-5]|2[0-4]\d|[01]?\d\d?)|172\.(?:1[6-9]|2\d|3[01])\.(?:25[0-5]|2[0-4]\d|[01]?\d\d?)\.(?:25[0-5]|2[0-4]\d|[01]?\d\d?)|192\.168\.(?:25[0-5]|2[0-4]\d|[01]?\d\d?)\.(?:25[0-5]|2[0-4]\d|[01]?\d\d?))\b/
    },
    // IPv6アドレス（簡易版）
    {
        type: 'ipv6',
        pattern: /\b(?:[0-9a-fA-F]{1,4}:){7}[0-9a-fA-F]{1,4}\b/
    },
    // US Social Security Number (SSN): 9桁（3-2-4形式）
    {
        type: 'ssn',
        pattern: /\b\d{3}-\d{2}-\d{4}\b/
    },
    // US phone number: (XXX) XXX-XXXX or +1-XXX-XXX-XXXX
    // 桁グループ間の区切りを必須にして、11桁数字列との誤検知を抑制
    {
        type: 'phoneUs',
        pattern: /(?:\+?1[-.\s])?\(?\d{3}\)?[-.\s]\d{3}[-.\s]\d{4}\b/
    },
    // Chinese phone number: +86 or 1[3-9]XXXXXXXXX
    {
        type: 'phoneCn',
        pattern: /(?:\+?86[-.\s]?)?1[3-9]\d{9}\b/
    },
    // Chinese ID number: 18 digits (last may be X)
    {
        type: 'idCn',
        pattern: /\b\d{17}[\dXx]\b/
    },
    // Korean Resident Registration Number: 6-7 digits (YYMMDD-NGNNNN)
    {
        type: 'rrnKr',
        pattern: /\b\d{6}[-.\s]?[1-4]\d{6}\b/
    },
    // Korean phone number: +82 or 01X-XXXX-XXXX
    {
        type: 'phoneKr',
        pattern: /(?:\+?82[-.\s]?)?0?\d{1,2}[-.\s]?\d{3,4}[-.\s]?\d{4}\b/
    },
    // EU IBAN (major countries: DE, FR, IT, ES, NL)
    {
        type: 'iban',
        pattern: /\b(?:DE\d{20}|FR\d{2}[A-Z0-9]{23}|IT\d{2}[A-Z0-9]{23}|ES\d{2}[A-Z0-9]{20}|NL\d{2}[A-Z0-9]{14})\b/
    },
    // German tax ID (Steuerliche Identifikationsnummer): 11 digits, first non-zero
    {
        type: 'deTaxId',
        pattern: /\b[1-9]\d{10}\b/
    },
    // French INSEE number: 15 digits
    {
        type: 'frInsee',
        pattern: /\b\d{15}\b/
    },
    // Italian Codice Fiscale: 16 chars (LLL LLN NN NNN N)
    {
        type: 'itCodiceFiscale',
        pattern: /\b[A-Z]{6}\d{2}[A-Z]\d{2}[A-Z]\d{3}[A-Z]\b/
    },
    // Spanish DNI: 8 digits + 1 letter
    {
        type: 'esDni',
        pattern: /\b\d{8}[A-Z]\b/
    },
    // Spanish NIE: X/Y/Z + 7 digits + 1 letter
    {
        type: 'esNie',
        pattern: /\b[XYZ]\d{7}[A-Z]\b/
    }
];

// 【パフォーマンス改善】: 全パターンを1つの正規表現に統合して1パスでスキャン
// PII_PATTERNS は静的なため、統合正規表現はモジュールスコープで1度だけ構築する。
// sanitizeRegex は全ログ書き込みと content パスのホットパスであり、
// detectPii の毎呼び出しでの再構築コストを排除する。
// 同じタイプのパターンを統合して名前付きグループの重複を避ける
const typeGroups: string[] = [];
const seenTypes = new Set<string>();
for (const { type } of PII_PATTERNS) {
    if (seenTypes.has(type)) continue;
    seenTypes.add(type);
    const patternsForType = PII_PATTERNS
        .filter(p => p.type === type)
        .map(p => `(?:${p.pattern.source})`);
    typeGroups.push(`(?<${type}>${patternsForType.join('|')})`);
}
const COMBINED_SOURCE = typeGroups.join('|');

// g フラグ付き統合正規表現（チャンク走査用）。
// 【lastIndex 状態管理】モジュールスコープの1インスタンスを全呼び出しで
// 使い回すため、detectPii はチャンク先頭で必ず lastIndex = 0 にリセット
// すること。exec が null を返すと lastIndex は自動で 0 に戻るが、例外で
// ループを中断した場合に備えた明示的リセットが使い回し安全の要である。
const COMBINED_REGEX = new RegExp(COMBINED_SOURCE, 'g');

// y（sticky）フラグ付きプローブ正規表現（原文上の真のマッチ長確定用）。
// 【lastIndex 状態管理】sticky のため exec 結果は毎回明示的に設定する
// lastIndex のみで決まり、前回呼び出しの状態に依存しない。detectPii が
// 各 exec の直前に lastIndex を設定することで使い回しが安全になる。
const PROBE_REGEX = new RegExp(`(?:${COMBINED_SOURCE})`, 'y');

/**
 * 入力サイズを検証する
 * @param {string} text - 検証対象のテキスト
 * @returns {object} { valid: boolean, error?: string }
 */
function validateInputSize(text: string): { valid: boolean; error?: string } {
    if (!text || typeof text !== 'string') {
        return { valid: true }; // null/undefinedは後で処理
    }

    if (text.length > MAX_INPUT_SIZE) {
        return {
            valid: false,
            error: `Input size exceeds maximum limit of ${MAX_INPUT_SIZE} characters (actual: ${text.length})`
        };
    }

    return { valid: true };
}

export interface SanitizeOptions {
    timeout?: number;
    skipSizeLimit?: boolean;
    includeIndices?: boolean;
}

export interface SanitizeResult {
    text: string;
    maskedItems: MaskedItem[];
    error?: string;
}

interface Replacement {
    index: number;
    length: number;
    mask: string;
    type: string;
    original: string;
}

interface Range {
    start: number;
    end: number;
}

/**
 * validate responsibility: guard the input before any scan runs.
 * Returns the rejection result for empty/oversized input, or null when the
 * scan may proceed. Error wording and skipSizeLimit semantics are pinned:
 * the WASM-first hybrid (piiSanitizeHybrid.ts) reproduces them without
 * re-running the scan.
 */
function validateInput(text: string, skipSizeLimit: boolean): SanitizeResult | null {
    // null/undefinedチェック
    if (!text || typeof text !== 'string') {
        return { text: '', maskedItems: [] };
    }

    // 入力サイズ検証
    if (!skipSizeLimit) {
        const sizeValidation = validateInputSize(text);
        if (!sizeValidation.valid) {
            return {
                text,
                maskedItems: [],
                ...pickDefined({ error: sizeValidation.error })
            };
        }
    } else {
        // skipSizeLimit時の絶対上限（DoS対策）
        if (text.length > MAX_SKIP_SIZE) {
            return {
                text,
                maskedItems: [],
                error: `Input size exceeds maximum limit of ${MAX_SKIP_SIZE} characters even with skipSizeLimit (actual: ${text.length})`
            };
        }
    }

    return null;
}

/**
 * detect responsibility: single-pass pattern scan over overlapping chunks.
 * Collects candidate replacements (unsorted, possibly overlapping) and owns
 * the ReDoS guards (timeout + match-count limit) and the Luhn verification.
 */
function detectPii(text: string, startTime: number, timeout: number): Replacement[] {
    const replacements: Replacement[] = [];

    // 【パフォーマンス改善】: 全パターンを統合した正規表現（モジュールスコープの
    // COMBINED_REGEX / PROBE_REGEX）で1パススキャンする。PII_PATTERNS が静的な
    // ため構築は import 時の1回だけで、走査はここでは行わない。

    let match: RegExpExecArray | null;
    let matchCount = 0;
    const step = SCAN_CHUNK_SIZE - SCAN_CHUNK_OVERLAP;
    for (let offset = 0; offset < text.length; offset += step) {
        const chunk = text.slice(offset, offset + SCAN_CHUNK_SIZE);
        // チャンク先頭で lastIndex を必ずリセットする（g フラグの状態を
        // チャンク間・呼び出し間で持ち越さない。モジュールスコープの
        // COMBINED_REGEX を使い回す安全の要）
        COMBINED_REGEX.lastIndex = 0;
        while ((match = COMBINED_REGEX.exec(chunk)) !== null) {
            // 前チャンクと重なる領域 [0, OVERLAP) に完全収録されるマッチは
            // 前チャンクで検出済みのため、カウント前にスキップする。
            // 長さ200未満のPIIは前チャンクに完全包含される（OVERLAP前提）ため
            // 検出漏れは生じない。これがないと重複検出が matchCount を浪費し
            // MAX_MATCH_COUNT に誤到達する。
            // TS は UTF-16 コード単位の slice でチャンクを切るため、この相対判定は
            // 前チャンクの実カバー終端と厳密に一致する。Rust 側はバイト境界への
            // クランプがあるため「前チャンクの実終端」基準で判定する（同じ条件に
            // なるのは ASCII のみ。PBI 2026-10-11-01）。
            if (offset > 0 && match.index + match[0].length <= SCAN_CHUNK_OVERLAP) {
                continue;
            }
            // 原文上の真のマッチ長をstickyプローブで確定させる。
            // 真の長さが現マッチより長く200以下の場合、現マッチは
            // 切断prefix/断片であり、完全形は別チャンクで数えられる
            // ためここではスキップする（重複カウントの排除）。
            // 真の長さが等しい場合は完全一致として数える。
            // 真の長さが200超の場合は残存リスク枠として切断形を数える。
            // sticky プローブは exec の直前に必ず lastIndex を明示設定する
            // （前回 exec の状態に依存しない。モジュールスコープの
            // PROBE_REGEX を使い回す安全の要）
            PROBE_REGEX.lastIndex = offset + match.index;
            const fullProbe = PROBE_REGEX.exec(text);
            if (fullProbe && fullProbe[0].length > match[0].length && fullProbe[0].length <= SCAN_CHUNK_OVERLAP) {
                continue;
            }
            // 原文上で何にもマッチしない開始位置は、チャンク端の
            // `\b` 等が作った純粋なアーティファクトであり、真のPIIは
            // その完全包含チャンクで数えられるためスキップする。
            if (!fullProbe) {
                continue;
            }
            matchCount++;
            // 【ReDoS対策】タイムアウトチェックをより頻繁に実行（5マッチごと）
            if (matchCount % TIMEOUT_CHECK_INTERVAL === 0 && Date.now() - startTime > timeout) {
                throw new Error(`Operation timed out after ${timeout}ms`);
            }
            // 【ReDoS対策】マッチ件数制限を追加
            if (matchCount > MAX_MATCH_COUNT) {
                throw new Error(`Operation exceeded maximum match count of ${MAX_MATCH_COUNT}`);
            }

            // チャンクは原文の slice のため、チャンク内マッチ位置に
            // チャンク先頭オフセットを加算すれば原文位置と1対1で一致する。
            // 値は原文から取得する（従来の scanText 由来切り出しと同等）。
            const matchedValue = text.substring(offset + match.index, offset + match.index + match[0].length);
            const startIndex = offset + match.index;

            // どのグループがマッチしたか特定
            let matchedType = 'unknown';
            if (match.groups) {
                for (const type of Object.keys(match.groups)) {
                    if (match.groups[type]) {
                        matchedType = type;
                        break;
                    }
                }
            }

            // Luhn検証で偽陽性のクレジットカード番号を除外
            if (matchedType === 'creditCard' && !validateLuhn(matchedValue)) {
                continue;
            }

            replacements.push({
                index: startIndex,
                length: matchedValue.length,
                mask: `[MASKED:${matchedType}]`,
                type: matchedType,
                original: matchedValue
            });
        }
    }

    return replacements;
}

/**
 * replace responsibility: resolve overlaps and apply the masks.
 * Longest-match-wins overlap resolution, then one descending-index pass
 * builds the masked text and the masked-item list (occurrence order).
 */
function replacePii(
    text: string,
    replacements: Replacement[]
): { processedText: string; maskedItems: MaskedItem[] } {
    // 念のため重複やオーバーラップを排除（1パスなら基本発生しないが、複雑なパターンの場合への備え）
    replacements.sort((a, b) => b.length - a.length);
    const resolvedReplacements: Replacement[] = [];
    const usedRanges: Range[] = [];

    for (const r of replacements) {
        const rStart = r.index;
        const rEnd = r.index + r.length;
        const overlaps = usedRanges.some(range => !(rEnd <= range.start || rStart >= range.end));

        if (!overlaps) {
            resolvedReplacements.push(r);
            usedRanges.push({ start: rStart, end: rEnd });
        }
    }

    // 2. インデックスの降順でソート（後ろから置換することでインデックスのずれを防止）
    resolvedReplacements.sort((a, b) => b.index - a.index);

    let processedText = text;
    const finalMaskedItems: MaskedItem[] = [];

    // 文字列ベースの効率的な置換（インデックス降順で処理してインデックスのずれを防止）
    // これにより、split/joinオーバーヘッドを回避できる
    // （降順ソートは上のステップ2で1回実施済み。再ソートは不要）
    for (const r of resolvedReplacements) {
        processedText = processedText.substring(0, r.index) + r.mask + processedText.substring(r.index + r.length);
        finalMaskedItems.push({ type: r.type, original: r.original, index: r.index });
    }
    // 出現順（インデックス昇順）に並べ替えて返す
    finalMaskedItems.sort((a, b) => (a.index || 0) - (b.index || 0));

    return { processedText, maskedItems: finalMaskedItems };
}

/**
 * report responsibility: output-size gate and the includeIndices mapping.
 * Truncates the masked text to MAX_OUTPUT_SIZE and keeps only the items
 * inside the kept range, exactly as the former inline tail of sanitizeRegex.
 */
function reportResult(processedText: string, maskedItems: MaskedItem[], includeIndices: boolean): SanitizeResult {
    // 出力サイズチェック（置換によりサイズが大きくなる可能性があるため）
    const outputSize = processedText.length;
    if (outputSize > MAX_OUTPUT_SIZE) {
        // 元のテキストの範囲に切り詰め
        const trimmedText = processedText.substring(0, MAX_OUTPUT_SIZE);
        // 切り詰められた範囲内のマスク項目のみを保持
        const trimmedMaskedItems = maskedItems.filter(item =>
            (item.index || 0) < MAX_OUTPUT_SIZE
        );
        return {
            text: trimmedText,
            maskedItems: trimmedMaskedItems.map(item =>
                includeIndices
                    ? { type: item.type, original: item.original, ...pickDefined({ index: item.index }) }
                    : { type: item.type, original: item.original }
            ),
            error: `Output truncated to ${MAX_OUTPUT_SIZE} characters`
        };
    }

    return {
        text: processedText,
        maskedItems: maskedItems.map(item =>
            includeIndices
                ? { type: item.type, original: item.original, ...pickDefined({ index: item.index }) }
                : { type: item.type, original: item.original }
        )
    };
}

/**
 * テキストからPIIを検出してマスクする
 * validate / detect / replace / report の 4 責務へ委譲するファサード
 * （PBI 24: SRP 分割。シグネチャ・戻り値・エラー意味論は不変）。
 * 【パフォーマンス改善】: 1回のスキャンで全パターンを検出
 * @param {string} text - 対象テキスト
 * @param {SanitizeOptions} options - オプション
 * @param {number} options.timeout - タイムアウト時間（ミリ秒）、デフォルト5000ms
 * @param {boolean} options.skipSizeLimit - サイズ制限をスキップするか（デフォルトfalse）
 * @returns {Promise<SanitizeResult>} { text: string, maskedItems: Array<{type: string, original: string}>, error?: string }
 */
export async function sanitizeRegex(text: string, options: SanitizeOptions = {}): Promise<SanitizeResult> {
    const { timeout = DEFAULT_TIMEOUT, skipSizeLimit = false, includeIndices = false } = options;

    // 検証: 入力サイズ制限（拒否時はスキャンに入らず早期リターン）
    const rejection = validateInput(text, skipSizeLimit);
    if (rejection) return rejection;

    // タイムアウト予算の起点はスキャンに入る前に確定する
    const startTime = Date.now();
    try {
        // 検出: パターン走査（ReDoS 対策は detect 側に属する）
        const replacements = detectPii(text, startTime, timeout);
        // 置換: 重複解消とマスク適用
        const { processedText, maskedItems } = replacePii(text, replacements);
        // レポート: 出力サイズゲートと includeIndices マッピング
        return reportResult(processedText, maskedItems, includeIndices);
    } catch (error: unknown) {
        // PII サニタイズ失敗時はエラーをスローしてパイプラインを中断する。
        // [SANITIZATION_FAILED] プレースホルダーを返すと、ゴミデータが保存されるため。
        throw toError(error);
    }
}