/**
 * messageTypeRegistry.ts
 * Leaf module holding the message-type runtime constants so the neutral
 * wire layer never imports runtime values from background. This file must
 * stay import-free; background/messageTypes.ts re-exports these values
 * (types: PBI 2026-12-06-02 moved the union home to messageEnvelope.ts,
 * background/messageTypes.ts is now a type-only re-export shim).
 */

// ----------------------------------------------------------------------------
// One-way broadcast messages (Service Worker → extension pages)
// ----------------------------------------------------------------------------
// These are intentionally NOT part of ExtensionMessage / VALID_MESSAGE_TYPES:
// VALID_MESSAGE_TYPES is the set of requests the Service Worker RECEIVES and
// validates. Broadcast messages are pushed FROM the SW and never received by
// it, so including them in that union would force every request handler to
// also deal with a type it never expects. Keeping the type here preserves the
// single source of truth for message contracts; see aiTestProgressNotifier.ts.
export const AI_TEST_PROGRESS_MESSAGE_TYPE = 'AI_TEST_PROGRESS' as const;

export const VALID_MESSAGE_TYPES = [
    'VALID_VISIT',
    'CHECK_DOMAIN',
    // GET_CONTENT is delivered to the CONTENT SCRIPT via chrome.tabs.sendMessage
    // (src/content/extractor.ts), not to the Service Worker — no
    // registry.register('GET_CONTENT', ...) exists and none is needed. It stays
    // in this list (and in ExtensionMessage) so the popup senders and the
    // content-script receiver share one typed contract; the SW's dispatcher
    // simply never sees it.
    'GET_CONTENT',
    // GET_SELECTION is delivered to the CONTENT SCRIPT via chrome.tabs.sendMessage
    // (src/content/selectionCapture.ts) — the selection-capture ask the popup
    // sends when the user records this page (PBI 2026-10-31-03). Like
    // GET_CONTENT it stays in this list so the popup sender and the
    // content-script receiver share one typed contract; the SW's dispatcher
    // never sees it.
    'GET_SELECTION',
    'FETCH_URL',
    'MANUAL_RECORD',
    'PREVIEW_RECORD',
    'SAVE_RECORD',
    'REGENERATE_SUMMARY',
    'ASK_HISTORY', // 履歴に聞く (PBI 2026-10-23-08): dashboard QA with citations
    'EXPORT_RESEARCH_REPORT', // 調査レポート一発生成 (PBI 2026-10-23-09): dashboard report delivery
    'TEST_CONNECTIONS',
    'TEST_OBSIDIAN',
    'TEST_AI',
    'GET_PRIVACY_CACHE',
    'ACTIVITY_UPDATE',
    'SESSION_LOCK_REQUEST',
    'CONTENT_CLEANSING_EXECUTED',
    'PING', // Service Worker health check
    'REFRESH_LOCAL_MARKDOWN_SCHEDULER', // Re-run initExportScheduler() after a timing change is saved
    'CONSENT_STATE_CHANGED', // Re-run updateConsentBadge() after accept/decline
    'DASHBOARD_SQLITE', // Dashboard SQLite query/update operations
    'GENERATE_REVIEW_SUMMARY', // Manually trigger weekly/monthly review summary generation
    'LOG_FORWARD', // Log relay from Offscreen Document / its Worker (no direct chrome.storage access)
    'OW_PROBE_QUERY', // E2E probe arming query (content script cannot read chrome.storage.session)
    'OW_PROBE_STATE', // E2E probe state relay (content script cannot write chrome.storage.session)
    'RECORDING_SKIP_REASON', // Recording skip reason relay (PBI 2026-10-31-01: content script cannot write chrome.storage.session)
    'PAUSE_RECORDING', // Popup-initiated pause (PBI 2026-10-17-01)
    'RESUME_RECORDING', // Popup-initiated early resume (PBI 2026-10-17-01)
    'GET_PAUSE_STATE', // Popup pause-state query (PBI 2026-10-17-01)
] as const;

/**
 * Derived type of the registry table (PBI 2026-11-08-08).
 *
 * Single-row edit point: adding a message type means appending one literal
 * above. Parity with the `ExtensionMessage` union is enforced by the
 * compile assert in src/messaging/messageEnvelope.ts — drift on either side
 * fails `npm run type-check`.
 */
export type ValidMessageType = (typeof VALID_MESSAGE_TYPES)[number];

/**
 * Full set of types that content scripts are allowed to send.
 * Canonical SSOT for MessageRouter's trust table — MessageRouter derives
 * its `contentScriptAllowed` Set from this array. Adding a new
 * content-script-allowed type requires editing only this array.
 */
export const CONTENT_SCRIPT_ALLOWED_TYPES = [
    'VALID_VISIT',
    'CONTENT_CLEANSING_EXECUTED',
    'CHECK_DOMAIN',
    'PING',
    'OW_PROBE_QUERY',
    'OW_PROBE_STATE',
    'RECORDING_SKIP_REASON', // PBI 2026-10-31-01: skip reason relay (session leg is SW-owned)
] as const;

export const NO_PAYLOAD_TYPES = [
    'CHECK_DOMAIN',
    'GET_CONTENT',
    'GET_SELECTION', // PBI 2026-10-31-03: bare envelope like GET_CONTENT
    'GET_PRIVACY_CACHE',
    'ACTIVITY_UPDATE',
    'SESSION_LOCK_REQUEST',
    'PING',
    'OW_PROBE_QUERY',
    'REFRESH_LOCAL_MARKDOWN_SCHEDULER',
    'CONSENT_STATE_CHANGED',
    'TEST_CONNECTIONS',
    'TEST_AI',
    'RESUME_RECORDING', // Bare envelope like PING (PBI 2026-10-17-01)
    'GET_PAUSE_STATE', // Bare envelope like PING (PBI 2026-10-17-01)
] as const;
