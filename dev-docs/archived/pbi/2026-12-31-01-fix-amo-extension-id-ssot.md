# PBI: AMO 拡張 ID の単一情報源化と一致ガード

## ユーザーストーリー
リリース担当者として、AMO 提出に使う拡張 ID が Firefox manifest の `browser_specific_settings.gecko.id` と必ず一致していてほしい。なぜなら現在は `wxt.config.ts:52` の `GECKO_ADDON_ID` と `scripts/publish/amo-submit.mjs:27` の `AMO_EXTENSION_ID` に同じ文字列が重複し、同期の根拠がコメントだけになっているため、ID を変えたときにビルドと認証を通過したあとの AMO 提出で初めて失敗し、リリース job の終盤で手戻りになるから。

## ビジネス価値
- 拡張 ID の変更時に、manifest と AMO 提出 CLI の引数がずれたままリリースされる事故を防ぐ
- ずれを自動テストで検出し、リリース手順ではなく通常の `npm run validate` で気づけるようにする
- 重複した定数の更新漏れをレビュー時の注意力に依存しない

## 現状の確認結果 (2026-12-31)
- `grep -rn "GECKO_ADDON_ID\|AMO_EXTENSION_ID"` の定義は `wxt.config.ts:52` と `scripts/publish/amo-submit.mjs:27` の 2 箇所のみで、`amo-submit.mjs:26` に「Keep in sync」コメントがあるだけ
- `scripts/__tests__/publish-stores.test.ts` は `--firefox-extension-id` の値として `'yasumaro@armaniacs.github.io'` をリテラルで期待しており、manifest 側の定義との一致は検査していない
- `__tests__/wxt.config.test.ts` は `../wxt.config.js` から関数を import しており、WXT 設定をテストから参照する既存の方法がある
- 既存の AMO 提出スクリプト `scripts/publish/amo-submit.mjs` は Node から直接実行する `.mjs` で、TS の `wxt.config.ts` を実行時に import する設計にはなっていない

## BDD受け入れシナリオ

```gherkin
Scenario: manifest と AMO 提出の拡張 ID が一つの定義から決まる
  Given Firefox manifest の gecko id が定義されている
  When  AMO 提出スクリプトが publish-extension に渡す拡張 ID を解決する
  Then  提出に使う ID は manifest の gecko id と同じ値である

Scenario: 片方の ID だけが変わったらテストが落ちる
  Given manifest の gecko id と AMO 提出用の ID の定義が食い違っている
  When  npm test を実行する
  Then  一致ガードのテストが失敗し、ずれた値が出力される

Scenario: 通常の提出経路は従来どおり動く
  Given 拡張 ID の定義が一致している
  When  submitAmo が AMO 提出のコマンドを組み立てる
  Then  publish-extension に --firefox-extension-id と一致する値が渡る
```

## 受け入れ基準
- [x] `GECKO_ADDON_ID` と AMO 提出用の拡張 ID が 1 箇所の定義に統一される、または同じ正本から導出される
- [x] 定義をわざと食い違わせると失敗する自動テストが追加されている（テストが実際にドリフトを検出することを確認する）
- [x] `scripts/publish/amo-submit.mjs` のユニットテストは `--firefox-extension-id` が正本と同じ値であることを検証し、リテラルの重複を増やさない
- [x] `npm run validate` が成功し、Firefox ビルドの manifest で gecko id が期待値のままである
- [x] 実行時スクリプトが `wxt.config.ts` を副作用ごと読み込む必要がある場合は採らず、共有定義かビルド成果物のどちらかを正本にする判断を PR に記録する

## テスト戦略 (t_wadaスタイル)

### 統合テスト
- Firefox ビルドまたは設定解決から得られる gecko id と、`amo-submit.mjs` が使う ID の一致を確認する
- 既存の `scripts/__tests__/publish-stores.test.ts` で `--firefox-extension-id` の値を検証する

### 単体テスト
- 一致ガードのテストを RED にしてから実装する。定義を片方だけ書き換えた状態で失敗することを確認する（負の証明）
- 共有定義を import できる場合は、定義モジュールの値を直接参照して assertion を書く

### E2Eテスト
- なし（実 AMO 署名は認証情報が必要なため対象外。コマンド組み立てと manifest の値を静的・結合テストで固定する）

## 実装アプローチ
- **Outside-In**: まず一致ガードのテストを書き、現在の重複状態でも通ってしまう弱いテストになっていないことを確認する。そのうえで共有定義または導出へ実装を寄せる
- **Red-Green-Refactor**: 定義を片方だけ変えた状態でテストが落ちることを確認してから元に戻す
- **リファクタリング**: テスト側に拡張 ID のリテラルを増やさず、正本を参照する形にそろえる

## 見積もり
2 SP / 副作用: 🟢 (ビルド設定と提出スクリプトの定数整理。出荷物の挙動は変えない)

## 技術的考慮事項
- 依存関係: 追加依存は不要。既存の `wxt.config.ts` と `scripts/publish/amo-submit.mjs` の関係だけを整理する
- テスタビリティ: `wxt.config.ts` は既存テストで import 実績がある。一方 `amo-submit.mjs` は Node の `.mjs` として実行されるため、共有モジュールの形式は Node から直接 import できるものにするか、テストでビルド済み manifest を読む方法を選ぶ
- 非機能要件: リリーススクリプトの起動時間を増やさない。AMO 提出の引数と認証情報の扱いは変えない

## 実装者向け注記

### 現状コードの確認
（着手前に必ず実行すること）
```bash
grep -rn "GECKO_ADDON_ID\|AMO_EXTENSION_ID" wxt.config.ts scripts/publish/amo-submit.mjs scripts/__tests__ __tests__
grep -rn "wxt.config" __tests__ src/__tests__ | head -30
```

既実装の確認結果: 2026-12-31 時点で共通定義はなく、2 箇所の文字列リテラルとコメントのみ。一致を検査するテストもない。

### 実装手順
1. 一致ガードの失敗テストを先に書く。`AMO_EXTENSION_ID` を別値に差し替えた場合にテストが落ちることを確認する
2. 共有定義を Node から import できる場所に置く、または `publish-extension` に渡す ID をビルド済み manifest から読む方式を比較し、リリース workflow の既存の成果物配置で成立する方を選ぶ
3. `wxt.config.ts` と `scripts/publish/amo-submit.mjs` を同じ正本に寄せ、`publish-stores.test.ts` の期待値を正本参照にする
4. `npm run validate` と Firefox ビルドで manifest の gecko id を確認する

### 落とし穴
- `wxt.config.ts` を実行時スクリプトから import すると WXT 設定の副作用や TS 解決に依存する。リリース job の Node でそのまま動くかを確認せずに採用しない
- `scripts/__tests__/publish-stores.test.ts` の既存の期待値を別の文字列リテラルへ置き換えるだけではドリフト検出にならない。正本との比較にする
- ビルド済み manifest を読む方式は、リリース workflow で `dist/firefox-mv3/manifest.json` が生成済みであることに依存する。成果物の生成順を確認する
- 拡張 ID は Firefox のプロフィール・保存データのキーに関わるため、意図せず値を変えない。今回は既存値 `yasumaro@armaniacs.github.io` を維持する

## Definition of Done
- [x] 一致ガードが RED→GREEN の順で実装され、定義を片方だけ変えると失敗することを確認した
- [x] `GECKO_ADDON_ID` と AMO 提出 ID の正本が 1 箇所になり、テストに値を重複記載していない
- [x] `npm run validate` が成功する
- [x] Firefox ビルドの manifest と提出スクリプトの引数が一致していることを確認した
- [x] コードレビュー完了（2026-12-31 のレビューで Approve。テスト構造の追加指摘は PBI 2026-12-31-04 へ分離）

## 実施結果 (2026-12-31)

- 共有定数を `src/utils/amoAddonId.ts` の `GECKO_ADDON_ID` に置き、`wxt.config.ts` と `scripts/publish/amo-submit.mjs` が同じ定義を参照するようにした。リリーススクリプトは Node 26 の型ストリッピングで `.ts` を直接 import し、`wxt.config.ts` は副作用ごと読み込まない。判断は PR #332 に記録済み
- `__tests__/wxt.config.test.ts` に Firefox manifest の `browser_specific_settings.gecko.id` が共有定数と一致することを確認するテストを追加した
- `scripts/__tests__/publish-stores.test.ts` の期待値を `GECKO_ADDON_ID` 参照に変更し、文字列リテラルを除去した
- 負の証明: `wxt.config.ts` の id を `wrong@example.invalid` に一時変更して `wxt.config.test.ts` が 1 件失敗すること、`amo-submit.mjs` の引数を同値に一時変更して `publish-stores.test.ts` が 1 件失敗することを確認し、原状復帰後に 67 tests が成功することを確認した
- `npm run type-check`、`npm run lint`、`npm run validate`（1431 files / 20084 tests）成功。Firefox ビルドの成果物 SHA-256 は変更前と完全一致し、manifest の gecko id は `yasumaro@armaniacs.github.io` のまま
