/**
 * encryptOnExportPolicy.test.ts
 *
 * PBI 2026-12-18-01: 「エクスポート時に暗号化」の fail-closed 判定
 * (`!== false`) を 1 本の純粋述語に集約したことを固定する。
 *
 * - truth table: `false` だけが平文。未設定・非 boolean の破損値は暗号化
 * - SSOT: 表示経路 (dashboard/masterPassword.ts) と実行経路
 *   (utils/settingsExportImportUiCore.ts) の両方が述語を通り、どちらの
 *   ファイルにもインライン比較が残っていない (1 本を元に戻す変更を赤にする)
 * - HTML: entrypoints/options/index.html の `checked` が DEFAULT_SETTINGS と
 *   同値であること。HTML は TS の定数を import できないため不可避な複製で
 *   あり、増やさないことをここで 1 点だけ固定する
 */
import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { repoRootFromUrl } from '../../../../testDir/repoRoot.js';
import { isEncryptOnExportEnabled } from '../encryptOnExportPolicy.js';
import { DEFAULT_SETTINGS } from '../defaults.js';
import { StorageKeys } from '../types.js';

const REPO_ROOT = repoRootFromUrl(import.meta.url);

/** 暗号化側に倒れなければならない値 (fail-closed の全分岐)。 */
const ENCRYPTING_CASES: Array<[string, unknown]> = [
  ['未設定 (undefined)', undefined],
  ['true', true],
  ["文字列 'false'", 'false'],
  ['0', 0],
  ['空文字', ''],
  ['null', null],
  ['空オブジェクト {}', {}],
  ['空配列 []', []],
  ['NaN', Number.NaN],
];

/** 判定を持つ 2 つの呼び出し元と、それぞれの import 指定子。 */
const CALL_SITES: Array<[string, string]> = [
  ['src/utils/settingsExportImportUiCore.ts', './storage/encryptOnExportPolicy.js'],
  ['src/dashboard/masterPassword.ts', '../utils/storage/encryptOnExportPolicy.js'],
];

describe('isEncryptOnExportEnabled の truth table (fail-closed)', () => {
  it('false だけが平文を意味する', () => {
    expect(isEncryptOnExportEnabled({ mp_encrypt_on_export: false })).toBe(false);
  });

  it('キー自体が無い設定は暗号化に倒れる (既定オン)', () => {
    expect(isEncryptOnExportEnabled({})).toBe(true);
  });

  it.each(ENCRYPTING_CASES)('%s は暗号化に倒れる', (_label, value) => {
    expect(isEncryptOnExportEnabled({ mp_encrypt_on_export: value })).toBe(true);
  });
});

describe('fail-closed の判定は 1 ファイルだけが持つ (SSOT pin)', () => {
  it('表示経路と実行経路の両方が共有述語を import して呼ぶ', () => {
    for (const [relPath, specifier] of CALL_SITES) {
      const source = readFileSync(join(REPO_ROOT, relPath), 'utf-8');
      expect(source, `${relPath} は述語を import する`).toContain(`from '${specifier}'`);
      expect(source, `${relPath} は述語を呼ぶ`).toContain('isEncryptOnExportEnabled(');
    }
  });

  it('呼び出し側に !== false のインライン比較が残っていない', () => {
    for (const [relPath] of CALL_SITES) {
      const source = readFileSync(join(REPO_ROOT, relPath), 'utf-8');
      const offenders = source
        .split('\n')
        .map((line, index) => ({ line, lineNo: index + 1 }))
        .filter(
          ({ line }) =>
            /MP_ENCRYPT_ON_EXPORT|mp_encrypt_on_export/i.test(line) && line.includes('!== false')
        )
        .map(({ lineNo }) => lineNo);
      expect(offenders, `${relPath} のインライン比較 (行番号)`).toEqual([]);
    }
  });
});

describe('index.html の checked は既定値の複製 (1 点のみ)', () => {
  it('encryptOnExport の checked が DEFAULT_SETTINGS の値と同値である', () => {
    const html = readFileSync(join(REPO_ROOT, 'entrypoints/options/index.html'), 'utf-8');
    const checkboxLine = html
      .split('\n')
      .find((line) => line.includes('id="encryptOnExport"') && line.includes('type="checkbox"'));
    expect(checkboxLine, 'encryptOnExport の checkbox 行').toBeDefined();
    expect(/\schecked(?:\s|>)/.test(checkboxLine as string)).toBe(
      DEFAULT_SETTINGS[StorageKeys.MP_ENCRYPT_ON_EXPORT]
    );
  });
});
