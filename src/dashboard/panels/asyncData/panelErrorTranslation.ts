import { tOrKey } from '../../../utils/i18n.js';

/**
 * Shared error-text policy for the asyncData panels (PBI 2026-12-05-11).
 *
 * A raw failure string produced by `new Error(msg).toString()` always reads
 * `Error: msg` (with the space) — the sqlite history model dispatches exactly
 * that shape (`Error: ${errorMessage(err)}`) — so the spaced prefix is THE
 * marker for "already human-readable, never feed it to the i18n lookup".
 * Anything else is treated as an i18n key; tOrKey echoes unknown keys
 * verbatim, so an unknown key surfaces as itself.
 *
 * Drift note (decision recorded per the PBI): mapRegenerateError used to
 * match the space-less `'Error:'` prefix, so a space-less raw string like
 * `'Error:foo'` passed through raw. The majority form (`'Error: '`, also the
 * shape of Error#toString() and the form the existing pin covers) is kept, so
 * `'Error:foo'` now falls through to the caller's fallback instead. This
 * makes mapRegenerateError's JSDoc claim ("same contract as
 * translateHistoryError") actually true.
 */

/** The single predicate: is this a raw `Error: ` string rather than an i18n key? */
export function isRawErrorText(error: string): boolean {
  return error.startsWith('Error: ');
}

/** Panel translation: raw `Error: ` strings pass through untouched, everything else goes through tOrKey. */
export function translatePanelError(error: string): string {
  return isRawErrorText(error) ? error : tOrKey(error);
}
