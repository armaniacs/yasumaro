// @layer 1 — DashboardGateway (dashboard → service worker hop)
// Extracted from sqliteGateway.ts to give each hop its own locality (PBI 07).
// Moved to messaging/ in PBI 11: the send policy belongs to the dashboard
// developer's view (execution context), not to background/ adjacency.

import { errorMessage } from '../utils/errorUtils.js';
import { logError, logWarn } from '../utils/logger/api.js';
import { ErrorCode } from '../utils/logger/types.js';
import type { SleepFn } from '../utils/retryPredicate.js';
import { categorizeError } from './sqliteRpcClient.js';
import { sendWithPolicy } from './sendWithPolicy.js';
import {
  DASHBOARD_GATEWAY_RETRY_ATTEMPTS,
  DASHBOARD_GATEWAY_RETRY_DELAY_MS,
  DASHBOARD_GATEWAY_RETRY_MULTIPLIER,
  DASHBOARD_INNER_TRANSPORT_RETRIES,
  DASHBOARD_SQLITE_TIMEOUT_MESSAGE,
  DASHBOARD_SQLITE_TIMEOUT_MS,
  runWithRetryPolicy,
} from './gatewayFactory.js';
import type { GatewayRetryPolicy, RetryAttemptOutcome } from './gatewayFactory.js';
import type { SqliteResult } from './sqliteResults.js';
export type { SqliteResult };
import { MessageTransport, type TransportPort } from './messageTransport.js';
import { tokenExempt, deriveScopeHash, CONFIRM_TOKEN_MISMATCH_ERROR } from './sqliteOperationSecurity.js';
import type { DashboardSqliteRequest, DashboardSqliteResponseFor } from './dashboardSqliteProtocol.js';
import type { DashboardHopSpec } from './dashboardHop.js';

/**
 * Send transport for the dashboard → service worker hop (PBI 2026-09-18-10).
 * Production sends through the MessageTransport contract, which stamps
 * protocolVersion and validates the message type once per send; tests inject
 * a TransportPort, which is wrapped in the same contract so injected sends
 * keep the identical wire envelope. The 10s timeout race in sendDashboardRaw
 * and the confirmToken/retry semantics above it are unchanged — only the
 * inner port is swappable. Follows the setXForTesting/reset pattern used by
 * sqliteEngine (setOpfsWorkerFactory) — reset after each test.
 */
let dashboardTransport: MessageTransport = new MessageTransport();

export function setDashboardTransportForTesting(port: TransportPort): void {
  dashboardTransport = new MessageTransport(port);
}

export function resetDashboardTransportForTesting(): void {
  dashboardTransport = new MessageTransport();
}

export interface DashboardCallOptions {
  /**
   * Injected inter-attempt wait (PBI 19 / AGENTS.md wait policy: production
   * waits on purpose, tests never wait in real time). Defaults to the same
   * real setTimeout wrapper the loop used before this seam existed, so the
   * retry series is unchanged. Test-only: production calls omit `opts`.
   */
  sleep?: SleepFn;
}

/**
 * Default inter-attempt wait: the real setTimeout wrapper every retry loop
 * uses. Tests inject `DashboardCallOptions.sleep` instead, so the delay path
 * never forces a real-time wait.
 */
const defaultSleep: SleepFn = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

async function getDashboardConfirmToken(action: string, id?: number, scopeHash?: string): Promise<string | null> {
  try {
    const requestPayload: DashboardSqliteRequest = {
      subtype: 'create_confirm_token',
      action,
      ...(id !== undefined ? { id } : {}),
      ...(scopeHash !== undefined ? { scopeHash } : {}),
    } as DashboardSqliteRequest;
    const response = await sendDashboardRaw(requestPayload);
    if (response.success && typeof (response as { confirmToken?: string }).confirmToken === 'string') return (response as { confirmToken: string }).confirmToken;
    // PBI 2026-09-18-06: routed through the logger seam (was console.error).
    // Keyword prefix kept for greppability.
  } catch (error) { await logError('Failed to request dashboard SQLite confirmToken', { error: errorMessage(error) }, ErrorCode.API_REQUEST_FAILURE, 'dashboardGateway'); }
  return null;
}

async function sendDashboardRaw<T extends DashboardSqliteRequest>(payload: T, timeoutMs: number = DASHBOARD_SQLITE_TIMEOUT_MS): Promise<DashboardSqliteResponseFor<T['subtype']>> {
  // Single seam (PBI 2026-10-24-06): envelope + timeout + normalize live in
  // sendWithPolicy. The dashboard hop supplies only its budget, its swappable
  // transport, and identity normalize. DASHBOARD_INNER_TRANSPORT_RETRIES keeps
  // the attempt count identical: callDashboard owns retrying, so the inner
  // transport retry must not add a second layer. mapError rethrows so the
  // gateway retry loop keeps its throw/retry contract and the timeout race
  // keeps its timer cleanup and late-rejection handling inside the seam.
  const raw = await sendWithPolicy(
    { type: 'DASHBOARD_SQLITE', payload },
    {
      timeoutMs,
      timeoutError: new Error(DASHBOARD_SQLITE_TIMEOUT_MESSAGE),
      retries: DASHBOARD_INNER_TRANSPORT_RETRIES,
      transport: dashboardTransport,
      normalize: (value: unknown): DashboardSqliteResponseFor<T['subtype']> =>
        value as DashboardSqliteResponseFor<T['subtype']>,
      mapError: (error: unknown): never => {
        throw error;
      },
    },
  );
  return raw;
}

/**
 * Pre-send hook: attach a freshly issued confirmToken to the payload.
 *
 * The scope is re-derived from the payload on every call, so a token obtained
 * here always binds the parameters actually being sent — this is what keeps a
 * re-issue from widening the operation (a token for "archive before Sept 1"
 * can never authorize "archive everything").
 */
export async function dashboardPreSendHook<T extends DashboardSqliteRequest>(payload: T): Promise<T & { confirmToken: string }> {
  const action = payload.subtype;
  const id = (payload as unknown as { id?: number }).id;
  const scopeHash = await deriveScopeHash(payload.subtype, payload as Record<string, unknown>);
  const confirmToken = await getDashboardConfirmToken(action, id, scopeHash);
  if (!confirmToken) {
    throw new Error('Dashboard confirm token unavailable');
  }
  // Send-time stability assert (PBI 2026-09-06-01): the token binds the
  // scope derived from the payload at issuance. If the payload object is
  // mutated between token issuance and send, fail closed instead of
  // operating on unexpected parameters.
  if (scopeHash !== undefined) {
    const scopeHashAfter = await deriveScopeHash(payload.subtype, payload as Record<string, unknown>);
    if (scopeHashAfter !== scopeHash) {
      throw new Error('Dashboard SQLite payload changed after confirm token issuance; aborting');
    }
  }
  return { ...payload, confirmToken } as T & { confirmToken: string };
}

function isConfirmTokenMismatch(response: unknown): boolean {
  return (
    typeof response === 'object' &&
    response !== null &&
    (response as { success?: boolean }).success === false &&
    (response as { error?: unknown }).error === CONFIRM_TOKEN_MISMATCH_ERROR
  );
}

async function sendDashboard<T extends DashboardSqliteRequest>(payload: T, timeoutMs: number): Promise<DashboardSqliteResponseFor<T['subtype']>> {
  if (tokenExempt.has(payload.subtype)) {
    // Reuse sendDashboardRaw's single race — the actual send must not build a
    // second parallel timer/message pair (PBI 07: duplicate fetch/race removal).
    return sendDashboardRaw(payload as T & { confirmToken?: string }, timeoutMs);
  }

  const response = await sendDashboardRaw(await dashboardPreSendHook(payload), timeoutMs);
  if (!isConfirmTokenMismatch(response)) return response;

  // The token went missing between issuance and verification. The common cause
  // is not tampering but an MV3 service worker shutdown, which takes
  // chrome.storage.session — and every token in it — with it.
  //
  // Retrying is safe specifically here: the receiver rejects on this path
  // BEFORE running the operation, so nothing has been written and a second
  // attempt cannot double-apply it. The re-issued token re-derives its scope
  // from the same payload, so the retry cannot authorize anything the first
  // attempt could not. One retry only — a second mismatch is a real rejection
  // and is surfaced to the caller.
  return sendDashboardRaw(await dashboardPreSendHook(payload), timeoutMs);
}

export class DashboardGateway {
  /**
   * Dumb executor (PBI 2026-12-06-05, Wave 1): retry/decode/fallback policy
   * arrives as one row-owned triple (`DashboardHopSpec`) — the gateway owns
   * the loop, the timeout race, and the token re-issue, never per-op
   * settings. (PBI 11 moved the loop here from the queryLogs/searchLogs-local
   * `withRetry`; Wave 1 moves the per-op settings into the rows.)
   * - The hop's `retry` opts in; without it the call is a single attempt.
   * - An attempt is retried (up to `retryAttempts` total) iff the send throws
   *   or the response is a failure carrying `retriable: true`.
   * - Decode failures are never retried.
   * - Waits `retryDelayMs` (default DASHBOARD_GATEWAY_RETRY_DELAY_MS)
   *   between attempts. `opts.sleep` is test-only (production waits on purpose).
   * - Timeout is the hop's `timeoutMs` or the hop default
   *   (DASHBOARD_SQLITE_TIMEOUT_MS); every row is at the default today.
   */
  async callDashboard<T extends DashboardSqliteRequest>(
    payload: T,
    hop: DashboardHopSpec,
    opts?: DashboardCallOptions,
  ): Promise<SqliteResult<unknown>> {
    // Fail closed on a caller wiring error: the hop must describe the
    // payload it executes. The service runner pairs them by construction;
    // direct callers (tests) get a named rejection instead of a send whose
    // retry/decode/timeout policy belongs to a different op.
    if (hop.subtype !== payload.subtype) {
      return {
        success: false,
        error: {
          kind: 'unknown',
          message: `Dashboard hop mismatch: hop subtype '${hop.subtype}' does not match payload subtype '${payload.subtype}'`,
          retriable: false,
        },
      };
    }
    // The retry series is a policy argument, not a private loop: the shared
    // runner owns the loop and the constant inter-attempt delay via
    // DASHBOARD_GATEWAY_RETRY_MULTIPLIER, while this method only decides per
    // attempt whether the outcome is final. Defaults keep the long-standing
    // single-attempt values, so a hop without retry changes nothing.
    const policy: GatewayRetryPolicy = {
      attempts: Math.max(1, hop.retry?.retryAttempts ?? DASHBOARD_GATEWAY_RETRY_ATTEMPTS),
      delayMs: hop.retry?.retryDelayMs ?? DASHBOARD_GATEWAY_RETRY_DELAY_MS,
      multiplier: DASHBOARD_GATEWAY_RETRY_MULTIPLIER,
      sleep: opts?.sleep ?? defaultSleep,
    };
    const timeoutMs = hop.timeoutMs ?? DASHBOARD_SQLITE_TIMEOUT_MS;
    return runWithRetryPolicy<SqliteResult<unknown>>(
      policy,
      async (isLast): Promise<RetryAttemptOutcome<SqliteResult<unknown>>> => {
        let response: DashboardSqliteResponseFor<T['subtype']>;
        try {
          response = await sendDashboard(payload, timeoutMs);
        } catch (error) {
          if (!isLast) return { action: 'retry' };
          const classified = categorizeError(errorMessage(error));
          // PBI 2026-09-18-06: logger seam (was console.error).
          await logError(`${payload.subtype} failed`, { error: classified.message }, ErrorCode.API_REQUEST_FAILURE, 'dashboardGateway');
          return { action: 'return', result: { success: false, error: classified } };
        }
        if (!response.success) {
          const retriable = (response as { retriable?: boolean }).retriable ?? false;
          if (retriable && !isLast) return { action: 'retry' };
          const msg = String((response as { error?: string }).error || hop.defaultError);
          // PBI 2026-09-18-06: logger seam (was console.warn).
          await logWarn(`${payload.subtype} failed`, { error: msg }, ErrorCode.API_REQUEST_FAILURE, 'dashboardGateway');
          return { action: 'return', result: { success: false, error: { kind: 'unknown', message: msg, retriable } } };
        }
        try { return { action: 'return', result: { success: true, data: hop.serviceDecode(response as { success: true } & Record<string, unknown>) } }; } catch (error) {
          const raw = errorMessage(error);
          // PBI 2026-09-18-06: logger seam (was console.warn).
          await logWarn(`${payload.subtype} decode failed`, { error: raw }, ErrorCode.API_REQUEST_FAILURE, 'dashboardGateway');
          return { action: 'return', result: { success: false, error: { kind: 'unknown', message: raw, retriable: false } } };
        }
      },
      () => ({ success: false, error: { kind: 'unknown', message: hop.defaultError, retriable: false } }),
    );
  }
}

export const dashboardGateway = new DashboardGateway();
