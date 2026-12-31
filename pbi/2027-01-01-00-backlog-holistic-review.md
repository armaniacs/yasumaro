# 台帳: 大局的コード改善 round6 (2027-01-01)

2027-01-01 の大局的コード改善 (holistic-code-improvement) で確定した改善テーマの診断台帳。レビュー報告書全文はレビュー対話内 (リポジトリ外)。

## 診断方法と根拠

- 対象: `/Users/yaar/Playground/yasumaro` のコードベース全体。直近の round4 (2026-12-05)・round5 (2026-12-18)・archloop round (2026-12-06) で完了したテーマと、裁定済みの様子見は再指摘しない差分スコープで確認した。
- 観点: DRY、SoC (モジュール設計)、拡張性、堅牢性・セキュリティ・リソース。
- 確認方法: 主要モジュールの直接購読、`dev-docs/ARCHITECTURE_MAP.md` / `dev-docs/LAYERS.md` の照合、`rg` による重複・呼び出し元・失敗経路の裏取り、既存テストの pin 確認。すべての file:line は実コードで再確認済み。
- 環境: branch `main`、HEAD `c3fc377f6`、作業開始時点でクリーン。検証コマンドは `npm run validate` / `npm run type-check` / `npm run lint` / `npm test` / `npm run build`、PBI 台帳は `pbi/`、アーカイブ先は `dev-docs/archived/pbi/`。
- 確認点の扱い: 本実行は継続セッションで自律的に最後まで閉じるため、候補リストと RICE 採点はこの台帳に記録し、ユーザーへの追加確認を待たずに着手した。判断の根拠と採点は下記に残す。

## 強み (確認できた良好な状態)

- レイヤー境界が機械検査されており、background から dashboard への新規 runtime import は検出される。dashboard のリマインダー集計と background の候補 provider が別実装なのも、層ルールを守るための既知の設計判断である。
- ストレージの重要更新は `withOptimisticLock()` / `StorageTransaction` を通る規律が保たれ、移行処理も Port 注入でテスト可能になっている。
- 削除・設定・移行の失敗を観測可能にするログ整備が進んでおり、空 catch の放置は少ない。
- PBI 台帳・アーカイブ・PBI ごとの回帰テストが充実しており、リファクタ時の parity pin が作りやすい。

## 改善テーマ TOP 5

### テーマ1: 任意機能のセッションストレージ失敗が記録本体へ伝播する [影響度: 高 | 難易度: 低]

- 背景と影響: ナビゲーション軌跡の `writeMap` は `chrome.storage.session.set` の失敗をそのまま投げ、`recordingHandlers.ts` が本体の `recordVisit` より前に await する。軌跡の保存失敗で VALID_VISIT の記録処理自体が止まりうる。`clearAllNavTrail` も fire-and-forget で未処理 rejection になりうる。読み取り側 (`readMap`) は既に失敗を握って空マップを返しており、非対称。
- 該当箇所: `src/background/navTrail/navTrailTracker.ts:51-66`、`:161-165`、`:192`、`src/background/handlers/recordingHandlers.ts:116-117`、`src/background/service-worker.ts:577`
- 改善案: 書き込み・削除の失敗を tracker 内で隔離して警告ログを出し、`onTabUrlChanged` / `onTabRemoved` / `clearAllNavTrail` を失敗で reject させない。失敗注入の回帰テストを追加する。

### テーマ2: 未使用の URL 検証実装が SSRF ルールを二重化している [影響度: 中 | 難易度: 低]

- 背景と影響: `recordingValidator.isValidFetchUrl` は本番呼び出しが 0 件で、テストだけが参照している。SSRF 判定は `utils/ssrfGuard.ts` の `validateUrl` が既に所有しており、`.local` / `.internal` の扱いなど細部も一致しない。使われない複製が残ると、将来の URL 検証変更で片方だけ更新される誤解を生む。
- 該当箇所: `src/background/recording/recordingValidator.ts:72-96`、`src/utils/ssrfGuard.ts:183`、`src/background/__tests__/recordingPipeline-impl.test.ts:262,302-365`、`src/background/__tests__/recordingPipeline-coverage.test.ts:3`
- 改善案: `isValidFetchUrl` と不要な import・テスト参照を削除し、`recordingValidator` は切り詰め責務だけに絞る。切り詰めの既存テストと SSRF テストは維持する。

### テーマ3: CSV/TSV の数式無効化ルールが二重実装で、コメントが複製を認めている [影響度: 中 | 難易度: 低]

- 背景と影響: CWE-1236 の先頭文字無効化が `escapeTsvField` と `escapeCsv` に別々にあり、トリガー集合も CSV だけ先頭タブ・CR を含む。現状は意図的な差としてテストで固定されているが、規則の所有者が 2 つあるため、将来のトリガー追加や修正が片方に漏れるリスクがある。
- 該当箇所: `src/dashboard/utils/auditLogTsv.ts:18-30`、`src/dashboard/exportLogsService.ts:134-149`
- 改善案: 形式別トリガーと先頭 `'` 付与を共通ヘルパーに集約し、各 caller は形式を指定して呼ぶ。引用符付けの形式差と既存の出力文字列は維持し、共通ヘルパーのテストで差を pin する。

### テーマ4: プロバイダー origin の grandfather 移行が同一骨格を 2 つ持つ [影響度: 中 | 難易度: 低]

- 背景と影響: loopback と custom の 2 つの移行が、done key の確認、Port 取得、`StorageTransaction.withLock('settings')`、`CONFIRMED_PROVIDER_ORIGINS` のコピー、既存 origin の重複判定、seeded 件数、done key 書き込みを複製している。差分は候補 URL の取得元と採用条件だけだが、骨格を直すときに片方だけ漏れる構造になっている。
- 該当箇所: `src/utils/storage/providerLoopbackMigration.ts:40-90`、`:106-148`
- 改善案: 共通骨格を内部ヘルパーに抽出し、差分 (DEFAULT_SETTINGS フォールバック、ループバック判定、未承認判定) を predicate/callback として注入する。公開関数名・done key 名・戻り値・ストレージ形式は不変にする。

### テーマ5: リマインダーのしきい値・上限・日次ゲートが層ごとに複製されている [影響度: 中 | 難易度: 中]

- 背景と影響: `UNREAD_SCROLL_RATIO = 0.9` と `REMINDER_MAX_CANDIDATES = 3` が dashboard と background に別名で重複し、テストで parity を pin している。日次ゲート `lastFiredDay === today` は dashboard、neutral の通知選択、background alarm の 3 箇所にあり、コメントで「dashboard 側の複製」と明記している。層ルール上 dashboard へ戻せないため、中立層に置くのが自然な共有先になる。
- 該当箇所: `src/dashboard/sessionTimelineAggregate.ts:47-50,100-120`、`src/background/scheduling/sessionReminderCandidates.ts:39-45,66-107`、`src/utils/sessionReminder/reminderNotify.ts:55-58`、`src/background/scheduling/sessionReminderAlarms.ts:160`
- 改善案: `src/utils/sessionReminder/reminderPolicy.ts` を新設し、しきい値・候補上限・日次ゲート関数を単一所有にする。既存の export 名と候補の並び順・型は互換エイリアスで維持する。

## RICE 採点 (全 5 件)

RICE スコア = (Reach × Impact × Confidence) / Effort(SP)。全候補を同じ基準で相対比較。Reach は今後 1 年の保守関与頻度 (相対 1-10)、Impact は 3=実害解消 / 2=大きい / 1=中 / 0.5=小。

| NN | PBI | 元テーマ | R | I | C | E | スコア | 種別 |
|---|---|---|---:|---:|---:|---:|---:|---|
| 01 | nav-trail-storage-failure-isolation | テーマ1 | 4 | 3 | 1.0 | 2 | 6.00 | fix |
| 02 | remove-dead-fetch-url-validator | テーマ2 | 4 | 1 | 1.0 | 1 | 4.00 | refactor |
| 03 | spreadsheet-formula-escape-ssot | テーマ3 | 4 | 1 | 1.0 | 1 | 4.00 | refactor |
| 04 | provider-migration-dedup | テーマ4 | 3 | 1 | 1.0 | 1 | 3.00 | refactor |
| 05 | reminder-policy-ssot | テーマ5 | 5 | 1 | 1.0 | 2 | 2.50 | refactor |

- 01 は RICE の Impact=3 (実害解消) を評価した。Effort 2 は回帰テストを 2 スイートに足すため。
- 02 と 03 は同点 4.00。リスク軽減効果 (SSRF 判定の重複解消) を優先して 02 を先にした。
- 05 は Reach=5 だが Effort 2 のため最下位。独立しており他 PBI の前提にならない。

## 実行順と逸脱理由

RICE 降順のまま。逸脱なし。全 5 件は触るファイル群が互いに重ならないため同一バッチで並列実行できるが、各件が小さいため統合側で順に実装し、バッチ境界で検証する。

## 依存マップとバッチ計画

```
バッチ1 (ファイル排他・並列可):
  NN01 nav-trail-tracker + recordingHandlers テスト
  NN02 recordingValidator + recordingPipeline テスト
  NN03 auditLogTsv / exportLogsService / 新 spreadsheet helper
  NN04 providerLoopbackMigration
  NN05 sessionTimelineAggregate / sessionReminderCandidates / reminderNotify / sessionReminderAlarms
```

- 共通ファイル: INDEX・台帳・CHANGELOG は統合側がバッチ境界で編集する。
- バッチ内境界: `type-check`、`lint`、各 PBI の対象テスト。
- 最終ゲート: `npm run validate` 全緑 + `npm run build` 緑 + `node scripts/check-docs-chars.mjs` 0 違反。

## 追加バッチ: 堅牢性レビューで確定した実害修正 (PBI 06〜12)

追加の堅牢性レビューで、上記 5 テーマとは独立した実害経路が 7 件確定した。既存の API・契約へ最小の修正を入れる独立 PBI として追加バッチで処理する。

### テーマ6: オフライン再試行の診断・エンゲージメント項目欠落

- `src/background/recordRequestBuilder.ts:139-204` の `OfflineJobPayload` は `RecordDiagnosticFields` を継承するが、`extractOfflinePayload` と `buildOfflineRetryRequest` が `cleansedReason` / `fallbackTriggered` / `fallbackReason` / `visitDurationSeconds` / `scrollRatioPercent` を詰め替えていない。
- 再送時の保存行で `visit_duration` / `scroll_ratio` が NULL になり、リマインダー候補から外れる。往復テスト (`recordRequestBuilder.test.ts:154-180`) は一部フィールドしか検証していない。

### テーマ7: 5 分周期の常駐アラームが SW 起動ごとに再作成される

- `src/background/scheduling/alarmRegistry.ts:345-352` は `staticSchedule` を無条件 `chrome.alarms.create` しており、`entrypoints/background/index.ts` → `service-worker.ts:95-111` の起動ごとに 5 分周期の offline-retry と review-digest-batch の初回発火がリセットされる。
- `standingAlarmGuard.ts` と `installDailyPurge` が既に持つ get-then-create ガードを staticSchedule 行にも適用する。

### テーマ8: プライバシー確認通知の記録失敗で保留ページを削除

- `src/background/handlers/notificationHandlers.ts:119-132` は `deps.record` の結果を無視して `removePendingPages` を呼び、`recordingOutcome.ts:292-320` が失敗時に再登録した回復エントリまで消す。

### テーマ9: 調査レポートとリマインダークリックの実行時同意ゲート欠落

- `researchReportGenerator.ts:82-90,218-280,369-372`、`researchReportHandlers.ts`、`compositionManifest.ts:183-191` は実行時同意を読まず、同意撤回後も履歴検索と Obsidian 追記ができる。
- `sessionReminderClick.ts:146-156` と `service-worker.ts:392-427` も同様に、同意撤回後も保存記録を Daily Note に追記できる。`SECURITY_REVIEW_GUIDE.md:293-304` と既存の実行時再読込 (coreCrudHandler / reviewSummaryGenerator) に合わせる。

### テーマ10: PREVIEW_RECORD の no-summary 空コンテンツと確認前の保存 URL 更新

- `privacyPipeline.ts:339-356` の no-summary 早期 return が `previewOnly` 分岐より前にあり、`previewFlow.ts:124-151` が空の `processedContent` を SAVE_RECORD に送る。
- `recordingHandlers.ts:270-282` は `message.type` を見ずに `setUrlContent` を呼び、PREVIEW_RECORD 成功だけで保存済み URL の content を更新する。

### テーマ11: レガシー移行の失敗バッチが後続成功で上書きされる

- `src/background/migration/legacyMigration.ts:137-202` は失敗時に `progress + i` を書くが、後続成功バッチがより大きい progress を書き、`:204-212` の失敗 return 後に次回起動で `remaining=[]` から completed になる。未移行エントリが恒久的にスキップされるデータ損失。

### テーマ12: コンテンツカーネルの dispose で pause 購読が残る

- `src/content/contentKernel.ts:592,611-614,661-665,695-699` は init 成功時の `unsubscribePause` を disposers に登録していないため、dispose() 後も `chrome.storage.onChanged` リスナーが残る。

### 追加 RICE 採点

| NN | PBI | 元テーマ | R | I | C | E | スコア | 種別 |
|---|---|---|---:|---:|---:|---:|---:|---|
| 06 | offline-retry-diagnostic-fields | テーマ6 | 4 | 3 | 1.0 | 1 | 12.00 | fix |
| 07 | standing-alarm-guard | テーマ7 | 4 | 3 | 1.0 | 1 | 12.00 | fix |
| 08 | notification-pending-on-failure | テーマ8 | 3 | 3 | 1.0 | 1 | 9.00 | fix |
| 09 | consent-gate-research-reminder | テーマ9 | 5 | 3 | 1.0 | 2 | 7.50 | fix |
| 10 | preview-record-semantics | テーマ10 | 5 | 3 | 1.0 | 2 | 7.50 | fix |
| 11 | legacy-migration-progress | テーマ11 | 2 | 3 | 1.0 | 2 | 3.00 | fix |
| 12 | content-kernel-pause-disposer | テーマ12 | 2 | 1 | 1.0 | 1 | 2.00 | fix |

- 06 と 07 は同点 12.00。オフライン再試行の全経路で起きる診断欠落を先にし、次いでアラーム starvation を置いた。
- 09 と 10 は同点 7.50。プライバシー契約違反の 09 をリスク軽減優先で先にした。
- 全 7 件は触るファイル群が従来の 5 件および相互に重ならない (09 のみ compositionManifest を触るが他は触らない)。バッチ2として並列可、実装は統合側で順にコミットする。

## 様子見リスト (本ラウンドでは PBI 化しない)

- セッションストレージの境界分散: `chrome.storage.session` の直接参照が約 26 ファイル 92 箇所にあり、失敗時の扱いも「握って空」「投げる」「ログして続行」が混在する。再検討トリガー = 新しいセッションストレージ所有者を追加する時、またはクォータ・コンテキスト間競合の不具合が出た時。その時は単一の bounded session-storage ポートを設計し、既存モジュールを段階移行する。
- 表示ロケールの完全統一: `revisitInsightsPanel.ts` の no-arg `toLocaleDateString()`、`connectionTests.ts:510` の `'ja-JP'`、`sessionTimelinePanel.ts:191` の `undefined` などが残る。`localeUtils.ts` は既存表示の byte 等価を保つため `undefined` を維持する設計で、正規化は表示文字列を変える。再検討トリガー = 表示ロケールの正規化が仕様として承認された時。その時は変更対象の画面ごとに golden を更新して意図的な表示変更として行う。
- dashboard の日時フォーマッタ (`sqliteHistoryPanelView.formatDate` など) の `localeUtils` への統合: 上記ロケール正規化と同じ前提が揃った時に再評価する。
- local Markdown スケジューラの重複 install: `service-worker.ts:114-121` と `alarmRegistry.ts` の `installLocalMdScheduler` 2 行が同じ `initExportScheduler` を起動ごとに複数回呼ぶ。再検討トリガー = local Markdown の flush 時刻ずれが報告された時、または `initExportScheduler` のモード切替テストを触る時。idempotent な arm-only への移行を検討する。
- `savedCollectionsPanelView.ts` の I/O 混在と二重描画・v2 要約欠落: 保存済みコレクションの View が repository/SQLite を直接呼び、panel 側の上書き保存と二重 render、v1 `describeCollectionQuery` による v2 要約欠落がある。再検討トリガー = 次に保存済みコレクション UI または v2 コレクション表示を触る時。actions を非 View モジュールへ分離し、保存経路を 1 本化、`describeCollectionQueryV2` と `pendingRowRenderer.formatTimestamp` に寄せる。
- Layer-1 storage の messaging runtime import と層ゲートの穴: `privacyConsent.ts` / `masterPasswordLifecycle.ts` が `sendFromPopup` を runtime import し、`utils-layer-boundary.mjs` は `src/messaging/` を丸ごと除外している。再検討トリガー = 次に storage の通知副作用または層ゲートを触る時。通知を注入可能にし、messaging 例外を re-export shim のパス allowlist に絞る。
- `settingsMigrationState.ts` の純粋性と stage/schema 重複: `STORAGE_KEY_VALUES` を `settingsBackup.js` 経由で取り込み、`settingsMigrationRunner.ts` に stage 順序が重複、`settingsSnapshot.ts` に schema version `2` のハードコードがある。再検討トリガー = 移行 stage または schema version を追加する時。純粋な接続情報モジュールへ定数を移し、`MIGRATION_STAGE_ORDER` と `SETTINGS_MIGRATION_SCHEMA_VERSION` を単一所有にする。
- `anonymousSecretEnvelope.ts` の二責務混在と `StoragePort` 未注入、同名 `StoragePort` 二重定義: API キー用 KEK 経路と export HMAC secret 経路が 1 ファイルに同居し、`ports.ts` と `storagePort.ts` に別契約の同名型がある。再検討トリガー = 次に KEK / export HMAC / RateLimitService のいずれかを触る時。HMAC 経路の分離、storage port の注入、CAS アダプタ重複の解消をまとめて行う。
- リリース公開スクリプトの再ビルドと script 内重複: `scripts/publish/amo-prepare-sources.mjs` は sources zip 欠落時に `npx wxt zip -b firefox` を再実行し、attestation 済み `firefox.zip` を上書きしうる。`scripts/ga-smoke/drivers/firefoxDriver.mjs` の gecko ID 直書き、publish polling と Chromium launch の重複もある。再検討トリガー = 次に AMO sources / release workflow / publish script を触る時。再ビルドを fail loudly または attestation 前に移し、共有 helper と SSOT 定数へ寄せる。
- whitelist-adapter generator の二重実装: `src/utils/contentExtractor/whitelistAdapterGenerator.ts` はテストされているが `scripts/generate-whitelist-adapter.mjs` は同じ候補 selector・scoring・prompt を独自実装しており CLI はテスト外のコピーを実行する。再検討トリガー = 次に whitelist adapter 生成を触る時。script を共有モジュールの薄い CLI に置き換える。
- release script のバージョン解析・CHANGELOG 判定の重複: `check-version-consistency.js` / `release-checks/check-release-metadata.mjs` / `check-docs.mjs` / `build-store-zip.mjs` / `ga-smoke/buildAndVerifyArtifacts.mjs` がそれぞれ version 抽出と CHANGELOG heading 判定を持つ。再検討トリガー = バージョンファイル追加または release check 改修時。単一の `version-files.mjs` に `VERSION_FILES`・抽出・正規化・heading 判定を集約する。
- release-check のビルド成果物検査重複: `check-build.mjs` と `check-manifest.mjs` が manifest / icon / CSP 検査を持ち、CSP 欠落の判定 (warn と fail) が既に分かれている。`MAX_BUNDLE_BYTES` も `check-build.mjs` に 15MB 直書きがある。再検討トリガー = 次に release check または manifest 検査を触る時。dist manifest 検査と bundle size 定数を共有化する。
- MV3 session-state 復元の三重実装: `envelopePolicy.ts` / `sqliteAlert.ts` / `digestBatchAlarm.ts` が restore-once と mutated ガードを手書きし、`sqliteAlert` は初回 mutate 前に restore を await しない。再検討トリガー = 次に session 永続化状態を追加・変更する時。`swStatePersistence.ts` に復元付き状態ヘルパーを追加し、検証差も揃える。
- collection clause の storage 変換・V2 fan-out の重複: `collectionScopeResolver.ts` / `savedCollectionsPanel.toStorageQueries` / `collectionHistoryQuery.ts` / `researchReportGenerator.ts` / `askEvidence.ts` に同じ clause 変換と AND/OR・pin UNION 処理がある。再検討トリガー = clause 種別の追加または検索意味論の変更時。純粋な clause 変換と fan-out helper を `utils/collectionQueryV2.ts` 側へ集約する。
- 安全な外部リンク presenter の重複と述語ドリフト: `sessionTimelinePanel` / `researchSessionsPanel` / `revisitInsightsPanel` / `pendingRowRenderer` / `similarityClusterPanel` / `askHistoryPanelView` に「http(s) のみリンク化 + `target=_blank` + `rel=noopener noreferrer`」が分散し、prefix regex や gate なしの箇所がある。再検討トリガー = 次に履歴・レポート系のリンク表示を触る時。`isSecureUrl` を使う共通 presenter helper に寄せる。

## 成果物

- PBI 12 件: `pbi/2027-01-01-01` から `pbi/2027-01-01-12`
- 本台帳と `pbi/00-INDEX.md` の round6 セクション

## 深掘りセッション ― 2027-01-01

### 挑戦した仮定

| 仮定 | リスク | 発見 | 決定 |
|------|--------|------|------|
| 台帳送りは「重要度が低いから次ラウンド」 | 高 | 実際は最初の 12 件を優先した残りを機械的に後ろへ置いた面があり、RICE も未適用だった。実害が成立している欠陥と将来の保守性だけの問題が混在している | 候補間の重要度で切らず、全件を同列に扱って連続実装する |
| トリガー待ちは安全な保留手段 | 高 | 「その機能を触る時まで待つ」は、既に発火している実害（`sqliteAlert` の復元競合、AMO sources 再ビルド上書き、v2 要約欠落、リンク gate ドリフト）には不適切。触られないまま放置されうる | 既存の実害があるものはトリガー待ちにせず、全件を今回の連続ラウンドで処理する |
| 振る舞いを変えないこと最優先 | 中 | locale 正規化や release script の fail-loud 化は意図的に表示・運用を変える必要があり、byte-identical に拘ると改善が成立しない | 不具合修正と意図した改善は許容し、理由とテスト/golden を更新する |
| 内部 API の既存形を維持する | 中 | 同名 `StoragePort` の二重定義や Layer-1 の逆流を互換 shim だけで残すと負債が残る | 内部 API は整理してよい。必要な公開面だけ互換を保つ |
| 1 本の大きな PR でまとめる | 中 | 対象が 15 項目・広範なモジュールに及び、1 PR ではレビューと CI 切り分けが困難 | テーマ別に複数 PR を積む |

### 実行方針

- 全 15 候補を、関連する PBI に束ねてテーマ別 PR で連続実装する。
- 各 PR は main から切り、対象テスト・型検査・lint を通し、最終ゲートで `npm run validate` と `npm run build` を確認する。
- 既存の実害がある候補は最優先で修正し、構造整理は挙動を保つか意図した改善として golden を更新する。
- 既存の v6.10.0 リリース準備 PBI 群は別運用のため、この追補ラウンドでは触らない。
