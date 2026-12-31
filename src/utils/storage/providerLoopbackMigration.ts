// @layer 1 — Infrastructure
/**
 * storage/providerLoopbackMigration.ts
 *
 * One-time pre-approval seeding for the loopback provider-origin tightening
 * (PBI 2026-12-03-10 split of the former 831-line settingsMigration.ts,
 * following the encryptionSession split precedent PBI 2026-11-28-04). It
 * changes for provider-permission reasons only, which is why it no longer
 * shares a file with the settings stage machine.
 */

import { StorageKeys, type Settings, type StorageKey } from './types.js';
import { StorageTransaction } from './storageTransaction.js';
import { ChromeStoragePort } from './storagePort.js';
import { DEFAULT_SETTINGS } from './defaults.js';
import {
    PROVIDER_ALLOWLIST_ROWS,
    isAllowedProviderBaseUrl,
    isLoopbackOriginHostname,
    isProviderOriginAuthorized,
    type ProviderAllowlistRow,
} from './providerAllowlist.js';
import type { MigrateSettingsOptions } from './settingsMigrationRunner.js';

interface ProviderOriginGrandfatherSpec {
    doneKey: string;
    candidateUrl: (current: Settings, row: ProviderAllowlistRow, baseUrlKey: StorageKey) => string | undefined;
    shouldSeed: (stored: string, parsed: URL, row: ProviderAllowlistRow) => boolean;
}

async function runProviderOriginGrandfatherMigration(
    options: MigrateSettingsOptions,
    spec: ProviderOriginGrandfatherSpec,
): Promise<boolean> {
    const port = options.port ?? new ChromeStoragePort();
    const done = await port.get(spec.doneKey);
    if (done[spec.doneKey]) {
        return false;
    }

    let seeded = 0;
    // Port-scoped transaction (was the chrome-bound global
    // withOptimisticLock). Same CAS semantics, injectable Port.
    const tx = new StorageTransaction(port);
    await tx.withLock<Settings>('settings', (current) => {
        const confirmedMap: Record<string, string[]> = {
            ...((current[StorageKeys.CONFIRMED_PROVIDER_ORIGINS] as Record<string, string[]> | undefined) ?? {}),
        };
        for (const row of PROVIDER_ALLOWLIST_ROWS) {
            if (row.isLocal || !row.baseUrlKey) continue;
            const stored = spec.candidateUrl(current, row, row.baseUrlKey);
            if (typeof stored !== 'string' || stored === '') continue;
            let parsed: URL;
            try {
                parsed = new URL(stored);
            } catch {
                continue;
            }
            if (!spec.shouldSeed(stored, parsed, row)) continue;
            const existing = confirmedMap[row.baseUrlKey] ?? [];
            if (existing.includes(parsed.origin)) continue;
            confirmedMap[row.baseUrlKey] = [...existing, parsed.origin];
            seeded++;
        }
        if (seeded === 0) return current;
        return {
            ...current,
            [StorageKeys.CONFIRMED_PROVIDER_ORIGINS]: confirmedMap,
        };
    });

    await port.set({ [spec.doneKey]: true });
    return seeded > 0;
}

/**
 * One-time gate for migrateLoopbackProviderOriginConfirmations (raw
 * chrome.storage.local key, outside the settings blob — same pattern as
 * SETTINGS_MIGRATED_KEY).
 */
const PROVIDER_LOOPBACK_GRANDFATHER_DONE_KEY = 'provider_loopback_origin_grandfather_done';

/**
 * One-time grandfathering for the loopback tightening in
 * isProviderOriginAuthorized (loopback now auto-authorizes local-provider
 * slots only). Loopback URLs already stored in non-local slots — the
 * openai-compatible slot pointed at an Ollama/LM Studio endpoint was the
 * documented case — were authorized before the tightening and now fail
 * provider construction with "Base URL not authorized"; the confirmation
 * dialog cannot recover them because it skips unchanged URLs. This seeds
 * their origins into CONFIRMED_PROVIDER_ORIGINS exactly once, restoring
 * only the pre-tightening state. URLs set or changed afterwards still
 * require the dashboard confirmation, and settings imports keep stripping
 * confirmations. 127.x numeric loopback in non-local slots stays denied:
 * the deny layer blocked it before this change too, so there is nothing to
 * grandfather.
 */
export async function migrateLoopbackProviderOriginConfirmations(
    options: MigrateSettingsOptions = {},
): Promise<boolean> {
    return runProviderOriginGrandfatherMigration(options, {
        doneKey: PROVIDER_LOOPBACK_GRANDFATHER_DONE_KEY,
        candidateUrl: (current, _row, baseUrlKey) =>
            (current[baseUrlKey] as string | undefined)
            ?? ((DEFAULT_SETTINGS as Record<string, unknown>)[baseUrlKey] as string | undefined),
        shouldSeed: (stored, parsed, row) =>
            isLoopbackOriginHostname(parsed.hostname.toLowerCase().replace(/\.+$/, ''))
            // Origins the deny layer rejects stay rejected with or without a
            // confirmation — seeding them would be a no-op entry at best.
            && isAllowedProviderBaseUrl(stored, row.isLocal),
    });
}

/** One-time gate for migrateCustomProviderOriginConfirmations (raw key, like the loopback gate). */
const PROVIDER_CUSTOM_GRANDFATHER_DONE_KEY = 'provider_custom_origin_grandfather_done';

/**
 * One-time grandfathering of non-catalog custom Base URLs. Before the
 * confirmed-origin requirement a custom URL only had to pass the SSRF check,
 * so a URL saved by an older version now fails provider construction with
 * "Base URL not authorized" and the confirmation dialog skips unchanged URLs.
 * Only URLs already stored are seeded (shipped defaults are not), and only
 * when the deny layer accepts them and nothing else authorizes them; URLs
 * set afterwards still need the dashboard confirmation.
 */
export async function migrateCustomProviderOriginConfirmations(
    options: MigrateSettingsOptions = {},
): Promise<boolean> {
    return runProviderOriginGrandfatherMigration(options, {
        doneKey: PROVIDER_CUSTOM_GRANDFATHER_DONE_KEY,
        candidateUrl: (current, _row, baseUrlKey) => current[baseUrlKey] as string | undefined,
        // Same deny layer as provider construction: unsafe values are never seeded.
        // Already authorized values (pinned / catalog domain) need no confirmation.
        shouldSeed: (stored, _parsed, row) =>
            isAllowedProviderBaseUrl(stored, row.isLocal)
            && !isProviderOriginAuthorized(stored, row, new Set()).authorized,
    });
}
