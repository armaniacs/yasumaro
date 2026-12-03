# PBI: RemoteAIService 非同期エラーの堅牢化

## ユーザーストーリー

保守担当者として、Service Worker 内の非同期失敗経路を単一の保証された形にしたい。なぜなら dedupe 用の派生 promise がサマリ要求の失敗のたびにハンドラなしで拒否され (unhandled rejection)、SW のログと監視をノイズで鈍らせ、同じファイル内の失敗パスの重複と cast の二重綴りが将来の改修ミスを誘うから。

## 優先度

- RICE スコア: 12.0（Reach = 2 / Impact = 3 / Confidence = 1.0 / Effort = 0.5人日）
- 根拠: Service Worker 内の unhandled rejection は実害 (Impact 3) で修正は trivial。失敗パスの統合も同一ファイル内で完結。
- 出所: 2026-12-03 yasumaro-refactor 診断 round3 (領域別サブエージェント 4 体と横断 grep による飽和診断)

## BDD受け入れシナリオ

```gherkin
Scenario: dedupe の観測可能挙動は変更前と同一
  Given 同一 URL の generateSummary が並行で2回呼ばれる
  When 両方の呼び出しが完了する
  Then プロバイダ呼び出しは1回で 戻り値は同一オブジェクトになる

Scenario: 失敗しても unhandled rejection にならない
  Given プロバイダが常に throw する状態がある
  When generateSummary が失敗結果を返す
  Then unhandled rejection は観測されず 戻り値は現行契約どおりである

Scenario: testConnection の失敗結果の形状は変更前と同一
  Given createStrategy と testConnection がそれぞれ throw する
  When 接続テストを実行する
  Then providerResults のエントリは フィールドの内容と順序を含め変更前と同一である
```

## 受け入れ基準

- [ ] `requestPromise.finally(...)` の派生 promise に `.catch(() => {})` が付与され、dedupe 経由のサマリ要求が失敗しても unhandled rejection が発生しない
- [ ] generateSummary の戻り値契約は不変 (返すのは元の requestPromise のまま)
- [ ] testConnection の 2 失敗パスが pushFailure ヘルパに統合され、push されるオブジェクトのフィールド内容が変更前と同一
- [ ] resolveEffectiveModel の二重 cast が AiModelKey.readModel (src/background/ai/aiModelKey.ts:61-64) の再利用に置き換わり、model 読み出しの綴りが 1 種になる
- [ ] 既存テスト (RemoteAIService.test.ts / RemoteAIServiceSlotLog.test.ts / RemoteAIService-locked.test.ts) が全緑
- [ ] `npm run validate` が通過する

## テスト戦略 (t_wadaスタイル)

- E2E: なし (Service Worker 内の単体範囲で完結)
- 統合: generateSummary 失敗時に unhandled rejection ハンドラが発火しないことの通しテスト (process.on('unhandledRejection') をテーブル内でスパイ)。dedupe テスト (RemoteAIService.test.ts:89, :107) は回帰 pin として維持
- 単体: pushFailure が 2 失敗パスで同一形状を返す table テスト。resolveEffectiveModel の空文字・未設定の扱い

## 実装アプローチ

Red-Green-Refactor。まず失敗時の unhandled rejection を観測するテストで Red を作る (現状コードで reject 経路を通すとハンドラが呼ばれる)。`.catch(() => {})` 追加で Green にし、以降の pushFailure 抽出と readModel 再利用は挙動不変の Refactor として既存テストを pin に進める。

## 見積もり

1pt (🟢低 / Effort 0.5人日)

## 技術的考慮事項

- 依存関係: なし (先行 PBI なし)
- 非機能要件: 挙動不変 (成功・失敗とも戻り値契約と log 出力は変えない)・storage key 変更なし・権限と CSP への影響なし・Service Worker のみの変更で offscreen / content 側に波及しない

## 変更点の概要

RemoteAIService.ts 内で完結する 3 点の整理。(1) dedupe 用 `.finally()` の派生 promise に意図的な破棄を明示する `.catch(() => {})` を付ける。(2) testConnection の 2 失敗パスを 1 つの pushFailure ヘルパに統合する。(3) effective model の読み出しを既存の値オブジェクト AiModelKey.readModel に一本化する。

## 現状と問題 (file:line 付き)

- `src/background/ai/RemoteAIService.ts:367-369` | `requestPromise.finally(() => { this.inFlightSummaryRequests.delete(dedupeKey); })` が第 2 の promise を派生させる。dedupe されたサマリ要求が reject するとこの派生 promise も必ず reject するがハンドラが付いておらず、SW の失敗パスで unhandled rejection になる。元の requestPromise は :372 で返されるため、派生側に `.catch(() => {})` を足しても観測可能な変化はない。テスト: RemoteAIService.test.ts:89, :107 に dedupe テストは存在するが派生 promise には無関心 (検証済み: 派生チェーンは無ハンドラ)。
- `src/background/ai/RemoteAIService.ts:419-428` vs `:444-453` | testConnection の 2 失敗パス (createStrategy の generic throw と providerInstance.testConnection() の throw) が、provider / success: false / message / elapsedMs / debug / model spread というほぼ同一のエントリを push し、addLog の文言も同一。1 つの pushFailure(slot, msg, start) ヘルパに統一できる。なお :407-417 の UnknownProviderError 経路は message と debug の内容が異なるため統合対象外。
- `src/background/ai/RemoteAIService.ts:135, :143` | applySlotModel は `{ ...settings, [key]: slot.model } as Settings` の綴り、resolveEffectiveModel は `(settings as unknown as Record<string, unknown>)[key] as string | undefined` の二重 cast。同コードベースにはまさにこの読み出し用の値オブジェクト AiModelKey.readModel (src/background/ai/aiModelKey.ts:61-64、自身も cast を文書化済み) が既にある。再利用により model 読み出しの綴りが 2 種から 1 種になる (:135 の書き込み側 spread は読み出しではないので対象外)。

## 変更の理由

(1) 実害: SW 内の unhandled rejection はコンソール/ログに毎回流れ、本当の異常の検知を鈍らせる。(2) DRY: 同一ファイル内の 2 失敗パスは「同じ理由で同時に変わる」関係であり、片側だけの修正 (例: debug フィールドの追加) がもう片方に波及しにくくなる。(3) cast の統一: model 読み出しに 2 つの綴りがあると、片方にだけ効く仕様変更 (空文字扱い等) がもう片方に漏れる。

## 実装手順

1. 先行テスト: プロバイダを常に reject させ、テーブル内の unhandledRejection ハンドラが発火しないことを assert するテストを書く (Red、現状コードで失敗する)。
2. :367-369 の `.finally(...)` に `.catch(() => {})` を足し、派生 promise の意図的な破棄をコメントで文書化する (Green)。
3. testConnection に pushFailure ヘルパを定義し、:419-428 と :444-453 を置換する。push されるオブジェクトのフィールド順と内容を維持し、elapsedMs はヘルパ内で `performance.now() - start` として計算する。
4. resolveEffectiveModel を `AiModelKey.for(slot.provider).readModel(settings)` に置換し、二重 cast を消す。未設定・空文字を未設定扱いにする意味論が現行の `model ? model : undefined` と一致することを assert で確認する。
5. `npm run validate` で全緑を確認する。

### 落とし穴

- **catch を足す位置と順序**: `.finally(...).catch(() => {})` の順で派生チェーン末端に付ける。逆順にすると finally 自体の失敗 (現状コードでは起きないが) を拾えない。チェーンの戻り値は捨ててよい。元の requestPromise を返す契約は変えない。
- **pushFailure のフィールド順**: push されるオブジェクトのフィールド順・内容を deep equality で pin するテストが既存/新規いずれかにある場合、必ず同一に保つ。debug は `{ error: msg }`、model は pickDefined({ model: effectiveModel }) のまま。
- **UnknownProviderError 経路を誤統合しない**: :407-417 は message と debug が別物のため pushFailure に畳むとメッセージが変わる (ワイヤ/表示契約の意図しない変更)。
- **readModel の空文字扱い**: AiModelKey.readModel は未設定・空文字を未設定扱いにする。現行 resolveEffectiveModel と意味論が一致することを置換前に確認する (不一致なら置換しない)。

### 範囲

- 含める: 上記 3 点 (.catch 追加、pushFailure 統合、readModel 再利用) と関連テスト
- 含めない: dedupe 機構自体の設計変更、breaker や slot 優先度の仕様変更、AIProviderStrategy 側のエラー分類変更、applySlotModel の書き込み側 spread の変更

## Definition of Done

- [ ] 全 BDD シナリオが自動テストとして実装されパスする
- [ ] 既存テスト全通過 (RemoteAIService.test.ts / RemoteAIServiceSlotLog.test.ts / RemoteAIService-locked.test.ts)
- [ ] `npm run validate` 通過
- [ ] ドキュメント更新済み (派生 promise 破棄の意図はコードコメントに記録、追加ドキュメントは不要)

## 実装記録 (2026-12-03 round3 アーカイブ時)

- 実装コミット: `fbdf8af`。実装は診断サブエージェントから分離した実装サブエージェントが PBI を SSOT として実行し、スコープ検証 (PBI 指定テスト群+type-check+type-check:test:baseline) を全て緑で通過。
- 判定・逸脱: unhandled rejection の Red テストは rejecting breaker で先に実証。pushFailure 署名は (providerResults, slot, effectiveModel, msg, start) の等価形。
- ドキュメント更新: 利用者向けの変更は CHANGELOG.md の [Unreleased] に記録済み。個別仕様書の更新は不要と判断。
- 最終検証: `npm run validate` exit 0 (1,401 ファイル / 19,656 テスト)。全差分の adversarial review で critical / major 指摘ゼロ (minor 3 件は意図済み挙動の文書化)。
