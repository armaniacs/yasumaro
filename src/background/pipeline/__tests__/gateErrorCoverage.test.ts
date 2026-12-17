/**
 * gateErrorCoverage.test.ts
 * PBI 2026-12-18-02 — the gate error vocabulary must stay covered end to end.
 *
 * `GATE_ERROR_SPECS` (src/utils/recordingGateTable.ts) is the owner of every
 * code the recording gates emit; `buildErrorResult` persists each of them
 * verbatim, and the diagnostics panel classifies the persisted string through
 * `CAPTURE_FAILURE_REASONS`. A gate code with no row there shows up as an
 * unlisted internal error — that is exactly the drift this pin exists to stop
 * (DOMAIN_NOT_TRUSTED, INVALID_URL, PERMISSION_REQUIRED and
 * URL_SET_LIMIT_EXCEEDED were all live cases).
 *
 * The invariant is absolute: every gate code has a diagnostics row. There is no
 * exemption list, because an exemption turns a known gap into an accepted one —
 * adding a code now means one row in GATE_ERROR_SPECS + one row in the
 * diagnostics table, and forgetting the second row turns this file red.
 *
 * The coverage is one-directional on purpose: the diagnostics table also owns
 * codes the gates never emit (csp_blocked, storage skips, admission refusals),
 * so a table row with no gate counterpart is not a drift.
 */
import { describe, it, expect } from 'vitest';
import fs from 'node:fs';
import path from 'node:path';
import { GATE_ERROR_SPECS, gateErrorSpec } from '../../../utils/recordingGateTable.js';
import {
  CAPTURE_FAILURE_REASONS,
  classifyCaptureFailure,
} from '../../../dashboard/captureFailureReasons.js';

/** Every code the gate table can emit (the spec table is exhaustive by type). */
const GATE_CODES: readonly string[] = Object.keys(GATE_ERROR_SPECS);

const repoRoot = path.resolve(__dirname, '../../../..');

function readLocale(locale: 'ja' | 'en'): Record<string, { message: string }> {
  return JSON.parse(
    fs.readFileSync(path.join(repoRoot, 'public/_locales', locale, 'messages.json'), 'utf8'),
  ) as Record<string, { message: string }>;
}

describe('gate error coverage (PBI 2026-12-18-02)', () => {
  it('classifies every gate-emitted code in the diagnostics table', () => {
    const listed = new Set(CAPTURE_FAILURE_REASONS.map((row) => row.code));
    const uncovered = GATE_CODES.filter((code) => !listed.has(code));
    expect(uncovered).toEqual([]);
  });

  it('classifies every gate-emitted code as known (no unlisted internal display)', () => {
    const unknown = GATE_CODES.filter((code) => !classifyCaptureFailure(code).known);
    expect(unknown).toEqual([]);
  });

  it('does not require the reverse: the diagnostics table owns non-gate codes too', () => {
    // The reverse direction is intentionally not asserted. Pinning it would
    // force the gate table to absorb codes it never emits (CSP, storage,
    // admission), so a table-only code must stay legal.
    const gateOnly = new Set(GATE_CODES);
    const tableOnly = CAPTURE_FAILURE_REASONS.map((row) => row.code).filter(
      (code) => !gateOnly.has(code),
    );
    expect(tableOnly.length).toBeGreaterThan(0);
  });

  it('classifies the trust refusal as a known permission denial (the drift fix)', () => {
    expect(classifyCaptureFailure('DOMAIN_NOT_TRUSTED')).toEqual({
      code: 'DOMAIN_NOT_TRUSTED',
      category: 'permission',
      known: true,
    });
    // The duplicate gate code was already listed — and must stay listed.
    expect(classifyCaptureFailure('same_day')).toEqual({
      code: 'same_day',
      category: 'duplicate',
      known: true,
    });
  });

  it('classifies the remaining gate refusals into their display categories', () => {
    expect(classifyCaptureFailure('INVALID_URL')).toEqual({
      code: 'INVALID_URL',
      category: 'kind',
      known: true,
    });
    expect(classifyCaptureFailure('PERMISSION_REQUIRED')).toEqual({
      code: 'PERMISSION_REQUIRED',
      category: 'permission',
      known: true,
    });
    expect(classifyCaptureFailure('URL_SET_LIMIT_EXCEEDED')).toEqual({
      code: 'URL_SET_LIMIT_EXCEEDED',
      category: 'duplicate',
      known: true,
    });
  });

  it('resolves every gate code through gateErrorSpec, never by raw string indexing', () => {
    expect(GATE_CODES.filter((code) => gateErrorSpec(code) === undefined)).toEqual([]);
    // The helper returns the same object the table holds (no copy, no drift).
    expect(gateErrorSpec('DOMAIN_BLOCKED')).toBe(GATE_ERROR_SPECS.DOMAIN_BLOCKED);
    expect(gateErrorSpec('FUTURE_GATE_CODE')).toBeUndefined();
    expect(gateErrorSpec(undefined)).toBeUndefined();
    // Inherited Object keys must not resolve as gate codes.
    expect(gateErrorSpec('toString')).toBeUndefined();
    expect(gateErrorSpec('')).toBeUndefined();
  });

  it('never claims an exclusion notice without a reason label', () => {
    const detailLess = Object.entries(GATE_ERROR_SPECS)
      .filter(([, spec]) => spec.exclusionNotice && spec.reasonKey === null)
      .map(([code]) => code);
    expect(detailLess).toEqual([]);
  });

  it('pins the force / exclusion attributes the consumers read', () => {
    const forceOfferable = Object.entries(GATE_ERROR_SPECS)
      .filter(([, spec]) => spec.forceOfferable)
      .map(([code]) => code)
      .sort();
    expect(forceOfferable).toEqual(['DOMAIN_BLOCKED', 'DOMAIN_NOT_TRUSTED', 'PRIVATE_PAGE_DETECTED']);

    const exclusionNotice = Object.entries(GATE_ERROR_SPECS)
      .filter(([, spec]) => spec.exclusionNotice)
      .map(([code]) => code)
      .sort();
    expect(exclusionNotice).toEqual(['DOMAIN_BLOCKED', 'DOMAIN_NOT_TRUSTED']);

    expect(GATE_ERROR_SPECS.DOMAIN_BLOCKED.reasonKey).toBe('excludedReasonDomainBlocked');
    expect(GATE_ERROR_SPECS.DOMAIN_NOT_TRUSTED.reasonKey).toBe('excludedReasonDomainNotTrusted');
    // The privacy notice is owned by the PrivatePageError branch, not this
    // table — claiming it here would double-notify the manual path.
    expect(GATE_ERROR_SPECS.PRIVATE_PAGE_DETECTED.exclusionNotice).toBe(false);
    expect(GATE_ERROR_SPECS.PRIVATE_PAGE_DETECTED.reasonKey).toBeNull();
  });

  it('has a real ja/en label behind every exclusion reasonKey', () => {
    const reasonKeys = Object.values(GATE_ERROR_SPECS)
      .map((spec) => spec.reasonKey)
      .filter((key): key is string => key !== null);
    expect(reasonKeys.length).toBeGreaterThan(0);

    const unpublished = (['ja', 'en'] as const).flatMap((locale) => {
      const messages = readLocale(locale);
      return reasonKeys
        .filter((key) => !messages[key]?.message)
        .map((key) => `${locale}:${key}`);
    });
    expect(unpublished).toEqual([]);
  });
});
