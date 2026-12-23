// @layer 1 — Infrastructure (depends on Layer 0/1 storage siblings only)
/**
 * storage/settingsMigration.ts — facade.
 *
 * Public entry of the settings migration cluster (PBI 2026-12-03-10 split of
 * the former 831-line monolith, following the encryptionSession split
 * precedent PBI 2026-11-28-04). Responsibilities now live in sibling modules
 * with a one-way dependency graph (pinned by
 * settingsMigration-cluster-deps.test.ts):
 *
 * - settingsMigrationState.ts     `settings_migrated` record + stage machine + key classification
 * - settingsMigrationRunner.ts    migrate/backup/remove/verify orchestration over a StoragePort
 * - apiKeyMigration.ts            API_KEY_FIELDS + legacy-100k decrypt fallback + pure decrypt core
 * - providerLoopbackMigration.ts  one-time loopback origin confirmation seeding
 *
 * This facade re-exports the exact public surface the monolith had. Public
 * consumers keep importing this module (facade decision recorded in the PBI:
 * the 5 production consumer files and the test suites are unchanged). The
 * storage key contract — SETTINGS_MIGRATED_KEY, the ApplyMigrationsOptions
 * boolean-compat contract and the blob/key shapes — is unchanged.
 */

// Backup key prefix: owned by settingsBackup.ts, re-exported here because the
// monolith did (settingsStore-backup.test.ts imports it from this path).
export { LEGACY_SETTINGS_BACKUP_KEY } from './settingsBackup.js';

export {
    SETTINGS_MIGRATED_KEY,
    SETTINGS_MIGRATION_SCHEMA_VERSION,
    CONSENT_RECORD_KEYS,
    CONSENT_PROMOTE_KEYS,
    type SettingsMigrationStage,
    type SettingsMigrationState,
    parseSettingsMigrationState,
    isSettingsMigrationComplete,
    isSettingsBlobAuthoritative,
    isMigratableStorageKey,
} from './settingsMigrationState.js';

export {
    type MigrateSettingsOptions,
    migrateToSingleSettingsObject,
    tryRestoreFromBackup,
    type CleanupExpiredSettingsBackupsOptions,
    cleanupExpiredSettingsBackups,
} from './settingsMigrationRunner.js';

export {
    API_KEY_FIELDS,
    type LegacyDecryptFallbackOptions,
    type ApplyMigrationsOptions,
    type ApplyMigrationsResult,
    applyMigrationsAndDecrypt,
    applyMigrationsAndDecryptWithReEncrypt,
} from './apiKeyMigration.js';

export { migrateLoopbackProviderOriginConfirmations, migrateCustomProviderOriginConfirmations } from './providerLoopbackMigration.js';
