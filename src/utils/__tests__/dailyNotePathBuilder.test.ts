// src/utils/__tests__/dailyNotePathBuilder.test.ts
import { useTimerClock } from '../../../testDir/waitPolicy.js';
import { buildDailyNotePath, resolveDailyNoteFilename } from '../dailyNotePathBuilder.js';

describe('buildDailyNotePath', () => {
  beforeEach(() => {
    // WHY local components: a UTC-noon instant is a different calendar day
    // east of UTC+12, which would make every assertion below TZ-dependent.
    useTimerClock();
    vi.setSystemTime(new Date(2026, 1, 4, 12, 0, 0));
  });

  afterEach(() => {
    vi.useRealTimers();
  });

  it('should build path with YYYY placeholders', () => {
    const result = buildDailyNotePath('notes/YYYY');
    expect(result).toBe('notes/2026');
  });

  it('should build path with YYYY-MM-DD format', () => {
    const result = buildDailyNotePath('092.Daily/YYYY-MM-DD');
    expect(result).toBe('092.Daily/2026-02-04');
  });

  it('should handle empty path', () => {
    const result = buildDailyNotePath('');
    expect(result).toBe('2026-02-04');
  });

  it('should handle individual placeholders', () => {
    expect(buildDailyNotePath('YYYY')).toBe('2026');
    expect(buildDailyNotePath('MM')).toBe('02');
    expect(buildDailyNotePath('DD')).toBe('04');
  });

  it('should build path with YYYY-MM monthly subfolder', () => {
    const result = buildDailyNotePath('raw/YYYY-MM');
    expect(result).toBe('raw/2026-02');
  });

  it('should build path with nested YYYY/YYYY-MM subfolders', () => {
    const result = buildDailyNotePath('raw/YYYY/YYYY-MM');
    expect(result).toBe('raw/2026/2026-02');
  });

  it('should build path with YYYY/MM nested subfolders', () => {
    const result = buildDailyNotePath('raw/YYYY/MM');
    expect(result).toBe('raw/2026/02');
  });
});

describe('buildDailyNotePath - URLメタ文字エンコード', () => {
  beforeEach(() => {
    // WHY local components: a UTC-noon instant is a different calendar day
    // east of UTC+12, which would make every assertion below TZ-dependent.
    useTimerClock();
    vi.setSystemTime(new Date(2026, 1, 4, 12, 0, 0));
  });

  afterEach(() => {
    vi.useRealTimers();
  });

  it('encodes # in paths as %23', () => {
    expect(buildDailyNotePath('notes#1/YYYY-MM-DD')).toBe('notes%231/2026-02-04');
  });

  it('encodes ? in paths as %3F', () => {
    expect(buildDailyNotePath('my?folder/YYYY-MM-DD')).toBe('my%3Ffolder/2026-02-04');
  });

  it('encodes paths containing both # and ?', () => {
    expect(buildDailyNotePath('a#b?c/YYYY')).toBe('a%23b%3Fc/2026');
  });

  it('keeps slashes as separators', () => {
    expect(buildDailyNotePath('a/b#c/d?e/YYYY-MM-DD')).toBe('a/b%23c/d%3Fe/2026-02-04');
  });

  it('leaves regular paths outside the encoding scope unchanged', () => {
    expect(buildDailyNotePath('092.Daily/YYYY-MM-DD')).toBe('092.Daily/2026-02-04');
    expect(buildDailyNotePath('my folder/YYYY-MM-DD')).toBe('my folder/2026-02-04');
    // NOTE (PBI 2026-12-03-01): かつては %2e%2e/%2f のリテラル通過をここで pin
    // していたが、percent デコード後フォームへの再検査導入で拒否に変わった。
    // 拒否側の pin は dailyNotePathBuilder-security.test.ts を参照。
  });
});

describe('resolveDailyNoteFilename (PBI 2026-12-03-02)', () => {
  beforeEach(() => {
    // WHY local components: a UTC-noon instant is a different calendar day
    // east of UTC+12, which would make every assertion below TZ-dependent.
    useTimerClock();
    vi.setSystemTime(new Date(2026, 1, 4, 12, 0, 0));
  });

  afterEach(() => {
    vi.useRealTimers();
  });

  it('returns the legacy YYYY-MM-DD.md for an empty template', () => {
    expect(resolveDailyNoteFilename('')).toBe('2026-02-04.md');
  });

  it('treats a whitespace-only template as unset', () => {
    expect(resolveDailyNoteFilename('   ')).toBe('2026-02-04.md');
  });

  it('resolves the issue #226 example (app-suffixed filename)', () => {
    expect(resolveDailyNoteFilename('YYYY-MM-DD-Yasumaro')).toBe('2026-02-04-Yasumaro.md');
  });

  it('does not double-append .md', () => {
    expect(resolveDailyNoteFilename('YYYY-MM-DD.md')).toBe('2026-02-04.md');
  });

  it('keeps an existing uppercase .MD as typed', () => {
    expect(resolveDailyNoteFilename('YYYY-MM-DD.MD')).toBe('2026-02-04.MD');
  });

  it('resolves YYYY to the unpadded year (pin: PBI 2026-09-28-11)', () => {
    expect(resolveDailyNoteFilename('YYYY')).toBe('2026.md');
  });

  it('encodes URL metacharacters in the filename (Q#A → Q%23A.md)', () => {
    expect(resolveDailyNoteFilename('Q#A')).toBe('Q%23A.md');
  });

  it('rejects a template containing a path separator', () => {
    expect(() => resolveDailyNoteFilename('a/b')).toThrow(
      'Invalid filename template: filename path separator detected'
    );
    expect(() => resolveDailyNoteFilename('a\\b')).toThrow(
      'Invalid filename template: filename path separator detected'
    );
  });

  it('rejects traversal and encoded traversal like the folder field', () => {
    expect(() => resolveDailyNoteFilename('../x')).toThrow('Invalid filename template');
    expect(() => resolveDailyNoteFilename('%2e%2e')).toThrow('Invalid filename template');
  });

  it('resolves with an injected date (pure function)', () => {
    expect(resolveDailyNoteFilename('YYYY-MM-DD', new Date(2026, 1, 7))).toBe('2026-02-07.md');
  });
});

describe('buildDailyNotePath - フォルダ欄のセマンティクス凍結 (PBI 2026-12-03-02)', () => {
  it('keeps treating a folder value ending in .md as a folder (no filename logic)', () => {
    expect(buildDailyNotePath('Journal.md', new Date(2026, 1, 4))).toBe('Journal.md');
    expect(buildDailyNotePath('092.Daily', new Date(2026, 1, 4))).toBe('092.Daily');
  });
});