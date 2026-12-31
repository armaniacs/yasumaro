/**
 * Shared session-reminder policy (neutral layer).
 *
 * The dashboard aggregate and the background alarm/provider both need the
 * same unread threshold, candidate cap, and daily gate. Keeping them here
 * avoids a dashboard-to-background import and keeps the two surfaces from
 * drifting apart.
 */

/** A record below this scroll ratio counts as 読みかけ (not read to the end). */
export const UNREAD_SCROLL_RATIO = 0.9;

/** Reminder candidates kept per aggregation. */
export const REMINDER_MAX_CANDIDATES = 3;

/**
 * The daily 間引き gate: at most one notification fires per local day.
 * Pure — the caller passes the last-fired day it stored.
 */
export function shouldFireReminderToday(lastFiredDay: string | null, today: string): boolean {
  return lastFiredDay !== today;
}
