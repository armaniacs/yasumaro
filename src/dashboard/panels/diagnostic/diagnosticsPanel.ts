/**
 * diagnosticsPanel — render-only panel over DiagnosticsSnapshot.
 *
 * Data collection happens exclusively inside DiagnosticsCollector.collect().
 * This file renders each section from the snapshot and wires the interactive
 * handlers owned by diagnosticsActions. It must not import getSettings or
 * chrome.storage directly.
 */

import { getMessageOr, getMessageWithSubstitutions } from '../../../utils/i18n.js';
import { formatLocaleDateTime } from '../../../utils/localeUtils.js';
import { clearElement } from '../../../utils/domClear.js';
import { makeStatRow, getSeverityLabel } from '../../diagnosticUtils.js';
import type { BuiltInAIAvailability } from '../../../background/builtInAIClient.js';
import type { BuiltInAiDiagnosticsResult } from '../../builtInAiDiagnosticsService.js';
import { formatGigabytes } from '../../../utils/browserSupport.js';
import { setElementHtml } from '../../../utils/htmlFragment.js';
import { escapeHtml } from '../../../utils/htmlEscape.js';
import { type PanelLifecycle } from '../types.js';
import { diagnosticsCollector } from './DiagnosticsCollector.js';
import type { DiagnosticsSnapshot } from './DiagnosticsCollector.js';
import { getDebugMode, setDebugMode } from './debugModeStore.js';
import { createDiagnosticActions, type DiagnosticActionElements } from './diagnosticsActions.js';
import { PROVIDER_CATALOG } from '../../../utils/storage/providerCatalogData.js';
import { registerReportBugButton } from './issueReportEntry.js';
import { ReloadGuard } from '../asyncData/reloadGuard.js';
import {
  CAPTURE_FAILURE_REASONS,
  CAPTURE_SCOPE,
  classifyCaptureFailure,
  type CaptureFailureCategory,
  type CaptureScopeStatus,
} from '../../captureFailureReasons.js';
import { RECORDED_OUTCOME_CODE } from '../../../utils/captureOutcome.js';

/**
 * Display spec (PBI 2026-12-03-08): a configured API key renders as this many
 * repeated mask glyphs followed by the "(configured)" label. The three
 * former inline copies are unified here; changing the length is a display
 * change, not a refactor, so the value stays.
 */
const MASKED_KEY_LENGTH = 8;

/** The masked API-key value: the mask glyph repeated MASKED_KEY_LENGTH times, then the configured label. */
const maskedApiKey = (configuredLabel: string): string =>
  `${'•'.repeat(MASKED_KEY_LENGTH)} ${configuredLabel}`;

/**
 * The built-in AI download button sits outside its section's stats element,
 * so both the SECTIONS table and mount() resolve it from the panel
 * container. One selector constant keeps the resolution sites from drifting.
 */
const BUILT_IN_AI_DOWNLOAD_BTN_SELECTOR = '#diagBuiltInAiDownloadBtn';

/**
 * Renders the built-in AI availability row and toggles the download button.
 * Shared by initial load and the post-download refresh so both paths stay in sync.
 */
export function renderBuiltInAiStatus(
  statsEl: HTMLElement,
  downloadBtn: HTMLButtonElement | null,
  result: BuiltInAiDiagnosticsResult
): void {
  clearElement(statsEl);

  const statusLabels: Record<BuiltInAIAvailability, string> = {
    available: getMessageOr('diagBuiltInAiAvailable', 'Available'),
    downloadable: getMessageOr('diagBuiltInAiDownloadable', 'Model download required'),
    downloading: getMessageOr('diagBuiltInAiDownloading', 'Downloading...'),
    unavailable: getMessageOr('diagBuiltInAiUnavailable', 'Unavailable'),
  };

  statsEl.appendChild(makeStatRow(
    getMessageOr('diagBuiltInAiStatus', 'Status'),
    statusLabels[result.status],
    result.status === 'unavailable'
  ));

  if (result.status === 'unavailable' && result.diskSpace) {
    const diskText = getMessageWithSubstitutions('diagBuiltInAiDiskSpaceGuidance', {
      requiredGb: formatGigabytes(result.diskSpace.requiredBytes),
      freeGb: formatGigabytes(result.diskSpace.freeBytes),
    }, `The on-device model needs about ${formatGigabytes(result.diskSpace.requiredBytes)} of free disk space (currently ${formatGigabytes(result.diskSpace.freeBytes)} free).`);
    statsEl.appendChild(makeStatRow(getMessageOr('diagBuiltInAiGuidanceLabel', 'Guidance'), diskText));
  } else if (result.status === 'unavailable' && result.guidance) {
    const guidanceText = getMessageWithSubstitutions('diagBuiltInAiFlagGuidance', { flagName: result.guidance.flagName, flagUrl: result.guidance.url }, `Enable "${result.guidance.flagName}" at ${result.guidance.url}`);
    statsEl.appendChild(makeStatRow(getMessageOr('diagBuiltInAiGuidanceLabel', 'Guidance'), guidanceText));
  } else if (result.status === 'unavailable') {
    statsEl.appendChild(makeStatRow(
      getMessageOr('diagBuiltInAiGuidanceLabel', 'Guidance'),
      getMessageOr('diagBuiltInAiUnsupportedBrowser', 'This browser does not support built-in AI.')));
  }

  if (downloadBtn) {
    downloadBtn.classList.toggle('hidden', result.status !== 'downloadable');
  }
}

/**
 * Section table (PBI 2026-09-15-06): adding a diagnostic item is one row here
 * plus its render function — query/clear/render lifecycles all run from this
 * table, replacing the hand-written querySections/clearSections switches and
 * the inline render calls in loadAndPopulate.
 */
interface DiagSection {
  selector: string;
  clear(el: HTMLElement | null, container: HTMLElement): void;
  render(el: HTMLElement | null, snap: DiagnosticsSnapshot, container: HTMLElement): void;
}

const clearChildren = (el: HTMLElement | null): void => {
  el?.replaceChildren();
};

const SECTIONS: DiagSection[] = [
  {
    selector: '#diagCaptureStats',
    clear: clearChildren,
    render: (el, snap) => renderCaptureSection(el, snap),
  },
  {
    selector: '#diagStorageStats',
    clear: clearChildren,
    render(el, snap) {
      if (!el) return;
      el.appendChild(makeStatRow(getMessageOr('diagStorageUsed', 'Storage Used'), `${snap.storage.bytesUsedKb} KB`));
      el.appendChild(makeStatRow(getMessageOr('diagSavedUrls', 'Saved URLs'), snap.storage.savedUrls));
    },
  },
  {
    selector: '#diagExtInfo',
    clear: clearChildren,
    render(el, snap) {
      if (!el) return;
      el.appendChild(makeStatRow(getMessageOr('diagVersion', 'Version'), snap.extInfo.version));
      el.appendChild(makeStatRow(getMessageOr('diagExtName', 'Extension'), snap.extInfo.name));
    },
  },
  {
    selector: '#diagObsidianSettings',
    clear: clearChildren,
    render: (el, snap) => renderObsidianSection(el, snap),
  },
  {
    selector: '#diagAiSettings',
    clear: clearChildren,
    render: (el, snap) => renderAiSection(el, snap),
  },
  {
    selector: '#diagConnectionResult',
    clear: () => undefined,
    render(el) {
      if (el) el.dataset['placeholder'] = getMessageOr('diagConnectionPlaceholder', 'Click "Test Connection" to check the Obsidian API connection.');
    },
  },
  {
    selector: '#diagSqliteStats',
    // Clear first so the sqlite "Checking..." placeholder is visible during
    // collect()'s retrying status fetch (legacy UX), not just after it.
    clear(el) {
      clearChildren(el);
      if (el) el.textContent = getMessageOr('diagSqliteChecking', 'Checking SQLite status...');
    },
    render: (el, snap) => renderSqliteSection(el, snap),
  },
  {
    selector: '#diagDeficiencyStats',
    clear: clearChildren,
    render(el, snap) {
      if (!el || !snap.sqlite) return;
      const deficiencies = snap.deficiencies;
      if (deficiencies.length === 0) {
        el.appendChild(makeStatRow(getMessageOr('diagDeficiencyNone', 'No deficiencies — all features are enabled.'), '✓'));
        return;
      }
      for (const item of deficiencies) {
        const severityLabel = getSeverityLabel(item.severity);
        const summaryText = getMessageOr(item.summaryKey, item.id);
        el.appendChild(makeStatRow(`${summaryText} [${severityLabel}]`, getMessageOr(item.recommendedActionKey, '')));
      }
    },
  },
  {
    selector: '#diagBuiltInAiStats',
    // PBI 2026-12-03-08: the download button is a sibling of this section's
    // stats element, so it resolves from the panel container like every other
    // section element — the former global document.getElementById lookups
    // reached past this panel's own DOM subtree.
    clear(el, container) {
      clearChildren(el);
      container.querySelector(BUILT_IN_AI_DOWNLOAD_BTN_SELECTOR)?.classList.add('hidden');
    },
    render(el, snap, container) {
      if (el && snap.builtInAi) {
        const downloadBtn = container.querySelector(BUILT_IN_AI_DOWNLOAD_BTN_SELECTOR) as HTMLButtonElement | null;
        renderBuiltInAiStatus(el, downloadBtn, snap.builtInAi);
      }
    },
  },
  {
    selector: '#diagCompileOptionsStats',
    clear: clearChildren,
    render(el, snap) {
      el?.classList.toggle('hidden', !snap.debugMode);
      renderCompileOptions(el, snap);
    },
  },
  {
    selector: '#diagDivergenceWarning',
    // Divergence warning: offscreen fell back while the dashboard still sees OPFS
    clear(el) {
      el?.classList.add('hidden');
    },
    render(el, snap) {
      if (el && snap.divergence.offscreenUsesFallback && snap.divergence.dashboardDetectsOpfs) {
        el.classList.remove('hidden');
      }
    },
  },
];

/**
 * PBI 2026-10-22-06 slice 2 (diag wiring): renders the last settled capture
 * outcome through the failure-reason table, so an excluded page explains
 * itself instead of failing silently. Every key below is a string literal so
 * the i18n gate sees it as used; the per-code explanation keys live in the
 * table rows and resolve once locales add them (code fallback until then).
 */
function categoryLabel(category: CaptureFailureCategory): string {
  switch (category) {
    case 'permission': return getMessageOr('diagCategory_permission', 'Permission');
    case 'csp': return getMessageOr('diagCategory_csp', 'CSP');
    case 'kind': return getMessageOr('diagCategory_kind', 'Content kind');
    case 'consent': return getMessageOr('diagCategory_consent', 'Consent');
    case 'storage': return getMessageOr('diagCategory_storage', 'Storage');
    case 'duplicate': return getMessageOr('diagCategory_duplicate', 'Duplicate');
    case 'internal': return getMessageOr('diagCategory_internal', 'Internal / unlisted');
  }
}

function scopeStatusLabel(status: CaptureScopeStatus): string {
  switch (status) {
    case 'done': return getMessageOr('diagScopeStatus_done', 'done');
    case 'planned': return getMessageOr('diagScopeStatus_planned', 'planned');
    case 'excluded': return getMessageOr('diagScopeStatus_excluded', 'excluded');
  }
}

/** Scope summary rendered from the table so doc and panel cannot drift. */
export function summarizeScope(): string {
  const byStatus = new Map<string, string[]>();
  for (const row of CAPTURE_SCOPE) {
    const list = byStatus.get(row.status) ?? [];
    list.push(getMessageOr(row.i18nKey, row.target));
    byStatus.set(row.status, list);
  }
  const parts: string[] = [];
  for (const status of ['done', 'planned', 'excluded'] as const) {
    const list = byStatus.get(status) ?? [];
    parts.push(`${scopeStatusLabel(status)} (${list.length}): ${list.join(', ')}`);
  }
  return parts.join(' | ');
}

function renderCaptureSection(el: HTMLElement | null, snap: DiagnosticsSnapshot): void {
  if (!el) return;
  const last = snap.lastCapture;
  if (!last) {
    el.appendChild(makeStatRow(
      getMessageOr('diagCaptureLast', 'Last capture'),
      getMessageOr('diagCaptureNoRecord', 'Not recorded yet'),
    ));
    el.appendChild(makeStatRow(getMessageOr('diagCaptureScope', 'Scope'), summarizeScope()));
    return;
  }
  const when = formatLocaleDateTime(last.at);
  if (last.code === RECORDED_OUTCOME_CODE) {
    el.appendChild(makeStatRow(
      getMessageOr('diagCaptureLast', 'Last capture'),
      `${getMessageOr('diagCaptureRecorded', 'Recorded')} (${when})`,
    ));
  } else {
    const classified = classifyCaptureFailure(last.code);
    const entry = CAPTURE_FAILURE_REASONS.find((row) => row.code === last.code);
    const detail = entry ? getMessageOr(entry.i18nKey, last.code) : last.code;
    el.appendChild(makeStatRow(
      getMessageOr('diagCaptureLast', 'Last capture'),
      `${detail} (${when})`,
    ));
    const knownSuffix = classified.known
      ? ''
      : ` (${getMessageOr('diagCaptureUnlisted', 'unlisted reason')})`;
    el.appendChild(makeStatRow(
      getMessageOr('diagCaptureCategory', 'Reason category'),
      `${categoryLabel(classified.category)}${knownSuffix}`,
    ));
  }
  el.appendChild(makeStatRow(getMessageOr('diagCaptureScope', 'Scope'), summarizeScope()));
}

function renderObsidianSection(el: HTMLElement | null, snap: DiagnosticsSnapshot): void {  if (!el) return;

  if (snap.settingsLoadFailed) {
    el.textContent = getMessageOr('diagLoadError', '設定の読み込みに失敗しました。');
    return;
  }

  const configuredLabel = getMessageOr('configured', '(configured)');
  const notSetLabel = getMessageOr('notSet', '(not set)');
  const o = snap.obsidian;

  el.appendChild(makeStatRow(getMessageOr('diagProtocol', 'Protocol'), o.protocol));
  el.appendChild(makeStatRow(getMessageOr('diagPort', 'Port'), o.port));
  el.appendChild(makeStatRow(getMessageOr('diagRestUrl', 'REST API URL'), `${o.protocol}://127.0.0.1:${o.port}`));
  el.appendChild(makeStatRow(getMessageOr('diagDailyPath', 'Daily Note Path'), o.dailyPath || (getMessageOr('defaultValue', '(default)'))));
  el.appendChild(makeStatRow(getMessageOr('diagDailyFilename', 'Daily Note Filename'), o.dailyFilename || (getMessageOr('defaultValue', '(default)'))));
  el.appendChild(makeStatRow(getMessageOr('diagApiKey', 'API Key'), o.apiKey ? maskedApiKey(configuredLabel) : notSetLabel, !o.apiKey));
}

/**
 * Providers that render per-provider setting rows in the AI section — those
 * with at least one configurable field. built-in-ai (modelKey '', no baseUrl/
 * apiKey) renders the header row only, matching the legacy if-chain.
 */
const KNOWN_DETAIL_PROVIDERS = new Set<string>(
  [...PROVIDER_CATALOG.entries()]
    .filter(([, e]) => Boolean(e.modelKey || e.baseUrlKey || e.apiKeyKey))
    .map(([id]) => id),
);

/**
 * The per-provider detail rows (PBI 2026-12-03-08): the three former
 * if-chain branches restated the same makeStatRow calls and differed only in
 * which rows their capability set includes. Base URL renders when the
 * provider reports one; the API Key row renders when a key is known OR the
 * provider has no Base URL field at all (the legacy gemini branch rendered
 * the key row unconditionally). Row order and values match the former
 * branches exactly.
 */
function aiProviderDetailRows(
  d: DiagnosticsSnapshot['aiProviderDetails'][number],
  labels: { configuredLabel: string; notSetLabel: string },
): HTMLElement[] {
  const rows: HTMLElement[] = [];
  if (d.baseUrl !== undefined) {
    rows.push(makeStatRow('  Base URL', d.baseUrl || labels.notSetLabel));
  }
  rows.push(makeStatRow('  Model', d.model || labels.notSetLabel));
  if (d.apiKey !== undefined || d.baseUrl === undefined) {
    rows.push(makeStatRow('  API Key', d.apiKey ? maskedApiKey(labels.configuredLabel) : labels.notSetLabel, !d.apiKey));
  }
  return rows;
}

function renderAiSection(el: HTMLElement | null, snap: DiagnosticsSnapshot): void {
  if (!el || snap.settingsLoadFailed) return;

  const configuredLabel = getMessageOr('configured', '(configured)');
  const notSetLabel = getMessageOr('notSet', '(not set)');
  const details = snap.aiProviderDetails;

  if (details.length > 1) {
    el.appendChild(makeStatRow(
      getMessageOr('diagProvider', 'Provider'),
      `${details.length} providers (priority order)`
    ));
  }

  for (let i = 0; i < details.length; i++) {
    const d = details[i];
    if (!d) continue;
    const label = d.label || d.provider;
    const priorityLabel = details.length > 1 ? `#${i + 1} ` : '';
    const modelOverride = d.model ? ` [${d.model}]` : '';

    const providerGroup = document.createElement('div');
    providerGroup.className = details.length > 1 ? 'diag-provider-group' : '';

    providerGroup.appendChild(makeStatRow(`${priorityLabel}Provider`, `${label}${modelOverride}`));

    // Unknown providers render the header row only (legacy if-chain behavior).
    if (!KNOWN_DETAIL_PROVIDERS.has(d.provider)) {
      el.appendChild(providerGroup);
      continue;
    }

    for (const row of aiProviderDetailRows(d, { configuredLabel, notSetLabel })) {
      providerGroup.appendChild(row);
    }

    el.appendChild(providerGroup);
  }
}

function renderSqliteSection(el: HTMLElement | null, snap: DiagnosticsSnapshot): void {
  if (!el) return;

  el.replaceChildren();

  const st = snap.sqlite;
  if (!st) {
    el.textContent = getMessageOr('diagSqliteCheckFailed', 'Failed to check SQLite status.');
    return;
  }

  const initializedText = st.initialized
    ? (getMessageOr('diagSqliteAvailable', 'Available'))
    : (getMessageOr('diagSqliteUnavailable', 'Unavailable'));
  el.appendChild(makeStatRow(getMessageOr('diagSqliteStatus', 'Status'), initializedText));
  el.appendChild(makeStatRow(getMessageOr('diagSqlitePath', 'Path'), st.path || '(none)'));
  const fallbackText = st.fallback
    ? (getMessageOr('diagSqliteFallbackYes', 'Yes (using fallback storage)'))
    : (getMessageOr('diagSqliteFallbackNo', 'No (native SQLite)'));
  el.appendChild(makeStatRow(getMessageOr('diagSqliteFallback', 'Fallback Mode'), fallbackText));
  el.appendChild(makeStatRow(getMessageOr('diagSqliteFts5', 'FTS5 Search'), st.fts5 ? '✓ Available' : '✗ Not available (LIKE fallback)'));

  if (st.compileOptionsSource) {
    el.appendChild(makeStatRow(getMessageOr('diagCompileOptionsSource', 'Source'), st.compileOptionsSource));
  }
  if (st.initError) {
    el.appendChild(makeStatRow('Init Error', st.initError));
  }
}

function renderCompileOptions(el: HTMLElement | null, snap: DiagnosticsSnapshot): void {
  if (!el) return;
  const options = snap.sqlite?.compileOptions;
  if (!options || !snap.debugMode) return;

  const source = snap.sqlite?.compileOptionsSource || 'unknown';
  el.appendChild(makeStatRow(getMessageOr('diagCompileOptionsSource', 'Source'), source));
  el.appendChild(makeStatRow('Total', String(options.length)));

  const ftsVfsOptions = options.filter(o => o.includes('FTS') || o.includes('VFS'));
  if (ftsVfsOptions.length > 0) {
    el.appendChild(makeStatRow(getMessageOr('diagCompileOptionsHighlight', 'FTS/VFS related'), ftsVfsOptions.join(', ')));
  }

  const allOptionsDetails = document.createElement('details');
  allOptionsDetails.className = 'advanced-details';
  setElementHtml(allOptionsDetails, `
    <summary class="advanced-details-summary">All ${options.length} options</summary>
    <div class="advanced-details-content">
      <pre class="diag-compile-options-list">${options.map(escapeHtml).join('\n')}</pre>
    </div>
  `);
  el.appendChild(allOptionsDetails);
}

export function createDiagnosticsPanel(): PanelLifecycle {
  let _container: HTMLElement | null = null;
  const guard = new ReloadGuard();

  async function loadAndPopulate(): Promise<void> {
    const container = _container;
    if (!container) return;

    const token = guard.start();
    // Clear first so the sqlite "Checking..." placeholder is visible during
    // collect()'s retrying status fetch (legacy UX), not just after it.
    for (const section of SECTIONS) {
      section.clear(container.querySelector(section.selector) as HTMLElement | null, container);
    }
    const snapshot = await diagnosticsCollector.collect();

    // A rapid re-navigate interleaves two collect() runs; only the latest
    // renders so a stale snapshot never overwrites a newer one.
    if (!guard.isCurrent(token)) return;
    for (const section of SECTIONS) {
      section.render(container.querySelector(section.selector) as HTMLElement | null, snapshot, container);
    }
  }

  return {
    id: 'panel-diagnostics',
    category: 'diagnostic',
    async mount(container) {
      _container = container;

      const diagDebugModeToggle = container.querySelector('#diagDebugModeToggle') as HTMLInputElement | null;
      const compileOptionsSection = container.querySelector('#diagCompileOptionsSection') as HTMLElement | null;

      const debugMode = await getDebugMode();
      if (diagDebugModeToggle) {
        diagDebugModeToggle.checked = debugMode;
        diagDebugModeToggle.setAttribute('aria-checked', String(debugMode));
      }
      if (compileOptionsSection) {
        compileOptionsSection.style.display = debugMode ? '' : 'none';
      }

      diagDebugModeToggle?.addEventListener('change', async () => {
        const isOn = diagDebugModeToggle.checked;
        diagDebugModeToggle.setAttribute('aria-checked', String(isOn));
        await setDebugMode(isOn);
        if (compileOptionsSection) {
          compileOptionsSection.style.display = isOn ? '' : 'none';
        }
      });

      const actionEls: DiagnosticActionElements = {
        testObsidianBtn: container.querySelector('#diagTestObsidianBtn'),
        testAiBtn: container.querySelector('#diagTestAiBtn'),
        testSqliteBtn: container.querySelector('#diagTestSqliteBtn'),
        migrateBtn: container.querySelector('#diagMigrateBtn'),
        backfillBtn: container.querySelector('#diagBackfillBtn'),
        resyncBtn: container.querySelector('#diagResyncBtn'),
        cleanupBtn: container.querySelector('#diagCleanupBtn'),
        builtInAiDownloadBtn: container.querySelector(BUILT_IN_AI_DOWNLOAD_BTN_SELECTOR),
        connectionResult: container.querySelector('#diagConnectionResult'),
        sqliteResult: container.querySelector('#diagSqliteResult'),
        migrateResult: container.querySelector('#diagMigrateResult'),
        backfillResult: container.querySelector('#diagBackfillResult'),
        resyncResult: container.querySelector('#diagResyncResult'),
        cleanupResult: container.querySelector('#diagCleanupResult'),
        builtInAiStats: container.querySelector('#diagBuiltInAiStats'),
        builtInAiDownloadResult: container.querySelector('#diagBuiltInAiDownloadResult'),
      };
      createDiagnosticActions(actionEls, {
        onBuiltInAiDownloaded: (result) => {
          const stats = container.querySelector('#diagBuiltInAiStats') as HTMLElement | null;
          const downloadBtn = container.querySelector(BUILT_IN_AI_DOWNLOAD_BTN_SELECTOR) as HTMLButtonElement | null;
          if (stats) {
            renderBuiltInAiStatus(stats, downloadBtn, result);
          }
        },
      });

      registerReportBugButton(
        container.querySelector('#diagReportBugBtn'),
      );
    },
    async load() {
      await loadAndPopulate();
    },
    destroy() {
      _container = null;
    },
  };
}
