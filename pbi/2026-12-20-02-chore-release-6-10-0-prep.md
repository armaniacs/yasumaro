# PBI: v6.10.0 リリース準備とコードフリーズの運用

## ユーザーストーリー
リリース担当者として、変更量が増えた状態で v6.10.0 を安全にリリースしたい。なぜなら、新機能を追加し続けると検証範囲が広がり、既知の blocker と人手確認が曖昧なままリリース判断を誤るから。

## ビジネス価値
- 2026-12-20 から v6.10.0 のリリースまで新機能の追加を止め、バグ修正・安定化・リリース準備に集中する
- v6.9.87 タグ以降に積み上がった変更と既知 blocker を棚卸しし、最終リリースチェックを機械的に追えるようにする
- バージョン採番はリリース責任者の判断で先行実施し、タグ作成とストア提出は最終ゲート通過後にのみ行う

## コードフリーズ宣言 (2026-12-20)
- 期間: 2026-12-20 から v6.10.0 のリリースまで
- 禁止: 新機能の追加、新機能 PBI、既存機能の仕様拡張 (Conventional Commits の `feat` に相当する変更)
- 許可: バグ修正、セキュリティ修正、回帰テスト、テスト・CI の改善、ドキュメント更新、依存更新、リリース準備、挙動を変えないリファクタリング
- 例外: リリース責任者が明示的に承認した場合のみ。PR 本文に承認者の判断と理由を記録する
- 正本: [docs/RELEASE_POLICY.md](../../docs/RELEASE_POLICY.md)。[AGENTS.md](../../AGENTS.md) と [CONTRIBUTING.md](../../CONTRIBUTING.md) の日英にも同じ方針を案内する
- 次のバージョン: 2026-12-20 時点の `package.json` は `6.9.87`、次の番号は `6.9.88`。凍結は `v6.10.0` のリリースまで継続する

## 現状の棚卸し (2026-12-20)
- 版: `package.json` / `docs/version.json` / `cli/Cargo.toml` / `cli/Cargo.lock` は `6.9.87`。タグ `v6.9.87` は `f76cb89ec` (2026-12-13)、main は `3c7c06c45` (2026-12-20)
- 変更量: `v6.9.87..main` は 67 コミット。`CHANGELOG.md` の `[Unreleased]` に 21 エントリ (変更 / 修正 / テスト・CI / リファクタリング / 依存更新)
- 主な変更: wa-sqlite 旧移行コードと依存の削除、匿名 KEK 競合修正、E2E context 共有と CI シャード化、Rust/WASM patch 更新、Brave 任意ブラウザ対応、開発依存更新
- 直近の検証証跡: 6.9.87 の途中ツリーで Firefox smoke (合格 9・一部自動 1・不合格 0)、Brave full smoke (合格 9・一部自動 1・不合格 0)、AMO 認証不要検証、`release:check:fast` は確認済み。最終ツリーでの再実行と Chrome / Edge の扱いは未完了
- 未クローズ PR / issue: open PR は Dependabot 4 件 (機能変更なし)、open issue は #160 (Firefox の Obsidian HTTPS 接続)。機能実装中の PBI はなし (残る部分実装は PBI 2026-12-09-07 の人手確認 2 項目のみ)
- ストア掲載文: `CHROMEWEBSTORE.md` の Target version は `6.9.78` のままで、リリース版と一致していなかった (2026-12-20 の 6.9.88 版上げで解消)
- 既知 blocker (未完了のまま。完了扱いにしない):
  - Google Chrome はこの環境に不在 (`not-installed`)。Brave や Firefox の結果を Chrome 合格として扱わない
  - Edge 158.0.4370.61 は導入済みだが直近の smoke は未実施
  - AMO 実 sign は `AMO_AUTO_SUBMIT` / `WEB_EXT_API_KEY` / `WEB_EXT_API_SECRET` 不在のため未実施
  - PBI 2026-12-09-07 の未確認 2 項目 (実機手順の通し確認、`docs/images/` 8 枚の目視突合せ)、Firefox/Brave smoke #3 のブラウザ UI 3 経路、OS 通知クリック、通知・診断パネルの目視

## 版上げ結果 (2026-12-20、owner 指示で先行実施)
- `package.json` を `6.9.87` から `6.9.88` に上げ、`node scripts/sync-version.mjs` で `docs/version.json` / `package-lock.json` / `cli/Cargo.toml` / `cli/Cargo.lock` を同期した。`docs/index.html` の `version-badge` も `v6.9.88` に更新した
- `CHANGELOG.md` の `[Unreleased]` の内容を `## [6.9.88] - 2026-12-20` として確定し、空の `[Unreleased]` セクションを残した
- `CHROMEWEBSTORE.md` の Target version を `6.9.88` に更新し、Version history に `6.9.88` を追記した (旧 `6.9.78` のドリフトを解消)
- `docs/RELEASE_POLICY.md` のコードフリーズ節の現状版を `6.9.88` に更新した
- 版上げ時点ではタグ作成・GitHub Release・ストア提出は未実施だった (同日に実施、下記「v6.9.88 リリース結果」参照)

## v6.9.88 リリース結果 (2026-12-20)
- タグ `v6.9.88` を main `a6ef052f9` に作成・push し、Release workflow [run 50576990493](https://github.com/armaniacs/yasumaro/actions/runs/50576990493) が release / record-metrics とも成功した
- GitHub Release [v6.9.88](https://github.com/armaniacs/yasumaro/releases/tag/v6.9.88) を作成し、`yasumaro-6.9.88-chrome.zip` / `-chrome.crx` / `-firefox.zip` / `-edge.zip` / `SHA256SUMS` を添付した。リリースノートにはブランド案内と `CHANGELOG.md` の `[6.9.88] - 2026-12-20` を反映した
- ストア提出: Chrome Web Store は Upload SUCCEEDED / Publish submitted、Edge Add-ons は Upload Succeeded / Publish Succeeded / Publish submitted、Firefox Add-ons (AMO) は sources archive 準備後に submission submitted (審査待ち、version 6891789)
- コードフリーズは v6.10.0 のリリースまで継続する。この PBI は v6.10.0 に向けた最終ゲート・人手確認・凍結解除まで継続する

## BDD受け入れシナリオ

```gherkin
Scenario: 新機能の追加を凍結する
  Given 2026-12-20 から v6.10.0 のリリース前である
  When  新しい変更や PR を計画する
  Then  新機能追加 (feat) は行わず、バグ修正・セキュリティ修正・テスト/CI・ドキュメント・依存更新・リリース準備・挙動を変えないリファクタリングだけを対象にする
  And   例外がある場合はリリース責任者の明示承認を PR 本文に記録する

Scenario: v6.10.0 の最終リリースゲートを通す
  Given コードフリーズ中の修正が最終ツリーに取り込まれている
  When  リリース準備の最終チェックを実行する
  Then  validate、coverage を含む release:check:fast、build と bundle size、version consistency、dependings、docs chars、store 向け検証が全て緑になる
  And  実機 smoke の結果と Chrome / AMO / 人手確認の残 blocker が未完了なら明示されている

Scenario: 版を上げてリリースする
  Given リリース責任者が採番を承認している
  When  CHANGELOG の [Unreleased] をリリース版の見出しへ確定し、版管理ファイルを同期する
  Then  package.json / package-lock.json / docs/version.json / cli/Cargo.toml / cli/Cargo.lock と docs/index.html のバッジが一致し、タグ作成前の版同期チェックが通る
  And  タグ作成とストア提出は最終リリースゲート通過後にリリース責任者が実行する

Scenario: v6.10.0 のリリース後に凍結を解除する
  Given v6.10.0 のリリースが完了した
  When  凍結を解除する
  Then  docs/RELEASE_POLICY.md と案内からコードフリーズ節が外され、解除日が記録される
  And   この PBI が完了・アーカイブされる
```

## 受け入れ基準
- [x] `docs/RELEASE_POLICY.md` に 2026-12-20 〜 v6.10.0 リリースまでのコードフリーズ節を追加した (対象・許可・例外・次の番号・解除条件)
- [x] `AGENTS.md` の Release 節と `CONTRIBUTING.md` の日英ブランチ案内にコードフリーズを追記し、正本へ案内した
- [x] v6.9.87 以降の変更量、未クローズ PR / issue、既知 blocker をこの PBI に棚卸しした
- [ ] コードフリーズ中は新機能 PBI / `feat` PR を追加しない。既存の残タスクはバグ修正・最終検証・リリース準備のみに絞る
- [ ] 最終ツリーで `npm run validate`、`npm run test:coverage` と `npm run release:check:fast`、`npm run build` と bundle size、`node scripts/check-version-consistency.js`、`npm run check:dependings`、`node scripts/check-docs-chars.mjs`、store 向け検証 (`publish-stores.test.ts` / `web-ext lint` / AMO sources archive) が緑である
- [ ] 最終ツリーで実機 smoke を実行し、Firefox / Brave の結果を記録する。Chrome / Edge を実行できない場合は blocker として明示する (Brave を Chrome の代わりに数えない)
- [ ] PBI 2026-12-09-07 の未確認 2 項目と人手確認項目 (#3 ブラウザ UI 3 経路、OS 通知クリック、通知・診断パネル目視) を人による確認が済むまで未チェックのまま残す。AMO 実 sign の secret 不在も blocker として扱う
- [x] リリース責任者が採番を承認した後に限り、`CHANGELOG.md` の `[Unreleased]` をリリース版の見出しへ確定し、`node scripts/sync-version.mjs` と `docs/index.html` のバッジ更新で版管理ファイルを同期する (タグ作成・ストア提出は含めない) ― 2026-12-20 に owner 指示で `6.9.88` 版上げとして実施
- [x] `CHROMEWEBSTORE.md` の Target version と変更履歴をリリース版に合わせる ― `6.9.88` に更新済み
- [ ] v6.10.0 のリリース後にコードフリーズ節を解除し、解除日を記録してこの PBI を完了・アーカイブする

## 前提 PBI (2026-12-22 起票)

最終ゲートの前に次の 18 件を消化する。Go/No-Go の基準は 02 で決め、凍結解除とアーカイブは 18 で行う。一覧と着手順は [00-INDEX.md](00-INDEX.md) の「2026-12-22 v6.10.0 リリース前提 PBI」を参照。

- 方針: [01 バージョニング](2026-12-22-01-docs-stable-versioning-policy.md) / [02 Go/No-Go](2026-12-22-02-chore-go-no-go-criteria.md) / [03 6.8 EOL](2026-12-22-03-chore-support-6-8-eol-notice.md)
- 互換性と品質: [04](2026-12-22-04-test-direct-upgrade-6-8-21-to-6-10-0.md) / [05](2026-12-22-05-chore-partial-feature-ship-decision.md) / [06](2026-12-22-06-fix-issue-160-firefox-obsidian-https.md) / [07](2026-12-22-07-test-chrome-edge-smoke-environment.md) / [08](2026-12-22-08-security-manifest-diff-and-security-review.md) / [09](2026-12-22-09-chore-model-id-liveness-check.md) / [10](2026-12-22-10-perf-v6-10-vs-v6-9-88-perf-size.md) / [11](2026-12-22-11-test-a11y-i18n-final-check.md) / [12](2026-12-22-12-chore-dependabot-and-two-digit-minor-release-path.md)
- 公開物: [13](2026-12-22-13-docs-v6-10-0-release-notes.md) / [14](2026-12-22-14-docs-migration-guide-from-6-8.md) / [15](2026-12-22-15-docs-store-listings-6-10.md) / [16](2026-12-22-16-docs-site-and-blog-6-10.md)
- 実行とリリース後: [17 hotfix 手順](2026-12-22-17-docs-hotfix-rollback-runbook.md) / [18 リリース後](2026-12-22-18-chore-post-release-6-10-0.md)

### PBI 06 の決定 (2026-12-24)

issue #160 (Firefox から Obsidian へ HTTPS 接続できない) は、実機で環境原因 (Firefox の証明書ストア) と確定した。コード修正はせず、ガイド・FAQ・README に Firefox 向け手順を載せる「既知の制限として案内」とする。issue #160 には返信済みで、クローズは v6.10.0 公開後。未対応の blocker ではない。AMO の説明文への反映は PBI 15 で扱う。

## 最終ゲート判定

判定基準(M / A / I の区分、項目、判定ルール)の正本は [docs/RELEASE_POLICY.md](../docs/RELEASE_POLICY.md) の「v6.10.0 Go/No-Go 判定基準」節。基準の確定経緯は [02 Go/No-Go](2026-12-22-02-chore-go-no-go-criteria.md)。承認欄はリリース責任者だけが記入する。

### blocker 台帳 (2026-12-22 時点の初期案、責任者が確定する)

| blocker | 区分 | 解消手順または承認記録に書く条件 | 責任者の確定 |
|---------|------|----------------------------------|--------------|
| この環境に Google Chrome がない | A1 | PBI 07 で Chrome 導入か担当者の実機で `smoke:ga` を実行。できなければ承認記録に「Chrome 未検証」と書き、ストア審査後の初期確認を条件にする | |
| Edge 158 導入済みで smoke 未実施 | A2 | PBI 07 で実行すれば解消。未実施なら承認記録を要する | |
| AMO 実 sign の secret 不在 | A3 | 承認記録に「AMO 提出は審査待ち。失敗時の再実行はしない」と書き、`web-ext lint` と sources archive 検証が緑であることを条件にする | |
| PBI 2026-12-09-07 の人手確認 2 項目 | A4 | PBI 16 の画像撮り直しと同時に実施。未実施なら承認記録に未確認の項目名を列挙する | |
| 通知・UI の目視 | A5 | 担当者が実機で確認。未実施は承認記録に列挙 | |

### 現時点の机上判定 (2026-12-22)

No-Go。M3(実機 smoke を Firefox と実 Chromium 系で通す)と M4(6.8.21 からの直接アップグレード検証)が未実施のため。承認では免除できない。

### 承認記録の書式

親 PBI のこの節と PR 本文に同じ書式で残す。

```text
Go/No-Go 判定: 2026-MM-DD (判定者: <リリース責任者>)
結果: Go / No-Go
必須 M1-M6: 全て満たす / 未達の項目 ...
承認付き許容の項目:
  - 項目: A? <名称>
    現状: <未実施 / 一部実施 / 結果>
    理由: <なぜ解消できないか>
    影響: <利用者に起こりうること>
    期限とフォロー: <いつまでに誰が何をするか>
    承認: <リリース責任者> 2026-MM-DD
```

書式の記入例(架空の値で、承認ではない):

```text
Go/No-Go 判定: 2026-MM-DD (判定者: <リリース責任者>)
結果: Go
必須 M1-M6: 全て満たす
承認付き許容の項目:
  - 項目: A1 Google Chrome での実機 smoke
    現状: 未実施
    理由: <実行環境に Chrome がない>
    影響: <Chrome 固有の不具合を公開前に検出できない>
    期限とフォロー: <公開後 N 日以内に、担当者が Chrome 実機で smoke:ga を実行>
    承認: <リリース責任者> 2026-MM-DD
```

### 判定記録欄 (リリース責任者が記入)

```text
Go/No-Go 判定: 2026-12-31 (判定者: リリース責任者 = リポジトリ owner)
結果: Go (事後記録)
  - タグ v6.10.0 (commit 37e25baf1051f58cd6745737b3ecf19df909801a) は、この記録を書く前に push 済みだった。判定はタグ push の後に事後で記録したもの
  - release.yml run 52852639978 の結果: GitHub Release は作成済み。Chrome Web Store への upload と AMO への submission は成功 (AMO は審査待ち)。Edge Add-ons への upload は HTTP 401 (認証情報) で失敗し、owner が手動で対応する。Edge は承認付き許容として記録していない (未解決の事実として残す)
必須 M1-M6: 全て満たす
  - M1: 37e25baf1 で release:check:fast の全カテゴリ PASS (coverage lines 94.8%, branches 89.3%)。validate PASS (PR #321, #328 ほか)
  - M2: 版 6.10.0 が一致し、CHANGELOG.md に [6.10.0] あり (PR #321)
  - M3: smoke:ga が Firefox、Edge 159、Brave、Chrome for Testing 159.0.8154.112 で PASS (flow 3 は PARTIAL、不合格 0。PR #313, #315, #326)
  - M4: 6.8.21 から 6.10.0 への更新検証 26 項目が Edge と Brave で OK (PR #318, #326)
  - M5: npm audit --omit=dev は 0 件。dev 依存の警告は受容リスクとして記録済み (PR #327)
  - M6: docs/HOTFIX_ROLLBACK_RUNBOOK.md が揃っている (PR #309)
承認付き許容の項目:
  - 項目: A1 Google Chrome での実機 smoke
    現状: Chrome for Testing 159.0.8154.112 で smoke:ga 合格。Chrome 安定版は未検証
    理由: 実行環境に Google Chrome 安定版がない
    影響: Chrome 安定版固有の不具合を公開前に検出できていない可能性がある
    期限とフォロー: 追加確認なし。Chrome for Testing の結果で承認する
    承認: リリース責任者 2026-12-31
  - 項目: A3 AMO 実 sign の事前確認
    現状: 事前の実 sign は未実施 (AMO は同版再提出を Conflict で拒否するため不可能)。AMO submission 自体は成功し審査待ち
    理由: 事前に実 sign する手段がない
    影響: AMO の審査結果次第で、Firefox 版の公開が遅れる、または却下される可能性がある
    期限とフォロー: AMO 提出は審査待ち。失敗時の再実行はしない
    承認: リリース責任者 2026-12-31
  - 項目: A4 PBI 2026-12-09-07 の人手確認 2 項目 (実機手順の通し確認、docs/images/ 8 枚の目視突合せ)
    現状: 未実施
    理由: 人による確認が必要で、自動化で代替できない
    影響: 手順書や画像と実機の表示のずれを公開前に検出できていない可能性がある
    期限とフォロー: 公開後 7 日以内にリリース責任者が実施する
    承認: リリース責任者 2026-12-31
  - 項目: A5 UI 経路と通知の目視 (omnibox、右クリック、Firefox の Alt+Shift+Y、OS 通知クリック、スクリーンリーダー、実機ツールバーポップアップ)
    現状: 未実施 (自動検証の部分結果のみ。smoke:ga の flow 3 は PARTIAL)
    理由: 実機での人による操作と目視が必要で、自動化で代替できない
    影響: 上記の経路や通知で表示や動作の不具合が残っていても公開前に検出できていない
    期限とフォロー: 公開後 7 日以内にリリース責任者が実機で確認する
    承認: リリース責任者 2026-12-31
  - 項目: A6 既知の制限 (PBI 05、PBI 06)
    現状: PBI 05 は Webhook の既知の制限と、ask-history の回答フローの headed E2E が未確認。PBI 06 は #160 (Firefox の Obsidian HTTPS 接続) で、回避策をガイド・FAQ・README に記載済み
    理由: PBI 05 は部分実装を既知の制限として出荷する判断。PBI 06 は Firefox の証明書ストアが原因で、コードでは直せない
    影響: Webhook と ask-history の回答フローに制限がある。Firefox では Obsidian への HTTPS 接続に回避策が要る
    期限とフォロー: 既知の制限として案内する。#160 のクローズは公開後
    承認: リリース責任者 2026-12-31
  - A2 Edge での実機 smoke: Edge 159 で合格したため満たしている。承認は不要
```

### owner 判断の記録 (2026-12-25)

- Chrome 項目 (A1): Chrome for Testing 159.0.8154.112 での GA smoke の結果を、Go/No-Go の Chrome 項目の結果として受け入れる (リリース責任者の判断、2026-12-25)。結果の詳細は PBI 07 の記録を参照する
- 総合の Go/No-Go 判定と上の判定記録欄は、リリース責任者が別途記入する (この記録は判定そのものではない)
- 同日、版上げ PR で `package.json` ほかを `6.10.0` に上げた。`docs/MIGRATION_GUIDE_FROM_6_8.md` の EOL 絶対日付は公開日の 30 日後で、公開後に確定する (版上げ時点ではプレースホルダーのまま)

### リリース前 PBI の完了結果 (2027-01-01)

- PBI 01: v6.10.0 (2026-12-31 公開) の 30 日後として support/6.8 の EOL 日を 2027-01-30 に確定し、SECURITY.md と docs/RELEASE_POLICY.md に記録した。CI の `support/**` 対応は PR #296 で完了済み
- PBI 08: `npm audit --omit=dev` 0 件、`npm run check:deps:audit-warn` 警告 0 件。Firefox の `data_collection_permissions: none` と公開文書の整合を確認した。監視中 4 件は 2027-01-01 に最終確認し、wasm 再現性の gate 入力変更トリガーは再評価のうえ契約維持・追加修正不要と判定した
- PBI 09: 既定モデル ID (`openai/gpt-oss-20b`、`gemini-3.1-flash-lite`、`gpt-6-luna`) の生存を 2027-01-01 に公式一覧で確認し、退役 ID は 0 件だった。`llama3` は利用者環境依存として対象外。変更なし
- PBI 10: v6.9.88 と同一ソースの候補で bench:micro / サイズ / wasm 予算を比較し、決定的カウンタの劣化と予算超過はなし。bench:e2e は Chromium の SW cold start を記録し、ポップアップ表示は bench 不在・Chrome 不在のため未測定と理由を記録した。shipped v6.10.0 にはその後のアプリ修正 (#301 / #303 / #320) が入るため、数値は同一ソース基準として読む
- PBI 12: Dependabot 5 件は #280・#265 がマージ済み、#282・#293・#281 は後継 PR / 方針でクローズ済みで open 0 件。`@types/node` は Node 26 移行後の `^26.6.12`、dependabot の ignore 追加は不要と判断。2 桁マイナー版の版管理経路はテスト・実タグ実行で確認済み

## テスト戦略
- 文書ゲート: `node scripts/check-docs-chars.mjs`、`scripts/release-checks/index.mjs --category=docs`、`AGENTS.md` の参照先実在テスト (`src/__tests__/agent-doc-references.test.ts`)
- リリース前ゲート: 最終ツリーで `npm run validate`、`npm run test:coverage`、`npm run release:check:fast`、`npm run build`、`node scripts/check-version-consistency.js`、`npm run check:dependings`
- 実機検証: 最終ツリーで `npm run smoke:ga -- --browsers=firefox --no-assisted --write-log` と `--browsers=brave`。Chrome / Edge の実行可否を環境から判断し、結果と blocker を記録する
- 版の同期確認: 採番後に `node scripts/check-version-consistency.js`、`node scripts/release-checks/index.mjs --category=metadata`、バージョン一致テスト
- 人手確認: PBI 2026-12-09-07 の 2 項目、ブラウザ UI、OS 通知、通知・診断パネルの目視は自動化で代替しない

## 実装者向け注記

### 進め方
1. 凍結期間中は `feat` の新規追加を止め、残るバグ修正と既知の検証・テスト整備だけを消化する
2. 最終ツリー確定後、上記の自動ゲートと実機 smoke を 1 回ずつ実行し、結果と残 blocker をこの PBI に追記する
3. 版上げは 2026-12-20 に owner 指示で先行実施済み (`6.9.88`)。追加の修正が入った場合はリリース前に版・CHANGELOG・CHROMEWEBSTORE の同期を再確認する
4. タグ `v6.10.0` の push はリリースワークフロー (3 ストア、SHA256SUMS、provenance、AMO sources archive) を起動するため、最終ゲートと承認が揃うまで行わない。AMO は同版再提出を Conflict で拒否するため、失敗時も再実行を繰り返さない
5. リリース完了後に `docs/RELEASE_POLICY.md` の凍結節を解除し、この PBI をアーカイブする

### 落とし穴
- 次のバージョン番号 `6.9.88` は 2026-12-20 に版上げ済みで、コードフリーズの終了条件は `v6.10.0`。タグ作成とストア提出は最終ゲートと owner の実行前に行わない
- `CHANGELOG.md` にはローカル専用ファイルの変更を記録しない。文書は Shift-JIS 範囲の文字のみにする
- 既存の smoke 証跡は途中ツリーのものであり、最終タグ前に再実行する。Chrome 不在を Firefox / Brave の結果で埋めない
- 依存更新は凍結中の許可対象だが、`@types/node` の意図的な Node 24 整合のように既存の設計判断と衝突する Dependabot PR はそのまま取り込まない
- コードフリーズ節の解除を忘れると、次の機能リリースでも凍結が残る

## 見積もり
2 SP / 副作用: 🟢 (リリース運用と文書のみ。製品コードの変更を伴わない)

## Definition of Done
- [ ] 最終リリースゲートと実機 smoke の結果、残 blocker がこの PBI に記録されている
- [ ] リリース版の採番・CHANGELOG・版同期が承認済みの版で行われ、版一致チェックが通っている
- [ ] v6.10.0 のリリース後に凍結節を解除し、この PBI を完了・アーカイブして `pbi/00-INDEX.md` を更新している

## 優先度 (2027-01-01 再採点)

- 順位: 19 / 21
- RICE スコア: 1.60 (Reach=2 / Impact=1 / Confidence=0.8 / Effort=1)
- 根拠・制約: 18 に依存
- 台帳: [2027-01-01-00-backlog-remaining-prioritized.md](2027-01-01-00-backlog-remaining-prioritized.md)
