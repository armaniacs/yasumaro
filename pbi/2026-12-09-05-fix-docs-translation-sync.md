# PBI: サイトの翻訳同期スクリプトが動くようにする

## ユーザーストーリー
保守担当として、翻訳同期を実行して成功してほしい。なぜなら、手順書どおりの確認が通らないと、サイトと拡張機能の文言のずれに気づけないから。

## ビジネス価値
公開サイトの文言を機械的に確認できる。

## 現状
`scripts/sync-docs-translations.mjs` は `TRANSLATIONS object not found` で失敗する。正規表現が行頭の `};` を前提にしているが、`docs/index.html` では字下げされている。`scripts/translation-key-map.json` に対応キーはない。

## BDD受け入れシナリオ

```gherkin
Scenario: 対応キーがない状態で実行する
  Given キーの対応表が空
  When  同期を実行する
  Then  成功し、index.html は1文字も変わらない

Scenario: 対象が見つからない
  Given index.html に翻訳の定義がない
  When  同期を実行する
  Then  失敗して理由が表示される
```

## 受け入れ基準
- [x] 字下げと書式を保つ
- [x] 現在の `docs/index.html` に対する実行がテストで固定されている

## 要判断
対応表を使う予定がなければ、スクリプトと `docs/TRANSLATION_SYNC.md` の削除でもよい。推奨は修正(手順書が公開されているため)。

## テスト戦略
- 統合: 実際の `docs/index.html` を入力にして差分がないこと
- 単体: 字下げあり、字下げなし、定義なし

## 実装手順
1. 失敗するテストを書く
2. 抽出と書き戻しを字下げに対応させる
3. `docs/TRANSLATION_SYNC.md` の記述を実挙動と照合する

## 落とし穴
- 現行は `JSON.stringify` で全体を書き直すため、対応キーがなくても書式が変わる
- `new Function` は lint の禁止対象に合わせて見直す

## 見積もり
1pt / 依存: なし

## Definition of Done
- [x] 全シナリオが自動テストでパスする
- [x] `npm run validate` が通る
- [x] コードレビュー完了（タスクレビュー Spec PASS / Quality APPROVED、Minor 2 件＋Nit 1 件の修正反映済み。実機確認の対象なし＝サイトスクリプトのため）
