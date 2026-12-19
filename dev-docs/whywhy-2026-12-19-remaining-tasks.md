# なぜなぜ分析 30 回 x 3 視点 ― 残タスク (2026-12-19 起票分)

対象:
- `pbi/2026-09-05-32-refactor-wasqlite-sunset.md` (ADR-014 ゲート確認と旧移行削除)
- `pbi/2026-12-19-02-chore-rust-wasm-patch-updates.md` (Rust/WASM クレート patch 更新)
- `pbi/2026-12-19-03-chore-pre-release-manual-verification.md` (リリース前の実機・人手確認)

方法: 各対象について 3 視点 (原因系/検証系/設計系) で 30 チェーンのなぜなぜを回し、
結論を PBI の技術的考慮事項・実装者向け注記・受け入れ基準・見積もりに反映した。
根拠は 2026-12-19 時点の実コード/file:line、`cargo update --dry-run`、GitHub issue #153/#154、
`scripts/ga-smoke` の環境メタデータ (Firefox Developer Edition 163.0b1 / Edge 158.0.4370.61 /
Chrome not-installed)、`docs/images` 8 枚と既存 PBI/ADR の記録。実測値のない箇所は断定しない。

## 視点の定義

| 視点 | 問い | PBI に残すもの |
|---|---|---|
| 原因系 | なぜこの状態なのか。真の制約は何か | 現状の事実、ゲート、旧判断の誤り |
| 検証系 | なぜそう言えるのか。どう壊れないと確かめるか | 計測方法、テスト、受け入れ基準 |
| 設計系 | なぜこの案か。何を捨てるか | 実装手順、分割、代替案、落とし穴 |

---

## 対象 A: 旧 wa-sqlite 移行コードのサンセット (PBI 2026-09-05-32)

### ゲート確認 (2026-12-19)

- ADR-014 の日付ゲート 2026-12-17 は到来済み。
- GitHub issue #154 (旧形式 DB 互換終了の告知・報告受付) を確認。コメントは `linear-code` の
  linkback 1 件のみで、利用者からの genuine な「未完了」報告は 0 件。
- GitHub issue #153 (削除実施 issue) のコメント (2026-09-19) は「#154 の未完了報告がゼロのまま
  2026-12-17 を迎えた場合は本 issue のチェックリストに沿って削除を実施する」と明記。
- open issue は #160 / #154 / #153 のみ。したがってゲート条件は満たされ、着手してよい。

### 実装で判明している連鎖

- 削除対象 5 ファイル: `src/offscreen/sqliteEngineContext/migrationBackup.ts`、
  `src/offscreen/opfsMigrationV2.ts`、`src/offscreen/opfsMigrationV2Reader.ts`、
  `src/offscreen/opfsWorker/migrationV2.ts`、`src/offscreen/wa-sqlite.d.ts`。
- `fallbackMigration.ts:19` は `migrationBackup.ts` の `extractDomain` re-export に依存する。
  本体は `src/utils/domainUtils.ts:37` であり、先に import 元を付け替える。
- `opfsWorker.ts:66,160` の `runMigrationV2` 呼び出し、`sqliteEngineHost.ts:47-50,198-232` の
  `runMigrationBackup` / `runMigrationRestore` 呼び出しを削除する。`migrations.ts` の
  スキーマ移行と `fallbackMigration.ts` の fallback→SQLite 移行は現役なので残す。
- 診断パネルの移行セクション (`entrypoints/options/index.html:2571-2578`、
  `diagnosticsPanel.ts:221-223,424-730`、`DiagnosticsCollector.ts:85-89`、
  `sqliteMessages.ts:182-227`、`sqliteValidators.ts:117-121`、`sqliteStatus.ts`、
  日英 `diagMigration*` キー、関連テスト群) は、移行機能消滅に伴い撤去する。
- `wasmAssets.ts` の `wasm/wa-sqlite-async.wasm` は現行 `@subframe7536/sqlite-wasm` の
  ビルド資産名であり旧パッケージとは別物。削除しない。

### 原因系 (30)

| # | なぜ (問い) | 答 (根拠) | PBI への反映 |
|---|---|---|---|
| 1 | なぜ今着手できるのか | 日付ゲート 2026-12-17 を過ぎ (本日 2026-12-19)、受付 issue #154 の genuine 未完了報告が 0 件 | ゲート確認を PBI に記録 |
| 2 | なぜ報告ゼロと言えるのか | #154 のコメントは linear-code の linkback 1 件のみ。open issue は #160/#154/#153 だけ | 確認日・issue 番号・コメント内容を記録 |
| 3 | なぜテレメトリで判断しないのか | Yasumaro は外部送信なしで集計を持たない。診断パネルは本人確認用 (ADR-014/2026-07-16-07) | issue 報告を判定材料にする |
| 4 | なぜ 6 ヶ月待ったのか | 2026-07-17 時点は導入 1 ヶ月で長期オフラインユーザーのリスクを否定できず、可視化を先に作る判断だった | 猶予期間の根拠を保持 |
| 5 | なぜ未移行だとデータが消えるのか | 旧 `yasumaro-opfs/yasumaro.db` と `idb-batch-atomic` は wa-sqlite VFS でしか読めず、削除後は新エンジンから辿れない | 旧 2 経路を削除対象にする |
| 6 | なぜ移行経路が 2 本あるのか | OPFS の AccessHandlePoolVFS→OPFSCoopSyncVFS (`opfsMigrationV2*`) と IDB の IDBBatchAtomicVFS→新 IDB (`migrationBackup`) が別実装 | 両方を同一 PBI で削除 |
| 7 | なぜ OPFS 経路は Worker にあるのか | sync access handle は Worker でしか使えず、`opfsWorker.ts:160` の init が `runMigrationV2` を呼ぶ | `opfsWorker` の呼び出しも削除 |
| 8 | なぜ IDB 経路は Host にあるのか | IDB fallback 初期化で旧 DB バックアップ→新 IDB 初期化→復元の順序が必要 (`sqliteEngineHost.ts:219-233`) | backup/restore 呼び出しを削除 |
| 9 | なぜ `extractDomain` に注意が要るのか | `fallbackMigration.ts:19` が `migrationBackup.ts` の re-export を import し、削除だけで型エラーになる | 先に `utils/domainUtils.js` へ付け替え |
| 10 | なぜ `migrationBackup.ts` が re-export を持つのか | 旧実装の名残で、本体は `utils/domainUtils.ts:37`。現役の fallback→SQLite 移行が依存 | 本体を残し参照だけ戻す |
| 11 | なぜ `migrations.ts` は残すのか | ALTER TABLE/FTS/index の現行 schema 移行を既存 DB が実行する。ヘッダーに sunset 対象外と明記 | 削除対象から除外しコメント維持 |
| 12 | なぜ診断パネルに移行状態があるのか | 2026-07-17 の「計測基盤を先に作る」決定 (PBI 2026-07-17-08) で旧 DB の存在と Done flags を表示 | 移行撤去に合わせ UI の扱いを決定 |
| 13 | なぜ診断の移行セクションを撤去するのか | 移行機能がなくなると flags は更新されず、残すと「未完了」が恒久表示されて誤解を生む | UI セクションを削除 |
| 14 | なぜ `wa-sqlite-async.wasm` を消さないのか | `wasmAssets.ts` の名前は現行 `@subframe7536/sqlite-wasm` のビルド資産名で旧 npm パッケージとは別物 | WASM 資産名は触らない |
| 15 | なぜ `wa-sqlite` 依存を消すのか | 旧 2 経路が唯一の import 元。削除で ~2.7MB 相当の不要資産/依存が落ちる | `package.json` / lockfile から削除 |
| 16 | なぜ ChromeOffscreenTransport の justification が残るのか | 権限理由が旧エンジン名 `wa-sqlite` を指したまま | 現行 SQLite 利用を表す文言へ更新 |
| 17 | なぜ docs に移行記述が残るのか | `MIGRATION_GUIDE.md`、blog 6_9 の終了告知、`guides.html`、ストレージ/FAQ が過去前提を書く | 廃止注記と現行手順への案内に更新 |
| 18 | なぜ i18n/HTML に `diagMigration*` が多数あるのか | 診断パネルの旧 DB セクション、ヒント、リンク、失敗文言を日英で持つ | セクション撤去と同時に日英キーを削除 |
| 19 | なぜ status extras と constants があるのか | `sqliteStatus.ts` が旧 flags と実在 probe を収集し、`sqliteMessages.ts`/validators/panel が消費 | producer から consumer まで契約ごと削除 |
| 20 | なぜ storage keys が defaults/classification にあるのか | 旧移行 flags は raw-owned キーで settings migration の top-level 分類にも登録されている | inert 維持か削除かを判断し pin を同期 |
| 21 | なぜ raw-owned-keys audit に出るのか | `OPFS_MIGRATION_V2_*` / `IDB_MIGRATION_V2_DONE` が raw storage 所有キーとして pin される | キー方針に合わせ台帳とテストを更新 |
| 22 | なぜ関連テストが多数あるのか | 移行正しさを fake/orchestrator/実エンジン/parity/diagnostic 表示の各層で固定している | 旧仕様テストは削除、現役ラダーは維持 |
| 23 | なぜビルド成果物が小さくなるのか | wxt bundle が wa-sqlite の glue/wasm を解決しなくなり dist から消える (PBI 期待 2.7MB) | `npm run build` と zip 内容で実測 |
| 24 | なぜ package-lock/notices/license を更新するのか | runtime dep が 1 件減り `generate:dependings` / `generate-notices` / SBOM・license の対象が変わる | 生成スクリプトと release check を更新 |
| 25 | なぜ issue #153/#154 を閉じるのか | 実装完了と受付終了を記録し、open issue に古い案内を残さない | マージ後に状態とコメントを更新 |
| 26 | なぜ CHANGELOG に必要か | 旧 DB 自動移行の終了と配布物サイズの変化を利用者向けに説明する | 変更節に追記 |
| 27 | なぜ Firefox の削減が大きいのか | Firefox 版 zip に旧移行コードと wa-sqlite 関連資産を同梱していた | zip サイズを前後比較で記録 |
| 28 | なぜ Chromium にも未使用 wasm が居るのか | build が import 解決前の glue/public asset を同梱し得るため | build 出力の `wa-sqlite-*.wasm` 残存を確認 |
| 29 | なぜ Rust 更新と独立か | Rust は Cargo.lock と wasm artifact、本件は npm 依存と offscreen/UI で変更面が重ならない | 別 PR に分け順番を明示 |
| 30 | なぜ見積もりが 2〜3 日か | 5 ファイル削除だけでなく status/UI/i18n/テスト/docs/依存まで連鎖するため | 診断 UI 撤去込みで 3 SP 目安 |

### 検証系 (30)

| # | なぜ (問い) | 答 (根拠) | PBI への反映 |
|---|---|---|---|
| 1 | なぜゲート確認を記録するのか | PBI DoD と将来監査のため。2026-12-19 時点の #154 コメント 1 件・#153 コメントを根拠にする | 確認日と引用を記録 |
| 2 | なぜ issue の生データを見るのか | 台帳の要約はドリフトする。`gh issue view` で実際の comment 数・著者・本文を確認した | 確認コマンドと結果を残す |
| 3 | なぜ genuine の定義を明記するのか | 新規インストールの「未完了」表示や bot の linkback を報告に数えないため | 受け入れ基準に定義を入れる |
| 4 | なぜ `extractDomain` を型チェックで確かめるのか | re-export 依存の付け替え漏れは import エラーとして即検出できる | 置換直後に `npm run type-check` |
| 5 | なぜ `grep wa-sqlite` を残すのか | 依存・コード・文言の残骸を洗い出し許容がコメントのみと示す | 完了条件に grep 結果を入れる |
| 6 | なぜ `npm run validate` を回すのか | lint/type-check/unit/i18n/docs gates を一括で回し削除の波及を検出する | 受け入れ基準に必須 |
| 7 | なぜ `npm run build` を回すのか | 削除後も wxt ビルドが成立し旧 wasm が消えて zip が減ることを実測する | build 出力と zip 内容を確認 |
| 8 | なぜ zip の中身を見るのか | ソース削除だけでは build 成果物に残る可能性を否定できない | `wa-sqlite-*.wasm` 不在を DoD に |
| 9 | なぜ `npm run test:wasm` を回すのか | 直接削除しないが WASM 資産名変更や共有資産への巻き添えがないことを確認する | 検証コマンドに含める |
| 10 | なぜ E2E を回すのか | DB fallback 初期化や診断パネル操作は unit だけでは見えない | CI 3 シャード + usability で確認 |
| 11 | なぜ `opfsMigrationV2.test.ts` を削除するのか | 対象実装自体の単体テストで残すと import 解決が壊れる | 旧テストを削除対象に列挙 |
| 12 | なぜ diagnostic の移行テストを削除するのか | `deriveMigrationStatus`/`renderMigrationSection` 撤去で仕様が消える | 専用テストを削除し残存テストを更新 |
| 13 | なぜ `sqliteStatus.test.ts` を縮小するのか | `collectMigrationExtras` が消えるため。base STATUS の検証は残す | 削除対象と維持対象を分ける |
| 14 | なぜ raw-owned-keys pin を更新するのか | storage key を残すか消すかに合わせ台帳を同期し未使用キー放置検出を維持する | キー方針決定後に対応 |
| 15 | なぜ i18n パリティ検査が必要か | 日英から `diagMigration*` を消し漏れるとキー不整合や未使用が残る | ja/en 両方を同時更新 |
| 16 | なぜ docs chars と ADR links を見るのか | 日本語 docs 修正と ADR-014 追記の文字種・リンク切れを防ぐ | `check-docs-chars` / `lint:adr-links` |
| 17 | なぜ dependings を更新するのか | runtime dep と lockfile 変更で DEPENDINGS の数値・notices 件数が変わる | 生成と `check:dependings` |
| 18 | なぜ license 検査を回すのか | 依存削除で対象数が変わるため違反 0 件を再確認する | `npm run check-licenses` |
| 19 | なぜ旧ストレージ残骸の挙動を確認するのか | 旧プロファイルに flags が残っても新アプリが落ちないことを保証する | keys を inert 維持する場合のテストを検討 |
| 20 | なぜ fallback→SQLite 移行テストを残すのか | `fallbackMigration.ts` は現役で extractDomain 付け替えの回帰を検出する | 既存テストを維持 |
| 21 | なぜ OPFS→IDB→fallback の起動経路テストを残すのか | 削除対象は旧 DB 移行だけで現行ラダーは維持が受け入れ基準 | 起動経路テストを緑に保つ |
| 22 | なぜ `release:check:fast` を回すのか | リリース前ゲートの依存・文書整合を削除後に確認する | 検証コマンドに含める |
| 23 | なぜ手動確認項目を PBI に残すのか | 自動化できない実ブラウザ UI の最終確認を明示するため | 別 PBI/手動項目へリンク |
| 24 | なぜ PR に bundle size を書くのか | 期待効果を実測値として後から検証できる | zip/wasm 容量の前後値を記録 |
| 25 | なぜ 1 PR にまとめるのか | 削除・status/UI・docs・dep が 1 つの仕様変更で途中状態は build/test が壊れる | 1 ブランチ 1 PR で作成 |
| 26 | なぜ Firefox/Chromium 両方の zip を確認するのか | build 経路の差で旧 wasm が残る可能性がある | 各ブラウザ出力を確認 |
| 27 | なぜ現行 DB の読込テストを確認するのか | 旧 DB fixture を消すため通常データ読込回帰がないことを担保する | 既存の通常起動テストを維持 |
| 28 | なぜ `npm ci` を使うのか | lockfile 手修正の事故を防ぎ依存解決をクリーンに再現する | 変更後に `npm ci` と `validate` |
| 29 | なぜ `git grep migrationBackup` も見るのか | ファイル名・シンボル・定数の残存をコメントだけに収束させる | 残存確認対象に含める |
| 30 | なぜ分析全文を dev-docs に残すのか | issue 状況・コマンド結果・設計判断を後から再現できる | 本ファイルに全文を保存 |

### 設計系 (30)

| # | なぜ (問い) | 答 (根拠) | PBI への反映 |
|---|---|---|---|
| 1 | なぜ診断移行セクションは削除を選ぶのか | 移行機能がなくなり flags/probe が意味を失う。静的表示を残すより HTML/i18n/status 契約を減らせる | 撤去方針を PBI に記録 |
| 2 | なぜ静的な廃止表示にしないのか | 診断に古い案内を残すと問い合わせを誘発する。告知は CHANGELOG とガイドで足りる | HTML セクションごと削除 |
| 3 | なぜ storage keys は inert 残置の方針か | 旧プロファイルに残るキーを StorageKeys/defaults/classification から消すと互換面が広がる。定数と分類を残し writer/reader/UI だけ削る | キー削除は別判断と明記 |
| 4 | なぜ `LEGACY_*` 定数は消すのか | diagnostics/status の probe 専用だった。参照者ゼロを確認して削除 | `sqliteMessages.ts` から削除 |
| 5 | なぜ `migrations.ts` を触らないのか | 現行 schema の ALTER/FTS/index 移行は既存 DB に必須。誤削除はデータを壊す | ヘッダーの対象外注記を維持 |
| 6 | なぜ `fallbackMigration` の import を先に直すのか | 独立コミットで re-export 依存を切り、その後に削除する安全順 | 作業手順の最初に置く |
| 7 | なぜ `opfsWorker` の `runMigrationV2` 呼び出しだけ消すのか | `createEngine` / `bootSqliteEngine` の新規 DB 初期化は残すから | init 経路の差分を最小化 |
| 8 | なぜ `sqliteEngineHost` の backup/restore を消すのか | IDB 初期化を「backup→init→restore」から「init→fallback 移行」に単純化する | fallback 移行は残す |
| 9 | なぜ `MigrationBackupState` を host 合成型から外すのか | `migrationBackup` 由来の状態型が消えるため。`idbEngine` は `IdbeEngineState` に残る | host の型を縮小 |
| 10 | なぜ reader/orchestrator/worker を同時に消すのか | 3 ファイルで 1 本の旧 OPFS 経路を構成し個別に残すと参照が切れない | 削除単位を旧経路ごとに揃える |
| 11 | なぜ `wa-sqlite.d.ts` を消すのか | 旧 import 用の型宣言だけ。残すと型・knip の残留になる | 削除対象 5 ファイルに含める |
| 12 | なぜ SBOM の `LICENSE_CORRECTIONS` を消すのか | wa-sqlite が license フィールドを持たないための補正であり依存削除後は不要 | `scripts/generate-sbom.mjs` から削除 |
| 13 | なぜ `check-deps.mjs` の whitelist を直すのか | prod 依存一覧に旧パッケージ名が残ると削除後の照合と矛盾する | 実装時に参照を確認して削除 |
| 14 | なぜ `wasmAssets` の資産名を変えないのか | 現行 `@subframe7536/sqlite-wasm` のファイル名が wa-sqlite 系で消すと起動不能 | コメントのみ現行説明へ |
| 15 | なぜ docs は削除せず注記するのか | 外部リンク・過去版読者・ブログ履歴を壊さないため | 冒頭に 2026-12-17 廃止を明記 |
| 16 | なぜ MIGRATION_GUIDE の他移行を残すのか | fallback→SQLite、chrome.storage→SQLite 等は現役で診断操作も残る | 旧 DB 節だけ整理 |
| 17 | なぜ blog 告知を残すのか | 過去告知の記録。末尾に実施結果と現行案内を追記する | リンク切れを防ぐ |
| 18 | なぜ CHANGELOG に利用者向け記述を入れるのか | 旧 DB 自動移行終了と配布物サイズ変化は利用者に見える変更 | 変更節に明記 |
| 19 | なぜ ADR-014 に実施記録を追記するのか | ゲート根拠と削除対象・結果を設計履歴として残す PBI DoD | ADR-014 に日付入り追記 |
| 20 | なぜ issue #153/#154 を閉じるのか | 実施完了と受付終了を記録するため。ただし実装マージ後に行う | マージ後にクローズ |
| 21 | なぜ 1 PR にまとめるのか | 削除・status/UI・docs/dep が同じ仕様変更で途中状態は単体で壊れる | 1 ブランチで連続コミット |
| 22 | なぜコミットを分割するのか | import 付け替え、旧経路削除、status/UI 削除、docs/deps を分けるとレビューしやすい | 4 コミット目安 |
| 23 | なぜ `extractDomain` 本体を触らないのか | 現役の汎用ユーティリティであり import 元を戻すだけで足りる | `utils/domainUtils.ts` は不変更 |
| 24 | なぜ status extras を契約ごと消すのか | UI 撤去後の dead field を validator/message/protocol に残さないため | 型とテストを同時更新 |
| 25 | なぜ診断の他テストを壊さないよう確認するのか | compile options や lifecycle など残す診断機能のテストは維持する | 削除は移行関連の記述だけ |
| 26 | なぜコメント規約を守るのか | WHY のみ・既存流儀・絵文字なしを維持する | lint と docs chars で確認 |
| 27 | なぜ lockfile を `npm install` で再生成するのか | 手編集せず依存解決と hoisting を正しく再計算するため | package.json 変更後に実行 |
| 28 | なぜ Rust 更新と並列にしないのか | 両方 lockfile/artifact/検証を変えるため原因切り分けと検証予算の観点で別 PR にする | 実行順を PBI 表に明記 |
| 29 | なぜリリース確認を別 PBI にするのか | 実機/AMO/人手確認はコード変更と独立で認証やブラウザ環境に依存する | 2026-12-19-03 に分離 |
| 30 | なぜ却下案を残すのか | 「廃止表示に縮退」を検討したうえで削除を選んだ理由を将来に残す | 本分析と PBI に記録 |

### 対象 A の PBI 反映

- PBI 2026-09-05-32 のゲート確認を 2026-12-19 の issue 確認結果で更新し、実装ガイドに
  診断パネル撤去、storage key の inert 残置方針、WASM 資産名の参照切れ注意、docs/notice 更新、
  test 削除/更新の範囲を追記する。
- 実装順は (1) extractDomain import 付け替え、(2) 旧 2 経路と型宣言削除、
  (3) diagnostics status/UI/i18n/テスト撤去、(4) docs/ADR/CHANGELOG、(5) package 依存と lock/notices、
  (6) validate/build/CI。
- 期待効果: wa-sqlite 依存と旧資産の削除、Firefox/Chromium の不要 WASM/コード削減、
  診断・status 契約の簡素化。

---

## 対象 B: Rust/WASM クレートの patch 更新 (PBI 2026-12-19-02)

### 現状の実測 (2026-12-19)

`cargo update --dry-run` (各 `wasm/*/Cargo.lock`):

| クレート | 主な更新候補 |
|---|---|
| 共通 | `rustc-hash` 2.1.3→2.1.5、`wasm-bindgen` 系 0.2.128→0.2.130 |
| pii-sanitizer / tag-cooccur | `serde` 1.0.229→1.0.230、`serde_core`/`serde_derive`、`syn` 3.0.6→3.0.10、`unicode-ident` 1.0.26→1.0.27、`pin-project-lite` 0.2.17→0.2.19 |
| sentence-dedup / textrank | `bumpalo` 3.20.3→3.20.4 (once_cell 1.21.4 を除去)、`syn`、`unicode-ident`、wasm-bindgen 系 |
| js-strings | `rustc-hash` 2.1.3→2.1.5 のみ |

- `rust-toolchain.toml` は Rust 1.98.1 pin。ローカル cargo 1.98.1 / wasm-pack 0.15.0。
- 成果物は `npm run build:wasm` (`wasm/crates.json` + `scripts/build-wasm.mjs`) が生成し、
  `scripts/postprocess-wasm-glue.mjs` で glue を後処理、`src/wasm` / `public/wasm` へコピーする。
- CI `wasm-test` は Rust tests、fresh rebuild と committed artifact の parity、glue/dts stale check、
  shipped src/public の cmp、`crates.json` の `maxBytes` (pii 61440 / textrank 41984 /
  sentence-dedup 32768 / tag-cooccur 86016) を検証する。
- `cli/Cargo.lock` にも patch 候補 (serde_json 等) があるが CLI は独立クレート・独立テストで、
  本 PBI の wasm artifact 対象外。別タスクとして記録する。

### 原因系 (30)

| # | なぜ (問い) | 答 (根拠) | PBI への反映 |
|---|---|---|---|
| 1 | なぜ今更新するのか | cargo update --dry-run で全 wasm クレートに patch 更新候補があり前回 npm 更新の残件 | PBI 2026-12-19-02 を起票 |
| 2 | なぜ npm 更新と別なのか | Cargo.lock は独立ファイルで成果物再ビルドと wasm-test が必要 | 別 PR の非機能 PBI |
| 3 | なぜ Cargo.lock が 5 つあるのか | クレートはスタンドアロン維持で js-strings を含む 5 ディレクトリが各自 lock を持つ | 5 クレートを確認対象に |
| 4 | なぜ js-strings も対象か | 共有 lib crate で rustc-hash の lock を持つ。wasm-pack 対象外だが cargo test 対象 | libCrates として cargo test |
| 5 | なぜ候補は patch だけか | dry-run の結果が semver 互換の patch 更新だけだった | メジャー更新は対象外 |
| 6 | なぜ wasm-bindgen が重要か | 0.2.128→0.2.130 で生成 glue/バイナリが変わり postprocess と parity gate に影響しうる | 中核リスクとして明記 |
| 7 | なぜ serde が上がるのか | pii-sanitizer/tag-cooccur で 1.0.229→1.0.230、serde_core/derive も追随 | build/test で互換確認 |
| 8 | なぜ syn/unicode-ident が上がるのか | wasm-bindgen/serde_derive の proc-macro 推移依存が追随する | lock 更新で自動追随 |
| 9 | なぜ rustc-hash が上がるのか | 全クレートで 2.1.3→2.1.5。FxHash の membership 意味論は不変の patch | parity で意味論確認 |
| 10 | なぜ once_cell が消えるのか | sentence-dedup/textrank で wasm-bindgen 0.2.130 の依存グラフから不要になり除去 | lock 差分を確認 |
| 11 | なぜ wasm-pack を固定しないのか | Rust toolchain は pin するが wasm-pack は latest 実行。今回は変更しない | 実行版を記録 |
| 12 | なぜ成果物の再ビルドが要るのか | lock だけでなく wasm/glue をコミットし CI が fresh rebuild と cmp で検証する | build:wasm を必須手順に |
| 13 | なぜ parity gate があるのか | WASM と TS の挙動一致を crate ごとの paritySuites で検証する契約 | 全 parity suite を回す |
| 14 | なぜサイズ上限があるのか | crates.json の maxBytes が pii 61440 / textrank 41984 / sentence 32768 / tag 86016 を強制する | 更新後に実測比較 |
| 15 | なぜ postprocess が壊れ得るのか | wasm-bindgen の glue 形式が変わると import.meta.url 分岐の置換が失敗する設計で失敗は明示される | postprocess とテストを確認 |
| 16 | なぜ src と public の cmp があるのか | ビルド出力を両方にコピーし出荷バイナリの同一性を CI が検証する | コピー結果を git diff で確認 |
| 17 | なぜ sentence-dedup は publicShip=false か | STAGED としてビルド・postprocess・src コミットだけ行い publicShip はしない | 既存扱いを維持 |
| 18 | なぜ cli の Cargo.lock は別か | CLI は独立クレートで別の更新候補 (serde_json 等) を持ち本 PBI の wasm artifact 範囲外 | 別タスクとして注記 |
| 19 | なぜ reproducibility watch が関係するのか | PBI 2026-09-25-26 が Cargo.lock 変更を再評価トリガーにしている | ツールチェーンと差分を記録 |
| 20 | なぜ toolchain を上げないのか | rust-toolchain.toml は 1.98.1 pin で更新は別判断。今回は lock の patch のみ | 範囲外と明記 |
| 21 | なぜ byte 同一性を求めないのか | ホストパス/wasm-bindgen banner でホスト間差があるため行動 parity と size gate が契約 | CI の同等性ゲートに任せる |
| 22 | なぜ lock の手編集を禁止するのか | 推移依存の解決とチェックサムを cargo に任せる必要がある | cargo update を使う |
| 23 | なぜ crates.json は変えないのか | バージョンは書かず crate 一覧・パス・size 上限だけを持つ SSOT | 原則変更なし |
| 24 | なぜ docs/DEPENDINGS を触るのか | npm の数値は不変だが Rust/WASM の更新記録を依存管理文書に残す価値がある | 結果を追記 |
| 25 | なぜ CHANGELOG に書くのか | 開発者向けツールチェーン更新として記録する | テスト・開発節へ追記 |
| 26 | なぜ 1 回で全クレートを揃えるのか | wasm-bindgen family を揃えないと同種間で生成器の差が出る | 5 クレート一括更新 |
| 27 | なぜ patch でも検証を厚くするのか | wasm-bindgen は生成コードとバイナリ形式に触るため | build:wasm + parity + wasm-test |
| 28 | なぜ estimate は小さいのか | ソース変更はなく lock と生成物の更新、ビルド・テストが中心 | 2 SP 目安 |
| 29 | なぜ dry-run 出力を残すのか | 変更前の候補を再現可能にする監査証跡 | PBI に候補一覧を記録 |
| 30 | なぜ Rust 更新を先にやるか | 依存更新は低リスクで後の wasqlite sunset と検証を分離できる | 実行順を PBI 表に明記 |

### 検証系 (30)

| # | なぜ (問い) | 答 (根拠) | PBI への反映 |
|---|---|---|---|
| 1 | なぜ候補を dry-run で確認するのか | cargo update --dry-run で patch 以外の major 混入を先に防ぐ | 候補を PBI に固定 |
| 2 | なぜ全 5 クレートで cargo update するのか | 各 dir が独立 lock を持つため | 全 lock の差分を出す |
| 3 | なぜ version 差分を目視するのか | 予期した patch 範囲だけで増減がないか確認する | PR に before/after を記載 |
| 4 | なぜ npm run test:wasm を回すのか | 全クレートの cargo test を manifest 駆動で実行する | 5 dir を検証 |
| 5 | なぜ npm run build:wasm を回すのか | wasm-pack ビルド・glue postprocess・コピーを SSOT スクリプトで行う | 生成物を作り直す |
| 6 | なぜ git status を確認するのか | 生成物・lock 以外の意図しない変更検出 | 変更ファイルの範囲を確認 |
| 7 | なぜ parity suite を回すのか | 動作差を TS と突き合わせる契約 | crates.json の paritySuites をすべて実行 |
| 8 | なぜ maxBytes を測るのか | 更新でサイズ上限超過していないか確認する | 4 crate の byte 数を記録 |
| 9 | なぜ postprocess テストを回すのか | glue 形式変化の検出ロジック自体が壊れないか確認する | scripts/__tests__/wasm-crates.test.ts |
| 10 | なぜ npm の package.json/lock が不変か確認するのか | 別エコシステムの巻き添え変更を防ぐ | git diff で確認 |
| 11 | なぜ check:dependings を回すのか | DEPENDINGS の npm 数値と文書が壊れていないか確認する | release check でも確認 |
| 12 | なぜ npm run validate を回すのか | unit/type/lint/i18n/docs の全体ゲートを通す | 必須 |
| 13 | なぜ npm run build を回すのか | wxt が更新後 public/src wasm を問題なく取り込めるか確認する | ビルド成功と警告契約を確認 |
| 14 | なぜ E2E を回すのか | WASM 演算を使う PII/textrank 経路の配線回帰を確認する | CI で検証 |
| 15 | なぜ Firefox smoke をこの PBI で必須にしないのか | 実機 smoke はリリース前確認 PBI で実施しここでは wasm-test と build をゲートにする | 依存関係を明記 |
| 16 | なぜ git diff --stat を見るのか | 生成物サイズと lock の変更量を把握し意図しない差分を防ぐ | PR 本文に要約 |
| 17 | なぜ toolchain/wasm-pack の版を記録するのか | 再現性の条件を後から確認できるようにする | PBI 実測欄に記録 |
| 18 | なぜ CI wasm-test を必須にするのか | fresh rebuild と committed artifact の cmp を含む最終ゲート | PR CI 緑を条件に |
| 19 | なぜ byte サイズ delta を記録するのか | size gate と今後の可視性のため | PBI/PR に記載 |
| 20 | なぜ lock の integrity を cargo に任せるのか | checksum の手計算は事故るため | cargo update 出力をそのまま保持 |
| 21 | なぜ once_cell 除去の参照が無いと言えるのか | cargo test / build が依存解決込みで通ることで確認 | cargo test で担保 |
| 22 | なぜ CI の rust toolchain と一致させるのか | rust-toolchain.toml 1.98.1 が CI とローカルの基準 | toolchain 版を記録 |
| 23 | なぜ size gate の緩和をしないのか | 上限は bundle 予算の契約であり根拠なく上げない | 超過時は原因を調べる |
| 24 | なぜ STAGED crate も test するのか | sentence-dedup は publicShip false でも crates 一覧・parity 対象 | build/test 対象に含める |
| 25 | なぜ js-strings に wasm-pack を使わないのか | lib-only で cargo test のみが契約 | crates.json の libCrates に従う |
| 26 | なぜ fresh rebuild を CI に任せるのか | ローカル incremental では差分を見落とす可能性がある | CI wasm-test の fresh gate を信頼 |
| 27 | なぜ user-visible 挙動が不変と言えるのか | patch 更新と parity suite / E2E で確認できる範囲 | CHANGELOG は開発者向け |
| 28 | なぜ rollback しやすいのか | Cargo.lock と生成物の変更を 1 PR にまとめ revert 可能 | 1 PR 方針 |
| 29 | なぜ cli を含めないと決めたことを記録するのか | 別の lock と CLI テスト体系を持ち範囲を混ぜないため | 別候補として注記 |
| 30 | なぜ分析を文書化するのか | 候補・ゲート・範囲を将来の依存更新時に再利用する | 本ファイル |

### 設計系 (30)

| # | なぜ (問い) | 答 (根拠) | PBI への反映 |
|---|---|---|---|
| 1 | なぜ PBI を別に立てるのか | npm 更新・wasqlite 削除と変更対象と検証ゲートが異なる | 2026-12-19-02 を新設 |
| 2 | なぜ 1 PR で 5 クレートをまとめるのか | wasm-bindgen family を揃え独立 lock でも同一変更としてレビューする | 5 lock 同時更新 |
| 3 | なぜ Cargo.toml を変えないのか | バージョン制約は semver 範囲のまま lock の patch 解決だけを行う | 依存制約は不変更 |
| 4 | なぜ toolchain/wasm-pack を上げないのか | 別の再現性判断であり今回の patch 更新と混ぜない | 範囲外 |
| 5 | なぜ cargo update を引数なしで使うのか | 互換範囲内の最新解決を cargo に任せる | 手作業で version を指定しない |
| 6 | なぜビルドは manifest スクリプト経由か | crate 列挙・コピー・postprocess の SSOT が wasm/crates.json + scripts/build-wasm.mjs | npm run build:wasm を使う |
| 7 | なぜ生成物をコミットするのか | リポジトリが配布資産を保持し CI が同一性を検証する運用 | 生成物差分をコミット |
| 8 | なぜ size 超過時に上限を上げないのか | 契約を緩めず原因 (依存/最適化) を確認する | 落とし穴に明記 |
| 9 | なぜ postprocess 失敗時に生成 glue を手修正しないのか | 再現性が失われ次回ビルドで再発する | スクリプト修正か version 判断を別途 |
| 10 | なぜ cli を別扱いにするのか | CLI は独立 crate で extension 配布物に含まれず別の依存解決・テストを持つ | 別 PBI 候補として残す |
| 11 | なぜ Rust 依存の版を docs に残すのか | DEPENDINGS は npm 主体だが Rust/WASM 節があり更新の来歴を追える | 実測欄に追記 |
| 12 | なぜ npm と同時変更しないのか | lockfile/生成物/検証の交絡を避ける | 別 PR |
| 13 | なぜ paritySuites を使うのか | 手書きのテスト列挙ではなく manifest が正規の検証対象を持つ | crates.json の paritySuites を実行 |
| 14 | なぜ maxBytes を PBI の受け入れに入れるのか | artifact 容量は配布物契約の一部 | 上限内を条件に |
| 15 | なぜ wasm-bindgen の生成 API を手で触らないのか | 生成物は wasm-pack が作るもので手編集しない | 生成物は再生成のみ |
| 16 | なぜ rustc-hash の patch を安心できるのか | FxHash の集合意味論は同一で parity と既存テストで担保 | parity 実行 |
| 17 | なぜ js-strings を cargo test するのか | 共有 crate の whitespace/hash semantics の退行を防ぐ | test:wasm に含まれる |
| 18 | なぜ build:wasm の plan を確認するのか | manifest 改廃時の実行順・コピー先を把握する | --print-plan で確認 |
| 19 | なぜ CI wasm-test の fresh rebuild が要るのか | 手元の incremental build と committed artifact の差分検出 | CI ゲートを最終条件に |
| 20 | なぜ E2E の全件を必須にしないのか | WASM の内部差は parity suite が主契約で E2E は配線の補助 | validate + build + CI で確認 |
| 21 | なぜ更新を別 commit にまとめるのか | ロールバック単位を lock+生成物に揃える | 1 PR 内適切な commit |
| 22 | なぜ Rust 更新を先に実行する順か | 低リスクな依存更新を先に終え wasqlite の大きな変更と切り分ける | 実行順を明記 |
| 23 | なぜ将来 Dependabot cargo を検討する余地を残すのか | npm 監視は追加済みだが Cargo は別エコシステムで自動化未設定 | 別途検討と注記 |
| 24 | なぜ lock の差分をレビューしやすくするのか | 生成物バイナリは差分が読めないので版・サイズ・検証結果をテキストで残す | PBI/PR に表形式で記録 |
| 25 | なぜ失敗時の戻し方を決めるのか | size/glue/parity の失敗時に lock 更新を分割して切り分けるため | 失敗時手順を実装者注記へ |
| 26 | なぜドキュメント文字種規約を守るのか | 日本語 docs の check-docs-chars が CI で走る | check-docs-chars |
| 27 | なぜ release check を回すのか | 文書と数値の整合をリリース前ゲートで確認する | release:check:fast |
| 28 | なぜ実測を PBI に書き戻すのか | 次回 patch 更新の基準値 (version/size/日時) にする | 実装結果欄を設ける |
| 29 | なぜ分析を独立文書にするのか | why の全文と候補一覧を残し PBI には要点だけ載せる | 本ファイル |
| 30 | なぜ cli の patch 候補を忘れないように記録するのか | 別 PR の依存更新候補として残し将来の棚卸しで拾える | 別タスク候補に明記 |

### 対象 B の PBI 反映

- PBI 2026-12-19-02 を新設し、5 クレートの Cargo.lock patch 更新と成果物再ビルド、
  parity/size/fresh-rebuild ゲート、CLI を範囲外とすること、toolchain/wasm-pack は今回据え置くことを記載。
- 見積もり 2 SP / 副作用 🟡 (配布 WASM の生成物変化。挙動は parity で確認)。

---

## 対象 C: リリース前の実機・人手確認 (PBI 2026-12-19-03)

### 現状の実測 (2026-12-19)

- `collectEnvironmentMetadata` 実測: Firefox Developer Edition 163.0b1 (アプリあり)、
  Microsoft Edge 158.0.4370.61 (アプリあり)、Google Chrome は不在 (`not-installed`)。
- `npm run smoke:ga` は `OW_E2E_PROBE=0` の配布 zip をビルドし、指定ブラウザで 10 フローを実行、
  `reports/ga-smoke/<version>-<date>/report.md|json` を出す。`reports/` は gitignore 済み。
  `--browsers=firefox --no-assisted --write-log` で Firefox のみ実行し
  `dev-docs/manual-tests/release-ga-smoke.md` に追記できる。
- AMO は `scripts/publish/amo-submit.mjs` が `AMO_AUTO_SUBMIT=true` と
  `WEB_EXT_API_KEY`/`WEB_EXT_API_SECRET` を要求する。現在の env には無く実 sign は実行不可。
  ローカルでは `scripts/__tests__/publish-stores.test.ts`、`npx web-ext lint`、
  `node scripts/publish/amo-prepare-sources.mjs` で認証不要の範囲を確認できる。
- `pbi/2026-12-09-07-fix-verify-docs-refresh-gaps.md` の未確認 2 項目は人手前提のまま:
  実機手順の通し確認と `docs/images/` 8 枚 (`encrypted-backup-{auth,created,panel,restored}.png`,
  `obsidian-api-key.png`, `obsidian-daily-notes.png`, `obsidian-plugin-install.png`,
  `yasumaro-setup.png`) の目視突合せ。
- 前回の `release-ga-smoke.md` 記録は v6.9.82 (2026-12-01)。現在のパッケージ版は 6.9.87。

### 原因系 (30)

| # | なぜ (問い) | 答 (根拠) | PBI への反映 |
|---|---|---|---|
| 1 | なぜ手動確認が残るのか | 実ブラウザ・ストア認証・人の目視が必要で CI の自動化範囲外だから | PBI 2026-12-19-03 に切り分け |
| 2 | なぜ Firefox smoke が必要か | puppeteer-core 26 の installExtension 変更を含む実 Firefox WebDriver BiDi で配布 zip を読み込む経路を検証する | 実機 smoke を最優先にする |
| 3 | なぜ今の版で回すのか | 前回記録は v6.9.82 (2026-12-01) で現在 6.9.87 は E2E/依存/wasqlite の変更を含む | 直近 main の版で実施 |
| 4 | なぜローカルで Firefox を回せるのか | collectEnvironmentMetadata が Firefox Developer Edition 163.0b1 を検出済み | Firefox を target に実行 |
| 5 | なぜ Chrome がブロックか | この環境は Google Chrome.app 不在 (not-installed)。既定の 3 ブラウザ一括は失敗する | --browsers=firefox で部分実行し blocker を記録 |
| 6 | なぜ Edge は候補か | Edge 158.0.4370.61 がインストール済みで追加検証可能 | 余力があれば Edge も実行 |
| 7 | なぜ AMO 実 sign ができないのか | amo-submit.mjs は AMO_AUTO_SUBMIT=true と WEB_EXT_API_KEY/SECRET を要求し現在 env に無い | 認証必須の blocker として記録 |
| 8 | なぜ web-ext がローカルコマンドに無いのか | devDependencies にあり npx web-ext sign で呼ぶ設計だから | npx/unit test で間接検証 |
| 9 | なぜ実 sign なしで検証できる範囲があるのか | 準備・gate・引数・lint は credentials なしでローカル検証できる | publish-stores.test.ts と web-ext lint を実行 |
| 10 | なぜ PBI 12-09-07 が未完了か | 実機手順と画面画像 8 枚の目視確認が人手前提で未確認のまま残置 | 実機/画像を手動項目として明示 |
| 11 | なぜ画像確認を自動化しないのか | 現在の画面と docs/images 8 枚の一致判定は人的比較で秘密情報が写らない確認も必要 | 目視項目として残す |
| 12 | なぜ画像が 8 枚か | encrypted-backup 4 種、obsidian-api-key、obsidian-daily-notes、obsidian-plugin-install、yasumaro-setup がガイドに参照される | チェックリストを PBI に列挙 |
| 13 | なぜ通知・診断パネルの目視が残るのか | OS ネイティブ通知クリックや見た目の最終確認は headed 自動化の外 | assisted/manual 項目へ |
| 14 | なぜ診断パネルの目視は今回重要か | wasqlite sunset で移行セクションが消えるため残存表示やレイアウト回帰を確認する | sunset 後の目視対象に追記 |
| 15 | なぜ release-ga-smoke.md に結果表があるのか | ブラウザ x 10 フローの実施記録がテンプレート化されている | --write-log で追記 |
| 16 | なぜ OW_E2E_PROBE=0 が大事か | 配布用 zip に probe が混入しないことを smoke が検証する | smoke:ga の Stage 1 に任せる |
| 17 | なぜ smoke:ga のフロー数が 10 か | 記録から webhook まで主要ユーザー経路を網羅し 9 合格+1 Assisted が記録形式 | マトリクスに沿って記録 |
| 18 | なぜ assisted が既定なのか | TTY ではブラウザ外枠 UI や OS 通知を人間が確認できる | --no-assisted で自動分だけ実行 |
| 19 | なぜ 3 ブラウザ結果が合否なのか | リリースチェックリストが 3 ブラウザの 10 フローを要求している | 未実施ブラウザを明記 |
| 20 | なぜ AMO の sources archive が必要か | AMO 審査員がソースから再ビルドするため --upload-source-code に zip が要る | prepare スクリプトとテストを確認 |
| 21 | なぜ AMO の再実行に注意が必要か | 同版再提出は Conflict になり再実行するとステップだけ赤になる | 手順に明記し再送しない |
| 22 | なぜ --approval-timeout 0 か | 人手レビューが数日かかるため CI を待たせない | コマンド仕様を確認 |
| 23 | なぜ Edge publish の手動 fallback があるのか | 処理中 InProgressSubmission のとき Partner Center から後日手動 publish する方針 | 今回の対象外として記録 |
| 24 | なぜ手動確認を PBI 12-09-07 と新 PBI 03 に分けるのか | 12-09-07 はドキュメント刷新の残確認、03 はリリース前実機/ストア確認でスコープが違う | 相互リンクする |
| 25 | なぜ PBI 09-05-32 のゲート確認はここに含めないのか | issue #154 の報告ゼロ確認は GitHub から実行可能で sunset PBI 側の作業 | PBI 09-05-32 に分離 |
| 26 | なぜ画像の秘密情報注意が再発するのか | 設定画面の API キー表示を撮り直すと写り込みやすい | チェックリストに秘密情報注意を入れる |
| 27 | なぜ 3 ブラウザすべてを CI で自動化しないのか | 実ブラウザのバイナリ・GUI・OS 通知・ストア認証が CI に無い | 手動/ローカル実行を正式手順に |
| 28 | なぜ smoke の結果をコミットするのか | 版ごとの実施証跡と再現手順を残しリリース判断に使う | --write-log の差分を確認 |
| 29 | なぜ 1 回の実行で終えたいのか | ビルドとブラウザ起動に時間がかかるためコード変更後にまとめて回す | 実行順を PBI に明記 |
| 30 | なぜ残タスクを分析するのか | 自動化可能/Firefox のみ可能/認証必須/人手必須を分離し完了と誤認しないため | 本ファイルと PBI 03 |

### 検証系 (30)

| # | なぜ (問い) | 答 (根拠) | PBI への反映 |
|---|---|---|---|
| 1 | なぜブラウザ環境を先に確認するのか | collectEnvironmentMetadata で Firefox 163.0b1/Edge 158、Chrome not-installed を確定できる | 実行ログに環境を記録 |
| 2 | なぜ Firefox smoke を実行するのか | 実配布 zip を WebDriver BiDi で installExtension し 10 フローを検証する | PBI 受け入れ基準の主項目 |
| 3 | なぜ --no-assisted を使うのか | 非対話で自動フローを回し assisted 項目は手動残しと明示できる | 実行コマンドに明記 |
| 4 | なぜ Chrome 不在を記録するのか | Firefox 合格を 3 ブラウザ合格と偽らないため | 未実施理由として記録 |
| 5 | なぜレポートを確認するのか | reports/ga-smoke/<版>-<日付>/report.md|json のフロー結果と locale 確認を読む | 結果の要約を PBI に転記 |
| 6 | なぜ secret leak guard を信頼するのか | reporter が書き出し前に秘密情報混入を検査する | レポートを確認し secrets を貼らない |
| 7 | なぜ --write-log を使うのか | release-ga-smoke.md に版/日付/OS/ブラウザ版/結果を追記できる | docs 差分を確認 |
| 8 | なぜ publish-stores.test.ts を回すのか | AMO の auto-submit gate・sources archive 必須・引数・Edge fallback を単体検証できる | AMO 代替検証の 1 つ |
| 9 | なぜ web-ext lint を回すのか | AMO 提出前の manifest/権限/パッケージ検査を credentials なしで行える | verification 手順に追加 |
| 10 | なぜ sources archive を作るのか | prepare スクリプトが dist/yasumaro-<version>-sources.zip を生成することをローカル確認できる | 生成パスとサイズを記録 |
| 11 | なぜ AMO 実 sign をやらないのか | 認証情報が無く偽装実行しても実提出の検証にならない | blocker として明記 |
| 12 | なぜ credential env の有無を確認するのか | AMO/WEB_EXT の env が未設定で無断で secret を探さないため | env の有無だけ記録 |
| 13 | なぜ画像ファイル一覧を確認するのか | 参照される 8 枚の存在・サイズを確認し欠落を検出する | 目視前にファイル整合を確認 |
| 14 | なぜ画像の目視を残すのか | 画面一致と秘密情報非写りの最終判断は人間でしかできない | 未確認項目として残す |
| 15 | なぜ release:check:fast を回すのか | 依存・文書・privacy などのリリース前ゲートを軽く確認する | 検証に含める |
| 16 | なぜ npm run build と probe 設定を見るのか | 配布物が probe なしで最新コードを含むことを確認する | smoke:ga Stage 1 に任せつつログ確認 |
| 17 | なぜ git status を見るのか | reports/ が .gitignore 下にありテスト生成物を誤コミットしないため | reports/ は無視されている |
| 18 | なぜ手動チェックリストを更新するのか | 実施ログと未実施項目を版ごとに残すため | release-ga-smoke.md を更新 |
| 19 | なぜ PBI 12-09-07 の未確認項目を残すのか | 実機手順と画像は smoke のフロー合格と同義ではないため | チェックを不用意に埋めない |
| 20 | なぜ PBI 09-05-32 のゲート根拠を再確認するのか | ADR-014 の判定はコード削除の前提なので日付と報告を再確認する | 2026-12-19 に issue 確認済み |
| 21 | なぜ issue #154 のコメント著者を見るのか | bot の linear linkback を genuine 報告と誤認しないため | 確認記録に著者を書く |
| 22 | なぜ診断パネルの操作を実機で見るのか | sunset 後の UI 撤去が意図どおり反映されているか確認する | 手動/assisted 確認項目へ |
| 23 | なぜ通知クリックを自動化しないのか | OS ネイティブ通知のクリックはブラウザ自動化の外 | assisted 確認項目へ |
| 24 | なぜ複数ブラウザの版を記録するのか | 将来の再現と障害切り分けのため | 実施ログの項目に沿う |
| 25 | なぜ Edge を追加実行するか検討するのか | Firefox は必須でも Edge が入っているため Chrome 不在でも 2 ブラウザ目を確認できる | 余力があれば実行し結果記録 |
| 26 | なぜ古いログを消さないのか | 過去版の履歴を残し現在の実行との差分を見られるようにする | 追記方式を維持 |
| 27 | なぜ command の再現性を残すのか | 次回の担当者が同じ引数で再実行できるようにする | 実行コマンドを PBI/ログに記載 |
| 28 | なぜ PBI/CHANGELOG に doc 変更を反映するのか | 実施記録と残課題を追跡可能にする | PBI 03 を更新 |
| 29 | なぜ tests を通したあとに smoke を回すのか | コード変更で壊れた版を smoke しても意味がないため | コード PR マージ後に実行 |
| 30 | なぜ最終的に残る blocker を明記するのか | Chrome 不在・AMO 認証・人手目視を隠さず次に誰が何をするか明確にする | PBI 03 の未解決一覧 |

### 設計系 (30)

| # | なぜ (問い) | 答 (根拠) | PBI への反映 |
|---|---|---|---|
| 1 | なぜ新 PBI 03 を作るのか | リリース前の実機・ストア・人手確認を実装 PBI と分離して管理するため | pbi/2026-12-19-03 を起票 |
| 2 | なぜ Firefox だけ実行するのか | 実機が存在し puppeteer-core 26 の検証対象。Chrome は不在で逼迫できない | 目標を Firefox の smoke 合格に絞る |
| 3 | なぜ Chrome 不在を user 判断に残すのか | 勝手にインストールしない。必要なら GA_SMOKE_CHROME_BIN で指定できる | 手順と env を注記 |
| 4 | なぜ Edge は optional か | インストール済みだが残タスクの主対象は Firefox。時間があれば追加で確認 | 任意実行として記載 |
| 5 | なぜ smoke を最終コード変更後に行うのか | 成果物 zip が古いコードの検証にならないようにする | 実行順を明記 |
| 6 | なぜ --write-log を検討するのか | リポジトリに実施記録を残す公式手段だから | 実行後に docs 差分を確認して採用 |
| 7 | なぜ AMO 実 sign を保留するのか | 秘密情報がなく実行不能。認証はリリース workflow の secret 管理に閉じる | blocker と必要 secret を記録 |
| 8 | なぜ AMO の代替検証をローカルで行うのか | 提出コマンド・sources archive・lint のうち認証不要の範囲を先に潰せる | unit test + lint + prepare |
| 9 | なぜ web-ext lint を使うのか | AMO の静的検査に近い確認をローカルでできる | 結果を PBI に記録 |
| 10 | なぜ sources archive を残さないのか | dist は生成物で提出は workflow が再生成する。ローカルでは存在確認だけ | 生成物をコミットしない |
| 11 | なぜ画像確認を PBI 12-09-07 側に残すのか | 画像 8 枚の目視はドキュメント刷新 PBI の未確認項目そのもの | 新 PBI から参照 |
| 12 | なぜ通知/診断の目視を新 PBI に置くのか | sunset 後の診断 UI と OS 通知はリリース前の画面確認 | 手動項目として列挙 |
| 13 | なぜ PBI 12-09-07 とリンクするのか | 未確認項目の重複管理を避けどちらを完了にすればよいか明確にする | 相互参照を追加 |
| 14 | なぜ PBI 09-05-32 を別扱いにするのか | ゲート検証と大規模削除はコード作業で issue から現在確認できる | 2026-09-05-32 側で実施 |
| 15 | なぜ manual の完了条件を「人による確認」にするのか | 自動テスト合格を目視確認の代わりにすると誤認が残る | チェックボックスは人間確認時のみ |
| 16 | なぜテスト結果を docs に記録するのか | 版ごとのリリース判断証跡になる | release-ga-smoke.md に追記 |
| 17 | なぜ secret をレポートに書かないのか | 設定画面の情報にも秘密が混じり得る。reporter も検査する | 秘密情報禁止を再確認 |
| 18 | なぜ blocker を分けて書くのか | Chrome 未導入 / AMO 認証なし / 人手目視は解消主体が違う | PBI 03 に分類表 |
| 19 | なぜ今回の自動検証で Firefox を完了扱いにするのか | smoke:ga の stage 1/3 が実 artifact と実 Firefox で 10 フローを検証するため | Firefox の受け入れ基準を明確化 |
| 20 | なぜ 3 ブラウザ全部を必須にしないのか | 環境制約で実行できない項目を虚偽完了にしないため | 未実施を明記 |
| 21 | なぜ再現コマンドを残すのか | 次回のリリース担当が同じ手順を踏めるようにする | PBI にコマンド記載 |
| 22 | なぜ報告形式を md/json の両方確認するのか | 人間向け要約と機械可読な詳細の両方があるため | report.md を主、json を補助に |
| 23 | なぜ失敗時に PBI を分けるのか | smoke の失敗が製品不具合なら修正 PBI を立て手動確認 PBI と混ぜない | 失敗時手順を注記 |
| 24 | なぜ今回の変更で版を上げないのか | リリース版番号はリリース作業で決める。作業版 6.9.87 のまま検証する | 版を偽らない |
| 25 | なぜ docs chars を確認するのか | release-ga-smoke.md と PBI の日本語が規約対象 | node scripts/check-docs-chars.mjs |
| 26 | なぜ無関係なブラウザ自動導入をしないのか | 環境変更はユーザーの管理外で CI でも再現しないため | blocker 記録に留める |
| 27 | なぜ AMO の失敗既知事項を記録するのか | 同版 Conflict の再実行が赤を生む既知挙動を再発させない | 手順に注意書き |
| 28 | なぜ最終報告で残 blocker を明示するのか | 残タスクを「完了」と誤認しないため | 最終要約と PBI 03 に列挙 |
| 29 | なぜ分析で C を分離したのか | 実装可能/実行可能/人間待ちを分け次の作業を明確にするため | 本ファイルと実行順 |
| 30 | なぜ実機確認 PBI の完了条件を分けるのか | コード削除 PBI と人手確認 PBI がお互いを待たないようにする | PBI 間の依存を明記 |

### 対象 C の PBI 反映

- PBI 2026-12-19-03 を新設し、Firefox 実機 smoke、AMO 認証不要範囲の検証、
  release ログ更新、残る blocker (Chrome 不在、AMO 実 sign の secret、人手目視) を分離して記録。
- PBI 2026-12-09-07 は人手確認待ちのまま維持し、新 PBI と相互参照する。
- 実行結果は `dev-docs/manual-tests/release-ga-smoke.md` と PBI に記録する。

---

## 今回の分析から生まれた PBI と実行順

| PBI | 内容 | ゲート/状態 | 見積もり |
|---|---|---|---|
| 2026-09-05-32 (更新) | wa-sqlite 旧移行コード削除 | ADR-014 ゲート充足 (2026-12-19 issue #154 報告ゼロ確認) | 3 SP |
| 2026-12-19-02 (新規) | Rust/WASM patch 更新と成果物再ビルド | 候補確定 (dry-run) | 2 SP |
| 2026-12-19-03 (新規) | リリース前実機・人手確認 | Firefox 実行可 / Chrome・AMO・目視は blocker 分離 | 2 SP |
| 2026-12-09-07 (既存) | 実機・画像の人手確認 | 未確認 2 項目を維持 | 3 SP |

実行順: 09-05-32 (ゲート充足・効果最大) → 12-19-02 (低リスクな依存更新) →
12-19-03 (最終成果物の Firefox smoke と残 blocker の記録)。ただし検証予算と切り分けのため
各 PBI は別 PR とし、リリース前人手項目 (2026-12-09-07) は人間の確認を待つ。
