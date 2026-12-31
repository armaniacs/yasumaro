# PBI: wxt.config.test.ts のテスト構造を関数単位に揃える

## ユーザーストーリー
メンテナーとして、`__tests__/wxt.config.test.ts` のテスト失敗時の表示から、失敗した対象の関数や検証内容をすぐに読み取りたい。なぜなら現在は `resolveE2eProbeDefine` と `Firefox manifest Gecko ID` の describe が `normalizeManifestVersion` の内側に入っており、失敗時に対象外の `normalizeManifestVersion > Firefox manifest Gecko ID` のような誤解を招く名前で表示されるから。

## ビジネス価値
- テスト失敗時の出力名が検証対象と一致し、CI のログから原因箇所を素早く特定できる
- 新しい manifest 関連テストを追加するときに、どの describe 配下へ置くべきか迷わない構造になる
- 既存のテスト件数・挙動を変えずに、テストファイルの可読性だけを改善する

## 現状の確認結果 (2026-12-31)
- `__tests__/wxt.config.test.ts:6` の `describe('normalizeManifestVersion')` の内側に、`plain releases` / `prerelease suffix` / `build metadata` と並んで `resolveE2eProbeDefine (S32 opt-in mapping)`（57 行目）と `Firefox manifest Gecko ID`（69 行目）が入れ子になっている
- `resolveE2eProbeDefine` の入れ子は以前から存在し、`Firefox manifest Gecko ID` は 2026-12-31 の PBI 01 実装で追加された
- 2026-12-31 のコードレビューで「新しい describe はトップレベルへ出すか、ファイル全体を関数単位の構造へ整理したい」と指摘された（非ブロッキング）
- 現行テストは `npx vitest run __tests__/wxt.config.test.ts` で 13 件すべて成功している

## BDD受け入れシナリオ

```gherkin
Scenario: manifest の検証失敗が正しい名前で表示される
  Given __tests__/wxt.config.test.ts の Firefox manifest Gecko ID の検証が失敗する
  When  vitest の失敗レポートを読む
  Then  失敗名は normalizeManifestVersion の下ではなく Firefox manifest Gecko ID として表示される

Scenario: E2E probe の検証が正しい名前で表示される
  Given __tests__/wxt.config.test.ts の resolveE2eProbeDefine の検証が失敗する
  When  vitest の失敗レポートを読む
  Then  失敗名は normalizeManifestVersion の下ではなく resolveE2eProbeDefine として表示される

Scenario: テストの件数と検証内容は変わらない
  Given describe の入れ子だけを整理する
  When  npx vitest run __tests__/wxt.config.test.ts を実行する
  Then  13 tests がすべて成功し、normalizeManifestVersion の通常・プレリリース・ビルドメタデータの検証は従来どおり実行される
```

## 受け入れ基準
- [x] `describe('resolveE2eProbeDefine (S32 opt-in mapping)')` と `describe('Firefox manifest Gecko ID')` を `describe('normalizeManifestVersion')` の外（トップレベル）へ移動する
- [x] `normalizeManifestVersion` 配下には `plain releases` / `prerelease suffix` / `build metadata` の 3 サブグループだけを残す
- [x] テストの assertion 内容・件数（13 件）は変えない。`npx vitest run __tests__/wxt.config.test.ts` の結果が変更前後で同じ件数・成功になる
- [x] 失敗時のテスト名が修正後は `normalizeManifestVersion` を含まないことを確認する（意図的に一時的な失敗を入れて確認し、原状復帰する）
- [x] `npm run type-check:test`、`npm run lint`、`npm run validate` が成功する

## テスト戦略 (t_wadaスタイル)

### 統合テスト
- `npx vitest run __tests__/wxt.config.test.ts` を実行し、13 tests 成功とテスト名の表示先を確認する
- `npx vitest run __tests__/wxt.config.test.ts --reporter=verbose` などで `normalizeManifestVersion` 配下に他トピックが混ざっていないことを確認する

### 単体テスト
- 既存テストの assertion は変更しない。構造変更のみなので、意図的な失敗を一時注入して失敗名がトップレベルの describe になることを確認し、直後に元へ戻す（負の証明）

### E2Eテスト
- なし

## 実装アプローチ
- **Outside-In**: まず現在の失敗レポート名を確認し、修正後に同じ失敗が正しい階層で表示されることを確認する
- **Red-Green-Refactor**: describe の閉じ括弧の位置を移動するだけにし、テスト本体のロジックには触れない
- **リファクタリング**: インデントを 2 スペース分戻し、ファイル全体の可読性を揃える

## 見積もり
1 SP / 副作用: 🟢 (テストの構造整理のみ。実行時の挙動・出荷物への影響なし)

## 技術的考慮事項
- 依存関係: なし
- テスタビリティ: vitest の describe の入れ子を変更するだけ。テスト名は失敗レポートの stack 名として使われる
- 非機能要件: assertion の削除・追加やスキップはしない。テスト件数を増減させない

## 実装者向け注記

### 現状コードの確認
（着手前に必ず実行すること）
```bash
grep -n "describe(" __tests__/wxt.config.test.ts
npx vitest run __tests__/wxt.config.test.ts --reporter=verbose
```

既実装の確認結果: 2026-12-31 時点で `describe('resolveE2eProbeDefine (S32 opt-in mapping)')` と `describe('Firefox manifest Gecko ID')` が `normalizeManifestVersion` の内側（57 行目、69 行目）にあり、テスト構造の整理は未実施。

### 実装手順
1. `describe('normalizeManifestVersion')` の閉じ括弧の位置を、`build metadata` の終了直後へ移し、`resolveE2eProbeDefine` と `Firefox manifest Gecko ID` をトップレベルへ出す
2. インデントを調整し、`git diff` が移動中心で assertion の変更を含まないことを確認する
3. 一時的に 1 件の assertion を壊して失敗名を確認し、元に戻してから `npx vitest run __tests__/wxt.config.test.ts` を実行する
4. `npm run type-check:test`、`npm run lint`、`npm run validate` を実行する

### 落とし穴
- 括弧の移動を誤ると後続のテストが `normalizeManifestVersion` 配下に残ったままになる。`grep -n "describe("` で階層を確認する
- 既存の `normalizeManifestVersion` テストの名前や assertion をリネーム・変更しない
- 負の証明で入れた一時変更を必ず戻し、最終 diff に意図しない assertion 変更が含まれないことを確認する

## Definition of Done
- [x] `Firefox manifest Gecko ID` と `resolveE2eProbeDefine` の describe がトップレベルへ移動した
- [x] `__tests__/wxt.config.test.ts` のテスト件数が 13 件のまま成功する
- [x] 失敗レポートのテスト名が修正後は `normalizeManifestVersion` 配下にならないことを確認した
- [x] `npm run type-check:test`、`npm run lint`、`npm run validate` が成功する
- [x] コードレビュー完了

## 実施結果 (2026-12-31)

- `describe('resolveE2eProbeDefine (S32 opt-in mapping)')` と `describe('Firefox manifest Gecko ID')` を `describe('normalizeManifestVersion')` の外へ移動した。`normalizeManifestVersion` 配下は `plain releases` / `prerelease suffix` / `build metadata` の 3 サブグループのみ
- `npx vitest run __tests__/wxt.config.test.ts --reporter=verbose` で 13 tests 成功。トップレベルの失敗名が `Firefox manifest Gecko ID > ...` / `resolveE2eProbeDefine ... > ...` になり、`normalizeManifestVersion` を含まないことを確認
- 負の証明: Gecko ID の assertion を一時的に壊し、失敗名が `__tests__/wxt.config.test.ts > Firefox manifest Gecko ID > ...` として表示されることを確認後、原状復帰
- `npm run type-check:test`、`npm run lint`、`npm run validate`（1431 files / 20079 tests）成功
