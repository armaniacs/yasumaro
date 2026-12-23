/**
 * Pins the one-time grandfathering of non-loopback custom Base URLs saved
 * before the confirmed-origin requirement: they must be seeded into
 * CONFIRMED_PROVIDER_ORIGINS once on update, and nothing else.
 */

import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { StorageKeys } from '../types.js';
import { migrateCustomProviderOriginConfirmations } from '../settingsMigration.js';
import { __resetStorageTransactionForTest } from '../storageTransaction.js';

const DONE_KEY = 'provider_custom_origin_grandfather_done';

describe('migrateCustomProviderOriginConfirmations', () => {
    let storageData: Record<string, unknown>;
    let originalGet: unknown;
    let originalSet: unknown;

    beforeEach(() => {
        storageData = { settings: {}, settings_version: 0 };
        originalGet = globalThis.chrome.storage.local.get;
        originalSet = globalThis.chrome.storage.local.set;
        (globalThis.chrome.storage.local.get as unknown) = vi.fn((keys: unknown) => {
            if (keys === null) return Promise.resolve({ ...storageData });
            if (typeof keys === 'string') return Promise.resolve({ [keys]: storageData[keys] });
            if (Array.isArray(keys)) {
                const out: Record<string, unknown> = {};
                for (const k of keys) out[k] = storageData[k];
                return Promise.resolve(out);
            }
            return Promise.resolve({});
        });
        (globalThis.chrome.storage.local.set as unknown) = vi.fn((obj: Record<string, unknown>) => {
            Object.assign(storageData, obj);
            return Promise.resolve();
        });
        __resetStorageTransactionForTest();
    });

    afterEach(() => {
        (globalThis.chrome.storage.local.get as unknown) = originalGet;
        (globalThis.chrome.storage.local.set as unknown) = originalSet;
        __resetStorageTransactionForTest();
    });

    function storedSettings(): Record<string, unknown> {
        return storageData['settings'] as Record<string, unknown>;
    }

    function confirmedMap(): Record<string, string[]> | undefined {
        return storedSettings()[StorageKeys.CONFIRMED_PROVIDER_ORIGINS] as Record<string, string[]> | undefined;
    }

    it('seeds the origin of a saved non-catalog https Base URL', async () => {
        storageData['settings'] = {
            [StorageKeys.PROVIDER_BASE_URL]: 'https://llm.example.com:8443/v1',
        };

        const seeded = await migrateCustomProviderOriginConfirmations();

        expect(seeded).toBe(true);
        expect(confirmedMap()?.[StorageKeys.PROVIDER_BASE_URL]).toEqual(['https://llm.example.com:8443']);
        expect(storageData[DONE_KEY]).toBe(true);
    });

    it('does not seed catalog provider domains', async () => {
        storageData['settings'] = {
            [StorageKeys.PROVIDER_BASE_URL]: 'https://api.groq.com/openai/v1',
        };

        const seeded = await migrateCustomProviderOriginConfirmations();

        expect(seeded).toBe(false);
        expect(confirmedMap()).toBeUndefined();
        expect(storageData[DONE_KEY]).toBe(true);
    });

    it.each([
        ['private network', 'https://192.168.1.10/v1'],
        ['cloud metadata', 'https://169.254.169.254/v1'],
        ['plain http non-localhost', 'http://llm.example.com/v1'],
        ['invalid URL', 'not a url'],
    ])('never seeds SSRF-unsafe or invalid values (%s)', async (_label, url) => {
        storageData['settings'] = { [StorageKeys.PROVIDER_BASE_URL]: url };

        const seeded = await migrateCustomProviderOriginConfirmations();

        expect(seeded).toBe(false);
        expect(confirmedMap()).toBeUndefined();
        expect(storageData[DONE_KEY]).toBe(true);
    });

    it('does not seed the shipped defaults when nothing is saved', async () => {
        storageData['settings'] = {};

        const seeded = await migrateCustomProviderOriginConfirmations();

        expect(seeded).toBe(false);
        expect(confirmedMap()).toBeUndefined();
    });

    it('preserves existing confirmations and skips duplicates', async () => {
        storageData['settings'] = {
            [StorageKeys.PROVIDER_BASE_URL]: 'https://llm.example.com/v1',
            [StorageKeys.CONFIRMED_PROVIDER_ORIGINS]: {
                [StorageKeys.PROVIDER_BASE_URL]: ['https://llm.example.com'],
                [StorageKeys.OPENAI_BASE_URL]: ['https://other.example.com'],
            },
        };

        const seeded = await migrateCustomProviderOriginConfirmations();

        expect(seeded).toBe(false);
        expect(confirmedMap()?.[StorageKeys.PROVIDER_BASE_URL]).toEqual(['https://llm.example.com']);
        expect(confirmedMap()?.[StorageKeys.OPENAI_BASE_URL]).toEqual(['https://other.example.com']);
    });

    it('is a no-op once the done flag is set, and never re-seeds a later URL', async () => {
        storageData['settings'] = {
            [StorageKeys.PROVIDER_BASE_URL]: 'https://llm.example.com/v1',
        };
        await migrateCustomProviderOriginConfirmations();

        storedSettings()[StorageKeys.PROVIDER_BASE_URL] = 'https://new.example.com/v1';
        const seededAgain = await migrateCustomProviderOriginConfirmations();

        expect(seededAgain).toBe(false);
        expect(confirmedMap()?.[StorageKeys.PROVIDER_BASE_URL]).toEqual(['https://llm.example.com']);
    });
});
