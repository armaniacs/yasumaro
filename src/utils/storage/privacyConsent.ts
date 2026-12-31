// @layer 1 — Infrastructure: privacy consent state (chrome.storage-backed, Layer 0 only)
/**
 * storage/privacyConsent.ts
 * プライバシーポリシー同意管理 (GDPR/CCPA対応)
 */

import { StorageKeys, type StorageKey } from './types.js';
import { disableNavTrail } from './navTrailConsent.js';
import { errorMessage } from '../errorUtils.js';
import { ErrorCode } from '../logger/types.js';
import { logInfo, logWarn, logError } from '../logger/api.js';
import { consentHmacSigner } from '../crypto/index.js';
import { pickDefined } from '../objectUtils.js';
// Day unit for the 30-day consent grace — SSOT via trancoConsent.MS_PER_DAY
// (the pinned rule owner), so the grace arithmetic cannot disagree with the
// consent rule's day unit.
import { MS_PER_DAY } from './trancoConsent.js';

/** プライバシーポリシーバージョン定数。PRIVACY.md の「最終更新日」と同期させること */
// Bump only when consent scope changes for every user; opt-in features carry
// their own consent instead (see navTrailConsent.ts and the PBI 2026-09-25-24
// ruling, which keeps PRIVACY_POLICY_VERSION at the date users actually agreed to).
export const PRIVACY_POLICY_VERSION = '2026-09-08';

/** プライバシーポリシー同意状態 */
export interface PrivacyConsentState {
    /** ユーザーが同意しているかどうか */
    hasConsented: boolean;
    /** 同意日時 (ISO 8601形式) */
    consentDate?: string;
    /** 同意したポリシーバージョン */
    consentVersion?: string;
    /** ポリシーバージョンが変更され、再同意が必要かどうか */
    needsReconsent?: boolean;
    /** 署名検証に失敗した（HMAC キー再生成など）ため同意を無効化した */
    signatureInvalid?: boolean;
}

/** ストレージに保存される同意状態（HMAC署名付き） */
interface SignedPrivacyConsentRecord {
    hasConsented: boolean;
    consentDate?: string;
    consentVersion?: string;
    withdrawal?: PrivacyConsentWithdrawal;
    /** HMAC署名（hasConsented/consentDate/consentVersion/withdrawalを対象） */
    signature?: string;
}

/**
 * 署名対象データを安定した文字列表現に変換する。
 * フィールド追加時の互換性のため、明示的にキーを列挙する。
 */
function buildSignaturePayload(record: Omit<SignedPrivacyConsentRecord, 'signature'>): string {
    return JSON.stringify({
        hasConsented: record.hasConsented,
        consentDate: record.consentDate ?? null,
        consentVersion: record.consentVersion ?? null,
        withdrawal: record.withdrawal ?? null
    });
}

/**
 * 同意状態レコードにHMAC署名を付与して保存する。
 */
async function signAndStoreConsent(record: Omit<SignedPrivacyConsentRecord, 'signature'>): Promise<void> {
    const payload = buildSignaturePayload(record);
    const signature = await consentHmacSigner.sign(payload);
    const signedRecord: SignedPrivacyConsentRecord = { ...record, signature };
    await chrome.storage.local.set({ [StorageKeys.PRIVACY_CONSENT]: signedRecord });
}

/**
 * 保存済み同意レコードから撤回記録を取り出す（未撤回・未設定・形式不正なら null）。
 *
 * `withdrawal` は署名対象（buildSignaturePayload）に含まれるため、この判定は
 * レコードを読むだけで書き換えない。
 */
function readWithdrawalRecord(value: unknown): PrivacyConsentWithdrawal | null {
    if (typeof value !== 'object' || value === null || !('withdrawal' in value)) {
        return null;
    }
    const withdrawal = (value as { withdrawal?: unknown }).withdrawal;
    if (typeof withdrawal !== 'object' || withdrawal === null) {
        return null;
    }
    // PrivacyConsentWithdrawal は必ず withdrawalDate を持つ。持たない payload は
    // 撤回記録として扱わない（壊れた記録が移行を恒久 no-op にしてしまうのを避ける）。
    return typeof (withdrawal as { withdrawalDate?: unknown }).withdrawalDate === 'string'
        ? (withdrawal as PrivacyConsentWithdrawal)
        : null;
}

/**
 * プライバシーポリシー同意状態を取得
 */
export async function getPrivacyConsent(): Promise<PrivacyConsentState> {
    try {
        const result = await chrome.storage.local.get(StorageKeys.PRIVACY_CONSENT);
        const consentValue = result[StorageKeys.PRIVACY_CONSENT];

        // レガシー形式（ブール値）の処理
        // WHY: Legacy boolean has no version info; treat as needing re-consent to avoid stale consent after policy updates.
        // Migration (migrateLegacyPrivacyConsent) normally converts these to object format on startup,
        // so this branch is rare. If hit, force re-consent when the value is true.
        if (typeof consentValue === 'boolean') {
            return {
                hasConsented: false,
                needsReconsent: consentValue === true
            };
        }

        // 現代形式（オブジェクト）の処理
        if (typeof consentValue === 'object' && consentValue !== null) {
            const data = consentValue as SignedPrivacyConsentRecord;

            // 署名が付与されている場合は改ざんチェックを行う。
            // 署名がない場合（マイグレーション前の既存データ）は後方互換として読み込む。
            if (typeof data.signature === 'string') {
                const payload = buildSignaturePayload(data);
                const isValid = await consentHmacSigner.verify(payload, data.signature);
                if (!isValid) {
                    await logWarn(
                        'Privacy consent signature verification failed — treating as unconsented',
                        {},
                        undefined,
                        'privacyConsent.ts'
                    );
                    return { hasConsented: false, needsReconsent: true, signatureInvalid: true };
                }
            }

            const versionMatch = data.consentVersion === PRIVACY_POLICY_VERSION;
            // バージョン不一致の場合、再同意が必要
            const needsReconsent = !versionMatch && data.hasConsented === true;
            return {
                hasConsented: data.hasConsented === true && versionMatch,
                needsReconsent,
                ...pickDefined({ consentDate: data.consentDate, consentVersion: data.consentVersion })
            };
        }

        // 未設定の場合
        return { hasConsented: false };
    } catch (error) {
        await logError(
            'Failed to get privacy consent state',
            { error: errorMessage(error) },
            ErrorCode.STORAGE_READ_FAILURE,
            'privacyConsent.ts'
        );
        return { hasConsented: false };
    }
}

/**
 * プライバシーポリシー同意状態を保存
 * @param version 同意したポリシーバージョン（デフォルト: PRIVACY_POLICY_VERSION）
 */
export async function savePrivacyConsent(version: string = PRIVACY_POLICY_VERSION): Promise<void> {
    try {
        const data: PrivacyConsentState = {
            hasConsented: true,
            consentDate: new Date().toISOString(),
            consentVersion: version
        };

        await signAndStoreConsent(data);
        await logInfo(
            'Privacy consent saved',
            { version, date: data.consentDate },
            'privacyConsent.ts'
        );
    } catch (error) {
        await logError(
            'Failed to save privacy consent',
            { error: errorMessage(error) },
            ErrorCode.STORAGE_WRITE_FAILURE,
            'privacyConsent.ts'
        );
        throw error;
    }
}

/**
 * ユーザーがプライバシーポリシーに同意しているか確認
 *
 * **ゲートとしての**読み出し口は 1 つ: `createBackgroundServices` が
 * `isRecordingAllowed: () => hasPrivacyConsent()` を配線し、`RecordingAdmission`
 * が記録の受付時にそれを見る。バッジ表示（`service-worker.ts` のタブバッジ、
 * `consentBadge.ts`）とポップアップの表示（`popup.ts`）もこの関数を読むが、
 * それらは表示であってゲートではない。
 *
 * 重要な原則: 受付時の同意は**その後の実行を許可しない**。タイマー・アラーム・
 * キュー・通知から後で走る経路は、その時点で同意を読み直すこと（撤回は
 * キューを消さないため、同意時に積まれた処理が撤回後に送信されうる）。
 *
 * 新しい外部送信経路を足すときは、同意モジュールを直接読む前に
 * `dev-docs/SECURITY_REVIEW_GUIDE.md` の「Privacy-consent gating」表に
 * その操作を足すこと（何が同意を要し、何が要さないかを 1 箇所に保つ）。
 */
export async function hasPrivacyConsent(): Promise<boolean> {
    const state = await getPrivacyConsent();
    return state.hasConsented;
}

/**
 * 既存ユーザーのマイグレーション
 * 既にプライバシー機能を使用していたユーザーを同意済みとして扱う
 */
export async function migrateLegacyPrivacyConsent(): Promise<boolean> {
    try {
        // 単一のストレージ呼び出しで同意状態とプライバシー機能使用状況を取得
        const result = await chrome.storage.local.get([
            StorageKeys.PRIVACY_CONSENT,
            StorageKeys.PRIVACY_CONSENT_VERSION,
            StorageKeys.PRIVACY_MODE,
            StorageKeys.PII_CONFIRMATION_UI,
            StorageKeys.MASTER_PASSWORD_ENABLED
        ]);

        // 既に同意がある場合はマイグレーション不要
        const consentValue = result[StorageKeys.PRIVACY_CONSENT];

        // 撤回済みレコードは「まだ同意していない」ではなく「同意を撤回した」。
        // 以下の evidence ゲートは consent 導入前の利用痕跡を拾う設計なので、
        // 撤回後も残る設定キー（master_password_enabled は master パスワード
        // 有効中ずっと true、privacy_mode / pii_confirmation_ui は設定移行が
        // 済むまで残る）を「初回利用の証拠」と誤読してしまう。GDPR Art.7 の
        // 撤回を破壊しないよう、撤回レコードを最優先で no-op にする。
        if (readWithdrawalRecord(consentValue) !== null) {
            return false;
        }

        let hasAlreadyConsented = false;
        if (typeof consentValue === 'boolean') {
            hasAlreadyConsented = consentValue;
        } else if (typeof consentValue === 'object' && consentValue !== null) {
            hasAlreadyConsented = (consentValue as PrivacyConsentState).hasConsented === true;
        }

        if (hasAlreadyConsented) {
            return false;
        }

        // 同意モーダルに一度でも答えた（ack を持つ）プロファイルは、レガシー移行の
        // 対象ではない。ack は acceptConsent / declineConsent だけが書き、同意導入前
        // のプロファイルには存在しない（defaults は null）。evidence キーは「現在の
        // 設定状態」であって「同意前に機能を使っていた証拠」ではないため、ack がある
        // のに evidence で付与すると、拒否が同意へ書き換わりモーダルも出なくなる
        // （拒否カウンタの30日猶予ごと飛ばす）。
        //
        // 同意レコードが settings ブロブへ移されて top-level から消えたプロファイル
        // でも、ack は TOP_LEVEL_ONLY_KEYS で top-level に残るため、ここで移行を
        // 止められる（同意状態が読めないならモーダルで聞き直す＝安全側）。
        if (typeof result[StorageKeys.PRIVACY_CONSENT_VERSION] === 'string') {
            return false;
        }

        // 既存のプライバシー機能使用状況をチェック
        const hasUsedPrivacyFeatures =
            result[StorageKeys.PRIVACY_MODE] !== undefined ||
            result[StorageKeys.PII_CONFIRMATION_UI] !== undefined ||
            result[StorageKeys.MASTER_PASSWORD_ENABLED] === true;

        if (hasUsedPrivacyFeatures) {
            await savePrivacyConsent();
            await logInfo(
                'Legacy user migrated to privacy consent',
                { migrated: true },
                'privacyConsent.ts'
            );
            return true;
        }

        return false;
    } catch (error) {
        await logWarn(
            'Failed to migrate legacy privacy consent',
            { error: errorMessage(error) },
            undefined,
            'privacyConsent.ts'
        );
        return false;
    }
}

/** プライバシーポリシー同意撤回記録 */
export interface PrivacyConsentWithdrawal {
    withdrawalDate: string;
    previousConsentDate?: string;
    previousConsentVersion?: string;
}

/**
 * プライバシーポリシー同意を撤回する (GDPR Art.7)
 */
export async function withdrawPrivacyConsent(): Promise<PrivacyConsentWithdrawal> {
    try {
        const currentConsent = await getPrivacyConsent();
        const withdrawal: PrivacyConsentWithdrawal = {
            withdrawalDate: new Date().toISOString(),
            ...pickDefined({
                previousConsentDate: currentConsent.consentDate,
                previousConsentVersion: currentConsent.consentVersion
            })
        };

        const withdrawnState: PrivacyConsentState & { withdrawal?: PrivacyConsentWithdrawal } = {
            hasConsented: false,
            withdrawal
        };

        await signAndStoreConsent(withdrawnState);

        // 撤回したユーザーが同意へ戻る UI 経路は同意モーダルしかない（設定画面は
        // 撤回のみ）。拒否カウンタの30日猶予が残っていると、shouldPromptForConsent
        // が false を返して再同意が不可能になるため、撤回時に猶予を解除する。
        // Best-effort: 撤回そのものは既に成立しているので、失敗は記録だけする。
        try {
            await resetConsentDeniedCount();
        } catch (error) {
            await logWarn('Failed to reset consent denial counter after withdrawal', { error: errorMessage(error) }, undefined, 'privacyConsent.ts');
        }

        // PBI 03: withdrawing global consent must also switch off the
        // opt-in navigation trail, or the record would keep capturing a
        // referrer the user has just said no to. Best-effort: the withdrawal
        // itself already succeeded, so a failure here is reported, not thrown.
        try {
            await disableNavTrail();
        } catch (error) {
            await logWarn('Failed to disable navigation trail after consent withdrawal', { error: errorMessage(error) }, undefined, 'privacyConsent.ts');
        }

        await logInfo('Privacy consent withdrawn', { withdrawalDate: withdrawal.withdrawalDate }, 'privacyConsent.ts');
        return withdrawal;
    } catch (error) {
        await logError('Failed to withdraw privacy consent', { error: errorMessage(error) }, ErrorCode.STORAGE_WRITE_FAILURE, 'privacyConsent.ts');
        throw error;
    }
}

/**
 * 同意撤回履歴を取得 */
export async function getConsentWithdrawalHistory(): Promise<PrivacyConsentWithdrawal | null> {
    const result = await chrome.storage.local.get(StorageKeys.PRIVACY_CONSENT);
    return readWithdrawalRecord(result[StorageKeys.PRIVACY_CONSENT]);
}

/**
 * ポリシーバージョンの確認を記録する
 * 同意/拒否の両方で呼び出し、再同意プロンプトを防止する
 */
export async function recordPolicyVersionAcknowledgment(): Promise<void> {
    try {
        await chrome.storage.local.set({
            [StorageKeys.PRIVACY_CONSENT_VERSION]: PRIVACY_POLICY_VERSION
        });
    } catch (error) {
        await logWarn(
            'Failed to record policy version acknowledgment',
            { error: errorMessage(error) },
            undefined,
            'privacyConsent.ts'
        );
    }
}

// ============================================================================
// Consent state-change notification (PBI 2026-09-15-08) — dual-channel subscribe
// ============================================================================
// Chrome 仕様: chrome.runtime メッセージは送信者自身のコンテキストへは配送され
// ない（過去に onboarding が再表示されない退行を生んだ）。同一コンテキストの
// 購読者には same-document イベントで、他コンテキスト（SW バッジ更新など）
// には runtime メッセージで届く — どちらの経路もこの subscribe が隠蔽する。

/** 同意状態変更の same-document イベント名（controller から移動）。 */
export const CONSENT_STATE_CHANGED_EVENT = 'consent-state-changed';

export function subscribeConsentChanges(listener: () => void): () => void {
    const docListener = () => listener();
    let onMessageListener: ((message: unknown) => void) | null = null;
    if (typeof document !== 'undefined') {
        document.addEventListener(CONSENT_STATE_CHANGED_EVENT, docListener);
    }
    if (typeof chrome !== 'undefined' && chrome.runtime?.onMessage) {
        onMessageListener = (message: unknown) => {
            if ((message as { type?: string } | undefined)?.type === 'CONSENT_STATE_CHANGED') {
                listener();
            }
        };
        chrome.runtime.onMessage.addListener(onMessageListener);
    }
    return () => {
        if (typeof document !== 'undefined') {
            document.removeEventListener(CONSENT_STATE_CHANGED_EVENT, docListener);
        }
        if (onMessageListener) {
            chrome.runtime.onMessage.removeListener(onMessageListener);
        }
    };
}

function logConsentNotifyFailure(error: unknown): void {
    logWarn(
        'Failed to notify consent state change',
        { error: errorMessage(error) },
        undefined,
        'privacyConsent.ts'
    );
}

function notifyConsentChanged(): void {
    try {
        if (typeof document !== 'undefined') {
            document.dispatchEvent(new CustomEvent(CONSENT_STATE_CHANGED_EVENT));
        }
        // Layer 1 sends the bare runtime event directly instead of importing
        // the messaging transport; runtime.ts and the background receiver own
        // protocol/envelope policy.
        if (typeof chrome !== 'undefined' && typeof chrome.runtime?.sendMessage === 'function') {
            const sent = chrome.runtime.sendMessage({ type: 'CONSENT_STATE_CHANGED' } as never);
            void Promise.resolve(sent).catch(logConsentNotifyFailure);
        }
    } catch (error) {
        logConsentNotifyFailure(error);
    }
}

// ============================================================================
// 高レベル遷移（同意/拒否）— 原子性と通知を内部化（PBI 2026-09-15-08）
// ============================================================================

/** 同意受け入れのオプション（本文保存のオプトイン）。 */
export interface AcceptConsentOptions {
    /** コンテンツ保存のオプトイン（モーダルのチェックボックス値）。 */
    contentStorageEnabled: boolean;
}

/**
 * 同意を受け入れる: consent レコード（署名付き）+ 本文保存フラグ + ack を
 * 一貫して書き込み、状態変更を通知する。
 */
export async function acceptConsent(options: AcceptConsentOptions): Promise<void> {
    await chrome.storage.local.set({
        [StorageKeys.CONTENT_STORAGE_ENABLED]: options.contentStorageEnabled,
    });
    await savePrivacyConsent();
    await recordPolicyVersionAcknowledgment();
    notifyConsentChanged();
}

/**
 * 同意を拒否する: 拒否カウンタ更新 + ack + 通知。新しいカウントを返す。
 */
export async function declineConsent(): Promise<number> {
    const newCount = await incrementConsentDeniedCount();
    await recordPolicyVersionAcknowledgment();
    notifyConsentChanged();
    return newCount;
}

// ============================================================================
// 拒否カウンタ（privacyConsentController から移動 — locality 回復）
// ============================================================================

/** 再同意モーダルの再表示に入る拒否回数のしきい値（この回数以上で猶予判定）。 */
const CONSENT_DENIED_REPROMPT_THRESHOLD = 3;
/** しきい値到達後、モーダルを再表示まで待つ猶予期間（30 日）。 */
const CONSENT_REPROMPT_COOLDOWN_MS = 30 * MS_PER_DAY;

/**
 * 拒否カウンタ系キーの共通読み取り（PBI 2026-12-03-10 で 2 関数の足回りを統一）。
 * fail-open 契約（PBI 14）: 読み取り失敗時は STORAGE_READ_FAILURE でログを残し、
 * 呼び出し側の既定値（0 / null）を返す。表示制御を読み取り失敗で止めない。
 * 変換と既定値は呼び出し側が渡し、ログのメッセージと ErrorCode の使い分けは維持する。
 */
async function readConsentDenialValue<T>(
    key: StorageKey,
    failureMessage: string,
    fallback: T,
    convert: (raw: unknown) => T,
): Promise<T> {
    try {
        const result = await chrome.storage.local.get(key);
        return convert(result[key]);
    } catch (error) {
        // Fail-open diagnostics: the fallback return contract is unchanged (PBI 14).
        await logError(
            failureMessage,
            { error: errorMessage(error) },
            ErrorCode.STORAGE_READ_FAILURE,
            'privacyConsent.ts'
        );
        return fallback;
    }
}

/** 直近の拒否回数を取得（未設定は 0）。 */
export async function getConsentDeniedCount(): Promise<number> {
    return readConsentDenialValue(
        StorageKeys.PRIVACY_CONSENT_DENIED_COUNT,
        'Failed to read consent denied count',
        0,
        (raw) => Number(raw ?? 0),
    );
}

/** 直近の拒否時刻を取得（未設定は null）。 */
export async function getLastConsentDenialTime(): Promise<number | null> {
    return readConsentDenialValue(
        StorageKeys.PRIVACY_CONSENT_LAST_DENIAL_TIME,
        'Failed to read last consent denial time',
        null,
        (raw) => (raw as number) ?? null,
    );
}

/** 拒否を記録（カウンタ + 時刻）。 */
export async function incrementConsentDeniedCount(): Promise<number> {
    const current = await getConsentDeniedCount();
    const next = current + 1;
    await chrome.storage.local.set({
        [StorageKeys.PRIVACY_CONSENT_DENIED_COUNT]: next,
        [StorageKeys.PRIVACY_CONSENT_LAST_DENIAL_TIME]: Date.now(),
    });
    return next;
}

/**
 * 同意拒否カウンターをリセットする
 * ポリシーバージョン変更時に呼び出す
 */
export async function resetConsentDeniedCount(): Promise<void> {
    await chrome.storage.local.set({
        [StorageKeys.PRIVACY_CONSENT_DENIED_COUNT]: 0,
        [StorageKeys.PRIVACY_CONSENT_LAST_DENIAL_TIME]: 0,
    });
}

/**
 * 同意モーダルを表示すべきか（拒否カウンタの30日猶予規則を含む判定）。
 * マイグレーションも内部で実行する。
 */
export async function shouldPromptForConsent(): Promise<boolean> {
    await migrateLegacyPrivacyConsent();

    const state = await getPrivacyConsent();

    // ポリシーバージョンが変更された場合、拒否カウンターをリセットして再同意を促す
    if (state.needsReconsent) {
        await resetConsentDeniedCount();
        return true;
    }

    if (!state.hasConsented) {
        const denialCount = await getConsentDeniedCount();
        // After 3+ rejections, wait 30 days before showing the modal again
        if (denialCount >= CONSENT_DENIED_REPROMPT_THRESHOLD) {
            const lastDenialTime = await getLastConsentDenialTime();
            if (lastDenialTime && (Date.now() - lastDenialTime < CONSENT_REPROMPT_COOLDOWN_MS)) {
                return false;
            }
        }
        return true;
    }

    return false;
}

/**
 * 同意を受け入れた際にオプトインされたコンテンツ保存フラグを読む
 * （controller の checkbox から移動した書き込み先の整合確認用）。
 */
export async function getContentStorageEnabled(): Promise<boolean> {
    try {
        const result = await chrome.storage.local.get(StorageKeys.CONTENT_STORAGE_ENABLED);
        return result[StorageKeys.CONTENT_STORAGE_ENABLED] === true;
    } catch {
        return false;
    }
}

/**
 * ポリシーバージョンが変更されたかチェックする
 */
export async function isPolicyVersionChanged(): Promise<boolean> {
    try {
        const result = await chrome.storage.local.get(StorageKeys.PRIVACY_CONSENT_VERSION);
        const stored = result[StorageKeys.PRIVACY_CONSENT_VERSION] as string | undefined;
        return stored !== PRIVACY_POLICY_VERSION;
    } catch {
        return true; // エラー時は再同意を促す
    }
}