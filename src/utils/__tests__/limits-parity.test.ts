import { describe, it, expect } from 'vitest';
import * as limitsModule from '../limits.js';
import { MAX_QUERY_LIMIT as ENGINE_LIMIT } from '../../offscreen/sqliteEngineHost.js';
import { STORAGE_QUOTA_BYTES as QUOTA } from '../storage/quota.js';

const EXPECTED: Record<string, number> = {
  MAX_CONTENT_LENGTH: 1000000,
  MAX_TITLE_LENGTH: 500,
  MAX_SEARCH_QUERY_LENGTH: 1000,
  MAX_IMPORT_ROWS: 1000,
  MAX_IMPORT_BYTES: 2000000,
  MAX_RESTORE_CHUNK_BASE64: 4194304,
  // Phase 5 hardening (checking-team review 2026-11-26): whole-session byte
  // ceiling of the chunked restore staging session, symmetric with
  // MAX_BACKUP_FILE_BYTES. Replaced the dead MAX_RESTORE_DB_BYTES pin.
  MAX_RESTORE_SESSION_BYTES: 52428800,
  // PBI 2026-11-27-03 (VULN-001, CWE-400): staging-session registry caps and
  // TTL. Archive and restore own separate caps so one path's create-spam
  // cannot starve the other.
  MAX_ARCHIVE_STAGING_SESSIONS: 16,
  MAX_RESTORE_STAGING_SESSIONS: 4,
  // PBI 2026-12-02-03: backup-download staging sessions own a separate cap so
  // create-spam on one staging path cannot starve the others (VULN-001).
  MAX_BACKUP_STAGING_SESSIONS: 4,
  STAGING_SESSION_TTL: 300000,
  MAX_ARCHIVE_EXPORT_CHUNK_BYTES: 8388608,
  MAX_APPEND_IDS: 100,
  AUDIT_CAP_OPFS: 1000,
  AUDIT_CAP_IDB: 100000,
  AUDIT_CAP_FALLBACK: 1000,
  MAX_QUERY_LIMIT: 100000,
  // PBI 2026-11-26-04: whole-export ceiling, keyset-paged at QUERY_CAPS.plain
  // per page; matches the retention policy maximum (100,000).
  MAX_EXPORT_ROWS: 100000,
  MAX_LOG_FORWARD_MESSAGE_CHARS: 65536,
  MAX_LOG_FORWARD_DETAILS_KEYS: 64,
  MAX_LOG_FORWARD_SERIALIZED_CHARS: 262144,
  MAX_RECORD_SIZE: 65536,
  MAX_PII_INPUT_SIZE: 65536,
  MAX_PII_OUTPUT_SIZE: 131072,
  MAX_TOKENS_PER_CALL: 10000000,
  MAX_ENVELOPE_CIPHERTEXT_LENGTH: 67108864,
  MAX_ERROR_BODY_SIZE: 1048576,
  // Registered late (PBI 2026-11-08-16 cleanup): added by PBI 2026-11-08-15
  // without updating this guard, which is why the export count drifted.
  MAX_PRIVACY_POLICY_BYTES: 1048576,
  // PBI 2026-11-26-05: sized for the round-trip invariant against
  // MAX_EXPORT_ROWS (100,000 x ~300 B standard record); the cap itself stays
  // (VULN-023) and stays deliberately separate from the settings-import cap.
  MAX_IMPORT_TEXT_BYTES: 31457280,
  MAX_PAYLOAD_STRING_BYTES: 1048576,
  MAX_BATCH_TOTAL_BYTES: 20971520,
  MAX_PAYLOAD_TOTAL_BYTES: 20971520,
  MAX_FILTER_LIST_SIZE: 10485760,
  MAX_BODY_SIZE: 10485760,
  DEFAULT_IMPORT_SIZE_CAP_BYTES: 10485760,
  MAX_ENVELOPE_BASE64_LENGTH: 10485760,
  // PBI 2026-11-06-02: backup-specific caps, split from the generic envelope
  // cap so multi-MB user-picked backups pass while other paths keep 10MiB.
  MAX_BACKUP_FILE_BYTES: 52428800,
  MAX_BACKUP_ENVELOPE_BASE64_LENGTH: 52428800,
  MAX_AI_HTTP_RESPONSE_BYTES: 10485760,
  STORAGE_QUOTA_BYTES: 10485760,
  IMPORT_TOTAL_ROW_CAP: 100000,
  MAX_SUMMARY_LENGTH: 100000,
  MAX_QUERY_IDS: 200,
  MAX_BATCH_READ_RECORDS: 200,
  MAX_ARCHIVE_QUERY_LIMIT: 500,
  // PBI 2026-12-03-06: archive_create yasumaroVersion cap, previously an
  // inline 64 in the validator.
  MAX_YASUMARO_VERSION_CHARS: 64,
  MAX_COLLECTION_FANOUT: 8,
  MAX_COLLECTION_ROWS: 200,
  MAX_AND_CLAUSE_WINDOW: 2000,
  MAX_BYTE_STAT_BYTES: 16777216,
  MAX_CLEANSED_ELEMENTS: 1000000,
  MAX_CLEANSED_REASON_CHARS: 128,
  MAX_CLEANSED_REASONS: 64,
  // PBI 2026-10-23-02: engagement metric bounds, shared by the VALID_VISIT
  // validator and the mapper's second-layer clamps.
  MAX_VISIT_DURATION_SECONDS: 86400,
  MAX_SCROLL_RATIO_PERCENT: 100,
  // PBI 2026-11-08-16: uBlock filter-list paste caps, moved unchanged from
  // utils/ublockParser/index.ts so every size cap is greppable from here.
  MAX_UBLOCK_FILTER_BYTES: 10485760,
  MAX_UBLOCK_FILTER_LINES: 500000,
};

const EXPECTED_LIMITS_EXPORT_COUNT = 61;

const VALIDATOR_LIMIT_KEYS = [
  'MAX_APPEND_IDS',
  'MAX_ARCHIVE_EXPORT_CHUNK_BYTES',
  'MAX_ARCHIVE_QUERY_LIMIT',
  'MAX_BYTE_STAT_BYTES',
  'MAX_CLEANSED_ELEMENTS',
  'MAX_CLEANSED_REASON_CHARS',
  'MAX_CLEANSED_REASONS',
  'MAX_CONTENT_LENGTH',
  'MAX_IMPORT_BYTES',
  'MAX_IMPORT_ROWS',
  'MAX_RESTORE_CHUNK_BASE64',
  'MAX_RESTORE_SESSION_BYTES',
  'MAX_SEARCH_QUERY_LENGTH',
  'MAX_TITLE_LENGTH',
  'MAX_YASUMARO_VERSION_CHARS',
].sort();

describe('cap parity guard', () => {
  // RESTORE_STAGING_NAME_PREFIX is a string cap input, hence the string arm.
  const surface = { ...limitsModule } as Record<string, object | number | string>;

  it.each(Object.entries(EXPECTED))('%s keeps its value', (name, value) => {
    expect(surface[name]).toBe(value);
  });

  it('exposes every expected export name', () => {
    for (const name of Object.keys(EXPECTED)) {
      expect(name in surface).toBe(true);
    }
    expect(Object.keys(limitsModule).length).toBe(EXPECTED_LIMITS_EXPORT_COUNT);
  });

  it('QUERY_CAPS and VALIDATOR_LIMITS keep their shape', () => {
    expect(surface.QUERY_CAPS).toEqual({ fts: 100000, plain: 10000 });
    expect(Object.keys(surface.VALIDATOR_LIMITS as Record<string, unknown>).sort()).toEqual(
      VALIDATOR_LIMIT_KEYS,
    );
    const limits = surface.VALIDATOR_LIMITS as Record<string, number>;
    for (const name of VALIDATOR_LIMIT_KEYS) {
      expect(limits[name]).toBe(EXPECTED[name]);
    }
  });

  it('re-exported wire caps match the registry', () => {
    expect(ENGINE_LIMIT).toBe(100000);
    expect(QUOTA).toBe(10485760);
  });
});
