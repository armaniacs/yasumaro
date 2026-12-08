/**
 * alarmRegistry.ts
 * Deep module owning the alarm registration table: name -> { install, run }.
 *
 * Adding a timed job is one table row: the chrome.alarms.create spec (for
 * unconditional jobs), an install hook (for conditional jobs), the run
 * handler, and the uniform failure policy (catch + log, other jobs keep
 * running) all live next to the table.
 *
 * Deletion test: deleting the table scatters the alarm chain + creation
 * specs + fan-out ordering back across the service-worker root and helpers.
 */

import { handleDailyPurgeAlarm } from './dailyPurgeHandler.js';
import { flushPendingRecords } from '../queue/pendingSqliteQueue.js';
import { flushPendingWrites, type QueuedChromeStorageWrite } from '../queue/pendingChromeStorageQueue.js';
import type { SqliteClient } from '../sqlite/offscreenGateway.js';
import type { OfflineNetworkQueue } from '../queue/offlineNetworkQueue.js';
import type { RecordingOrchestrator } from '../pipeline/RecordingOrchestrator.js';
import { createOfflineQueueProcessor } from '../queue/offlineQueueProcessor.js';
import { errorMessage } from '../../utils/errorUtils.js';
import { shouldCreateStandingAlarm } from './standingAlarmGuard.js';
import { LogType } from '../../utils/logger/types.js';
import { addLog } from '../../utils/logger/core.js';
import type { ReviewSummaryGenerator } from '../reviewSummaryGenerator.js';
import type { SessionAlarmService } from './SessionAlarmService.js';
import { type SettingsReader, type SettingsRepository } from '../../utils/storage/SettingsRepository.js';
import { StorageKeys } from '../../utils/storage/types.js';
import type { StorageArea } from '../../utils/ports.js';
import { runReviewDigestBatch } from './digestBatchAlarm.js';
// PBI 2026-10-22-04: the hourly reminder send path (O2 alarm row).
import { SESSION_REMINDER_ALARM_NAME, type SessionReminderAlarms } from './sessionReminderAlarms.js';

export interface AlarmHandlerDeps {
  sqliteClient: SqliteClient;
  recordingPipeline: RecordingOrchestrator;
  getOfflineNetworkQueue: () => OfflineNetworkQueue;
  /**
   * Re-read consent at execution time (PBI 2026-10-19-10). Alarm-driven work can
   * outlive the consent it was armed under, so the replay path asks this before
   * sending anything.
   */
  isConsentGranted: () => Promise<boolean>;
  retryPendingChromeStorageWrite: (write: QueuedChromeStorageWrite) => Promise<boolean>;
  reviewSummaryGenerator: ReviewSummaryGenerator;
  sessionAlarmService: SessionAlarmService;
  settingsReader: SettingsReader;
  /**
   * Settings write seam for alarm-driven completion markers: the digest
   * batch writes the shared weekly marker (REVIEW_SUMMARY_LAST_GENERATED_WEEK)
   * through the same blob-authoritative repo.set the weekly generator uses,
   * never through a raw chrome.storage.local.set (invisible to
   * blob-authoritative getAll in migrated profiles).
   */
  settingsWriter: Pick<SettingsRepository, 'set'>;
  /**
   * Injectable storage area for the digest batch checkpoint (tests inject a
   * memory area; production resolves the shared chrome.storage.local port).
   */
  digestBatchStorage?: StorageArea;
  /**
   * PBI 2026-10-22-04: the hourly reminder send path. The alarm itself is
   * created here (start clears + re-arms the standing hourly alarm), but the
   * dispatch stays registry-owned: checkToday opens the daily gate on one
   * storage read and only then runs the candidate query.
   */
  sessionReminderAlarms: SessionReminderAlarms;
}

export interface AlarmJobSpec {
  name: string;
  /** Unconditional creation spec. Absent = created by `install` (conditional). */
  staticSchedule?: chrome.alarms.AlarmCreateInfo | undefined;
  /** Conditional creation hook (review-summary settings gate, session alarm re-arm). */
  install?: () => Promise<void>;
  run: (deps: AlarmHandlerDeps) => Promise<void>;
}

async function runDailyPurge(deps: AlarmHandlerDeps): Promise<void> {
  await handleDailyPurgeAlarm(
    (days, max) => deps.sqliteClient.maintain({ type: 'purgeOldRecords', retentionDays: days, maxRecords: max }),
    (days, max, starred) => deps.sqliteClient.maintain({ type: 'purgeContent', retentionDays: days, maxRecords: max, includeStarred: starred }),
    undefined,
    (days) => deps.sqliteClient.maintain({ type: 'purgeAuditLog', retentionDays: days }),
  );
}

/** The standing daily-retention purge alarm the registry table owns. */
const DAILY_PURGE_ALARM = 'yasumaro-daily-purge';

/** Standing review-summary alarms the registry table owns. The values are
 *  pinned byte-for-byte by alarmRegistry.test.ts — rename only with a
 *  behavior-change PBI (PBI 2026-12-03-11 constant extraction). */
const REVIEW_WEEKLY_ALARM = 'yasumaro-review-weekly';
const REVIEW_MONTHLY_ALARM = 'yasumaro-review-monthly';

/**
 * Get-then-create install for the standing daily purge, the same guard as
 * ensureDailyFlushArmed (localMarkdownIdleFlusher.ts) through the same pure
 * shouldCreateStandingAlarm decision: Chrome cancels and replaces a same-name
 * alarm and recomputes a periodInMinutes-only alarm's first firing from
 * creation time, so recreating the 24h purge on every Service Worker startup
 * would reset its countdown, and the 5-minute offline-retry alarm keeps
 * waking the worker (PBI 2026-10-18-02). An already-registered alarm is left
 * untouched so its scheduledTime survives restarts; a missing one (fresh
 * install, alarm lost to a profile move) is created with the standing
 * 1440-minute period, so the purge re-arms instead of stalling forever.
 */
async function installDailyPurge(): Promise<void> {
  const existing = await chrome.alarms.get(DAILY_PURGE_ALARM);
  if (!shouldCreateStandingAlarm(DAILY_PURGE_ALARM, existing)) return;
  chrome.alarms.create(DAILY_PURGE_ALARM, { periodInMinutes: 1440 });
}

/** Shared body for yasumaro-local-md-flush and yasumaro-local-md-immediate. */
async function runLocalMdFlush(): Promise<void> {
  const { flushBufferedExports } = await import('../localMarkdownExportCore.js');
  await flushBufferedExports();
}

async function runLocalMdDailyFlush(): Promise<void> {
  const { flushYesterdaysExport } = await import('../localMarkdownIdleFlusher.js');
  await flushYesterdaysExport();
}

/**
 * Shared install for the standing local-md alarms. initExportScheduler is the
 * sole creator of the idle-fallback and daily alarms; the table only routes
 * installAll() through it so ownership is visible in one place. Idempotent:
 * it clears both standing alarms before re-arming for the current timing.
 */
async function installLocalMdScheduler(): Promise<void> {
  const { initExportScheduler } = await import('../localMarkdownIdleFlusher.js');
  await initExportScheduler();
}

/**
 * Install for the immediate one-shot. There is no standing alarm to create:
 * the one-shot is armed per recording via scheduleImmediateFlush() (Chrome
 * replaces same-name alarms, giving the at-most-once-per-minute debounce),
 * so install is intentionally a no-op that records table ownership.
 */
async function installLocalMdImmediate(): Promise<void> {
}

async function runRecordingResume(): Promise<void> {
  const { clearPause } = await import('../recording/recordingPause.js');
  await clearPause();
}

/**
 * Badge-countdown ticker (armed alongside the pause, period 1 min).
 * Thin route: the refresh body lives in recordingPause.refreshPauseTick
 * next to the pause deadline it reads, so the tick cannot drift from the
 * gate predicate or the badge countdown armed by schedulePause.
 */
async function runPauseTick(): Promise<void> {
  const { refreshPauseTick } = await import('../recording/recordingPause.js');
  await refreshPauseTick();
}

async function runOfflineNetworkRetry(deps: AlarmHandlerDeps): Promise<void> {
  const offlineNetworkQueue = deps.getOfflineNetworkQueue();
  const processOfflineNetworkQueue = createOfflineQueueProcessor({
    offlineNetworkQueue,
    recordingPipeline: deps.recordingPipeline,
    isConsentGranted: deps.isConsentGranted,
  });
  await Promise.allSettled([
    processOfflineNetworkQueue(),
    flushPendingRecords(deps.sqliteClient),
    flushPendingWrites(deps.retryPendingChromeStorageWrite),
    deps.sqliteClient.maintain({ type: 'healthCheck' }),
  ]);
}

async function installReviewSummary(settingsReader: SettingsReader): Promise<void> {
  const settings = await settingsReader.getAll();
  if (!settings[StorageKeys.REVIEW_SUMMARY_ENABLED]) {
    await chrome.alarms.clear(REVIEW_WEEKLY_ALARM);
    await chrome.alarms.clear(REVIEW_MONTHLY_ALARM);
    return;
  }
  await chrome.alarms.clear(REVIEW_WEEKLY_ALARM);
  await chrome.alarms.create(REVIEW_WEEKLY_ALARM, { when: getNextMondayAt(9, 0), periodInMinutes: 7 * 24 * 60 });
  // PBI 2026-12-09-02: the monthly alarm is a one-shot re-armed on every
  // firing (see the REVIEW_MONTHLY_ALARM run row): a fixed 31-day period
  // drifts off the 1st after short months. The first arming still lands on
  // the next 1st 09:00.
  await chrome.alarms.clear(REVIEW_MONTHLY_ALARM);
  await chrome.alarms.create(REVIEW_MONTHLY_ALARM, { when: getNextMonthFirstDayAt(9, 0) });
  addLog(LogType.INFO, 'Review summary alarms installed');
}

function getNextMondayAt(hour: number, minute: number): number {
  const now = new Date();
  const target = new Date(now);
  target.setHours(hour, minute, 0, 0);
  const day = target.getDay();
  const daysUntilMonday = (8 - day) % 7 || 7;
  target.setDate(target.getDate() + daysUntilMonday);
  if (target.getTime() <= now.getTime()) target.setDate(target.getDate() + 7);
  return target.getTime();
}

function getNextMonthFirstDayAt(hour: number, minute: number): number {
  const now = new Date();
  let target = new Date(now.getFullYear(), now.getMonth(), 1, hour, minute, 0, 0);
  if (target.getTime() <= now.getTime()) {
    target = new Date(now.getFullYear(), now.getMonth() + 1, 1, hour, minute, 0, 0);
  }
  return target.getTime();
}

// Exported for testing: the monthly re-arm date is pinned by fixed-date
// tests (month/year boundaries, short-month rollover), not by waiting.
export { getNextMonthFirstDayAt };

// Factory, not a module constant: conditional install hooks capture deps
// (the review-summary jobs need deps.settingsReader to read the enabled flag).
const createJobs = (deps: AlarmHandlerDeps): AlarmJobSpec[] => [
  { name: DAILY_PURGE_ALARM, install: installDailyPurge, run: runDailyPurge },
  { name: 'yasumaro-local-md-flush', install: installLocalMdScheduler, run: runLocalMdFlush },
  { name: 'yasumaro-local-md-immediate', install: installLocalMdImmediate, run: runLocalMdFlush },
  { name: 'yasumaro-local-md-daily-flush', install: installLocalMdScheduler, run: runLocalMdDailyFlush },
  { name: 'yasumaro-offline-network-retry', staticSchedule: { periodInMinutes: 5 }, run: runOfflineNetworkRetry },
  {
    name: REVIEW_WEEKLY_ALARM,
    install: () => installReviewSummary(deps.settingsReader),
    run: async () => { await deps.reviewSummaryGenerator.generateWeeklySummary(); },
  },
  {
    name: REVIEW_MONTHLY_ALARM,
    install: () => installReviewSummary(deps.settingsReader),
    // PBI 2026-12-09-02: one-shot re-arm. Month lengths vary, so a fixed
    // 31-day period drifts off the 1st after short months; every firing
    // re-reserves the next 1st 09:00 instead. The re-arm runs even when the
    // generation is skipped or fails, so the next month still fires.
    run: async () => {
      try {
        await deps.reviewSummaryGenerator.generateMonthlySummary();
      } finally {
        await chrome.alarms.clear(REVIEW_MONTHLY_ALARM);
        await chrome.alarms.create(REVIEW_MONTHLY_ALARM, { when: getNextMonthFirstDayAt(9, 0) });
      }
    },
  },
  {
    /**
     * Weekly digest batch resume tick (PBI 2026-10-22-03): the same 5-minute
     * staticSchedule as the offline-retry row. The standing alarm is
     * unconditional (the offline-retry precedent); the settings/consent gate
     * lives in the run body, re-read at execution time, so a withdrawal
     * stops the batch without needing a settings-change hook to re-arm.
     * Unchanged: the weekly alarm above keeps firing generateWeeklySummary —
     * both paths guard the same shared completion marker, so exactly one
     * publisher per week wins (no double publish).
     */
    name: 'yasumaro-review-digest-batch',
    staticSchedule: { periodInMinutes: 5 },
    run: runReviewDigestBatch,
  },
  {
    name: 'check_session_timeout',
    install: async () => { await deps.sessionAlarmService.startTimeoutChecker(); },
    run: async () => { await deps.sessionAlarmService.checkTimeout(); },
  },
  {
    /**
     * Hourly reminder check (PBI 2026-10-22-04 O2). The SessionAlarmService
     * install model: the service owns its alarm, the registry owns the
     * dispatch (checkToday opens the daily gate on one storage read and only
     * then runs the candidate query). start() installs through the
     * shouldCreateStandingAlarm get-then-create guard, NOT clear + create:
     * chrome.alarms.create cancels and replaces a same-name alarm and
     * recomputes a periodInMinutes-only alarm's first firing from creation
     * time, so recreating on every Service Worker startup would reset the
     * countdown — and the 5-minute offline-retry alarm above keeps waking
     * the worker, so the hourly reminder would never reach its scheduled
     * time (the standingAlarmGuard contract, PBI 2026-10-18-02).
     */
    name: SESSION_REMINDER_ALARM_NAME,
    install: async () => { await deps.sessionReminderAlarms.start(); },
    run: async () => { await deps.sessionReminderAlarms.checkToday(); },
  },
  { name: 'yasumaro-recording-resume', run: runRecordingResume },
  { name: 'yasumaro-recording-pause-tick', run: runPauseTick },
];

export interface AlarmRegistry {
  /** Create the unconditional alarms and run the conditional install hooks. */
  installAll(): Promise<void>;
  /** Route one firing to its table entry with uniform failure logging. */
  handleAlarm: (alarm: chrome.alarms.Alarm) => void;
}

export function createAlarmRegistry(deps: AlarmHandlerDeps): AlarmRegistry {
  const jobs = createJobs(deps);
  const byName = new Map(jobs.map((job) => [job.name, job]));
  return {
    async installAll() {
      for (const job of jobs) {
        try {
          if (job.staticSchedule) {
            chrome.alarms.create(job.name, job.staticSchedule);
          }
          if (job.install) {
            await job.install();
          }
        } catch (err: unknown) {
          addLog(LogType.ERROR, `Alarm job ${job.name} install failed`, { error: errorMessage(err) });
        }
      }
    },
    handleAlarm(alarm) {
      const job = byName.get(alarm.name);
      if (!job) return;
      void job
        .run(deps)
        .catch((err: unknown) =>
          addLog(LogType.ERROR, `Alarm job ${job.name} failed`, { error: errorMessage(err) }),
        );
    },
  };
}
