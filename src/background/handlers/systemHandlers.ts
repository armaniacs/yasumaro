import type { Settings } from '../../utils/storage/types.js';
import { validateUrlForFilterImportAsync, fetchWithTimeout, noRedirectInit } from '../../utils/fetch.js';
import type { DnsResolveFn } from '../../utils/fetch.js';
import { ErrorCode } from '../../utils/logger/types.js';
import { logDebug, logWarn, logError } from '../../utils/logger/api.js';
import { errorMessage } from '../../utils/errorUtils.js';
import { createErrorResponse } from '../../utils/errorClassification.js';
import { readBodyCapped } from '../../utils/readBodyCapped.js';
import { updateSavedUrlEntry } from '../../utils/storage/savedUrlRepository.js';
import { deriveCleansedReasonFromCounts } from '../../utils/cleansingBadge.js';
import { setBadge } from '../badgePolicy.js';
import type { PrivacyInfo } from '../../utils/privacyChecker.js';
import type { ReviewSummaryResult } from '../../messaging/types.js';

import type {
  FetchUrlMessage,
  ContentCleansingExecutedMessage,
  CheckDomainMessage,
  GetPrivacyCacheMessage,
  ActivityUpdateMessage,
  SessionLockRequestMessage,
  PingMessage,
  GenerateReviewSummaryMessage,
  LogForwardMessage,
} from '../messageTypes.js';

// ============================================================================
// Deps interfaces
// ============================================================================

export interface FetchUrlHandlerDeps {
  getSettings: () => Promise<Settings>;
  buildAllowedUrls: (settings: Settings) => Set<string>;
  /**
   * DNSピン留め用resolver (任意)。指定時は非同期ガードで検証したpinを
   * 接続層へ受渡し、検証と接続で同一pin・同一resolverを使う (No.5)。
   * 解決はガード1回+接続後検証1回の計2回に最小化される。未指定時は
   * 従来どおり文字列検査のみ (後方互換)。
   */
  resolveHostname?: DnsResolveFn;
}

export interface ContentCleansingExecutedHandlerDeps {
  /** PBI 2026-09-12-07: the timed clear is gone — no badge-tab lookup needed. */
}

export interface CheckDomainHandlerDeps {
  isDomainAllowed: (url: string) => Promise<boolean>;
}

export interface GetPrivacyCacheHandlerDeps {
  getPrivacyCache: () => Map<string, PrivacyInfo> | null;
}

export interface ActivityUpdateHandlerDeps {
  updateActivity: () => Promise<void>;
}

export interface SessionLockRequestHandlerDeps {
  lockSession: () => Promise<void>;
}

export interface PingHandlerDeps {}

export interface RefreshLocalMarkdownSchedulerHandlerDeps {
  initExportScheduler: () => Promise<void>;
}

export interface ConsentStateChangedHandlerDeps {
  updateConsentBadge: () => Promise<void>;
}

export interface GenerateReviewSummaryHandlerDeps {
  generateWeeklySummary: () => Promise<ReviewSummaryResult>;
  generateMonthlySummary: () => Promise<ReviewSummaryResult>;
}

// ============================================================================
// Factory functions
// ============================================================================

export function createFetchUrlHandler(deps: FetchUrlHandlerDeps) {
  // VULN-012 fix: limit response size to prevent memory exhaustion
  // (value lives in utils/limits.ts)

  return async (
    message: FetchUrlMessage,
    sender: chrome.runtime.MessageSender,
    sendResponse: (response?: unknown) => void,
  ): Promise<void> => {
    // VULN-004: FETCH_URL is an extension-page operation, not a content-script
    // one. Enforced by the registry's 'extension-only' trust level.
    try {
      // DNSピン留めありの場合は非同期ガードで検証したpinを接続層へ受渡す
      // (No.5: ガードの戻りを破棄せず、検証と接続で同一pinを使う)。
      // なしの場合は従来の同期ガードを使う (後方互換)。
      const dnsPin = deps.resolveHostname
        ? await validateUrlForFilterImportAsync(message.payload.url, {
          resolveHostname: deps.resolveHostname,
        })
        : null;

      const settings = await deps.getSettings();
      const allowedUrls = deps.buildAllowedUrls(settings);

      // VULN-016 (CWE-918): validateUrlForFilterImport only checks the initial
      // URL. With the browser default `redirect: 'follow'`, an allow-listed URL
      // could 30x-redirect to a private address (e.g. http://127.0.0.1:9222)
      // and the SW would fetch + return the internal response. We use
      // `redirect: 'error'` here so any redirect aborts the request.
      //
      // Decision: `redirect: 'error'` (not `manual` + per-hop re-validation).
      // All known filter-list sources are fixed HTTPS hosts and none rely on
      // http->https or mirror redirects, so the stricter policy costs nothing.
      // The decision itself now lives in `NO_REDIRECT_FETCH_POLICY`
      // (utils/fetch.ts), shared with the AI and Obsidian paths; the ADR
      // (dev-docs/ADR/2026-08-29-fetch-redirect-policy.md) keeps the rationale.
      // `noRedirectInit` makes a later `redirect:` override a type error.
      const response = await fetchWithTimeout(message.payload.url, noRedirectInit({
        method: 'GET',
        cache: 'no-cache',
        allowedUrls,
        // pin受渡し時のみDNSピン留め (接続後再解決の突き合わせ) が働く。
        // pinは検証に使った同一resolverを内包するため、fetch側での
        // 再解決は接続後検証の1回だけで済む。
        ...(dnsPin ? { dnsPin } : {}),
      }));

      // Defense in depth: `redirect: 'error'` should already have rejected, but
      // never hand back a body whose response was redirected.
      if (response.redirected) {
        throw new Error('Redirected responses are not allowed for filter list imports');
      }

      if (!response.ok) {
        throw new Error(`HTTP ${response.status}: ${response.statusText}`);
      }

      const contentType = response.headers.get('content-type');
      // Cap the streamed body on actual bytes; Content-Length is not trusted
      // (attacker can omit it via chunked transfer-encoding).
      const text = await readBodyCapped(response, LIMIT_MAX_FILTER_LIST_SIZE);

      // Defense in depth: keep the post-read size check.
      if (text.length > LIMIT_MAX_FILTER_LIST_SIZE) {
        throw new Error(`Filter list too large: ${Math.round(text.length / 1024 / 1024)}MB exceeds ${LIMIT_MAX_FILTER_LIST_SIZE / 1024 / 1024}MB limit`);
      }

      sendResponse({ success: true, data: text, contentType });
    } catch (error) {
      await logError(
        'Fetch URL Error',
        { url: message.payload?.url, error: errorMessage(error) },
        ErrorCode.API_REQUEST_FAILURE,
        'service-worker',
      );
      sendResponse(createErrorResponse(error, { url: message.payload?.url }));
    }
  };
}

export function createContentCleansingExecutedHandler(_deps: ContentCleansingExecutedHandlerDeps) {
  return async (
    message: ContentCleansingExecutedMessage,
    sender: chrome.runtime.MessageSender,
    sendResponse: (response?: unknown) => void,
  ): Promise<void> => {
    const { hardStripRemoved, keywordStripRemoved, totalRemoved } = message.payload || {};
    // PBI 2026-09-12-07: tab-less senders (direct dispatch paths bypassing
    // the envelope null guard) crashed on the old `sender.tab!.id!`.
    const tabId = sender.tab?.id;
    if (tabId === undefined) {
      sendResponse({ success: false, error: 'Sender has no tab' });
      return;
    }

    // PBI 2026-09-12-07: badge display lives in the shared BadgePolicy seam.
    // No timed clear — the old setTimeout died with SW suspension (the clear
    // almost never fired); the per-tab badge persists until the tab's next
    // state transition (navigation clears it in handleTabUpdated).
    await setBadge({ kind: 'cleansed', count: totalRemoved || 0 }, tabId);

    if (sender.tab?.url && (totalRemoved ?? 0) > 0) {
      // PBI 2026-09-11-05: counts→reason derivation is the shared CleansingBadge
      // policy (was an inline hard/keyword/both branch here).
      const cleansedReason = deriveCleansedReasonFromCounts({ hardStripRemoved, keywordStripRemoved });
      await updateSavedUrlEntry(sender.tab.url, (entry) => ({ ...entry, cleansedReason }));
    }

    sendResponse({ success: true });
  };
}

export function createCheckDomainHandler(deps: CheckDomainHandlerDeps) {
  return async (
    _message: CheckDomainMessage,
    sender: chrome.runtime.MessageSender,
    sendResponse: (response?: unknown) => void,
  ): Promise<void> => {
    const url = sender.tab?.url || '';
    const allowed = url ? await deps.isDomainAllowed(url) : false;
    sendResponse({ success: true, allowed });
  };
}

export function createGetPrivacyCacheHandler(deps: GetPrivacyCacheHandlerDeps) {
  return async (
    _message: GetPrivacyCacheMessage,
    sender: chrome.runtime.MessageSender,
    sendResponse: (response?: unknown) => void,
  ): Promise<void> => {
    // VULN-018: privacy-cache disclosure must be extension-page only.
    // Enforced by the registry's 'extension-only' trust level.
    const cache = deps.getPrivacyCache();
    await logDebug('GET_PRIVACY_CACHE requested', { cacheSize: cache?.size || 0 }, 'service-worker');
    if (cache) {
      const cacheArray = Array.from(cache.entries());
      await logDebug('Sending cache entries to popup', { count: cacheArray.length }, 'service-worker');
      sendResponse({ success: true, cache: cacheArray });
    } else {
      await logDebug('No cache available, sending empty array', undefined, 'service-worker');
      sendResponse({ success: true, cache: [] });
    }
  };
}

export function createActivityUpdateHandler(deps: ActivityUpdateHandlerDeps) {
  return async (
    _message: ActivityUpdateMessage,
    sender: chrome.runtime.MessageSender,
    sendResponse: (response?: unknown) => void,
  ): Promise<void> => {
    // VULN-019: activity refresh (auto-lock suppression) must be extension-page
    // only. Enforced by the registry's 'extension-only' trust level.
    await deps.updateActivity();
    sendResponse({ success: true });
  };
}

export function createSessionLockRequestHandler(deps: SessionLockRequestHandlerDeps) {
  return async (
    _message: SessionLockRequestMessage,
    sender: chrome.runtime.MessageSender,
    sendResponse: (response?: unknown) => void,
  ): Promise<void> => {
    // VULN-020: forced session lock (local DoS) must be extension-page only.
    // Enforced by the registry's 'extension-only' trust level.
    await deps.lockSession();
    sendResponse({ success: true });
  };
}

export function createPingHandler(_deps: PingHandlerDeps) {
  return async (
    _message: PingMessage,
    _sender: chrome.runtime.MessageSender,
    sendResponse: (response?: unknown) => void,
  ): Promise<void> => {
    sendResponse({ success: true });
  };
}

export function createRefreshLocalMarkdownSchedulerHandler(deps: RefreshLocalMarkdownSchedulerHandlerDeps) {
  return async (
    _message: Record<string, unknown>,
    _sender: chrome.runtime.MessageSender,
    sendResponse: (response?: unknown) => void,
  ): Promise<void> => {
    await deps.initExportScheduler();
    sendResponse({ success: true });
  };
}

export function createConsentStateChangedHandler(deps: ConsentStateChangedHandlerDeps) {
  return async (
    _message: Record<string, unknown>,
    sender: chrome.runtime.MessageSender,
    sendResponse: (response?: unknown) => void,
  ): Promise<void> => {
    // Sender authorization is enforced by the registry ('extension-only').
    await deps.updateConsentBadge();
    sendResponse({ success: true });
  };
}

/**
 * VULN-019 (CWE-290): derive the log attribution from the message sender, never
 * from the payload. A `chrome-extension://` page (dashboard, popup, offscreen)
 * could otherwise set `payload.source` to `service-worker` and forge the origin
 * of a persisted log entry. Extension pages and the offscreen document share the
 * same extension origin, so this yields the extension id, optionally narrowed by
 * the page path when available.
 */
export function deriveLogSource(sender: chrome.runtime.MessageSender): string {
  const raw = sender.url || sender.origin || '';
  if (!raw) {
    return 'unknown';
  }
  try {
    const parsed = new URL(raw);
    const page = parsed.pathname.split('/').pop();
    return page ? `${parsed.protocol}//${parsed.host}/${page}` : `${parsed.protocol}//${parsed.host}`;
  } catch {
    return raw;
  }
}

// Per-entry size bounds for forwarded logs (VULN-004). Count caps in
// LogBuffer / storageAdapter bound entry COUNT, not per-entry size or CPU;
// the trust boundary is this handler, so enforcement lives here — the values
// themselves moved to utils/limits.ts so they are
// greppable from the cap registry.
import {
  MAX_LOG_FORWARD_MESSAGE_CHARS,
  MAX_LOG_FORWARD_DETAILS_KEYS,
  MAX_LOG_FORWARD_SERIALIZED_CHARS,
  MAX_FILTER_LIST_SIZE as LIMIT_MAX_FILTER_LIST_SIZE,
} from '../../utils/limits.js';

export function createLogForwardHandler() {
  return async (
    message: LogForwardMessage,
    sender: chrome.runtime.MessageSender,
    sendResponse: (response?: unknown) => void,
  ): Promise<void> => {
    // Sender authorization is enforced by the registry ('extension-only'); the
    // offscreen document is the expected caller.
    const { level, message: logMessage, details, source } = message.payload;
    const derivedSource = deriveLogSource(sender);
    const boundedMessage =
      typeof logMessage === 'string' && logMessage.length > MAX_LOG_FORWARD_MESSAGE_CHARS
        ? logMessage.slice(0, MAX_LOG_FORWARD_MESSAGE_CHARS)
        : logMessage;
    const detailEntries = Object.entries(details ?? {}).slice(0, MAX_LOG_FORWARD_DETAILS_KEYS);
    const serialized = JSON.stringify(detailEntries) ?? '';
    const boundedDetails: Record<string, unknown> =
      serialized.length > MAX_LOG_FORWARD_SERIALIZED_CHARS
        ? { truncated: true, preview: serialized.slice(0, MAX_LOG_FORWARD_SERIALIZED_CHARS) }
        : Object.fromEntries(detailEntries);
    // payload.source is an untrusted display hint only; it must not decide
    // attribution. The neutralization boundary in logger/core.ts strips control
    // chars / ANSI / newlines from logMessage and every string in details
    // (VULN-044 co-parameter).
    const enrichedDetails = {
      ...boundedDetails,
      _sourceHintUntrusted: source,
    };
    if (level === 'error') {
      await logError(boundedMessage, enrichedDetails, ErrorCode.INTERNAL_ERROR, derivedSource);
    } else if (level === 'warn') {
      await logWarn(boundedMessage, enrichedDetails, undefined, derivedSource);
    } else {
      // PBI 2026-10-21-02: narrowed to 'info' only. The registered
      // LogForwardValidator rejects unknown levels before dispatch, so this
      // branch is the declared 'info' value — not an anything-else downgrade.
      await logDebug(boundedMessage, enrichedDetails, derivedSource);
    }
    sendResponse({ success: true });
  };
}

export function createGenerateReviewSummaryHandler(deps: GenerateReviewSummaryHandlerDeps) {
  return async (
    message: GenerateReviewSummaryMessage,
    sender: chrome.runtime.MessageSender,
    sendResponse: (response?: unknown) => void,
  ): Promise<void> => {
    // Sender authorization is enforced by the registry ('extension-only').
    try {
      // PBI 2026-10-21-02: the old ternary silently fell back to weekly for
      // anything but 'monthly' (undefined and garbage included). The wire
      // contract is 'weekly' | 'monthly'; anything else is a rejection, and
      // the registered GenerateReviewSummaryValidator rejects it before
      // dispatch.
      const periodType = message.payload?.periodType;
      if (periodType !== 'weekly' && periodType !== 'monthly') {
        sendResponse({ success: false, error: 'payload.periodType must be one of weekly, monthly' });
        return;
      }
      const result = periodType === 'monthly'
        ? await deps.generateMonthlySummary()
        : await deps.generateWeeklySummary();
      // PBI 2026-12-09-03: the wire response carries the skip reason so the
      // dashboard can show what to fix instead of a blanket "no history".
      sendResponse({ success: true, generated: result.generated, reason: result.reason });
    } catch (error) {
      sendResponse(createErrorResponse(error));
    }
  };
}
