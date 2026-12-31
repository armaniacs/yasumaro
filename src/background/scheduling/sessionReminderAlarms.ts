/**
 * sessionReminderAlarms.ts
 *
 * Reminder send path (PBI 2026-10-22-04, box (c), background side).
 * An hourly chrome.alarms tick re-evaluates the daily reminder; the local
 * day gate (lastFiredDay) keeps the surface to one notification per day.
 *
 * Why hourly and not daily: the service worker can restart at any time, and
 * snoozed instants expire between days — an hourly re-check with an early
 * return is cheap (one storage read; the candidate query runs only when the
 * day gate is open), while a periodInMinutes: 1440 alarm would miss both
 * restarts and snooze expiries. Zero chrome.* access here: AlarmPort /
 * Clock / StoragePort plus injected show() and queryCandidates() keep the
 * whole path unit-testable without a chrome global mock (SessionAlarmService
 * 流儀). The alarm listener + notification click/button wiring live in the
 * alarmRegistry row and service-worker.ts (PBI O2).
 */

import type { ReminderCandidateLike } from '../../utils/sessionReminder/reminderNotify.js';
import {
  loadReminderState,
  markReminderFired,
  saveReminderState,
} from '../../utils/sessionReminder/reminderStore.js';
import { shouldFireReminderToday } from '../../utils/sessionReminder/reminderPolicy.js';
import {
  pickReminderToFire,
  reminderNotificationId,
  reminderNotificationOptions,
} from '../../utils/sessionReminder/reminderNotify.js';
import { formatLocalDateString } from '../../utils/localDate.js';
import { errorMessage } from '../../utils/errorUtils.js';
import { logError, logInfo } from '../../utils/logger/api.js';
import { ErrorCode } from '../../utils/logger/types.js';
import { shouldCreateStandingAlarm } from './standingAlarmGuard.js';
import {
  CHROME_ALARM_PORT,
  CHROME_STORAGE_PORT,
  SYSTEM_CLOCK,
  type AlarmPort,
  type Clock,
  type AreaStoragePort,
} from '../../utils/ports.js';

export const SESSION_REMINDER_ALARM_NAME = 'session_reminder_daily';
/** Hourly re-check; the day gate decides whether anything fires. */
export const SESSION_REMINDER_CHECK_INTERVAL_MINUTES = 60;

export interface SessionReminderAlarmsDeps {
  alarms?: AlarmPort;
  clock?: Clock;
  storage?: AreaStoragePort;
  /**
   * Candidate provider (SQLite read). Skipped when the day gate is closed.
   * The dashboard aggregate's ReminderCandidate is structurally assignable —
   * the deferred wiring maps rows through it without a layer-violating
   * import.
   */
  queryCandidates?: () => Promise<ReminderCandidateLike[]>;
  /**
   * Notification write point (NotificationHelper.show behind it — the single
   * chrome.notifications.create call). Takes the fully-resolved payload so
   * the optional action buttons ride through unchanged.
   */
  show?: (
    notificationId: string,
    payload: {
      type: 'basic';
      iconUrl: string;
      title: string;
      message: string;
      buttons?: Array<{ title: string }>;
    },
  ) => void;
  /** Icon URL resolver (chrome.runtime.getURL in production). */
  iconUrl?: () => string;
  /**
   * Localized action labels for the notification's dismiss/discard buttons
   * (PBI O2 釦). Absent = the notification carries no buttons and the click
   * path is the only action surface.
   */
  actionLabels?: { dismiss: string; discard: string };
}

const defaultQueryCandidates = (): Promise<ReminderCandidateLike[]> => Promise.resolve([]);

export class SessionReminderAlarms {
  private readonly alarms: AlarmPort;
  private readonly clock: Clock;
  private readonly storage: AreaStoragePort;
  private readonly queryCandidates: () => Promise<ReminderCandidateLike[]>;
  private readonly show: (
    notificationId: string,
    payload: {
      type: 'basic';
      iconUrl: string;
      title: string;
      message: string;
      buttons?: Array<{ title: string }>;
    },
  ) => void;
  private readonly iconUrl: () => string;
  private readonly actionLabels: { dismiss: string; discard: string } | undefined;

  constructor(deps: SessionReminderAlarmsDeps = {}) {
    this.alarms = deps.alarms ?? CHROME_ALARM_PORT;
    this.clock = deps.clock ?? SYSTEM_CLOCK;
    this.storage = deps.storage ?? CHROME_STORAGE_PORT;
    this.queryCandidates = deps.queryCandidates ?? defaultQueryCandidates;
    this.show = deps.show ?? ((_id, _payload) => undefined);
    this.iconUrl = deps.iconUrl ?? (() => '');
    this.actionLabels = deps.actionLabels;
  }

  async start(): Promise<void> {
    try {
      // Get-then-create (shouldCreateStandingAlarm, the same guard as
      // installDailyPurge): chrome.alarms.create cancels and replaces a
      // same-name alarm and recomputes a periodInMinutes-only alarm's first
      // firing from creation time, so clear+create on every Service Worker
      // startup would reset the hourly countdown — and the 5-minute
      // offline-retry alarm keeps waking the worker, so the reminder would
      // never reach its scheduled time. An already-registered alarm keeps its
      // scheduledTime; a missing one (fresh install) is armed here.
      const existing = await this.alarms.get(SESSION_REMINDER_ALARM_NAME);
      if (!shouldCreateStandingAlarm(SESSION_REMINDER_ALARM_NAME, existing)) {
        await logInfo(
          'Session reminder checker already armed',
          { alarmName: SESSION_REMINDER_ALARM_NAME },
          'sessionReminderAlarms.ts',
        );
        return;
      }
      await this.alarms.create(SESSION_REMINDER_ALARM_NAME, {
        periodInMinutes: SESSION_REMINDER_CHECK_INTERVAL_MINUTES,
      });
      await logInfo(
        'Session reminder checker started',
        { alarmName: SESSION_REMINDER_ALARM_NAME },
        'sessionReminderAlarms.ts',
      );
    } catch (error) {
      logError(
        'Failed to start session reminder checker',
        { error: errorMessage(error) },
        ErrorCode.INTERNAL_ERROR,
        'sessionReminderAlarms.ts',
      );
    }
  }

  /**
   * Hourly entry point. Opens the day gate on one storage read; the heavier
   * candidate query runs only when today may still fire.
   */
  async checkToday(): Promise<void> {
    try {
      const nowMs = this.clock.now();
      const today = formatLocalDateString(nowMs);
      const state = await loadReminderState(this.storage.local);
      if (!shouldFireReminderToday(state.lastFiredDay, today)) return;
      const candidates = await this.queryCandidates();
      const picked = pickReminderToFire(candidates, state, today, nowMs);
      if (picked === null) return;
      const options = reminderNotificationOptions({
        title: picked.record.title,
        url: picked.record.url,
        iconUrl: this.iconUrl(),
        ...(this.actionLabels !== undefined ? { actions: this.actionLabels } : {}),
      });
      this.show(reminderNotificationId(picked.record.id), options);
      await saveReminderState(this.storage.local, markReminderFired(state, today));
      await logInfo(
        'Session reminder fired',
        { recordId: picked.record.id, day: today },
        'sessionReminderAlarms.ts',
      );
    } catch (error) {
      logError(
        'Failed to check session reminders',
        { error: errorMessage(error) },
        ErrorCode.INTERNAL_ERROR,
        'sessionReminderAlarms.ts',
      );
    }
  }
}
