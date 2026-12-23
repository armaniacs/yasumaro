/**
 * deferredMigrations.ts
 * Extracted from service-worker.ts (PBI-05).
 * Runs SessionStore + SQLite data migrations once before the first message
 * handler invocation, instead of at SW startup (which raced with E2E tests).
 */

import { ErrorCode } from '../utils/logger/types.js';
import { logInfo, logError } from '../utils/logger/api.js';
import { errorMessage } from '../utils/errorUtils.js';
import {
  migrateToSingleSettingsObject,
  migrateLoopbackProviderOriginConfirmations,
  migrateCustomProviderOriginConfirmations,
} from '../utils/storage/settingsMigration.js';
import { migrateLegacyPendingPagesKey } from '../utils/pendingStorage.js';
import { SessionStore } from './scheduling/sessionStore.js';
import { MigrationService } from './migrationService.js';
import type { SqliteClient } from './sqlite/offscreenGateway.js';

async function runMigration(): Promise<void> {
  try {
    const migrated = await migrateToSingleSettingsObject();
    if (migrated) {
      logInfo('Settings migrated to single object', { migrated: true }, 'service-worker');
    }
  } catch (e) {
    logError(
      'Failed to migrate settings',
      { error: errorMessage(e) },
      ErrorCode.STORAGE_MIGRATION_FAILURE,
      'service-worker'
    );
  }

  await migrateLegacyPendingPagesKey();

  try {
    const seeded = await migrateLoopbackProviderOriginConfirmations();
    if (seeded) {
      logInfo('Loopback provider origins grandfathered', { seeded: true }, 'service-worker');
    }
  } catch (e) {
    logError(
      'Failed to migrate loopback provider origins',
      { error: errorMessage(e) },
      ErrorCode.STORAGE_MIGRATION_FAILURE,
      'service-worker'
    );
  }

  try {
    const seeded = await migrateCustomProviderOriginConfirmations();
    if (seeded) {
      logInfo('Custom provider origins grandfathered', { seeded: true }, 'service-worker');
    }
  } catch (e) {
    logError(
      'Failed to migrate custom provider origins',
      { error: errorMessage(e) },
      ErrorCode.STORAGE_MIGRATION_FAILURE,
      'service-worker'
    );
  }
}

export function createDeferredMigrationRunner(sqliteClient: SqliteClient): () => Promise<void> {
  let ran = false;

  return async () => {
    if (ran) return;
    ran = true;
    try {
      // NOTE: `ran` is reset on failure so a transient error does not
      // permanently block retries within the same service worker generation.
      await runMigration();
      SessionStore.migrateFromLocalStorage().catch((err) => {
        logError('SessionStore migration failed', { error: errorMessage(err) }, ErrorCode.STORAGE_MIGRATION_FAILURE, 'service-worker');
      });
      const migrationService = new MigrationService(sqliteClient);
      await migrationService.run();
      const needsRecovery = await migrationService.needsOpfsRecoveryMigration();
      if (needsRecovery) {
        logInfo('OPFS recovery migration triggered', {}, 'service-worker');
        const result = await migrationService.migrateOpfsRecovery();
        if (result.success) {
          logInfo('OPFS recovery completed', { migrated: result.migrated }, 'service-worker');
        } else {
          logError('OPFS recovery failed', { error: result.error || 'Unknown error' }, ErrorCode.STORAGE_MIGRATION_FAILURE, 'service-worker');
        }
      }
    } catch (err) {
      ran = false;
      logError('Deferred startup migration failed', { error: errorMessage(err) }, ErrorCode.STORAGE_MIGRATION_FAILURE, 'service-worker');
    }
  };
}
