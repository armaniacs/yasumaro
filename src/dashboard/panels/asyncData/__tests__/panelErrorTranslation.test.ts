import { describe, it, expect } from 'vitest';
import { isRawErrorText, translatePanelError } from '../panelErrorTranslation.js';

/**
 * Boundary pin for the shared panel error-translation predicate
 * (PBI 2026-12-05-11). The drift unification froze the spaced `'Error: '`
 * prefix as the single raw-text marker: it is the majority form, the shape of
 * `new Error(msg).toString()`, and the form the existing
 * sqliteHistoryPanelRegenerate pin covers.
 */
describe('panelErrorTranslation', () => {
  describe('isRawErrorText', () => {
    it('accepts the raw Error#toString shape (with the space)', () => {
      expect(isRawErrorText('Error: boom')).toBe(true);
    });

    it('rejects the space-less form so it goes through the i18n lookup', () => {
      expect(isRawErrorText('Error:boom')).toBe(false);
    });

    it('rejects ordinary i18n keys', () => {
      expect(isRawErrorText('historyRegenerateError')).toBe(false);
    });
  });

  describe('translatePanelError', () => {
    it('passes raw Error-prefixed strings through unchanged', () => {
      expect(translatePanelError('Error: boom')).toBe('Error: boom');
    });

    it('treats a space-less Error prefix as an i18n key (unknown key echoes itself)', () => {
      // tOrKey echoes unknown keys verbatim, so 'Error:foo' surfaces as-is;
      // the drift unification (PBI 2026-12-05-11) froze this on purpose.
      expect(translatePanelError('Error:foo')).toBe('Error:foo');
    });

    it('translates a known i18n key', () => {
      expect(translatePanelError('cancel')).toBe('Cancel');
    });

    it('passes an unknown key through untouched (tOrKey contract)', () => {
      expect(translatePanelError('totallyUnknownPanelErrorKey')).toBe('totallyUnknownPanelErrorKey');
    });
  });
});
