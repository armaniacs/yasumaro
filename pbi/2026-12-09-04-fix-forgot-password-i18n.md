# PBI: 「パスワードを忘れた場合」を表示言語で読めるようにする

## ユーザーストーリー
英語で使う利用者として、削除操作の説明を英語で読みたい。なぜなら、API キーが消える操作を内容が分からないまま押したくないから。

## ビジネス価値
取り消せない操作の誤実行を防ぐ。

## 現状
`entrypoints/options/index.html:1861` 付近と `src/dashboard/masterPassword.ts` の `forgot*` 4関数が日本語の直書き。

## BDD受け入れシナリオ

```gherkin
Scenario: 英語表示
  Given 表示言語が英語
  When  プライバシー設定を開き、削除操作を進める
  Then  ボタン、説明、確認、完了の文言がすべて英語で表示される

Scenario: 確認を取り消す
  Given 表示言語が英語で、確認の状態になっている
  When  操作を取り消す
  Then  ボタンは英語の元の文言に戻る
```

## 受け入れ基準
- [ ] 日本語の文言は現状と同じ
- [ ] 削除の挙動は変えない

## テスト戦略
- E2E: 英語ロケールで文言を確認する
- 単体: 各状態の文言がメッセージキーから引かれる

## 実装手順
1. テストを書いて失敗を確認する
2. `_locales/{ja,en}/messages.json` にキーを追加し、HTML は `data-i18n`、TS は `getMessageOr` にする
3. CHANGELOG を更新する

## 落とし穴
- 確認状態から戻すときの文言差し替えも同じキーを使う

## 見積もり
1pt / 依存: なし

## Definition of Done
- [x] 全シナリオが自動テストでパスする
- [x] `npm run check-i18n` と `npm run validate` が通る
- [x] コードレビュー完了（タスクレビュー Spec PASS / Quality APPROVED、指摘なし。実機での英語ロケール表示確認は未実施のため PR に記録）
