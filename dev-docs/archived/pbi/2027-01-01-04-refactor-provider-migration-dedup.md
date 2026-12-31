# PBI: プロバイダー origin 移行の共通骨格を抽出する

## 優先度
- 順位: 4
- RICE: 3.00 (R=3, I=1, C=1.0, E=1)
- 根拠: 2 つの一回限りの grandfather 移行が同一のトランザクション・done key・確認済み origin 追記を複製している
- 依存: なし

## ユーザーストーリー
保守担当者として、プロバイダー origin の grandfather 移行が共通の骨格で書かれていてほしい。なぜなら、2 つの移行でロック・done key・保存形式のどれかを直すときに片方だけが漏れるのを防ぎたいから。

## 背景
- `src/utils/storage/providerLoopbackMigration.ts:40-90` (`migrateLoopbackProviderOriginConfirmations`) と `:106-148` (`migrateCustomProviderOriginConfirmations`) は、done key の読み取り、`StorageTransaction.withLock('settings')`、`CONFIRMED_PROVIDER_ORIGINS` のコピー、URL 解析、既存 origin の重複判定、seeded 件数の加算、done key の書き込み、戻り値をほぼ同一の形で持つ。
- 差分は候補 URL の取得元と採用条件だけである。
  - loopback: `current` に無ければ `DEFAULT_SETTINGS` にフォールバックし、ホストがループバックかつ `isAllowedProviderBaseUrl` を通るものを対象にする。
  - custom: 保存済み URL のみを対象にし、`isAllowedProviderBaseUrl` を通り、`isProviderOriginAuthorized(..., new Set()).authorized` が false のものを対象にする。
- done key 名 (`provider_loopback_origin_grandfather_done` / `provider_custom_origin_grandfather_done`) と公開関数名・戻り値の契約は変えない。

## BDD受け入れシナリオ

```gherkin
Scenario: loopback 移行の挙動が変わらない
  Given 非ローカル枠に保存済みの loopback URL があり、done key が未設定である
  When migrateLoopbackProviderOriginConfirmations を実行する
  Then 従来どおり CONFIRMED_PROVIDER_ORIGINS に origin が 1 件追加され、done key が設定されて true が返る

Scenario: custom 移行の挙動が変わらない
  Given カタログ外の保存済み URL があり、done key が未設定である
  When migrateCustomProviderOriginConfirmations を実行する
  Then 未承認の URL だけが従来どおり確認済みに追加され、既に許可済みの URL は追加されない

Scenario: done key 設定済みなら再実行しない
  Given いずれかの done key が true で保存されている
  When 対応する移行をもう一度実行する
  Then 設定ストレージを変更せず false を返す
```

## 受け入れ基準
- [x] 2 関数の共通骨格を内部ヘルパーに抽出し、done key・トランザクション・origin 追記・戻り値を 1 箇所化する
- [x] 候補 URL 取得と採用条件の既存差分 (DEFAULT_SETTINGS フォールバック、ループバック判定、未承認判定) を各関数から注入して保持する
- [x] 公開関数名、done key 名、ストレージ形式、戻り値の意味を変えない
- [x] 既存の `settingsMigration-loopback.test.ts`、custom URL 移行テスト、port 注入テストがすべて緑
- [x] `npm run type-check`、`npm run lint` が緑

## テスト戦略
- 既存の両移行のテストを parity pin として無変更で通す
- 必要なら done key 設定済み・候補なし・重複既存のケースが両関数で透過することを確認するテストを追加する

## 見積もり
1 SP / 副作用: なし (挙動を変えない内部整理)

## Definition of Done
- [x] 共通ヘルパー抽出とテスト確認が完了
- [x] `npm run validate`、`npm run build` が緑
- [x] CHANGELOG の `[Unreleased]` に変更を追記
