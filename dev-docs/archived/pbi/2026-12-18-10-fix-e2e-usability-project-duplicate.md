# PBI: usability 48 テストが test ジョブでも走る重複を止める

## ユーザーストーリー
変更を出す開発者として、E2E の同じテストを 2 つのジョブで二重に流さないでほしい。なぜなら usability の 13 ファイル 48 テストは `usability` ジョブが実行しているのに、`test` ジョブの extension プロジェクトも同じファイルを拾い、3 シャードで合計 94.3 秒を余分に使っているから。

## ビジネス価値
- test ジョブのテスト本体から 94.3s を削減 (3 シャードで 1 シャードあたり約 31 秒、wall の約 16%)
- 設定 1 行 (`testIgnore`) + pin テストで済む低リスクの削減
- 測定方法: test ジョブ 3 シャードの実行数が 185 → 137 になり、wall が約 31 秒短くなること

## 現状 (2026-12-18 の CI ログ集計)

- `playwright.config.ts:82-96` の `extension` プロジェクトは `testDir: './e2e'` + `grep: /@extension/`。`e2e/usability` 配下の spec も `@extension` を持つため 13 ファイル 48 テストが含まれる
- `playwright.config.ts:170-185` の `usability` プロジェクトは `testDir: './e2e/usability'` で、同じ 13 ファイルを別ジョブ (`tests.yml:44` `npm run test:e2e:usability:ci`) が実行する
- config のコメント (`playwright.config.ts:170-175`) は「two projects both run it, which is fine」と許容しているが、2026-12-18 の CI 変更後に実測すると test ジョブ内の重複は 48 テスト・94.3s
- 2026-12-18 の変更 (`--project=extension ...` の明示) で消したのは「usability プロジェクトの二重選択」1 回分。extension プロジェクト経由の重複実行は残っている

## BDD受け入れシナリオ

```gherkin
Scenario: test ジョブが usability の spec を実行しない
  Given test ジョブの E2E コマンドを実行する
  When  実行されたテストを集計する
  Then  testDir/e2e/usability 配下の spec は含まれない
  And   実行数は 185 から 137 に減る

Scenario: usability ジョブは従来どおり全部実行する
  Given usability ジョブのコマンドを実行する
  When  実行されたテストを集計する
  Then  13 ファイル 48 テストがすべて含まれる

Scenario: ローカルの全 E2E 実行は落とさない
  Given `npm run test:e2e` を実行する
  When  全プロジェクトを集計する
  Then  usability の spec は usability プロジェクト側で 1 回だけ実行される
```

## 受け入れ基準
- [x] `extension` プロジェクトの `testIgnore` に usability ディレクトリ (`**/usability/**`) を追加する
- [x] `--project=extension` のローカル実行でも usability の spec が含まれないことを意識した config コメントに更新する (保護のためではなく、理由と実行方法を書く)
- [x] `tests-workflow-shape.test.ts` に、extension プロジェクトが usability ディレクトリを除外していることの pin を追加する
- [x] CI の test ジョブの実行数が 185 → 137 になる (3 シャード合計) ことを CI ログで確認する
- [x] usability の 48 テストは usability ジョブで従来どおり全件実行される
- [x] `npm run validate` が通る

## テスト戦略
- 単体: `tests-workflow-shape.test.ts` に config の `testIgnore` を pin する (既存の `grepInvert` の pin と同じ形)
- 結合: CI の test ジョブの実行数を CI ログで確認する (137 = 185 − 48)
- 退行: 将来 usability ディレクトリの spec が extension プロジェクトに戻ると、実行数が増えることと pin で気づける

## 見積もり
1 SP / 依存: なし。PBI 2026-12-18-07 の計測の前に完了させると、07 の効果と重複除去の効果が混ざらない。

## 技術的考慮事項
- **なぜ 1 行で済むか**: extension プロジェクトの `testIgnore` は既に 6 つの heavy spec を列挙している (`playwright.config.ts:95-102`)。そこに `**/usability/**` を足すだけで、usability は専用プロジェクトと専用ジョブが持つ
- **なぜ extension-heavy は影響を受けないか**: extension-heavy は `testMatch` で 6 ファイルを明示しており、usability ディレクトリは入らない
- **なぜ他のジョブに影響しないか**: usability ジョブは `--project=usability`、a11y ジョブは `--project=a11y` で別プロジェクト。extension プロジェクトの変更は test ジョブの 3 シャードにのみ効く
- **なぜローカルの `npm run test:e2e` も確認するか**: `--project=extension` を単独実行している開発者は usability を回さなくなる。`npm run test:e2e` (全プロジェクト) では usability プロジェクトが 1 回実行するので、全件の確認手段は残る

## 実装者向け注記

### 現状コードの確認 (着手前に必ず実行すること)
```bash
sed -n '82,111p' testDir/playwright.config.ts
sed -n '170,185p' testDir/playwright.config.ts
grep -n "usability" testDir/playwright.config.ts package.json .github/workflows/tests.yml
```
確認結果 (2026-12-18):
- `extension` プロジェクトは `testDir: './e2e'`、`grep: /@extension/`、`grepInvert: /@interaction/`、`testIgnore` に 6 heavy spec (`playwright.config.ts:82-111`)
- `usability` プロジェクトは `testDir: './e2e/usability'` (`playwright.config.ts:170-185`)。テストファイル 13 本はすべて `@extension` を持つ
- CI の test ジョブは 3 シャード (`tests.yml:104-160`)、usability ジョブは `npm run test:e2e:usability:ci` (`tests.yml:44`)
- 2026-12-18 の run 50307777356 の test ジョブ内で usability の 48 テストが 94.3s 実行されていた (シャード別のログから集計)

### 実装手順
1. `playwright.config.ts` の extension プロジェクトの `testIgnore` に `'**/usability/**'` を追加する
2. `playwright.config.ts:170-175` のコメントを「usability は専用プロジェクトと専用ジョブが持つ。extension プロジェクトは usability ディレクトリを除外する」に更新する
3. `tests-workflow-shape.test.ts` に extension プロジェクトの `testIgnore` を pin するテストを足す
4. `npx playwright test --config testDir/playwright.config.ts --project=extension --list` で 147 → 99 件になることを確認する (require-ai 以外の確認。`--list` は grep-invert を CLI で指定する)
5. CI を回し、test ジョブの 3 シャードの実行数合計が 137 件、wall が約 31 秒短くなることを確認する

### 落とし穴
- **`--project=extension` を単独で使う手順。** 開発者が「extension だけで速く回す」ときに usability が走らない。ただし CI の test ジョブは元から usability を走らせていたので、CI では削減になる。ローカルで全件を見たいときは `npm run test:e2e` か `--project=usability` も足す
- **a11y ジョブとの関係。** a11y は `--project=a11y` で、usability ディレクトリの `a11y-usability.spec.ts` は `@a11y` タグを持たないため対象外。a11y の 4 件は変わらない
- **`--grep-invert @requires-ai` との併用。** test ジョブの除外は `@requires-ai|@headed-only` (08/09 の完了状態に依存)。実行数 137 の確認はその時点の除外を引いた数で比較する
- **shard の偏り。** 94.3s は 3 シャードにほぼ均等に乗っていたが、削除後の各シャードの均衡 (wall の最大最小差) を見る
- ESM import は `.js` 拡張子必須。コメントは非自明な WHY のみ。絵文字禁止

## 完了記録 (2026-12-19、PR #272)

- ローカル: `--project=extension --list` 147 → 99 件 (37 ファイル)、`--project=usability --list` 48 件 (13 ファイル) のまま
- CI (PR #272、run 50371824493):
  - test 3 シャードの実行数 67+63+55=185 → 48+44+45=137 (-48)
  - テスト本体 (Playwright の所要時間): 2.1m+2.4m+2.5m=7.0m → 1.4m+1.5m+2.0m=4.9m (-126s、うち usability 分 94.3s)
  - wall: shard 1 2m56s→2m33s、shard 2 3m08s→2m31s、shard 3 3m25s→3m12s。最長シャードの wall 短縮は -13s にとどまる
- 最長シャードが shard 3 のままなのは、interaction の重いテストがそこに集まり本体 2.0m (shard 1 は 1.4m、shard 2 は 1.5m) になっているため。重複除去の効果 (約 31s/shard の平均短縮) は出ているが、壁時計はシャード間の偏りで決まる。PBI 2026-12-18-07 の実装後の計測ではこの偏りも watch する
- usability ジョブは 48 テスト + axe-core 4 テストを従来どおり実行 (pass 2m46s)
- あわせて、2026-12-18 の CI 変更の CHANGELOG エントリが `[Unreleased]` ではなくファイル末尾に追記されていたのを `### テスト・CI` へ移動した

## Definition of Done
- [x] extension プロジェクトが usability ディレクトリを除外している
- [x] pin テストと config コメントが更新されている
- [x] CI の test ジョブの実行数が 48 減り、3 シャードの本体が約 126 秒短くなった (PR 本文と完了記録に前後を記載)
- [x] usability ジョブは 48 テストを従来どおり実行している
- [x] `npm run validate` が通る
