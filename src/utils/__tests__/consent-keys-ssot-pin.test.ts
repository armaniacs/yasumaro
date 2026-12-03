/**
 * consent-keys-ssot-pin.test.ts — PBI 2026-12-03-18.
 *
 * Diff-0 pin, written BEFORE the consent-key SSOT lands (implementation step 1
 * of the PBI): the three hand-managed consent key lists are frozen here as
 * literals, and the observable key sets of every consumer must equal them
 * exactly. The SSOT refactor (one list plus derived projections in
 * utils/storage) has to keep this file's assertions green WITHOUT
 * modification — any key-set drift fails here before it can become a privacy
 * hole (PBI 2026-10-19-12 threat model: an export must not carry a consent
 * grant, an import must not restore one, and the migration must not fold the
 * unit away from its top-level readers).
 *
 * Verified set relation (2026-12-03 diagnosis, see the PBI):
 *   TOP_LEVEL_ONLY_KEYS consent part (4 keys) == CONSENT_RECORD_KEYS (4 keys)
 *   CONSENT_TOP_LEVEL_KEYS (3 keys) == CONSENT_RECORD_KEYS minus
 *   PRIVACY_CONSENT_VERSION — an inclusion relation, not equality: the ack
 *   version is migration-allowlisted but deliberately not promoted.
 *
 * The probes go through the public API only (exportSettings, importSettings,
 * isMigratableStorageKey, migrateToSingleSettingsObject), so they pin the
 * behavior on both sides of the refactor instead of reaching into private
 * list symbols.
 */
import { beforeEach, afterEach, describe, expect, it, vi } from 'vitest';

const mockLogError = vi.hoisted(() => vi.fn(async () => {}));
const mockLogInfo = vi.hoisted(() => vi.fn(async () => {}));
const mockLogWarn = vi.hoisted(() => vi.fn(async () => {}));
const mockRepoGetAll = vi.hoisted(() => vi.fn(async () => ({})));
const mockRepoSetAll = vi.hoisted(() => vi.fn(async (_patch: Record<string, unknown>) => {}));
const mockSigner = vi.hoisted(() => {
  const sign = async (data: string) => `test-sig:${data}`;
  return {
    sign: vi.fn(sign),
    verify: vi.fn(async (data: string, sig: string) => sig === (await sign(data))),
  };
});

vi.mock('../logger/api.js', () => ({
  logError: mockLogError,
  logInfo: mockLogInfo,
  logWarn: mockLogWarn,
}));

vi.mock('../storage/SettingsRepository.js', () => ({
  settingsRepository: { getAll: mockRepoGetAll, setAll: mockRepoSetAll },
}));

vi.mock('../storage/encryptionSession.js', async (importOriginal) => {
  const actual = (await importOriginal()) as Record<string, unknown>;
  return { ...actual, exportHmacSigner: mockSigner };
});

import { EXPORT_VERSION, exportSettings, importSettings } from '../settingsExportImport.js';
import { exportHmacSigner } from '../storage/encryptionSession.js';
import {
  CONSENT_PROMOTE_KEYS as SSOT_CONSENT_PROMOTE_KEYS,
  CONSENT_RECORD_KEYS as SSOT_CONSENT_RECORD_KEYS,
  SETTINGS_MIGRATED_KEY,
  SETTINGS_MIGRATION_SCHEMA_VERSION,
  isMigratableStorageKey,
  migrateToSingleSettingsObject,
} from '../storage/settingsMigration.js';
import { InMemoryStoragePort } from '../storage/storagePort.js';
import { DEFAULT_SETTINGS } from '../storage/defaults.js';
import { API_KEY_FIELDS } from '../storage/settingsMigration.js';
import { StorageKeys } from '../storage/types.js';

/* ------------------------------------------------------------------ frozen literals */

/** The consent record: never exported, never imported (settingsExportImport.ts). */
const PIN_CONSENT_RECORD_KEYS = [
  StorageKeys.PRIVACY_CONSENT,
  StorageKeys.PRIVACY_CONSENT_VERSION,
  StorageKeys.PRIVACY_CONSENT_DENIED_COUNT,
  StorageKeys.PRIVACY_CONSENT_LAST_DENIAL_TIME,
] as const;

/** The promote list: the record minus the ack version (settingsMigrationRunner.ts). */
const PIN_CONSENT_PROMOTE_KEYS = [
  StorageKeys.PRIVACY_CONSENT,
  StorageKeys.PRIVACY_CONSENT_DENIED_COUNT,
  StorageKeys.PRIVACY_CONSENT_LAST_DENIAL_TIME,
] as const;

/** Legacy-migration evidence: exported but ignored on import. */
const PIN_MIGRATION_EVIDENCE_KEYS = [StorageKeys.PRIVACY_MODE, StorageKeys.PII_CONFIRMATION_UI] as const;

const CONFIRMED_KEY = StorageKeys.CONFIRMED_PROVIDER_ORIGINS as string;

/** A consent record whose values cannot be confused with any default. */
const CONSENT_RECORD_VALUES: Record<string, unknown> = {
  [StorageKeys.PRIVACY_CONSENT]: {
    granted: true,
    version: '2.0',
    grantedAt: '2026-12-03T00:00:00.000Z',
  },
  [StorageKeys.PRIVACY_CONSENT_VERSION]: '9.9-pin',
  [StorageKeys.PRIVACY_CONSENT_DENIED_COUNT]: 7,
  [StorageKeys.PRIVACY_CONSENT_LAST_DENIAL_TIME]: 1_760_000_000_000,
};

function sorted(values: Iterable<string>): string[] {
  return [...values].sort();
}

/* --------------------------------------------------- set relation of the frozen lists */

describe('consent key set relation (verified 2026-12-03, frozen by PBI 2026-12-03-18)', () => {
  it('the migration top-level allowlist covers the whole consent record (4 = 4)', () => {
    for (const key of PIN_CONSENT_RECORD_KEYS) {
      // A consent key that became migratable would be folded into the blob on
      // the next migration run and vanish for its top-level readers.
      expect(isMigratableStorageKey(key), `${key} must stay top-level`).toBe(false);
    }
  });

  it('the promote list is the consent record minus the ack version (4 ⊃ 3)', () => {
    expect(sorted(PIN_CONSENT_PROMOTE_KEYS)).toEqual(
      sorted(PIN_CONSENT_RECORD_KEYS.filter((key) => key !== StorageKeys.PRIVACY_CONSENT_VERSION)),
    );
  });
});

/* ------------------------------------------------------------- export strip diff-0 pin */

describe('diff-0 pin: export strip set', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mockRepoGetAll.mockResolvedValue({ ...(DEFAULT_SETTINGS as Record<string, unknown>) });
  });

  /** Capture the exported file content through the Blob/URL/anchor seam. */
  function captureExport(): { text: () => string } {
    const written: string[] = [];
    class CapturingBlob {
      constructor(parts: BlobPart[]) {
        written.push(String(parts[0]));
      }
    }
    const link = {
      href: '',
      download: '',
      style: { display: '' },
      click: vi.fn(),
    };
    vi.stubGlobal('Blob', CapturingBlob);
    vi.stubGlobal('URL', {
      createObjectURL: vi.fn(() => 'blob:captured'),
      revokeObjectURL: vi.fn(),
    });
    vi.stubGlobal('document', {
      createElement: vi.fn(() => link),
      body: { appendChild: vi.fn(), removeChild: vi.fn() },
    });
    return {
      text: () => {
        expect(written).toHaveLength(1);
        return written[0] ?? '';
      },
    };
  }

  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it('export removes exactly the consent record + device-local security state + API keys', async () => {
    const input: Record<string, unknown> = {
      ...(DEFAULT_SETTINGS as Record<string, unknown>),
      ...CONSENT_RECORD_VALUES,
      [CONFIRMED_KEY]: { gemini: ['https://example.com'] },
      ...Object.fromEntries(API_KEY_FIELDS.map((field) => [field, `${field}-value`])),
    };
    const exported = captureExport();

    await exportSettings();

    const parsed = JSON.parse(exported.text()) as { settings: Record<string, unknown> };

    // Full set difference, not just absence: nothing extra may be stripped
    // and nothing stripped may come back. (DEFAULT_SETTINGS itself contains
    // three of the consent keys, so the payload legitimately lacks them.)
    const removed = sorted(Object.keys(input).filter((key) => !(key in parsed.settings)));
    expect(removed).toEqual(
      sorted([...PIN_CONSENT_RECORD_KEYS, CONFIRMED_KEY, ...API_KEY_FIELDS]),
    );
    for (const key of [...PIN_CONSENT_RECORD_KEYS, CONFIRMED_KEY]) {
      expect(parsed.settings, `export must not carry ${key}`).not.toHaveProperty(key);
    }

    // Unrelated settings still travel, including those the required-key
    // contract depends on.
    expect(parsed.settings).toHaveProperty('obsidian_host');
    expect(parsed.settings).toHaveProperty(StorageKeys.PRIVACY_MODE);
  });
});

/* ------------------------------------------------------------- import ignore diff-0 pin */

describe('diff-0 pin: import ignore set', () => {
  function payload(settings: Record<string, unknown>, apiKeyExcluded: boolean): Record<string, unknown> {
    return {
      version: EXPORT_VERSION,
      exportedAt: new Date().toISOString(),
      settings,
      apiKeyExcluded,
    };
  }

  async function signedJson(body: Record<string, unknown>): Promise<string> {
    const { signature: _ignored, ...rest } = body;
    const dataJson = JSON.stringify(rest, null, 2);
    const signature = await exportHmacSigner.sign(dataJson);
    return JSON.stringify({ ...rest, signature });
  }

  function savedPatch(): Record<string, unknown> {
    expect(mockRepoSetAll).toHaveBeenCalledTimes(1);
    return mockRepoSetAll.mock.calls[0]![0] as Record<string, unknown>;
  }

  beforeEach(() => {
    vi.clearAllMocks();
    mockRepoGetAll.mockResolvedValue({ ...(DEFAULT_SETTINGS as Record<string, unknown>) });
  });

  it('import ignores exactly the consent record + migration evidence + security state', async () => {
    const payloadSettings: Record<string, unknown> = {
      ...(DEFAULT_SETTINGS as Record<string, unknown>),
      ...CONSENT_RECORD_VALUES,
      [StorageKeys.PRIVACY_MODE]: 'full_pipeline',
      [StorageKeys.PII_CONFIRMATION_UI]: true,
      [CONFIRMED_KEY]: { gemini: ['https://example.com'] },
    };
    for (const field of API_KEY_FIELDS) {
      delete payloadSettings[field];
    }

    const result = (await importSettings(await signedJson(payload(payloadSettings, true)))) as unknown as Record<
      string,
      unknown
    >;

    expect(result).not.toBeNull();
    // Full set difference on both the returned object and the saved patch.
    // Nothing extra may be ignored and nothing ignored may survive; note
    // DEFAULT_SETTINGS itself carries the consent counters/version and the
    // evidence keys, so those legitimately drop out of the result.
    for (const stripped of [result, savedPatch()]) {
      const removed = sorted(Object.keys(payloadSettings).filter((key) => !(key in stripped)));
      expect(removed).toEqual(
        sorted([...PIN_CONSENT_RECORD_KEYS, ...PIN_MIGRATION_EVIDENCE_KEYS, CONFIRMED_KEY]),
      );
      for (const key of [...PIN_CONSENT_RECORD_KEYS, ...PIN_MIGRATION_EVIDENCE_KEYS, CONFIRMED_KEY]) {
        expect(stripped, `import must not persist ${key}`).not.toHaveProperty(key);
      }
    }
  });
});

/* ------------------------------------------------------------- migration promote diff-0 pin */

describe('diff-0 pin: migration promote set', () => {
  it('a completed migration promotes exactly the consent unit minus the ack version', async () => {
    const folded = {
      [StorageKeys.PRIVACY_CONSENT]: CONSENT_RECORD_VALUES[StorageKeys.PRIVACY_CONSENT],
      [StorageKeys.PRIVACY_CONSENT_VERSION]: CONSENT_RECORD_VALUES[StorageKeys.PRIVACY_CONSENT_VERSION],
      [StorageKeys.PRIVACY_CONSENT_DENIED_COUNT]: CONSENT_RECORD_VALUES[StorageKeys.PRIVACY_CONSENT_DENIED_COUNT],
      [
        StorageKeys.PRIVACY_CONSENT_LAST_DENIAL_TIME
      ]: CONSENT_RECORD_VALUES[StorageKeys.PRIVACY_CONSENT_LAST_DENIAL_TIME],
    };
    const port = new InMemoryStoragePort();
    port.seed({
      settings: { ...folded },
      [SETTINGS_MIGRATED_KEY]: {
        schemaVersion: SETTINGS_MIGRATION_SCHEMA_VERSION,
        stage: 'completed',
      },
    });
    const before = await port.get(null);

    // The heal runs even on a completed profile (before the completion check).
    await expect(migrateToSingleSettingsObject({ port })).resolves.toBe(false);

    const after = await port.get(null);

    // Exactly the promote set gained a top-level copy — nothing more.
    const gained = sorted(Object.keys(after).filter((key) => !(key in before)));
    expect(gained).toEqual(sorted([...PIN_CONSENT_PROMOTE_KEYS]));

    // The promoted values are the folded ones.
    for (const key of PIN_CONSENT_PROMOTE_KEYS) {
      expect(after[key]).toEqual(folded[key]);
    }

    // The asymmetry: the ack version is allowlisted but never promoted — no
    // profile can hold a folded copy of it (the pre-allowlist *_version rule
    // kept it top-level), so promoting it would fabricate state.
    expect(after[StorageKeys.PRIVACY_CONSENT_VERSION]).toBeUndefined();

    // The blob copies stay in place (nothing reads them; the export strip is
    // the only path that could surface them).
    const blob = after['settings'] as Record<string, unknown>;
    for (const key of PIN_CONSENT_RECORD_KEYS) {
      expect(blob[key]).toEqual(folded[key]);
    }
  });
});

/* ------------------------------------- SSOT shape (added when the SSOT landed) */

describe('SSOT shape: the derived lists equal the frozen literals', () => {
  it('CONSENT_RECORD_KEYS (the SSOT) equals the frozen consent record', () => {
    expect(sorted([...SSOT_CONSENT_RECORD_KEYS])).toEqual(sorted([...PIN_CONSENT_RECORD_KEYS]));
  });

  it('CONSENT_PROMOTE_KEYS derives the frozen promote list from the SSOT', () => {
    expect(sorted([...SSOT_CONSENT_PROMOTE_KEYS])).toEqual(sorted([...PIN_CONSENT_PROMOTE_KEYS]));
    // The documented inclusion relation: promote = record minus the ack version.
    expect(sorted([...SSOT_CONSENT_PROMOTE_KEYS])).toEqual(
      sorted([...SSOT_CONSENT_RECORD_KEYS].filter((key) => key !== StorageKeys.PRIVACY_CONSENT_VERSION)),
    );
  });

  it('every SSOT consent key stays non-migratable (allowlist derives from the SSOT)', () => {
    for (const key of SSOT_CONSENT_RECORD_KEYS) {
      expect(isMigratableStorageKey(key), `${key} must stay top-level`).toBe(false);
    }
  });
});
