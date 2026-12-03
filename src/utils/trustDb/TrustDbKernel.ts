/**
 * TrustDbKernel.ts
 * Owns TrustDbState + initialize/save/rebuildCaches lifecycle.
 * Settings access via StoragePort / SettingsRepository (static import), no dynamic import of storage.js.
 * Persistence key owned by storage layer (StorageKeys.TRUST_DB); Kernel is single reader/writer via that key.
 */

import type { TrustDatabase, TrustResult } from './trustDbSchema.js';
import { TrustBloomFilter, bloomFilterFromData } from './bloomFilter.js';
import { ErrorCode } from '../logger/types.js';
import { logDebug, logInfo, logWarn, logError } from '../logger/api.js';
import { backoffDelayMs } from '../backoff.js';
import { waitForRetry, type SleepFn } from '../retryPredicate.js';
import { withOptimisticLock } from '../storage/storageTransaction.js';
import { mergeTrustDatabase, type TrustDbListOp } from './mergeTrustDatabase.js';
import { TRANCO_VERSION as CURRENT_TRANCO_VERSION } from './presetDomains.js';
import { SENSITIVE_DOMAINS_PRESETS as PRESETS, JP_ANCHOR_TLDS } from './presets.js';
import { TrustDbVersion, DB_VERSION } from './trustDbVersion.js';
import { repairTrustDatabase } from './trustDbRepair.js';
import { ManagedCollections } from './ManagedCollections.js';
import { TrustPolicy } from './TrustPolicy.js';
import { StorageKeys } from '../storage/types.js';
// Static import (PBI 2026-12-03-10): the header documented "static import"
// while the default reader still ran `await import('./SettingsRepository.js')`
// on every read/write with no WHY comment. There is no runtime cycle:
// storage/types.ts references trustDb only as a type import, so
// trustDb -> SettingsRepository -> storage/* never loops back at runtime.
import { settingsRepository } from '../storage/SettingsRepository.js';

const STORAGE_KEY = StorageKeys.TRUST_DB;
const JP_ANCHOR_TLDS_PRESET = [...JP_ANCHOR_TLDS] as readonly string[];
const SENSITIVE_DOMAINS_PRESETS = PRESETS;

/**
 * Narrow settings seam for the Trust DB (PBI 2026-12-03-15): the kernel needs
 * only whole-snapshot reads and writes, so the port is the Record-level
 * contract the injected test fixtures already implement. The default adapter
 * in the constructor bridges this port to SettingsRepository cast-free:
 * Settings is a type alias and carries an implicit index signature, so it
 * flows to Record<string, unknown>, and Partial<Settings> accepts the Record
 * back, so neither direction needs the former `as unknown as` bridge.
 */
export interface TrustDbSettingsPort {
  getAll(): Promise<Record<string, unknown>>;
  setAll(items: Record<string, unknown>): Promise<void>;
}

export interface TrustDbKernelOptions {
  /** For testing: inject alternative settings reader */
  settingsReader?: TrustDbSettingsPort;
  /** Retry wait between init attempts. Defaults to setTimeout-backed wait. */
  sleep?: SleepFn;
  /** Retry wait between CAS attempts in save(). Defaults to setTimeout-backed wait. */
  casRetrySleep?: SleepFn;
}

interface TrustDbState {
  database: TrustDatabase | null;
  bloomFilter: TrustBloomFilter | null;
  initialized: boolean;
}

export class TrustDbKernel {
  static initPromise: Promise<void> | null = null;
  private state: TrustDbState = {
    database: null,
    bloomFilter: null,
    initialized: false,
  };

  /**
   * Pending user operations recorded by the managed lists since the last
   * successful save. The CAS merge applies them to the stored base so a
   * removal survives the union-protected concurrent-add contract
   * (PBI 2026-10-18-06).
   */
  private pendingOps: TrustDbListOp[] = [];

  private collections: ManagedCollections | null = null;
  private readonly policy: TrustPolicy;
  private readonly trustDbVersion: TrustDbVersion;

  private readonly settingsReader: TrustDbSettingsPort;
  private readonly sleep: SleepFn;
  private readonly casRetrySleep: SleepFn;

  constructor(opts?: TrustDbKernelOptions) {
    // Default adapter over SettingsRepository (PBI 2026-12-03-15): Settings is
    // a type alias with an implicit index signature, so getAll's snapshot
    // assigns to the port's Record contract and setAll's Partial<Settings>
    // accepts the Record back. The two former `as unknown as` casts bridged
    // no actual type gap.
    const defaultReader: TrustDbSettingsPort = {
      getAll: async () => {
        try {
          return await settingsRepository.getAll();
        } catch {
          return {};
        }
      },
      setAll: async (items) => {
        await settingsRepository.setAll(items);
      },
    };
    this.settingsReader = opts?.settingsReader ?? defaultReader;
    this.sleep = opts?.sleep ?? waitForRetry;
    this.casRetrySleep = opts?.casRetrySleep ?? waitForRetry;
    this.policy = new TrustPolicy({ save: () => this.save() });
    this.trustDbVersion = new TrustDbVersion({ save: () => this.save() });
  }

  /** True after initialize() completed */
  isInitialized(): boolean {
    return this.state.initialized;
  }

  // ---- Lifecycle ----
  async initialize(opts?: { sleep?: SleepFn }): Promise<void> {
    if (this.state.initialized) {
      logDebug('TrustDb', {}, 'Already initialized');
      return;
    }
    if (TrustDbKernel.initPromise) {
      return TrustDbKernel.initPromise;
    }
    TrustDbKernel.initPromise = this.doInitializeWithRetry(3, opts?.sleep ?? this.sleep);
    try {
      await TrustDbKernel.initPromise;
    } finally {
      TrustDbKernel.initPromise = null;
    }
  }

  private async doInitializeWithRetry(maxRetries: number, sleep: SleepFn = this.sleep): Promise<void> {
    let lastError: Error | null = null;
    for (let attempt = 0; attempt < maxRetries; attempt++) {
      try {
        await this.doInitialize();
        return;
      } catch (error) {
        lastError = error as Error;
        logWarn('TrustDb initialization failed, retrying', { attempt: attempt + 1, maxRetries, error: lastError?.message });
        if (attempt < maxRetries - 1) {
          const delay = backoffDelayMs(attempt, { baseMs: 100 });
          await sleep(delay);
        }
      }
    }
    logError('TrustDb initialization failed', { error: lastError }, ErrorCode.TRUST_DB_INIT_FAILED, 'TrustDb');
    throw lastError;
  }

  private async doInitialize(): Promise<void> {
    try {
      const result = await chrome.storage.local.get(STORAGE_KEY);
      const savedDb = result[STORAGE_KEY] as TrustDatabase | undefined;

      if (savedDb) {
        // Generic repair (PBI 2026-12-03-15): the repair function now keeps
        // the caller's type, so the corrupted-DB entry needs no Record
        // round-trip casts, and the repaired output is TrustDatabase again.
        const repaired = repairTrustDatabase(savedDb);
        let wasRepaired = JSON.stringify(savedDb) !== JSON.stringify(repaired);
        this.state.database = repaired;
        let bloomRebuilt = false;
        try {
          if (!repaired.bloomFilter || typeof repaired.bloomFilter !== 'object') {
            throw new Error('Missing bloomFilter');
          }
          this.state.bloomFilter = bloomFilterFromData(repaired.bloomFilter);
        } catch {
          const rebuiltData = await this.policy.createBloomFilterFromPresets();
          this.state.bloomFilter = bloomFilterFromData(rebuiltData);
          this.state.database.bloomFilter = rebuiltData;
          bloomRebuilt = true;
        }
        wasRepaired = wasRepaired || bloomRebuilt;

        if (this.state.database.version !== DB_VERSION) {
          await this.trustDbVersion.migrateDatabase(this.state.database);
        }

        this.policy.rebuildCachesFromDatabase(this.state.database);
        // sync policy state
        this.policy.setState(this.state.database, this.state.bloomFilter, false);

        logInfo('Loaded existing database', { version: this.state.database.version, domainCount: this.state.database.tranco.count }, 'TrustDb');

        if (wasRepaired) {
          await this.save();
          logInfo('Repaired corrupted database and persisted', {}, 'TrustDb');
        }
      } else {
        await this.createDefaultDatabase();
      }

      this.buildManagedCollections();
      this.state.initialized = true;
      this.policy.setState(this.state.database, this.state.bloomFilter, true);
    } catch (error) {
      logError('TrustDb initialization failed', { error }, ErrorCode.TRUST_DB_INIT_FAILED, 'TrustDb');
      throw error;
    }
  }

  private buildManagedCollections(): void {
    const db = this.state.database;
    if (!db || !db.jpAnchor || !db.sensitive || !db.tranco) {
      throw new Error('TrustDb: database is corrupted (missing jpAnchor/sensitive/tranco)');
    }
    this.collections = new ManagedCollections(
      db,
      () => this.save(),
      (op) => {
        this.pendingOps.push(op);
      }
    );
  }

  private async createDefaultDatabase(): Promise<void> {
    const db: TrustDatabase = {
      version: DB_VERSION,
      lastUpdated: new Date().toISOString(),
      tranco: { tier: 'top10k', domains: [], count: 0, sizeBytes: 0 },
      jpAnchor: { tlds: [...JP_ANCHOR_TLDS_PRESET], userTlds: [] },
      sensitive: {
        presets: {
          finance: [...SENSITIVE_DOMAINS_PRESETS.finance],
          gaming: [...SENSITIVE_DOMAINS_PRESETS.gaming],
          sns: [...SENSITIVE_DOMAINS_PRESETS.sns],
        },
        userBlacklist: [],
        whitelist: [],
      },
      bloomFilter: await this.policy.createBloomFilterFromPresets(),
    };
    this.state.database = db;
    this.state.bloomFilter = bloomFilterFromData(db.bloomFilter);
    this.policy.rebuildCachesFromDatabase(db);
    this.policy.setState(db, this.state.bloomFilter, false);
    await this.save();
    logInfo('Created default database', {}, 'TrustDb');
  }

  async save(): Promise<void> {
    if (!this.state.database || !this.state.bloomFilter) {
      throw new Error('TrustDb not initialized');
    }
    const bloomData = this.state.bloomFilter.toData();
    this.state.database.bloomFilter = bloomData;
    this.state.database.lastUpdated = new Date().toISOString();
    const localSnapshot = this.state.database;
    const pendingOps = this.pendingOps;
    this.pendingOps = [];
    let merged: TrustDatabase;
    try {
      merged = await withOptimisticLock<TrustDatabase>(STORAGE_KEY, (currentDb) =>
        mergeTrustDatabase(currentDb, localSnapshot, pendingOps)
      );
    } catch (error) {
      // CAS failed: keep the intents so the next save re-applies them.
      this.pendingOps = [...pendingOps, ...this.pendingOps];
      throw error;
    }
    this.applyMergedDatabase(merged);
    logDebug('TrustDb', {}, 'Database saved with optimistic lock');
    // keep policy in sync after save (bloom may have changed via updateTranco)
    this.policy.setState(this.state.database, this.state.bloomFilter, this.state.initialized);
  }

  /**
   * Apply the merged result of the CAS write back onto the live in-memory
   * database. Field-level assignment keeps the object identity, so holders of
   * the previous reference (migrate/repair/policy) stay in sync; the managed
   * lists are rebuilt because the merged lists are new arrays. This closes the
   * in-memory vs storage divergence the old save() created by discarding the
   * merge result (PBI 2026-10-18-06).
   */
  private applyMergedDatabase(merged: TrustDatabase): void {
    const db = this.state.database;
    if (!db) return;
    db.version = merged.version;
    db.lastUpdated = merged.lastUpdated;
    db.tranco = merged.tranco;
    db.bloomFilter = merged.bloomFilter;
    db.jpAnchor = merged.jpAnchor;
    db.sensitive = merged.sensitive;
    try {
      this.state.bloomFilter = bloomFilterFromData(merged.bloomFilter);
    } catch {
      // keep the in-memory filter this write was built from
    }
    this.buildManagedCollections();
  }

  // For testing: expose repair shim
  repairDatabase(db: Record<string, unknown>): void {
    const repaired = repairTrustDatabase(db);
    for (const k of Object.keys(repaired)) db[k] = repaired[k];
    for (const k of Object.keys(db)) if (!(k in repaired)) delete db[k];
  }

  // ---- Delegated API ----

  isDomainTrusted(domain: string): TrustResult {
    // Keep policy in sync if tests mutated state directly
    if (this.state.bloomFilter !== this.policy.getBloomFilter() || this.state.database !== this.policy.getDatabase()) {
      this.policy.setState(this.state.database, this.state.bloomFilter, this.state.initialized);
    }
    return this.policy.isDomainTrusted(domain);
  }

  isTrancoDomain(domain: string): boolean {
    return this.policy.isTrancoDomain(domain);
  }

  async updateTranco(domains: string[], tier: string): Promise<void> {
    const db = this.state.database;
    if (!db) throw new Error('TrustDb not initialized');
    const { bloomFilter } = await this.policy.updateTranco(db, domains, tier);
    this.state.bloomFilter = bloomFilter;
    this.policy.setState(db, bloomFilter, this.state.initialized);
  }

  // Collections delegation
  async addUserTld(tld: string): Promise<{ success: boolean; error?: string }> {
    if (!this.state.database || !this.collections) return { success: false, error: 'Database not initialized' };
    return this.collections.addUserTld(tld);
  }
  async removeUserTld(tld: string): Promise<{ success: boolean; error?: string }> {
    if (!this.state.database || !this.collections) return { success: false, error: 'Database not initialized' };
    return this.collections.removeUserTld(tld);
  }
  getVersion(): string {
    return this.trustDbVersion.getVersion();
  }
  getStatus(): { initialized: boolean; version?: string; lastUpdated?: string; trancoTier?: string; trancoCount?: number } {
    if (!this.state.database) return { initialized: false };
    return {
      initialized: true,
      version: this.state.database.version,
      lastUpdated: this.state.database.lastUpdated,
      trancoTier: this.state.database.tranco.tier,
      trancoCount: this.state.database.tranco.count,
    };
  }
  getDatabase(): TrustDatabase | null {
    return this.state.database;
  }
  getJpAnchorTlds(): string[] {
    if (!this.state.database) return [];
    return this.collections ? this.collections.getJpAnchorTlds() : [...this.state.database.jpAnchor.tlds, ...this.state.database.jpAnchor.userTlds];
  }
  async addJpAnchorTld(tld: string): Promise<{ success: boolean; error?: string }> {
    return this.addUserTld(tld);
  }
  async removeJpAnchorTld(tld: string): Promise<{ success: boolean; error?: string }> {
    return this.removeUserTld(tld);
  }
  getSensitiveDomains(category: 'finance' | 'gaming' | 'sns'): string[] {
    if (!this.state.database || !this.collections) return [];
    return this.collections.getSensitiveDomains(category);
  }
  async addSensitiveDomain(domain: string): Promise<{ success: boolean; error?: string }> {
    if (!this.state.database || !this.collections) return { success: false, error: 'Database not initialized' };
    return this.collections.addSensitiveDomain(domain);
  }
  async removeSensitiveDomain(domain: string): Promise<{ success: boolean; error?: string }> {
    if (!this.state.database || !this.collections) return { success: false, error: 'Database not initialized' };
    return this.collections.removeSensitiveDomain(domain);
  }
  getWhitelist(): string[] {
    if (!this.state.database || !this.collections) return [];
    return this.collections.getWhitelist();
  }
  async addToWhitelist(domain: string): Promise<{ success: boolean; error?: string }> {
    if (!this.state.database || !this.collections) return { success: false, error: 'Database not initialized' };
    return this.collections.addToWhitelist(domain);
  }
  async removeFromWhitelist(domain: string): Promise<{ success: boolean; error?: string }> {
    if (!this.state.database || !this.collections) return { success: false, error: 'Database not initialized' };
    return this.collections.removeFromWhitelist(domain);
  }

  // ---- Tranco version tracking via static StorageKeys + settingsReader (no dynamic import) ----
  getCurrentTrancoVersion(): string {
    return CURRENT_TRANCO_VERSION;
  }
  async getSavedTrancoVersion(): Promise<string | null> {
    const settings = await this.settingsReader.getAll();
    return (settings[StorageKeys.TRANCO_VERSION] as string) || null;
  }
  async updateTrancoVersion(version: string, domains: string[]): Promise<void> {
    await this.settingsReader.setAll({
      [StorageKeys.TRANCO_VERSION]: version,
      [StorageKeys.TRANCO_DOMAINS]: domains,
    });
    logInfo('Tranco version updated', { version, domainCount: domains.length }, 'TrustDb');
  }
  async checkTrancoUpdate(): Promise<{ hasUpdate: boolean; oldVersion: string | null; newVersion: string }> {
    const savedVersion = await this.getSavedTrancoVersion();
    const currentVersion = this.getCurrentTrancoVersion();
    if (savedVersion !== currentVersion) {
      logInfo('Tranco version update detected', { savedVersion, currentVersion }, 'TrustDb');
      return { hasUpdate: true, oldVersion: savedVersion, newVersion: currentVersion };
    }
    return { hasUpdate: false, oldVersion: savedVersion, newVersion: currentVersion };
  }
  async getSavedTrancoDomains(): Promise<string[]> {
    const settings = await this.settingsReader.getAll();
    return (settings[StorageKeys.TRANCO_DOMAINS] as string[]) || [];
  }

  getPolicy(): TrustPolicy {
    return this.policy;
  }

  // expose internal state for tests that poke state directly
  _getState(): TrustDbState {
    return this.state;
  }
  _setState(state: TrustDbState): void {
    this.state = state;
    this.policy.setState(state.database, state.bloomFilter, state.initialized);
  }
}
