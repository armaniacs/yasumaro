import { describe, it, expect, vi, beforeEach } from 'vitest';
import { createMessageRouter } from '../MessageRouter.js';
import { NoOpOfflineNetworkQueue } from '../../queue/offlineNetworkQueue.js';

function makeDeps() {
  return {
    runtimeId: 'test-id',
    recordingPipeline: { record: vi.fn().mockResolvedValue({ success: true }) },
    tabCache: { add: vi.fn(), update: vi.fn() },
    obsidian: { testConnection: vi.fn().mockResolvedValue({ success: true }) },
    aiService: { testConnection: vi.fn().mockResolvedValue({ success: true }) },
    recordingAdmission: { admit: vi.fn().mockResolvedValue({ settings: {} }) },
    fetchManualContent: vi.fn(),
    fetchRegenerated: vi.fn().mockResolvedValue({ content: 'extracted' }),
    setUrlContent: vi.fn(),
    buildAllowedUrls: vi.fn().mockReturnValue(new Set()),
    getSettings: vi.fn().mockResolvedValue({}),
    isDomainAllowed: vi.fn().mockResolvedValue(true),
    clearSettingsCache: vi.fn(),
    notifyAiTestProgress: vi.fn(),
    getPrivacyCache: vi.fn().mockReturnValue(null),
    updateActivity: vi.fn().mockResolvedValue(undefined),
    lockSession: vi.fn().mockResolvedValue(undefined),
    autoSavedBadgeTabs: { add: vi.fn(), has: vi.fn().mockReturnValue(false) },
    initExportScheduler: vi.fn().mockResolvedValue(undefined),
    updateConsentBadge: vi.fn().mockResolvedValue(undefined),
    generateWeeklySummary: vi.fn().mockResolvedValue({ generated: true, reason: 'generated' }),
    generateMonthlySummary: vi.fn().mockResolvedValue({ generated: true, reason: 'generated' }),
    dashboardSqliteHandler: vi.fn(),
    getPrivacyInfoWithCache: vi.fn().mockResolvedValue(null),
    getSettingsWithCache: vi.fn().mockResolvedValue({}),
    obsidianClient: { appendToDailyNote: vi.fn() } as never,
    sqliteClient: null,
    offlineNetworkQueue: new NoOpOfflineNetworkQueue(),
  } as unknown as Parameters<typeof createMessageRouter>[0];
}

describe('MessageRouter — deep module single seam dispatch(msg)', () => {
  let router: ReturnType<typeof createMessageRouter>;

  beforeEach(() => {
    router = createMessageRouter(makeDeps());
  });

  it('dispatch hides 28 handlers behind one method', () => {
    expect(router.getHandlerCount()).toBe(28); // + RECORDING_SKIP_REASON (PBI 2026-10-31-01)
    // Caller only knows dispatch, not register/trust/validator
    expect(typeof router.dispatch).toBe('function');
  });

  it('dispatch valid VALID_VISIT via deep seam', async () => {
    const sendResponse = vi.fn();
    const sender = { id: 'test-id', tab: { id: 1, url: 'https://example.com' }, url: 'https://example.com' } as unknown as chrome.runtime.MessageSender;
    const msg = { type: 'VALID_VISIT', payload: { content: 'hello' }, protocolVersion: 1 };
    const handled = router.dispatch(msg, sender, sendResponse);
    expect(handled).toBe(true);
  });

  it('dispatch invalid VALID_VISIT is rejected via validator hidden behind seam', () => {
    const sendResponse = vi.fn();
    const sender = { id: 'test-id', tab: { id: 1, url: 'https://example.com' }, url: 'https://example.com' } as unknown as chrome.runtime.MessageSender;
    const invalid = { type: 'VALID_VISIT', payload: {}, protocolVersion: 1 };
    const handled = router.dispatch(invalid, sender, sendResponse);
    expect(handled).toBe(false); // sync validation error
    expect(sendResponse).toHaveBeenCalledWith(expect.objectContaining({ success: false }));
  });

  it('dispatch with missing type is rejected', () => {
    const sendResponse = vi.fn();
    const sender = { id: 'test-id' } as unknown as chrome.runtime.MessageSender;
    const handled = router.dispatch({}, sender, sendResponse);
    expect(handled).toBe(false);
    expect(sendResponse).toHaveBeenCalledWith(expect.objectContaining({ success: false }));
  });

  it('two adapters justify the seam — prod vs test deps', () => {
    const prodRouter = createMessageRouter(makeDeps());
    const testRouter = createMessageRouter(makeDeps());
    expect(prodRouter.getHandlerCount()).toBe(testRouter.getHandlerCount());
  });
});

/**
 * PBI 2026-12-03-17: MANUAL_RECORD and PREVIEW_RECORD share ONE handler
 * instance (previously createManualRecordHandler was called twice with
 * byte-identical deps). The factory is stateless — the manual/preview branch
 * is message.type itself — so the shared registration is behaviour-identical.
 * These pins are the drift detectors: if per-key state ever appears, the
 * reference pin breaks here first, and the dispatch pins prove the
 * message.type branch (skipAi / previewOnly) still flows through the shared
 * instance.
 */
describe('MessageRouter — MANUAL/PREVIEW two-key shared registration (PBI 2026-12-03-17)', () => {
  const EXTENSION_SENDER = { id: 'test-id' } as chrome.runtime.MessageSender;

  function recordMessage(type: 'MANUAL_RECORD' | 'PREVIEW_RECORD') {
    return { type, payload: { url: 'https://example.com', title: 'T', content: 'body', skipAi: true } };
  }

  it('registers ONE shared handler instance under MANUAL_RECORD and PREVIEW_RECORD', () => {
    const router = createMessageRouter(makeDeps());
    expect(router.getHandler('MANUAL_RECORD')).toBe(router.getHandler('PREVIEW_RECORD'));
  });

  it('routes MANUAL_RECORD then PREVIEW_RECORD through the shared instance (message.type branch)', async () => {
    const deps = makeDeps();
    const router = createMessageRouter(deps);
    const sendResponse = vi.fn();

    expect(router.dispatch(recordMessage('MANUAL_RECORD'), EXTENSION_SENDER, sendResponse)).toBe(true);
    expect(router.dispatch(recordMessage('PREVIEW_RECORD'), EXTENSION_SENDER, sendResponse)).toBe(true);
    await new Promise((r) => setTimeout(r, 0));

    expect(deps.recordingPipeline.record).toHaveBeenCalledTimes(2);
    // MANUAL_RECORD: skipAi rides the payload, previewOnly stays false.
    expect(deps.recordingPipeline.record).toHaveBeenNthCalledWith(
      1,
      expect.objectContaining({ url: 'https://example.com', skipAi: true, previewOnly: false }),
      { settings: {}, acquireRecoveryClaim: true },
    );
    // PREVIEW_RECORD: same instance flips the branch on message.type —
    // skipAi is forced false and previewOnly true.
    expect(deps.recordingPipeline.record).toHaveBeenNthCalledWith(
      2,
      expect.objectContaining({ url: 'https://example.com', skipAi: false, previewOnly: true }),
      { settings: {}, acquireRecoveryClaim: true },
    );
    expect(sendResponse).toHaveBeenCalledWith({ success: true });
  });
});

describe('MessageRouter — REGENERATE_SUMMARY seam (PBI 2026-09-22-04)', () => {
  it('dispatches a valid message via the seam (handled=true, handler runs)', async () => {
    const deps = makeDeps();
    const router = createMessageRouter(deps);
    const sendResponse = vi.fn();
    const handled = router.dispatch(
      {
        type: 'REGENERATE_SUMMARY',
        payload: { id: 7, url: 'https://example.com', title: 'T', cleanseMode: 'looser' },
        protocolVersion: 1,
      },
      { id: 'test-id' } as chrome.runtime.MessageSender,
      sendResponse,
    );
    expect(handled).toBe(true);
    await new Promise((r) => setTimeout(r, 0));
    expect(deps.fetchRegenerated).toHaveBeenCalledWith('https://example.com', 'looser');
    expect(deps.recordingPipeline.record).toHaveBeenCalledTimes(1);
    expect(sendResponse).toHaveBeenCalledWith({ success: true });
    expect(router.getTrustLevel('REGENERATE_SUMMARY')).toBe('extension-only');
  });

  it('rejects an invalid cleanseMode behind the seam (handled=false)', () => {
    const deps = makeDeps();
    const router = createMessageRouter(deps);
    const sendResponse = vi.fn();
    const handled = router.dispatch(
      {
        type: 'REGENERATE_SUMMARY',
        payload: { id: 7, url: 'https://example.com', title: 'T', cleanseMode: 'bogus' },
        protocolVersion: 1,
      },
      { id: 'test-id' } as chrome.runtime.MessageSender,
      sendResponse,
    );
    expect(handled).toBe(false);
    expect(sendResponse).toHaveBeenCalledWith(expect.objectContaining({ success: false }));
    expect(deps.fetchRegenerated).not.toHaveBeenCalled();
  });

  it('blocks an external extension sender (extension-only trust)', () => {
    const deps = makeDeps();
    const router = createMessageRouter(deps);
    const sendResponse = vi.fn();
    const handled = router.dispatch(
      {
        type: 'REGENERATE_SUMMARY',
        payload: { id: 7, url: 'https://example.com', title: 'T', cleanseMode: 'current' },
        protocolVersion: 1,
      },
      { id: 'other-extension' } as chrome.runtime.MessageSender,
      sendResponse,
    );
    expect(handled).toBe(false);
    expect(deps.fetchRegenerated).not.toHaveBeenCalled();
  });
});
