// @layer 1 — Infrastructure
/**
 * storage/settingsMigrationState.ts
 *
 * Pure state machine of the settings migration (PBI 2026-12-03-10 split of the
 * former 831-line settingsMigration.ts, following the encryptionSession split
 * precedent PBI 2026-11-28-04): the `settings_migrated` record contract, stage
 * ordering, completion semantics, and the top-level-key classification that
 * decides what may be folded into the `settings` blob.
 *
 * No I/O lives here: the runner (settingsMigrationRunner.ts) drives storage
 * through a StoragePort, the decrypt core is apiKeyMigration.ts and the
 * loopback pre-approval is providerLoopbackMigration.ts. The public surface is
 * re-exported by the settingsMigration.ts facade, which production consumers
 * keep importing.
 */

import { StorageKeys } from './types.js';
import { STORAGE_KEY_VALUES } from './settingsBackup.js';

export const SETTINGS_MIGRATED_KEY = 'settings_migrated';

/**
 * Explicit migration schema version. Version 1 is the unversioned boolean
 * contract: it recorded completion *before* the backup existed, so a Service
 * Worker torn down between the nested-settings write and the legacy-key removal
 * left the flag set with neither a backup nor the raw keys — the migration could
 * never run again and the settings were lost. Version 2 records the stage the
 * run reached and records completion last, so an interrupted run always leaves
 * "not completed" behind and is retried on the next start.
 */
export const SETTINGS_MIGRATION_SCHEMA_VERSION = 2;

export type SettingsMigrationStage = 'pending' | 'backed_up' | 'legacy_removed' | 'completed';

export interface SettingsMigrationState {
    schemaVersion: number;
    stage: SettingsMigrationStage;
}

/** Ordered so a resumed run can never move the recorded stage backwards. */
const MIGRATION_STAGE_ORDER: readonly SettingsMigrationStage[] = [
    'pending',
    'backed_up',
    'legacy_removed',
    'completed',
];

function isSettingsMigrationStage(value: unknown): value is SettingsMigrationStage {
    return typeof value === 'string' && (MIGRATION_STAGE_ORDER as readonly string[]).includes(value);
}

/**
 * Parse whatever `settings_migrated` holds. A bare stage string is accepted as
 * schema version 1 (an unversioned stage record cannot be trusted as complete).
 * Anything else — the legacy boolean, `false`, a corrupt object — is unverified
 * and left for the repair path.
 */
export function parseSettingsMigrationState(raw: unknown): SettingsMigrationState | null {
    if (isSettingsMigrationStage(raw)) {
        return { schemaVersion: 1, stage: raw };
    }
    if (raw !== null && typeof raw === 'object') {
        const record = raw as { schemaVersion?: unknown; stage?: unknown };
        if (typeof record.schemaVersion === 'number' && isSettingsMigrationStage(record.stage)) {
            return { schemaVersion: record.schemaVersion, stage: record.stage };
        }
    }
    return null;
}

/**
 * Completion, as the migration entry sees it.
 *
 * The legacy boolean `true` counts as complete. It is the record every install
 * that predates this schema has, and re-running the migration for those installs
 * is not safe: it relocates keys into the `settings` blob and deletes the raw
 * copy, while a number of owning modules (`privacyConsent.ts`,
 * `recordingTriggerManager.ts`, `urlWhitelist.ts`, the offscreen migration
 * state, …) still read their key straight from `chrome.storage.local` and have
 * no blob-side reader. Re-running therefore silently drops that state — the
 * privacy consent modal comes back, recording triggers reset, and so on.
 *
 * A *partial* stage record is truthy and would pass a truthiness check, which is
 * exactly the bug the stage machine replaces: those still resume, because the
 * stage names the step to continue from.
 *
 * Auditing which keys may be relocated at all is PBI 2026-09-25-18.
 */
export function isSettingsMigrationComplete(raw: unknown): boolean {
    if (raw === true) return true;
    const state = parseSettingsMigrationState(raw);
    return state !== null && state.stage === 'completed' && state.schemaVersion >= SETTINGS_MIGRATION_SCHEMA_VERSION;
}

/**
 * Read-path predicate: is the `settings` blob the authoritative source?
 *
 * Same answer as the migration entry, and deliberately so. When the two
 * disagreed — blob trusted for reads while the migration still re-ran — the
 * migration's view won in practice, and any key it relocated became invisible
 * to the module that owned it.
 */
export function isSettingsBlobAuthoritative(raw: unknown): boolean {
    return isSettingsMigrationComplete(raw);
}

/**
 * SSOT of the device-local consent record keys (PBI 2026-12-03-18).
 *
 * The consent state is ONE unit — the signed record, its acknowledged policy
 * version and the denial counters — and it belongs to *this* device: an export
 * would grant consent on the target profile and a revoked export would
 * withdraw a valid grant there (PBI 2026-10-19-12), while every reader in
 * privacyConsent.ts reads the unit straight from top-level storage. Three
 * consumers used to re-enumerate the unit by hand and could drift apart on a
 * key addition; they now derive from this one list:
 *
 * - settingsExportImport.ts strips the whole unit from exports and imports;
 * - the TOP_LEVEL_ONLY_KEYS allowlist below keeps the whole unit top-level.
 *   Allowlisting only the version while the record migrated split the unit
 *   across two stores: the version said "acknowledged at vX" while the record
 *   read as absent, so the modal came back and the recording gate blocked;
 * - CONSENT_PROMOTE_KEYS (settingsMigrationRunner.ts) promotes folded copies
 *   back out — the unit minus the ack version. The version is deliberately
 *   NOT promoted: the pre-allowlist `key.includes('_version')` rule kept every
 *   *_version key top-level, so no profile can hold a folded version copy and
 *   promoting it would fabricate state. That asymmetry is intentional; do not
 *   flatten it away.
 *
 * Declared without a type annotation on purpose: the raw-owned-keys audit pin
 * resolves the `...CONSENT_RECORD_KEYS` spread by parsing this array literal
 * out of the module source, and a `string[]` annotation would put a `[` before
 * the literal (raw-owned-keys-audit-pin.test.ts).
 */
export const CONSENT_RECORD_KEYS = [
    StorageKeys.PRIVACY_CONSENT,
    StorageKeys.PRIVACY_CONSENT_VERSION,
    StorageKeys.PRIVACY_CONSENT_DENIED_COUNT,
    StorageKeys.PRIVACY_CONSENT_LAST_DENIAL_TIME,
] as const;

/**
 * The promote projection of CONSENT_RECORD_KEYS: the consent unit minus the
 * acknowledged-version key (see the SSOT comment above for why the version is
 * deliberately absent). Consumed by promoteFoldedConsentState() in
 * settingsMigrationRunner.ts.
 */
export const CONSENT_PROMOTE_KEYS: readonly string[] = CONSENT_RECORD_KEYS.filter(
    (key) => key !== StorageKeys.PRIVACY_CONSENT_VERSION,
);

/**
 * Keys that stay at the top level of `chrome.storage.local` even though they are
 * ordinary `StorageKeys` values. This is an explicit allowlist on purpose: the
 * previous `!key.includes('_version')` substring test also matched
 * `gemini_api_version` (a user setting the dashboard must be able to change)
 * while matching nothing about the CAS records it was meant to exclude.
 *
 * Each entry is a key whose owning module reads or writes it directly through
 * `chrome.storage.local`, so migrating it into the `settings` blob deletes the
 * only copy the owner can see.
 */
const TOP_LEVEL_ONLY_KEYS: ReadonlySet<string> = new Set<string>([
    // Keyring: re-encrypting or relocating these would strand the ciphertext.
    StorageKeys.ENCRYPTION_SALT,
    StorageKeys.ENCRYPTION_SECRET,
    StorageKeys.HMAC_SECRET,
    StorageKeys.MASTER_PASSWORD_SALT,
    StorageKeys.MASTER_PASSWORD_HASH,
    // KEK-transition anchor: must stay top-level so a restart can find the
    // new salt before auth metadata is updated. Migrating it into the blob
    // would silently break resume (the blob reader cannot see it in time).
    StorageKeys.MASTER_PASSWORD_PENDING_SALT,
    StorageKeys.MASTER_PASSWORD_PENDING_HASH,
    // Version-managed Tranco state read straight from storage
    // (trancoConsentManager.ts). Moving it into the blob would reset the
    // Tranco UI state the user already acknowledged.
    StorageKeys.TRANCO_VERSION,
    // The whole consent unit (record + ack version + denial counters),
    // derived from the CONSENT_RECORD_KEYS SSOT above (PBI 2026-12-03-18).
    // Keep the unit together: every reader in privacyConsent.ts reads it
    // straight from top-level storage, and a split across the blob and the
    // top level made the modal come back while the recording gate blocked.
    ...CONSENT_RECORD_KEYS,
    // RecordingTriggerManager reads these keys directly from top-level storage;
    // moving them into the settings blob would hide them from their owner.
    StorageKeys.RECORDING_TRIGGERS,
    StorageKeys.SNAPSHOT_INTERVAL_MINUTES,
    // Device-local trust database owned by TrustDbKernel, which persists it
    // with its own withOptimisticLock on the raw key and has no blob-side reader.
    StorageKeys.TRUST_DB,
    // AI usage counters (aiUsageTracker.ts): checkRateLimit and recordUsage
    // read/write these six keys straight from top-level storage with no
    // blob-side tier. Migrating them into the settings blob would make the
    // reader see undefined, which it cannot distinguish from "the month
    // changed", so the counters would silently reset on every migration re-run.
    // (AI_RATE_LIMIT_MAX / MAX_MONTHLY_TOKENS stay migratable: readNumberSetting
    // keeps a blob tier, so a migrated copy is still read.)
    StorageKeys.AI_USAGE_MONTH,
    StorageKeys.AI_USAGE_TOKENS_SENT,
    StorageKeys.AI_USAGE_TOKENS_RECEIVED,
    StorageKeys.AI_USAGE_REQUEST_COUNT,
    StorageKeys.AI_RATE_LIMIT_WINDOW_START,
    StorageKeys.AI_RATE_LIMIT_COUNT,
    // SQLite engine migration state (sqliteEngineHost.ts, opfsWorker/
    // migrationV2.ts, migrationBackup.ts, fallbackMigration.ts,
    // migrationState.ts, sqliteStatus.ts): every one is read, written or
    // removed directly through chrome.storage.local by its owning module and
    // has no blob-side reader. Migrating them would hide the record of the
    // engine migration (status/progress/retry/backup/done) from its owner, so
    // the engine would re-run the migration or skip recovery on the next start.
    StorageKeys.YASUMARO_MIGRATION_STATUS,
    StorageKeys.YASUMARO_MIGRATION_PROGRESS,
    StorageKeys.YASUMARO_MIGRATION_RETRY_COUNT,
    StorageKeys.OPFS_FALLBACK_MODE,
    StorageKeys.OPFS_MIGRATION_V2_DONE,
    StorageKeys.OPFS_MIGRATION_V2_LAST_ATTEMPTED_AT,
    StorageKeys.OPFS_MIGRATION_V2_COMPLETED_AT,
    StorageKeys.OPFS_MIGRATION_V2_RECORD_COUNT,
    StorageKeys.IDB_MIGRATION_V2_DONE,
    StorageKeys.IDB_MIGRATION_BACKUP,
    // Permission-ladder opt-in (contentFetchGateway.ts): the reader reads this
    // key straight from top-level storage and has no blob-side tier, so a
    // migrated copy would make the <all_urls> level of the record-flow ladder
    // permanently deny even for a profile that opted in.
    StorageKeys.ALLOW_ALL_URLS_OPT_IN,
    // Last capture outcome (PBI 2026-10-22-06 slice 2): written straight
    // from the content script, read straight by the dashboard collector —
    // neither side has a blob-tier reader, so migration would hide it.
    StorageKeys.LAST_CAPTURE_OUTCOME,
    // PBI 2026-10-31-05: gaps the raw-owned-key audit found. Each entry's
    // owning module reads or writes it directly through chrome.storage.local
    // (src/utils/storage/__tests__/raw-owned-keys-audit-pin.test.ts pins the
    // full table), so folding it deletes the only copy the owner can see.
    // Master-password auth metadata (encryptionSession.ts, authGuard.ts,
    // settingsMigration.ts, privacyConsent.ts, SettingsRepository.ts): every
    // reader reads these straight from top-level storage. Folding them would
    // make getOrCreateEncryptionKey take the anonymous path while the stored
    // ciphertext is still master-KEK-encrypted, and authGuard would report an
    // unlocked session for a locked one.
    StorageKeys.MASTER_PASSWORD_ENABLED,
    StorageKeys.MASTER_PASSWORD_KDF_ITERATIONS,
    StorageKeys.IS_LOCKED,
    // Consent-gated content storage (privacyConsent.ts): acceptConsent writes
    // it, the record-flow gate reads it straight from top-level storage.
    StorageKeys.CONTENT_STORAGE_ENABLED,
    // Device-local navigation-trail opt-in (navTrailConsent.ts): every reader
    // reads it straight from top-level storage. Deliberately absent from
    // DEFAULT_SETTINGS and the restore allowlist (device-local consent), so a
    // blob copy would be unreachable for its owner.
    StorageKeys.NAV_TRAIL_CONSENT,
    // Content-script domain-filter cache mirror (domainFilterCache.ts writes
    // it, the content script reads it straight from top-level storage): a
    // migrated copy would hide the cache from the content script until the
    // next settings write rebuilt it.
    StorageKeys.DOMAIN_FILTER_CACHE,
    StorageKeys.DOMAIN_FILTER_CACHE_TIMESTAMP,
    StorageKeys.DOMAIN_FILTER_MODE,
    // Derived allowlist mirror (allowedUrlsSync.ts): written straight from
    // top-level storage on every settings write and at startup. No reader
    // reads the stored copy today, but the owner writes it raw, so classifying
    // keeps the written copy in place instead of deleting it until the next
    // settings write recreates it.
    StorageKeys.ALLOWED_URLS,
    StorageKeys.ALLOWED_URLS_HASH,
    // Dashboard history-panel sort preference (sqliteHistoryModel.ts): the
    // panel reads and writes it straight from top-level storage, so a migrated
    // copy would reset the user's sort until the next panel sort.
    StorageKeys.HISTORY_SORT_PREFERENCE,
    // Cleansing feedback queue (aiSummaryCleaner/feedbackQueue.ts): the queue
    // reads it straight from top-level storage and the lock persists at the
    // same key, so a migrated copy would drop every pending feedback entry.
    StorageKeys.CLEANSING_FEEDBACK_QUEUE,
    // Recording pause deadline (recordingPause.ts): createChromePauseStorage
    // reads, writes and removes it straight from top-level storage, so a
    // migrated copy would resume the recording immediately.
    StorageKeys.RECORDING_PAUSED_UNTIL,
    // Domain policy (content/domainPolicyPort.ts): the content script reads
    // these through StoragePort with blob-first / top-level-fallback order
    // (blobTierRead.ts). Keeping the top-level copy means a legacy profile
    // that has not written the blob yet still blocks its blacklisted domains
    // instead of silently recording them after the fold.
    StorageKeys.DOMAIN_SUBDOMAIN_MATCHING,
    StorageKeys.DOMAIN_BLACKLIST,
    StorageKeys.SIMPLE_FORMAT_ENABLED,
    StorageKeys.UBLOCK_FORMAT_ENABLED,
]);

/**
 * A key migrates into the `settings` blob only when it is a `StorageKeys` value
 * and not on the top-level allowlist. CAS records (`settings_version`,
 * `savedUrls_version`, …), the `settings` blob itself, `settings_migrated`, the
 * `legacy_settings_backup_*` family and every other module's keys are all
 * rejected by the membership test, so no name-pattern guess is involved.
 */
export function isMigratableStorageKey(key: string): boolean {
    if (!STORAGE_KEY_VALUES.has(key)) return false;
    return !TOP_LEVEL_ONLY_KEYS.has(key);
}
