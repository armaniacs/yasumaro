# 正式版スモークテスト チェックリスト

正式版の配布物(ストアに上げるのと同じビルド)で主要 10 フローを 3 ブラウザで確認する。自動テストで覆えない層だけを手動で見る。版固有の記録は末尾の実施ログにだけ書く。

## 自動スモークランナー (`npm run smoke:ga`)

配布用 ZIP(`OW_E2E_PROBE=0`)のビルド・展開・probe 不在検査・3 実機ブラウザ(Chrome / Edge / Firefox Developer Edition)での主要 10 フロー実行・日英 UI 確認・実施ログ生成を自動化したランナーが `scripts/ga-smoke/` にある。

```bash
# 標準実行(配布用 ZIP 3 つを OW_E2E_PROBE=0 でビルドし、決定論的ローカルモックで 3 ブラウザを検証)
npm run smoke:ga

# 実 Obsidian / 実 Ollama が起動している環境でライブ疎通も追加検証する場合
npm run smoke:ga:live

# 非対話実行(ブラウザ Chrome UI のガイド監視を省略) / 特定ブラウザのみ / 実施ログ自動追記
npm run smoke:ga -- --no-assisted --browsers=chrome,edge
npm run smoke:ga -- --skip-build --write-log

# 任意: Chromium 系の追加確認として Brave を実行する(chrome zip を共有)
npm run smoke:ga -- --browsers=brave --no-assisted --write-log
```

- 結果レポートは `reports/ga-smoke/<版>-<日付>/report.md` と `report.json` に出力される(API キーや token 混入時は書き出し前に自動停止する)。
- ブラウザ外枠 UI(項目 3 のアドレスバー `y`・`Alt+Shift+Y`・右クリック)と OS ネイティブ通知クリック(項目 7)のみ、`--assisted` ガイドまたは手動確認で補完する。
- Brave は任意の追加ターゲットで、既定の 3 ブラウザには含まれない。`chrome` zip(Chromium ビルド)を共有し、実行ファイルは OS の既定パスまたは `GA_SMOKE_BRAVE_BIN` から解決する。Brave を実行したときだけレポートに Brave 列と `Brave の版 / 結果` 行が加わる。正式な 3 ブラウザ(Chrome / Edge / Firefox)の確認要件は置き換えず、Chrome 不在時に Brave の結果を Chrome 合格として扱わない。
- Chrome と Edge は既定で Playwright の branded channel(`chrome` / `msedge`)で起動する。`GA_SMOKE_CHROME_BIN` / `GA_SMOKE_EDGE_BIN` に実行ファイルを指定すると、channel の代わりにそのファイルで起動する(存在しないパスを指定すると起動前に失敗する)。sudo なしで Chrome 系を用意する場合は Chrome for Testing を使える:

  ```bash
  npx @puppeteer/browsers install chrome@stable --path /tmp/chrome-for-testing
  GA_SMOKE_CHROME_BIN="<表示された実行ファイルのパス>" npm run smoke:ga -- --browsers=chrome --no-assisted
  ```

  Chrome for Testing は Google 公式のテスト用ビルドで、通常の Chrome stable チャネルとは別物である。レポートの Chrome の版は `Google Chrome for Testing <版>` と出るので、結果は Chrome for Testing として記録し、Chrome stable の合格として扱うかはリリース責任者が判断する。

## 準備

- 配布用ビルドを作る(`OW_E2E_PROBE` が 0 か未設定であることを先に確認する。`OW_E2E_PROBE=1` が残っていると probe 入りになる)
  - Chrome: `OW_E2E_PROBE=0 npx wxt zip -b chrome`
  - Firefox: `OW_E2E_PROBE=0 npx wxt zip -b firefox`
  - Edge: `OW_E2E_PROBE=0 npx wxt zip -b edge`
- 作った zip を展開し、ブラウザごとに新しいプロファイルで読み込む
  - Chrome は `chrome://extensions`、Edge は `edge://extensions` で「パッケージ化されていない拡張機能を読み込む」
  - Firefox は `about:debugging#/runtime/this-firefox` の「一時的なアドオンを読み込む」で `manifest.json` を選ぶ(一時的なアドオンは再起動で消えるため、再起動をまたぐ項目は `dev-docs/TESTING_GUIDE.md` の Firefox 手順に従う)
- 外部環境を用意する: Obsidian + Local REST API、AI プロバイダーの API キー、Ollama か LM Studio、mkcert の OS 信頼 CA
- 実施ログやスクリーンショットに API キー、Obsidian の API キー、webhook の token を写さない
- 日本語 UI と英語 UI は少なくとも 1 ブラウザで両方確認する(ブラウザの UI 言語を変えたら拡張を再読み込みする)

## 必須 10 フロー

| # | 検証項目 | 手順 | 期待結果 | なぜ E2E で不可 |
|---|---|---|---|---|
| 1 | 初回起動 | 新しいプロファイルで拡張を開く。同意を確認し、3 択バナー(まず試す / Obsidian / AI)から選ぶ。閉じて再読み込みする | 同意とバナーが出て、閉じた後は再読み込み後も出ない | 新しいプロファイルの初回起動は Playwright の拡張コンテキストで再現しない |
| 2 | 自動記録 | 記録条件(滞在時間・スクロール)を満たすページと満たさないページをそれぞれ開く | 満たしたページだけ記録され、満たさないページは記録されない | 実ページの滞在とスクロールの実時間の挙動 |
| 3 | 手動記録 | ポップアップの記録ボタン、アドレスバー(キーワード `y`)、ショートカット(`Alt+Shift+Y`)、右クリックメニューの順に記録する | 4 経路とも記録される | omnibox とショートカットと右クリックは拡張コンテキスト外のブラウザ UI |
| 4 | Obsidian 保存と競合 | デイリーノートに追記されることを確認する。Obsidian 側で同じノートを編集した直後に保存する。利用中の Local REST API が ETag を返さない場合は「保留(ETag なし)」と記録し、通常の保存が成功することだけ確認する | 競合時は 1 回だけやり直され、内容が消えない。2 回目も競合なら保存失敗として通知される(2026-11-24-05 の通知) | 実 Obsidian の同時編集と 412 の再現。ETag 対応は外部要因 |
| 5 | AI 要約 | 外部プロバイダー 1 つ以上、ローカル(Ollama か LM Studio)1 つ、可能ならブラウザ内蔵 AI で要約する。要約なしでも記録だけ残ることを確認する | 各 AI で要約が付き、要約なしでも記録が残る | 実 API キーと実ローカルモデルと実ブラウザ内蔵 AI |
| 6 | ローカル Markdown | 書き出しを実行し、`downloads` のファイルを開く | ファイルが保存され、内容が記録と一致する | 実 downloads のファイルと内容の目視 |
| 7 | プライバシー確認 | プライベートページ(`Cache-Control: private` など。`dev-docs/manual-tests/whitelist-privacy-bypass.md` の `https://httpbin.org/response-headers?Cache-Control=private` を使う)を開く。保存と保存しないの両方を試す。PII マスクとドメイン別 AI 送信政策(送信を許可・要約なしで記録・マスク必須)を確認する | 確認が出て、両方の選択が効く。マスクと政策どおりになる | 実サイトのヘッダー応答と実通知からの撤回操作 |
| 8 | バックアップと復元 | 暗号化バックアップ(分割形式を含む)を書き出す。別の新しいプロファイルで復元し、件数と検索結果を比べる。誤ったパスフレーズでは復元されないことを確認する | 件数と検索結果が一致する。誤ったパスフレーズは拒否される | 別プロファイル間の復元と実パスフレーズ操作 |
| 9 | 全データ削除 | 確認ダイアログで削除し、履歴・検索・設定の表示を見る。キャンセルでは何も消えないことも確認する | 削除後は履歴・検索・設定が空になる。キャンセルは何も消さない | 実確認ダイアログの両分岐の目視 |
| 10 | webhook | `docs/MCP_BRIDGE_RECIPE.md` の手順で受け口を立てる(OS 信頼 CA の証明書必須)。許可リスト内の https loopback 宛先に送信が届くことを確認する。リスト外と http は保存時に理由付きで拒否されることを確認する。履歴と状態表示に URL 全文(token)が出ないことを確認する | 届く。拒否される。全文が出ない | 実 TLS の受け口と実送信の到達確認 |

## 結果記録表

| # | Chrome | Edge | Firefox | 備考 |
|---|---|---|---|---|
| 1 | 未 | 未 | 未 | |
| 2 | 未 | 未 | 未 | |
| 3 | 未 | 未 | 未 | |
| 4 | 未 | 未 | 未 | ETag なしの環境では「保留(ETag なし)」と書く |
| 5 | 未 | 未 | 未 | 使った AI を備考に書く |
| 6 | 未 | 未 | 未 | |
| 7 | 未 | 未 | 未 | |
| 8 | 未 | 未 | 未 | |
| 9 | 未 | 未 | 未 | |
| 10 | 未 | 未 | 未 | 受け口の URL を備考に書く(token なし) |

## 自動テストとの対応表

| # | E2E で覆っている部分 | spec |
|---|---|---|
| 1 | オンボーディングバナー、プライバシー同意 | `testDir/e2e/onboarding-banner.spec.ts`、`testDir/e2e/privacy-consent.spec.ts` |
| 2 | content script の記録判定 | `testDir/e2e/content-script-recording.spec.ts` |
| 3 | ポップアップの記録ボタン、omnibox とショートカットと右クリックのハンドラー経路(実ハンドラー発火から SQLite 記録・確認通知まで。アドレスバーや OS での実キー操作は手動のみ) | 対応する popup 系 spec(詳細は TESTING_GUIDE)、`testDir/e2e/manual-entry-routes.spec.ts` |
| 4 | 412 の 1 回再書き込みと通知・保留の分岐 | `src/background/pipeline/__tests__/RecordingPipeline.test.ts`、`recordingOutcome.test.ts`(単体) |
| 5 | プロバイダー別の要約分岐 | 対応する provider 系テスト(実 API 呼び出しは手動のみ) |
| 6 | Markdown 書き出しの内容 | 対応する step の単体テスト(実 downloads は手動のみ) |
| 7 | プライバシー判定とマスク、確認通知の Save クリック経路(実通知 ID の生成から保留記録・同意ゲート・重複防止まで。OS 通知の実クリックは手動のみ) | 対応する pipeline テスト、`testDir/e2e/manual-entry-routes.spec.ts` |
| 8 | 暗号化バックアップの分割形式 | `testDir/e2e/encrypted-backup-split.spec.ts` |
| 9 | 全削除の確認ダイアログ分岐 | `testDir/e2e/privacy-delete-all-data.spec.ts`(確認ダイアログの Cancel/Confirm 分岐と実 SQLite 全削除。実表示の目視は手動のみ) |
| 10 | 保存 pre-flight と送信ゲートと CSP | `testDir/e2e/webhook-egress.spec.ts` |

## 実施ログ

- 実施日:
- 拡張の版:
- OS:
- Chrome の版 / 結果:
- Edge の版 / 結果:
- Firefox の版 / 結果:
- 日本語 UI / 英語 UI の確認(どちらで何を見たか):
- 不合格と修正 PBI へのリンク:

### 自動実行記録 (2026-11-25)

- 実施日: 2026-11-25
- 拡張の版: 6.9.78 (manifest: 6.9.78, git: 382fcf64d)
- OS: macOS 27.2.1 (26B131)
- Chrome の版 / 結果: 158.0.8127.38 / 合格 9・一部自動 1・不合格 0
- Edge の版 / 結果: 158.0.4370.33 / 合格 9・一部自動 1・不合格 0
- Firefox の版 / 結果: firefox/159.0 / 合格 9・一部自動 1・不合格 0
- 日本語 UI / 英語 UI の確認: ja: 合格 (rawMsg=false), en-US: 合格 (rawMsg=false)
- 不合格と修正 PBI へのリンク: なし

### 自動実行記録 (2026-11-29)

- 実施日: 2026-11-29
- 拡張の版: 6.9.81 (manifest: 6.9.81, git: 6d7e2d25f)
- OS: macOS 27.2.1 (26B131)
- Chrome の版 / 結果: 158.0.8127.38 / 合格 9・一部自動 1・不合格 0
- Edge の版 / 結果: 158.0.4370.33 / 合格 9・一部自動 1・不合格 0
- Firefox の版 / 結果: firefox/159.0 / 合格 9・一部自動 1・不合格 0
- 日本語 UI / 英語 UI の確認: ja: 合格 (rawMsg=false), en-US: 合格 (rawMsg=false)
- 不合格と修正 PBI へのリンク: なし

### 自動実行記録 (2026-12-01)

- 実施日: 2026-12-01
- 拡張の版: 6.9.82 (manifest: 6.9.82, git: 714c8e009)
- OS: macOS 27.2.1 (26B131)
- Chrome の版 / 結果: 158.0.8127.38 / 合格 9・一部自動 1・不合格 0
- Edge の版 / 結果: 158.0.4370.45 / 合格 9・一部自動 1・不合格 0
- Firefox の版 / 結果: firefox/162.0 / 合格 9・一部自動 1・不合格 0
- 日本語 UI / 英語 UI の確認: ja: 合格 (rawMsg=false), en-US: 合格 (rawMsg=false)
- 不合格と修正 PBI へのリンク: なし

### 自動実行記録 (2026-12-02)

- 実施日: 2026-12-02
- 拡張の版: 6.9.83 (manifest: 6.9.83, git: 17421fde3)
- OS: macOS 27.2.1 (26B131)
- Chrome の版 / 結果: 158.0.8127.38 / 合格 9・一部自動 1・不合格 0
- Edge の版 / 結果: 158.0.4370.45 / 合格 9・一部自動 1・不合格 0
- Firefox の版 / 結果: firefox/162.0 / 合格 9・一部自動 1・不合格 0
- 日本語 UI / 英語 UI の確認: ja: 合格 (rawMsg=false), en-US: 合格 (rawMsg=false)
- 不合格と修正 PBI へのリンク: なし

### 自動実行記録 (2026-12-03)

- 実施日: 2026-12-03
- 拡張の版: 6.9.84 (manifest: 6.9.84, git: 1ace4bbab)
- OS: macOS 27.2.1 (26B131)
- Chrome の版 / 結果: 158.0.8127.38 / 合格 9・一部自動 1・不合格 0
- Edge の版 / 結果: 158.0.4370.45 / 合格 9・一部自動 1・不合格 0
- Firefox の版 / 結果: firefox/162.0 / 合格 9・一部自動 1・不合格 0 (第 1 回は #8 と #10 が script.callFunction timed out (Puppeteer protocolTimeout) で不合格。Chrome / Edge で同一コードが合格しており flake 判定、同ツリー再実行 (--browsers=firefox --skip-build) で 10 フロー全合格)
- 日本語 UI / 英語 UI の確認: ja: 合格 (rawMsg=false), en-US: 合格 (rawMsg=false)
- 不合格と修正 PBI へのリンク: なし (タイムアウトは flake 判定。再発する場合は scripts/ga-smoke/drivers/firefoxDriver.mjs への protocolTimeout 設定追加を検討)

### 自動実行記録 (2026-12-19)

- 実施日: 2026-12-19
- 拡張の版: 6.9.87 (manifest: 6.9.87, git: a014c52e6)
- OS: macOS 27.2.1 (26B131)
- Chrome の版 / 結果: not-installed / 未実施
- Edge の版 / 結果: Microsoft Edge 158.0.4370.61 / 未実施
- Firefox の版 / 結果: firefox/163.0 / 合格 9・一部自動 1・不合格 0
- 日本語 UI / 英語 UI の確認: ja: 合格 (rawMsg=false), en-US: 合格 (rawMsg=false)
- 不合格と修正 PBI へのリンク: なし

### AMO 認証不要検証と残 blocker (2026-12-19)

- publish-stores.test.ts: 52 tests 合格
- `npx web-ext lint --source-dir dist/firefox-mv3`: errors 0 / notices 0 / warnings 0
- `VERSION=6.9.87 OW_E2E_PROBE=0 node scripts/publish/amo-prepare-sources.mjs`: `dist/yasumaro-6.9.87-sources.zip` 準備 OK
- AMO 実 sign: `AMO_AUTO_SUBMIT` / `WEB_EXT_API_KEY` / `WEB_EXT_API_SECRET` が環境に無いため未実施 (blocker。リリース workflow の secret で実行)
- Chrome smoke: Google Chrome が環境に無いため未実施 (blocker)。Edge は導入済みだが任意のため未実施
- 人手確認: #3 のブラウザ UI 3 経路、OS 通知クリック、通知・診断パネルの目視、PBI 2026-12-09-07 の実機手順通しと画像 8 枚の目視突合せは未完了のまま

### 自動実行記録 (2026-12-20)

- 実施日: 2026-12-20
- 拡張の版: 6.9.87 (manifest: 6.9.87, git: 848ab87a4)
- OS: macOS 27.2.1 (26B131)
- Chrome の版 / 結果: not-installed / 未実施
- Edge の版 / 結果: Microsoft Edge 158.0.4370.61 / 未実施
- Firefox の版 / 結果: Mozilla Firefox 163.0b1 / 未実施
- Brave の版 / 結果: 159.0.8154.107 / 合格 9・一部自動 1・不合格 0
- 日本語 UI / 英語 UI の確認: ja: 合格 (rawMsg=false), en-US: 合格 (rawMsg=false)
- 不合格と修正 PBI へのリンク: なし
