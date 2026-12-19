import { test, expect } from './fixtures/seeded-history-panel.fixture.js';
import {
  FAKE_BUILT_IN_AI_ANSWER,
  installFakeLanguageModel,
  readFakeLanguageModel,
  restoreFakeLanguageModel,
  shouldUseFakeBuiltInAi,
} from './fixtures/fakeBuiltInAi.js';
// Opt-out (PBI 2026-12-18-07): SW global LanguageModel fake and availability cache live in SW memory.
test.use({ sharedContext: false });

/**
 * Ask-history E2E (PBI 2026-10-23-08; panel split PBI 2026-11-01-04).
 *
 * BDD: 質問に引用付きで答える / 根拠がないときは作らず分からないと言う.
 * The ask region lives in the standalone ask-history panel
 * (`#ask-history-panel-region`, `?tab=ask-history`): a question, a
 * target-collection select, and the answer with citation links back to the
 * original records.
 *
 * Determinism note: the no-evidence path never calls the AI seam, so it runs
 * anywhere. The answered paths force mode 'local_only' (askHistoryHandlers.ts),
 * which routes to the on-device model in the service worker and never to an
 * HTTP provider. CI has no on-device model, so those describes install a fake
 * `globalThis.LanguageModel` in the service worker before asking
 * (`fixtures/fakeBuiltInAi.ts`). What that proves is the wiring (routing,
 * evidence prompt, answer paint, citation paint), not model quality.
 *
 * Run against a real on-device model locally with `E2E_REAL_BUILTIN_AI=1`
 * (headed Chromium with the Prompt API available); the fake is skipped then.
 *
 * Async ask search is literal: askHistoryHandlers passes the question text to
 * the search op ({kind:'search', text}), which FTS-matches it (trigram, >= 3
 * chars) or LIKE-matches it as a substring. A natural-language sentence that
 * does not occur in the seeded rows therefore returns no_evidence (the
 * no-evidence scenario below). The answered scenarios ask with a term the
 * seeded rows actually contain ('WASM'), so evidence is found and the AI path
 * is exercised.
 *
 * Conventions: condition waits via expect.poll only (no fixed sleeps, no
 * page.waitForTimeout). Seeded rows carry summary text because the `import`
 * seed subtype stores no page content — the evidence snippet quotes the
 * summary fallback, exactly like records saved without extracted content.
 */

test.use({ locale: 'en-US' });

const BASE_MS = Date.UTC(2026, 8, 1); // 2026-09-01
const USE_FAKE_BUILT_IN_AI = shouldUseFakeBuiltInAi();

function gardenRows(): Array<Record<string, unknown>> {
  return [
    {
      url: 'https://ask-e2e.test/garden-1',
      title: 'Garden journaling notes',
      summary: 'Morning light across the planter beds after the overnight rain.',
      created_at: BASE_MS,
      domain: 'ask-e2e.test',
    },
    {
      url: 'https://ask-e2e.test/garden-2',
      title: 'Compost and hedge trimming',
      summary: 'Trimmed the hedges and gathered the clippings into the compost bin.',
      created_at: BASE_MS + 1000,
      domain: 'ask-e2e.test',
    },
  ];
}

function wasmRows(): Array<Record<string, unknown>> {
  return [
    {
      url: 'https://ask-e2e.test/wasm-1',
      title: 'WASM検証の記録 1',
      summary: 'WASMモジュールの初期化手順と検証結果のまとめ。',
      created_at: BASE_MS,
      domain: 'ask-e2e.test',
    },
    {
      url: 'https://ask-e2e.test/wasm-2',
      title: 'WASM検証の記録 2',
      summary: 'WASMバウンダリテストの計測値と再現手順。',
      created_at: BASE_MS + 1000,
      domain: 'ask-e2e.test',
    },
    {
      url: 'https://ask-e2e.test/wasm-3',
      title: 'WASM検証の記録 3',
      summary: 'WASMハイブリッド統合の配線メモと注意点。',
      created_at: BASE_MS + 2000,
      domain: 'ask-e2e.test',
    },
  ];
}

test.describe('Ask history (PBI 2026-10-23-08)', () => {
  test.describe('no evidence @extension (BDD: 作らず分からないと言う)', () => {
    test.use({
      panelSeedParams: {
        rows: gardenRows(),
        rowText: 'Garden journaling notes',
        seedConsent: true,
        clearBeforeSeed: true,
      },
    });

    test('an unrelated question shows the widening suggestion and no answer', async ({
      seededHistoryPanel,
    }) => {
      test.setTimeout(120_000); // gateway budget 60s + search + panel headroom
      const { page } = seededHistoryPanel;
      await page.locator('[data-panel="panel-ask-history"]').click();
      await expect(page.locator('#panel-ask-history')).toBeVisible();
      const region = page.locator('#ask-history-panel-region');

      await region.locator('.ask-history-question').fill('量子コンピュータの仕様を教えてください');
      await region.locator('[data-ask-action="ask"]').click();

      // The handler answers no_evidence without calling the AI seam: the
      // status carries the widening suggestion (hardcoded wording, locale-
      // independent) and no answer is painted.
      await expect
        .poll(async () => ((await region.locator('.ask-history-status').textContent()) ?? '').trim(), {
          timeout: 90_000,
        })
        .toContain('検索語を短く');
      await expect(region.locator('.ask-answer-text')).toHaveCount(0);
    });
  });

  test.describe('answered with citations @interaction (BDD: 引用付きで答える)', () => {
    test.use({
      panelSeedParams: {
        rows: wasmRows(),
        rowText: 'WASM検証の記録 1',
        seedConsent: true,
        clearBeforeSeed: true,
      },
    });

    // Install before the first availability check: BuiltInAIClient caches the
    // first answer, and an 'unavailable' cached there sticks. Each test has a
    // fresh context and service worker, so afterEach restores cleanly.
    test.beforeEach(async ({ context }) => {
      if (USE_FAKE_BUILT_IN_AI) await installFakeLanguageModel(context);
    });
    test.afterEach(async ({ context }) => {
      if (USE_FAKE_BUILT_IN_AI) await restoreFakeLanguageModel(context);
    });

    test('a matching question paints the answer with links back to the records', async ({
      seededHistoryPanel,
      context,
    }) => {
      test.setTimeout(120_000);
      const { page } = seededHistoryPanel;
      await page.locator('[data-panel="panel-ask-history"]').click();
      await expect(page.locator('#panel-ask-history')).toBeVisible();
      const region = page.locator('#ask-history-panel-region');

      await region.locator('.ask-history-question').fill('WASM');
      await region.locator('[data-ask-action="ask"]').click();

      // The local model round-trip lands within the 60s gateway budget.
      await expect
        .poll(async () => ((await region.locator('.ask-answer-text').textContent()) ?? '').trim(), {
          timeout: 90_000,
        })
        .not.toBe('');
      if (USE_FAKE_BUILT_IN_AI) {
        // The painted text is the fake's, proving the local_only route reached
        // the service worker's LanguageModel and came back to the panel.
        await expect
          .poll(async () => ((await region.locator('.ask-answer-text').textContent()) ?? '').trim(), {
            timeout: 15_000,
          })
          .toBe(FAKE_BUILT_IN_AI_ANSWER);
        const record = await readFakeLanguageModel(context);
        expect(record.availabilityCalls).toBeGreaterThan(0);
        expect(record.prompts.length).toBeGreaterThan(0);
        // The prompt carries the question and the matched evidence excerpts,
        // so askEvidence's context assembly is verified too.
        const prompt = record.prompts[record.prompts.length - 1] ?? '';
        expect(prompt).toContain('WASM');
        expect(prompt).toContain('WASM検証の記録 1');
        expect(prompt).toContain('WASM検証の記録 3');
      }
      // Three matching rows → three citations, each a new-tab noopener link
      // back to its record (BDD: 元記録に飛べる).
      const links = region.locator('.ask-citation-link');
      await expect.poll(async () => links.count(), { timeout: 15_000 }).toBe(3);
      await expect(links.first()).toHaveAttribute('target', '_blank');
      await expect(links.first()).toHaveAttribute('rel', 'noopener noreferrer');
      // Rank ties among the three matching rows have no defined order; compare
      // the set rather than pinning an order the search does not guarantee.
      const hrefs = await links.evaluateAll((els) => els.map((el) => el.getAttribute('href')));
      expect([...hrefs].sort()).toEqual([
        'https://ask-e2e.test/wasm-1',
        'https://ask-e2e.test/wasm-2',
        'https://ask-e2e.test/wasm-3',
      ]);
    });
  });

  test.describe('collection target @interaction (BDD: 対象コレクションを選んだ)', () => {
    test.use({
      panelSeedParams: {
        rows: [
          {
            url: 'https://ask-e2e.test/scoped-1',
            title: '対象コレクションの記録 1',
            summary: 'スコープ対象のWASM検証メモ、その1。',
            tags: 'e2eAsk',
            created_at: BASE_MS,
            domain: 'ask-e2e.test',
          },
          {
            url: 'https://ask-e2e.test/scoped-2',
            title: '対象コレクションの記録 2',
            summary: 'スコープ対象のWASM検証メモ、その2。',
            tags: 'e2eAsk',
            created_at: BASE_MS + 1000,
            domain: 'ask-e2e.test',
          },
          {
            url: 'https://ask-e2e.test/unscoped-1',
            title: '対象外の記録',
            summary: '別タグのWASM検証メモ。対象に選ばれていない。',
            tags: 'other',
            created_at: BASE_MS + 2000,
            domain: 'ask-e2e.test',
          },
        ],
        rowText: '対象コレクションの記録 1',
        seedConsent: true,
        clearBeforeSeed: true,
        beforeSeed: async (page) => {
          await page.evaluate(async () => {
            const res = await chrome.storage.local.get('settings');
            const current = (res.settings as Record<string, unknown>) ?? {};
            await chrome.storage.local.set({
              settings: {
                ...current,
                saved_collections: {
                  'col-e2e-ask': {
                    id: 'col-e2e-ask',
                    name: 'E2E Ask collection',
                    query: { tag: 'e2eAsk' },
                    createdAt: 1,
                    updatedAt: 2,
                  },
                },
              },
            });
          });
        },
      },
    });

    test.beforeEach(async ({ context }) => {
      if (USE_FAKE_BUILT_IN_AI) await installFakeLanguageModel(context);
    });
    test.afterEach(async ({ context }) => {
      if (USE_FAKE_BUILT_IN_AI) await restoreFakeLanguageModel(context);
    });

    test('the chosen collection scopes the citations to its tagged rows', async ({
      seededHistoryPanel,
      context,
    }) => {
      test.setTimeout(120_000);
      const { page } = seededHistoryPanel;
      await page.locator('[data-panel="panel-ask-history"]').click();
      await expect(page.locator('#panel-ask-history')).toBeVisible();
      const region = page.locator('#ask-history-panel-region');

      // The saved collection is offered as a target (loaded before the ask
      // region renders, not raced by it).
      const target = region.locator('.ask-history-target');
      await expect
        .poll(async () => target.locator('option[value="col-e2e-ask"]').count(), { timeout: 15_000 })
        .toBe(1);
      await target.selectOption('col-e2e-ask');

      await region.locator('.ask-history-question').fill('WASM検証');
      await region.locator('[data-ask-action="ask"]').click();

      await expect
        .poll(async () => ((await region.locator('.ask-answer-text').textContent()) ?? '').trim(), {
          timeout: 90_000,
        })
        .not.toBe('');
      if (USE_FAKE_BUILT_IN_AI) {
        await expect
          .poll(async () => ((await region.locator('.ask-answer-text').textContent()) ?? '').trim(), {
            timeout: 15_000,
          })
          .toBe(FAKE_BUILT_IN_AI_ANSWER);
        const record = await readFakeLanguageModel(context);
        expect(record.availabilityCalls).toBeGreaterThan(0);
        const prompt = record.prompts[record.prompts.length - 1] ?? '';
        expect(prompt).toContain('WASM検証');
        expect(prompt).toContain('対象コレクションの記録 1');
        // The out-of-scope row is not part of the evidence prompt either.
        expect(prompt).not.toContain('対象外の記録');
      }
      // Only the two tagged rows survive the collection scope.
      const links = region.locator('.ask-citation-link');
      await expect.poll(async () => links.count(), { timeout: 15_000 }).toBe(2);
      const hrefs = await links.evaluateAll((els) => els.map((el) => el.getAttribute('href')));
      expect([...hrefs].sort()).toEqual([
        'https://ask-e2e.test/scoped-1',
        'https://ask-e2e.test/scoped-2',
      ]);
    });
  });

  test.describe('model unavailable @interaction (BDD: 使えないときは失敗が分かる)', () => {
    test.use({
      panelSeedParams: {
        rows: wasmRows(),
        rowText: 'WASM検証の記録 1',
        seedConsent: true,
        clearBeforeSeed: true,
      },
    });

    test.beforeEach(async ({ context }) => {
      if (USE_FAKE_BUILT_IN_AI) {
        await installFakeLanguageModel(context, { availability: 'unavailable' });
      }
    });
    test.afterEach(async ({ context }) => {
      if (USE_FAKE_BUILT_IN_AI) await restoreFakeLanguageModel(context);
    });

    test('an unavailable model shows the failure status and paints no answer', async ({
      seededHistoryPanel,
      context,
    }) => {
      test.skip(!USE_FAKE_BUILT_IN_AI, 'Real-model runs exercise the available path only');
      test.setTimeout(120_000);
      const { page } = seededHistoryPanel;
      await page.locator('[data-panel="panel-ask-history"]').click();
      await expect(page.locator('#panel-ask-history')).toBeVisible();
      const region = page.locator('#ask-history-panel-region');

      await region.locator('.ask-history-question').fill('WASM');
      await region.locator('[data-ask-action="ask"]').click();

      // Busy → failure status. The handler maps the unavailable local result
      // to its generic ask failure, so the panel shows a non-empty error line
      // rather than an answer.
      const status = region.locator('.ask-history-status');
      await expect
        .poll(
          async () => {
            const text = ((await status.textContent()) ?? '').trim();
            return text !== 'Searching records...' ? text : '';
          },
          { timeout: 90_000 },
        )
        .not.toBe('');
      await expect(region.locator('.ask-answer-text')).toHaveCount(0);
      const record = await readFakeLanguageModel(context);
      expect(record.availabilityCalls).toBeGreaterThan(0);
      expect(record.prompts).toHaveLength(0);
    });
  });
});
