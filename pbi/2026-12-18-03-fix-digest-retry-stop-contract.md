# PBI: 週次ダイジェストの再試行停止契約 (上限判定の前段化と download 失敗の計上)

## ユーザーストーリー
yasumaro の保守担当者として、自動再試行の上限に達した期間では 5 分 tick が高コスト処理を一切走らせずに止まるようになってほしい、なぜなら現行の上限判定は 1 万行クエリと全件 join の後ろにあり、しかも `downloadMarkdown` 失敗とマーカー書込失敗がカウンタに数えられないため、諦めた状態でも期間が変わるまで毎 tick 全件処理と AI 再送が続くから。

## 優先度
- RICE スコア: 6.40 (Reach 8 x Impact 3 x Confidence 0.8 / Effort 3)
  - Reach 8: 週次ダイジェストは 5 分 tick と週次 alarm の両方から常時呼ばれる
  - Impact 3: 上限到達後の無駄な全件処理・storage 書込・従量課金 AI の無期限再送を止める
  - Confidence 0.8: 処理順・加算箇所・停止条件はいずれも実コードで確認済み。give-up の伝達方法だけが設計判断 (本 PBI はバッチ側の事前検査で止め、wire 契約は変えない)
  - Effort 3: codec 集約 + 上限判定の移動 + 記録関数の集約 + バッチ事前検査 + limit 統一 + テスト
- 実行順 NN03。依存なし (NN06 が同ファイルのコメントのみを先に触る)
- 出所: [2026-12-18-00-backlog-holistic-review.md](2026-12-18-00-backlog-holistic-review.md) テーマ3

## 背景 (2026-12-18 調査)
- 上限定数: `src/background/reviewSummaryGenerator.ts:64` `REVIEW_SUMMARY_MAX_AI_ATTEMPTS = 3`
- 処理順: `reviewSummaryGenerator.ts:411` `sqliteClient.query({ dateFrom, dateTo, limit: 10000 })` → `:427-430` 全 summary を `join('\n\n')` → `:438-444` で上限判定 → `:445` AI 呼び出し。つまり上限に達していても毎回 1 万行クエリと巨大 join が走る
- 加算: `reviewSummaryGenerator.ts:455-456` AI 応答失敗時のみ `repo.set(period.retryKey, "<periodKey>:<n>")`
- 加算されない失敗: `:478` `downloadMarkdown` 失敗 → `:498` `return { generated: false, reason: 'download-failed' }` (カウンタは増えない)。`:484-496` のマーカー書込失敗も同様。この経路は従量課金 AI が 5 分間隔で無期限に呼ばれうる
- codec: `:349-361` `readAiAttempts(raw, periodKey)` が `"<periodKey>:<attempts>"` を `lastIndexOf(':')` で解釈。書き込みは `:456` の手書きテンプレート、クリアは `:488-490` の `repo.set(period.retryKey, '')`。読み 1 + 書き 2 の 3 箇所に別表記が散っている
- バッチ: `src/background/scheduling/digestBatchAlarm.ts`
  - `:152-160` 設定・同意ゲート
  - `:176-179` 完了マーカーだけを事前検査 (checkpoint を捨てて return)
  - `:187-191` 毎 tick 1 万行クエリ (limit は `MAX_QUERY_ROWS` を import。`:57`)
  - `:205-209` 全件 filter/sort/map
  - `:220-248` `publishDigest` は `deps.reviewSummaryGenerator.generateWeeklySummary(now)` を呼び、`.generated` だけを見る (`:247`)。畳んだ digest 引数は本番では使われない (この「畳むが消費しない」状態は `src/background/scheduling/digestBatchJob.ts:1-31` のコメントで既知の先送りとして明記されている。今回の対象はその先送りではなく停止契約)
  - `:260` 前後 `staticSchedule: { periodInMinutes: 5 }`
- 進捗永続: `digestBatchJob.ts:99-106` が毎 tick `nextIndex` まで再 fold、`:139-141` が publish 失敗で checkpoint 保持、`:148` が processedIds 全件を保存
- ログ: `src/utils/logger/storageAdapter.ts:36-44` は append のたびに chrome.storage.local の 500 件配列を read → push → prune → write する。上限到達の WARN (`reviewSummaryGenerator.ts:439-442`) が毎 tick 出るため、storage 書込と診断ログの押し出しが毎 tick 発生する
- 上限の出所の不一致: generator は `:411` で `limit: 10000` のリテラル、batch は `MAX_QUERY_ROWS` (`src/utils/computeLimits.ts:136` で `QUERY_CAPS.plain` を参照)。同じ週を読む 2 経路で上限の出所が違う
- 既存の防御: `readAiAttempts` は破損値を 0 に落とす fail-safe。バッチの事前検査は「checkpoint を捨てて return」という形が既にある (`:176-179`)。期間別 Mutex (`:370-371`) が読み書きを直列化している

## ビジネス価値
- 上限到達後、期間が変わるまでの毎 tick の「1 万行クエリ + 全件 join + 全件再 fold + 約 1 万 id の checkpoint 書込 + WARN ログ 1 件」が消える
- `download-failed` 経路に上限が付き、従量課金 AI の無期限 5 分間隔再送が止まる
- 失敗カウンタの表現が 1 つの codec に集約され、読み書きの食い違いで上限が効かなくなる事故を防げる
- 測定方法: 上限到達済みの settings で generator を自動実行し `sqliteClient.query` が 0 回であること、download 失敗 1 回で retry キーが 1 進むこと、バッチ tick が query もログも追加しないこと、`npm run validate` 緑

## BDD受け入れシナリオ

```gherkin
Scenario: 上限到達後はクエリが走らない
  Given 対象期間の retry キーが "<periodKey>:3" で REVIEW_SUMMARY_MAX_AI_ATTEMPTS に達している
  And 自動実行 (manual なし) である
  When 週次サマリ生成を呼ぶ
  Then 結果は { generated: false, reason: "ai-failed" } である
  And sqliteClient.query は 1 回も呼ばれない
  And AI 呼び出しも download も走らない

Scenario: download 失敗が上限に数えられる
  Given 対象期間の retry キーが "<periodKey>:2" である
  And AI 呼び出しは成功する
  And downloadMarkdown が失敗する
  When 週次サマリ生成を自動実行する
  Then 結果は reason: "download-failed" である
  And retry キーは "<periodKey>:3" になる
  And 次の自動実行はクエリの前に止まる

Scenario: バッチ tick が上限到達で止まる
  Given 完了マーカーはまだ書かれていない
  And 対象週の retry キーが "<periodKey>:3" である
  When runReviewDigestBatch の tick を実行する
  Then sqliteClient.query は呼ばれない
  And generateWeeklySummary は呼ばれない
  And checkpoint は削除される
  And 同じ期間の次の tick はログを追加しない

Scenario: 手動実行は上限到達後も試行でき、予算を消費しない
  Given 対象期間の retry キーが "<periodKey>:3" である
  When generator.generateWeeklySummary(date, { manual: true }) を呼ぶ
  Then AI 呼び出しは 1 回走る
  And retry キーは書き換わらない

Scenario: 期間が変われば再び試行できる
  Given retry キーが前週の "<oldPeriodKey>:3" である
  When 新しい週の自動実行を行う
  Then 上限判定は 0 回として扱われ、クエリと AI 呼び出しが走る
```

## 受け入れ基準
- [ ] 自動実行の上限判定が `already-generated` 判定の直後、`sqliteClient.query` より前に移動している (`reviewSummaryGenerator.ts:400-411` の範囲)。上限到達済みならクエリ・join・AI・download のいずれも走らない
- [ ] `download-failed` とマーカー書込失敗も同じ自動失敗カウンタに加算され、加算処理が 1 つの記録関数に集約されている (AI 失敗・download 失敗・マーカー書込失敗の 3 経路が同じ関数を通る)
- [ ] カウンタの読み書きが純粋な parse/serialize 関数を共有している (書き込みの手書きテンプレートと読み取りの `lastIndexOf(':')` が別実装のまま残っていない)。破損値・別期間・非整数・負値は従来どおり 0 として扱う
- [ ] バッチ tick が完了マーカー事前検査の直後・クエリの前に上限到達を検査し、到達済みなら checkpoint を捨てて return する。同一期間でログを追加するのは 1 tick だけ (毎 tick の storage 書込を再発させない)
- [ ] generator の `limit: 10000` が `MAX_QUERY_ROWS` 参照になり、バッチと同じ出所であることがコメントで明示されている
- [ ] `src/messaging/types.ts:332-340` の `ReviewSummaryResultReason` が変更されていない (新しい reason の追加も `generated` の三値化もなし)。dashboard の `REASON_MESSAGES` は既存のまま網羅性を保つ
- [ ] 手動実行は上限到達後も AI 呼び出しを試行でき、カウンタを読むだけで書かない (既存挙動の維持)
- [ ] `npm run validate` 緑

## テスト戦略 (t_wadaスタイル)

### E2Eテスト
- なし (wire 契約と UI 文言は不変。dashboard の手動ボタン経路は既存 handler テストで担保済み)

### 統合テスト
- `src/background/__tests__/digestBatchAlarm.test.ts` に追加: 上限到達済みの週で tick が query も generator も呼ばず、checkpoint を削除して return する。2 回目の tick でログ件数が増えない
- `src/background/__tests__/digestBatchAlarm.test.ts` の既存ケース (設定・同意ゲート、完了マーカー、publish 委譲、run token) が無変更で緑
- `src/background/__tests__/digestBatchJob.test.ts` は無変更で緑 (job 本体の chunk/resume 契約は触らない)

### 単体テスト
- `src/background/__tests__/reviewSummaryGenerator-extra.test.ts` の `AI-failure retry cap (PBI 2026-12-09-03)` ブロックを拡張:
  - 「stops resending after 3 automatic attempts」に `queryMock` が呼ばれない assertion を追加 (現状は AI と download だけを検査)
  - download 失敗が 1 回の自動失敗として加算される (retry キーが `"<periodKey>:3"` になり、次回はクエリ前に止まる)
  - マーカー書込失敗でも加算される
  - 手動実行は加算しない (`retryValue` が変わらない)
- codec の表駆動テスト: `undefined` / `''` / `'abc'` / 区切りなし / 別期間 / `"<key>:x"` / `"<key>:1.5"` / `"<key>:-1"` / `"<key>:2:3"` / 正常値の往復 (serialize → parse で同値)
- generator の query 引数が `limit: MAX_QUERY_ROWS` であることを 1 本で固定 (リテラル再導入の検知)

## 実装アプローチ
- **Outside-In**: 「上限到達済みで query が呼ばれない」統合テストを Red にしてから、判定の移動とバッチ事前検査を実装して Green にする
- **codec の共有**: `readAiAttempts` を export し、`formatAiAttempts(periodKey, attempts)` と `hasExhaustedAiRetryBudget(raw, periodKey)` を同じモジュールに置く。generator とバッチの両方がこの 1 組を使う (新しい抽象型やクラスは作らない)
- **記録の一本化**: `createReviewSummaryGenerator` の内側に `recordAutomaticFailure(reasonLabel)` を置き、AI 失敗・download 失敗・マーカー書込失敗の 3 経路から呼ぶ。`manual` のときは書かずにログだけ残す
- **マーカー書込失敗**: 既存どおり例外を投げる挙動を保ち、投げる前に加算する (throw を握りつぶして成功扱いにしない)
- **バッチ事前検査**: 完了マーカー検査の後、`period` を組み立てた後、`deps.sqliteClient.query` の前に `hasExhaustedAiRetryBudget(settings[StorageKeys.REVIEW_SUMMARY_AI_RETRY_WEEK], period.storageKey)` を置き、真なら `await store.clearCheckpoint()` して return する。ログは module レベルの「最後に記録した期間キー」で 1 期間 1 回に抑える (storage へ書かない。SW 再起動で 1 回だけ余分に出るのは許容)
- **limit 統一**: `limit: MAX_QUERY_ROWS` にし、「バッチと同じ wire clamp を参照している」旨をコメントで固定する
- 完了マーカーと設定・同意ゲートの順序は変えない (無効化中に checkpoint を捨てない)

## 見積もり
3 ストーリーポイント (要チームでの見積もり)

## 技術的考慮事項
- 依存関係: なし。NN04 (結果契約) とは独立。本 PBI は wire の reason を増やさず、`generated` も三値化しない
- 挙動変更: 上限到達済みかつ対象期間の行が 0 件のとき、返る reason が `no-history` から `ai-failed` になる。カウンタが尽きている時点で過去に行が存在したはずなので許容するが、既存テストに順序前提がないか確認する
- 非機能要件: 権限・CSP・外部通信の追加なし。privacy 契約 (local_only) は不変。AI 呼び出し回数は減る方向にのみ動く
- 性能: 上限到達後のティックあたりのコストが「1 万行クエリ 2 回 + 全件 fold + 約 1 万 id 書込 + 500 件ログ配列の read/write」から「設定 read 1 回」に落ちる
- 永続化: retry キーの値の形は変えない (`"<periodKey>:<n>"`)。既存プロファイルの保存値がそのまま読める
- 冪等性: 期間別 Mutex が generator の読み書きを直列化し、バッチの事前検査は読むだけ。停止しても完了マーカーは書かないため、手動実行と翌週の流れは塞がらない
- 対象外: 畳んだ digest を AI fold として消費する先送り (`digestBatchJob.ts:1-31`) は本 PBI の範囲外

## 実装者向け注記

### 現状コードの確認
(着手前に必ず実行すること。行番号は 2026-12-18 時点)
```bash
sed -n '60,66p' src/background/reviewSummaryGenerator.ts                  # 上限定数
sed -n '349,361p' src/background/reviewSummaryGenerator.ts                # codec (readAiAttempts)
sed -n '400,412p' src/background/reviewSummaryGenerator.ts                # already-generated と query の間
sed -n '426,470p' src/background/reviewSummaryGenerator.ts                # join と上限判定と AI 呼び出し
sed -n '471,500p' src/background/reviewSummaryGenerator.ts                # download 失敗・マーカー書込・クリア
sed -n '150,195p' src/background/scheduling/digestBatchAlarm.ts           # ゲート・マーカー事前検査・query
sed -n '220,250p' src/background/scheduling/digestBatchAlarm.ts           # publishDigest と .generated
sed -n '255,263p' src/background/scheduling/alarmRegistry.ts              # 5 分 tick の登録
sed -n '30,48p' src/utils/logger/storageAdapter.ts                        # 500 件配列の read/write
sed -n '130,140p' src/utils/computeLimits.ts                              # MAX_QUERY_ROWS の出所
sed -n '328,344p' src/messaging/types.ts                                  # 変更しない reason union
sed -n '683,770p' src/background/__tests__/reviewSummaryGenerator-extra.test.ts   # 既存の上限テスト
sed -n '140,200p' src/background/__tests__/digestBatchAlarm.test.ts       # バッチ tick の harness
grep -n "REVIEW_SUMMARY_MAX_AI_ATTEMPTS\|readAiAttempts" src/background/reviewSummaryGenerator.ts
grep -rn "REVIEW_SUMMARY_AI_RETRY_WEEK" src --include=*.ts                # キーの読み書き全数
grep -rn "limit: 10000" src/background --include=*.ts                     # リテラル残存の確認
```

### 実装手順
1. 上限テストを Red にする: 上限到達済み + 自動実行で `queryMock` が呼ばれない assertion を追加 (現状は落ちる)
2. codec を 1 組にまとめ、generator の読み 1 + 書き 2 をすべてそこへ通す
3. 上限判定を `already-generated` の直後へ移し、`if (summaries)` 内の重複判定を削除する
4. `recordAutomaticFailure` を作り、AI 失敗・download 失敗・マーカー書込失敗の 3 経路を接続する
5. バッチ tick の事前検査を追加し、`digestBatchAlarm.test.ts` に「query 0 回・checkpoint 削除・2 tick 目はログ増なし」を足す
6. `limit: 10000` を `MAX_QUERY_ROWS` に置換し、コメントでバッチとの同一出所を書く
7. `npm run validate` を緑にする

### 落とし穴
- **上限到達後も手動実行は試行できること**: dashboard の手動ボタンは `GENERATE_REVIEW_SUMMARY` から `manual: true` で generator に入り、バッチ tick を通らない。manual は予算を消費せず、かつ止められない、という両方の性質を壊さない (上限判定は `!runOptions.manual` の下だけ、加算も manual では書かない)。バッチ事前検査で manual 経路まで塞がないこと
- **バッチ事前検査を設定・同意ゲートより前に置かない**: 無効化中や同意撤回中に checkpoint を捨てると、再開時の進捗が消える。`:152-153` の return より後、完了マーカー検査 (`:176-179`) の後に置く
- **事前検査でログを毎 tick 出さない**: `storageAdapter.ts:36-44` は 1 件の append で 500 件配列全体を read/write する。ここで毎 tick ログを出すと、この PBI が消そうとしている storage 書込を別経路で復活させる
- **マーカー書込失敗で例外を握りつぶさない**: 加算してから throw する。成功扱いにすると「生成済みなのにマーカーが無い」状態が静かに残る
- **reason を増やさない**: `ReviewSummaryResultReason` は NN04 の担当。本 PBI では `ai-failed` と `download-failed` の既存語彙だけで表現する
- **逆に、停止判定をバッチ側だけに閉じない**: 週次 alarm は generator を直接呼ぶため、generator 側の前段判定が無いと 1 回はクエリが走る。両方に必要
- **カウンタのクリアを忘れない**: 成功時は従来どおり `''` を書く。共有 codec 化しても「`''` は試行 0 回」の意味をテストで固定する

## Definition of Done
- [ ] 全 BDD シナリオが自動テストとして実装されパスする
- [ ] カバレッジ: 既存カバレッジを維持 (低下時は PR で説明)
- [ ] コードレビュー完了
- [ ] リファクタリング完了 (グリーン後)
- [ ] ドキュメント更新: CHANGELOG [Unreleased]、`reviewSummaryGenerator.ts` と `digestBatchAlarm.ts` のモジュールコメントに停止契約を追記。check-docs-chars 緑
- [ ] `npm run validate` 緑
