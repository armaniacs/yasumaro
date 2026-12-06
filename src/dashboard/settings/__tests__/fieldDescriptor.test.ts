// @vitest-environment node
/**
 * fieldDescriptor.test.ts
 * Descriptor-table SSOT tests: shape pinning (DOM ids / storage keys) and
 * SSOT-delegation parity (token range via aiLimits, protocol/port/host via
 * obsidianConfigValidator).
 */

import { describe, expect, it } from 'vitest';
import {
  GENERAL_SETTINGS_FIELDS,
  getDescriptorByElementId,
  validateGeminiApiVersionValue,
  validateMaxTokensValue,
  validateMinScrollDepthValue,
  validateMinVisitDurationValue,
  validateObsidianHostValue,
  validatePortValue,
  validateProtocolValue,
} from '../fieldDescriptor.js';
import {
  validateMaxTokens as clampMaxTokens,
  GLOBAL_MAX_TOKENS,
  MIN_TOKENS,
} from '../../../utils/aiLimits.js';
import { StorageKeys } from '../../../utils/storage/types.js';
import { sanitizePathComponent, resolveDailyNoteFilename } from '../../../utils/dailyNotePathBuilder.js';
import { resolveSafeExportDir } from '../../../utils/pathSanitizer.js';
import type { FieldDescriptor, ValidationContext } from '../fieldDescriptor.js';

/**
 * Test driver for one descriptor row (PBI 2026-12-03-15): it takes the same
 * widened view the DOM glue uses (FieldDescriptor<unknown> in
 * fieldValidation.ts), because TS cannot correlate a union member's parse
 * output with its own validate parameter at a call site. The row-level pin
 * itself lives where the rows are declared: a validate parameter that does
 * not match its row's parse output is a compile error in the table.
 */
function validateParsed(
  d: FieldDescriptor<unknown> | undefined,
  raw: string,
  ctx?: ValidationContext,
): string | null | undefined {
  return d && d.validate(d.parse(raw), ctx);
}

describe('GENERAL_SETTINGS_FIELDS shape (DOM ids / storage keys are pinned)', () => {
  it('holds the legacy general-settings rows plus the daily-note and export-folder rows in pipeline order', () => {
    expect(GENERAL_SETTINGS_FIELDS.map((d) => d.elementId)).toEqual([
      'protocol',
      'port',
      'obsidianHost',
      'geminiApiVersion',
      'minVisitDuration',
      'minScrollDepth',
      'maxTokensPerPrompt',
      'dailyPath',
      'dailyFilename',
      'localMarkdownExportPath',
    ]);
  });

  it('maps each row to the unchanged storage key and error element id', () => {
    expect(GENERAL_SETTINGS_FIELDS.map((d) => [d.storageKey, d.elementId, d.errorId])).toEqual([
      [StorageKeys.OBSIDIAN_PROTOCOL, 'protocol', 'protocolError'],
      [StorageKeys.OBSIDIAN_PORT, 'port', 'portError'],
      [StorageKeys.OBSIDIAN_HOST, 'obsidianHost', 'obsidianHostError'],
      [StorageKeys.GEMINI_API_VERSION, 'geminiApiVersion', 'geminiApiVersionError'],
      [StorageKeys.MIN_VISIT_DURATION, 'minVisitDuration', 'minVisitDurationError'],
      [StorageKeys.MIN_SCROLL_DEPTH, 'minScrollDepth', 'minScrollDepthError'],
      [StorageKeys.MAX_TOKENS_PER_PROMPT, 'maxTokensPerPrompt', 'maxTokensError'],
      [StorageKeys.OBSIDIAN_DAILY_PATH, 'dailyPath', 'dailyPathError'],
      [StorageKeys.OBSIDIAN_DAILY_FILENAME, 'dailyFilename', 'dailyFilenameError'],
      [StorageKeys.LOCAL_MARKDOWN_EXPORT_PATH, 'localMarkdownExportPath', 'localMarkdownExportPathError'],
    ]);
  });

  it('exposes parse/validate on every row so one row wires validation end to end', () => {
    for (const d of GENERAL_SETTINGS_FIELDS) {
      expect(typeof d.parse).toBe('function');
      expect(typeof d.validate).toBe('function');
    }
  });

  it('parse+validate round-trips without throwing for representative raw input', () => {
    const raws: Record<string, string> = {
      protocol: 'https',
      port: '27124',
      obsidianHost: '127.0.0.1',
      geminiApiVersion: 'v1beta',
      minVisitDuration: '5',
      minScrollDepth: '50',
      maxTokensPerPrompt: '1000',
      dailyPath: 'raw/YYYY-MM',
      dailyFilename: 'YYYY-MM-DD-Yasumaro',
    };
    for (const d of GENERAL_SETTINGS_FIELDS) {
      expect(() => validateParsed(d, raws[d.elementId] ?? '')).not.toThrow();
      expect(validateParsed(d, raws[d.elementId] ?? '')).toBeNull();
    }
  });

  it('resolves rows by element id', () => {
    expect(getDescriptorByElementId('port')?.storageKey).toBe(StorageKeys.OBSIDIAN_PORT);
    expect(getDescriptorByElementId('nope')).toBeUndefined();
  });

  it('carries an errorFallback on exactly the two rows that showed English text', () => {
    // getMessage returns '' for an untranslated key, so the English fallback is
    // opt-in: switching every row to it would print raw key names instead.
    expect(GENERAL_SETTINGS_FIELDS.filter((d) => d.errorFallback !== undefined).map((d) => d.elementId))
      .toEqual(['obsidianHost', 'geminiApiVersion']);
    expect(getDescriptorByElementId('obsidianHost')?.errorFallback)
      .toBe('Obsidian host contains invalid characters.');
    expect(getDescriptorByElementId('geminiApiVersion')?.errorFallback)
      .toBe('Gemini API version must be like v1 or v1beta.');
  });

  it('routes the cross-field token cap and the compound host check through function references', () => {
    // maxTokens reads the provider cap from the context, the host check owns the
    // whole endpoint shape; both stay one row instead of a new table shape.
    const tokens = getDescriptorByElementId('maxTokensPerPrompt');
    expect(validateParsed(tokens, '10000', { providerId: 'gemini' })).toBe('error_max_tokens_range');
    expect(validateParsed(tokens, '10000', { providerId: '' })).toBeNull();

    const host = getDescriptorByElementId('obsidianHost');
    expect(validateParsed(host, '127.0.0.1@evil.com')).toBe('obsidianHostError');
    expect(validateParsed(host, '::1')).toBeNull();
  });
});

describe('token range delegates to aiLimits.validateMaxTokens', () => {
  it('matches the clamp decision for every provider × boundary value', () => {
    const providers = ['gemini', 'openai', 'unknown', ''];
    const values = [9, 10, 11, 1000, 8192, 8193, 10000, 16000, 16001, 0, -5, NaN];
    for (const providerId of providers) {
      for (const v of values) {
        const clamped = clampMaxTokens(v, providerId);
        const expectedValid = Number.isFinite(v) && clamped === v;
        expect(validateMaxTokensValue(v, providerId) === null).toBe(expectedValid);
      }
    }
  });

  it('rejects gemini 10000 while the global range accepts 16000 (provider caps govern)', () => {
    expect(validateMaxTokensValue(10000, 'gemini')).toBe('error_max_tokens_range');
    expect(validateMaxTokensValue(8192, 'gemini')).toBeNull();
    expect(validateMaxTokensValue(16000, '')).toBeNull();
    expect(validateMaxTokensValue(16001, '')).toBe('error_max_tokens_range');
    expect(validateMaxTokensValue(MIN_TOKENS - 1, '')).toBe('error_max_tokens_range');
    expect(validateMaxTokensValue(16000, 'openai')).toBeNull();
    expect(validateMaxTokensValue(16384, 'openai')).toBeNull();
    expect(validateMaxTokensValue(16385, 'openai')).toBe('error_max_tokens_range');
  });
});

describe('other validators preserve legacy UI decisions', () => {
  it('protocol accepts http/https case-insensitively, rejects empty and ftp', () => {
    expect(validateProtocolValue('https')).toBeNull();
    expect(validateProtocolValue('HTTP')).toBeNull();
    expect(validateProtocolValue('ftp')).toBe('errorProtocol');
    expect(validateProtocolValue('')).toBe('errorProtocol');
  });

  it('port defers to validateObsidianPort (empty = default, decimals rejected)', () => {
    expect(validatePortValue('27124')).toBeNull();
    expect(validatePortValue('')).toBeNull();
    expect(validatePortValue('0')).toBe('errorPort');
    expect(validatePortValue('80.5')).toBe('errorPort');
  });

  it('host defers to validateObsidianHost (userinfo tricks rejected)', () => {
    expect(validateObsidianHostValue('127.0.0.1')).toBeNull();
    expect(validateObsidianHostValue('127.0.0.1@evil.com')).toBe('obsidianHostError');
  });

  it('min visit duration keeps the v < 1 floor shared with recording-conditions', () => {
    expect(validateMinVisitDurationValue(1)).toBeNull();
    expect(validateMinVisitDurationValue(30)).toBeNull();
    expect(validateMinVisitDurationValue(0)).toBe('errorDuration');
    expect(validateMinVisitDurationValue(-1)).toBe('errorDuration');
    expect(validateMinVisitDurationValue(NaN)).toBe('errorDuration');
  });

  it('min scroll depth keeps the 0-100 range', () => {
    expect(validateMinScrollDepthValue(0)).toBeNull();
    expect(validateMinScrollDepthValue(100)).toBeNull();
    expect(validateMinScrollDepthValue(101)).toBe('errorScrollDepth');
    expect(validateMinScrollDepthValue(-1)).toBe('errorScrollDepth');
  });

  it('gemini api version keeps the legacy shape (empty = provider default)', () => {
    expect(validateGeminiApiVersionValue('v1')).toBeNull();
    expect(validateGeminiApiVersionValue('v1beta')).toBeNull();
    expect(validateGeminiApiVersionValue('')).toBeNull();
    expect(validateGeminiApiVersionValue('bad')).toBe('geminiApiVersionError');
  });
});

describe('daily filename row delegates to the filename resolver predicate (PBI 2026-12-03-02)', () => {
  it('accepts empty and token templates; rejects separators, traversal, and encoded traversal', () => {
    const dailyFilename = getDescriptorByElementId('dailyFilename');
    expect(validateParsed(dailyFilename, '')).toBeNull();
    expect(validateParsed(dailyFilename, 'YYYY-MM-DD-Yasumaro')).toBeNull();
    expect(validateParsed(dailyFilename, 'YYYY-MM-DD.md')).toBeNull();
    expect(validateParsed(dailyFilename, 'a/b')).toBe('dailyFilenameError');
    expect(validateParsed(dailyFilename, '../x')).toBe('dailyFilenameError');
    expect(validateParsed(dailyFilename, '%2e%2e')).toBe('dailyFilenameError');
    expect(validateParsed(dailyFilename, 'http://x')).toBe('dailyFilenameError');
  });

  it('never diverges from resolveDailyNoteFilename (保存は通るが記録で失敗 を防ぐ)', () => {
    const dailyFilename = getDescriptorByElementId('dailyFilename');
    const samples = [
      '', 'YYYY-MM-DD-Yasumaro', 'YYYY-MM-DD.md', 'Q&A', 'a/b', '../x', '%2e%2e',
      'http://x', '.hidden', 'my..dir', '   ',
    ];
    for (const sample of samples) {
      const decision = validateParsed(dailyFilename, sample);
      let threw = false;
      try {
        resolveDailyNoteFilename(sample, new Date(2026, 1, 4));
      } catch {
        threw = true;
      }
      expect(`${sample} -> ${decision === null ? 'accept' : 'reject'}`).toBe(
        `${sample} -> ${threw ? 'reject' : 'accept'}`
      );
    }
  });
});

describe('daily path row delegates to the runtime sanitizer predicate (PBI 2026-12-03-01)', () => {
  it('accepts placeholders, empty values, and inner dots; rejects traversal and encoded traversal', () => {
    const dailyPath = getDescriptorByElementId('dailyPath');
    expect(validateParsed(dailyPath, 'raw/YYYY-MM')).toBeNull();
    expect(validateParsed(dailyPath, '092.Daily')).toBeNull();
    expect(validateParsed(dailyPath, '')).toBeNull();
    expect(validateParsed(dailyPath, '.hidden')).toBeNull();
    expect(validateParsed(dailyPath, '../Notes')).toBe('dailyPathError');
    expect(validateParsed(dailyPath, '%2e%2e/%2f')).toBe('dailyPathError');
    expect(validateParsed(dailyPath, 'http://x')).toBe('dailyPathError');
  });

  it('never diverges from sanitizePathComponent (保存は通るが記録で失敗 を防ぐ)', () => {
    const dailyPath = getDescriptorByElementId('dailyPath');
    const samples = [
      '', 'raw/YYYY-MM', '092.Daily', '.hidden', 'my..dir', 'a//b', 'journal/',
      '日記', 'my folder', '%20', 'notes#1', '../Notes', '%2e%2e/%2f', '%2e%2e',
      '%252e%252e', 'a/..', 'a/./b', 'http://x', '/abs', '\\abs', 'path%zz', 'a/b',
    ];
    for (const sample of samples) {
      const decision = validateParsed(dailyPath, sample);
      let threw = false;
      try {
        sanitizePathComponent(sample);
      } catch {
        threw = true;
      }
      expect(`${sample} -> ${decision === null ? 'accept' : 'reject'}`).toBe(
        `${sample} -> ${threw ? 'reject' : 'accept'}`
      );
    }
  });
});

describe('export folder row delegates to the runtime fallback predicate (PBI 2026-12-04-01)', () => {
  it('accepts the default selection, free-form names, and a leading slash (挙動不変 pin)', () => {
    const exportPath = getDescriptorByElementId('localMarkdownExportPath');
    // 従来どおり保存・書き出しできる値
    expect(validateParsed(exportPath, 'Yasumaro')).toBeNull();
    expect(validateParsed(exportPath, 'My Notes')).toBeNull();
    expect(validateParsed(exportPath, '日記')).toBeNull();
    expect(validateParsed(exportPath, '')).toBeNull(); // 空欄 = 既定フォルダ選択
    expect(validateParsed(exportPath, '   ')).toBeNull();
    // 先頭 / は sanitizePathSegment が黙って剥がし、今日も foo として機能するため許容
    expect(validateParsed(exportPath, '/abs')).toBeNull();
  });

  it('rejects every value the runtime would silently fall back for', () => {
    const exportPath = getDescriptorByElementId('localMarkdownExportPath');
    // 実行時に無音で既定フォルダへフォールバックする値は保存時に拒否する
    expect(validateParsed(exportPath, '../Yasumaro')).toBe('exportPathError');
    expect(validateParsed(exportPath, '/')).toBe('exportPathError');
    // v1.2 / Notes.old 等は「以前は保存できたが実際には既定フォルダに落ちていた」値。
    // 保存拒否への変更は意図的な仕様変更 (CHANGELOG 記載対象)。
    expect(validateParsed(exportPath, 'v1.2')).toBe('exportPathError');
    expect(validateParsed(exportPath, 'Notes.old')).toBe('exportPathError');
    expect(validateParsed(exportPath, '%20foo')).toBe('exportPathError');
    // `..` を含む無害そうな名前も拒否。デイリーノート欄は内部ドットを許すため、
    // これは「各欄の SSOT が違う」ことの pin になる
    expect(validateParsed(exportPath, 'my..dir')).toBe('exportPathError');
  });

  it('never diverges from resolveSafeExportDir (保存は通るが書き出しが別フォルダ を防ぐ)', () => {
    const exportPath = getDescriptorByElementId('localMarkdownExportPath');
    const samples = [
      'Yasumaro', 'My Notes', '日記', 'my folder', 'with_punctuation!', '/abs', 'a/b',
      '../Yasumaro', 'v1.2', 'Notes.old', '%20foo', '/', 'my..dir', 'http://x',
      'notes#1', 'a\x00b', 'a\nb',
    ];
    for (const sample of samples) {
      const decision = validateParsed(exportPath, sample);
      // 実行時 choke point: 非空の入力でフォールバックに倒れるなら保存も拒否する
      // (空欄は既定選択として有効なのでサンプルに含めない)
      const fellBack = resolveSafeExportDir(sample, '__FALLBACK__') === '__FALLBACK__';
      expect(`${sample} -> ${decision === null ? 'accept' : 'reject'}`).toBe(
        `${sample} -> ${fellBack ? 'reject' : 'accept'}`
      );
    }
  });
});
