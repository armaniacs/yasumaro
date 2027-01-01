# PBI: hotfix とロールバックの手順書

## ユーザーストーリー
リリース責任者として、v6.10.0 の公開後に重大な不具合が見つかったとき、迷わず止めて直して出し直せる手順書がほしい。なぜなら、ストアは公開済みの版を戻せず、3 ストアで止め方も再提出の制約も違うので、障害時に手順を考えていると被害が広がるから。

## ビジネス価値
- 6.8 から 6.10 までの変更が大きく、公開後の不具合の確率が通常のリリースより高い
- 「ロールバック」は版を戻すのではなく、より新しい版 (6.10.1) で上書きする運用だと文書で固定し、判断を早くする
- support/6.10 からタグを打つ流れを事前に確認し、リリース当日に初めて試すことを避ける

## BDD受け入れシナリオ

```gherkin
Scenario: 重大な不具合の報告を受けて公開を止める
  Given v6.10.0 が 3 ストアのいずれかで公開済みである
  When  データ損失などの重大な不具合が確認される
  Then  手順書に従い、各ストアで公開 (または審査中の提出) を止める操作を順に実施できる
  And   止められないストアと、止めても既存利用者に届いた版は戻らないことが明記されている

Scenario: hotfix を support/6.10 から出す
  Given 修正を support/6.10 に入れて版を 6.10.1 に上げた
  When  タグ v6.10.1 を push する
  Then  release.yml が Chrome / Firefox / Edge をビルドし、SHA256SUMS、provenance、GitHub Release、3 ストア提出を行う
  And   修正は main (6.11 開発ライン) にも取り込まれる

Scenario: ストア提出が途中で止まる
  Given Edge が InProgressSubmission で失敗した、または AMO が Conflict を返した
  When  手順書の該当節を読む
  Then  再実行せず、Edge は Partner Center から手動 publish、AMO は提出済みを確認して赤のままにする、と書いてある
```

## 受け入れ基準
- [x] 手順書を作り、`CONTRIBUTING.md` のリリースフロー (日: 513 行付近、英: 1030 行付近) からリンクする。置き場所は `docs/RELEASE_VERIFICATION.md` との役割分担を見て着手時に決める
- [x] 「ロールバック」の定義を書く: ストアは版を戻せないため、修正版 (patch を上げた版) を出して上書きする。タグ・GitHub Release は取り消さず、Release の本文に注意書きを足すかを判断基準つきで書く
- [x] ストア別の公開停止手順を、CWS (審査取り下げ・公開停止)、Edge Add-ons (Partner Center)、AMO (版の無効化) ごとに、各ストアの現行ドキュメントで確認したうえで書く。確認できない操作は「着手時に確認」と明記する (2027-01-01 に公式ドキュメントで確認し、手順書 3 節に画面名と確認 URL を記載)
- [x] `scripts/publish/cws.mjs` (同版再アップロードは成功扱い)、`scripts/publish/edge.mjs` (InProgressSubmission は 60 秒間隔で最大 3 回リトライ、失敗後は再実行せず手動 publish)、`scripts/publish/amo-submit.mjs` (同版再提出は Conflict) の挙動を、CONTRIBUTING の記述と矛盾なく手順に反映する
- [x] hotfix の流れを書く: support/6.10 に修正を入れる、`node scripts/sync-version.mjs` で版を 6.10.1 に同期、`docs/index.html` のバッジを手動更新、CHANGELOG、タグ push、必要なら main へ取り込み (cherry-pick か merge は着手時に方針を決める)
- [x] `.github/workflows/release.yml` の secrets (CWS、Edge、AMO の各 secret と `AMO_AUTO_SUBMIT` 変数) が必要な時点を一覧にし、タグ前に揃っているかの確認項目にする。AMO の secret が無い間は AMO を手動提出にする代替も書く
- [x] 判断基準 (どの重大度で公開を止めるか、誰が決めるか) を書く。セキュリティ起因の場合の連絡先は `SECURITY.md` と整合させる (2027-01-01 に突合せ。GitHub Security Advisory 受付、公開 Issue に再現手順を書かない、で一致)
- [x] 手順を一度、ドライランで通す (タグは打たない): ブランチ作成、版同期、`npm run build:store` の成功までを確認し、結果を PR に記録する (2027-01-01 実施。下記「実施状況」に記録)
- [x] `node scripts/check-docs-chars.mjs` が違反 0 (2027-01-01: 2169 ファイル走査、違反 0)

## 実施状況 (2026-12-24)
- 手順書: `docs/HOTFIX_ROLLBACK_RUNBOOK.md` を作成 (`docs/RELEASE_VERIFICATION.md` は成果物検証、本書は障害対応と役割を分けた)。`CONTRIBUTING.md` のリリースフロー (日英) からリンク済み
- スクリプトの挙動 (cws の同版成功扱い、edge の 60 秒 x 最大 3 回、amo の Conflict) と `release.yml` の secrets / 変数は、スクリプトの冒頭コメントとワークフローを読んで突合せた
- ストア別の停止手順は、各ストアの管理画面の正確な名称を確認できていない (操作の種類だけを書き、各所に「着手時に確認」と明記)。ストア管理画面の確認はリリース責任者の作業として残る
- ドライラン (一時ブランチで版を上げて `npm run build:store`) は未実施。レビューも未実施。そのため受け入れ基準のうち、ストア別手順の確認、ドライラン、DoD は未チェックのまま
- 判断基準 (重大度と決定者) は手順書 2 節に書いた。決定者はリリース責任者としたが、承認は未取得

## 実施状況 (2027-01-01)

### ストア別停止手順の確認 (公式ドキュメント、2027-01-01)
- Chrome Web Store: デベロッパー ダッシュボードの 3 点メニューに「Cancel review」(審査中の提出を取り消し、下書きに戻す) と「Unpublish」(公開停止) がある。Unpublish 後の再公開には新しい版の審査が要る。確認 URL: [Update your Chrome Web Store item](https://developer.chrome.com/docs/webstore/update)、[Deleting Chrome Web Store developer accounts](https://developer.chrome.com/docs/webstore/account-deletion)。導入済み端末では動き続けること (Chromium Extensions Google Group の Chrome Extensions Developer Advocate 回答で確認)
- Edge Add-ons: Partner Center の Extension overview に「Cancel submission」(審査を止めて認定パイプラインから外す) と「Unpublish」(新規利用者への提供を止め、既存利用者は継続) がある。確認 URL: [Update a Microsoft Edge extension](https://learn.microsoft.com/en-us/microsoft-edge/extensions/update/update-extension)、[Status for submitted extensions](https://learn.microsoft.com/en-us/microsoft-edge/extensions/publish/submission-states)
- Firefox Add-ons (AMO): 開発者ハブのバージョン一覧に「Delete Version」「Disable Version」「Hide Add-on」がある ([addons-server versions/list.html](https://github.com/mozilla/addons-server/blob/master/src/olympia/devhub/templates/devhub/versions/list.html) でボタン名を確認)。削除した版番号は再利用できない。無効化した版は配布から外れ、新規利用者には直前の承認済み版が使われるが、導入済みの端末では動き続ける。旧文書にあった「無効化された版は利用者の端末でも無効になりうる」は誤りだったため、手順書を修正した
- 3 ストアとも現行ドキュメントで操作名を確認できたため、手順書から「着手時に確認」の単独マーカーを外した (ストア UI の変更に備え、実施時の再確認と確認 URL は手順書に残した)

### 判断基準とセキュリティ連絡先の突合せ (2027-01-01)
- 手順書 2 節と [SECURITY.md](../SECURITY.md) を突合せた。GitHub Security Advisory での受付、公開 Issue に再現手順や悪用方法を書かない、の 2 点は一致。SECURITY.md は重大度の定義を持たないため、手順書 2 節の重大度表と矛盾しない。SECURITY.md 側は変更不要と判断し、触っていない

### ドライラン (2027-01-01、タグ・push なし)
- 一時 worktree を `origin/support/6.10` (37e25baf1、#327 マージコミット) から一時ブランチ `hotfix-dryrun-pbi17` で作成
- `node_modules` は本体チェックアウトから symlink (`build:store` は wxt を `node_modules/wxt` から起動するため)。`sbom.json` は `build:store` が参照しないため symlink せず
- `package.json` の version を 6.10.0 から 6.10.1 に編集し、以下を実行:
  - `node scripts/sync-version.mjs`: 成功 (約 0.3 秒)。docs/version.json、package-lock.json、cli/Cargo.toml、cli/Cargo.lock を 6.10.1 に同期
  - `node scripts/check-version-consistency.js`: 成功 (約 0.2 秒)。package.json、wxt.config.ts、docs/version.json、cli/Cargo.toml、cli/Cargo.lock が 6.10.1 で一致
  - `npm run build:store`: 成功 (約 17 秒)。Build output contract OK (chromium、想定警告 2 件、chunk budget 内)。`yasumaro-6.10.1.zip` を生成 (91 ファイル、1.92 MB、ZIP 検証 OK)
- タグは打たず、push もしなかった。worktree とブランチは削除し、`git worktree list` と `git branch --list` で消えたことを確認。手順書 3 節に書いた docs/index.html のバッジ更新はドライランの対象外 (リリース時の手作業)

### 文書ゲートと検証 (2027-01-01)
- `node scripts/check-docs-chars.mjs`: 違反 0 (2169 ファイル走査)
- `npx vitest run src/__tests__/agent-doc-references.test.ts`: 成功 (16 tests)
- `npm run validate`: 成功。1 回目は `npm test` で 2 件が flaky 失敗 (並行ワーカーによる高負荷環境) したが、再実行で全件成功 (20158 passed / 17 skipped)。2 回目のログに tsc の終了コード扱いと oxlintrc 生成に関する警告が出たため、前段ステップ (validate:json、lint、check-i18n、check:docs-chars、check:deps:audit-warn、check-privacy、check-innerhtml-escape、check-deprecated-aliases、lint:layers-docs、lint:adr-links、type-check、type-check:test:baseline) を個別に再実行し、全て終了コード 0 を確認した

## テスト戦略
- 文書ゲート: `node scripts/check-docs-chars.mjs`、`npx vitest run src/__tests__/agent-doc-references.test.ts`
- 手順のドライラン: 一時ブランチで版を 6.10.1 に上げ、`node scripts/sync-version.mjs`、`node scripts/check-version-consistency.js`、`npm run build:store` が通ることを確認して破棄する (push しない)
- 挙動の突合せ: `scripts/__tests__/publish-stores.test.ts` の既存ケースと手順書の記述が一致していることを読んで確認する

## 実装者向け注記

### 進め方
1. CONTRIBUTING のリリースフロー段落と 3 本のスクリプトの冒頭コメントを読み、既存の事実を手順書の素材にする
2. ストア側の操作は公式ドキュメントで現行の画面名を確かめる。推測で書かない
3. 18 (リリース後作業) の support/6.10 作成と同じ前提で書き、hotfix 用ブランチの名前と運用をそろえる
4. リリース前 (親 PBI の最終ゲート前) にレビューを終える

### 落とし穴
- AMO の同版再提出は Conflict になる。失敗時にジョブを再実行しても直らない
- Edge の手動 publish は 2026-11-29 以降の方針。Partner Center に下書きがあるかを先に確認する
- 6.10.1 を出しても、6.10.0 を入れた利用者への配布はストアの更新タイミング次第で数日かかる
- 手順書に書いた secret の値や ID をリポジトリに置かない

## 見積もり
3 SP / 副作用: 🟢 (文書とドライランのみ。ストアには何も提出しない)

## 依存
- 親: [v6.10.0 リリース準備とコードフリーズの運用](2026-12-20-02-chore-release-6-10-0-prep.md)
- 前提: 01 (support/6.10 の運用方針)、12 (CI・release workflow の確認)
- 後続: 18 (hotfix が必要になった場合にこの手順書を使う)

## Definition of Done
- [ ] 手順書がレビュー済みで、CONTRIBUTING からリンクされている (CONTRIBUTING からのリンクは確認済み。レビューは未実施)
- [x] ドライランの結果が PR に記録されている (本 PBI と本 PR に記録。2027-01-01)
- [x] docs chars と参照実在テストが通っている (check-docs-chars 違反 0、agent-doc-references 16 tests 成功。2027-01-01)
- [x] `pbi/00-INDEX.md` の状態が更新されている ― 2027-01-01 に 🔶 部分実装として更新 (残りは手順書の人手レビュー)

## 優先度 (2027-01-01 再採点)

- 順位: 7 / 21
- RICE スコア: 4.80 (Reach=3 / Impact=2 / Confidence=0.8 / Effort=1)
- 根拠・制約: 文書あり、ドライラン・レビュー残
- 台帳: [2027-01-01-00-backlog-remaining-prioritized.md](2027-01-01-00-backlog-remaining-prioritized.md)
