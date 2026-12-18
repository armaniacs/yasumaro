# PBI: Ask 履歴 E2E を Service Worker の擬似 LanguageModel で CI に戻す

## ユーザーストーリー
変更を出す開発者として、オンデバイス AI を使う Ask 履歴の E2E も CI で回ってほしい。なぜなら、いま CI から外している 2 件は「質問 → 証拠の検索 → ローカル AI → 回答と引用の描画」という利用者に見える往復そのもので、ユニットテストでは端から端まで確かめられないから。

## ビジネス価値
- CI で一度も実行されていない Ask 履歴の往復 2 件を CI に戻す (test ジョブの延べ実行 185 → 187)
- 測定方法: `@requires-ai` を外した 2 件が CI の 3 シャードで緑になり、Green 時の所要時間が数秒に収まること

## 現状 (2026-12-18 の調査で判明)

- 対象は `testDir/e2e/ask-history.spec.ts` の 2 件 (引用付き回答 `:108-148`、対象コレクション `:150-238`)。どちらも `@interaction @requires-ai`。
- 回答生成は `mode: 'local_only'` 固定 (`src/background/handlers/askHistoryHandlers.ts:187-191`)。`FallbackAIService` → `LocalAIService` → `BuiltInAiProvider` → `BuiltInAIClient` と進み、`LocalAIService` は provider 設定を読まずに BuiltInAiProvider を作る (`src/background/ai/LocalAIService.ts:41-50`)。HTTP リクエストは発生しないので、ループバックの擬似 HTTP サーバでは届かない。
- 唯一の実用的な境界は Service Worker の `globalThis.LanguageModel`。`BuiltInAIClient` は呼び出し時に毎回 `globalThis.LanguageModel` を読み (`src/background/builtInAIClient.ts:151,219`)、可用性キャッシュは初期 `null` (`:140`)。
- テストから SW の globalThis に届く経路は既にある: `context.serviceWorkers()[0].evaluate` (`testDir/e2e/recording-traceId.spec.ts:74-92`、`testDir/e2e/fixtures/e2eProbe.ts:39-43`)。
- 初版の PBI は 4 件すべてを「実モデルが要るので擬似 HTTP サーバを向ける」としていたが誤り。調査レポートの 2 件 (`history-panel-ui.spec.ts:142-315`) は AI を一切呼ばず (`researchReportGenerator.ts:82-90` に AI 依存なし)、headed 起動での SW 起点ダウンロードが原因だった。レポート 2 件は PBI 2026-12-18-09 に分け、`@headed-only` タグに直す。

## BDD受け入れシナリオ

```gherkin
Scenario: 擬似 LanguageModel で引用付き回答を検証する
  Given Service Worker に available を返す擬似 LanguageModel が入っている
  And   3 件の wasm 行と同意が seed されている
  When  Ask パネルで質問する
  Then  回答本文が描画され、擬似モデルが返した文字列と一致する
  And   引用リンクが 3 件並び、それぞれ記録へのリンクになっている
  And   擬似モデルが受け取った prompt に質問文と抜粋が含まれている

Scenario: コレクションのスコープが引用に効く
  Given 擬似 LanguageModel が入っている
  And   対象コレクションと対象外タグの行が seed されている
  When  コレクションを選んで質問する
  Then  回答が描画され、引用は対象コレクションの 2 件だけである

Scenario: モデルが使えないときは既存の案内が出る
  Given 擬似 LanguageModel が unavailable を返す (または注入されていない)
  When  Ask パネルで質問する
  Then  回答は空のまま、既存の利用不可メッセージが表示される

Scenario: 実モデルでの実行を手元で選べる
  Given 開発者が手元で実モデル経路を選ぶ
  When  Ask 履歴の E2E を実行する
  Then  擬似 LanguageModel は注入されず、実際のオンデバイスモデルが使われる
```

## 受け入れ基準
- [x] `testDir/e2e/fixtures/` に擬似 LanguageModel のヘルパ (例: `fakeBuiltInAi.ts`) がある。`context.serviceWorkers()[0].evaluate` で `globalThis.LanguageModel` を差し替え、`availability()` は `'available'`、`create()` は `prompt(text)` で指定文字列を返す session (`prompt` / `destroy` / `oncontextoverflow` 代入可 / `contextWindow` と `inputQuota`) を返す
- [x] ヘルパは受け取った prompt と availability 呼び出しを記録できる (テストが検証に使う)
- [x] 注入はテスト開始直後 (ページ操作の前) に行い、afterEach で元の値へ戻す (元が undefined なら delete)。SW が終了していた場合は何もしないようガードする
- [x] ask-history の 2 件は擬似 LanguageModel 経由で実行し、`@requires-ai` を外して CI で緑になる
- [x] 失敗系 (unavailable) のテストを 1 件足す
- [x] 実モデルで回す導線 (オプトインの環境変数など) を残し、その手順を `dev-docs/TESTING_GUIDE.md` に書く
- [x] production コード (src/**) と CI のビルド設定は変更しない
- [x] `npm run validate` が通る

## テスト戦略
- Red: 現状は実モデルなしで 2 件が CI で落ちる (2026-12-18 の shard 3 で実測済み)
- Green: 擬似 LanguageModel 注入で 2 件が通る。回答の文字列が擬似由来であること、prompt に質問と抜粋が渡っていること、引用の数と ID が既存どおりであることを assert する
- 失敗系: unavailable を返す擬似を入れて既存の利用不可メッセージが出ることを assert する
- 検証できるのは配線 (local_only ルーティング → BuiltInAIClient → answer 描画 → citations 描画) であり、モデル品質ではないとテスト戦略に明記する

## 見積もり
3 SP / 依存: なし (PBI 2026-12-18-09 の headed 化とは独立。08 は production 変更なしで先に実施できる)。旧見積もり 5 SP は擬似 HTTP サーバ + 設定 seed + 4 件の経路切替を前提にしていたため改定。

## 技術的考慮事項
- **なぜなぜ分析 30 回 x 3 視点**: 全文は `dev-docs/whywhy-2026-12-19-e2e-remaining-pbis.md`。要約: ask 経路は local_only 固定で HTTP に届かず、SW の `globalThis.LanguageModel` が唯一の境界。`BuiltInAIClient` は呼び出し時に globalThis を読み、可用性キャッシュは初期 null なので、ページ操作前に SW へ擬似を注入すれば実モデルなしで往復を検証できる。引用は handler が DB の evidence をそのまま返すので (askHistoryHandlers.ts:196)、擬似は非空文字列を返すだけでよい。レポート 2 件は AI 不使用で別原因 (09)。production のルーティングや probe は変更しない。タグを外す際は `src/__tests__/tests-workflow-shape.test.ts` の pin (タグ存在と `--grep-invert`) の更新が要る。
- **注入タイミングが要**: 可用性は最初の判定でキャッシュされる。`unavailable` がキャッシュされると注入後も再判定されない。SW 起動コードから `getAvailability` は呼ばれていないので、seededHistoryPanel が options page を開く前に注入すれば間に合う
- **SW の生存**: globalThis は SW のメモリ。MV3 のアイドル終了やクラッシュで失われる。注入はテスト開始直前に行い、SW が生きていることを確認する
- **実モデル環境の保護**: 開発者の手元で実モデルがある場合、元の `globalThis.LanguageModel` を退避して afterEach で戻す。CI では元が undefined なので delete で足りる
- **失敗時の時間**: Green 時は数秒で終わるはず。90 秒の poll があるため、失敗していると 1 件 90s 以上かかる。PR の実測で所要時間を確認する
- **@requires-ai の扱い**: 08 完了後に ask-history 側のタグを外す。レポート 2 件は `@headed-only` (09) に分けたので、CI の除外正規表現は `@requires-ai|@headed-only` の 2 タグ指定にする

## 実装者向け注記

### 現状コードの確認 (着手前に必ず実行すること)
```bash
grep -n "local_only" src/background/handlers/askHistoryHandlers.ts src/background/ai/FallbackAIService.ts
grep -n "class LocalAIService\|new BuiltInAiProvider" src/background/ai/LocalAIService.ts
grep -n "globalThis.LanguageModel\|_availabilityCache\|getAvailability" src/background/builtInAIClient.ts
grep -n "new BuiltInAIClient\|BuiltInAIClient" src/background/compositionManifest.ts src/background/builtInAIClient.ts | head
grep -n "requires-ai\|grep-invert" .github/workflows/tests.yml package.json src/__tests__/tests-workflow-shape.test.ts
```
確認結果 (2026-12-18):
- `askHistoryHandlers.ts:187-196` が `{mode:'local_only'}` で生成し、失敗条件は `!success || summary.trim().length === 0`。成功で `{status:'answered', answer, citations: evidence}`
- `LocalAIService.ts:41-50` は `new BuiltInAiProvider(s, this.config.localAiClient)` を直接作る。`ai_provider` / `ai_provider_priority_list` は読まない
- `builtInAIClient.ts:140` が `_availabilityCache = null`、`:146-165` の `getAvailability` が `globalThis.LanguageModel` の `availability({expectedOutputs})` を呼ぶ。`:151,219` は呼び出し時の参照
- `compositionManifest.ts` で LocalAIService は共有 BuiltInAIClient を注入され、SW 起動時に 1 度だけ作られる
- SW evaluate の前例: `recording-traceId.spec.ts:74-92`、`fixtures/e2eProbe.ts:39-43`
- pin: `tests-workflow-shape.test.ts:94-106` が ask-history / history-panel-ui の分のタグ存在と CI の `--grep-invert @requires-ai` を固定
- seen: `ask-history.spec.ts:108-148` と `:150-238`、どちらも `seedConsent: true`、`clearBeforeSeed: true`、タイムアウト 120s、poll 90s

### 実装手順
1. `testDir/e2e/fixtures/fakeBuiltInAi.ts` を新設する。`installFakeLanguageModel(context, { answer, availability })` と `restoreFakeLanguageModel(context)`、記録の取得を用意する
2. 擬似 session は `prompt` / `destroy` / `oncontextoverflow` (代入可) / `contextWindow` / `inputQuota` を持たせ、`create()` で作る。`availability()` は `expectedOutputs` を受け取り引数として無視してよい
3. `ask-history.spec.ts` の 2 件の describe で、テスト開始直後 (seededHistoryPanel の操作前) に注入し、afterEach で戻す。既存の `beforeEach` 相当が無いか確認する
4. 2 件の assert を維持しつつ、回答文字列が擬似由来である assert と、擬似 prompt に質問文と抜粋が含まれる assert を足す
5. unavailable の失敗系テストを 1 件足す (既存の利用不可メッセージ経路を assert)
6. 2 件から `@requires-ai` を外し、`tests-workflow-shape.test.ts` の pin を更新する。CI の除外を `--grep-invert "@requires-ai|@headed-only"` にする (09 のタグ分も含める)
7. 実モデルで回すオプトイン (環境変数など) をヘルパに付け、手順を `dev-docs/TESTING_GUIDE.md` に書く
8. `npm run validate`、PR、CI で test ジョブの実行数 185 → 187 と pass を確認する

### 落とし穴
- **可用性キャッシュ。** 注入前になんらかの処理が `availability` を呼ぶと `unavailable` が固定される。注入は fixture の先頭で行い、SW 起動直後にページを開いても判定されないことを確認する
- **SW の再起動。** `globalThis` への注入は SW が終了すると消える。チャットの質問直前に SW が生きていることを確認し、死んでいれば context/serviceWorkers を再取得して注入し直す
- **afterEach の復元。** SW が生きている場合のみ戻す。元の値を退避して戻す (実モデル環境で壊さない)。テスト失敗時も必ず戻るよう fixture の teardown に置く
- **no-evidence のテストを壊さない。** `ask-history.spec.ts:74` の no_evidence の describe は AI を呼ばない。擬似注入の対象を 2 件の describe に限定する
- **時間予算を短くしない。** 既存の 60s ゲートウェイ予算 / 90s poll / 120s タイムアウトはそのまま。擬似は即答なので Green 時だけ短くなる
- **Q&A 経路の prompt は日本語。** 擬似は判定せず文字列を返すだけにする。locale 依存の assert を入れない
- **レポート 2 件を触らない。** `history-panel-ui.spec.ts` の `@headed-only` のテストは 09 の担当。08 では `@requires-ai` の ask-history 側だけ外す
- **タグ検証 pin の同時更新。** タグを外して pin を直さないと `npm run validate` が落ちる
- ESM import は `.js` 拡張子必須。コメントは非自明な WHY のみ。絵文字禁止

## 完了記録 (2026-12-19、PR #273)

実装で分かったこと (PBI 起票時の想定と違った点):

- **ask の検索は質問文をそのまま literal に照合する。** `askHistoryHandlers.ts` は質問文を
  `{kind:'search', text}` に渡し、FTS5 trigram (3 文字以上) または LIKE の部分一致になる。
  自然文の質問 (例: `WASMの検証結果を教えてください`) では seed 済みの行にその文字列が
  無いため、エビデンス 0 件の no_evidence (検索語を短く、の案内) になり AI に到達しない。
  従来のテストはこの理由で「モデルが無い」以前に落ちていた。回答系の 2 件の質問を、
  seed 済み行に実在する検索語 (`WASM` / `WASM検証`) に変えて、AI 経路と引用描画を通す
  ようにした。この literal 照合は仕様どおり (no_evidence のシナリオと「検索語を短く」の
  案内が前提) で、自然文検索の改善は本 PBI の範囲外。
- **引用の順序は rank の同点で不定。** FTS の rank が同点の行は SQLite の並び順が固定
  されないため、以前のテストの `nth(0)=wasm-1` 固定は脆かった。比較は href の集合に
  変えた (BDD の「元記録に飛べる」は順序を要求しない)。
- **unavailable の失敗表示は汎用の `ask_failed` になる。** `LocalAIService` が失敗時に
  summary を空にするため、`askHistoryHandlers` の `aiResult.summary || 'ask_failed'` が
  選ぶ。パネルには非空の失敗行が出て回答は描画されない (既存挙動)。
- ヘルパは `testDir/e2e/fixtures/fakeBuiltInAi.ts`。beforeEach で
  `context.serviceWorkers()[0].evaluate` 経由で `globalThis.LanguageModel` を差し替え、
  afterEach で元のディスクリプタに戻す。CI では元が無いので own プロパティを delete。
  `E2E_REAL_BUILTIN_AI=1` で fake を飛ばして実モデルで実行できる。
- ローカル (headed でない既定の起動) で `--project=interaction testDir/e2e/ask-history.spec.ts`
  を実行し 3 件とも pass、所要 6.8 秒 (3 件合計。失敗待ちの 90 秒は無し)。
- CI の選択は `--grep-invert @headed-only` のみ (test ジョブ 137 → 140 件: Ask 履歴 2 件の
  復帰 + 失敗系 1 件の新設)。pin テストと `test:e2e:ci` のミラーも同じ除外に更新した。
- production コード (src/**) は未変更。`npm run validate` 緑。

## Definition of Done
- [x] 擬似 LanguageModel ヘルパと復元処理が入り、ask-history の 2 件が CI で緑 (test ジョブの実行数が 140、+失敗系 1 件)
- [x] 回答の文字列・prompt の内容・引用 3 件 / 2 件の assert がテストにある
- [x] unavailable の失敗系テストが 1 件ある
- [x] `@requires-ai` を ask-history から外し、pin と CI の除外 (`@headed-only` のみ) を更新
- [x] 実モデルで回す手順が `dev-docs/TESTING_GUIDE.md` にある
- [x] Green 時の 2 件の所要時間が PR 本文に記録されている (ローカル 3 件で 6.8 秒)
- [x] `npm run validate` が通る
