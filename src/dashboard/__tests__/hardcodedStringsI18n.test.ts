/**
 * hardcodedStringsI18n.test.ts
 * Pins the ja and en output of strings that used to be hardcoded in code:
 * saved-collection ID pins, domain-intel period/formula, and the session
 * reminder notification. The default chrome.i18n double serves en; ja is
 * served from the real ja bundle.
 */
import { describe, it, expect, vi, beforeEach } from 'vitest';
import jaMessages from '../../../public/_locales/ja/messages.json' with { type: 'json' };
import enMessages from '../../../public/_locales/en/messages.json' with { type: 'json' };
import { describeCollectionQueryV2 } from '../panels/asyncData/savedCollectionQuery.js';
import { periodBasisLabel, shareFormulaText } from '../domainIntelAggregate.js';
import { reminderNotificationOptions } from '../../utils/sessionReminder/reminderNotify.js';

const NEW_KEYS = [
  'collectionQueryIdPins',
  'domainIntel_periodAll',
  'domainIntel_shareFormula',
  'normProposalApplyError',
  'sessionReminderTitle',
  'sessionReminderMessage',
  'sessionReminderMessageWithHost',
];

function useBundle(bundle: Record<string, { message: string }>): void {
  vi.spyOn(chrome.i18n, 'getMessage').mockImplementation(((key: string) => bundle[key]?.message ?? '') as never);
}

function useJa(): void {
  useBundle(jaMessages as Record<string, { message: string }>);
}

beforeEach(() => {
  useBundle(enMessages as Record<string, { message: string }>);
});

describe('new keys exist in both locales', () => {
  it.each(NEW_KEYS)('%s', (key) => {
    expect(key in jaMessages, `${key} missing in ja`).toBe(true);
    expect(key in enMessages, `${key} missing in en`).toBe(true);
  });
});

describe('describeCollectionQueryV2 ID pins', () => {
  const labels = { search: 'q', tag: 't', date: 'd' };
  const raw = { version: 2, op: 'and', clauses: [], ids: [1, 2, 3] };

  it('en', () => {
    expect(describeCollectionQueryV2(raw, labels)).toBe('IDs: 3');
  });

  it('ja keeps the previous wording', () => {
    useJa();
    expect(describeCollectionQueryV2(raw, labels)).toBe('ID: 3件');
  });
});

describe('domain intel basis texts', () => {
  const fmt = (ts: number) => String(ts);

  it('en', () => {
    expect(periodBasisLabel(null, null, fmt)).toBe('All time');
    expect(shareFormulaText(60, 100)).toBe(
      'Top domain share (%) = top count ÷ total × 100 = 60 ÷ 100 × 100 = 60%',
    );
  });

  it('ja keeps the previous wording', () => {
    useJa();
    expect(periodBasisLabel(null, null, fmt)).toBe('すべての期間');
    expect(shareFormulaText(60, 100)).toBe(
      '上位ドメイン割合(%) = 上位件数 ÷ 総件数 × 100 = 60 ÷ 100 × 100 = 60%',
    );
  });
});

describe('reminder notification text', () => {
  const input = { title: 'Deep page', url: 'https://example.com/a', iconUrl: 'i' };

  it('en', () => {
    const o = reminderNotificationOptions(input);
    expect(o.title).toBe('Unread page reminder');
    expect(o.message).toBe('Continue reading "Deep page" (example.com)?');
  });

  it('en without a host omits the parenthesis', () => {
    const o = reminderNotificationOptions({ ...input, url: '::bad' });
    expect(o.message).toBe('Continue reading "Deep page"?');
  });

  it('ja', () => {
    useJa();
    const o = reminderNotificationOptions(input);
    expect(o.title).toBe('未読ページのリマインダー');
    expect(o.message).toBe('「Deep page」(example.com) の続きを読みますか?');
  });
});
