import { SessionStore, SESSION_KEYS, SessionStoreReadError, type SessionStorePort } from './scheduling/sessionStore.js';
import { pickDefined } from '../utils/objectUtils.js';
import { logWarn } from '../utils/logger/api.js';
import { errorMessage } from '../utils/errorUtils.js';
import { ErrorCode } from '../utils/logger/types.js';

export interface TabData {
    title?: string;
    url: string;
    favIconUrl?: string;
    lastUpdated: number;
    isValidVisit: boolean;
    [key: string]: unknown;
}

export class TabCache {
    private cache: Map<number, TabData>;
    private isInitialized: boolean;
    private initPromise: Promise<void> | null;
    private sessionStore: SessionStorePort;

    constructor(sessionStore?: SessionStorePort) {
        this.cache = new Map();
        this.isInitialized = false;
        this.initPromise = null;
        this.sessionStore = sessionStore ?? new SessionStore();
    }

    /**
     * キャッシュを初期化
     */
    async initialize(): Promise<void> {
        if (this.isInitialized) return;
        if (this.initPromise) return this.initPromise;

        this.initPromise = new Promise<void>((resolve, reject) => {
            chrome.tabs.query({}, (tabs) => {
                // PBI 2026-09-12-08: check lastError and settle the promise on
                // failure — an unchecked query error left initPromise pending
                // forever and hung every message awaiting initialize().
                const error = chrome.runtime?.lastError;
                if (error) {
                    reject(new Error(error.message || 'chrome.tabs.query failed'));
                    return;
                }
                tabs.forEach(tab => {
                    if (tab.id && tab.url && tab.url.startsWith('http')) {
                        this.cache.set(tab.id, this.fromChromeTab(tab));
                    }
                });
                this.isInitialized = true;
                resolve();
            });
        });
        try {
            await this.initPromise;
        } catch (error) {
            // A failed probe must not poison later initialize() calls: reset
            // so the next message retries instead of reusing the rejected
            // promise forever.
            this.initPromise = null;
            throw error;
        }
        await this.loadFromSession();
    }

    /**
     * Build the TabData literal shared by initialize()'s probe and add().
     * Only the shape lives here — the call sites keep their own admission
     * guard (tab.id && tab.url && tab.url.startsWith('http')), which is why
     * tab.url is safe to assert as string (PBI 2026-12-03-11).
     */
    private fromChromeTab(tab: chrome.tabs.Tab): TabData {
        return {
            url: tab.url as string,
            lastUpdated: Date.now(),
            isValidVisit: false,
            ...pickDefined({ title: tab.title, favIconUrl: tab.favIconUrl }),
        };
    }

    /**
     * Session storage から以前のキャッシュエントリを復元
     */
    private async loadFromSession(): Promise<void> {
        let entries: [number, TabData][] | null;
        try {
            entries = await this.sessionStore.get<[number, TabData][]>(SESSION_KEYS.TAB_CACHE);
        } catch (error) {
            // Fail-visible degradation: a dead session read starts empty
            // instead of hanging init, but it must not pass silently. A
            // SessionStoreReadError means "could not read", never "no value".
            if (error instanceof SessionStoreReadError) {
                void logWarn('[TabCache] Failed to restore tabs from session storage, starting empty', { error: errorMessage(error) }, ErrorCode.STORAGE_READ_FAILURE, 'tabCache');
                return;
            }
            throw error;
        }
        if (entries) {
            for (const [tabId, data] of entries) {
                if (!this.cache.has(tabId)) {
                    this.cache.set(tabId, data);
                }
            }
        }
    }

    /**
     * キャッシュを session storage に保存
     * PBI 2026-09-12-24: `remove` は SW suspend に消え得るため即時 flush
     * （rateLimiter の flushImmediately 紀律と同一）。hot path の add/update
     * は debounced のまま。
     */
    private saveToSession(immediate = false): void {
        this.sessionStore.set(SESSION_KEYS.TAB_CACHE, SessionStore.mapToEntries(this.cache), immediate ? { flushImmediately: true } : undefined);
    }

    /**
     * 複数のタブを追加
     */
    addTabs(tabs: chrome.tabs.Tab[]): void {
        tabs.forEach(tab => this.add(tab));
    }

    /**
     * タブ情報を追加
     */
    add(tab: chrome.tabs.Tab): void {
        if (tab.id && tab.url && tab.url.startsWith('http')) {
            this.cache.set(tab.id, this.fromChromeTab(tab));
            this.saveToSession();
        }
    }

    /**
     * タブ情報を取得
     */
    get(tabId: number): TabData | null {
        return this.cache.get(tabId) || null;
    }

    /**
     * タブ情報を更新
     */
    update(tabId: number, data: Partial<TabData>): void {
        const current = this.cache.get(tabId);
        if (current) {
            this.cache.set(tabId, { ...current, ...data });
            this.saveToSession();
        }
    }

    /**
     * タブ情報を削除
     */
    remove(tabId: number): void {
        this.cache.delete(tabId);
        this.saveToSession(true);
    }

    /**
     * タブ情報を削除し、session への即時 flush を await する（PBI
     * 2026-09-12-24）。SW suspend 窓で削除が消えないよう、remove を
     * 待ち合わせたい呼び出し側（handleTabRemoved）向け。
     */
    async removeAndFlush(tabId: number): Promise<void> {
        this.cache.delete(tabId);
        await this.sessionStore.set(SESSION_KEYS.TAB_CACHE, SessionStore.mapToEntries(this.cache), { flushImmediately: true });
    }

    /**
     * 複数のタブを削除（PBI 2026-09-12-29: batch — 個々の remove が即時
     * flush を N 回発火していたのを単一 flush に統一）
     */
    removeAll(tabIds: number[]): void {
        tabIds.forEach(tabId => this.cache.delete(tabId));
        this.saveToSession(true);
    }

    /**
     * 全キャッシュをクリア
     */
    clear(): void {
        this.cache.clear();
        this.isInitialized = false;
        this.initPromise = null;
        this.sessionStore.remove(SESSION_KEYS.TAB_CACHE);
    }

    /**
     * キャッシュサイズを取得
     */
    size(): number {
        return this.cache.size;
    }

    /**
     * 全てのタブ情報を取得
     */
    getAll(): Iterator<TabData> {
        return this.cache.values();
    }

    /**
     * キャッシュが初期化済みかどうか
     */
    isInitializedCache(): boolean {
        return this.isInitialized;
    }
}
