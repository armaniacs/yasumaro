/**
 * settingsExportImport.test.ts
 * settingsExportImport.ts の単体テスト
 *
 * @vitest-environment wasm-quickjs-dom
 */

import { Crypto } from '@peculiar/webcrypto';
Object.defineProperty(global, 'crypto', {
    value: new Crypto()
});

// chrome API モック
const mockChrome = {
    storage: {
        local: {
            get: vi.fn(async () => ({})),
            set: vi.fn(async () => {})
        }
    },
    i18n: {
        getMessage: vi.fn((key: string) => key)
    }
};
(global as any).chrome = mockChrome;

const mockGetSettingsHoisted = vi.hoisted(() => vi.fn(async () => ({
          ai_provider: 'gemini',
          obsidian_protocol: 'http',
          obsidian_port: '27123',
          min_visit_duration: 10,
          min_scroll_depth: 25,
          gemini_model: 'gemini-pro',
          obsidian_daily_path: 'Daily',
          openai_base_url: 'https://api.openai.com',
          openai_model: 'gpt-4',
          openai_2_base_url: '',
          openai_2_model: '',
          domain_whitelist: [],
          domain_blacklist: [],
          domain_filter_mode: 'whitelist',
          privacy_mode: 'off',
          pii_confirmation_ui: false,
          pii_sanitize_logs: false,
          ublock_rules: {},
          ublock_sources: [],
          ublock_format_enabled: false,
          simple_format_enabled: false,
          obsidian_api_key: 'obs_key',
          gemini_api_key: 'gem_key',
          openai_api_key: 'oai_key',
          openai_2_api_key: 'oai2_key',
          provider_api_key: 'provider_key',
          github_pat: 'ghp_test_pat'
      })));
const mockSaveSettingsHoisted = vi.hoisted(() => vi.fn(async () => {}));
const mockGetOrCreateHmacSecretHoisted = vi.hoisted(() => vi.fn(async () => 'test_hmac_secret'));
// Deterministic export signer (PBI 2026-09-16-04). Signing moved behind
// HmacSigner, so stubbing computeHMAC alone no longer reaches the code path.
const mockExportHmacSignerHoisted = vi.hoisted(() => {
  const sign = async (data: string) => 'hmac_' + Buffer.from(data).toString('base64').substring(0, 20);
  return { sign: vi.fn(sign), verify: vi.fn(async (data: string, sig: string) => sig === (await sign(data))) };
});
const mockRepoGetAll = vi.hoisted(() => vi.fn(async () => ({
          ai_provider: 'gemini',
          obsidian_protocol: 'http',
          obsidian_port: '27123',
          min_visit_duration: 10,
          min_scroll_depth: 25,
          gemini_model: 'gemini-pro',
          obsidian_daily_path: 'Daily',
          openai_base_url: 'https://api.openai.com',
          openai_model: 'gpt-4',
          openai_2_base_url: '',
          openai_2_model: '',
          domain_whitelist: [],
          domain_blacklist: [],
          domain_filter_mode: 'whitelist',
          privacy_mode: 'off',
          pii_confirmation_ui: false,
          pii_sanitize_logs: false,
          ublock_rules: {},
          ublock_sources: [],
          ublock_format_enabled: false,
          simple_format_enabled: false,
          obsidian_api_key: 'obs_key',
          gemini_api_key: 'gem_key',
          openai_api_key: 'oai_key',
          openai_2_api_key: 'oai2_key',
          provider_api_key: 'provider_key',
          github_pat: 'ghp_test_pat'
      })));
const mockRepoSetAll = vi.hoisted(() => vi.fn(async () => {}));
// alias repo mocks to storage mocks for compat


// confirm / alert モック
(global as any).confirm = vi.fn(() => true);
(global as any).alert = vi.fn();

// URL モック
Object.defineProperty(global, 'URL', {
    value: {
        createObjectURL: vi.fn(() => 'blob:http://localhost/fake'),
        revokeObjectURL: vi.fn()
    },
    writable: true,
    configurable: true
});

// logger モック
vi.mock('../logger/types.js', async () =>
  (await import('../../../testDir/mocks/logger.js')).createLoggerModuleMock({
    logError: 'asyncNoop',
    logWarn: 'asyncNoop',
    logInfo: 'asyncNoop',
    ErrorCode: { SETTINGS_IMPORT_FAILURE: 'SETTINGS_IMPORT_FAILURE', SETTINGS_SIGNATURE_FAILURE: 'SETTINGS_SIGNATURE_FAILURE' },
  }),
);
vi.mock('../logger/core.js', async () =>
  (await import('../../../testDir/mocks/logger.js')).createLoggerModuleMock({
    logError: 'asyncNoop',
    logWarn: 'asyncNoop',
    logInfo: 'asyncNoop',
    ErrorCode: { SETTINGS_IMPORT_FAILURE: 'SETTINGS_IMPORT_FAILURE', SETTINGS_SIGNATURE_FAILURE: 'SETTINGS_SIGNATURE_FAILURE' },
  }),
);
vi.mock('../logger/api.js', async () =>
  (await import('../../../testDir/mocks/logger.js')).createLoggerModuleMock({
    logError: 'asyncNoop',
    logWarn: 'asyncNoop',
    logInfo: 'asyncNoop',
    ErrorCode: { SETTINGS_IMPORT_FAILURE: 'SETTINGS_IMPORT_FAILURE', SETTINGS_SIGNATURE_FAILURE: 'SETTINGS_SIGNATURE_FAILURE' },
  }),
);

vi.mock('../storage/SettingsRepository.js', () => ({
    settingsRepository: {
        getAll: mockGetSettingsHoisted,
        setAll: mockSaveSettingsHoisted,
        get: mockGetSettingsHoisted,
        set: mockSaveSettingsHoisted,
        clearCache: vi.fn(),
        getMany: mockGetSettingsHoisted,
    },
    SettingsRepository: class {},
    ChromeStoragePort: class {},
    InMemoryStoragePort: class {},
}));

// storage モック
vi.mock('../storage/types.js', async (importOriginal) => {
  const actual = (await importOriginal()) as Record<string, unknown>;
  const overrides = {

      getSettings: mockGetSettingsHoisted,
      saveSettings: mockSaveSettingsHoisted,
      getOrCreateHmacSecret: mockGetOrCreateHmacSecretHoisted,
      exportHmacSigner: mockExportHmacSignerHoisted,
      API_KEY_FIELDS: [
          'obsidian_api_key',
          'gemini_api_key',
          'openai_api_key',
          'openai_2_api_key',
          'provider_api_key',
          'github_pat'
      ],
      Settings: {}

  } as Record<string, unknown>;
  return {
    ...actual,
    ...Object.fromEntries(
      Object.entries(overrides).map(([k, v]) => [
        k,
        v !== null && typeof v === 'object' && !Array.isArray(v) &&
        actual[k] !== null && typeof actual[k] === 'object' && !Array.isArray(actual[k])
          ? { ...(actual[k] as Record<string, unknown>), ...(v as Record<string, unknown>) }
          : v,
      ]),
    ),
  };
});;
vi.mock('../storage/defaults.js', async (importOriginal) => {
  const actual = (await importOriginal()) as Record<string, unknown>;
  const overrides = {

      getSettings: mockGetSettingsHoisted,
      saveSettings: mockSaveSettingsHoisted,
      getOrCreateHmacSecret: mockGetOrCreateHmacSecretHoisted,
      exportHmacSigner: mockExportHmacSignerHoisted,
      API_KEY_FIELDS: [
          'obsidian_api_key',
          'gemini_api_key',
          'openai_api_key',
          'openai_2_api_key',
          'provider_api_key',
          'github_pat'
      ],
      Settings: {}

  } as Record<string, unknown>;
  return {
    ...actual,
    ...Object.fromEntries(
      Object.entries(overrides).map(([k, v]) => [
        k,
        v !== null && typeof v === 'object' && !Array.isArray(v) &&
        actual[k] !== null && typeof actual[k] === 'object' && !Array.isArray(actual[k])
          ? { ...(actual[k] as Record<string, unknown>), ...(v as Record<string, unknown>) }
          : v,
      ]),
    ),
  };
});;
vi.mock('../storage/encryptionSession.js', async (importOriginal) => {
  const actual = (await importOriginal()) as Record<string, unknown>;
  const overrides = {

      getSettings: mockGetSettingsHoisted,
      saveSettings: mockSaveSettingsHoisted,
      getOrCreateHmacSecret: mockGetOrCreateHmacSecretHoisted,
      exportHmacSigner: mockExportHmacSignerHoisted,
      API_KEY_FIELDS: [
          'obsidian_api_key',
          'gemini_api_key',
          'openai_api_key',
          'openai_2_api_key',
          'provider_api_key',
          'github_pat'
      ],
      Settings: {}

  } as Record<string, unknown>;
  return {
    ...actual,
    ...Object.fromEntries(
      Object.entries(overrides).map(([k, v]) => [
        k,
        v !== null && typeof v === 'object' && !Array.isArray(v) &&
        actual[k] !== null && typeof actual[k] === 'object' && !Array.isArray(actual[k])
          ? { ...(actual[k] as Record<string, unknown>), ...(v as Record<string, unknown>) }
          : v,
      ]),
    ),
  };
});;
vi.mock('../storage/savedUrlRepository.js', async (importOriginal) => {
  const actual = (await importOriginal()) as Record<string, unknown>;
  const overrides = {

      getSettings: mockGetSettingsHoisted,
      saveSettings: mockSaveSettingsHoisted,
      getOrCreateHmacSecret: mockGetOrCreateHmacSecretHoisted,
      exportHmacSigner: mockExportHmacSignerHoisted,
      API_KEY_FIELDS: [
          'obsidian_api_key',
          'gemini_api_key',
          'openai_api_key',
          'openai_2_api_key',
          'provider_api_key',
          'github_pat'
      ],
      Settings: {}

  } as Record<string, unknown>;
  return {
    ...actual,
    ...Object.fromEntries(
      Object.entries(overrides).map(([k, v]) => [
        k,
        v !== null && typeof v === 'object' && !Array.isArray(v) &&
        actual[k] !== null && typeof actual[k] === 'object' && !Array.isArray(actual[k])
          ? { ...(actual[k] as Record<string, unknown>), ...(v as Record<string, unknown>) }
          : v,
      ]),
    ),
  };
});;
vi.mock('../storage/domainFilterCache.js', async (importOriginal) => {
  const actual = (await importOriginal()) as Record<string, unknown>;
  const overrides = {

      getSettings: mockGetSettingsHoisted,
      saveSettings: mockSaveSettingsHoisted,
      getOrCreateHmacSecret: mockGetOrCreateHmacSecretHoisted,
      exportHmacSigner: mockExportHmacSignerHoisted,
      API_KEY_FIELDS: [
          'obsidian_api_key',
          'gemini_api_key',
          'openai_api_key',
          'openai_2_api_key',
          'provider_api_key',
          'github_pat'
      ],
      Settings: {}

  } as Record<string, unknown>;
  return {
    ...actual,
    ...Object.fromEntries(
      Object.entries(overrides).map(([k, v]) => [
        k,
        v !== null && typeof v === 'object' && !Array.isArray(v) &&
        actual[k] !== null && typeof actual[k] === 'object' && !Array.isArray(actual[k])
          ? { ...(actual[k] as Record<string, unknown>), ...(v as Record<string, unknown>) }
          : v,
      ]),
    ),
  };
});;
vi.mock('../storage/quota.js', async (importOriginal) => {
  const actual = (await importOriginal()) as Record<string, unknown>;
  const overrides = {

      getSettings: mockGetSettingsHoisted,
      saveSettings: mockSaveSettingsHoisted,
      getOrCreateHmacSecret: mockGetOrCreateHmacSecretHoisted,
      exportHmacSigner: mockExportHmacSignerHoisted,
      API_KEY_FIELDS: [
          'obsidian_api_key',
          'gemini_api_key',
          'openai_api_key',
          'openai_2_api_key',
          'provider_api_key',
          'github_pat'
      ],
      Settings: {}

  } as Record<string, unknown>;
  return {
    ...actual,
    ...Object.fromEntries(
      Object.entries(overrides).map(([k, v]) => [
        k,
        v !== null && typeof v === 'object' && !Array.isArray(v) &&
        actual[k] !== null && typeof actual[k] === 'object' && !Array.isArray(actual[k])
          ? { ...(actual[k] as Record<string, unknown>), ...(v as Record<string, unknown>) }
          : v,
      ]),
    ),
  };
});;

// crypto モック
vi.mock('../crypto/index.js', () => ({
    computeHMAC: vi.fn(async (_secret: string, data: string) => 'hmac_' + Buffer.from(data).toString('base64').substring(0, 20)),
    encrypt: vi.fn(async (plaintext: string) => ({
        ciphertext: 'enc_' + Buffer.from(plaintext).toString('base64'),
        iv: 'test_iv'
    })),
    decryptData: vi.fn(async (data: any) => {
        if (data.ciphertext.startsWith('enc_')) {
            return Buffer.from(data.ciphertext.substring(4), 'base64').toString();
        }
        throw new Error('Decryption failed');
    }),
    deriveKey: vi.fn(async () => 'mock_key'),
    constantTimeCompare: vi.fn(async (a: string, b: string) => a === b),
    hashPasswordWithPBKDF2: vi.fn(async () => 'hashed'),
    verifyPasswordWithPBKDF2: vi.fn(async () => ({ isValid: true, needsRehash: false })),
    generateSalt: vi.fn(() => new Uint8Array(16).fill(42)),
    bytesToBase64: vi.fn((bytes: Uint8Array) => Buffer.from(bytes).toString('base64')),
    base64ToBytes: vi.fn((b64: string) => new Uint8Array(Buffer.from(b64, 'base64'))),
}));

import {
    EXPORT_VERSION,
    LEGACY_EXPORT_VERSION,
    ENCRYPTED_EXPORT_VERSION,
    validateExportData,
    getExportValidationError,
    isEncryptedExport,
    exportSettings,
    importSettings,
    exportEncryptedSettings,
    importEncryptedSettings,
    saveEncryptedExportToFile
} from '../settingsExportImport.js';

import * as cryptoModule from '../crypto/index.js';
import { settingsRepository } from '../storage/SettingsRepository.js';
import * as encryptionSession from '../storage/encryptionSession.js';
import { DEFAULT_SETTINGS } from '../storage/defaults.js';
import { API_KEY_FIELDS } from '../storage/settingsMigration.js';

function sanitizedFullSettings(overrides: Record<string, unknown> = {}): Record<string, unknown> {
    const settings: Record<string, unknown> = {
        ...(DEFAULT_SETTINGS as unknown as Record<string, unknown>),
    };
    for (const field of API_KEY_FIELDS) {
        delete settings[field];
    }
    return { ...settings, ...overrides };
}

function fullSettingsWithKeys(overrides: Record<string, unknown> = {}): Record<string, unknown> {
    return {
        ...(DEFAULT_SETTINGS as unknown as Record<string, unknown>),
        ...overrides,
    };
}

const { computeHMAC, decryptData, deriveKey } = vi.mocked(cryptoModule);
const { getAll: getSettings, setAll: saveSettings } = vi.mocked(settingsRepository);
const { getOrCreateHmacSecret } = vi.mocked(encryptionSession);

describe('settingsExportImport', () => {

    describe('定数', () => {
        test('keeps EXPORT_VERSION at 1.1.0 and LEGACY_EXPORT_VERSION at 1.0.0', () => {
            expect(EXPORT_VERSION).toBe('1.1.0');
            expect(LEGACY_EXPORT_VERSION).toBe('1.0.0');
        });
    });

    describe('validateExportData', () => {
        const validData = {
            version: '1.0.0',
            exportedAt: new Date().toISOString(),
            apiKeyExcluded: true,
            settings: sanitizedFullSettings()
        };

        test('returns true for valid data', () => {
            expect(validateExportData(validData)).toBe(true);
        });

        test('returns false for null', () => {
            expect(validateExportData(null)).toBe(false);
        });

        test('returns false for strings', () => {
            expect(validateExportData('string')).toBe(false);
        });

        test('returns false when version is missing', () => {
            const { version, ...noVersion } = validData;
            expect(validateExportData(noVersion)).toBe(false);
        });

        test('returns false when exportedAt is missing', () => {
            const { exportedAt, ...noDate } = validData;
            expect(validateExportData(noDate)).toBe(false);
        });

        test('returns false when settings is missing', () => {
            const { settings, ...noSettings } = validData;
            expect(validateExportData(noSettings)).toBe(false);
        });

        test('returns true without API key fields when apiKeyExcluded=true', () => {
            expect(validateExportData(validData)).toBe(true);
        });

        test('requires API keys when apiKeyExcluded=false', () => {
            const data = { ...validData, apiKeyExcluded: false };
            expect(validateExportData(data)).toBe(false);
        });

        test('returns true with API keys present when apiKeyExcluded=false', () => {
            const data = {
                ...validData,
                apiKeyExcluded: false,
                settings: sanitizedFullSettings({
                    obsidian_api_key: 'key',
                    gemini_api_key: 'key',
                    openai_api_key: 'key',
                    openai_2_api_key: 'key',
                    provider_api_key: 'key',
                    github_pat: 'key'
                })
            };
            expect(validateExportData(data)).toBe(true);
        });

        test('returns false when required fields are missing', () => {
            const incompleteSettings = { obsidian_protocol: 'http' };
            const data = { ...validData, settings: incompleteSettings };
            expect(validateExportData(data)).toBe(false);
        });
    });

    describe('isEncryptedExport', () => {
        test('returns true when encrypted: true', () => {
            expect(isEncryptedExport({ encrypted: true })).toBe(true);
        });

        test('returns false when encrypted: false', () => {
            expect(isEncryptedExport({ encrypted: false })).toBe(false);
        });

        test('returns false when the encrypted field is missing', () => {
            expect(isEncryptedExport({})).toBe(false);
        });

        test('returns false for null', () => {
            expect(isEncryptedExport(null)).toBe(false);
        });

        test('returns false for undefined', () => {
            expect(isEncryptedExport(undefined)).toBe(false);
        });

        test('returns false for strings', () => {
            expect(isEncryptedExport('encrypted')).toBe(false);
        });
    });

    describe('exportSettings', () => {
        test('creates a Blob and generates a download link', async () => {
            // document モック
            const mockLink = {
                href: '',
                download: '',
                style: { display: '' },
                click: vi.fn()
            };
            const createElementSpy = vi.spyOn(document, 'createElement').mockReturnValue(mockLink as any);
            const appendChildSpy = vi.spyOn(document.body, 'appendChild').mockImplementation(() => mockLink as any);
            const removeChildSpy = vi.spyOn(document.body, 'removeChild').mockImplementation(() => mockLink as any);

            await exportSettings();

            expect(createElementSpy).toHaveBeenCalledWith('a');
            expect(mockLink.click).toHaveBeenCalled();
            expect(appendChildSpy).toHaveBeenCalled();
            expect(removeChildSpy).toHaveBeenCalled();

            createElementSpy.mockRestore();
            appendChildSpy.mockRestore();
            removeChildSpy.mockRestore();
        });
    });

    describe('importSettings', () => {
        test('rejects files without a signature', async () => {
            const data = JSON.stringify({
                version: '1.0.0',
                exportedAt: new Date().toISOString(),
                settings: {},
                apiKeyExcluded: true
            });

            const result = await importSettings(data);
            expect(result).toBeNull();
        });

        test('imports a valid signed file', async () => {
            const exportData = {
                version: '1.0.0',
                exportedAt: new Date().toISOString(),
                apiKeyExcluded: true,
                settings: sanitizedFullSettings()
            };

            // 署名を計算
            const { signature, ...dataForSig } = exportData as any;
            const dataJson = JSON.stringify(dataForSig, null, 2);
            const computedSig = await computeHMAC('test_hmac_secret', dataJson);

            const signedData = { ...exportData, signature: computedSig };
            const result = await importSettings(JSON.stringify(signedData));

            expect(result).not.toBeNull();
        });

        test('round-trips the daily filename template in a 1.1.0 export (PBI 2026-12-03-02)', async () => {
            const exportData = {
                version: EXPORT_VERSION,
                exportedAt: new Date().toISOString(),
                apiKeyExcluded: true,
                settings: sanitizedFullSettings({ obsidian_daily_filename: 'YYYY-MM-DD-Yasumaro' })
            };

            const { signature, ...dataForSig } = exportData as any;
            const dataJson = JSON.stringify(dataForSig, null, 2);
            const computedSig = await computeHMAC('test_hmac_secret', dataJson);

            const signedData = { ...exportData, signature: computedSig };
            const result = await importSettings(JSON.stringify(signedData));

            expect(result).not.toBeNull();
            expect(result?.obsidian_daily_filename).toBe('YYYY-MM-DD-Yasumaro');
        });

        test('still imports an older 1.1.0 backup without the daily filename key (additive)', async () => {
            const settings = sanitizedFullSettings();
            delete settings['obsidian_daily_filename'];
            const exportData = {
                version: EXPORT_VERSION,
                exportedAt: new Date().toISOString(),
                apiKeyExcluded: true,
                settings
            };

            const { signature, ...dataForSig } = exportData as any;
            const dataJson = JSON.stringify(dataForSig, null, 2);
            const computedSig = await computeHMAC('test_hmac_secret', dataJson);

            const signedData = { ...exportData, signature: computedSig };
            const result = await importSettings(JSON.stringify(signedData));

            expect(result).not.toBeNull();
        });

        test('does not fire missing_required_key when only additive keys are absent (classification SSOT boundary, PBI 2026-12-05-06)', () => {
            // openai_official_model と obsidian_daily_filename は分類 SSOT
            // (settingsClassification.ts) で additive にタグされている。旧 1.1.0
            // バックアップにはこの 2 キーが欠けているため、required 化すると
            // PBI 2026-12-03-02 で解消された事故が再発する。
            const settings = sanitizedFullSettings();
            delete settings['openai_official_model'];
            delete settings['obsidian_daily_filename'];
            const error = getExportValidationError({
                version: EXPORT_VERSION,
                exportedAt: new Date().toISOString(),
                apiKeyExcluded: true,
                settings
            });
            expect(error).toBeNull();
        });

        test('still fires missing_required_key when a required key is absent (boundary the other way)', () => {
            const settings = sanitizedFullSettings();
            delete settings['ai_provider'];
            const error = getExportValidationError({
                version: EXPORT_VERSION,
                exportedAt: new Date().toISOString(),
                apiKeyExcluded: true,
                settings
            });
            expect(error).not.toBeNull();
            expect(error?.reason).toBe('missing_required_key');
            expect(error?.field).toBe('settings.ai_provider');
        });

        test('rejects a payload whose daily filename template is unsafe (review follow-up)', async () => {
            const exportData = {
                version: EXPORT_VERSION,
                exportedAt: new Date().toISOString(),
                apiKeyExcluded: true,
                settings: sanitizedFullSettings({ obsidian_daily_filename: '../escape' })
            };

            const { signature, ...dataForSig } = exportData as any;
            const dataJson = JSON.stringify(dataForSig, null, 2);
            const computedSig = await computeHMAC('test_hmac_secret', dataJson);

            const signedData = { ...exportData, signature: computedSig };
            // 保存時バリデーションで拒否される値が import を経由して持ち込まれると
            // 記録ごとに throw になるため、import 時に fail-closed で拒否する。
            const result = await importSettings(JSON.stringify(signedData));

            expect(result).toBeNull();
        });

        test('rejects a legacy payload whose daily note path is unsafe (value check is format-agnostic)', async () => {
            const exportData = {
                version: LEGACY_EXPORT_VERSION,
                exportedAt: new Date().toISOString(),
                apiKeyExcluded: true,
                settings: sanitizedFullSettings({ obsidian_daily_path: '../escape' })
            };

            const { signature, ...dataForSig } = exportData as any;
            const dataJson = JSON.stringify(dataForSig, null, 2);
            const computedSig = await computeHMAC('test_hmac_secret', dataJson);

            const signedData = { ...exportData, signature: computedSig };
            const result = await importSettings(JSON.stringify(signedData));

            expect(result).toBeNull();
        });

        test('rejects a payload whose local markdown export folder is unsafe (PBI 2026-12-04-01)', async () => {
            const exportData = {
                version: EXPORT_VERSION,
                exportedAt: new Date().toISOString(),
                apiKeyExcluded: true,
                settings: sanitizedFullSettings({ local_markdown_export_path: '../Escape' })
            };

            const { signature, ...dataForSig } = exportData as any;
            const dataJson = JSON.stringify(dataForSig, null, 2);
            const computedSig = await computeHMAC('test_hmac_secret', dataJson);

            const signedData = { ...exportData, signature: computedSig };
            // 保存時バリデーションで拒否される値が import を経由して持ち込まれると
            // 書き出しごとに無音で既定フォルダへフォールバックするため、
            // unsafe_daily_note_path と同一の fail-closed 方針で拒否する。
            const result = await importSettings(JSON.stringify(signedData));

            expect(result).toBeNull();
        });

        test('rejects a legacy payload whose local markdown export folder is unsafe (value check is format-agnostic)', async () => {
            const exportData = {
                version: LEGACY_EXPORT_VERSION,
                exportedAt: new Date().toISOString(),
                apiKeyExcluded: true,
                settings: sanitizedFullSettings({ local_markdown_export_path: '../Escape' })
            };

            const { signature, ...dataForSig } = exportData as any;
            const dataJson = JSON.stringify(dataForSig, null, 2);
            const computedSig = await computeHMAC('test_hmac_secret', dataJson);

            const signedData = { ...exportData, signature: computedSig };
            const result = await importSettings(JSON.stringify(signedData));

            expect(result).toBeNull();
        });

        test('returns null for invalid JSON', async () => {
            const result = await importSettings('not json');
            expect(result).toBeNull();
        });

        test('rejects a settings file with a forged signature', async () => {
            // VULN-009 fix: forged signature must never pass signature verification
            const forged = JSON.stringify({ settings: {}, signature: 'fake', apiKeyExcluded: false });
            const result = await importSettings(forged);
            expect(result).toBeNull();
        });

        test('returns null when structure validation fails', async () => {
            const data = { version: '1.0.0', exportedAt: 'now', settings: {} };
            const sig = await computeHMAC('test_hmac_secret', JSON.stringify(data, null, 2));

            const result = await importSettings(JSON.stringify({ ...data, signature: sig }));
            expect(result).toBeNull();
        });

        test('force-imports on confirm approval after signature verification failure', async () => {
            (global as any).confirm = vi.fn(() => true);

            const exportData = {
                version: '1.0.0',
                exportedAt: new Date().toISOString(),
                apiKeyExcluded: true,
                settings: sanitizedFullSettings()
            };

            const signedData = { ...exportData, signature: 'wrong_signature' };
            const result = await importSettings(JSON.stringify(signedData));

            // VULN-009 fix: signature mismatch always returns null, no confirm() dialog
            expect(result).toBeNull();
            expect(global.confirm).not.toHaveBeenCalled();
        });

        test('returns null immediately without confirm on signature verification failure (VULN-009)', async () => {
            const exportData = {
                version: '1.0.0',
                exportedAt: new Date().toISOString(),
                apiKeyExcluded: true,
                settings: sanitizedFullSettings()
            };

            const signedData = { ...exportData, signature: 'wrong_signature' };
            const result = await importSettings(JSON.stringify(signedData));

            expect(result).toBeNull();
            expect(global.confirm).not.toHaveBeenCalled();
        });

        test('saves API keys included when apiKeyExcluded=false', async () => {
            const exportData = {
                version: '1.0.0',
                exportedAt: new Date().toISOString(),
                apiKeyExcluded: false,
                settings: fullSettingsWithKeys({
                    obsidian_api_key: 'key1',
                    gemini_api_key: 'key2',
                    openai_api_key: 'key3',
                    openai_2_api_key: 'key4',
                    provider_api_key: 'key5',
                    github_pat: 'key6'
                })
            };

            const { signature, ...dataForSig } = exportData as any;
            const dataJson = JSON.stringify(dataForSig, null, 2);
            const computedSig = await computeHMAC('test_hmac_secret', dataJson);

            const signedData = { ...exportData, signature: computedSig };
            const result = await importSettings(JSON.stringify(signedData));

            expect(result).not.toBeNull();
            expect(saveSettings).toHaveBeenCalled();
        });
    });

    describe('exportEncryptedSettings', () => {
        test('returns encrypted data', async () => {
            const result = await exportEncryptedSettings('master_password');

            expect(result.success).toBe(true);
            expect(result.encryptedData).toBeDefined();
            expect(result.encryptedData?.encrypted).toBe(true);
            expect(result.encryptedData?.version).toBe(ENCRYPTED_EXPORT_VERSION);
            expect(result.encryptedData?.ciphertext).toBeDefined();
            expect(result.encryptedData?.iv).toBeDefined();
            expect(result.encryptedData?.hmac).toBeDefined();
            expect(result.encryptedData?.salt).toBeDefined();
        });

        test('excludes provider_api_key and github_pat from export', async () => {
            const result = await exportEncryptedSettings('master_password');

            expect(result.success).toBe(true);
            const ciphertext = result.encryptedData!.ciphertext;
            const decrypted = JSON.parse(
                Buffer.from(ciphertext.substring(4), 'base64').toString()
            );

            expect(decrypted.settings.provider_api_key).toBeUndefined();
            expect(decrypted.settings.github_pat).toBeUndefined();
            expect(decrypted.settings.obsidian_api_key).toBeUndefined();
            expect(decrypted.settings.gemini_api_key).toBeUndefined();
        });

        test('returns success=false with an error message on failure', async () => {
            getSettings.mockRejectedValueOnce(new Error('Storage error'));

            const result = await exportEncryptedSettings('master_password');

            expect(result.success).toBe(false);
            expect(result.error).toBe('Storage error');

            getSettings.mockImplementation(getSettings.getMockImplementation()!);
        });
    });

    describe('importEncryptedSettings', () => {
        test('returns null for unencrypted data', async () => {
            const data = JSON.stringify({ encrypted: false });
            const result = await importEncryptedSettings(data, 'password');
            expect(result).toBeNull();
        });

        test('returns null for invalid JSON', async () => {
            const result = await importEncryptedSettings('invalid', 'password');
            expect(result).toBeNull();
        });

        test('decrypts and imports valid encrypted data', async () => {
            const sanitizedSettings = sanitizedFullSettings();

            const exportData = {
                version: '1.0.0',
                exportedAt: new Date().toISOString(),
                settings: sanitizedSettings,
                apiKeyExcluded: true,
            };
            const json = JSON.stringify(exportData, null, 2);

            const hmacSecret = await getOrCreateHmacSecret();
            const hmac = await computeHMAC(hmacSecret, json);

            const encryptedData = {
                encrypted: true,
                version: '1.0.0',
                exportedAt: new Date().toISOString(),
                ciphertext: 'enc_' + Buffer.from(json).toString('base64'),
                iv: 'test_iv',
                hmac: hmac,
                salt: Buffer.from(new Uint8Array(16).fill(42)).toString('base64'),
            };

            const result = await importEncryptedSettings(JSON.stringify(encryptedData), 'password');
            expect(result).not.toBeNull();
            expect(saveSettings).toHaveBeenCalled();
        });

        test('returns null when rejecting via confirm on HMAC verification failure', async () => {
            (global as any).confirm = vi.fn(() => false);

            const encryptedData = {
                encrypted: true,
                version: '1.0.0',
                exportedAt: new Date().toISOString(),
                ciphertext: 'enc_' + Buffer.from(JSON.stringify({
                    version: '1.0.0',
                    exportedAt: new Date().toISOString(),
                    settings: {},
                    apiKeyExcluded: true
                })).toString('base64'),
                iv: 'test_iv',
                hmac: 'wrong_hmac',
                salt: Buffer.from(new Uint8Array(16).fill(42)).toString('base64'),
            };

            const result = await importEncryptedSettings(JSON.stringify(encryptedData), 'password');
            // VULN-010 fix: HMAC mismatch always returns null, no confirm() dialog
            expect(result).toBeNull();
            expect(global.confirm).not.toHaveBeenCalled();
        });

        test('returns null immediately without confirm on HMAC verification failure (VULN-010)', async () => {
            const settings = {
                obsidian_protocol: 'http',
                obsidian_port: '27123',
                min_visit_duration: 10,
                min_scroll_depth: 25,
                gemini_model: 'gemini-pro',
                obsidian_daily_path: 'Daily',
                ai_provider: 'gemini',
                openai_base_url: '',
                openai_model: '',
                openai_2_base_url: '',
                openai_2_model: '',
                domain_whitelist: [],
                domain_blacklist: [],
                domain_filter_mode: 'whitelist',
                privacy_mode: 'off',
                pii_confirmation_ui: false,
                pii_sanitize_logs: false,
                ublock_rules: {},
                ublock_sources: [],
                ublock_format_enabled: false,
                simple_format_enabled: false
            };

            const exportData = {
                version: '1.0.0',
                exportedAt: new Date().toISOString(),
                settings,
                apiKeyExcluded: true,
            };
            const json = JSON.stringify(exportData, null, 2);

            const encryptedData = {
                encrypted: true,
                version: '1.0.0',
                exportedAt: new Date().toISOString(),
                ciphertext: 'enc_' + Buffer.from(json).toString('base64'),
                iv: 'test_iv',
                hmac: 'wrong_hmac',
                salt: Buffer.from(new Uint8Array(16).fill(42)).toString('base64'),
            };

            const result = await importEncryptedSettings(JSON.stringify(encryptedData), 'password');
            // VULN-010 fix: HMAC mismatch always returns null
            expect(result).toBeNull();
            expect(global.confirm).not.toHaveBeenCalled();
            expect(saveSettings).not.toHaveBeenCalled();
        });

        test('returns null when decrypted-data structure validation fails', async () => {
            const invalidExportData = { invalid: 'data' };
            const json = JSON.stringify(invalidExportData);

            const hmacSecret = await getOrCreateHmacSecret();
            const hmac = await computeHMAC(hmacSecret, json);

            const encryptedData = {
                encrypted: true,
                version: '1.0.0',
                exportedAt: new Date().toISOString(),
                ciphertext: 'enc_' + Buffer.from(json).toString('base64'),
                iv: 'test_iv',
                hmac: hmac,
                salt: Buffer.from(new Uint8Array(16).fill(42)).toString('base64'),
            };

            const result = await importEncryptedSettings(JSON.stringify(encryptedData), 'password');
            expect(result).toBeNull();
        });

        test('saves API keys included when apiKeyExcluded=false', async () => {
            const settings = fullSettingsWithKeys({
                obsidian_api_key: 'key1',
                gemini_api_key: 'key2',
                openai_api_key: 'key3',
                openai_2_api_key: 'key4'
            });

            const exportData = {
                version: '1.0.0',
                exportedAt: new Date().toISOString(),
                settings,
                apiKeyExcluded: false,
            };
            const json = JSON.stringify(exportData, null, 2);

            const hmacSecret = await getOrCreateHmacSecret();
            const hmac = await computeHMAC(hmacSecret, json);

            const encryptedData = {
                encrypted: true,
                version: '1.0.0',
                exportedAt: new Date().toISOString(),
                ciphertext: 'enc_' + Buffer.from(json).toString('base64'),
                iv: 'test_iv',
                hmac: hmac,
                salt: Buffer.from(new Uint8Array(16).fill(42)).toString('base64'),
            };

            const result = await importEncryptedSettings(JSON.stringify(encryptedData), 'password');
            expect(result).not.toBeNull();
            expect(result?.obsidian_api_key).toBe('key1');
        });
    });

    describe('saveEncryptedExportToFile', () => {
        test('creates a Blob and generates a download link', async () => {
            const mockLink = {
                href: '',
                download: '',
                style: { display: '' },
                click: vi.fn()
            };
            const createElementSpy = vi.spyOn(document, 'createElement').mockReturnValue(mockLink as any);
            const appendChildSpy = vi.spyOn(document.body, 'appendChild').mockImplementation(() => mockLink as any);
            const removeChildSpy = vi.spyOn(document.body, 'removeChild').mockImplementation(() => mockLink as any);

            await saveEncryptedExportToFile({
                encrypted: true,
                version: '1.0.0',
                exportedAt: new Date().toISOString(),
                ciphertext: 'test',
                iv: 'test',
                hmac: 'test',
                salt: 'test'
            });

            expect(mockLink.click).toHaveBeenCalled();
            expect(mockLink.download).toContain('encrypted');

            createElementSpy.mockRestore();
            appendChildSpy.mockRestore();
            removeChildSpy.mockRestore();
        });
    });
});
