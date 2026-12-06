// @layer 0 — Foundation: pure validation, no chrome dependencies
/**
 * messaging/validators.ts
 * Unified MessageValidator interface + concrete validators for 3 domains.
 *
 * PBI 2026-08-23-03: MessageValidator<T> defines a single seam for
 * validating unknown messages. Handlers receive already-validated payloads.
 */

import {
  MAX_BYTE_STAT_BYTES,
  MAX_CLEANSED_ELEMENTS,
  MAX_CLEANSED_REASON_CHARS,
  MAX_CLEANSED_REASONS,
  MAX_QUERY_IDS,
  MAX_SCROLL_RATIO_PERCENT,
  MAX_VISIT_DURATION_SECONDS,
  VALIDATOR_LIMITS,
} from '../utils/limits.js';
import { isHttpScheme, assertCutoffPair, CutoffMismatchError, decodeStagingName, decodeRestoreStagingName, decodeBackupStagingName } from '../utils/archiveGuards.js';
import { isSkipReasonCode } from '../utils/skipReason.js';
import type {
  ExtensionMessage,
  ValidVisitMessage,
  FetchUrlMessage,
  ManualRecordMessage,
  ContentCleansingExecutedMessage,
  RegenerateSummaryMessage,
  AskHistoryMessage,
  ExportResearchReportMessage,
  OwE2eProbeQueryMessage,
  OwE2EProbeStateMessage,
  RecordingSkipReasonMessage,
  GenerateReviewSummaryMessage,
  LogForwardMessage,
  TestAiMessage,
} from './messageEnvelope.js';
import { REGENERATE_CLEANSE_MODES } from '../utils/aiSummaryCleaner/cleanseModeLadder.js';
import { SELECTION_CONTENT_ORIGIN } from '../utils/selectionText.js';
import {
  forEachReportScopeField,
  isReportScopeFiniteNumberValue,
  isReportScopeIdListValue,
  isReportScopeIdValue,
  isReportScopeStringValue,
  isReportScopeStringWithinCap,
} from './responseCanonical.js';
import type { ResearchReportScope } from './responseCanonical.js';
import type { DashboardSqliteRequest } from './dashboardSqliteProtocol.js';
import { ALL_DASHBOARD_SQLITE_SUBTYPES } from './sqliteOperationSecurity.js';
import { validateImportRow } from '../utils/logImportContract.js';

// The per-row import contract is the layer-0 SSOT (utils/logImportContract.ts);
// re-exported so the messaging reference paths (sqliteWireTable, the dashboard
// sqlite handlers) keep their import source unchanged.
export { validateImportRow };

export class ValidationError extends Error {
  constructor(
    public readonly validatorName: string,
    message: string,
    public readonly field?: string,
  ) {
    super(message);
    this.name = 'ValidationError';
  }
}

export interface MessageValidator<T> {
  validate(msg: unknown): T;
}

// ------------------------------------------------------------------
// Shared wire checks (PBI 2026-09-18-05): protocolVersion, http(s) URL,
// and content-length rejections used to be copy-pasted across the three
// validators below. The messages and fields are pinned by
// validators-shared-checks-parity.test.ts — keep them byte-identical.
// ------------------------------------------------------------------
function assertProtocolVersion(m: Record<string, unknown>, validatorName: string): void {
  if ('protocolVersion' in m && typeof m.protocolVersion !== 'number') {
    throw new ValidationError(validatorName, 'protocolVersion must be a number', 'protocolVersion');
  }
}

function assertHttpUrl(raw: unknown, validatorName: string): URL {
  if (typeof raw !== 'string' || raw.length === 0) {
    throw new ValidationError(validatorName, 'payload.url must be non-empty string', 'url');
  }
  // Basic URL shape check — detailed SSRF is handled by ssrfGuard downstream.
  // Scheme allowlist is the SSOT in utils/archiveGuards.ts (PBI 2026-09-06-01).
  try {
    const parsed = new URL(raw);
    if (!isHttpScheme(parsed.protocol)) {
      throw new ValidationError(validatorName, 'payload.url must be http or https', 'url');
    }
    return parsed;
  } catch (e) {
    if (e instanceof ValidationError) throw e;
    throw new ValidationError(validatorName, 'payload.url must be valid URL', 'url');
  }
}

function assertContentLength(text: string, validatorName: string): void {
  if (text.length > VALIDATOR_LIMITS.MAX_CONTENT_LENGTH) {
    throw new ValidationError(
      validatorName,
      `payload.content exceeds ${VALIDATOR_LIMITS.MAX_CONTENT_LENGTH} chars`,
      'content',
    );
  }
}

function assertMessageObject(msg: unknown, validatorName: string): Record<string, unknown> {
  if (!msg || typeof msg !== 'object') {
    throw new ValidationError(validatorName, 'Message must be an object');
  }
  return msg as Record<string, unknown>;
}

function assertEnvelopeType(msg: unknown, validatorName: string, expectedType: string): Record<string, unknown> {
  const m = assertMessageObject(msg, validatorName);
  if (m.type !== expectedType) {
    throw new ValidationError(validatorName, `type must be ${expectedType}`, 'type');
  }
  return m;
}

function assertPayloadObject(m: Record<string, unknown>, validatorName: string): Record<string, unknown> {
  if (!m.payload || typeof m.payload !== 'object') {
    throw new ValidationError(validatorName, 'payload is required', 'payload');
  }
  return m.payload as Record<string, unknown>;
}

// ------------------------------------------------------------------
// ValidVisitValidator — VALID_VISIT payload validation
// ------------------------------------------------------------------

/** Byte-valued ByteStats fields share one bound; all are rejected (never
 *  clamped) when clearly invalid so a compromised sender cannot shift
 *  storage metadata by degrees. */
const BYTE_STAT_FIELDS = [
  'pageBytes',
  'candidateBytes',
  'originalBytes',
  'cleansedBytes',
  'aiSummaryOriginalBytes',
  'aiSummaryCleansedBytes',
] as const;

function assertByteStatField(
  payload: Record<string, unknown>,
  field: string,
  max: number,
  validatorName: string,
): void {
  const v = payload[field];
  if (v === undefined) return;
  // Number.isInteger rejects NaN/Infinity/fractions as well as non-numbers.
  if (typeof v !== 'number' || !Number.isInteger(v) || v < 0 || v > max) {
    throw new ValidationError(
      validatorName,
      `payload.${field} must be an integer 0..${max}`,
      field,
    );
  }
}

/**
 * Engagement metric bound (PBI 2026-10-23-02, shared with the mapper's
 * second-layer clamps). visit_duration is seconds — a fraction is legitimate,
 * so the check is finiteness rather than integrality; scrollRatioPercent is
 * the 0..100 percentage the content script reports. Rejected (never clamped)
 * so a garbage value cannot violate the schema CHECK and lose the record.
 */
function assertMetricField(
  payload: Record<string, unknown>,
  field: string,
  min: number,
  max: number,
  validatorName: string,
): void {
  const v = payload[field];
  if (v === undefined) return;
  if (typeof v !== 'number' || !Number.isFinite(v) || v < min || v > max) {
    throw new ValidationError(
      validatorName,
      `payload.${field} must be a finite number ${min}..${max}`,
      field,
    );
  }
}

function assertCleansedReasons(
  payload: Record<string, unknown>,
  validatorName: string,
): void {
  const v = payload.aiSummaryCleansedReasons;
  if (v === undefined) return;
  if (!Array.isArray(v) || v.length > MAX_CLEANSED_REASONS) {
    throw new ValidationError(
      validatorName,
      `payload.aiSummaryCleansedReasons must be an array of at most ${MAX_CLEANSED_REASONS}`,
      'aiSummaryCleansedReasons',
    );
  }
  for (const el of v) {
    if (typeof el !== 'string' || el.length > MAX_CLEANSED_REASON_CHARS) {
      throw new ValidationError(
        validatorName,
        `payload.aiSummaryCleansedReasons elements must be strings of at most ${MAX_CLEANSED_REASON_CHARS} chars`,
        'aiSummaryCleansedReasons',
      );
    }
  }
}

// ------------------------------------------------------------------
// Shared record payload checks (PBI 2026-12-03-06): ValidVisitValidator
// and ManualRecordValidator hand-duplicated this check column (validator
// name is the only difference). The messages and fields are pinned by
// validators-shared-checks-parity.test.ts / validators.test.ts — keep
// them byte-identical. The per-validator checks (ValidVisit: content
// empty + metrics + assertProtocolVersion; ManualRecord: title +
// assertHttpUrl + contentOrigin) and the content type-check wording
// drift ('must be a string' vs 'must be string') stay in their
// validators on purpose — this column is only the literally-identical
// subset, in the order both validators run it.
// ------------------------------------------------------------------

/** force + the PBI 05 fallback outcome fields: optional, type-checked, and
 *  rejected (never clamped) when invalid. */
function assertFallbackFields(payload: Record<string, unknown>, validatorName: string): void {
  if (payload.force !== undefined && typeof payload.force !== 'boolean') {
    throw new ValidationError(validatorName, 'payload.force must be boolean', 'force');
  }
  // PBI 05: fallback outcome fields travel with VALID_VISIT payloads.
  if (payload.fallbackTriggered !== undefined && typeof payload.fallbackTriggered !== 'boolean') {
    throw new ValidationError(validatorName, 'payload.fallbackTriggered must be boolean', 'fallbackTriggered');
  }
  if (payload.fallbackReason !== undefined && typeof payload.fallbackReason !== 'string') {
    throw new ValidationError(validatorName, 'payload.fallbackReason must be a string', 'fallbackReason');
  }
}

/** The byte-valued ByteStats fields (PBI 2026-10-21-02: the payload types are
 *  `{...} & ByteStatsPayload` unions, so the fields are wire-reachable even
 *  though the popup sender does not ship them today). Same reject (never
 *  clamp) policy as the fallback fields — an invalid value is a wire-contract
 *  violation. */
function assertByteStatFields(payload: Record<string, unknown>, validatorName: string): void {
  for (const field of BYTE_STAT_FIELDS) {
    assertByteStatField(payload, field, MAX_BYTE_STAT_BYTES, validatorName);
  }
  assertByteStatField(payload, 'aiSummaryCleansedElements', MAX_CLEANSED_ELEMENTS, validatorName);
}

/** The single cleansed-reason string plus its reasons-array sibling. */
function assertCleansedReasonBlock(payload: Record<string, unknown>, validatorName: string): void {
  if (
    payload.aiSummaryCleansedReason !== undefined &&
    (typeof payload.aiSummaryCleansedReason !== 'string' ||
      payload.aiSummaryCleansedReason.length > MAX_CLEANSED_REASON_CHARS)
  ) {
    throw new ValidationError(
      validatorName,
      `payload.aiSummaryCleansedReason must be a string of at most ${MAX_CLEANSED_REASON_CHARS} chars`,
      'aiSummaryCleansedReason',
    );
  }
  assertCleansedReasons(payload, validatorName);
}

export class ValidVisitValidator implements MessageValidator<ValidVisitMessage> {
  validate(msg: unknown): ValidVisitMessage {
    const m = assertEnvelopeType(msg, 'ValidVisitValidator', 'VALID_VISIT');
    const payload = assertPayloadObject(m, 'ValidVisitValidator');
    if (typeof payload.content !== 'string') {
      throw new ValidationError('ValidVisitValidator', 'payload.content must be a string', 'content');
    }
    if (payload.content.length === 0) {
      throw new ValidationError('ValidVisitValidator', 'payload.content must not be empty', 'content');
    }
    assertContentLength(payload.content, 'ValidVisitValidator');
    assertFallbackFields(payload, 'ValidVisitValidator');
    assertByteStatFields(payload, 'ValidVisitValidator');
    // PBI 2026-10-23-02: the engagement metrics ride VALID_VISIT payloads —
    // a garbage value ('abc' → NaN, 250 → 2.5) would violate the schema CHECK
    // and lose the record, so the validator rejects (never clamps) them.
    assertMetricField(payload, 'visitDurationSeconds', 0, MAX_VISIT_DURATION_SECONDS, 'ValidVisitValidator');
    assertMetricField(payload, 'scrollRatioPercent', 0, MAX_SCROLL_RATIO_PERCENT, 'ValidVisitValidator');
    assertCleansedReasonBlock(payload, 'ValidVisitValidator');
    // VALID_MESSAGE_TYPES check already ensures type is known, but verify protocolVersion if present
    assertProtocolVersion(m, 'ValidVisitValidator');
    return msg as ValidVisitMessage;
  }
}

// ------------------------------------------------------------------
// DashboardSqlite payload schema (PBI 2026-09-17-18)
// ------------------------------------------------------------------

/** Field-level check row: `test` gates the wire type/bound, `message` renders
 *  the exact (unchanged) rejection text, `field` names the ValidationError field. */
interface DashboardSqliteFieldSpec {
  field: string;
  optional?: boolean;
  test: (v: unknown, p: Record<string, unknown>) => boolean;
  message: (subtype: string) => string;
}

/** Domain-mapping guard: converts third-party errors (staging decode, cutoff
 *  pairing) or cross-field estimates into the stable layer messages. */
type DashboardSqliteGuard = (p: Record<string, unknown>, subtype: string) => void;

interface DashboardSqliteSubtypeSpec {
  /** Runs before the field rows (e.g. staging decode proves the name before
   *  any paging field is judged — preserves the original check order). */
  guardFirst?: DashboardSqliteGuard;
  fields?: readonly DashboardSqliteFieldSpec[];
  /** Runs after the field rows (e.g. the import JSON-size estimate needs the
   *  whole already-type-checked array). */
  guardLast?: DashboardSqliteGuard;
}

// Shared type/bound predicates (PBI 2026-10-09-01): the archive wire-table
// handler gate composes its validate lambdas from these so a single bound
// change cannot land on one gate only. Keep them pure and dependency-free.
export function isFiniteNumber(v: unknown): v is number {
  return typeof v === 'number' && Number.isFinite(v);
}

export function isNonNegativeInteger(v: unknown): v is number {
  return typeof v === 'number' && Number.isInteger(v) && v >= 0;
}

export function isPositiveInteger(v: unknown): v is number {
  return typeof v === 'number' && Number.isInteger(v) && v > 0;
}

export function isNonEmptyString(v: unknown): v is string {
  return typeof v === 'string' && v.length > 0;
}

const finiteNumber = (field: string): DashboardSqliteFieldSpec => ({
  field,
  test: isFiniteNumber,
  message: (s) => `${s}: ${field} must be finite number`,
});

const nonNegativeInteger = (field: string): DashboardSqliteFieldSpec => ({
  field,
  test: isNonNegativeInteger,
  message: (s) => `${s}: ${field} must be a non-negative integer`,
});

const positiveInteger = (field: string): DashboardSqliteFieldSpec => ({
  field,
  test: isPositiveInteger,
  message: (s) => `${s}: ${field} must be a positive integer`,
});

const nonEmptyString = (field: string): DashboardSqliteFieldSpec => ({
  field,
  test: isNonEmptyString,
  message: (s) => `${s}: ${field} must be non-empty string`,
});

const stringField = (field: string): DashboardSqliteFieldSpec => ({
  field,
  test: (v) => typeof v === 'string',
  message: (s) => `${s}: ${field} must be string`,
});

const stringLengthCap = (field: string, cap: number): DashboardSqliteFieldSpec => ({
  field,
  test: (v) => typeof v === 'string' && v.length <= cap,
  message: (s) => `${s}: ${field} exceeds ${cap} chars`,
});

const arrayField = (field: string): DashboardSqliteFieldSpec => ({
  field,
  test: (v) => Array.isArray(v),
  message: (s) => `${s}: ${field} must be array`,
});

const arrayLengthCap = (field: string, cap: number): DashboardSqliteFieldSpec => ({
  field,
  test: (v) => Array.isArray(v) && v.length <= cap,
  message: (s) => `${s}: ${field} exceeds ${cap}`,
});

/** Staging-name boundary decode — one implementation for all 9 staging
 *  subtypes (previously 6 copy-pasted try/catch blocks; PBI 2026-09-17-18).
 *  The brand proves the name crossed validation, but the wire payload stays
 *  `string` (PBI 2026-09-07-22 touches wire shape). The rejection message is
 *  byte-identical to before (pinned by archiveHandler tests); the decode
 *  failure is kept on `cause` (PBI 2026-11-08-12) so the diagnosis is not
 *  discarded with the throw. */
function stagingNameGuard(p: Record<string, unknown>, subtype: string): void {
  try {
    decodeStagingName(p.stagingName);
  } catch (error) {
    const failure = new ValidationError('DashboardSqliteValidator', `${subtype}: stagingName must be a valid staging name`, 'stagingName');
    failure.cause = error;
    throw failure;
  }
}

/** Restore-session staging-name boundary decode — the twin of
 *  `stagingNameGuard` for the chunked restore transport: the staging name
 *  carries the `restore_incoming_` prefix, which the
 *  archive regex rejects, so the two guards must stay separate. Same
 *  cause-preserving throw shape as the archive guard. */
function restoreStagingNameGuard(p: Record<string, unknown>, subtype: string): void {
  try {
    decodeRestoreStagingName(p.stagingName);
  } catch (error) {
    const failure = new ValidationError('DashboardSqliteValidator', `${subtype}: stagingName must be a valid restore staging name`, 'stagingName');
    failure.cause = error;
    throw failure;
  }
}

/** Backup-download staging-name boundary decode (PBI 2026-12-02-03) — the
 *  twin of `restoreStagingNameGuard` for the chunked backup transport: the
 *  staging name carries the `backup_outgoing_` prefix, which the archive and
 *  restore regexes reject, so the three guards stay separate. Same
 *  cause-preserving throw shape as the archive guard. */
function backupStagingNameGuard(p: Record<string, unknown>, subtype: string): void {
  try {
    decodeBackupStagingName(p.stagingName);
  } catch (error) {
    const failure = new ValidationError('DashboardSqliteValidator', `${subtype}: stagingName must be a valid backup staging name`, 'stagingName');
    failure.cause = error;
    throw failure;
  }
}
/** Cutoff pairing (archive_preview / archive_create, PBI 2026-09-06-02): the
 *  worker re-derives the cutoff from the date string, so a fabricated cutoffMs
 *  pair is rejected before reaching the staging registry. Pair verification
 *  itself is the `assertCutoffPair` seam (PBI 2026-09-07-21); this guard only
 *  maps its throws to the stable layer messages. */
function cutoffPairGuard(p: Record<string, unknown>, subtype: string): void {
  if (typeof p.cutoffDate !== 'string') {
    throw new ValidationError('DashboardSqliteValidator', `${subtype}: cutoffDate must be string`, 'cutoffDate');
  }
  if (!isFiniteNumber(p.cutoffMs)) {
    throw new ValidationError('DashboardSqliteValidator', `${subtype}: cutoffMs must be finite number`, 'cutoffMs');
  }
  try {
    assertCutoffPair(p.cutoffDate, p.cutoffMs);
  } catch (e) {
    if (e instanceof CutoffMismatchError) {
      throw new ValidationError('DashboardSqliteValidator', `${subtype}: cutoffMs does not match cutoffDate`, 'cutoffMs');
    }
    throw new ValidationError('DashboardSqliteValidator', `${subtype}: ${e instanceof Error ? e.message : 'invalid cutoffDate'}`, 'cutoffDate');
  }
  if (typeof p.includeDeleted !== 'boolean') {
    throw new ValidationError('DashboardSqliteValidator', `${subtype}: includeDeleted must be boolean`, 'includeDeleted');
  }
}

/** Import rows byte-estimate — needs the whole type-checked array, so it runs
 *  after the row-count field checks (guardLast). A circular `rows` value made
 *  JSON.stringify throw a bare TypeError that escaped as a non-layer error
 *  (PBI 2026-11-08-12): it is now mapped to the layer's ValidationError. */
function importBytesGuard(p: Record<string, unknown>): void {
  let approxBytes: number;
  try {
    const serialized: unknown = JSON.stringify(p.rows);
    approxBytes = typeof serialized === 'string' ? serialized.length : 0;
  } catch {
    throw new ValidationError('DashboardSqliteValidator', 'import: rows must be JSON-serializable (circular references rejected)', 'rows');
  }
  if (approxBytes > VALIDATOR_LIMITS.MAX_IMPORT_BYTES) {
    throw new ValidationError('DashboardSqliteValidator', `import: payload exceeds ${VALIDATOR_LIMITS.MAX_IMPORT_BYTES} bytes`, 'rows');
  }
}

/** Nullable text columns an update may clear with null (url is handled
 *  separately — NOT NULL — and unknown keys pass through to the downstream
 *  key allowlists). */
const UPDATE_NULLABLE_TEXT: ReadonlySet<string> = new Set([
  'title', 'summary', 'tags', 'domain', 'content', 'cleansed_reason',
  'ai_provider', 'ai_model', 'fallback_reason', 'nav_source_url',
  'search_query', 'content_origin',
]);

/** Plain finite-number columns (cleared with null). */
const UPDATE_PLAIN_NUMERIC: ReadonlySet<string> = new Set([
  'created_at', 'masked_count', 'ai_duration_ms', 'obsidian_duration_ms',
  'sent_tokens', 'received_tokens', 'original_tokens', 'cleansed_tokens',
  'page_bytes', 'candidate_bytes', 'original_bytes', 'cleansed_bytes',
  'ai_summary_original_bytes', 'ai_summary_cleansed_bytes',
  'extracted_sentences_bytes', 'extracted_sentences_original_bytes',
]);

/** Flag columns: only 0 or 1 (cleared with null), matching the schema CHECKs. */
const UPDATE_FLAGS: ReadonlySet<string> = new Set([
  'is_starred', 'is_deleted', 'obsidian_synced', 'gist_synced', 'fallback_triggered',
]);

/**
 * Per-field value contract for update `changes` (PBI 2026-11-08-06).
 *
 * The update gates used to check only the key subset (dashboard) or the
 * id + non-empty shape (wire table), so a mistyped value (scroll_ratio: 5,
 * title: 123) travelled to the SQL CHECK and failed the write there with a
 * backend error. Every known column must carry a storable value; unknown
 * keys pass here because key allowlisting lives downstream (the dashboard
 * mutable subset, the offscreen UPDATABLE_FIELDS filter).
 *
 * Returns the rejection reason, or null when the changes may proceed. An
 * empty object passes (the wire row owns the non-empty rule).
 */
export function validateUpdateChanges(changes: Record<string, unknown>): string | null {
  for (const key of Object.keys(changes)) {
    const value = changes[key];
    if (value === undefined) {
      return `${key} must not be undefined`;
    }
    if (key === 'url') {
      if (typeof value !== 'string' || value.length === 0) {
        return 'url must be a non-empty string';
      }
      continue;
    }
    if (UPDATE_NULLABLE_TEXT.has(key)) {
      if (value !== null && typeof value !== 'string') {
        return `${key} must be a string`;
      }
      continue;
    }
    if (UPDATE_FLAGS.has(key)) {
      if (value !== null && value !== 0 && value !== 1) {
        return `${key} must be 0 or 1`;
      }
      continue;
    }
    if (key === 'visit_duration') {
      if (value !== null) {
        if (typeof value !== 'number' || !Number.isFinite(value)) {
          return 'visit_duration must be a finite number';
        }
        if (value < 0) {
          return 'visit_duration must be >= 0';
        }
      }
      continue;
    }
    if (key === 'scroll_ratio') {
      if (value !== null) {
        if (typeof value !== 'number' || !Number.isFinite(value)) {
          return 'scroll_ratio must be a finite number';
        }
        if (value < 0 || value > 1) {
          return 'scroll_ratio must be between 0 and 1';
        }
      }
      continue;
    }
    if (UPDATE_PLAIN_NUMERIC.has(key)) {
      if (value !== null && (typeof value !== 'number' || !Number.isFinite(value))) {
        return `${key} must be a finite number`;
      }
      continue;
    }
  }
  return null;
}

/**
 * Import payload guard: the byte estimate still runs first (importBytesGuard
 * is unchanged — an oversized payload keeps its original rejection), then
 * every row is checked against validateImportRow. Runs last because it needs
 * the whole type-checked array.
 */
function importPayloadGuard(p: Record<string, unknown>): void {
  importBytesGuard(p);
  const rows = p.rows as unknown[];
  for (let i = 0; i < rows.length; i++) {
    const reason = validateImportRow(rows[i]);
    if (reason !== null) {
      throw new ValidationError('DashboardSqliteValidator', `import: row ${i} ${reason}`, 'rows');
    }
  }
}

/** restore_begin / restore_commit enforce the same whole-session byte ceiling
 *  (one field spec, PBI 2026-12-03-06): MAX_RESTORE_SESSION_BYTES is re-checked
 *  by the OPFS worker before any staging append, and the two subtypes must not
 *  drift apart on the bound or its message. */
const RESTORE_TOTAL_BYTES_FIELD: DashboardSqliteFieldSpec = {
  field: 'totalBytes',
  test: (v) => isPositiveInteger(v) && v <= VALIDATOR_LIMITS.MAX_RESTORE_SESSION_BYTES,
  message: (s) => `${s}: totalBytes must be a positive integer up to ${VALIDATOR_LIMITS.MAX_RESTORE_SESSION_BYTES}`,
};

/**
 * Per-subtype wire-field schema for DASHBOARD_SQLITE payloads. One entry per
 * subtype; field rows are interpreted uniformly by DashboardSqliteValidator.
 * The `query` row carries only the optional `ids` filter — every other extra
 * field still passes (only listed fields are checked).
 * Exported so the all-subtype coverage test can fail closed on a forgotten
 * row (an undefined spec skips payload validation in validate() entirely).
 */
export const DASHBOARD_SQLITE_SUBTYPE_SPECS: Readonly<Record<string, DashboardSqliteSubtypeSpec>> = {
  toggle_star: { fields: [finiteNumber('id')] },
  delete: { fields: [finiteNumber('id')] },
  // PBI 2026-11-02-07: the plain listing accepts an optional targeted id
  // filter (pin resolution). Extra fields still pass — only `ids`, when
  // present, must be a non-negative-integer array capped at MAX_QUERY_IDS
  // (rowids are integers; floats/negatives can never match — rejected,
  // never truncated. Same shape as the report-scope ids check; oversized
  // wire payloads never become giant SQL IN clauses — offscreen truncates
  // defensively anyway).
  query: {
    fields: [
      { field: 'ids', optional: true, test: (v) => Array.isArray(v) && v.length <= MAX_QUERY_IDS && (v as unknown[]).every(isNonNegativeInteger), message: (s) => `${s}: ids must be an array of at most ${MAX_QUERY_IDS} non-negative integers` },
    ],
  },
  create_confirm_token: {
    fields: [
      nonEmptyString('action'),
      { field: 'id', optional: true, test: isFiniteNumber, message: (s) => `${s}: id must be finite number` },
    ],
  },
  update: {
    fields: [
      finiteNumber('id'),
      { field: 'changes', test: (v) => v !== null && typeof v === 'object' && !Array.isArray(v) && validateUpdateChanges(v as Record<string, unknown>) === null, message: (s) => `${s}: changes must be an object with valid field values` },
    ],
  },
  search: {
    fields: [
      stringField('query'),
      stringLengthCap('query', VALIDATOR_LIMITS.MAX_SEARCH_QUERY_LENGTH),
      { field: 'tagFilter', optional: true, test: (v) => typeof v === 'string' && v.length <= VALIDATOR_LIMITS.MAX_SEARCH_QUERY_LENGTH, message: (s) => `${s}: tagFilter exceeds ${VALIDATOR_LIMITS.MAX_SEARCH_QUERY_LENGTH} chars` },
      { field: 'since', optional: true, test: isFiniteNumber, message: (s) => `${s}: since must be finite number` },
      { field: 'until', optional: true, test: isFiniteNumber, message: (s) => `${s}: until must be finite number` },
    ],
  },
  import: {
    fields: [
      arrayField('rows'),
      arrayLengthCap('rows', VALIDATOR_LIMITS.MAX_IMPORT_ROWS),
    ],
    guardLast: importPayloadGuard,
  },
  // Chunked restore session. restore_chunk.data is the
  // one message-size-capped field: each chunk is bounded by
  // MAX_RESTORE_CHUNK_BASE64 (4M base64 chars ≒ 3MiB of DB bytes), so the
  // VULN-008 per-message amplification budget holds even for a 30MB-class
  // DB. The session itself is bounded by MAX_RESTORE_SESSION_BYTES
  // (symmetric with the create-side backup budget) on begin and commit, and
  // the OPFS worker re-checks both before touching staging files. offset is
  // the accumulated BYTE offset in the staging file — base64 chars and
  // bytes are different layers.
  restore_begin: {
    fields: [
      RESTORE_TOTAL_BYTES_FIELD,
      positiveInteger('totalChunks'),
    ],
  },
  restore_chunk: {
    guardFirst: restoreStagingNameGuard,
    fields: [
      nonNegativeInteger('offset'),
      stringField('data'),
      stringLengthCap('data', VALIDATOR_LIMITS.MAX_RESTORE_CHUNK_BASE64),
    ],
  },
  restore_commit: {
    guardFirst: restoreStagingNameGuard,
    fields: [RESTORE_TOTAL_BYTES_FIELD],
  },
  restore_abort: { guardFirst: restoreStagingNameGuard },
  // Chunked backup-download session (PBI 2026-12-02-03). backup_begin carries
  // no client-controlled fields (the worker checkpoints, budget-checks,
  // stages a copy of the live DB and issues the staging name), so it lives
  // in the intentionally-unspecified allowlist. backup_chunk names offset +
  // length explicitly (dashboard pages the staging file like archive_export).
  // backup_finish carries totalBytes so the worker cross-checks the staging
  // file before freeing it.
  backup_chunk: {
    guardFirst: backupStagingNameGuard,
    fields: [
      nonNegativeInteger('offset'),
      {
        field: 'length',
        test: (v) => isPositiveInteger(v) && v <= VALIDATOR_LIMITS.MAX_ARCHIVE_EXPORT_CHUNK_BYTES,
        message: (s) => `${s}: length must be 1..${VALIDATOR_LIMITS.MAX_ARCHIVE_EXPORT_CHUNK_BYTES}`,
      },
    ],
  },
  backup_finish: {
    guardFirst: backupStagingNameGuard,
    fields: [RESTORE_TOTAL_BYTES_FIELD],
  },
  backup_abort: { guardFirst: backupStagingNameGuard },
  append_to_obsidian: {
    fields: [
      arrayField('ids'),
      arrayLengthCap('ids', VALIDATOR_LIMITS.MAX_APPEND_IDS),
    ],
  },
  archive_preview: { guardFirst: cutoffPairGuard },
  archive_create: {
    guardFirst: cutoffPairGuard,
    fields: [
      { field: 'yasumaroVersion', test: (v) => typeof v === 'string' && v.length >= 1 && v.length <= VALIDATOR_LIMITS.MAX_YASUMARO_VERSION_CHARS, message: () => `archive_create: yasumaroVersion must be 1-${VALIDATOR_LIMITS.MAX_YASUMARO_VERSION_CHARS} chars` },
    ],
  },
  archive_export: {
    guardFirst: stagingNameGuard,
    fields: [
      nonNegativeInteger('offset'),
      {
        field: 'length',
        test: (v) => isPositiveInteger(v) && v <= VALIDATOR_LIMITS.MAX_ARCHIVE_EXPORT_CHUNK_BYTES,
        message: (s) => `${s}: length must be 1..${VALIDATOR_LIMITS.MAX_ARCHIVE_EXPORT_CHUNK_BYTES}`,
      },
    ],
  },
  archive_delete_by_staging: { guardFirst: stagingNameGuard },
  archive_open: { guardFirst: stagingNameGuard },
  archive_save: { guardFirst: stagingNameGuard },
  archive_close: { guardFirst: stagingNameGuard },
  archive_restore_preview: { guardFirst: stagingNameGuard },
  archive_restore: { guardFirst: stagingNameGuard },
  archive_query: {
    guardFirst: stagingNameGuard,
    fields: [
      stringField('query'),
      stringLengthCap('query', VALIDATOR_LIMITS.MAX_SEARCH_QUERY_LENGTH),
      {
        field: 'limit',
        test: (v) => isPositiveInteger(v) && v <= VALIDATOR_LIMITS.MAX_ARCHIVE_QUERY_LIMIT,
        message: (s) => `${s}: limit must be 1..${VALIDATOR_LIMITS.MAX_ARCHIVE_QUERY_LIMIT}`,
      },
      nonNegativeInteger('offset'),
    ],
  },
  archive_update: {
    guardFirst: stagingNameGuard,
    fields: [
      { field: 'id', test: isPositiveInteger, message: (s) => `${s}: id must be a positive integer` },
      { field: 'changes', test: (v) => v !== null && typeof v === 'object' && !Array.isArray(v), message: (s) => `${s}: changes must be an object` },
    ],
  },
};

/** First failure produced by `interpretSubtypeSpec`: either a field row that
 *  rejected, or the error a domain guard threw. Both presentations read this
 *  one result — see `interpretSubtypeSpec` below. */
export interface SubtypeSpecFailure {
  /** Rejection text — byte-identical on both presentations. */
  message: string;
  /** Field row that rejected. Guard rejections leave this undefined because
   *  their own ValidationError carries the field via `cause`. */
  field?: string;
  /** The original guard throw, rethrown verbatim by the envelope path so its
   *  validatorName / field / stack stay untouched. */
  cause?: Error;
}

/**
 * The ONE interpretation of a subtype spec row (single interpreter for the
 * envelope gate and the archive handler entry): guardFirst → field rows →
 * guardLast, first failure wins. Both presentations are thin renderers of the
 * returned failure:
 *
 *   - `evaluateSubtypeSpec` (archive handler entry, PBI 2026-10-16-02)
 *     renders `message`,
 *   - `DashboardSqliteValidator.validate` (envelope gate) rethrows `cause`
 *     verbatim, or wraps a field rejection in ValidationError.
 *
 * Before this existed, PBI 2026-10-11-10 had removed the wire rows' hand-
 * written checks but the envelope validator kept its own copy-pasted
 * interpretation of `spec.fields` — so every change to `optional` handling or
 * field attachment had to be made twice or the two gates drifted again.
 *
 * Unknown subtype fails closed (no spec row): the envelope validator
 * pre-gates subtypes against ALL_DASHBOARD_SQLITE_SUBTYPES, and the handler
 * entry dispatches on fixed descriptor subtypes — but the handler-entry
 * presentation never passes through that pre-gate,
 * so a pass-through here would be a fail-open on the handler path (PBI
 * 2026-10-16-01). A known subtype with intentionally no checks (e.g. `query`
 * accepts arbitrary extra fields) still passes; anything else is rejected.
 *
 * `subtype` is injected into the payload because the guards and messages read it.
 */
export function interpretSubtypeSpec(
  subtype: string,
  payload: Record<string, unknown>,
): SubtypeSpecFailure | null {
  const spec = DASHBOARD_SQLITE_SUBTYPE_SPECS[subtype];
  if (!spec) {
    if ((ALL_DASHBOARD_SQLITE_SUBTYPES as readonly string[]).includes(subtype)) return null;
    return { message: `Unknown subtype: ${subtype}`, field: 'subtype' };
  }
  const p: Record<string, unknown> = { ...payload, subtype };
  try {
    spec.guardFirst?.(p, subtype);
    for (const f of spec.fields ?? []) {
      if (f.optional && p[f.field] === undefined) continue;
      if (!f.test(p[f.field], p)) return { message: f.message(subtype), field: f.field };
    }
    spec.guardLast?.(p, subtype);
  } catch (error) {
    if (error instanceof Error) return { message: error.message, cause: error };
    return { message: String(error) };
  }
  return null;
}

/**
 * Evaluate a subtype spec against a payload without throwing (wire-table
 * presentation of the single interpreter).
 *
 * Returns the first error message, or null when the payload passes. Single
 * evaluator shared by the envelope validator (which throws ValidationError) and
 * the archive handler entry (PBI 2026-10-16-02): before that the wire rows
 * hand-wrote their own field checks, so the two paths accepted different
 * payloads and the divergence had to be pinned by a test instead of closed.
 */
export function evaluateSubtypeSpec(subtype: string, payload: Record<string, unknown>): string | null {
  const failure = interpretSubtypeSpec(subtype, payload);
  return failure === null ? null : failure.message;
}

/** Subtypes whose payload carries a staging name — derived from the spec
 *  table so the set and the guard can never drift apart (PBI 2026-09-17-18). */
export const STAGING_NAME_SUBTYPES: readonly string[] = Object.entries(DASHBOARD_SQLITE_SUBTYPE_SPECS)
  .filter(([, spec]) => spec.guardFirst === stagingNameGuard)
  .map(([subtype]) => subtype);

// ------------------------------------------------------------------
// DashboardSqliteValidator — DASHBOARD_SQLITE payload validation
// ------------------------------------------------------------------
export class DashboardSqliteValidator implements MessageValidator<DashboardSqliteRequest> {
  validate(msg: unknown): DashboardSqliteRequest {
    const m = assertMessageObject(msg, 'DashboardSqliteValidator');
    // If the caller passes the full ExtensionMessage, unwrap payload
    const payload: unknown = (m.payload !== undefined ? m.payload : m) as unknown;
    if (!payload || typeof payload !== 'object') {
      throw new ValidationError('DashboardSqliteValidator', 'payload must be an object', 'payload');
    }
    const p = payload as Record<string, unknown>;
    if (typeof p.subtype !== 'string') {
      throw new ValidationError('DashboardSqliteValidator', 'subtype is required', 'subtype');
    }
    if (!(ALL_DASHBOARD_SQLITE_SUBTYPES as readonly string[]).includes(p.subtype)) {
      throw new ValidationError('DashboardSqliteValidator', `Unknown subtype: ${p.subtype}`, 'subtype');
    }
    const subtype = p.subtype as DashboardSqliteRequest['subtype'];

    // Per-subtype wire-field enforcement (PBI 2026-09-17-18): the schema lives
    // in DASHBOARD_SQLITE_SUBTYPE_SPECS above — one row per required field,
    // interpreted uniformly, so adding a subtype is a table row instead of a
    // new if-block. Domain-mapping guards (staging-name decode, cutoff pair
    // verification, import byte estimate) stay as dedicated functions and keep
    // their original evaluation order. The interpretation loop itself lives
    // once, in interpretSubtypeSpec — this envelope gate and the archive wire
    // table are two renderings of its result, never two implementations.
    const failure = interpretSubtypeSpec(subtype, p);
    if (failure !== null) {
      // A guard's own ValidationError propagates verbatim (it already carries
      // validatorName / field); only field-row rejections are wrapped here.
      if (failure.cause !== undefined) throw failure.cause;
      throw new ValidationError('DashboardSqliteValidator', failure.message, failure.field);
    }

    return payload as DashboardSqliteRequest;
  }
}

// ------------------------------------------------------------------
// FetchUrlValidator — FETCH_URL payload validation
// ------------------------------------------------------------------
export class FetchUrlValidator implements MessageValidator<FetchUrlMessage> {
  validate(msg: unknown): FetchUrlMessage {
    const m = assertEnvelopeType(msg, 'FetchUrlValidator', 'FETCH_URL');
    const payload = assertPayloadObject(m, 'FetchUrlValidator');
    assertHttpUrl(payload.url, 'FetchUrlValidator');
    assertProtocolVersion(m, 'FetchUrlValidator');
    return msg as FetchUrlMessage;
  }
}

// ------------------------------------------------------------------
// ManualRecordValidator — MANUAL_RECORD / PREVIEW_RECORD / SAVE_RECORD payload validation
// ------------------------------------------------------------------
export class ManualRecordValidator implements MessageValidator<ManualRecordMessage> {
  validate(msg: unknown): ManualRecordMessage {
    const m = assertMessageObject(msg, 'ManualRecordValidator');
    const allowedTypes = ['MANUAL_RECORD', 'PREVIEW_RECORD', 'SAVE_RECORD'];
    if (typeof m.type !== 'string' || !allowedTypes.includes(m.type as string)) {
      throw new ValidationError('ManualRecordValidator', 'type must be MANUAL_RECORD/PREVIEW_RECORD/SAVE_RECORD', 'type');
    }
    const payload = assertPayloadObject(m, 'ManualRecordValidator');
    if (typeof payload.title !== 'string') {
      throw new ValidationError('ManualRecordValidator', 'payload.title must be string', 'title');
    }
    if (payload.title.length > VALIDATOR_LIMITS.MAX_TITLE_LENGTH) {
      throw new ValidationError('ManualRecordValidator', `payload.title exceeds ${VALIDATOR_LIMITS.MAX_TITLE_LENGTH} chars`, 'title');
    }
    // Same http/https restriction as FetchUrlValidator — blocks
    // javascript:/data: scheme URLs from reaching SQLite/dashboard rendering.
    // Scheme allowlist is the SSOT in utils/archiveGuards.ts (PBI 2026-09-06-01).
    // The non-empty check lives inside assertHttpUrl (single site).
    assertHttpUrl(payload.url, 'ManualRecordValidator');
    if (typeof payload.content !== 'string') {
      throw new ValidationError('ManualRecordValidator', 'payload.content must be string', 'content');
    }
    assertContentLength(payload.content, 'ManualRecordValidator');
    assertFallbackFields(payload, 'ManualRecordValidator');
    // PBI 2026-10-31-03: the saved-row origin marker. Allowlist-fail-closed —
    // an arbitrary origin string must never reach the content_origin column,
    // so anything outside the shared domain (utils/selectionText) is a wire-
    // contract violation. Same reject (never clamp) policy as fallbackReason.
    if (
      payload.contentOrigin !== undefined &&
      payload.contentOrigin !== SELECTION_CONTENT_ORIGIN
    ) {
      throw new ValidationError(
        'ManualRecordValidator',
        `payload.contentOrigin must be "${SELECTION_CONTENT_ORIGIN}"`,
        'contentOrigin',
      );
    }
    assertByteStatFields(payload, 'ManualRecordValidator');
    assertCleansedReasonBlock(payload, 'ManualRecordValidator');
    return msg as ManualRecordMessage;
  }
}

// ------------------------------------------------------------------
// RegenerateSummaryValidator — REGENERATE_SUMMARY (PBI 2026-09-22-04)
// ------------------------------------------------------------------
export class RegenerateSummaryValidator implements MessageValidator<RegenerateSummaryMessage> {
  validate(msg: unknown): RegenerateSummaryMessage {
    const m = assertEnvelopeType(msg, 'RegenerateSummaryValidator', 'REGENERATE_SUMMARY');
    const payload = assertPayloadObject(m, 'RegenerateSummaryValidator');
    if (typeof payload.id !== 'number' || !Number.isInteger(payload.id) || payload.id <= 0) {
      throw new ValidationError('RegenerateSummaryValidator', 'payload.id must be a positive integer', 'id');
    }
    assertHttpUrl(payload.url, 'RegenerateSummaryValidator');
    if (typeof payload.title !== 'string') {
      throw new ValidationError('RegenerateSummaryValidator', 'payload.title must be string', 'title');
    }
    if (payload.title.length > VALIDATOR_LIMITS.MAX_TITLE_LENGTH) {
      throw new ValidationError('RegenerateSummaryValidator', `payload.title exceeds ${VALIDATOR_LIMITS.MAX_TITLE_LENGTH} chars`, 'title');
    }
    if (
      typeof payload.cleanseMode !== 'string' ||
      !(REGENERATE_CLEANSE_MODES as readonly string[]).includes(payload.cleanseMode)
    ) {
      throw new ValidationError(
        'RegenerateSummaryValidator',
        `payload.cleanseMode must be one of ${REGENERATE_CLEANSE_MODES.join(', ')}`,
        'cleanseMode',
      );
    }
    if (payload.force !== undefined && typeof payload.force !== 'boolean') {
      throw new ValidationError('RegenerateSummaryValidator', 'payload.force must be boolean', 'force');
    }
    assertProtocolVersion(m, 'RegenerateSummaryValidator');
    return msg as RegenerateSummaryMessage;
  }
}

// ------------------------------------------------------------------
// AskHistoryValidator — ASK_HISTORY (PBI 2026-10-23-08)
// ------------------------------------------------------------------
export class AskHistoryValidator implements MessageValidator<AskHistoryMessage> {
  validate(msg: unknown): AskHistoryMessage {
    const m = assertEnvelopeType(msg, 'AskHistoryValidator', 'ASK_HISTORY');
    const payload = assertPayloadObject(m, 'AskHistoryValidator');
    if (typeof payload.question !== 'string') {
      throw new ValidationError('AskHistoryValidator', 'payload.question must be string', 'question');
    }
    // Same cap as the DASHBOARD_SQLITE search query: the question is the
    // evidence search term and the prompt head.
    if (payload.question.length > VALIDATOR_LIMITS.MAX_SEARCH_QUERY_LENGTH) {
      throw new ValidationError('AskHistoryValidator', `payload.question exceeds ${VALIDATOR_LIMITS.MAX_SEARCH_QUERY_LENGTH} chars`, 'question');
    }
    if (payload.collectionId !== undefined && payload.collectionId !== null && typeof payload.collectionId !== 'string') {
      throw new ValidationError('AskHistoryValidator', 'payload.collectionId must be string or null', 'collectionId');
    }
    assertProtocolVersion(m, 'AskHistoryValidator');
    return msg as AskHistoryMessage;
  }
}

// ------------------------------------------------------------------
// ExportResearchReportValidator — EXPORT_RESEARCH_REPORT (PBI 2026-10-23-09)
// ------------------------------------------------------------------
export class ExportResearchReportValidator implements MessageValidator<ExportResearchReportMessage> {
  validate(msg: unknown): ExportResearchReportMessage {
    const m = assertEnvelopeType(msg, 'ExportResearchReportValidator', 'EXPORT_RESEARCH_REPORT');
    const payload = assertPayloadObject(m, 'ExportResearchReportValidator');
    const scope = payload.scope;
    if (scope !== undefined) {
      if (typeof scope !== 'object' || scope === null) {
        throw new ValidationError('ExportResearchReportValidator', 'payload.scope must be object', 'scope');
      }
      // Field sets are owned by the canonical scope tables (single owner
      // with the handler-side normalizer); this gate is an adapter that
      // walks the same single traversal with the reject policy and calls
      // the shared predicates only. The checked shape is ResearchReportScope.
      const s: Record<string, unknown> & Partial<ResearchReportScope> = scope as Record<string, unknown>;
      // Reject side of the single traversal (policy 'reject'): a bad value
      // is a wire-contract violation and throws. The absorb side lives in
      // normalizeReportScope, which walks the same tables with policy
      // 'absorb'. Rejection wording below is byte-identical to before.
      forEachReportScopeField(s, 'reject', (field, kind, value) => {
        if (value === undefined) return;
        if (kind === 'string') {
          if (!isReportScopeStringValue(value)) {
            throw new ValidationError('ExportResearchReportValidator', `payload.scope.${field} must be string`, field);
          }
          if (!isReportScopeStringWithinCap(value)) {
            throw new ValidationError('ExportResearchReportValidator', `payload.scope.${field} exceeds ${VALIDATOR_LIMITS.MAX_SEARCH_QUERY_LENGTH} chars`, field);
          }
        } else if (kind === 'number') {
          if (!isReportScopeFiniteNumberValue(value)) {
            throw new ValidationError('ExportResearchReportValidator', `payload.scope.${field} must be finite number`, field);
          }
        } else {
          if (!isReportScopeIdListValue(value)) {
            throw new ValidationError('ExportResearchReportValidator', `payload.scope.${field} must be array`, field);
          }
          for (const entry of value) {
            if (!isReportScopeIdValue(entry)) {
              throw new ValidationError('ExportResearchReportValidator', `payload.scope.${field} must be non-negative integers`, field);
            }
          }
        }
      });
      // V2 pins (PBI 2026-11-02-04): optional ids array of non-negative
      // integers (rowids — floats/negatives can never match, so they are
      // rejected, never absorbed).
      //
      // S-#3 absorption note: over-long lists are NOT rejected here — the
      // report side truncates (absorption, unlike save path B which rejects
      // at parse). The bound is enforced in layers, so an unbounded array
      // can never become a giant SQL IN clause:
      //   1. normalizeReportScope (responseCanonical) slices ids to
      //      MAX_QUERY_IDS;
      //   2. createResearchReportGenerator slices the final union to
      //      REPORT_MAX_RECORDS (== MAX_QUERY_IDS) before the ids fetch;
      //   3. the DASHBOARD_SQLITE query row rejects ids past MAX_QUERY_IDS.
      // Length is absorbed, element type is rejected — pinned on both sides.
    }
    if (payload.sendToObsidian !== undefined && typeof payload.sendToObsidian !== 'boolean') {
      throw new ValidationError('ExportResearchReportValidator', 'payload.sendToObsidian must be boolean', 'sendToObsidian');
    }
    assertProtocolVersion(m, 'ExportResearchReportValidator');
    return msg as ExportResearchReportMessage;
  }
}

// ------------------------------------------------------------------
// CheckDomainValidator — CHECK_DOMAIN (no payload, content-script allowed)
// ------------------------------------------------------------------
export class CheckDomainValidator implements MessageValidator<ExtensionMessage> {
  validate(msg: unknown): ExtensionMessage {
    const m = assertEnvelopeType(msg, 'CheckDomainValidator', 'CHECK_DOMAIN');
    // CHECK_DOMAIN must not have payload (NO_PAYLOAD_TYPES), but tolerate undefined
    if (m.payload !== undefined) {
      throw new ValidationError('CheckDomainValidator', 'CHECK_DOMAIN must not have payload', 'payload');
    }
    return msg as ExtensionMessage;
  }
}

// ------------------------------------------------------------------
// ContentCleansingExecutedValidator — CONTENT_CLEANSING_EXECUTED
// ------------------------------------------------------------------
export class ContentCleansingExecutedValidator implements MessageValidator<ContentCleansingExecutedMessage> {
  validate(msg: unknown): ContentCleansingExecutedMessage {
    const m = assertEnvelopeType(msg, 'ContentCleansingExecutedValidator', 'CONTENT_CLEANSING_EXECUTED');
    const p = assertPayloadObject(m, 'ContentCleansingExecutedValidator');
    for (const field of ['hardStripRemoved', 'keywordStripRemoved', 'totalRemoved'] as const) {
      if (typeof p[field] !== 'number' || !Number.isFinite(p[field])) {
        throw new ValidationError('ContentCleansingExecutedValidator', `payload.${field} must be finite number`, field);
      }
    }
    return msg as ContentCleansingExecutedMessage;
  }
}

// ------------------------------------------------------------------
// TestObsidianValidator — TEST_OBSIDIAN (connection-test form values)
// ------------------------------------------------------------------
/**
 * Wire-shape gate for TEST_OBSIDIAN. The dashboard sends optional form values
 * (empty fields are dropped upstream), so every field is optional; what the
 * validator enforces is type + bound, matching the sibling validators' style.
 * Substantive host/loopback rules stay in obsidianConfigValidator downstream —
 * this row exists so TEST_OBSIDIAN reaches its handler through the same
 * validated path as every other message with a payload.
 */
const TEST_OBSIDIAN_FIELD_CAPS = {
  /** Obsidian Local REST API tokens are short UUID-ish strings. */
  apiKey: 512,
  /** Longest legitimate hostname is a fully-qualified DNS name (253 octets). */
  host: 253,
} as const;

export class TestObsidianValidator implements MessageValidator<ExtensionMessage> {
  validate(msg: unknown): ExtensionMessage {
    const m = assertEnvelopeType(msg, 'TestObsidianValidator', 'TEST_OBSIDIAN');
    if (m.payload === undefined) {
      return msg as ExtensionMessage;
    }
    if (!m.payload || typeof m.payload !== 'object' || Array.isArray(m.payload)) {
      throw new ValidationError('TestObsidianValidator', 'payload must be an object', 'payload');
    }
    const p = m.payload as Record<string, unknown>;
    for (const field of ['apiKey', 'host'] as const) {
      const value = p[field];
      if (value === undefined) continue;
      if (typeof value !== 'string' || value.length > TEST_OBSIDIAN_FIELD_CAPS[field]) {
        throw new ValidationError('TestObsidianValidator', `payload.${field} must be a string of at most ${TEST_OBSIDIAN_FIELD_CAPS[field]} chars`, field);
      }
    }
    if (p.protocol !== undefined && p.protocol !== 'http' && p.protocol !== 'https') {
      throw new ValidationError('TestObsidianValidator', 'payload.protocol must be "http" or "https"', 'protocol');
    }
    if (p.port !== undefined) {
      let portNum = NaN;
      if (typeof p.port === 'number') {
        portNum = p.port;
      } else if (typeof p.port === 'string') {
        portNum = Number(p.port);
      }
      if (!Number.isInteger(portNum) || portNum < 1 || portNum > 65535) {
        throw new ValidationError('TestObsidianValidator', 'payload.port must be an integer 1-65535', 'port');
      }
    }
    return msg as ExtensionMessage;
  }
}

// ------------------------------------------------------------------
// E2EProbeQueryValidator — OW_PROBE_QUERY (no payload, mirror CheckDomain)
// ------------------------------------------------------------------
export class E2EProbeQueryValidator implements MessageValidator<OwE2eProbeQueryMessage> {
  validate(msg: unknown): OwE2eProbeQueryMessage {
    const m = assertEnvelopeType(msg, 'E2EProbeQueryValidator', 'OW_PROBE_QUERY');
    // OW_PROBE_QUERY must not have payload (NO_PAYLOAD_TYPES), but tolerate undefined
    if (m.payload !== undefined) {
      throw new ValidationError('E2EProbeQueryValidator', 'OW_PROBE_QUERY must not have payload', 'payload');
    }
    return msg as OwE2eProbeQueryMessage;
  }
}

// ------------------------------------------------------------------
// E2EProbeStateValidator — OW_PROBE_STATE (strict probe-state shape)
// ------------------------------------------------------------------

/** Unknown-key allowlist loop shared by the validators that persist the
 *  payload verbatim into extension state (E2E probe state:
 *  chrome.storage.session; recording skip reason: a normalized record). A
 *  key outside the contract would land there unexamined, so every payload
 *  key must be in the allowlist and everything else is a rejection
 *  (PBI 2026-12-03-06). The key-kind noun differs per validator and is
 *  passed in — never derived from the validator name. */
function assertKnownKeys(
  payload: Record<string, unknown>,
  allowlist: ReadonlySet<string>,
  validatorName: string,
  keyKind: string,
): void {
  for (const key of Object.keys(payload)) {
    if (!allowlist.has(key)) {
      throw new ValidationError(
        validatorName,
        `payload.${key} is not a known ${keyKind} key`,
        key,
      );
    }
  }
}

const E2E_PROBE_STATE_NUMBER_FIELDS = [
  'maxScrollPercentage',
  'startTime',
  'minVisitDuration',
  'minScrollDepth',
  'duration',
] as const;

/** The complete OWTestState payload key set (6 keys) — SSOT: the shape in
 *  src/utils/e2eTestState.ts. Anything else is rejected, not stored. */
const E2E_PROBE_STATE_KEYS: ReadonlySet<string> = new Set<string>([
  ...E2E_PROBE_STATE_NUMBER_FIELDS,
  'isValidVisitReported',
]);

export class E2EProbeStateValidator implements MessageValidator<OwE2EProbeStateMessage> {
  validate(msg: unknown): OwE2EProbeStateMessage {
    const m = assertEnvelopeType(msg, 'E2EProbeStateValidator', 'OW_PROBE_STATE');
    if (!m.payload || typeof m.payload !== 'object' || Array.isArray(m.payload)) {
      throw new ValidationError('E2EProbeStateValidator', 'payload is required', 'payload');
    }
    const p = m.payload as Record<string, unknown>;
    // Unknown-key allowlist (Blue Team review 2026-10-15): the handler stores
    // this payload verbatim into chrome.storage.session, so a key outside
    // OWTestState would land in extension state unexamined. The six known keys
    // are the whole contract; every other key is a rejection.
    assertKnownKeys(p, E2E_PROBE_STATE_KEYS, 'E2EProbeStateValidator', 'probe-state');
    // duration is fractional seconds — finite check, not integer.
    for (const field of E2E_PROBE_STATE_NUMBER_FIELDS) {
      if (typeof p[field] !== 'number' || !Number.isFinite(p[field])) {
        throw new ValidationError('E2EProbeStateValidator', `payload.${field} must be a finite number`, field);
      }
    }
    if (typeof p.isValidVisitReported !== 'boolean') {
      throw new ValidationError('E2EProbeStateValidator', 'payload.isValidVisitReported must be a boolean', 'isValidVisitReported');
    }
    return msg as OwE2EProbeStateMessage;
  }
}

// ------------------------------------------------------------------
// RecordingSkipReasonValidator — RECORDING_SKIP_REASON (PBI 2026-10-31-01)
// ------------------------------------------------------------------

/**
 * The complete skip reason payload key set — SSOT: the shared skip vocabulary
 * in src/utils/skipReason.ts. Anything else is rejected, not stored: the
 * handler persists a normalized record into extension state, so a payload key
 * outside the contract (a URL, a title) would land there unexamined.
 */
const SKIP_REASON_PAYLOAD_KEYS: ReadonlySet<string> = new Set<string>(['reason']);

export class RecordingSkipReasonValidator implements MessageValidator<RecordingSkipReasonMessage> {
  validate(msg: unknown): RecordingSkipReasonMessage {
    const m = assertEnvelopeType(msg, 'RecordingSkipReasonValidator', 'RECORDING_SKIP_REASON');
    if (!m.payload || typeof m.payload !== 'object' || Array.isArray(m.payload)) {
      throw new ValidationError('RecordingSkipReasonValidator', 'payload is required', 'payload');
    }
    const p = m.payload as Record<string, unknown>;
    // Unknown-key allowlist: reason is the whole contract; every other key is
    // a rejection (same policy as the E2E probe-state validator above).
    assertKnownKeys(p, SKIP_REASON_PAYLOAD_KEYS, 'RecordingSkipReasonValidator', 'skip-reason');
    if (!isSkipReasonCode(p.reason)) {
      throw new ValidationError(
        'RecordingSkipReasonValidator',
        'payload.reason is not a known skip-reason code',
        'reason',
      );
    }
    return msg as RecordingSkipReasonMessage;
  }
}

// ------------------------------------------------------------------
// GenerateReviewSummaryValidator — GENERATE_REVIEW_SUMMARY (PBI 2026-10-21-02)
// ------------------------------------------------------------------
/**
 * Wire-shape gate for GENERATE_REVIEW_SUMMARY. The payload type is required
 * (`periodType: 'weekly' | 'monthly'`), but the message had no registered
 * validator, so dispatch's fail-open skip let undefined and garbage fall
 * through to the handler's silent weekly fallback. The enum is the whole
 * contract; anything else is a rejection.
 */
export class GenerateReviewSummaryValidator implements MessageValidator<GenerateReviewSummaryMessage> {
  validate(msg: unknown): GenerateReviewSummaryMessage {
    const m = assertEnvelopeType(msg, 'GenerateReviewSummaryValidator', 'GENERATE_REVIEW_SUMMARY');
    const payload = assertPayloadObject(m, 'GenerateReviewSummaryValidator');
    if (payload.periodType !== 'weekly' && payload.periodType !== 'monthly') {
      throw new ValidationError(
        'GenerateReviewSummaryValidator',
        'payload.periodType must be one of weekly, monthly',
        'periodType',
      );
    }
    assertProtocolVersion(m, 'GenerateReviewSummaryValidator');
    return msg as GenerateReviewSummaryMessage;
  }
}

// ------------------------------------------------------------------
// LogForwardValidator — LOG_FORWARD (PBI 2026-10-21-02)
// ------------------------------------------------------------------
/**
 * Wire-shape gate for LOG_FORWARD. The offscreen document is the expected
 * caller and the handler is the trust boundary, so level is checked against
 * the declared enum (unknown levels were silently demoted to debug before
 * this row existed) and the remaining fields are type-checked to match the
 * declared payload shape.
 */
export class LogForwardValidator implements MessageValidator<LogForwardMessage> {
  validate(msg: unknown): LogForwardMessage {
    const m = assertEnvelopeType(msg, 'LogForwardValidator', 'LOG_FORWARD');
    const payload = assertPayloadObject(m, 'LogForwardValidator');
    if (payload.level !== 'error' && payload.level !== 'warn' && payload.level !== 'info') {
      throw new ValidationError(
        'LogForwardValidator',
        'payload.level must be one of info, warn, error',
        'level',
      );
    }
    if (typeof payload.message !== 'string') {
      throw new ValidationError('LogForwardValidator', 'payload.message must be string', 'message');
    }
    if (
      payload.details !== undefined &&
      (typeof payload.details !== 'object' || payload.details === null || Array.isArray(payload.details))
    ) {
      throw new ValidationError('LogForwardValidator', 'payload.details must be an object', 'details');
    }
    if (typeof payload.source !== 'string') {
      throw new ValidationError('LogForwardValidator', 'payload.source must be string', 'source');
    }
    assertProtocolVersion(m, 'LogForwardValidator');
    return msg as LogForwardMessage;
  }
}

// ------------------------------------------------------------------
// RunIdValidator — TEST_AI top-level runId (PBI 2026-12-05-01)
// ------------------------------------------------------------------
/**
 * Wire-shape gate for TEST_AI. TEST_AI is a NO_PAYLOAD type whose only
 * carrier is the top-level `runId` correlation id the dashboard generates
 * for progress filtering (aiTestProgressClient.generateAiTestRunId); the id
 * used to reach the handler unexamined through dispatch's fail-open skip.
 * This row pins the one check nothing else performed: runId is optional
 * and, when present, must be a string. Payload presence stays the transport
 * envelope gate's job (envelopeShape / NO_PAYLOAD_TYPES), so it is not
 * duplicated here.
 */
export class RunIdValidator implements MessageValidator<TestAiMessage> {
  validate(msg: unknown): TestAiMessage {
    const m = assertEnvelopeType(msg, 'RunIdValidator', 'TEST_AI');
    if (m.runId !== undefined && typeof m.runId !== 'string') {
      throw new ValidationError('RunIdValidator', 'runId must be a string', 'runId');
    }
    assertProtocolVersion(m, 'RunIdValidator');
    return msg as TestAiMessage;
  }
}

// Convenience singletons for registry wiring
export const validVisitValidator = new ValidVisitValidator();
export const dashboardSqliteValidator = new DashboardSqliteValidator();
export const fetchUrlValidator = new FetchUrlValidator();
export const manualRecordValidator = new ManualRecordValidator();
export const regenerateSummaryValidator = new RegenerateSummaryValidator();
export const askHistoryValidator = new AskHistoryValidator();
export const exportResearchReportValidator = new ExportResearchReportValidator();
export const checkDomainValidator = new CheckDomainValidator();
export const contentCleansingExecutedValidator = new ContentCleansingExecutedValidator();
export const testObsidianValidator = new TestObsidianValidator();
export const runIdValidator = new RunIdValidator();
export const e2eProbeQueryValidator = new E2EProbeQueryValidator();
export const e2eProbeStateValidator = new E2EProbeStateValidator();
export const recordingSkipReasonValidator = new RecordingSkipReasonValidator();
export const generateReviewSummaryValidator = new GenerateReviewSummaryValidator();
export const logForwardValidator = new LogForwardValidator();
