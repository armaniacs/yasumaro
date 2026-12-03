# PBI: デイリーノートのファイル名テンプレート化 (保存先 2 欄化) とプレビュー・プリセット

## ユーザーストーリー
Obsidian の Daily Notes 利用者として、デイリーノートのファイル名を自分の vault の命名規則に合わせたい、なぜなら年月日フォルダでの整理や用途・アプリ名付きのファイル名 (`YYYY-MM-DD-Yasumaro.md` 等) を使う運用では、現在の固定ファイル名 (`YYYY-MM-DD.md`) では既存の構成に保存できず、vault 側の再整理か保存後の手動移動が必要になるから (issue #226)。

## 優先度
- RICE スコア: 1.8 (Reach 3 × Impact 2 × Confidence 0.9 ÷ Effort 3)
  - Reach 3: デイリーノート記録は本拡張の中核ユースケースで、保存先設定は全利用者が持つ
  - Impact 2: これまで不可能だった vault 構成への参加を可能にする。既定は空 (= 従来動作) のため既存運用を壊さない
  - Confidence 0.9: 置換・サニタイズの機械は既存 buildDailyNotePath の再利用で、issue の例がそのまま設定で実現する形。直接の利用者要望
  - Effort 3: 設定キー新設 (複数箇所の配線) + エンドポイント 1 箇所 + UI (2 欄目 / プレビュー / プリセット) + ドキュメント
- 出所: GitHub issue #226「Obsidian デイリーノートのファイル名をカスタマイズしたい」(2026-11-28)。Linear DEV-98 連携済み、2026-12-02 に assign

## 背景 (2026-12-03 調査)
- フォルダ部分は既にプレースホルダー対応済み: buildDailyNotePath (src/utils/dailyNotePathBuilder.ts:67-93) が YYYY / MM / DD の置換と sanitizePathComponent によるサニタイズを担う。UI の help text も案内済み (entrypoints/options/index.html:421-422、docs/OBSIDIAN_SETUP_GUIDE.md:62-64)。プレースホルダーの発見可能性は PBI 2026-09-03-08 で改善済み
- ファイル名はハードコードが非対応の正体: ENDPOINTS.dailyNote (src/background/obsidianClient.ts:91-94) が buildDailyNotePath('') を呼び、空入力は常に YYYY-MM-DD を返す (dailyNotePathBuilder.ts:81) ため、ファイル名が設定の影響を一切受けない
- 設定キー新設の配線箇所: src/utils/storage/types.ts:52 (キー定義) と :388 (型) / src/utils/storage/defaults.ts:45 (既定値) / src/utils/storage/restorableSettings.ts:144 (復元時型検証) / src/utils/settingsExportImport.ts:278 (エクスポート許可リスト) / src/utils/settingsSchemas.ts:31 (UI スキーマ SSOT)
- 年を zero-pad しない仕様は PBI 2026-09-28-11 で pin (既存ユーザーの daily note path が変わるため触らない)
- `{{date}}` 等の二重波括弧は現在リテラルで通過する (src/background/__tests__/recordingPipeline-whitelist-bypass.test.ts:83 が fixture)。`{{date:...}}` 記法の導入はこの挙動を変えるため非互換になる
- 保存時バリデーションの枠組みと堅牢化済みサニタイザは PBI 2026-12-03-01 が提供する (本 PBI はその上に載る)
- e2e が obsidian_daily_path: '' を注入 (testDir/e2e/archive-recommended-verification.spec.ts:303、recording-traceId.spec.ts:103) ― 既定空欄の新キーは影響しない

## ビジネス価値
- vault 側の既存の Daily Notes 構成 (年月日フォルダ、用途・アプリ名付きファイル名) にそのまま参加でき、保存後の手動移動が不要になる
- 2 欄分離により既存欄の再解釈が一切発生せず、互換性を構造的に保証できる (Obsidian 本家 Daily Notes の「New file location」+「Date format」と同じ mental model)
- プレビューにより、保存前に実際のパスが分かる (2026-09-03-08 の発見可能性改善の直系)
- 測定方法: issue の例 (Journal/YYYY/MM/DD + YYYY-MM-DD-Yasumaro) が設定だけで実現すること、および既存設定からの生成 URL 不変 pin

## BDD受け入れシナリオ

```gherkin
Scenario: 年月日フォルダとアプリ名付きファイル名で保存できる
  Given 保存先フォルダに "Journal/YYYY/MM/DD" が、ファイル名テンプレートに "YYYY-MM-DD-Yasumaro" が保存されている
  When 2026年2月4日の訪問を記録する
  Then Journal/2026/02/04/2026-02-04-Yasumaro.md が読み書きされる

Scenario: ファイル名欄が空なら従来と同一のパスになる
  Given 保存先フォルダに "092.Daily" が、ファイル名テンプレートが未設定である
  When 本日の訪問を記録する
  Then 092.Daily/2026-12-03.md が読み書きされ、本 PBI 以前と同一である

Scenario: 拡張子なしのテンプレートには .md が付与される
  Given ファイル名テンプレートに "YYYY-MM-DD-Yasumaro" が保存されている
  When 本日の訪問を記録する
  Then 実効ファイル名は 2026-12-03-Yasumaro.md として解決される

Scenario: .md で終わるテンプレートは二重付与されない
  Given ファイル名テンプレートに "YYYY-MM-DD.md" が保存されている
  When 本日の訪問を記録する
  Then 実効ファイル名は 2026-12-03.md である (.md.md にならない)

Scenario: ファイル名欄の不正値は保存時に拒否される
  Given 設定画面でファイル名テンプレートを編集している
  When "../x" または "a/b" を入力して保存する
  Then 保存は拒否され、エラーが表示される

Scenario: 入力中の実パスがプレビューされる
  Given 保存先フォルダとファイル名テンプレートに値がある
  When いずれかの欄を編集する
  Then 本日の日付で解決した実パス例が入力欄の下に表示される
```

## 受け入れ基準
- [x] 新設定 obsidian_daily_filename (string、既定 '') が types.ts / defaults.ts / restorableSettings.ts / settingsExportImport.ts / settingsSchemas.ts に配線される (settingsExportImport は REQUIRED_EXPORT_KEYS 派生からの除外として ADDITIVE_EXPORT_KEYS に追加。旧 1.1.0 バックアップの import 可否を往復テストで pin)
- [x] ファイル名解決は buildDailyNotePath を再利用した utils の SSOT 関数 (空入力は YYYY-MM-DD、末尾 .md の大小文字無視判定で付与、二重付与なし) で行う (resolveDailyNoteFilename)
- [x] ENDPOINTS.dailyNote の .md ハードコードが撤去され、ファイル名が設定由来になる (拡張子の付与知識は解決関数に 1 箇所のみ)
- [x] 既存設定値 × ファイル名未設定の全組み合わせで生成 URL が本 PBI 以前と byte 一致 (互換 pin。obsidianClient.test.ts の既存 URL 断言が無変更で通過、utils レベルで空テンプレート → YYYY-MM-DD.md とフォルダ欄セマンティクス凍結を pin)
- [x] ファイル名欄は 1 セグメント (`/` `\` を拒否)。保存時バリデーションは PBI 2026-12-03-01 の検査 SSOT を再利用 (独自判定を作らない。getUnsafeFilenameReason がパス述語 + 1 セグメント検査の共通 SSOT)
- [x] 2 欄 UI + ライブプレビュー (本日日付で解決、動的更新は aria-live / role="status") + プリセットチップ (標準 / 年月フォルダ / 年月日フォルダ+アプリ名付き)、ja/en i18n (`npm run check-i18n` 緑)
- [x] DiagnosticsCollector にファイル名設定を表示 (不具合報告の材料。snapshots の旧形式互換のため dailyFilename は optional)
- [x] ドキュメント更新 (DESIGN_SPECIFICATIONS.md §9.2 / docs/SETUP_GUIDE.md / docs/OBSIDIAN_SETUP_GUIDE.md / docs/FAQ.md / dev-docs/API_ENDPOINTS.md / CHANGELOG.md、check-docs-chars 緑)
- [x] npm run validate 緑 (19,577 テスト全緑。E2E は実行可能環境のみの条件付きのため、PBI 01 と同じく統合/単体テストで代替)

## テスト戦略 (t_wadaスタイル)

### E2Eテスト
- 設定 2 欄入力から記録までの実パス生成 (実行可能環境のみ。既存 e2e は obsidian_daily_path: '' 注入のまま無変更で通ることを pin)

### 統合テスト
- appendToDailyNote が obsidian_daily_filename を読み、エンドポイント URL に反映すること (obsidianClient.test.ts:915 付近の URL 断言)
- 設定エクスポート / インポートの往復に新キーが含まれること

### 単体テスト
- ファイル名解決関数の境界: 空 / トークン混在 / .md 付き / .MD (大文字・そのまま維持) / .md 二重付与が起きないこと / 1 セグメント強制
- トークン置換順 (YYYY → MM → DD) により YYYY-MM-DD トークンは先行置換で分解されるが結果が同一であることの pin (dailyNotePathBuilder.ts:88-92)
- 互換 pin: 092.Daily / raw/YYYY-MM / 空文字 × ファイル名未設定で URL が本 PBI 以前と byte 一致
- フォルダ欄に .md で終わる値を入れても挙動が変わらないこと (フォルダとして扱われる、セマンティクス凍結の pin)

## 実装アプローチ
- **Outside-In**: 「既存設定 × ファイル名未設定 → URL 不変」の互換 pin を先に作り (現行で緑)、ファイル名欄ありの Red を追加
- **Red-Green-Refactor**: 解決関数 (utils) → エンドポイント配線 (obsidianClient) → 設定キー → UI の順

## 見積もり
5 ストーリーポイント (要チームでの見積もり)

## 技術的考慮事項
- 依存関係: PBI 2026-12-03-01 (保存時バリデーションの枠組みと堅牢化済みサニタイザ) に先行される
- テスタビリティ: 解決関数は date 注入可能な純関数。UI は既存 fieldDescriptor / settingsFormBinding 枠組みの拡張
- 非機能要件: 権限・CSP 変更なし。プレビューは textContent によるプレーンテキスト描画 (innerHTML 不使用)。role="status" (WCAG 4.1.3)

## 実装者向け注記

### 現状コードの確認
(着手前に必ず実行すること)
```bash
sed -n '85,95p' src/background/obsidianClient.ts      # ENDPOINTS.dailyNote (.md ハードコード)
sed -n '250,290p' src/background/obsidianClient.ts    # appendToDailyNote の設定読みと dailyPath 構築
sed -n '60,95p' src/utils/dailyNotePathBuilder.ts     # buildDailyNotePath (空入力 / トークン順)
sed -n '40,50p' src/utils/storage/defaults.ts         # OBSIDIAN_DAILY_PATH 既定
sed -n '25,40p' src/utils/settingsSchemas.ts          # UI スキーマ SSOT
sed -n '415,430p' entrypoints/options/index.html      # dailyPath 欄と help text
grep -n "obsidian_daily_path" src/utils/settingsExportImport.ts src/utils/storage/restorableSettings.ts src/utils/storage/types.ts
grep -rn "buildDailyNotePath" src/background/__tests__ | head -20
```

### 実装手順
1. dailyNotePathBuilder.ts にファイル名解決関数を追加 (buildDailyNotePath 再利用 + 末尾 .md の正規化)。date 注入可能な純関数
2. obsidianClient.ts: appendToDailyNote が obsidian_daily_filename を読み (未設定・空なら従来既定)、解決済みファイル名を ENDPOINTS.dailyNote に渡す。エンドポイントは .md を付与しない (解決関数が正規化済み)。既存フォールバック (DEFAULT_SETTINGS 参照) のパターンに合わせる
3. 設定キー配線 (types / defaults / restorableSettings / settingsExportImport / settingsSchemas の 5 箇所)
4. entrypoints/options/index.html に 2 欄目 (data-storage-key バインディング) + プレビュー + プリセットチップを追加。プレビューは textContent で描画し、入力イベントで本日日付の解決結果を更新
5. PBI 2026-12-03-01 の検査枠組みに obsidian_daily_filename を追加 (sanitizePathComponent 再利用 + 1 セグメント検査)
6. i18n (ja/en) 追加、`npm run check-i18n`
7. 互換 pin テスト → DiagnosticsCollector への表示追加 → ドキュメント更新 (docs-charset 緑) → `npm run validate`

### 落とし穴
- **拡張子付与の単一所有**: 解決関数とエンドポイントの両方が .md を付けると二重付与が起きる。付与は解決関数のみに集約する
- **obsidianClient 系テストのモック**: obsidianClient.test.ts:53 / obsidianClient-mutex.test.ts:53 / obsidianClient-api-key-leak.test.ts:91 が buildDailyNotePath をモジュールごとモックしている。utils に関数を追加したらモックの形が変わり、URL 断言 (obsidianClient.test.ts:915 付近) の期待値も更新になる
- **フォルダ欄は触らない**: フォルダ欄に .md で終わる値を書いても挙動は変わらない (フォルダとして扱われる)。このセマンティクス凍結を pin テストで明示する。フォルダ欄にフルパスを書いていた既存ユーザー向けの案内は FAQ に記載する
- **年の zero-pad 禁止**: PBI 2026-09-28-11 の pin。YYYY は getFullYear の生の幅
- **# と ? のエンコード**: ファイル名に `#` / `?` を入れると vault 側の実名が `Q%23A` のようにエンコードされる (`Q#A` → `Q%23A`。フォルダ欄と同一挙動)。help text に一言あると親切
- **{{...}} は展開しない**: 現行はリテラル通過。展開を始めると既存設定の意味が変わる (互換死守違反)
- **プリセットは入力支援のみ**: フォーム値の設定にとどめ、即保存しない (保存は既存の保存経路で)
- **プレビューの XSS**: 解決結果は textContent で描画。escapeHtml に頼らず要素 API を使う (markdownSanitizer は別責務)
- git 操作禁止、実時間待ち禁止 (テスト)

### 範囲
- 含める: ファイル名テンプレート欄、.md 正規化、ライブプレビュー、プリセット、診断表示、ドキュメント更新
- 含めない: moment 記法 (`{{date:...}}`) ― 現行リテラル通過との非互換になるため。要望が将来出た場合は新記法として別 PBI で検討。時刻トークン (HH 等) ― 1 日 1 ファイル追記モデルを壊すため。ローカル Markdown エクスポートのパス (別系統)。フォルダ欄のセマンティクス変更

## Definition of Done
- [x] 全 BDD シナリオが自動テストとして実装されパスする (年月日フォルダ+アプリ名/空欄同一パス/.md 付与/二重付与なし/保存時拒否は単体+統合テスト、プレビューは dailyNoteFields.test.ts。E2E は実行可能環境のみのため統合テストで代替)
- [x] npm run validate が緑
- [x] コードレビュー完了 (2026-12-03 /code-review。プレビューの実パス不一致を修正、folder/filename の同一 Date 解決、%2f 理由文字列の精緻化を含む)
- [x] リファクタリング完了 (グリーン後。2026-12-03 refactor コミット: composeDailyNotePath 抽出 / filename 述語の raw チェック統合 / DAILY_NOTE_PATH_JUDGES 共有)
- [x] ドキュメント更新済み (check-docs-chars 緑)
- [x] ロールバック手段: 新欄の非表示 + エンドポイントを固定ファイル名へ戻す (1 コミット)

## 引き継ぎ
状態: 完了。PR #232 マージ済み (2026-12-03、merge commit bae8f64、通常マージ)。issue #226 はマージ確認ののちクローズ済み。ブランチ (ローカル / リモート) 削除済み。リファクタリング (グリーン後) も完了。残タスク: リリース後の実環境での記録確認 (ファイル名テンプレート保存 → 実パス記録、ライブプレビューの追従を Chrome load で確認)。完了後に pbi-cleanup でアーカイブ
