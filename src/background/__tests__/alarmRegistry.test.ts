/**
 * alarmRegistry.test.ts
 * Dispatch is driven through the interface with fake deps — no chrome stubs
 * per arm, no unawaited voids to mock.
 */
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { drainMacrotask, waitForMock } from '../../../testDir/waitPolicy.js';

const { flushBufferedExportsMock, flushYesterdaysExportMock, addLogMock, initExportSchedulerMock } = vi.hoisted(() => ({
  flushBufferedExportsMock: vi.fn(async (..._args: unknown[]) => {}),
  flushYesterdaysExportMock: vi.fn(async (..._args: unknown[]) => {}),
  addLogMock: vi.fn(),
  initExportSchedulerMock: vi.fn(async (..._args: unknown[]) => {}),
}));

vi.mock('../localMarkdownExportCore.js', () => ({
  flushBufferedExports: (...args: unknown[]) => flushBufferedExportsMock(...args),
}));
vi.mock('../localMarkdownIdleFlusher.js', () => ({
  flushYesterdaysExport: (...args: unknown[]) => flushYesterdaysExportMock(...args),
  initExportScheduler: (...args: unknown[]) => initExportSchedulerMock(...args),
}));
vi.mock('../scheduling/dailyPurgeHandler.js', () => ({
  handleDailyPurgeAlarm: vi.fn(async () => {}),
}));
vi.mock('../queue/pendingSqliteQueue.js', () => ({
  flushPendingRecords: vi.fn(async () => {}),
}));
vi.mock('../queue/pendingChromeStorageQueue.js', () => ({
  flushPendingWrites: vi.fn(async () => {}),
}));
vi.mock('../queue/offlineQueueProcessor.js', () => ({
  createOfflineQueueProcessor: () => vi.fn(async () => {}),
}));
vi.mock('../../utils/logger/types.js', async () =>
  (await import('../../../testDir/mocks/logger.js')).createLoggerModuleMock({
    addLog: addLogMock,
    LogType: { ERROR: 'ERROR', WARN: 'WARN', INFO: 'INFO', DEBUG: 'DEBUG' },
  }),
);
vi.mock('../../utils/logger/core.js', async () =>
  (await import('../../../testDir/mocks/logger.js')).createLoggerModuleMock({
    addLog: addLogMock,
    LogType: { ERROR: 'ERROR', WARN: 'WARN', INFO: 'INFO', DEBUG: 'DEBUG' },
  }),
);
vi.mock('../../utils/logger/api.js', async () =>
  (await import('../../../testDir/mocks/logger.js')).createLoggerModuleMock({
    addLog: addLogMock,
    LogType: { ERROR: 'ERROR', WARN: 'WARN', INFO: 'INFO', DEBUG: 'DEBUG' },
  }),
);

import { createAlarmRegistry, type AlarmHandlerDeps } from '../scheduling/alarmRegistry.js';
import { handleDailyPurgeAlarm } from '../scheduling/dailyPurgeHandler.js';
import { flushPendingRecords } from '../queue/pendingSqliteQueue.js';
import type { ReviewSummaryGenerator } from '../reviewSummaryGenerator.js';
import type { SessionAlarmService } from '../scheduling/SessionAlarmService.js';
import { SESSION_REMINDER_ALARM_NAME, type SessionReminderAlarms } from '../scheduling/sessionReminderAlarms.js';
import type { SettingsReader } from '../../utils/storage/SettingsRepository.js';
import { StorageKeys } from '../../utils/storage/types.js';

function makeReviewGenerator(): ReviewSummaryGenerator {
  return {
    generateWeeklySummary: vi.fn(async () => false),
    generateMonthlySummary: vi.fn(async () => false),
  } as unknown as ReviewSummaryGenerator;
}

function makeSessionAlarmService(): SessionAlarmService {
  return {
    startTimeoutChecker: vi.fn(async () => {}),
    checkTimeout: vi.fn(async () => {}),
  } as unknown as SessionAlarmService;
}

function makeSessionReminderAlarms(): SessionReminderAlarms {
  return {
    start: vi.fn(async () => {}),
    checkToday: vi.fn(async () => {}),
  } as unknown as SessionReminderAlarms;
}

function makeDeps(overrides: Partial<AlarmHandlerDeps> = {}): AlarmHandlerDeps {
  return {
    sqliteClient: { maintain: vi.fn(async () => ({ success: true })) } as never,
    recordingPipeline: {} as never,
    getOfflineNetworkQueue: () => ({}) as never,
    // PBI 2026-10-19-10: alarm-driven replays re-read consent at execution time.
    isConsentGranted: async () => true,
    retryPendingChromeStorageWrite: vi.fn(async () => true),
    reviewSummaryGenerator: makeReviewGenerator(),
    sessionAlarmService: makeSessionAlarmService(),
    sessionReminderAlarms: makeSessionReminderAlarms(),
    settingsReader: makeReader(false),
    // PBI 2026-10-22-03: the digest batch's shared-marker write seam.
    settingsWriter: { set: vi.fn(async () => {}) },
    ...overrides,
  };
}

function makeReader(enabled: boolean): SettingsReader {
  const settings = { [StorageKeys.REVIEW_SUMMARY_ENABLED]: enabled } as never;
  return {
    getAll: vi.fn(async () => settings),
    getMany: vi.fn(async () => settings),
  } as unknown as SettingsReader;
}

function alarm(name: string): chrome.alarms.Alarm {
  return { name } as chrome.alarms.Alarm;
}

function stubChromeAlarms(): {
  create: ReturnType<typeof vi.fn>;
  clear: ReturnType<typeof vi.fn>;
  get: ReturnType<typeof vi.fn>;
  restore: () => void;
} {
  const globalRef = globalThis as unknown as { chrome?: unknown };
  const savedChrome = globalRef.chrome;
  const create = vi.fn();
  const clear = vi.fn();
  // PBI 2026-10-18-02: the daily purge installs through a get-then-create
  // guard, so every installAll stub needs alarms.get. Default (undefined
  // return) reads as "not registered": the guard then creates the alarm.
  const get = vi.fn();
  globalRef.chrome = { alarms: { create, clear, get } };
  return { create, clear, get, restore: () => { globalRef.chrome = savedChrome; } };
}

beforeEach(() => {
  vi.clearAllMocks();
});

describe('createAlarmRegistry', () => {
  it('routes daily-purge to the purge handler', async () => {
    const registry = createAlarmRegistry(makeDeps());
    registry.handleAlarm(alarm('yasumaro-daily-purge'));
    // Condition-based: resolves as soon as the routed handler lands, through
    // any number of dynamic-import hops — no fixed macrotask-turn budget.
    await waitForMock(() => expect(handleDailyPurgeAlarm).toHaveBeenCalledTimes(1));
  });

  it('flush and immediate share one body', async () => {
    const registry = createAlarmRegistry(makeDeps());
    registry.handleAlarm(alarm('yasumaro-local-md-flush'));
    await waitForMock(() => expect(flushBufferedExportsMock).toHaveBeenCalledTimes(1));
    registry.handleAlarm(alarm('yasumaro-local-md-immediate'));
    await waitForMock(() => expect(flushBufferedExportsMock).toHaveBeenCalledTimes(2));

    expect(flushBufferedExportsMock).toHaveBeenCalledTimes(2);
  });

  it('routes daily-flush to the idle flusher', async () => {
    const registry = createAlarmRegistry(makeDeps());
    registry.handleAlarm(alarm('yasumaro-local-md-daily-flush'));
    await waitForMock(() => expect(flushYesterdaysExportMock).toHaveBeenCalledTimes(1));
  });

  it('offline-retry fans out without one failure blocking the others', async () => {
    const deps = makeDeps();
    (deps.sqliteClient as unknown as { maintain: ReturnType<typeof vi.fn> }).maintain.mockRejectedValueOnce(
      new Error('sqlite down'),
    );
    const registry = createAlarmRegistry(deps);
    registry.handleAlarm(alarm('yasumaro-offline-network-retry'));
    await waitForMock(() => expect(flushPendingRecords).toHaveBeenCalledTimes(1));

    // allSettled: the pending flushes still ran despite the maintain failure.
    expect(flushPendingRecords).toHaveBeenCalledTimes(1);
  });

  it('logs job failure uniformly instead of void-firing', async () => {
    const failing = makeDeps({
      getOfflineNetworkQueue: () => {
        throw new Error('queue gone');
      },
    });
    const failingRegistry = createAlarmRegistry(failing);
    failingRegistry.handleAlarm(alarm('yasumaro-offline-network-retry'));
    await waitForMock(() =>
      expect(addLogMock).toHaveBeenCalledWith(
        'ERROR',
        expect.stringContaining('yasumaro-offline-network-retry'),
        expect.anything(),
      ),
    );
  });

  it('ignores unknown alarm names', async () => {
    const registry = createAlarmRegistry(makeDeps());
    // Positive anchor first: routing a known alarm proves the dispatch
    // machinery (dynamic-import hops included) resolves. The unknown-name
    // path schedules no timer of its own, so one macrotask boundary is the
    // sanctioned negative shape (waitPolicy: drainMacrotask is for negatives).
    registry.handleAlarm(alarm('yasumaro-daily-purge'));
    await waitForMock(() => expect(handleDailyPurgeAlarm).toHaveBeenCalledTimes(1));

    registry.handleAlarm(alarm('someone-elses-alarm'));
    await drainMacrotask();

    expect(handleDailyPurgeAlarm).toHaveBeenCalledTimes(1);
    expect(addLogMock).not.toHaveBeenCalled();
  });

  it('installAll arms standing schedules when missing and runs install hooks', async () => {
    // PBI 2027-01-01-07: every staticSchedule row installs through the same
    // get-then-create guard, so a fresh install arms each one exactly once.
    const { create, get, restore } = stubChromeAlarms();
    try {
      const registry = createAlarmRegistry(makeDeps());
      await registry.installAll();

      // Unregistered: the guard consults chrome.alarms.get and creates the
      // standing 24h alarm exactly once.
      expect(get).toHaveBeenCalledWith('yasumaro-daily-purge');
      expect(create).toHaveBeenCalledWith('yasumaro-daily-purge', { periodInMinutes: 1440 });
      expect(get).toHaveBeenCalledWith('yasumaro-offline-network-retry');
      expect(create).toHaveBeenCalledWith('yasumaro-offline-network-retry', { periodInMinutes: 5 });
      expect(get).toHaveBeenCalledWith('yasumaro-review-digest-batch');
      expect(create).toHaveBeenCalledWith('yasumaro-review-digest-batch', { periodInMinutes: 5 });
    } finally {
      restore();
    }
  });

  describe('daily-purge get-then-create guard (PBI 2026-10-18-02)', () => {
    it('keeps an already-registered daily purge so its scheduledTime survives restarts', async () => {
      const { create, get, restore } = stubChromeAlarms();
      try {
        // Already armed: chrome.alarms.get finds the standing purge alarm, so
        // the guard leaves it untouched (Chrome would otherwise cancel and
        // replace the same-name alarm, resetting the 24h countdown).
        get.mockImplementation(async (name: string) => {
          if (name !== 'yasumaro-daily-purge') return undefined;
          return { name, scheduledTime: Date.now() + 86_400_000 };
        });
        const registry = createAlarmRegistry(makeDeps());
        await registry.installAll();

        expect(get).toHaveBeenCalledWith('yasumaro-daily-purge');
        expect(create).not.toHaveBeenCalledWith('yasumaro-daily-purge', expect.anything());
        // Missing static schedules are still armed by the same guard.
        expect(create).toHaveBeenCalledWith('yasumaro-offline-network-retry', { periodInMinutes: 5 });
      } finally {
        restore();
      }
    });

    it('survives repeated installAll runs (SW restarts) with one create, and re-arms a lost alarm', async () => {
      const { create, get, restore } = stubChromeAlarms();
      try {
        // Stateful fake: once created, the alarm is visible to
        // chrome.alarms.get, as it would be across real SW restarts.
        const armed = new Set<string>();
        get.mockImplementation(async (name: string) => {
          if (!armed.has(name)) return undefined;
          return { name } as chrome.alarms.Alarm;
        });
        create.mockImplementation((name: string) => {
          armed.add(name);
        });

        const registry = createAlarmRegistry(makeDeps());
        // Repeated alarm wake-ups of the same worker generation.
        await registry.installAll();
        await registry.installAll();
        await registry.installAll();

        const dailyPurgeCreates = create.mock.calls.filter((call) => call[0] === 'yasumaro-daily-purge');
        expect(dailyPurgeCreates).toHaveLength(1);
        // The 5-minute standing schedules are also kept once across restarts.
        const retryCreates = create.mock.calls.filter((call) => call[0] === 'yasumaro-offline-network-retry');
        expect(retryCreates).toHaveLength(1);
        const digestBatchCreates = create.mock.calls.filter((call) => call[0] === 'yasumaro-review-digest-batch');
        expect(digestBatchCreates).toHaveLength(1);

        // Scenario 3: alarms lost to a profile move re-arm on the next start.
        armed.delete('yasumaro-daily-purge');
        armed.delete('yasumaro-offline-network-retry');
        await registry.installAll();
        expect(create.mock.calls.filter((call) => call[0] === 'yasumaro-daily-purge')).toHaveLength(2);
        expect(create.mock.calls.filter((call) => call[0] === 'yasumaro-offline-network-retry')).toHaveLength(2);
      } finally {
        restore();
      }
    });

    it('records the failure when the guard cannot read alarms and keeps installing the rest', async () => {
      const { create, get, restore } = stubChromeAlarms();
      try {
        get.mockImplementation(async (name: string) => {
          if (name === 'yasumaro-daily-purge') throw new Error('alarms unavailable');
          return undefined;
        });
        const registry = createAlarmRegistry(makeDeps());
        await registry.installAll();

        // Not silently treated as success: the failure lands in the job's own
        // try/catch log under its name...
        expect(addLogMock).toHaveBeenCalledWith(
          'ERROR',
          expect.stringContaining('yasumaro-daily-purge'),
          expect.anything(),
        );
        expect(create).not.toHaveBeenCalledWith('yasumaro-daily-purge', expect.anything());
        // ...and the remaining jobs still install (uniform failure policy).
        expect(create).toHaveBeenCalledWith('yasumaro-offline-network-retry', { periodInMinutes: 5 });
        // PBI 2027-01-01-17: the local-md scheduler is owned by service-worker's
        // export-scheduler phase, not by the registry table.
        expect(initExportSchedulerMock).not.toHaveBeenCalled();
      } finally {
        restore();
      }
    });

    it.each([
      { name: 'yasumaro-offline-network-retry', spec: { periodInMinutes: 5 } },
      { name: 'yasumaro-review-digest-batch', spec: { periodInMinutes: 5 } },
    ])('$name is not recreated when already registered', async ({ name, spec }) => {
      const { create, get, restore } = stubChromeAlarms();
      try {
        get.mockImplementation(async (queried: string) => {
          return { name: queried, scheduledTime: Date.now() };
        });
        const registry = createAlarmRegistry(makeDeps());
        await registry.installAll();

        expect(get).toHaveBeenCalledWith(name);
        expect(create).not.toHaveBeenCalledWith(name, spec);
      } finally {
        restore();
      }
    });
  });

  describe('check_session_timeout (the only session-timeout dispatch path)', () => {
    it('runs checkTimeout exactly once per firing', async () => {
      const service = makeSessionAlarmService();
      const registry = createAlarmRegistry(makeDeps({ sessionAlarmService: service }));
      registry.handleAlarm(alarm('check_session_timeout'));
      await waitForMock(() => expect(service.checkTimeout).toHaveBeenCalledTimes(1));

      expect(service.checkTimeout).toHaveBeenCalledTimes(1);
    });

    it('does not run checkTimeout for other jobs', async () => {
      const service = makeSessionAlarmService();
      const registry = createAlarmRegistry(makeDeps({ sessionAlarmService: service }));
      // Anchor: the routed job's handler landing proves the dispatch (and any
      // dynamic-import hop) completed for this alarm; the drain then gives a
      // macrotask boundary for the negative.
      registry.handleAlarm(alarm('yasumaro-daily-purge'));
      await waitForMock(() => expect(handleDailyPurgeAlarm).toHaveBeenCalledTimes(1));
      await drainMacrotask();

      expect(service.checkTimeout).not.toHaveBeenCalled();
    });

    it('installs the session alarm once per installAll', async () => {
      const globalRef = globalThis as unknown as { chrome?: unknown };
      const savedChrome = globalRef.chrome;
      globalRef.chrome = { alarms: { create: vi.fn(), clear: vi.fn(), get: vi.fn() } };
      const service = makeSessionAlarmService();
      try {
        const registry = createAlarmRegistry(makeDeps({ sessionAlarmService: service }));
        await registry.installAll();

        expect(service.startTimeoutChecker).toHaveBeenCalledTimes(1);
        expect(service.checkTimeout).not.toHaveBeenCalled();
      } finally {
        globalRef.chrome = savedChrome;
      }
    });
  });

  describe('session_reminder_daily (the hourly reminder dispatch path)', () => {
    it('runs checkToday exactly once per firing', async () => {
      const service = makeSessionReminderAlarms();
      const registry = createAlarmRegistry(makeDeps({ sessionReminderAlarms: service }));
      registry.handleAlarm(alarm(SESSION_REMINDER_ALARM_NAME));
      await waitForMock(() => expect(service.checkToday).toHaveBeenCalledTimes(1));

      expect(service.checkToday).toHaveBeenCalledTimes(1);
    });

    it('installs the reminder alarm once per installAll', async () => {
      const globalRef = globalThis as unknown as { chrome?: unknown };
      const savedChrome = globalRef.chrome;
      globalRef.chrome = { alarms: { create: vi.fn(), clear: vi.fn(), get: vi.fn() } };
      const service = makeSessionReminderAlarms();
      try {
        const registry = createAlarmRegistry(makeDeps({ sessionReminderAlarms: service }));
        await registry.installAll();

        expect(service.start).toHaveBeenCalledTimes(1);
        expect(service.checkToday).not.toHaveBeenCalled();
      } finally {
        globalRef.chrome = savedChrome;
      }
    });
  });

  it('routes the recording-resume alarm to clearPause', async () => {
    const clearSpy = vi.fn(async () => undefined);
    vi.doMock('../recording/recordingPause.js', () => ({
      clearPause: clearSpy,
      PAUSE_ALARM_NAME: 'yasumaro-recording-resume',
    }));
    const { createAlarmRegistry } = await import('../scheduling/alarmRegistry.js');
    const registry = createAlarmRegistry(makeDeps());
    registry.handleAlarm(alarm('yasumaro-recording-resume'));
    await vi.waitFor(() => expect(clearSpy).toHaveBeenCalledTimes(1));
  });

  it('routes the pause-tick alarm to the pause module refresh', async () => {
    const refreshSpy = vi.fn(async () => undefined);
    vi.doMock('../recording/recordingPause.js', () => ({
      refreshPauseTick: refreshSpy,
    }));
    const { createAlarmRegistry } = await import('../scheduling/alarmRegistry.js');
    const registry = createAlarmRegistry(makeDeps());
    registry.handleAlarm(alarm('yasumaro-recording-pause-tick'));
    await waitForMock(() => expect(refreshSpy).toHaveBeenCalledTimes(1));
  });

  it('logs pause-tick refresh failure uniformly instead of void-firing', async () => {
    vi.doMock('../recording/recordingPause.js', () => ({
      refreshPauseTick: vi.fn(async () => {
        throw new Error('tick gone');
      }),
    }));
    const { createAlarmRegistry } = await import('../scheduling/alarmRegistry.js');
    const registry = createAlarmRegistry(makeDeps());
    registry.handleAlarm(alarm('yasumaro-recording-pause-tick'));
    await waitForMock(() =>
      expect(addLogMock).toHaveBeenCalledWith(
        'ERROR',
        expect.stringContaining('yasumaro-recording-pause-tick'),
        expect.anything(),
      ),
    );
  });

  describe('review-summary run (pinned: deps-driven)', () => {
    it('routes weekly firing to deps.reviewSummaryGenerator.generateWeeklySummary', async () => {
      const generator = makeReviewGenerator();
      const registry = createAlarmRegistry(makeDeps({ reviewSummaryGenerator: generator }));
      registry.handleAlarm(alarm('yasumaro-review-weekly'));
      await waitForMock(() => expect(generator.generateWeeklySummary).toHaveBeenCalledTimes(1));

      expect(generator.generateMonthlySummary).not.toHaveBeenCalled();
    });

    it('routes monthly firing to deps.reviewSummaryGenerator.generateMonthlySummary', async () => {
      const generator = makeReviewGenerator();
      const registry = createAlarmRegistry(makeDeps({ reviewSummaryGenerator: generator }));
      registry.handleAlarm(alarm('yasumaro-review-monthly'));
      await waitForMock(() => expect(generator.generateMonthlySummary).toHaveBeenCalledTimes(1));

      expect(generator.generateWeeklySummary).not.toHaveBeenCalled();
    });

    it('re-arms the monthly one-shot for the next 1st 09:00 on every firing (PBI 2026-12-09-02)', async () => {
      const { create, clear, restore } = stubChromeAlarms();
      try {
        const generator = makeReviewGenerator();
        // PBI 2026-12-18-06: the re-arm is gated on the enabled flag, so the
        // reader must report enabled here (makeDeps defaults to disabled).
        const settingsReader = makeReader(true);
        const registry = createAlarmRegistry(makeDeps({ reviewSummaryGenerator: generator, settingsReader }));
        registry.handleAlarm(alarm('yasumaro-review-monthly'));
        await waitForMock(() => expect(generator.generateMonthlySummary).toHaveBeenCalledTimes(1));

        // Integration: alarm fire → generator → next reservation date.
        // No fixed clock: the reservation must be a future 1st-of-month 09:00
        // with no fixed period (short months would otherwise drift it).
        await waitForMock(() =>
          expect(clear).toHaveBeenCalledWith('yasumaro-review-monthly'),
        );
        await waitForMock(() =>
          expect(create).toHaveBeenCalledWith(
            'yasumaro-review-monthly',
            expect.objectContaining({ when: expect.any(Number) }),
          ),
        );
        const [, spec] = vi.mocked(create).mock.calls.find(([name]) => name === 'yasumaro-review-monthly') as [
          string,
          { when: number },
        ];
        expect(spec).not.toHaveProperty('periodInMinutes');
        expect(spec.when).toBeGreaterThan(Date.now());
        const reserved = new Date(spec.when);
        expect(reserved.getDate()).toBe(1);
        expect(reserved.getHours()).toBe(9);
        expect(reserved.getMinutes()).toBe(0);
        // The reserved 1st is strictly after the current month's 1st, so a
        // firing can never re-reserve the month it just summarized.
        const thisMonthFirst = new Date(new Date().getFullYear(), new Date().getMonth(), 1).getTime();
        expect(spec.when).toBeGreaterThan(thisMonthFirst);
        // The enabled flag is read at execution time, exactly once.
        expect(settingsReader.getAll).toHaveBeenCalledTimes(1);
        // The re-arm owns only the monthly alarm: the periodic weekly schedule
        // is never reset from here.
        expect(create).not.toHaveBeenCalledWith('yasumaro-review-weekly', expect.anything());
        expect(clear).not.toHaveBeenCalledWith('yasumaro-review-weekly');
      } finally {
        restore();
      }
    });

    it('does not re-arm the monthly one-shot when the setting is disabled (PBI 2026-12-18-06)', async () => {
      const { create, clear, restore } = stubChromeAlarms();
      try {
        const generator = makeReviewGenerator();
        const settingsReader = makeReader(false);
        const registry = createAlarmRegistry(makeDeps({ reviewSummaryGenerator: generator, settingsReader }));
        registry.handleAlarm(alarm('yasumaro-review-monthly'));
        await waitForMock(() => expect(generator.generateMonthlySummary).toHaveBeenCalledTimes(1));

        // The generation still runs (it returns `disabled` itself); only the
        // re-arm is gated, so a disabled feature stops waking the worker.
        await waitForMock(() => expect(clear).toHaveBeenCalledWith('yasumaro-review-monthly'));
        await drainMacrotask();

        expect(create).not.toHaveBeenCalled();
        expect(settingsReader.getAll).toHaveBeenCalledTimes(1);
      } finally {
        restore();
      }
    });

    it('re-arms the monthly one-shot even when generation fails (PBI 2026-12-09-02)', async () => {
      const { create, restore } = stubChromeAlarms();
      try {
        const generator = makeReviewGenerator();
        vi.mocked(generator.generateMonthlySummary).mockRejectedValueOnce(new Error('ai down'));
        // Enabled, otherwise the finally would (correctly) skip the re-arm and
        // this regression would hide behind the flag.
        const registry = createAlarmRegistry(
          makeDeps({ reviewSummaryGenerator: generator, settingsReader: makeReader(true) }),
        );
        registry.handleAlarm(alarm('yasumaro-review-monthly'));
        await waitForMock(() => expect(generator.generateMonthlySummary).toHaveBeenCalledTimes(1));

        // The uniform failure policy logs the error, and the next month still
        // gets its firing.
        await waitForMock(() =>
          expect(create).toHaveBeenCalledWith(
            'yasumaro-review-monthly',
            expect.objectContaining({ when: expect.any(Number) }),
          ),
        );
      } finally {
        restore();
      }
    });
  });

  describe('local-md install (ownership: service-worker only, immediate no-op)', () => {
    it('does not install the standing local-md scheduler from installAll', async () => {
      const { create, clear, restore } = stubChromeAlarms();
      try {
        const registry = createAlarmRegistry(makeDeps());

        // PBI 2027-01-01-17: service-worker's export-scheduler phase is the
        // sole startup owner; repeated registry installAll runs never call the
        // scheduler or create/clear either standing local-md alarm.
        await registry.installAll();
        await registry.installAll();
        await registry.installAll();

        expect(initExportSchedulerMock).not.toHaveBeenCalled();
        expect(create).not.toHaveBeenCalledWith('yasumaro-local-md-flush', expect.anything());
        expect(create).not.toHaveBeenCalledWith('yasumaro-local-md-daily-flush', expect.anything());
        expect(clear).not.toHaveBeenCalledWith('yasumaro-local-md-flush');
        expect(clear).not.toHaveBeenCalledWith('yasumaro-local-md-daily-flush');
      } finally {
        restore();
      }
    });

    it('creates no standing immediate alarm at install time (per-recording one-shot)', async () => {
      const { create, restore } = stubChromeAlarms();
      try {
        const registry = createAlarmRegistry(makeDeps());
        await registry.installAll();

        expect(create).not.toHaveBeenCalledWith('yasumaro-local-md-immediate', expect.anything());
      } finally {
        restore();
      }
    });
  });

  describe('review-summary install (pinned: reader-driven)', () => {
    it('creates both review alarms when the setting is enabled', async () => {
      const { create, restore } = stubChromeAlarms();
      try {
        const registry = createAlarmRegistry(makeDeps({ settingsReader: makeReader(true) }));
        await registry.installAll();

        expect(create).toHaveBeenCalledWith('yasumaro-review-weekly', {
          when: expect.any(Number),
          periodInMinutes: 7 * 24 * 60,
        });
        // PBI 2026-12-09-02 (behavior change): the monthly alarm is a one-shot
        // re-armed on every firing, so install carries no fixed 31-day period.
        expect(create).toHaveBeenCalledWith('yasumaro-review-monthly', {
          when: expect.any(Number),
        });
        expect(create).not.toHaveBeenCalledWith(
          'yasumaro-review-monthly',
          expect.objectContaining({ periodInMinutes: expect.anything() }),
        );
      } finally {
        restore();
      }
    });

    it('runs the review-summary install exactly once per installAll (one create per alarm, PBI 2026-12-18-06)', async () => {
      const { create, restore } = stubChromeAlarms();
      try {
        const settingsReader = makeReader(true);
        const registry = createAlarmRegistry(makeDeps({ settingsReader }));
        await registry.installAll();

        // Before this PBI both review rows carried the install hook, so
        // installAll ran it twice: 2 creates per alarm, 2 INFO log lines.
        const weeklyCreates = create.mock.calls.filter((call) => call[0] === 'yasumaro-review-weekly');
        const monthlyCreates = create.mock.calls.filter((call) => call[0] === 'yasumaro-review-monthly');
        expect(weeklyCreates).toHaveLength(1);
        expect(monthlyCreates).toHaveLength(1);
        expect(
          addLogMock.mock.calls.filter((call) => call[1] === 'Review summary alarms installed'),
        ).toHaveLength(1);
        // One settings read covers both alarms.
        expect(settingsReader.getAll).toHaveBeenCalledTimes(1);
      } finally {
        restore();
      }
    });

    it('clears both review alarms without creating when the setting is disabled', async () => {
      const { create, clear, restore } = stubChromeAlarms();
      try {
        const registry = createAlarmRegistry(makeDeps({ settingsReader: makeReader(false) }));
        await registry.installAll();

        expect(clear).toHaveBeenCalledWith('yasumaro-review-weekly');
        expect(clear).toHaveBeenCalledWith('yasumaro-review-monthly');
        expect(create).not.toHaveBeenCalledWith('yasumaro-review-weekly', expect.anything());
        expect(create).not.toHaveBeenCalledWith('yasumaro-review-monthly', expect.anything());
      } finally {
        restore();
      }
    });

    it('skips review alarm creation and records the failure when reading settings fails', async () => {
      const { create, restore } = stubChromeAlarms();
      try {
        const failingReader = {
          getAll: vi.fn(async () => { throw new Error('storage down'); }),
          getMany: vi.fn(async () => { throw new Error('storage down'); }),
        } as unknown as SettingsReader;
        const registry = createAlarmRegistry(makeDeps({ settingsReader: failingReader }));
        await registry.installAll();

        expect(create).not.toHaveBeenCalledWith('yasumaro-review-weekly', expect.anything());
        expect(create).not.toHaveBeenCalledWith('yasumaro-review-monthly', expect.anything());
        expect(addLogMock).toHaveBeenCalledWith(
          'ERROR',
          expect.stringContaining('yasumaro-review-weekly'),
          expect.anything(),
        );
      } finally {
        restore();
      }
    });
  });
});
