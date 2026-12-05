import { loadActiveTabStatus, type ActiveTabStatusSnapshot } from '../statusStore.js';
import { startAutoCloseTimer } from '../autoClose.js';
import { getCurrentTab } from '../tabUtils.js';
import { fetchCurrentTab, renderCurrentTabPage, isTabRecordable } from './currentTabPage.js';
import { formatSuccessMessage } from '../errorUtils.js';
import { clearElement } from '../../utils/domClear.js';
import { getMessage, getMessageOr } from '../../utils/i18n.js';
import { messageTransport } from '../../messaging/messageTransport.js';
import { isLocked as isSessionLocked } from '../../utils/storage/authGuard.js';
import { logWarn } from '../../utils/logger/api.js';
import { errorMessage, toError } from '../../utils/errorUtils.js';
import { getSavedUrlEntries } from '../../utils/storageUrls.js';
import type { ContentResponse } from '../mainTypes.js';
import { showSpinner, hideSpinner } from '../spinner.js';
import { showError } from '../errorUtils.js';
import { statusChannel } from '../../utils/ui/statusChannel.js';
import { resolveReasonLabel } from '../../utils/reasonLabel.js';
import { createCopyMarkdownButton } from '../../utils/copyMarkdownButton.js';
import type { BrowsingLogEntry } from '../../utils/sqlite-types.js';
import { updateCleansingStatus, updateTrustStatus } from '../statusPanel.js';
import { ContentFetchGateway, requestSelectionFromTab } from '../contentFetchGateway.js';
import { PreviewFlow, type PreviewSaveResult, type SaveRecordResult } from './previewFlow.js';
import { normalizeSelectionText, SELECTION_CONTENT_ORIGIN } from '../../utils/selectionText.js';
import type { SelectionResponse } from '../mainTypes.js';

/**
 * Popup record session states. Exactly one owner (this module) reads and
 * writes the button/result lifecycle — no cross-module flags.
 */
export type RecordSessionState = 'idle' | 'running' | 'awaiting-force' | 'showing-result';

/** How long the result state stays on the button before it resets. */
export const RESULT_STATE_MS = 2000;

/**
 * 記録停止の文言 (PBI 2026-11-23-03、3点統一の3点目)。
 * 新規ロケールキーは作らず、既存 `encryptionLockedApiKeys` を
 * getMessageOr のフォールバック付きで使う (locales は他PBIと並列のため不触)。
 */
export const SESSION_LOCKED_RECORD_FALLBACK =
  'Locked: recording is paused while the master password session is locked. Open the dashboard and unlock to record.';
/** ロック中の dashboard 導線ボタンの DOM id (テスト観測点)。 */
export const SESSION_LOCK_OPEN_DASHBOARD_BUTTON_ID = 'recordLockOpenDashboardBtn';

/** authGuard 読みの安全版: 読み失敗時は未ロック扱い (未設定利用者を止めない)。 */
async function isSessionLockedSafe(): Promise<boolean> {
  try {
    return await isSessionLocked();
  } catch {
    return false;
  }
}

/** dashboard を新しいタブで開く。失敗は best-effort (導線は残る)。 */
async function openDashboardFromPopup(): Promise<void> {
  try {
    await chrome.tabs.create({ url: chrome.runtime.getURL('options.html') });
  } catch {
    // タブが開けなくても案内自体は残す。
  }
}

/**
 * Settlement outcome. private-page / cancelled are fully settled inside
 * (identical in both former flows); ok carries the save result for the
 * branch-specific success tail.
 */
type Settlement =
  | { kind: 'private-page' }
  | { kind: 'cancelled' }
  | { kind: 'ok'; result: SaveRecordResult | null };

/**
 * RecordSession — deep module owning the whole click→fetch→preview→save→
 * button-result loop behind start(force)/cancel().
 *
 * Unifies the two former flows (RecordOrchestrator.recordCurrentPage +
 * ForceRecordFlow.run): the PRIVATE_PAGE / CANCELLED / success / error
 * settlement lives in one set of private helpers, and the button state
 * machine (idle → running → awaiting-force / showing-result → idle) replaces
 * the isAwaitingForceConfirm/isShowingResultState flags plus the
 * 5-callback inversion bundle.
 *
 * Deletion test: deleting the session scatters state transitions, settlement
 * branches, and timer handles back across flows, the shim, and the panel.
 */
export class RecordSession {
  private sessionState: RecordSessionState = 'idle';
  private resultTimer: ReturnType<typeof setTimeout> | null = null;
  /**
   * PBI 2026-11-23-03: 最新のロック状態の表示用キャッシュ。loadCurrentTab が
   * 非同期に更新し、開封時のボタン表示を決める。start() は押下時に読直す
   * (pendingPages.saveSelectedPages と同じ押下時判定) ため、この値は抑止の
   * 真値ではない。null = 未読 (SW 側 fail-closed が最終防衛)。
   */
  private sessionLockedCache: boolean | null = null;

  constructor(
    private readonly tabContentFetcher: ContentFetchGateway = new ContentFetchGateway(),
    private readonly previewFlow: PreviewFlow = new PreviewFlow(),
    /**
     * PBI 2026-10-31-03: injectable selection ask. The default is the passive
     * GET_SELECTION ask (no permission prompts); a null/failed answer means
     * "no selection" and falls back to the page record.
     */
    private readonly selectionReader: (tabId: number) => Promise<SelectionResponse | null> = requestSelectionFromTab,
  ) {}

  /** Read-only state for tests and future callers. Transitions stay private. */
  get state(): RecordSessionState {
    return this.sessionState;
  }

  /**
   * PBI 2026-11-23-03: ロック中の記録抑止表示。ボタンを無効化し、
   * dashboard への導線ボタン付きで案内を出す。記録処理は行わない。
   */
  private showSessionLockedNotice(): void {
    const recordBtn = document.getElementById('recordBtn') as HTMLButtonElement | null;
    if (recordBtn) {
      recordBtn.disabled = true;
      recordBtn.textContent = getMessageOr('statusTrustLocked', 'LOCKED');
      // 記録ハンドラを外す (sole-writer 契約: このモジュールのみが書く)。
      recordBtn.onclick = null;
    }
    const statusDiv = document.getElementById('mainStatus');
    if (statusDiv) {
      statusChannel.report(
        statusDiv,
        getMessageOr('encryptionLockedApiKeys', SESSION_LOCKED_RECORD_FALLBACK),
        'error',
        { autoClear: false },
      );
      if (!document.getElementById(SESSION_LOCK_OPEN_DASHBOARD_BUTTON_ID)) {
        const openBtn = document.createElement('button');
        openBtn.id = SESSION_LOCK_OPEN_DASHBOARD_BUTTON_ID;
        openBtn.type = 'button';
        openBtn.className = 'secondary-btn btn-sm';
        openBtn.textContent = getMessageOr('openSettings', 'Settings');
        openBtn.addEventListener('click', () => {
          void openDashboardFromPopup();
        });
        statusDiv.appendChild(openBtn);
      }
    }
  }

  async loadCurrentTab(): Promise<void> {
    // PBI 24: tab acquisition, page-info rendering, and the recordability
    // check live in currentTabPage.ts — this method only wires the result to
    // the button state machine (sole button writer contract).
    const tab = await fetchCurrentTab();
    if (!tab) return;

    renderCurrentTabPage(tab);

    const recordBtn = document.getElementById('recordBtn') as HTMLButtonElement;
    // PBI 2026-11-23-03: 非同期読みはここに集約し、start() 側は同期判定する。
    this.sessionLockedCache = await isSessionLockedSafe();
    if (recordBtn) {
      if (this.sessionLockedCache) {
        // PBI 2026-11-23-03: ロック中は記録追加を抑止し dashboard 誘導を出す。
        this.showSessionLockedNotice();
      } else if (!isTabRecordable(tab)) {
        recordBtn.disabled = true;
        recordBtn.textContent = getMessage('cannotRecordPage');
      } else {
        // PBI 0913a: resetRecordButton is documented as "sole button writer,
        // called on load/finish paths" but nothing on the load path actually
        // called it — removing main.ts's addEventListener (PBI 09) left the
        // button with no onclick at all until the first finish/error cycle.
        await this.resetRecordButton(recordBtn);
      }
    }
  }

  /**
   * Sole button writer. Syncs text/handler to the domain-filter status.
   * Called on load/finish paths and nowhere else — the status panel only
   * signals through the session entry points, never touching onclick itself.
   * The status snapshot goes through the shared statusStore seam
   * (PBI 2026-09-07-24); finish paths omit the snapshot to get a fresh look.
   */
  async resetRecordButton(recordBtn: HTMLButtonElement, snapshot?: ActiveTabStatusSnapshot): Promise<void> {
    recordBtn.disabled = false;
    const { status } = snapshot ?? (await loadActiveTabStatus());
    // Uses the .onclick property (not addEventListener) intentionally: this function
    // can be called repeatedly as domain-filter status changes, and property assignment
    // replaces the previous handler atomically instead of stacking listeners.
    if (status && !status.domainFilter.allowed) {
      recordBtn.textContent = getMessageOr('forceRecordAnyway', 'Record Anyway');
      recordBtn.onclick = () => this.handleRecordNowClick(true);
    } else {
      recordBtn.textContent = getMessageOr('recordNow', '📝 Record Now');
      recordBtn.onclick = () => this.handleRecordNowClick(false);
    }
  }

  private setRecordAnywayButton(
    recordBtn: HTMLButtonElement,
    tab: chrome.tabs.Tab,
    content: string,
    contentOrigin?: string | undefined
  ): void {
    this.sessionState = 'awaiting-force';
    recordBtn.disabled = false;
    recordBtn.textContent = getMessageOr('forceRecordAnyway', 'Record Anyway');
    // .onclick property assignment intentional here too — see resetRecordButton() above.
    recordBtn.onclick = () => {
      void this.start(true, tab, content, contentOrigin);
    };
  }

  /**
   * Click entry. Delegates to start(); kept as the name the popup shim and
   * the button wiring use.
   */
  async handleRecordNowClick(
    force: boolean = false,
    tab?: chrome.tabs.Tab,
    content?: string
  ): Promise<void> {
    await this.start(force, tab, content);
  }

  /**
   * Normal entry (fetch + preview + save). Kept as the name the popup shim uses.
   */
  async recordCurrentPage(force: boolean = false): Promise<void> {
    await this.start(force);
  }

  /**
   * Start one record attempt. A concurrent call while running is ignored —
   * this closes the latent double-run where the popup's addEventListener and
   * the button's onclick both fired handleRecordNowClick for one click.
   * awaiting-force re-arms into a force attempt; showing-result restarts
   * (the button is disabled in UI there, as before — no behavior change).
   */
  async start(force: boolean = false, tab?: chrome.tabs.Tab, content?: string, contentOrigin?: string | undefined): Promise<void> {
    if (this.sessionState === 'running') return;
    // PBI 2026-11-23-03 レビュー指摘10: ロック中はいかなる経路の記録開始も
    // 抑止する。開封時のキャッシュではなく押下時に読直す (pendingPages と同
    // 判定)。start() は非同期なので await できる。running の確保だけは await
    // の前に同期で行い、並行 start の無視タイミングを変えない。読み失敗・未読
    // (null) は抑止せず SW 側 fail-closed に任せる。抑止時は idle に戻すので
    // finishToIdle は何も戻さない。
    this.sessionState = 'running';
    try {
      let locked: boolean | null = null;
      try {
        locked = await isSessionLocked();
      } catch {
        locked = null;
      }
      if (locked === true) {
        this.sessionLockedCache = true;
        this.sessionState = 'idle';
        this.showSessionLockedNotice();
        return;
      }
      if (locked === false) {
        this.sessionLockedCache = false;
      }
      if (force && tab && content !== undefined) {
        await this.runForceBranch(tab, content, contentOrigin);
      } else {
        await this.runNormalBranch(force);
      }
    } finally {
      await this.finishToIdle();
    }
  }

  /**
   * Release a terminal wait state (awaiting-force / showing-result) back to
   * idle. In-flight work is never aborted. Returns whether a release happened.
   */
  async cancel(): Promise<boolean> {
    if (this.sessionState !== 'awaiting-force' && this.sessionState !== 'showing-result') {
      return false;
    }
    if (this.resultTimer) {
      clearTimeout(this.resultTimer);
      this.resultTimer = null;
    }
    this.sessionState = 'idle';
    // PBI 2026-11-23-03: 解除中にロックされた場合はボタンを戻さない。
    if (this.sessionLockedCache === true) {
      this.showSessionLockedNotice();
      return true;
    }
    await this.releaseRecordButton();
    return true;
  }

  /** Safety net mirroring the old finally: only running may settle to idle here. */
  private async finishToIdle(): Promise<void> {
    if (this.sessionState !== 'running') return;
    this.sessionState = 'idle';
    await this.releaseRecordButton();
  }

  /**
   * Shared button-restore tail for cancel() and finishToIdle(): reset the
   * record button only when the current tab is still recordable. The result
   * timer in showButtonResultState deliberately does NOT go through here —
   * it resets without the tab guard so a transient done/error label never
   * outlives its 2s window, and it must not fire an extra tab query.
   */
  private async releaseRecordButton(): Promise<void> {
    const btn = document.getElementById('recordBtn') as HTMLButtonElement | null;
    const currentTab = await getCurrentTab();
    if (btn && currentTab && isTabRecordable(currentTab)) {
      await this.resetRecordButton(btn);
    }
  }

  private showButtonResultState(recordBtn: HTMLButtonElement, state: 'done' | 'error'): void {
    this.sessionState = 'showing-result';
    recordBtn.disabled = true;
    if (state === 'done') {
      recordBtn.textContent = getMessageOr('recordNowDone', 'Saved!');
    } else {
      recordBtn.textContent = getMessageOr('recordNowError', 'Failed');
    }
    if (this.resultTimer) clearTimeout(this.resultTimer);
    this.resultTimer = setTimeout(() => {
      this.resultTimer = null;
      this.sessionState = 'idle';
      // Timer variant: intentionally NOT releaseRecordButton() — it resets
      // without the tab guard (no getCurrentTab / isTabRecordable), so the
      // transient result label always clears and no tab query is fired.
      const btn = document.getElementById('recordBtn') as HTMLButtonElement | null;
      if (btn) void this.resetRecordButton(btn);
    }, RESULT_STATE_MS);
  }

  /**
   * Build the private-page error message. Moved in from the deleted
   * ErrorPresenter pass-through (wording unchanged).
   */
  private buildPrivatePageErrorMessage(reason?: string): string {
    // PBI 2026-09-12-34: canonical-first resolution via the shared ReasonLabel
    // table (the legacy-only key missed for cache-control / set-cookie).
    const reasonText = resolveReasonLabel(reason, getMessage);
    return `${getMessage('errorPrefix')} PRIVATE_PAGE_DETECTED (${reasonText})`;
  }

  private async showTagResult(url: string, skipAutoClose: boolean = false): Promise<void> {
    if (!url) return;

    const panel = document.getElementById('tagResultPanel');
    if (!panel) return;

    try {
      const entries = await getSavedUrlEntries();
      const entry = entries.find(e => e.url === url);
      const tags = entry?.tags;

      if (!tags || tags.length === 0) return;

      panel.textContent = `🏷 ${getMessage('aiTagsLabel')}: ${tags.map(t => `#${t}`).join('  ')}`;
      panel.classList.remove('hidden');

      if (!skipAutoClose) {
        startAutoCloseTimer(4000);
      }
    } catch (e: unknown) {
      // タグ取得失敗は UI にはサイレント (パネルは非表示のまま)。ただし
      // 診断ログには可視化する (reportActivity の logWarn 前例に揃える)。
      void logWarn('recordSession: failed to show tag result', { error: errorMessage(e) }, undefined, 'recordSession');
    }
  }

  private getOrCreateResultActionsContainer(): HTMLElement | null {
    let container = document.getElementById('recordResultActions');
    if (container) {
      clearElement(container);
      return container;
    }

    const tagPanel = document.getElementById('tagResultPanel');
    if (!tagPanel) return null;

    container = document.createElement('div');
    container.id = 'recordResultActions';
    container.className = 'record-result-actions';
    tagPanel.parentNode?.insertBefore(container, tagPanel.nextSibling);
    return container;
  }

  private buildEntryFromSaveResult(
    tab: chrome.tabs.Tab,
    result: SaveRecordResult
  ): BrowsingLogEntry {
    return {
      id: 0,
      url: tab.url || '',
      title: tab.title || tab.url || '',
      summary: result.summary || '',
      tags: Array.isArray(result.tags) ? result.tags.join(',') : '',
      created_at: Date.now(),
      is_starred: 0,
    };
  }

  private async showCopyMarkdownButton(
    tab: chrome.tabs.Tab,
    result: SaveRecordResult
  ): Promise<boolean> {
    const container = this.getOrCreateResultActionsContainer();
    if (!container) return false;

    try {
      const entry = this.buildEntryFromSaveResult(tab, result);
      const button = createCopyMarkdownButton(entry, {
        className: 'copy-markdown-btn secondary-btn',
        labels: {
          initialText: getMessageOr('copyMarkdown', 'Copy Markdown'),
          successText: getMessageOr('copyMarkdownSuccess', 'Copied!'),
          failureText: getMessageOr('copyMarkdownError', 'Copy failed'),
        },
      });

      container.appendChild(button);
      return true;
    } catch (e: unknown) {
      // コピーボタン追加失敗は UI にはサイレント (false を返す)。ただし
      // 診断ログには可視化する (reportActivity の logWarn 前例に揃える)。
      void logWarn('recordSession: failed to show copy markdown button', { error: errorMessage(e) }, undefined, 'recordSession');
      return false;
    }
  }

  /** Shared: report background activity fire-and-forget. */
  private reportActivity(): void {
    // Activity loss means session tracking gaps; keep it visible in
    // diagnostic logs (was silent).
    // PBI 2026-10-21-02: bare envelope — ACTIVITY_UPDATE is a NO_PAYLOAD type
    // and the legacy `payload: {}` emission no longer flows through the
    // strict shape gate.
    messageTransport.send({ type: 'ACTIVITY_UPDATE' }).catch((error: unknown) => {
      void logWarn('recordSession: failed to report activity', { error: errorMessage(error) }, undefined, 'recordSession');
    });
  }

  /** Shared: render the success message into the status div. */
  private showSuccessMessage(statusDiv: HTMLElement, startTime: number, result: SaveRecordResult | null): void {
    const totalDuration = performance.now() - startTime;
    const message = formatSuccessMessage(totalDuration, result?.aiDuration, result?.obsidianDuration !== undefined, result?.aiProvider);
    statusChannel.report(statusDiv, message, 'success');
  }

  /**
   * Shared settlement for the PRIVATE_PAGE / CANCELLED branches (identical in
   * both former flows).
   */
  private settlePreviewSave(
    previewSave: PreviewSaveResult,
    statusDiv: HTMLElement,
    recordBtn: HTMLButtonElement | null,
    tab: chrome.tabs.Tab,
    content: string,
    contentOrigin?: string | undefined
  ): Settlement {
    if (previewSave.error === 'PRIVATE_PAGE_DETECTED') {
      hideSpinner();
      statusChannel.report(statusDiv, this.buildPrivatePageErrorMessage(previewSave.reason), 'error');

      if (recordBtn) {
        // PBI 2026-10-31-03: a selection record's force retry keeps the same
        // content and the same origin marker.
        this.setRecordAnywayButton(recordBtn, tab, content, contentOrigin);
      }
      return { kind: 'private-page' };
    }

    if (previewSave.error === 'CANCELLED') {
      hideSpinner();
      statusChannel.report(statusDiv, getMessage('cancelled'), 'success');
      if (recordBtn) void this.resetRecordButton(recordBtn);
      this.sessionState = 'idle';
      return { kind: 'cancelled' };
    }

    return { kind: 'ok', result: previewSave.result ?? null };
  }

  /**
   * PBI 2026-09-12-23: shared prelude for the normal/force branches — the
   * ~60-line contract each branch hand-spelled (guard → arm button → spinner
   * → clear status). Degenerate DOM returns null and settles the session to
   * idle itself, exactly as the former early returns did.
   */
  private openAttempt(): { statusDiv: HTMLElement; recordBtn: HTMLButtonElement | null } | null {
    const statusDiv = document.getElementById('mainStatus');
    const recordBtn = document.getElementById('recordBtn') as HTMLButtonElement | null;
    if (!statusDiv) {
      this.sessionState = 'idle';
      return null;
    }

    if (recordBtn) {
      recordBtn.disabled = true;
      recordBtn.textContent = getMessageOr('recordNowProgress', 'Recording...');
    }

    statusDiv.textContent = '';
    statusDiv.className = '';
    return { statusDiv, recordBtn };
  }

  /**
   * Normal-branch step 1: fetch tab content. A fetch failure degrades to
   * empty content only under force — the gateway never resolves null (its
   * contract is `Promise<ContentResponse>`: content or throw), so there is
   * no null branch here; the throw conversion lives in this catch.
   */
  private async fetchContent(tab: chrome.tabs.Tab, force: boolean): Promise<ContentResponse> {
    if (!tab || !tab.id) throw new Error('No active tab found');
    // Spinner ownership lives here (PBI 2026-09-11-04): the gateway is a
    // pure data seam — show/hide pairs belong to the flow that owns the
    // operation. hideSpinner() on the finish paths below closes the pair.
    showSpinner(getMessage('fetchingContent'));
    try {
      return await this.tabContentFetcher.fetch(tab, force);
    } catch (e: unknown) {
      if (force) return { content: '' };
      throw toError(e);
    }
  }

  /**
   * Normal-branch step 2: reflect extraction stats and trust.
   */
  private applyExtractionStats(resp: ContentResponse, tab: chrome.tabs.Tab): void {
    updateCleansingStatus(resp.cleanseStats, resp.cleansedReason);
    if (tab.url) {
      void updateTrustStatus(tab.url);
    }
  }

  /**
   * PBI 2026-10-31-03: the normalized selection on the active tab, or ''
   * when nothing is selected (or the content script does not answer). The
   * ask is passive — no permission prompts, no ladder — and a failure
   * degrades to "no selection", falling back to the page record exactly as
   * before. Normalization (one-line sanitize + 10,000-char cap) is the
   * shared utils/selectionText helper, so both capture paths stay one
   * implementation.
   */
  private async captureSelection(tabId: number): Promise<string> {
    try {
      const response = await this.selectionReader(tabId);
      return normalizeSelectionText(response?.selection ?? '');
    } catch {
      return '';
    }
  }

  /**
   * Shared preview + save + settle tail for the normal and selection
   * branches: both run previewFlow, then settle through the same
   * private-page/cancelled/success/error outcomes. `contentOrigin` is
   * undefined on the page path and SELECTION_CONTENT_ORIGIN on the selection
   * path, so the saved row stays identifiable as selection-derived on both
   * the first attempt and a private-page force retry.
   */
  private async runPreviewSave(
    tab: chrome.tabs.Tab,
    contentResponse: ContentResponse,
    force: boolean,
    contentOrigin: string | undefined,
    statusDiv: HTMLElement,
    recordBtn: HTMLButtonElement | null,
    startTime: number,
  ): Promise<void> {
    const previewSave = await this.previewFlow.run({
      tab,
      content: contentResponse.content,
      force,
      contentOrigin,
      byteStats: contentResponse.byteStats,
      aiSummaryCleansedStats: contentResponse.aiSummaryCleansedStats,
      cleansedReason: contentResponse.cleansedReason,
      cleanseStats: contentResponse.cleanseStats,
    });

    const settlement = this.settlePreviewSave(previewSave, statusDiv, recordBtn, tab, contentResponse.content, contentOrigin);
    if (settlement.kind === 'private-page') {
      // No button to offer force-retry on: fall into the error path exactly
      // as the former flow did (throw -> catch -> errorPresenter).
      if (!recordBtn) throw new Error(previewSave.error || getMessage('recordSaveFailed'));
      return;
    }
    if (settlement.kind === 'cancelled') return;
    const result = settlement.result;

    if (!previewSave.success) {
      throw new Error(previewSave.error || getMessage('recordSaveFailed'));
    }

    await this.finishSuccess(tab, result, statusDiv, startTime);
    if (recordBtn) {
      this.showButtonResultState(recordBtn, 'done');
    }
  }

  /**
   * Normal-branch success tail. Status writes stay on the NN09 single path
   * (statusChannel via showSuccessMessage); the button state is left to the
   * caller so success/failure tails keep the same button → status order.
   */
  private async finishSuccess(
    tab: chrome.tabs.Tab,
    result: SaveRecordResult | null,
    statusDiv: HTMLElement,
    startTime: number
  ): Promise<void> {
    hideSpinner();
    this.reportActivity();
    this.showSuccessMessage(statusDiv, startTime, result);

    // PBI 2026-10-05-30 follow-up (review): explicit null guard instead of
    // `as` — showCopyMarkdownButton needs a non-null result.
    const copyButtonShown = result ? await this.showCopyMarkdownButton(tab, result) : false;
    if (copyButtonShown) {
      // Keep the popup open so the user can click Copy Markdown.
      // Do not start the auto-close timer, but still show tag results.
      await this.showTagResult(tab.url ?? '', true);
    } else {
      startAutoCloseTimer();
      await this.showTagResult(tab.url ?? '');
    }
  }

  /**
   * Shared failure tail: button state first, then the error display — the
   * normal-branch order, used by both branches.
   */
  private fail(
    error: unknown,
    recordBtn: HTMLButtonElement | null,
    statusDiv: HTMLElement,
    retry: () => void
  ): void {
    hideSpinner();
    if (recordBtn) {
      this.showButtonResultState(recordBtn, 'error');
    }
    showError(statusDiv, error, retry);
  }

  /** Normal branch: fetch tab content, then preview + save. */
  private async runNormalBranch(force: boolean): Promise<void> {
    const startTime = performance.now();
    const attempt = this.openAttempt();
    if (!attempt) return;
    const { statusDiv, recordBtn } = attempt;

    hideSpinner();
    const tagPanel = document.getElementById('tagResultPanel');
    if (tagPanel) { tagPanel.textContent = ''; tagPanel.classList.add('hidden'); }

    try {
      const tab = await getCurrentTab();
      if (!tab || !tab.id) throw new Error('No active tab found');

      if (!isTabRecordable(tab)) {
        throw new Error(getMessage('cannotRecordPage'));
      }

      // PBI 2026-10-31-03: a user selection on the page replaces the page
      // body — the selection alone goes through the existing preview + save
      // pipeline (PII masking, AI summary cleansing, private-page judgment)
      // with the selection-origin marker. An empty/failed ask falls back to
      // the page record exactly as before.
      const selection = await this.captureSelection(tab.id);
      if (selection) {
        await this.runPreviewSave(tab, { content: selection }, force, SELECTION_CONTENT_ORIGIN, statusDiv, recordBtn, startTime);
        return;
      }

      const contentResponse = await this.fetchContent(tab, force);
      this.applyExtractionStats(contentResponse, tab);

      await this.runPreviewSave(tab, contentResponse, force, undefined, statusDiv, recordBtn, startTime);
    } catch (error: unknown) {
      this.fail(error, recordBtn, statusDiv, () => this.recordCurrentPage(true));
    }
  }

  /** Force branch: skip fetch (content given), preview + save with force. */
  private async runForceBranch(tab: chrome.tabs.Tab, content: string, contentOrigin?: string | undefined): Promise<void> {
    const startTime = performance.now();
    const attempt = this.openAttempt();
    if (!attempt) return;
    const { statusDiv, recordBtn: button } = attempt;

    showSpinner(getMessage('saving'));

    try {
      const previewSave = await this.previewFlow.run({
        tab,
        content,
        force: true,
        contentOrigin,
        cleansedReason: undefined,
        cleanseStats: undefined,
      });

      hideSpinner();

      const settlement = this.settlePreviewSave(previewSave, statusDiv, button, tab, content);
      if (settlement.kind !== 'ok') return;
      const result = settlement.result;

      if (previewSave.success && result) {
        this.reportActivity();
        this.showSuccessMessage(statusDiv, startTime, result);
        await this.showCopyMarkdownButton(tab, result);
        if (button) this.showButtonResultState(button, 'done');
      } else {
        statusChannel.report(statusDiv, `${getMessage('saveError')}: ${result?.error || previewSave.error || getMessage('unknownError')}`, 'error');
        if (button) this.showButtonResultState(button, 'error');
      }
    } catch (error: unknown) {
      this.fail(error, button, statusDiv, () => this.start(true, tab, content));
    }
  }
}
