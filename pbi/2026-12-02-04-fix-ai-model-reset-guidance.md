# PBI: AI モデル欄の推奨リセット導線とモデル不在エラーの復旧案内

## ユーザーストーリー
v6.3.2 以前から使っている利用者として、保存済みの旧既定モデル (gemini-1.5-flash 等) で要約と接続テストが失敗し続けるとき、UI から推奨モデルへ戻せるようにしたい、なぜなら既定値は静かに更新される一方、保存済みの値は追従せず、さらに空欄保存を防ぐ保存ガードがあるため現行 UI には「未設定 (既定追従) に戻す」手段が存在せず、API の not found エラーだけでは何を直せばいいか分からないから (issue #221 の実態)。

## 優先度
- RICE スコア: 1.6 (Reach 2 × Impact 2 × Confidence 0.8 ÷ Effort 2)
  - Reach 2: v6.3.2 (2026-06-22) 以前からの gemini 利用者に加え、全プロバイダで将来起こるモデル退役 (Groq は四半期サイクルでの退役が実績あり) に直面する層
  - Impact 2: 要約と接続テストが完全失敗し、復旧手段が UI にない (ストレージ直編集しかない) 状態の回復
  - Confidence 0.8: 既存機構 (既定フォールバック、保存ガード) の上の小変更。モデル不在系判定の網羅性に読みの幅
  - Effort 2: モデル欄へのリセットボタン、保存経路の未設定化、接続テスト結果への案内
- 出所: GitHub issue #221「Req: Geminiのデフォルトモデルを取得できるようにならないか」(2026-11-26、v6.9.78)

## 背景 (2026-12-02 調査)
- 同梱の既定モデルは v6.3.2 から `gemini-3.1-flash-lite` (`src/utils/storage/defaults.ts:44`)。モデル欄のプレースホルダも同値。四半期レビュー (pbi/2026-11-07-backlog-ai-model-review.md) の 2026-11-08 点検で live 確認済み
- 報告者が見た 1.5 は既定ではなく旧保存値: v6.3.2 以前の既定 `gemini-1.5-flash` が利用者のストレージに残っている。`GeminiProvider` は設定が未設定のときだけ既定にフォールバックする (`GeminiProvider.ts:109-110` の `settings[key] ?? DEFAULT_SETTINGS[key]`)
- 保存ガード (`settingsPipeline.ts:240-259`、判定は `settingsFormBinding.ts` の `isProviderConnectionField`) により、空欄のまま保存しても旧値が削除されず残る。誤操作保護としては正しいが、副作用として「未設定に戻す」正規手段が UI から消えている
- 未設定時のフォールバック源は provider クラスごとに異なる: gemini は defaults.ts、generic OpenAI 互換はカタログ `defaultModel` (`OpenAIProvider.ts:100-105` 付近)。カタログの openai / openai2 既定 `gpt-3.5-turbo` は、実効既定 URL が defaults.ts の Groq (`OPENAI_BASE_URL`) であるため不通な組み合わせ。リセットで「未設定」が現実に到達可能になる前に整合しておく
- Gemini API に「推奨デフォルト」を返すエンドポイントはなく (ListModels はフラットな一覧のみ)、動的取得は選択ポリシー (例: 最新の flash-lite) をコードに書くことになり定数と同じく腐るため不採用。models.dev 同梱アセット (`public/data/models-dev-openai-compatible.json`) はアグリゲータ 72 社で google 未収録
- 価格 (2026-12-01 調べ): Gemini 4 の最安 Hydrogen が $1.50/$7.50 (free tier あり) でも現行既定 ($0.25/$1.50) の 5〜6 倍。要約用途 (入力最大 30k 文字、thinkingBudget: 0 で思考オフ) では 3.1 / 3.5 Flash-Lite が価格性能のスイートスポット。既定値の世代更新は本 PBI では行わず、四半期レビュー (次回 2027-01) の比較候補とする

## ビジネス価値
- 旧既定値が保存された環境でも、UI 操作 1 回で現行の推奨モデルに復旧できる。ストレージ直編集という非現実的な手順を排除する
- モデル退役は全プロバイダで繰り返すため、モデル不在エラーからの復旧案内が今後の退役でも同じ効能を持つ
- 測定方法: gemini_model に廃止済み ID が保存された状態から、リセット操作後に接続テストが既定モデルで成功すること

## BDD受け入れシナリオ

```gherkin
Scenario: 旧既定モデルから推奨モデルへ戻せる
  Given gemini_model に廃止済みの gemini-1.5-flash が保存されている
  When 利用者がモデル欄の「推奨モデルに戻す」を実行して保存する
  Then 保存済みの gemini_model は未設定になり、欄は推奨モデルのプレースホルダを表示する
  And 接続テストと要約が既定の gemini-3.1-flash-lite で成功する

Scenario: 空欄保存の誤操作保護は維持される
  Given gemini_model に gemini-1.5-flash が保存されている
  When 利用者がモデル欄を空のまま保存する
  Then 保存値は gemini-1.5-flash のまま変わらない

Scenario: モデル不在エラーに復旧案内が出る
  Given 接続テストがモデル不在系のエラーで失敗した
  When 失敗結果が表示される
  Then 「モデル名が廃止されている可能性」と「推奨モデルに戻す」の案内が表示される
  And 案内のアクションでモデル欄を未設定化できる
```

## 受け入れ基準
- [x] generic 設定ブロックのモデル欄に「推奨モデルに戻す」があり、ja/en の i18n (data-i18n) を持つ
- [ ] 実行で保存済みモデル キーが未設定になり (キー削除)、接続テストが既定モデルで通る → 未設定化 (null 書き込み) とフォールバックは自動テストで検証済み。実 API での接続テスト成功は Chrome での手動確認で仕上げる
- [x] 未設定時のフォールバック源が provider ごとに確定し pin されている。カタログ `defaultModel` と defaults.ts のズレ (openai / openai2 の `gpt-3.5-turbo`) は defaults.ts の四半期レビュー済み値へ整合する
- [x] 空欄保存の既存ガード (settingsPipeline) を維持する pin テストがある
- [x] 接続テストのモデル不在系失敗に復旧案内とアクションが付く
- [x] npm run validate が緑

## テスト戦略 (t_wadaスタイル)

### E2Eテスト
- 旧既定値が保存された状態からのリセット操作、接続テスト成功までの操作確認

### 統合テスト
- リセット後の provider 生成が各 provider の既定へフォールバックする pin (gemini: defaults.ts、generic: カタログ整合後の値)
- リセットの保存が保存ガードを意図的に通る (キー削除) ことと、空欄保存はガードが旧値を守ることの対比 pin

### 単体テスト
- モデル不在系判定の境界: 大文字小文字、Gemini の NOT_FOUND (`models/<id> is not found`) と OpenAI 系の `model_not_found`、モデル ID が文に含まれない汎用 404 は案内しない
- リセットボタンの表示条件: defaults.ts の既定が空文字のローカル系 (lm-studio / ollama) は「推奨」が存在しないため出さない

## 実装アプローチ
- **Outside-In**: 「旧既定値が保存された状態でリセット → 接続テスト成功」の統合テストから Red を作る
- **Red-Green-Refactor**: 未設定化の保存経路を固めてから UI を載せる

## 見積もり
3 ストーリーポイント (要チームでの見積もり)

## 技術的考慮事項
- 依存関係: なし。既定フォールバック (GeminiProvider)、保存ガード (settingsPipeline)、i18n パイプラインは既存
- テスタビリティ: モデル不在系判定は provider 非依存の純関数として utils に置く。UI は既存ビューの拡張で、worker も外部通信も新規に不要
- 非機能要件: 外部通信の追加なし (動的取得をしない)。権限と CSP の変更なし。既定値の更新もしない (四半期レビューの管轄)

## 実装者向け注記

### 現状コードの確認
(着手前に必ず実行すること)
```bash
sed -n '40,60p' src/utils/storage/defaults.ts                     # モデル既定の SSOT (四半期レビュー管理)
sed -n '100,115p' src/background/ai/providers/GeminiProvider.ts   # 既定フォールバック (?? は空文字を拾わない点に注意)
sed -n '95,110p' src/background/ai/providers/OpenAIProvider.ts    # generic 系のフォールバック (カタログ defaultModel)
sed -n '235,262p' src/dashboard/settingsPipeline.ts               # 空欄保存ガード (isProviderConnectionField)
sed -n '60,75p' src/utils/settingsFormBinding.ts                  # ガードの判定表
sed -n '115,175p' src/dashboard/aiProviderCatalogView.ts          # generic ブロックの input ヘルパ (モデル欄の置き場所)
grep -n "testConnection" src/background/ai/providers/GeminiProvider.ts
```

### 実装手順
1. モデル不在系判定ユーティリティを utils に追加 (provider 非依存の純関数)。not found 系のコード/文言で、かつエラー文に保存済みモデル ID が含まれるときだけ true とする
2. 保存経路: リセットは「キーの削除」として表現する。設定保存パイプライン 1 本道に乗せるなら、モデル欄に意図マーカー (data 属性等) を付けて settingsPipeline が保存ガードに先立って削除を許可する方式が安全 (ストレージ直書きの別経路を作らない)。書き込みは既存の保存経路 (楽観ロック込み) を使う
3. aiProviderCatalogView のモデル欄 (input ヘルパ) にリセットボタンを追加。data-i18n + ja/en locale 追加、aria-label は既存の a11y ブロックの型に合わせる。defaults.ts の既定が空文字の modelKey ではボタンを出さない
4. 接続テスト結果表示に案内を追加: 判定ユーティリティが true のとき「モデル名が廃止されている可能性」とリセットアクションを出す
5. locale 追加後 `npm run check-i18n`、全体は `npm run validate`

### 落とし穴
- **未設定化はキー削除で行う**: `??` は空文字をフォールバックしない (`GeminiProvider.ts:109-110`)。空文字を保存すると provider が空のモデル名を使い、URL パスセグメント検査 (`buildModelPathSegment`) で要約が必ず失敗する
- **保存ガードを壊さない**: settingsPipeline の空欄保護は、フォーム崩れで provider 接続欄が全消去される過去の regression を防ぐためのもの。リセットは明示アクションだけがガードを通る設計にする
- **モデル不在判定の誤案内を避ける**: モデル ID がエラー文に含まれることを条件にする。汎用 404 (base URL 間違い等) まで「モデルが廃止」と案内すると利用者を誘導ミスする
- user-facing 文言は必ず data-i18n (ja/en 同時追加)。漏れると `npm run check-i18n` が落ちる
- gemini の接続テストは実推論で確認する方式 (メタデータ取得ではない)。案内は失敗メッセージの分類で付ける
- git 操作禁止、実時間待ち禁止 (テスト)

### 範囲
- 含める: generic ブロック (gemini / openai / openai-official / openai2 / lm-studio / ollama) のモデル欄リセット、接続テストの復旧案内、未設定フォールバック源の整合と pin
- 含めない: 動的モデル取得 (ListModels / models.dev ダイアログの gemini 拡張)、既定モデルの世代更新判断 (四半期レビュー pbi/2026-11-07 の管轄。次回 2027-01 で Gemini 4 Hydrogen を価格性能比較候補に)、openai-compatible (models-dev ブロック、既定空) と built-in-ai (モデル概念なし)

## Definition of Done
- [ ] 全 BDD シナリオが自動テストとして実装されパスする
- [ ] npm run validate が緑
- [x] コードレビュー完了 → セルフレビュー実施 (2026-12-02)。Major 1 件 (マーカー後手入力の握りつぶし) と Suggestion 2 件 (同値時の案内 skip、role="status") を修正。残り 2 件はフォローアップ (実装メモ参照)
- [ ] リファクタリング完了 (グリーン後)
- [x] ドキュメント更新の要否判定: FAQ / SETUP_GUIDE のモデル欄説明に「空欄は推奨モデルに追従」を追記するか判定 → 判定結果: FAQ Q18 / Q40 と SETUP_GUIDE の Gemini 節に追記。「空欄で既定に戻る」では実挙動と異なる (保存ガードが旧値を保護する) ため、「推奨モデルに戻す」の操作として記載
- [ ] ロールバック手段: ボタンと案内の撤去で現行に戻る (1 コミット)

## 引き継ぎ
状態: 完了。PR #231 マージ済み (2026-12-02、merge commit a827a1e6、通常マージ)。issue #221 は調査返信 (issuecomment-7344215399) ののちクローズ済み。ブランチ (ローカル / リモート) 削除済み。残タスク: リリース後の実 API 手動確認 (リセット → 保存 → 接続テスト成功、Chrome load)。
- issue #221 への返信方針: 既定は v6.3.2 から gemini-3.1-flash-lite / 報告の 1.5 は旧保存値 / 動的取得は選択ポリシーが腐るため不採用 / 本 PBI で復旧導線を提供
- 関連: 四半期レビュー PBI (pbi/2026-11-07-backlog-ai-model-review.md、次回 2027-01)。同レビューの Gemini 比較候補: Gemini 4 Hydrogen ($1.50/$7.50、free tier あり、Gemini 4 最安だが現行既定比 5〜6 倍)。チェックリスト 1 にカタログ `defaultModel` の点検追加を提案する
- models.dev ダイアログの gemini 拡張は、同梱アセットに google が未収録のため、アセット更新手順とセットで別途検討

## 実装メモ (2026-12-02、ブランチ fix/issue-221-model-reset-guidance)
- **未設定化の表現は null 書き込み**: 保存の delta-write 契約 (SettingsRepository.setAll の merge) にキー削除 API がなく、別経路の直書きは PBI の方針違反のため、`gemini_model: null` を書く。`??` 読みでは null と未存在は等価で、フォーム読み込みは null をスキップしてプレースホルダを見せるため利用者からは「未設定」に見える
- **保存ガードの調整**: 空欄保存ガード (settingsPipeline) はマーカー付きキーを例外として通し、逆に「保存済み null を空抽出値で上書き」を防ぐため curPresent 判定で null を保護対象に変更 (null は意図的な既定追従状態)
- **整合の実装**: カタログ openai / openai2 の defaultModel を defaults.ts 値へ変更 (openai/gpt-oss-20b、llama3)。`resolveRecommendedModel` を providerCatalog に追加し、providerCatalog.test.ts が pin。openaiModelPlaceholder (ja/en) も openai/gpt-oss-20b に整合
- **案内の実装**: aiTestRunner の renderResult がプロバイダ行の後に modelNotFoundGuidance を出す (単一プロバイダのサマリ経路もカバー)。判定は utils/modelNotFoundError.ts (純関数)。ボタンは modelReset.ts の意図マーカーを付けるだけでストレージに書かず、次の保存 (保存ボタン、TEST_AI の prepare 保存) で適用
- golden スナップショット (aiProviderCatalogView.golden.test.ts.snap) はボタン追加の意図的変更として更新
- `npm run validate` 緑 (19,544 テスト / 1,394 ファイル、文字種検査含む)

## レビュー修正 (2026-12-02、PR #231 セルフレビュー)
- **マーカー後の手入力を尊重**: リセット クリック後に手でモデル名を入れて保存すると、旧実装は抽出値を無条件に null で上書きし入力が黙って消えた。マーカー + 空欄 (または抽出なし) のときだけ null 化し、非空抽出は通常の保存値として扱う。pin テスト追加
- **同値なら案内しない**: テスト済みモデルが推奨モデルと同値のときは復旧案内を出さない (リセットが同値への書き戻しになり、既定値自体の退役の将来ケースで行き止まりの案内になるため)
- **動的状態の読み上げ**: 案内行とヒントに role="status" (WCAG 4.1.3)。golden スナップショット再更新
- 未適用 (フォローアップ): 保存成功後のヒント折り畳み、Settings 型の model キー `string | null` 化 (キャスト書き込みと型の乖離解消)
- validate 出力の「test type errors grew: 3 > pinned 2」は type-test-baseline.test.ts が評価する期待値メッセージの echo (実ゲートは「0 (pinned 0)」でパス)。grep で実ゲート行と混同しないこと
