import { useTimerClock } from '../../../../testDir/waitPolicy.js';
import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import {
  createFetchUrlHandler,
  createContentCleansingExecutedHandler,
  createCheckDomainHandler,
  createGetPrivacyCacheHandler,
  createActivityUpdateHandler,
  createSessionLockRequestHandler,
  createPingHandler,
  createRefreshLocalMarkdownSchedulerHandler,
  createConsentStateChangedHandler,
  createGenerateReviewSummaryHandler,
  createLogForwardHandler,
} from '../systemHandlers.js';

vi.mock('../../../utils/fetch.js', async (importOriginal) => {
  // PBI 2026-10-19-05: keep the real redirect policy and its injection seam so
  // the handler is asserted against the single declaration.
  const actual = await importOriginal<typeof import('../../../utils/fetch.js')>();
  return {
    ...actual,
    validateUrlForFilterImport: vi.fn(),
    fetchWithTimeout: vi.fn(),
  };
});

vi.mock('../../../utils/logger/types.js', async (importOriginal) => {
  const actual = await importOriginal<typeof import('../../../utils/logger/types.js')>();
  return { ...actual };
});

vi.mock('../../../utils/logger/api.js', async (importOriginal) => {
  const actual = await importOriginal<typeof import('../../../utils/logger/api.js')>();
  return {
    ...actual,
    logDebug: vi.fn().mockResolvedValue(undefined),
    logWarn: vi.fn().mockResolvedValue(undefined),
    logError: vi.fn().mockResolvedValue(undefined),
  };
});

vi.mock('../../../utils/storage/savedUrlRepository.js', () => ({
  updateSavedUrlEntry: vi.fn().mockResolvedValue(undefined),
}));

import { validateUrlForFilterImport, fetchWithTimeout, NO_REDIRECT_FETCH_POLICY } from '../../../utils/fetch.js';
import { updateSavedUrlEntry } from '../../../utils/storage/savedUrlRepository.js';
import type { SavedUrlEntry } from '../../../utils/urlEntry.js';
import { logError, logWarn } from '../../../utils/logger/api.js';

describe('createFetchUrlHandler', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  const deps = {
    getSettings: vi.fn().mockResolvedValue({}),
    buildAllowedUrls: vi.fn().mockReturnValue(new Set<string>()),
  };

  it('fetches content successfully within limits', async () => {
    vi.mocked(fetchWithTimeout).mockResolvedValue({
      ok: true,
      status: 200,
      statusText: 'OK',
      headers: {
        get: vi.fn((name: string) => (name === 'content-type' ? 'text/plain' : '1024')),
      },
      text: vi.fn().mockResolvedValue('filter list content'),
    } as any);

    const handler = createFetchUrlHandler(deps);
    const sendResponse = vi.fn();
    await handler({ payload: { url: 'https://example.com/list.txt' } } as any, {} as any, sendResponse);

    expect(sendResponse).toHaveBeenCalledWith({
      success: true,
      data: 'filter list content',
      contentType: 'text/plain',
    });
  });

  it('rejects non-ok HTTP response', async () => {
    vi.mocked(fetchWithTimeout).mockResolvedValue({
      ok: false,
      status: 404,
      statusText: 'Not Found',
      headers: { get: vi.fn().mockReturnValue(null) },
      text: vi.fn().mockResolvedValue(''),
    } as any);

    const handler = createFetchUrlHandler(deps);
    const sendResponse = vi.fn();
    await handler({ payload: { url: 'https://example.com/list.txt' } } as any, {} as any, sendResponse);

    expect(sendResponse).toHaveBeenCalledWith(expect.objectContaining({ success: false }));
    expect(logError).toHaveBeenCalled();
  });

  it('rejects an oversized body even when Content-Length lies about a small size', async () => {
    const oneMb = new Uint8Array(1024 * 1024);
    let reads = 0;
    vi.mocked(fetchWithTimeout).mockResolvedValue({
      ok: true,
      status: 200,
      headers: {
        // Lying header: claims 1 byte, streams far more.
        get: vi.fn((name: string) => (name === 'content-length' ? '1' : null)),
      },
      body: {
        getReader: () => ({
          read: () => {
            reads += 1;
            return Promise.resolve({ done: false, value: oneMb });
          },
          cancel: () => Promise.resolve(),
        }),
      },
    } as any);

    const handler = createFetchUrlHandler(deps);
    const sendResponse = vi.fn();
    await handler({ payload: { url: 'https://example.com/list.txt' } } as any, {} as any, sendResponse);

    expect(sendResponse).toHaveBeenCalledWith(expect.objectContaining({ success: false }));
    expect(reads).toBeLessThan(20); // aborted before buffering the whole stream
  });

  it('rejects when actual text size exceeds limit', async () => {
    vi.mocked(fetchWithTimeout).mockResolvedValue({
      ok: true,
      status: 200,
      headers: {
        get: vi.fn().mockReturnValue(null),
      },
      text: vi.fn().mockResolvedValue('x'.repeat(11 * 1024 * 1024)),
    } as any);

    const handler = createFetchUrlHandler(deps);
    const sendResponse = vi.fn();
    await handler({ payload: { url: 'https://example.com/list.txt' } } as any, {} as any, sendResponse);

    expect(sendResponse).toHaveBeenCalledWith(expect.objectContaining({ success: false }));
  });

  it('handles validation errors', async () => {
    vi.mocked(validateUrlForFilterImport).mockImplementation(() => {
      throw new Error('invalid url');
    });

    const handler = createFetchUrlHandler(deps);
    const sendResponse = vi.fn();
    await handler({ payload: { url: 'bad://url' } } as any, {} as any, sendResponse);

    expect(sendResponse).toHaveBeenCalledWith(expect.objectContaining({ success: false }));
    expect(logError).toHaveBeenCalled();
  });

  it('requests redirect: "error" so the SW never follows a redirect (VULN-016)', async () => {
    vi.mocked(validateUrlForFilterImport).mockImplementation(() => {});
    vi.mocked(fetchWithTimeout).mockResolvedValue({
      ok: true,
      status: 200,
      statusText: 'OK',
      redirected: false,
      url: 'https://example.com/list.txt',
      headers: { get: vi.fn().mockReturnValue(null) },
      text: vi.fn().mockResolvedValue('content'),
    } as any);

    const handler = createFetchUrlHandler(deps);
    const sendResponse = vi.fn();
    await handler({ payload: { url: 'https://example.com/list.txt' } } as any, {} as any, sendResponse);

    const opts = vi.mocked(fetchWithTimeout).mock.calls[0]?.[1] as Record<string, unknown>;
    // PBI 2026-10-19-05: compare against the shared declaration, not a local
    // literal — the assertion then also catches a weakened policy constant.
    expect(opts.redirect).toBe(NO_REDIRECT_FETCH_POLICY.redirect);
    expect(opts.redirect).toBe('error');
  });

  it('passes the guard pin to fetchWithTimeout so validation and connection share it (No.5)', async () => {
    const resolveHostname = vi.fn(async (_host: string) => ['93.184.216.34']);
    vi.mocked(fetchWithTimeout).mockResolvedValue({
      ok: true,
      status: 200,
      statusText: 'OK',
      redirected: false,
      url: 'https://example.com/list.txt',
      headers: { get: vi.fn().mockReturnValue(null) },
      text: vi.fn().mockResolvedValue('content'),
    } as any);

    const handler = createFetchUrlHandler({ ...deps, resolveHostname } as any);
    const sendResponse = vi.fn();
    await handler({ payload: { url: 'https://example.com/list.txt' } } as any, {} as any, sendResponse);

    // The guard resolves once; the connection reuses the pin (no second
    // pre-connection resolution — the post-connection check runs inside the
    // real fetchWithTimeout, which is mocked out here).
    expect(resolveHostname).toHaveBeenCalledTimes(1);
    expect(resolveHostname).toHaveBeenCalledWith('example.com');
    const opts = vi.mocked(fetchWithTimeout).mock.calls[0]?.[1] as Record<string, unknown>;
    expect(opts.dnsPin).toMatchObject({ hostname: 'example.com', ips: ['93.184.216.34'] });
    expect(sendResponse).toHaveBeenCalledWith(
      expect.objectContaining({ success: true, data: 'content' }),
    );
  });

  it('does NOT return a body from a redirected response pointing at a private IP (VULN-016)', async () => {
    // Defense in depth: even if a redirect somehow slipped through, a response
    // whose final URL is a private address must not be handed back.
    vi.mocked(validateUrlForFilterImport).mockImplementation(() => {});
    vi.mocked(fetchWithTimeout).mockResolvedValue({
      ok: true,
      status: 200,
      statusText: 'OK',
      redirected: true,
      url: 'http://127.0.0.1:9222/json',
      headers: { get: vi.fn().mockReturnValue(null) },
      text: vi.fn().mockResolvedValue('{"internal":"devtools"}'),
    } as any);

    const handler = createFetchUrlHandler(deps);
    const sendResponse = vi.fn();
    await handler({ payload: { url: 'https://example.com/list.txt' } } as any, {} as any, sendResponse);

    expect(sendResponse).toHaveBeenCalledWith(expect.objectContaining({ success: false }));
    const arg = sendResponse.mock.calls[0]?.[0];
    expect(JSON.stringify(arg)).not.toContain('devtools');
    expect(logError).toHaveBeenCalled();
  });
});

describe('createContentCleansingExecutedHandler', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    useTimerClock();
  });

  afterEach(() => {
    vi.useRealTimers();
  });

  const baseSender = { tab: { id: 42, url: 'https://example.com/page' } } as chrome.runtime.MessageSender;

  it('sets the per-tab cleansed badge with no timed clear (PBI 2026-09-12-07)', async () => {
    // The old setTimeout-based clear died with SW suspension, so the badge
    // now persists until the tab's next state transition (navigation).
    const handler = createContentCleansingExecutedHandler({});
    const sendResponse = vi.fn();

    await handler({ payload: { hardStripRemoved: 2, keywordStripRemoved: 1, totalRemoved: 3 } } as any, baseSender, sendResponse);
    expect(chrome.action.setBadgeText).toHaveBeenCalledWith({ text: 'C3', tabId: 42 });
    expect(chrome.action.setBadgeText).not.toHaveBeenCalledWith(expect.objectContaining({ text: '', tabId: 42 }));
    expect(sendResponse).toHaveBeenCalledWith({ success: true });
  });

  it('rejects tab-less senders instead of crashing on sender.tab!', async () => {
    const handler = createContentCleansingExecutedHandler({});
    const sendResponse = vi.fn();

    await handler({ payload: { totalRemoved: 1 } } as any, {} as chrome.runtime.MessageSender, sendResponse);
    expect(chrome.action.setBadgeText).not.toHaveBeenCalled();
    expect(sendResponse).toHaveBeenCalledWith({ success: false, error: 'Sender has no tab' });
  });

  it('writes cleansedReason "hard" when only hard strips removed', async () => {
    const handler = createContentCleansingExecutedHandler({});
    const sendResponse = vi.fn();

    await handler({ payload: { hardStripRemoved: 5, keywordStripRemoved: 0, totalRemoved: 5 } } as any, baseSender, sendResponse);
    expect(updateSavedUrlEntry).toHaveBeenCalledWith(
      'https://example.com/page',
      expect.any(Function),
    );
    const updaterHard = vi.mocked(updateSavedUrlEntry).mock.calls[0]?.[1];
    expect(updaterHard!({} as SavedUrlEntry)).toEqual(expect.objectContaining({ cleansedReason: 'hard' }));
  });

  it('writes cleansedReason "keyword" when only keyword strips removed', async () => {
    const handler = createContentCleansingExecutedHandler({});
    const sendResponse = vi.fn();

    await handler({ payload: { hardStripRemoved: 0, keywordStripRemoved: 3, totalRemoved: 3 } } as any, baseSender, sendResponse);
    expect(updateSavedUrlEntry).toHaveBeenCalledWith(
      'https://example.com/page',
      expect.any(Function),
    );
    const updaterKeyword = vi.mocked(updateSavedUrlEntry).mock.calls[0]?.[1];
    expect(updaterKeyword!({} as SavedUrlEntry)).toEqual(expect.objectContaining({ cleansedReason: 'keyword' }));
  });

  it('writes cleansedReason "both" when both removed', async () => {
    const handler = createContentCleansingExecutedHandler({});
    const sendResponse = vi.fn();

    await handler({ payload: { hardStripRemoved: 1, keywordStripRemoved: 1, totalRemoved: 2 } } as any, baseSender, sendResponse);
    expect(updateSavedUrlEntry).toHaveBeenCalledWith(
      'https://example.com/page',
      expect.any(Function),
    );
    const updaterBoth = vi.mocked(updateSavedUrlEntry).mock.calls[0]?.[1];
    expect(updaterBoth!({} as SavedUrlEntry)).toEqual(expect.objectContaining({ cleansedReason: 'both' }));
  });

  it('does not update entry when totalRemoved is 0', async () => {
    const handler = createContentCleansingExecutedHandler({});
    const sendResponse = vi.fn();

    await handler({ payload: { hardStripRemoved: 0, keywordStripRemoved: 0, totalRemoved: 0 } } as any, baseSender, sendResponse);
    // updateSavedUrlEntry should not be called because totalRemoved is 0
    expect(updateSavedUrlEntry).not.toHaveBeenCalled();
  });

  it('does not update entry when sender.tab.url is missing', async () => {
    const handler = createContentCleansingExecutedHandler({});
    const sendResponse = vi.fn();
    const sender = { tab: { id: 42 } } as chrome.runtime.MessageSender;

    await handler({ payload: { hardStripRemoved: 1, keywordStripRemoved: 0, totalRemoved: 1 } } as any, sender, sendResponse);
    expect(updateSavedUrlEntry).not.toHaveBeenCalled();
  });
});

describe('createCheckDomainHandler', () => {
  it('returns allowed=true when domain is allowed', async () => {
    const deps = { isDomainAllowed: vi.fn().mockResolvedValue(true) };
    const handler = createCheckDomainHandler(deps);
    const sendResponse = vi.fn();
    const sender = { tab: { url: 'https://example.com' } } as chrome.runtime.MessageSender;

    await handler({} as any, sender, sendResponse);
    expect(sendResponse).toHaveBeenCalledWith({ success: true, allowed: true });
  });

  it('returns allowed=false when url is empty', async () => {
    const deps = { isDomainAllowed: vi.fn() };
    const handler = createCheckDomainHandler(deps);
    const sendResponse = vi.fn();
    const sender = { tab: {} } as chrome.runtime.MessageSender;

    await handler({} as any, sender, sendResponse);
    expect(sendResponse).toHaveBeenCalledWith({ success: true, allowed: false });
    expect(deps.isDomainAllowed).not.toHaveBeenCalled();
  });
});

describe('createGetPrivacyCacheHandler', () => {
  it('returns cache entries when cache exists', async () => {
    const cache = new Map([['example.com', { allowed: true }]]);
    const deps = { getPrivacyCache: vi.fn().mockReturnValue(cache) };
    const handler = createGetPrivacyCacheHandler(deps);
    const sendResponse = vi.fn();

    await handler({} as any, {} as any, sendResponse);
    expect(sendResponse).toHaveBeenCalledWith({ success: true, cache: [['example.com', { allowed: true }]] });
  });

  it('returns empty array when cache is null', async () => {
    const deps = { getPrivacyCache: vi.fn().mockReturnValue(null) };
    const handler = createGetPrivacyCacheHandler(deps);
    const sendResponse = vi.fn();

    await handler({} as any, {} as any, sendResponse);
    expect(sendResponse).toHaveBeenCalledWith({ success: true, cache: [] });
  });
});

describe('createActivityUpdateHandler', () => {
  it('updates activity and responds', async () => {
    const deps = { updateActivity: vi.fn().mockResolvedValue(undefined) };
    const handler = createActivityUpdateHandler(deps);
    const sendResponse = vi.fn();

    await handler({} as any, {} as any, sendResponse);
    expect(deps.updateActivity).toHaveBeenCalled();
    expect(sendResponse).toHaveBeenCalledWith({ success: true });
  });
});

describe('createSessionLockRequestHandler', () => {
  it('locks session and responds', async () => {
    const deps = { lockSession: vi.fn().mockResolvedValue(undefined) };
    const handler = createSessionLockRequestHandler(deps);
    const sendResponse = vi.fn();

    await handler({} as any, {} as any, sendResponse);
    expect(deps.lockSession).toHaveBeenCalled();
    expect(sendResponse).toHaveBeenCalledWith({ success: true });
  });
});

describe('createPingHandler', () => {
  it('responds with success', async () => {
    const handler = createPingHandler({});
    const sendResponse = vi.fn();

    await handler({} as any, {} as any, sendResponse);
    expect(sendResponse).toHaveBeenCalledWith({ success: true });
  });
});

describe('createRefreshLocalMarkdownSchedulerHandler', () => {
  it('initializes scheduler and responds', async () => {
    const deps = { initExportScheduler: vi.fn().mockResolvedValue(undefined) };
    const handler = createRefreshLocalMarkdownSchedulerHandler(deps);
    const sendResponse = vi.fn();

    await handler({} as any, {} as any, sendResponse);
    expect(deps.initExportScheduler).toHaveBeenCalled();
    expect(sendResponse).toHaveBeenCalledWith({ success: true });
  });
});

describe('createConsentStateChangedHandler', () => {
  it('updates consent badge and responds', async () => {
    const deps = { updateConsentBadge: vi.fn().mockResolvedValue(undefined) };
    const handler = createConsentStateChangedHandler(deps);
    const sendResponse = vi.fn();

    await handler({} as any, {} as any, sendResponse);
    expect(deps.updateConsentBadge).toHaveBeenCalled();
    expect(sendResponse).toHaveBeenCalledWith({ success: true });
  });
});

describe('createGenerateReviewSummaryHandler', () => {
  // PBI 2026-10-21-02: the old test pinned the silent fallback itself —
  // `payload: {}` (undefined periodType) was expected to generate weekly.
  // The silent fallback is gone, so the valid value is now explicit.
  it('generates weekly summary when requested', async () => {
    const deps = {
      generateWeeklySummary: vi.fn().mockResolvedValue({ generated: true, reason: 'generated' }),
      generateMonthlySummary: vi.fn(),
    };
    const handler = createGenerateReviewSummaryHandler(deps);
    const sendResponse = vi.fn();

    await handler({ payload: { periodType: 'weekly' } } as any, {} as any, sendResponse);
    expect(deps.generateWeeklySummary).toHaveBeenCalled();
    expect(sendResponse).toHaveBeenCalledWith({ success: true, generated: true, reason: 'generated' });
  });

  it('rejects an undefined periodType instead of falling back to weekly (PBI 2026-10-21-02)', async () => {
    const deps = {
      generateWeeklySummary: vi.fn(),
      generateMonthlySummary: vi.fn(),
    };
    const handler = createGenerateReviewSummaryHandler(deps);
    const sendResponse = vi.fn();

    await handler({ payload: {} } as any, {} as any, sendResponse);
    expect(deps.generateWeeklySummary).not.toHaveBeenCalled();
    expect(deps.generateMonthlySummary).not.toHaveBeenCalled();
    expect(sendResponse).toHaveBeenCalledWith({
      success: false,
      error: 'payload.periodType must be one of weekly, monthly',
    });
  });

  it('rejects a periodType outside the wire contract (PBI 2026-10-21-02)', async () => {
    const deps = {
      generateWeeklySummary: vi.fn(),
      generateMonthlySummary: vi.fn(),
    };
    const handler = createGenerateReviewSummaryHandler(deps);
    const sendResponse = vi.fn();

    await handler({ payload: { periodType: 'yearly' } } as any, {} as any, sendResponse);
    expect(deps.generateWeeklySummary).not.toHaveBeenCalled();
    expect(deps.generateMonthlySummary).not.toHaveBeenCalled();
    expect(sendResponse).toHaveBeenCalledWith(expect.objectContaining({ success: false }));
  });

  it('generates monthly summary when requested', async () => {
    const deps = {
      generateWeeklySummary: vi.fn(),
      generateMonthlySummary: vi.fn().mockResolvedValue({ generated: false, reason: 'no-history' }),
    };
    const handler = createGenerateReviewSummaryHandler(deps);
    const sendResponse = vi.fn();

    await handler({ payload: { periodType: 'monthly' } } as any, {} as any, sendResponse);
    expect(deps.generateMonthlySummary).toHaveBeenCalled();
    expect(sendResponse).toHaveBeenCalledWith({ success: true, generated: false, reason: 'no-history' });
  });

  // PBI 2026-12-09-03: the handler forwards the skip reason so the dashboard
  // can show what to fix.
  it('forwards the skip reason in the response (integration: GENERATE_REVIEW_SUMMARY response shape)', async () => {
    for (const reason of ['disabled', 'no-consent', 'already-generated', 'no-history', 'query-failed', 'ai-failed', 'download-failed'] as const) {
      const deps = {
        generateWeeklySummary: vi.fn().mockResolvedValue({ generated: false, reason }),
        generateMonthlySummary: vi.fn(),
      };
      const handler = createGenerateReviewSummaryHandler(deps);
      const sendResponse = vi.fn();

      await handler({ payload: { periodType: 'weekly' } } as any, {} as any, sendResponse);
      expect(sendResponse).toHaveBeenCalledWith({ success: true, generated: false, reason });
    }
  });

  it('returns error response on generation failure', async () => {
    const deps = {
      generateWeeklySummary: vi.fn().mockRejectedValue(new Error('ai down')),
      generateMonthlySummary: vi.fn(),
    };
    const handler = createGenerateReviewSummaryHandler(deps);
    const sendResponse = vi.fn();

    await handler({ payload: {} } as any, {} as any, sendResponse);
    expect(sendResponse).toHaveBeenCalledWith(expect.objectContaining({ success: false }));
  });
});

describe('createLogForwardHandler', () => {
  it('forwards error level logs', async () => {
    const handler = createLogForwardHandler();
    const sendResponse = vi.fn();

    const sender = { url: 'chrome-extension://abc/offscreen.html' } as chrome.runtime.MessageSender;
    await handler({ payload: { level: 'error', message: 'Oops', details: { x: 1 }, source: 'offscreen' } } as any, sender, sendResponse);
    expect(logError).toHaveBeenCalledWith(
      'Oops',
      { x: 1, _sourceHintUntrusted: 'offscreen' },
      expect.anything(),
      'chrome-extension://abc/offscreen.html',
    );
    expect(sendResponse).toHaveBeenCalledWith({ success: true });
  });

  it('derives _source from the sender, not the payload (VULN-019)', async () => {
    const handler = createLogForwardHandler();
    const sendResponse = vi.fn();
    const sender = { url: 'chrome-extension://abc/dashboard.html' } as chrome.runtime.MessageSender;

    await handler(
      { payload: { level: 'error', message: 'forged', details: {}, source: 'service-worker' } } as any,
      sender,
      sendResponse,
    );
    expect(logError).toHaveBeenCalledWith(
      'forged',
      { _sourceHintUntrusted: 'service-worker' },
      expect.anything(),
      'chrome-extension://abc/dashboard.html',
    );
  });

  it('forwards warn level logs', async () => {
    const handler = createLogForwardHandler();
    const sendResponse = vi.fn();

    await handler({ payload: { level: 'warn', message: 'Careful', details: {}, source: 'offscreen' } } as any, {} as any, sendResponse);
    expect(logError).not.toHaveBeenCalled();
    // logWarn is mocked but we didn't spy directly; just assert success response
    expect(sendResponse).toHaveBeenCalledWith({ success: true });
  });

  // PBI 2026-10-21-02: the else branch is 'info' only — the registered
  // LogForwardValidator rejects unknown levels before dispatch.
  it('forwards info level logs to the debug sink', async () => {
    const handler = createLogForwardHandler();
    const sendResponse = vi.fn();

    await handler({ payload: { level: 'info', message: 'Hello', source: 'offscreen' } } as any, {} as any, sendResponse);
    expect(sendResponse).toHaveBeenCalledWith({ success: true });
  });
});
const MB = 1024 * 1024;

async function forward(payload: {
  level: 'warn' | 'error' | 'info';
  message: string;
  details?: Record<string, unknown>;
  source: string;
}) {
  const handler = createLogForwardHandler();
  const sendResponse = vi.fn();
  await handler(
    { type: 'LOG_FORWARD', protocolVersion: 1, payload } as never,
    { id: 'chrome-runtime-id' } as unknown as chrome.runtime.MessageSender,
    sendResponse,
  );
  return sendResponse;
}

describe('VULN-004: LOG_FORWARD enforces per-entry size caps', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('truncates an oversized logMessage before the logger pipeline', async () => {
    await forward({ level: 'error', message: 'A'.repeat(10 * MB), source: 'offscreen' });
    const logged = vi.mocked(logError).mock.calls[0]?.[0] as string;
    expect(logged.length).toBeLessThanOrEqual(64 * 1024);
  });

  it('caps the details key count', async () => {
    const many: Record<string, unknown> = {};
    for (let i = 0; i < 500; i++) many[`k${i}`] = i;
    await forward({ level: 'error', message: 'm', details: many, source: 'offscreen' });
    const details = vi.mocked(logError).mock.calls[0]?.[1] as Record<string, unknown>;
    expect(Object.keys(details).length).toBeLessThanOrEqual(65); // 64 cap + _sourceHintUntrusted
  });

  it('caps the serialized details size', async () => {
    await forward({
      level: 'error',
      message: 'm',
      details: { blob: 'B'.repeat(4 * MB) },
      source: 'offscreen',
    });
    const details = vi.mocked(logError).mock.calls[0]?.[1] as Record<string, unknown>;
    expect(JSON.stringify(details)?.length ?? 0).toBeLessThanOrEqual(256 * 1024 + 1024);
  });

  it('still forwards normal logs verbatim', async () => {
    await forward({ level: 'warn', message: 'hello', details: { a: 1 }, source: 'offscreen' });
    expect(vi.mocked(logWarn).mock.calls[0]?.[0]).toBe('hello');
  });
});
