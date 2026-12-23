# PBI: アクセシビリティと i18n の最終確認 (v6.10.0 リリース前)

## ユーザーストーリー

リリース責任者として、6.9 系で増えた画面と文言が WCAG 2.1 AA を満たし、日英で欠けなく表示されることを v6.10.0 の前に確かめたい。なぜなら、v6.8.21 の利用者にとって 6.9 系の UI (データ分析パネル、ダッシュボード、アドレスバー記録、エクスポート暗号化の設定など) はすべて初見で、ハードコードされた文言やコントラスト不足は stable の品質印象を直接損なうため。AGENTS.md のとおり、ハードコード文言は自動では検出できないので目視を含める。

## ビジネス価値

- 支援技術の利用者とキーボード利用者への配慮を stable の水準で保証する
- 日本語と英語のどちらでも未翻訳キーや生キー表示が出ない状態で出荷する

## BDD受け入れシナリオ

```gherkin
Scenario: 主要画面に axe の AA 違反がない
  Given ビルド済みの拡張 (chrome)
  When Playwright の a11y テストで popup, dashboard, options (設定) を axe (wcag2a, wcag2aa, wcag21aa) で検査する
  Then critical と serious の違反が 0 件である
  And moderate 以下は一覧化され、直すか既知として記録される

Scenario: ja と en のキーが一致する
  Given public/_locales の ja と en
  When npm run check-i18n を実行する
  Then 欠落キーと未使用でないキーの不一致が 0 件である

Scenario: ハードコード文言がない
  Given 6.9 系で追加された UI (6.8.21 から main の差分で触れた HTML と TS)
  When 日本語と英語でそれぞれ全画面を目視する
  Then 生キー、片言語のままの文言、ハードコードされた文字列が見つからない

Scenario: 違反が見つかった場合
  Given 違反または文言漏れがある
  When 対応を決める
  Then 文言とマークアップの修正は fix として直す (コードフリーズ中も許可されるバグ修正)
  And 新規の画面や機能の追加はしない
```

## 受け入れ基準

- [ ] `npm run check-i18n` が exit 0。`npm run validate` 内の実行 (`--skip-unused`) に加え、未使用キーの検査も一度実行して結果を記録した (スクリプトは `scripts/release-checks/check-i18n.mjs`。オプション名は着手時に確認)
- [ ] axe による検査 (`testDir/e2e/a11y.spec.ts`、`testDir/e2e/usability/a11y-usability.spec.ts`) を実行し、結果を記録した。現状 a11y.spec.ts の対象はポップアップのみのため、ダッシュボードと設定画面、6.9 系で追加された画面 (データ分析パネル含む) が未検査なら、手動の axe 実行またはテスト追加で補う (テスト追加はテスト・CI の範囲として許可)
- [ ] `testDir/e2e/usability/i18n-layout.spec.ts` と `popup-a11y-keyboard.spec.ts` を実行し、結果を記録した
- [ ] 6.8.21 から main の差分で触れた HTML と TS を一覧化し、画面ごとに日本語と英語の両方で目視した。確認画面の一覧と結果 (OK / 要修正) を本 PBI に表で残した
- [ ] キーボードだけで主要操作 (記録、設定変更、エクスポート、パスワード入力のダイアログ) が完結し、フォーカスが見えることを確認した
- [ ] 見つけた違反と文言漏れは fix として直したか、別 PBI に起票した。起票の場合は Go/No-Go の判断材料として親 PBI に連絡した
- [ ] 修正で locale を触った場合は、ja と en の両方に同じキーを足し、`npm run check-i18n` が通ることを確認した

## テスト戦略

- 自動: `npm run check-i18n`、axe の Playwright テスト (`npm run test:e2e` の a11y 関連、`npm run test:e2e:usability`)
- 自動で検出できないもの: ハードコード文言、生キー表示、日英の訳語の質は目視 (確認画面表のチェックリスト)
- 修正が出た場合は該当 UI の既存テストを更新し、`npm run validate` を通す

## 実装者向け注記

- E2E は拡張をロードする実ブラウザが要る。この環境に Google Chrome が無い場合は Chromium 系で実行してよいが、結果は「Chrome の合格」には数えず、親 PBI の smoke とは別に記録する
- ハードコード文言は `data-i18n` を使っていない可視テキストを grep で拾うと目視の補助になる (検出は不完全。補助にとどめる)
- locale ディレクトリは `public/_locales`
- 文言を直すときは `docs/i18n-guide.md` に従う。ドキュメントを触る場合は `node scripts/check-docs-chars.mjs` も通す

## 見積もり

3 SP / 副作用: 🟡 (修正が出ると UI と locale に触れる。文言とマークアップに限るため範囲は小さい)。難易度 🟡

## 依存

- 親 PBI: [2026-12-20-02-chore-release-6-10-0-prep.md](2026-12-20-02-chore-release-6-10-0-prep.md) の最終ゲートの前提条件
- 関連 NN: 07 (実機 smoke と同じ画面を使う)、14 (移行ガイドの日英)、15 (ストア掲載の日英)。16 の画像撮り直しは、文言修正の後に行う

## Definition of Done

- [ ] 受け入れ基準をすべて満たした
- [ ] 確認画面の表と axe の結果が本 PBI に記録されている
- [ ] critical と serious の違反が 0 件、または Go/No-Go で承認済み
- [ ] `npm run validate` が通っている
