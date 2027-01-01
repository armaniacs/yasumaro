# PBI: 記録条件 UI のデフォルト値を DEFAULT_SETTINGS の SSOT に統一する

## ユーザーストーリー
保守担当者として、記録条件パネルのデフォルト値が設定の正本から自動的に一致してほしい。なぜなら、defaults.ts を変えたときに UI の初期化・リセット・フォールバックだけが古い値のまま残るから。

## 優先度
- 順位: 7 / 9
- RICE スコア: 3.00 (Reach 3 / Impact 1 / Confidence 1.0 / Effort 1)
  - Reach 3: `recordingConditionsSettings.ts` の初期化・リセット・読み込みフォールバック・保存時 fallback の 4 経路すべてが対象
  - Impact 1: 利用者から見た挙動は変わらないが、defaults 変更時に UI 側だけ古い値が残る不具合を構造的に防ぐ
  - Confidence 1.0: 4 系統の複製は実コードで確認済み。pin テストで効果を機械的に検証できる
  - Effort 1: 生リテラルの定数参照への置換と pin テスト追加のみ。ロジック変更なし
- 根拠: defaults と UI フォールバックの drift 防止。1 SP
- 依存: なし
- 出所: round7・DRY 観点

## 背景
記録条件の 6 値 (MAX_TOKENS_PER_PROMPT / AI_TIMEOUT_MS / MAX_MONTHLY_TOKENS / AI_RATE_LIMIT_MAX / OPENAI_CONTENT_CHARS / GEMINI_CONTENT_CHARS) について、正本は `src/utils/storage/defaults.ts:123-128` の `DEFAULT_SETTINGS` だが、`src/dashboard/recordingConditionsSettings.ts` では生リテラルが 4 系統で複製されている (実コード確認済み):

1. 初期化 (`createRecordingConditionsSettings` のインスタンス状態): L57 `maxTokensPerPrompt = 1000`、L58 `aiTimeoutSeconds = 0`、L59 `maxMonthlyTokens = 1000000`、L60 `aiRateLimitMax = 10`、L61 `openaiContentChars = 10000`、L62 `geminiContentChars = 30000`
2. `resetToDefaults()`: L73-78 で同じ 6 値を再代入。読み込み例外時 (L104-106 の catch) と `destroy()` (L357) から呼ばれるため、例外時のフォールバック値もここに全集約される
3. 読み込みフォールバック (`loadConditionsSettings`): L97 `?? 1000`、L98 `?? 0`、L100 `?? 1000000`、L101 `?? 10`、L102 `?? 10000`、L103 `?? 30000`
4. 保存時 fallback (`wireEvents` の save ハンドラ): L211 `?? '1000'`、L213 `?? '1000000'`、L214 `?? '10'`、L215 `?? '10000'`、L216 `?? '30000'` (数値ではなく文字列リテラルとしての第 4 系統)

同一ファイル内で不整合が既にある。L15 で `visitThresholds.ts` の SSOT (`DEFAULT_MIN_VISIT_DURATION` / `DEFAULT_MIN_SCROLL_DEPTH`) を import し、L95-96 のフォールバックで使っている。つまり同じ 8 キーの読み込みのうち 2 キーは SSOT 参照、6 キーは生リテラルという混在状態で、6 値を SSOT 参照に寄せるだけで足並みが揃う。

別契約として維持するもの:
- HTML の min/max/step 属性 (L130, L138, L147, L154, L161, L166): 入力検約の UI 契約であり、本 PBI では触らない
- ms→秒変換 (L99 の読み込み、L288 の保存): `AI_TIMEOUT_MS` は storage が ms、UI が秒のため、SSOT 化は「値の源泉の統一」であり、変換ロジック自体は残す

## BDD受け入れシナリオ

```gherkin
Scenario: 初回読み込みで defaults.ts の値が表示される
  Given 記録条件の 6 キーが storage に未保存である
  When  記録条件パネルを初期化する
  Then  Max Tokens Per Prompt に DEFAULT_SETTINGS の 1000 が表示される
  And   AI Timeout は auto 表示 (空欄) で、Monthly Token Limit は 1000000、AI Rate Limit は 10、OpenAI Max Content Characters は 10000、Gemini Max Content Characters は 30000 が表示される

Scenario: resetToDefaults でも defaults.ts と同じ値になる
  Given 記録条件パネルを destroy() した
  When  同じインスタンスを再初期化する
  Then  6 項目の表示値は DEFAULT_SETTINGS の値と一致する

Scenario: 設定値が欠落や読み込み例外でも同じフォールバック値になる
  Given storage に 6 キーの一部のみが保存されている
  When  記録条件パネルを初期化する
  Then  欠落しているキーは DEFAULT_SETTINGS の値で表示される
  When  reader の getMany が例外を投げる
  Then  6 項目はすべて DEFAULT_SETTINGS の値で表示される

Scenario: defaults だけを変えると pin テストが落ちて drift を検出する
  Given defaults.ts の GEMINI_CONTENT_CHARS を 30000 から 40000 に変えた
  When  recordingConditionsSettings の pin テストを実行する
  Then  pin テストは失敗し、UI 側の追従漏れを検出する
```

## 受け入れ基準
- [ ] 6 デフォルト値を `defaults.ts` または共有閾値モジュールの単一所有にし、`recordingConditionsSettings.ts` の全利用箇所 (初期化 L57-62・リセット L73-78・読み込みフォールバック L97-103・保存時 fallback L211-216) を定数参照に置換した
- [ ] HTML の min/max/step 属性、ms→秒変換、既存の表示文言と挙動は変更しない
- [ ] `DEFAULT_SETTINGS` と UI のデフォルト / フォールバック / リセット値の一致を pin する回帰テストを `src/dashboard/__tests__/` に追加した
- [ ] 既存の recordingConditions 関連テスト (`recordingConditionsSettings.test.ts` / `-seam` / `.branches` / `dashboardLegacyPanelFactories`) が緑である
- [ ] `npm run validate` と `npm run build` が通る

## テスト戦略
### 単体テスト
- pin テスト: `DEFAULT_SETTINGS` から 6 値を読み、(a) 未保存 state で init したときの表示値、(b) reader 例外時の表示値、(c) destroy 後の再 init の表示値、(d) save ハンドラの空欄 fallback、がそれぞれ一致することを表駆動で確認する
- 負の証明: pin テストは `DEFAULT_SETTINGS` の値をハードコードせずモジュールから読む。これにより defaults だけを変えた変更が pin を赤くして追従を強制する (`defaults` を変えただけで pin が落ちること) を確認する

### 既存テスト
- `src/dashboard/__tests__/recordingConditionsSettings*.test.ts` と `dashboardLegacyPanelFactories.test.ts` が緑のままであること。表示文言・min/max/step・ms→秒変換の pin がある場合は無変更で維持する

## 見積もり
- 1 SP / 影響度 中 / 難易度 低

## Definition of Done
- [ ] 実装と pin テストが完了している
- [ ] 負の証明: `DEFAULT_SETTINGS` だけを変更した場合に pin テストが落ちること (defaults 変更が UI に自動追従しないことを検出できること) を確認した
- [ ] 既存の recordingConditions 関連テストが緑である
- [ ] `npm run validate` と `npm run build` が通る
- [ ] CHANGELOG を更新した (利用者から見た挙動が変わらないため更新不要と判断する場合は、その判断を記録する)
- [ ] PBI を完了としてアーカイブし、`pbi/00-INDEX.md` を更新した
