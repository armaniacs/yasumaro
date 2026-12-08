/**
 * settingsClassification.test.ts
 * PBI 2026-12-05-06: pins the settings-key classification SSOT
 * (storage/settingsClassification.ts).
 *
 * 分類凍結 pin: the frozen literals below are what the hand-maintained
 * filters in settingsExportImport.ts produced BEFORE the SSOT existed
 * (survey 2026-12-05). Any diff means export validation behavior changed for
 * existing keys - that must be a conscious, reviewed decision, never drift.
 */
import { describe, it, expect } from 'vitest';
import {
  ADDITIVE_EXPORT_KEYS,
  DEVICE_LOCAL_SETTINGS_KEYS,
  NON_RESTORABLE_SETTINGS_KEYS,
  REQUIRED_EXPORT_KEYS,
  SENSITIVE_SETTINGS_KEYS,
  classifySettingsExportKey,
} from '../settingsClassification.js';
import { DEFAULT_SETTINGS } from '../defaults.js';
import { API_KEY_FIELDS } from '../settingsMigration.js';
import { CONSENT_RECORD_KEYS } from '../settingsMigrationState.js';

// Frozen pre-SSOT classification (PBI 2026-12-05-06).
const FROZEN_SENSITIVE: readonly string[] = [
  'obsidian_api_key',
  'gemini_api_key',
  'openai_official_api_key',
  'openai_api_key',
  'openai_2_api_key',
  'provider_api_key',
  'github_pat',
];
const FROZEN_DEVICE_LOCAL: readonly string[] = [
  'privacy_consent',
  'privacy_consent_version',
  'privacy_consent_denied_count',
  'privacy_consent_last_denial_time',
];
const FROZEN_ADDITIVE: readonly string[] = [
  'openai_official_model',
  'openai_official_api_key',
  'obsidian_daily_filename',
  // PBI 2026-12-09-03: per-period AI-failure attempt counters (additive: older
  // 1.1.0 backups predate the keys and stay importable; absence = no attempts).
  'review_summary_ai_retry_week',
  'review_summary_ai_retry_month',
];

/** The pre-SSOT REQUIRED_EXPORT_KEYS derivation, restated with frozen literals. */
function legacyRequiredDerivation(): string[] {
  return Object.keys(DEFAULT_SETTINGS).filter(
    (key) =>
      !FROZEN_SENSITIVE.includes(key) &&
      !FROZEN_DEVICE_LOCAL.includes(key) &&
      !FROZEN_ADDITIVE.includes(key)
  );
}

describe('settings classification SSOT (PBI 2026-12-05-06)', () => {
  it('keeps the additive set frozen (ADDITIVE_OPENAI_EXPORT_KEYS, renamed)', () => {
    expect([...ADDITIVE_EXPORT_KEYS].sort()).toEqual([...FROZEN_ADDITIVE].sort());
  });

  it('keeps the sensitive face equal to the API-key SSOT and frozen', () => {
    expect([...SENSITIVE_SETTINGS_KEYS].sort()).toEqual([...API_KEY_FIELDS].sort());
    expect([...SENSITIVE_SETTINGS_KEYS].sort()).toEqual([...FROZEN_SENSITIVE].sort());
  });

  it('keeps the device-local face equal to the consent SSOT and frozen', () => {
    expect([...DEVICE_LOCAL_SETTINGS_KEYS].sort()).toEqual([...CONSENT_RECORD_KEYS].sort());
    expect([...DEVICE_LOCAL_SETTINGS_KEYS].sort()).toEqual([...FROZEN_DEVICE_LOCAL].sort());
  });

  it('keeps REQUIRED_EXPORT_KEYS identical to the pre-SSOT derivation (freeze pin)', () => {
    // BDD: "REQUIRED_EXPORT_KEYS の集合は本 PBI 以前の派生結果と完全一致する"
    expect([...REQUIRED_EXPORT_KEYS].sort()).toEqual(legacyRequiredDerivation().sort());
  });

  it('partitions DEFAULT_SETTINGS into the four faces with only the documented sensitive∩additive overlap', () => {
    const all = new Set(Object.keys(DEFAULT_SETTINGS));

    for (const key of all) {
      const cls = classifySettingsExportKey(key);
      expect(['required', 'additive', 'sensitive', 'device-local']).toContain(cls);
      if (SENSITIVE_SETTINGS_KEYS.has(key)) {
        expect(cls).toBe('sensitive');
      } else if (DEVICE_LOCAL_SETTINGS_KEYS.has(key)) {
        expect(cls).toBe('device-local');
      } else if (ADDITIVE_EXPORT_KEYS.has(key)) {
        expect(cls).toBe('additive');
      } else {
        expect(cls).toBe('required');
      }
    }

    // The one historical overlap: openai_official_api_key is an API key
    // (stripped from every export, so 'sensitive') that older 1.1.0 backups
    // may lack even when the payload claims to include keys ('additive' for
    // the API-key presence check only).
    const additiveAndSensitive = [...ADDITIVE_EXPORT_KEYS].filter((key) =>
      SENSITIVE_SETTINGS_KEYS.has(key)
    );
    expect(additiveAndSensitive.sort()).toEqual(['openai_official_api_key']);

    // Every other face pair is disjoint.
    expect(
      [...DEVICE_LOCAL_SETTINGS_KEYS].filter((key) => SENSITIVE_SETTINGS_KEYS.has(key))
    ).toEqual([]);
    expect(
      [...ADDITIVE_EXPORT_KEYS].filter((key) => DEVICE_LOCAL_SETTINGS_KEYS.has(key))
    ).toEqual([]);

    // Classification data is not dead: every tagged key is a real
    // DEFAULT_SETTINGS key.
    for (const key of ADDITIVE_EXPORT_KEYS) {
      expect(all.has(key)).toBe(true);
    }
  });

  it('classifies an untagged key as required by default (fail-closed for new keys)', () => {
    expect(classifySettingsExportKey('some_future_key')).toBe('required');
  });

  it('keeps the intentional non-restorable exclusions inside DEFAULT_SETTINGS', () => {
    const all = new Set(Object.keys(DEFAULT_SETTINGS));
    const outside = [...NON_RESTORABLE_SETTINGS_KEYS].filter((key) => !all.has(key));
    expect(outside).toEqual([]);
  });

  it('keeps sensitive keys out of the non-restorable exclusion list (they are excluded by the sensitive rule)', () => {
    const doubleListed = [...NON_RESTORABLE_SETTINGS_KEYS].filter((key) =>
      SENSITIVE_SETTINGS_KEYS.has(key)
    );
    expect(doubleListed).toEqual([]);
  });
});
