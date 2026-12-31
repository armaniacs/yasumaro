# Remaining Holistic Candidates Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** 未実施候補 6 PBI (2027-01-01-16〜21) を実装し、2 wave の並列 PR で完了・アーカイブする。

**Architecture:** Wave1 は A1 session storage port、A2 local-md scheduler、A3 script helper、B1 savedCollectionsPanel を別 worktree で並列実装する。Wave2 は B1 依存の B2 collection query と、独立した C locale/safe-link を並列実装する。共通メタファイルは統合側が更新する。

**Tech Stack:** TypeScript, Vitest, Playwright/Node scripts, Chrome Extension MV3, git worktree + pbi-delivery-loop.

---

## Task 1 (PBI 2027-01-01-16): SessionStoragePort 全面移行

**Files:**
- Create: `src/utils/storage/sessionStoragePort.ts`
- Modify: 直接 `chrome.storage.session` を参照する 28 ファイル
- Test: `src/utils/storage/__tests__/sessionStoragePort.test.ts` と各対象モジュールの既存テスト

- [ ] `SessionStoragePort` (get/set/remove)、`ChromeSessionStoragePort`、`InMemorySessionStoragePort`、best-effort helper を実装する
- [ ] 直接参照 28 ファイルを port 経由へ置換し、コンストラクタ/関数引数で注入可能にする
- [ ] `chrome.storage.session` 直接参照 0 件を検査するテストを追加する
- [ ] `npx vitest run` で対象テストを実行し、`npm run type-check` / lint を通す
- [ ] PBI を完了・アーカイブし PR を作成する

## Task 2 (PBI 2027-01-01-17): local Markdown scheduler 単一 owner

**Files:**
- Modify: `src/background/localMarkdownIdleFlusher.ts`, `src/background/scheduling/alarmRegistry.ts`, `src/background/service-worker.ts`
- Test: `src/background/__tests__/localMarkdownIdleFlusher.test.ts`, `src/background/__tests__/alarmRegistry.test.ts`, service-worker 起動テスト

- [ ] `initExportScheduler` を同一 timing では alarm を再作成しない idempotent 実装にする
- [ ] timing 変更時は旧 alarm を clear し新 alarm を create する
- [ ] service-worker を唯一の install owner にし、registry の重複 install hook を削除する
- [ ] 連続起動・mode 切替の回帰テストを追加し、既存テストを通す
- [ ] PBI を完了・アーカイブし PR を作成する

## Task 3 (PBI 2027-01-01-18): script helper SSOT

**Files:**
- Modify: `scripts/publish/lib.mjs`, `scripts/publish/cws.mjs`, `scripts/publish/edge.mjs`
- Create: `scripts/ga-smoke/drivers/chromiumSessionCore.mjs`
- Modify: `scripts/ga-smoke/drivers/chromiumDriver.mjs`, `scripts/upgrade-test/browserSession.mjs`
- Test: `scripts/__tests__/publish-stores.test.ts`, `scripts/__tests__/ga-smoke.test.ts`, helper 単体テスト

- [ ] `lib.mjs` に polling helper を追加し、CWS/Edge のループを置換する
- [ ] Chromium 起動 core を新設し、smoke/upgrade 双方から利用する
- [ ] 既存の `StepFailed`・ログ文言・sleep DI を維持する
- [ ] 既存 script テストと helper 単体テストを実行する
- [ ] PBI を完了・アーカイブし PR を作成する

## Task 4 (PBI 2027-01-01-19): savedCollectionsPanel 境界

**Files:**
- Create: `src/dashboard/panels/asyncData/savedCollectionsPanelActions.ts`
- Modify: `src/dashboard/panels/asyncData/savedCollectionsPanelView.ts`, `src/dashboard/panels/asyncData/savedCollectionsPanel.ts`
- Test: `src/dashboard/panels/asyncData/__tests__/savedCollectionsPanel*.test.ts`

- [ ] repository/SQLite 操作を actions module へ移し、View を markup/event 専用にする
- [ ] 保存経路を 1 本化し、二重描画を解消する
- [ ] 行要約を `describeCollectionQueryV2` にし、`CONDITION_LABELS` と `formatTimestamp` を整理する
- [ ] render 回数・保存 1 回・v2 要約・依存検査の回帰テストを追加する
- [ ] PBI を完了・アーカイブし PR を作成する

## Task 5 (PBI 2027-01-01-20): collection query SSOT (Wave2)

**Files:**
- Modify: `src/utils/collectionQueryV2.ts`, `src/dashboard/panels/asyncData/collectionScopeResolver.ts`, `src/dashboard/panels/asyncData/collectionHistoryQuery.ts`, `src/background/researchReportGenerator.ts`, `src/background/askEvidence.ts`, `src/dashboard/panels/asyncData/savedCollectionsPanel.ts`
- Test: collectionHistoryQuery / researchReportGenerator / askEvidence / savedCollectionsPanel テスト

- [ ] clause→storage query 変換を純粋 helper に集約し preview/history で共有する
- [ ] V2 fan-out helper を追加し history/report で共有する (cap/response shaping は保持)
- [ ] `resolveClauseDayRange` を追加し askEvidence と共有する
- [ ] parity・AND window・pin UNION・空 union・date 境界テストを追加する
- [ ] PBI を完了・アーカイブし PR を作成する

## Task 6 (PBI 2027-01-01-21): locale と safe link (Wave2)

**Files:**
- Create: `src/utils/safeExternalLink.ts`
- Modify: `src/dashboard/sessionTimelinePanel.ts`, `src/dashboard/panels/asyncData/researchSessionsPanel.ts`, `src/dashboard/panels/asyncData/revisitInsightsPanel.ts`, `src/utils/pendingRowRenderer.ts`, `src/dashboard/similarityClusterPanel.ts`, `src/dashboard/panels/asyncData/askHistoryPanelView.ts`
- Modify: `src/utils/localeUtils.ts`, `src/dashboard/generalSettings/connectionTests.ts`, `src/dashboard/trancoConsent.ts` ほか直接 toLocale 呼び出し
- Test: 各 panel テスト、localeUtils テスト、safeExternalLink テスト

- [ ] `safeExternalLink.ts` に HTML / DOM 両版を実装し `isSecureUrl` を必ず通す
- [ ] 6 presenter を置換し、`askHistoryPanelView` の gate 欠落と `similarityClusterPanel` の regex を解消する
- [ ] 日付・時刻の直接 `toLocale*` を `localeUtils` / `getUserLocale()` 基準へ統一する
- [ ] security 属性・非リンク化・locale golden を追加・更新する
- [ ] PBI を完了・アーカイブし PR を作成する
