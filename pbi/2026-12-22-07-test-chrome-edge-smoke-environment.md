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

## 実施結果 (2026-12-24、エージェントがこの Mac で実行)

コマンド: `npm run smoke:ga -- --browsers=edge,firefox,brave --no-assisted` (origin/main、拡張機能 6.9.88 の版上げ前のツリー)。

| ブラウザ | 結果 |
|---|---|
| Edge | フロー 1、2、4、5、6、7、8、9、10 が合格。3 (手動記録) は一部自動 |
| Firefox (Developer Edition) | 同上 |
| Brave | 同上 |
| ja / en の表示確認 | 両方 ok。生のメッセージキーの露出なし |

- 不合格は 0 件。フロー 3 の omnibox `y`、Alt+Shift+Y、右クリックの 3 経路は `--assisted` が必要で、未確認
- フロー 10 (Webhook) は、`https://127.0.0.1:27123` への到達、許可リスト外と HTTP の拒否、トークン非露出が 3 ブラウザとも合格した
- Chrome 本体はこの Mac に無く未実施。Brave の結果は Chrome の代わりに数えない
- 版上げ前の 6.9.88 での結果。6.10.0 の最終ツリーでの再実行は版上げ後に必要で、実行時のコミット SHA と zip の SHA256 は記録していない
- レポート: ワークツリー内 `reports/ga-smoke/6.9.88-2026-12-24/report.md` (コミットしていない)

## UI 経路の無人自動化 (2026-12-25、エージェントがこの Mac で実行)

フロー 3 で `--no-assisted` だと一部自動になっていた 3 経路と、ポップアップのキーボード操作を、人手なしで回せるようにした。osascript など OS の UI 自動化は使っていない。

- 実行: `node scripts/ga-smoke/uiAutomation.mjs --browsers=edge,brave,firefox` (`--skip-build` を付けなければ `OW_E2E_PROBE=0` の配布 zip をビルドして使う)。結果は `reports/ga-smoke/ui-automation-<版>-<日付>/report.md` と `report.json` に、コミット SHA、OS、ブラウザの版とともに出る
- `npm run smoke:ga -- --no-assisted` のフロー 3 も同じ確認を実行し、備考に経路ごとの到達水準を書く。omnibox と右クリックは UI 未経由のため、フロー 3 は一部自動のまま (自動部分が失敗すれば不合格)
- 実装: `scripts/ga-smoke/flows/browserUiEntryPoints.mjs` (3 経路)、`scripts/ga-smoke/flows/popupKeyboardA11y.mjs` (キーボード操作)、単体テスト `scripts/__tests__/ga-smoke-ui-automation.test.ts`

### 到達水準 (経路ごと)

| 経路 | Edge / Brave | Firefox Developer Edition |
|---|---|---|
| Alt+Shift+Y (`record-current-page`) | UI 経路で自動。CDP `Input.dispatchKeyEvent` にネイティブのキーコードを付けて送ると、ページが消費しなかったキーをブラウザがアクセラレータとして解決し、`chrome.commands.onCommand` が発火する。host_permissions 外のページ (activeTab 付与が要る経路) でも記録まで確認した。OS のキーボードから入れた入力ではない点だけが実操作と違う | 自動化不可。WebDriver BiDi の合成キー入力では記録されなかった。WebExtension のイベントに `dispatch` が無く、この driver から背景スクリプトの文脈でも評価できない |
| omnibox `y` + Enter | イベントハンドラ水準のみ自動。SW 上で `chrome.omnibox.onInputEntered.dispatch` を呼び、拡張が登録したリスナーに届いて記録されることを確認した。アドレスバーはブラウザのネイティブ UI で、CDP の入力はページのレンダラにしか届かないため、実 UI は自動化不可 | 自動化不可 (同上) |
| 右クリック -> Yasumaro で記録 | イベントハンドラ水準のみ自動。`chrome.contextMenus.onClicked.dispatch` で同様に確認した。メニューは OS ネイティブで、CDP / Playwright から項目を選べない | 自動化不可 (同上) |

- ハンドラ水準の確認は、ブラウザ UI がイベントを発火する部分を通らない。UI 経路の合格としては数えない
- 対照として、入力を何もしないタブが 8 秒以内に記録されないことを毎回確認している。自動記録は確認中だけ滞在 3600 秒・スクロール 100% に設定し、手動記録のレート上限 (既定 5 回 / 60 秒) も一時的に上げる。確認後に元の値へ戻す
- ショートカットは 1 回だけ再送を許し、何回目で記録されたかと、記録されなかった回の SW 側から見たタブ URL の可視性を `report.json` に残す。host_permissions 外のページで 1 回目のキー送出が効かないことがある (開発中の試行 3 回中 2 回、再送を入れた後は 5 回中 1 回 (下記の最終実行の Edge)。その回は SW からタブ URL が見えず、コマンド自体が発火していなかった)。2 回目で記録される。キー送出のタイミングの問題と見ているが、原因は特定していない

### 実行結果 (コミット e70d320c2、2026-12-25)

| ブラウザ | 版 | 結果 |
|---|---|---|
| Edge | 159.0.4402.72 | 合格。ポップアップのキーボード 18 項目すべて合格。Alt+Shift+Y (UI 経路、host_permissions 内と外。外は 2 回目で記録)、3 経路のハンドラ水準がすべて記録まで合格 |
| Brave | 159.0.8154.113 | 合格。キーボード 18 項目、Alt+Shift+Y (UI 経路、内と外とも 1 回目で記録)、3 経路のハンドラ水準がすべて合格 |
| Firefox Developer Edition | 163.0 | 不合格なし。3 経路とも自動化不可 (人手確認が残る)。キーボード確認は未実施 (macOS の Firefox は既定で Tab がボタン類に移らず、Chromium と同じ判定ができない) |

- OS: macOS 27.2.1 (26B131)。拡張機能の版は 6.9.88 (版上げ前)
- zip の SHA256: chrome / edge `69a52a5e7e9e532aaad51e602ac3deaf21e00198d75da3fdc407dca78780a838`、firefox `700b0fb7f6f2744aa45c5e42f72ed8efa5562945cb68faa576b4b433b608996a`
- `npm run smoke:ga -- --browsers=edge --flows=1,3 --no-assisted` でフロー 3 の組み込みも確認した (フロー 3 は一部自動、備考に経路ごとの水準が出る)
- ポップアップのキーボード確認の詳細と所見は `pbi/2026-12-22-11-test-a11y-i18n-final-check.md` に記録した。不具合は見つからなかった

### まだ人手が要るもの

- omnibox `y` + Enter と右クリックメニューの実 UI (全ブラウザ)
- Firefox の Alt+Shift+Y
- OS 通知のクリック (`--assisted` の対象)
- ツールバーから開いた実際のポップアップ (窓の大きさ、ツールバーボタンからのフォーカス移動)。自動確認では popup.html をタブとして開いている
- Chrome 本体での上記すべて (この Mac に Chrome が無い)

## 実施待ち (owner)

2026-12-24 時点で、エージェント環境には Chrome が無く、ディスプレイも無いため、以下はすべてリリース責任者の実機で行う。受け入れ基準と DoD はチェックしない (結果が出るまで未完了)。結果の記録先は、特記なければ `dev-docs/manual-tests/release-ga-smoke.md` 末尾の「実施ログ」。

### 事前準備

- [ ] 最終ツリー (v6.10.0 のタグ予定コミット) を確認し、`git rev-parse HEAD` の値を記録する
- [ ] Chrome (通常版が望ましい) と Edge を導入し、版を記録する。Chrome for Testing を使う場合は `GA_SMOKE_CHROME_BIN` に実行ファイルを指定し、通常版と挙動が違う可能性を結果に書く。Edge は `GA_SMOKE_EDGE_BIN` で指定できる
- [ ] `npm ci` を済ませ、`npm run smoke:ga -- --help` でフラグを確認する (`--browsers`、`--skip-build`、`--live`、`--assisted`、`--no-assisted`、`--flows`、`--write-log`)
- [ ] `OW_E2E_PROBE` が `0` か未設定であることを確認する (`1` が残ると probe 入りの zip になる)。`--skip-build` は付けない

### A. 自動 smoke (Chrome / Edge / Firefox / 任意で Brave)

実行 (別々に、最終ツリーで):

```bash
npm run smoke:ga -- --browsers=chrome --no-assisted --write-log
npm run smoke:ga -- --browsers=edge --no-assisted --write-log
npm run smoke:ga -- --browsers=firefox --no-assisted --write-log
npm run smoke:ga -- --browsers=brave --no-assisted --write-log
```

- 期待結果: chrome 列は 合格 9・一部自動 1・不合格 0 相当 (6.9.87 の Firefox / Brave の結果が基準)。edge 列も記録される。Brave の結果は Chrome の代わりに数えない
- レポート: `reports/ga-smoke/<版>-<日付>/report.md` と `report.json`
- 不合格の切り分け: `npm run smoke:ga -- --browsers=<対象> --no-assisted --flows=<N>` で該当フローだけ再実行する。再実行で合格しても、元の不合格の記録は消さない。環境起因 (ポート衝突、権限) と製品起因を区別し、製品起因は fix PBI を起票する
- 記録する項目: コミット SHA、ビルドした zip の SHA256 (`shasum -a 256 dist/yasumaro-*-chrome.zip` ほか)、ブラウザの版、実行日時、OS
- 実 Obsidian / 実 Ollama が動いている場合だけ `npm run smoke:ga:live` を追加で実行する
- `--assisted` (ブラウザ外枠 UI: アドレスバー `y`、`Alt+Shift+Y`、右クリック、OS 通知クリック) は TTY の実機で 1 回実施する。実施できなければ、未実施として親 PBI に残す。Edge / Brave の `Alt+Shift+Y` は「UI 経路の無人自動化」で UI 経路まで自動確認済み。人手で残るのはアドレスバー `y`、右クリック、OS 通知クリック、Firefox の `Alt+Shift+Y`

### B. 更新検証 (PBI 04 から引き継ぎ。実機手順の正本は `pbi/2026-12-22-04-test-direct-upgrade-6-8-21-to-6-10-0.md` の「実機手順」)

更新検証はストア経由の更新相当でのみ意味がある (unpacked は拡張機能 ID が変わる)。固定 key の zip 差し替えなどで ID を保つ場合は、その制約を結果に書く。結果は PBI 04 の調査結果表と、PBI 2026-12-22-08 の差分表 (項目 13) に反映する。

- [ ] v6.8.21 と v6.9.88 の zip と SHA256SUMS を GitHub Release から取得し、`shasum -a 256 -c SHA256SUMS` でハッシュを検証する (v6.10.0 の最終ビルドも同様)
- [ ] 6.8.21 のプロファイルを作り、設定、API キー (Gemini、`openai`、`openai-compatible`)、`openai-compatible` スロットのカタログ外 https Base URL、マスターパスワード、プライバシー同意、履歴 200 件以上、コレクション、タグを投入する。暗号化エクスポートを更新前に作って保管する
- [ ] 匿名モード (マスターパスワードなし) のプロファイルを別に 1 つ作る
- [ ] 6.10.0 に更新する
  - 権限警告・再承認: 更新時に権限プロンプトが出るか、拡張機能が無効化されるか。出た権限名 (`api.github.com`、`api.mistral.ai`、`api.deepseek.com` ほか) を記録し、スクリーンショットを残す。無効化された場合は再承認操作の前後の状態を記録する
  - 匿名モードのシークレット再ラップ: 更新後に匿名モードのプロファイルで保存済み API キーが復号でき、テスト接続が成功する。マスターパスワード有りのプロファイルでも同様に確認する。API キーの値はスクリーンショットに写さない
  - 移行の冪等性: 診断パネルとログに `STORAGE_MIGRATION_FAILURE` などの移行系エラーコードが出ない。拡張機能を再読み込み (または再起動) して 2 回目の起動でもエラーが出ず、設定値と履歴件数が変わらない
  - 同意: ツールバーバッジが「未同意」になるか、ポップアップに再同意の導線が出るか、再同意前は記録されず再同意後に記録されるか
  - 独自 Base URL: 6.8.21 で保存したカタログ外の URL で AI 呼び出しが成功するか (更新時に承認済みとして引き継がれる設計)。失敗する場合は「Base URL not authorized」の表示を記録する
  - 更新前のバックアップが同じパスワードで復元できる。履歴件数、検索、コレクション、タグが更新前と一致する
  - 旧 wa-sqlite DB のみのプロファイル: 履歴が表示されず、診断パネルに旧 DB の項目がないことを確認する
- [ ] v6.9.88 から v6.10.0 への更新で、権限プロンプトが出ないことを確認する

### C. 日英の目視確認

- [ ] 拡張のポップアップ、設定画面、ダッシュボードを、言語を日本語と英語に切り替えて目視し、文字切れ、はみ出し、未翻訳 (キー名の露出) がないことを確認する。どちらの言語で何を見たかを実施ログの「日本語 UI / 英語 UI の確認」行に書く
- [ ] 変更履歴の対象画面 (リリースノートに載せる画面) は特に確認する

### D. ダークテーマ

- [ ] OS またはブラウザをダークテーマにして、設定画面のプロンプト一覧の `.btn-activate` を表示する。文字が読める (白文字が緑地で読める) こと、`.prompt-provider` の文字色が読めることを確認する。数値の根拠は `pbi/2026-12-22-11-test-a11y-i18n-final-check.md` の修正表。ライトテーマも同様に確認する

### E. ポップアップのキーボード操作

Edge / Brave の popup.html (タブとして表示) は `scripts/ga-smoke/uiAutomation.mjs` で自動確認済み (Tab / Shift+Tab の到達と順序、焦点表示、Enter / Space、Escape、フォーカストラップ。結果は PBI 11)。人手で残るのは以下。

- [ ] Chrome と Firefox で、マウスを使わず Tab / Shift+Tab でポップアップの全操作要素に到達でき、フォーカスの輪郭が見えることを確認する (Firefox は macOS の「キーボードナビゲーション」設定を有効にして行う)
- [ ] ツールバーボタンから開いた実際のポップアップで、開いた直後に焦点がポップアップへ移り、Esc でポップアップが閉じることを確認する
- [ ] スクリーンリーダー (VoiceOver など) で、記録ボタンとバッジの状態が読み上げられることを確認する (任意)

### 記録の更新

- [ ] `dev-docs/manual-tests/release-ga-smoke.md` の「結果記録表」と「実施ログ」を更新する (実施日、拡張の版、OS、各ブラウザの版と結果、日英の確認、不合格と fix PBI)
- [ ] 親 PBI `2026-12-20-02-chore-release-6-10-0-prep.md` の smoke 項目を結果で更新する (Chrome を実行できない場合は blocker として明示し、Brave で代用しない)
- [ ] 追記した実施ログに `node scripts/check-docs-chars.mjs` をかける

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

## 実施結果: Chrome for Testing (2026-12-25、エージェントがこの Mac で実行)

**これは Chrome for Testing での結果で、Google Chrome stable チャネルの結果ではない。** Chrome for Testing は Google 公式のテスト用ビルドで、自動更新が無く、branded Chrome とは別の配布物である。Go/No-Go 基準の Chrome 項目をこの結果で満たすとみなすかは、リリース責任者が判断する (この節ではチェックしない)。

### 再現手順

sudo なしでユーザー領域に Chrome for Testing を入れ、`GA_SMOKE_CHROME_BIN` で smoke ランナーに渡す。ランナーはこの変数が設定されると Playwright の `chrome` channel の代わりにそのファイルで起動し、レポートの版に製品名を付ける (`scripts/ga-smoke/drivers/chromiumDriver.mjs` の `resolveChromiumLaunchTarget` と `formatChromiumSessionVersion`)。

```bash
npx @puppeteer/browsers install chrome@stable --path /tmp/v610-pbi/chrome-for-testing
GA_SMOKE_CHROME_BIN="/tmp/v610-pbi/chrome-for-testing/chrome/mac_arm-159.0.8154.112/chrome-mac-arm64/Google Chrome for Testing.app/Contents/MacOS/Google Chrome for Testing" \
  node scripts/ga-smoke/index.mjs --browsers=chrome --no-assisted
```

### 記録

| 項目 | 値 |
|---|---|
| ブラウザ | Chrome for Testing 159.0.8154.112 (`--version` の出力は `Google Chrome for Testing 159.0.8154.112`、mac-arm64) |
| 拡張の版 | 6.9.88 (manifest 6.9.88)。6.10.0 への版上げ前のツリー |
| コミット | `4a256ef65` (ブランチ `pbi/v610-chrome-for-testing-smoke`)。origin/main `75f8052628c9c736c0aaebeb5dd1f7504fd20030` との差分は `scripts/ga-smoke/drivers/chromiumDriver.mjs`、`scripts/__tests__/ga-smoke.test.ts`、`dev-docs/manual-tests/release-ga-smoke.md` だけで、拡張の配布物には入らない |
| zip | `dist/yasumaro-6.9.88-chrome.zip` (`OW_E2E_PROBE=0`)、SHA256 `69a52a5e7e9e532aaad51e602ac3deaf21e00198d75da3fdc407dca78780a838`。origin/main (`75f805262`) からのビルドでも同じ値だった |
| OS / Node | macOS 27.2.1 (26B131) / Node v26.15.1 |
| 実行 | 2026-12-24T19:54:01Z から 19:55:45Z |
| probe 検査 | 75 ファイルを走査し、E2E probe の痕跡なし |

| フロー | 結果 |
|---|---|
| 1 初回起動 | 合格 |
| 2 自動記録 | 合格 |
| 3 手動記録 | 一部自動。ポップアップ経路は合格。omnibox `y`、Alt+Shift+Y、右クリックは `--assisted` が必要で未確認 |
| 4 Obsidian 保存と競合 | 合格 (モック) |
| 5 AI 要約 | 合格 (モックのローカル AI)。内蔵 AI は unavailable |
| 6 ローカル Markdown 書き出し | 合格 |
| 7 プライバシー確認 | 合格 |
| 8 バックアップと復元 | 合格 |
| 9 全データ削除 | 合格 |
| 10 Webhook | 合格 (`https://127.0.0.1:27123` 到達、許可リスト外と HTTP の拒否、token 非露出) |
| ja / en-US 表示 | 両方合格。生のメッセージキーの露出なし |

- 合計: 合格 9・一部自動 1・不合格 0。製品起因の不合格は無い
- 環境起因の事象: 1 回目の起動は Stage 2 で `Need 2 free permitted loopback ports` により停止した。ポート 11434 と 27123 を同じ Mac の別エージェントの検証スクリプトが、27124 を起動中の Obsidian が使っていたため。ポートが空くのを待って再実行し、上の結果を得た。フローの不合格ではない
- レポート: ワークツリー内 `reports/ga-smoke/6.9.88-2026-12-25/report.md` と `report.json` (gitignore 対象でコミットしていない)

### 残り (owner 判断)

- [ ] Chrome for Testing 159.0.8154.112 の結果を Go/No-Go の Chrome 項目として認めるか、Chrome stable での再実行を求めるかを決める
- [ ] 6.10.0 への版上げ後の最終ツリーで同じ手順を再実行する (この結果は 6.9.88 のツリー)
- [ ] フロー 3 のブラウザ外枠 UI 3 経路 (`--assisted`) は未確認のまま

## 実施結果: 6.10.0 最終ツリーでの再実行 (2026-12-31、エージェントがこの Mac で無人実行)

操作者の手は借りていない。Chrome は Chrome for Testing での結果で、stable チャネルの結果ではない (判断は上の節と同じくリリース責任者)。受け入れ条件のチェックはこの節では付けない。

| 項目 | 値 |
|---|---|
| 拡張の版 | 6.10.0 |
| コミット | `07855cd893d785fdb146fc7ea9f70132d31590d6` (origin/main、PR #325 まで) |
| zip SHA256 | chrome / edge `bf47ee06820d93846fbc3b3efc23d86bfe2d7f292fd199fd5926fc902d212fdb`、firefox `8f234ad6de8d2ab212f8f27d7a2fdd009293cbc5b3304d49ed36e0ae1085a5d6` |
| ブラウザ | Edge 159.0.4402.72、Brave 159.1.101.68、Chrome for Testing 159.0.8154.112、Firefox (ランナーが起動した版) |
| probe 検査 | edge 75 / firefox 73 / chrome 75 ファイルを走査し、E2E probe の痕跡なし |

| 実行 | 結果 |
|---|---|
| `smoke:ga --browsers=edge,firefox,brave --no-assisted` | 合格 (不合格 0)。フロー 3 は一部自動 |
| `smoke:ga --browsers=chrome --no-assisted` (Chrome for Testing 159) | 合格 (不合格 0)。フロー 3 は一部自動 |
| `uiAutomation.mjs --browsers=edge,brave,firefox` | 合格。Firefox の Alt+Shift+Y は BiDi の合成キーが届かず自動化不可 (人手確認) |

- フロー 3 の Alt+Shift+Y は Edge / Brave / Chrome でブラウザのアクセラレータ経由の自動確認に合格した。omnibox と右クリックはイベントハンドラ水準 (ブラウザ UI は未経由) で、UI 経路の人手確認は未実施
- 再実行 1 回: Chrome for Testing の 1 回目は `/tmp/v610-pbi/chrome-for-testing` の展開が不完全で実行ファイルが無く起動できなかった (環境起因)。`npx @puppeteer/browsers install chrome@159.0.8154.112 --path /tmp/v610-pbi/cft2` で入れ直して再実行し合格した。この 1 回目の不合格は拡張の不具合ではない
- `npm run release:check:fast` は不合格 (build / docs / metadata / manifest / i18n / privacy / tests は合格)。tests は、upgrade-test の worktree 残骸とカバレッジ未生成という環境起因を取り除いて合格した。残る不合格は次の 2 件で、製品側の状態に起因するため修正せず報告に回した。(a) deps: 開発依存の high 脆弱性 5 件 (cheerio-select、css-select、domutils、linkedom、node-forge) に到達可能性メモが無い。(b) dependings: `package-lock.json` の最終コミットが `docs/DEPENDINGS.md` より新しい
- 固定ポート 11434 / 27123 / 27124 は各ステップを直列に実行して衝突を避けた
- ja / en-US 表示は edge と chrome で合格。生のメッセージキーの露出なし
- レポートは `reports/ga-smoke/` 配下 (gitignore 対象)。同じ版・日付のディレクトリに上書きされるため、ブラウザ別の結果は実行ログを正とした

## 優先度 (2027-01-01 再採点)

- 順位: 9 / 21
- RICE スコア: 3.60 (Reach=3 / Impact=3 / Confidence=0.8 / Effort=2)
- 根拠・制約: 実機結果あり、人手確認分離
- 台帳: [2027-01-01-00-backlog-remaining-prioritized.md](2027-01-01-00-backlog-remaining-prioritized.md)
