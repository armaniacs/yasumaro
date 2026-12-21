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

- [ ] #282 を、`@types/node` を Node 24 系 (release.yml の node-version '24') に揃える既存方針との衝突を理由に書いてクローズした。Dependabot の再提案を抑える設定 (ignore の versions など) が必要かは `.github/dependabot.yml` を見て判断し、結果を記録した
- [ ] #293 (upload-pages-artifact 3.0.1 から 5.0.1)、#280 (download-artifact 7.0.0 から 8.0.2)、#281 (action-gh-release 3.0.5 から 3.0.6)、#265 (rust-toolchain SHA 更新) を 1 件ずつ、変更履歴の破壊的変更、release.yml 内の `with:` 入力の互換、CI の結果で検証し、取り込むか見送るかを PR に記録した。upload/download-artifact は release.yml の成果物受け渡しに直結するため、major を上げる場合は同時に上げる必要があるか (対の関係) を確認した
- [ ] release.yml に触れる PR を取り込む場合は、実際のタグ push の前に、dry-run または workflow_dispatch の経路 (あれば) で成果物の upload と download が成功することを確認した。経路がなければ着手時に確認し、無い場合は取り込みを見送り 6.10.0 後に回す
- [ ] 版比較の調査結果 (下の「調査メモ」) を実装者が再確認した。文字列比較、`sort()`、桁固定の正規表現が 1 件も無いことを `grep` で確かめ、結果を記録した
- [ ] `package.json` 等を 6.10.0 に上げた状態 (版上げは親 PBI の作業。ここでは作業ブランチで仮に上げて確認し、コミットしない) で `node scripts/sync-version.mjs`、`node scripts/check-version-consistency.js`、`node scripts/release-checks/check-release-metadata.mjs` が成功する
- [ ] `check-release-metadata.mjs` の changelog 検査 (`changelog.includes(version)` による緩い一致) が、`[6.10.0]` 見出しの有無を見ていることを確認した。見出しが無いまま `6.10.0` が本文に出ただけで通る場合は、見出し必須に締めるテストつきの fix を行うか、親 PBI のチェックリストに「見出しを目視」と追記した
- [ ] `scripts/publish/cws.mjs` の `publishedVersionOnRecord` (PKG_INVALID_VERSION_NUMBER の description から版を取る正規表現) が `6.10.0` のような 2 桁セグメントを取り出せる単体テストを `scripts/__tests__/publish-stores.test.ts` に追加した (テスト追加は凍結中も許可)
- [ ] manifest の version が `6.10.0` で Chrome / Edge / AMO の版形式の制約 (各セグメント整数、先頭ゼロなし) を満たすことを確認した
- [ ] 6.11 の開発ライン用の版 `6.11.0-dev` (NN 18 で上げる予定) が `stripPrerelease` を通って manifest の版と一致するかを机上確認し、問題があれば 18 に申し送った

## 調査メモ (起票時に grep で確認した事実)

- `scripts/check-version-consistency.js`: 版は正規表現で各ファイルから文字列として取り出し、`uniqueVersions.length === 1` で一致判定している。大小比較や `split('.')` による数値化は無い。取り出しの正規表現は `[^"]+` 系で桁数に依存しない
- `scripts/sync-version.mjs`: `package.json` の版文字列をそのまま `docs/version.json`、`package-lock.json`、`cli/Cargo.toml`、`cli/Cargo.lock` に書き込む。置換の正規表現は `"version": "[^"]*"` 型で桁数に依存しない。数値化は無い
- `scripts/release-checks/check-release-metadata.mjs`: `stripPrerelease` はハイフン以降を除く正規表現。タグ検査は `git tag -l` の一覧に対し `tags.includes('v' + version)` の完全一致。changelog の見出しは `.` をエスケープした正規表現で、`changelog.includes(version)` が第二の緩い判定として残る (6.10.0 は 16.10.0 や 6.10.01 にも部分一致するため、見出し判定が本命であることを確認する)。**数値比較は無い**
- `.github/workflows/release.yml`: タグ filter は `v*`。`VERSION` は `node -p "require('./package.json').version"` で取り、成果物名にそのまま埋める。タグ名 (`github.ref_name`) と package.json の版の一致を直接検査する step が見当たらないため、不一致のまま提出される経路があるか着手時に確認する
- `scripts/publish/cws.mjs`: 公開済み版の抽出は `[0-9][0-9A-Za-z\-]*(?:\.[0-9A-Za-z\-]+)*` で桁数非依存。再実行判定は `publishedVersionOnRecord(...) === version` の完全一致。「より新しい版が公開済み」の判定が大小比較に依存していないかを着手時に確認する
- `scripts/publish/edge.mjs` / `amo-submit.mjs`: 版は成果物のファイル名にだけ使われ、比較は無い
- 上の確認で見つからなかったものは「問題なし」とは断定せず、着手時にテストで裏づける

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

- [ ] 受け入れ基準をすべて満たした
- [ ] Dependabot の 5 件がすべて、取り込み・クローズ・見送り理由つきのいずれかで決着している
- [ ] 2 桁マイナーに関するテストが追加され、`npm run validate` が通っている
- [ ] 調査メモの未確認項目が確認済みに更新されている
- [ ] 親 PBI の最終ゲートに結果を連絡した
