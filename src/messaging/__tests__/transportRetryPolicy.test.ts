import { describe, expect, it } from 'vitest';
import {
  getTransportRetryPolicy,
  RETRY_SAFE,
  RETRY_UNCONFIGURED,
  RETRY_UNSAFE,
  shouldRetryTransport,
  TRANSPORT_RETRY_POLICIES,
} from '../transportRetryPolicy.js';
import { SQLITE_MESSAGE_TYPES } from '../sqliteMessages.js';
import { SQLITE_WIRE_TABLE, SQLITE_MAINTAIN_WIRE_TABLE } from '../sqliteWireTable.js';
import { ARCHIVE_WIRE_TABLE } from '../archiveWireTable.js';

type PolicyRoute = { op: string; messageType: string; retryPolicy: string };

const routes: PolicyRoute[] = [
  ...SQLITE_WIRE_TABLE.map((entry) => ({ op: entry.op, messageType: entry.messageType, retryPolicy: entry.retryPolicy })),
  ...SQLITE_MAINTAIN_WIRE_TABLE.map((entry) => ({ op: entry.op, messageType: entry.messageType, retryPolicy: entry.retryPolicy })),
  ...ARCHIVE_WIRE_TABLE.map((entry) => ({ op: entry.op, messageType: entry.messageType, retryPolicy: entry.retryPolicy })),
  { op: 'getStatus', messageType: 'SQLITE_STATUS', retryPolicy: getTransportRetryPolicy('SQLITE_STATUS') },
];

const EXPECTED_RETRY_SAFE = [
  'SQLITE_UPDATE',
  'SQLITE_DELETE',
  'SQLITE_QUERY',
  'SQLITE_AUDIT_LOG_QUERY',
  'SQLITE_COUNT',
  'SQLITE_STATUS',
  'SQLITE_INIT',
  'SQLITE_BACKUP_CHUNK',
  'SQLITE_BACKUP_ABORT',
  'SQLITE_CLEAR_ALL',
  'SQLITE_HEALTH_CHECK',
  'SQLITE_RESTORE_APPEND',
  'SQLITE_RESTORE_ABORT',
  'SQLITE_ARCHIVE_PREVIEW',
  'SQLITE_ARCHIVE_CLEANUP',
  'SQLITE_ARCHIVE_EXPORT',
  'SQLITE_ARCHIVE_RESTORE_PREVIEW',
  'SQLITE_ARCHIVE_QUERY',
  'SQLITE_ARCHIVE_UPDATE',
  'SQLITE_ARCHIVE_STATUS',
] as const;

const EXPECTED_RETRY_UNSAFE = [
  'SQLITE_INSERT',
  'SQLITE_INSERT_BATCH',
  'SQLITE_TOGGLE_STAR',
  'SQLITE_AUDIT_LOG_INSERT',
  'SQLITE_RESTORE_BEGIN',
  'SQLITE_RESTORE_COMMIT',
  'SQLITE_BACKUP_BEGIN',
  'SQLITE_BACKUP_FINISH',
  'SQLITE_PURGE',
  'CONTENT_PURGE',
  'SQLITE_AUDIT_LOG_PURGE',
  'SQLITE_ARCHIVE_CREATE',
  'SQLITE_ARCHIVE_PREPARE_INCOMING',
  'SQLITE_ARCHIVE_RESTORE',
  'SQLITE_ARCHIVE_DELETE_BY_STAGING',
  'SQLITE_ARCHIVE_OPEN',
  'SQLITE_ARCHIVE_SAVE',
  'SQLITE_ARCHIVE_CLOSE',
] as const;

describe('messaging transport retry policy', () => {
  it('classifies all 39 wire operations without an unconfigured policy', () => {
    expect(routes).toHaveLength(39);
    expect(routes.filter((route) => route.retryPolicy === RETRY_SAFE)).toHaveLength(21);
    expect(routes.filter((route) => route.retryPolicy === RETRY_UNSAFE)).toHaveLength(18);
    expect(routes.every((route) => route.retryPolicy !== RETRY_UNCONFIGURED)).toBe(true);
    for (const route of routes) {
      expect(route.retryPolicy).toBe(getTransportRetryPolicy(route.messageType));
    }
  });

  it('matches the explicit safe and unsafe message contract', () => {
    expect(EXPECTED_RETRY_SAFE).toHaveLength(20);
    expect(EXPECTED_RETRY_UNSAFE).toHaveLength(18);
    for (const type of EXPECTED_RETRY_SAFE) {
      expect(getTransportRetryPolicy(type)).toBe(RETRY_SAFE);
    }
    for (const type of EXPECTED_RETRY_UNSAFE) {
      expect(getTransportRetryPolicy(type)).toBe(RETRY_UNSAFE);
    }
  });

  it('gives every message type in the union an explicit policy entry', () => {
    const unionTypes = SQLITE_MESSAGE_TYPES as readonly string[];
    for (const type of unionTypes) {
      expect(TRANSPORT_RETRY_POLICIES.has(type)).toBe(true);
    }
    expect(TRANSPORT_RETRY_POLICIES.size).toBe(unionTypes.length);
    // The one handler-backed type without a wire route carries an explicit
    // unconfigured decision instead of relying on the lookup fallback.
    expect(getTransportRetryPolicy('SQLITE_SEARCH')).toBe(RETRY_UNCONFIGURED);
  });

  it('keeps insert and insertBatch retry-unsafe', () => {
    expect(getTransportRetryPolicy('SQLITE_INSERT')).toBe(RETRY_UNSAFE);
    expect(getTransportRetryPolicy('SQLITE_INSERT_BATCH')).toBe(RETRY_UNSAFE);
  });

  it('marks audit log insertion and non-idempotent lifecycle operations retry-unsafe', () => {
    expect(getTransportRetryPolicy('SQLITE_AUDIT_LOG_INSERT')).toBe(RETRY_UNSAFE);
    expect(getTransportRetryPolicy('SQLITE_TOGGLE_STAR')).toBe(RETRY_UNSAFE);
    expect(getTransportRetryPolicy('SQLITE_PURGE')).toBe(RETRY_UNSAFE);
    expect(getTransportRetryPolicy('CONTENT_PURGE')).toBe(RETRY_UNSAFE);
    expect(getTransportRetryPolicy('SQLITE_AUDIT_LOG_PURGE')).toBe(RETRY_UNSAFE);
    expect(getTransportRetryPolicy('SQLITE_ARCHIVE_PREPARE_INCOMING')).toBe(RETRY_UNSAFE);
    // BEGIN issues a fresh staging name (a retry orphans the first staging);
    // COMMIT swaps the live DB (a lost response must not re-swap).
    expect(getTransportRetryPolicy('SQLITE_RESTORE_BEGIN')).toBe(RETRY_UNSAFE);
    expect(getTransportRetryPolicy('SQLITE_RESTORE_COMMIT')).toBe(RETRY_UNSAFE);
  });

  it('keeps read and explicitly idempotent maintenance operations retry-safe', () => {
    for (const type of [
      'SQLITE_QUERY',
      'SQLITE_AUDIT_LOG_QUERY',
      'SQLITE_COUNT',
      'SQLITE_STATUS',
      'SQLITE_INIT',
      'SQLITE_CLEAR_ALL',
      'SQLITE_HEALTH_CHECK',
      // APPEND re-writes the same bytes at the same declared offset;
      // ABORT is an idempotent removal. Same contract holds for the
      // backup-download direction (PBI 2026-12-02-03).
      'SQLITE_RESTORE_APPEND',
      'SQLITE_RESTORE_ABORT',
      'SQLITE_BACKUP_CHUNK',
      'SQLITE_BACKUP_ABORT',
    ]) {
      expect(getTransportRetryPolicy(type)).toBe(RETRY_SAFE);
    }
  });

  it('does not retry unknown message types and honors explicit noRetry', () => {
    for (const type of ['SQLITE_FUTURE_OPERATION', 'SQLITE_SEARCH']) {
      expect(getTransportRetryPolicy(type)).toBe(RETRY_UNCONFIGURED);
      expect(shouldRetryTransport(type)).toBe(false);
    }
    expect(shouldRetryTransport('SQLITE_INSERT')).toBe(false);
    expect(shouldRetryTransport('SQLITE_INSERT', { noRetry: false })).toBe(false);
    expect(shouldRetryTransport('SQLITE_AUDIT_LOG_INSERT', { noRetry: false })).toBe(false);
  });
});
