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
import { isOpfsWorkerStatus } from './opfsWorkerStatus.js';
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
  {
    selector: '#diagMigrationStats',
    clear: clearChildren,
     render: (el, snap) => renderMigrationSection(el, snap),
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

/** Scope summary rendered from the table so doc and panel cannot drift. */
function summarizeScope(): string {
  const byStatus = new Map<string, string[]>();
  for (const row of CAPTURE_SCOPE) {
    const list = byStatus.get(row.status) ?? [];
    list.push(row.target);
    byStatus.set(row.status, list);
  }
  const parts: string[] = [];
  for (const status of ['done', 'planned', 'excluded'] as const) {
    const list = byStatus.get(status) ?? [];
    parts.push(`${status} (${list.length}): ${list.join(', ')}`);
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

// Legacy-path names come from the shared STATUS contract (PBI 2026-09-11-06) —
// labels only, but sourced from the SSOT instead of inlined literals.
import { LEGACY_OPFS_POOL_DIR, LEGACY_OPFS_DB_FILENAME, LEGACY_IDB_NAME } from '../../../messaging/sqliteMessages.js';

const OPFS_DB_FILE = `${LEGACY_OPFS_DB_FILENAME} (OPFS)`;
const IDB_DB_NAME = `${LEGACY_OPFS_DB_FILENAME} (IndexedDB)`;
const FALLBACK_STORAGE_NAME = 'chrome.storage.local';

function getCurrentEngineLabel(snap: DiagnosticsSnapshot): string {
  const st = snap.sqlite;
  if (!st) return getMessageOr('diagMigrationEngineUnknown', 'Unknown');
  if (st.fallback) return `${getMessageOr('diagMigrationEngineFallback', 'Fallback (chrome.storage)')} — ${FALLBACK_STORAGE_NAME}`;
  const isOpfs = isOpfsWorkerStatus(st);
  if (isOpfs) return `${getMessageOr('diagMigrationEngineOpfs', 'OPFS')} (${getMessageOr('diagMigrationRecommended', 'recommended')}) — ${OPFS_DB_FILE}`;
  if (st.compileOptionsSource === 'idb') return `${getMessageOr('diagMigrationEngineIdb', 'IndexedDB')} — ${IDB_DB_NAME}`;
  return getMessageOr('diagMigrationEngineUnknown', 'Unknown');
}

/**
 * Conditional hints only, keyed so the renderer can map each to its own DOM
 * element without re-deriving conditions. The two static explanatory notes
 * (the sandbox-path note and the IDB fallback note) are deliberately NOT
 * hints: they describe the browser sandbox, not migration state, so they
 * render unconditionally in renderMigrationSection — they used to sit in
 * every hints array, which made the renderer's checks always-true dead
 * conditions (PBI 2026-12-03-08 removed them from here and from the checks).
 */
export type MigrationHintKind = 'opfsCheckingStale' | 'legacyStillPresent';

/**
 * Display bucket for the migration status — the precedence
 * (done > notApplicable > checking > pending) is resolved exactly once here
 * in deriveMigrationStatus; the renderer only maps this to a label and never
 * re-derives the precedence.
 *
 * IDB never takes 'checking': OPFS can detect "the migration routine has not
 * run yet" via LAST_ATTEMPTED_AT / RECORD_COUNT, but the IDB side has no
 * corresponding measured fields (see sqliteStatus.ts extras).
 */
export type MigrationDisplayState = 'done' | 'notApplicable' | 'checking' | 'pending';

export interface MigrationOpfsStatus {
  done: boolean;
  notApplicable: boolean;
  checking: boolean;
  warn: boolean;
  displayState: MigrationDisplayState;
  /**
   * Migration routine finished but the live probe still detects the legacy file.
   * Possible failed/skipped legacy cleanup causing double disk usage. Independent of done.
   */
  legacyStillPresent: boolean;
  legacyPath: string | null | undefined;
  lastAttemptedAt: string | null | undefined;
  completedAt: string | null | undefined;
  recordCount: number | null | undefined;
}

export interface MigrationIdbStatus {
  done: boolean;
  notApplicable: boolean;
  warn: boolean;
  /** IDB never takes 'checking' (see MigrationDisplayState). */
  displayState: Exclude<MigrationDisplayState, 'checking'>;
  /**
   * Migration routine finished but the live probe still detects the legacy DB.
   * Possible failed/skipped legacy cleanup causing double disk usage. Independent of done.
   */
  legacyStillPresent: boolean;
  legacyName: string | null | undefined;
}

export interface MigrationStatus {
  overall: {
    allDone: boolean;
    checking: boolean;
    warn: boolean;
  };
  opfs: MigrationOpfsStatus;
  idb: MigrationIdbStatus;
  hints: MigrationHintKind[];
}

/**
 * Pure domain judgment for the legacy-DB migration status — no DOM, no i18n.
 * Kept separate from renderMigrationSection so the branching below (done vs.
 * not-applicable vs. checking vs. pending/warn) is unit-testable without jsdom.
 */
export function deriveMigrationStatus(sqlite: DiagnosticsSnapshot['sqlite']): MigrationStatus {
  const opfsDone = sqlite?.opfsMigrationV2Done ?? false;
  const idbDone = sqlite?.idbMigrationV2Done ?? false;

  // The live existence check (opfsLegacyDbPath / idbLegacyDbName) is the
  // ground truth for "is there anything to migrate at all" — it is queried
  // fresh on every diagnostics load, unlike the Done flags below which only
  // update once the migration routine actually runs. When the legacy source
  // is confirmed absent, "not done" cannot mean "failed"; it can only mean
  // "the flag hasn't caught up yet" or "nothing was ever there to migrate" —
  // either way, not a warning-worthy state.
  const opfsLegacyPath = sqlite?.opfsLegacyDbPath;
  const idbLegacyName = sqlite?.idbLegacyDbName;
  const opfsNotApplicable = !opfsDone && opfsLegacyPath === null;
  const idbNotApplicable = !idbDone && idbLegacyName === null;
  const opfsLegacyStillPresent = opfsDone && opfsLegacyPath != null;
  const idbLegacyStillPresent = idbDone && idbLegacyName != null;
  const allDone = (opfsDone || opfsNotApplicable) && (idbDone || idbNotApplicable);

  // OPFS side additionally sets LAST_ATTEMPTED_AT before the migration runs
  // and RECORD_COUNT after it finishes; their absence — with a legacy DB that
  // DOES exist — means the migration routine hasn't executed yet (offscreen
  // not initialized), distinct from "ran but not done" (a real failure state).
  const opfsAttempted = sqlite?.opfsMigrationV2LastAttemptedAt != null
    || sqlite?.opfsMigrationV2CompletedAt != null
    || sqlite?.opfsMigrationV2RecordCount != null;
  const opfsChecking = !opfsDone && !opfsNotApplicable && !opfsAttempted;
  const opfsWarn = !opfsDone && !opfsNotApplicable && !opfsChecking;
  const idbWarn = !idbDone && !idbNotApplicable;

  // Only genuinely conditional hints live here now; the two static
  // explanatory notes render unconditionally in renderMigrationSection.
  const hints: MigrationHintKind[] = [];
  if (opfsChecking) {
    hints.push('opfsCheckingStale');
  }
  if (opfsLegacyStillPresent || idbLegacyStillPresent) {
    hints.push('legacyStillPresent');
  }

  // Same precedence the renderer used to re-derive from the individual bools
  // (done > notApplicable > checking > pending) — kept identical so the panel
  // renders byte-for-byte the same output.
  const opfsDisplayState: MigrationDisplayState = opfsDone
    ? 'done'
    : opfsNotApplicable
      ? 'notApplicable'
      : opfsChecking
        ? 'checking'
        : 'pending';
  const idbDisplayState: Exclude<MigrationDisplayState, 'checking'> = idbDone
    ? 'done'
    : idbNotApplicable
      ? 'notApplicable'
      : 'pending';

  return {
    overall: {
      allDone,
      checking: opfsChecking,
      warn: !allDone && !opfsChecking,
    },
    opfs: {
      done: opfsDone,
      notApplicable: opfsNotApplicable,
      checking: opfsChecking,
      warn: opfsWarn,
      displayState: opfsDisplayState,
      legacyStillPresent: opfsLegacyStillPresent,
      legacyPath: opfsLegacyPath,
      lastAttemptedAt: sqlite?.opfsMigrationV2LastAttemptedAt,
      completedAt: sqlite?.opfsMigrationV2CompletedAt,
      recordCount: sqlite?.opfsMigrationV2RecordCount,
    },
    idb: {
      done: idbDone,
      notApplicable: idbNotApplicable,
      warn: idbWarn,
      displayState: idbDisplayState,
      legacyStillPresent: idbLegacyStillPresent,
      legacyName: idbLegacyName,
    },
    hints,
  };
}

/** A `p.help-text` explanatory note below the stat rows (textContent only, no innerHTML). */
function appendHelpNote(el: HTMLElement, message: string): void {
  const note = document.createElement('p');
  note.className = 'help-text';
  note.textContent = message;
  el.appendChild(note);
}

function renderMigrationSection(el: HTMLElement | null, snap: DiagnosticsSnapshot): void {
  if (!el) return;

  if (!snap.sqlite) {
    el.textContent = getMessageOr('diagSqliteCheckFailed', 'Failed to check migration status.');
    return;
  }

  el.appendChild(makeStatRow(getMessageOr('diagMigrationCurrentEngine', 'Current engine'), getCurrentEngineLabel(snap)));
  el.appendChild(makeStatRow(getMessageOr('diagMigrationRecordCount', 'Saved record count'), snap.storage.savedUrls));
  el.appendChild(makeStatRow(getMessageOr('diagMigrationStorageUsed', 'Storage used (whole extension)'), `${snap.storage.bytesUsedKb} KB`));

  const status = deriveMigrationStatus(snap.sqlite);
  const { overall, opfs, idb } = status;

  const doneSuffix = getMessageOr('diagMigrationDoneSuffix', 'Done');
  const pendingSuffix = getMessageOr('diagMigrationPendingSuffix', 'Pending');
  const checkingSuffix = getMessageOr('diagMigrationCheckingSuffix', 'Checking...');
  const notApplicableSuffix = getMessageOr('diagMigrationNotApplicableSuffix', 'Not applicable (no legacy data)');

  const overallLabel = getMessageOr('diagMigrationOverall', 'Legacy DB Migration');
  const overallValue = overall.allDone
    ? (getMessageOr('diagMigrationCompleted', 'Completed'))
    : overall.checking
      ? checkingSuffix
      : (getMessageOr('diagMigrationNotCompleted', 'Not completed (includes fresh installs)'));
  el.appendChild(makeStatRow(overallLabel, overallValue, overall.warn));

  const opfsLabel = `${getMessageOr('diagMigrationOpfsPath', 'OPFS path')} (${LEGACY_OPFS_POOL_DIR}/${LEGACY_OPFS_DB_FILENAME})`;
  const idbLabel = `${getMessageOr('diagMigrationIdbPath', 'IDB path')} (${LEGACY_IDB_NAME})`;
  const suffixByState: Record<MigrationDisplayState, string> = {
    done: doneSuffix,
    notApplicable: notApplicableSuffix,
    checking: checkingSuffix,
    pending: pendingSuffix,
  };
  const opfsValue = suffixByState[opfs.displayState];
  const idbValue = suffixByState[idb.displayState];
  el.appendChild(makeStatRow(opfsLabel, opfsValue, opfs.warn));
  el.appendChild(makeStatRow(idbLabel, idbValue, idb.warn));

  // Live existence check of the pre-migration source, not just the done flags —
  // this is what actually answers "where is the old database and is it still there?"
  el.appendChild(makeStatRow(
    getMessageOr('diagMigrationOpfsLegacyFound', 'OPFS legacy DB detected'),
    opfs.legacyPath
      ? `${getMessageOr('diagMigrationYes', 'Yes')} — origin-private:/${opfs.legacyPath}`
      : (getMessageOr('diagMigrationNo', 'No (nothing to migrate)'))
  ));
  el.appendChild(makeStatRow(
    getMessageOr('diagMigrationIdbLegacyFound', 'IDB legacy DB detected'),
    idb.legacyName
      ? `${getMessageOr('diagMigrationYes', 'Yes')} — indexeddb://${location.origin}/${idb.legacyName}`
      : (getMessageOr('diagMigrationNo', 'No (nothing to migrate)'))
  ));

  // The two static explanatory notes render unconditionally: they describe
  // the browser sandbox, not the migration state, so they are not
  // state-derived hints (PBI 2026-12-03-08 removed the always-true
  // status.hints.includes checks; the notes' DOM output is pinned by
  // diagnosticsPanel.migration.test.ts).
  appendHelpNote(
    el,
    getMessageOr('diagMigrationNoAbsolutePath', 'Neither OPFS nor IndexedDB exposes an OS-level absolute file path via any Web API — this is a browser sandbox restriction, not a limitation of this extension.'),
  );
  appendHelpNote(
    el,
    getMessageOr('diagMigrationIdbExplanation', 'The IndexedDB path is a fallback used when OPFS is unavailable.'),
  );

  // Surface the raw fields already collected but previously unused, so a
  // "pending" status is never a dead end — the reader can see when the last
  // attempt ran and how many records it actually migrated.
  if (opfs.lastAttemptedAt) {
    el.appendChild(makeStatRow(
      getMessageOr('diagMigrationOpfsLastAttempted', 'OPFS last attempted'),
      opfs.lastAttemptedAt
    ));
  }
  if (opfs.completedAt) {
    el.appendChild(makeStatRow(
      getMessageOr('diagMigrationOpfsCompletedAt', 'OPFS completed at'),
      opfs.completedAt
    ));
  }
  if (opfs.recordCount != null) {
    el.appendChild(makeStatRow(
      getMessageOr('diagMigrationOpfsRecordCount', 'OPFS records migrated'),
      String(opfs.recordCount)
    ));
  }

  // Data is clearly present (records/storage above are non-zero) yet the
  // migration routine has never recorded an attempt — most likely explanation
  // given the architecture: the OPFS Worker's chrome.storage.local write
  // silently no-ops if the Worker context lacks extension API access.
  if (status.hints.includes('opfsCheckingStale') && Number(snap.storage.savedUrls) > 0) {
    appendHelpNote(
      el,
      getMessageOr('diagMigrationCheckingStaleHint', 'If this stays "Checking..." even though data is already saved, the migration routine inside the OPFS Worker may not be able to write its status flag (chrome.storage.local can be inaccessible from a dedicated Worker context). This does not affect your saved data — reloading the extension may help; otherwise it can be treated as informational.'),
    );
  }

  if (status.hints.includes('legacyStillPresent')) {
    appendHelpNote(
      el,
      getMessageOr('diagMigrationLegacyStillPresent', 'Migration is marked complete, but the legacy database file is still present. It is safe to keep, but it consumes storage — reloading the extension may trigger cleanup.'),
    );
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
