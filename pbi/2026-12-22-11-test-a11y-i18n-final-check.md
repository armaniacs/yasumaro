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

- [x] `npm run check-i18n` が exit 0。`npm run validate` 内の実行 (`--skip-unused`) に加え、未使用キーの検査も一度実行して結果を記録した (スクリプトは `scripts/release-checks/check-i18n.mjs`。オプション名は着手時に確認)
- [x] axe による検査 (`testDir/e2e/a11y.spec.ts`、`testDir/e2e/usability/a11y-usability.spec.ts`) を実行し、結果を記録した。現状 a11y.spec.ts の対象はポップアップのみのため、ダッシュボードと設定画面、6.9 系で追加された画面 (データ分析パネル含む) が未検査なら、手動の axe 実行またはテスト追加で補う (テスト追加はテスト・CI の範囲として許可)
- [ ] (i18n-layout は合格、popup-a11y-keyboard は DISPLAY 無しでスキップのため未完) `testDir/e2e/usability/i18n-layout.spec.ts` と `popup-a11y-keyboard.spec.ts` を実行し、結果を記録した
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

## 実施結果 (2026-12-22)

実行環境: この環境の Chromium 系 (Playwright)。Chrome 実機の合格には数えない。

| 項目 | コマンド | 結果 |
|------|----------|------|
| check-i18n (validate 相当) | `npm run check-i18n` | 合格。en/ja とも 1889 キー、欠落 0、コード内 737 キーすべて存在 |
| check-i18n (未使用キー検査込み) | `node scripts/release-checks/check-i18n.mjs` | 合格 (exit 0)。警告 1 件: 未使用の可能性があるキー 435 件 (削除は手動確認が必要。本 PBI では削除しない) |
| axe 既存 (popup) | `playwright test a11y.spec.ts` | 合格 |
| axe 既存 (dashboard 3 パネル) | `--project=usability a11y-usability` | 合格 (6 件) |
| axe 追加 (サイドバーの全パネル, wcag2a/aa/21aa) | `--project=usability a11y-all-panels` (新規テスト `usability/a11y-all-panels.spec.ts`) | 下記の serious 3 件を検出。既知一覧に登録して合格 |
| i18n-layout | `--project=usability i18n-layout` | 合格 (12 件、en-US と ja の 2 ロケール) |
| popup-a11y-keyboard | `--project=usability popup-a11y-keyboard` | スキップ (DISPLAY が無い環境では spec 内で skip する仕様)。未確認 |

### axe の serious 違反 (全て color-contrast、CSS の色指定のみ)

| パネル | 要素 | コントラスト比 | 色 |
|--------|------|----------------|-----|
| panel-prompt | `.btn-activate` (`#activate-prompt-__preset__tagged` ほか 5 ノード) | 2.53 (要 4.5) | 前景 #ffffff / 背景 #10b981 (`--color-success`) |
| panel-ai-summary-cleansing | `#cleansingStatsSummary` (`.cleansing-stats-summary.no-data`) | 4.33 | #64748b / #f5f3ff |
| panel-tag-frequency-timeline | `#tagTimelineWeekStartNote` | 4.44 | #7a7060 / #f1f5f9 |

critical は 0 件、moderate 以下も 0 件。serious の修正は CSS の色変更で見た目が変わるため、コードフリーズ中の扱いはリリース責任者の判断 (要例外承認または fix PBI)。

### color-contrast 修正 (2026-12-22、リリース責任者の例外承認済み)

`entrypoints/options/dashboard.css` の色指定のみ変更 (既存トークン使用)。

| 要素 | 変更 |
|------|------|
| `.btn-activate` | 背景を `--color-success-text` (#065f46、白文字 7 以上) に変更。ダークは背景 `--color-success`、文字 `--color-bg-white` (暗色) |
| `.cleansing-stats-summary.no-data` | 文字色を `--color-text-secondary` に変更 |
| `#tagTimelineWeekStartNote` | 文字色を `--color-text-secondary` に変更 |
| `.prompt-provider` | 文字色を `--color-text-secondary` に変更 (`.btn-activate` 修正後に表面化した 4.09 の同種違反) |

`a11y-all-panels.spec.ts` の既知違反一覧を空にして厳格化。`npm run build` 後に `playwright test --project=usability a11y-all-panels` が合格 (38.6s)。lint (既存の警告 1 件のみ)、`type-check`、関連 vitest 4 ファイル 31 件も合格。

### ハードコード文言の調査 (自動 grep。目視ではない)

6.8.21 から main の差分のうち options/popup の HTML 追加行には `data-i18n` なしの可視テキストは見つからなかった。TS はロケールキーを介さない文言を以下のとおり拾った (修正は新キー追加と受け渡しの変更が要るため未対応)。

| 場所 | 内容 | 判定 |
|------|------|------|
| `src/dashboard/tagsPanel.ts` | エラー表示の `(N 件適用済み)` | 要修正 (日本語固定) |
| `src/dashboard/panels/asyncData/savedCollectionQuery.ts` | ピン留め表示 `ID: N件` | 要修正 (日本語固定) |
| `src/dashboard/domainIntelAggregate.ts` | `すべての期間` と算出式 `上位ドメイン割合(%) = ...` | 要修正 (日本語固定) |
| `src/utils/sessionReminder/reminderNotify.ts` | 通知の title / message が英語固定 | 要修正 (en 固定) |
| `src/dashboard/settings/customPromptManager.ts` ほか | ボタン文言の日本語は `data-i18n` 付きのフォールバック | OK |

目視 (ja と en の全画面)、キーボードのみの操作とフォーカス可視の確認は実機が必要なため、人手確認待ち。

### ハードコード文言 4 件の i18n 化 (2026-12-22、コードフリーズ例外を承認済み)

| 場所 | 追加キー | ja | en |
|------|----------|----|----|
| `tagsPanel.ts` | `normProposalApplyError` | `{error} ({count} 件適用済み)` (従来と同一) | `{error} ({count} applied)` |
| `savedCollectionQuery.ts` | `collectionQueryIdPins` | `ID: {count}件` (従来と同一) | `IDs: {count}` |
| `domainIntelAggregate.ts` | `domainIntel_periodAll`, `domainIntel_shareFormula` | 従来と同一 | `All time`, `Top domain share (%) = top count ÷ total × 100 = ...` |
| `reminderNotify.ts` | `sessionReminderTitle`, `sessionReminderMessage`, `sessionReminderMessageWithHost` | 未読ページのリマインダー ほか (従来は英語固定。ja は新規) | 従来の英語と同一 |

実装は `getMessageOr` / `getMessageWithSubstitutions` (`src/utils/i18n.ts`) を使う。`chrome.i18n` のみに依存するため service worker でも動く。

| コマンド | 結果 |
|----------|------|
| vitest (hardcodedStringsI18n, domainIntel, tagsPanel, savedCollection, reminderNotify, sessionReminder, domainAnalysis) | 22 files / 259 tests 合格 (最初に新規テストの失敗を確認) |
| `npm run check-i18n` | 合格 |
| `npm run type-check` | 合格 |
| `npm run lint` | エラーなし (既存の警告 1 件: readPathErrorPropagation.test.ts) |

ja と en の出力は `src/dashboard/__tests__/hardcodedStringsI18n.test.ts` で固定した。目視確認は人手確認待ちのまま。

### ポップアップのキーボード操作 (実機 Edge / Brave、自動、2026-12-25)

`node scripts/ga-smoke/uiAutomation.mjs --browsers=edge,brave,firefox` で、`OW_E2E_PROBE=0` の配布 zip を新しいプロファイルに読み込み、popup.html をタブとして開いて実キー入力 (Playwright keyboard -> CDP Input) だけで操作した。要素を programmatic に focus / click しない。コミット e70d320c2、Edge 159.0.4402.72、Brave 159.0.8154.113、macOS 27.2.1。両ブラウザで 18 項目すべて合格し、不具合は見つからなかった。

ポップアップは前面タブの URL を読むため、記録対象の記事ページを前面に置き、popup.html は同じ窓の背面タブとして読み込んだ (タブとして前面に置くと拡張自身の URL を読み、状態パネルと記録ボタンが隠れる)。

| ID | 確認項目 | 結果 |
|---|---|---|
| A1 | 同意ダイアログ表示時に焦点がダイアログ内にある (初期焦点は同意チェックボックス) | 合格 |
| A2 | Tab の巡回がモーダルダイアログ内に留まる (aria-modal の期待動作) | 合格 |
| A3 | ダイアログ内の各焦点に可視の焦点表示がある (`:focus-visible` と outline / box-shadow) | 合格 |
| A4 | Escape で同意ダイアログが閉じない (明示的な同意操作を要求する仕様、`privacyConsentController.ts` の cancel 抑止) | 合格 |
| A5 | Space で同意チェックボックスを切り替えられ、承諾ボタンが有効になる | 合格 |
| A6 | Tab で承諾ボタンへ移動し Enter で同意を確定できる | 合格 |
| W1 | 初回ウィザードで Tab がウィザード内を巡回し、3 つの選択肢すべてに届く | 合格 |
| W2 | ウィザード内の各焦点に可視の焦点表示がある | 合格 |
| W3 | Escape でウィザードを閉じられる (フォーカストラップから抜けられる) | 合格 |
| B1 | 表示中の操作要素すべてに Tab で到達できる (設定、履歴、一時停止、詳細表示、今すぐ記録の 5 要素) | 合格 |
| B2 | Tab 順序が DOM 順と一致する | 合格 |
| B3 | フォーカストラップがない (末尾の次で焦点がページの操作要素を抜ける) | 合格 |
| B4 | Tab で焦点が当たった各要素に可視の焦点表示がある | 合格 |
| B5 | Shift+Tab で逆順に移動できる | 合格 |
| B6 | Enter / Space で詳細表示ボタンを操作でき、`aria-expanded` と詳細の表示が追従する | 合格 |
| B7 | メイン画面での Escape が焦点を失わせず、ダイアログも開かない | 合格 |
| B8 | Tab で「今すぐ記録」へ移動し Enter で前面タブを記録できる (SQLite の行で確認) | 合格 |
| B9 | キーボード操作中にページエラーが出ない | 合格 |

- 焦点表示は計算済みスタイル (outline か box-shadow があるか) で判定している。色のコントラスト (SC 1.4.11) は判定していない
- 対象外: ツールバーから開いた実際のポップアップ (窓の大きさ、開いた直後の焦点、Esc でポップアップ自体が閉じるか)、記録後に出るダイアログ (内容確認、プライベートページ確認、記録失敗) のキーボード操作、Chrome 本体、Firefox (macOS の Firefox は既定で Tab がボタン類に移らないため未実施)、スクリーンリーダーの読み上げ
- `testDir/e2e/usability/popup-a11y-keyboard.spec.ts` がこの Mac でスキップされるのは、macOS に `DISPLAY` 変数が無いため。CI の usability ジョブ (`npm run test:e2e:usability:ci`) では `CI` が立つので実行される
- 受け入れ基準「キーボードだけで主要操作が完結」のうち、ポップアップの記録はこの確認で満たした。設定変更、エクスポート、パスワード入力のダイアログ (ダッシュボード側) は未確認のまま

## 実機ブラウザでの目視・コントラスト確認 (2026-12-25)

`node scripts/capture-release-screenshots.mjs --mode=check --out=<dir> --version=6.10.0` で再現できる。Brave (Chromium 159) で `dist/chromium-mv3` を headless 表示し、`chrome.*` はモック (記録データはダミー)。画像は 1280x800 の先頭画面のみ (スクロール先は見ていない)。

### `.btn-activate` のコントラスト (computed style から算出、WCAG 相対輝度)

| テーマ | 文字色 | 背景色 | 比 |
|--------|--------|--------|----|
| ライト | rgb(255, 255, 255) | rgb(6, 95, 70) | 7.68 : 1 |
| ダーク (prefers-color-scheme: dark) | rgb(13, 17, 23) | rgb(63, 185, 80) | 7.45 : 1 |

どちらも AA (4.5) と AAA (7) を満たす。

### ja / en 目視 (13 パネル x 2 言語 + ポップアップ、ダークは 4 パネル)

自動検査 (生のメッセージキー様の文字列、overflow で切れる要素) の結果は、生キー 0 件。切れの検出は `panel-general` のラベル (AI Provider / Model Name) のみで、視覚上の欠けは見当たらず誤検出と判断した。目視で見つけたもの:

| 場所 | 内容 | 判定 |
|------|------|------|
| 診断パネル (ja) の「対応範囲」行 | 値が英語のまま (`done (2): article pages ...`)。出所は `src/dashboard/captureFailureReasons.ts` の固定文字列。ラベル「対応範囲」「案内」は列幅が狭く縦に折り返す | 値の英語固定は修正済み (fix/diagnostics-scope-i18n の PR)。ラベルの縦折り返しは未対応 |
| 履歴に聞く (ja) | 見出しと説明がカード内でも同文で重複 | 軽微 |
| 全パネル | モックのためサイドバーの現在位置が常に「初期設定」 | モック由来 (製品の不具合ではない) |

ダークの設定、履歴、プライバシー、診断、ポップアップに文字の欠け・読めない箇所は無い。キーボード操作とフォーカス可視は未確認のまま (ポップアップのキーボード操作は上の節で確認済み)。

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

## 優先度 (2027-01-01 再採点)

- 順位: 8 / 21
- RICE スコア: 4.00 (Reach=5 / Impact=2 / Confidence=0.8 / Effort=2)
- 根拠・制約: 手動目視・キーボード確認あり
- 台帳: [2027-01-01-00-backlog-remaining-prioritized.md](2027-01-01-00-backlog-remaining-prioritized.md)
