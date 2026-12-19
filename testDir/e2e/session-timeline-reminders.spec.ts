/**
 * session-timeline-reminders.spec.ts
 *
 * PBI 2026-10-22-04 ― headless E2E for the closable slice: unread rows
 * (scroll_ratio < 0.9) flow through the real history panel pipeline, and
 * the reminder-state storage seam (chrome.storage.local namespaced key)
 * round-trips in the real extension context.
 *
 * The trail-grouping通し lives in the second describe: the trail columns are
 * seeded through REAL navigation (the nav-trail consent route), because only
 * a real visit proves the tab's previous URL lands in nav_source_url.
 * The notification half is two-stage by contract: the candidate rule only
 * fires for rows created BEFORE today's local start (docs 契約:
 * 前日までに読みかけたページを翌日に通知する — pickReminderCandidateRows
 * day gate, pinned by sessionReminderCandidates.test.ts), so a same-day
 * visit can never notify. After the real-navigation steps prove the trail
 * lands, the spec seeds the SAME trail backdated to yesterday through the
 * `import` subtype (which preserves nav_source_url / search_query —
 * maintenanceBatchHandler.ts) and fires the alarm at that row.
 */
import { test, expect } from './fixtures/seeded-history-panel.fixture.js';
import type { BrowserContext, Page } from '@playwright/test';
import { seedPrivacyConsent } from './fixtures/privacyConsentSeed.js';
import { createDashboardSqliteClient, openOptionsPage, seedRows } from './fixtures/dashboardSqliteHelpers.js';
import {
  enableE2EProbe,
  readE2EProbeState,
  waitForE2EProbeInit,
} from './fixtures/e2eProbe.js';
// Opt-out (PBI 2026-12-18-07): extension-heavy real-time spec; pending session timers must not leak across tests.
test.use({ sharedContext: false });

/** Module-owned key (SSOT: src/utils/sessionReminder/reminderStore.ts). */
const REMINDER_STORAGE_KEY = 'session_reminder_state_v1';

test.use({ locale: 'en-US' });

/** 6 unread rows (scroll_ratio 0.1-0.6, all below UNREAD_SCROLL_RATIO 0.9). */
function buildUnreadRows() {
  const rows: Array<Record<string, unknown>> = [];
  const base = Date.UTC(2026, 9, 20, 12, 0, 0);
  for (let i = 0; i < 6; i++) {
    rows.push({
      url: `https://reminder-e2e.test/page-${i + 1}`,
      title: `Reminder e2e unread row ${i + 1}`,
      summary: 'e2e seed row',
      created_at: base - i * 3_600_000,
      domain: 'reminder-e2e.test',
      scroll_ratio: 0.1 + i * 0.1,
    });
  }
  return rows;
}

test.use({ panelSeedParams: { rows: buildUnreadRows(), rowText: 'Reminder e2e unread row 1' } });

test.describe('Session timeline reminders @extension', () => {
  test('unread rows flow through the history panel pipeline', async ({ seededHistoryPanel }) => {
    const { page } = seededHistoryPanel;
    await expect(page.locator('#sqlite-entry-list .sqlite-entry').first()).toBeVisible({
      timeout: 15_000,
    });
    await expect
      .poll(async () => page.locator('#sqlite-entry-list .sqlite-entry').count(), {
        timeout: 15_000,
      })
      .toBeGreaterThanOrEqual(3);
  });

  test('reminder state key round-trips through real chrome.storage.local', async ({
    seededHistoryPanel,
  }) => {
    const { page } = seededHistoryPanel;
    const roundTripped = await page.evaluate(async (key: string) => {
      await chrome.storage.local.remove(key);
      const before = await chrome.storage.local.get(key);
      const dismissed = {
        lastFiredDay: null as string | null,
        records: { '42': { kind: 'dismissed', day: '2026-10-24' } },
      };
      await chrome.storage.local.set({ [key]: dismissed });
      const after = await chrome.storage.local.get(key);
      return { before, after };
    }, REMINDER_STORAGE_KEY);
    expect(roundTripped.before[REMINDER_STORAGE_KEY]).toBeUndefined();
    const stored = roundTripped.after[REMINDER_STORAGE_KEY] as {
      lastFiredDay: string | null;
      records: Record<string, { kind: string; day: string }>;
    };
    expect(stored.lastFiredDay).toBeNull();
    expect(stored.records['42']).toEqual({ kind: 'dismissed', day: '2026-10-24' });
  });
});

/**
 * The through-run (PBI 2026-10-22-04 O5): real navigation → trail columns →
 * unread candidate → notification. Two of the chain's links are documented
 * here instead of being driven:
 *
 * - ALARM PATH (O5 方針の要確認事項の判断): compositionManifest's alarmRegistry
 *   install only ARMS the standing hourly alarm — SessionReminderAlarms.start()
 *   clears + re-arms `session_reminder_daily` with periodInMinutes 60, so
 *   checkToday does NOT run at Service Worker startup. The spec therefore
 *   fires the alarm manually by name: the registry's chrome.alarms.onAlarm
 *   listener routes the firing to checkToday (the same dispatch path a real
 *   hourly tick takes). Calling checkToday directly from evaluate is not an
 *   option: SW module exports are not reachable from page.evaluate.
 *
 * - CLICK PATH (click→URL open, and therefore click→再訪): NOT programmatically
 *   triggerable from E2E. chrome.notifications has no click-dispatch API, and
 *   the handler module (sessionReminderClick.ts) is not reachable from
 *   evaluate. The open path is pinned by the unit tests instead
 *   (sessionReminderClick.test.ts: strict id parse → record re-read → openTab,
 *   私物/non-http(s) refusal, the Daily Note append failure that keeps the
 *   notification, and the dismiss/discard buttons persisting before the
 *   clear). The real notification click display stays owner-manual.
 *   test.fixme/skip は足さない (契約).
 */
test.describe('Session reminder through-run @extension', () => {
  /** The test-pages server serves long-page.html at `/`; the query string makes the two visits distinct URLs (same-day duplicate gate). */
  const SOURCE_URL = 'http://localhost:8080/?e2e=source';
  const TARGET_URL = 'http://localhost:8080/?e2e=target';
  /**
   * Yesterday's row for the notification half: a distinct URL (UNIQUE(url,
   * created_at) would allow reusing TARGET_URL, but a separate URL keeps the
   * seeded row distinguishable from the real-navigation rows). The trail
   * value is the REAL source URL the navigation steps just proved lands.
   */
  const YESTERDAY_URL = 'http://localhost:8080/?e2e=yesterday';
  /** Module-owned key (SSOT: src/utils/sessionReminder/reminderStore.ts). */
  const REMINDER_STORAGE_KEY = 'session_reminder_state_v1';
  /** Module-owned alarm name (SSOT: src/background/scheduling/sessionReminderAlarms.ts). */
  const REMINDER_ALARM_NAME = 'session_reminder_daily';
  /** Module-owned notification prefix (SSOT: src/utils/sessionReminder/reminderNotify.ts). */
  const REMINDER_NOTIFICATION_PREFIX = 'session-reminder-';

  /**
   * One real visit: scroll to 70% of the scrollable range and wait for the
   * valid-visit report (condition waits only, no fixed sleep). 70% of the
   * range (not of the document height) keeps the visit readable-but-unread:
   * the candidate rule needs scroll_ratio < 0.9, and scrolling 70% of the
   * document height on a 300vh page clamps to the bottom (ratio 1 = read).
   */
  async function visitAndReport(context: BrowserContext, page: Page): Promise<void> {
    await page.evaluate(() => {
      window.scrollTo(0, (document.documentElement.scrollHeight - window.innerHeight) * 0.7);
    });
    await expect(async () => {
      const state = await readE2EProbeState(context);
      expect(state).not.toBeNull();
      expect(state!.isValidVisitReported).toBe(true);
    }).toPass({ timeout: 20_000, intervals: [500] });
  }

  /**
   * Best-effort post-mortem snapshot for the notification step's catch path.
   * Every read can throw (the page may be closing, the SW may be dead), so
   * callers must catch and fall back to a partial snapshot — never let this
   * mask the original assertion error.
   */
  async function collectReminderPostmortem(optionsPage: Page): Promise<Record<string, unknown>> {
    const snapshot = await optionsPage.evaluate(
      async (args: { key: string; alarm: string }) => {
        const d = new Date();
        d.setHours(0, 0, 0, 0);
        const all = (await chrome.notifications.getAll()) as unknown as Record<string, unknown>;
        const state = await chrome.storage.local.get(args.key);
        const alarm = await chrome.alarms.get(args.alarm);
        const stored = await chrome.storage.local.get('sanitization_logs');
        const logs = ((stored as Record<string, unknown>).sanitization_logs ?? []) as Array<{
          message: string;
          timestamp: number;
        }>;
        return {
          notificationIds: Object.keys(all),
          reminderState: (state as Record<string, unknown>)[args.key] ?? null,
          alarm: alarm ?? null,
          timezoneOffsetMinutes: new Date().getTimezoneOffset(),
          localTodayStart: d.getTime(),
          reminderLogs: logs
            .filter((log) => /reminder/i.test(log.message))
            .slice(-10)
            .map((log) => ({ message: log.message, timestamp: log.timestamp })),
        };
      },
      { key: REMINDER_STORAGE_KEY, alarm: REMINDER_ALARM_NAME },
    );
    const client = createDashboardSqliteClient(optionsPage);
    const res = await client.dashboardMsg({
      subtype: 'query',
      domain: 'localhost',
      limit: 100,
    } as never);
    const rows = (res?.rows ?? []) as Array<Record<string, unknown>>;
    const target = rows.find((row) => String(row['url']) === TARGET_URL);
    return {
      ...snapshot,
      targetRow: target
        ? {
            id: target['id'],
            created_at: target['created_at'],
            scroll_ratio: target['scroll_ratio'],
            nav_source_url: target['nav_source_url'],
            search_query: target['search_query'],
            masked_count: target['masked_count'],
          }
        : null,
    };
  }

  test('trail from real navigation lands the unread candidate and the notification', async ({
    context,
    extensionId,
  }) => {
    await test.step('Grant privacy + nav-trail consent and enable the E2E probe', async () => {
      // The nav-trail consent rides the same local seed: {enabled, consentedAt}
      // is the active shape (src/utils/storage/navTrailConsent.ts), and
      // localhost is allowed by the default blacklist filter.
      await seedPrivacyConsent(context, {
        nav_trail_consent: { enabled: true, consentedAt: Date.now() },
      });
      await enableE2EProbe(context);
    });

    await test.step('When: the source page and then the target page are visited in the same tab', async () => {
      const page = await context.newPage();
      await page.goto(SOURCE_URL);
      await waitForE2EProbeInit(context);
      await visitAndReport(context, page);
      // The source's valid visit is what stores the tab's previous URL in the
      // trail map; the target's valid visit is what reads it (NN18: the trail
      // map is no longer supplied from tabs.onUpdated changeInfo.url).
      await page.goto(TARGET_URL);
      await waitForE2EProbeInit(context);
      await visitAndReport(context, page);
    });

    await test.step('Then: the target record carries the real navigation trail', async () => {
      const optionsPage = await openOptionsPage(context, extensionId);
      try {
        const client = createDashboardSqliteClient(optionsPage);
        await expect(async () => {
          const res = await client.dashboardMsg({
            subtype: 'query',
            domain: 'localhost',
            limit: 100,
          } as never);
          const rows = (res?.rows ?? []) as Array<Record<string, unknown>>;
          const target = rows.find((row) => String(row['url']) === TARGET_URL);
          expect(target, `stored rows: ${JSON.stringify(rows.map((r) => r['url']))}`).toBeDefined();
          // The trail column real navigation lands: the tab's previous
          // URL at the moment of the target's valid visit. (The Seed step
          // below reuses this proven value backdated to yesterday.)
          expect(String(target!['nav_source_url'] ?? '')).toBe(SOURCE_URL);
          // The candidate rules hold on the same row (non-private + unread),
          // so the reminder provider can pick it. A NULL ratio is not a
          // candidate (fail-closed): the metrics wire must be in the build.
          // masked_count is not in this query's projection - the private
          // exclusion (masked_count > 0) is pinned by the candidate provider's
          // fail-closed unit tests and the panel's isPlaybackExcluded tests.
          expect(target!['scroll_ratio'], `target row: ${JSON.stringify(target)}`).not.toBeNull();
          expect(Number(target!['scroll_ratio'])).toBeLessThan(0.9);
        }).toPass({ timeout: 15_000, intervals: [500] });
      } finally {
        await optionsPage.close();
      }
    });

    await test.step('And: the playback panel opens through its sidebar button (O1 wiring)', async () => {
      const optionsPage = await openOptionsPage(context, extensionId);
      try {
        await optionsPage.locator('button[data-panel="panel-session-timeline"]').click();
        await expect(optionsPage.locator('#panel-session-timeline')).toBeVisible({ timeout: 10_000 });
        // The panel fetches and renders (this fixture forms no 2-record
        // session — MIN_SESSION_SIZE=2 — so the empty reason is the render the
        // wiring proves; the session render is pinned by the jsdom factory
        // test with mocked rows).
        await expect(
          optionsPage.locator(
            '#sessionPlaybackList .session-playback-empty, #sessionPlaybackList .session-playback-sessions',
          ).first(),
        ).toBeVisible({ timeout: 15_000 });
      } finally {
        await optionsPage.close();
      }
    });

    await test.step('Seed: the real trail backdated to yesterday (day-gate contract)', async () => {
      // The candidate rule only fires for rows created BEFORE today's local
      // start. Date.now() - 25h is before it in every timezone (local start
      // is always within the last 24h), so no fixed wall-clock seed is used.
      const optionsPage = await openOptionsPage(context, extensionId);
      try {
        const client = createDashboardSqliteClient(optionsPage);
        await seedRows(client, [
          {
            url: YESTERDAY_URL,
            title: 'Reminder e2e yesterday row',
            summary: 'e2e seed row',
            created_at: Date.now() - 25 * 3_600_000,
            domain: 'localhost',
            scroll_ratio: 0.7,
            nav_source_url: SOURCE_URL,
          },
        ]);
      } finally {
        await optionsPage.close();
      }
    });

    await test.step('And: the manual alarm firing sends the reminder notification', async () => {
      const optionsPage = await openOptionsPage(context, extensionId);
      try {
        // Deterministic day gate: a previous run's fired day would hold the
        // surface to one notification per day.
        await optionsPage.evaluate((key: string) => chrome.storage.local.remove(key), REMINDER_STORAGE_KEY);
        await optionsPage.evaluate((name: string) => {
          chrome.alarms.create(name, { when: Date.now() + 250 });
        }, REMINDER_ALARM_NAME);
        // The registry routes the firing to checkToday → candidate query →
        // the single notification write point (NotificationHelper.show).
        // The yesterday seed is older than today's navigation rows, so the
        // oldest-first provider picks it.
        try {
          await expect(async () => {
            const all = (await optionsPage.evaluate(async () => chrome.notifications.getAll())) as unknown as Record<
              string,
              Record<string, unknown>
            >;
            const reminderIds = Object.keys(all).filter((id) => id.startsWith(REMINDER_NOTIFICATION_PREFIX));
            expect(
              reminderIds.length,
              `notifications: ${JSON.stringify(Object.keys(all))}`,
            ).toBeGreaterThanOrEqual(1);
          }).toPass({ timeout: 15_000, intervals: [500] });
        } catch (error) {
          // Post-mortem only: the predicate, timeout, and intervals above are
          // unchanged. Distinguishes "alarm never fired" from "fired but no
          // candidate" (day gate excludes same-day rows by design — see
          // pickReminderCandidateRows + the unit day-gate pins).
          // The diagnosis itself must never mask the original failure: every
          // read below can throw (closed page, dead SW), so a partial
          // snapshot is attached and the original error always rethrows.
          let postmortem: Record<string, unknown> = { postmortemFailed: 'not-run' };
          try {
            postmortem = await collectReminderPostmortem(optionsPage);
          } catch (diagError) {
            postmortem = { postmortemFailed: String((diagError as Error)?.message ?? diagError) };
          }
          try {
            await test.info().attach('reminder-postmortem', {
              body: Buffer.from(JSON.stringify(postmortem, null, 2), 'utf-8'),
              contentType: 'application/json',
            });
          } catch {
            // Attach is best-effort; the original error below is what matters.
          }
          throw error;
        }
      } finally {
        await optionsPage.close();
      }
    });
  });
});
