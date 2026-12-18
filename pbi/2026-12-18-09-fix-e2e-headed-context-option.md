# PBI: 調査レポート E2E が headed で走るよう起動オプションを転送する

## ユーザーストーリー
変更を出す開発者として、headed を前提にした E2E が CI でも本来の条件で走ってほしい。なぜなら、調査レポートの 2 件は「headed でのみ観測できる SW 起点ダウンロード」を確かめるテストなのに、`launchExtensionContext` が headless を渡していないため、CI では条件が満たされず落ちるから。

## ビジネス価値
- CI から外している調査レポートの 2 件を CI に戻す (`history-panel-ui.spec.ts:142-315`)
- `interaction` プロジェクトの `headless: false` が実は手動 context 起動に効いていない、という設定と実態の食い違いを解消する
- 測定方法: 2 件が CI で緑になり、`interaction` プロジェクト全 24 件の所要時間と安定性に退行がないこと

## 現状 (2026-12-18 の調査で判明)

- 調査レポートの生成は AI を呼ばない。`researchReportGenerator.ts:82-90` の依存は sqliteClient / repo / obsidian / downloadMarkdown のみで、4 セクションの Markdown は seed 済みの行から組み立てる (`:156-190`)
- 2 件が CI で落ちた原因は、ダウンロードが SW の `chrome.downloads.download` 起点で、headless Chromium の `page.waitForEvent('download')` に流れないこと (`history-panel-ui.spec.ts:149-154,203-205`)
- `launchExtensionContext` は `chromium.launchPersistentContext('', {...})` を headless を渡さずに呼び、Playwright の既定は `headless: true` (`node_modules/playwright-core/types/types.d.ts:17865-17871`)
- `interaction` プロジェクトは `playwright.config.ts:141-153` で `headless: false` を指定しているが、これは Playwright 標準の browser fixture に効くだけ。リポジトリは context を自前で起動するので `use.headless` が読まれていない
- 2026-12-18 に 4 件へ一律 `@requires-ai` を付けたが、この 2 件は AI 不使用のためタグが誤り。`@headed-only` に直す

## BDD受け入れシナリオ

```gherkin
Scenario: interaction プロジェクトの headed 指定が起動に伝わる
  Given interaction プロジェクトのテストを実行する
  When  extension context を起動する
  Then  起動された Chromium は headed で動く
  And   extension プロジェクト (headless 指定なし) の起動は従来どおり headless である

Scenario: 調査レポートの生成とダウンロードを検証する
  Given 3 件の記録を seed した headed の context がある
  When  調査レポートを生成する
  Then  4 セクションの Markdown がダウンロードされ、状態表示が 3 records を示す

Scenario: 空一致の失敗と再試行を検証する
  Given 0 件になるコレクションを選んでいる
  When  調査レポートを生成する
  Then  理由と再試行の案内が画面に出る
  And   スコープを戻して再試行するとダウンロードが成立する

Scenario: CI で実行される
  Given CI の test ジョブを実行する
  When  3 シャードを集計する
  Then  調査レポートの 2 件は `@headed-only` を外して実行され、緑になっている
```

## 受け入れ基準
- [ ] `launchExtensionContext` が起動オプションを受け取り、`headless` を `launchPersistentContext` に転送する。fixture はプロジェクトの指定 (Playwright の `use.headless` 等) を読んで渡す。`extension` プロジェクトの既定 (headless) は変えない
- [ ] `interaction` プロジェクトの起動が実際に headed になる (`xvfb-run` の CI で確認)
- [ ] `history-panel-ui.spec.ts:142` の `@requires-ai` を `@headed-only` に直し、そのコメントから「4 セクションは実 AI が作る」という誤った説明を消す
- [ ] この 2 件の `@headed-only` を外して CI で緑にする (`tests.yml` の除外は `@requires-ai` のみに戻す)
- [ ] `npm run validate` が通る
- [ ] ローカルの headed 起動で 2 件が緑になる (実機確認)

## テスト戦略
- Red: `@headed-only` を外した 2 件が、現在の headless 起動で CI で落ちる (2026-12-18 の shard 3 で実測済み)
- Green: `headless` 転送後に 2 件が緑
- 退行: `launchExtensionContext` の起動引数と headless 転送を単体で pin する (引数組み立てを純関数に切り出せれば、渡す/渡さないをテストできる)。`interaction` 全 24 件の所要時間を前後で比較する
- E2E: 3 シャードで 185 → 187 件 (08 完了後は 187 → 189 件)

## 見積もり
3 SP / 依存: なし。PBI 2026-12-18-08 とは独立だが、CI の除外正規表現 (`@requires-ai|@headed-only`) を共有するため、タグの変更をどちらが先にやっても干渉しないよう、08 側の手順に 2 タグ指定を先に入れておく。

## 技術的考慮事項
- **なぜなぜ分析**: 原因系・検証系・設計系の各 30 回を 08 とあわせて実施し、要旨は `dev-docs/whywhy-2026-12-19-e2e-remaining-pbis.md` に記録。要点は「`launchPersistentContext` は手動起動なのでプロジェクトの `use.headless` を読まない。`interaction` の `headless: false` は事実上死んだ設定。headed 化は interaction 全 24 件の起動時間と安定性に波及するため、08 と分離して 2 件の実行可否とあわせて計測する」。
- **転送の読み取り方**: Playwright のテストオプション `headless` は fixture としても `testInfo.project.use.headless` としても読める。fixture 側で `headless` を受け取り `launchExtensionContext` に渡す形にすると、`test.use({ headless })` での上書きもできる。値の暗黙の既定 (undefined) を `false` と取り違えない (未指定は Playwright 既定の true のまま)
- **波及範囲**: 現在 interaction で通っているテスト (extension.spec.ts 6、service-worker-orchestration.spec.ts 5、privacy-consent.spec.ts 4、dashboard-built-in-ai.spec.ts 3、dashboard-openai-official.spec.ts 1、pii-wasm-initialization.spec.ts 1) は headless でも通る。headed 化しても同じ 20 件が通ることを CI で確認する。所要時間が増える可能性がある
- **代替案 (却下)**: ダウンロードを `chrome.downloads.search` で SW から観測する形に書き換える。headed を要する理由が消えるなら有力だが、テストの観測点が実装の内部 API 寄りになり、ブラウザのダウンロード挙動の確認という元の意図を弱める。headed 化を本線にする
- **シャードとの関係**: headed 化で 1 件あたりの起動費が増える可能性がある。3 シャードの wall を前後で比較する

## 実装者向け注記

### 現状コードの確認 (着手前に必ず実行すること)
```bash
sed -n '171,209p' testDir/e2e/fixtures/launchExtensionContext.ts
grep -n "headless" testDir/playwright.config.ts testDir/e2e/fixtures/*.ts
grep -n "requires-ai\|headed-only\|grep-invert" .github/workflows/tests.yml package.json src/__tests__/tests-workflow-shape.test.ts testDir/e2e/history-panel-ui.spec.ts
```
確認結果 (2026-12-18):
- `launchExtensionContext.ts:186-192` は `channel` / `locale` / `args` / `serviceWorkers` / `acceptDownloads` のみ渡す。`headless` なし。型の既定は true (types.d.ts:17865-17871)
- `playwright.config.ts:152` の `headless: false` は `interaction` のみ。fixture 側は `use.headless` を読んでいない
- `history-panel-ui.spec.ts:142` の describe が `@interaction @requires-ai`、`:156-158` に「4 sections come from a real AI backend」という誤ったコメントがある (09 で直す)
- `tests-workflow-shape.test.ts:94-106` が両 spec の `@requires-ai` 存在と CI の `--grep-invert @requires-ai` を pin している

### 実装手順
1. `LaunchExtensionContextOptions` に `headless?: boolean` を足し、`launchPersistentContext` に渡す (未指定なら渡さなかった従来の挙動と同じにする)
2. fixture 側で Playwright の `headless` オプションを読み、`launchExtensionContext` に渡す。`extension-shared.fixture` (PBI 07) を作る際も key に含める
3. `history-panel-ui.spec.ts` の `@requires-ai` を `@headed-only` に直し、誤ったコメントを「SW 起点ダウンロードは headed でのみ page の download イベントに出る」に直す
4. CI の除外を `--grep-invert @requires-ai` に戻す (08 が先に済んでいれば) か、2 タグ指定のまま `@headed-only` を外す
5. `tests-workflow-shape.test.ts` の pin を、`history-panel-ui` に `@headed-only` が付いていることと CI が `@requires-ai` を外すことの検証に更新する
6. CI 3 シャードで interaction 全 24 件と新たに入った 2 件を確認し、所要時間を比較する
7. ローカルの headed 起動で 2 件が通ることを実機確認し、`dev-docs/ADR/2026-09-26-test-suite-execution-time-contract.md` に追記する

### 落とし穴
- **既定を変えない。** `headless` 未指定を `false` に解釈すると、全プロジェクトが headed になり CI の時間と安定性が変わる。明示された値だけ転送する
- **CI の xvfb。** `tests.yml` の E2E は `xvfb-run` で包まれているので headed にできる。ローカル macOS では元から headed なので、開発者は差に気づきにくい
- **起動に時間がかかる。** headed は headless より起動が遅い場合がある。3 シャードの wall と相互作用 (シャードの偏り) を確認する
- **`--headless` を独自に渡さない。** Playwright の `headless` オプションを使わず `args` に `--headless` を足すと意味が二重になる。Playwright のオプションで渡す
- **既存テストの前提変更。** interaction の他のテストは headless で緑だった。headed で新たに落ちるものが出たら、それは headed でしか露出しない不具合か前提の脆さなので、テストを直すか隔離して理由を残す
- **`@requires-ai` タグの残存。** 09 の完了時点で残る `@requires-ai` は PBI 08 の ask-history 2 件だけ。08 が没か延期なら 2 タグ除外のまま
- ESM import は `.js` 拡張子必須。コメントは非自明な WHY のみ。絵文字禁止

## Definition of Done
- [ ] `headless` が `launchExtensionContext` から Playwright に転送され、`interaction` が headed で起動する
- [ ] `history-panel-ui.spec.ts` の 2 件が CI で緑 (test ジョブの実行数が +2)
- [ ] `@headed-only` タグが 2 件に残り、CI の除外が `@requires-ai` の 1 タグに戻る (08 完了前提)
- [ ] interaction 全 24 件の前後の所要時間が PR 本文に記録されている
- [ ] 起動オプション転送の単体テストがある (ならなくても引数組み立ての pin)
- [ ] `npm run validate` が通る
