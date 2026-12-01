/**
 * dashboard.ts
 * ダッシュボードページのグローバル初期化
 *
 * The settings-panel behaviour that used to live here moved to
 * generalSettings/ and localMarkdownExport.ts (PBI 2026-08-09-24); what
 * remains is page-level initialization: deep links (?tab= / ?section=) and
 * the export buttons that sit outside any panel. <html lang/dir> is owned by
 * src/utils/i18n-dom.ts's setHtmlLangAndDir(), called from the entrypoint
 * bootstrap, so it is deliberately not set from here.
 *
 * This module is imported by src/dashboard/main.ts, which owns the single
 * bootstrap. It must not import panel implementations from panels/ — the
 * panel registry is not built until main.ts constructs it. The one exception
 * is panels/panelCatalog.ts: pure metadata with zero imports, so resolving
 * deep links from it cannot pull any panel (or the registry) in.
 */

import { toMarkdownTemplateEntryData } from './markdownExport.js';
// Re-exported for existing importers (notably the dashboard tests), which
// referenced this helper from dashboard.ts before it moved to markdownExport.ts.
export { toMarkdownTemplateEntryData };
import {
  handleExportLocalMarkdown,
  handleHistoryExportLocalMarkdown,
} from './localMarkdownExport.js';
import { initTrancoConsentPanel } from './trancoConsent.js';
import {
  DEFAULT_PANEL_ID,
  resolvePanelIdForSection,
  resolvePanelIdForTab,
} from './panels/panelCatalog.js';
import { initIssueReportEntry } from './panels/diagnostic/issueReportEntry.js';
import { initOnboardingBanner } from './onboardingBanner.js';
import { logInfo, logError } from '../utils/logger/api.js';
import { ErrorCode } from '../utils/logger/types.js';
import { errorMessage } from '../utils/errorUtils.js';

/**
 * Which panel the page should open on, from ?tab= / ?section=.
 *
 * Returned rather than navigated to: main.ts hands this to
 * DashboardBootstrapper.start(), so the deep link and the default go through
 * the same single navigation instead of one overwriting the other.
 */
export function resolveInitialPanelId(search: string = window.location.search): string {
  const urlParams = new URLSearchParams(search);

  // ?tab= wins over ?section= (legacy precedence, pinned by deepLink.test.ts).
  // Both resolutions derive from panelCatalog.ts — no hand-written map here.
  return resolvePanelIdForTab(urlParams.get('tab'))
    ?? resolvePanelIdForSection(urlParams.get('section'))
    ?? DEFAULT_PANEL_ID;
}

/**
 * Scroll to / expand the part of the general panel named by ?section=.
 *
 * Separate from resolveInitialPanelId because it must run after the panel has
 * mounted — the elements it reaches for do not exist before then.
 */
export function applySectionDeepLink(search: string = window.location.search): void {
  const section = new URLSearchParams(search).get('section');

  // Which sections are known comes from the catalog; only sections that
  // resolve to the general panel carry an in-panel anchor. Unknown sections
  // (and ?section=general, which has no anchor) stay a no-op as before.
  if (resolvePanelIdForSection(section) !== DEFAULT_PANEL_ID) return;

  if (section === 'obsidian') {
    const details = document.getElementById('obsidianSettingsDetails') as HTMLDetailsElement | null;
    if (details) {
      details.open = true;
      details.scrollIntoView({ behavior: 'smooth', block: 'start' });
    }
  } else if (section === 'ai-provider') {
    document.getElementById('aiProviderSection')?.scrollIntoView({ behavior: 'smooth', block: 'start' });
  }
}

/** Page-level wiring that does not depend on any panel being mounted. */
export async function initDashboard(): Promise<void> {
  void logInfo('[Dashboard] Starting initialization...', {}, 'dashboard');

  document.getElementById('historyExportAllMarkdownBtn')?.addEventListener('click', handleHistoryExportLocalMarkdown);
  document.getElementById('exportLocalMarkdownBtn')?.addEventListener('click', handleExportLocalMarkdown);

  // Sidebar + panel "Report a Bug" entry points — the shared controller and
  // the queued-button flush live in panels/diagnostic/issueReportEntry.ts.
  // Wire it BEFORE the first await: the entry points are static HTML, and a
  // click arriving while the Tranco storage round trip below is pending would
  // silently land on an unwired button (observed as the E2E flake where the
  // hung-availability scenario never opened the preview modal — PR #227
  // usability job). main.ts wires page-level buttons before navigation for
  // the same reason.
  initIssueReportEntry();

  try { await initTrancoConsentPanel(); } catch (e) { void logError('[Dashboard] initTrancoConsentPanel error', { error: errorMessage(e) }, ErrorCode.INTERNAL_ERROR, 'dashboard'); }

  // PBI 2026-10-22-02: first-launch onboarding banner (3 choices, dismissed
  // once). Page-level wiring that targets only static HTML.
  try { await initOnboardingBanner(); } catch (e) { void logError('[Dashboard] initOnboardingBanner error', { error: errorMessage(e) }, ErrorCode.INTERNAL_ERROR, 'dashboard'); }

  void logInfo('[Dashboard] Initialization complete', {}, 'dashboard');
}
