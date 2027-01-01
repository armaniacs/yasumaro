# PBI: Dependabot PR 5 件の処理と、2 桁マイナー版 (6.10.0) の版管理経路の確認

## ユーザーストーリー

リリース責任者として、open の Dependabot PR 5 件を決着させ、版 6.10.0 が版管理スクリプトと release workflow とストア提出で正しく扱われることをタグを打つ前に確かめたい。なぜなら、このリポジトリは 6.9.88 まで来ていて、マイナーが 1 桁から 2 桁に変わる初めてのリリースであり、文字列比較や桁固定の正規表現が残っていると、タグ push 後の自動提出で初めて失敗に気づくことになるため。ストアは版を戻せないので、失敗の後始末は hotfix 版を使う。

## ビジネス価値

- タグ push 後の release.yml の失敗とストア提出の手戻りを防ぐ
- 凍結中に許可されている「依存更新」を、検証つきで安全に片付ける

## BDD受け入れシナリオ

```gherkin
Scenario: Dependabot の PR が整理される
  Given open の PR が #293, #282, #281, #280, #265 の 5 件ある
  When 各 PR を検証して判断する
  Then #282 (@types/node 24 から 26) は Node 24 に揃える方針と衝突する理由を書いてクローズされる
  And actions 系の 4 件は CI が通ったうえで取り込まれるか、見送り理由が PR に記録される

Scenario: 6.10.0 が版管理スクリプトで一致と判定される
  Given package.json, package-lock.json, cli/Cargo.toml, cli/Cargo.lock, docs/version.json が 6.10.0
  When node scripts/sync-version.mjs と node scripts/check-version-consistency.js を実行する
  Then 6.10.0 が 1 種類に揃い、6.9.x や 6.1.0 との取り違えがない

Scenario: ストア提出が 2 桁マイナーを版として扱う
  Given タグ v6.10.0 を push した場合
  When release.yml と scripts/publish/* が VERSION を使う
  Then 成果物名 yasumaro-6.10.0-<browser>.zip が一貫して作られる
  And 版の大小比較は 6.9.88 より 6.10.0 が新しいと判定される
```

## 受け入れ基準

- [x] #282 を、`@types/node` を Node 24 系 (release.yml の node-version '24') に揃える既存方針との衝突を理由に書いてクローズした。Dependabot の再提案を抑える設定 (ignore の versions など) が必要かは `.github/dependabot.yml` を見て判断し、結果を記録した (2027-01-01 確認: 2026-12-22 に「Node 26 への移行 (engines / CI / @types/node) を #295 で行うため、この PR は #295 に置き換えます。」のコメントつきで CLOSED、後継 #295 は同日マージ。ignore 設定は不要と判断し dependabot.yml は未変更。現行は `@types/node ^26.6.12` と engines `>=26.0.0` と全 workflow の node-version '26' で、クローズ当時の衝突根拠 (Node 24 揃え) は消滅。マニフェストが既に 26 系のため 24 から 26 の再提案は発生せず、将来の 26 から 27 の major 提案は個別 PR で目視レビューするために残す)
- [x] #293 (upload-pages-artifact 3.0.1 から 5.0.1)、#280 (download-artifact 7.0.0 から 8.0.2)、#281 (action-gh-release 3.0.5 から 3.0.6)、#265 (rust-toolchain SHA 更新) を 1 件ずつ、変更履歴の破壊的変更、release.yml 内の `with:` 入力の互換、CI の結果で検証し、取り込むか見送るかを PR に記録した。upload/download-artifact は release.yml の成果物受け渡しに直結するため、major を上げる場合は同時に上げる必要があるか (対の関係) を確認した (2027-01-01 確認: #293 は「隠しファイル(docs/.nojekyll)が既定で除外されるため、include-hidden-files: true を付けた #305 で置き換えます。」で CLOSED、後継 #305 は同日マージで現行 pages.yml は v5.0.1 かつ `include-hidden-files: true` 付き。#280 は MERGED で現行 ci.yml は download-artifact v8.0.2。#281 は「Superseded by #322.」で CLOSED、後継 #322 (v3.1.0) は 2026-12-30 マージで現行 release.yml は v3.1.0。#265 は MERGED。対の関係: release.yml は upload/download-artifact を使わず成果物を直接 gh-release に渡すため対の固定は不要。ci.yml は upload-artifact v7.0.2 と download-artifact v8.0.2 の組合せでマージ後も CI 合格、2027-01-01 の main の CI も success)
- [x] release.yml に触れる PR を取り込む場合は、実際のタグ push の前に、dry-run または workflow_dispatch の経路 (あれば) で成果物の upload と download が成功することを確認した。経路がなければ着手時に確認し、無い場合は取り込みを見送り 6.10.0 後に回す (2027-01-01 確認: 原案 5 件で release.yml に触れたのは #281 のみで、これは取り込まれず CLOSED。dry-run / workflow_dispatch 経路が無いことは着手時に確認済みで、基準どおり取り込みを見送った。後継 #322 は v6.10.0 タグ push (2026-12-30 22:25 UTC) の後の 22:42 UTC にマージされ「6.10.0 後に回す」を文字どおり満たした。release.yml は現在もタグ push 専用だが、実タグ v6.10.0 の実行 (run 52852639978) で版一致検査、ビルド、成果物作成、Create Release、Chrome Web Store 提出が success。Edge Add-ons 提出のみ HTTP 401 で失敗したが、アクションの版更新や成果物の受け渡しとは無関係の認証起因。詳細は下の決着記録)
- [x] 版比較の調査結果 (下の「調査メモ」) を実装者が再確認した。文字列比較、`sort()`、桁固定の正規表現が 1 件も無いことを `grep` で確かめ、結果を記録した
- [x] `package.json` 等を 6.10.0 に上げた状態 (版上げは親 PBI の作業。ここでは作業ブランチで仮に上げて確認し、コミットしない) で `node scripts/sync-version.mjs`、`node scripts/check-version-consistency.js`、`node scripts/release-checks/check-release-metadata.mjs` が成功する (changelog 見出しだけは親 PBI が `[6.10.0]` を足すまで意図どおり失敗する。下の実施結果を参照)
- [x] `check-release-metadata.mjs` の changelog 検査 (`changelog.includes(version)` による緩い一致) が、`[6.10.0]` 見出しの有無を見ていることを確認した。見出しが無いまま `6.10.0` が本文に出ただけで通る場合は、見出し必須に締めるテストつきの fix を行うか、親 PBI のチェックリストに「見出しを目視」と追記した
- [x] `scripts/publish/cws.mjs` の `publishedVersionOnRecord` (PKG_INVALID_VERSION_NUMBER の description から版を取る正規表現) が `6.10.0` のような 2 桁セグメントを取り出せる単体テストを `scripts/__tests__/publish-stores.test.ts` に追加した (テスト追加は凍結中も許可)
- [x] manifest の version が `6.10.0` で Chrome / Edge / AMO の版形式の制約 (各セグメント整数、先頭ゼロなし) を満たすことを確認した
- [x] 6.11 の開発ライン用の版 `6.11.0-dev` (NN 18 で上げる予定) が `stripPrerelease` を通って manifest の版と一致するかを机上確認し、問題があれば 18 に申し送った

## 調査メモ (起票時に grep で確認した事実)

- `scripts/check-version-consistency.js`: 版は正規表現で各ファイルから文字列として取り出し、`uniqueVersions.length === 1` で一致判定している。大小比較や `split('.')` による数値化は無い。取り出しの正規表現は `[^"]+` 系で桁数に依存しない
- `scripts/sync-version.mjs`: `package.json` の版文字列をそのまま `docs/version.json`、`package-lock.json`、`cli/Cargo.toml`、`cli/Cargo.lock` に書き込む。置換の正規表現は `"version": "[^"]*"` 型で桁数に依存しない。数値化は無い
- `scripts/release-checks/check-release-metadata.mjs`: `stripPrerelease` はハイフン以降を除く正規表現。タグ検査は `git tag -l` の一覧に対し `tags.includes('v' + version)` の完全一致。changelog の見出しは `.` をエスケープした正規表現で、`changelog.includes(version)` が第二の緩い判定として残る (6.10.0 は 16.10.0 や 6.10.01 にも部分一致するため、見出し判定が本命であることを確認する)。**数値比較は無い**
- `.github/workflows/release.yml`: タグ filter は `v*`。`VERSION` は `node -p "require('./package.json').version"` で取り、成果物名にそのまま埋める。タグ名 (`github.ref_name`) と package.json の版の一致を直接検査する step が見当たらないため、不一致のまま提出される経路があるか着手時に確認する → 確認済み: 一致検査 step を release.yml に追加済み (下の「変更」参照)。2026-12-30 の実タグ v6.10.0 で「Check tag matches package.json version」は success
- `scripts/publish/cws.mjs`: 公開済み版の抽出は `[0-9][0-9A-Za-z\-]*(?:\.[0-9A-Za-z\-]+)*` で桁数非依存。再実行判定は `publishedVersionOnRecord(...) === version` の完全一致。「より新しい版が公開済み」の判定が大小比較に依存していないかを着手時に確認する → 確認済み: 大小比較に依存しない (完全一致判定のみ)。`scripts/__tests__/publish-stores.test.ts` の 2 桁セグメントのテストで裏づけ
- `scripts/publish/edge.mjs` / `amo-submit.mjs`: 版は成果物のファイル名にだけ使われ、比較は無い
- 上の確認で見つからなかったものは「問題なし」とは断定せず、着手時にテストで裏づける → 裏づけ済み: `release-version.test.ts` と `publish-stores.test.ts` の 2 ファイル 66 件合格 (2027-01-01 再実行)

## テスト戦略

- 版管理の既存テスト (`versionConsistency.test.ts` 等、`scripts/__tests__/publish-stores.test.ts`) に 2 桁マイナーのケース (`6.10.0`、`6.9.88` との前後関係) を追加する
- 仮に 6.10.0 へ上げた作業コピーで版管理スクリプト 3 本を実行する (コミットしない)
- actions の取り込みは PR の CI 結果と、release.yml に触れる場合の dry-run で判断する

## 実装者向け注記

- 依存更新とテスト追加は凍結中に許可されている範囲。release.yml の変更は挙動を変えうるため、承認を PR に記録する
- Dependabot の major 更新は Node のランタイム要件 (actions の Node 版) も変わる。ランナーが対応しているか確認する
- `gh pr view` と `gh pr checks` で CI を確認する。`gh run watch` を使うときは `--interval 10` 以下

## 見積もり

3 SP / 副作用: 🟡 (release.yml と publish スクリプトの周辺。変更は検証とテスト追加が中心だが、workflow の取り込みは出荷経路に影響する)。難易度 🟡

## 依存

- 親 PBI: [2026-12-20-02-chore-release-6-10-0-prep.md](2026-12-20-02-chore-release-6-10-0-prep.md) の最終ゲートの前提条件 (版上げは親 PBI が担う)
- 関連 NN: 17 (hotfix とロールバック手順書。release.yml の変更を反映)、18 (6.11.0-dev への版上げ)

## Definition of Done

- [x] 受け入れ基準をすべて満たした
- [x] Dependabot の 5 件がすべて、取り込み・クローズ・見送り理由つきのいずれかで決着している
- [x] 2 桁マイナーに関するテストが追加され、`npm run validate` が通っている
- [x] 調査メモの未確認項目が確認済みに更新されている
- [ ] 親 PBI の最終ゲートに結果を連絡した (コーディネーターが実施する項目のため未チェックのまま残す。決着の要約は上の「Dependabot PR の決着 (2027-01-01 検証)」をそのまま使える)

## 実施結果 (2026-12-22)

### 版管理の検証

| 項目 | コマンド | 結果 |
|------|----------|------|
| 版比較の grep | `grep -rnE "split\('\.'\)\|\.sort\(\)\|localeCompare\|parseFloat" scripts/publish scripts/check-version-consistency.js scripts/sync-version.mjs scripts/release-checks/check-release-metadata.mjs` | 0 件。大小比較・桁固定なし |
| 仮に 6.10.0 へ上げて sync | `node scripts/sync-version.mjs` | 合格 (docs/version.json, package-lock.json, cli/Cargo.toml, cli/Cargo.lock を同期) |
| 一致検査 | `node scripts/check-version-consistency.js` | 合格 (5 ファイルとも 6.10.0) |
| メタデータ検査 | `node scripts/release-checks/check-release-metadata.mjs` | 版一致は合格。CHANGELOG に `## [6.10.0]` が無いため意図どおり失敗 (締めた後の挙動)。親 PBI が見出しを足せば通る |
| 作業コピーの後始末 | 版 5 ファイルを `git checkout --` で戻した | コミットなし |
| 単体テスト | `vitest run scripts/__tests__/release-version.test.ts scripts/__tests__/publish-stores.test.ts` | 61 件合格 |
| lint / type-check / check:docs-chars | `npm run lint` / `type-check` / `check:docs-chars` | 合格 (lint の警告 1 件は既存) |
| `npm run validate` 全体 | 2027-01-01 再実行 | 合格。gitignore 対象の `sbom.json` (main 作業コピーの同名ファイルへのシンボリックリンク) を用意したうえで全段通過。テストは 1436 ファイル / 20,158 件合格 (17 skipped、失敗 0)。ログ中の `tsc exited with code...` / `gen-oxlintrc: invalid...` 系メッセージはゲートスクリプト自身のユニットテストが出すスタブ出力であり、実ゲートは通過 (アーカイブ済み PBI 2026-12-04-01 にも同旨の記録あり) |

### 変更

- `scripts/release-checks/release-version.mjs` (新規): `stripPrerelease` と `changelogHasVersionHeading` を純関数として切り出した
- `scripts/release-checks/check-release-metadata.mjs`: changelog 検査から `includes(version)` の緩い一致を外し、`## [x.y.z]` 見出し必須で失敗にした (16.10.0 や 6.10.01 の部分一致も弾く)
- `scripts/__tests__/release-version.test.ts` (新規): 6.10.0 / 6.9.88 / 6.11.0-dev の stripPrerelease、manifest 版形式、見出し判定
- `scripts/__tests__/publish-stores.test.ts`: `publishedVersionOnRecord` が `6.10.0` と `6.9.88` を文末のピリオドなしで取り出すテスト
- `.github/workflows/release.yml`: タグ名と `v` + package.json の版の一致を検査する step を追加 (不一致なら npm ci 直後に失敗し、ビルドと提出に進まない)。release.yml の変更のため、承認を PR に記録する

### 机上確認

- manifest の版: `6.10.0` は 3 セグメントとも整数で先頭ゼロなし。Chrome / Edge / AMO の制約を満たす
- `6.11.0-dev` は `stripPrerelease` で `6.11.0` になり、manifest の版と一致する。NN 18 への申し送りは不要
- `cws.mjs` の再実行判定は `=== version` の完全一致で、大小比較に依存しない。edge / amo は版をファイル名に使うだけ

### Dependabot PR の調査 (未実施の操作: マージ・クローズは行っていない。リリース責任者が判断する)

※ 2027-01-01 時点では、その後リリース責任者の判断で全件決着済み。結論は下の「Dependabot PR の決着 (2027-01-01 検証)」を参照

- #282 (@types/node 24.19.5 から 26.6.12): `package.json` は `^24.19.5`、CI と release.yml は node-version '24'。型だけが Node 26 になり、実行環境との不整合が生じる。推奨はクローズ。`.github/dependabot.yml` の npm には ignore 設定が無く、再提案される。クローズ時に `@dependabot ignore this major version` を使うか、dependabot.yml に `ignore: - dependency-name: "@types/node"` / `update-types: ["version-update:semver-major"]` を足すことを推奨する
- #293 (upload-pages-artifact 3.0.1 から 5.0.1): 使用箇所は `pages.yml` のみ (release.yml では未使用)。v4 で dotfile が artifact に入らなくなり、v5 で `include-hidden-files` 入力が追加された。`docs/.nojekyll` が dotfile のため、取り込むなら `with: include-hidden-files: true` を足す変更が必要。deploy-pages は既に v5.0.1。CI は全て SUCCESS。推奨は 6.10.0 後に見送るか、`include-hidden-files: true` を足したうえで取り込む
- #280 (download-artifact 7.0.0 から 8.0.2): 使用箇所は `ci.yml` の 1 箇所のみで、upload-artifact は v7.0.2 のまま。v8 の破壊的変更は digest 不一致をエラーにする既定値と非 zip 直接ダウンロード対応で、v7 の upload と組み合わせても CI は SUCCESS (download を含む job も合格)。release.yml には関係しない。推奨は取り込み可
- #281 (action-gh-release 3.0.5 から 3.0.6): release.yml の Release 作成 step に直結する (patch 更新)。CI は SUCCESS だが、release.yml の実タグ経路は PR の CI では通らない。release.yml には dry-run / workflow_dispatch の経路が無い (`on: push: tags: v*` のみ)。受け入れ基準のとおり、経路が無いため 6.10.0 後に回すことを推奨する
- #265 (dtolnay/rust-toolchain の SHA 更新): 変更は `ci.yml` の 2 行 (SHA のみ。コメントは master のまま)。release.yml には関係しない。CI は SUCCESS。推奨は取り込み可
- 上の 5 件の PR には、操作 (コメント・マージ・クローズ) を一切していない。受け入れ基準の 2 項目と DoD の Dependabot 項目は、リリース責任者の判断待ちとして未チェックのまま残す (2027-01-01 時点では全件決着済み。下の決着記録を参照)

### Dependabot PR の決着 (2027-01-01 検証)

| PR | 内容 | 結局 | PR 上の記録 |
|----|------|------|------------|
| #282 | @types/node 24.19.5 から 26.6.12 | CLOSED (2026-12-22) | 「Node 26 への移行 (engines / CI / @types/node) を #295 で行うため、この PR は #295 に置き換えます。」後継 #295 は同日マージ |
| #293 | upload-pages-artifact 3.0.1 から 5.0.1 | CLOSED (2026-12-23) | 「隠しファイル(docs/.nojekyll)が既定で除外されるため、include-hidden-files: true を付けた #305 で置き換えます。」後継 #305 は同日マージ |
| #281 | action-gh-release 3.0.5 から 3.0.6 | CLOSED (2026-12-27) | 「Superseded by #322.」後継 #322 (3.1.0) は 2026-12-30 マージ |
| #280 | download-artifact 7.0.0 から 8.0.2 | MERGED (2026-12-23) | ci.yml の download を v8.0.2 に更新。upload-artifact は v7.0.2 のまま互換 |
| #265 | dtolnay/rust-toolchain の SHA 更新 | MERGED (2026-12-23) | ci.yml の SHA 2 行のみの変更 |

- 現在 open の Dependabot PR は 0 件 (`gh pr list --state open`、2027-01-01 確認。open PR 全体も 0 件)
- dependabot.yml への ignore 追加は不要と判断し、ファイルは変更していない (理由は受け入れ基準 1 件目の記録どおり)
- release.yml の dry-run / workflow_dispatch 経路は無いまま (`on` は push tags `v*` のみ)。原案 5 件のうち release.yml に触れた #281 は取り込まれず、基準どおり見送り。後継 #322 は v6.10.0 タグ push (2026-12-30 22:25 UTC 開始) の後 (22:42 UTC) のマージ
- v6.10.0 の実タグ push (run 52852639978) で release 経路が実走: 「Check tag matches package.json version」「Check version consistency」、Chrome / Firefox / Edge のビルド、成果物作成、「Create Release」、Chrome Web Store 提出がすべて success。Edge Add-ons の提出のみ HTTP 401 (Edge API の認証エラー) で失敗したが、アクションの版更新や成果物の受け渡しとは無関係の運用起因。action-gh-release 3.1.0 (#322) は次回タグ push が初の実走になる
- 現行の版と型: `package.json` は version 6.11.0、`@types/node ^26.6.12`、engines `node >=26.0.0`。全 workflow の node-version は '26' で型と実行環境の不整合は解消済み (#295)
- 2 桁マイナーのテスト: `vitest run scripts/__tests__/release-version.test.ts scripts/__tests__/publish-stores.test.ts` で 2 ファイル 66 件合格 (2027-01-01 再実行)

## 優先度 (2027-01-01 再採点)

- 順位: 6 / 21
- RICE スコア: 4.80 (Reach=3 / Impact=2 / Confidence=0.8 / Effort=1)
- 根拠・制約: 一部は後続 PR で解消済み
- 台帳: [2027-01-01-00-backlog-remaining-prioritized.md](2027-01-01-00-backlog-remaining-prioritized.md)
