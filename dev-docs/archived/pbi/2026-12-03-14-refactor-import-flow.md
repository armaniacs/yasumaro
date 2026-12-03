# PBI: settingsExportImport の import flow 統合

## ユーザーストーリー

保守担当者として、911 行モジュール settingsExportImport.ts 内で 3 重複している import flow (size-cap から parse、validate、log、finalize) を 1 つの共通ランナーに統合したい。なぜなら経路ごとの不備一貫 (サイズ上限や構造検証の適用漏れ) が現行の「3 エントリの手書き並列」では静かに起こり得るから。deliberate non-merge の設計判断 (PBI 2026-10-16-01、コメント :27-30) は尊重し、importPipeline.ts には触れない。

## 優先度

- 順位: 14 / round3 全4件 (11-14)
- RICE スコア: 5.8（Reach = 8 / Impact = 2 / Confidence = 0.9 / Effort = 2.5人日）
- 根拠: 911 行モジュールの import フロー 3 重複を統合。deliberate non-merge の設計判断 (PBI 2026-10-16-01、コメント :27-30) を尊重しつつ、ランナー共通化で経路の不備一貫を取る。
- 出所: 2026-12-03 yasumaro-refactor 診断 round3 (領域別サブエージェント 4 体と横断 grep による飽和診断)

## BDD受け入れシナリオ

```gherkin
Scenario: 暗号化インポートの拒否経路は変更前と同一
  Given マスターパスワード付きの暗号化エクスポートがある
  When HMAC 不一致・サイズ超過・構造不正の各入力を与える
  Then 変更前と同一のエラーコードとログと null 返却になる

Scenario: 平文インポートの署名検証は変更前と同一
  Given 署名あり・署名なし・改ざん済みの平文エクスポートがある
  When importSettings が実行される
  Then 拒否理由のログと返却値が変更前と同一であり force-import 経路は存在しない

Scenario: エクスポートのファイル名は 1 バイトも変わらない
  Given 設定エクスポートと暗号化バックアップを実行する
  When 共有 helper がファイル名を生成する
  Then yasumaro-settings-YYYYMMDD-HHMMSS.json と yasumaro-backup-YYYYMMDD-HHMMSS.encrypted.json が変更前と同一である
```

## 受け入れ基準

- [ ] 3 import エントリ (importSettings / importEncryptedSettings / importSettingsForMigration) が共通 private runner (size-cap から parse、認証フック、validate、finalize) を使う
- [ ] importPipeline.ts と runImportPipeline は未変更で、非統合の理由 (decrypt ステージが 4 段パイプラインに存在しない) がコメントと本 PBI に明記されたまま保持されている
- [ ] strip 系 3 関数が omitKeys helper を使いキー削除結果のオブジェクトが不変である
- [ ] finalizeParsedImport が単一の finalizeImportedSettings 呼び出し (三項) になる
- [ ] stripDeviceLocalSecurityState から export が外れ、saveJsonToFile の export の扱いが ssot テスト移行後に決定・実施されている
- [ ] pad-start ファイル名生成が共有 helper になり settings 側と backup 側のファイル名が byte-identical で pin されている
- [ ] npm run validate が通る

## テスト戦略 (t_wadaスタイル)

- E2E: なし (UI から utils への到達は settingsExportImportUiCore 系テストで担保済み)
- 統合: settingsExportImport.test.ts / -migration / -signature / -sizeBytes / -hmacIterations (3 経路の成功・拒否マトリクス、エラーコードとログ文言の pin)
- 単体: omitKeys、finalizeParsedImport の三項化、getExportFilename 共有 helper の pin テスト

## 実装アプローチ

Red-Green-Refactor を挙動不変で適用する。既存 12 テストファイルが 3 経路の現行契約 (エラーコード・ログ文言・返却値・監査 logWarn) を pin しているため、Red 段階の代わりに「ランナー抽出後も既存 pin が全て無修正で緑」を繰り返し確認する。1 経路ずつ移行し、各移行後にテスト全緑を確認してから次に進む。ファイル名共有化は各呼び出し元のファイル名文字列を byte-identical で pin してから着手する。

## 見積もり

5SP（Effort 2.5人日 ≒ 0.5人日/SP 換算）

## 技術的考慮事項

- 依存関係: なし (単独完結)。ただし encryptedBackupPanel.ts のファイル名 helper 化は dashboard 側の編集を含むため、dashboard 系 PBI とファイル競合しないよう最後に実施する。
- 非機能要件: 挙動不変 (エクスポート / インポートの成否・ログ・ファイル名・監査ログ)。権限追加なし。CSP 影響なし (anchor click の DOM 操作は現行どおり、分離しても外には出さない)。storage key 変更なし。

## 変更点の概要

settingsExportImport.ts の import flow 3 重複を認証フック付きの private runner に統合し、strip 系のキー削除ループ、finalizeParsedImport の if/else、DOM 副作用 (saveJsonToFile) の分離、export 剥がし、ファイル名生成の共有化、インデント不整合の是正、deprecated だが現役の ExportData 型の整理を行う。

## 現状と問題 (file:line 付き)

- `src/utils/settingsExportImport.ts:779-847 (importSettings) / :390-495 (importEncryptedSettings、decrypt 部 :416-467) / :864-911 (importSettingsForMigration)` ― import flow (size-cap から parse、認証、validate、finalize、catch で logError + null) が 3 エントリで重複する。差分は decrypt (codec openEncryptedExport) / 署名 + HMAC 検証 / HMAC スキップ (migration、logWarn 監査付き) のみ。共通ステップを 1 つの private runner に集約する。本番消費者は 3 ファイル (settingsExportImportUiCore.ts / exportImport.ts / encryptedBackupService.ts)、直接テスト 10 ファイル。テスト: `settingsExportImport.test.ts` と consent / hmacIterations / migration / postprocess / privacyMode / signature / sizeBytes / ssot / strip 変種 (計 10 ファイル)。
- `src/utils/settingsExportImport.ts:27-30` ― NOTE (PBI 2026-10-16-01): settings flow は runImportPipeline を通さない (encrypted flow は authenticate と validate の間に decrypt が必要で 4 段パイプラインにステージがない)。この deliberate non-merge は本 PBI でも保持し、統合は settingsExportImport.ts 内部のランナーに限定する。
- `src/utils/settingsExportImport.ts:78-136` ― strip 系 3 関数が `delete (stripped as Record<string, unknown>)[key]` を繰り返す (:78-82 は単一キー、:117-123 と :130-136 はキーリスト走査)。omitKeys(obj, keys) 1 個に集約する。
- `src/utils/settingsExportImport.ts:225-244` ― finalizeParsedImport の if/else が同じ finalizeImportedSettings を apiKeyExcluded フラグ違いで 2 度呼ぶ。単一呼び出し + 三項に畳む。
- `src/utils/settingsExportImport.ts:312-324` ― saveJsonToFile が anchor 生成 + click の DOM 副作用を含むまま純粋なデータ組立・HMAC・検証と同居する。ダウンロードを UI 向け helper に切り出し、呼び出し元は内部 2 箇所 (:547, :557) のみ。
- `src/utils/settingsExportImport.ts:78 (stripDeviceLocalSecurityState), :312 (saveJsonToFile)` ― export 付きだが外部参照がほぼゼロ。stripDeviceLocalSecurityState の外部参照は検証済みゼロ (本番・テストとも、ファイル内 :139 と :192 からのみ使用)。saveJsonToFile は例外で `settingsExportImport-ssot.test.ts:233-245` が export 経由で直接呼ぶため、export を外す場合は当該テストを先に移行する。
- `src/utils/settingsExportImport.ts:330-336 vs src/dashboard/encryptedBackupPanel.ts:138-146` ― getExportFilename が pad-start タイムスタンプのファイル名生成をほぼ逐語で重複する (identical な pad ロジック、prefix と拡張子のみ差: `yasumaro-settings-...json` と `yasumaro-backup-...encrypted.json`)。パラメータ化した共有 helper を utils に置き、各呼び出し元のファイル名文字列は byte-identical で pin する。
- `src/utils/settingsExportImport.ts:421-467` ― importEncryptedSettings の内側 try/catch が 4 スペースインデントでファイル其余 (2 スペース) と不整合。再インデントのみ (diff 汚染防止のため独立コミット)。
- `src/utils/settingsExportImport.ts:64-65` ― ExportData は「Deprecated: Internal use only, but keeping for compatibility」とコメントされた非 export の内部型 (`interface ExportData extends SettingsExportData {}`) でありながら buildExportData (:338) / finalizeParsedImport (:226) / exportSettings (:541) の現役の作業型。un-deprecate するか SettingsExportData に統一する (ssot テストは ExportData を直接参照しないため影響なし、要再確認)。

## 変更の理由

import flow の手書き 3 重複は、新しい経路が増えたときや防御 (size-cap、fail-closed 検証) を強めるときに 3 箇所の同期が必要で、1 箇所の適用漏れが不備一貫を崩す。共通 runner に差分を認証フックとして明示的に閉じ込めれば、経路の一覧性が上がり「どの経路で何がスキップされるか」が 1 箇所で読める。strip 系の omitKeys 統合とファイル名生成の共有化は、同じ理由 (キーリスト・書式の変更) で同時に変わるべき関係の集約であり過度な抽象化ではない。

## 実装手順

1. コメント :27-30 と PBI 2026-10-16-01 を読み、非統合の理由 (decrypt ステージが 4 段パイプラインにない) をランナー設計に反映することを確認する。
2. private runner (例: runSettingsImport(json, auth フック)) を新設する: size-cap から parse、auth フック、getExportValidationError、finalizeParsedImport、catch logError。3 エントリを 1 経路ずつ移行し、各移行後に既存テスト全緑を確認する。
3. omitKeys(obj, keys) を新設し 3 strip 関数を置換する (削除結果オブジェクトの同値を pin)。
4. finalizeParsedImport を三項で単一 finalize 呼び出しに畳む。
5. stripDeviceLocalSecurityState から export を外す。saveJsonToFile は ssot テスト (:233-245) を exportSettings / saveEncryptedExportToFile 経由 (またはモジュール内呼び出しの pin) に移行してから export を外すか維持かを決定・実施する。
6. ダウンロード (anchor click + revoke) を UI 向け helper に切り出し、:547 と :557 を置換する。
7. pad-start ファイル名 helper を utils に新設し、settingsExportImport.getExportFilename と encryptedBackupPanel.getExportFilename を置換する。両者のファイル名出力を pin する。
8. :421-467 を 2 スペースに再インデントする (他変更と混ぜない独立コミット)。
9. ExportData を un-deprecate するか SettingsExportData に統一する (ssot テストで消費者を再確認の上)。
10. npm run validate を通す。

### 落とし穴

- **runImportPipeline 非統合は設計判断**: コメント :27-30 の理由 (decrypt が authenticate と validate の間に必要で 4 段パイプラインにステージがない) は、ランナー共通化でも保持される (auth フックが同一位置に decrypt を差し込む)。importPipeline.ts は触らない。この理由を本 PBI 内に明記済み。
- **ファイル名生成は byte-identical で pin**: prefix (yasumaro-settings- / yasumaro-backup-) と拡張子 (.json / .encrypted.json) の差をパラメータで表現し、pin テストで両者を固定する。パラメータ化の失敗はリリースファイル名の崩れに直結する。
- **エラー経路の 1 対 1 対応を保つ**: 3 経路の logError 文言 ('Failed to import settings' / 'Failed to import encrypted settings' / 'Failed to import migration settings') と ErrorCode、migration の監査 logWarn (hadSignature 付き) は pin 対象。runner 化で文言が混ざらないよう auth フックごとに分岐する。
- **再インデントは独立コミット**: :421-467 のインデント修正を機能変更と混ぜると差分が読めなくなる。
- **export 剥がしの順序**: saveJsonToFile は ssot テストが直接参照するため、テスト移行を先に行う (stripDeviceLocalSecurityState は参照ゼロなので即剥がせる)。

### 範囲

- 含める: 上記 8 項目 (runner 統合・omitKeys・finalize 三項化・DOM 分離・export 剥がし・ファイル名共有化・再インデント・ExportData 整理)。
- 含めない: importPipeline.ts / runImportPipeline の変更、暗号化形式 (EncryptedExportData) やバージョン判定 (EXPORT_VERSION / LEGACY_EXPORT_VERSION) の変更、マスターパスワードフローの変更、storage key の変更、UI (dashboard 側) の表示文言変更。

## Definition of Done

- [ ] 全 BDD シナリオが自動テストとして実装されパスする
- [ ] 既存テスト全通過 (settingsExportImport 系 10 ファイル + settingsExportImportUiCore 系)
- [ ] npm run validate 通過
- [ ] 現状と問題の 8 項目が全て解消
- [ ] 挙動不変の確認 (エラーコード・ログ文言・監査ログ・ファイル名の pin テストが無修正で通る)
- [ ] PBI 2026-10-16-01 の non-merge 理由が保持されていることを diff とコメントで確認
- [ ] ドキュメント更新の要否を確認

## 実装記録 (2026-12-03 round3 アーカイブ時)

- 実装コミット: `0e80c47`。実装は診断サブエージェントから分離した実装サブエージェントが PBI を SSOT として実行し、スコープ検証 (PBI 指定テスト群+type-check+type-check:test:baseline) を全て緑で通過。
- 判定・逸脱: runImportPipeline 非統合の設計判断 (2026-10-16-01) を runner の JSDoc に明記。saveJsonToFile は ssot pin を先に移行してから exportDownload へ移設。
- ドキュメント更新: 利用者向けの変更は CHANGELOG.md の [Unreleased] に記録済み。個別仕様書の更新は不要と判断。
- 最終検証: `npm run validate` exit 0 (1,401 ファイル / 19,656 テスト)。全差分の adversarial review で critical / major 指摘ゼロ (minor 3 件は意図済み挙動の文書化)。
