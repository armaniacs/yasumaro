# PBI: publish polling と Chromium launch helper を共通化する

## 優先度
- 順位: 18
- テーマ: A3 script SSOT
- 依存: なし

## ユーザーストーリー
保守担当者として、release / smoke / upgrade スクリプトの polling とブラウザ起動処理を一箇所で直したい。なぜなら、CWS / Edge や smoke / upgrade で同じループ・起動処理が別実装のままドリフトするから。

## 背景
`scripts/publish/cws.mjs` と `edge.mjs` に 30×10s ポーリング、`scripts/ga-smoke/drivers/chromiumDriver.mjs` と `scripts/upgrade-test/browserSession.mjs` に Chromium 起動・profile 準備・service worker 待機の重複がある。

## BDD受け入れシナリオ

```gherkin
Scenario: CWS と Edge が同じ polling helper を使う
  Given 30×10s の状態ポーリングが必要である
  When CWS の upload と Edge の operation を待つ
  Then 共通の poll helper を通り、既存の timeout/failure メッセージと sleep 注入が維持される

Scenario: smoke と upgrade が同じ Chromium 起動 core を使う
  Given Chrome / Edge / Brave 用の profile と起動引数を作る
  When GA smoke と upgrade test がブラウザを起動する
  Then 共通 core が起動引数・profile 準備・worker 待機を提供し、各テスト固有の戻り値だけが異なる

Scenario: 既存テストは挙動を変えずに通る
  Given publish-stores と ga-smoke の既存テストを実行する
  When helper 共通化後のコードを検証する
  Then 既存の手順・メッセージ・失敗時の終了コードは維持される
```

## 受け入れ基準
- [x] `scripts/publish/lib.mjs` に polling helper を追加し、CWS/Edge の重複ループを置換する
- [x] Chromium 起動 core を新設し、GA smoke と upgrade test が利用する
- [x] 既存の DI (sleep/fetch/run) とログ・エラー文言を維持する
- [x] 共通 helper の単体テストと既存 script テストを追加・更新する

## テスト戦略
- `publish-stores.test.ts` の全分岐
- `ga-smoke.test.ts` の起動引数・待機分岐
- helper 単体テスト

## 見積もり
3 SP

## Definition of Done
- [x] 実装・テスト完了
- [x] `npm run validate` / `npm run build` 緑
- [x] PBI をアーカイブし INDEX/CHANGELOG 更新
