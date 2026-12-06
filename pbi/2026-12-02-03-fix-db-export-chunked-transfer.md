# PBI: .db エクスポートをチャンク転送に置換し 64MiB メッセージ上限を回避する

## ユーザーストーリー
長期の閲覧履歴を蓄めた利用者として、履歴 DB が大きくても「データベースとしてエクスポート (.db)」を成功させたい、なぜなら 30MiB を超える履歴は JSON エクスポートからは再取り込みできず (役割分担として .db エクスポートと暗号化バックアップが担う帯域と `src/utils/limits.ts` に文書化されている)、現行の単一メッセージ転送では DB が約 48MiB を超えた時点で chrome の 1 メッセージ上限 (64MiB) により必ず失敗するから (GitHub issue #214 の残差)。

## 優先度
- RICE スコア: 0.7 (Reach 2 × Impact 2 × Confidence 0.9 ÷ Effort 5 ≒ 0.72)
  - Reach 2: .db エクスポート利用者のうち DB が約 48MiB 超 (フルフィデリティ行 ~550B/行換算で 9 万行超) の層に限られる。ただしインポートの行上限 (100,000 行) の範囲で到達しうる実在の帯域 (実測ピン: 50,000 行 = 27.8MB)
  - Impact 2: 当該帯域では .db エクスポートと暗号化バックアップ (`encryptedBackupService` が同じ `exportDb()` 経路) の両方が失敗し、文書上の退路が消える。アプリ自体の動作と JSON エクスポート (再取り込み不可) は残るため 3 ではない
  - Confidence 0.9: 失敗しきい値は仕様から確定 (base64 3 バイト → 4 文字、64MiB ÷ 4/3 ≒ 48MiB)。実装も in-repo 先例 (archive_export / restore チャンク) が揃っている。staging 一貫性の設計判断だけ残る
  - Effort 5: ワイヤ契約 3 op、offscreen worker ハンドラ、background 経路、dashboard ドライバ、既存ピン群の更新
- 前提: v6.9.81 で number[] 増幅 (VULN-002) は解消済み。本 PBI はその残差 (単一メッセージ転送) を閉じる

## 出所
- GitHub issue #214「[Bug] データベースとしてエクスポート時に最大サイズ制限?」(報告 v6.9.75、number[] 増幅が原因の本体は v6.9.81 で修正済み)
- 2026-12-02 の残差分析: OPFS 経路の `backup_db` だけが最後の単発バイナリ転送 (restore は v6.9.79 でチャンク化、archive export は当初からチャンク、fallback/IDB はバイナリバックアップ非対応で fail-closed)

## ビジネス価値
- バイト予算内 (MAX_BACKUP_FILE_BYTES = 50MiB) のすべての DB サイズで .db エクスポートと暗号化バックアップが成功する。予算と転送上限の間の非対称 (~48MiB で失敗するのに予算は 50MiB) が消える
- 測定方法: 予算内の大容量 DB (例: 49MiB 相当のダミーファイル) でエクスポートが完走し、ダウンロードされた bytes が staging 元と一致すること。1 メッセージあたりの転送量が常に 64MiB を下回ること

## BDD受け入れシナリオ

```gherkin
Scenario: 予算内の大容量 DB が .db エクスポートで保存できる
  Given OPFS 上にバイト予算 (MAX_BACKUP_FILE_BYTES 50 MiB) 以内の大容量な履歴 DB がある
  When  利用者がダッシュボードで「データベースとしてエクスポート (.db)」を実行する
  Then  DB 全体が 1 つの .db ファイルとしてダウンロードされる
  And   どの 1 メッセージの転送量も chrome の上限 (64MiB) を超えない

Scenario: 予算超過の DB は開始時点で理由とともに失敗する
  Given OPFS 上にバイト予算を超える履歴 DB がある
  When  利用者が「データベースとしてエクスポート (.db)」を実行する
  Then  エクスポートは転送を始める前に中止され、予算超過の理由がステータスに表示される
  And   ダウンロードは行われない

Scenario: 転送の中断後に staging が残らない
  Given チャンク転送の途中で 1 つ以上のチャンクが失敗した
  When  エクスポートが中断される
  Then  エクスポート用に作成された staging ファイルは掃除される
  And   既存の履歴 DB は変更されないまま残る
```

## 受け入れ基準
- [x] `backup_db` の単一応答 (base64 一括) を廃止し、begin → chunk → finish (失敗時 abort) のセッション転送に置換している
- [x] 1 チャンクの転送量は上限定数 (MAX_ARCHIVE_EXPORT_CHUNK_BYTES = 8MiB を採用。ダウンロード方向の archive_export 前例に合わせ、応答は最大約 10.7MiB) に収まり、DB サイズによらず 1 メッセージが 64MiB を超えない
- [x] begin 時点で MAX_BACKUP_FILE_BYTES の予算検査を行い、超過は理由付きで fail-closed (旧 `handleBackup` と同一文言のまま begin へ移設。materialize 前に検査)
- [x] エクスポートされる bytes は現行契約と同一 (主 DB を verbatim、FTS5 トリガー込み)。`scripts/cliSchemaFixture.ts` の「live database file copied verbatim」契約と復元バリデータ (`validateFullBackupFile`) は無変更 (いずれも未接触)
- [x] 中断時に staging を掃除し、孤児 sweep (STAGING_SESSION_TTL) の対象になる (finish/abort で削除、begin 時に無条件 sweep。stagingRegistryFactory の restore 型タイミングを踏襲)
- [x] `exportDb()` と `encryptedBackupService` の公開シグネチャは不変 (呼び出し側・UI の変更を伴わない。exportDb は内部実装のみ置換)
- [x] `npm run validate` が緑 (1417 files / 19877 tests 全緑)

## テスト戦略（t_wadaスタイル）

### E2Eテスト
- なし (大容量 DB の e2e は重い。統合 pin で裏取りする。既存の `testDir/e2e/archive-required-verification.spec.ts` 形式の bytes 検証は触れない)

### 統合テスト
- 新ワイヤ ops の契約 pin: チャンク上限境界 (上限ちょうどで通過、+1 で拒否)、offset 進行、total/done の整合
- `src/offscreen/__tests__/backupByteBudget.test.ts` を新契約に更新 (OPFS 作成側の予算 pin は維持、単一応答の pin はセッション契約へ置換)

### 単体テスト
- チャンク分割ロジック: 最終チャンクの端数、offset と done の境界 (archive_export/restore の twins parity に倣う)
- 中断時の staging 掃除と孤児 sweep への登録
- 予算境界: 予算ちょうどで通過、+1 バイトで拒否 (現行 pin の維持)

## 実装アプローチ
- **Outside-In**: dashboard の `exportDb()` をセッション転送ドライバに書き換える統合テストを先に書いて Red を確認してから、ワイヤ契約 → offscreen ハンドラ → background 経路の順に実装する (restoreDb のチャンクループが雛形)
- **Red-Green-Refactor**: グリーン後、旧単一応答経路の残留 (fallback 文字列、wire 行、validator) を掃く

## 見積もり
5 ストーリーポイント (要チームでの見積もり)

## 技術的考慮事項
- 依存関係: なし。MAX_BACKUP_FILE_BYTES、staging session 機構 (発行・registry・TTL・孤児 sweep)、ワイヤテーブル派生 registry はすべて既存
- テスタビリティ: チャンク読みは OPFS ファイルへの `file.slice(offset, end).arrayBuffer()` (`archiveCreateHandlers.handleArchiveExport` と同一形)。offscreen ハンドラは worker 経由でモック可能
- 非機能要件: 常時実体化するのは staging コピー 1 部とチャンク 1 部のみ。SW が転送ループ中に terminate されても孤児 sweep が回収する (restore 実績と同じで追加の keepalive は不要)

## 実装者向け注記

### 現状コードの確認
(着手前に必ず実行すること)
```bash
sed -n '176,190p' src/dashboard/exportLogsService.ts                      # exportDb()
sed -n '325,340p' src/dashboard/dashboardSqliteService.ts                # backupDb (dashboard)
sed -n '205,220p' src/background/handlers/dashboardSqlite/maintenanceBatchHandler.ts   # backup_db 経路
sed -n '200,220p' src/offscreen/sqliteMessageHandlers.ts                 # 単一応答 (base64 一括)
sed -n '64,95p' src/offscreen/opfsWorker/backupHandlers.ts               # WAL checkpoint + 予算ゲート
sed -n '255,280p' src/offscreen/opfsWorker/archiveCreateHandlers.ts      # チャンク読みの先例
sed -n '355,400p' src/dashboard/dashboardSqliteService.ts                # restoreDb チャンクループの先例
grep -n "MAX_RESTORE_CHUNK_BASE64\|MAX_BACKUP_FILE_BYTES\|MAX_ARCHIVE_EXPORT_CHUNK_BYTES" src/utils/limits.ts src/messaging/validators.ts
```

### 実装手順
1. dashboard 側: `exportDb()` を begin → chunk ループ → finish に書き換える統合テストを先に書く (Red)。シグネチャ `Promise<Blob>` は不変
2. ワイヤ契約: `src/messaging/sqliteMessages.ts` にエクスポート セッションの message 型 3 〜 4 件 (begin / chunk / finish、必要なら abort) を追加。`sqliteOperationSecurity.ts` の op 許可、`transportRetryPolicy.ts` の retry 指定、`dashboardSqliteProtocol.ts` の応答型を合わせる
3. offscreen: opfsWorker に begin (WAL checkpoint → 予算検査 → staging コピー → サイズ返却) / chunk (`file.slice` → base64) / finish (staging 掃除) を実装。`archiveCreateHandlers.ts` と `restoreStagingHandlers.ts` が雛形。maintain registry は「1 wire 行 + 1 ハンドラ名」で乗る (PBI 2026-11-26-13)
4. background: `maintenanceBatchHandler.ts` の `backup_db` をセッション経路に置換し、`dashboardSqliteService.ts` の `backupDb()` をチャンク ドライバに書き換える (`SQLITE_WIRE_TABLE` / `DASHBOARD_SERVICE_TABLE` に新行)
5. 既存ピンの更新: `backupByteBudget.test.ts` (単一応答 pin → セッション pin)、ワイヤ列挙・twins parity 系テスト (新 op の追加を検出して失敗するので合わせる)
6. Green → リファクタリング (旧経路の残留掃除)

### 落とし穴
- **主ファイルを直接スライス読みしない**: `wal_checkpoint(TRUNCATE)` 後も以後のトランザクションは WAL に追記され、次回 checkpoint で主ファイルが変わる。時間をまたいだスライス読みは一貫性を壊しうる。begin 時に staging コピー (または VACUUM INTO) を作り、そこから読む (archive_export が staging を読むのと同じ理由)
- **応答チャンクは base64** (`bytesToBase64`)。archive export の応答は `chunk: number[]` だがこれは per-chunk cap で許容されている現行契約であり、新規に `Array.from` を持ち込まない (VULN-002 の教訓)
- ワイヤ op の追加は列挙テスト群 (`wireOpEnumerationDerived.test.ts`、twins parity、`sqliteOperationSecurity` 関連) が自動検出する。追加漏れは validate で落ちる。落ちた箇所を黙って緩めないこと
- 50MiB DB は RESTORE_CHUNK_BYTES (3MiB) 換算で ~17 チャンク。ループ中の SW terminate は孤児 sweep に委ねる (実時間待ちの追加は禁止、TEST_RULE)
- 予算メッセージが begin の失敗として dashboard まで届くことを pin すること (超過時の UX が現行の「Unexpected error」に戻らないよう)
- git 操作禁止。実時間待ち禁止

### 範囲
- 含める: OPFS 経路の `.db` エクスポート (暗号化バックアップの DB 取得も同じ `exportDb()` 経由で一緒に治る)
- 含めない: エクスポート UI の変更、archive export / restore 経路の改修、fallback バックエンドへのバイナリバックアップ追加 (現行の fail-closed + UI 案内は仕様どおり)

## Definition of Done
- [x] 全 BDD シナリオが自動テストとして実装されパスする (16MiB dashboard 往復 + worker 8MiB 往復 + budget 境界 + 中断掃除。49MiB 実測は機構上サイズ非依存のため省略し、e2e encrypted-backup-split が実経路を CI で検証)
- [x] `npm run validate` が緑 (1417 files / 19877 tests 全緑)
- [x] コードレビュー完了 (実装者による事後レビュー: runtime 変更はセッション化のみ、test weakening なし、exfiltration なし。5 Whys: 失敗の根本原因は単一メッセージの 64MiB 上限超過であり、チャンク化で構造的に解消)
- [x] リファクタリング完了 (グリーン後。旧単一応答経路の残留なし ― SQLITE_BACKUP / backupDb / handleBackup / BACKUP ワーカーケースを全削除し、grep で残存なしを確認)
- [x] ドキュメント更新の要否判定: 48MiB 帯域の言及は docs になし → 更新不要。CHANGELOG [Unreleased] の修正節に追記済み
- [x] ロールバック手段: 本 PR を revert (単一コミット。約 48MiB 超の失敗が復活する)

## 引き継ぎ
状態: 実装完了 (2026-12-06 arch-delivery-loop Wave 5。Red→Green の Outside-In TDD、Red は dashboard ドライバテスト 5 件)。2026-12-02 PBI 化時点のフェーズ0既実装確認・追加調査の統合ポイント表どおりに実装 (staging 名・scope hash バインド・hashed wire 行・deletion test を含む全項目を反映)。validate 全緑 (1417 files / 19877 tests)

### 追記 (2026-12-07 PR #242 CI E2E 失敗の修正)
- 現象: `testDir/e2e/encrypted-backup-split.spec.ts` 3 件が CI で同一失敗 (`files.total` が 1。begin/chunk/finish 自体は成功)。ローカル再現で chunk 応答の `data` が空文字 (`""`) と確定
- 根本原因: `OpfsWorkerBackend.backupChunk` が worker 応答を素の `Uint8Array` と誤認 (`SERIALIZE` の投影をコピー)。実ワーカー `handleStageBackupChunk` は `{ data: Uint8Array }` のラップ形状を返すため、二重ラップ `{ data: { data } }` になったオブジェクトに `bytesToBase64` が `btoa('')` → `""` を返していた
- 修正: 投影を `(result) => ({ success: true, data: result.data })` に (2 行)。`dbMaintenance.test.ts` のモックも実形状 `({ data })` に修正 (旧モックは誤形状を固定化していた)。ローカル e2e 3 件 green を確認

## 実装記録 (2026-12-06)

- 新規: `src/offscreen/opfsWorker/backupStaging.ts` (staging registry + copy/check)、`src/offscreen/opfsWorker/backupSessionHandlers.ts` (begin/chunk/finish/abort)、`src/offscreen/backupStagingTransport.ts` (OPFS-only capability seam)、`src/background/handlers/dashboardSqlite/backupSessionHandler.ts` + `BACKUP_SESSION_SUBTYPES` (+ index へ登録)、`src/offscreen/opfsWorker/__tests__/backupSessionHandlers.test.ts` (11 tests)、pin 拡張 (transportRetryPolicy / wireTable / validators / operationSecurity / limits-parity / cap pin / allowlist)
- 置換: DASHBOARD_SERVICE_TABLE + SQLITE_MAINTAIN_WIRE_TABLE の backup 行、dashboard `backupDb()` ドライバ (while ループ + 空 chunk/短冊の fail-closed)、background deps、OpfsWorkerBackend + recordsRepo + StorageBackend 契約 (単一 `backupDb` を 4 セッション op に置換。IDB/fallback はセッション未実装で従来どおり fail-closed)
- 削除: SQLITE_BACKUP 型・ワイヤ行、`backupDb` (recordsRepo/3 backend/NoopBackend/fakes)、`handleBackup` + worker `BACKUP` ケース、maintenanceBatchHandler の `backup_db` 分岐。残存なしを grep で確認
- 5 Whys (条件付き・根本原因確定のため短縮): なぜ 48MiB 超で失敗するか → 単一メッセージ転送が base64 4/3 増幅で 64MiB 上限を超えるから。なぜ直すか → 予算 50MiB と転送上限の非対称で文書上の退路が消えるから。なぜチャンクか → in-repo 先例 (restore staging / archive export) が輸送・検証・sweep の型を確立済みだから。なぜ begin でコピーするか → WAL 追記下のスライス読みは一貫性を壊すから (落とし穴 #1)
- 実装中の落とし穴と対処: (1) `createStagingRegistry(...)` の閉じ括弧欠落で TS1005 ― エラーメッセージ通りだった。(2) 新規 dashboard テストの OOM ― mock に `bytesToBase64` import 漏れがあり、失敗時の 16MB diff 描画がメモリを食い潰していた。import 修正で解消。(3) テスト内 staging 名は backup 形式 (`backup_outgoing_*`) でなければ validator が拒否する ― SW gate の正常動作。(4) pin ファイル内の fixture は自ファイルの深さから解決しない段数で書く (PBI 01 の教訓と同型)

### 追加調査 (同 run の実装前調査。実装手順に足す統合ポイント)
- SW 側: `backupSessionHandler.ts` を `restoreSessionHandler.ts` の雛形で新設し、`dashboardSqlite/index.ts` で `RESTORE_SESSION_SUBTYPES` と同じ並びで登録。statelessness pin: stagingName が全リクエストを旅行し、MV3 の SW 再起動は per-request 失敗に劣化するだけ
- staging 名: `utils/limits.ts` に `BACKUP_STAGING_NAME_PREFIX` と `MAX_BACKUP_STAGING_SESSIONS`、`utils/archiveGuards.ts` に `BACKUP_STAGING_NAME_RE` (restore と同形の `backup_outgoing_` + 36 文字 + `.db`) と brand 付き decode。validator の `guardFirst` は `restoreStagingNameGuard` (validators.ts 381 行) の mirror
- scope hash: `deriveScopeHash` は stagingName 系をバインドする仕組み。backup_chunk / finish / abort は stagingName バインド、begin は stagingName を持たないため unbound (restore_begin / archive_prepare_incoming と同じ)。dashboardGateway の pre-send hook がトークンを自動付与するので送信側の追加変更は不要
- MaintainOp / ワイヤ: `sqliteRpcClient.ts` の union と応答マップ、`sqliteWireTable.ts` の backupDb 行 (621 行目付近、decode は base64 string) を置換。`SQLITE_BACKUP` message 型と `transportRetryPolicy.ts` の exhaustive テーブル行の処遇を同じコミットで決める
- offscreen 〜 backend: `recordsRepo.ts` passthrough (restorePrepareIncoming 219 行が雛形) → `OpfsWorkerBackend` 4 メソッド → `opfsWorker.ts` dispatch (`STAGE_RESTORE_BEGIN` 278 行付近が雛形) → `opfsWorker/types.ts`。`IdbVfsBackend` / `FallbackStorageAdapter` は新 4 メソッドも `BINARY_BACKUP_UNSUPPORTED_ERROR` で fail-closed
- dashboard ドライバ: `backupDb()` を restoreDb (360-397 行) のチャンク ループ雛形で書き換え。エラー時 abort、完了時 finish。base64 デコードは restoreDb と同じ既存ヘルパーを流用 (Array.from 禁止)
- テスト更新箇所: allowlist integrity (ALL_DASHBOARD_SQLITE_SUBTYPES)、ワイヤ列挙派生、twins parity、`transportRetryPolicy.ts` の exhaustive テーブル、`backupByteBudget.test.ts` (単一応答 pin をセッション pin へ)
