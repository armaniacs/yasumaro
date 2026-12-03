/**
 * exportDownload.test.ts — PBI 2026-12-03-14.
 *
 * Pins the shared timestamped export filename: the settings-side and
 * backup-side strings must stay byte-identical to the pre-refactor local
 * implementations (`yasumaro-settings-YYYYMMDD-HHMMSS.json`,
 * `yasumaro-settings-YYYYMMDD-HHMMSS-encrypted.json`,
 * `yasumaro-backup-YYYYMMDD-HHMMSS.encrypted.json`), since a parameterization
 * mistake here directly breaks release filenames. The Blob anchor revoke
 * lifecycle of downloadJsonFile is pinned in settingsExportImport-ssot.test.ts
 * (the suite already carries the DOM environment).
 */
import { afterEach, describe, expect, test, vi } from 'vitest';
import { timestampedExportFilename } from '../exportDownload.js';

describe('timestampedExportFilename (shared pad-start helper, PBI 2026-12-03-14)', () => {
  afterEach(() => {
    vi.useRealTimers();
  });

  test('settings export filename is byte-identical to the pre-refactor string', () => {
    vi.useFakeTimers({ toFake: ['Date'] });
    vi.setSystemTime(new Date(2024, 0, 1, 12, 0, 0));
    expect(timestampedExportFilename('yasumaro-settings-', '.json')).toBe(
      'yasumaro-settings-20240101-120000.json'
    );
  });

  test('encrypted settings export keeps the -encrypted suffix (formerly .replace on the settings name)', () => {
    vi.useFakeTimers({ toFake: ['Date'] });
    vi.setSystemTime(new Date(2024, 0, 1, 12, 0, 0));
    expect(timestampedExportFilename('yasumaro-settings-', '-encrypted.json')).toBe(
      'yasumaro-settings-20240101-120000-encrypted.json'
    );
  });

  test('backup export filename is byte-identical to the pre-refactor string', () => {
    vi.useFakeTimers({ toFake: ['Date'] });
    vi.setSystemTime(new Date(2024, 0, 1, 12, 0, 0));
    expect(timestampedExportFilename('yasumaro-backup-', '.encrypted.json')).toBe(
      'yasumaro-backup-20240101-120000.encrypted.json'
    );
  });

  test('pads single-digit months, days and time units', () => {
    vi.useFakeTimers({ toFake: ['Date'] });
    vi.setSystemTime(new Date(2024, 2, 5, 3, 4, 5));
    expect(timestampedExportFilename('yasumaro-settings-', '.json')).toBe(
      'yasumaro-settings-20240305-030405.json'
    );
  });
});
