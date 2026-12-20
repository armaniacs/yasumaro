# PBI: GA スモークランナーで Brave を任意の追加ブラウザとして実行する

## ユーザーストーリー
リリース検証を担当する開発者として、Chrome が無い環境でも Chromium 系の実ブラウザ検証を Brave で追加実行したい。なぜなら、Firefox だけでは Chromium 固有の MV3 拡張ロード・offscreen・ダウンロード・通知経路の回帰を検知できないから。

## ビジネス価値
- `npm run smoke:ga -- --browsers=brave --no-assisted --write-log` で Brave の実機 10 フローと日英 UI を確認できる
- Brave は Chrome と同じ Chromium ビルド (`dist/yasumaro-<version>-chrome.zip` / `dist/chromium-mv3`) を使うため、製品ビルドや配布物は増やさない
- Brave は既定の 3 ブラウザ (Chrome / Edge / Firefox) に追加する任意ターゲットとし、既定動作・既存レポート形式を壊さない
- Chrome 実機不在の blocker を「Chrome 合格」に読み替えず、Brave の結果を別ブラウザとして明示的に記録する

## 現状の実測 (2026-12-20)
- `/Applications/Brave Browser.app/Contents/MacOS/Brave Browser` が存在し、`--version` は `159.1.101.66`
- Playwright 1.66 の `executablePath` + 新規一時プロファイルで起動でき、CDP `Extensions.loadUnpacked` で `dist/chromium-mv3` を読み込むと Service Worker `chrome-extension://<id>/background.js` が登録された
- `scripts/ga-smoke` は `chrome` / `edge` / `firefox` 固定で、Brave 用の実行パス・成果物エイリアス・レポート列・環境メタデータがない
- `package.json` の `build:brave` は Chromium ビルドと同一で、Brave 専用の配布 zip は作らない

## BDD受け入れシナリオ

```gherkin
Scenario: Brave で配布用 zip の 10 フローを実行する
  Given Brave がインストールされ、main の配布用ビルドが作れる
  When  npm run smoke:ga -- --browsers=brave --no-assisted --write-log を実行する
  Then  Stage 1 が chrome zip を OW_E2E_PROBE=0 でビルドし probe 不在を確認する
  And   Brave が新規一時プロファイルで起動し、全 10 フローと ja/en-US UI が実行される
  And   report は Brave 列と Brave の実施ログを含み、manual-tests に追記される

Scenario: 既定の 3 ブラウザ実行は変わらない
  Given --browsers を指定しない
  When  CLI 引数を解釈しレポートを生成する
  Then  対象は chrome,edge,firefox のままで、Brave は既定では実行されない
  And   Brave の suite がない場合のレポートは従来の 3 列・3 ブラウザログのままである

Scenario: Brave が無い環境では明示的に失敗する
  Given Brave の実行ファイルが見つからない
  When  --browsers=brave を指定する
  Then  GA_SMOKE_BRAVE_BIN を設定するよう案内するエラーで失敗し、別ブラウザの結果として扱わない

Scenario: Brave と Chrome を同時に指定しても二重ビルドしない
  Given --browsers=chrome,brave を指定する
  When  Stage 1 で成果物を準備する
  Then  chrome zip のビルドは 1 回だけで、chrome と brave それぞれの展開先を検証する
```

## 受け入れ基準
- [ ] `brave` が `SUPPORTED_BROWSERS` に追加され、既定の対象は `chrome` / `edge` / `firefox` のままである
- [ ] Stage 1 は Brave を `chrome` zip (Chromium ビルド) にエイリアスし、`unpacked/brave` に展開して probe-free / version 検証する。chrome と brave の同時指定でビルドは 1 回になる
- [ ] `chromiumDriver.mjs` が Brave の実行パスを `GA_SMOKE_BRAVE_BIN` または OS 既定パスから解決し、Playwright の `executablePath` で起動して CDP `Extensions.loadUnpacked` を使う。未導入時は明確なエラーを出す
- [ ] `DEFAULT_BROWSER_PATHS` に darwin / linux の Brave パスを追加し、環境メタデータに Brave が含まれる
- [ ] `index.mjs` の locale 確認が Brave も Chromium 系として扱い、ヘルプに任意の `brave` を記載する
- [ ] `reporter.mjs` は Brave の suite がある場合だけ 4 列目と `Brave の版 / 結果` 行を追加し、ない場合は既存の 3 列・3 行と完全に同じ出力にする
- [ ] `ga-smoke.test.ts` に既定対象・Brave CLI・成果物エイリアス・Brave レポートの単体テストを追加し、関連テストが緑になる
- [ ] 実機 Brave で `npm run smoke:ga -- --browsers=brave --no-assisted --write-log` を完走し、不合格 0・日英 UI 合格を確認して結果を `dev-docs/manual-tests/release-ga-smoke.md` とこの PBI に記録する
- [ ] `dev-docs/manual-tests/release-ga-smoke.md` に Brave の任意ターゲットとしての実行方法と、Chrome / Edge / Firefox の正式 3 ブラウザ要件を置き換えない注記を追加する
- [ ] `npm run validate` と `node scripts/check-docs-chars.mjs` が通り、PR の CI が緑になる

## テスト戦略
- 単体テスト (`scripts/__tests__/ga-smoke.test.ts`): CLI 既定値、Brave 指定受付、成果物ターゲットのエイリアス、Brave あり/なしのレポート出力、`GA_SMOKE_BRAVE_BIN` 解決
- 実機検証: Brave フル 10 フロー + ja/en-US UI、report.md / report.json、manual-tests 追記
- 回帰確認: 既存の Firefox / Chrome / Edge 向けロジックとレポート文字列が変わらないこと、`npm run validate`
- 人手検証には踏み込まない: ブラウザ UI 3 経路・OS 通知クリック・画像 8 枚の目視は引き続き未完了項目

## 実装者向け注記

### 変更対象
- `scripts/ga-smoke/buildAndVerifyArtifacts.mjs`: `STANDARD_BROWSERS` / `SUPPORTED_BROWSERS`、`ARTIFACT_TARGETS`、`DEFAULT_BROWSER_PATHS`、Stage 1 のターゲット別ビルド重複排除
- `scripts/ga-smoke/drivers/chromiumDriver.mjs`: Brave の実行ファイル解決、`executablePath` 起動、CDP ロード分岐
- `scripts/ga-smoke/index.mjs`: 既定対象、CLI ヘルプ、locale ブラウザ選択
- `scripts/ga-smoke/reporter.mjs`: 任意の Brave 列・ログ行
- `scripts/__tests__/ga-smoke.test.ts`: 単体テスト
- `dev-docs/manual-tests/release-ga-smoke.md`: Brave 任意実行の説明と実施ログ
- `pbi/00-INDEX.md`: 起票・完了アーカイブの集計

### 落とし穴
- Brave 用の `wxt zip -b brave` は存在しない。Stage 1 は既存の chrome zip を再利用し、Brave 専用 zip を作らない
- `GA_SMOKE_*_BIN` は `resolveBrowserExecutable` にしか効いていないため、driver 側も実際に解決したパスを使う必要がある
- Brave は Chrome の代替とみなさない。レポートの Chrome 列は未実施のまま、Brave 列に実績を入れる
- 一時プロファイル以外の Brave プロファイルを触らない。レポートに秘密情報を書かない
- フル smoke は webhook フローを含み 10 分前後かかるため、実行は最後に 1 回にまとめる

## 見積もり
2 SP / 副作用: 🟢 (検証スクリプトとドキュメントのみ。製品コード・配布物は不変更)

## Definition of Done
- [ ] Brave のフル smoke が合格し、report と manual-tests の記録が残っている
- [ ] 既存 3 ブラウザの既定動作とレポート互換を単体テストで確認している
- [ ] Chrome 不在・AMO 実 sign 不在・人手目視の残 blocker を完了扱いにしていない
- [ ] PBI を完了・アーカイブし、`pbi/00-INDEX.md` の集計を更新している
