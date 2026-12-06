/**
 * messageTypes.ts
 * Service Worker message types — type-only re-export shim (PBI 2026-12-06-02).
 *
 * The canonical definitions live in the neutral wire layer
 * (src/messaging/messageEnvelope.ts) so the wire layer never imports types
 * from background. This module keeps re-exporting them for existing
 * importers, exactly as it already did for the runtime constants
 * (VALID_MESSAGE_TYPES et al., PBI 2026-11-08-08).
 */

export type {
    ValidVisitMessage,
    CheckDomainMessage,
    RegenerateSummaryMessage,
    AskHistoryMessage,
    ExportResearchReportMessage,
    FetchUrlMessage,
    ManualRecordMessage,
    PreviewRecordMessage,
    SaveRecordMessage,
    TestConnectionsMessage,
    TestObsidianMessage,
    TestAiMessage,
    TestObsidianResponse,
    GetPrivacyCacheMessage,
    ActivityUpdateMessage,
    SessionLockRequestMessage,
    ContentCleansingExecutedMessage,
    PingMessage,
    PauseRecordingMessage,
    ResumeRecordingMessage,
    GetPauseStateMessage,
    OwE2eProbeQueryMessage,
    OwE2EProbeStateMessage,
    RecordingSkipReasonMessage,
    GenerateReviewSummaryMessage,
    LogForwardMessage,
    ExtensionMessage,
    AiTestProgress,
    AiTestProgressMessage,
} from '../messaging/messageEnvelope.js';

// The canonical definitions live in src/messaging/messageTypeRegistry.ts so
// the wire layer never imports runtime values from background. This module
// keeps re-exporting them for existing importers.
export {
    AI_TEST_PROGRESS_MESSAGE_TYPE,
    VALID_MESSAGE_TYPES,
    CONTENT_SCRIPT_ALLOWED_TYPES,
    NO_PAYLOAD_TYPES,
} from '../messaging/messageTypeRegistry.js';
