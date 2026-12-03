# PBI: デイリーノート保存先の保存時バリデーションとエンコード堅牢化

## ユーザーストーリー
yasumaro の利用者として、デイリーノート保存先に無効なパス (トラバーサル等) を入力したとき、保存の時点でエラーを知りたい、なぜなら現状は保存時バリデーションがなく、問題が記録失敗 (Obsidian への書き込みエラー) まで顕在化せず、原因特定が遅れるから。

## 優先度
- RICE スコア: 1.8 (Reach 2 × Impact 2 × Confidence 0.9 ÷ Effort 2)
  - Reach 2: 保存先パスを保存・変更する利用者全員。PBI 2026-12-03-02 が新設するファイル名欄も同じ検査を共有する
  - Impact 2: 記録失敗という実害の事前防止。台帳に 2026-09 から記録されてきた dailyNotePath %2e%2e hardening (pbi/2026-09-05-00-backlog-future.md:83) の解消
  - Confidence 0.9: 既存 sanitizePathComponent を SSOT として再利用する設計で、判定ずれのリスクが小さい
  - Effort 2: fieldDescriptor の既存枠組みへの行追加と、サニタイザへのデコード後再検査の追加
- 出所: GitHub issue #226「Obsidian デイリーノートのファイル名をカスタマイズしたい」(2026-11-28) の評価対話 (2026-12-03)。確定方針「危険な文字列はそもそも設定できない」は PBI 2026-12-03-02 の前提条件

## 背景 (2026-12-03 調査)
- 保存時バリデーションの対象は fieldDescriptor.ts:155-211 の GENERAL_SETTINGS_FIELDS 7 項目 (protocol / port / obsidianHost / geminiApiVersion / minVisitDuration / minScrollDepth / maxTokens) で、obsidian_daily_path は対象外。保存値は生テキストのまま storage に入り、検証は記録実行時 (buildDailyNotePath → sanitizePathComponent) のみ
- sanitizePathComponent (dailyNotePathBuilder.ts:25-58) は bare ドットセグメント (`.` / `..`)、`../` / `..\` 等のトラバーサル、プロトコルスキーム、絶対パスを拒否し、`#` / `?` をエンコードする (VULN-001 対策)
- 既知の緩み: percent エンコード済みの `%2e%2e` / `%2f` は素通し (dailyNotePathBuilder.test.ts:85 と dailyNotePathBuilder-security.test.ts:96-100 がこの挙動を pin)。sink は URL path (obsidianClient.ts:93) で、攻撃者は自分自身の設定のみを刺せるため脆弱性昇格しないと 2026-09-11 round 5 の sink 追跡で裁定済み。台帳では「hardening として随時可」の状態
- settingsExportImport による設定インポート (UI 外の経路) でも同じ値がそのままストレージに入るため、実行時サニタイザが唯一の防衛線になっている

## ビジネス価値
- 無効なパスが保存された瞬間に UI で分かるため、「記録失敗 → 診断 → 原因特定」の往復がなくなる
- 実行時サニタイザの堅牢化により、設定インポート等 UI 外の経路からもエンコードされたトラバーサル系列が到達できなくなる (defense in depth)
- 測定方法: 無効値入力時に保存が拒否されてエラー表示されること、およびエンコード系の単体テストが全件緑であること

## BDD受け入れシナリオ

```gherkin
Scenario: トラバーサルを含む保存先は保存時に拒否される
  Given 設定画面でデイリーノート保存先を編集している
  When 保存先に "../Notes" を入力して保存する
  Then 保存は拒否され、パスが無効である旨のエラーが入力欄の下に表示される
  And 保存済みの設定値は変更されない

Scenario: エンコードされたトラバーサルも保存時に拒否される
  Given 設定画面でデイリーノート保存先を編集している
  When 保存先に "%2e%2e/%2f" を入力して保存する
  Then 保存は拒否され、エラーが表示される

Scenario: 正当なプレースホルダー入力は保存でき、記録時の生成パスは変わらない
  Given 保存先に "raw/YYYY-MM" が保存されている
  When 本日の訪問を記録する
  Then 生成パスは raw/2026-02 形式であり、本 PBI 以前と同一である
```

## 受け入れ基準
- [ ] obsidian_daily_path が blur / 保存時バリデーションの対象になり、エラー表示要素 (HTML) と ja/en i18n を持つ
- [ ] sanitizePathComponent が、生の値に加えてデコード後の値 (変化がなくなるまでの有限回、上限は実装で明記) に対しても同一の危険検査を行う
- [ ] 危険検査はセグメント単位に一般化する: `/` と `\` で分割した各セグメントが `.` または `..` (trim 後の完全一致) なら拒否。これにより bare ドットセグメント、`../`、デコード後の `%2e%2e`、末尾 `..` が同一の述語で拒否される
- [ ] デコードは URIError (不正シーケンス) で落ちない (raw のまま検査を続ける)
- [ ] 正当な既存値 (既定 092.Daily / raw/YYYY-MM / `.hidden` / `my..dir` / 日本語フォルダ / `%20` 等の無害なエンコード / 末尾スラッシュ / 空セグメント `a//b`) は保存・実行とも従来同一 (pin テスト)
- [ ] 保存時バリデーションは実行時サニタイザと同一 SSOT (判定ロジックの二重実装を作らない)
- [ ] 台帳 (pbi/2026-09-05-00-backlog-future.md:83 の dailyNotePath %2e%2e 項目) を解消済みとして更新
- [ ] npm run validate 緑 (既存の %2e 素通し pin テスト 2 箇所は仕様変更として更新)

## テスト戦略 (t_wadaスタイル)

### E2Eテスト
- 設定画面で無効値を保存するとエラー表示、正当値は保存成功 (実行可能環境でのみ。台帳の前例に従い skip を許容)

### 統合テスト
- settingsPipeline / fieldDescriptor 経由で obsidian_daily_path が検査対象になったこと (blur と保存時の両経路)
- 既存値からの生成パス不変の pin (092.Daily / raw/YYYY-MM / 空文字)

### 単体テスト
- sanitizePathComponent のエンコード系境界: `%2e%2e/%2f`、二重エンコード `%252e%252e`、混在 `..%2f`、大文字 `%2E%2E`、末尾 `..`、不正シーケンス `path%zz`、無害なエンコード `%20` と `%00`
- セグメント分割の境界: `.hidden` / `my..dir` は許容、`a/..` は拒否、空セグメント `a//b` と末尾スラッシュは許容
- デコード後フォームでの 4 カテゴリ (ドットセグメント / トラバーサル / プロトコル / 絶対パス) の再現

## 実装アプローチ
- **Outside-In**: 「無効値が保存から拒否される」統合テストを先に Red で作り、その後サニタイザの堅牢化
- **Red-Green-Refactor**: 危険判定を 1 つの述語に抽出し、raw / decoded の両フォームから呼ぶ構造にする

## 見積もり
3 ストーリーポイント (要チームでの見積もり)

## 技術的考慮事項
- 依存関係: なし (PBI 2026-12-03-02 が本 PBI の検査枠組みを利用する)
- テスタビリティ: 危険判定は純関数。デコードは bounded loop で冪等
- 非機能要件: 権限・CSP 変更なし。外部通信の追加なし

## 実装者向け注記

### 現状コードの確認
(着手前に必ず実行すること)
```bash
sed -n '25,58p' src/utils/dailyNotePathBuilder.ts    # sanitizePathComponent (現行の 4 検査 + エンコード)
sed -n '67,93p' src/utils/dailyNotePathBuilder.ts    # buildDailyNotePath (空入力は YYYY-MM-DD を返す)
sed -n '150,216p' src/dashboard/settings/fieldDescriptor.ts   # GENERAL_SETTINGS_FIELDS (7 項目)
grep -n "GENERAL_SETTINGS" src/dashboard/settingsPipeline.ts  # 位置ペアの対向 (fieldDescriptor と位置一致契約)
sed -n '415,430p' entrypoints/options/index.html     # dailyPath 入力欄と help text
grep -n "dailyNotePath" public/_locales/ja/messages.json public/_locales/en/messages.json
sed -n '93,105p' src/utils/__tests__/dailyNotePathBuilder-security.test.ts   # %2e 素通し pin (更新対象)
sed -n '80,90p' src/utils/__tests__/dailyNotePathBuilder.test.ts             # 同上 pin (更新対象)
```

### 実装手順
1. dailyNotePathBuilder.ts 内で危険判定を 1 つの述語に抽出する: セグメント分割 (`/` と `\`) 後に各セグメントの trim 完全一致が `.` / `..` なら拒否 + プロトコルスキーム + 絶対パス (先頭 `/` `\`)。空セグメントは拒否しない
2. sanitizePathComponent が、生フォームと decodeURIComponent によるデコードフォーム (デコード結果が変化しなくなるまで、上限は定数で明記、例: 3) の両方にその述語を適用する。URIError は握って raw の検査を続ける
3. fieldDescriptor.ts の GENERAL_SETTINGS_FIELDS に obsidian_daily_path の行を追加 (elementId: dailyPath、errorId: dailyPathError)。settingsPipeline.ts の位置ペア契約を崩さない (テーブル冒頭のコメント参照)
4. entrypoints/options/index.html にエラー表示要素を追加し、ja/en locale にエラーメッセージを追加。`npm run check-i18n` で確認
5. 既存 pin テスト 2 箇所 (dailyNotePathBuilder.test.ts:85、dailyNotePathBuilder-security.test.ts:96-100) を「%2e%2e は拒否される」の仕様変更テストへ更新し、無害なエンコード (`%20` 等) が通る pin を追加
6. 台帳 (pbi/2026-09-05-00-backlog-future.md:83) の該当行を解消済みへ更新
7. `npm run validate` 全緑

### 落とし穴
- **判定の二重実装を作らない**: 保存時バリデーションが独自の正規表現を持つと、実行時サニタイザとの判定がずれて「保存は通るが記録で失敗」が再発する。検査は sanitizePathComponent (またはその述語) 1 本に集約する
- **位置ペア契約**: fieldDescriptor.ts のテーブルコメントに「settingsPipeline.ts indexes pairs positionally」とある。行の追加・削除時に settingsPipeline 側のペアを更新しないと、他欄の検査がずれる
- **意図的挙動変更の明示**: 以前は素通しだった `%2e%2e` を含む値が、保存時 (新規) と記録時 (既存保存値) の両方で拒否されるようになる。CHANGELOG にセキュリティ修正として明記する
- **無限デコード禁止**: `%252e` は `%2e` に、さらに `.` に展開される。bounded loop (上限を定数化) で止める
- **空セグメントの扱い**: `a//b` や `journal/` の分割で生じる空文字列セグメントは拒否対象にしない (現行挙動の維持)。`.hidden` / `my..dir` (セグメント内部のドット) も許容のまま
- git 操作禁止、実時間待ち禁止 (テスト)

### 範囲
- 含める: obsidian_daily_path の保存時バリデーション、sanitizePathComponent のデコード後再検査 (セグメント単位ドットセグメント検査を含む)、台帳項目の解消、pin 更新
- 含めない: ローカル Markdown エクスポートのパス (pathSanitizer.ts の別系統で、フォールバック セマンティクスが異なる)、ファイル名欄の新設 (PBI 2026-12-03-02)、`%00` / 改行等の 4 カテゴリ以外の追加拒否

## Definition of Done
- [x] 全 BDD シナリオが自動テストとして実装されパスする (fieldValidation test.each + fieldDescriptor parity + dailyNotePathBuilder-security。E2E は PBI 許容のとおり統合テストで代替)
- [x] npm run validate が緑
- [x] コードレビュー完了 (2026-12-03 /code-review。指摘のうち本 PBI 関連は下記レビュー対応のとおり対応済み)
- [x] リファクタリング完了 (グリーン後。2026-12-03 refactor コミット: composeDailyNotePath 抽出 / filename 述語の raw チェック統合 / DAILY_NOTE_PATH_JUDGES 共有)
- [x] ドキュメント更新の要否判定: DESIGN_SPECIFICATIONS §9.2 と FAQ Q9 (日英) に追記済み (docs-charset 緑)
- [x] 台帳更新済み (pbi/2026-09-05-00-backlog-future.md:83 を解消済みへ)
- [x] ロールバック手段: バリデーション行とデコード再検査の削除で現行に戻る (1 コミット)

### レビュー対応 (2026-12-03 /code-review)

- import 値検査: getExportValidationError に unsafe_daily_note_path 検査を追加。平文 import と importEncryptedSettings の両経路を同一の検査で扱い、privacy_mode の値検査と同じ fail-closed 方針 (黙って修復せず拒否)。暗号化バックアップ復元 (encryptedBackupService) は validateRestorableSettings が型検査のみのため、unsafe な daily path/filename キーを skippedKeys に落として現行の安全な値を維持
- 理由文字列の精緻化: getUnsafeFilenameReason がデコード後フォームにも 1 セグメント制約を先適用し、`%2f` 単体の理由が「絶対パス」ではなく「セパレータ」を正確に指すように (挙動の拒否/許可は不変)
- a11y: プレビューの role="status" と aria-live="polite" の冗長を解消 (role="status" が polite を内包)

## 引き継ぎ
状態: 完了。PR #232 マージ済み (2026-12-03、merge commit bae8f64、通常マージ)。issue #226 はマージ確認ののちクローズ済み。ブランチ (ローカル / リモート) 削除済み。リファクタリング (グリーン後) も完了。残タスク: リリース後の実環境での記録確認 (設定画面でプリセット選択 → 保存 → Obsidian 側で実パスと拒否動作を確認)。完了後に pbi-cleanup でアーカイブ
