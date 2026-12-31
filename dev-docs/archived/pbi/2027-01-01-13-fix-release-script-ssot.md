# PBI: リリーススクリプトの成果物保護と version/CHANGELOG 判定の単一化

## 優先度
- 順位: 13
- RICE: 対象外 (深掘りで全件同列実装を決定)
- 根拠: attested artifact の上書きリスク、release 判定のドリフト、未テスト CLI の重複実装を解消する

## 背景
- `scripts/publish/amo-prepare-sources.mjs` は sources zip 欠落時に `npx wxt zip -b firefox` を再実行し、attestation 済み `firefox.zip` を上書きしうる。
- `scripts/ga-smoke/drivers/firefoxDriver.mjs` は gecko ID を独自定義している。
- version 抽出と CHANGELOG heading 判定が `check-version-consistency.js` / `check-release-metadata.mjs` / `check-docs.mjs` / `build-store-zip.mjs` / `ga-smoke/buildAndVerifyArtifacts.mjs` に重複し、CHANGELOG は docs 側が緩い部分一致で通していた。
- `check-build.mjs` と `check-manifest.mjs` が manifest / icon / CSP / bundle budget を別実装で検証し、CSP 欠落の判定も warn/fail に分かれていた。
- `scripts/generate-whitelist-adapter.mjs` はテスト済み `whitelistAdapterGenerator.ts` と同じロジックを独自実装し、CLI がテスト外コピーを実行していた。

## 受け入れ基準
- [x] `amo-prepare-sources.mjs` は sources zip 欠落時に再ビルドせず、workflow annotation 付きで失敗する
- [x] `firefoxDriver.mjs` は `src/utils/amoAddonId.ts` の `GECKO_ADDON_ID` を import する
- [x] `scripts/release-checks/version-files.mjs` に version 抽出・正規化・CHANGELOG heading 判定を集約し、各スクリプトと `build-store-zip.mjs` / `ga-smoke/buildAndVerifyArtifacts.mjs` が参照する
- [x] `check-build.mjs` / `check-manifest.mjs` は `distManifest.mjs` の共通 MV3 core 検証と icon 欠落検出を使い、bundle 上限は `MAX_BUNDLE_BYTES` を共有する
- [x] `whitelistAdapterCore.mjs` (+ `.d.mts`) を単一実装とし、TS モジュールと CLI の両方が同じ推定・draft・prompt 関数を使う
- [x] 対象テスト (`publish-stores`, `build-store-zip`, `release-version`, `ga-smoke`, `whitelistAdapterGenerator`) が緑
- [x] `npm run type-check` と lint が緑

## テスト戦略
- `publish-stores.test.ts` で sources 欠落時に `run` が呼ばれず StepFailed になることを確認する
- `ga-smoke.test.ts` と `build-store-zip.test.ts` で version 正規化・抽出の既存仕様を維持する
- whitelist generator の既存モジュールテストと CLI の `--help` / `--html --stdout` 実行を確認する

## Definition of Done
- [x] 実装と回帰テストが完了
- [x] `npm run validate`、`npm run build` が緑
- [x] PBI をアーカイブし、INDEX/CHANGELOG を更新
