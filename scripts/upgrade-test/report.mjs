/**
 * report.mjs ― Markdown report for the 6.8 upgrade test (Shift-JIS-safe output).
 */

import { assertNoSecretLeak, sanitizeForShiftJisDocs } from '../ga-smoke/reporter.mjs';

const cp932Chars = (() => {
  const set = new Set(['\n', '\t']);
  const dec = new TextDecoder('shift_jis', { fatal: false });
  for (let b = 0x20; b < 0x7f; b++) set.add(String.fromCharCode(b));
  for (let b = 0xa1; b <= 0xdf; b++) set.add(dec.decode(Uint8Array.of(b)));
  for (let lead = 0x81; lead <= 0xfc; lead++) {
    if (lead > 0x9f && lead < 0xe0) continue;
    for (let trail = 0x40; trail <= 0xfc; trail++) {
      if (trail === 0x7f) continue;
      const ch = dec.decode(Uint8Array.of(lead, trail));
      if (ch.length === 1 && ch !== '\ufffd') set.add(ch);
    }
  }
  return set;
})();

/** Replace any character outside CP932 with a visible `U+XXXX` marker. */
export function toShiftJisSafe(text) {
  let out = '';
  const normalized = sanitizeForShiftJisDocs(text).replaceAll('\u2019', "'").replaceAll('\u201c', '"').replaceAll('\u201d', '"');
  for (const ch of normalized) {
    out += cp932Chars.has(ch) ? ch : `U+${ch.codePointAt(0).toString(16).toUpperCase().padStart(4, '0')}`;
  }
  return out;
}

const cell = (v) => String(v ?? '').replaceAll('|', '/').replaceAll('\n', ' ');
const json = (v) => cell(JSON.stringify(v));

function warningsSection(r) {
  if (!r.warnings) return ['権限警告: 取得できなかった'];
  const lines = [`権限警告 (chrome.management.getPermissionWarningsByManifest、UI 言語 ${r.warnings.uiLanguage}):`, ''];
  lines.push(`6.8.21 manifest (${r.warnings.baseline.length} 件):`);
  for (const w of r.warnings.baseline) lines.push(`- ${w}`);
  lines.push('');
  lines.push(`現行 manifest (${r.warnings.current.length} 件):`);
  for (const w of r.warnings.current) lines.push(`- ${w}`);
  lines.push('');
  lines.push(`新 manifest にだけある警告: ${r.warnings.added.length ? r.warnings.added.join(' / ') : 'なし'}`);
  lines.push(`旧 manifest にだけある警告: ${r.warnings.removed.length ? r.warnings.removed.join(' / ') : 'なし'}`);
  lines.push(`判定: ${r.verdict}`);
  return lines;
}

export function renderReport(meta, results, secrets) {
  const L = [];
  L.push('# v6.8.21 から現行ビルドへの同一プロファイル更新テスト');
  L.push('');
  L.push(`- 実行: ${meta.startedAt} から ${meta.finishedAt}`);
  L.push(`- 更新前: ${meta.baselineVersion} (${meta.baselineRef} ${meta.baselineSha})`);
  L.push(`- 更新後: ${meta.currentVersion} (HEAD ${meta.currentSha}${meta.currentDirty ? '、未コミットの変更あり' : ''})`);
  L.push(`- Node ${meta.node} / ${meta.platform}`);
  L.push('- 方式: 固定ディレクトリの unpacked 拡張機能を、ブラウザ起動中に現行ビルドへ差し替えて再読み込み (Edge は chrome.runtime.reload()、Brave は同じパスへの CDP Extensions.loadUnpacked。拡張機能 ID とプロファイルは同じ)。その後ブラウザを 3 回再起動');
  L.push('- Brave は CDP で読み込んだ拡張機能を再起動後に保持しないため、再起動のたびに同じパスを読み込み直す (ID はパスから決まるので同じ。ストレージはプロファイルに残る)');
  L.push('');
  for (const r of results) {
    L.push(`## ${r.browser}`);
    L.push('');
    if (r.fatal) {
      L.push(`実行できなかった: ${cell(r.fatal.split('\n')[0])}`);
      L.push('');
      continue;
    }
    L.push(`- ブラウザ: ${r.browserVersion}`);
    L.push(`- 拡張機能 ID: ${r.extensionId}`);
    L.push(`- 拡張機能の読み込み: ${(r.loadMethods ?? []).join(' / ')}`);
    if (r.seed) L.push(`- 投入 (${r.seed.version}): ${r.seed.log.join('。')}`);
    L.push('');
    L.push('| 確認 | 結果 | 詳細 |');
    L.push('|------|------|------|');
    for (const c of r.checks) L.push(`| ${cell(c.label)} | ${c.pass ? 'OK' : 'NG'} | ${cell(c.detail)} |`);
    L.push('');
    const failedSteps = r.steps.filter((s) => !s.ok);
    if (failedSteps.length) {
      L.push('失敗した手順:');
      for (const s of failedSteps) L.push(`- ${s.name}: ${cell(s.error.split('\n')[0])}`);
      L.push('');
    }
    if (r.consent) {
      L.push('プライバシー同意:');
      L.push(`- 更新前の保存値: ${json(r.consent.before)}`);
      L.push(`- 更新直後の保存値: ${json(r.consent.after)}`);
      if (r.consent.modalAfterUpdate) {
        L.push(`- 更新直後: ツールバーバッジ "${r.consent.badgeAfterUpdate}"、ポップアップの同意モーダル ${r.consent.modalAfterUpdate.visible ? `表示 (見出し「${r.consent.modalAfterUpdate.title}」)` : '非表示'}`);
      }
      if (r.consent.afterReconsent) {
        L.push(`- 再同意後: モーダル ${r.consent.afterReconsent.reappeared ? '再表示あり' : '再表示なし'}、バッジ "${r.consent.afterReconsent.badge}"、保存値 ${json(r.consent.afterReconsent.consent)}`);
      }
      if (r.consent.afterRestart) {
        L.push(`- 再同意後にブラウザ再起動: モーダル ${r.consent.afterRestart.modal.visible ? '表示' : '非表示'}、バッジ "${r.consent.afterRestart.badge}"`);
      }
      L.push('');
    }
    if (r.secret) {
      L.push(`匿名モードの ENCRYPTION_SECRET: ${r.secret.before} -> ${r.secret.after}。IndexedDB: 更新前 [${r.secret.idbBefore.join(', ')}] / 更新後 [${r.secret.idbAfter.join(', ')}]`);
      L.push('');
    }
    if (r.aiTest) {
      L.push(`TEST_AI の応答 (先頭のみ): ${cell(r.aiTest)}`);
      L.push('');
    }
    if (r.idempotency) {
      const i = r.idempotency;
      L.push(`再起動での変化: 更新直後->再起動1 の監視キー [${i.updateToRestart1.watched.join(', ')}] (settings 内 [${i.updateToRestart1.settingsKeys.join(', ')}]) / 再起動1->2 の監視キー [${i.restart1ToRestart2.watched.join(', ')}] (settings 内 [${i.restart1ToRestart2.settingsKeys.join(', ')}]、その他のキー [${i.restart1ToRestart2.other.join(', ')}])`);
      L.push('');
    }
    if (r.logs?.afterRestart3?.length) {
      L.push('拡張機能のログ (INFO 以外と onInstalled、最終起動時点の全履歴):');
      for (const e of r.logs.afterRestart3.slice(-40)) L.push(`- ${cell(e)}`);
      L.push('');
    }
    L.push(...warningsSection(r));
    L.push('');
    if (r.swErrors?.length) {
      L.push('service worker の console error:');
      for (const e of r.swErrors.slice(0, 20)) L.push(`- ${cell(e)}`);
      L.push('');
    }
  }
  L.push('## 制約');
  L.push('');
  L.push('- unpacked の reload はストア更新と同じ onInstalled(update) を通るが、Chromium は unpacked 拡張機能に権限増加時の無効化を適用しない。無効化と再承認の判定は getPermissionWarningsByManifest の警告差分 (新 manifest にだけある警告の有無) で行う');
  L.push('- ブラウザを閉じている間に unpacked ディレクトリを差し替えて起動し直す方式は使わない。Edge ではキャッシュ済みの 6.8.21 の service worker が新しいページと組み合わさって動き、ストア更新では起きない状態になるため');
  L.push('- マスターパスワード有りのプロファイルと、旧 wa-sqlite DB を持つプロファイルは投入していない');
  L.push('- Firefox は対象外 (getPermissionWarningsByManifest と Chromium の更新時無効化の仕組みが無い)');
  const text = toShiftJisSafe(L.join('\n') + '\n');
  assertNoSecretLeak(text, secrets);
  return text;
}
