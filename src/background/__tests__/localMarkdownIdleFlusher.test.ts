/**
 * localMarkdownIdleFlusher.test.ts
 * initExportScheduler wires the alarm/listener combination matching the
 * user's chosen LOCAL_MARKDOWN_EXPORT_TIMING.
 */
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { drainMacrotask } from '../../../testDir/waitPolicy.js';

const mockGetSettings = vi.hoisted(() => vi.fn());
const mockFlushBufferedExports = vi.hoisted(() => vi.fn());
const mockOnStateChangedAddListener = vi.hoisted(() => vi.fn());
const mockOnStateChangedRemoveListener = vi.hoisted(() => vi.fn());
const mockIdle = vi.hoisted(() => ({ onStateChanged: { addListener: mockOnStateChangedAddListener, removeListener: mockOnStateChangedRemoveListener } }));
const mockAlarmsCreate = vi.hoisted(() => vi.fn());
const mockAlarmsClear = vi.hoisted(() => vi.fn());
const mockAlarmsGet = vi.hoisted(() => vi.fn(async (_name: string): Promise<chrome.alarms.Alarm | undefined> => undefined));

vi.mock('../../utils/storage/types.js', async (importOriginal) => {
  const actual = (await importOriginal()) as Record<string, unknown>;
  const overrides = {

    StorageKeys: {
      LOCAL_MARKDOWN_EXPORT_TIMING: 'local_markdown_export_timing',
    },
    getSettings: mockGetSettings,

  } as Record<string, unknown>;
  return {
    ...actual,
    ...Object.fromEntries(
      Object.entries(overrides).map(([k, v]) => [
        k,
        v !== null && typeof v === 'object' && !Array.isArray(v) &&
        actual[k] !== null && typeof actual[k] === 'object' && !Array.isArray(actual[k])
          ? { ...(actual[k] as Record<string, unknown>), ...(v as Record<string, unknown>) }
          : v,
      ]),
    ),
  };
});;
vi.mock('../../utils/storage/defaults.js', async (importOriginal) => {
  const actual = (await importOriginal()) as Record<string, unknown>;
  const overrides = {

    StorageKeys: {
      LOCAL_MARKDOWN_EXPORT_TIMING: 'local_markdown_export_timing',
    },
    getSettings: mockGetSettings,

  } as Record<string, unknown>;
  return {
    ...actual,
    ...Object.fromEntries(
      Object.entries(overrides).map(([k, v]) => [
        k,
        v !== null && typeof v === 'object' && !Array.isArray(v) &&
        actual[k] !== null && typeof actual[k] === 'object' && !Array.isArray(actual[k])
          ? { ...(actual[k] as Record<string, unknown>), ...(v as Record<string, unknown>) }
          : v,
      ]),
    ),
  };
});;
vi.mock('../../utils/storage/encryptionSession.js', async (importOriginal) => {
  const actual = (await importOriginal()) as Record<string, unknown>;
  const overrides = {

    StorageKeys: {
      LOCAL_MARKDOWN_EXPORT_TIMING: 'local_markdown_export_timing',
    },
    getSettings: mockGetSettings,

  } as Record<string, unknown>;
  return {
    ...actual,
    ...Object.fromEntries(
      Object.entries(overrides).map(([k, v]) => [
        k,
        v !== null && typeof v === 'object' && !Array.isArray(v) &&
        actual[k] !== null && typeof actual[k] === 'object' && !Array.isArray(actual[k])
          ? { ...(actual[k] as Record<string, unknown>), ...(v as Record<string, unknown>) }
          : v,
      ]),
    ),
  };
});;
vi.mock('../../utils/storage/savedUrlRepository.js', async (importOriginal) => {
  const actual = (await importOriginal()) as Record<string, unknown>;
  const overrides = {

    StorageKeys: {
      LOCAL_MARKDOWN_EXPORT_TIMING: 'local_markdown_export_timing',
    },
    getSettings: mockGetSettings,

  } as Record<string, unknown>;
  return {
    ...actual,
    ...Object.fromEntries(
      Object.entries(overrides).map(([k, v]) => [
        k,
        v !== null && typeof v === 'object' && !Array.isArray(v) &&
        actual[k] !== null && typeof actual[k] === 'object' && !Array.isArray(actual[k])
          ? { ...(actual[k] as Record<string, unknown>), ...(v as Record<string, unknown>) }
          : v,
      ]),
    ),
  };
});;
vi.mock('../../utils/storage/domainFilterCache.js', async (importOriginal) => {
  const actual = (await importOriginal()) as Record<string, unknown>;
  const overrides = {

    StorageKeys: {
      LOCAL_MARKDOWN_EXPORT_TIMING: 'local_markdown_export_timing',
    },
    getSettings: mockGetSettings,

  } as Record<string, unknown>;
  return {
    ...actual,
    ...Object.fromEntries(
      Object.entries(overrides).map(([k, v]) => [
        k,
        v !== null && typeof v === 'object' && !Array.isArray(v) &&
        actual[k] !== null && typeof actual[k] === 'object' && !Array.isArray(actual[k])
          ? { ...(actual[k] as Record<string, unknown>), ...(v as Record<string, unknown>) }
          : v,
      ]),
    ),
  };
});;
vi.mock('../../utils/storage/quota.js', async (importOriginal) => {
  const actual = (await importOriginal()) as Record<string, unknown>;
  const overrides = {

    StorageKeys: {
      LOCAL_MARKDOWN_EXPORT_TIMING: 'local_markdown_export_timing',
    },
    getSettings: mockGetSettings,

  } as Record<string, unknown>;
  return {
    ...actual,
    ...Object.fromEntries(
      Object.entries(overrides).map(([k, v]) => [
        k,
        v !== null && typeof v === 'object' && !Array.isArray(v) &&
        actual[k] !== null && typeof actual[k] === 'object' && !Array.isArray(actual[k])
          ? { ...(actual[k] as Record<string, unknown>), ...(v as Record<string, unknown>) }
          : v,
      ]),
    ),
  };
});;

vi.mock('../../utils/storage/SettingsRepository.js', async (importOriginal) => {
  const actual = (await importOriginal()) as Record<string, unknown>;
  return {
    ...actual,
    settingsRepository: {
      getAll: mockGetSettings,
      get: mockGetSettings,
      getMany: mockGetSettings,
      set: vi.fn(),
      setAll: vi.fn(),
      clearCache: vi.fn(),
    } as unknown as Record<string, unknown>,
    SettingsRepository: class {
      getAll = mockGetSettings;
      get = mockGetSettings;
      getMany = mockGetSettings;
      set = vi.fn();
      setAll = vi.fn();
      clearCache = vi.fn();
    },
  };
});

vi.mock('../localMarkdownExportCore.js', () => ({
  flushBufferedExports: mockFlushBufferedExports,
}));

vi.stubGlobal('chrome', {
  idle: mockIdle,
  alarms: { create: mockAlarmsCreate, clear: mockAlarmsClear, get: mockAlarmsGet },
});

import {
  initExportScheduler,
  scheduleImmediateFlush,
  ensureDailyFlushArmed,
  IDLE_FALLBACK_ALARM,
  DAILY_FLUSH_ALARM,
  IMMEDIATE_FLUSH_ALARM,
} from '../localMarkdownIdleFlusher.js';

function installStatefulAlarms(names: string[] = []): Set<string> {
  const armed = new Set(names);
  mockAlarmsGet.mockImplementation(async (name: string) =>
    armed.has(name) ? ({ name } as chrome.alarms.Alarm) : undefined);
  mockAlarmsCreate.mockImplementation(async (name: string) => {
    armed.add(name);
  });
  mockAlarmsClear.mockImplementation(async (name: string) => {
    armed.delete(name);
    return true;
  });
  return armed;
}

describe('initExportScheduler', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mockGetSettings.mockReset();
    mockAlarmsClear.mockReset();
    mockAlarmsClear.mockResolvedValue(true);
    mockAlarmsGet.mockReset();
    mockAlarmsGet.mockResolvedValue(undefined);
    mockAlarmsCreate.mockReset();
    mockAlarmsCreate.mockResolvedValue(undefined);
  });

  it('registers idle listener and 30-min fallback alarm for timing="idle"', async () => {
    mockGetSettings.mockResolvedValue({ local_markdown_export_timing: 'idle' });

    await initExportScheduler();

    expect(mockAlarmsCreate).toHaveBeenCalledWith(IDLE_FALLBACK_ALARM, { periodInMinutes: 30 });
    expect(mockAlarmsCreate).toHaveBeenCalledTimes(1);
    expect(mockAlarmsClear).not.toHaveBeenCalled();
    expect(mockOnStateChangedAddListener).toHaveBeenCalledWith(expect.any(Function));
  });

  it('registers only the daily alarm for timing="daily"', async () => {
    mockGetSettings.mockResolvedValue({ local_markdown_export_timing: 'daily' });

    await initExportScheduler();

    expect(mockAlarmsCreate).toHaveBeenCalledWith(
      DAILY_FLUSH_ALARM,
      expect.objectContaining({ periodInMinutes: 1440 })
    );
    expect(mockAlarmsCreate).toHaveBeenCalledTimes(1);
    expect(mockAlarmsCreate).not.toHaveBeenCalledWith(IDLE_FALLBACK_ALARM, expect.anything());
    expect(mockAlarmsClear).not.toHaveBeenCalled();
    expect(mockOnStateChangedAddListener).not.toHaveBeenCalled();
  });

  it('registers no alarms or listeners for timing="manual"', async () => {
    mockGetSettings.mockResolvedValue({ local_markdown_export_timing: 'manual' });

    await initExportScheduler();

    expect(mockAlarmsCreate).not.toHaveBeenCalled();
    expect(mockAlarmsClear.mock.calls.map(([name]) => name)).toEqual([
      IDLE_FALLBACK_ALARM,
      DAILY_FLUSH_ALARM,
    ]);
    expect(mockOnStateChangedAddListener).not.toHaveBeenCalled();
  });

  it('registers no standing alarm or listener for timing="immediate"', async () => {
    mockGetSettings.mockResolvedValue({ local_markdown_export_timing: 'immediate' });

    await initExportScheduler();

    expect(mockAlarmsCreate).not.toHaveBeenCalled();
    expect(mockAlarmsClear.mock.calls.map(([name]) => name)).toEqual([
      IDLE_FALLBACK_ALARM,
      DAILY_FLUSH_ALARM,
    ]);
    expect(mockOnStateChangedAddListener).not.toHaveBeenCalled();
  });

  it('keeps the existing idle alarm when initExportScheduler runs repeatedly for the same timing', async () => {
    mockGetSettings.mockResolvedValue({ local_markdown_export_timing: 'idle' });
    const armed = installStatefulAlarms([IDLE_FALLBACK_ALARM]);

    await initExportScheduler();
    await initExportScheduler();

    expect(armed.has(IDLE_FALLBACK_ALARM)).toBe(true);
    expect(mockAlarmsCreate).not.toHaveBeenCalled();
    expect(mockAlarmsClear).not.toHaveBeenCalled();
    expect(mockAlarmsGet).toHaveBeenCalledWith(IDLE_FALLBACK_ALARM);
    expect(mockAlarmsGet).toHaveBeenCalledWith(DAILY_FLUSH_ALARM);
  });

  it('keeps the existing daily alarm when initExportScheduler runs repeatedly for the same timing', async () => {
    mockGetSettings.mockResolvedValue({ local_markdown_export_timing: 'daily' });
    const armed = installStatefulAlarms([DAILY_FLUSH_ALARM]);

    await initExportScheduler();
    await initExportScheduler();

    expect(armed.has(DAILY_FLUSH_ALARM)).toBe(true);
    expect(mockAlarmsCreate).not.toHaveBeenCalled();
    expect(mockAlarmsClear).not.toHaveBeenCalled();
  });

  it('re-arms an idle alarm that went missing instead of stalling forever', async () => {
    mockGetSettings.mockResolvedValue({ local_markdown_export_timing: 'idle' });
    const armed = installStatefulAlarms([]);

    await initExportScheduler();

    expect(armed.has(IDLE_FALLBACK_ALARM)).toBe(true);
    expect(mockAlarmsCreate).toHaveBeenCalledWith(IDLE_FALLBACK_ALARM, { periodInMinutes: 30 });
    expect(mockAlarmsCreate).toHaveBeenCalledTimes(1);
  });

  it('leaves an armed immediate one-shot in place so a settings save cannot drop the buffered export', async () => {
    mockGetSettings.mockResolvedValue({ local_markdown_export_timing: 'immediate' });
    scheduleImmediateFlush();
    expect(mockAlarmsCreate).toHaveBeenCalledWith(
      IMMEDIATE_FLUSH_ALARM,
      expect.objectContaining({ when: expect.any(Number) })
    );
    mockAlarmsCreate.mockClear();

    await initExportScheduler();

    // scheduleImmediateFlush owns the one-shot; a re-init that cleared it would
    // hold the buffered entries back until the next recording.
    expect(mockAlarmsClear).not.toHaveBeenCalledWith(IMMEDIATE_FLUSH_ALARM);
    expect(mockAlarmsCreate).not.toHaveBeenCalled();
  });

  it('keeps a stale immediate one-shot when switching to daily (harmless overwrite)', async () => {
    mockGetSettings.mockResolvedValue({ local_markdown_export_timing: 'immediate' });
    scheduleImmediateFlush();
    expect(mockAlarmsCreate).toHaveBeenCalledWith(IMMEDIATE_FLUSH_ALARM, expect.any(Object));
    mockAlarmsCreate.mockClear();

    mockGetSettings.mockResolvedValue({ local_markdown_export_timing: 'daily' });
    await initExportScheduler();

    // The old one-shot may still fire once after the switch. Accepted: the
    // flush rewrites the same daily file with conflictAction: 'overwrite'.
    expect(mockAlarmsClear).not.toHaveBeenCalledWith(IMMEDIATE_FLUSH_ALARM);
    expect(mockAlarmsCreate).toHaveBeenCalledTimes(1);
    expect(mockAlarmsCreate).toHaveBeenCalledWith(
      DAILY_FLUSH_ALARM,
      expect.objectContaining({ periodInMinutes: 1440 })
    );
  });

  it('awaits the standing-alarm clears before creating the new alarm', async () => {
    mockGetSettings.mockResolvedValue({ local_markdown_export_timing: 'daily' });
    const clearedNames: string[] = [];
    let releaseClears = (): void => {};
    const pendingClears = new Promise<void>((resolve) => {
      releaseClears = resolve;
    });
    mockAlarmsGet.mockImplementation(async (name: string) =>
      name === IDLE_FALLBACK_ALARM ? ({ name } as chrome.alarms.Alarm) : undefined);
    mockAlarmsClear.mockImplementation((name: string) => {
      clearedNames.push(name);
      return pendingClears;
    });

    const init = initExportScheduler();
    // A macrotask turn lets the scheduler run through every already-resolved
    // await (settings read + both alarm gets); it must still be parked on the
    // pending clear.
    await drainMacrotask();
    expect(clearedNames).toEqual([IDLE_FALLBACK_ALARM]);
    expect(mockAlarmsCreate).not.toHaveBeenCalled();

    releaseClears();
    await init;

    expect(clearedNames).toEqual([IDLE_FALLBACK_ALARM]);
    expect(mockAlarmsCreate).toHaveBeenCalledWith(
      DAILY_FLUSH_ALARM,
      expect.objectContaining({ periodInMinutes: 1440 })
    );
  });

  it('clears the previous standing alarm on a timing change and creates the new one', async () => {
    mockGetSettings.mockResolvedValue({ local_markdown_export_timing: 'daily' });
    const armed = installStatefulAlarms([IDLE_FALLBACK_ALARM]);

    await initExportScheduler();

    expect(mockAlarmsClear).toHaveBeenCalledWith(IDLE_FALLBACK_ALARM);
    expect(mockAlarmsClear).toHaveBeenCalledTimes(1);
    expect(mockAlarmsCreate).toHaveBeenCalledTimes(1);
    expect(mockAlarmsCreate).toHaveBeenCalledWith(
      DAILY_FLUSH_ALARM,
      expect.objectContaining({ when: expect.any(Number), periodInMinutes: 1440 })
    );
    expect(armed.has(IDLE_FALLBACK_ALARM)).toBe(false);
    expect(armed.has(DAILY_FLUSH_ALARM)).toBe(true);
  });

  it('switches daily back to idle by clearing the daily alarm and creating the idle one', async () => {
    mockGetSettings.mockResolvedValue({ local_markdown_export_timing: 'idle' });
    const armed = installStatefulAlarms([DAILY_FLUSH_ALARM]);

    await initExportScheduler();

    expect(mockAlarmsClear).toHaveBeenCalledWith(DAILY_FLUSH_ALARM);
    expect(mockAlarmsClear).toHaveBeenCalledTimes(1);
    expect(mockAlarmsCreate).toHaveBeenCalledTimes(1);
    expect(mockAlarmsCreate).toHaveBeenCalledWith(IDLE_FALLBACK_ALARM, { periodInMinutes: 30 });
    expect(armed.has(DAILY_FLUSH_ALARM)).toBe(false);
    expect(armed.has(IDLE_FALLBACK_ALARM)).toBe(true);
    expect(mockOnStateChangedAddListener).toHaveBeenCalledTimes(1);
  });

  it.each([
    { from: IDLE_FALLBACK_ALARM, timing: 'manual' as const },
    { from: IDLE_FALLBACK_ALARM, timing: 'immediate' as const },
    { from: DAILY_FLUSH_ALARM, timing: 'manual' as const },
    { from: DAILY_FLUSH_ALARM, timing: 'immediate' as const },
  ])('clears standing alarms for $timing without creating one (existing: $from)', async ({ from, timing }) => {
    mockGetSettings.mockResolvedValue({ local_markdown_export_timing: timing });
    const armed = installStatefulAlarms([from]);

    await initExportScheduler();

    expect(mockAlarmsClear).toHaveBeenCalledWith(IDLE_FALLBACK_ALARM);
    expect(mockAlarmsClear).toHaveBeenCalledWith(DAILY_FLUSH_ALARM);
    expect(mockAlarmsCreate).not.toHaveBeenCalled();
    expect(armed.size).toBe(0);
    expect(mockOnStateChangedAddListener).not.toHaveBeenCalled();
  });

  it('clears only the standing alarms on a mode switch, with no listener left behind', async () => {
    mockGetSettings.mockResolvedValue({ local_markdown_export_timing: 'manual' });

    await initExportScheduler();

    expect(mockAlarmsClear.mock.calls.map(([name]) => name)).toEqual([
      IDLE_FALLBACK_ALARM,
      DAILY_FLUSH_ALARM,
    ]);
    expect(mockAlarmsCreate).not.toHaveBeenCalled();
    expect(mockOnStateChangedAddListener).not.toHaveBeenCalled();
  });

  it('never accumulates idle listeners across repeated init calls', async () => {
    mockGetSettings.mockResolvedValue({ local_markdown_export_timing: 'idle' });
    installStatefulAlarms([IDLE_FALLBACK_ALARM]);

    await initExportScheduler();
    await initExportScheduler();
    await initExportScheduler();

    // Same named handler every time, always removed before it is re-added
    // (the first init removes a stale handler from a previous SW generation,
    // which is a no-op): the net registration count stays 1 no matter how
    // often settings saves or connection tests re-run the scheduler.
    expect(mockOnStateChangedAddListener).toHaveBeenCalledTimes(3);
    expect(mockOnStateChangedRemoveListener).toHaveBeenCalledTimes(3);
    const registered = mockOnStateChangedAddListener.mock.calls.map(([fn]) => fn);
    expect(registered[0]).toBe(registered[1]);
    expect(registered[1]).toBe(registered[2]);
    expect(mockOnStateChangedRemoveListener.mock.calls[2]?.[0]).toBe(registered[2]);
  });

  it('removes a stale idle listener when the mode switches away from idle', async () => {
    mockGetSettings.mockResolvedValue({ local_markdown_export_timing: 'idle' });
    await initExportScheduler();
    expect(mockOnStateChangedAddListener).toHaveBeenCalledTimes(1);

    mockGetSettings.mockResolvedValue({ local_markdown_export_timing: 'daily' });
    await initExportScheduler();

    expect(mockOnStateChangedRemoveListener).toHaveBeenCalledTimes(2);
    expect(mockOnStateChangedRemoveListener.mock.calls[1]?.[0]).toBe(
      mockOnStateChangedAddListener.mock.calls[0]?.[0]
    );
    expect(mockOnStateChangedAddListener).toHaveBeenCalledTimes(1);
  });

  it('leaves alarms and listeners untouched when reading settings fails', async () => {
    mockGetSettings.mockRejectedValue(new Error('settings down'));

    await expect(initExportScheduler()).rejects.toThrow('settings down');

    expect(mockAlarmsGet).not.toHaveBeenCalled();
    expect(mockAlarmsClear).not.toHaveBeenCalled();
    expect(mockAlarmsCreate).not.toHaveBeenCalled();
    expect(mockOnStateChangedRemoveListener).not.toHaveBeenCalled();
    expect(mockOnStateChangedAddListener).not.toHaveBeenCalled();
  });

  it('propagates chrome.alarms.get failures without mutating alarms', async () => {
    mockGetSettings.mockResolvedValue({ local_markdown_export_timing: 'daily' });
    mockAlarmsGet.mockRejectedValue(new Error('alarms unavailable'));

    await expect(initExportScheduler()).rejects.toThrow('alarms unavailable');

    expect(mockAlarmsClear).not.toHaveBeenCalled();
    expect(mockAlarmsCreate).not.toHaveBeenCalled();
    expect(mockOnStateChangedRemoveListener).not.toHaveBeenCalled();
  });

  it('propagates chrome.alarms.clear failures without creating the new alarm', async () => {
    mockGetSettings.mockResolvedValue({ local_markdown_export_timing: 'daily' });
    mockAlarmsGet.mockImplementation(async (name: string) =>
      name === IDLE_FALLBACK_ALARM ? ({ name } as chrome.alarms.Alarm) : undefined);
    mockAlarmsClear.mockRejectedValue(new Error('alarm clear failed'));

    await expect(initExportScheduler()).rejects.toThrow('alarm clear failed');

    expect(mockAlarmsCreate).not.toHaveBeenCalled();
  });

  it('propagates chrome.alarms.create failures and does not attach the idle listener', async () => {
    mockGetSettings.mockResolvedValue({ local_markdown_export_timing: 'idle' });
    mockAlarmsCreate.mockRejectedValue(new Error('alarm create failed'));

    await expect(initExportScheduler()).rejects.toThrow('alarm create failed');

    expect(mockOnStateChangedAddListener).not.toHaveBeenCalled();
  });
});

describe('ensureDailyFlushArmed (recording-side arm-only)', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mockAlarmsClear.mockReset();
    mockAlarmsGet.mockReset();
    mockAlarmsGet.mockResolvedValue(undefined);
    mockAlarmsCreate.mockReset();
    mockAlarmsCreate.mockResolvedValue(undefined);
  });

  it('arms the daily alarm with a midnight when when unarmed', async () => {
    mockAlarmsGet.mockResolvedValue(undefined);

    await ensureDailyFlushArmed();

    expect(mockAlarmsGet).toHaveBeenCalledWith(DAILY_FLUSH_ALARM);
    expect(mockAlarmsCreate).toHaveBeenCalledTimes(1);
    expect(mockAlarmsCreate).toHaveBeenCalledWith(
      DAILY_FLUSH_ALARM,
      expect.objectContaining({ when: expect.any(Number), periodInMinutes: 1440 })
    );
  });

  it('leaves an armed daily alarm untouched so the midnight when survives recordings', async () => {
    mockAlarmsGet.mockResolvedValue({ name: DAILY_FLUSH_ALARM } as chrome.alarms.Alarm);

    await ensureDailyFlushArmed();

    expect(mockAlarmsCreate).not.toHaveBeenCalled();
  });
});
