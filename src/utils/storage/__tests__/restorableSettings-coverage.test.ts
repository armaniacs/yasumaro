/**
 * restorableSettings-coverage.test.ts
 * PBI 2026-12-05-06: DEFAULT_SETTINGS coverage pin for encrypted-backup
 * restore. Every non-sensitive DEFAULT_SETTINGS key must be restorable (a row
 * in the RESTORABLE_KEY_SPECS table) or intentionally non-restorable (a
 * member of NON_RESTORABLE_SETTINGS_KEYS in settingsClassification.ts) -
 * never both, never neither. Without this pin a new non-sensitive key missing
 * from both lists is silently dropped by validateRestorableSettings
 * (skippedKeys, no error), so the gap only surfaces as user-visible data loss
 * after a restore.
 */
import { describe, it, expect } from 'vitest';
import { DEFAULT_SETTINGS } from '../defaults.js';
import { RESTORABLE_KEYS } from '../restorableSettings.js';
import {
  NON_RESTORABLE_SETTINGS_KEYS,
  SENSITIVE_SETTINGS_KEYS,
} from '../settingsClassification.js';

/**
 * The coverage predicate, factored out so the Red case below can demonstrate
 * exactly what a future missing key looks like.
 * Sensitive keys are skipped: they are excluded from restore by the sensitive
 * rule itself (pinned in restorableSettings-spec-table.test.ts), not by
 * enumeration in either list.
 */
function coverageViolations(keys: readonly string[]): string[] {
  const violations: string[] = [];
  for (const key of keys) {
    if (SENSITIVE_SETTINGS_KEYS.has(key)) continue;
    const inSpecs = RESTORABLE_KEYS.has(key);
    const inExclusions = NON_RESTORABLE_SETTINGS_KEYS.has(key);
    if (!inSpecs && !inExclusions) {
      violations.push(
        `${key}: in neither the restore spec table nor NON_RESTORABLE_SETTINGS_KEYS (restore would silently drop it)`
      );
    } else if (inSpecs && inExclusions) {
      violations.push(
        `${key}: listed in both the restore spec table and NON_RESTORABLE_SETTINGS_KEYS`
      );
    }
  }
  return violations;
}

describe('restorableSettings DEFAULT_SETTINGS coverage (PBI 2026-12-05-06)', () => {
  it('puts every non-sensitive DEFAULT_SETTINGS key in the spec table XOR the intentional exclusion list', () => {
    expect(coverageViolations(Object.keys(DEFAULT_SETTINGS))).toEqual([]);
  });

  it('turns Red for a non-sensitive new key missing from both lists (the case this pin exists for)', () => {
    // BDD scenario: a non-sensitive key_x is added to DEFAULT_SETTINGS but to
    // neither list -> the coverage pin must fail BEFORE the key can silently
    // vanish from encrypted-backup restore.
    const withSyntheticKey = [...Object.keys(DEFAULT_SETTINGS), 'key_x'];
    const violations = coverageViolations(withSyntheticKey);
    expect(violations).toHaveLength(1);
    expect(violations[0]?.startsWith('key_x:')).toBe(true);
  });
});
