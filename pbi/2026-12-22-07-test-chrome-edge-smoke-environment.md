# PBI: Chrome と Edge の実機検証環境を用意して smoke を回す

## ユーザーストーリー
リリース担当者として、v6.10.0 の最終ツリーを Chrome と Edge の実機で smoke にかけたい。なぜなら、利用者の大半は Chrome で、この環境には Google Chrome が無く、Brave や Firefox の合格を Chrome の合格として数えられないから。

## ビジネス価値
- 親 PBI の最終ゲートで未完了の blocker (Chrome 不在、Edge smoke 未実施) を解消する
- Chrome Web Store と Edge Add-ons への提出前に、配布 zip (`OW_E2E_PROBE=0`) の実機動作を確認できる
- 結果を `dev-docs/manual-tests/release-ga-smoke.md` に残し、次回以降の基準にできる

## 現状の事実
- `package.json` の `smoke:ga` は `node scripts/ga-smoke/index.mjs`、`smoke:ga:live` は同 `--live`
- 実在するフラグ (`scripts/ga-smoke/index.mjs`): `--browsers=chrome,edge,firefox` (任意で brave)、`--skip-build`、`--live`、`--assisted`、`--no-assisted` (別名 `--ci`)、`--flows=1,2,...` (1 から 10)、`--write-log`、`--help`
- 既定の対象は chrome / edge / firefox の 3 つ。brave は chrome の zip を共有する任意対象で、レポートに別列が付く
- 実行ファイルの解決は OS の既定パスまたは環境変数 `GA_SMOKE_<BROWSER>_BIN` (例 `GA_SMOKE_CHROME_BIN`、`GA_SMOKE_EDGE_BIN`)。解決に失敗した場合の挙動は `scripts/ga-smoke/buildAndVerifyArtifacts.mjs` で着手時に確認する
- この環境: Google Chrome 不在 (`not-installed`)、Edge 158.0.4370.61 は導入済みだが smoke 未実施。Firefox と Brave は 6.9.87 の途中ツリーで合格 9・一部自動 1・不合格 0
- 実機手順の正本は `dev-docs/manual-tests/release-ga-smoke.md`

## BDD受け入れシナリオ

```gherkin
Scenario: Chrome で smoke を実行する
  Given Google Chrome が導入されている (この環境に導入するか、担当者の実機を使う)
  And   v6.10.0 の最終ツリーが確定している
  When  npm run smoke:ga -- --browsers=chrome --no-assisted --write-log を実行する
  Then  chrome 列の結果が合格 9・一部自動 1・不合格 0 相当で記録される
  And   Chrome の版がレポートに記録される

Scenario: Edge で smoke を実行する
  Given Edge 158 が導入されている
  When  npm run smoke:ga -- --browsers=edge --no-assisted --write-log を実行する
  Then  edge 列の結果が記録され、不合格があれば原因と fix PBI が記録される

Scenario: 代用しない
  Given Chrome を実行できなかった
  When  Brave の結果がある
  Then  親 PBI には Chrome は未実施と書く (Brave を Chrome の代わりに数えない)
```

## 受け入れ基準
- [ ] Chrome を導入する、または担当者の実機を指定した。導入方法 (Chrome for Testing か通常版か) と版を記録した。Chrome for Testing を使う場合は `GA_SMOKE_CHROME_BIN` に実行ファイルを指定し、通常の Chrome と挙動が違う可能性を結果に明記する
- [ ] 最終ツリーで `npm run smoke:ga -- --browsers=chrome --no-assisted --write-log` を実行し、chrome 列の結果が記録されている
- [ ] 最終ツリーで `npm run smoke:ga -- --browsers=edge --no-assisted --write-log` を実行し、edge 列の結果が記録されている
- [ ] `--assisted` が必要な目視項目 (SQLite 監視付きの Chrome UI 確認) は TTY の実機で 1 回実施したか、未実施として親 PBI に残した
- [ ] 実行時のコミット SHA、ビルドした zip の SHA256、ブラウザの版、実行日時を `dev-docs/manual-tests/release-ga-smoke.md` の実施ログに残した
- [ ] 不合格があれば原因を分類し、fix PBI を起票した。環境起因 (ポート衝突、権限) と製品起因を区別した
- [ ] 親 PBI の smoke 項目 (「Firefox / Brave の結果を記録する。Chrome / Edge を実行できない場合は blocker として明示する」) を、この結果で更新した
- [ ] Firefox と Brave も最終ツリーで再実行した (途中ツリーの証跡は使わない)

## テスト戦略
- 実機: 上記コマンド。`--live` は Obsidian / Ollama が実際に動いている場合だけ追加する
- レポート: ランナーが生成する report.md / report.json と、`--write-log` による追記先を確認する。レポートは Shift-JIS 範囲で出力される設計
- 文書ゲート: 追記した実施ログに `node scripts/check-docs-chars.mjs` をかける

## 実装者向け注記

### 進め方
1. 最終ツリーが確定するまで待つ。途中ツリーで実行しても親 PBI の証跡にならない
2. `npm run smoke:ga -- --help` でフラグを確認してから実行する
3. 実行中のブラウザはランナーが fresh プロファイルで起動する。普段使いのプロファイルを使わない
4. 失敗が出たら `--flows=N` で該当フローだけを再実行して切り分ける。再実行で合格したからといって不合格の記録を消さない

### 落とし穴
- Chrome 137 以降は branded Chrome の `--load-extension` が使えないため、unpacked 読み込みの可否は版で変わる。ランナーがどう扱うかは `scripts/ga-smoke/drivers/chromiumDriver.mjs` で着手時に確認する
- `--skip-build` は既存 zip の流用になる。最終ツリーの検証では付けない
- ローカルのループバックポートを使う fixture サーバーがあるため、他のプロセスと衝突しないようにする
- 待ち時間は 10 秒以下のポーリングで書く (AGENTS.md の規約)

## 見積もり
3 SP / 副作用: 🟢 (環境準備と検証のみ。製品コードの変更なし)

## 依存
- 親 PBI: [v6.10.0 リリース準備](2026-12-20-02-chore-release-6-10-0-prep.md)
- 関連: 2026-12-22-04 (更新検証も同じ実機を使う)、2026-12-22-05 / 06 (実機確認項目)

## Definition of Done
- [ ] Chrome と Edge の最終ツリーでの結果が実施ログと親 PBI に記録されている
- [ ] Chrome を実行できなかった場合は blocker として明示され、Brave で代用されていない
- [ ] 不合格があれば fix PBI が起票されている
