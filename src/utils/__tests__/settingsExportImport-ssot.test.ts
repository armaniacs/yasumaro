/**
 * settingsExportImport-ssot.test.ts
 * Migration equivalence + SSOT derivation rule tests for PBI 04.
 *
 * Freezes the legacy hand-written key lists as literals, inventories the
 * drift against the DEFAULT_SETTINGS-derived set, and pins the intended
 * post-refactor behavior of validateExportData. The former saveJsonToFile
 * pin follows its module: settingsExportImport.saveJsonToFile moved to
 * utils/exportDownload.ts (PBI 2026-12-03-14) and the Blob anchor revoke
 * lifecycle below now pins downloadJsonFile; the timestamped filename
 * strings are pinned in exportDownload.test.ts.
 *
 * @vitest-environment wasm-quickjs-dom
 */

import { beforeEach, describe, expect, test, vi } from 'vitest';
import { EXPORT_VERSION, LEGACY_EXPORT_VERSION, finalizeImportedSettings, validateExportData } from '../settingsExportImport.js';
import type { Settings } from '../storage/types.js';
import { DEFAULT_SETTINGS } from '../storage/defaults.js';
import { API_KEY_FIELDS } from '../storage/settingsMigration.js';

// Legacy hand-written requiredKeys snapshot (settingsExportImport.ts pre-refactor).
const LEGACY_REQUIRED_KEYS: readonly string[] = [
  'obsidian_protocol', 'obsidian_port',
  'min_visit_duration', 'min_scroll_depth',
  'gemini_model', 'obsidian_daily_path', 'ai_provider',
  'openai_base_url', 'openai_model',
  'openai_2_base_url', 'openai_2_model',
  'domain_whitelist', 'domain_blacklist', 'domain_filter_mode',
  'privacy_mode', 'pii_confirmation_ui', 'pii_sanitize_logs',
  'ublock_rules', 'ublock_sources', 'ublock_format_enabled',
  'simple_format_enabled',
];

// Legacy hand-written apiKeyKeys snapshot (settingsExportImport.ts pre-refactor).
const LEGACY_API_KEY_KEYS: readonly string[] = [
  'obsidian_api_key', 'gemini_api_key',
  'openai_api_key', 'openai_2_api_key',
];

function derivedRequiredKeys(): string[] {
  const apiKeys = new Set<string>(API_KEY_FIELDS);
  return Object.keys(DEFAULT_SETTINGS).filter((key) => !apiKeys.has(key));
}

function fullNonApiSettings(): Record<string, unknown> {
  const settings: Record<string, unknown> = { ...(DEFAULT_SETTINGS as Record<string, unknown>) };
  for (const field of API_KEY_FIELDS) {
    delete settings[field];
  }
  return settings;
}

function exportData(
  settings: Record<string, unknown>,
  apiKeyExcluded: boolean,
  version: string = EXPORT_VERSION,
): Record<string, unknown> {
  return {
    version,
    exportedAt: new Date().toISOString(),
    // Copy, not alias: assertions below read the EXPORTED payload, so a
    // production regression stripping keys must fail here instead of passing
    // off the caller's still-intact input object.
    settings: { ...settings },
    apiKeyExcluded,
  };
}

beforeEach(() => {
  Object.defineProperty(globalThis, 'URL', {
    value: {
      createObjectURL: vi.fn(() => 'blob:http://localhost/fake'),
      revokeObjectURL: vi.fn(),
    },
    writable: true,
    configurable: true,
  });
});

describe('migration equivalence: legacy hand lists vs SSOT derivation', () => {
  test('every legacy required key stays required under derivation', () => {
    const derived = new Set(derivedRequiredKeys());
    for (const key of LEGACY_REQUIRED_KEYS) {
      expect(derived.has(key), `legacy key "${key}" must remain required`).toBe(true);
    }
  });

  test('drift inventory: derivation covers keys the hand list missed', () => {
    const derived = new Set(derivedRequiredKeys());
    const drift = [...derived].filter((key) => !(LEGACY_REQUIRED_KEYS as readonly string[]).includes(key));
    expect(drift.length).toBeGreaterThan(0);
    expect(drift).toContain('obsidian_host');
    expect(drift).toContain('ai_provider_priority_list');
  });

  test('SSOT API_KEY_FIELDS is a superset of the legacy apiKeyKeys', () => {
    const ssot = new Set<string>(API_KEY_FIELDS);
    for (const key of LEGACY_API_KEY_KEYS) {
      expect(ssot.has(key), `legacy api key "${key}" must stay in SSOT`).toBe(true);
    }
    const added = [...ssot].filter((key) => !(LEGACY_API_KEY_KEYS as readonly string[]).includes(key));
    expect(added.sort()).toEqual(['github_pat', 'openai_official_api_key', 'provider_api_key']);
  });
});

describe('intended validateExportData behavior (SSOT-derived)', () => {
  test('full DEFAULT_SETTINGS payload minus API keys is accepted', () => {
    expect(validateExportData(exportData(fullNonApiSettings(), true))).toBe(true);
  });

  test.each([true, false])('accepts older 1.1 backups without the additive official OpenAI fields (keys excluded: %s)', (apiKeyExcluded) => {
    const settings = fullNonApiSettings();
    delete settings.openai_official_model;
    if (!apiKeyExcluded) {
      for (const field of API_KEY_FIELDS) {
        if (field !== 'openai_official_api_key') settings[field] = 'legacy-backup-key';
      }
    }
    expect(validateExportData(exportData(settings, apiKeyExcluded))).toBe(true);
    // The compatibility exception must not weaken existing required fields.
    delete settings.gemini_model;
    expect(validateExportData(exportData(settings, apiKeyExcluded))).toBe(false);
  });

  test('current-format payload WITH the additive official OpenAI fields stays valid and keeps their values', async () => {
    // Keys-excluded export carrying the official model field.
    const excludedPayload = exportData(
      { ...fullNonApiSettings(), openai_official_model: 'gpt-6-luna-custom' },
      true,
    );
    expect(validateExportData(excludedPayload)).toBe(true);
    const excludedExported = excludedPayload.settings as Record<string, unknown>;
    expect(excludedExported['openai_official_model']).toBe('gpt-6-luna-custom');
    // Round-trip through the real import finalizer: the value must survive.
    const excludedFinalized = (await finalizeImportedSettings(
      excludedExported as unknown as Settings,
      {
        apiKeyExcluded: true,
        repo: {
          getAll: async () => ({ ...(DEFAULT_SETTINGS as Record<string, unknown>) }) as unknown as Settings,
          setAll: async () => undefined,
        },
      },
    )) as unknown as Record<string, unknown>;
    expect(excludedFinalized['openai_official_model']).toBe('gpt-6-luna-custom');

    // Keys-included export carrying both official fields.
    const includedSettings: Record<string, unknown> = { ...fullNonApiSettings() };
    for (const field of API_KEY_FIELDS) {
      includedSettings[field] = `${field}-value`;
    }
    includedSettings['openai_official_model'] = 'gpt-6-luna-custom';
    const includedPayload = exportData(includedSettings, false);
    expect(validateExportData(includedPayload)).toBe(true);
    const includedExported = includedPayload.settings as Record<string, unknown>;
    expect(includedExported['openai_official_model']).toBe('gpt-6-luna-custom');
    expect(includedExported['openai_official_api_key']).toBe('openai_official_api_key-value');
    const includedFinalized = (await finalizeImportedSettings(
      includedExported as unknown as Settings,
      {
        apiKeyExcluded: false,
        repo: {
          getAll: async () => ({ ...(DEFAULT_SETTINGS as Record<string, unknown>) }) as unknown as Settings,
          setAll: async () => undefined,
        },
      },
    )) as unknown as Record<string, unknown>;
    expect(includedFinalized['openai_official_model']).toBe('gpt-6-luna-custom');
    expect(includedFinalized['openai_official_api_key']).toBe('openai_official_api_key-value');
  });

  test('payload missing a derived-only key is rejected', () => {
    const settings = fullNonApiSettings();
    delete settings['obsidian_host'];
    expect(validateExportData(exportData(settings, true))).toBe(false);
  });

  test('previously-accepted 21-key fixture is rejected in the current format (drift corrected)', () => {
    const settings: Record<string, unknown> = {};
    for (const key of LEGACY_REQUIRED_KEYS) {
      settings[key] = (DEFAULT_SETTINGS as Record<string, unknown>)[key];
    }
    expect(validateExportData(exportData(settings, true))).toBe(false);
  });

  test('legacy 1.0.0 export carrying only the 21-key fixture stays importable', () => {
    const settings: Record<string, unknown> = {};
    for (const key of LEGACY_REQUIRED_KEYS) {
      settings[key] = (DEFAULT_SETTINGS as Record<string, unknown>)[key];
    }
    expect(validateExportData(exportData(settings, true, LEGACY_EXPORT_VERSION))).toBe(true);
  });

  test('legacy 1.0.0 payload missing a legacy key is still rejected', () => {
    const settings: Record<string, unknown> = {};
    for (const key of LEGACY_REQUIRED_KEYS) {
      settings[key] = (DEFAULT_SETTINGS as Record<string, unknown>)[key];
    }
    delete settings['min_visit_duration'];
    expect(validateExportData(exportData(settings, true, LEGACY_EXPORT_VERSION))).toBe(false);
  });

  test('apiKeyExcluded=false requires existing API keys and accepts the additive official key', () => {
    const withLegacyKeys: Record<string, unknown> = {
      ...fullNonApiSettings(),
      obsidian_api_key: 'k1',
      gemini_api_key: 'k2',
      openai_api_key: 'k3',
      openai_2_api_key: 'k4',
    };
    expect(validateExportData(exportData(withLegacyKeys, false))).toBe(false);

    const withAllKeys: Record<string, unknown> = {
      ...withLegacyKeys,
      provider_api_key: 'k5',
      github_pat: 'k6',
    };
    expect(validateExportData(exportData(withAllKeys, false))).toBe(true);
    expect(validateExportData(exportData({ ...withAllKeys, openai_official_api_key: 'k7' }, false))).toBe(true);
  });

  test('legacy 1.0.0 payload with keys included validates against the frozen 4-key set', () => {
    const withLegacyKeys: Record<string, unknown> = {};
    for (const key of LEGACY_REQUIRED_KEYS) {
      withLegacyKeys[key] = (DEFAULT_SETTINGS as Record<string, unknown>)[key];
    }
    withLegacyKeys['obsidian_api_key'] = 'k1';
    withLegacyKeys['gemini_api_key'] = 'k2';
    withLegacyKeys['openai_api_key'] = 'k3';
    withLegacyKeys['openai_2_api_key'] = 'k4';
    expect(validateExportData(exportData(withLegacyKeys, false, LEGACY_EXPORT_VERSION))).toBe(true);
  });
});

describe('downloadJsonFile (moved from settingsExportImport.saveJsonToFile, PBI 2026-12-03-14)', () => {
  test('helper owns the Blob anchor revoke lifecycle', async () => {
    const { downloadJsonFile } = await import('../exportDownload.js');

    const json = JSON.stringify({ hello: 'world' });
    const createElementSpy = vi.spyOn(document, 'createElement');
    const appendSpy = vi.spyOn(document.body, 'appendChild');
    const removeSpy = vi.spyOn(document.body, 'removeChild');

    downloadJsonFile(json, 'yasumaro-settings-test.json');

    expect(globalThis.URL.createObjectURL).toHaveBeenCalledOnce();
    const blob = vi.mocked(globalThis.URL.createObjectURL).mock.calls[0]![0] as Blob;
    expect(blob).toBeInstanceOf(Blob);
    expect(blob.type).toBe('application/json');
    expect(await blob.text()).toBe(json);

    expect(createElementSpy).toHaveBeenCalledWith('a');
    const link = appendSpy.mock.calls[0]![0] as HTMLAnchorElement;
    expect(link.download).toBe('yasumaro-settings-test.json');
    expect(link.style.display).toBe('none');
    expect(removeSpy).toHaveBeenCalledWith(link);
    expect(globalThis.URL.revokeObjectURL).toHaveBeenCalledOnce();

    createElementSpy.mockRestore();
    appendSpy.mockRestore();
    removeSpy.mockRestore();
  });
});

describe('privacy_mode value-range validation (PBI 2026-10-11-02)', () => {
  test.each(['local_only', 'full_pipeline', 'masked_cloud', 'cloud_only'])(
    'accepts the selectable mode %s',
    (mode) => {
      const settings = fullNonApiSettings();
      settings['privacy_mode'] = mode;
      expect(validateExportData(exportData(settings, true))).toBe(true);
    },
  );

  test.each(['cloud-only', 'CLOUD_ONLY', '', 'masked', 0, null, {}, ['masked_cloud']])(
    'rejects the corrupted mode %s',
    (mode) => {
      const settings = fullNonApiSettings();
      settings['privacy_mode'] = mode;
      expect(validateExportData(exportData(settings, true))).toBe(false);
    },
  );

  test('both current and legacy formats require the privacy_mode key', () => {
    // The value-range check therefore never sees `undefined` for a valid
    // payload; the guard in validateExportData stays as future-proofing.
    for (const version of [EXPORT_VERSION, LEGACY_EXPORT_VERSION]) {
      const settings = fullNonApiSettings();
      delete settings['privacy_mode'];
      // eslint-disable-next-line vitest/valid-expect -- assert the failing version
      expect(validateExportData(exportData(settings, true, version)), version).toBe(false);
    }
  });
});
