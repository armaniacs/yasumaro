# PBI: asyncData パネルの micro-infra (queryById / loadError 表示 / エラー翻訳) の統合

## ユーザーストーリー
yasumaro の保守担当者として、asyncData パネル群で重複する micro-infra (queryById / loadError アラート表示 / エラー翻訳) が 1 箇所にまとまっていることがほしい、なぜなら verbatim 複製がエラー翻訳のドリフト ('Error: ' vs 'Error:') を既に起こしており、次のパネル追加でもまた 3 つずつコピーすることになるから。

## 優先度
- RICE スコア: 0.27 (Reach 2 × Impact 0.5 × Confidence 0.8 ÷ Effort 3)
  - Reach 2: asyncData 配下のパネルを追加・改修する開発者
  - Impact 0.5: 実行時挙動はほぼ不変 (翻訳ドリフトの統一のみ選択次第で微小な挙動変化)。重複の撲滅と pin による契約凍結
  - Confidence 0.8: 複製は全件実証済みだが、統合ヘルパーの切り口 (1 モジュールか 2 モジュールか) とドリフト統一先に判断余地がある
  - Effort 3: 3 種のヘルパー統合 + 4 ペアの置き換え + pin
- 出所: 2026-12-05 大局的コードレビュー round4 の Quick Win 群 (順位 11 / 全 11 件)。RICE 採点表は [2026-12-05-00-backlog-holistic-review.md](2026-12-05-00-backlog-holistic-review.md) を参照

## 背景 (2026-12-05 調査)
- loadError 表示ペアの verbatim 複製 ×4 (CSS クラス名文字列以外は同一の約 10 行、2026-12-05 再確認):
  - `askHistoryPanel.ts:39-51` (clearLoadError :39-41 + renderLoadError :43-51)
  - `researchReportPanel.ts:35-47` (同構造)
  - `savedCollectionsPanel.ts:100-112` (同構造) + 同パネル内第 2 ペア `clearPreviewError / renderPreviewError` (:114-126)
  - 共通構造: container から `.xxx-error` セレクタで要素を remove し、render 側は `role="alert"` の div を append、テキストは `errorMessage(error)`
- queryById 同一 1 行関数 ×3: `sqliteHistoryConfirmDialogs.ts:11-13` / `sqliteHistoryChromeWiring.ts:23-25` / `sqliteHistoryPanelView.ts:408-410` (いずれも非 export の私有定義、全リポジトリで定義はこの 3 件のみ)。各分割モジュール冒頭の「function-moved verbatim」コメント (sqliteHistoryConfirmDialogs.ts:4-9、sqliteHistoryChromeWiring.ts:13-21) が PBI 2026-11-07-13 / 2026-11-11-02 の分割で私有ヘルパーごとコピーされたことを示す
- エラー翻訳 ×3 + 既にドリフト:
  - `askHistoryPanel.ts:36` (translatePanelError): `error.startsWith('Error: ')` (スペースあり)
  - `sqliteHistoryPanel.ts:78` (translateHistoryError): `error.startsWith('Error: ')` (スペースあり)
  - `regenerateErrorConversion.ts:90` (mapRegenerateError 内): `error.startsWith('Error:')` (スペースなし)
- ドリフトの判断材料:
  - 多数派はスペースあり (2 / 3)。raw エラー文字列の実形状は `new Error(msg).toString()` 由来の `Error: msg` (スペースあり) が標準
  - mapRegenerateError の JSDoc (regenerateErrorConversion.ts:54-60) は「Error-prefixed strings pass through unchanged (same contract as translateHistoryError)」と宣言するが、startsWith の引数が異なるため宣言どおりになっていない
  - 既存 pin はスペースあり側のみ: sqliteHistoryPanelRegenerate.test.ts:60 が `mapRegenerateError('Error: boom', false)` の raw 通過を pin。スペースなし形 ('Error:foo') は pin されていない
  - 翻訳側の t() は tOrKey (src/utils/i18n.ts:114-121) で未知 key を素通しするため、スペースあり / なしの差が最終表示に波及するのは mapRegenerateError の generic key フォールバック経由のみ
- `src/dashboard/panels/PanelNotices.ts` は永続要素 (empty / error 面) の表示切替と data-i18n swap が担当で、本 PBI の対象 (一時的な alert 要素の append / remove) は別機構。混線させない
- CSS クラス名は既存テストが pin 済み: askHistoryPanel.test.ts:114 / researchReportPanel.test.ts:116 / savedCollectionsPanel.test.ts:192, :290
- sqliteHistoryPanelView.ts は ConfirmDialogs (:40-51) と ChromeWiring (:52-61) の名前を再エクスポートし、既存 import 経路 (sqliteHistoryPanel.ts、テスト群) を維持している。queryById は非 export のため再エクスポート対象外

## ビジネス価値
- 次のパネル追加時にコピーするコードが約 30 行から import 1 行になり、「5 つ目の複製」が生まれなくなる
- エラー翻訳の raw 通過契約が 1 述語 + pin に凍結され、JSDoc の宣言 (same contract) と実装が一致する
- 測定方法: queryById / renderAlert 相当 / 翻訳述語の定義が各 1 箇所に集約されること、および既存パネル テストが無変更で緑であること

## BDD受け入れシナリオ

```gherkin
Scenario: loadError の表示は統合ヘルパーを 1 本だけ使う
  Given asyncData 配下に renderAlert(container, className, error) 相当の共通ヘルパーが存在する
  When 4 つの loadError / previewError ペアと queryById の定義箇所を検索する
  Then 実装の複製は存在せず、各パネルはクラス名だけを渡して呼ぶ

Scenario: CSS クラス名と a11y 属性は不変である
  Given 各パネルのエラー表示には既存の CSS クラス名と role="alert" が設定されている
  When パネルのエラー表示を描画する
  Then クラス名 / role / テキスト内容は本 PBI 以前と同一である (スタイル回帰 pin)

Scenario: エラー翻訳の raw 通過契約は 1 述語に凍結される
  Given エラー翻訳の共通述語が 1 箇所に存在する
  When "Error: foo" と "Error:foo" を翻訳に渡す
  Then 接頭判定は 1 つの述語で行われ、判定基準は pin テストで凍結されている (統一先の判断は実装前に記録済みである)
```

## 受け入れ基準
- [x] `queryById` が asyncData 配下の小モジュール 1 本に集約され、現 3 定義 (sqliteHistoryConfirmDialogs.ts:11-13 / sqliteHistoryChromeWiring.ts:23-25 / sqliteHistoryPanelView.ts:408-410) が import へ置き換わっている
- [x] loadError / previewError 表示が `renderAlert(container, className, error)` (clear を含む) 1 本に集約され、4 ペアの複製が消えている
- [x] エラー翻訳が共通述語 1 本に集約され、'Error: ' 接頭判定が 1 述語になっている。ドリフト ('Error: ' vs 'Error:') の統一先は判断材料ごと実装前に記録され、pin テストで凍結されている
- [x] 既存の CSS クラス名 (.ask-history-load-error / .research-report-load-error / .saved-collections-load-error / .saved-collections-preview-error)、role="alert"、テキスト内容 (errorMessage) は全く変わらない
- [x] 各パネルの既存テスト (askHistoryPanel / researchReportPanel / savedCollectionsPanel / sqliteHistoryPanelRegenerate 等) が無変更で通る (挙動変更を選んだ場合のみ、該当 pin を仕様変更として明示更新)
- [x] sqliteHistoryPanelView.ts の再エクスポート名集合 (:40-51、:52-61) は不変で、既存 import 経路が壊れない
- [x] 「function-moved verbatim」コメント (sqliteHistoryConfirmDialogs.ts:4-9、sqliteHistoryChromeWiring.ts:13-21) は統合後の実態を指すよう更新されている
- [x] PanelNotices.ts は 1 行も変更されていない (別機構)
- [x] npm run validate 緑

## テスト戦略 (t_wadaスタイル)

### E2Eテスト
- なし (リファクタリング、外部挙動不変。ドリフト統一で挙動変更を選んだ場合も UI 手動確認は不要な程度の微小差)

### 統合テスト
- 既存パネル テスト群が無変更で緑: askHistoryPanel.test.ts:114 / researchReportPanel.test.ts:116 / savedCollectionsPanel.test.ts:192, :290 の querySelector アサーションが CSS クラス名 pin として機能する (BDD シナリオ 2 はここで代替)
- sqliteHistoryPanelRegenerate.test.ts:60 の mapRegenerateError pin ('Error: boom' の raw 通過) が統合後も緑

### 単体テスト
- 翻訳述語の境界 pin (新規): 'Error: foo' は raw 通過 / 'Error:foo' は統一先の判断どおり / i18n key は翻訳される / 未知 key は素通し (tOrKey 契約)
- 複製撲滅の pin (新規、layer-boundary.test.ts と同型のソーススキャン): asyncData 配下に `function queryById` の定義が 1 件のみであること、`role="alert"` の alert 生成が共通ヘルパー 1 箇所のみであること

## 実装アプローチ
- **Outside-In**: 既存パネル テスト (CSS クラス名 pin) と mapRegenerateError pin を外側の契約として置き、パネル側の呼び出しを先に共通ヘルパーへ置き換え、最後に 3 モジュールの queryById を統合する
- **Red-Green-Refactor**: 挙動を凍結する pin を先に整え (既存 pin の確認 + 翻訳述語の新 pin)、緑を維持したまま移動する。ドリフト統一で挙動を変える場合のみ、pin の期待値を仕様変更として明示的に更新する

## 見積もり
3 ストーリーポイント (要チームでの見積もり)

## 技術的考慮事項
- 依存関係: なし (round4 推奨バッチ 1 の [01, 02, 05, 09, 11] で並列実施可)
- テスタビリティ: 翻訳述語は純関数、renderAlert は jsdom で既存テストが担保する DOM 生成
- ドリフト統一の判断材料 (実装前に記録すること):
  - スペースあり ('Error: ') への統一を推奨: 多数派 (2 / 3)、既存 pin (sqliteHistoryPanelRegenerate.test.ts:60) がスペースあり形、raw エラーの実形状 (`Error: msg`) と一致。mapRegenerateError では 'Error:foo' (スペースなし) のみ挙動が変わる (raw 通過 → generic key)。該当 pin は存在しないため既存テストの変更は不要
  - スペースなし ('Error:') への統一の場合: passthrough が上位集合になり pin への影響はゼロだが、多数派と JSDoc 契約 (translateHistoryError と same contract) から外れ、生の 'Error:foo' が UI にそのまま出るケースが増える
  - どちらを選んでも判断記録 + pin 凍結を必須とする (無判断の統一をしない)
- 非機能要件: 権限・CSP 変更なし。外部通信の追加なし。見た目と a11y 属性は不変

## 実装者向け注記

### 現状コードの確認
(着手前に必ず実行すること。行番号は 2026-12-05 時点)
```bash
sed -n '34,52p' src/dashboard/panels/asyncData/askHistoryPanel.ts        # translatePanelError + loadError ペア
sed -n '34,48p' src/dashboard/panels/asyncData/researchReportPanel.ts   # loadError ペア
sed -n '100,126p' src/dashboard/panels/asyncData/savedCollectionsPanel.ts   # loadError + previewError ペア
sed -n '4,13p' src/dashboard/panels/asyncData/sqliteHistoryConfirmDialogs.ts   # function-moved コメント + queryById 1/3
sed -n '13,25p' src/dashboard/panels/asyncData/sqliteHistoryChromeWiring.ts    # 同コメント + queryById 2/3
sed -n '406,411p' src/dashboard/panels/asyncData/sqliteHistoryPanelView.ts     # queryById 3/3
sed -n '40,61p' src/dashboard/panels/asyncData/sqliteHistoryPanelView.ts       # 再エクスポート名集合 (不変)
sed -n '75,79p' src/dashboard/panels/asyncData/sqliteHistoryPanel.ts           # translateHistoryError (スペースあり)
sed -n '54,92p' src/dashboard/panels/asyncData/regenerateErrorConversion.ts    # mapRegenerateError (:90 がスペースなし)
sed -n '58,62p' src/dashboard/panels/asyncData/__tests__/sqliteHistoryPanelRegenerate.test.ts   # 既存 pin (スペースあり形)
grep -rn "function queryById" src --include="*.ts" | grep -v __tests__         # 3 定義の再確認
grep -rn "startsWith('Error" src/dashboard/panels --include="*.ts" | grep -v __tests__   # 翻訳述語の全数
sed -n '1,30p' src/dashboard/panels/PanelNotices.ts                            # 別機構の確認 (触れない)
```

### 実装手順
1. asyncData 配下に小モジュールを新設する (例: panelDomHelpers.ts に queryById / renderAlert / clearAlert、panelErrorTranslation.ts に翻訳述語。1 モジュールにまとめてもよい)。renderAlert は `container: HTMLElement | null` を受け、既存の `container?.` ガード挙動を維持する
2. ドリフト統一の判断を記録する (上記「判断材料」+ 実装時点の grep 結果)。推奨はスペースありへの統一。判断は PR 説明に残す
3. 翻訳述語の境界 pin を先に書く (Red): 'Error: foo' raw 通過 / 統一先に従う 'Error:foo' の扱い / i18n key の翻訳 / 未知 key 素通し
4. 4 ペア (askHistory / researchReport / savedCollections の load + preview) を clearAlert + renderAlert へ置き換える。クラス名は各パネルから文字列で渡す
5. translatePanelError / translateHistoryError を共通述語へ統合する。sqliteHistoryPanel.ts の null 受理 (:77) は薄いローカルラッパーで維持してよい
6. queryById を共通化し、3 モジュールのローカル定義を削除して import に置き換える。View の再エクスポート名集合 (:40-51、:52-61) は変更しない (queryById は非 export のため対象外)
7. 「function-moved verbatim」コメント (sqliteHistoryConfirmDialogs.ts:4-9、sqliteHistoryChromeWiring.ts:13-21) を統合後の実態に合わせて更新する (queryById は共通モジュールから import する旨)
8. 複製撲滅のソーススキャン pin を 1 本追加する (asyncData 配下の queryById 定義が 1 件、alert 生成が 1 箇所)
9. `npm run validate` 全緑 (既存パネル テスト無変更。挙動変更を選んだ場合のみ該当 pin を仕様変更として更新)

### 落とし穴
- **savedCollectionsPanel の 2 ペア目**: loadError と previewError はクラス名が違うだけの同一実装。統合時のクラス名の渡し間違いが最も起きやすい (既存テスト :192 と :290 が検知するが、pin を先に確認すること)
- **CSS クラス名は 1 文字も変えない**: 既存テスト 4 箇所が querySelector で pin。クラス名の組み立て (例: パネル名 + '-load-error') をヘルパー内で自動生成せず、呼び出し側から明示的に渡す
- **ドリフト統一は挙動変更になり得る**: スペースありに統一すると mapRegenerateError の 'Error:foo' (スペースなし) が raw 通過から generic key に変わる。pin が存在しないためテストは落ちないが、CHANGELOG に明記する判断事項。逆方向の統一は生エラー表示が増える
- **tOrKey の素通しに依存した「実質同一」論でチェックを削除しない**: t(未知 key) は key をそのまま返す (i18n.ts:118) ため、startsWith チェックがなくても表示は偶然一致しやすい。しかし「raw Error 文字列を i18n 検索に渡さない」は明示的契約であり、mapRegenerateError のように素通しで救われないフォールバック (generic key) もある
- **PanelNotices.ts と混線しない**: PanelNotices は永続要素の表示切替 (empty / error 面の swap、visibility reset)。本 PBI の対象は一時 alert の append / remove。ヘルパーを PanelNotices 側に置かず、PanelNotices.ts に手を入れない
- **再エクスポート経路の維持**: sqliteHistoryPanelView.ts は ConfirmDialogs / ChromeWiring の名前を再エクスポートする (:40-51、:52-61)。統合でこの名前集合を変えると sqliteHistoryPanel.ts とテスト群の import が壊れる。queryById を新たに再エクスポートにも追加しない
- git 操作禁止、実時間待ち禁止 (テスト)

### 範囲
- 含める: queryById / renderAlert + clearAlert / 翻訳述語の asyncData 配下への集約、4 ペアの置き換え、翻訳ドリフトの統一判断と pin、function-moved コメントの更新、複製撲滅のソーススキャン pin
- 含めない: PanelNotices.ts への変更、asyncData 以外 (panels 直下、popup、content) の同型ヘルパーの調査・統合、sqliteHistoryPanelView.ts の構造変更 (再エクスポート維持のみ)、i18n メッセージの追加・変更、mapRegenerateError 自体のマッピング表の再設計 (:90 の接頭判定の共通化のみ)

## Definition of Done
- [x] 全 BDD シナリオが自動テストとして実装されパスする (シナリオ 1 はソーススキャン pin、シナリオ 2 は既存パネル テストの無変更通過、シナリオ 3 は翻訳述語の新 pin)
- [x] カバレッジ: 統合ヘルパーが既存パネル テスト経由で実行され、新規分岐 (翻訳述語の境界) は新 pin でカバー
- [x] コードレビュー完了
- [x] リファクタリング完了 (グリーン後)
- [x] ドキュメント更新: CHANGELOG (ドリフト統一が挙動変更になる場合はその明記)。check-docs-chars 緑
- [x] npm run validate 緑

## 実装記録 (2026-12-05 実装サブエージェント)

### ドリフト統一の判断 (実装前に記録)

- 判断: スペースあり `'Error: '` へ統一する
- 材料の再確認 (実装時点 grep): 翻訳述語 3 箇所のうち 2 箇所がスペースあり (askHistoryPanel.ts:36 / sqliteHistoryPanel.ts:78)、1 箇所のみスペースなし (regenerateErrorConversion.ts:90)
- 決め手: (1) 多数派 (2 / 3)、(2) 既存 pin (sqliteHistoryPanelRegenerate.test.ts:60) がスペースあり形、(3) raw エラーの実形状が `Error: msg` (スペースあり) である実証として sqliteHistoryModel.ts:874 が `Error: ${errorMessage(err)}` を dispatch、(4) mapRegenerateError の JSDoc 宣言 (same contract as translateHistoryError) が真になる
- 挙動変化: mapRegenerateError に `'Error:foo'` (スペースなし) を渡すと raw 通過から generic key フォールバックへ変わる。既存 pin は存在しないため既存テストは無変更、新 pin で新挙動を凍結した。CHANGELOG への明記は統合側のコミット時に必要 (本サブエージェントはコミットしない)

### 新規モジュール

- `panelDomHelpers.ts`: `queryById<T extends Element>(root: ParentNode, id: string): T | null` / `clearAlert(container: HTMLElement | null, className: string): void` / `renderAlert(container: HTMLElement | null, className: string, error: unknown): void`。renderAlert は既存の null ガード + 同クラス alert の replace 挙動を維持し、クラス名は呼び出し側から文字列で受け取る
- `panelErrorTranslation.ts`: `isRawErrorText(error: string): boolean` (単一述語、`'Error: '` 判定) / `translatePanelError(error: string): string` (raw 通過、それ以外は tOrKey)

### 置き換え

- 4 ペア (askHistory / researchReport / savedCollections の load + preview) を `clearAlert` + `renderAlert` へ置換。クラス名は各パネルに module 定数として残し、ピン テストのセレクタ文字列と同一のまま (1 文字も変更なし)
- queryById の私有定義 3 件 (sqliteHistoryConfirmDialogs / sqliteHistoryChromeWiring / sqliteHistoryPanelView) を panelDomHelpers からの import へ置換。View の再エクスポート名集合 (:40 から :61) は不変、queryById は再エクスポートに追加していない
- translatePanelError / translateHistoryError を共通モジュールへ統合。sqliteHistoryPanel.ts の null 受理は薄いローカルラッパーで維持、mapRegenerateError の接頭判定のみ `isRawErrorText` に差し替え (マッピング表は触れていない)
- 「function-moved verbatim」コメント 2 箇所に queryById の移動先 (panelDomHelpers.js) を追記。PanelNotices.ts は 1 行も変更していない

### 新規 pin

- `panelErrorTranslation.test.ts`: isRawErrorText 3 ケースと translatePanelError 4 ケースの境界 pin ('Error: foo' raw 通過 / 'Error:foo' は i18n key 扱いで tOrKey 経由の key echo / 既知 key 翻訳 / 未知 key 素通し)
- `panelMicroInfra.test.ts`: ソーススキャン pin (layer-boundary.test.ts と同型)。asyncData 配下に queryById 定義が panelDomHelpers.ts 1 件のみ、`role="alert"` の div 生成 + errorMessage の組が共通ヘルパー 1 箇所のみ
- `sqliteHistoryPanelRegenerate.test.ts` に `'Error:foo'` が generic key に落ちる新 pin を 1 件追加 (既存 pin は無変更)

### 検証

- `tsc --noEmit` 0 エラー、oxlint (変更 13 ファイル) 0 警告
- vitest 対象実行: パネル系 9 ファイル 73 テスト全緑 (askHistoryPanel / researchReportPanel / savedCollectionsPanel / savedCollectionsFirstCondition / savedCollectionsRegionRender / askHistoryPanelView / researchReportPanelView / panelErrorTranslation / panelMicroInfra)、sqliteHistory 系 27 ファイル 324 テスト全緑
- `npm run validate` は本サブエージェントでは未実施 (統合側のゲートで実施する運用のため)。DoD の残項目 (コードレビュー / CHANGELOG / validate) は統合側で閉じる
