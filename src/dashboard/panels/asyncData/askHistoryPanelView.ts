/**
 * askHistoryPanelView.ts
 *
 * Ask-history region of the SQLite history panel (PBI 2026-10-23-08).
 * 履歴に聞く: a question, a target collection, and the answer with citation
 * links back to the original records. Region-scoped render entry — same
 * contract as renderSavedCollectionsRegion: the shell placeholder
 * `<div id="sqlite-ask-history">` is owned by buildPanelShellHtml, but the id
 * string itself is owned here (ASK_HISTORY_REGION_ID); the view only
 * re-exports it for the shell. The standalone panel section (PBI 2026-11-01-02)
 * passes its own region id instead. This module fills it. The region owns the gateway call via
 * createAskHistoryActions; this module also owns markup, labels and the answer paint.
 */

import { tOrKey as t } from '../../../utils/i18n.js';
import { escapeHtml } from '../../../utils/htmlEscape.js';
import { renderSafeExternalLinkHtml } from '../../../utils/safeExternalLink.js';
import { escapeCssSelector } from '../../../utils/cssUtils.js';
import { setElementHtml } from '../../../utils/htmlFragment.js';
import { errorMessage } from '../../../utils/errorUtils.js';
import { buildCollectionOptionsHtml, buildSelectHtml } from './collectionSelectBuilder.js';
import { buildStatusDivHtml, runRegionAction } from './regionAction.js';
import type { SavedCollection } from '../../../utils/storage/savedCollections.js';
import type { AskHistoryCitation } from '../../../messaging/responseCanonical.js';
import { askHistory } from '../../../messaging/askHistoryGateway.js';
import { toAskRunResult, type AskRunResult } from '../../../messaging/responseRepack.js';

export type { AskRunResult } from '../../../messaging/responseRepack.js';

/**
 * Canonical owner of the ask-history region placeholder id. Since PBI
 * 2026-11-01-04 the history shell no longer renders this region; the
 * standalone panel passes its own region id and this constant stays as the
 * region renderer's default (used by the region unit tests).
 */
export const ASK_HISTORY_REGION_ID = 'sqlite-ask-history';

/** Citation paint model: alias of the canonical wire citation (single definition). */
export type AskCitation = AskHistoryCitation;

/** Event bundle the region owns and hands to the region renderer. */
export interface AskHistoryRegionActions {
  /** Ask one question; the region owns the gateway call and timeout mapping. */
  onAsk: (question: string, collectionId: string | null) => Promise<AskRunResult>;
}

/**
 * Region-owned action bundle for ask-history (PBI 2026-10-24-05).
 * Wire-to-view repack lives in the seam module (responseRepack.ts); this
 * factory only supplies the i18n error translation. The Panel passes its
 * translateHistoryError and keeps no ask logic itself.
 */
export function createAskHistoryActions(
  translateError: (error: string) => string,
): AskHistoryRegionActions {
  async function askQuestion(question: string, collectionId: string | null): Promise<AskRunResult> {
    try {
      const result = await askHistory({ question, collectionId });
      return toAskRunResult(result, translateError);
    } catch (error) {
      // Defensive default: the gateway always resolves (timeout arrives as a
      // SendFailure), so this catch only covers unexpected throws.
      return { ok: false, error: errorMessage(error) };
    }
  }

  return {
    onAsk: (question, collectionId) => askQuestion(question, collectionId),
  };
}

function buildRegionInnerHtml(collections: Record<string, SavedCollection>): string {
  const select = buildSelectHtml(buildCollectionOptionsHtml(collections, t('askHistoryTargetAll')), {
    cssClass: 'ask-history-target',
    ariaLabel: t('askHistoryTargetLabel'),
  });
  return `<div class="ask-history-section">
    <h4 data-i18n="askHistoryLabel">${escapeHtml(t('askHistoryLabel'))}</h4>
    <p class="ask-history-help" data-i18n="askHistoryHelp">${escapeHtml(t('askHistoryHelp'))}</p>
    <div class="ask-history-input">
      ${select}
      <input type="text" class="ask-history-question"
        placeholder="${escapeHtml(t('askHistoryQuestionPlaceholder'))}"
        aria-label="${escapeHtml(t('askHistoryQuestionPlaceholder'))}" />
      <button type="button" class="secondary-btn" data-ask-action="ask">${escapeHtml(t('askHistoryAskBtn'))}</button>
    </div>
    ${buildStatusDivHtml('ask-history-status')}
    <div class="ask-history-answer" role="region" aria-live="polite"></div>
  </div>`;
}

/**
 * Region-scoped render entry for the ask-history region. The shell
 * placeholder is owned by buildPanelShellHtml (history) or by the standalone
 * panel section (PBI 2026-11-01-02, which passes its own region id); this
 * function fills it and wires the ask control. Answer/status are painted by
 * the show/hide helpers below and survive until the next wholesale re-render.
 */
export function renderAskHistoryRegion(
  container: HTMLElement,
  collections: Record<string, SavedCollection>,
  actions: AskHistoryRegionActions,
  regionId: string = ASK_HISTORY_REGION_ID,
): void {
  const region = container.querySelector(`#${escapeCssSelector(regionId)}`);
  if (!(region instanceof HTMLElement)) return;

  setElementHtml(region, buildRegionInnerHtml(collections));

  const askButton = region.querySelector<HTMLButtonElement>('[data-ask-action="ask"]');
  const questionInput = region.querySelector<HTMLInputElement>('.ask-history-question');
  const targetSelect = region.querySelector<HTMLSelectElement>('.ask-history-target');
  if (!askButton || !questionInput) return;

  askButton.addEventListener('click', () => {
    void (async () => {
      const question = questionInput.value.trim();
      if (question === '') return;
      const collectionId = targetSelect?.value ?? '';
      await runRegionAction(
        askButton,
        (message) => showAskStatus(region, message),
        { busy: t('askHistoryBusy'), failed: t('askHistoryFailed') },
        () => actions.onAsk(question, collectionId === '' ? null : collectionId),
        (result) => {
          if (result.status === 'no_evidence') {
            clearAskAnswer(region);
            showAskStatus(region, result.suggestion ?? t('askHistoryNoEvidence'));
            return;
          }
          clearAskStatus(region);
          showAskAnswer(region, result.answer ?? '', result.citations ?? []);
        },
        () => clearAskAnswer(region),
      );
    })();
  });
}

function statusEl(region: ParentNode): HTMLElement | null {
  return region.querySelector<HTMLElement>('.ask-history-status');
}

function answerEl(region: ParentNode): HTMLElement | null {
  return region.querySelector<HTMLElement>('.ask-history-answer');
}

/** Paints the busy / failure / suggestion line (縮退の理由表示). */
export function showAskStatus(region: ParentNode, message: string): void {
  const el = statusEl(region);
  if (el) el.textContent = message;
}

export function clearAskStatus(region: ParentNode): void {
  const el = statusEl(region);
  if (el) el.textContent = '';
}

/**
 * Paints the answer with its citations. Each citation links back to the
 * original record (元記録に飛べる) — the snippet is the cleansed text, shown
 * as the quote the answer was built from.
 */
export function showAskAnswer(region: ParentNode, answer: string, citations: AskHistoryCitation[]): void {
  const el = answerEl(region);
  if (!el) return;
  const links = citations
    .map(
      (c) =>
        `<div class="ask-citation-row">
          ${renderSafeExternalLinkHtml(c.url, c.title, {
            className: 'ask-citation-link',
            attributes: { 'data-entry-id': String(c.id) },
          })}
          <div class="ask-citation-snippet">${escapeHtml(c.snippet)}</div>
        </div>`,
    )
    .join('');
  setElementHtml(el, `
    <div class="ask-answer-text">${escapeHtml(answer)}</div>
    <div class="ask-citations">${links}</div>`);
}

export function clearAskAnswer(region: ParentNode): void {
  const el = answerEl(region);
  if (el) setElementHtml(el, '');
}
