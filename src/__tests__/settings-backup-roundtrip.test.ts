/**
 * settings-backup-roundtrip.test.ts
 *
 * Pushes a non-default value for every restorable setting through the real
 * export and import entry points and requires it to come back. Key sets are
 * derived from the source tables, so a new setting joins automatically.
 */
import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';

vi.mock('../utils/crypto/cryptoParams.js', async (importOriginal) => {
  const actual = await importOriginal<typeof import('../utils/crypto/cryptoParams.js')>();
  return {
    ...actual,
    CRYPTO_PARAMS: { ...actual.CRYPTO_PARAMS, PBKDF2_ITERATIONS: 1_000, LEGACY_PBKDF2_ITERATIONS: 100 },
  };
});

const downloads = vi.hoisted(() => [] as string[]);

vi.mock('../utils/exportDownload.js', async (importOriginal) => ({
  ...(await importOriginal<typeof import('../utils/exportDownload.js')>()),
  downloadJsonFile: (json: string) => {
    downloads.push(json);
  },
}));

vi.mock('../dashboard/exportLogsService.js', () => ({
  exportDb: async () => new Blob([new Uint8Array([1, 2, 3])]),
}));

vi.mock('../dashboard/dashboardSqliteService.js', () => ({
  restoreDb: async () => ({ data: undefined }),
  isServiceError: (r: unknown) => typeof r === 'object' && r !== null && 'error' in r,
}));

import {
  exportSettings,
  importSettings,
  exportEncryptedSettings,
  importEncryptedSettings,
} from '../utils/settingsExportImport.js';
import { exportEncryptedBackup, importEncryptedBackup } from '../dashboard/encryptedBackupService.js';
import { settingsRepository } from '../utils/storage/SettingsRepository.js';
import { DEFAULT_SETTINGS } from '../utils/storage/defaults.js';
import { RESTORABLE_KEY_SPECS, type RestorableKeySpec } from '../utils/storage/restorableSettings.js';
import {
  API_KEY_FIELDS,
  CONSENT_RECORD_KEYS,
  SETTINGS_MIGRATED_KEY,
  SETTINGS_MIGRATION_SCHEMA_VERSION,
} from '../utils/storage/settingsMigration.js';
import { StorageKeys, type Settings } from '../utils/storage/types.js';
import { setSecretKeyStorageOverride } from '../utils/crypto/secretWrappingKey.js';
import { getWebCrypto } from '../utils/crypto/primitives.js';

const PASSWORD = 'roundtrip-password';
const defaults = DEFAULT_SETTINGS as Readonly<Record<string, unknown>>;
const specs: Readonly<Record<string, RestorableKeySpec>> = RESTORABLE_KEY_SPECS;

/** Keys whose reader or importer rejects arbitrary values, so a legal non-default is needed. */
const SHAPED_VALUES: Readonly<Record<string, unknown>> = {
  [StorageKeys.PRIVACY_MODE]: 'local_only',
  [StorageKeys.UBLOCK_RULES]: {
    blockDomains: ['roundtrip.example'],
    exceptionDomains: ['allowed.example'],
    metadata: { importedAt: 1, ruleCount: 2 },
  },
};

/** Exclusions of the settings-file flows that no source table classifies. */
const SETTINGS_FILE_IGNORED_KEYS: readonly string[] = [
  // Evidence for the legacy consent auto-grant; an imported file must not forge it.
  StorageKeys.PRIVACY_MODE,
  StorageKeys.PII_CONFIRMATION_UI,
  // Origin confirmations are grants given on one device only.
  StorageKeys.CONFIRMED_PROVIDER_ORIGINS,
];

const settingsFileExcluded = new Set<string>([
  ...API_KEY_FIELDS,
  ...CONSENT_RECORD_KEYS,
  ...SETTINGS_FILE_IGNORED_KEYS,
]);

// The full backup flow derives its keys from the restore table alone, so it
// cannot detect a setting that was never registered there.
const restorableKeys = Object.keys(RESTORABLE_KEY_SPECS);
const settingsFileKeys = [...new Set([...Object.keys(DEFAULT_SETTINGS), ...restorableKeys])].filter(
  (key) => !settingsFileExcluded.has(key),
);

function nonDefaultValue(key: string): unknown {
  if (key in SHAPED_VALUES) return SHAPED_VALUES[key];
  const current = defaults[key];
  const spec = specs[key];
  const type =
    spec?.type ??
    (Array.isArray(current) ? 'array' : current === null || current === undefined ? undefined : typeof current);

  if (type === 'boolean') return current !== true;
  if (type === 'number' || (type === undefined && spec?.range)) {
    const base = typeof current === 'number' ? current : (spec?.range?.min ?? 0);
    return spec?.range && base + 1 > spec.range.max ? base - 1 : base + 1;
  }
  if (type === 'array' || type === 'string[]') {
    return [...(Array.isArray(current) ? current : []), `rt-${key}`];
  }
  if (type === 'object') return { ...(current as object | null | undefined), roundTripMarker: key };
  return `rt-${key}`;
}

async function readAll(): Promise<Record<string, unknown>> {
  settingsRepository.clearCache();
  return (await settingsRepository.getAll()) as unknown as Record<string, unknown>;
}

/** Drops only the probed keys so signing and encryption material survives for the import. */
async function forgetKeys(keys: readonly string[]): Promise<void> {
  const stored = await chrome.storage.local.get('settings');
  const blob = { ...(stored['settings'] as Record<string, unknown>) };
  for (const key of keys) delete blob[key];
  await chrome.storage.local.set({ settings: blob });
}

interface Flow {
  name: string;
  keys: readonly string[];
  transfer: (beforeImport: () => Promise<void>) => Promise<void>;
}

const flows: readonly Flow[] = [
  {
    name: 'signed settings file (exportSettings / importSettings)',
    keys: settingsFileKeys,
    transfer: async (beforeImport) => {
      await exportSettings();
      expect(downloads).toHaveLength(1);
      await beforeImport();
      expect(await importSettings(downloads[0]!)).not.toBeNull();
    },
  },
  {
    name: 'encrypted settings file (exportEncryptedSettings / importEncryptedSettings)',
    keys: settingsFileKeys,
    transfer: async (beforeImport) => {
      const exported = await exportEncryptedSettings(PASSWORD);
      expect(exported.success).toBe(true);
      await beforeImport();
      expect(await importEncryptedSettings(JSON.stringify(exported.encryptedData), PASSWORD)).not.toBeNull();
    },
  },
  {
    name: 'encrypted full backup (exportEncryptedBackup / importEncryptedBackup)',
    keys: restorableKeys,
    transfer: async (beforeImport) => {
      const envelope = await exportEncryptedBackup(PASSWORD);
      await beforeImport();
      const result = await importEncryptedBackup(envelope, PASSWORD);
      expect(result.error).toBeUndefined();
      expect(result.success).toBe(true);
    },
  },
];

describe('settings backup round trip', () => {
  beforeEach(async () => {
    downloads.length = 0;
    settingsRepository.clearCache();
    // Node has no IndexedDB, where the wrapping key of the signing secret lives.
    const kek = await getWebCrypto().subtle.generateKey({ name: 'AES-GCM', length: 256 }, false, [
      'encrypt',
      'decrypt',
    ]);
    setSecretKeyStorageOverride({ get: async () => kek, put: async () => {} });
    await chrome.storage.local.set({
      [SETTINGS_MIGRATED_KEY]: { schemaVersion: SETTINGS_MIGRATION_SCHEMA_VERSION, stage: 'completed' },
    });
  });

  afterEach(() => {
    setSecretKeyStorageOverride(null);
  });

  describe.each(flows)('$name', ({ keys, transfer }) => {
    async function roundTrip(probed: readonly string[]) {
      expect(probed.length).toBeGreaterThan(0);
      const seeded = Object.fromEntries(probed.map((key) => [key, nonDefaultValue(key)]));
      expect(probed.filter((key) => JSON.stringify(seeded[key]) === JSON.stringify(defaults[key]))).toEqual([]);
      await settingsRepository.setAll(seeded as unknown as Partial<Settings>);

      await transfer(async () => {
        await forgetKeys(probed);
        const forgotten = await readAll();
        expect(probed.filter((key) => JSON.stringify(forgotten[key]) === JSON.stringify(seeded[key]))).toEqual([]);
      });

      const restored = await readAll();
      return { seeded, restored: Object.fromEntries(probed.map((key) => [key, restored[key]])) };
    }

    // ublock_rules is a cache derived from ublock_sources: the read path empties
    // it whenever sources exist, so the two cannot be probed together.
    it('restores a non-default value for every restorable key', async () => {
      const { seeded, restored } = await roundTrip(keys.filter((key) => key !== StorageKeys.UBLOCK_RULES));
      expect(restored).toEqual(seeded);
    });

    it('restores rules-only uBlock data when no sources exist', async () => {
      const { seeded, restored } = await roundTrip(keys.filter((key) => key === StorageKeys.UBLOCK_RULES));
      expect(restored).toEqual(seeded);
    });
  });
});
