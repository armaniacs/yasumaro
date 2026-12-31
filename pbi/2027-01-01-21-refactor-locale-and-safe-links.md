# PBI: 表示 locale と安全な外部リンク presenter を統一する

## 優先度
- 順位: 21
- テーマ: C 表示・リンク
- 依存: なし (Wave2)

## ユーザーストーリー
利用者として、日付表示が UI 言語と一致し、外部リンクはどの panel でも同じ安全規則で描画されてほしい。なぜなら、表示 locale が画面ごとにバラバラで、リンク gate が抜けた panel があると security/UX の両面で事故るから。

## 背景
`safeExternalLink` に相当する presenter が 6 箇所に重複し、`similarityClusterPanel` は regex、`askHistoryPanelView` は gate なしになっている。日付表示も `toLocaleDateString()` の no-arg や `'ja-JP'` 固定が残る。設計は spec 3.6 を参照。

## BDD受け入れシナリオ

```gherkin
Scenario: http(s) だけが外部リンクになる
  Given javascript:, data:, file:, ftp: の URL がある
  When 各 panel の presenter で描画する
  Then クリック可能な anchor にならず inert text になる

Scenario: 正常な URL には target/rel が付く
  Given https://example.com がある
  When 外部リンクを描画する
  Then target="_blank" と rel="noopener noreferrer" が付く

Scenario: 日付表示が UI locale に従う
  Given UI locale が en-US / ja-JP である
  When 対象画面の日付・時刻を描画する
  Then 各画面が共通 locale helper を使い、引数なし toLocaleDateString や固定 ja-JP を使わない
```

## 受け入れ基準
- [ ] `src/utils/safeExternalLink.ts` に HTML 版 / DOM 版の presenter を追加し、`isSecureUrl` を単一 predicate にする
- [ ] `sessionTimelinePanel` / `researchSessionsPanel` / `revisitInsightsPanel` / `pendingRowRenderer` / `similarityClusterPanel` / `askHistoryPanelView` を置換する
- [ ] 日付・時刻の直接 `toLocale*` を対象画面から除去し、`localeUtils` の `getUserLocale()` 基準へ統一する
- [ ] golden を更新し、意図した表示変更を CHANGELOG に記録する
- [ ] security 属性・非リンク化・locale 表示の回帰テストを追加する

## テスト戦略
- safe link の URL scheme 別テストと DOM/HTML 両形態
- 各 panel の presenter 回帰テスト
- locale の en/ja golden 更新と既存 a11y テスト

## 見積もり
4 SP

## Definition of Done
- [ ] 実装・テスト完了
- [ ] `npm run validate` / `npm run build` 緑
- [ ] PBI をアーカイブし INDEX/CHANGELOG 更新
