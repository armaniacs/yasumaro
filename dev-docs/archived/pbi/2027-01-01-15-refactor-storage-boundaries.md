# PBI: storage 境界と MV3 session state の整理

## 優先度
- 順位: 15
- RICE: 対象外 (深掘りで全件同列実装を決定)
- 根拠: Layer-1 の messaging 逆流、settings 移行の I/O・重複、StoragePort 二重定義、匿名 secret の二責務、MV3 session-state の三重実装を解消する

## 受け入れ基準
- [x] `privacyConsent.ts` / `masterPasswordLifecycle.ts` から `sendFromPopup` の静的 import を除去し、Layer-1 の bare runtime 通知へ変更。`utils-layer-boundary` は `src/messaging/` を禁止対象にし、`src/utils/auditLog.ts` のみ allowlist 化
- [x] `STORAGE_KEY_VALUES` を `types.ts` へ移し、`settingsMigrationState.ts` を純粋化。`MIGRATION_STAGE_ORDER` を state 側の単一定義にし runner が import。`settingsSnapshot.ts` は `isSettingsBlobAuthoritative` を共有
- [x] `compareAndSetViaGetSet` を export し RateLimitService の重複 CAS を削除。`ports.ts` の同名 `StoragePort` を `AreaStoragePort` に改名
- [x] `anonymousSecretEnvelope.ts` から export HMAC secret を `exportHmacSecret.ts` へ分離し、encryptionSession facade の公開面を維持
- [x] `createSessionPersistedState` を `swStatePersistence.ts` に追加し、`envelopePolicy` / `digestBatchAlarm` / `sqliteAlert` の restore-once・mutated guard・best-effort write を共通化。`sqliteAlert` は restore 前に失敗を記録しても復元値を失わない
- [x] 対象テスト・type-check・lint・layer docs が緑

## テスト戦略
- layer rule, storage migration, raw key audit, encryptionSession golden/deps, sqliteAlert/digest/envelope restart, RateLimitService, privacyConsent の既存テストを実行する

## Definition of Done
- [x] 実装と回帰テストが完了
- [x] `npm run validate`、`npm run build` が緑
- [x] PBI をアーカイブし、INDEX/CHANGELOG を更新
