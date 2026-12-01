/**
 * privacy-delete-all-data.spec.ts
 *
 * GA smoke item 9 (全削除の確認ダイアログ分岐): the deployed click path of
 * the privacy panel's Delete All Data button. The panel unit test mocks
 * showConfirmDialog and the sqlite service; this spec drives the real
 * confirm-dialog seam (utils/ui/confirmDialog) and the real SQLite clear_all
 * behind it: cancel keeps every seeded row, confirm wipes them all, shows the
 * success status and lets the panel reload itself.
 */
import { test, expect } from './fixtures/seeded-history-panel.fixture.js';
import { type DashboardSqliteClient } from './fixtures/dashboardSqliteHelpers.js';
import type { Page } from '@playwright/test';

test.use({ locale: 'en-US' });

const PRIVACY_NAV = '[data-panel="panel-privacy"]';
const SETTINGS_TOGGLE = '[data-panel="panel-general"]';
const DELETE_ALL_BTN = '#btnDeleteAllData';
const DIALOG = '.confirm-dialog-overlay';
const STATUS = '#deleteAllDataStatus';

/** Reaches the privacy panel the way a user does: the settings subgroup
 *  stays collapsed until the Initial Setup button is pressed
 *  (DashboardBootstrapper wires it hidden), so its click precedes the
 *  Privacy tab click. */
async function openPrivacyPanel(page: Page): Promise<void> {
  const toggle = page.locator(SETTINGS_TOGGLE);
  if ((await toggle.getAttribute('aria-expanded')) !== 'true') {
    await toggle.click();
  }
  await page.locator(PRIVACY_NAV).click();
}

/** 3 rows in one e2e domain: enough to prove a wipe, cheap to seed. */
function buildSeedRows() {
  return [1, 2, 3].map((i) => ({
    url: `https://privacy-delete-e2e.test/page-${i}`,
    title: `Privacy delete e2e row ${i}`,
    summary: 'e2e seed row',
    created_at: Date.UTC(2026, 11, 1, 12, 0, 0) - i * 60000,
    domain: 'privacy-delete-e2e.test',
    tags: null,
  }));
}

test.use({ panelSeedParams: { rows: buildSeedRows(), seedConsent: true } });

async function historyCount(client: DashboardSqliteClient): Promise<number> {
  const res = await client.dashboardMsg({ subtype: 'get_count' });
  const raw = (res?.data ?? res?.count ?? res?.total) as unknown;
  return Number(raw);
}

/** get_count tolerant of the post-clear self-reload and SW idle restarts. */
async function countOf(page: Page, client: DashboardSqliteClient): Promise<number> {
  try {
    return await historyCount(client);
  } catch {
    return -1; // execution context torn down (reload) or SW restart: poll retries
  }
}

test.describe('Privacy panel delete-all-data dialog @extension', () => {
  test('cancel keeps every seeded record', async ({ seededHistoryPanel }) => {
    const { page, client } = seededHistoryPanel;
    await expect.poll(() => countOf(page, client), { timeout: 15000 }).toBe(3);

    await openPrivacyPanel(page);
    await page.locator(DELETE_ALL_BTN).click();

    const dialog = page.locator(DIALOG);
    await expect(dialog).toBeVisible();
    // The dangerous variant marks the confirm button as destructive.
    await expect(dialog.locator('.confirm-dialog-danger')).toBeVisible();

    await dialog.locator('.confirm-dialog-btn-cancel').click();
    await expect(dialog).toBeHidden();
    await expect.poll(() => countOf(page, client), { timeout: 15000 }).toBe(3);
  });

  test('confirm clears every record and reports success', async ({ seededHistoryPanel }) => {
    const { page, client } = seededHistoryPanel;
    await expect.poll(() => countOf(page, client), { timeout: 15000 }).toBe(3);

    await openPrivacyPanel(page);
    await page.locator(DELETE_ALL_BTN).click();

    const dialog = page.locator(DIALOG);
    await expect(dialog).toBeVisible();
    await dialog.locator('.confirm-dialog-btn-danger').click();
    await expect(dialog).toBeHidden();

    // The success status is set after both wipes (chrome.storage.local and
    // SQLite) resolve; the panel reloads itself ~2s later. The status text
    // goes through chrome.i18n.getMessage, whose UI locale is not reliably
    // settable on macOS (--lang is ignored there), so accept both official
    // wordings instead of pinning one.
    await expect(page.locator(STATUS)).toHaveText(/All data deleted|すべてのデータを削除しました/);

    // Poll through the self-reload: the evaluate throws while the page
    // navigates, and the fresh page reports the cleared store.
    await expect.poll(() => countOf(page, client), { timeout: 30000, intervals: [500] }).toBe(0);
  });
});
