// @layer 1 — Infrastructure
/**
 * storage/settingsMigrationRunner.ts
 *
 * Orchestration of the settings migration over an injected StoragePort
 * (PBI 2026-12-03-10 split of the former 831-line settingsMigration.ts,
 * following the encryptionSession split precedent PBI 2026-11-28-04):
 * migrate/backup/remove/verify loop, the folded-consent heal, backup restore
 * and expired-backup cleanup. The `settings_migrated` contract lives in
 * settingsMigrationState.ts; this module is its only writer.
 */

import { type Settings, type StorageKey } from './types.js';
import { StorageTransaction, deepEqual } from './storageTransaction.js';
import { ChromeStoragePort, type StoragePort } from './storagePort.js';
import { isPlainRecord } from '../objectUtils.js';
// Day unit for the backup-retention cutoff — the existing SSOT is
// localDate.DAY_MS (Layer 0, pure), imported directly so this module does not
// couple to the tranco consent graph (which pulls the domain-filter cache).
import { DAY_MS } from '../localDate.js';
import { DEFAULT_SETTINGS } from './defaults.js';
import {
    LEGACY_SETTINGS_BACKUP_KEY,
    assignSettingValue,
    listSettingsBackupKeys,
    restoreLatestSettingsBackup,
} from './settingsBackup.js';
import {
    SETTINGS_MIGRATED_KEY,
    SETTINGS_MIGRATION_SCHEMA_VERSION,
    CONSENT_PROMOTE_KEYS,
    isMigratableStorageKey,
    isSettingsMigrationComplete,
    parseSettingsMigrationState,
    type SettingsMigrationStage,
    type SettingsMigrationState,
} from './settingsMigrationState.js';

const BACKUP_RETENTION_DAYS = 30;

export interface MigrateSettingsOptions {
    /** Storage seam; defaults to a ChromeStoragePort (chrome.storage.local). */
    port?: StoragePort;
    /** Clock seam for the backup key suffix; defaults to `Date.now`. */
    now?: () => number;
}

/** Re-reads before removal can race with a concurrent writer this many times. */
const MAX_REMOVE_ATTEMPTS = 3;

/**
 * Shared clock-seam resolution (PBI 2026-10-20-21): the injected `now` when
 * given, `Date.now` otherwise. One implementation for every Options type in
 * this module that carries a `now` seam.
 */
function resolveNow(now?: () => number): () => number {
    return now ?? (() => Date.now());
}

/**
 * Port unification (PBI 2026-10-16-12): removal goes through the Port. A Port
 * without remove() used to fall back to chrome.storage.local directly; that
 * backdoor is removed — fail loudly when the removal is attempted. One checked
 * closure serves every destructive path in this module (the same
 * `if (!port.remove) throw` guard used to be duplicated at each call site).
 */
function checkedRemove(port: StoragePort, caller: string): (keys: string[]) => Promise<void> {
    return (keys) => {
        if (!port.remove) {
            throw new Error(`${caller} requires a StoragePort with remove()`);
        }
        return port.remove(keys);
    };
}

function hasOwn(record: Record<string, unknown>, key: string): boolean {
    return Object.prototype.hasOwnProperty.call(record, key);
}

/** Ordered so a resumed run can never move the recorded stage backwards. */
const MIGRATION_STAGE_ORDER: readonly SettingsMigrationStage[] = [
    'pending',
    'backed_up',
    'legacy_removed',
    'completed',
];

/**
 * Merge `delta` into the `settings` blob.
 *
 * `overwriteExisting === false` is the resume/repair rule: a key the blob
 * already holds is newer than the raw copy (the blob is the only writer after
 * migration started), so only the gaps are filled. The conflict path passes
 * `true` because there the raw value was observed changing *after* the backup,
 * which makes it the newest copy.
 */
async function mergeIntoNestedSettings(
    tx: StorageTransaction,
    delta: Settings,
    overwriteExisting: boolean,
): Promise<void> {
    const entries = Object.entries(delta as Record<string, unknown>);
    if (entries.length === 0) return;
    await tx.withLock<Settings>('settings', (current) => {
        const base = isPlainRecord(current) ? current : {};
        const next: Record<string, unknown> = { ...base };
        for (const [key, value] of entries) {
            if (overwriteExisting || next[key] === undefined) next[key] = value;
        }
        return next as Settings;
    });
}

async function recordStage(
    port: StoragePort,
    stage: SettingsMigrationStage,
    currentIndex: number,
): Promise<number> {
    const nextIndex = MIGRATION_STAGE_ORDER.indexOf(stage);
    if (nextIndex <= currentIndex) return currentIndex;
    await port.set({
        [SETTINGS_MIGRATED_KEY]: {
            schemaVersion: SETTINGS_MIGRATION_SCHEMA_VERSION,
            stage,
        } satisfies SettingsMigrationState,
    });
    return nextIndex;
}

/**
 * Write the backup and read it back. `tryRestoreFromBackup()` is only useful
 * with a backup that is actually in storage, so the write is verified before
 * any legacy key is removed.
 */
async function writeAndVerifyBackup(
    port: StoragePort,
    values: Record<string, unknown>,
    now: () => number,
): Promise<void> {
    const createdAt = now();
    const backupKey = `${LEGACY_SETTINGS_BACKUP_KEY}_${createdAt}`;
    await port.set({ [backupKey]: { data: values, createdAt } });
    const stored = (await port.get(backupKey))[backupKey];
    if (!isPlainRecord(stored) || !isPlainRecord(stored['data'])) {
        throw new Error(`Settings backup ${backupKey} could not be verified`);
    }
    for (const [key, value] of Object.entries(values)) {
        if (!deepEqual(stored['data'][key], value)) {
            throw new Error(`Settings backup ${backupKey} lost key ${key}`);
        }
    }
}

/**
 * A backup already covers `keys` when a `legacy_settings_backup_*` entry exists
 * whose `data` holds every one of them — the same shape
 * `tryRestoreFromBackup()` recognises. Reusing it keeps a resumed run from
 * stacking duplicate backups after repeated interruptions.
 */
async function hasCoveringBackup(port: StoragePort, keys: readonly string[]): Promise<boolean> {
    if (keys.length === 0) return true;
    const all = await port.get(null);
    const backupKeys = listSettingsBackupKeys(all);
    for (const backupKey of backupKeys) {
        const entry = all[backupKey];
        if (!isPlainRecord(entry) || !isPlainRecord(entry['data'])) continue;
        if (keys.every((k) => hasOwn(entry['data'] as Record<string, unknown>, k))) return true;
    }
    return false;
}

/**
 * Heal for profiles an earlier migration run damaged: before the top-level
 * allowlist covered the whole consent unit, the record and the denial counters
 * were folded into the `settings` blob, where nothing reads them, so consent
 * silently disappeared. Promote whatever was folded back out — once,
 * idempotently. The promote set is CONSENT_PROMOTE_KEYS, derived from the
 * storage-cluster SSOT (PBI 2026-12-03-18): the consent unit minus the
 * acknowledged version, which never folded and is deliberately not promoted
 * (see CONSENT_RECORD_KEYS in settingsMigrationState.ts).
 *
 * The blob copy is left in place: nothing reads it, and removing it would need a
 * CAS rewrite inside the migration path. PBI 2026-10-19-12 keeps consent out of
 * the settings export, which is the only place that copy could surface.
 */
async function promoteFoldedConsentState(port: StoragePort): Promise<void> {
    const topLevel = await port.get([...CONSENT_PROMOTE_KEYS]);
    const missing = CONSENT_PROMOTE_KEYS.filter((key) => !hasOwn(topLevel, key));
    if (missing.length === 0) return;

    const blob = (await port.get('settings'))['settings'];
    if (!isPlainRecord(blob)) return;

    const promote: Record<string, unknown> = {};
    for (const key of missing) {
        if (hasOwn(blob, key)) promote[key] = blob[key];
    }
    if (Object.keys(promote).length === 0) return;
    await port.set(promote);
}

export async function migrateToSingleSettingsObject(
    options: MigrateSettingsOptions = {},
): Promise<boolean> {
    const port = options.port ?? new ChromeStoragePort();
    const now = resolveNow(options.now);
    const tx = new StorageTransaction(port);
    // Port unification (PBI 2026-10-16-12): removal goes through the Port.
    // A Port without remove() used to fall back to chrome.storage.local
    // directly; that backdoor is removed — fail loudly instead.
    const remove = checkedRemove(port, 'migrateToSingleSettingsObject');

    // Heal profiles that an earlier run already split (PBI 2026-10-19-03). Runs
    // before the completion check on purpose: those profiles are "complete", so
    // they would otherwise never be visited again.
    await promoteFoldedConsentState(port);

    const rawState = (await port.get(SETTINGS_MIGRATED_KEY))[SETTINGS_MIGRATED_KEY];
    if (isSettingsMigrationComplete(rawState)) return false;

    // Unverified legacy records (boolean true/false, absent, corrupt) restart at
    // `pending`; a partial stage resumes from the stage it recorded.
    const parsedState = parseSettingsMigrationState(rawState);
    let stageIndex = parsedState ? MIGRATION_STAGE_ORDER.indexOf(parsedState.stage) : -1;

    const all = await port.get(null);
    const legacyKeys = Object.keys(all).filter(
        (key) => isMigratableStorageKey(key) && hasOwn(all, key),
    );
    const nested = all['settings'];
    const hasNestedSettings = isPlainRecord(nested) && Object.keys(nested).length > 0;

    const collected: Settings = {};
    for (const key of legacyKeys) assignSettingValue(collected, key as StorageKey, all[key]);
    if (Object.keys(collected).length === 0 && !hasNestedSettings) {
        for (const [key, value] of Object.entries(DEFAULT_SETTINGS)) {
            // A top-level-only key that already has a real copy must not get a
            // default in the blob: readers resolve blob first, so the default
            // would shadow the user's value (an emptied blacklist stops blocking).
            if (hasOwn(all, key) && !isMigratableStorageKey(key)) continue;
            assignSettingValue(collected, key as StorageKey, value);
        }
    }

    stageIndex = await recordStage(port, 'pending', stageIndex);
    await mergeIntoNestedSettings(tx, collected, false);

    for (let attempt = 0; attempt < MAX_REMOVE_ATTEMPTS; attempt++) {
        const snapshot = await port.get(null);
        const remaining = legacyKeys.filter((key) => hasOwn(snapshot, key));
        if (remaining.length === 0) break;

        if (!(await hasCoveringBackup(port, remaining))) {
            const backupData: Record<string, unknown> = {};
            for (const key of remaining) backupData[key] = snapshot[key];
            await writeAndVerifyBackup(port, backupData, now);
        }
        stageIndex = await recordStage(port, 'backed_up', stageIndex);

        // Re-read immediately before the destructive step. A raw key that
        // changed after the backup — or a concurrent writer that moved the
        // nested blob's CAS generation — would be deleted together with the only
        // copy of the new value, so follow the latest values and start over.
        // A key that disappeared instead is simply no longer ours to remove.
        const preRemove = await port.get(null);
        const stillPresent = remaining.filter((key) => hasOwn(preRemove, key));
        const changed = stillPresent.filter((key) => !deepEqual(preRemove[key], snapshot[key]));
        const generationDrift = (preRemove['settings_version'] ?? 0) !== (snapshot['settings_version'] ?? 0);
        if (changed.length > 0 || generationDrift) {
            const latest: Settings = {};
            for (const key of changed) assignSettingValue(latest, key as StorageKey, preRemove[key]);
            await mergeIntoNestedSettings(tx, latest, true);
            const refreshed: Record<string, unknown> = {};
            for (const key of stillPresent) refreshed[key] = preRemove[key];
            await writeAndVerifyBackup(port, refreshed, now);
            continue;
        }

        await remove(stillPresent);
        stageIndex = await recordStage(port, 'legacy_removed', stageIndex);
    }

    // Completion is recorded last, and only once nothing migratable is left.
    // Any earlier failure propagates with the state still short of `completed`,
    // which is what makes the next start retry instead of trusting the record.
    const finalAll = await port.get(null);
    if (legacyKeys.some((key) => hasOwn(finalAll, key))) return false;
    await recordStage(port, 'completed', stageIndex);
    return true;
}

export async function tryRestoreFromBackup(port: StoragePort = new ChromeStoragePort()): Promise<Settings | null> {
    return restoreLatestSettingsBackup(port);
}

/**
 * Clock seam for the backup expiry cutoff (PBI 19). Same seam as
 * MigrateSettingsOptions.now: cleanupExpiredSettingsBackups read Date.now()
 * directly, which forced a real clock into any test of the expiry boundary.
 * Defaults to `Date.now`, so production behaviour is unchanged.
 */
export interface CleanupExpiredSettingsBackupsOptions {
    now?: () => number;
}

export async function cleanupExpiredSettingsBackups(
    port: StoragePort = new ChromeStoragePort(),
    options: CleanupExpiredSettingsBackupsOptions = {},
): Promise<void> {
    const all = await port.get(null);
    const now = resolveNow(options.now);
    const cutoff = now() - BACKUP_RETENTION_DAYS * DAY_MS;
    const expiredKeys = listSettingsBackupKeys(all).filter((k) => {
        const entry = all[k] as { createdAt?: number } | undefined;
        return typeof entry?.createdAt === 'number' && entry.createdAt < cutoff;
    });
    if (expiredKeys.length > 0) {
        await checkedRemove(port, 'cleanupExpiredSettingsBackups')(expiredKeys);
    }
}
