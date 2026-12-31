# PBI: PREVIEW_RECORD の no-summary 空コンテンツと確認前の保存 URL 更新を直す

## 優先度
- 順位: 10
- RICE: 7.50 (R=5, I=3, C=1.0, E=2)
- 根拠: 既定の PII 確認プレビュー経路で no-summary ドメインの本文が空になり、確認前に保存済み URL の内容が書き換わる実害を塞ぐ
- 依存: なし

## ユーザーストーリー
ポップアップから記録する利用者として、プレビューで確認した内容がそのまま保存され、キャンセルしたのに保存済み URL の内容が変わっていることがないようにしてほしい。なぜなら、プレビューは保存前の確認であり、副作用を持ってはいけないから。

## 背景
- `src/background/privacyPipeline.ts:339-356` は `domainPolicy === 'no-summary'` の早期 return を `previewOnly` 分岐より前に置くため、プレビュー結果に `processedContent` / `maskedCount` が入らない。
- `src/background/pipeline/steps/processPrivacyPipelineStep.ts:52-64` は preview 時、欠けた `success` を true 扱いにする。`src/popup/recordCurrentPage/previewFlow.ts:124-151` は `processedContent ?? ''` を `SAVE_RECORD` に送るため、no-summary ドメインでは空コンテンツが保存される。
- `src/background/handlers/MessageRouter.ts:261-262` は `MANUAL_RECORD` と `PREVIEW_RECORD` に同じハンドラを登録し、`src/background/handlers/recordingHandlers.ts:270-282` は成功時に `message.type` を見ず `deps.setUrlContent` を呼ぶ。`compositionManifest.ts:82-84` の `setUrlContent` は `savedUrlsWithTimestamps` の既存エントリ content を更新するため、プレビューを見ただけで保存内容が変わる。
- `src/utils/storage/defaults.ts:80` の `PII_CONFIRMATION_UI` 既定は true で、プレビューは既定経路である。

## BDD受け入れシナリオ

```gherkin
Scenario: no-summary ドメインのプレビューが本文を返す
  Given example.com が no-summary に設定されている
  When プレビューを実行する
  Then AI は呼ばれず、マスク済みの processedContent と maskedCount が返る
  And 続く SAVE_RECORD に空でない本文が渡る

Scenario: プレビューだけで保存済み URL の内容を書き換えない
  Given 保存済み URL のエントリがあり、PREVIEW_RECORD が成功した
  When ハンドラが完了する
  Then setUrlContent は呼ばれない
  And 同じ URL の MANUAL_RECORD / SAVE_RECORD の成功時は従来どおり setUrlContent が呼ばれる
```

## 受け入れ基準
- [x] `PrivacyPipeline.process` が `no-summary` でも `previewOnly` のとき本文・マスク件数・マスク項目を返す (AI は呼ばない)
- [x] `createManualRecordHandler` が `message.type !== 'PREVIEW_RECORD'` のときだけ `setUrlContent` を呼ぶ
- [x] no-summary + preview の回帰テストを追加する
- [x] PREVIEW_RECORD で `setUrlContent` が呼ばれないこと、MANUAL_RECORD では呼ばれることをテストで pin する
- [x] 対象テスト、`npm run type-check`、`npm run lint` が緑

## テスト戦略
- `privacyPipeline-domainPolicy.test.ts` に no-summary + previewOnly のケースを追加し、`processedContent` と `maskedItems` を確認する
- `manualRecordClaimFlag.test.ts` に PREVIEW_RECORD / MANUAL_RECORD の `setUrlContent` 呼び分けテストを追加する
- 既存の `previewFlow` / `RecordingPipeline` preview テストを回帰として実行する

## 見積もり
2 SP / 副作用: 低 (preview の返却内容が正しくなり、MANUAL/SAVE の既存動作は不変)

## Definition of Done
- [x] 実装と回帰テストが完了
- [x] `npm run validate`、`npm run build` が緑
- [x] CHANGELOG の `[Unreleased]` に追記
