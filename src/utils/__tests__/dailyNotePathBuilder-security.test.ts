/**
 * dailyNotePathBuilder-security.test.ts
 * dailyNotePathBuilderのセキュリティテスト
 * パートラバーサル攻撃対策の検証
 *
 * 修正後: 無効なパス入力はエラーをスローする
 */

import { buildDailyNotePath, getUnsafeFilenameReason, getUnsafePathReason, resolveDailyNoteFilename, sanitizePathComponent } from '../dailyNotePathBuilder.js';

describe('buildDailyNotePath - セキュリティテスト（パートラバーサル対策済み）', () => {
  // WHY the numeric constructor: a bare `new Date('2026-02-07')` is UTC
  // midnight, so in a negative-offset zone the path would come out one day
  // earlier and the test would only pass east of Greenwich.
  const testDate = new Date(2026, 1, 7);

  describe('パートラバーサル攻撃のブロック', () => {
    it('blocks parent directory traversal (../)', () => {
      expect(() => buildDailyNotePath('../', testDate)).toThrow(
        'Invalid path component: path traversal detected'
      );
    });

    it('blocks multiple parent directory traversals (../../)', () => {
      expect(() => buildDailyNotePath('../../malicious/', testDate)).toThrow(
        'Invalid path component: path traversal detected'
      );
    });

    it('blocks current directory references (./)', () => {
      expect(() => buildDailyNotePath('./path', testDate)).toThrow(
        'Invalid path component: path traversal detected'
      );
    });

    it('blocks input containing a root path (/)', () => {
      expect(() => buildDailyNotePath('/absolute/path/YYYY-MM-DD', testDate)).toThrow(
        'Invalid path component: absolute path detected'
      );
    });

    it('blocks backslash (Windows separator) path traversal', () => {
      expect(() => buildDailyNotePath('malicious\\..\\path', testDate)).toThrow(
        'Invalid path component: path traversal detected'
      );
    });

    it('blocks paths starting with a backslash', () => {
      expect(() => buildDailyNotePath('\\windows\\path', testDate)).toThrow(
        'Invalid path component: absolute path detected'
      );
    });
  });

  describe('プロトコルスキーム注入攻撃のブロック', () => {
    it('blocks input with the https:// scheme (detected as path traversal since it contains ../)', () => {
      expect(() => buildDailyNotePath('https://evil.com/../../', testDate)).toThrow(
        'Invalid path component: path traversal detected'
      );
    });

    it('blocks input with the http:// scheme', () => {
      expect(() => buildDailyNotePath('http://evil.com/path', testDate)).toThrow(
        'Invalid path component: protocol scheme detected'
      );
    });

    it('blocks input with the ftp:// scheme', () => {
      expect(() => buildDailyNotePath('ftp://ftp.example.com/YYYY-MM-DD', testDate)).toThrow(
        'Invalid path component: protocol scheme detected'
      );
    });

    it('blocks input with the file:// scheme', () => {
      expect(() => buildDailyNotePath('file:///etc/passwd', testDate)).toThrow(
        'Invalid path component: protocol scheme detected'
      );
    });

    it('blocks input with the data:// scheme', () => {
      expect(() => buildDailyNotePath('data:text/plain,hello', testDate)).toThrow(
        'Invalid path component: protocol scheme detected'
      );
    });

    it('blocks input with the javascript:// scheme', () => {
      expect(() => buildDailyNotePath('javascript:void(0)', testDate)).toThrow(
        'Invalid path component: protocol scheme detected'
      );
    });
  });

  describe('特殊文字とエンコードの検証', () => {
    // 仕様変更 (PBI 2026-12-03-01): かつては URLエンコード済み文字をリテラルで
    // 通過させていたが、URLシンクがデコードしなくても vault サーバ側でデコード
    // される経路があるため、デコード後フォームにも同一の危険検査を適用し、
    // 拒否に変わった。
    it('rejects percent-encoded traversal (%2e%2e/%2f)', () => {
      expect(() => buildDailyNotePath('%2e%2e/%2f', testDate)).toThrow(
        'Invalid path component: path traversal detected'
      );
    });

    it('handles input that may contain null bytes', () => {
      const result = buildDailyNotePath('path%00', testDate);
      expect(result).toContain('%00');
    });

    it('handles input containing newline characters', () => {
      const result = buildDailyNotePath('path\nmalicious', testDate);
      expect(result).toContain('path');
      expect(result).toContain('malicious');
    });
  });

  describe('percent デコード後フォームの危険検査 (PBI 2026-12-03-01)', () => {
    it('rejects an encoded parent segment (%2e%2e)', () => {
      expect(() => buildDailyNotePath('%2e%2e', testDate)).toThrow(
        'Invalid path component: dot segment detected'
      );
    });

    it('rejects uppercase encoded traversal (%2E%2E%2Fnotes)', () => {
      expect(() => buildDailyNotePath('%2E%2E%2Fnotes', testDate)).toThrow(
        'Invalid path component: path traversal detected'
      );
    });

    it('rejects double-encoded traversal (%252e%252e)', () => {
      expect(() => buildDailyNotePath('notes/%252e%252e', testDate)).toThrow(
        'Invalid path component: path traversal detected'
      );
    });

    it('rejects mixed encoded traversal (..%2f)', () => {
      expect(() => buildDailyNotePath('..%2fnotes', testDate)).toThrow(
        'Invalid path component: path traversal detected'
      );
    });

    it('rejects an encoded parent segment inside a longer path (journal/%2e%2e)', () => {
      expect(() => buildDailyNotePath('journal/%2e%2e', testDate)).toThrow(
        'Invalid path component: path traversal detected'
      );
    });

    it('rejects an encoded root escape (%2f)', () => {
      expect(() => buildDailyNotePath('notes%2f%2e%2e%2f%2e%2e', testDate)).toThrow(
        'Invalid path component: path traversal detected'
      );
    });

    it('rejects a raw trailing parent segment (a/..) that the old checks let pass', () => {
      expect(() => buildDailyNotePath('a/..', testDate)).toThrow(
        'Invalid path component: path traversal detected'
      );
    });

    it('keeps harmless encodings legal (%20 and percent-encoded Japanese)', () => {
      expect(buildDailyNotePath('my%20notes/YYYY-MM-DD', testDate)).toBe('my%20notes/2026-02-07');
      expect(buildDailyNotePath('%E6%97%A5%E8%A8%98/YYYY-MM-DD', testDate)).toBe(
        '%E6%97%A5%E8%A8%98/2026-02-07'
      );
    });
  });

  describe('検証済みの安全な入力', () => {
    it('handles common paths correctly', () => {
      const result = buildDailyNotePath('journal/YYYY-MM-DD', testDate);
      expect(result).toBe('journal/2026-02-07');
    });

    it('returns only the date for empty input', () => {
      const result = buildDailyNotePath('', testDate);
      expect(result).toBe('2026-02-07');
    });

    it('returns only the date for null', () => {
      const result = buildDailyNotePath(null as unknown as string, testDate);
      expect(result).toBe('2026-02-07');
    });

    it('returns only the date for undefined', () => {
      const result = buildDailyNotePath(undefined as unknown as string, testDate);
      expect(result).toBe('2026-02-07');
    });

    it('replaces placeholders correctly', () => {
      const result = buildDailyNotePath('notes/YYYY/MM/DD', testDate);
      expect(result).toBe('notes/2026/02/07');
    });

    it('replaces the YYYY-MM-DD placeholder correctly', () => {
      const result = buildDailyNotePath('entries/YYYY-MM-DD', testDate);
      expect(result).toBe('entries/2026-02-07');
    });

    it('allows relative paths with dots that are not path traversal', () => {
      const result = buildDailyNotePath('.hidden/YYYY-MM-DD', testDate);
      expect(result).toBe('.hidden/2026-02-07');
    });

    it('allows paths with multiple dots that are not path traversal', () => {
      const result = buildDailyNotePath('my..dir/YYYY-MM-DD', testDate);
      expect(result).toBe('my..dir/2026-02-07');
    });

    it('allows paths containing dashes', () => {
      const result = buildDailyNotePath('my-folder/sub-folder/YYYY-MM-DD', testDate);
      expect(result).toBe('my-folder/sub-folder/2026-02-07');
    });

    it('allows paths containing underscores', () => {
      const result = buildDailyNotePath('my_folder/sub_folder/YYYY-MM-DD', testDate);
      expect(result).toBe('my_folder/sub_folder/2026-02-07');
    });

    it('allows paths containing Japanese characters', () => {
      const result = buildDailyNotePath('日記/YYYY-MM-DD', testDate);
      expect(result).toBe('日記/2026-02-07');
    });
  });

  describe('長い入力の検証', () => {
    it('handles very long paths', () => {
      const longPath = 'a'.repeat(1000);
      const result = buildDailyNotePath(longPath, testDate);
      expect(result.length).toBe(1000);
    });

    it('handles deeply nested structures', () => {
      const deepPath = 'a/b/c/d/e/f/g/h/i/j/k/l/m/n/o/p/q/r/s/t/u/v/w/x/y/z';
      const result = buildDailyNotePath(deepPath, testDate);
      expect(result).toBe(deepPath);
    });
  });

  describe('エッジケース', () => {
    it('handles a minimal valid path', () => {
      const result = buildDailyNotePath('a', testDate);
      expect(result).toBe('a');
    });

    it('handles paths with a trailing slash', () => {
      const result = buildDailyNotePath('journal/', testDate);
      expect(result).toBe('journal/');
    });

    it('handles paths with multiple slashes', () => {
      const result = buildDailyNotePath('a//b///c', testDate);
      expect(result).toBe('a//b///c');
    });

    it('handles paths containing spaces', () => {
      const result = buildDailyNotePath('my folder/YYYY-MM-DD', testDate);
      expect(result).toBe('my folder/2026-02-07');
    });
  });
});

describe('VULN-001: bare dot segments must be rejected (path traversal)', () => {
  it('rejects bare `..` as a path component', () => {
    // VULN-001 PoC payload: settings value `..` (no trailing separator).
    expect(() => sanitizePathComponent('..')).toThrow();
  });

  it('rejects bare `.` as a path component', () => {
    expect(() => sanitizePathComponent('.')).toThrow();
  });

  it('rejects dot segments padded with whitespace', () => {
    expect(() => sanitizePathComponent(' .. ')).toThrow();
  });

  it('never produces a URL that escapes /vault/ via dot-segment normalization', () => {
    let dailyPath: string;
    try {
      dailyPath = buildDailyNotePath('..');
    } catch {
      return; // thrown at the boundary = secure
    }
    const normalized = new URL(`https://127.0.0.1:27124/vault/${dailyPath}/2026-09-10.md`).toString();
    expect(normalized.includes('/vault/')).toBe(true);
  });

  it('still accepts legitimate path components', () => {
    expect(sanitizePathComponent('Daily Notes')).toBe('Daily Notes');
  });
});

describe('getUnsafePathReason - 保存時バリデーションとの共通 SSOT (PBI 2026-12-03-01)', () => {
  it('reports the same reasons the sanitizer throws for raw forms', () => {
    expect(getUnsafePathReason('..')).toBe('dot segment detected');
    expect(getUnsafePathReason('../')).toBe('path traversal detected');
    expect(getUnsafePathReason('http://evil.com')).toBe('protocol scheme detected');
    expect(getUnsafePathReason('/absolute')).toBe('absolute path detected');
  });

  it('reports dangers that only appear after percent-decoding', () => {
    expect(getUnsafePathReason('%2e%2e/%2f')).toBe('path traversal detected');
    expect(getUnsafePathReason('%2e%2e')).toBe('dot segment detected');
    expect(getUnsafePathReason('notes/%252e%252e')).toBe('path traversal detected');
  });

  it('returns null for the values the sanitizer accepts', () => {
    expect(getUnsafePathReason('')).toBeNull();
    expect(getUnsafePathReason('raw/YYYY-MM')).toBeNull();
    expect(getUnsafePathReason('092.Daily')).toBeNull();
    expect(getUnsafePathReason('.hidden')).toBeNull();
    expect(getUnsafePathReason('my..dir')).toBeNull();
    expect(getUnsafePathReason('a//b')).toBeNull();
    expect(getUnsafePathReason('journal/')).toBeNull();
    expect(getUnsafePathReason('日記')).toBeNull();
  });

  it('does not throw on malformed percent sequences (URIError swallowed, raw form judged)', () => {
    expect(getUnsafePathReason('path%zz')).toBeNull();
    expect(getUnsafePathReason('100%')).toBeNull();
  });

  it('never diverges from sanitizePathComponent on either side of the decision', () => {
    const samples = [
      '', 'raw/YYYY-MM', '092.Daily', '.hidden', 'my..dir', 'a//b', 'journal/',
      '日記', 'my folder', '%20', 'notes#1', '../Notes', '%2e%2e/%2f', '%2e%2e',
      '%252e%252e', 'a/..', 'a/./b', 'http://x', '/abs', '\\abs', 'path%zz', 'a/b',
    ];
    for (const sample of samples) {
      const unsafe = getUnsafePathReason(sample) !== null;
      let threw = false;
      try {
        sanitizePathComponent(sample);
      } catch {
        threw = true;
      }
      expect(`${sample} -> ${unsafe ? 'reject' : 'accept'}`).toBe(
        `${sample} -> ${threw ? 'reject' : 'accept'}`
      );
    }
  });
});

describe('getUnsafeFilenameReason - ファイル名解決との共通 SSOT (PBI 2026-12-03-02)', () => {
  it('allows unset and plain names, rejects separators and traversal', () => {
    expect(getUnsafeFilenameReason('')).toBeNull();
    expect(getUnsafeFilenameReason('   ')).toBeNull();
    expect(getUnsafeFilenameReason('YYYY-MM-DD-Yasumaro')).toBeNull();
    expect(getUnsafeFilenameReason('.hidden')).toBeNull();
    expect(getUnsafeFilenameReason('a/b')).toBe('filename path separator detected');
    expect(getUnsafeFilenameReason('a\\b')).toBe('filename path separator detected');
    expect(getUnsafeFilenameReason('..')).toBe('dot segment detected');
    expect(getUnsafeFilenameReason('%2e%2e/%2f')).toBe('filename path separator detected');
    // 生フォームにスラッシュが現れないエンコード済みセパレータも、理由文字列を
    // 正確に「セパレータ」として拒否する (レビュー指摘 3)。`%2f` 単体はデコード後
    // に `/` となりパス述語では「絶対パス」だが、ファイル名欄ではセパレータ違反が本質。
    expect(getUnsafeFilenameReason('%2f')).toBe('filename path separator detected');
    expect(getUnsafeFilenameReason('%5c')).toBe('filename path separator detected');
  });

  it('never diverges from resolveDailyNoteFilename on either side of the decision', () => {
    const samples = ['', '   ', 'YYYY-MM-DD-Yasumaro', '.hidden', 'a/b', '../x', '%2e%2e', 'Q&A', 'http://x'];
    for (const sample of samples) {
      const unsafe = getUnsafeFilenameReason(sample) !== null;
      let threw = false;
      try {
        resolveDailyNoteFilename(sample, new Date(2026, 1, 7));
      } catch {
        threw = true;
      }
      expect(`${sample} -> ${unsafe ? 'reject' : 'accept'}`).toBe(
        `${sample} -> ${threw ? 'reject' : 'accept'}`
      );
    }
  });
});

/**
 * セキュリティ対策のまとめ（修正後）:
 *
 * buildDailyNotePathは以下のセキュリティ対策を実装:
 *
 * 1. パートラバーサル攻撃 (../, ./, ..\, .\) はブロック
 * 2. プロトコルスキーム注入 (https://, file://, ftp://, javascript://, data://) はブロック
 * 3. 絶対パス (/ または \ で始まるパス) はブロック
 * 4. percent デコード後フォームにも同一の検査を適用 (%2e%2e/%2f などの
 *    エンコード済みトラバーサルもブロック、PBI 2026-12-03-01)
 *
 * 許可される入力:
 * - 相対パス (e.g., "journal/", "notes/YYYY/MM/DD")
 * - ドットを含むファイル名 (e.g., ".hidden")
 * - 日本語やその他のUnicode文字
 * - 特殊文字（スラッシュ、ダッシュ、アンダースコアなど）
 *
 * obsidianClient.tsでの使用:
 * - obsidianClient.ts:180: const pathSegment = dailyPath ? `${dailyPath}/` : '';
 * - obsidianClient.ts:181: const targetUrl = `${baseUrl}/vault/${pathSegment}${buildDailyNotePath('')}.md`;
 *
 * セキュリティ保障:
 * - パートラバーサル攻撃により /vault/ ディレクトリ外へのアクセス防止
 * - プロトコルスキーム注入によりAPIエンドポイントの変更防止
 * - file:// スキームによるローカルファイル操作防止
 */