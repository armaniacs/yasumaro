# PBI: content/offscreen の小粒整備

## ユーザーストーリー

保守担当者として、messaging / offscreen / content 領域の検証済み小粒問題 (union メンバの二重列挙・同期を強制されていない 2 つの列語彙・孤立コメント・重複分岐・読みにくい 1 式) を一括で整理したい。なぜなら wire と SQL の意味は凍結されているため、どれも機械的な整理で済む一方、放置するとメンバ整理時や分岐変更時に drift の火種になるから。

## 優先度

- 順位: 13 / round3 全4件 (11-14)
- RICE スコア: 6.0（Reach = 6 / Impact = 1 / Confidence = 1.0 / Effort = 1人日）
- 根拠: 死メンバ・孤立コメント・重複分岐など検証済み小粒 5 件の一括整理。
- 出所: 2026-12-03 yasumaro-refactor 診断 round3 (領域別サブエージェント 4 体と横断 grep による飽和診断)

## BDD受け入れシナリオ

```gherkin
Scenario: SQL 語彙共有後も生成 SQL は同一
  Given FTS JOIN を含む検索クエリがある
  When host 出力と worker 出力を組み立てる
  Then golden テストの SQL が 1 バイトも変わらず 既に qualify 済みの fragment も不変である

Scenario: 自動報告シーケンスの helper 化後も同じ報告
  Given 訪問評価が reportable になる または 遅延再走査で gate が再開する
  When checkVisitConditions が実行される
  Then 報告と probe 記録と 分岐固有のログ・停止呼び出しが変更前と同一の順序で起きる

Scenario: union メンバの重複削除は型に影響しない
  Given OffscreenResponse を消費する transport 群がある
  When OffscreenWriteResponse の二重列挙を削除する
  Then 全消費者の型チェックが通る
```

## 受け入れ基準

- [ ] sqliteMessages.ts の OffscreenResponse から OffscreenWriteResponse の二重列挙が消えている
- [ ] sqliteQueryBuilder.ts の列語彙が 1 定数に集約され 2 つの replace 戦略 (lookbehind 差) が維持されている
- [ ] contentKernel.ts の孤立 doc コメントが削除されている
- [ ] reportValidVisit + markProbeVisitReported のシーケンスが private helper に集約され polling / lateRescan の既存テストが無修正で通る
- [ ] scheduler.ts の win getter が等価で読みやすい実装に書き換わり挙動が同一である (既存テストで pin)
- [ ] npm run validate が通る

## テスト戦略 (t_wadaスタイル)

- E2E: なし (SQL golden と既存単体で担保)
- 統合: queryPlan-split-golden.test.ts (SQL golden)、contentKernel.polling.test.ts / contentKernel.lateRescan.test.ts
- 単体: sqliteQueryBuilder-comprehensive.test.ts (語彙)、sqliteMessages.test.ts (union)、scheduler.test.ts / contentKernel.idleScheduler.test.ts

## 実装アプローチ

Red-Green-Refactor を挙動不変で適用する。SQL 語彙の共有は「pin された golden が緑のまま」を Green の定義とし、変更前に現行出力の pin を確認してから語彙定数を組み立てる。contentKernel の helper 化は呼び出し順序 (ログ から 報告 から probe 記録、reportable 時のみ stopPeriodicCheck) を pin する既存テストを壊さない形で抽出する。

## 見積もり

2SP（Effort 1人日 ≒ 0.5人日/SP 換算）

## 技術的考慮事項

- 依存関係: なし (5 項目は互いに独立、順不同で実施可能)。
- 非機能要件: 挙動不変。wire 形式 (sqliteMessages の型形状・メッセージ契約) と SQL 意味は FROZEN として一切触れない。権限追加なし。CSP 影響なし。storage key 変更なし。

## 変更点の概要

OffscreenResponse union の重複メンバ削除、sqliteQueryBuilder の 2 つの列語彙を 1 定数に集約 (replace 戦略は 2 つのまま)、contentKernel の孤立コメント削除と報告シーケンスの helper 化、IdleScheduler の win getter の可読性整理の 5 件。

## 現状と問題 (file:line 付き)

- `src/messaging/sqliteMessages.ts:364, 368` ― OffscreenResponse union に OffscreenWriteResponse が 2 回列挙されている (:364 と :368)。union collapse で無害だがメンバ整理時に「消したつもりが残る / 残したつもりが消える」drift の罠。OffscreenResponse の消費者は 11 ファイル (本番 4: ChromeOffscreenTransport / InPageOffscreenTransport / offscreenTransport / OffscreenTransportBase、テスト 7)。テスト: `sqliteMessages.test.ts`。単純削除。
- `src/offscreen/sqliteQueryBuilder.ts:265-270 vs 441-445` ― qualifyCondition と ensureFtsQualifiedExtraWhere が同期した 2 つの列語彙 (`created_at|domain|is_starred|gist_synced|is_deleted` + `id IN (`) を持つ。:437-438 のコメントが「The vocabulary matches」と述べるが強制する仕組みがない。共有語彙定数を抽出し、replace 戦略 (qualifyCondition は後方参照 `$&` で前置、ensureFtsQualifiedExtraWhere は `(?<!b\.)` lookbehind + `b.$1`) は 2 つのまま維持する。テスト: `sqliteQueryBuilder-comprehensive.test.ts`、`queryPlan-split-golden.test.ts`。
- `src/content/contentKernel.ts:285-290` ― subscribePauseChanges の doc コメントが 2 連続しており :285 は :286-290 の孤立した重複。単純削除。
- `src/content/contentKernel.ts:368-376 vs 383-392` ― checkVisitConditions が reportable 分岐と遅延再走査分岐の両方で `void this.reportValidVisit()` + `if (this.gating.isE2E) { markProbeVisitReported(this.sender); }` の同一シーケンスを繰り返す。差分はログ行 (:369 は duration と maxScrollPercentage、:386 は rescanCount) と stopPeriodicCheck の有無のみ。private reportAndMarkProbe() を抽出しログと停止は呼び出し側に残す。テスト: `contentKernel.polling.test.ts`、`contentKernel.lateRescan.test.ts`。
- `src/content/scheduler.ts:17-19` ― IdleScheduler の win getter が globalThis cast + nullish fallback + typeof window 再チェックを 1 式に重ねており、どちらかの分岐単体より読みにくい。可読性整理のみで挙動は同一。テスト: `scheduler.test.ts`、`contentKernel.idleScheduler.test.ts`。

## 変更の理由

語彙の同期はコメントの信頼 (「The vocabulary matches」) で保たれており、片側だけの語彙追加が静かに通ってしまう。実害 (FTS 結果のずれ) は golden テストで捕捉されるが、原因特定は高コスト。1 定数への集約は同期漏れを構造的に防ぐ。union の二重列挙と孤立コメントは将来のメンバ整理・ドキュメント読み手への誤情報であり、除去コストは数行。重複分岐の helper 化は、報告シーケンスに 3 つ目の呼び出し箇所が生えたときの取り残しを防ぐ。

## 実装手順

1. sqliteMessages.ts:368 の OffscreenWriteResponse 重複行を削除し、type-check で 11 消費者ファイルを確認する。
2. sqliteQueryBuilder.ts に語彙定数 (例: QUALIFIABLE_COLUMNS のソース文字列) を 1 箇所に定義し、qualifyCondition (:265-270) と ensureFtsQualifiedExtraWhere (:441-445) の正規表現をそこから組み立てる。lookbehind `(?<!b\.)` は ensureFtsQualifiedExtraWhere 側のみに維持する。
3. queryPlan-split-golden.test.ts と sqliteQueryBuilder-comprehensive.test.ts を実行し SQL 出力が同一であることを確認する。
4. contentKernel.ts:285 の孤立 doc コメントを削除する。
5. contentKernel.ts に private reportAndMarkProbe() を新設し (reportValidVisit + isE2E なら markProbeVisitReported)、:368-376 は logInfo から helper から stopPeriodicCheck、:383-392 は logInfo から helper の順序を維持する。
6. scheduler.ts:17-19 の win getter を等価な段階構成 (window 直参照 と globalThis fallback の 2 段) に整理し、scheduler.test.ts / contentKernel.idleScheduler.test.ts で挙動を確認する。
7. npm run validate を通す。

### 落とし穴

- **語彙共有で replace 戦略を変えない**: qualifyCondition は後方参照 `$&` で qualifier を前置、ensureFtsQualifiedExtraWhere は `(?<!b\.)` + `b.$1`。戦略を統合すると golden が壊れ、既に qualify 済み fragment の不変性 (byte-identical 保証) を失う。
- **golden テストで pin**: SQL 出力の同一性は queryPlan-split-golden.test.ts が保証する。語彙定数化の前後で必ず走らせる。
- **reportAndMarkProbe の引数を広げない**: ログの引数 (duration / maxScrollPercentage vs rescanCount) は分岐固有。helper にログを入れず呼び出し側に残すことで、helper がフラグだらけになるのを防ぐ。
- **win getter の fallback 順序**: content script 環境で window が undefined になるケース (単体テスト) を scheduler.test.ts がカバーする。書き換え後も同一の解決結果になることをテストで確認する。
- **sqliteMessages は wire 契約**: 型名とメッセージ形状は変更せず、union 内の重複列挙の除去のみに留める。

### 範囲

- 含める: 上記 5 項目。wire 形式・SQL 意味を凍結したままの機械的整理。
- 含めない: OffscreenResponse のメンバ追加・削除 (重複列挙の除去以外)、SQL の生成結果やパラメータ順の変更、checkVisitConditions の gate 条件・E2E probe 仕様の変更、IdleScheduler のスケジューリング仕様の変更。

## Definition of Done

- [ ] 全 BDD シナリオが自動テストとして実装されパスする
- [ ] 既存テスト全通過 (sqliteMessages / sqliteQueryBuilder / queryPlan golden / contentKernel / scheduler 系)
- [ ] npm run validate 通過
- [ ] 現状と問題の 5 項目が全て解消
- [ ] 挙動不変の確認 (SQL golden が無修正で通る、polling / lateRescan / idleScheduler テストが無修正で通る)
- [ ] ドキュメント更新の要否を確認

## 実装記録 (2026-12-03 round3 アーカイブ時)

- 実装コミット: `44ccc8f`。実装は診断サブエージェントから分離した実装サブエージェントが PBI を SSOT として実行し、スコープ検証 (PBI 指定テスト群+type-check+type-check:test:baseline) を全て緑で通過。
- 判定・逸脱: OffscreenResponse 消費者 11 ファイルは type-check で確認 (union collapse は type-level no-op)。FTS 語彙は共有定数化し regex 本体は統合しない。
- ドキュメント更新: 利用者向けの変更は CHANGELOG.md の [Unreleased] に記録済み。個別仕様書の更新は不要と判断。
- 最終検証: `npm run validate` exit 0 (1,401 ファイル / 19,656 テスト)。全差分の adversarial review で critical / major 指摘ゼロ (minor 3 件は意図済み挙動の文書化)。
