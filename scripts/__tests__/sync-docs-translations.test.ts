/**
 * sync-docs-translations.mjs のテスト (PBI 2026-12-09-05)。
 *
 * 検証対象:
 * - extractTranslations: 字下げあり / 字下げなしの TRANSLATIONS 定義を抽出できる。
 *   定義がない場合は理由付きで失敗する。
 * - applyMapping: 対応表にあるキーのみ上書きし、変更件数を返す。
 * - replaceMappedValue: 対象行だけを置換し、字下げと書式を保つ。
 * - syncDocsTranslations (統合): 実 docs/index.html + 空マッピングでは
 *   ファイルが1バイトも変わらない。マッピングありでは対象行だけが変わる。
 *
 * 実時間待ちなし。実 docs/index.html は読み取り専用で使い、書き込みは
 * 常に tmp コピーに対して行う。
 */

import { describe, it, expect, beforeEach, afterEach } from 'vitest';
import {
  mkdtempSync,
  copyFileSync,
  readFileSync,
  writeFileSync,
  mkdirSync,
  rmSync,
} from 'node:fs';
import { tmpdir } from 'node:os';
import { join, dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

import {
  extractTranslations,
  applyMapping,
  replaceMappedValue,
  syncDocsTranslations,
} from '../sync-docs-translations.mjs';

const repoRoot = resolve(dirname(fileURLToPath(import.meta.url)), '..', '..');
const realDocsPath = join(repoRoot, 'docs', 'index.html');
const realMessagesDir = join(repoRoot, 'public', '_locales');
const realMapPath = join(repoRoot, 'scripts', 'translation-key-map.json');

const INDENTED_FIXTURE = [
  '<script>',
  '    const TRANSLATIONS = {',
  '      "ja": {',
  '        "nav.features": "機能"',
  '      },',
  '      "en": {',
  '        "nav.features": "Features"',
  '      }',
  '    };',
  '</script>',
].join('\n');

const FLAT_FIXTURE = [
  '<script>',
  'const TRANSLATIONS = {"ja": {"a": "あ"}, "en": {"a": "a"}};',
  '</script>',
].join('\n');

describe('extractTranslations', () => {
  it('parses an indented TRANSLATIONS block', () => {
    const { text, obj } = extractTranslations(INDENTED_FIXTURE);
    expect(obj.ja['nav.features']).toBe('機能');
    expect(obj.en['nav.features']).toBe('Features');
    expect(text).toContain('const TRANSLATIONS');
  });

  it('parses a non-indented TRANSLATIONS block', () => {
    const { obj } = extractTranslations(FLAT_FIXTURE);
    expect(obj.ja.a).toBe('あ');
    expect(obj.en.a).toBe('a');
  });

  it('throws a stated reason when the definition is missing', () => {
    expect(() =>
      extractTranslations('<html><body>no translations here</body></html>'),
    ).toThrow(/TRANSLATIONS object not found/);
  });

  it('throws a stated reason when the literal cannot be parsed', () => {
    const broken = INDENTED_FIXTURE.replace('"機能"', '"機能');
    expect(() => extractTranslations(broken)).toThrow(/TRANSLATIONS object/);
  });
});

describe('applyMapping', () => {
  it('overwrites only mapped keys and reports the change count', () => {
    const translations = { 'nav.features': '機能', other: 'そのまま' };
    const messages = {
      greeting: { message: 'ようこそ' },
      unused: { message: '使わない' },
    };
    const changed = applyMapping(translations, messages, {
      greeting: 'nav.features',
    });
    expect(changed).toBe(1);
    expect(translations['nav.features']).toBe('ようこそ');
    expect(translations.other).toBe('そのまま');
  });

  it('reports zero changes when values already match', () => {
    const translations = { 'nav.features': 'ようこそ' };
    const changed = applyMapping(
      translations,
      { greeting: { message: 'ようこそ' } },
      { greeting: 'nav.features' },
    );
    expect(changed).toBe(0);
  });

  it('ignores mapping entries with no matching message', () => {
    const translations = { 'nav.features': '機能' };
    const changed = applyMapping(translations, {}, { missing: 'nav.features' });
    expect(changed).toBe(0);
    expect(translations['nav.features']).toBe('機能');
  });
});

describe('replaceMappedValue', () => {
  it('replaces only the target line, preserving indentation', () => {
    const { text } = extractTranslations(INDENTED_FIXTURE);
    const updated = replaceMappedValue(text, 'ja', 'nav.features', 'ようこそ');
    const beforeLines = text.split('\n');
    const afterLines = updated.split('\n');
    expect(afterLines.length).toBe(beforeLines.length);
    const diffs = beforeLines.filter((line, i) => line !== afterLines[i]);
    expect(diffs.length).toBe(1);
    expect(afterLines[2]).toBe('        "nav.features": "ようこそ"');
    // The other locale is untouched.
    expect(afterLines[5]).toBe('        "nav.features": "Features"');
  });

  it('leaves sibling locales alone when keys collide across locales', () => {
    const { text } = extractTranslations(INDENTED_FIXTURE);
    const updated = replaceMappedValue(text, 'en', 'nav.features', 'Welcome');
    expect(updated).toContain('"nav.features": "機能"');
    expect(updated).toContain('"nav.features": "Welcome"');
  });

  it('appends a new key with matching indentation, keeping the block parseable', () => {
    const { text } = extractTranslations(INDENTED_FIXTURE);
    const updated = replaceMappedValue(text, 'ja', 'nav.new', '新機能');
    expect(updated).toContain('        "nav.features": "機能",\n        "nav.new": "新機能"');
    const reparsed = extractTranslations(`<script>\n${updated}\n</script>`);
    expect(reparsed.obj.ja['nav.new']).toBe('新機能');
    expect(reparsed.obj.ja['nav.features']).toBe('機能');
  });
});

describe('syncDocsTranslations', () => {
  let workDir = '';
  let docsCopy = '';

  beforeEach(() => {
    workDir = mkdtempSync(join(tmpdir(), 'sync-docs-'));
    docsCopy = join(workDir, 'index.html');
  });

  afterEach(() => {
    rmSync(workDir, { recursive: true, force: true });
  });

  it('leaves the real docs/index.html byte-identical with the empty key map', () => {
    copyFileSync(realDocsPath, docsCopy);
    const before = readFileSync(docsCopy, 'utf8');
    const result = syncDocsTranslations({
      docsPath: docsCopy,
      mapPath: realMapPath,
      messagesDir: realMessagesDir,
    });
    expect(result.changed).toBe(0);
    expect(result.wrote).toBe(false);
    expect(readFileSync(docsCopy, 'utf8')).toBe(before);
  });

  it('changes only the mapped line when the map has an entry', () => {
    writeFileSync(docsCopy, INDENTED_FIXTURE, 'utf8');
    const mapPath = join(workDir, 'map.json');
    writeFileSync(
      mapPath,
      JSON.stringify({ ja: { greeting: 'nav.features' }, en: {} }),
      'utf8',
    );
    const messagesDir = join(workDir, 'locales');
    mkdirSync(join(messagesDir, 'ja'), { recursive: true });
    mkdirSync(join(messagesDir, 'en'), { recursive: true });
    writeFileSync(
      join(messagesDir, 'ja', 'messages.json'),
      JSON.stringify({ greeting: { message: 'ようこそ' } }),
      'utf8',
    );
    writeFileSync(
      join(messagesDir, 'en', 'messages.json'),
      JSON.stringify({}),
      'utf8',
    );

    const result = syncDocsTranslations({ docsPath: docsCopy, mapPath, messagesDir });
    expect(result.changed).toBe(1);
    expect(result.wrote).toBe(true);

    const afterLines = readFileSync(docsCopy, 'utf8').split('\n');
    const beforeLines = INDENTED_FIXTURE.split('\n');
    expect(afterLines.length).toBe(beforeLines.length);
    expect(afterLines[3]).toBe('        "nav.features": "ようこそ"');
    for (let i = 0; i < beforeLines.length; i += 1) {
      if (i !== 3) {
        expect(afterLines[i]).toBe(beforeLines[i]);
      }
    }
  });

  it('writes $-sequences in mapped values back byte-exact', () => {
    const tricky = 'a$&b$\'c$`d';
    writeFileSync(docsCopy, INDENTED_FIXTURE, 'utf8');
    const mapPath = join(workDir, 'map.json');
    writeFileSync(
      mapPath,
      JSON.stringify({ ja: { greeting: 'nav.features' }, en: {} }),
      'utf8',
    );
    const messagesDir = join(workDir, 'locales');
    mkdirSync(join(messagesDir, 'ja'), { recursive: true });
    mkdirSync(join(messagesDir, 'en'), { recursive: true });
    writeFileSync(
      join(messagesDir, 'ja', 'messages.json'),
      JSON.stringify({ greeting: { message: tricky } }),
      'utf8',
    );
    writeFileSync(
      join(messagesDir, 'en', 'messages.json'),
      JSON.stringify({}),
      'utf8',
    );

    const result = syncDocsTranslations({ docsPath: docsCopy, mapPath, messagesDir });
    expect(result.changed).toBe(1);
    expect(result.wrote).toBe(true);

    const after = readFileSync(docsCopy, 'utf8');
    expect(after).toContain(`"nav.features": ${JSON.stringify(tricky)}`);
    const { obj } = extractTranslations(after);
    expect(obj.ja['nav.features']).toBe(tricky);
  });

  it('keeps brace matching intact when a translation contains braces', () => {
    const braced = 'Hello {name}, use {x} and } {';
    const { text } = extractTranslations(INDENTED_FIXTURE);
    const updated = replaceMappedValue(text, 'ja', 'nav.features', braced);
    const reparsed = extractTranslations(`<script>\n${updated}\n</script>`);
    expect(reparsed.obj.ja['nav.features']).toBe(braced);
    expect(reparsed.obj.en['nav.features']).toBe('Features');
  });
});
