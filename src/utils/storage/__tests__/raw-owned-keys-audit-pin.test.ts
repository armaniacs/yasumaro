/**
 * raw-owned-keys-audit-pin.test.ts
 *
 * Raw-owned storage-key audit pin (PBI 2026-10-31-05).
 *
 * `migrateToSingleSettingsObject()` folds raw top-level keys into the
 * `settings` blob and then deletes them (DESIGN_SPECIFICATIONS.md §5.1.1), so
 * a key whose owning module reads or writes it directly through
 * `chrome.storage.local` loses the only copy that owner can see the moment the
 * migration runs. §5.1.1 keeps the explicit `TOP_LEVEL_ONLY_KEYS` allowlist in
 * `settingsMigration.ts` for exactly that reason, and the audit that keeps the
 * allowlist complete used to be open work: nothing failed when a raw-owned key
 * was added to `StorageKeys` without being classified, and the leak surfaced
 * only as deleted user state on the next migration.
 *
 * This suite pins the audit shut. Nothing here can make a misclassification
 * illegal, so it does the things that are actually checkable:
 *
 *   1. every non-test .ts source under `src/` and `entrypoints/` is scanned
 *      for direct `chrome.storage.local` read/write call sites — including
 *      optional-chain, receiver-alias and call-return receiver forms
 *      (`chrome?.storage?.local?.get`, `g.storage.local.get`,
 *      `this.storage.local.set`, `this.getChromeApi()?.storage?.local?.get`) —
 *      so a broken collector cannot pass silently, and
 *   2. every `StorageKeys` value resolved at such a call site must be on the
 *      `TOP_LEVEL_ONLY_KEYS` allowlist parsed straight out of the
 *      `settingsMigration.ts` source — a raw-owned key added to `StorageKeys`
 *      without a classification fails the pin, and
 *   3. the audit table below (the executable form of the §5.1.1 contract
 *      table) and the implementation allowlist must match set-for-set, so
 *      neither side can drift, and
 *   4. direct call sites whose key is a parameter (queue adapters, session
 *      stores, injected stores) must be declared here with the member keys
 *      their callers trace to, and
 *   5. the detector still recognizes every syntax form it exists to catch,
 *      while leaving comment mentions of `chrome.storage.local` unflagged, and
 *   6. a file that binds a storage area object itself to an identifier
 *      (`const local = chrome.storage.local`) fails the pin: the bare
 *      `local.get(...)` calls after such a binding spell no `.storage.local`
 *      chain for the scanner to match, so raw access through the alias would
 *      otherwise surface nowhere (PBI 2026-12-05-02).
 *
 * Classification is by **direct access**, never by name pattern: substring
 * tests such as `key.includes('_version')` misclassify settings whose name
 * merely ends in `_version` (`gemini_api_version`, a dashboard-editable value)
 * and say nothing about the CAS records they were meant to exclude. The
 * declared probe reads below are the one exception the audit records
 * explicitly: `privacy_mode` / `pii_confirmation_ui` are read raw only by the
 * one-time legacy-consent evidence probe, and `cleansing_offscreen_enabled` is
 * read raw by the actual offscreen-delegation gate in
 * `content/cleansingOffscreenDelegate.ts` — all three are owned by the
 * settings blob, so they keep migrating.
 */

import { describe, it, expect } from 'vitest';
import { readdirSync, readFileSync, statSync, existsSync, type Stats } from 'node:fs';
import { join, extname, sep } from 'node:path';
import { resolveRepoRoot } from '../../../../testDir/repoRoot.js';
import { StorageKeys } from '../types.js';
import { STORAGE_KEY_VALUES } from '../settingsBackup.js';
import { isMigratableStorageKey, migrateToSingleSettingsObject } from '../settingsMigration.js';
import { InMemoryStoragePort } from '../storagePort.js';

/* ------------------------------------------------- the audit table (§5.1.1) */

/**
 * Every `StorageKeys` member whose owning module reads or writes it directly
 * through `chrome.storage.local` — the executable form of the §5.1.1 contract
 * table. Keyed by the `StorageKeys` identifier so a renamed or removed member
 * fails the pin instead of silently dropping out of the audit.
 */
const RAW_OWNED_KEYS = {
    // Keyring: re-encrypting or relocating these strands the ciphertext.
    ENCRYPTION_SALT: 'keyring in storage/encryptionSession.ts — written on anonymous-key setup, read by kdfNegotiator.ts',
    ENCRYPTION_SECRET: 'keyring in storage/encryptionSession.ts — wrapped envelope written/read on key derive',
    HMAC_SECRET: 'keyring in storage/encryptionSession.ts — HMAC envelope written/read on export-key derive',
    MASTER_PASSWORD_SALT: 'keyring in storage/encryptionSession.ts — written on master-password setup, read by the three verify paths',
    MASTER_PASSWORD_HASH: 'keyring in storage/encryptionSession.ts — written on master-password setup/rehash',
    // KEK-transition anchors (persisted via StoragePort, read back on restart).
    MASTER_PASSWORD_PENDING_SALT: 'KEK-transition anchor in storage/encryptionSession.ts (port-mediated persistence)',
    MASTER_PASSWORD_PENDING_HASH: 'KEK-transition anchor in storage/encryptionSession.ts (port-mediated persistence)',
    // Version-managed consent state read straight from top-level storage.
    PRIVACY_CONSENT_VERSION: 'storage/privacyConsent.ts — recordPolicyVersionAcknowledgment writes, the prompt gate reads',
    TRANCO_VERSION: 'trustDb/trancoConsentManager.ts — version-managed Tranco state (allowlisted per §5.1.1)',
    PRIVACY_CONSENT: 'storage/privacyConsent.ts — signed consent record; every reader reads it straight from top-level storage',
    PRIVACY_CONSENT_DENIED_COUNT: 'storage/privacyConsent.ts — denial counter read/written straight from top-level storage',
    PRIVACY_CONSENT_LAST_DENIAL_TIME: 'storage/privacyConsent.ts — last-denial timestamp read/written straight from top-level storage',
    // RecordingTriggerManager reads these keys directly from top-level storage.
    RECORDING_TRIGGERS: 'background/recording/recordingTriggerManager.ts — readTopLevelOrBlob reads it straight from top-level storage',
    SNAPSHOT_INTERVAL_MINUTES: 'background/recording/recordingTriggerManager.ts — readTopLevelOrBlob reads it straight from top-level storage',
    // Trust database owned by TrustDbKernel with its own optimistic lock.
    TRUST_DB: 'trustDb/TrustDbKernel.ts — persists with its own withOptimisticLock on the raw key',
    // AI usage counters: checkRateLimit and recordUsage read/write them directly.
    AI_USAGE_MONTH: 'utils/aiUsageTracker.ts — checkRateLimit/recordUsage read/write straight from top-level storage',
    AI_USAGE_TOKENS_SENT: 'utils/aiUsageTracker.ts — recordUsage writes straight from top-level storage',
    AI_USAGE_TOKENS_RECEIVED: 'utils/aiUsageTracker.ts — recordUsage writes straight from top-level storage',
    AI_USAGE_REQUEST_COUNT: 'utils/aiUsageTracker.ts — recordUsage writes straight from top-level storage',
    AI_RATE_LIMIT_WINDOW_START: 'utils/aiUsageTracker.ts — checkRateLimit reads/writes straight from top-level storage',
    AI_RATE_LIMIT_COUNT: 'utils/aiUsageTracker.ts — checkRateLimit reads/writes straight from top-level storage',
    // SQLite engine migration state, each owned by the module that moves it.
    YASUMARO_MIGRATION_STATUS: 'background/migration/migrationState.ts — read/written/removed straight from top-level storage',
    YASUMARO_MIGRATION_PROGRESS: 'background/migration/migrationState.ts — read/written/removed straight from top-level storage',
    YASUMARO_MIGRATION_RETRY_COUNT: 'background/migration/migrationState.ts — read/written/removed straight from top-level storage',
    OPFS_FALLBACK_MODE: 'offscreen/sqliteEngineHost.ts, sqliteEngineContext/fallbackMigration.ts and background/migration/opfsRecovery.ts — set/removed straight from top-level storage',
    OPFS_MIGRATION_V2_DONE: 'offscreen/opfsWorker/migrationV2.ts, sqliteEngineContext/migrationBackup.ts and offscreen/sqliteStatus.ts — set/read straight from top-level storage',
    OPFS_MIGRATION_V2_LAST_ATTEMPTED_AT: 'offscreen/opfsWorker/migrationV2.ts and offscreen/sqliteStatus.ts — set/read straight from top-level storage',
    OPFS_MIGRATION_V2_COMPLETED_AT: 'offscreen/opfsWorker/migrationV2.ts and offscreen/sqliteStatus.ts — set/read straight from top-level storage',
    OPFS_MIGRATION_V2_RECORD_COUNT: 'offscreen/opfsWorker/migrationV2.ts and offscreen/sqliteStatus.ts — set/read straight from top-level storage',
    IDB_MIGRATION_V2_DONE: 'offscreen/sqliteEngineContext/migrationBackup.ts — set/read straight from top-level storage',
    IDB_MIGRATION_BACKUP: 'offscreen/sqliteEngineContext/migrationBackup.ts — JSON snapshot written/removed straight from top-level storage',
    // Permission-ladder opt-in read straight from top-level storage.
    ALLOW_ALL_URLS_OPT_IN: 'popup/contentFetchGateway.ts — the reader reads it straight from top-level storage',
    // Last capture outcome written by the content script, read by the dashboard.
    LAST_CAPTURE_OUTCOME: 'utils/captureOutcome.ts — written/read straight from top-level storage (PBI 2026-10-22-06)',
    // PBI 2026-10-31-05: gaps the audit found — raw-owned but unclassified.
    MASTER_PASSWORD_ENABLED: 'storage/encryptionSession.ts writes it on master-password setup; authGuard.ts, settingsMigration.ts and privacyConsent.ts read it straight from top-level storage (SettingsRepository.ts and SessionAlarmService.ts read the same top-level key through the Port seam) — folding it strands the master-KEK ciphertext and opens a locked session',
    MASTER_PASSWORD_KDF_ITERATIONS: 'storage/encryptionSession.ts — KDF iteration record written/read straight from top-level storage',
    IS_LOCKED: 'storage/encryptionSession.ts writes it on lock/unlock; authGuard.ts reads it straight from top-level storage — folding it reports an unlocked session for a locked one',
    CONTENT_STORAGE_ENABLED: 'storage/privacyConsent.ts — acceptConsent writes it, the record-flow gate reads it straight from top-level storage',
    NAV_TRAIL_CONSENT: 'storage/navTrailConsent.ts — device-local opt-in read/written straight from top-level storage (absent from DEFAULT_SETTINGS by design)',
    DOMAIN_FILTER_CACHE: 'storage/domainFilterCache.ts writes the content-script mirror; the content script reads it straight from top-level storage',
    DOMAIN_FILTER_CACHE_TIMESTAMP: 'storage/domainFilterCache.ts — cache timestamp written straight from top-level storage for the content script',
    DOMAIN_FILTER_MODE: 'storage/domainFilterCache.ts — mode mirror written straight from top-level storage for the content script',
    ALLOWED_URLS: 'background/allowedUrlsSync.ts — derived allowlist written straight from top-level storage on every settings write and at startup',
    ALLOWED_URLS_HASH: 'background/allowedUrlsSync.ts — change-detection key written straight from top-level storage',
    HISTORY_SORT_PREFERENCE: 'dashboard/panels/asyncData/sqliteHistoryModel.ts — panel sort preference read/written straight from top-level storage',
    CLEANSING_FEEDBACK_QUEUE: 'utils/aiSummaryCleaner/feedbackQueue.ts — queue read straight from top-level storage; the lock persists at the same key',
    RECORDING_PAUSED_UNTIL: 'background/recording/recordingPause.ts — pause deadline read/written/removed straight from top-level storage',
    // Domain policy: content/domainPolicyPort.ts reads these through StoragePort, blob first with a top-level fallback.
    DOMAIN_SUBDOMAIN_MATCHING: 'content/domainPolicyPort.ts — port read, blob first then top-level fallback (blobTierRead.ts)',
    DOMAIN_BLACKLIST: 'content/domainPolicyPort.ts — port read, blob first then top-level fallback (blobTierRead.ts)',
    SIMPLE_FORMAT_ENABLED: 'content/domainPolicyPort.ts — port read, blob first then top-level fallback (blobTierRead.ts)',
    UBLOCK_FORMAT_ENABLED: 'content/domainPolicyPort.ts — port read, blob first then top-level fallback (blobTierRead.ts)',
} satisfies Record<string, string>;

/**
 * Raw readers (direct chrome.storage.local or StoragePort `.get`) of keys the
 * settings writers persist in the `settings` blob. Each must resolve through
 * `readBlobFirst` (blob first, top-level fallback), so a fold can never make
 * the reader see a stale or missing copy. A reader not declared here fails the
 * pin: that is how an undeclared port read is surfaced instead of silently
 * returning defaults after the fold.
 */
const BLOB_TIER_READERS: ReadonlyArray<{ file: string; keys: readonly string[] }> = [
    {
        file: 'src/content/domainPolicyPort.ts',
        keys: [
            StorageKeys.DOMAIN_SUBDOMAIN_MATCHING,
            StorageKeys.DOMAIN_BLACKLIST,
            StorageKeys.SIMPLE_FORMAT_ENABLED,
            StorageKeys.UBLOCK_FORMAT_ENABLED,
        ],
    },
    {
        file: 'src/content/cleansingOffscreenDelegate.ts',
        keys: [StorageKeys.CLEANSING_OFFSCREEN_ENABLED],
    },
];

/** Keys whose raw reads must be declared in BLOB_TIER_READERS. */
const BLOB_TIER_WATCHED_KEYS: ReadonlySet<string> = new Set<string>(BLOB_TIER_READERS.flatMap((r) => r.keys));

/** `.get(` on a storage-like receiver: chrome.storage.local, a StoragePort or a *Storage / *Port field. */
const STORAGE_READ_CALL_RE = /(?:\b(?:local|storage|port)|[\w$]*(?:Storage|Port))\??\.get\s*\(/g;

/** @returns watched StorageKeys values referenced in the arguments of every storage-like `.get(` call. */
function scanBlobTierReadsInSource(source: string): Set<string> {
    const clean = stripComments(source);
    const found = new Set<string>();
    STORAGE_READ_CALL_RE.lastIndex = 0;
    let m: RegExpExecArray | null;
    while ((m = STORAGE_READ_CALL_RE.exec(clean)) !== null) {
        let depth = 1;
        let i = m.index + m[0].length;
        const start = i;
        for (; i < clean.length && depth > 0; i++) {
            if (clean[i] === '(') depth++;
            else if (clean[i] === ')') depth--;
        }
        for (const ref of clean.slice(start, i).matchAll(/StorageKeys\.([A-Z0-9_]+)/g)) {
            const value = ref[1] === undefined ? undefined : StorageKeys[ref[1] as keyof typeof StorageKeys];
            if (value !== undefined && BLOB_TIER_WATCHED_KEYS.has(value)) found.add(value);
        }
    }
    return found;
}

/** The pin's blob-tier invariant: every watched read site is declared, and every declared site reads blob first. */
function assertBlobTierReadsDeclared(
    sites: ReadonlyMap<string, ReadonlySet<string>>,
    declared: ReadonlyArray<{ file: string; keys: readonly string[] }>,
): void {
    const problems: string[] = [];
    for (const [file, keys] of sites) {
        const entry = declared.find((d) => d.file === file);
        for (const key of keys) {
            if (!entry?.keys.includes(key)) problems.push(`${file} reads ${key} without a BLOB_TIER_READERS declaration`);
        }
    }
    for (const d of declared) {
        for (const key of d.keys) {
            if (!sites.get(d.file)?.has(key)) problems.push(`${d.file} declares ${key} but no longer reads it`);
        }
    }
    if (problems.length > 0) throw new Error(`blob-tier reader audit failed: ${problems.join('; ')}`);
}

/**
 * Keys read raw but owned by the settings blob, so folding them is by design.
 * Each reason states the measured behavior of the raw read, not the intended
 * one; a new entry must record what the read actually drives.
 */
const DECLARED_MIGRATABLE_RAW_READS = [
    {
        key: StorageKeys.PRIVACY_MODE,
        reason: 'read raw only by the one-time legacy-consent evidence probe (migrateLegacyPrivacyConsent); the owner is the settings blob the dashboard edits, so folding is by design',
    },
    {
        key: StorageKeys.PII_CONFIRMATION_UI,
        reason: 'same one-time evidence probe; a dashboard-editable user setting whose owner is the settings blob',
    },
    {
        key: StorageKeys.CLEANSING_OFFSCREEN_ENABLED,
        reason: 'read raw as the actual gate decision (isCleansingOffscreenEnabled in content/cleansingOffscreenDelegate.ts: the top-level read picks offscreen delegation vs the sync fallback, cached once and invalidated by storage.onChanged on the same top-level key); the owner is the settings blob (DEFAULT_SETTINGS) and the tree has no top-level writer, so folding is by design — the gate reads blob first with a top-level fallback (blobTierRead.ts), so a fold keeps the flag visible and a blob write re-reads it',
    },
] as const;

/**
 * Direct call sites whose first argument is a parameter (a function argument,
 * a cross-file constant, or an object-member constant) the scanner cannot
 * resolve statically. Each declares the member keys its callers trace to; a
 * new parameterized helper must be declared here or the pin fails. Each
 * reason must also state why the static resolver cannot follow the key —
 * that statement is what a later file split restores the entry from
 * (PBI 2026-11-28-04 did exactly that), so the reason check below fails an
 * entry whose reason omits it.
 */
const KEY_PARAMETERIZED_HELPERS = [
    {
        file: 'src/utils/storage/storagePort.ts',
        reason: 'the StoragePort implementation itself — forwards caller-provided keys; the settings blob path writes the settings key',
        tracedMembers: [] as string[],
    },
    {
        file: 'src/background/queue/queueStorageAdapter.ts',
        reason: 'QueueStorageAdapter load/save take a key parameter the static resolver cannot follow — the PersistentRetryQueue storage keys offline_network_queue and pending_chrome_storage_writes (module-owned, not StorageKeys values)',
        tracedMembers: [],
    },
    {
        file: 'src/background/scheduling/sessionStore.ts',
        reason: 'session/local migration for sw:* session keys — the call sites take a key parameter the static resolver cannot follow (not StorageKeys values)',
        tracedMembers: [],
    },
    {
        file: 'src/utils/storage/webhookExportHistory.ts',
        reason: 'the injected store takes a key parameter — webhook_export_history_v1 (module-owned, not a StorageKeys value); moved here from src/background/webhookExport/ (PBI 2026-12-05-03)',
        tracedMembers: [],
    },
    {
        file: 'src/utils/storage/webhookExportSettings.ts',
        reason: 'the injected store takes a key parameter — webhook_export_settings_v1 (module-owned, not a StorageKeys value); moved here from src/background/webhookExport/ (PBI 2026-12-05-03)',
        tracedMembers: [],
    },
    {
        file: 'src/background/localMarkdownExportCore.ts',
        reason: 'removes the local_md_export_* retention keys — keys enumerated at runtime, which the static resolver cannot follow (module-owned, not StorageKeys values)',
        tracedMembers: [],
    },
    {
        file: 'src/background/scheduling/dailyPurgeHandler.ts',
        reason: 'removes expired local_md_export_* keys computed at runtime, which the static resolver cannot follow (module-owned, not StorageKeys values)',
        tracedMembers: [],
    },
    {
        file: 'src/background/migration/legacyMigration.ts',
        reason: 'reads/removes the legacy savedUrls family and the MIGRATION_*_KEY constants imported from migrationState.js (cross-file consts)',
        tracedMembers: [
            StorageKeys.YASUMARO_MIGRATION_STATUS,
            StorageKeys.YASUMARO_MIGRATION_PROGRESS,
            StorageKeys.YASUMARO_MIGRATION_RETRY_COUNT,
        ],
    },
    {
        file: 'src/utils/crypto/hmacKeyStore.ts',
        reason: 'getOrCreateWrappedHmacKey takes storageKey/versionKey parameters — module-local HMAC signature envelope constants plus the quarantine suffix (not StorageKeys values)',
        tracedMembers: [],
    },
    {
        file: 'src/utils/aiUsageTracker.ts',
        reason: 'readAiUsageNumber takes a key parameter — the callers pass the AI usage counter members the audit table already lists',
        tracedMembers: [],
    },
    {
        file: 'src/background/recording/recordingTriggerManager.ts',
        reason: 'readTopLevelOrBlob takes a key parameter — the callers pass the auto-save trigger settings',
        tracedMembers: [StorageKeys.RECORDING_TRIGGERS, StorageKeys.SNAPSHOT_INTERVAL_MINUTES],
    },
    {
        file: 'src/content/cleansingOffscreenDelegate.ts',
        reason: 'the flag read wraps its key in withBlobTierKeys(), which the static resolver cannot follow — the key is CLEANSING_OFFSCREEN_ENABLED, declared in BLOB_TIER_READERS',
        tracedMembers: [],
    },
    {
        file: 'src/utils/RateLimitService.ts',
        reason: 'flushPendingWrites/checkRateLimit/resetFailedAttempts call this.storage.local (the injected StoragePort whose default is CHROME_STORAGE_PORT) with the module-local STORAGE_KEYS constants passwordFailedAttempts, firstFailedAttemptTime and lockedUntil (not StorageKeys values)',
        tracedMembers: [],
    },
    {
        file: 'src/utils/storage/anonymousSecretEnvelope.ts',
        reason: 'the HMAC quarantine key is a template of the classified hmac_secret plus the cross-file QUARANTINE_SUFFIX constant (not a StorageKeys value); moved here from the encryptionSession.ts split (PBI 2026-11-28-04)',
        tracedMembers: [],
    },
    {
        file: 'src/utils/storage/masterPasswordLifecycle.ts',
        reason: 'forgot recovery removes the scattered API-key fields via a dynamic API_KEY_FIELD_NAMES.filter(...) list (all members classified in API_KEY_FIELDS); moved here from the encryptionSession.ts split (PBI 2026-11-28-04)',
        tracedMembers: [],
    },
    {
        file: 'src/utils/storage/privacyConsent.ts',
        reason: 'readConsentDenialValue takes a key parameter the callers pass — the shared read helper behind getConsentDeniedCount / getLastConsentDenialTime (PBI 2026-12-03-10); both traced members are top-level-only by allowlist',
        tracedMembers: [
            StorageKeys.PRIVACY_CONSENT_DENIED_COUNT,
            StorageKeys.PRIVACY_CONSENT_LAST_DENIAL_TIME,
        ],
    },
] as const;

/**
 * Phrases an allowlist reason may use to state why the static resolver cannot
 * follow the key: the key arrives at runtime (a parameter from callers, an
 * injected store or port), or is built dynamically (a template, a dynamic
 * list, cross-file or module-local constants). A reason touching none of
 * these fails the pin, so the "why" a file split needs is never missing.
 * Pinned verbatim by a test — extend this set for a new reason shape instead
 * of loosening the check.
 */
const RESOLVER_LIMIT_KEYWORDS = [
    'static resolver',
    'resolver',
    'cannot follow',
    'cannot resolve',
    'statically',
    'unresolvable',
    'caller',
    'injected',
    'dynamic',
    'template',
    'cross-file',
    'module-local',
] as const;

/**
 * @returns one violation per helper entry whose reason is empty or never
 * states why the static resolver cannot follow the key. Violations name the
 * entry so a pin failure points straight at the file to fix.
 */
function findHelperReasonViolations(
    helpers: ReadonlyArray<{ readonly file: string; readonly reason: string }>,
): string[] {
    const problems: string[] = [];
    for (const helper of helpers) {
        const reason = helper.reason.trim();
        if (reason === '') {
            problems.push(
                `${helper.file}: allowlist reason is empty — state why the static resolver cannot follow the key`,
            );
            continue;
        }
        const lowered = reason.toLowerCase();
        if (!RESOLVER_LIMIT_KEYWORDS.some((keyword) => lowered.includes(keyword))) {
            problems.push(
                `${helper.file}: allowlist reason does not state why the static resolver cannot follow the key ` +
                    `(touch on one of: ${RESOLVER_LIMIT_KEYWORDS.join(', ')})`,
            );
        }
    }
    return problems;
}

/* ------------------------------------------------------------------ scanner */

/**
 * Receiver + method of a direct chrome.storage.local read/write call. The
 * receiver may be the chrome global itself, an alias, or an optional/call-return
 * chain (`chrome?.storage?.local?.get`, `g.storage.local.get`,
 * `this.storage.local.set`, `this.getChromeApi()?.storage?.local?.get`), so a
 * call whose `.storage.local` member chain is spelled out still matches even
 * when the receiver is not the chrome global itself. The one receiver form
 * this expression cannot see is a file that binds the area object itself to
 * an identifier (`const local = chrome.storage.local`): the call sites then
 * spell no chain at all, and the storage-area alias audit below flags that
 * binding instead.
 */
const DIRECT_STORAGE_CALL_RE =
    /\b[A-Za-z_$][\w$]*(?:\(\))?\??\.storage\??\.local\??\.(get|set|remove|getBytesInUse|clear)\s*\(/g;

/** Repo root, mapped out of a Stryker sandbox copy when present: source-scanning gates must read the real tree. */
const CWD_ROOT = resolveRepoRoot(process.cwd());
const PRODUCTION_ROOTS = ['src', 'entrypoints'] as const;
const SKIP_DIRS = new Set(['__tests__', 'node_modules', 'dist', '.wxt', 'coverage', '.stryker-tmp']);

/** @returns repo-relative POSIX paths of every non-test .ts source under `dir`. */
function collectProductionFiles(dir: string, acc: string[] = []): string[] {
    let entries: string[];
    try {
        entries = readdirSync(dir);
    } catch {
        return acc;
    }
    for (const entry of entries) {
        const full = join(dir, entry);
        let st: Stats | undefined;
        try {
            st = statSync(full);
        } catch {
            continue; // broken symlink
        }
        if (st.isDirectory()) {
            if (SKIP_DIRS.has(entry)) continue;
            collectProductionFiles(full, acc);
        } else if (
            st.isFile() &&
            extname(entry) === '.ts' &&
            !entry.endsWith('.test.ts') &&
            !entry.endsWith('.d.ts')
        ) {
            // Repo-relative POSIX paths so the declarations below and the
            // reported paths read the same on every platform.
            acc.push(full.split(sep).join('/').replace(`${CWD_ROOT.split(sep).join('/')}/`, ''));
        }
    }
    return acc;
}

/**
 * Replaces comments with spaces (keeping newlines so line numbers stay true)
 * while leaving string-literal contents alone: a `http://` URL inside a string
 * is not a line comment.
 */
function stripComments(text: string): string {
    let out = '';
    let i = 0;
    let inString: string | null = null;
    while (i < text.length) {
        const c = text[i];
        const n = text[i + 1];
        if (inString !== null) {
            out += c;
            if (c === '\\') {
                out += n ?? '';
                i += 2;
                continue;
            }
            if (c === inString) inString = null;
            i++;
            continue;
        }
        if (c === "'" || c === '"' || c === '`') {
            inString = c;
            out += c;
            i++;
            continue;
        }
        if (c === '/' && n === '*') {
            let j = i + 2;
            while (j < text.length && !(text[j] === '*' && text[j + 1] === '/')) {
                out += text[j] === '\n' ? '\n' : ' ';
                j++;
            }
            out += '  ';
            i = j + 2;
            continue;
        }
        if (c === '/' && n === '/') {
            let j = i;
            while (j < text.length && text[j] !== '\n') {
                out += ' ';
                j++;
            }
            i = j;
            continue;
        }
        out += c;
        i++;
    }
    return out;
}

/**
 * Replaces string-literal contents with spaces (keeping the quotes and the
 * newlines so line numbers stay true). Applied after stripComments so a
 * pattern that must only match real code cannot match text that merely
 * describes code inside a string literal.
 */
function blankStringContents(text: string): string {
    let out = '';
    let i = 0;
    let inString: string | null = null;
    while (i < text.length) {
        const c = text[i];
        const n = text[i + 1];
        if (inString !== null) {
            if (c === '\\' && n !== undefined) {
                out += '  '; // blank the escape pair, keep the column count
                i += 2;
                continue;
            }
            if (c === inString) {
                inString = null;
                out += c;
                i++;
                continue;
            }
            out += c === '\n' ? '\n' : ' ';
            i++;
            continue;
        }
        if (c === "'" || c === '"' || c === '`') {
            inString = c;
            out += c;
            i++;
            continue;
        }
        out += c;
        i++;
    }
    return out;
}

/**
 * A storage-area alias binding: an assignment that stores the
 * `chrome.storage.local` area object itself into an identifier or property.
 * After such a binding the bare `alias.get(...)` calls spell no
 * `.storage.local` chain, so DIRECT_STORAGE_CALL_RE cannot match them and a
 * file with only such calls is skipped unscanned — the audit would go blind
 * to exactly the raw access the binding hides.
 */
interface StorageAreaAliasBinding {
    /** The identifier (or property name) the area object is bound to. */
    name: string;
    /** 1-based line the binding statement starts on. */
    line: number;
}

/**
 * Matches an assignment of the area object itself: `const local =
 * chrome.storage.local;`, optional-chained (`chrome?.storage?.local`),
 * type-annotated, or into a property (`cache.area = chrome.storage.local`).
 * A member chain after the area (`chrome.storage.local.get(...)`) is a direct
 * call the scanner already handles, not a binding, so the lookahead rejects
 * anything spelled past `.local` — the same keeps `chrome.storage.sync`
 * (a different area) and `localFoo` (a different property) out.
 */
const STORAGE_AREA_ALIAS_RE =
    /\b(?:const|let|var)?\s*([A-Za-z_$][\w$]*)[ \t]*(?::[^=\n]+)?[ \t]*=[ \t]*chrome\s*\??\.\s*storage\s*\??\.\s*local(?![\w$.?])/g;

/** @returns every storage-area alias binding in the source, in source order. */
function findStorageAreaAliasBindings(source: string): StorageAreaAliasBinding[] {
    // Comments first (a mention in a comment is not a binding), then string
    // contents (a mention in a string literal is not a binding either).
    const clean = blankStringContents(stripComments(source));
    const bindings: StorageAreaAliasBinding[] = [];
    STORAGE_AREA_ALIAS_RE.lastIndex = 0;
    let m: RegExpExecArray | null;
    while ((m = STORAGE_AREA_ALIAS_RE.exec(clean)) !== null) {
        const name = m[1] ?? '?';
        const line = clean.slice(0, m.index).split('\n').length;
        bindings.push({ name, line });
    }
    return bindings;
}

/** @returns the top-level comma-separated parts of `s`. */
function splitTopLevel(s: string): string[] {
    const parts: string[] = [];
    let depth = 0;
    let inString: string | null = null;
    let cur = '';
    for (let i = 0; i < s.length; i++) {
        const c = s[i]!; // loop condition guarantees the index is in range
        if (inString !== null) {
            if (c === '\\') {
                cur += c + (s[i + 1] ?? '');
                i++;
                continue;
            }
            if (c === inString) inString = null;
            cur += c;
            continue;
        }
        if (c === "'" || c === '"' || c === '`') {
            inString = c;
            cur += c;
            continue;
        }
        if ('([{'.includes(c)) depth++;
        if (')]}'.includes(c)) depth--;
        if (c === ',' && depth === 0) {
            parts.push(cur);
            cur = '';
            continue;
        }
        cur += c;
    }
    if (cur.trim()) parts.push(cur);
    return parts;
}

/** @returns the key expressions of a `{ ... }` literal passed to set(). */
function objectKeyExpressions(expr: string): string[] {
    const inner = expr.slice(expr.indexOf('{') + 1, expr.lastIndexOf('}'));
    const keys: string[] = [];
    for (const part of splitTopLevel(inner)) {
        const t = part.trim();
        const computed = /^\[(.+)\]\s*:/.exec(t);
        if (computed?.[1] !== undefined) {
            keys.push(computed[1]);
            continue;
        }
        const named = /^([A-Za-z0-9_$'"]+)\s*:/.exec(t);
        if (named?.[1] !== undefined) {
            const raw = named[1];
            keys.push(/^(['"]).*\1$/.test(raw) ? raw.slice(1, -1) : raw);
            continue;
        }
        const spread = /^\.\.\.([A-Za-z0-9_]+)/.exec(t);
        if (spread?.[1] !== undefined) keys.push(`SPREAD:${spread[1]}`);
    }
    return keys;
}

/** @returns `ident -> initializer expression` for every `const` in `text`. */
function constBindings(text: string): Map<string, string> {
    const map = new Map<string, string>();
    const re = /(?:^|\n)([ \t]*(?:export[ \t]+)?const[ \t]+([A-Za-z0-9_]+)(?:[ \t]*:[^=\n]*)?[ \t]*=[ \t]*)/g;
    let m: RegExpExecArray | null;
    while ((m = re.exec(text)) !== null) {
        const header = m[1] ?? '';
        let i = m.index + header.length;
        while (text[i] === ' ') i++;
        let expr = '';
        let depth = 0;
        let inString: string | null = null;
        let done = false;
        for (; i < text.length && !done; i++) {
            const c = text[i]!; // loop condition guarantees the index is in range
            if (inString !== null) {
                if (c === '\\') {
                    expr += c + (text[i + 1] ?? '');
                    i++;
                    continue;
                }
                if (c === inString) inString = null;
                expr += c;
                continue;
            }
            if (c === "'" || c === '"' || c === '`') {
                inString = c;
                expr += c;
                continue;
            }
            if ('([{'.includes(c)) depth++;
            if (')]}'.includes(c)) {
                depth--;
                expr += c;
                if (depth === 0) done = true;
                continue;
            }
            if ((c === ';' || c === '\n') && depth === 0) {
                done = true;
                continue;
            }
            expr += c;
        }
        const ident = m[2];
        if (ident !== undefined) map.set(ident, expr.trim());
    }
    return map;
}

/**
 * Resolves one key expression to storage-key strings. Static forms resolve
 * (string literal, `StorageKeys.X`, same-file `const`, array/object/template
 * of those); anything else is recorded as unresolvable so the pin can demand
 * a declaration for it.
 */
function resolveKeyExpression(
    expr: string,
    bindings: Map<string, string>,
    out: string[],
    dyn: string[],
    seen: Set<string> = new Set<string>(),
): void {
    const e = expr.trim();
    if (/^(['"])((?:(?!\1).)*)\1$/.test(e)) {
        out.push(e.slice(1, -1));
        return;
    }
    const enumRef = /^StorageKeys\.([A-Z0-9_]+)/.exec(e);
    if (enumRef?.[1] !== undefined) {
        const value = STORAGE_KEY_MAP[enumRef[1]];
        if (value !== undefined) out.push(value);
        else dyn.push(`ENUM?${enumRef[1]}`);
        return;
    }
    if (e === 'null' || e === 'undefined' || e === '') return;
    const spread = /^\.\.\.([A-Za-z0-9_]+)/.exec(e);
    if (spread?.[1] !== undefined) {
        const target = bindings.get(spread[1]);
        if (target !== undefined) resolveKeyExpression(target, bindings, out, dyn, seen);
        else dyn.push(`SPREAD ${spread[1]}`);
        return;
    }
    if (bindings.has(e)) {
        if (seen.has(e)) return;
        seen.add(e);
        resolveKeyExpression(bindings.get(e) ?? '', bindings, out, dyn, seen);
        return;
    }
    if (/^\[/.test(e)) {
        const inner = e.slice(1, e.lastIndexOf(']'));
        for (const part of splitTopLevel(inner)) resolveKeyExpression(part, bindings, out, dyn, seen);
        return;
    }
    if (/^\{/.test(e)) {
        for (const key of objectKeyExpressions(e)) {
            const t = key.trim();
            if (/^SPREAD:/.test(t)) {
                const target = bindings.get(t.slice(7));
                if (target !== undefined) resolveKeyExpression(target, bindings, out, dyn, seen);
                else dyn.push(`OBJSPREAD ${t.slice(7)}`);
            } else {
                resolveKeyExpression(t, bindings, out, dyn, seen);
            }
        }
        return;
    }
    if (/^`/.test(e)) {
        const refs = [...e.matchAll(/\$\{([^}]+)\}/g)].map((x) => (x[1] ?? '').trim());
        const values: string[] = [];
        for (const ref of refs) {
            const literal = /^(['"])((?:(?!\1).)*)\1$/.exec(ref);
            if (literal?.[2] !== undefined) {
                values.push(literal[2]);
                continue;
            }
            const enumPart = /^StorageKeys\.([A-Z0-9_]+)/.exec(ref);
            if (enumPart?.[1] !== undefined && STORAGE_KEY_MAP[enumPart[1]] !== undefined) {
                values.push(STORAGE_KEY_MAP[enumPart[1]] ?? '');
                continue;
            }
            if (bindings.has(ref)) {
                const sub: string[] = [];
                const subDyn: string[] = [];
                resolveKeyExpression(bindings.get(ref) ?? '', bindings, sub, subDyn, new Set<string>([...seen, ref]));
                if (subDyn.length === 0 && sub.length === 1) {
                    values.push(sub[0] ?? '');
                    continue;
                }
            }
            dyn.push(`TEMPLATE ${e.slice(0, 40)}`);
            return;
        }
        if (values.length === refs.length) {
            out.push(values.join(''));
            return;
        }
        dyn.push(`TEMPLATE ${e.slice(0, 40)}`);
        return;
    }
    dyn.push(`DYNAMIC ${e.slice(0, 50)}`);
}

interface RawAccessScan {
    /** Scanned production sources, so a broken collector cannot pass silently. */
    scannedFiles: string[];
    /** `StorageKeys` values resolved at a direct call site -> `file:line(method)` sites. */
    memberHits: Map<string, string[]>;
    /** The resolved member values as one set, for the classification pin. */
    memberKeys: Set<string>;
    /** Keys resolved at a direct call site that are not `StorageKeys` values. */
    nonMemberKeys: Map<string, string[]>;
    /** Direct call sites whose first argument resolves to no storage key. */
    unresolvedSites: string[];
    /** Files that bind a storage area object to an identifier, by file. */
    aliasBindings: Map<string, StorageAreaAliasBinding[]>;
}

function scanRawAccess(): RawAccessScan {
    const scannedFiles = PRODUCTION_ROOTS.flatMap((root) => collectProductionFiles(join(CWD_ROOT, root)));
    const memberHits = new Map<string, string[]>();
    const nonMemberKeys = new Map<string, string[]>();
    const unresolvedSites: string[] = [];
    const aliasBindings = new Map<string, StorageAreaAliasBinding[]>();
    for (const file of scannedFiles) {
        // Absolute read: `file` is repo-relative, and the process cwd is the
        // Stryker sandbox root when running under mutation testing.
        const raw = readFileSync(join(CWD_ROOT, file), 'utf8');
        const clean = stripComments(raw);
        // Alias detection must run on the whole scanned set BEFORE the
        // DIRECT_STORAGE_CALL_RE pre-test below: an alias-only file spells no
        // `.storage.local` chain for that regex and would otherwise be
        // skipped unscanned — the one file most worth flagging.
        const aliases = findStorageAreaAliasBindings(raw);
        if (aliases.length > 0) aliasBindings.set(file, aliases);
        if (!DIRECT_STORAGE_CALL_RE.test(clean)) continue;
        DIRECT_STORAGE_CALL_RE.lastIndex = 0;
        const bindings = constBindings(raw);
        let m: RegExpExecArray | null;
        while ((m = DIRECT_STORAGE_CALL_RE.exec(clean)) !== null) {
            const openIdx = m.index + m[0].length - 1;
            let depth = 1;
            let i = openIdx + 1;
            let arg = '';
            let inString: string | null = null;
            for (; i < clean.length; i++) {
                const c = clean[i];
                if (inString !== null) {
                    if (c === '\\') {
                        arg += c + (clean[i + 1] ?? '');
                        i++;
                        continue;
                    }
                    if (c === inString) inString = null;
                    arg += c;
                    continue;
                }
                if (c === "'" || c === '"' || c === '`') {
                    inString = c;
                    arg += c;
                    continue;
                }
                if (c === '(') depth++;
                if (c === ')') {
                    depth--;
                    if (depth === 0) break;
                }
                arg += c;
            }
            const parts = arg.trim() ? splitTopLevel(arg) : [];
            // chrome.storage.local signatures take the keys as the first
            // argument; later arguments are callbacks, not keys.
            const first = (parts[0] ?? '').trim();
            const out: string[] = [];
            const dyn: string[] = [];
            if (first) resolveKeyExpression(first, bindings, out, dyn);
            const line = clean.slice(0, m.index).split('\n').length;
            const method = m[1] ?? '?';
            for (const key of out) {
                if (MEMBER_VALUES.has(key)) {
                    const sites = memberHits.get(key) ?? [];
                    sites.push(`${file}:${line}(${method})`);
                    memberHits.set(key, sites);
                } else {
                    const sites = nonMemberKeys.get(key) ?? [];
                    sites.push(file);
                    nonMemberKeys.set(key, sites);
                }
            }
            for (const d of dyn) unresolvedSites.push(`${file}:${line} ${method}(${d})`);
        }
    }
    return {
        scannedFiles,
        memberHits,
        memberKeys: new Set<string>(memberHits.keys()),
        nonMemberKeys,
        unresolvedSites,
        aliasBindings,
    };
}

/* ------------------------------------------- enum map + parsed allowlist */

/** The runtime StorageKeys SSOT, keyed by identifier for source resolution. */
const STORAGE_KEY_MAP = StorageKeys as Record<string, string>;
/** Every `StorageKeys` value — the set `isMigratableStorageKey` accepts from. */
const MEMBER_VALUES: ReadonlySet<string> = new Set<string>(Object.values(STORAGE_KEY_MAP));

/** @returns the audit table's keys, failing loudly on a stale entry. */
function rawOwnedMemberKeys(): ReadonlySet<string> {
    const keys = new Set<string>();
    for (const ident of Object.keys(RAW_OWNED_KEYS)) {
        const value = STORAGE_KEY_MAP[ident];
        if (value === undefined) {
            throw new Error(`the audit table references StorageKeys.${ident}, which no longer exists — update the table`);
        }
        keys.add(value);
    }
    return keys;
}

/**
 * Parses the explicit `TOP_LEVEL_ONLY_KEYS` allowlist out of the
 * settingsMigrationState.ts source. The allowlist is not exported, so the pin
 * reads what the code actually classifies — an import could not exist, and
 * parsing keeps the audit honest about the implementation it guards.
 * (Path updated by PBI 2026-12-03-10: the allowlist moved out of the
 * settingsMigration.ts facade into the state module of the split cluster.
 * PBI 2026-12-03-18: the consent unit is now a `...CONSENT_RECORD_KEYS` spread
 * of the same-module SSOT, so the parse resolves spreads one derivation deep
 * instead of silently shrinking to the remaining literal members.)
 */
function parseTopLevelOnlyKeys(): ReadonlySet<string> {
    const raw = readFileSync(join(CWD_ROOT, 'src/utils/storage/settingsMigrationState.ts'), 'utf8');
    // Comments first: a `StorageKeys.X` mention inside a comment would
    // otherwise be parsed as a member of the allowlist.
    const source = stripComments(raw);
    const declStart = source.indexOf('const TOP_LEVEL_ONLY_KEYS');
    if (declStart < 0) {
        throw new Error('TOP_LEVEL_ONLY_KEYS no longer exists in settingsMigrationState.ts — update the pin');
    }
    return collectListMembers(source, declStart, 'TOP_LEVEL_ONLY_KEYS', new Set<string>());
}

/**
 * Members of one allowlist array-literal slice: the `StorageKeys.X` entries it
 * spells out plus every `...IDENT` spread, resolved against a same-module
 * `const IDENT` array (PBI 2026-12-03-18). An unresolvable spread fails
 * loudly: a silently shrunken parse would under-classify raw-owned keys
 * instead of failing the pin.
 */
function collectListMembers(
    source: string,
    declStart: number,
    label: string,
    seen: ReadonlySet<string>,
): ReadonlySet<string> {
    const listStart = source.indexOf('[', declStart);
    let depth = 0;
    let listEnd = -1;
    for (let i = listStart; i < source.length; i++) {
        if (source[i] === '[') depth++;
        else if (source[i] === ']') {
            depth--;
            if (depth === 0) {
                listEnd = i;
                break;
            }
        }
    }
    if (listStart < 0 || listEnd < 0) {
        throw new Error(`${label} is no longer an array literal — update the pin`);
    }
    const literal = source.slice(listStart, listEnd);
    const keys = new Set<string>();
    for (const match of literal.matchAll(/StorageKeys\.([A-Z0-9_]+)/g)) {
        const ident = match[1];
        if (ident === undefined) continue;
        const value = STORAGE_KEY_MAP[ident];
        if (value === undefined) {
            throw new Error(`${label} references StorageKeys.${ident}, which no longer exists — update the pin`);
        }
        keys.add(value);
    }
    for (const match of literal.matchAll(/\.\.\.([A-Z0-9_]+)/g)) {
        const spreadIdent = match[1];
        if (spreadIdent === undefined) continue;
        if (seen.has(spreadIdent)) {
            throw new Error(`${label} spread cycle through ${spreadIdent} — update the pin`);
        }
        const spreadDecl = source.indexOf(`const ${spreadIdent}`);
        if (spreadDecl < 0) {
            throw new Error(
                `${label} spreads ${spreadIdent}, which is no longer declared in settingsMigrationState.ts — update the pin`,
            );
        }
        for (const key of collectListMembers(source, spreadDecl, spreadIdent, new Set([...seen, label]))) {
            keys.add(key);
        }
    }
    if (keys.size === 0) {
        throw new Error(`parsed no members from ${label} — the pin cannot classify anything`);
    }
    return keys;
}

const RAW_OWNED_MEMBER_KEYS = rawOwnedMemberKeys();
const TOP_LEVEL_ONLY_PARSED = parseTopLevelOnlyKeys();
const DECLARED_PROBE_KEYS: ReadonlySet<string> = new Set<string>(DECLARED_MIGRATABLE_RAW_READS.map((d) => d.key));
/** The whole audit scan, computed once for every test below. */
const AUDIT = scanRawAccess();

/**
 * The pin's core invariant: every raw-owned `StorageKeys` member must be
 * classified. Throws naming the leak so the unclassified key can be fixed.
 */
function assertEveryRawOwnedKeyClassified(
    rawMemberKeys: Iterable<string>,
    classified: ReadonlySet<string>,
    label: string,
): void {
    const unclassified = [...rawMemberKeys].filter((key) => !classified.has(key)).sort();
    if (unclassified.length > 0) {
        throw new Error(
            `${label}: raw-owned StorageKeys members read or written directly through chrome.storage.local that are missing from TOP_LEVEL_ONLY_KEYS — migrating them deletes the only copy their owner can see: ${unclassified.join(', ')}`,
        );
    }
}

/**
 * The pin's alias invariant: no production file binds the
 * `chrome.storage.local` area object to an identifier, because raw access
 * through the alias is outside the direct-call scanner's view — it would
 * surface nowhere. Throws naming each file and line so the binding gets
 * spelled out at the call sites (or routed through StoragePort) instead.
 */
function assertNoStorageAreaAliasBindings(
    bindings: ReadonlyMap<string, ReadonlyArray<StorageAreaAliasBinding>>,
): void {
    const problems: string[] = [];
    for (const [file, found] of bindings) {
        for (const { name, line } of found) {
            problems.push(
                `${file}:${line} binds chrome.storage.local to \`${name}\` — bare \`${name}.get/set(...)\` calls ` +
                    `through the alias are outside the direct-call scanner's view, so raw access via \`${name}\` ` +
                    `would go unaudited; spell the chrome.storage.local member chain at each call site`,
            );
        }
    }
    if (problems.length > 0) {
        throw new Error(`storage-area alias audit failed: ${problems.join('; ')}`);
    }
}

/* -------------------------------------------------------------------- tests */

describe('raw-owned storage-key audit pin', () => {
    it('scans the whole production tree so a broken collector cannot pass silently', () => {
        expect(AUDIT.scannedFiles.length).toBeGreaterThan(100);
        // The scan must reach the modules this audit exists to guard.
        for (const required of [
            'src/utils/storage/privacyConsent.ts',
            'src/utils/storage/encryptionSession.ts',
            'src/utils/trustDb/TrustDbKernel.ts',
            'src/utils/aiUsageTracker.ts',
            'src/background/allowedUrlsSync.ts',
        ]) {
            expect(AUDIT.scannedFiles, `the scan must include ${required}`).toContain(required);
        }
    });

    it('resolves the raw-owned keys the pin exists to catch', () => {
        for (const key of [
            StorageKeys.PRIVACY_CONSENT,
            StorageKeys.MASTER_PASSWORD_SALT,
            StorageKeys.ENCRYPTION_SALT,
            StorageKeys.TRUST_DB,
            StorageKeys.AI_USAGE_MONTH,
            StorageKeys.ALLOW_ALL_URLS_OPT_IN,
            StorageKeys.YASUMARO_MIGRATION_STATUS,
        ]) {
            expect(AUDIT.memberKeys.has(key), `the scan must resolve ${key} at a direct call site`).toBe(true);
        }
    });

    it('classifies every raw-accessed StorageKeys member at a direct call site', () => {
        // The precondition is part of the assertion: a scan that resolved
        // nothing could classify anything.
        expect(AUDIT.memberKeys.size).toBeGreaterThan(20);
        const classified = new Set<string>([...TOP_LEVEL_ONLY_PARSED, ...DECLARED_PROBE_KEYS]);
        expect(() =>
            assertEveryRawOwnedKeyClassified(AUDIT.memberKeys, classified, 'direct chrome.storage.local call sites'),
        ).not.toThrow();
    });

    it('keeps the audit table and the implementation allowlist in lockstep', () => {
        expect([...RAW_OWNED_MEMBER_KEYS].sort()).toEqual([...TOP_LEVEL_ONLY_PARSED].sort());
    });

    it('resolves the consent SSOT spread inside TOP_LEVEL_ONLY_KEYS (PBI 2026-12-03-18)', () => {
        // The consent unit is classified via ...CONSENT_RECORD_KEYS, not as
        // literal members; the parse must follow the derivation or the audit
        // would under-classify exactly these raw-owned keys.
        for (const key of [
            StorageKeys.PRIVACY_CONSENT,
            StorageKeys.PRIVACY_CONSENT_VERSION,
            StorageKeys.PRIVACY_CONSENT_DENIED_COUNT,
            StorageKeys.PRIVACY_CONSENT_LAST_DENIAL_TIME,
        ]) {
            expect(TOP_LEVEL_ONLY_PARSED.has(key), `parsed allowlist must resolve ${key} through the SSOT spread`).toBe(
                true,
            );
        }
    });

    it('declares every key-parameterized helper and traces its member keys', () => {
        const helperFiles = new Set<string>(KEY_PARAMETERIZED_HELPERS.map((h) => h.file));
        for (const site of AUDIT.unresolvedSites) {
            const file = site.slice(0, site.indexOf(':'));
            expect(helperFiles.has(file), `undeclared key-parameterized helper: ${site}`).toBe(true);
        }
        for (const helper of KEY_PARAMETERIZED_HELPERS) {
            expect(existsSync(join(CWD_ROOT, helper.file)), `declared helper no longer exists: ${helper.file}`).toBe(true);
            for (const key of helper.tracedMembers) {
                expect(MEMBER_VALUES.has(key), `traced key is not a StorageKeys value: ${key}`).toBe(true);
                expect(RAW_OWNED_MEMBER_KEYS.has(key), `traced key is missing from the audit table: ${key}`).toBe(true);
            }
        }
        assertEveryRawOwnedKeyClassified(
            KEY_PARAMETERIZED_HELPERS.flatMap((h) => [...h.tracedMembers]),
            TOP_LEVEL_ONLY_PARSED,
            'traced helper keys',
        );
    });

    describe('helper reason audit (PBI 2026-12-05-02)', () => {
        it('states why the static resolver cannot follow for every declared helper', () => {
            expect(findHelperReasonViolations(KEY_PARAMETERIZED_HELPERS)).toEqual([]);
        });

        it('fails an entry whose reason is empty (fixture)', () => {
            const violations = findHelperReasonViolations([{ file: 'src/example.ts', reason: '   ' }]);
            expect(violations).toHaveLength(1);
            expect(violations[0]).toContain('src/example.ts');
            expect(violations[0]).toMatch(/reason is empty/);
        });

        it('fails an entry whose reason never touches the resolver limitation (fixture)', () => {
            // "takes a key parameter" alone records the call shape, not the
            // "why": without the resolver limitation a later file split
            // cannot tell a restorable entry from a removable one.
            const violations = findHelperReasonViolations([
                { file: 'src/example.ts', reason: 'takes a key parameter' },
            ]);
            expect(violations).toHaveLength(1);
            expect(violations[0]).toMatch(/does not state why the static resolver cannot follow/);
        });

        it('passes an entry whose reason states the resolver limitation (fixture)', () => {
            expect(
                findHelperReasonViolations([
                    {
                        file: 'src/example.ts',
                        reason:
                            'the flag read wraps its key in withBlobTierKeys(), which the static resolver cannot follow',
                    },
                ]),
            ).toEqual([]);
        });

        it('pins the resolver-limitation keyword set the reason check accepts', () => {
            expect([...RESOLVER_LIMIT_KEYWORDS].sort()).toEqual([
                'caller',
                'cannot follow',
                'cannot resolve',
                'cross-file',
                'dynamic',
                'injected',
                'module-local',
                'resolver',
                'static resolver',
                'statically',
                'template',
                'unresolvable',
            ]);
        });
    });

    it('fails when a raw-owned key lands in StorageKeys without a classification', () => {
        // The probe must look like a real leak: a value neither the allowlist
        // nor the audit table classifies.
        const probe = 'audit_pin_probe_raw_owned_key';
        expect(MEMBER_VALUES.has(probe)).toBe(false);
        expect(RAW_OWNED_MEMBER_KEYS.has(probe)).toBe(false);
        expect([...TOP_LEVEL_ONLY_PARSED]).not.toContain(probe);
        // Adding the probe to the scan result (列挙へ入れる) must fail the pin.
        const tampered = new Set<string>(AUDIT.memberKeys);
        tampered.add(probe);
        expect(() => assertEveryRawOwnedKeyClassified(tampered, TOP_LEVEL_ONLY_PARSED, 'tampered scan')).toThrow(
            /audit_pin_probe_raw_owned_key/,
        );
    });

    it('fails when a classification disappears from TOP_LEVEL_ONLY_KEYS', () => {
        // Removing a real classification (列挙から外す) must fail the pin too.
        const tampered = new Set<string>(TOP_LEVEL_ONLY_PARSED);
        tampered.delete(StorageKeys.PRIVACY_CONSENT);
        expect(() => assertEveryRawOwnedKeyClassified(RAW_OWNED_MEMBER_KEYS, tampered, 'tampered allowlist')).toThrow(
            /privacy_consent/,
        );
    });

    it('leaves keys outside the migration contract alone', () => {
        // Keys the owning module owns outright (not StorageKeys values) are
        // never folded by the migration, so they need no classification.
        for (const key of ['settings', 'savedUrls', 'savedUrlsWithTimestamps', 'legacyStoreReadOnly', 'debugMode']) {
            expect(MEMBER_VALUES.has(key), `${key} must not be a StorageKeys value`).toBe(false);
            expect(isMigratableStorageKey(key), `${key} must not be migratable`).toBe(false);
        }
    });

    it('table-drives isMigratableStorageKey over the full audit table', () => {
        // Every raw-owned key stays out of the migration fold.
        for (const key of RAW_OWNED_MEMBER_KEYS) {
            expect(isMigratableStorageKey(key), `${key} must not be migratable`).toBe(false);
        }
        // The declared probes stay migratable: their owner is the settings blob.
        for (const { key } of DECLARED_MIGRATABLE_RAW_READS) {
            expect(isMigratableStorageKey(key), `${key} must stay migratable`).toBe(true);
        }
        // Contrast: user settings the dashboard edits via the blob keep
        // migrating, even when their name resembles a raw-owned key.
        for (const key of [
            StorageKeys.GEMINI_API_VERSION,
            StorageKeys.OBSIDIAN_PORT,
            StorageKeys.AI_RATE_LIMIT_MAX,
            StorageKeys.MAX_MONTHLY_TOKENS,
        ]) {
            expect(isMigratableStorageKey(key), `${key} must stay migratable`).toBe(true);
        }
        // CAS records, the migration record and backup keys are not
        // StorageKeys values, which is what already rejects them.
        expect(isMigratableStorageKey('settings_version')).toBe(false);
        expect(isMigratableStorageKey('legacy_settings_backup_1750000000000')).toBe(false);
        expect(isMigratableStorageKey('settings_migrated')).toBe(false);
    });

    describe('blob-tier reader audit', () => {
        const productionSites = (): Map<string, Set<string>> => {
            const sites = new Map<string, Set<string>>();
            for (const file of AUDIT.scannedFiles) {
                const found = scanBlobTierReadsInSource(readFileSync(join(CWD_ROOT, file), 'utf8'));
                if (found.size > 0) sites.set(file, found);
            }
            return sites;
        };

        it('every declared reader of a blob-tier key matches the tree and resolves through readBlobFirst', () => {
            expect(() => assertBlobTierReadsDeclared(productionSites(), BLOB_TIER_READERS)).not.toThrow();
            for (const { file } of BLOB_TIER_READERS) {
                expect(readFileSync(join(CWD_ROOT, file), 'utf8'), `${file} must read through readBlobFirst`).toContain(
                    'readBlobFirst(',
                );
            }
        });

        it('fails when an undeclared port read of a watched key is added', () => {
            const sites = productionSites();
            sites.set('src/content/rogue.ts', new Set<string>([StorageKeys.DOMAIN_BLACKLIST]));
            expect(() => assertBlobTierReadsDeclared(sites, BLOB_TIER_READERS)).toThrow(
                /src\/content\/rogue\.ts reads domain_blacklist without a BLOB_TIER_READERS declaration/,
            );
        });

        it('fails when a declared reader stops reading its key', () => {
            const sites = productionSites();
            sites.delete('src/content/cleansingOffscreenDelegate.ts');
            expect(() => assertBlobTierReadsDeclared(sites, BLOB_TIER_READERS)).toThrow(/no longer reads/);
        });

        it.each([
            ['StoragePort field', 'await this.storage.get([StorageKeys.DOMAIN_BLACKLIST]);'],
            ['port variable', 'const r = await port.get(StorageKeys.SIMPLE_FORMAT_ENABLED);'],
            ['chrome local', 'g?.storage?.local?.get(StorageKeys.UBLOCK_FORMAT_ENABLED);'],
            ['wrapped key list', 'await storagePort.get(withBlobTierKeys([StorageKeys.DOMAIN_SUBDOMAIN_MATCHING]));'],
        ])('detects a watched read: %s', (_label, source) => {
            expect(scanBlobTierReadsInSource(source).size).toBe(1);
        });

        it('ignores comment mentions and repository reads', () => {
            expect(scanBlobTierReadsInSource('// port.get(StorageKeys.DOMAIN_BLACKLIST)')).toEqual(new Set());
            expect(scanBlobTierReadsInSource('await repo.get(StorageKeys.DOMAIN_BLACKLIST);')).toEqual(new Set());
        });
    });

    describe('storage-area alias audit (PBI 2026-12-05-02)', () => {
        it('finds no storage-area alias bindings in the current tree', () => {
            // A binding (`const local = chrome.storage.local`) hides every
            // subsequent bare `local.get(...)` from the direct-call scanner;
            // the pin fails on the binding itself before that can happen.
            expect(() => assertNoStorageAreaAliasBindings(AUDIT.aliasBindings)).not.toThrow();
        });

        it('detects the alias binding forms with the line the binding starts on', () => {
            expect(findStorageAreaAliasBindings('const local = chrome.storage.local;\nlocal.get("k");')).toEqual([
                { name: 'local', line: 1 },
            ]);
            // Optional chaining, the shorthand the audit exists to keep
            // visible alongside the plain form.
            expect(findStorageAreaAliasBindings('const g = chrome?.storage?.local;')).toEqual([{ name: 'g', line: 1 }]);
            expect(findStorageAreaAliasBindings('let area = chrome.storage.local')).toEqual([
                { name: 'area', line: 1 },
            ]);
            expect(findStorageAreaAliasBindings('export const local = chrome.storage.local;')).toEqual([
                { name: 'local', line: 1 },
            ]);
            expect(findStorageAreaAliasBindings('const local: StorageArea = chrome.storage.local;')).toEqual([
                { name: 'local', line: 1 },
            ]);
            expect(findStorageAreaAliasBindings('cache.area = chrome.storage.local;')).toEqual([
                { name: 'area', line: 1 },
            ]);
        });

        it('does not flag direct call sites the existing scanner already handles', () => {
            expect(findStorageAreaAliasBindings('return chrome.storage.local.get(keys);')).toEqual([]);
            expect(findStorageAreaAliasBindings('this.storage.local.set({ k: 1 });')).toEqual([]);
            expect(findStorageAreaAliasBindings('const snapshot = chrome.storage.local.get(["k"]);')).toEqual([]);
        });

        it('does not flag a different storage area', () => {
            expect(findStorageAreaAliasBindings('const sync = chrome.storage.sync;')).toEqual([]);
        });

        it('ignores alias mentions inside comments and string literals', () => {
            expect(findStorageAreaAliasBindings('// const local = chrome.storage.local;')).toEqual([]);
            expect(findStorageAreaAliasBindings('/* const g = chrome?.storage?.local; */')).toEqual([]);
            expect(findStorageAreaAliasBindings("const hint = 'const local = chrome.storage.local;';")).toEqual([]);
            expect(findStorageAreaAliasBindings('const doc = `see: const local = chrome.storage.local;`;')).toEqual([]);
        });

        it('fails the pin naming the file and the visibility gap (fixture)', () => {
            const found = findStorageAreaAliasBindings('const local = chrome.storage.local;');
            expect(found).toEqual([{ name: 'local', line: 1 }]);
            const tampered = new Map([['src/example.ts', found]]);
            expect(() => assertNoStorageAreaAliasBindings(tampered)).toThrow(/src\/example\.ts:1/);
            expect(() => assertNoStorageAreaAliasBindings(tampered)).toThrow(
                /outside the direct-call scanner's view/,
            );
        });
    });

    it('keeps the newly classified raw-owned keys readable after migrating', async () => {
        const port = new InMemoryStoragePort();
        port.seed({
            [StorageKeys.OBSIDIAN_PORT]: '27123',
            [StorageKeys.MASTER_PASSWORD_ENABLED]: true,
            [StorageKeys.IS_LOCKED]: true,
            [StorageKeys.MASTER_PASSWORD_KDF_ITERATIONS]: 600000,
            [StorageKeys.CONTENT_STORAGE_ENABLED]: true,
            [StorageKeys.NAV_TRAIL_CONSENT]: { enabled: true, consentedAt: 1000 },
            [StorageKeys.RECORDING_PAUSED_UNTIL]: 5000,
            [StorageKeys.HISTORY_SORT_PREFERENCE]: '{"sortBy":"url","sortDir":"asc"}',
            [StorageKeys.CLEANSING_FEEDBACK_QUEUE]: [],
            [StorageKeys.DOMAIN_FILTER_CACHE]: ['example.com'],
            [StorageKeys.DOMAIN_FILTER_CACHE_TIMESTAMP]: 42,
            [StorageKeys.DOMAIN_FILTER_MODE]: 'blacklist',
            [StorageKeys.ALLOWED_URLS]: ['https://example.com'],
            [StorageKeys.ALLOWED_URLS_HASH]: 'https://example.com',
        });
        await expect(migrateToSingleSettingsObject({ port })).resolves.toBe(true);
        const after = await port.get(null);
        // The raw-owned keys keep their only copy: the migration never folds
        // or deletes them.
        expect(after[StorageKeys.MASTER_PASSWORD_ENABLED]).toBe(true);
        expect(after[StorageKeys.IS_LOCKED]).toBe(true);
        expect(after[StorageKeys.MASTER_PASSWORD_KDF_ITERATIONS]).toBe(600000);
        expect(after[StorageKeys.CONTENT_STORAGE_ENABLED]).toBe(true);
        expect(after[StorageKeys.NAV_TRAIL_CONSENT]).toEqual({ enabled: true, consentedAt: 1000 });
        expect(after[StorageKeys.RECORDING_PAUSED_UNTIL]).toBe(5000);
        expect(after[StorageKeys.HISTORY_SORT_PREFERENCE]).toBe('{"sortBy":"url","sortDir":"asc"}');
        expect(after[StorageKeys.CLEANSING_FEEDBACK_QUEUE]).toEqual([]);
        expect(after[StorageKeys.DOMAIN_FILTER_CACHE]).toEqual(['example.com']);
        expect(after[StorageKeys.DOMAIN_FILTER_CACHE_TIMESTAMP]).toBe(42);
        expect(after[StorageKeys.DOMAIN_FILTER_MODE]).toBe('blacklist');
        expect(after[StorageKeys.ALLOWED_URLS]).toEqual(['https://example.com']);
        expect(after[StorageKeys.ALLOWED_URLS_HASH]).toBe('https://example.com');
        // The scattered settings key still folds into the blob: adding
        // classifications must not freeze the migration.
        expect(after[StorageKeys.OBSIDIAN_PORT]).toBeUndefined();
        expect(after['settings']).toMatchObject({ [StorageKeys.OBSIDIAN_PORT]: '27123' });
    });
});
