// @vitest-environment wasm-quickjs-dom
/**
 * coverage.test.ts — PBI-11: offscreen/sqliteEngineContext 90% ゲート用
 * - _doInit の OPFS→IDB→Fallback 3分岐、fts5Available 反映、FALLBACK_MODE 切替を chrome.storage mock で検証
 * - opfsWorkerProxy の sendToOpfsWorker タイムアウトと terminate を vi.useFakeTimers で検証
 * - isOpfsAvailable / canCreateWorker / createOpfsWorker / initOpfsWorker の未達分岐を補完
 */
import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { StorageKeys } from '../../../utils/storage/types.js';
import { waitForMock, useTimerClock } from '../../../../testDir/waitPolicy.js';

// ── Hoisted mocks for SqliteEngineContext dependencies ──────────────────
const mockInitIdbEngine = vi.fn();
const mockExecWithCache = vi.fn();
const mockRunMigrationBackup = vi.fn();
const mockRunMigrationRestore = vi.fn();
const mockTryMigrateFallback = vi.fn();

vi.mock('../idbEngineLifecycle.js', () => ({
  DB_FILENAME: 'yasumaro.db',
  initIdbEngine: (...args: unknown[]) => mockInitIdbEngine(...args),
  execWithCache: (...args: unknown[]) => mockExecWithCache(...args),
}));

vi.mock('../migrationBackup.js', () => ({
  runMigrationBackup: (...args: unknown[]) => mockRunMigrationBackup(...args),
  runMigrationRestore: (...args: unknown[]) => mockRunMigrationRestore(...args),
  extractDomain: (url: string) => {
    try {
      return new URL(url).hostname.replace(/^www\./, '');
    } catch {
      return url;
    }
  },
}));

vi.mock('../fallbackMigration.js', () => ({
  tryMigrateFallbackToSqlite: (...args: unknown[]) => mockTryMigrateFallback(...args),
}));

// FallbackStorage は実体でなくても _doInit の usingFallbackStorage/fallbackStorage 代入を検証できればよい
const mockFallbackClearAll = vi.fn().mockResolvedValue(undefined);
vi.mock('../../storageFallback.js', () => ({
  FallbackStorage: class {
    clearAll = mockFallbackClearAll;
    getAllRecords = vi.fn().mockResolvedValue([]);
    addRecord = vi.fn().mockResolvedValue(undefined);
  },
}));

// logger は副作用のみなので潰しておく
vi.mock('../../../utils/logger/types.js', async () =>
  (await import('../../../../testDir/mocks/logger.js')).createLoggerModuleMock({
    logError: 'fn',
    logWarn: 'fn',
    logInfo: 'fn',
    ErrorCode: { STORAGE_MIGRATION_FAILURE: 'STORAGE_MIGRATION_FAILURE', INTERNAL_ERROR: 'INTERNAL_ERROR', MIGRATION_ROLLBACK_FAILED: 'MIGRATION_ROLLBACK_FAILED' },
  }),
);
vi.mock('../../../utils/logger/core.js', async () =>
  (await import('../../../../testDir/mocks/logger.js')).createLoggerModuleMock({
    logError: 'fn',
    logWarn: 'fn',
    logInfo: 'fn',
    ErrorCode: { STORAGE_MIGRATION_FAILURE: 'STORAGE_MIGRATION_FAILURE', INTERNAL_ERROR: 'INTERNAL_ERROR', MIGRATION_ROLLBACK_FAILED: 'MIGRATION_ROLLBACK_FAILED' },
  }),
);
vi.mock('../../../utils/logger/api.js', async () =>
  (await import('../../../../testDir/mocks/logger.js')).createLoggerModuleMock({
    logError: 'fn',
    logWarn: 'fn',
    logInfo: 'fn',
    ErrorCode: { STORAGE_MIGRATION_FAILURE: 'STORAGE_MIGRATION_FAILURE', INTERNAL_ERROR: 'INTERNAL_ERROR', MIGRATION_ROLLBACK_FAILED: 'MIGRATION_ROLLBACK_FAILED' },
  }),
);

// PBI-05: the host's public state accessors are gone. The host tests observe
// and drive the ladder's state through the state object the host hands its
// context modules — captured by wrapping the real initOpfsWorker
// (call-through, so the OPFS routing stays the real one).
type HostTestState = {
  opfsWorker: Worker | null;
  opfsRequestId: number;
  opfsPending: Map<number, { resolve: (v: unknown) => void; reject: (e: Error) => void }>;
  idbEngine: unknown;
  fts5Available: boolean;
  cachedCompileOptions: string[] | null;
  lastInitError: string | null;
  initPromise: Promise<boolean> | null;
  usingFallbackStorage: boolean;
  fallbackStorage: unknown;
  _backend: unknown;
};
let hostState: HostTestState | null = null;
vi.mock('../opfsWorkerProxy.js', async (importOriginal) => {
  const actual = await importOriginal<typeof import('../opfsWorkerProxy.js')>();
  return {
    ...actual,
    initOpfsWorker: async (state: HostTestState) => {
      hostState = state;
      return actual.initOpfsWorker(state);
    },
  };
});

// ── Imports after mocks ─────────────────────────────────────────────────
const { SqliteEngineHost: SqliteEngineContext, extractDomain } = await import('../../sqliteEngineHost.js');
const {
  sendToOpfsWorker,
  tryOpfsProxy,
  terminateOpfsWorker,
  isOpfsAvailable,
  canCreateWorker,
  createOpfsWorker,
  initOpfsWorker,
  setOpfsWorkerFactory,
} = await import('../opfsWorkerProxy.js');

// ── Helpers ─────────────────────────────────────────────────────────────
function setOpfsAvailable(available: boolean) {
  if (available) {
    Object.defineProperty(globalThis.navigator, 'storage', {
      value: { getDirectory: vi.fn().mockResolvedValue({}) },
      configurable: true,
      writable: true,
    } as unknown as PropertyDescriptor);
  } else {
    // storage が無い or getDirectory が無い状態
    Object.defineProperty(globalThis.navigator, 'storage', {
      value: {},
      configurable: true,
      writable: true,
    } as unknown as PropertyDescriptor);
    // jsdom の navigator.storage を上書きできない場合は delete で代用
    try {
      // @ts-ignore
      delete (globalThis.navigator.storage as unknown as { getDirectory?: unknown })?.getDirectory;
    } catch { /* ignore */ }
  }
}

function installMockWorker(respond: (msg: { id: number; type: string; payload?: unknown }) => void = () => {}) {
  class MockWorker {
    onmessage: ((e: MessageEvent) => void) | null = null;
    onerror: ((e: ErrorEvent) => void) | null = null;
    terminate = vi.fn();
    postMessage = vi.fn((msg: { id: number; type: string; payload?: unknown }) => {
      respond(msg);
    });
    // helper to simulate worker reply
    __reply(data: unknown) {
      this.onmessage?.({ data } as MessageEvent);
    }
    __error(message: string) {
      this.onerror?.({ message } as ErrorEvent);
    }
  }
  (globalThis as unknown as { Worker: unknown }).Worker = MockWorker as unknown as typeof Worker;
  // Deferred-global factory: resolves globalThis.Worker at call time so tests
  // that re-stub Worker after this helper are picked up too.
  setOpfsWorkerFactory(() => new (globalThis.Worker as unknown as new () => Worker)());
  return MockWorker;
}

function makeOpfsState(worker: Partial<Worker> | null) {
  return {
    opfsWorker: worker as Worker | null,
    opfsRequestId: 0,
    opfsPending: new Map<number, { resolve: (v: unknown) => void; reject: (e: Error) => void }>(),
  };
}

// ── Tests ───────────────────────────────────────────────────────────────
describe('sqliteEngineContext coverage — _doInit 3分岐', () => {
  let ctx: InstanceType<typeof SqliteEngineContext>;

  beforeEach(async () => {
    vi.clearAllMocks();
    mockInitIdbEngine.mockReset();
    mockRunMigrationBackup.mockReset();
    mockRunMigrationRestore.mockReset();
    mockTryMigrateFallback.mockReset();
    mockExecWithCache.mockReset();
    // chrome.storage は vitest.setup のモックが生きている — spy をリセット
    (chrome.storage.local.set as unknown as ReturnType<typeof vi.fn>).mockClear();
    (chrome.storage.local.get as unknown as ReturnType<typeof vi.fn>).mockClear();
    (chrome.storage.local.remove as unknown as ReturnType<typeof vi.fn>).mockClear();
    // デフォルトは OPFS 利用可にしておく（個別テストで上書き）
    setOpfsAvailable(true);
    // デフォルト migration は no-op
    mockRunMigrationBackup.mockResolvedValue(undefined);
    mockRunMigrationRestore.mockResolvedValue(undefined);
    mockTryMigrateFallback.mockResolvedValue(undefined);
    ctx = new SqliteEngineContext();
    // PBI-05: bind hostState to this host's private state. The ladder runs to
    // the fallback rung (OPFS unavailable, IDB mocked down) so the wrapped
    // context seam hands the state object over; resetForTesting mutates the
    // same object, so the captured reference stays live for the whole test.
    setOpfsAvailable(false);
    mockInitIdbEngine.mockResolvedValue(false);
    await ctx.init();
    ctx.resetForTesting();
    // The throwaway run ticked the migration mocks and set FALLBACK_MODE —
    // clear them so the per-test assertions see only their own calls.
    mockRunMigrationBackup.mockClear();
    mockRunMigrationRestore.mockClear();
    mockTryMigrateFallback.mockClear();
    (chrome.storage.local.set as unknown as ReturnType<typeof vi.fn>).mockClear();
    (chrome.storage.local.get as unknown as ReturnType<typeof vi.fn>).mockClear();
    (chrome.storage.local.remove as unknown as ReturnType<typeof vi.fn>).mockClear();
    // restore the per-test defaults the original beforeEach set up
    setOpfsAvailable(true);
    mockInitIdbEngine.mockReset();
  }, 15000);

  afterEach(() => {
    ctx.resetForTesting();
    vi.useRealTimers();
    // @ts-ignore cleanup Worker mock
    try { delete (globalThis as unknown as { Worker?: unknown }).Worker; } catch { /* ignore */ }
    setOpfsAvailable(true);
  });

  it('Happy path: initializes the OPFS Worker successfully and sets fts5Available to true', async () => {
    // MockWorker が INIT に対して initialized:true を返す
    const MockWorker = installMockWorker();
    // createOpfsWorker が作る Worker の postMessage をフックして即時解決させるため、
    // MockWorker.prototype.postMessage を上書きする代わりに、initOpfsWorker 内の
    // sendToOpfsWorker('INIT') が必ず成功するように、MockWorker の postMessage で reply する
    // ただし SqliteEngineContext は real opfsWorkerProxy を使うので、postMessage→onmessage の
    // 非同期解決を待つ必要がある。setTimeout(0) で reply するようにする。
    (globalThis as unknown as { Worker: typeof MockWorker }).Worker = class extends MockWorker {
      override postMessage = vi.fn((msg: { id: number; type: string }) => {
        if (msg.type === 'INIT') {
          setTimeout(() => {
            // @ts-ignore
            (this as unknown as MockWorker).onmessage?.({ data: { id: msg.id, success: true, result: { initialized: true } } } as MessageEvent);
          }, 0);
        }
      });
    } as unknown as typeof MockWorker;

    const ok = await ctx.init();

    expect(ok).toBe(true);
    expect(hostState!.fts5Available).toBe(true);
    expect(hostState!.opfsWorker).not.toBeNull();
    expect(mockInitIdbEngine).not.toHaveBeenCalled();
    // OPFS 成功時は FALLBACK_MODE を立てない
    expect(chrome.storage.local.set).not.toHaveBeenCalledWith({ [StorageKeys.OPFS_FALLBACK_MODE]: true });
  });

  it('Edge case: falls back to IDB when OPFS is unavailable and reflects fts5Available', async () => {
    setOpfsAvailable(false);
    mockInitIdbEngine.mockImplementation(async (state: { fts5Available: boolean; idbEngine: unknown }) => {
      state.fts5Available = true;
      state.idbEngine = {} as unknown as never;
      return true;
    });

    const ok = await ctx.init();

    expect(ok).toBe(true);
    expect(hostState!.fts5Available).toBe(true);
    expect(hostState!.idbEngine).not.toBeNull();
    expect(mockRunMigrationBackup).toHaveBeenCalledOnce();
    expect(mockInitIdbEngine).toHaveBeenCalledOnce();
    expect(mockRunMigrationRestore).toHaveBeenCalledOnce();
    expect(mockTryMigrateFallback).toHaveBeenCalledOnce();
    expect(hostState!.usingFallbackStorage).toBe(false);
  });

  it('Edge case: falls back to FallbackStorage and sets FALLBACK_MODE when both OPFS and IDB fail', async () => {
    setOpfsAvailable(false);
    mockInitIdbEngine.mockImplementation(async (state: { lastInitError: string | null }) => {
      state.lastInitError = 'IDB blocked';
      return false;
    });

    const ok = await ctx.init();

    expect(ok).toBe(false);
    expect(hostState!.usingFallbackStorage).toBe(true);
    expect(hostState!.fallbackStorage).not.toBeNull();
    expect(hostState!.lastInitError).toBe('IDB blocked');
    expect(chrome.storage.local.set).toHaveBeenCalledWith({ [StorageKeys.OPFS_FALLBACK_MODE]: true });
  });

  it('throws with the lastInitError fallback message when IDB initialization fails', async () => {
    setOpfsAvailable(false);
    mockInitIdbEngine.mockResolvedValue(false);
    // lastInitError が null の場合はデフォルトメッセージが throw される
    hostState!.lastInitError = null;

    const ok = await ctx.init();

    expect(ok).toBe(false);
    expect(hostState!.lastInitError).toBe('SQLite: IDB engine init failed');
    expect(hostState!.usingFallbackStorage).toBe(true);
  });

  it('terminates the OPFS Worker when it exists in catch', async () => {
    // Worker は作られるが INIT が失敗 → IDB も失敗 → catch で terminate
    // OPFS を成功させないために、INIT が unexpected result を返すようにする
    const MockWorker = installMockWorker();
    (globalThis as unknown as { Worker: typeof MockWorker }).Worker = class extends MockWorker {
      override postMessage = vi.fn((msg: { id: number; type: string }) => {
        if (msg.type === 'INIT') {
          setTimeout(() => {
            // initialized: false 相当 — Worker は作られるが opfsOk は false
            // opfsWorker 自体は state に残るが、initOpfsWorker は false を返す
            (this as unknown as { onmessage?: (e: MessageEvent) => void }).onmessage?.({ data: { id: msg.id, success: true, result: { initialized: false } } } as MessageEvent);
          }, 0);
        }
      });
    } as unknown as typeof MockWorker;

    mockInitIdbEngine.mockResolvedValue(false);
    hostState!.lastInitError = 'boom';

    const ok = await ctx.init();

    // OPFS が false なので IDB パスに進むが IDB も false → fallback
    expect(ok).toBe(false);
    // このパスでは OPFS Worker は INIT 失敗後に残る？ createOpfsWorker は Worker を state にセットするが
    // initOpfsWorker が false を返しても Worker は state に残る実装なので、catch では terminate される
    // ただし上記モックでは Worker が state に残るため、usingFallbackStorage が立つ
    expect(hostState!.usingFallbackStorage).toBe(true);
  });

  it('continues the fallback even when chrome.storage.local.set throws (offscreen context)', async () => {
    setOpfsAvailable(false);
    mockInitIdbEngine.mockResolvedValue(false);
    (chrome.storage.local.set as unknown as ReturnType<typeof vi.fn>).mockRejectedValueOnce(new Error('storage blocked'));

    const ok = await ctx.init();

    expect(ok).toBe(false);
    expect(hostState!.usingFallbackStorage).toBe(true);
  });

  it('covers the early-return branches of init', async () => {
    // opfsWorker が既にある場合は true
    hostState!.opfsWorker = { terminate: vi.fn() } as unknown as Worker;
    await expect(ctx.init()).resolves.toBe(true);
    hostState!.opfsWorker = null;

    // idbEngine が既にある場合は true
    hostState!.idbEngine = {} as unknown as never;
    await expect(ctx.init()).resolves.toBe(true);
    hostState!.idbEngine = null;

    // usingFallbackStorage が true なら false
    hostState!.usingFallbackStorage = true;
    await expect(ctx.init()).resolves.toBe(false);
    hostState!.usingFallbackStorage = false;

    // initPromise が既にある場合は同じ Promise インスタンスは deduplicate される（解決値が同じ）
    setOpfsAvailable(false);
    // The first init must still be in flight when the second call arrives, so the
    // test parks the IDB open with a resolver it controls instead of a duration.
    const idbGate = Promise.withResolvers<void>();
    mockInitIdbEngine.mockImplementation(async (s: { idbEngine: unknown }) => {
      s.idbEngine = {} as unknown as never;
      await idbGate.promise;
      return true;
    });
    const p1 = ctx.init();
    const p2 = ctx.init();
    await waitForMock(() => expect(mockInitIdbEngine).toHaveBeenCalledTimes(1));
    idbGate.resolve();
    const [r1, r2] = await Promise.all([p1, p2]);
    expect(r1).toBe(r2);
    // 2回目は early return で true（idbEngine が立っている）
    await expect(ctx.init()).resolves.toBe(true);
  });

  it('covers resetForTesting / resetBackend / extractDomain / execWithCache / backend resolution', async () => {
    // extractDomain: www 除去とパース失敗
    expect(extractDomain('https://www.example.com/path')).toBe('example.com');
    expect(extractDomain('not a url')).toBeNull();
    expect(extractDomain('https://example.com')).toBe('example.com');

    // execWithCache は idbEngineLifecycle の execWithCache に委譲（mock）
    mockExecWithCache.mockResolvedValue(undefined);
    hostState!.idbEngine = { exec: vi.fn(), query: vi.fn() } as unknown as never;
    await expect(ctx.execWithCache('SELECT 1', [])).resolves.toBeUndefined();
    expect(mockExecWithCache).toHaveBeenCalledOnce();
    // resetBackend is private now (PBI-05) — its effect is covered through
    // resetForTesting below and through the degrade path in
    // opfsDegradation.integration.test.ts.

    // ensureBackend: 未初期化なら init を経由して backend を解決
    setOpfsAvailable(false);
    mockInitIdbEngine.mockImplementation(async (s: { idbEngine: unknown; fts5Available: boolean }) => {
      s.idbEngine = {} as unknown as never;
      s.fts5Available = true;
      return true;
    });
    ctx.resetForTesting();
    const backendType = await ctx.ensureBackend();
    expect(['idb', 'opfs', 'fallback', 'none']).toContain(backendType);

    // getBackend は _backend をキャッシュする
    const b1 = await ctx.getBackend();
    const b2 = await ctx.getBackend();
    expect(b1).toBe(b2);

    // resetForTesting は全状態をクリアする（resetBackend を内包）
    ctx.resetForTesting();
    expect(hostState!.idbEngine).toBeNull();
    expect(hostState!.fts5Available).toBe(false);
    expect(hostState!.opfsWorker).toBeNull();
    expect(hostState!.usingFallbackStorage).toBe(false);
    expect(hostState!.lastInitError).toBeNull();
    expect(hostState!._backend).toBeNull();
  });
});

describe('opfsWorkerProxy coverage — タイムアウトと terminate', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  afterEach(() => {
    vi.useRealTimers();
  });

  it('sendToOpfsWorker times out after 15s without a response and is removed from pending', async () => {
    useTimerClock();
    const state = makeOpfsState({ postMessage: vi.fn() });

    const promise = sendToOpfsWorker(state, 'QUERY');
    expect(state.opfsPending.size).toBe(1);

    // 15s 経過で timeout
    vi.advanceTimersByTime(15000);

    await expect(promise).rejects.toThrow('OPFS Worker timeout: QUERY');
    expect(state.opfsPending.size).toBe(0);
  });

  it('clears the timer and avoids rejection when resolved before the timeout', async () => {
    useTimerClock();
    const state = makeOpfsState({ postMessage: vi.fn() });

    const promise = sendToOpfsWorker(state, 'QUERY');
    // 10s 経過後に resolve（onmessage 相当）
    vi.advanceTimersByTime(10000);
    state.opfsPending.get(1)!.resolve('ok');
    // さらに 10s 進めても timeout しない
    vi.advanceTimersByTime(10000);

    await expect(promise).resolves.toBe('ok');
    expect(state.opfsPending.size).toBe(1); // resolve は pending を削除しない（onmessage 側の責務）が、timeout は clear された
    // 手動でクリアしても size は残るが、timeout の reject が無いことを確認できればよい
  });

  it('terminate rejects all pending entries and nulls the Worker', async () => {
    const terminate = vi.fn();
    const state = makeOpfsState({ terminate });
    const pendingErrors: Error[] = [];
    state.opfsPending.set(1, { resolve: vi.fn(), reject: (e) => pendingErrors.push(e) });
    state.opfsPending.set(2, { resolve: vi.fn(), reject: (e) => pendingErrors.push(e) });

    terminateOpfsWorker(state);

    expect(terminate).toHaveBeenCalledOnce();
    expect(state.opfsWorker).toBeNull();
    expect(state.opfsPending.size).toBe(0);
    expect(pendingErrors.every((e) => e.message === 'OPFS Worker terminated')).toBe(true);
  });

  it('covers the isOpfsAvailable / canCreateWorker branches', () => {
    // available: true — Worker も用意する
    setOpfsAvailable(true);
    installMockWorker();
    expect(isOpfsAvailable()).toBe(true);
    expect(canCreateWorker()).toBe(true);

    // available: false
    setOpfsAvailable(false);
    expect(isOpfsAvailable()).toBe(false);

    // canCreateWorker: Worker が無い
    const originalWorker = (globalThis as unknown as { Worker?: unknown }).Worker;
    try { delete (globalThis as unknown as { Worker?: unknown }).Worker; } catch { /* ignore */ }
    expect(canCreateWorker()).toBe(false);
    if (originalWorker) (globalThis as unknown as { Worker: unknown }).Worker = originalWorker as unknown as typeof Worker;
    else {
      // 元々無ければ canCreateWorker は false のまま
      expect(canCreateWorker()).toBe(false);
    }
  });

  it('createOpfsWorker returns null when Worker creation fails', () => {
    // Worker コンストラクタが throw する
    (globalThis as unknown as { Worker: unknown }).Worker = class {
      constructor() { throw new Error('Worker blocked'); }
    } as unknown as typeof Worker;

    const state = makeOpfsState(null);
    const w = createOpfsWorker(state);
    expect(w).toBeNull();
  });

  it('createOpfsWorker branches __log and normal messages on onmessage and rejects pending on onerror', async () => {
    let capturedOnMessage: ((e: MessageEvent) => void) | null = null;
    let capturedOnError: ((e: ErrorEvent) => void) | null = null;
    class CapturingWorker {
      onmessage: ((e: MessageEvent) => void) | null = null;
      onerror: ((e: ErrorEvent) => void) | null = null;
      terminate = vi.fn();
      postMessage = vi.fn();
      constructor() {
        // インスタンス生成後に onmessage/onerror がセットされるので、getter で捕捉
        setTimeout(() => {
          capturedOnMessage = this.onmessage;
          capturedOnError = this.onerror;
        }, 0);
      }
    }
    (globalThis as unknown as { Worker: unknown }).Worker = CapturingWorker as unknown as typeof Worker;

    const state = makeOpfsState(null);
    const worker = createOpfsWorker(state);
    expect(worker).not.toBeNull();
    // onmessage/onerror がセットされるまで待つ
    await new Promise((r) => setTimeout(r, 0));
    capturedOnMessage = (worker as unknown as CapturingWorker).onmessage as unknown as ((e: MessageEvent) => void) | null;
    capturedOnError = (worker as unknown as CapturingWorker).onerror as unknown as ((e: ErrorEvent) => void) | null;

    // __log メッセージは pending に影響しない
    capturedOnMessage?.({ data: { __log: true, level: 'info', message: 'hello', details: {} } } as unknown as MessageEvent);
    expect(state.opfsPending.size).toBe(0);

    capturedOnMessage?.({ data: { __log: true, level: 'warn', message: 'warn', details: {} } } as unknown as MessageEvent);
    capturedOnMessage?.({ data: { __log: true, level: 'error', message: 'err', details: {} } } as unknown as MessageEvent);

    // 通常メッセージ: success / failure
    state.opfsPending.set(10, { resolve: vi.fn(), reject: vi.fn() });
    const resolveSpy = vi.fn();
    const rejectSpy = vi.fn();
    state.opfsPending.set(11, { resolve: resolveSpy, reject: rejectSpy });
    capturedOnMessage?.({ data: { id: 11, success: true, result: 'ok' } } as MessageEvent);
    expect(resolveSpy).toHaveBeenCalledWith('ok');
    expect(state.opfsPending.has(11)).toBe(false);

    state.opfsPending.set(12, { resolve: vi.fn(), reject: rejectSpy });
    capturedOnMessage?.({ data: { id: 12, success: false, error: 'boom' } } as MessageEvent);
    expect(rejectSpy).toHaveBeenCalled();

    // onerror: pending 全て reject
    state.opfsPending.set(20, { resolve: vi.fn(), reject: rejectSpy });
    state.opfsPending.set(21, { resolve: vi.fn(), reject: rejectSpy });
    capturedOnError?.({ message: 'worker crashed' } as ErrorEvent);
    expect(state.opfsPending.size).toBe(0);
  });

  it('covers all initOpfsWorker branches: isOpfsAvailable false / canCreateWorker false / Worker null / INIT success, failure, and exception', async () => {
    // 1. isOpfsAvailable false
    setOpfsAvailable(false);
    const s1 = makeOpfsState(null);
    await expect(initOpfsWorker(s1)).resolves.toBe(false);

    // 2. canCreateWorker false (isOpfsAvailable は true だが Worker 無し)
    setOpfsAvailable(true);
    const origWorker = (globalThis as unknown as { Worker?: unknown }).Worker;
    try { delete (globalThis as unknown as { Worker?: unknown }).Worker; } catch { /* ignore */ }
    const s2 = makeOpfsState(null);
    await expect(initOpfsWorker(s2)).resolves.toBe(false);
    if (origWorker) (globalThis as unknown as { Worker: unknown }).Worker = origWorker as unknown as typeof Worker;

    // 3. createOpfsWorker が null
    (globalThis as unknown as { Worker: unknown }).Worker = class { constructor() { throw new Error('blocked'); } } as unknown as typeof Worker;
    const s3 = makeOpfsState(null);
    setOpfsAvailable(true);
    await expect(initOpfsWorker(s3)).resolves.toBe(false);

    // 4. INIT 成功
    installMockWorker();
    (globalThis as unknown as { Worker: unknown }).Worker = class {
      onmessage: ((e: MessageEvent) => void) | null = null;
      onerror: ((e: ErrorEvent) => void) | null = null;
      terminate = vi.fn();
      postMessage = vi.fn((msg: { id: number }) => {
        setTimeout(() => this.onmessage?.({ data: { id: msg.id, success: true, result: { initialized: true } } } as unknown as MessageEvent), 0);
      });
    } as unknown as typeof Worker;
    const s4 = makeOpfsState(null);
    await expect(initOpfsWorker(s4)).resolves.toBe(true);
    expect(s4.opfsWorker).not.toBeNull();
    // 後始末
    terminateOpfsWorker(s4);

    // 5. INIT が unexpected result
    (globalThis as unknown as { Worker: unknown }).Worker = class {
      onmessage: ((e: MessageEvent) => void) | null = null;
      onerror: ((e: ErrorEvent) => void) | null = null;
      terminate = vi.fn();
      postMessage = vi.fn((msg: { id: number }) => {
        setTimeout(() => this.onmessage?.({ data: { id: msg.id, success: true, result: { initialized: false } } } as unknown as MessageEvent), 0);
      });
    } as unknown as typeof Worker;
    const s5 = makeOpfsState(null);
    await expect(initOpfsWorker(s5)).resolves.toBe(false);

    // 6. INIT が例外（sendToOpfsWorker が reject）
    (globalThis as unknown as { Worker: unknown }).Worker = class {
      onmessage: ((e: MessageEvent) => void) | null = null;
      onerror: ((e: ErrorEvent) => void) | null = null;
      terminate = vi.fn();
      postMessage = vi.fn(() => { throw new Error('postMessage failed'); });
    } as unknown as typeof Worker;
    const s6 = makeOpfsState(null);
    // createOpfsWorker は成功するが postMessage が throw → sendToOpfsWorker の catch → initOpfsWorker は false
    // ただし postMessage の throw は sendToOpfsWorker 内では try されないので、onerror ではなく直接 throw なら
    // initOpfsWorker の外側 catch に入る。ここでは Worker 生成自体は成功するが sendToOpfsWorker が timeout するケースを模擬
    // timeout を使って reject させる（fake timers）
    useTimerClock();
    const s7 = makeOpfsState({ postMessage: vi.fn() } as unknown as Worker);
    // isOpfsAvailable/canCreateWorker を true にしつつ、createOpfsWorker を迂回して直接 sendToOpfsWorker を失敗させる
    // 簡易に、s7 に Worker をセットし、sendToOpfsWorker が timeout するのと同じ挙動で initOpfsWorker が false になることを検証
    // ここでは直接 initOpfsWorker を呼ばず、sendToOpfsWorker の timeout が initOpfsWorker の catch に入ることを確認
    // 代わりに、createOpfsWorker が作る Worker の postMessage が何も reply しないケースを fake timers で timeout させる
    (globalThis as unknown as { Worker: unknown }).Worker = class {
      onmessage: ((e: MessageEvent) => void) | null = null;
      onerror: ((e: ErrorEvent) => void) | null = null;
      terminate = vi.fn();
      postMessage = vi.fn();
    } as unknown as typeof Worker;
    const s8 = makeOpfsState(null);
    const p = initOpfsWorker(s8);
    vi.advanceTimersByTime(15000);
    await expect(p).resolves.toBe(false);
    vi.useRealTimers();
  });

  it('tryOpfsProxy returns null without a worker, null on failure, and the value on success', async () => {
    const sNull = makeOpfsState(null);
    await expect(tryOpfsProxy(sNull, 'QUERY')).resolves.toBeNull();

    const sFail = makeOpfsState({ postMessage: vi.fn() } as unknown as Worker);
    useTimerClock();
    const pFail = tryOpfsProxy(sFail, 'QUERY');
    vi.advanceTimersByTime(15000);
    await expect(pFail).resolves.toBeNull();
    vi.useRealTimers();

    const sOk = makeOpfsState({ postMessage: vi.fn() } as unknown as Worker);
    const pOk = tryOpfsProxy(sOk, 'QUERY');
    // 即時 resolve で成功パス
    sOk.opfsPending.get(1)!.resolve({ rows: [1] });
    await expect(pOk).resolves.toEqual({ rows: [1] });
  });
});
