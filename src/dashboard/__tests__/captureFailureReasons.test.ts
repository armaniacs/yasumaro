/**
 * captureFailureReasons.test.ts
 * PBI 2026-10-22-06 ― 取り込み拡大 (失敗可視化の語彙).
 * Pins: every known code classifies into its display category (権限・CSP・
 * 種別・同意・保存・重複), unknown codes fail closed as internal/unknown,
 * and the scope lists carry the PBI's explicit in/out targets.
 */
import { describe, it, expect } from 'vitest';
import fs from 'node:fs';
import path from 'node:path';
import {
  CAPTURE_FAILURE_REASONS,
  CAPTURE_SCOPE,
  classifyCaptureFailure,
} from '../captureFailureReasons.js';

const repoRoot = path.resolve(__dirname, '../../..');

describe('classifyCaptureFailure (対象外の理由表示: 沈黙の失敗にしない)', () => {
  it('classifies the permission denials', () => {
    expect(classifyCaptureFailure('PRIVATE_PAGE_DETECTED')).toEqual({
      code: 'PRIVATE_PAGE_DETECTED',
      category: 'permission',
      known: true,
    });
    expect(classifyCaptureFailure('domain_excluded').category).toBe('permission');
    // PBI 2026-10-22-06: the worker's domain-filter refusal joined the table
    // (E2E evidence). Listed means the diagnostics panel renders the
    // permission category without the unlisted-reason suffix.
    expect(classifyCaptureFailure('DOMAIN_BLOCKED')).toEqual({
      code: 'DOMAIN_BLOCKED',
      category: 'permission',
      known: true,
    });
    // PBI 2026-12-18-02: the trust gate's refusal used to classify as an
    // unlisted internal error (deriveOutcomeCode persists it verbatim), so the
    // panel said "unknown internal failure". Permission, like DOMAIN_BLOCKED.
    expect(classifyCaptureFailure('DOMAIN_NOT_TRUSTED')).toEqual({
      code: 'DOMAIN_NOT_TRUSTED',
      category: 'permission',
      known: true,
    });
    // PBI 2026-12-18-02: the remaining gate refusals that buildErrorResult
    // persists verbatim. Permission for the missing host grant, kind for an
    // unresolvable URL, duplicate for the URL-set ceiling.
    expect(classifyCaptureFailure('PERMISSION_REQUIRED')).toEqual({
      code: 'PERMISSION_REQUIRED',
      category: 'permission',
      known: true,
    });
    expect(classifyCaptureFailure('INVALID_URL')).toEqual({
      code: 'INVALID_URL',
      category: 'kind',
      known: true,
    });
    expect(classifyCaptureFailure('URL_SET_LIMIT_EXCEEDED')).toEqual({
      code: 'URL_SET_LIMIT_EXCEEDED',
      category: 'duplicate',
      known: true,
    });
  });

  it('backs the gate reasons the diagnostics panel displays with ja/en locale keys', () => {
    // Scoped deliberately: most older rows in the table predate their locale
    // keys (getMessageOr falls back to the raw code for those), so this pins
    // the gate rows PBI 2026-12-18-02 added rather than re-opening that legacy
    // gap here.
    const pinned: ReadonlyArray<readonly [string, string]> = [
      ['DOMAIN_NOT_TRUSTED', 'captureFailure_domainNotTrusted'],
      ['INVALID_URL', 'captureFailure_invalidUrl'],
      ['PERMISSION_REQUIRED', 'captureFailure_permissionRequired'],
      ['URL_SET_LIMIT_EXCEEDED', 'captureFailure_urlSetLimitExceeded'],
    ];
    const unpublished = (['ja', 'en'] as const).flatMap((locale) => {
      const messages = JSON.parse(
        fs.readFileSync(path.join(repoRoot, 'public/_locales', locale, 'messages.json'), 'utf8'),
      ) as Record<string, { message: string }>;
      return pinned
        .filter(([code, key]) => {
          const entry = CAPTURE_FAILURE_REASONS.find((row) => row.code === code);
          return entry?.i18nKey !== key || !messages[key]?.message;
        })
        .map(([code]) => `${locale}:${code}`);
    });
    expect(unpublished).toEqual([]);
  });

  it('classifies the CSP / kind / consent / storage / duplicate codes', () => {
    expect(classifyCaptureFailure('csp_blocked').category).toBe('csp');
    expect(classifyCaptureFailure('non-html').category).toBe('kind');
    expect(classifyCaptureFailure('unsupported-kind').category).toBe('kind');
    expect(classifyCaptureFailure('privacy_consent_required').category).toBe('consent');
    expect(classifyCaptureFailure('rate_limited').category).toBe('consent');
    expect(classifyCaptureFailure('paused').category).toBe('consent');
    expect(classifyCaptureFailure('sqlite-client-absent').category).toBe('storage');
    expect(classifyCaptureFailure('obsidian-write-failed').category).toBe('storage');
    expect(classifyCaptureFailure('obsidian-write-conflict')).toEqual({
      code: 'obsidian-write-conflict',
      category: 'storage',
      known: true,
    });
    expect(classifyCaptureFailure('pipeline-error').category).toBe('storage');
    expect(classifyCaptureFailure('same_day').category).toBe('duplicate');
  });

  it('fails closed on unknown codes (縮退の出口: 例外なし・欠落なし)', () => {
    expect(classifyCaptureFailure('future-code')).toEqual({
      code: 'future-code',
      category: 'internal',
      known: false,
    });
    expect(classifyCaptureFailure('').known).toBe(false);
    expect(classifyCaptureFailure(undefined).known).toBe(false);
    expect(classifyCaptureFailure(null).category).toBe('internal');
  });

  it('keeps the code table free of duplicates', () => {
    const codes = CAPTURE_FAILURE_REASONS.map((row) => row.code);
    expect(new Set(codes).size).toBe(codes.length);
  });
});

describe('CAPTURE_SCOPE (DoD: 対応範囲と対象外一覧)', () => {
  it('lists the PBI-explicit out-of-scope targets as excluded', () => {
    const byTarget = new Map(CAPTURE_SCOPE.map((row) => [row.target, row.status]));
    expect(byTarget.get('file:// pages')).toBe('excluded');
    expect(byTarget.get('auth-walled pages')).toBe('excluded');
    expect(byTarget.get('paywalled pages')).toBe('excluded');
    expect(byTarget.get('canvas-rendered pages')).toBe('excluded');
  });

  it('marks the staged expansion targets as planned, not done', () => {
    const byTarget = new Map(CAPTURE_SCOPE.map((row) => [row.target, row.status]));
    expect(byTarget.get('article pages (valid-visit auto recording)')).toBe('done');
    expect(byTarget.get('PDF viewer')).toBe('planned');
    expect(byTarget.get('video captions')).toBe('planned');
  });

  it('marks the SPA late-content re-scan done once slice 2 ships', () => {
    const byTarget = new Map(CAPTURE_SCOPE.map((row) => [row.target, row.status]));
    expect(byTarget.get('SPA late-loaded content')).toBe('done');
  });
});
