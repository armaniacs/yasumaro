# 残り候補の実装設計 (A/B/C 統合 spec)

- 日付: 2027-01-01
- 対象: `dev-docs/whywhy-2027-01-01-remaining-candidates.md` の未実施候補 (A 永続化・実行基盤、B コレクション、C 表示・リンク)
- 実装体制: `pbi-delivery-loop` の 6 PBI・2 wave (Wave1 4 並列、Wave2 2 並列)
- 前提: 内部 API 整理は可、不具合修正と意図した改善は可、既存の手動 QA は自動化しない

## 1. 目的と完了条件

未実施の 7 候補を 6 PBI に再編し、2 つの並列 wave で実装・検証・アーカイブする。各 PBI は独立した PR とし、共通メタファイル (`pbi/00-INDEX.md`、台帳、`CHANGELOG.md`) は統合側が wave 境界で更新する。

完了条件:
- 6 PBI すべてが実装・対象テスト・最終 `npm run validate` / `npm run build` を通過
- session storage の直接参照が port 実装以外で 0 件
- local Markdown scheduler の起動時 install が 1 起動 1 回
- local Markdown 再起動で alarm の既存予定が維持される
- publish polling / Chromium launch のコピー実装がなくなる
- savedCollectionsPanel に repository/SQLite 直接参照がなく、二重描画が 1 回になる
- v2 コレクションの要約が一覧と report/preview で一致する
- すべての HTML/string/DOM リンク presenter が `isSecureUrl` 経由になる
- 日付・時刻表示の直接 `toLocale*` が対象画面から消える
- 未完了 PBI が残らない (手動 QA が必要な項目は `User Action Required` に分離)

## 2. 並列化とファイル所有権

### Wave 1 (4 worktree 並列)

| PBI | スコープ | 主な担当ファイル |
|---|---|---|
| `2027-01-01-16` A1 session storage port 全面移行 | `chrome.storage.session` 92 箇所の port 移行、失敗ポリシー統一、静的検査 | `src/utils/storage/sessionStoragePort.ts`、直接参照 28 ファイル、テスト |
| `2027-01-01-17` A2 local-md scheduler 単一 owner | idempotent `initExportScheduler`、重複 install 削除、連続起動テスト | `service-worker.ts`、`alarmRegistry.ts`、`localMarkdownIdleFlusher.ts`、テスト |
| `2027-01-01-18` A3 script helper SSOT | publish polling 共通化、Chromium launch/wait 共通化 | `scripts/publish/lib.mjs`、`cws.mjs`、`edge.mjs`、`scripts/ga-smoke/drivers/chromiumDriver.mjs`、`scripts/upgrade-test/browserSession.mjs`、script tests |
| `2027-01-01-19` B1 savedCollectionsPanel 境界 | View/Actions 分離、保存経路 1 本化、二重描画解消、v2 要約、label/timestamp 整理 | `savedCollectionsPanel.ts`、`savedCollectionsPanelView.ts`、新 actions module、関連テスト |

### Wave 2 (2 worktree 並列、B1 マージ後)

| PBI | スコープ | 主な担当ファイル |
|---|---|---|
| `2027-01-01-20` B2 collection query SSOT | clause 変換共有、V2 fan-out 共通化、askEvidence date helper 共有 | `utils/collectionQueryV2.ts`、`collectionScopeResolver.ts`、`collectionHistoryQuery.ts`、`researchReportGenerator.ts`、`askEvidence.ts`、`savedCollectionsPanel.ts`、関連テスト |
| `2027-01-01-21` C 表示 locale / safe link | 安全リンク presenter 共通化、gate 欠落是正、日時表示の locale 統一 | `utils/safeExternalLink.ts` (新規)、対象 panel 群、`localeUtils.ts`、`connectionTests.ts`、関連テスト |

### ファイル競合の扱い
- A/B/C クラスタ間で実装ファイルの重複はない。B1 と B2 は `savedCollectionsPanel.ts` を共有するため B1 → B2 の直列とする
- C の locale と safe link は同じ panel (`revisitInsightsPanel` / `researchSessionsPanel` / `sessionTimelinePanel` / `similarityClusterPanel`) を触るため 1 PBI にまとめる
- すべての worktree は自分の PBI と担当ファイルだけを編集する。`pbi/00-INDEX.md`、台帳、`CHANGELOG.md`、`docs/` は統合側が更新する
- 各 wave 内のマージ順は pbi-delivery-loop の直列マージキューに従い、競合時は該当 PBI を次の wave に送る

## 3. 各 PBI の設計

### 3.1 A1 `2027-01-01-16`: session storage port 全面移行

**コンポーネント**
- `src/utils/storage/sessionStoragePort.ts` を新設
  - `SessionStoragePort` インターフェース: `get(keys: string | string[] | null)`、`set(items)`、`remove(keys: string | string[])`（既存呼び出し形を包含）
  - `ChromeSessionStoragePort`: 実ブラウザ用
  - `InMemorySessionStoragePort`: テスト注入用
  - best-effort helper: `getSessionOrNull` / `setSessionBestEffort` / `removeSessionBestEffort`。ログ出力有無は呼び出し側が指定
- 直接 `chrome.storage.session` を参照している 28 ファイルを port 経由に変更。各モジュールはデフォルトで `CHROME_SESSION_STORAGE_PORT` を使い、テストで注入可能にする
- 移行対象:
  - `background/`: `PrivacyCache`、`confirmTokenManager`、`headerDetector`、`e2eProbeHandlers`、`recordingSkipReasonHandlers`、`navTrailTracker`、`recordingOutcome`、`digestBatchAlarm`、`sessionStore`、`sessionPersistedState`、`sqliteAlert`、`swStatePersistence`、`envelopePolicy`
  - `content/`: `contentKernel`、`e2eProbeRelay`、`loader`
  - `messaging/`: `dashboardGateway`、`messageEnvelope`、`messageTypeRegistry`、`sqliteOperationSecurity`、`validators`
  - `popup/`: `skipReasonPanel`
  - `utils/`: `crypto/durableKeyStore`、`crypto/hmacKeyStore`、`e2eTestState`、`ports`、`skipReason`、`storage/anonymousSecretEnvelope`

**データフロー**
- 呼び出し側は直接 chrome API を触らず、注入された `SessionStoragePort` を呼ぶ
- fail-closed が要る状態 (confirm token、鍵保存など) は reject を上位へ伝播する。補助状態は明示的 best-effort helper で失敗を握る
- 読み取りの不在と失敗の区別が必要な既存 API (`SessionStoreReadError`) は挙動を維持する

**エラー処理**
- 既存の catch / fallback 値を変えない。移行時に失敗時の戻り値 (空マップ、null、false、reject) をモジュールごとに characterization test で固定
- logging は既存の ErrorCode と source を維持

**検証**
- port 単体テスト (get/set/remove、null keys、reject 注入)
- 各対象モジュールの既存テストと失敗注入テスト
- 静的検査: `src/**/*.ts` のうち `src/utils/storage/sessionStoragePort.ts` を除き `chrome.storage.session` の直接参照が 0 件
- 既存の session 永続化テスト (`sqliteAlert-session`、`digestBatchToken-restart`、`envelopeAbsentCounter-restart`、`anonymousSecret-*`、`sessionStore`) が緑

### 3.2 A2 `2027-01-01-17`: local Markdown scheduler 単一 owner

**コンポーネント**
- `service-worker.ts` の起動 phase `export-scheduler` を唯一の install owner とし、`alarmRegistry.ts` の `yasumaro-local-md-flush` / `yasumaro-local-md-daily-flush` から重複 `install` hook を削除
- `localMarkdownIdleFlusher.ts` の `initExportScheduler` を timing-aware な idempotent 実装へ変更
  - 現在の timing が `idle` で `IDLE_FALLBACK_ALARM` が登録済みなら再 create しない
  - `daily` で `DAILY_FLUSH_ALARM` が登録済みなら再 create しない
  - `manual` / `immediate` では旧 idle/daily alarm を clear
  - timing 変更時は旧 alarm を clear して新 alarm を作成
- `REFRESH_LOCAL_MARKDOWN_SCHEDULER` ハンドラ経由の変更時は同じ関数で再評価

**データフロー**
- SW 起動 → `service-worker.ts` が `initExportScheduler` を 1 回呼ぶ → 現在 timing を読み、必要な alarm だけ arm
- 設定変更 → メッセージハンドラが `initExportScheduler` を呼ぶ → 旧 mode を clear し新 mode を arm

**エラー処理**
- `chrome.alarms.get` / `clear` / `create` の失敗は既存の起動 phase エラー処理へ伝播 (silent swallow しない)
- 設定読み取り失敗時は既存の起動エラー記録を維持し、alarm を勝手に置換しない

**検証**
- `initExportScheduler` を同一 timing で連続実行し、`chrome.alarms.create` が追加で呼ばれない
- timing 変更 (idle → daily、daily → manual、idle → immediate、daily → idle) で旧 alarm が clear され新 alarm が 1 回 create される
- `alarmRegistry.test` の install 呼び出し回数と `service-worker` 起動 phase テストを更新

### 3.3 A3 `2027-01-01-18`: script helper SSOT

**コンポーネント**
- `scripts/publish/lib.mjs` に `pollUntilOperation({ maxAttempts, intervalMs, sleep, attempt })` を追加
  - `attempt(attemptNumber)` が `{ done: true }` / `{ done: false }` / `{ retry: true }` を返す契約
  - CWS の upload state ポーリングと Edge の operation ポーリングを同じループ実装へ置換
  - 既存のログ文言・timeout 回数・`sleep` DI を維持
- `scripts/ga-smoke/drivers/chromiumSessionCore.mjs` を新設し、以下を共有
  - Chromium profile ディレクトリ・Downloads 準備
  - `launchPersistentContext` 引数組み立て (Chrome/Edge/Brave の channel / executablePath / CDP load 分岐)
  - service worker / extension worker の待機 helper
- `chromiumDriver.mjs` と `upgrade-test/browserSession.mjs` は core を利用し、それぞれ固有の戻り値形と処理だけを残す
- `scripts/__tests__/publish-stores.test.ts` と既存 `ga-smoke` テストを共通 helper 対応へ更新

**エラー処理**
- publish helper は既存の `StepFailed` / `projectStatusFields` / 失敗ログをそのまま使う
- launch helper は browser 終了時の cleanup (context close / profile 削除) を維持

**検証**
- CWS / Edge の既存テスト全件 (polling 成功・timeout・terminal failure・retry) が通る
- Chromium smoke / upgrade の起動引数比較テストと、実ブラウザなしの待機分岐テスト
- `scripts/__tests__` の関連テストが緑

### 3.4 B1 `2027-01-01-19`: savedCollectionsPanel 境界

**コンポーネント**
- 新規 `src/dashboard/panels/asyncData/savedCollectionsPanelActions.ts`
  - repository/SQLite 操作 (保存・複製・削除・復元・preview count・load) を移動
  - `Panel` は actions を DI で受け取り、View は repository を import しない
- `savedCollectionsPanelView.ts` は markup、label、event wiring、render のみ
- 保存処理を 1 本化: panel の上書き保存または view の onSave の片方を削除
- load は 1 回の render 通知に統一し、await 後の再描画を削除
- 行要約は `describeCollectionQueryV2` を使う
- `CONDITION_LABELS` を共有定数へ集約し、`formatTimestamp` は `utils/pendingRowRenderer` から直接 import
- 未使用の `container` 引数を削除

**エラー処理**
- repository/SQLite の失敗時の表示とログを維持
- 保存失敗時に画面状態を楽観更新しない既存挙動を維持

**検証**
- panel/view の characterization test を先に追加: 保存・複製・削除・load の repository 呼び出しと render 回数
- v2 clauses / ids を含むコレクションで行要約が表示される
- view が repository/SQLite を import しない依存テスト
- 二重描画が起きない render 回数テスト

### 3.5 B2 `2027-01-01-20`: collection query SSOT

**コンポーネント**
- `src/utils/collectionQueryV2.ts` に純粋 helper を追加
  - `toCollectionStorageQuery(clause)` / `resolveCollectionQueries` 相当の clause → storage query 変換を単一化
  - `selectRecordsForCollection({ query, fetchClauseIds, fetchRows, ... })` 相当の fan-out helper
  - AND/OR、AND clause window、pin UNION、重複排除、並び順、max records を引数で受ける
- `collectionScopeResolver.ts` は helper の re-export / 薄いラッパーへ
- `savedCollectionsPanel.ts` の preview `toStorageQueries` を共有 resolver に置換
- `collectionHistoryQuery.ts` と `researchReportGenerator.ts` の fan-out を共通 helper に置換し、それぞれの cap / response shaping は個別保持
- `askEvidence.ts` は共通の date range helper `resolveClauseDayRange` を使う

**エラー処理**
- fetch 失敗時のメッセージと early return を維持
- 空 union / 全件欠損 pin / 上限超過の既存レスポンス (no_records / excludedCount / truncated) を維持

**検証**
- history / report / preview の同一 clause に対する結果行の parity テスト
- AND clause window 境界 (REPORT_MAX_RECORDS+1)、pin UNION、削除済み pin、空 clause、date 境界
- 既存の `collectionHistoryQuery` / `researchReportGenerator` / `askEvidence` / `savedCollectionsPanel` テストが緑

### 3.6 C `2027-01-01-21`: 表示 locale と safe link

**コンポーネント**
- `src/utils/safeExternalLink.ts` を新設
  - `renderSafeExternalLinkHtml(url, text)` : `isSecureUrl(url)` が真なら `<a href=... target="_blank" rel="noopener noreferrer">`、偽なら escape した inert text
  - `appendSafeExternalLink(container, url, text)` : DOM 版。真なら anchor 属性付き、偽なら span/text
  - 外部由来 URL は必ず `isSecureUrl` を通す
- 置換対象: `sessionTimelinePanel.ts`、`researchSessionsPanel.ts`、`revisitInsightsPanel.ts`、`pendingRowRenderer.ts`、`similarityClusterPanel.ts`、`askHistoryPanelView.ts`
- `localeUtils.ts` の既定ロケールを `getUserLocale()` 基準へ揃え、直接 `toLocale*` を以下のように置換
  - `connectionTests.ts`: `toLocaleTimeString('ja-JP', ...)` → `getUserLocale()`
  - `revisitInsightsPanel.ts`: no-arg `toLocaleDateString()` → `formatDate` / `formatDateTime` 相当
  - `sessionTimelinePanel.ts`: `undefined` locale → `formatShortTime`
  - `trancoConsent.ts`: 既存 fallback を `getUserLocale()` 基準に整理
  - `formatMarkdownStep.ts`、`reviewSummaryGenerator.ts`、`researchSessionsPanel.ts`、`similarityClusterPanel.ts`、`markdownFormatter.ts` の既存 getUserLocale 利用は必要に応じ helper 経由へ
  - 数値の `toLocaleString()` (`aiUsageTracker.ts`) は日付表示ではないため対象外

**エラー処理**
- `isSecureUrl` が false の場合は例外を投げず inert text を表示
- `Intl` 失敗時の既存フォールバックを維持

**検証**
- safe link の単位テスト: http/https はリンク化、`javascript:` / `data:` / `file:` / `ftp:` は非リンク、`target`/`rel` 属性付き
- askHistoryPanelView / similarityClusterPanel / 各 panel の表征テスト
- locale golden 更新: 対象画面ごとに意図した表示差分を記録
- 既存の a11y snapshot と i18n check が緑

## 4. 共通の移行・検証手順

1. 各 PBI は着手前に現行挙動の characterization test を追加 (refactor parity pin)
2. Wave1 の 4 worktree は同時に実装し、各自の担当範囲だけを検証してコミット・PR 作成
3. 統合側が Wave1 の PR を直列マージし、都度 main を sync。`pbi/00-INDEX.md`・台帳・`CHANGELOG.md` の更新は統合側がまとめて行う
4. Wave1 マージ後に `npm run validate` / `npm run build` を実行して回帰がないことを確認
5. Wave2 の 2 worktree (B2/C) を並列実行し、同様に直列マージ
6. 最終ゲート: `npm run validate`、`npm run build`、`node scripts/check-docs-chars.mjs` を実行。PBI をアーカイブし台帳・INDEX を更新
7. 未完了 PBI が残っていないことを確認。手動 QA が必要な項目は `User Action Required` に分離

## 5. やらないこと

- なぜなぜ分析で出た以外の新機能追加・不具合修正
- 既存の手動ブラウザ確認の自動化 (自動化できない項目は `User Action Required` に記録)
- `toLocaleString()` の数値フォーマット統一 (日付・時刻表示の統一に限定)
- session storage の既存 API 契約の破壊 (呼び出し側の意味が変わる変更は PBI ごとに明記)
