// @layer 0 — Foundation: pure constants, no dependencies
/**
 * utils/limits.ts
 * Canonical registry for message-pipeline size caps.
 *
 * Validators, background handlers, and the dashboard pre-check all read
 * from here so the same concept cannot drift into per-module literals.
 * Every value below is the strictest effective bound previously enforced
 * on the validated path (MessageRouter runs the validator before the
 * handler), so unifying changes no reachable accept/reject decision.
 */

export const MAX_CONTENT_LENGTH = 1_000_000;
export const MAX_TITLE_LENGTH = 500;
export const MAX_SEARCH_QUERY_LENGTH = 1_000;

/**
 * archive_create yasumaroVersion string cap (1..64 chars; the version reaches
 * the payload as the extension's own semver string, so 64 is generous
 * headroom). Previously an inline literal in the validator (PBI 2026-12-03-06).
 */
export const MAX_YASUMARO_VERSION_CHARS = 64;

/**
 * Per-request import row cap. Previously 1000 in the validator against
 * 5000 in the handler; the validator gate fires first, so 1000 was the
 * effective bound and is kept.
 */
export const MAX_IMPORT_ROWS = 1_000;

/** Import payload size estimate (JSON length), enforced by the validator. */
export const MAX_IMPORT_BYTES = 2_000_000;

/**
 * restore_chunk.data base64 length cap. Each chunk decodes to at most
 * 3 MiB of DB bytes (base64 inflates by 4/3). This is the ONLY per-message
 * enforcement point of the restore transport: the single-shot restore_db
 * subtype (and its whole-DB string cap) was removed in favor of the staging
 * chunk session, whose whole-session budget is MAX_RESTORE_SESSION_BYTES.
 */
export const MAX_RESTORE_CHUNK_BASE64 = 4 * 1024 * 1024;

/**
 * Prefix of restore-session staging file names, issued by the OPFS worker
 * at restore_begin. Naming and validation follow the archive_incoming_
 * precedent (utils/archiveGuards.ts builds its regex from this prefix).
 */
export const RESTORE_STAGING_NAME_PREFIX = 'restore_incoming_';

/**
 * Prefix of backup-download staging file names, issued by the OPFS worker
 * at backup_begin. The live DB is copied to staging so later chunk reads
 * cannot observe WAL appends (same reason the restore direction stages the
 * incoming file before commit).
 */
export const BACKUP_STAGING_NAME_PREFIX = 'backup_outgoing_';

/** archive_export chunk length; base64 hops stay under the 10MB message ceiling. */
export const MAX_ARCHIVE_EXPORT_CHUNK_BYTES = 8 * 1024 * 1024;

/**
 * append_to_obsidian ids per request. Previously 1000 in the validator
 * against 100 in the handler; requests with 101-1000 ids were rejected
 * by the handler, so 100 was the effective bound and is kept.
 */
export const MAX_APPEND_IDS = 100;

/**
 * INTENTIONAL divergence, documented but not unified: the OPFS worker caps
 * audit-log reads at 1000 (opfsWorker/auditHandlers.ts) while the IDB backend
 * allows 100000 (IdbVfsBackend.queryAuditLog). Each backend owns its constant;
 * these names exist so the split is greppable from one place.
 */
export const AUDIT_CAP_OPFS = 1_000;
export const AUDIT_CAP_IDB = 100_000;
/** Fallback (chrome.storage.local) audit-read cap. Matches the OPFS worker:
 *  the blob is bounded by the local quota and the 7-day retention sweep. */
export const AUDIT_CAP_FALLBACK = 1_000;

// Caps absorbed from per-module literals; each value keeps its original number.

/** Plain listing hard ceiling (sqliteEngineHost / recordsRepo). Same value as QUERY_CAPS.fts. */
export const MAX_QUERY_LIMIT = 100_000;

/**
 * Read-limit caps, owned by the planner seam.
 *
 * Both caps live next to MAX_QUERY_LIMIT so the pair cannot drift apart
 * unnoticed.
 */
export const QUERY_CAPS = {
  fts: 100000,
  plain: 10000,
} as const;

/**
 * Whole-export row ceiling (PBI 2026-11-26-04). Consumers page with a keyset
 * cursor at QUERY_CAPS.plain rows per page and stop here: exportLogsService
 * (queryAllData, DESC) and markdownExport (exportDateRange, ASC). The value
 * matches the retention policy maximum (sqliteMaxRecords 100_000) so
 * everything storable is exportable. Deliberately separate from the listing
 * cap: QUERY_CAPS.plain bounds one page for the history UI, this bounds an
 * entire export.
 */
export const MAX_EXPORT_ROWS = 100_000;

/** Log-forward: forwarded log message chars, detail keys, serialized size (systemHandlers, VULN-004). */
export const MAX_LOG_FORWARD_MESSAGE_CHARS = 64 * 1024;
export const MAX_LOG_FORWARD_DETAILS_KEYS = 64;
export const MAX_LOG_FORWARD_SERIALIZED_CHARS = 256 * 1024;

/** Recording pipeline: per-record payload size (recordingValidator). */
export const MAX_RECORD_SIZE = 64 * 1024;

/** PII sanitizer input/output caps. */
export const MAX_PII_INPUT_SIZE = 64 * 1024;
export const MAX_PII_OUTPUT_SIZE = 128 * 1024;

/** AI usage tracker: token-count validation ceiling (VULN-002). */
export const MAX_TOKENS_PER_CALL = 10_000_000;

/** Encrypted backup envelope ciphertext length. */
export const MAX_ENVELOPE_CIPHERTEXT_LENGTH = 64 * 1024 * 1024;

/** Obsidian error-body read cap (obsidianClient). */
export const MAX_ERROR_BODY_SIZE = 1024 * 1024;

/**
 * Privacy policy fetch cap (privacy/loadPrivacyPolicy, PBI 2026-11-08-15).
 * Same 1MB value as MAX_ERROR_BODY_SIZE / MAX_PAYLOAD_STRING_BYTES but a
 * separate concern: response-header gating for a fetched Markdown document.
 * Lives here (not as a privacy.ts literal) so the drift guard sees it
 * alongside the other size caps.
 */
export const MAX_PRIVACY_POLICY_BYTES = 1024 * 1024;

/**
 * Round 5 drift-guard follow-up — caps the first guard pass itself found:
 */
/**
 * Pre-parse import text cap (dashboard importLogsService, VULN-023). The cap
 * itself stays — it is what bounds unbounded parse/accumulate — but the value
 * is sized for the round-trip invariant "what exportJson produces,
 * importFromJson accepts" for LEAN rows: MAX_EXPORT_ROWS (100,000) x ~300 B
 * is ~30 MiB. Full-fidelity rows measured ~550 B/row in the pinned 50,000-row
 * round trip (27.8 MB), so a 100,000-row full-fidelity export (~55 MB)
 * deliberately EXCEEDS this cap — that band is the .db export / encrypted
 * backup's job (role split documented in docs/LOG_EXPORT_IMPORT_GUIDE.md).
 * Note the gate compares String.length (UTF-16 code units), not bytes: CJK
 * text inflates the byte budget relative to the label. Deliberately larger
 * than the settings-import cap (DEFAULT_IMPORT_SIZE_CAP_BYTES, 10 MiB): a
 * settings file is a handful of KB-MB, a log export is a record collection.
 */
export const MAX_IMPORT_TEXT_BYTES = 30 * 1024 * 1024;

/** Offscreen payloadGuard per-field text cap. */
export const MAX_PAYLOAD_STRING_BYTES = 1024 * 1024;

/** Offscreen payloadGuard batch totals. */
export const MAX_BATCH_TOTAL_BYTES = 20 * 1024 * 1024;
export const MAX_PAYLOAD_TOTAL_BYTES = 20 * 1024 * 1024;

/**
 * The 10 MiB family (round 6, PBI 2026-09-11-08): every "read at most 10MB of
 * a response/import/envelope" cap. These are independent concerns that
 * happen to share the value — if one ever needs to diverge, give it its own
 * name here rather than re-localizing a literal.
 */
/** FETCH_URL handler: response body cap. */
export const MAX_FILTER_LIST_SIZE = 10 * 1024 * 1024;
/** Obsidian config / arbitrary response body cap (obsidianConfigValidator). */
export const MAX_BODY_SIZE = 10 * 1024 * 1024;
/** Settings export/import read cap (importPipeline). */
export const DEFAULT_IMPORT_SIZE_CAP_BYTES = 10 * 1024 * 1024;
/** Encrypted envelope: PRE-DECODE base64 length cap. The decoded ciphertext
 * cap (MAX_ENVELOPE_CIPHERTEXT_LENGTH) is a different layer — 64 MiB binary
 * vs 10 MiB base64 text; do not merge them. */
export const MAX_ENVELOPE_BASE64_LENGTH = 10 * 1024 * 1024;

/**
 * Encrypted-backup file pick ceiling (dashboard encryptedBackupPanel).
 * A backup legitimately embeds a base64 SQLite DB, so the selected file may
 * be far larger than any other envelope payload. Kept here (not as a panel
 * local) so the file gate and the envelope gate below cannot drift apart.
 */
export const MAX_BACKUP_FILE_BYTES = 50 * 1024 * 1024;

/**
 * Whole-session byte ceiling for the chunked restore staging session
 * (restore_begin/restore_commit totalBytes + the OPFS worker's append guard),
 * symmetric with the create-side backup budget: a backup the create path can
 * produce is the largest file the restore path will stage. Checked before any
 * staging file is created, so a compromised sender cannot grow the OPFS file
 * past this budget (the disk-amplification counterpart of VULN-008).
 */
export const MAX_RESTORE_SESSION_BYTES = MAX_BACKUP_FILE_BYTES;

/**
 * Concurrency caps for the OPFS worker staging-session registries (VULN-001,
 * CWE-400): the registries are worker-memory Maps that grow by one entry per
 * prepare call, so a compromised extension page can spam legitimate-shaped
 * prepare requests and bloat worker memory plus the OPFS root (0-byte
 * staging files) until the offscreen document restarts. At cap, the next
 * prepare call first evicts TTL-expired sessions, then fails closed if the
 * registry is still full. Archive and restore own SEPARATE caps so spamming
 * one path cannot starve the other (different message routes). Follows the
 * MAX_CONFIRM_TOKENS precedent (background/confirmTokenManager.ts).
 */
export const MAX_ARCHIVE_STAGING_SESSIONS = 16;
export const MAX_RESTORE_STAGING_SESSIONS = 4;
/** Backup-download staging sessions (PBI 2026-12-02-03): separate cap so
 * spamming one staging path cannot starve the others (VULN-001 pattern). */
export const MAX_BACKUP_STAGING_SESSIONS = 4;

/**
 * Time-to-live for a staging-session registry entry, in milliseconds: an
 * entry older than this is evicted by the next prepare call at cap, and its
 * OPFS file is removed by the registry's own orphan sweep (the file loses
 * its registry protection at eviction). Sized well beyond a full 50 MiB
 * chunked transfer over slow storage — a live session is only ever evicted
 * under create-spam pressure, never in the normal single-session flow.
 */
export const STAGING_SESSION_TTL = 300_000;

/**
 * Encrypted-backup envelope PRE-DECODE base64 length cap (PBI 2026-11-06-02).
 * Deliberately separate from the generic MAX_ENVELOPE_BASE64_LENGTH (10 MiB):
 * raising the generic cap would widen the pre-auth allocation budget on every
 * envelope consumer (VULN-036), while a backup is a user-picked local file
 * already bounded by MAX_BACKUP_FILE_BYTES — the JSON envelope is ~data plus
 * a small fixed overhead, so 50 MiB of base64 text stays inside the 50 MB
 * file gate and its decode amplification (~37 MiB binary) is bounded by that
 * same explicit user action. Never compare this against the 64 MiB binary
 * ciphertext cap; base64 chars and decoded bytes are different layers.
 */
export const MAX_BACKUP_ENVELOPE_BASE64_LENGTH = 50 * 1024 * 1024;

/** AI provider HTTP JSON response cap (summary + testConnection). */
export const MAX_AI_HTTP_RESPONSE_BYTES = 10 * 1024 * 1024;

/**
 * uBlock filter-list paste caps (PBI 2026-11-08-16, moved unchanged from
 * utils/ublockParser/index.ts so all size caps are greppable from here).
 * A paste above either cap is rejected before parsing: unbounded text would
 * let one dashboard paste exhaust memory (bytes) or stall the tab (lines).
 */
export const MAX_UBLOCK_FILTER_BYTES = 10 * 1024 * 1024;
export const MAX_UBLOCK_FILTER_LINES = 500_000;

/** chrome.storage.local quota (storage/quota helpers). */
export const STORAGE_QUOTA_BYTES = 10 * 1024 * 1024;

/** Dashboard import: total-row ceiling across an import (importLogsService). */
export const IMPORT_TOTAL_ROW_CAP = 100_000;

/** Dashboard import: per-row summary length cap (importLogsService). */
export const MAX_SUMMARY_LENGTH = 100_000;

/**
 * Max ids per query (round 6, PBI 2026-09-11-02): ids cross the wire, and an
 * unbounded array becomes a giant SQL IN(...) clause. 200 covers every
 * legitimate selection use (bulk select pages at 20/page).
 */
export const MAX_QUERY_IDS = 200;

/**
 * Batch read cap shared by research report generation and tag proposal
 * collection (PBI 2026-10-23-04). Both paths read at most 200 records;
 * if they ever need to diverge, add a second named constant here instead
 * of re-localizing a literal.
 */
export const MAX_BATCH_READ_RECORDS = 200;

/**
 * archive_query rows per request (PBI 2026-09-17-18). Previously a bare
 * `1..500` literal inside the validator; moved here so the drift guard sees it
 * alongside the other wire caps.
 */
export const MAX_ARCHIVE_QUERY_LIMIT = 500;

/**
 * ByteStats bounds for VALID_VISIT payloads. Page content is capped at
 * MAX_CONTENT_LENGTH chars (≈4MiB worst-case UTF-8) and AI responses at
 * 10MiB, so 16MiB accepts every legitimate measurement with headroom while
 * rejecting absurd self-reported values. Element/reason caps likewise sit
 * orders of magnitude above real cleanser output (hundreds of elements,
 * reason keys under 20 chars).
 */
export const MAX_BYTE_STAT_BYTES = 16 * 1024 * 1024;
export const MAX_CLEANSED_ELEMENTS = 1_000_000;
export const MAX_CLEANSED_REASON_CHARS = 128;
export const MAX_CLEANSED_REASONS = 64;

/**
 * Engagement metric bounds for VALID_VISIT payloads (PBI 2026-10-23-02,
 * shared with the mapper's second-layer clamps so the two layers cannot drift
 * apart). visit_duration is seconds: one day accepts every legitimate
 * measurement with headroom. scrollRatioPercent is the 0..100 percentage the
 * content script reports (visitReporter: pageState.maxScrollPercentage) —
 * the schema's scroll_ratio CHECK requires the 0..1 fraction the mapper
 * normalizes to, so a percentage outside 0..100 would lose the record.
 */
export const MAX_VISIT_DURATION_SECONDS = 86_400;
export const MAX_SCROLL_RATIO_PERCENT = 100;

/**
 * History-list collection fan-out (PBI 2026-11-02-07): a v2 collection can
 * carry arbitrarily many clauses, but each clause costs one history query
 * (N+1 with the pin-cover re-fetch). Past this many clauses only the first
 * clause runs and the panel shows a warning.
 */
export const MAX_COLLECTION_FANOUT = 8;

/**
 * History-list collection row ceiling (PBI 2026-11-02-07): the merged
 * clause-plus-pin row set is sliced to this many rows (created_at order);
 * the excess is reported as a truncation notice, never silently dropped.
 */
export const MAX_COLLECTION_ROWS = 200;

/**
 * Per-clause id window for AND collections (PBI 2026-11-02-04 precedent in
 * the research report path). AND intersects the per-clause id sets, so
 * fetching each clause with only MAX_COLLECTION_ROWS rows would silently
 * drop matches at position 201+ before the intersect runs. The raised window
 * keeps the intersect honest while staying well under QUERY_CAPS (plain
 * 10000 / fts 100000). OR keeps MAX_COLLECTION_ROWS: a union cannot lose
 * matches to a pre-slice the way an intersect can.
 */
export const MAX_AND_CLAUSE_WINDOW = 2000;

/**
 * Payload size caps. Oversized payloads are rejected (not truncated) so a
 * compromised or buggy sender cannot exhaust SW memory or chrome.storage
 * quota via the recording pipeline.
 */
export const VALIDATOR_LIMITS = {
  /** VALID_VISIT / MANUAL_RECORD body text */
  MAX_CONTENT_LENGTH,
  /** MANUAL_RECORD title */
  MAX_TITLE_LENGTH,
  /** DASHBOARD_SQLITE search query */
  MAX_SEARCH_QUERY_LENGTH,
  /** DASHBOARD_SQLITE import rows per request */
  MAX_IMPORT_ROWS,
  /** DASHBOARD_SQLITE import payload (JSON estimate) */
  MAX_IMPORT_BYTES,
  /** DASHBOARD_SQLITE restore_chunk.data base64 cap (one staging chunk; the only per-message restore enforcement point) */
  MAX_RESTORE_CHUNK_BASE64,
  /** DASHBOARD_SQLITE restore staging session whole-DB byte ceiling (restore_begin/commit + worker append guard) */
  MAX_RESTORE_SESSION_BYTES,
  /** DASHBOARD_SQLITE archive_export chunk size (base64 hops stay under 10MB) */
  MAX_ARCHIVE_EXPORT_CHUNK_BYTES,
  /** DASHBOARD_SQLITE append_to_obsidian ids per request */
  MAX_APPEND_IDS,
  /** DASHBOARD_SQLITE archive_query rows per request */
  MAX_ARCHIVE_QUERY_LIMIT,
  /** DASHBOARD_SQLITE archive_create yasumaroVersion string cap */
  MAX_YASUMARO_VERSION_CHARS,
  /** VALID_VISIT ByteStats byte fields (page/candidate/original/cleansed/AI-summary bytes) */
  MAX_BYTE_STAT_BYTES,
  /** VALID_VISIT aiSummaryCleansedElements */
  MAX_CLEANSED_ELEMENTS,
  /** VALID_VISIT aiSummaryCleansedReason / aiSummaryCleansedReasons[] element length */
  MAX_CLEANSED_REASON_CHARS,
  /** VALID_VISIT aiSummaryCleansedReasons[] element count */
  MAX_CLEANSED_REASONS,
} as const;
