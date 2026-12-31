# PBI: collection clause 変換と V2 fan-out を共通化する

## 優先度
- 順位: 20
- テーマ: B2 コレクション query
- 依存: 19 完了後 (Wave2)

## ユーザーストーリー
保守担当者として、collection の条件変換と V2 検索を単一実装にしたい。なぜなら、preview・history・research report・ask で clause の解釈が別実装になり、片方だけ修正されるドリフトが起きるから。

## 背景
`collectionScopeResolver.ts`、`savedCollectionsPanel.ts` の `toStorageQueries`、`collectionHistoryQuery.ts`、`researchReportGenerator.ts`、`askEvidence.ts` に clause 変換、日付範囲、AND/OR merge、pin UNION、fan-out が分散している。

## BDD受け入れシナリオ

```gherkin
Scenario: preview と実行で同じ件数になる
  Given 同じ v2 collection scope がある
  When preview count と history query を実行する
  Then 同じ条件変換を使い、対象行数が一致する

Scenario: history と research report が同じ clause で同じ行集合になる
  Given AND/OR、pin ids、日付境界を含む scope がある
  When history と report の fan-out を実行する
  Then 同じ順序・同じ対象行が返る (cap を除く)

Scenario: 削除済み pin と空 union は既存契約を維持する
  Given pin の一部が削除済み、または union が空である
  When 各経路を実行する
  Then excludedCount / no_records と失敗理由は従来どおりである
```

## 受け入れ基準
- [ ] `utils/collectionQueryV2.ts` に clause→storage query 変換と fan-out helper を追加する
- [ ] preview と history が同じ resolver を使う
- [ ] history と research report が同じ fan-out helper を使い、各自の cap / response shaping は保持する
- [ ] `askEvidence` の date range を共通 helper `resolveClauseDayRange` に寄せる
- [ ] parity / 境界テストを追加し、既存テストを緑に保つ

## テスト戦略
- preview/history/report の parity
- AND clause window (REPORT_MAX_RECORDS+1)、pin UNION、空 union、date 境界
- 既存の collection 関連テストと validate/build

## 見積もり
4 SP

## Definition of Done
- [ ] 実装・テスト完了
- [ ] `npm run validate` / `npm run build` 緑
- [ ] PBI をアーカイブし INDEX/CHANGELOG 更新
