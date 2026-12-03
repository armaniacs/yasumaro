# PBI: utils/storage モジュールの整理

## ユーザーストーリー

保守担当者として、settingsMigration.ts（831 行）の責務を分割し、storage 周辺モジュールの小粒な重複・矛盾・死にコードを整理したい。なぜなら 1 モジュールに移行ステートマシン、API_KEY_FIELDS 再エクスポート + legacy 復号フォールバック、ループバック事前承認が混在すると、storage 契約の変更時に読む範囲が広すぎて事故が起きるから。encryptionSession 分割（PBI 2026-11-28-04、facade 化・golden pin 先行）で確立した手順の再適用である。

## 優先度

- RICE スコア: 7.2（Reach = 10 / Impact = 2 / Confidence = 0.9 / Effort = 2.5人日）
- 根拠: settingsMigration 831 行の SRP 分割 (encryptionSession 分割の PBI 2026-11-28-04 前例) と周辺モジュールの小粒整理。storage key 構造には触れない。
- 出所: 2026-12-03 yasumaro-refactor 診断 round3 (領域別サブエージェント 4 体と横断 grep による飽和診断)

## BDD受け入れシナリオ

```gherkin
Scenario: マイグレーション契約は不変
  Given 既存の settings blob と legacy キーがある
  When applyMigrationsCore 経由の移行が実行される
  Then ApplyMigrationsOptionsContract の pin テストと storage key の読み書き結果が変更前と同一である

Scenario: CAS 比較の結果は不変
  Given canonicalStringify 対象の値が structuredClone の有無で同じ比較結果になる
  When withOptimisticLock の競合判定が走る
  Then 変更前と同一の真偽値を返し、競合検出テストが全て通る

Scenario: 同意カウンタの読み取り契約は不変
  Given 拒否カウンタが未設定または 3 以上に設定されている
  When getConsentDeniedCount / getLastConsentDenialTime が読む
  Then 失敗時の 0 / null 返却とログ契約が変更前と同一である
```

## 受け入れ基準

- [ ] settingsMigration.ts が責務ごとに分割され、既存の import 経路が facade 再エクスポートで維持されている（encryptionSession 分割の前例踏襲）
- [ ] :534 の mid-file import が先頭へ移動し、:585-587 の無黙 catch に fail-closed の WHY コメント（またはログ）が付いている
- [ ] :592-597 の `readMasterPasswordEnabledFromStorage` が chrome.storage.local 直呼びをやめ、ファイル内の他の読み取りと同じ port/repository seam を通る
- [ ] :438-445 と :763-765 の重複した `if (!port.remove) throw` ガードが 1 つのヘルパーに統一されている
- [ ] SettingsRepository.ts:235 のマジック文字列が SETTINGS_MIGRATED_KEY 等のエクスポート定数に置換され、:214 の動的 import が静的 import になっている
- [ ] privacyConsent.ts の拒否カウンタ 2 関数の足回りが 1 つの型付き読み取りヘルパーに統一され、`>= 3` と 30 日が名前付き定数になっている
- [ ] canonicalStringify の structuredClone について意図の検証が実施・記録され、削除または意図の文書化のどちらかが完了している
- [ ] 死にコード（scoring.ts の `_linkCount`、helpers.ts の `collectElementsDeep` と pin テスト）とstranded JSDoc（permissionManager.ts）が整理されている

## テスト戦略 (t_wadaスタイル)

- E2E: なし（storage 層の構造整理のみ）
- 統合: settingsMigration 系の既存 pin（port-unify、completion-state、locked、unrecoverable、loopback）と storageTransaction 系テスト（contract、retry、idempotency、cross-context）が分割後の構成で全通すること
- 単体: 分割後の各責務モジュールに対し既存テストの移動のみ（新規テストは構造 pin に限る）。privacyConsent の読み取りヘルパー table テスト（未設定 / 数値 / 失敗）

## 実装アプローチ

Red-Green-Refactor。手順の最初に structuredClone の意図検証（削除可否の分岐点）を行い、その後に小粒整理（import 移動、定数化、ヘルパー統合）をまとめて実施、最後に settingsMigration 分割を facade 再エクスポート付きで行う。全工程で挙動不変を優先し、既存テストを移動させても 1 行も期待値を変えない。

## 見積もり

3pt（低）

## 技術的考慮事項

- 依存関係: なし（先行 PBI なし）。PBI 2026-11-28-04（encryptionSession 分割）は手順の前例であり依存ではない
- 非機能要件: 挙動不変（storage key 構造・保存値の形式は一切変更しない）。権限追加なし。CSP 影響なし（動的 import の静的化はバンドル構成の確認のみ）
- 互換性: settingsMigration の facade 再エクスポートにより、SettingsRepository / recordingCache / dailyPurgeHandler / settingsExportImport / deferredMigrations と多数のテストの import 経路を無改修で維持する

## 変更点の概要

utils/storage 周辺の構造整理を 3 層で行う。(1) settingsMigration.ts の SRP 分割（ステートマシン / API_KEY_FIELDS 再エクスポート + legacy 復号フォールバック / ループバック事前承認）、(2) SettingsRepository・privacyConsent・storageTransaction・TrustDbKernel の小粒整理（定数化、seam 統一、重複ガード統合、structuredClone 意図検証）、(3) 散在する死にコードとドキュメント位置のずれの修正。

## 現状と問題 (file:line 付き)

- `src/utils/storage/settingsMigration.ts`（831 行）― 単一モジュールに移行ステートマシン、API_KEY_FIELDS 再エクスポート + legacy 復号フォールバック（:526-597）、applyMigrationsCore、ループバック事前承認 `migrateLoopbackProviderOriginConfirmations`（:785-831）が混在。呼び出し元は production 5 ファイル（SettingsRepository.ts:18、recordingCache.ts:20、dailyPurgeHandler.ts:3、settingsExportImport.ts:9、deferredMigrations.ts:11）+ テスト多数のため、facade 再エクスポート必須
- `src/utils/storage/settingsMigration.ts:534` ― import 文がファイル中央（export の間）にある。先頭へ移動（自明）
- `src/utils/storage/settingsMigration.ts:553-589` ― `tryDecryptWithLegacyFallback` が try/catch をネストし、内側の catch（:585-587）が WHY コメントなしで無黙に `legacySucceeded: false` を返す。fail-closed の根拠コメントかログを足す
- `src/utils/storage/settingsMigration.ts:592-597` ― `readMasterPasswordEnabledFromStorage` が移行ロジック内で `chrome.storage.local` を直接呼ぶ。ファイル内の他の読み取りが通す port/repository seam に経由させる
- `src/utils/storage/settingsMigration.ts:438-445` と `:763-765` ― 同一の `if (!port.remove) throw` ケーパビリティガードが 2 箇所に重複。1 つのガードヘルパーへ繰り上げ
- `src/utils/storage/settingsMigration.ts:699` ― `(merged as Record<StorageKey, StorageKeyValues[StorageKey]>)[field] = value as ...` の二段キャスト書き込みが StorageKeyValues 型を無効化する。型付きヘルパーで絞る（storage 契約は不変）。なお `:610` の `ApplyMigrationsOptionsContract` pin には触れない
- `src/utils/storage/SettingsRepository.ts:235` ― `'settings'` / `'settings_migrated'` をインライン記述。settingsMigration.ts:42 でエクスポート済みの `SETTINGS_MIGRATED_KEY` 定数がある
- `src/utils/storage/SettingsRepository.ts:214` ― `getMany` だけが `await import('./defaults.js')` で DEFAULT_SETTINGS を動的 import し、兄弟コードは静的 import。静的に統一
- `src/utils/storage/privacyConsent.ts:463-494` ― `getConsentDeniedCount` と `getLastConsentDenialTime` が try/get/catch/log/return-default の足回りを複製。1 つの型付き読み取りヘルパーへ。同じく `:536` のマジック `>= 3` と `:538` のインライン `THIRTY_DAYS_MS` は名前付き定数に値する
- `src/utils/storage/storageTransaction.ts:87-100` ― `canonicalStringify` が JSON.stringify の前に structuredClone を実行する。stringify は読み取りのみで clone は冗長に見えるが、clone は getter 保持オブジェクト（JSON.stringify は getter を起動するが structuredClone はデータプロパティを複製）や non-cloneable 値（structuredClone は throw、JSON.stringify は無視）で挙動が変わる。削除前に意図検証が必須（変更ガードか deep-freeze か、あるいは過剰防御か）。CAS fence の利用者（withOptimisticLock / StorageTransaction 経由: settingsMigration、settingsBackup、SettingsRepository、recoveryClaimStore、pendingStorage、feedbackQueue、RateLimitService、TrustDbKernel ほか）と storageTransaction 系テストで確認する
- `src/utils/trustDb/TrustDbKernel.ts:4, 77, 84` ― ヘッダーコメントが「Settings access via StoragePort / SettingsRepository (static import)」と述べるが、デフォルトリーダーはコンストラクタ内で SettingsRepository を動的 import しており WHY コメントもない。文書化するか静的 import にする（storage/types.ts:12 は既に trustDb を type-import しており実行時循環はない）
- `src/utils/contentExtractor/scoring.ts:91, 115` ― `_linkCount` が宣言され increment されるだけで読まれない（死に変数）。削除
- `src/utils/permissionManager.ts:351-357` ― `urlToOrigin` の JSDoc ブロックが `isAllUrlsPermitted`（:360 起）の真上に取り残されており、メソッド本体は :382 にある。コメントが別シンボルを説明している。ブロックを移動
- `src/utils/aiSummaryCleaner/helpers.ts:362` ― `collectElementsDeep`（querySelectorAllDeep のエイリアス）に production 呼び出し元がゼロ。ただし pin 済み: `src/utils/aiSummaryCleaner/__tests__/helpers.deep-shortcircuit.test.ts:195-199` と `__tests__/querySelectorAllDeep.test.ts:72-73` がエイリアス存在を pin している。削除する場合は両テストを同時に更新する
- 関連テスト: settingsMigration 系 5 ファイル（port-unify / completion-state / locked / unrecoverable / loopback）、settingsStore-apiKeyFields、settingsApiKeyFieldBinding、apiKeyFields、raw-owned-keys-audit-pin、settingsBackupRestoreParity、settingsSnapshot-authority-parity、restorableSettings-spec-table、settingsExportImport 系、tests/integration/profile-migration.test.ts、storageTransaction 系 4 ファイル、contentExtractor classifier + extractOrchestration 経由

## 変更の理由

settingsMigration は「移行ステートマシン」「キー暗号フォールバック」「事前承認シード」という別々の理由（移行仕様変更、暗号仕様変更、プロバイダー許可仕様変更）で変わる 3 責務を 1 ファイルに抱えており、同時に変わらない関係が 1 か所に凝集している。encryptionSession 分割（PBI 2026-11-28-04）で実証された facade 化手順により、831 行を核 + 責務モジュールへ分解できる。小粒整理は同じ理由（storage 読み取り契約の信頼）で束ねられる重複・矛盾の解消である。YAGNI フィルタ通過。

## 実装手順

1. structuredClone 意図検証（最初に実施）: `canonicalStringify` と `deepEqual` の全呼び出し経路を列挙し、(a) CAS fence に載る値が getter や non-cloneable 値を持ち得るか、(b) storageTransaction 系テストが clone 有無で結果が変わるケースを pin していないか、を確認する。clone と stringify の間に発生し得る変異が無ければ削除し、意図が変更ガードであれば WHY コメントとして文書化する。判断を本 PBI に記録する
2. 小粒整理バッチ 1（settingsMigration 内の自明修正）: :534 の import を先頭へ移動、:585-587 に WHY コメント、:438-445 と :763-765 のガードをヘルパー化、:592-597 を port seam 経由に変更、:699 を型付きヘルパーで絞る
3. 小粒整理バッチ 2（周辺）: SettingsRepository.ts:235 を定数置換、:214 を静的 import、privacyConsent.ts:463-494 をヘルパー統一 + `:536` / `:538` の定数化
4. 死にコードとコメント整理: scoring.ts の `_linkCount` 削除、permissionManager.ts の JSDoc 移動、TrustDbKernel.ts のコメントと import の不整合解消、helpers.ts の `collectElementsDeep` 削除（pin テスト 2 ファイルを同時更新）または @internal 明示
5. settingsMigration 分割: golden pin（ApplyMigrationsOptionsContract、port-unify、completion-state 等の既存 pin）を確認した上で、責務ごとにモジュールを新設し、settingsMigration.ts を facade 再エクスポートにする（encryptionSession 分割前例: PBI 2026-11-28-04 の facade 化・golden pin 先行）
6. テスト移動: 分割した責務に対応する既存テストの import 先を新モジュールへ張り替える（期待値は変更しない）
7. `npm run validate`（lint + type-check + 全テスト）を通し、grep で mid-file import と重複ガードが消えたことを確認する

### 落とし穴

- **settingsMigration 分割は storage key 契約に触れない**: ApplyMigrationsOptionsContract pin（:610）と storage key 構造・SETTINGS_MIGRATED_KEY の値は不変。キーのリテラル文字列を書き換える整理（SettingsRepository.ts:235 の定数置換）は「同じ値の定数参照への置換」に限る
- **structuredClone 削除は intent 検証を手順の最初に置く**: clone は getter 起動の回避と non-cloneable 値の fail-fast という副作用を持つ。検証なしの削除は CAS 比較の挙動を静かに変え得る。検証結果の記録を省略しない
- **readMasterPasswordEnabledFromStorage の seam 統一は注入契約に注意**: LegacyDecryptFallbackOptions で isMasterPasswordEnabled を注入するテスト（InMemoryStoragePort 前提）があり、chrome.storage.local 直呼びを port 経由に変えると注入されないテストの挙動が変わり得る。fallback の既定経路を port に寄せつつ、注入優先の契約は維持する
- **collectElementsDeep は pin 済み**: production 呼び出しがゼロでも 2 つのテストが存在を pin している。テスト更新なしの削除は赤になる。削除とテスト更新は同一コミットで行う
- **TrustDbKernel の静的 import 化は実行時循環の確認を**: storage/types.ts は type-import のため循環しないが、SettingsRepository 側の import グラフ（trustDb → storageTransaction → ...）を type-check とバンドルで再確認する
- **privacyConsent の fail-open 契約**: 拒否カウンタの「失敗時 0 / null 返却（PBI 14）」は表示制御の fail-open 設計。ヘルパー統一でログの ErrorCode（STORAGE_READ_FAILURE）とメッセージの使い分けを維持する

### 範囲

含める:

- settingsMigration.ts の SRP 分割（facade 再エクスポート付き）とファイル内小粒整理 5 件
- SettingsRepository・privacyConsent・storageTransaction・TrustDbKernel・scoring・permissionManager・helpers の列挙した整理
- structuredClone の意図検証と、その結論に応じた削除または文書化

含めない:

- storage key 構造・キー値・ApplyMigrationsOptionsContract の変更
- 移行ステートマシンや復号フォールバックのロジック変更（WHY コメント追加のみ）
- settingsMigration 分割に伴う新責務の新規機能追加
- 権限・manifest・CSP への変更

## Definition of Done

- [ ] 全 BDD シナリオが自動テストとして実装されパスする
- [ ] 既存テスト全通過（settingsMigration 系、storageTransaction 系、privacyConsent 系、contentExtractor 系、aiSummaryCleaner 系）
- [ ] `npm run validate` 通過
- [ ] settingsMigration.ts が責務別に分割され、全 production 呼び出し元が無改修で動く（facade 再エクスポート維持）
- [ ] structuredClone の意図検証結果と判断が本 PBI に記録されている
- [ ] 死にコード（_linkCount、collectElementsDeep）が解消され、pin テストも整合している
- [ ] storage key 構造に変更がないことを raw-owned-keys-audit-pin などの契約 pin で確認済み

## 実装記録 (2026-12-03 round3 アーカイブ時)

- 実装コミット: `98ad0a1`。実装は診断サブエージェントから分離した実装サブエージェントが PBI を SSOT として実行し、スコープ検証 (PBI 指定テスト群+type-check+type-check:test:baseline) を全て緑で通過。
- 判定・逸脱: structuredClone は CAS 偽一致防止の意図的 fail-fast 契約 (DataCloneError 分岐の pin テストあり) と検証し KEEP+WHY コメント。facade 方式で旧 import 経路を維持。Layer SSOT 登録は da1a0e0。
- ドキュメント更新: 利用者向けの変更は CHANGELOG.md の [Unreleased] に記録済み。個別仕様書の更新は不要と判断。
- 最終検証: `npm run validate` exit 0 (1,401 ファイル / 19,656 テスト)。全差分の adversarial review で critical / major 指摘ゼロ (minor 3 件は意図済み挙動の文書化)。
