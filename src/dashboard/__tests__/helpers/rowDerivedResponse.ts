/**
 * Contract-derived fake for DASHBOARD_SQLITE success responses
 * (PBI 2026-12-06-05, Wave 0).
 *
 * Hand-scripted wire shapes are how mock drift ships: a test scripts a
 * response shape the real row decode would reject, and the suite stays
 * green while production breaks (cf. the 2026-12-07 backupChunk incident,
 * where the mock encoded the wrong worker shape). This helper derives the
 * script from the row: `givenRowSuccess(op, fields)` runs the REAL row
 * decode over `{ success: true, ...fields }` first, so a scripted shape
 * that no longer satisfies the row fails loudly here — at test setup —
 * instead of passing with a lie.
 *
 * Failure-path tests (decode rejection, transport errors) keep the raw
 * `givenResponse` / `givenLastError` mocks: they script shapes the row
 * must reject, which this helper refuses by design.
 */

import { dashboardHopFor } from '../../../messaging/dashboardHop.js';
import {
  givenHandshakeResponse,
  type HandshakeMock,
} from './dashboardSqliteMock.js';

/**
 * Script a DASHBOARD_SQLITE success response for `op`, validated through
 * the row that owns the op. Throws when the op has no dashboard hop or
 * when `fields` fail the row decode.
 */
export function givenRowSuccess(
  op: string,
  fields: Record<string, unknown>,
): HandshakeMock {
  const hop = dashboardHopFor(op);
  if (!hop) {
    throw new Error(`givenRowSuccess: unknown dashboard op: ${op}`);
  }
  const response = { success: true as const, ...fields };
  // Validate through the real decode. The return value is discarded — the
  // service under test runs the same decode on the same shape; what matters
  // is that an invalid shape throws here, at mock setup.
  hop.serviceDecode(response);
  return givenHandshakeResponse(response);
}
