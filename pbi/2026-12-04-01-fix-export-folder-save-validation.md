# PBI: ローカル Markdown 書き出しフォルダの保存時バリデーション

## ユーザーストーリー

ローカル Markdown 書き出しを使うユーザーとして、書き出しフォルダに無効な値 (`../Yasumaro` 等) を保存しようとしたときに保存を拒否してほしい、なぜなら現状は保存が通るのに、実際の書き出しは無音で既定フォルダ `Yasumaro` にフォールバックし、「設定した場所にファイルが出ない」原因になるから。

## 優先度

RICE 1.6 (Reach: 設定画面の書き出しフォルダを編集する全ユーザー / Impact: 無音フォールバックの解消で中 / Confidence: 高―機構が既に存在 / Effort: 小)。2026-12-04 のユーザー指摘 (`../Yasumaro` 入力時の挙動) が発端。issue #226 系 PBI 01 (デイリーノート保存時バリデーション) と同型の修正で、機構の再利用のみ。

## 背景 (2026-12-04 調査)

- 書き出しフォルダ欄 (`#localMarkdownExportPath`、`local_markdown_export_path`) は**保存時バリデーションを持たない**。fieldDescriptor テーブルに 行が存在しない (`src/dashboard/settings/fieldDescriptor.ts`)。
- 実行時は `resolveSafeExportDir` (`src/utils/pathSanitizer.ts:146`) が `sanitizePathSegment` を呼び、`..` を含む入力は throw → catch して**無音で既定 `Yasumaro` にフォールバック** (PBI 27 の choke point)。接続テスト (`connectionTests.ts:522`) も同じ経路なので「成功」と表示されるが、ユーザーの意図した場所ではない。
- セキュリティ上の問題はない: sanitize が `..` をブロックし、Chrome の `chrome.downloads.download()` も filename の `..`・絶対パス・ドライブレターを API レベルで拒否するため、ダウンロードフォルダ外には出られない。問題は UX (無音フォールバック) と整合性 (保存は通るのに実行は別場所)。
- 絶対パスの受付は**技術的に不可能** (上記サンドボックス制約)。ヘルプテキスト「ダウンロードフォルダ内のフォルダ名」の範囲で、保存時に拒否して教えるのが正しい。
- 補足: `sanitizePathSegment` は任意の `.` (`/\.(?!md$)/g`) や `%` を拒否する設計のため、`v1.2` / `Notes.old` / `%20foo` のような値も今日は無音フォールバックする。本 PBI は「無音フォールバックする値を保存時に拒否」に統一するもので、sanitizer の許容文字を緩める (= `v1.2` を書き出せるようにする) ことは**スコープ外** (将来候補として範囲セクションに記載)。

## ビジネス価値

- 「保存したのに書き出しが別フォルダに落ちる」無音の不具合を構造的に排除する。測定: `../Yasumaro` 保存時にエラー表示され、storage 値が不変であることの統合テスト。
- デイリーノート (PBI 2026-12-03-01) と同じ「危険な文字列はそもそも設定できない」原則を残りのパス欄に拡張する。

## BDD受け入れシナリオ

```gherkin
Scenario: トラバーサルを含む書き出しフォルダは保存時に拒否される
  Given ローカル Markdown 書き出しが有効で、書き出しフォルダに "Yasumaro" が保存されている
  When  書き出しフォルダに "../Yasumaro" を入力して保存する
  Then  保存は拒否され、入力欄の下に「ダウンロードフォルダ内のフォルダ名として無効」である旨のエラーが表示される
  And   storage の local_markdown_export_path は "Yasumaro" のまま (変更されない)

Scenario: 実行時に無音フォールバックする値はすべて保存時に拒否される
  Given ローカル Markdown 書き出しが有効である
  When  書き出しフォルダに "v1.2" (% やドット等、sanitizePathSegment が拒否する文字を含む値) を入力して保存する
  Then  保存は拒否され、エラーが表示される
  (これらの値は今日も無音で既定フォルダにフォールバックしており、書き出し先として機能していない)

Scenario: 正当なフォルダ名は従来どおり保存・書き出しができる
  Given ローカル Markdown 書き出しが有効である
  When  書き出しフォルダに "My Notes" または日本語フォルダ名を入力して保存する
  Then  保存が成功し、書き出しはそのフォルダに作成される (従来と同一)

Scenario: 空欄は既定フォルダを選択する (従来同一)
  Given ローカル Markdown 書き出しが有効である
  When  書き出しフォルダを空のまま保存する
  Then  保存が成功し、書き出しは既定フォルダ "Yasumaro" に作成される

Scenario: 不正な値を含むバックアップのインポートで現行値が維持される
  Given storage の local_markdown_export_path が "Yasumaro" である
  When  "../Escape" を含む設定ファイルをインポートする
  Then  インポートは該当キーを復元対象から外し、現行値 "Yasumaro" を維持する
  (デイリーノート PBI 2026-12-03-01 の unsafe_daily_note_path と同型)
```

## 受け入れ基準

- [ ] `fieldDescriptor.ts` に `LOCAL_MARKDOWN_EXPORT_PATH` の行が追加され、blur / 保存時バリデーションが効く (elementId `localMarkdownExportPath`、errorId `localMarkdownExportPathError`、index.html にエラー表示要素を追加、ja/en i18n)
- [ ] 保存時の判定は実行時フォールバックと同一 SSOT (`sanitizePathSegment` 由来) で、判定ロジックの二重実装を作らない。述語は「sanitize が throw しない かつ (trim 後) 空でない」= **実行時にフォールバックしない値** (空欄は既定選択として有効)
- [ ] 正当な既存値 (`Yasumaro` / `My Notes` / 日本語 / 空欄) は保存・実行とも従来同一 (pin テスト)。先頭 `/` は今日も sanitize が黙って剥がして機能しているため、**許容のまま維持** (述語を「出力=入力の完全一致」にしない)
- [ ] 実行時の `resolveSafeExportDir` フォールバックは**維持** (既に保存済みの不正値・import 値の防御。4 call sites は触らない)
- [ ] インポート経路: 不正な `local_markdown_export_path` を含むバックアップは該当キーを復元対象から外し、現行の安全な値を維持 (PBI 2026-12-03-01 の daily キー扱いと同型)
- [ ] `v1.2` 等の従来「保存できたが無音フォールバックしていた」値が保存拒否になることは、仕様変更として CHANGELOG に記載
- [ ] `npm run validate` 緑

## テスト戦略 (t_wadaスタイル)

### E2Eテスト

- なし (デイリーノート PBI 01/02 の前例どおり、設定パイプラインの統合テストで代替)

### 統合テスト

- fieldDescriptor 経由の保存拒否: `../Yasumaro` / `v1.2` でエラー表示+storage 不変 (dailyNoteFields.test.ts / fieldDescriptor.test.ts の隣に同型で)
- インポート: 不正パス含むバックアップで該当キーが復元されない (settingsExportImport 系)

### 単体テスト

- pathSanitizer.test.ts に新述語の境界: `../Yasumaro` / `/abs` (許容: 今日も機能) / `/` 単体 (無音フォールバック→拒否) / `v1.2` / `%20foo` / `My Notes` / 日本語 / 空欄+空白のみ (有効=既定) / `my..dir` (`..` を含むため拒否 ― これはデイリーノート欄と判定が異なる点で、各欄の SSOT が違うことの pin)
- runtime 不変 pin: `resolveSafeExportDir` の既存テスト群が無変更で通ること

## 実装アプローチ

- **Outside-In**: 統合テスト (保存拒否) を先に Red で作り、述語・descriptor 行・i18n を実装してグリーン
- **Red-Green-Refactor**: 単体 (述語境界) → 実装 → 既存 pin の無変更確認

## 見積もり

3 SP (fieldDescriptor 行追加+述語新設+i18n+import 対応+pin。機構が全て既存のため小粒)

## 技術的考慮事項

- 依存関係: なし (PBI 2026-12-03-01/02 の成果である fieldDescriptor 行型・import 検査枠組みを消費するのみ)
- テスタビリティ: 述語は純関数 (pathSanitizer.ts 内)。保存経路は settingsPipeline の既存モック戦略を流用
- 非機能要件: エラー表示は `dailyPathError` と同様の aria 構造。i18n は ja/en 両方 (`npm run check-i18n`)

## 実装者向け注記

### 現状コードの確認

(2026-12-04 調査済み ― 着手時に同一コマンドで再確認すること)

```bash
# 保存時バリデーション未実装であること (行が無い) を確認
grep -n "LOCAL_MARKDOWN_EXPORT" src/dashboard/settings/fieldDescriptor.ts
# → ヒットしない (= 未登録) が正
# 実行時フォールバックの choke point
grep -rn "resolveSafeExportDir" src/ --include="*.ts"
# → pathSanitizer.ts (定義) + localMarkdownExportCore.ts / reviewSummaryGenerator.ts /
#    researchReportGenerator.ts / connectionTests.ts / markdownExport.ts (利用)
# デイリーノートの前例
grep -n "validateDailyPathValue" src/dashboard/settings/fieldDescriptor.ts
grep -n "unsafe_daily_note_path" src/utils/settingsExportImport.ts
```

### 実装手順

1. Red (統合): fieldDescriptor.test.ts に「`../Yasumaro` の保存が拒否されエラー表示される」テストを追加 (dailyPath の既存テストと同型)
2. Red (単体): pathSanitizer.test.ts に新述語 (仮名 `isSafeExportDir`) の境界テストを追加
3. `src/utils/pathSanitizer.ts` に述語を実装: `resolveSafeExportDir` と同じ `sanitizePathSegment` を用い、「trim 後空なら true (既定選択) / throw しない かつ 結果非空なら true / それ以外 false」。JSDoc に「実行時フォールバックと同一 SSOT」を明記
4. `src/dashboard/settings/fieldDescriptor.ts`: `validateExportPathValue` + descriptor 行追加 (elementId `localMarkdownExportPath` / errorId `localMarkdownExportPathError`)
5. `entrypoints/options/index.html`: `#localMarkdownExportPath` の下にエラー表示要素追加 (dailyPathError と同構造)
6. i18n: `exportPathError` (ja/en) 追加。文言は「ダウンロードフォルダ内のフォルダ名として無効です (`..` や使用できない文字が含まれています)」程度
7. Red (統合): settingsExportImport 系に「不正パスのキーが復元対象から外れる」テストを追加 → runSettingsImport の検査枠組み (unsafe_daily_note_path の隣) に `local_markdown_export_path` を追加
8. `npm run validate` 全緑 → CHANGELOG に仕様変更 (v1.2 等が保存拒否になる) を記載

### 落とし穴

- **述語を `resolveSafeExportDir(raw) === raw.trim()` で実装しないこと**: raw が `Yasumaro` (既定値と同一文字列) のとき、フォールバック結果と区別できず偽の証明になる。必ず `sanitizePathSegment` の throw / 空判定を直接使う
- **先頭 `/` の扱い**: `sanitizePathSegment` は先頭 `/` を黙って剥がす (pathSanitizer.ts:99)。`/foo` は今日も `foo/` として機能しているため、述語を「出力=入力の完全一致」にすると既存の動作値が保存できなくなる。ピンで凍結すること
- **descriptor テーブルの pin**: elementId は DOM id と一致する契約 (fieldDescriptor.test.ts に pin がある)。HTML 側の id を変更しない
- **エラー要素の描画タイミング**: 汎用パイプラインは errorId 要素を save/blur 時に探す。help-text の下に追加するだけでは干渉しないが、dailyPathError の DOM 構造をそのままコピーすること
- **4 call sites を触らない**: 実行時フォールバックは保存済み不正値・import 値への防御であり、本 PBI で保存時ゲートを入れても削除できない (多層防御)
- **CHANGELOG の明記**: `v1.2` / `Notes.old` 等は「以前は保存できたが実際には既定フォルダに落ちていた」値であり、保存拒否への変更は**意図的な挙動変更**。docs-chars ゲートに注意

### 範囲

- 含む: 保存時バリデーション (blur/保存) / 述語新設 (SSOT) / descriptor 行+HTML+i18n / import 経路の該当キー除外 / pin テスト / CHANGELOG
- 含まない: sanitizePathSegment の許容文字緩和 (`v1.2` を書き出せるようにする等。SSOT の実行時挙動変更を伴うため別 PBI) / 絶対パス対応 (サンドボックスにより不可能) / 書き出しフォルダのプレースホルダ (YYYY 等は本欄では未対応のまま)

## Definition of Done

- [ ] 全 BDD シナリオが自動テストとして実装されパスする
- [ ] テストカバレッジが基準を満たす (統合/単体)
- [ ] コードレビュー完了
- [ ] リファクタリング完了 (グリーン後)
- [ ] ドキュメント更新済み (CHANGELOG、check-docs-chars 緑)
- [ ] `npm run validate` が緑

## 実装記録 (2026-12-04)

状態: 実装完了 (コード・テストのみ。コミット / git add は統合側が担当)。Red-Green を単体・統合・import の 3 系統で確認済み。

### 変更ファイル一覧

- `src/utils/pathSanitizer.ts`: `isSafeExportDir` 述語を新設。`resolveSafeExportDir` と同一の `sanitizePathSegment` を用い、trim 後空なら true (既定選択) / throw せず結果非空なら true / それ以外 false。JSDoc に「実行時フォールバックと同一 SSOT」と「`resolveSafeExportDir(raw) === raw.trim()` で判定しない理由 (既定値と同一文字列で偽の証明になる落とし穴)」を明記。既存関数は無変更
- `src/dashboard/settings/fieldDescriptor.ts`: `validateExportPathValue` (error key `exportPathError` を返す) + descriptor テーブル末尾に `localMarkdownExportPath` 行を追加。blur / 保存時スイープはテーブル駆動のため fieldValidation.ts / settingsPipeline.ts は無変更
- `entrypoints/options/index.html`: `#localMarkdownExportPath` に `aria-invalid` / `aria-describedby` を付与し、入力欄の直後に `#localMarkdownExportPathError` (`field-error` + `role="alert"`) を追加。dailyPathError と同構造 (エラー要素は実行時 `getMessage` で埋まるため `data-i18n` 属性は付けない ― 全 field-error 要素で統一済みの構造)
- `public/_locales/ja/messages.json` / `public/_locales/en/messages.json`: `exportPathError` を追加 (既存 `localMarkdownExportPath*` キーの隣)
- `src/utils/settingsExportImport.ts`: `ExportValidationReason` に `unsafe_export_path` を追加。`EXPORT_PATH_JUDGES` テーブル (judge は `isSafeExportDir` へ委譲) を新設し、`getExportValidationError` の値検査を daily 2 キー + 書き出しフォルダ 1 キーの単一ループに整理 (daily の fail-closed 方針を踏襲: 黙って修復せずペイロード全体を拒否)
- `src/dashboard/encryptedBackupService.ts`: 暗号化バックアップ復元の drop-key ループを `[...DAILY_NOTE_PATH_JUDGES, ...EXPORT_PATH_JUDGES]` に拡張 (キーを落として skippedKeys で可視化し、現行値を維持)

### テスト追加箇所

- Red (統合): `src/dashboard/settings/__tests__/fieldDescriptor.test.ts` に「export folder row delegates to the runtime fallback predicate (PBI 2026-12-04-01)」describe を追加。許容 pin (`Yasumaro` / `My Notes` / 日本語 / 空欄+空白のみ / 先頭 `/` 付き) + 拒否 (`../Yasumaro` / `/` 単体 / `v1.2` / `Notes.old` / `%20foo` / `my..dir`) + `resolveSafeExportDir` との非逸脱パリティ (マーカーフォールバックで「実行時にフォールバックする値 ⇔ 保存拒否」を全サンプルで照合)
- Red (単体): `src/utils/__tests__/pathSanitizer.test.ts` に `isSafeExportDir` の境界 describe を追加。`my..dir` はデイリーノート欄の述語 `getUnsafePathReason` では許容になるため、両欄の SSOT が異なることを cross-pin。`resolveSafeExportDir` の既存テスト群は無変更で通る (runtime 不変 pin)
- Red (統合): `fieldValidation.test.ts` の `validateAllFields` スイープ (テーブル全行を test.each で自動列挙) が新行をカバー。fixture DOM に入力欄とエラー要素を追加し、invalid レコードに `../Yasumaro` を登録 (エラー表示+aria-invalid の DOM レベル統合)
- Red (import): `settingsExportImport.test.ts` に平文 import の拒否 (現行形式 + legacy 形式の両方) を追加。`encryptedBackupService.test.ts` に復元時のキー drop (`skippedKeys: ['local_markdown_export_path']`、setAll に渡らないこと) を追加
- 既存 pin の更新 (行追加に伴う意図的な更新。それ以外の既存テストは無変更): `fieldDescriptor.test.ts` の shape pin 2 件 (elementId 一覧 + storageKey/errorId 一覧)、`settingsPipeline.test.ts` の `GENERAL_SETTINGS_VALIDATION_FIELDS` 件数 pin (9 → 10)

### 仕様変更の明記 (CHANGELOG 記載は統合側が担当)

- 以前は「保存できたが実際には書き出し時に無音で既定フォルダへフォールバックしていた」値が保存拒否になる: `..` を含む値 (`../Yasumaro` / `my..dir`)、`v1.2` / `Notes.old` 等のドット含み、`%20foo` 等 `%` 含み、`/` 単体 (空文字化される値)
- 挙動不変を pin 済み: `Yasumaro` / `My Notes` / 日本語 / 空欄・空白のみ (既定選択) / 先頭 `/` 付き (`/foo` は従来どおり `foo` として機能) は保存・実行とも従来同一。述語は「出力=入力の完全一致」にしていない
- 実行時フォールバック (`resolveSafeExportDir` と 4 call sites) は多層防御として無変更 (既に保存済みの不正値・import 値への防御)

### 検証ゲート結果 (2026-12-04)

- `npm run validate`: 緑 (lint / type-check / test type errors: 0 (pinned 0) / vitest 1401 files・19670 tests 全パス / check-docs-chars 緑)
- `npm run check-i18n`: 緑 (locale 完全性 2/2)
- `npm run build`: 成功 (dist/chromium-mv3)
- ログ中の `gen-oxlintrc: invalid oxlintReconciliations` および `tsc exited with code...` 系メッセージは、それぞれのゲートスクリプト自身のユニットテストがスタブで出力するものであり、実ゲートは通過している

### 実装上の判断

- i18n キー名は PBI 記載どおり `exportPathError` (errorId `localMarkdownExportPathError` とは別名。protocol の `errorProtocol` 同様、errorId と i18n キーが異なる既存前例あり)
- import 検査は daily 前例の共有テーブル方式を踏襲し、`DAILY_NOTE_PATH_JUDGES` は形状・内容とも無変更のまま `EXPORT_PATH_JUDGES` を並列新設。拒否 reason はキー群ごとに (`unsafe_daily_note_path` / `unsafe_export_path`) を明示する単一ループに統合した
- BDD シナリオ「インポートは該当キーを復元対象から外し、現行値を維持」の daily 前例の実態は 2 経路ある: 平文 import はペイロード全体を拒否 (fail-closed)、暗号化バックアップ復元は該当キーのみ drop。両方を実装し、どちらの経路でも現行値が維持されることをテストで確認
- 保存拒否時の storage 不変は、`saveDashboardSettings` が `validateAllFields()` 失敗時に storage 書き込み前に `validation_failed` で early return する既存ピン (settingsPipeline.test.ts) と、descriptor スイープの拒否テストの組合せで担保 (デイリーノート PBI 01 と同等のカバレッジ)

### 引き継ぎ

- 統合側タスク: git add / コミット、CHANGELOG への仕様変更記載 (上記「仕様変更の明記」を参照)、`pbi/00-INDEX.md` の整合確認
- コードレビュー / リファクタリング (グリーン後) は未実施。マージ後に /code-review を推奨
- 完了後は pbi-cleanup でアーカイブ
