# PBI: savedCollectionsPanel の View/Actions 境界を整理する

## 優先度
- 順位: 19
- テーマ: B1 コレクション UI
- 依存: なし (Wave1)

## ユーザーストーリー
利用者として、保存済みコレクション一覧が正しい要約で一度だけ描画され、確認前に保存内容が書き換わらないようにしてほしい。なぜなら、現在は View が repository/SQLite を直接呼び、二重描画と v2 要約欠落が起きているから。

## 背景
`savedCollectionsPanelView.ts` が repository/SQLite を直接 import し、`savedCollectionsPanel.ts` も保存処理を上書きしている。load 時は view と panel の両方が render し、行要約は v1 `describeCollectionQuery` のままで v2 clauses を落とす。

## BDD受け入れシナリオ

```gherkin
Scenario: 一覧ロードで描画は 1 回
  Given 保存済みコレクションが複数ある
  When panel を開く
  Then render は 1 回だけ呼ばれる

Scenario: v2 コレクションの要約が表示される
  Given clauses と ids を持つ v2 コレクションがある
  When 一覧を描画する
  Then 行要約に v2 の条件が表示される

Scenario: View は I/O を持たない
  Given savedCollectionsPanelView.ts を検査する
  When repository または SQLite service の import を探す
  Then 0 件である

Scenario: 保存経路は 1 本
  Given コレクションを保存する
  When panel から保存操作を行う
  Then repository への保存は 1 回だけ呼ばれる
```

## 受け入れ基準
- [x] `savedCollectionsPanelActions.ts` を新設し、repository/SQLite 操作を View から分離する
- [x] 保存処理の二重 owner を解消し、保存・複製・削除・preview count の挙動を維持する
- [x] 二重描画を解消し、load は 1 回の render 通知にする
- [x] 行要約を `describeCollectionQueryV2` に統一し、`CONDITION_LABELS` を共有する
- [x] `formatTimestamp` を `utils/pendingRowRenderer` から直接 import し、未使用 `container` 引数を削除する
- [x] characterization test と回帰テストを追加する

## テスト戦略
- render 回数、保存経路 1 回、v2 要約表示、View の依存検査
- 既存 savedCollections テストと panel テスト

## 見積もり
3 SP

## Definition of Done
- [x] 実装・テスト完了
- [ ] `npm run validate` / `npm run build` 緑
- [ ] PBI をアーカイブし INDEX/CHANGELOG 更新
