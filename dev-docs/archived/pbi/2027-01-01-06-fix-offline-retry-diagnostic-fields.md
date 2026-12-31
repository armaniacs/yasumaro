# PBI: オフライン再試行で診断・エンゲージメント項目が欠落しないようにする

## 優先度
- 順位: 6
- RICE: 12.00 (R=4, I=3, C=1.0, E=1)
- 根拠: オフライン再試行の往復で `visit_duration` / `scroll_ratio` やフォールバック理由が消え、リマインダー候補と診断が失われる実害を塞ぐ
- 依存: なし

## ユーザーストーリー
ブラウザをオフラインで使った利用者として、後から再送された記録にも訪問時間・スクロール率・クレンジング理由が残っていてほしい。なぜなら再送は記録を救う経路であり、項目が消えると読みかけリマインダーや分析に載らなくなるから。

## 背景
- `src/background/recordRequestBuilder.ts:139-155` の `OfflineJobPayload` は `RecordDiagnosticFields` を継承するが、`extractOfflinePayload` (`:157-182`) と `buildOfflineRetryRequest` (`:184-204`) は `cleansedReason`、`fallbackTriggered`、`fallbackReason`、`visitDurationSeconds`、`scrollRatioPercent` を詰め替えていない。
- `src/background/pipeline/mappers/commonStorageFields.ts:167-169,181,186-187` はこれらのフィールドを保存行に使う。`recordRequestBuilder.ts:273-282` 自身も `visitDurationSeconds` / `scrollRatioPercent` の欠落が NULL 保存とリマインダー候補外れを招くと警告している。
- 既存の往復テスト (`src/background/__tests__/recordRequestBuilder.test.ts:154-180`) は「without field loss」と題しながら一部フィールドしか検証していない。

## BDD受け入れシナリオ

```gherkin
Scenario: オフライン再試行で engagement と診断が保たれる
  Given 訪問時間・スクロール率・クレンジング理由・フォールバック理由を持った記録がある
  When extractOfflinePayload → buildOfflineRetryRequest を往復する
  Then 5 つの欠落フィールドがすべて同じ値で復元され、保存時マッパーまで届く

Scenario: 既存のオフライン再試行契約は変わらない
  Given 既存のペイロードを再送する
  When buildOfflineRetryRequest を実行する
  Then force=false、skipDuplicateCheck=true、recordType=manual、exclusionNotice なしは従来どおりである
```

## 受け入れ基準
- [x] `extractOfflinePayload` が `cleansedReason` / `fallbackTriggered` / `fallbackReason` / `visitDurationSeconds` / `scrollRatioPercent` を保持する
- [x] `buildOfflineRetryRequest` が同じ 5 フィールドをリクエストへ戻す
- [x] 既存の `contentOrigin` / `navSourceUrl` / `searchQuery` / `maskedCount` の透過は維持される
- [x] 往復テストを全対象フィールドを検証する形に強化し、落とすと赤になることを確認する
- [x] 対象テスト、`npm run type-check`、`npm run lint` が緑

## テスト戦略
- `recordRequestBuilder.test.ts` の round-trip テストに 5 フィールドを追加し、`toMatchObject` で全件を検証する
- `offlineQueueProcessor` 系の既存テストを実行して再送契約の回帰を確認する

## 見積もり
1 SP / 副作用: なし (欠落フィールドの復元のみ)

## Definition of Done
- [x] 実装と回帰テストが完了
- [x] `npm run validate`、`npm run build` が緑
- [x] CHANGELOG の `[Unreleased]` に追記
