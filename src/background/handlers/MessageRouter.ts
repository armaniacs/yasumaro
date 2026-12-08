// @layer 2 — Deep module hiding 20 handler registrations + trust/validator tables
/**
 * MessageRouter — deep module hiding the 20 handler shallow registry
 *
 * The legacy shallow registry exposed register(type, handler, trust, validator) with
 * 19 types × trust × validator combinations. Callers must know which trust level
 * each type needs and which validator to attach. The true bug surface is policy
 * leakage (e.g., VALID_VISIT is content-script-allowed but DASHBOARD_SQLITE is
 * extension-only) — a new handler added without trust is a vulnerability.
 *
 * MessageRouter collapses this behind one seam: dispatch(msg, sender) → Response.
 * trust and validator tables are internal, derived from a single source of truth.
 * Callers learn one method; adding a handler is one place, not 19.
 *
 * Deletion test: deleting MessageRouter forces 19 register() calls to reappear
 * across callers. Deleting the shallow registry (a Map put) only moves one line.
 */

import { CONTENT_SCRIPT_ALLOWED_TYPES, NO_PAYLOAD_TYPES } from '../messageTypes.js';
import { errorMessage } from '../../utils/errorUtils.js';
import { checkSenderTrust, type SenderTrustLevel } from './senderTrust.js';
import {
  createValidVisitHandler,
  createManualRecordHandler,
  createSaveRecordHandler,
  createRegenerateSummaryHandler,
} from './recordingHandlers.js';
import { createAskHistoryHandler, type AskHistorySearch } from './askHistoryHandlers.js';
import { createResearchReportHandler } from './researchReportHandlers.js';
import type { ResearchReportGenerator } from '../researchReportGenerator.js';
import { getSavedCollections } from '../../utils/storage/savedCollectionsRepository.js';
import {
  createTestConnectionsHandler,
  createTestObsidianHandler,
  createTestAiHandler,
} from './testingHandlers.js';
import {
  createE2EProbeQueryHandler,
  createE2EProbeStateHandler,
} from './e2eProbeHandlers.js';
import { createRecordingSkipReasonHandler } from './recordingSkipReasonHandlers.js';
import {
  createPauseRecordingHandler,
  createResumeRecordingHandler,
  createGetPauseStateHandler,
} from './pauseHandlers.js';
import { schedulePause, clearPause, createChromePauseStorage } from '../recording/recordingPause.js';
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
} from './systemHandlers.js';
import {
  validVisitValidator,
  dashboardSqliteValidator,
  fetchUrlValidator,
  manualRecordValidator,
  checkDomainValidator,
  contentCleansingExecutedValidator,
  regenerateSummaryValidator,
  askHistoryValidator,
  exportResearchReportValidator,
  testObsidianValidator,
  runIdValidator,
  e2eProbeQueryValidator,
  e2eProbeStateValidator,
  recordingSkipReasonValidator,
  generateReviewSummaryValidator,
  logForwardValidator,
} from '../../messaging/validators.js';
import type { TabCache } from '../tabCache.js';
import type { AIService, AiTestProgress } from '../ai/AIService.js';
import type { ObsidianClient } from '../obsidianClient.js';
import type { Settings } from '../../utils/storage/types.js';
import type { PrivacyInfo } from '../../utils/privacyChecker.js';
import type { RecordingRunner } from './recordingHandlers.js';
import type { MessageValidator } from '../../messaging/validators.js';
import type { RecordingAdmission, RecordingAdmit } from '../recording/recordingAdmission.js';
import type { RegenerateCleanseMode } from '../../utils/aiSummaryCleaner/cleanseModeLadder.js';
import type { ContentResponse } from '../../messaging/types.js';
import type { ReviewSummaryResult } from '../../messaging/types.js';

/**
 * Heterogeneous collection type: the router stores handlers for different
 * message types in a single Map. Each handler factory internally narrows
 * the message to its specific type (e.g., ValidVisitMessage, ManualRecordMessage).
 *
 * `any` is retained here because:
 * - `unknown` would break `satisfies Record<string, MessageHandler>` (contravariance)
 * - `ExtensionMessage` would require all 20 handler factories to change their parameter types
 * Type safety is preserved at the call site via `satisfies` and at each handler's internal narrowing.
 */
export type MessageHandler = (
  // eslint-disable-next-line @typescript-eslint/no-explicit-any -- architectural: heterogeneous collection
  message: any,
  sender: chrome.runtime.MessageSender,
  sendResponse: (response?: unknown) => void,
) => void | Promise<void>;

export interface CommonHandlerDeps {
  runtimeId?: string;
  dashboardSqliteHandler: MessageHandler;
}

export interface RecordingHandlerDeps {
  recordingPipeline: Pick<RecordingRunner, 'record'>;
  tabCache: Pick<TabCache, 'add' | 'update'>;
  /**
   * The shared admission pre-stage (consent → settings → sender narrow → rate),
   * built once by the composition root. The router narrows it into the
   * per-handler admit adapter; handlers never see the limiter or the consent
   * reader directly.
   */
  recordingAdmission: RecordingAdmission;
  fetchManualContent: (url: string) => Promise<string>;
  fetchRegenerated: (url: string, cleanseMode: RegenerateCleanseMode) => Promise<ContentResponse>;
  setUrlContent: (url: string, content: string) => Promise<void>;
  autoSavedBadgeTabs: {
    add(tabId: number): void;
    has(tabId: number): boolean;
  };
}

export interface TestingHandlerDeps {
  obsidian: Pick<ObsidianClient, 'testConnection'>;
  // PBI 2026-10-23-08: generateSummary rides the same seam — the QA handler
  // forces mode 'local_only' on it, never a remote provider.
  aiService: Pick<AIService, 'testConnection' | 'generateSummary'>;
  clearSettingsCache: () => void;
  notifyAiTestProgress: (progress: AiTestProgress) => void;
}

/**
 * PBI 2026-10-23-08: 履歴に聞く — the composition seam the QA handler reads
 * evidence through. Admission and the AI answer seam are composed inside the
 * router (shared admit + deps.aiService.generateSummary).
 */
export interface AskHistoryHandlerDeps {
  askEvidenceSearch: AskHistorySearch;
}

/**
 * PBI 2026-10-23-09: 調査レポート一発生成 — the composition seam the report
 * handler reads generation + delivery through (created once by the root).
 */
export interface ResearchReportHandlerDeps {
  researchReportGenerator: ResearchReportGenerator;
}

export interface SystemHandlerDeps {
  buildAllowedUrls: (settings: Settings) => Set<string>;
  getSettings: () => Promise<Settings>;
  isDomainAllowed: (url: string) => Promise<boolean>;
  getPrivacyCache: () => Map<string, PrivacyInfo> | null;
  autoSavedBadgeTabs: {
    add(tabId: number): void;
    has(tabId: number): boolean;
  };
}

export interface LifecycleHandlerDeps {
  updateActivity: () => Promise<void>;
  lockSession: () => Promise<void>;
  initExportScheduler: () => Promise<void>;
  updateConsentBadge: () => Promise<void>;
  generateWeeklySummary: () => Promise<ReviewSummaryResult>;
  generateMonthlySummary: () => Promise<ReviewSummaryResult>;
}

export type MessageRouterDeps =
  CommonHandlerDeps &
  RecordingHandlerDeps &
  TestingHandlerDeps &
  SystemHandlerDeps &
  LifecycleHandlerDeps &
  AskHistoryHandlerDeps &
  ResearchReportHandlerDeps;

/**
 * PBI 2026-12-05-01: handler types allowed to dispatch without a registered
 * payload validator. Every entry must carry a non-empty reason; the parity
 * pin in message-types-consistency.test.ts imports this table and fails on a
 * missing reason or on an entry that names no handler, so an exemption
 * cannot be added silently.
 */
export const VALIDATOR_EXEMPT_TYPES: ReadonlyArray<{
  readonly type: string;
  readonly reason: string;
}> = [
  {
    type: 'PAUSE_RECORDING',
    reason: 'handler-internal self-check is the only defense line: pauseHandlers.ts maps recordingPause.validatePauseMinutes before scheduling',
  },
];

const VALIDATOR_EXEMPT_TYPE_SET: ReadonlySet<string> = new Set(
  VALIDATOR_EXEMPT_TYPES.map((entry) => entry.type),
);

/** Fail-closed classification source (PBI 2026-12-05-01): payload-less types
 *  need no validator — a Set for the per-dispatch lookup. */
const NO_PAYLOAD_TYPE_SET: ReadonlySet<string> = new Set<string>(NO_PAYLOAD_TYPES as readonly string[]);

export class MessageRouter {
  private handlers = new Map<string, MessageHandler>();
  private trustLevels = new Map<string, SenderTrustLevel>();
  private validators = new Map<string, MessageValidator<unknown>>();
  private runtimeId: string | undefined;

  constructor(deps: MessageRouterDeps) {
    this.runtimeId = deps.runtimeId ?? (typeof chrome !== 'undefined' ? chrome.runtime?.id : undefined);

    // — Deep implementation: 20 handlers + trust table + 10 validators are all hidden behind the seam —
    const validVisitPick = {
      tabCache: deps.tabCache,
      recordingPipeline: deps.recordingPipeline,
    };
    const fetchUrlPick = {
      getSettings: deps.getSettings,
      buildAllowedUrls: deps.buildAllowedUrls,
    };
    const checkDomainPick = {
      isDomainAllowed: deps.isDomainAllowed,
    };
    // PBI 03: one shared admission pre-stage — the router narrows it into the
    // per-handler admit adapter, so each handler receives only its own gates.
    const admit: RecordingAdmit = (kind, sender) => deps.recordingAdmission.admit(kind, sender);

    // PBI 2026-12-03-17: MANUAL_RECORD and PREVIEW_RECORD share ONE handler
    // instance. The factory is stateless — the manual/preview branch is
    // message.type itself (skipAi in recordingHandlers.ts, previewOnly in its
    // record request) — so the same instance under both keys is
    // byte-identical to the previous two factory calls. The registration pin
    // in MessageRouter.test.ts holds this shared reference; if per-key state
    // is ever needed, that pin is the detection point.
    const manualRecordHandler = createManualRecordHandler({
      admit,
      fetchContent: deps.fetchManualContent,
      recordingPipeline: deps.recordingPipeline,
      setUrlContent: deps.setUrlContent,
    });

    const handlers: Record<string, MessageHandler> = {
      VALID_VISIT: createValidVisitHandler({
        admit,
        cacheTab: validVisitPick.tabCache.add.bind(validVisitPick.tabCache),
        updateCachedTab: validVisitPick.tabCache.update.bind(validVisitPick.tabCache),
        recordVisit: (data) => validVisitPick.recordingPipeline.record(data),
        addBadgeTab: (tabId) => deps.autoSavedBadgeTabs.add(tabId),
        hasBadgeTab: (tabId) => deps.autoSavedBadgeTabs.has(tabId),
      }),
      FETCH_URL: createFetchUrlHandler({ getSettings: fetchUrlPick.getSettings, buildAllowedUrls: fetchUrlPick.buildAllowedUrls }),
      MANUAL_RECORD: manualRecordHandler,
      PREVIEW_RECORD: manualRecordHandler,
      SAVE_RECORD: createSaveRecordHandler({
        admit,
        recordingPipeline: deps.recordingPipeline,
        setUrlContent: deps.setUrlContent,
      }),
      // PBI 04: extension-only trust (default branch below — not in either allowlist).
      REGENERATE_SUMMARY: createRegenerateSummaryHandler({
        admit,
        fetchExtracted: deps.fetchRegenerated,
        recordingPipeline: deps.recordingPipeline,
      }),
      // PBI 2026-10-23-08: 履歴に聞く — evidence search + local-only answer.
      // Bound arrow: aiService.generateSummary is a prototype method (reads
      // this.config) — passing it detached would throw on every answered QA.
      ASK_HISTORY: createAskHistoryHandler({
        admit,
        search: deps.askEvidenceSearch,
        generateAnswer: (content, options) => deps.aiService.generateSummary(content, options),
        loadCollection: async (id) => (await getSavedCollections())[id]?.query ?? null,
      }),
      // PBI 2026-10-23-09: 調査レポート一発生成 — four-section Markdown from
      // the panel conditions, delivered through the existing export paths.
      EXPORT_RESEARCH_REPORT: createResearchReportHandler({
        researchReportGenerator: deps.researchReportGenerator,
      }),
      CONTENT_CLEANSING_EXECUTED: createContentCleansingExecutedHandler({}),
      CHECK_DOMAIN: createCheckDomainHandler({ isDomainAllowed: checkDomainPick.isDomainAllowed }),
      TEST_CONNECTIONS: createTestConnectionsHandler({
        testObsidian: () => deps.obsidian.testConnection(),
        testAi: () => deps.aiService.testConnection(),
      }),
      TEST_OBSIDIAN: createTestObsidianHandler({ testConnection: (override) => deps.obsidian.testConnection(override) }),
      TEST_AI: createTestAiHandler({
        clearSettingsCache: deps.clearSettingsCache,
        testConnection: (onProgress, runId) => deps.aiService.testConnection(onProgress, runId),
        notifyProgress: deps.notifyAiTestProgress,
      }),
      GET_PRIVACY_CACHE: createGetPrivacyCacheHandler({ getPrivacyCache: deps.getPrivacyCache }),
      ACTIVITY_UPDATE: createActivityUpdateHandler({ updateActivity: deps.updateActivity }),
      SESSION_LOCK_REQUEST: createSessionLockRequestHandler({ lockSession: deps.lockSession }),
      PING: createPingHandler({}),
      PAUSE_RECORDING: createPauseRecordingHandler({ schedulePause: (m) => schedulePause(m) }),
      RESUME_RECORDING: createResumeRecordingHandler({ clearPause: () => clearPause() }),
      GET_PAUSE_STATE: createGetPauseStateHandler({ getState: () => createChromePauseStorage().getPausedUntil() }),
      REFRESH_LOCAL_MARKDOWN_SCHEDULER: createRefreshLocalMarkdownSchedulerHandler({ initExportScheduler: deps.initExportScheduler }),
      CONSENT_STATE_CHANGED: createConsentStateChangedHandler({ updateConsentBadge: deps.updateConsentBadge }),
      GENERATE_REVIEW_SUMMARY: createGenerateReviewSummaryHandler({
        generateWeeklySummary: deps.generateWeeklySummary,
        generateMonthlySummary: deps.generateMonthlySummary,
      }),
      LOG_FORWARD: createLogForwardHandler(),
      DASHBOARD_SQLITE: deps.dashboardSqliteHandler,
      OW_PROBE_QUERY: createE2EProbeQueryHandler(),
      OW_PROBE_STATE: createE2EProbeStateHandler(),
      // PBI 2026-10-31-01: skip reason relay — the SW owns the session leg
      // content scripts cannot reach.
      RECORDING_SKIP_REASON: createRecordingSkipReasonHandler(),
    };

    const contentScriptAllowed = new Set<string>(CONTENT_SCRIPT_ALLOWED_TYPES as readonly string[]);
    for (const [type, handler] of Object.entries(handlers)) {
      this.handlers.set(type, handler);
      // VALID_VISIT/CHECK_DOMAIN must originate from a live web page —
      // the 'tab-page-only' tier (PBI 2026-09-12-12). Everything else keeps
      // the previous mapping.
      this.trustLevels.set(
        type,
        type === 'VALID_VISIT' || type === 'CHECK_DOMAIN'
          ? 'tab-page-only'
          : contentScriptAllowed.has(type) ? 'content-script-allowed' : 'extension-only',
      );
    }

    this.setValidator('VALID_VISIT', validVisitValidator);
    this.setValidator('DASHBOARD_SQLITE', dashboardSqliteValidator);
    this.setValidator('FETCH_URL', fetchUrlValidator);
    this.setValidator('MANUAL_RECORD', manualRecordValidator);
    this.setValidator('PREVIEW_RECORD', manualRecordValidator);
    this.setValidator('SAVE_RECORD', manualRecordValidator);
    this.setValidator('CHECK_DOMAIN', checkDomainValidator);
    this.setValidator('CONTENT_CLEANSING_EXECUTED', contentCleansingExecutedValidator);
    this.setValidator('REGENERATE_SUMMARY', regenerateSummaryValidator);
    this.setValidator('ASK_HISTORY', askHistoryValidator);
    this.setValidator('EXPORT_RESEARCH_REPORT', exportResearchReportValidator);
    this.setValidator('TEST_OBSIDIAN', testObsidianValidator);
    // PBI 2026-12-05-01: TEST_AI's top-level runId used to reach the handler
    // unexamined through dispatch's fail-open skip — the same incident class
    // as GENERATE_REVIEW_SUMMARY / LOG_FORWARD below.
    this.setValidator('TEST_AI', runIdValidator);
    this.setValidator('OW_PROBE_QUERY', e2eProbeQueryValidator);
    this.setValidator('OW_PROBE_STATE', e2eProbeStateValidator);
    // PBI 2026-10-31-01: the skip-reason handler persists a normalized record
    // into extension state, so the payload validator runs before it.
    this.setValidator('RECORDING_SKIP_REASON', recordingSkipReasonValidator);
    // PBI 2026-10-21-02: GENERATE_REVIEW_SUMMARY / LOG_FORWARD had handlers
    // but no registered validator, so dispatch's fail-open skip let invalid
    // payloads reach them unexamined.
    this.setValidator('GENERATE_REVIEW_SUMMARY', generateReviewSummaryValidator);
    this.setValidator('LOG_FORWARD', logForwardValidator);
  }

  /**
   * `MessageValidator<T>` declares `validate(msg: unknown): T`, so any
   * `MessageValidator<SpecificType>` is assignable to the stored
   * `MessageValidator<unknown>` — a new handler registers its validator
   * with one cast-free line here instead of a double cast.
   */
  private setValidator(type: string, validator: MessageValidator<unknown>): void {
    this.validators.set(type, validator);
  }

  /**
   * Deep seam: one method hides 20 handlers + trust table + 10 validators
   * Returns true if the message was handled (async response), false otherwise.
   */
  dispatch(
    message: unknown,
    sender: chrome.runtime.MessageSender,
    sendResponse: (response?: unknown) => void
  ): boolean {
    const type = (message as { type?: string })?.type;
    if (typeof type !== 'string') {
      sendResponse({ success: false, error: 'Missing message type' });
      return false;
    }
    const handler = this.handlers.get(type);
    if (!handler) {
      return false;
    }
    const trust = this.trustLevels.get(type)!;
    // PBI 2026-09-12-12: the strict tab-page rule lives in senderTrust
    // (tier 'tab-page-only') — the router makes a single checkSenderTrust
    // call and owns no trust literals of its own.
    const decision = checkSenderTrust(sender, trust, type, this.runtimeId);
    if (!decision.allowed) {
      sendResponse({ success: false, error: decision.error });
      return false;
    }
    const validator = this.validators.get(type);
    if (validator) {
      try {
        validator.validate(message);
      } catch (err) {
        const msg = errorMessage(err);
        sendResponse({ success: false, error: msg });
        return false;
      }
    } else if (!NO_PAYLOAD_TYPE_SET.has(type) && !VALIDATOR_EXEMPT_TYPE_SET.has(type)) {
      // PBI 2026-12-05-01: fail-closed. The previous fail-open skip is how
      // GENERATE_REVIEW_SUMMARY / LOG_FORWARD received unexamined payloads
      // (PBI 2026-10-21-02): a handler without a validator used to get
      // whatever the sender attached. Types without a payload contract are
      // covered by NO_PAYLOAD_TYPES and VALIDATOR_EXEMPT_TYPES names the
      // reasoned exceptions; everything else must have a validator or the
      // message is rejected before the handler runs. The same drift turns
      // the handlers⇔validators parity pin red.
      sendResponse({ success: false, error: `No validator registered for ${type}` });
      return false;
    }
    Promise.resolve(handler(message, sender, sendResponse)).catch((err) => {
      sendResponse({ success: false, error: errorMessage(err) });
    });
    return true;
  }

  /** For tests: expose handler count via the seam */
  getHandlerCount(): number {
    return this.handlers.size;
  }

  /**
   * Observable accessors over the private tables — lets tests and the
   * service-worker export individual handlers without casting into
   * private state.
   */
  getHandler(type: string): MessageHandler | undefined {
    return this.handlers.get(type);
  }

  getTrustLevel(type: string): SenderTrustLevel | undefined {
    return this.trustLevels.get(type);
  }

  getRegisteredTypes(): string[] {
    return [...this.handlers.keys()];
  }
}

/**
 * Factory for the deep module — hides the 20 handler wiring.
 * Two adapters justify the seam: prod deps vs InMemory test deps.
 */
export function createMessageRouter(deps: MessageRouterDeps): MessageRouter {
  return new MessageRouter(deps);
}
