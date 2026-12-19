# PBI: リリース前の実機・人手確認を完了可能な範囲で実行する

## ユーザーストーリー
リリースを担当する開発者として、配布物の実機検証を自動化できる範囲は実行し、できない範囲は理由を明記してほしい。なぜなら、実ブラウザ・ストア認証・人の目視が必要な項目が「未完了のまま」曖昧に残ると、リリース可否の判断を誤るから。

## ビジネス価値
- 実 Firefox で `npm run smoke:ga` を実行し、puppeteer-core 26 の実機 WebDriver BiDi 経路を検証する
- AMO 実 sign は認証 secret 不在の blocker とし、認証不要な `publish-stores.test.ts`・`web-ext lint`・sources archive 準備を先に検証する
- PBI 2026-12-09-07 の人手確認 2 項目（実機手順・画像 8 枚）と、通知・診断パネルの目視を未確認のまま残さず明示する
- 詳細な 30x3 分析: [whywhy-2026-12-19-remaining-tasks.md](../dev-docs/whywhy-2026-12-19-remaining-tasks.md)

## 現状の実測 (2026-12-19)

- `collectEnvironmentMetadata`: Firefox Developer Edition 163.0b1 (実行可)、Microsoft Edge 158.0.4370.61 (実行可)、Google Chrome は不在 (`not-installed`)
- 前回の `dev-docs/manual-tests/release-ga-smoke.md` 記録は v6.9.82 (2026-12-01)。現在の package 版は 6.9.87
- AMO 用 env `AMO_AUTO_SUBMIT` / `WEB_EXT_API_KEY` / `WEB_EXT_API_SECRET` は本環境に未設定
- `docs/images/` の対象 8 枚: `encrypted-backup-{auth,created,panel,restored}.png`、`obsidian-api-key.png`、`obsidian-daily-notes.png`、`obsidian-plugin-install.png`、`yasumaro-setup.png`

## BDD受け入れシナリオ

```gherkin
Scenario: 実 Firefox で配布 zip が主要フローを完走する
  Given OW_E2E_PROBE=0 でビルドした最新版の成果物がある
  When  npm run smoke:ga -- --browsers=firefox --no-assisted を実行する
  Then  10 フローのレポートが出力され、失敗 0 で Firefox の結果が記録される

Scenario: AMO の認証不要検証が通る
  Given AMO の実認証情報は環境に無い
  When  publish-stores の単体テスト、web-ext lint、sources archive 準備を実行する
  Then  コマンド・gate・archive 準備の検証が通り、実 sign は blocker として記録される

Scenario: 人が必要な確認は未確認のまま明示される
  Given 画像 8 枚の目視・実機手順・OS 通知クリックが残っている
  When  この PBI の結果をまとめる
  Then  自動化で完了した範囲と、人が実施すべき残項目が分離されている
```

## 受け入れ基準
- [x] 最新 main で `npm run build`（`OW_E2E_PROBE=0`）し、`npm run smoke:ga -- --browsers=firefox --no-assisted --write-log` を実行して report を確認する
- [x] `dev-docs/manual-tests/release-ga-smoke.md` に版・日付・OS・Firefox 版・結果が追記されている（秘密情報なし）
- [x] `scripts/__tests__/publish-stores.test.ts`、`npx web-ext lint --source-dir dist/firefox-mv3`、`node scripts/publish/amo-prepare-sources.mjs`（適切な `VERSION` と `OW_E2E_PROBE=0`）を実行し結果を記録する
- [x] Chrome 不在、AMO 実 sign の secret 不在、PBI 2026-12-09-07 の人手 2 項目、通知・診断の目視を blocker / 人手項目として列挙する
- [x] PBI 2026-12-09-07 の未確認チェックボックスは人による確認が済むまで埋めない
- [x] `npm run release:check:fast` と `node scripts/check-docs-chars.mjs` を通す

## 実施結果 (2026-12-19、PR #287)

- ベース: main `a014c52e6` (PR #285 Rust/WASM patch 更新と PR #286 sunset PBI チェック追記のマージ後)。package 版 6.9.87。
- Firefox smoke: `npm run smoke:ga -- --browsers=firefox --no-assisted --write-log` を実行し終了コード 0。Stage 1 で `OW_E2E_PROBE=0` の firefox zip を再ビルドし 73 ファイル・probe-free OK を確認。Firefox 163.0 (Developer Edition 163.0b1) で 10 フローを実行し、合格 9・一部自動 1 (#3 はポップアップ経路のみ自動で omnibox/ショートカット/右クリックは補助・手動)・不合格 0。#5 内蔵 AI は unavailable だが要約なし記録とローカル AI 要約は合格。ja / en-US とも合格 (rawMsg=false)。report は gitignore 対象の `reports/ga-smoke/6.9.87-2026-12-19/report.md` / `report.json` に生成。
- smoke 結果は `dev-docs/manual-tests/release-ga-smoke.md` の自動実行記録 (2026-12-19) に追記された。版 6.9.87 (git `a014c52e6`)、macOS 27.2.1 (26B131)、Firefox 合格 9・一部自動 1・不合格 0。同記録の Chrome は not-installed / 未実施、Edge 158.0.4370.61 は未実施。
- AMO 認証不要検証: `scripts/__tests__/publish-stores.test.ts` 1 ファイル 52 tests 合格。`npx web-ext lint --source-dir dist/firefox-mv3` は errors 0 / notices 0 / warnings 0。`VERSION=6.9.87 OW_E2E_PROBE=0 node scripts/publish/amo-prepare-sources.mjs` は `AMO sources archive ready: dist/yasumaro-6.9.87-sources.zip` で終了コード 0。
- リリースゲート: `npm run test:coverage` で coverage-summary.json を生成 (Statements 93.75% / Branches 89.27% / Functions 93.12% / Lines 94.82%)。`npm run release:check:fast` は build / deps / dependings / docs / tests / metadata / manifest / i18n / privacy の 9 項目すべて合格、0 失敗。`node scripts/check-docs-chars.mjs` は 2118 ファイル 0 violations。

### blocker と人手項目 (未完了のまま分離)

- Google Chrome はこの環境に不在 (`not-installed`) のため Chrome smoke は未実施。Edge 158.0.4370.61 はインストール済みだが今回の必須範囲外のため未実施。Firefox のみの結果を 3 ブラウザ合格として扱わない。
- AMO 実 sign は `AMO_AUTO_SUBMIT` / `WEB_EXT_API_KEY` / `WEB_EXT_API_SECRET` が環境に無いため未実施 (blocker)。同版の再提出は Conflict になるため反復せず、リリース workflow の secret で実行する。
- PBI 2026-12-09-07 の未確認 2 チェックボックス (実機手順の通し確認、`docs/images/` 8 枚の目視突合せ) は未チェックのまま維持する。
- Firefox smoke の #3 のブラウザ UI 3 経路 (omnibox `y` / `Alt+Shift+Y` / 右クリック)、OS ネイティブ通知クリック、通知・診断パネルの目視 (wasqlite sunset 後の旧移行セクション残存・レイアウト回帰を含む) は人手確認項目。

## テスト戦略
- 自動実行: `smoke:ga` の Firefox 結果、report.json の flow status / locale、secret leak guard
- 補助検証: `publish-stores.test.ts`、`web-ext lint`、sources archive の生成有無、Edge 追加実行は任意
- 人手検証: 実機手順の通し確認、画像 8 枚の突合せ、OS 通知クリック（`--no-assisted` の範囲外）

## 見積もり
2 SP / 副作用: 🟢 (検証・記録のみ。製品コードは変更しない)

## 実装者向け注記

### 実行手順
1. コード変更がすべて main に入った後、`npm run build` 相当を `smoke:ga` 自身に作らせる（`--skip-build` を使わない）
2. `npm run smoke:ga -- --browsers=firefox --no-assisted --write-log`
3. report.md / report.json を確認し、Chrome 不在を 3 ブラウザ合格と書かない
4. `npx vitest run scripts/__tests__/publish-stores.test.ts`、`npx web-ext lint --source-dir dist/firefox-mv3`、`VERSION=<version> node scripts/publish/amo-prepare-sources.mjs` を実行
5. PBI 2026-12-09-07 と release-ga-smoke.md の残項目を確認し、この PBI の結果を記録

### 落とし穴
- `reports/` は gitignore 済み。report を誤コミットしない。秘密情報を貼らない
- AMO の同版再提出は Conflict になるため実 sign を反復しない。認証はリリース workflow の secret に閉じる
- Chrome が無い環境で 3 ブラウザ既定の `smoke:ga` を回すと起動失敗する。`GA_SMOKE_CHROME_BIN` を指定できるが、勝手にブラウザを導入しない
- `--assisted` のブラウザ外枠 UI・OS 通知クリックと画像目視は自動化で代替しない
- package 版は作業版 6.9.87 のまま。リリース版番号を偽らない

## Definition of Done
- [x] Firefox smoke の結果と AMO 代替検証の結果が PBI / manual-tests に記録されている
- [x] 残 blocker と人手項目が明記され、PBI 2026-12-09-07 の未確認項目を誤って完了にしていない
