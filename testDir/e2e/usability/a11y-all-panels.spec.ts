/**
 * Axe scan (wcag2a, wcag2aa, wcag21aa) of every dashboard / settings panel.
 * critical and serious violations fail the test; lower impacts are attached
 * to the report so they can be listed and triaged.
 */
import { testInteraction as test, expect } from '../fixtures/dashboard.fixture.js';
import AxeBuilder from '@axe-core/playwright';

const BLOCKING_IMPACTS = ['critical', 'serious'];

// Known color-contrast violations awaiting a CSS fix. Remove an entry once
// its colors are corrected; the test fails if a listed entry stops reproducing.
const KNOWN_VIOLATIONS = new Set([
  'panel-prompt: color-contrast #activate-prompt-__preset__tagged',
  'panel-ai-summary-cleansing: color-contrast #cleansingStatsSummary',
  'panel-tag-frequency-timeline: color-contrast #tagTimelineWeekStartNote',
]);

test.describe('Dashboard all-panel accessibility @extension', () => {
  test('every sidebar panel has no critical or serious WCAG 2.1 AA violations', async ({ dashboardPage: page }) => {
    test.setTimeout(240000);
    // Settings children stay collapsed until Initial Setup is pressed.
    await page.locator('[data-panel="panel-general"]').click();

    const panelIds: string[] = await page
      .locator('#sidebar [role="tab"][data-panel]')
      .evaluateAll((els) => els.map((el) => (el as HTMLElement).dataset.panel as string));
    expect(panelIds.length).toBeGreaterThan(10);

    const blocking: string[] = [];
    const minor: string[] = [];
    const seenKnown = new Set<string>();

    for (const panelId of panelIds) {
      const tab = page.locator(`#sidebar [data-panel="${panelId}"]`);
      await tab.scrollIntoViewIfNeeded();
      await tab.click();
      const panel = page.locator(`#${panelId}`);
      await expect(panel).toBeVisible();
      // Scanning mid-fade of the panel entrance animation yields false contrast hits.
      await expect(panel).toHaveCSS('opacity', '1');

      const results = await new AxeBuilder({ page })
        .withTags(['wcag2a', 'wcag2aa', 'wcag21aa'])
        .include(`#${panelId}`)
        .analyze();

      for (const v of results.violations) {
        const key = `${panelId}: ${v.id} ${v.nodes[0]?.target.join(' ')}`;
        if (KNOWN_VIOLATIONS.has(key)) {
          seenKnown.add(key);
          continue;
        }
        const line =`${panelId}: [${v.impact}] ${v.id} (${v.nodes.length} nodes) ${v.nodes[0]?.target.join(' ')} ${v.nodes[0]?.any[0]?.message ?? ''}`;
        (BLOCKING_IMPACTS.includes(v.impact ?? '') ? blocking : minor).push(line);
      }
    }

    await test.info().attach('axe-minor-violations', {
      body: minor.join('\n') || 'none',
      contentType: 'text/plain',
    });
    expect(blocking, blocking.join('\n')).toEqual([]);
    expect([...KNOWN_VIOLATIONS].filter((k) => !seenKnown.has(k))).toEqual([]);
  });
});
