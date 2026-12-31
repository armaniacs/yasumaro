/**
 * confirmTokenManager.ts
 * Per-action single-use short-TTL (60s) confirm token.
 * Stored only in chrome.storage.session, validated on verify with TTL and single-use consumption.
 */

import { Mutex } from '../utils/Mutex.js';
import { logWarn } from '../utils/logger/api.js';
import { ErrorCode } from '../utils/logger/types.js';
import { getSessionStoragePort } from '../utils/storage/sessionStoragePort.js';
import { errorMessage } from '../utils/errorUtils.js';
import { generateId, hasSecureRandom } from '../utils/generateId.js';

// Pure SHA-256 helper lives in Layer 0 so the neutral messaging layer can reach
// it without a messaging -> background edge. Re-exported here for existing
// callers/tests that import it from this module.
export { computeScopeHash } from '../utils/scopeHash.js';

export const CONFIRM_TOKENS_SESSION_KEY = 'dashboardSqliteConfirmTokens';
export const CONFIRM_TOKEN_TTL_MS = 60_000;

/**
 * Hard cap on live (unexpired) tokens so create-spam cannot grow the session
 * map unbounded (pruneExpired alone only runs on create/verify traffic).
 * When full, the oldest-expiring entry is evicted: every entry has a 60s TTL,
 * so eviction only discards a token the user was about to have to re-issue.
 */
export const MAX_CONFIRM_TOKENS = 100;

// Serialises the load -> mutate -> save of the token map so a concurrent
// create/verify pair cannot lose an entry to a last-write-wins overwrite
// (VULN-039). All map mutations run through withTokenMap.
const tokenMapMutex = new Mutex();

async function withTokenMap<T>(fn: (map: TokenMap) => T | Promise<T>): Promise<T> {
  await tokenMapMutex.acquire();
  try {
    const map = await loadMap();
    const result = await fn(map);
    return result;
  } finally {
    tokenMapMutex.release();
  }
}

export interface ConfirmTokenRecord {
  token: string;
  action: string;
  id?: number;
  /**
   * Optional binding to the destructive parameters (archive cutoff / staging
   * name). When present, verify compares it strictly — a token issued for one
   * cutoff/staging cannot be replayed against another.
   */
  scopeHash?: string;
  expiresAt: number;
}

type TokenMap = Record<string, ConfirmTokenRecord>;

/**
 * Fail-closed token generation: this token is the sole authorization gate
 * for destructive operations (delete/clear_all/restore_commit), so issuance
 * fails outright when no cryptographically secure RNG is available.
 * No Math.random-based predictable fallback is kept. The randomUUID/hex
 * branches are shared with utils/generateId; hasSecureRandom() gates the
 * fail-closed branch so a missing RNG throws instead of degrading.
 */
function generateToken(): string {
  if (!hasSecureRandom()) {
    throw new Error('Secure random number generator is unavailable; refusing to issue confirm token');
  }
  return generateId();
}

async function loadMap(): Promise<TokenMap> {
  try {
    const stored = await getSessionStoragePort().get(CONFIRM_TOKENS_SESSION_KEY) as Record<string, TokenMap | undefined>;
    return (stored[CONFIRM_TOKENS_SESSION_KEY] as TokenMap) ?? {};
  } catch (e) {
    // PBI 2026-09-18-06: a load failure used to be invisible (empty catch).
    // The empty-map fallback stays (fail-open read keeps verify fail-closed),
    // but the failure is now observable. writeStructuredLog never rejects,
    // so awaiting here cannot change the token flow.
    await logWarn('Confirm token map load failed', { error: errorMessage(e) }, ErrorCode.STORAGE_READ_FAILURE, 'confirmTokenManager');
    return {};
  }
}

async function saveMap(map: TokenMap): Promise<void> {
  await getSessionStoragePort().set({ [CONFIRM_TOKENS_SESSION_KEY]: map });
}

/**
 * Visibility for token-map persistence failures (PBI 2026-09-18-06).
 * The caller's fallback behavior is unchanged — the failure is now
 * observable instead of swallowed. writeStructuredLog never rejects,
 * so awaiting here cannot change the token flow.
 */
async function logTokenPersistFailure(stage: string, error: unknown): Promise<void> {
  await logWarn(`Confirm token map ${stage} failed`, { error: errorMessage(error) }, ErrorCode.STORAGE_WRITE_FAILURE, 'confirmTokenManager');
}

function isExpired(rec: ConfirmTokenRecord): boolean {
  return Date.now() > rec.expiresAt;
}

function pruneExpired(map: TokenMap): boolean {
  let pruned = false;
  for (const [k, v] of Object.entries(map)) {
    if (isExpired(v)) {
      delete map[k];
      pruned = true;
    }
  }
  return pruned;
}

/**
 * Create a single-use token bound to action (+ optional id, + optional
 * scopeHash over destructive parameters) with 60s TTL.
 * Stored only in chrome.storage.session.
 */
export async function createConfirmToken(
  action: string,
  id?: number,
  scopeHash?: string,
): Promise<string> {
  const token = generateToken();
  const expiresAt = Date.now() + CONFIRM_TOKEN_TTL_MS;
  const record: ConfirmTokenRecord = {
    token,
    action,
    expiresAt,
    ...(id !== undefined ? { id } : {}),
    ...(scopeHash !== undefined ? { scopeHash } : {}),
  };
  return withTokenMap(async (map) => {
    pruneExpired(map);
    const live = Object.keys(map);
    if (live.length >= MAX_CONFIRM_TOKENS) {
      // Evict the oldest-expiring entry first (all entries die within 60s).
      live.sort((a, b) => (map[a]?.expiresAt ?? 0) - (map[b]?.expiresAt ?? 0));
      delete map[live[0]!];
    }
    map[token] = record;
    await saveMap(map);
    return token;
  });
}

/**
 * Verify token for given action/id/scopeHash, enforce TTL and single-use
 * (consumes on success). Returns true only if token exists, not expired,
 * action/id/scopeHash match, and not already consumed. The scopeHash compare
 * is fail-closed: a record bound to a scope cannot be verified without it.
 */
export async function verifyConfirmToken(
  token: string,
  action: string,
  id?: number,
  scopeHash?: string,
): Promise<boolean> {
  if (!token || typeof token !== 'string') return false;
  return withTokenMap(async (map) => {
    const rec = map[token];
    if (!rec) return false;
    if (isExpired(rec)) {
      delete map[token];
      try { await saveMap(map); } catch (e) { await logTokenPersistFailure('save after expiry-prune', e); }
      return false;
    }
    if (rec.action !== action) return false;
    if (rec.scopeHash !== scopeHash) return false;
    const recId = rec.id;
    const wantId = id;
    if (recId !== wantId) {
      // Strict compare: both undefined -> equal, otherwise must match
      if (!(recId === undefined && wantId === undefined) && recId !== wantId) return false;
    }
    // Single-use: consume
    delete map[token];
    // Residual window (accepted): if this save fails, the persisted map still
    // holds the token until TTL expiry, so a SW restart within the 60s TTL
    // could allow one replay. Fail-closed (deny on save error) would instead
    // brick the legitimate in-flight action on a transient session failure;
    // the failure stays visible via logTokenPersistFailure and the 60s TTL
    // bounds the replay window.
    try { await saveMap(map); } catch (e) { await logTokenPersistFailure('save after consume', e); }
    return true;
  });
}

/** Test helpers */
export async function __resetConfirmTokensForTesting(): Promise<void> {
  try { await getSessionStoragePort().remove(CONFIRM_TOKENS_SESSION_KEY); } catch (e) { await logTokenPersistFailure('reset', e); }
}
export function __resetConfirmTokenForTesting(): void {
  // Synchronous wrapper for legacy tests that expect sync reset; fire-and-forget
  void __resetConfirmTokensForTesting();
}
