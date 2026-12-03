/**
 * pathSanitizer.test.ts
 * パスサニタイズ関数のテスト
 * 問題点2: URLパスサニタイズ不足の修正検証
 */

import { sanitizePathSegment, resolveSafeExportDir, isSafeExportDir } from '../pathSanitizer.js';
import { getUnsafePathReason } from '../dailyNotePathBuilder.js';

describe('sanitizePathSegment - セキュリティサニタイズ関数（問題点2の修正）', () => {
  describe('パストラバーサル攻撃のブロック', () => {
    it('throws for parent directory references (../)', () => {
      const input = '../malicious';

      expect(() => sanitizePathSegment(input)).toThrow('Path traversal attempt detected');
    });

    it('throws for multiple parent directory references (../../)', () => {
      const input = '../../malicious/path';

      expect(() => sanitizePathSegment(input)).toThrow('Path traversal attempt detected');
    });

    it('throws for current directory references (./)', () => {
      const input = './malicious';

      expect(() => sanitizePathSegment(input)).toThrow('Path traversal attempt detected');
    });

    it('strips the leading slash from root-path (/) input', () => {
      const result = sanitizePathSegment('/absolute/path');

      expect(result).not.toMatch(/^\//);
      expect(result).toContain('absolute');
      expect(result).toContain('path');
    });
  });

  describe('プロトコルスキーム注入のブロック', () => {
    it('throws for the https:// scheme (contains ../)', () => {
      const input = 'https://evil.com/../path';

      expect(() => sanitizePathSegment(input)).toThrow('Path traversal attempt detected');
    });

    it('throws for the ftp:// scheme (contains out-of-range characters)', () => {
      const input = 'ftp://evil.com/path';

      expect(() => sanitizePathSegment(input)).toThrow();
    });

    it('throws for the file:// scheme (contains out-of-range characters)', () => {
      const input = 'file:///etc/passwd';

      expect(() => sanitizePathSegment(input)).toThrow();
    });
  });

  describe('特殊文字の制御', () => {
    it('throws for null bytes', () => {
      const input = 'path/with/\0/null';

      expect(() => sanitizePathSegment(input)).toThrow('Dangerous character detected in path');
    });

    it('throws for newline characters', () => {
      const input = 'path/with\nnewline';

      expect(() => sanitizePathSegment(input)).toThrow('Dangerous character detected in path');
    });

    it('throws for control characters (\r)', () => {
      const input = 'path/\rmalicious';

      expect(() => sanitizePathSegment(input)).toThrow('Dangerous character detected in path');
    });
  });

  describe('安全な入力の維持', () => {
    it('preserves a valid path structure', () => {
      const result = sanitizePathSegment('journal/daily');

      expect(result).toBe('journal/daily');
    });

    it('allows slash-separated path structures', () => {
      const result = sanitizePathSegment('2024/01/15');

      expect(result).toBe('2024/01/15');
    });

    it('allows paths containing Japanese', () => {
      const result = sanitizePathSegment('日記/2024年/1月');

      expect(result).toBe('日記/2024年/1月');
    });

    it('allows paths containing hiragana', () => {
      const result = sanitizePathSegment('にっき/2月');

      expect(result).toBe('にっき/2月');
    });

    it('allows paths containing katakana', () => {
      const result = sanitizePathSegment('ニッキ/3月');

      expect(result).toBe('ニッキ/3月');
    });

    it('allows paths containing spaces', () => {
      const result = sanitizePathSegment('my folder/path with spaces');

      expect(result).toBe('my folder/path with spaces');
    });
  });

  describe('エッジケース', () => {
    it('returns an empty string for empty input', () => {
      const result = sanitizePathSegment('');

      expect(result).toBe('');
    });

    it('returns an empty string for null', () => {
      const result = sanitizePathSegment(null as unknown as string);

      expect(result).toBe('');
    });

    it('returns an empty string for undefined', () => {
      const result = sanitizePathSegment(undefined as unknown as string);

      expect(result).toBe('');
    });

    it('throws for input exceeding the path length limit', () => {
      const longPath = 'a'.repeat(501);

      expect(() => sanitizePathSegment(longPath)).toThrow('Path length exceeds maximum limit');
    });

    it('throws for input exceeding the segment count limit', () => {
      const manySegments = 'a/b/c/d/e/f/g/h/i/j/k/l/m/n/o/p/q/r/s/t/u/v/w/x/y/z';

      expect(() => sanitizePathSegment(manySegments)).toThrow('Too many path segments');
    });
  });
});

describe('既存コードとの統合検証', () => {
  it('reproduces the dailyNotePathBuilder-security.test.ts cases', () => {
    // ユーザー入力 '../../malicious/' をサニタイズして確認
    const dangerousInput = '../../malicious/';

    expect(() => sanitizePathSegment(dangerousInput)).toThrow('Path traversal attempt detected');
  });
});

describe('セキュリティテストまとめ', () => {
  it('blocks path traversal attacks (../)', () => {
    expect(() => sanitizePathSegment('../')).toThrow();
  });

  it('blocks path traversal attacks (../../)', () => {
    expect(() => sanitizePathSegment('../../')).toThrow();
  });

  it('blocks path traversal attacks (../../../)', () => {
    expect(() => sanitizePathSegment('../../../')).toThrow();
  });

  it('blocks all protocol scheme injections', () => {
    const schemeAttacks: string[] = [
      'https://evil.com/path',
      'http://evil.com/path',
      'ftp://evil.com/path',
      'file:///etc/passwd',
      'data:text/html,<script>',
      'javascript:alert(1)',
      'vbscript:msgbox(1)',
    ];

    schemeAttacks.forEach(attack => {
      expect(() => sanitizePathSegment(attack)).toThrow();
    });
  });

  it('blocks all control characters', () => {
    const controlCharAttacks: string[] = [
      'path/\0null',
      'path\nwith\nnewlines',
      'path\rmalicious',
      'path\x00null',
      'path\x1Finvalid',
    ];

    controlCharAttacks.forEach(attack => {
      expect(() => sanitizePathSegment(attack as any)).toThrow();
    });
  });

  it('passes all valid paths', () => {
    const validPaths: string[] = [
      'journal',
      'journal/daily',
      '2024/01/15',
      '日記/2024年',
      'with spaces',
      'with_punctuation!',
      'notes/YYYY-MM-DD',
      'entries/YYYY/MM/DD',
    ];

    validPaths.forEach(path => {
      const result = sanitizePathSegment(path);
      expect(result).toBeTruthy();
    });
  });
});
describe('resolveSafeExportDir - PBI 27 ダウンロード filename ガード', () => {
  it('keeps a valid export directory unchanged', () => {
    expect(resolveSafeExportDir('Yasumaro')).toBe('Yasumaro');
    expect(resolveSafeExportDir('MyExport')).toBe('MyExport');
  });

  it('replaces traversal attempts with the fallback', () => {
    expect(resolveSafeExportDir('../evil')).toBe('Yasumaro');
    expect(resolveSafeExportDir('../../etc/passwd')).toBe('Yasumaro');
  });

  it('replaces input with control characters by the fallback', () => {
    expect(resolveSafeExportDir('evil\npath')).toBe('Yasumaro');
    expect(resolveSafeExportDir('a\x00b')).toBe('Yasumaro');
  });

  it('replaces empty or whitespace-only input with the fallback', () => {
    expect(resolveSafeExportDir('')).toBe('Yasumaro');
    expect(resolveSafeExportDir('   ')).toBe('Yasumaro');
  });

  it('uses a custom fallback', () => {
    expect(resolveSafeExportDir('../evil', 'Fallback')).toBe('Fallback');
  });
});

describe('isSafeExportDir - 書き出しフォルダ保存時バリデーション述語 (PBI 2026-12-04-01)', () => {
  it('accepts the default selection (empty and whitespace-only are valid)', () => {
    expect(isSafeExportDir('')).toBe(true);
    expect(isSafeExportDir('   ')).toBe(true);
  });

  it('accepts free-form names that sanitize keeps (従来どおり保存・書き出しできる)', () => {
    expect(isSafeExportDir('Yasumaro')).toBe(true);
    expect(isSafeExportDir('My Notes')).toBe(true);
    expect(isSafeExportDir('日記')).toBe(true);
  });

  it('accepts a leading slash (sanitize strips it and the value still works today)', () => {
    expect(isSafeExportDir('/abs')).toBe(true);
    expect(resolveSafeExportDir('/abs')).toBe('abs');
  });

  it('rejects traversal, which the runtime silently falls back for', () => {
    expect(isSafeExportDir('../Yasumaro')).toBe(false);
    expect(resolveSafeExportDir('../Yasumaro')).toBe('Yasumaro');
  });

  it('rejects a bare slash (sanitizes to empty = silent fallback to the default folder)', () => {
    expect(isSafeExportDir('/')).toBe(false);
    expect(resolveSafeExportDir('/')).toBe('Yasumaro');
  });

  it('rejects dot- and percent-bearing values that silently fell back (意図的な仕様変更)', () => {
    // v1.2 / Notes.old 等は「以前は保存できたが実際には既定フォルダに落ちていた」値
    expect(isSafeExportDir('v1.2')).toBe(false);
    expect(isSafeExportDir('Notes.old')).toBe(false);
    expect(isSafeExportDir('%20foo')).toBe(false);
  });

  it('rejects inner dot segments like my..dir (デイリーノート欄の述語とは判定が異なる pin)', () => {
    // 書き出しフォルダの SSOT は sanitizePathSegment (.. を含む入力で throw)、
    // デイリーノート欄の SSOT は getUnsafePathReason (セグメント内部のドットは許容)。
    // 各欄の SSOT が違うことをここで凍結する
    expect(isSafeExportDir('my..dir')).toBe(false);
    expect(getUnsafePathReason('my..dir')).toBeNull();
  });
});
