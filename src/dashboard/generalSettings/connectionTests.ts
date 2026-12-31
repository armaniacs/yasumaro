/* eslint-disable local/require-sanitized-markdown -- test data with hardcoded markdown, not user input.
 * File-level (not next-line): the rule reports on the Program node whose range
 * now includes leading comments (typescript-eslint 8.72+), so a next-line
 * suppression can no longer cover it. */
/**
 * connectionTests.ts
 * 一般設定パネルの保存・接続テスト系ハンドラ
 *
 * Split out of dashboard.ts (PBI 2026-08-09-24): these are driven only by the
 * general settings panel, but leaving them in the 842-line god module forced
 * the panel layer to import from the module it was meant to replace. Kept in
 * their own file rather than inlined into generalSettingsPanel.ts, which
 * would otherwise pass 500 lines.
 */

import { StorageKeys } from '../../utils/storage/types.js';
import { settingsRepository, type SettingsReader } from '../../utils/storage/SettingsRepository.js';
import {
  OBSIDIAN_DEFAULT_HOST,
  OBSIDIAN_DEFAULT_PORT,
  validateObsidianHost,
  validateObsidianPort,
} from '../../utils/obsidianConfigValidator.js';
import type { FailureMetadata } from '../../utils/failureTaxonomy.js';
import { getMessageOr, getMessageWithSubstitutions } from '../../utils/i18n.js';
import { clearElement } from '../../utils/domClear.js';
import { type MultiProviderTestResult } from '../../background/ai/AIService.js';
import { messageTransport } from '../../messaging/messageTransport.js';
import { saveDashboardSettings, saveErrorText } from '../settingsPipeline.js';
import { syncStatusToTop } from '../statusView.js';
import { runPanelAction } from '../panels/panelAction.js';
import { showStatus, clearStatus } from '../../utils/ui/settingsUiHelper.js';
import { runAiConnectionTest } from '../aiTestRunner.js';
import { LOCK_AI_FALLBACK, LOCK_SAVE_FALLBACK, readSessionLockSafe } from './sessionLockGuard.js';
import { resolveSafeExportDir } from '../../utils/pathSanitizer.js';
import { getLocalDateString } from '../markdownExport.js';
import { formatShortTime } from '../../utils/localeUtils.js';

const SETTINGS_FORM_SELECTOR = '#panel-general';

const FIREFOX_CERT_GUIDE_FALLBACK =
  'Firefox keeps its own certificate store, separate from the OS one, so a certificate installed on the operating system can still be untrusted in Firefox. Do one of the following: (1) open the link above in a new tab and add a certificate exception, or (2) import the CA certificate under Settings → Privacy & Security → Certificates. Link target: {url}';

/**
 * Renders a saveDashboardSettings failure into a general-settings status area.
 * The wording comes from settingsPipeline (one definition for all four call
 * sites) and the message is not self-clearing: the next save or test replaces
 * it. The status area is the whole record of a failed save, so autoClear is off
 * here on purpose. The top mirror is owned by showStatus, so callers never
 * perform a second mirror update here.
 */
function showSaveError(statusEl: HTMLElement | null, error: string | undefined): void {
  if (!statusEl) return;
  showStatus(statusEl, saveErrorText(error), 'error', { autoClear: false });
}

/**
 * Top/bottom button pairs for the four connection-test actions. The outer
 * wrapper disables both and takes the shared re-entry guard, so handlers
 * never hand-write `disabled` and never write to `#statusTop` directly.
 */
const CONNECTION_TEST_BUTTON_PAIRS = {
  save: ['saveTop', 'save'],
  obsidian: ['testObsidianBtnTop', 'testObsidianBtn'],
  ai: ['testAiBtnTop', 'testAiBtn'],
  localMarkdown: ['testLocalMarkdownBtnTop', 'testLocalMarkdownBtnBottom'],
} as const;

function resolveButtonPair(ids: readonly [string, string]): [HTMLButtonElement | null, HTMLButtonElement | null] {
  return [
    document.getElementById(ids[0]) as HTMLButtonElement | null,
    document.getElementById(ids[1]) as HTMLButtonElement | null,
  ];
}

/** What the Dashboard needs from a TEST_OBSIDIAN answer: wording plus the
 * structured kind. `failure` is absent on success. */
export interface ObsidianTestOutcome {
  success: boolean;
  message: string;
  failure?: FailureMetadata;
}

/** Identity of the WebExtension host, as `chrome.runtime.getBrowserInfo` reports it. */
export interface BrowserIdentity {
  name?: string;
}

/** Host/port fallback, used when the form field is empty. */
export interface SavedObsidianEndpoint {
  host?: string | undefined;
  port?: string | undefined;
}

/**
 * Seams for `handleTestObsidian`. The handler is registered directly as a
 * click listener, so its single parameter is a MouseEvent in production; only
 * these two members are ever read off it (see `resolveConnectionTestDeps`).
 */
export interface ObsidianConnectionTestDeps {
  getBrowserInfo?: () => Promise<BrowserIdentity | undefined> | BrowserIdentity | undefined;
  readSavedEndpoint?: () => Promise<SavedObsidianEndpoint>;
}

/**
 * `chrome.runtime.getBrowserInfo` exists on Firefox only and rejects on some
 * Firefox builds, so the guard and the catch are both load-bearing: Chrome
 * must fall through to the generic guidance instead of throwing.
 */
async function readHostBrowser(): Promise<BrowserIdentity | undefined> {
  const runtime = chrome.runtime as typeof chrome.runtime & {
    getBrowserInfo?: () => Promise<BrowserIdentity>;
  };
  if (typeof runtime.getBrowserInfo !== 'function') return undefined;
  try {
    return await runtime.getBrowserInfo();
  } catch {
    return undefined;
  }
}

async function readSavedObsidianEndpoint(): Promise<SavedObsidianEndpoint> {
  const saved = await settingsRepository.getMany([StorageKeys.OBSIDIAN_HOST, StorageKeys.OBSIDIAN_PORT]);
  return {
    host: saved[StorageKeys.OBSIDIAN_HOST],
    port: saved[StorageKeys.OBSIDIAN_PORT],
  };
}

function resolveConnectionTestDeps(options?: Event | ObsidianConnectionTestDeps): Required<ObsidianConnectionTestDeps> {
  const candidate = (options ?? {}) as Partial<ObsidianConnectionTestDeps>;
  return {
    getBrowserInfo: typeof candidate.getBrowserInfo === 'function' ? candidate.getBrowserInfo : readHostBrowser,
    readSavedEndpoint: typeof candidate.readSavedEndpoint === 'function' ? candidate.readSavedEndpoint : readSavedObsidianEndpoint,
  };
}

/**
 * Firefox keeps its own certificate store, so a CA installed at the OS level
 * may still be untrusted there and the walkthrough differs from Chrome's.
 * Resolved before rendering because `getBrowserInfo` is asynchronous.
 */
async function isFirefoxHost(
  getBrowserInfo: Required<ObsidianConnectionTestDeps>['getBrowserInfo'],
): Promise<boolean> {
  try {
    const info = await getBrowserInfo();
    return info?.name === 'Firefox';
  } catch {
    return false;
  }
}

/**
 * Certificate-approval URL for the endpoint the test actually used.
 * The scheme is fixed and both components are re-validated, so a host typed
 * into the form can never inject another scheme, a path, or a second
 * authority; an invalid value degrades to the default endpoint instead.
 */
function buildCertificateUrl(host: string | undefined, port: string | undefined): string {
  const safeHost = tryOrDefault(() => validateObsidianHost(host), OBSIDIAN_DEFAULT_HOST);
  const safePort = tryOrDefault(() => validateObsidianPort(port), OBSIDIAN_DEFAULT_PORT);
  return `https://${safeHost}:${safePort}/`;
}

function tryOrDefault<T>(read: () => T, fallback: T): T {
  try {
    return read();
  } catch {
    return fallback;
  }
}

async function readSavedEndpointSafely(
  read: Required<ObsidianConnectionTestDeps>['readSavedEndpoint'],
): Promise<SavedObsidianEndpoint | undefined> {
  try {
    return await read();
  } catch {
    // Best-effort: the guidance is still worth rendering with the defaults.
    return undefined;
  }
}

/**
 * A certificate walkthrough only helps when the transport itself failed over
 * HTTPS, and the decision is read from `failure.kind` — never from `message`,
 * which the Service Worker rewrites and which differs per browser.
 */
function isCertificateFailure(outcome: ObsidianTestOutcome, protocol: string | undefined): boolean {
  return !outcome.success && outcome.failure?.kind === 'network' && protocol === 'https';
}

/**
 * Ask the Service Worker to re-read LOCAL_MARKDOWN_EXPORT_TIMING and
 * re-register its alarms immediately, instead of waiting for the next
 * (unpredictable) Service Worker restart to pick up a saved timing change.
 * Best-effort: a failure here just means the old schedule keeps running
 * until the next natural SW restart, so errors are swallowed.
 */
function refreshLocalMarkdownScheduler(): void {
  try {
    // Best-effort: a failure just means the old schedule keeps running
    // until the next natural Service Worker restart.
    Promise.resolve(messageTransport.send({ type: 'REFRESH_LOCAL_MARKDOWN_SCHEDULER' })).catch(() => {});
  } catch {
    // sendMessage can throw synchronously (e.g. extension context invalidated).
  }
}

export function createConnectionStatusElement(label: string, result: { success: boolean; message: string }): HTMLElement {
  const statusDiv = document.createElement('div');
  statusDiv.className = 'diag-indent';

  const labelEl = document.createElement('strong');
  labelEl.textContent = getMessageWithSubstitutions('connectionStatusLabel', { label }, `${label}: `);
  statusDiv.appendChild(labelEl);

  const spanEl = document.createElement('span');
  if (result.success) {
    spanEl.textContent = getMessageOr('connectionSuccess', '接続成功');
    spanEl.className = 'diag-success';
  } else {
    spanEl.textContent = result.message;
    spanEl.className = 'diag-error';
  }
  statusDiv.appendChild(spanEl);

  return statusDiv;
}

export async function testObsidianConnection(apiKey: string): Promise<ObsidianTestOutcome> {
  const protocolInput = document.getElementById('protocol') as HTMLInputElement | null;
  const portInput = document.getElementById('port') as HTMLInputElement | null;
  const hostInput = document.getElementById('obsidianHost') as HTMLInputElement | null;
  // Forward the form values so the SW-side loopback rule evaluates the config
  // being edited, not the last saved one (PBI 2026-09-19-22). Empty fields are
  // omitted; an empty payload keeps the stored-settings path.
  const protocol = protocolInput?.value?.trim();
  const port = portInput?.value?.trim();
  const host = hostInput?.value?.trim();
  const hasFormValue = Boolean(apiKey || protocol || port || host);
  const testResult = await messageTransport.send({
    type: 'TEST_OBSIDIAN',
    payload: hasFormValue
      ? {
          ...(apiKey ? { apiKey } : {}),
          ...(protocol ? { protocol } : {}),
          ...(port ? { port } : {}),
          ...(host ? { host } : {}),
        }
      : {}
  }) as { obsidian?: ObsidianTestOutcome };

  return testResult?.obsidian || { success: false, message: getMessageOr('connectionNoResponse', 'No response')};
}

export async function testAiConnection(runId?: string): Promise<MultiProviderTestResult> {
  // PBI 2026-10-21-02: TEST_AI is a NO_PAYLOAD type — the bare envelope is the
  // contract. The legacy `payload: {}` emission is gone; the strict shape gate
  // has rejected it since the envelope-shape change, and checkEnvelope no
  // longer carries a NO_PAYLOAD exception to let it through.
  const testResult = await messageTransport.send({
    type: 'TEST_AI',
    ...(runId !== undefined ? { runId } : {}),
  }) as { ai?: MultiProviderTestResult };

  return testResult?.ai || { success: false, message: getMessageOr('connectionNoResponse', 'No response'), providers: [] };
}

export async function handleSaveOnly(): Promise<void> {
  const statusDiv = document.getElementById('status') as HTMLElement | null;
  if (!statusDiv) return;
  // PBI 2026-11-23-03: ロック中は保存要求自体を実行しない (見た目の
  // 無効化だけにしない)。復号できない状態での保存は既存設定を壊す
  // 恐れがあるため、案内を出して終了する。
  if (await readSessionLockSafe()) {
    showStatus(statusDiv, getMessageOr('encryptionLockedApiKeys', LOCK_SAVE_FALLBACK), 'error', { autoClear: false });
    return;
  }
  const [saveTop, saveBtn] = resolveButtonPair(CONNECTION_TEST_BUTTON_PAIRS.save);
  await runPanelAction({
    buttons: [saveTop, saveBtn],
    onStart: () => {
      // Blank the previous message without an empty success box (PBI 2026-10-11-07).
      clearStatus(statusDiv);
    },
    run: async () => {
      const result = await saveDashboardSettings({
        onSuccess: () => {
          showStatus(statusDiv, getMessageOr('saveSuccess', '設定を保存しました。'), 'success', { autoClear: false });
          refreshLocalMarkdownScheduler();
        },
      });

      if (!result.success) {
        showSaveError(statusDiv, result.error);
      } else if (result.conflictCoalesced) {
        // PBI 2026-10-18-12 (Scenario 5): a coalesced conflict lands the
        // user's delta on the re-derived base, so the form may not match what
        // is stored — say so instead of reporting a plain silent success.
        showStatus(statusDiv, getMessageOr('saveConflictCoalesced', '競合を検出したため最新の設定にマージして保存しました。反映は再読み込み後に確認できます。'), 'success', { autoClear: false });
      }
    },
    // A CAS budget exhausted in the write path rejects; without onError the
    // failure renders nothing (runPanelAction swallows it) and the click
    // looks like a no-op (PBI 2026-10-18-12: no silent success when the
    // conflict cannot be coalesced).
    onError: () => {
      showSaveError(statusDiv, undefined);
    },
  });
}

export async function handleTestObsidian(options?: Event | ObsidianConnectionTestDeps): Promise<void> {
  const statusDiv = document.getElementById('status') as HTMLElement | null;
  if (!statusDiv) return;
  const [testObsidianTop, testObsidianBtn] = resolveButtonPair(CONNECTION_TEST_BUTTON_PAIRS.obsidian);
  if (!testObsidianTop && !testObsidianBtn) return;

  const deps = resolveConnectionTestDeps(options);

  await runPanelAction({
    buttons: [testObsidianTop, testObsidianBtn],
    onStart: () => {
      showStatus(statusDiv, getMessageOr('testingConnection', '接続テスト中...'), 'updating', { autoClear: false });
    },
    run: async () => {
      const apiKeyInput = document.getElementById('apiKey') as HTMLInputElement | null;
      const protocolInput = document.getElementById('protocol') as HTMLInputElement | null;
      const hostInput = document.getElementById('obsidianHost') as HTMLInputElement | null;
      const portInput = document.getElementById('port') as HTMLInputElement | null;
      const typedApiKey = apiKeyInput?.value?.trim();
      const obsidianResult = await testObsidianConnection(typedApiKey || '');

      // Resolved before rendering: the guidance text differs per browser.
      const isFirefox = await isFirefoxHost(deps.getBrowserInfo);

      showStatus(statusDiv, '', obsidianResult.success ? 'success' : 'error', { autoClear: false });
      clearElement(statusDiv);
      statusDiv.appendChild(createConnectionStatusElement('Obsidian', obsidianResult));

      if (isCertificateFailure(obsidianResult, protocolInput?.value)) {
        const form = {
          host: hostInput?.value?.trim() ?? '',
          port: portInput?.value?.trim() ?? '',
        };
        const saved = form.host !== '' && form.port !== ''
          ? undefined
          : await readSavedEndpointSafely(deps.readSavedEndpoint);
        const url = buildCertificateUrl(form.host || saved?.host, form.port || saved?.port);

        statusDiv.appendChild(document.createElement('br'));
        const link = document.createElement('a');
        link.href = url;
        link.target = '_blank';
        link.textContent = getMessageOr('acceptCertificate', '証明書を承認する');
        link.rel = 'noopener noreferrer';
        statusDiv.appendChild(link);

        if (isFirefox) {
          const note = document.createElement('div');
          note.className = 'diag-indent';
          note.textContent = getMessageWithSubstitutions(
            'certGuideFirefox',
            { url },
            FIREFOX_CERT_GUIDE_FALLBACK,
          );
          statusDiv.appendChild(note);
        }
      }

      // PBI 2026-11-08-04: node-based preserve/restore instead of an
      // innerHTML string round-trip. showStatus rewrites textContent, so the
      // live nodes are kept aside and re-attached; moving nodes never
      // re-parses markup and never executes scripts.
      const renderedNodes = [...statusDiv.childNodes];
      showStatus(statusDiv, statusDiv.textContent ?? '', obsidianResult.success ? 'success' : 'error', { autoClear: false });
      statusDiv.replaceChildren(...renderedNodes);
      syncStatusToTop();
    },
    onError: () => {
      showStatus(statusDiv, getMessageOr('testError', '接続テストに失敗しました。'), 'error', { autoClear: false });
    },
  });
}

export async function handleTestAi(): Promise<void> {
  const statusDiv = document.getElementById('status') as HTMLElement | null;
  if (!statusDiv) return;
  const [testAiTop, testAiBtn] = resolveButtonPair(CONNECTION_TEST_BUTTON_PAIRS.ai);
  if (!testAiTop && !testAiBtn) return;

  // PBI 2026-11-23-03: 復号処理 (保存 + TEST_AI 送信) に入る前に
  // ロック中の案内を出す。既存設定は変更しない。
  if (await readSessionLockSafe()) {
    showStatus(statusDiv, getMessageOr('encryptionLockedApiKeys', LOCK_AI_FALLBACK), 'error', { autoClear: false });
    return;
  }

  // The re-entrancy guard lives in the shared runner plus the outer panel
  // guard: the top/bottom pair stays disabled for the whole run, and the
  // diagnostics panel runs the same loop, so the runner still absorbs that
  // cross-panel overlap.
  await runPanelAction({
    buttons: [testAiTop, testAiBtn],
    run: async () => {
      await runAiConnectionTest({
        target: statusDiv,
        run: testAiConnection,
        prepare: async () => {
          const saveResult = await saveDashboardSettings({
            formSelector: SETTINGS_FORM_SELECTOR,
            includeTiming: true,
          });
          if (!saveResult.success) {
            showSaveError(statusDiv, saveResult.error);
            return false;
          }

          refreshLocalMarkdownScheduler();
          return true;
        },
        draw: {
          // The elapsed ticker updates #statusTop directly because it changes
          // only the timer text, not the status message contract.
          elapsedMirror: document.getElementById('statusTop'),
          // Rich progress markup is not owned by showStatus, so mirror it after
          // provider changes and the initial progress frame.
          onProviderAnnounced: () => syncStatusToTop(),
          onProgressStarted: () => syncStatusToTop(),
          multiProviderSummary: (target, aiResult) => {
            const container = document.createElement('div');
            container.className = 'diag-indent';

            const header = document.createElement('strong');
            header.textContent = getMessageOr('aiResultHeader', 'AI: ');
            container.appendChild(header);

            const statusEl = document.createElement('span');
            statusEl.textContent = aiResult.success
              ? (getMessageOr('connectionSuccess', '接続成功'))
              : (getMessageOr('connectionFailed', '接続失敗'));
            statusEl.className = aiResult.success ? 'diag-success' : 'diag-error';
            container.appendChild(statusEl);
            target.appendChild(container);
          },
          singleProviderSummary: (target, aiResult) => {
            target.appendChild(createConnectionStatusElement('AI', aiResult));
          },
          onResultRendered: (target, aiResult) => {
            // PBI 2026-11-08-04: same node-based preserve/restore as above —
            // no innerHTML read/write; re-attaching live nodes cannot execute
            // scripts.
            const renderedNodes = [...target.childNodes];
            showStatus(target, target.textContent ?? '', aiResult.success ? 'success' : 'error', { autoClear: false });
            target.replaceChildren(...renderedNodes);
            syncStatusToTop();
          },
          onError: (target) => {
            showStatus(target, getMessageOr('testError', '接続テストに失敗しました。'), 'error', { autoClear: false });
          },
        },
      });
    },
    onError: () => {
      showStatus(statusDiv, getMessageOr('testError', '接続テストに失敗しました。'), 'error', { autoClear: false });
    },
  });
}

export async function handleTestLocalMarkdown(repo: SettingsReader = settingsRepository): Promise<void> {
  const statusDiv = document.getElementById('status') as HTMLElement | null;
  if (!statusDiv) return;
  const [testLocalMarkdownTop, testLocalMarkdownBottom] = resolveButtonPair(
    CONNECTION_TEST_BUTTON_PAIRS.localMarkdown,
  );
  if (!testLocalMarkdownTop && !testLocalMarkdownBottom) return;

  await runPanelAction({
    buttons: [testLocalMarkdownTop, testLocalMarkdownBottom],
    onStart: () => {
      showStatus(statusDiv, getMessageOr('testingConnection', '接続テスト中...'), 'updating', { autoClear: false });
    },
    run: async () => {
      // Save current settings first
      const saveResult = await saveDashboardSettings({
        formSelector: SETTINGS_FORM_SELECTOR,
        includeTiming: true,
      });
      if (!saveResult.success) {
        showSaveError(statusDiv, saveResult.error);
        return;
      }

      refreshLocalMarkdownScheduler();

      // Check if enabled
      const settings = await repo.getMany([StorageKeys.LOCAL_MARKDOWN_EXPORT_ENABLED, StorageKeys.LOCAL_MARKDOWN_EXPORT_PATH]);
      const localExportEnabled = settings[StorageKeys.LOCAL_MARKDOWN_EXPORT_ENABLED];
      if (!localExportEnabled) {
        showStatus(statusDiv, getMessageOr('testLocalMarkdownDisabled', 'ローカルMarkdown書き出しが無効です。まず有効にしてください。'), 'error', { autoClear: false });
        return;
      }

      // Create test content
      const now = new Date();
      // PBI 2026-09-21-12: local date (was UTC via toISOString), matching the
      // production export paths. Near midnight JST the stamped day shifts.
      const date = getLocalDateString(now.getTime());
      const time = formatShortTime(now);
      // Test content with hardcoded markdown patterns (not user input)
      const testContent = `# ${date}\n\n- ${time} [Yasumaro Test](https://example.com)\n    - This is a test entry for local Markdown export. If you can see this file, the export is working correctly!`;

      // Download test file
      const exportPath = settings[StorageKeys.LOCAL_MARKDOWN_EXPORT_PATH] ?? 'Yasumaro';
      const blob = new Blob([testContent], { type: 'text/markdown' });
      const blobUrl = URL.createObjectURL(blob);

      try {
        // PBI 27: exportPath はユーザー設定の自由文字列。filename 組み立て時に
        // sanitize し、失敗時は既定フォルダにフォールバックする。
        await chrome.downloads.download({
          url: blobUrl,
          filename: `${resolveSafeExportDir(exportPath)}/test-${date}.md`,
          saveAs: false,
          // PBI 27 上書きガード方針: テスト書き出しの再実行は冪等な再書き込み
          // が正しい動作のため明示 'overwrite'（全 4 箇所で統一）。
          conflictAction: 'overwrite'
        });

        showStatus(statusDiv, getMessageOr('testLocalMarkdownSuccess', 'ローカルMarkdown書き出しテスト: ファイルのダウンロードに成功しました'), 'success', { autoClear: false });
      } finally {
        // Revoke on settle, not on a delay: the download promise resolving means
        // Chromium already started the blob fetch, and the File API keeps a blob
        // alive for fetches in progress — revoke only blocks later fetches. A
        // timer-based revoke also leaked on every failure path.
        URL.revokeObjectURL(blobUrl);
      }
    },
    onError: () => {
      showStatus(statusDiv, getMessageOr('testLocalMarkdownError', 'ローカルMarkdown書き出しテストに失敗しました'), 'error', { autoClear: false });
    },
  });
}
