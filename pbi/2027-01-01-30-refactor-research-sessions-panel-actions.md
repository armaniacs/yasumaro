# PBI: researchSessionsPanel の削除・コレクション保存を actions へ分離する

## 優先度
- 順位: 9 / 9
- RICE: 0.50 (Reach=2 / Impact=0.5 / Confidence=1.0 / Effort=2)
- 根拠: 削除・コレクション保存の責務分離。影響は限定的
- 依存: なし
- 出所: round7・拡張性観点

## ユーザーストーリー
保守担当者として、調査セッションパネルの選択・削除・コレクション保存の処理を View から分けたい。なぜなら、saved collections panel と同じ操作を持つのに 461 行のファクトリへロジックが残り、次のアクション追加時にさらに肥大化するから。

## 背景
`src/dashboard/panels/asyncData/researchSessionsPanel.ts:253` のファクトリが 713 行中 461 行を占め、`:302-418` に削除詳細/確認削除、`:420-468` にセッション→コレクション保存を保持する。I/O 自体は `dashboardDeletePolicy` / `sessionToCollection` / `fetchPeriodRows` の共有シームを使うが、View と actions が分離されていない。直近の round6 PBI 2027-01-01-19 で `savedCollectionsPanelActions.ts` が確立した View/Actions 境界のパターンに未追従。

## BDD受け入れシナリオ

```gherkin
Scenario: 選択行の削除確認・実行・失敗表示が従来どおり
  Given 調査セッションの行を選択している
  When 削除アクションを実行する
  Then 削除詳細の確認表示が従来どおり出る
  And 確認後に dashboardDeletePolicy 経由で削除される
  And 失敗時は従来どおりエラー表示が出る

Scenario: セッションをコレクションへ保存できる
  Given 調査セッションが存在する
  When セッションをコレクションへ保存する
  Then sessionToCollection の入出力が従来どおりである
  And 通知が従来どおり表示される

Scenario: 選択なしではアクションは no-op
  Given 行を 1 つも選択していない
  When 削除または保存のアクションを実行する
  Then 削除も保存も呼ばれない

Scenario: 既存 DOM と i18n 文言は不変
  Given panel を開く
  When 描画する
  Then DOM id とテキストは従来どおりである
  And data-i18n の文言も変わらない
```

## 受け入れ基準
- [ ] 選択状態・削除・コレクション保存のロジックを `researchSessionsPanelActions.ts` 等の非 View モジュールへ抽出する
- [ ] View ファクトリは DOM 生成・イベント接続・描画・i18n 文言の組み立てに集中し、既存の DOM id・テキスト・確認フロー・削除ポリシー呼び出し順を変えない
- [ ] 抽出した actions のテストを追加し、既存の researchSessionsPanel テストを緑に保つ（Call sequence / エラー表示の parity を含む）
- [ ] 他の panel の動作や共有シームに変更を加えない
- [ ] `npm run validate` / `npm run build` が緑

## テスト戦略
- actions の単体テスト（選択状態・削除・保存・no-op 分岐）
- 既存 researchSessionsPanel テストの parity（クリックと保存の call sequence、エラー表示）

## 見積もり
2 SP / 影響度 小 / 難易度 低

## Definition of Done
- [ ] 実装・テスト完了
- [ ] parity: before/after のクリックと保存シーケンスが同一
- [ ] 負の証明: actions の分岐を変えるとテストが落ちる
- [ ] `npm run validate` / `npm run build` 緑
- [ ] CHANGELOG 更新（必要時）
- [ ] PBI をアーカイブし INDEX 更新
