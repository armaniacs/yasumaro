/**
 * messageEnvelope.ts
 * Wire message type constants and discriminated union types — the single
 * home of the ExtensionMessage wire contract (PBI 2026-12-06-02).
 *
 * Moved from background/messageTypes.ts, which is now a type-only
 * re-export shim (like the runtime constants already were since
 * PBI 2026-11-08-08). The neutral wire layer no longer type-imports
 * background for its own contract: adding a message type is one row
 * here plus one literal in messageTypeRegistry.ts, held together by the
 * parity assert below.
 *
 * Type-only module: no runtime imports. background/messageTypes.ts keeps
 * the runtime re-exports (VALID_MESSAGE_TYPES et al.) for existing
 * importers.
 */

import type { ByteStatsFields } from './types.js';
import type { RegenerateCleanseMode } from '../utils/aiSummaryCleaner/cleanseModeLadder.js';
import type { SkipReasonCode } from '../utils/skipReason.js';
import type { FailureMetadata } from '../utils/failureTaxonomy.js';

// ============================================================================
// Progress notification (moved from background/ai/AIService.ts, PBI 2026-12-06-02)
// ============================================================================

/**
 * Progress notification emitted while a connection test walks the provider
 * priority list. Moved here because AiTestProgressMessage is part of the
 * wire contract (one-way AI_TEST_PROGRESS broadcast); background/ai/AIService.ts
 * re-exports it. Structurally identical to AIClient's AiTestProgress; declared
 * here so the wire layer never type-imports background.
 */
export interface AiTestProgress {
  /** Correlation id so a receiver only renders progress from its own run. */
  runId?: string;
  provider: string;
  model?: string;
  /** 0-based index of the slot currently being tested. */
  index: number;
  /** Total number of slots in the priority list. */
  total: number;
}

// ============================================================================
// Reusable payload fragments
// ============================================================================

/**
 * Byte tracking fields used across multiple message payloads
 * for content size analytics.
 */
/**
 * Transport-side byte statistics for SQLITE_* and CONTENT_* hops. The field
 * set itself is owned by the neutral messaging layer (ByteStatsFields, PBI
 * 2026-11-28-01); this payload extends it with the transport-only fallback
 * fields and keeps cleansedReason strict (the wire layer was drifting to
 * string).
 */
interface ByteStatsPayload extends ByteStatsFields {
    /** PBI 05: extraction fallback outcome (VALID_VISIT carries it end-to-end). */
    fallbackTriggered?: boolean;
    fallbackReason?: string;
}

/**
 * PBI 2026-10-31-03: saved-row origin marker. 'selection' when the record's
 * content came from the user's selection (utils/selectionText
 * SELECTION_CONTENT_ORIGIN); absent on normal page records. The validator
 * pins the allowlist, so an arbitrary origin string never reaches the
 * content_origin column.
 */
interface ContentOriginPayload {
    contentOrigin?: string;
}

// ============================================================================
// Individual message types (discriminated by `type`)
// ============================================================================

export type ValidVisitMessage = {
    type: 'VALID_VISIT';
    payload: { content: string; force?: boolean } & ByteStatsPayload;
};

export type CheckDomainMessage = {
    type: 'CHECK_DOMAIN';
};

type GetContentMessage = {
    type: 'GET_CONTENT';
    /** PBI 04: optional one-shot cleanse override (tabs.sendMessage path only). */
    payload?: { cleanseMode?: RegenerateCleanseMode };
};

/**
 * PBI 2026-10-31-03: selection-capture ask. Delivered to the content script
 * via chrome.tabs.sendMessage (src/content/selectionCapture.ts), never to the
 * Service Worker — no registry handler exists. The reply carries the raw
 * window.getSelection().toString(); normalization + the 10,000-char cap are
 * the consumer's job (utils/selectionText.js), so the same helper serves both
 * capture paths.
 */
type GetSelectionMessage = {
    type: 'GET_SELECTION';
};

/** PBI 04: manual AI-summary regeneration against an existing row. */
export type RegenerateSummaryMessage = {
    type: 'REGENERATE_SUMMARY';
    payload: {
        id: number;
        /** The entry's current URL — carried by the dashboard (rows are visible there; the SW has no by-id read). */
        url: string;
        title: string;
        cleanseMode: RegenerateCleanseMode;
        force?: boolean;
    };
};

/**
 * PBI 2026-10-23-08: 履歴に聞く — ask the local history a question and get an
 * answer with citations. The handler forces mode 'local_only', so the typed
 * text never leaves the device; `collectionId` names the saved collection the
 * question targets (M2). Present but optional so the empty shape stays
 * representable.
 */
export type AskHistoryMessage = {
    type: 'ASK_HISTORY';
    payload: {
        question: string;
        collectionId?: string | null;
    };
};

/**
 * PBI 2026-10-23-09: 調査レポート一発生成 — the panel conditions pick the
 * selection rows and the background assembles the four-section Markdown.
 * The scope is the same condition shape as the saved collections (PBI 06).
 */
export type ExportResearchReportMessage = {
    type: 'EXPORT_RESEARCH_REPORT';
    payload: {
        scope?: {
            search?: string;
            tag?: string;
            since?: number;
            until?: number;
        };
        sendToObsidian?: boolean;
    };
};

export type FetchUrlMessage = {
    type: 'FETCH_URL';
    payload: { url: string };
};

export type ManualRecordMessage = {
    type: 'MANUAL_RECORD';
    payload: { title: string; url: string; content: string; force?: boolean; skipAi?: boolean } & ByteStatsPayload
        & ContentOriginPayload;
};

export type PreviewRecordMessage = {
    type: 'PREVIEW_RECORD';
    payload: { title: string; url: string; content: string; force?: boolean } & ByteStatsPayload & ContentOriginPayload;
};

export type SaveRecordMessage = {
    type: 'SAVE_RECORD';
    payload: { title: string; url: string; content: string; force?: boolean; maskedCount?: number } & ByteStatsPayload
        & ContentOriginPayload;
};

export type TestConnectionsMessage = {
    type: 'TEST_CONNECTIONS';
};

export type TestObsidianMessage = {
    type: 'TEST_OBSIDIAN';
    /**
     * Form values forwarded so Test Connection evaluates the same loopback
     * rule as a saved config (PBI 2026-09-19-22). Empty fields are filtered
     * by the handler; an empty payload falls back to stored settings.
     */
    payload?: { apiKey?: string; protocol?: string; port?: string; host?: string };
};

export type TestAiMessage = {
    type: 'TEST_AI';
    /** Optional correlation id from the initiating Dashboard tab, used to
     * filter progress broadcasts so multiple tabs do not interfere. */
    runId?: string;
};

/**
 * TEST_OBSIDIAN response.
 *
 * `failure` is optional and present only on failures. Consumers branch on
 * `failure.kind` (network / timeout / …), never on `message`: the Service
 * Worker rewrites every transport error into a sanitized sentence before
 * returning, so a message substring cannot identify the kind and differs
 * per browser (Chrome `Failed to fetch` vs Firefox `NetworkError when
 * attempting to fetch resource`). PBI 2026-09-26-09.
 */
export interface TestObsidianResponse {
    success: true;
    obsidian: {
        success: boolean;
        message: string;
        failure?: FailureMetadata;
    };
}

export type GetPrivacyCacheMessage = {
    type: 'GET_PRIVACY_CACHE';
};

export type ActivityUpdateMessage = {
    type: 'ACTIVITY_UPDATE';
    payload?: Record<string, never>;
};

export type SessionLockRequestMessage = {
    type: 'SESSION_LOCK_REQUEST';
};

export type ContentCleansingExecutedMessage = {
    type: 'CONTENT_CLEANSING_EXECUTED';
    payload: { hardStripRemoved: number; keywordStripRemoved: number; totalRemoved: number };
};

export type PingMessage = {
    type: 'PING';
};

/**
 * PBI 2026-10-17-01 (pause autosave temporarily): popup-initiated pause
 * controls. Extension-only (never in CONTENT_SCRIPT_ALLOWED_TYPES) —
 * content scripts have no legitimate reason to pause recording.
 */
export type PauseRecordingMessage = {
    type: 'PAUSE_RECORDING';
    payload: { minutes: 30 | 60 | 90 | 120 };
};

export type ResumeRecordingMessage = {
    type: 'RESUME_RECORDING';
};

export type GetPauseStateMessage = {
    type: 'GET_PAUSE_STATE';
};

/**
 * PBI 2026-10-11-08 (NN08 follow-up): E2E probe relay. Content scripts
 * cannot reach chrome.storage.session (empirically confirmed: armed flag set
 * via SW, new code running, yet zero publishes), so arming queries and state
 * reports travel as runtime messages; the SW owns the session leg.
 * No externally_connectable in the manifest, so page JS cannot send these.
 */
export type OwE2eProbeQueryMessage = {
    type: 'OW_PROBE_QUERY';
};

export type OwE2EProbeStateMessage = {
    type: 'OW_PROBE_STATE';
    // Inline copy of OWTestState (SSOT: src/utils/e2eTestState.ts) so the wire
    // shape stays readable next to the type. Drift is pinned by the runtime
    // validator (validators.ts six-key allowlist) and its tests.
    payload: {
        maxScrollPercentage: number;
        isValidVisitReported: boolean;
        startTime: number;
        minVisitDuration: number;
        minScrollDepth: number;
        duration: number;
    };
};

/**
 * PBI 2026-10-31-01: recording skip reason relay. Content scripts cannot
 * reach chrome.storage.session, so the condition-not-met skip decided by the
 * pre-pipeline visit gate (visitGating) travels as a runtime message and the
 * SW owns the session leg (handlers/recordingSkipReasonHandlers.ts). The
 * payload is a reason code only — no URL, title, or content. The reason code
 * domain is the shared skip vocabulary (SSOT: src/utils/skipReason.ts); the
 * runtime validator pins it.
 */
export type RecordingSkipReasonMessage = {
    type: 'RECORDING_SKIP_REASON';
    payload: { reason: SkipReasonCode };
};

type RefreshLocalMarkdownSchedulerMessage = {
    type: 'REFRESH_LOCAL_MARKDOWN_SCHEDULER';
};

/**
 * Consent accept/decline trigger.
 *
 * INTENTIONAL: this message carries no consent value. Both accept and
 * decline send the identical bare envelope (registered in NO_PAYLOAD_TYPES;
 * PayloadForType resolves to never). Receivers must re-read the current
 * state via getPrivacyConsent() from chrome.storage.
 *
 * Rationale: the SSOT for consent state is chrome.storage. Carrying the
 * value on the message would open a path where a stale value is trusted
 * when message arrival order and storage write order diverge. When the
 * value is needed, read storage.
 */
type ConsentStateChangedMessage = {
    type: 'CONSENT_STATE_CHANGED';
};

export type GenerateReviewSummaryMessage = {
    type: 'GENERATE_REVIEW_SUMMARY';
    payload: { periodType: 'weekly' | 'monthly' };
};

/**
 * Log forwarding from contexts without direct chrome.storage/logger access
 * (Offscreen Document, its Worker). See src/offscreen/offscreenLogger.ts.
 */
export type LogForwardMessage = {
    type: 'LOG_FORWARD';
    payload: {
        level: 'warn' | 'error' | 'info';
        message: string;
        details?: Record<string, unknown>;
        source: string;
    };
};

// ============================================================================
// Discriminated union of all extension messages
// ============================================================================

/**
 * Type-safe union of all messages the Service Worker can receive.
 * Discriminate on `type` to narrow to a specific message shape.
 */
import type { DashboardSqliteRequest } from './dashboardSqliteProtocol.js';
import type { ValidMessageType, AI_TEST_PROGRESS_MESSAGE_TYPE } from './messageTypeRegistry.js';
type DashboardSqliteMessage = {
    type: 'DASHBOARD_SQLITE';
    payload?: DashboardSqliteRequest;
};

export type ExtensionMessage = (
    | ValidVisitMessage
    | CheckDomainMessage
    | GetContentMessage
    | GetSelectionMessage
    | FetchUrlMessage
    | ManualRecordMessage
    | PreviewRecordMessage
    | SaveRecordMessage
    | TestConnectionsMessage
    | TestObsidianMessage
    | TestAiMessage
    | GetPrivacyCacheMessage
    | ActivityUpdateMessage
    | SessionLockRequestMessage
    | ContentCleansingExecutedMessage
    | PingMessage
    | PauseRecordingMessage
    | ResumeRecordingMessage
    | GetPauseStateMessage
    | OwE2eProbeQueryMessage
    | OwE2EProbeStateMessage
    | RecordingSkipReasonMessage
    | RefreshLocalMarkdownSchedulerMessage
    | ConsentStateChangedMessage
    | GenerateReviewSummaryMessage
    | RegenerateSummaryMessage
    | AskHistoryMessage
    | ExportResearchReportMessage
    | DashboardSqliteMessage
    | LogForwardMessage
) & { protocolVersion: number };

export interface AiTestProgressMessage {
    type: typeof AI_TEST_PROGRESS_MESSAGE_TYPE;
    progress: AiTestProgress;
}

// ----------------------------------------------------------------------------
// PBI 2026-11-08-08: union/registry parity compile assert (home moved to
// the neutral wire layer by PBI 2026-12-06-02).
// The `ExtensionMessage` union above and `VALID_MESSAGE_TYPES` in
// src/messaging/messageTypeRegistry.ts must hold the same set of types.
// (AI_TEST_PROGRESS stays outside both: it is a one-way broadcast, never an
// SW-bound request.) Adding a message type on one side without the other
// fails `npm run type-check`. The re-export block below is unchanged.
// ----------------------------------------------------------------------------
type _UnionExcess = Exclude<ExtensionMessage['type'], ValidMessageType>;
type _RegistryExcess = Exclude<ValidMessageType, ExtensionMessage['type']>;
type _AssertNever<T extends never> = T;
type _CheckUnionCoveredByRegistry = _AssertNever<_UnionExcess>;
type _CheckRegistryCoveredByUnion = _AssertNever<_RegistryExcess>;
