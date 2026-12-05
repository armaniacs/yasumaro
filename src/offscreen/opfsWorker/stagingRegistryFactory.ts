/**
 * stagingRegistryFactory.ts
 * Shared shell for the OPFS staging registries (PBI 2026-12-05-08).
 *
 * archiveStaging.ts and restoreStaging.ts were near-identical twins: the
 * registry Map, the dir-handle test seam, fail-closed name issuance
 * (VULN-039), the VULN-001 create-spam cap guard, TTL eviction, the orphan
 * sweep, and the best-effort file removal all existed twice, so every fix
 * had to be applied twice (PBI 2026-11-27-03) and a one-sided edit could
 * silently degrade the other site's security contract. This factory owns
 * that shell once; the two sites keep only their record types and their
 * genuinely domain-specific operations (archive: two-kind name assembly,
 * scope patch, exclude-carrying sweep; restore: offset accounting, begin's
 * file creation + truncate).
 *
 * FROZEN timing difference (do NOT unify — it would be a behavior change;
 * pinned by stagingEvictSweepTiming.test.ts):
 * - archive (`evictWithSweepAtCap`): the guard runs only on the at-cap path
 *   and the eviction itself completes the OPFS cleanup — an internal orphan
 *   sweep runs only when the eviction actually removed something.
 * - restore (`evictDeleteOnlyThenSweep`): an at-cap eviction deletes
 *   registry entries only; every begin sweeps orphan files unconditionally
 *   (even below cap with nothing to evict) before the cap is re-checked.
 *
 * Runs in the opfsWorker context where no chrome.* API exists: the only
 * OPFS dependency is navigator.storage.getDirectory plus the injected
 * dir-provider seam.
 */

/** Test seam type: inject a fake OPFS root directory handle. */
export type DirHandleProvider = () => Promise<FileSystemDirectoryHandle>;

export interface StagingRegistryOptions {
  /**
   * Sweep candidates must match this pattern; non-staging files (e.g.
   * `yasumaro.db`) are never touched.
   */
  namePattern: RegExp;
  /** Post-issuance self-check: the site's branded name validator. */
  validator: (name: string) => boolean;
  /**
   * VULN-001 create-spam cap. Sites pass the SSOT constant here so the
   * source-text pin (stagingRegistryCap.test.ts) keeps holding each site's
   * consumption of its own cap constant.
   */
  maxSessions: number;
  /** TTL for the at-cap eviction; sites pass the SSOT STAGING_SESSION_TTL. */
  ttl: number;
  /**
   * Label used in the fail-closed issuance and unknown-name errors
   * ('staging' for archive, 'restore staging' for restore — preserves the
   * historical message texts byte-for-byte).
   */
  nameLabel: string;
  /** Error thrown when the registry is still full after the guard. */
  fullMessage: string;
}

export interface StagingRegistry<TRecord extends { createdAt: number }> {
  /**
   * name → record; the single source of truth for which staging names are
   * legitimate. Sites read/mutate it for their record-specific operations.
   */
  registry: Map<string, TRecord>;
  /** Injected dir provider when set, else navigator.storage.getDirectory. */
  getRoot(): Promise<FileSystemDirectoryHandle>;
  setDirProviderForTesting(provider: DirHandleProvider | null): void;
  resetForTesting(): void;
  /**
   * VULN-039: issue a fresh staging name. `buildName` assembles the site's
   * name from the randomUUID nonce (the assembly itself is domain-specific:
   * archive builds per kind, restore from its prefix). Fails closed when
   * crypto.randomUUID is unavailable — no predictable fallback — and when
   * the assembled name fails the validator.
   */
  issueName(buildName: (nonce: string) => string): string;
  /**
   * Fail-closed: the name must be well-formed AND was issued by this
   * registry. Callers must not operate on unknown file names.
   */
  assertRegistered(name: string): void;
  /** Best-effort OPFS removal; missing files are ignored. */
  removeStagingFile(name: string): Promise<void>;
  /**
   * Remove orphan staging files matching namePattern, protecting (a) the
   * explicit exclude set and (b) names registered by the live session.
   * Returns the removed file names. Never touches non-staging files.
   * Per-file failures are swallowed (best-effort): a partial sweep must not
   * break the registry's truth — removing an entry already stripped the
   * evicted session's protection, and the file is unreachable by name
   * checks anyway.
   */
  sweepOrphans(exclude?: ReadonlySet<string>): Promise<string[]>;
  /** Delete-only TTL eviction loop; returns the number of evicted entries. */
  evictExpired(): number;
  /** VULN-001 cap guard: throw `fullMessage` when the registry has no room. */
  assertRegistryHasRoom(): void;
  /**
   * Frozen archive timing: only on the at-cap path, evict TTL-expired
   * sessions and, when anything was evicted, sweep their now-unprotected
   * OPFS files inside the eviction itself (removing an entry strips its
   * sweep protection, so no file deletion is re-implemented here). Runs
   * only on the at-cap path so the normal flow gains zero OPFS work.
   */
  evictWithSweepAtCap(): Promise<void>;
  /**
   * Frozen restore timing: an at-cap eviction deletes registry entries
   * only; then EVERY call sweeps orphan files unconditionally, before the
   * caller re-checks the cap with assertRegistryHasRoom.
   */
  evictDeleteOnlyThenSweep(): Promise<void>;
}

/**
 * Create a staging registry shell. TRecord must carry `createdAt` (epoch ms)
 * for the TTL eviction loop; the clock is read via Date.now directly so the
 * existing fake-Date tests keep controlling eviction.
 */
export function createStagingRegistry<TRecord extends { createdAt: number }>(
  options: StagingRegistryOptions,
): StagingRegistry<TRecord> {
  const { namePattern, validator, maxSessions, ttl, nameLabel, fullMessage } =
    options;

  const registry = new Map<string, TRecord>();

  let dirProvider: DirHandleProvider | null = null;

  async function getRoot(): Promise<FileSystemDirectoryHandle> {
    if (dirProvider) return dirProvider();
    return navigator.storage.getDirectory();
  }

  function issueName(buildName: (nonce: string) => string): string {
    let nonce: string;
    if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
      nonce = crypto.randomUUID();
    } else {
      // Fail-closed: no predictable fallback (see confirmTokenManager VULN-039).
      throw new Error(`crypto.randomUUID unavailable; refusing to issue ${nameLabel} name`);
    }
    const name = buildName(nonce);
    if (!validator(name)) {
      throw new Error(`Issued ${nameLabel} name failed validation: ${name}`);
    }
    return name;
  }

  function assertRegistered(name: string): void {
    if (!validator(name) || !registry.has(name)) {
      throw new Error(`Unknown ${nameLabel} file: ${String(name)}`);
    }
  }

  async function removeStagingFile(name: string): Promise<void> {
    try {
      const root = await getRoot();
      await root.removeEntry(name);
    } catch {
      // missing file / transient FS error — removal is best-effort
    }
  }

  async function sweepOrphans(
    exclude: ReadonlySet<string> = new Set<string>(),
  ): Promise<string[]> {
    const protectedNames = new Set<string>(exclude);
    for (const name of registry.keys()) protectedNames.add(name);

    const root = await getRoot();
    const candidates: string[] = [];
    const iterable = root as unknown as {
      entries: () => AsyncIterable<[string, unknown]>;
    };
    for await (const [name] of iterable.entries()) {
      if (typeof name !== 'string') continue;
      if (!namePattern.test(name)) continue;
      if (protectedNames.has(name)) continue;
      candidates.push(name);
    }
    const removed: string[] = [];
    for (const name of candidates) {
      try {
        await root.removeEntry(name);
        removed.push(name);
      } catch {
        // best-effort sweep
      }
    }
    return removed;
  }

  function evictExpired(): number {
    const now = Date.now();
    let evicted = 0;
    for (const [name, record] of registry) {
      if (now - record.createdAt >= ttl) {
        registry.delete(name);
        evicted += 1;
      }
    }
    return evicted;
  }

  function assertRegistryHasRoom(): void {
    if (registry.size >= maxSessions) {
      throw new Error(fullMessage);
    }
  }

  async function evictWithSweepAtCap(): Promise<void> {
    if (registry.size >= maxSessions) {
      const evicted = evictExpired();
      if (evicted > 0) await sweepOrphans();
    }
  }

  async function evictDeleteOnlyThenSweep(): Promise<void> {
    if (registry.size >= maxSessions) {
      evictExpired();
    }
    await sweepOrphans();
  }

  return {
    registry,
    getRoot,
    setDirProviderForTesting(provider) {
      dirProvider = provider;
    },
    resetForTesting() {
      registry.clear();
      dirProvider = null;
    },
    issueName,
    assertRegistered,
    removeStagingFile,
    sweepOrphans,
    evictExpired,
    assertRegistryHasRoom,
    evictWithSweepAtCap,
    evictDeleteOnlyThenSweep,
  };
}
