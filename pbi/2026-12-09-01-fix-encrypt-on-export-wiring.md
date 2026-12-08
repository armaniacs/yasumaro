# PBI: 「エクスポート時に暗号化」の選択を設定エクスポートに反映する

## ユーザーストーリー
マスターパスワードを使う利用者として、画面のチェックどおりに設定ファイルが暗号化されてほしい。なぜなら、暗号化されたと思って平文のファイルを持ち出すのを避けたいから。

## ビジネス価値
画面の表示と実際の出力が一致する。測定: チェックの状態と出力形式の組み合わせがすべてテストで固定されている。

## 現状
- `entrypoints/options/index.html:1841` の `#encryptOnExport` は `checked` で表示されるが、読み書きするコードがない。
- `src/utils/settingsExportImportUiCore.ts:103` は保存値 `mp_encrypt_on_export` を読む。既定は `false`(`src/utils/storage/defaults.ts:98`)。
- 結果として、設定エクスポートは常に平文になる(API キーは含まない)。

## BDD受け入れシナリオ

```gherkin
Scenario: チェックを入れてエクスポートする
  Given マスターパスワード保護が有効で「エクスポート時に暗号化」がオン
  When  設定をエクスポートする
  Then  パスワードを求められる
  And   暗号化されたファイルが保存される

Scenario: チェックを外してエクスポートする
  Given マスターパスワード保護が有効で「エクスポート時に暗号化」がオフ
  When  設定をエクスポートする
  Then  平文のファイルが保存され、API キーは含まれない

Scenario: 画面を開き直す
  Given チェックを外して保存した
  When  設定画面を開き直す
  Then  チェックはオフのまま表示される
```

## 受け入れ基準
- [ ] チェックの表示は保存値と一致する
- [ ] 暗号化したファイルをインポートできる
- [ ] 保護が無効のときは、暗号化されない状態であることが画面から分かる

## 決定事項
保存値がない利用者の既定値は「オン」にする。画面がこれまでオンを表示してきたため。保護を有効にしている利用者は、次のエクスポートからパスワードを求められるので、CHANGELOG に明記する。

```gherkin
Scenario: 保存値がない利用者
  Given マスターパスワード保護が有効で、チェックを一度も操作していない
  When  設定をエクスポートする
  Then  パスワードを求められ、暗号化されたファイルが保存される
```

## テスト戦略
- E2E: 保護を有効化し、チェックのオン/オフでエクスポートしたファイル形式を確認する
- 統合: チェック操作 → 保存値 → `settingsExportImportUiCore` の分岐
- 単体: 保存値なし、`true`、`false` の各場合の表示と分岐

## 実装手順
1. E2E を書いて失敗を確認する
2. チェックの読み込みと保存をつなぐ。HTML の `checked` 固定を外す
3. `defaults.ts` の既定値を `true` にし、`settingsClassification.ts` の分類 pin を確認する
4. `docs/SETUP_GUIDE.md`、`docs/FAQ.md`、`docs/PRIVACY.md`(`public/` と同一)、README の記述を直し、CHANGELOG に追記する

## 落とし穴
- `docs/PRIVACY.md` と `public/PRIVACY.md` はバイト同一が必要

## 見積もり
2pt / 依存: なし

## Definition of Done
- [x] 全シナリオが自動テストでパスする（E2E の代替として統合テスト `src/dashboard/__tests__/encryptOnExport-wiring.test.ts` 8 件で固定。E2E 未実施の理由はレポート参照）
- [x] `npm run validate` が通る（exit 0。Test Files 1420 / Tests 19894 全緑。test type errors 0 = pinned 0）
- [x] コードレビューと文書更新が完了（文書は更新済み。タスクレビュー Spec PASS / Quality APPROVED、Important 2 件のテスト追加と初期表示の小改善を反映済み。実機でのクリック操作確認は未実施のため PR に記録）
