# PBI: dashboard パネルの内部整理

## ユーザーストーリー

保守担当者として、sqliteHistoryModel の状態遷移を reducer 一本化し、researchSessionsPanel が重複実装している削除ポリシーを共有化したい。なぜなら finally での state 直代入は「reducer が唯一の状態所有者」という規約を破り、削除ポリシーの重複は片側だけの修正でポリシーが劣化する構造的な罠になるから。

## 優先度

- 順位: 12 / round3 全4件 (11-14)
- RICE スコア: 6.3（Reach = 7 / Impact = 2 / Confidence = 0.9 / Effort = 2人日）
- 根拠: sqliteHistoryModel の状態遷移を reducer 一本化し、researchSessionsPanel が重複実装している削除ポリシーを共有化 (ポリシー劣化の構造的防止)。
- 出所: 2026-12-03 yasumaro-refactor 診断 round3 (領域別サブエージェント 4 体と横断 grep による飽和診断)

## BDD受け入れシナリオ

```gherkin
Scenario: 状態遷移の reducer 一本化後も表示は同一
  Given 履歴パネルで検索中に fetch が完了する
  When finally 処理が走る
  Then loading 解除が historyStateReducer 経由で行われ UI 表示は変更前と同一である

Scenario: bulk delete の契約は共有化後も同一
  Given research セッションで 3 件を選択して一括削除する
  When 2 件目の deleteLog が失敗する
  Then 1 件のみ削除済みで処理を停止し 失敗通知の文言と再取得は変更前と同一である

Scenario: 死んだ別名の削除は影響ゼロ
  Given createSqliteHistoryModel の呼び出し元が存在する
  When createHistoryModel 別名を削除する
  Then 型チェック・テスト・エントリポイントのどこも壊れない
```

## 受け入れ基準

- [ ] fetchData の finally が dispatch (loadSettled 相当アクション) になり sqliteHistoryModel.ts 内の state への直接代入が消えている
- [ ] notifyPending と notify が共有 notifySet helper に集約され listener 例外時の logError seam を維持している
- [ ] searchQuery 条件の fetch 分岐が 1 箇所の builder に集約されている (3 箇所から 1 箇所へ)
- [ ] checkFallbackStatus の catch が logError seam を通る (ログ追加のみで UI 出力は不変)
- [ ] createHistoryModel 別名が削除されている (削除前に全呼び出し元の再確認済み)
- [ ] 削除ポリシー (deleteLog と best-effort removeSavedUrl と先行失敗停止とカウント) が共有コア 1 箇所になり sqliteHistoryModel と researchSessionsPanel の双方から使われる
- [ ] npm run validate が通る

## テスト戦略 (t_wadaスタイル)

- E2E: なし (UI 表示の pin で十分)
- 統合: sqliteHistoryPanel.navigate.test.ts / sqliteHistoryPanel-sort.test.ts (分岐統合後の遷移)、researchSessionsPanel.lifecycle.test.ts:440 の bulk delete describe
- 単体: historyStateReducer の loadSettled、notifySet の listener 例外、formatShortTime の pin

## 実装アプローチ

Red-Green-Refactor を挙動不変で適用する。loadSettled は先に reducer の単体テストを書き (Red)、dispatch への置換で緑にする。notifySet / fetch builder / 削除ポリシー共有は既存テストを pin として参照切り替えのみ行う (Green は「既存テストが無修正で通る」)。削除ポリシーの共有化は panel 側のエラー無視 (:412) をモデル側の logError 仕様に寄せるが、これはログ seam の追加のみでユーザー可視出力は不変。

## 見積もり

4SP（Effort 2人日 ≒ 0.5人日/SP 換算）

## 技術的考慮事項

- 依存関係: sqliteHistoryModel 内の整理 (reducer / notify / builder) を先に完了させてから削除ポリシーの共有化に着手する (deleteSingleEntry の契約確定が前提)。
- 非機能要件: 挙動不変 (UI 表示・通知文言は不変、追加されるのはログ seam のみ)。権限追加なし。CSP 影響なし。storage key 変更なし。

## 変更点の概要

sqliteHistoryModel.ts の 5 か所 (finally 直代入、notify 二重化、fetch 分岐 3 重複、bare catch、死んだ別名) を整理し、researchSessionsPanel.ts の bulk delete が手写ししている削除ポリシーを sqliteHistoryModel.deleteSingleEntry 相当の共有コアに統合する。加えてレコード時刻表示の書式を localeUtils の共有 seam に寄せる。

## 現状と問題 (file:line 付き)

- `src/dashboard/panels/asyncData/sqliteHistoryModel.ts:847-852` ― fetchData の finally が `state = { ...state, loading: false }` (:849) を reducer 経由外で直接代入する。他の全遷移は dispatch (:784-786) から historyStateReducer を通る。loadSettled 相当のアクションを追加し reducer を唯一の状態所有者にする。テスト: `sqliteHistoryModel.test.ts`、`sqliteHistoryPanel-generation.test.ts`。
- `src/dashboard/panels/asyncData/sqliteHistoryModel.ts:737-745 vs 772-782` ― notifyPending と notify が snapshot 反復 + try-catch + logError の notify ループをほぼ逐語重複させる。差分は pendingListeners をスナップショット `[...pendingListeners]` で回すか live Set を直走査するかとログ文言のみ。
- `src/dashboard/panels/asyncData/sqliteHistoryModel.ts:862-866, 918-920, 1239-1243` ― `state.searchQuery.trim()` で検索 fetch と dateRange fetch を分岐する形が 3 箇所。reloadCurrent (:862-866) と changeSort (:1239-1243) は完全な if/else、activateWithDomain (:918-920) は search 側のみ (かつ `searchQuery.trim()` を渡す点が微妙に異なる)。current-condition fetch builder を抽出する。テスト: `sqliteHistoryPanel-sort.test.ts`、`sqliteHistoryPanel.navigate.test.ts`。
- `src/dashboard/panels/asyncData/sqliteHistoryModel.ts:876-878` ― checkFallbackStatus が bare `catch { // Ignore }` で全エラーを握りつぶす。logError seam がなく同ファイルの規約 (:370, :742, :1045 がいずれも logError) と不整合。logError 追加で挙動不変 (UI 出力なし)。`sqliteHistoryModel.navigate.test.ts:26` が checkFallbackStatus を隠蔽メンバとして pin。
- `src/dashboard/panels/asyncData/sqliteHistoryModel.ts:1338-1339` ― `export const createHistoryModel = createSqliteHistoryModel` は死んだ別名。リポジトリ全体 grep で定義 1 件のみ (src・testDir・entrypoints のどこにも呼び出し元なし、検証済み)。削除前に testDir/ を含めて再確認する。
- `src/dashboard/panels/asyncData/researchSessionsPanel.ts:391-429` ― bulk-delete ループが sqliteHistoryModel.deleteSingleEntry (:1034-1049、deleteLog から best-effort removeSavedUrl、先行失敗でエラー文字列返却) のポリシーを 1 行ずつ再実装し、コメント :391-393 が「same as sqliteHistoryModel」と自認する。:412 は legacy クリーンアップのエラーを無視する一方モデル側は :1045 で logError する。共有コア (dashboardSqliteService の隣に例えば dashboardDeletePolicy.ts) に抽出する。テスト: `researchSessionsPanel.lifecycle.test.ts:440` (bulk delete describe)。
- `src/dashboard/panels/asyncData/researchSessionsPanel.ts:91 vs connectionTests.ts:510` ― レコード時刻の書式が `toLocaleTimeString(undefined, ...)` と `toLocaleTimeString('ja-JP', ...)` の 2 慣行。時刻のみ表示の共有 seam が localeUtils にない (formatMediumDateTime は date+time で等価ではない)。:91 の出力はバイト等価のまま localeUtils 側に seam を新設して置換する。

## 変更の理由

状態遷移の出口が 2 種類あると、reducer に変更を加えたとき finally 側の直代入が取り残され loading 状態が壊れる。notify ループの重複は「listener 例外を握りつぶさない」規約の適用漏れを生む。削除ポリシーの重複は、片側だけの修正 (例えば removeSavedUrl の失敗扱いの変更) でもう片方が古いポリシーのまま走り続ける構造的劣化を招く。いずれも同じ理由 (ポリシー変更) で同時に変わるべき関係であり共通化は過度な抽象化ではない。

## 実装手順

1. historyStateReducer に loadSettled (loading: false) アクションを追加し単体テストで pin する。
2. fetchData の finally (:847-852) を dispatch に置換する。`guard.isCurrent(generation)` チェックは維持する。
3. notifySet(listeners, label) helper を抽出し notifyPending / notify を置換する。走査意味 (スナップショットか live か) を 1 方針に決めて pin テストを書く。
4. fetchByCurrentCondition builder を抽出する (search 優先・dateRange フォールバック)。activateWithDomain は search 側のみの呼び出し形に対応させる。
5. checkFallbackStatus の catch に logError (ErrorCode.INTERNAL_ERROR、'sqliteHistoryModel') を追加する。
6. createHistoryModel 別名を削除する (事前に src・testDir・entrypoints を含む grep で呼び出しゼロを再確認)。
7. 削除ポリシーの共有コアを新設する (dashboardSqliteService 隣接モジュール)。deleteSingleEntry 相当 (deleteLog から best-effort removeSavedUrl、失敗は logError、エラー文字列か null を返却) を 1 箇所に置き sqliteHistoryModel と researchSessionsPanel のループを置換する。panel 側 :412 の無視はモデル側の logError 仕様に寄せる (通知 UI の出力は不変)。
8. researchSessionsPanel.ts:91 を localeUtils の新設 formatShortTime (時刻のみ、現行式とバイト等価) に置換し pin テストを足す。
9. npm run validate を通す。

### 落とし穴

- **bulk delete の契約を pin する**: first-failure-stops と deletedCount 返却 (失敗通知の {n: deletedCount}) は researchSessionsPanel.lifecycle.test.ts:440 の describe が pin する。共有コア化で成功件数の数え方が変わると通知文言が変わる。
- **:412 のエラー無視の寄せ先**: モデル側は logError する仕様。panel 側も logError を通すが notices / 通知 UI の出力は変えない (表示は deletedCount のみ)。
- **notify の走査意味**: notifyPending はスナップショット、notify は live Set 直走査。統合時にどちらを正とするか決めないと listener 内で subscribe / unsubscribe するケースの挙動が変わる。pin テストで固定する。
- **loadSettled でも generation ガードを残す**: finally の `guard.isCurrent(generation)` は reducer 化しても維持する (古い generation の完了で loading を落とさないため)。
- **formatShortTime は時刻のみ**: formatMediumDateTime は date + time で :91 の表示と等価ではない。置換前に :91 の出力 (時刻のみ・既定ロケール) を pin する。

### 範囲

- 含める: sqliteHistoryModel の 5 項目と researchSessionsPanel の 2 項目 (削除ポリシー共有化・時刻 seam)。
- 含めない: reducer の状態構造変更、deleteLog / removeSavedUrl の API 変更、:91 と connectionTests.ts:510 の 'ja-JP' 慣行の統合 (表示が変わるため別判断)、sort 永続化仕様の変更、pending 領域の設計変更。

## Definition of Done

- [ ] 全 BDD シナリオが自動テストとして実装されパスする
- [ ] 既存テスト全通過 (sqliteHistoryModel / sqliteHistoryPanel / researchSessionsPanel 系)
- [ ] npm run validate 通過
- [ ] 現状と問題の 7 項目が全て解消 (state 直代入ゼロ、notify 重複ゼロ、分岐 3 重複ゼロ、別名削除)
- [ ] 挙動不変の確認 (通知文言・UI 表示・失敗通知カウントの pin テストが無修正で通る)
- [ ] ドキュメント更新の要否を確認

## 実装記録 (2026-12-03 round3 アーカイブ時)

- 実装コミット: `d7bc7b3`。実装は診断サブエージェントから分離した実装サブエージェントが PBI を SSOT として実行し、スコープ検証 (PBI 指定テスト群+type-check+type-check:test:baseline) を全て緑で通過。
- 判定・逸脱: formatShortTime を新設 (時刻のみ、元式バイト等価)。ja-JP の統一は PBI のとおり範囲外。
- ドキュメント更新: 利用者向けの変更は CHANGELOG.md の [Unreleased] に記録済み。個別仕様書の更新は不要と判断。
- 最終検証: `npm run validate` exit 0 (1,401 ファイル / 19,656 テスト)。全差分の adversarial review で critical / major 指摘ゼロ (minor 3 件は意図済み挙動の文書化)。
