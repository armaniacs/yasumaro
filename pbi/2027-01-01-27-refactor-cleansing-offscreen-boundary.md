# PBI: クレンジング純粋 core を中立層へ hoist し content→offscreen の層ゲートを追加する

## 優先度

- 順位: 6 / 9
- RICE: 3.00 (Reach=3 / Impact=2 / Confidence=1.0 / Effort=2)
- 根拠: 層境界の穴を hoist と機械ゲートで閉じる。将来の混入防止
- 依存: なし
- 出所: round7・テーマ3

## ユーザーストーリー

保守担当者として、content script が offscreen 所有モジュールを直接 import しない状態にしたい。なぜなら、offscreen 固有の処理を同ファイルへ足したときに content バンドルへ混入し、実行時に壊れる危険があるから。

## 背景

- `src/content/cleansingOffscreenDelegate.ts:9-15` が `../offscreen/cleansingOffscreen.js` から `cleanseHtmlOffscreen`・`MAX_CLEANSING_HTML_BYTES`・`TOO_LARGE_ERROR_PREFIX`・`CLEANSING_OFFSCREEN_TYPE` を runtime import し、`src/content/contentKernel.ts:23` から呼ばれる。fallback のために純粋 core を共有したいだけなのに、依存先が offscreen 所有モジュールになっている。
- `src/offscreen/cleansingOffscreen.ts:13,28,81` に wire 語彙と純粋 core が同居し、`src/offscreen/offscreen.ts:15,110` が offscreen 側ハンドラとして利用している。
- dashboard→offscreen は `src/dashboard/__tests__/dashboard-offscreen-import-pin.test.ts` で機械ゲートされているが、content→offscreen のゲートはない。content バンドルへの offscreen コード混入は現状の機械検査では検出できない。

## BDD受け入れシナリオ

```gherkin
Scenario: content の fallback クレンジング結果が offscreen 経路と同一である
  Given feature flag が無効の環境で同一の html を渡す
  When content の cleanseHtmlSync と offscreen 経路の cleanseHtmlOffscreen をそれぞれ実行する
  Then 双方の cleansed HTML は同一になる

Scenario: サイズ上限超過時のエラーが同一契約になる
  Given MAX_CLEANSING_HTML_BYTES を超える html を用意する
  When content フォールバックと offscreen 経路のそれぞれで処理する
  Then どちらの経路もパースせず元 html を返し、TOO_LARGE_ERROR_PREFIX の契約は経路間で同一である

Scenario: content から offscreen への runtime import が機械テストで検出される
  Given content 配下のモジュールが offscreen 配下を runtime import している
  When tree-scan pin テストを実行する
  Then 許可リストが空のため違反として検出され、テストが失敗する (import type は除外、静的・動的・side-effect import は対象)

Scenario: 違反検出の負のケース
  Given テストが緑の状態で content 配下に offscreen への新規 runtime import を一時的に追加する
  When pin テストを実行する
  Then 追加した違反が検出されてテストが落ち、削除すると緑に戻る
```

## 受け入れ基準

- [ ] `cleanseHtmlOffscreen` とサイズゲート（`estimatedUtf8UpperBound`・`MAX_CLEANSING_HTML_BYTES`・`TOO_LARGE_ERROR_PREFIX`）を `src/utils/` の中立 Layer 2 モジュールへ hoist する
- [ ] wire 語彙（`CLEANSING_OFFSCREEN_TYPE`・`CleansingOffscreenResponse`）を `src/messaging/` へ移し、offscreen と content が参照する
- [ ] `src/offscreen/cleansingOffscreen.ts` は既存公開 API の互換 re-export shim として残し、offscreen ハンドラの挙動を維持する
- [ ] `content → offscreen` の runtime import を検出する tree-scan pin テストを追加する（許可リスト空、`import type` 除外、静的/動的/side-effect 対象）
- [ ] `dev-docs/LAYERS.md` の分類表・機械検査節を更新し、`npm run lint:layers-docs` が通る
- [ ] content fallback と offscreen 経路の cleansed HTML / サイズエラー parity テストが通る
- [ ] `npm run validate` と `npm run build` が緑

## テスト戦略

- hoist 前に content fallback と offscreen 経路の parity テストを先行させ、挙動不変の担保を先に固める
- content / offscreen 双方の既存テスト（`src/content/__tests__/contentKernel.offscreen.test.ts`、`src/offscreen/__tests__/cleansingOffscreen.estimate.test.ts` など）を緑のまま維持する
- pin テストは負の証明を行う: 違反 import を一時的に追加すると pin が落ち、削除すると緑に戻ることを確認する
- 最終ゲートは `npm run validate` と `npm run build`

## 見積もり

2 SP / 影響度: 中 / 難易度: 低

## Definition of Done

- [ ] hoist と互換 shim の実装が完了し、content / offscreen 双方のテストが緑
- [ ] 負の証明: 違反 import を追加すると pin / 層ゲートが落ちることを確認した
- [ ] `npm run validate` と `npm run build` が緑
- [ ] 必要時に CHANGELOG の `[Unreleased]` に変更を追記した
- [ ] 完了後に PBI をアーカイブし、`pbi/00-INDEX.md` を更新した
