// @layer 0 — Foundation: recording admission gate table (pure, no chrome, no storage)
//
// Single seam for the recording-allowance precedence shared by the service
// worker pipeline, the content visit gate, and the popup record flow.
// Reordering changes which refusal the user sees — keep this order unless
// the precedence is deliberately renegotiated.

export const RECORDING_DECISION_ORDER = [
  'domainFilter',
  'permission',
  'trust',
  'privacyHeaders',
  'duplicate',
] as const;

export type RecordingGate = (typeof RECORDING_DECISION_ORDER)[number];

export interface GateVerdict {
  allow: boolean;
  error?: GateErrorCode;
}

// ============================================================================
// Gate error codes: the vocabulary plus the UX attributes each code carries
// (PBI 2026-12-18-02). Before this table the same three facts — is the
// refusal force-bypassable, does it surface the exclusion notice, which label
// does it show — were hand-written next to each consumer:
// recordingHandlers' FORCE_OFFERABLE_ERRORS, recordingOutcome's
// EXCLUSION_GATE_ERRORS, and a non-exhaustive if/else label resolver whose
// else branch would have mislabelled any third exclusion code. The live drift
// they produced: a trust refusal stayed unlisted in the diagnostics panel.
// One row per code now owns all three facts.
// ============================================================================

/**
 * Every code the gate functions in this module can emit. `GateVerdict.error`
 * is this union rather than `string`, so the vocabulary is owned here and an
 * unlisted code fails `tsc` instead of leaking as a bare string.
 */
export type GateErrorCode =
  | 'DOMAIN_BLOCKED'
  | 'DOMAIN_NOT_TRUSTED'
  | 'PRIVATE_PAGE_DETECTED'
  | 'INVALID_URL'
  | 'PERMISSION_REQUIRED'
  | 'same_day'
  | 'URL_SET_LIMIT_EXCEEDED';

/** UX attributes of one gate error code — the consumers' only source. */
export interface GateErrorSpec {
  /**
   * true when the caller may re-offer the recording with an explicit force
   * retry. Only the gates that honor `force` (domain filter / trust) plus the
   * privacy gate's confirmation prompt qualify: force does not bypass
   * decidePermission or an unparsable URL.
   */
  forceOfferable: boolean;
  /**
   * true when a manual record refused by this code surfaces the exclusion
   * notice (reason label + popup guidance) instead of the raw-code card.
   * PRIVATE_PAGE_DETECTED is deliberately false: its notice belongs to the
   * PrivatePageError branch (which carries the privacy reason), so claiming it
   * here would double-notify. The auto path keeps the generic notice either way.
   */
  exclusionNotice: boolean;
  /** i18n key for the exclusion-notice label; null when no notice fires. */
  reasonKey: string | null;
}

export const GATE_ERROR_SPECS: Record<GateErrorCode, GateErrorSpec> = {
  DOMAIN_BLOCKED: {
    forceOfferable: true,
    exclusionNotice: true,
    reasonKey: 'excludedReasonDomainBlocked',
  },
  DOMAIN_NOT_TRUSTED: {
    forceOfferable: true,
    exclusionNotice: true,
    reasonKey: 'excludedReasonDomainNotTrusted',
  },
  PRIVATE_PAGE_DETECTED: {
    forceOfferable: true,
    exclusionNotice: false,
    reasonKey: null,
  },
  INVALID_URL: { forceOfferable: false, exclusionNotice: false, reasonKey: null },
  PERMISSION_REQUIRED: { forceOfferable: false, exclusionNotice: false, reasonKey: null },
  // Duplicate gate: neither refusal is force-bypassable and neither is an
  // exclusion judgment — the popup owns their UX.
  same_day: { forceOfferable: false, exclusionNotice: false, reasonKey: null },
  URL_SET_LIMIT_EXCEEDED: { forceOfferable: false, exclusionNotice: false, reasonKey: null },
};

/** Type guard so `GATE_ERROR_SPECS` is never indexed by a raw string. */
export function isGateErrorCode(code: string): code is GateErrorCode {
  return Object.prototype.hasOwnProperty.call(GATE_ERROR_SPECS, code);
}

/**
 * Spec for a code that crossed a string boundary (an error message, a
 * persisted outcome). Returns undefined for unknown codes — the caller's
 * shrink path, never a thrown error.
 */
export function gateErrorSpec(code: string | undefined): GateErrorSpec | undefined {
  if (code === undefined) return undefined;
  return isGateErrorCode(code) ? GATE_ERROR_SPECS[code] : undefined;
}

// ============================================================================
// Domain filter: isDomainAllowed(url) の bool + force override
// ============================================================================

export function decideDomainFilter(isAllowed: boolean, force: boolean): GateVerdict {
  if (isAllowed) return { allow: true };
  if (force) return { allow: true };
  return { allow: false, error: 'DOMAIN_BLOCKED' };
}

// ============================================================================
// Permission: isHostPermitted(url) の bool + domain 解決可否
// Step は extractDomain(url) || new URL(url).hostname を try/catch で解決する。
// ここでは解決済みの domain を受け取り、verdict のみを返す。
// ============================================================================

export function decidePermission(permitted: boolean, domain: string | null): GateVerdict {
  if (permitted) return { allow: true };
  if (!domain) return { allow: false, error: 'INVALID_URL' };
  return { allow: false, error: 'PERMISSION_REQUIRED' };
}

// ============================================================================
// Trust: TrustChecker.checkDomain(url) の canProceed + force override
// ============================================================================

export function decideTrust(canProceed: boolean, force: boolean): GateVerdict {
  if (canProceed) return { allow: true };
  if (force) return { allow: true };
  return { allow: false, error: 'DOMAIN_NOT_TRUSTED' };
}

// ============================================================================
// Privacy headers: force / whitelist / isPrivate / behavior マトリクス
// ============================================================================

export type PrivacyAutoBehavior = 'save' | 'skip' | 'confirm';

export interface PrivacyDecisionInput {
  force: boolean;
  whitelisted: boolean;
  isPrivate: boolean;
  autoSaveBehavior: PrivacyAutoBehavior;
  requireConfirmation: boolean;
}

export interface PrivacyDecision extends GateVerdict {
  /** true の場合、呼び出し側は pending 保存の副作用を行う */
  savePending: boolean;
  confirmationRequired?: boolean;
  /**
   * どの条件で deny したか。step が throw ペイロードを組み立てる際に
   * マトリクスを再導出しなくて済むように判定側が単一所有する
   * （requireConfirmation と behavior=confirm は confirmationRequired が
   * 同値でも headerValue 有無のペイロード差があるため区別する）。
   */
  deniedBy?: 'requireConfirmation' | 'skip' | 'confirm';
}

export function decidePrivacy(input: PrivacyDecisionInput): PrivacyDecision {
  if (input.force) return { allow: true, savePending: false };
  if (input.whitelisted) return { allow: true, savePending: false };
  if (!input.isPrivate) return { allow: true, savePending: false };

  if (input.requireConfirmation) {
    return {
      allow: false,
      error: 'PRIVATE_PAGE_DETECTED',
      savePending: true,
      confirmationRequired: true,
      deniedBy: 'requireConfirmation',
    };
  }
  if (input.autoSaveBehavior === 'skip') {
    return { allow: false, error: 'PRIVATE_PAGE_DETECTED', savePending: true, deniedBy: 'skip' };
  }
  if (input.autoSaveBehavior === 'confirm') {
    return {
      allow: false,
      error: 'PRIVATE_PAGE_DETECTED',
      savePending: true,
      confirmationRequired: true,
      deniedBy: 'confirm',
    };
  }
  return { allow: true, savePending: false };
}

// ============================================================================
// Privacy input builders: the step reads settings (I/O) and passes raw
// values here so the normalization stays in the pure core.
// ============================================================================

/**
 * Owns the behavior fallback: only 'skip' and 'confirm' divert from the
 * default; every other stored value (including future additions) saves.
 */
export function normalizePrivacyAutoBehavior(raw: string): PrivacyAutoBehavior {
  return raw === 'skip' || raw === 'confirm' ? raw : 'save';
}

/**
 * Owns the pre-fetch bypass predicate. Force and whitelist are settled
 * before the fetch, so no gate evaluation is needed to plan the skip —
 * the step calls this instead of a placeholder decideGate.
 */
export function shouldBypassPrivacyFetch(force: boolean, whitelisted: boolean): boolean {
  return force || whitelisted;
}

export interface PrivacyDenialDescription {
  confirmationRequired: boolean;
  includeHeaderValue: boolean;
}

/**
 * Owns the deniedBy -> throw-payload mapping so the step stays I/O-only.
 * 'confirm' is the only denial carrying the header value; 'skip' throws a
 * reason-only error; requireConfirmation throws a confirmation error.
 */
export function describePrivacyDenial(decision: PrivacyDecision): PrivacyDenialDescription {
  if (decision.deniedBy === 'confirm') {
    return { confirmationRequired: true, includeHeaderValue: true };
  }
  if (decision.deniedBy === 'requireConfirmation') {
    return { confirmationRequired: true, includeHeaderValue: false };
  }
  return { confirmationRequired: false, includeHeaderValue: false };
}

// ============================================================================
// Duplicate: same-day (UTC) + URL set 上限
// ============================================================================

export interface DuplicateDecisionInput {
  skipCheck: boolean;
  savedTimestamp: number | undefined;
  now: number;
  urlMapSize: number;
  maxSize: number;
}

export function isSameUtcDay(a: number, b: number): boolean {
  const da = new Date(a);
  const db = new Date(b);
  return (
    da.getUTCFullYear() === db.getUTCFullYear() &&
    da.getUTCMonth() === db.getUTCMonth() &&
    da.getUTCDate() === db.getUTCDate()
  );
}

export function decideDuplicate(input: DuplicateDecisionInput): GateVerdict {
  if (!input.skipCheck && input.savedTimestamp !== undefined && isSameUtcDay(input.savedTimestamp, input.now)) {
    return { allow: false, error: 'same_day' };
  }
  if (input.urlMapSize >= input.maxSize) {
    return { allow: false, error: 'URL_SET_LIMIT_EXCEEDED' };
  }
  return { allow: true };
}

// ============================================================================
// Gate table: each row is { name, decide }. Adding a gate is one row here;
// decideGate / evaluateGates / step adapters follow without further edits.
// ============================================================================

export interface DomainFilterGateInput {
  isAllowed: boolean;
  force: boolean;
}

export interface PermissionGateInput {
  permitted: boolean;
  domain: string | null;
}

export interface TrustGateInput {
  canProceed: boolean;
  force: boolean;
}

export interface RecordingGateInputs {
  domainFilter: DomainFilterGateInput;
  permission: PermissionGateInput;
  trust: TrustGateInput;
  privacyHeaders: PrivacyDecisionInput;
  duplicate: DuplicateDecisionInput;
}

export type RecordingGateRow = {
  [N in RecordingGate]: {
    name: N;
    decide: (input: RecordingGateInputs[N]) => GateVerdict;
  };
}[RecordingGate];

export const RECORDING_GATE_TABLE: readonly RecordingGateRow[] = [
  {
    name: 'domainFilter',
    decide: (input: DomainFilterGateInput): GateVerdict =>
      decideDomainFilter(input.isAllowed, input.force),
  },
  {
    name: 'permission',
    decide: (input: PermissionGateInput): GateVerdict =>
      decidePermission(input.permitted, input.domain),
  },
  {
    name: 'trust',
    decide: (input: TrustGateInput): GateVerdict =>
      decideTrust(input.canProceed, input.force),
  },
  {
    name: 'privacyHeaders',
    decide: (input: PrivacyDecisionInput): GateVerdict => decidePrivacy(input),
  },
  {
    name: 'duplicate',
    decide: (input: DuplicateDecisionInput): GateVerdict => decideDuplicate(input),
  },
];

export function decideGate(name: 'domainFilter', input: DomainFilterGateInput): GateVerdict;
export function decideGate(name: 'permission', input: PermissionGateInput): GateVerdict;
export function decideGate(name: 'trust', input: TrustGateInput): GateVerdict;
export function decideGate(name: 'privacyHeaders', input: PrivacyDecisionInput): PrivacyDecision;
export function decideGate(name: RecordingGate, input: RecordingGateInputs[RecordingGate]): GateVerdict;
export function decideGate(name: RecordingGate, input: RecordingGateInputs[RecordingGate]): GateVerdict {
  const row = RECORDING_GATE_TABLE.find((candidate) => candidate.name === name);
  if (!row) throw new Error(`Unknown recording gate: ${name}`);
  return (row.decide as (entry: RecordingGateInputs[RecordingGate]) => GateVerdict)(input);
}

export interface GateEvaluation {
  /** First-denying gate in table order; null when every gate allows. */
  gate: RecordingGate | null;
  verdict: GateVerdict;
}

/**
 * FATAL short-circuit over pure inputs: the first-denying gate wins the
 * display, matching the service worker pipeline's stop-on-first-rejection.
 */
export function evaluateGates(inputs: RecordingGateInputs): GateEvaluation {
  for (const row of RECORDING_GATE_TABLE) {
    const verdict = decideGate(row.name, inputs[row.name] as never);
    if (!verdict.allow) return { gate: row.name, verdict };
  }
  return { gate: null, verdict: { allow: true } };
}

// ============================================================================
// Scheme pre-check for the recording decision: used by isRecordableTab (the
// popup guard) and by the background recording pipeline. This sits outside
// the ordered table on purpose: it is a URL-shape guard with no settings
// input, so folding it into the precedence would renumber the display order.
// ============================================================================

export function isHttpRecordableUrl(url: string | null | undefined): boolean {
  return !!url && url.startsWith('http');
}

export interface RecordableTabLike {
  readonly url?: string | undefined;
}

export function isRecordableTab(tab: RecordableTabLike | null | undefined): boolean {
  return !!tab?.url && isHttpRecordableUrl(tab.url);
}
