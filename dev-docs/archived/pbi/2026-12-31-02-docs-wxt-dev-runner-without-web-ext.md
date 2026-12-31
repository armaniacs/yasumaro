# PBI: web-ext 削除後の開発時ブラウザ起動の仕様を明文化する

## ユーザーストーリー
開発者として、`npm run dev` を実行したときにブラウザが自動で開かなくなった理由と、拡張を手動で読み込む手順を知りたい。なぜなら Dependabot 残件の修正で `web-ext` を devDependencies から削除した結果、WXT が `ManualRunner` にフォールバックし、従来どおりブラウザが自動起動する前提の開発手順だと戸惑うから。

## ビジネス価値
- 開発者が `npm run dev` の挙動変化を事前に理解でき、手動読み込みの手順を迷わず実行できる
- 依存削減による開発体験のトレードオフを文書化し、将来 `web-ext` を安易に戻して Dependabot の脆弱性を再発させる判断を防ぐ
- 開発環境のセットアップ手順と実際の WXT の出力先・ランナー挙動を一致させる

## 現状の確認結果 (2026-12-31)
- `package.json` の `devDependencies` から `web-ext@10.10.0` を削除済み（Dependabot 残件の修正）。`wxt@0.21.5` は `web-ext >=9.2.0` を optional peer として宣言している
- `node_modules/wxt/dist/internal/detect-runner.mjs` は `import("web-ext")` に失敗すると `ManualRunner` を返す。`ManualRunner.openBrowser()` は `Load "<outDir>" as an unpacked extension manually` とログを出すだけ
- `npm run dev` は `wxt` を実行する。`wxt.config.ts` は `outDir: 'dist'` を設定しており、development mode の出力先は既定のテンプレートで `dist/<browser>-mv3-dev` になる（着手時に実測して確定する）
- `CONTRIBUTING.md` に `npm run dev` のブラウザ起動が手動になったことの記載は見当たらない。既存の `dev-docs/manual-tests/release-ga-smoke.md` は過去の実測ログで、開発時の `npm run dev` 手順書ではない

## BDD受け入れシナリオ

```gherkin
Scenario: 開発者が dev サーバ起動後の読み込み先を知る
  Given 開発者の環境に web-ext が入っていない
  When  npm run dev を実行する
  Then  WXT は手動読み込みを案内し、拡張を読み込むべき出力先がログに表示される
  And   開発者は表示されたパスをブラウザの「パッケージ化されていない拡張機能を読み込む」画面で指定できる

Scenario: 開発者がドキュメントで挙動変化を把握する
  Given Dependabot 対策で web-ext を削除したリポジトリを clone した
  When  CONTRIBUTING.md の開発手順を読む
  Then  npm run dev ではブラウザが自動起動せず手動で読み込むことと、その手順・出力先が書かれている
  And   web-ext を依存へ戻さない理由も確認できる

Scenario: 依存削減のセキュリティ方針を維持する
  Given web-ext を再導入する変更を検討している
  When  package.json と npm audit を確認する
  Then  web-ext は devDependencies に含まれておらず、npm audit の脆弱性は 0 件のままである
```

## 受け入れ基準
- [x] `npm run dev` を短時間だけ起動して（または WXT のランナー解決を既存の方法で確認して）、`ManualRunner` の案内と実際の出力先ディレクトリを記録する。実時間の待ちは入れず、確認後はプロセスを停止する
- [x] `CONTRIBUTING.md` の日本語と英語の両方の開発手順に、`npm run dev` ではブラウザが自動起動しないこと、`dist/<browser>-mv3-dev` などの出力先を手動で読み込むことを追記する。日英の内容を一致させる
- [x] `docs/DEPENDINGS.md` の 2026-12-31 の依存更新記録または §6 の解消記録に、web-ext 削除の付随影響として WXT dev のランナーが手動フォールバックになることを追記する
- [x] 手動読み込みを標準手順とする。`web-ext` を package.json や lockfile に再追加しない。やむを得ずオンデマンドで使う場合も lockfile 外に限定する理由を明記する
- [x] `node scripts/check-docs-chars.mjs`、`npm run check:dependings`、`npm run validate` が成功する

## テスト戦略 (t_wadaスタイル)

### 統合テスト
- `npm run dev` 相当の起動を既存の開発手順に従って短時間実行し、表示される出力先と案内文を実測記録する。長時間の待ちは避け、テストの自動化対象にはしない
- `node -e` などで WXT のランナー解決が `ManualRunner` になる理由（web-ext 未導入）を確認し、推測で文書化しない

### 単体テスト
- 文書変更のみのため新規の自動テストは必須ではない。既存の `npm run check:dependings` と `node scripts/check-docs-chars.mjs` を文書ゲートとして使う
- `package.json` の devDependencies に `web-ext` が戻っていないこと、`npm audit` が 0 件であることを確認する

### E2Eテスト
- なし（拡張の実ブラウザ確認は既存の smoke 手順の対象。ここでは開発者向け手順の文書化が対象）

## 実装アプローチ
- **Outside-In**: 実際に `npm run dev` の短時間実行と出力先確認を行い、観測結果を先に記録してから CONTRIBUTING と DEPENDINGS を書く
- **Red-Green-Refactor**: 観測結果とドキュメントの記載が一致することを確認し、日英の両方で読み合わせる
- **リファクタリング**: 既存の `npm run dev` 関連記述と重複しない場所に追記し、リリース手順の `npx web-ext@10.10.0 lint` のオンデマンド記述と混同しないようにする

## 見積もり
2 SP / 副作用: 🟢 (文書と手順確認のみ。依存や出荷物を変更しない)

## 技術的考慮事項
- 依存関係: 追加依存はなし。`web-ext` の再導入は Dependabot の css-what / domutils 検出を再発させるため行わない
- テスタビリティ: この変更は文書が主対象。実測結果を記録し、日英の記述を一致させる
- 非機能要件: 開発者がブラウザを自動起動したい場合は WXT の設定や外部ランナーを検討する余地があるが、本 PBI では標準手順を手動読み込みとして明記する範囲に留める

## 実装者向け注記

### 現状コードの確認
（着手前に必ず実行すること）
```bash
grep -rn "web-ext\|npm run dev\|wxt" package.json CONTRIBUTING.md docs/DEPENDINGS.md
sed -n '1,80p' node_modules/wxt/dist/internal/detect-runner.mjs
sed -n '1,80p' node_modules/wxt/dist/internal/runners/manual.mjs
```

既実装の確認結果: 2026-12-31 時点で `web-ext` は package.json / package-lock.json から削除済み。WXT のランナーは `ManualRunner` へフォールバックする実装で、CONTRIBUTING に手動読み込みの記載はない。

### 実装手順
1. `npm run dev` を起動して表示される案内と出力先を記録する。起動したプロセスは確認後に停止し、ログを残す
2. `CONTRIBUTING.md` の日本語と英語の開発手順を確認し、同じ内容で手動読み込み手順と出力先を追記する
3. `docs/DEPENDINGS.md` の該当箇所（2026-12-31 の変更記録と §6 の解消記録）に、web-ext 削除に伴う開発時ランナーのフォールバックを追記する
4. `npm run check:docs-chars`、`npm run check:dependings`、`npm run validate` を実行する

### 落とし穴
- `npm run dev` は常駐プロセスなので、`cmd & sleep N` のような待ち方ではなく、既存の bounded な確認方法で短時間だけ起動して確実に停止する
- WXT の development mode の出力先は `dist/<browser>-mv3-dev` のような接尾辞付きになる。production の `dist/firefox-mv3` と混同しない
- `web-ext` を再追加して自動起動を復活させると、削除した Dependabot 残件の脆弱な依存チェーン（cheerio / addons-linter / css-what / domutils）が戻る。標準手順は手動読み込みとし、オンデマンド実行の既存 lint 手順と区別する
- CONTRIBUTING は日英で構成が離れているため、片方だけ直さない

## Definition of Done
- [x] `npm run dev` の実際の出力と手動で読み込むパスを確認し、記録した
- [x] CONTRIBUTING.md の日英に `npm run dev` の手動読み込み手順と挙動変化を追記した
- [x] docs/DEPENDINGS.md に web-ext 削除の付随影響を追記した
- [x] package.json / package-lock.json に web-ext が含まれず、`npm audit` が 0 件である
- [x] `node scripts/check-docs-chars.mjs`、`npm run check:dependings`、`npm run validate` が成功する
- [x] コードレビュー完了（2026-12-31 のレビューで Approve）

## 実施結果 (2026-12-31)

- `npm run dev` を bounded に起動して実測: `WXT 0.21.5` が dev server を起動し、`dist/chromium-mv3-dev` を生成して `Load "dist/chromium-mv3-dev" as an unpacked extension manually` と出力することを確認した。プロセスは確認後に停止した
- `CONTRIBUTING.md` の日英に「開発サーバ (`npm run dev`) / Dev server (`npm run dev`)」節を追加し、自動起動しない理由、手動読み込み手順、`dist/<browser>-mv3-dev` の出力先、web-ext を再追加しない理由、lockfile 外のオンデマンド lint を記載した
- `docs/DEPENDINGS.md` の 2026-12-31 の変更記録に、web-ext 削除の付随影響として `ManualRunner` へのフォールバックを追記した
- `package.json` / `package-lock.json` に `web-ext` は含まれず、`npm audit` は prod / フルとも 0 件。`check:docs-chars`、`check:dependings`、`npm run validate` が成功した
