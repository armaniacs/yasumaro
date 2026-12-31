// @layer 1 — Infrastructure (depends on Layer 0 only)
/**
 * Export HMAC signing secret lifecycle (split from anonymousSecretEnvelope.ts
 * so the API-key anonymous KEK path and the export-HMAC secret path have one
 * owner each).
 */
import { logError } from '../logger/api.js';
import { ErrorCode } from '../logger/types.js';
import { errorMessage } from '../errorUtils.js';
import {
    wrapSecretString,
    unwrapSecretString,
    isWrappedSecretString,
    bytesToBase64,
} from '../crypto/index.js';
import { QUARANTINE_SUFFIX } from '../crypto/hmacKeyStore.js';
import { hmacSignerForSecret, type HmacSigner } from '../crypto/hmacSigner.js';
import { StorageKeys } from './types.js';

let cachedHmacSecret: string | null = null;

/** 32-byte random secret, base64 encoded. */
export function generateSecretBase64(): string {
    const secretBytes = crypto.getRandomValues(new Uint8Array(32));
    return bytesToBase64(secretBytes);
}

/** 32バイトのランダムシークレットを生成し、ラップして local に保存して返す。 */
async function generateAndStoreHmacSecret(): Promise<string> {
    const secret = generateSecretBase64();
    const wrapped = await wrapSecretString(secret);
    await chrome.storage.local.set({ [StorageKeys.HMAC_SECRET]: wrapped });
    return secret;
}

/**
 * HMAC Secretを取得または作成する。
 * chrome.storage.local には AES-GCM でラップした envelope 形式でのみ保存し、
 * 平文base64は保存しない（設定インポート署名鍵の漏洩耐性のため）。
 * 旧形式（平文base64）が見つかった場合は透過的にラップ形式へ移行する。
 */
export async function getOrCreateHmacSecret(): Promise<string> {
    if (cachedHmacSecret) {
        return cachedHmacSecret;
    }

    const result = await chrome.storage.local.get(StorageKeys.HMAC_SECRET);
    const stored = result[StorageKeys.HMAC_SECRET];

    let secret: string;

    if (isWrappedSecretString(stored)) {
        try {
            secret = await unwrapSecretString(stored);
        } catch (e) {
            await logError('Failed to unwrap HMAC secret, regenerating', { error: errorMessage(e as Error) }, ErrorCode.CRYPTO_ENCRYPTION_FAILURE);
            try {
                await chrome.storage.local.set({ [`${StorageKeys.HMAC_SECRET}${QUARANTINE_SUFFIX}`]: stored });
            } catch (quarantineError) {
                await logError('Failed to quarantine the old HMAC secret envelope before regenerating', { error: errorMessage(quarantineError) }, ErrorCode.CRYPTO_ENCRYPTION_FAILURE);
            }
            secret = await generateAndStoreHmacSecret();
        }
    } else if (typeof stored === 'string' && stored.length > 0) {
        secret = stored;
        const wrapped = await wrapSecretString(secret);
        await chrome.storage.local.set({ [StorageKeys.HMAC_SECRET]: wrapped });
    } else {
        secret = await generateAndStoreHmacSecret();
    }

    cachedHmacSecret = secret;
    return secret;
}

/** Signer for settings and log exports. */
export const exportHmacSigner: HmacSigner = hmacSignerForSecret(getOrCreateHmacSecret, 'base64');

export function invalidateHmacSecretCache(): void {
    cachedHmacSecret = null;
}

export function handleHmacSecretStorageChange(
    changes: Record<string, chrome.storage.StorageChange>,
    areaName: string,
): void {
    if (areaName !== 'local') return;
    if (Object.prototype.hasOwnProperty.call(changes, StorageKeys.HMAC_SECRET)) {
        cachedHmacSecret = null;
    }
}
