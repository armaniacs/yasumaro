/**
 * diagnosticsPanel.scopeI18n.test.ts
 * The capture-scope summary resolves every status word and target through
 * message keys, so the ja panel shows no hardcoded English.
 */
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { describe, it, expect, vi } from 'vitest';
import { CAPTURE_SCOPE } from '../../../captureFailureReasons.js';

type Messages = Record<string, { message: string }>;

function loadLocale(locale: string): Messages {
  const file = resolve(process.cwd(), 'public/_locales', locale, 'messages.json');
  return JSON.parse(readFileSync(file, 'utf-8')) as Messages;
}

const en = loadLocale('en');
const ja = loadLocale('ja');
const STATUS_KEYS = ['done', 'planned', 'excluded'].map((s) => `diagScopeStatus_${s}`);

vi.mock('../../../../utils/i18n.js', () => ({
  getMessageOr: (key: string, fallback: string) =>
    (globalThis as { __scopeLocale?: Messages }).__scopeLocale?.[key]?.message ?? fallback,
  getMessageWithSubstitutions: (_key: string, _subs: unknown, fallback: string) => fallback,
  getMessage: (key: string) => key,
}));

describe('CAPTURE_SCOPE i18n keys', () => {
  it.each(CAPTURE_SCOPE.map((row) => [row.i18nKey] as const))('%s exists in en and ja', (key) => {
    expect(en[key]?.message).toBeTruthy();
    expect(ja[key]?.message).toBeTruthy();
  });

  it('status keys exist in en and ja', () => {
    for (const key of STATUS_KEYS) {
      expect(en[key]?.message).toBeTruthy();
      expect(ja[key]?.message).toBeTruthy();
    }
  });

  it('en messages match the English fallback target', () => {
    for (const row of CAPTURE_SCOPE) {
      expect(en[row.i18nKey]?.message).toBe(row.target);
    }
  });
});

describe('summarizeScope', () => {
  it('renders ja status words and targets without ASCII status words', async () => {
    (globalThis as { __scopeLocale?: Messages }).__scopeLocale = ja;
    const { summarizeScope } = await import('../diagnosticsPanel.js');
    const text = summarizeScope();
    expect(text).toContain('対応済み (2): ');
    expect(text).toContain('対応予定 (2): ');
    expect(text).toContain('対象外 (4): ');
    expect(text).not.toMatch(/\b(done|planned|excluded)\b/);
    expect(text).toContain('認証が必要なページ');
  });
});
