// @vitest-environment wasm-quickjs-dom
/**
 * encryptOnExport-wiring.test.ts
 * PBI 2026-12-09-01: 「エクスポート時に暗号化」チェックと保存値・分岐の結合。
 *
 * E2E の代替として統合テストで固定する (PBI 2026-12-03-01/02 の前例に従い、
 * 実行環境の制約をレポートに記録する)。
 * - 表示: loadSettings が保存値 (true/false/未保存→既定オン) を反映する
 * - 保存: チェック操作が settingsRepository.set に届く (失敗時は表示を戻す)
 * - 分岐: 未保存値 + 保護有効でエクスポートすると暗号化経路に入る
 * - 既定: DEFAULT_SETTINGS の既定値が true である
 */
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { waitForMock } from '../../../testDir/waitPolicy.js';

const hoisted = vi.hoisted(() => ({
  mockGetAll: vi.fn(),
  mockSet: vi.fn(),
  mockShowStatus: vi.fn(),
  mockExportEncryptedSettings: vi.fn(),
  mockSaveEncryptedExportToFile: vi.fn(),
  mockExportSettings: vi.fn(),
  mockIsEncryptOnExportEnabled: vi.fn(),
}));

// 共有述語 (PBI 2026-12-18-01) を spy で包む。実装は本物をそのまま使うので
// 既存 9 件の意味は変わらず、両経路が述語を通ったことを呼び出し回数で示せる。
vi.mock('../../utils/storage/encryptOnExportPolicy.js', async (importOriginal) => {
  const actual =
    await importOriginal<typeof import('../../utils/storage/encryptOnExportPolicy.js')>();
  hoisted.mockIsEncryptOnExportEnabled.mockImplementation(actual.isEncryptOnExportEnabled);
  return {
    ...actual,
    isEncryptOnExportEnabled: hoisted.mockIsEncryptOnExportEnabled,
  };
});

vi.mock('../../utils/storage/SettingsRepository.js', () => ({
  settingsRepository: {
    getAll: hoisted.mockGetAll,
    set: hoisted.mockSet,
    setAll: vi.fn(),
    getMany: vi.fn(),
    clearCache: vi.fn(),
  },
}));

vi.mock('../../utils/i18n.js', async () => {
  const { mockGetMessage: i18nMock } = await import('../../../testDir/i18nMock.js');
  const getMessage = vi.fn((key: string) => `i18n_${key}`);
  return i18nMock(getMessage);
});

vi.mock('../../utils/ui/settingsUiHelper.js', () => ({
  showStatus: hoisted.mockShowStatus,
}));

vi.mock('../../utils/ui/focusTrap.js', () => ({
  focusTrapManager: {
    trap: vi.fn().mockReturnValue('trap-id'),
    release: vi.fn(),
  },
}));

vi.mock('../../utils/masterPassword.js', () => ({
  calculatePasswordStrength: vi.fn(),
  validatePasswordRequirements: vi.fn(),
  validatePasswordMatch: vi.fn(),
  PasswordStrength: { WEAK: 'weak', MEDIUM: 'medium', STRONG: 'strong' },
}));

vi.mock('../../utils/rateLimiter.js', () => ({
  checkRateLimit: vi.fn(),
  recordFailedAttempt: vi.fn(),
  resetFailedAttempts: vi.fn(),
}));

vi.mock('../../utils/storage/encryptionSession.js', () => ({
  setMasterPassword: vi.fn(),
  changeMasterPassword: vi.fn(),
  removeMasterPassword: vi.fn(),
  verifyMasterPasswordWithRehash: vi.fn(),
  isMasterPasswordEnabled: vi.fn().mockResolvedValue(true),
  ReencryptionAbortedError: class ReencryptionAbortedError extends Error {
    fields: readonly string[] = [];
  },
  MasterPasswordAlreadySetError: class MasterPasswordAlreadySetError extends Error {},
  PendingRotationMismatchError: class PendingRotationMismatchError extends Error {},
  RotationInProgressError: class RotationInProgressError extends Error {},
}));

vi.mock('../../utils/settingsExportImport.js', () => ({
  exportSettings: hoisted.mockExportSettings,
  validateExportData: vi.fn().mockReturnValue(true),
  exportEncryptedSettings: hoisted.mockExportEncryptedSettings,
  importEncryptedSettings: vi.fn(),
  saveEncryptedExportToFile: hoisted.mockSaveEncryptedExportToFile,
  isEncryptedExport: vi.fn().mockReturnValue(false),
}));

vi.mock('../../utils/ui/confirmDialog.js', () => ({
  showConfirmDialog: vi.fn().mockResolvedValue(true),
  showAlertDialog: vi.fn().mockResolvedValue(undefined),
}));

vi.mock('../settings/domainFilter.js', () => ({
  loadDomainSettings: vi.fn().mockResolvedValue(undefined),
}));
vi.mock('../settings/privacySettings.js', () => ({
  loadPrivacySettings: vi.fn().mockResolvedValue(undefined),
}));
vi.mock('../settings/contentSettings.js', () => ({
  loadContentSettings: vi.fn().mockResolvedValue(undefined),
}));
vi.mock('../settings/trustSettings.js', () => ({
  loadTrustSettings: vi.fn().mockResolvedValue(undefined),
}));

function buildMasterPasswordDom(): void {
  document.body.innerHTML = [
    '<input type="checkbox" id="masterPasswordEnabled" />',
    '<div id="masterPasswordOptions"></div>',
    '<div id="masterPasswordWarning" class="field-warning hidden"></div>',
    '<input type="checkbox" id="encryptOnExport" />',
  ].join('\n');
}

describe('encryptOnExport wiring (PBI 2026-12-09-01)', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    document.body.innerHTML = '';
  });

  it('既定値がオンである (保存値がない利用者は暗号化される)', async () => {
    const { DEFAULT_SETTINGS } = await import('../../utils/storage/defaults.js');
    const { StorageKeys } = await import('../../utils/storage/types.js');
    expect(DEFAULT_SETTINGS[StorageKeys.MP_ENCRYPT_ON_EXPORT]).toBe(true);
  });

  it('保存値 true を表示に反映する', async () => {
    hoisted.mockGetAll.mockResolvedValue({ mp_encrypt_on_export: true });
    buildMasterPasswordDom();
    const { MasterPasswordController } = await import('../masterPassword.js');
    const controller = new MasterPasswordController();
    await controller.loadSettings();
    expect((document.getElementById('encryptOnExport') as HTMLInputElement).checked).toBe(true);
  });

  it('保存値 false を表示に反映する (開き直してもオフのまま)', async () => {
    hoisted.mockGetAll.mockResolvedValue({ mp_encrypt_on_export: false });
    buildMasterPasswordDom();
    const { MasterPasswordController } = await import('../masterPassword.js');
    const controller = new MasterPasswordController();
    await controller.loadSettings();
    expect((document.getElementById('encryptOnExport') as HTMLInputElement).checked).toBe(false);
  });

  it('未保存値はオン表示になる (既定オン)', async () => {
    hoisted.mockGetAll.mockResolvedValue({});
    buildMasterPasswordDom();
    const { MasterPasswordController } = await import('../masterPassword.js');
    const controller = new MasterPasswordController();
    await controller.loadSettings();
    expect((document.getElementById('encryptOnExport') as HTMLInputElement).checked).toBe(true);
  });

  it('チェック操作を保存する', async () => {
    hoisted.mockGetAll.mockResolvedValue({ mp_encrypt_on_export: true });
    hoisted.mockSet.mockResolvedValue(undefined);
    buildMasterPasswordDom();
    const { MasterPasswordController } = await import('../masterPassword.js');
    const controller = new MasterPasswordController();
    controller.initEventListeners();
    const cb = document.getElementById('encryptOnExport') as HTMLInputElement;
    cb.checked = false;
    cb.dispatchEvent(new Event('change'));
    await waitForMock(() => expect(hoisted.mockSet).toHaveBeenCalled());
    expect(hoisted.mockSet).toHaveBeenCalledWith('mp_encrypt_on_export', false);
  });

  it('保存に失敗したら表示を戻して状態に知らせる', async () => {
    hoisted.mockGetAll.mockResolvedValue({ mp_encrypt_on_export: true });
    hoisted.mockSet.mockRejectedValue(new Error('Storage error'));
    buildMasterPasswordDom();
    const { MasterPasswordController } = await import('../masterPassword.js');
    const controller = new MasterPasswordController();
    controller.initEventListeners();
    const cb = document.getElementById('encryptOnExport') as HTMLInputElement;
    cb.checked = false;
    cb.dispatchEvent(new Event('change'));
    await waitForMock(() => expect(hoisted.mockShowStatus).toHaveBeenCalled());
    expect(cb.checked).toBe(true);
    expect(hoisted.mockShowStatus).toHaveBeenCalledWith(
      'status',
      expect.stringContaining('Storage error'),
      'error'
    );
  });

  it('未保存値 + 保護有効でエクスポートすると暗号化経路に入る', async () => {
    hoisted.mockGetAll.mockResolvedValue({ mp_protection_enabled: true });
    hoisted.mockExportEncryptedSettings.mockResolvedValue({
      success: true,
      encryptedData: { ciphertext: 'test' },
    });
    const { handleExport } = await import('../../utils/settingsExportImportUiCore.js');
    let authed = false;
    await handleExport(
      { showStatus: vi.fn() },
      (_type, action) => {
        authed = true;
        void action('password');
      }
    );
    expect(authed).toBe(true);
    expect(hoisted.mockExportEncryptedSettings).toHaveBeenCalledWith('password');
    expect(hoisted.mockSaveEncryptedExportToFile).toHaveBeenCalled();
    expect(hoisted.mockExportSettings).not.toHaveBeenCalled();
  });

  it('オフでは平文で保存し API キーを含まない経路に入る', async () => {
    hoisted.mockGetAll.mockResolvedValue({
      mp_protection_enabled: true,
      mp_encrypt_on_export: false,
    });
    const { handleExport } = await import('../../utils/settingsExportImportUiCore.js');
    let authed = false;
    await handleExport(
      { showStatus: vi.fn() },
      () => {
        authed = false;
      }
    );
    expect(authed).toBe(false);
    expect(hoisted.mockExportSettings).toHaveBeenCalled();
    expect(hoisted.mockExportEncryptedSettings).not.toHaveBeenCalled();
  });

  it('保護オフでは暗号化フラグがオンでも平文経路に入る', async () => {
    hoisted.mockGetAll.mockResolvedValue({
      mp_protection_enabled: false,
      mp_encrypt_on_export: true,
    });
    const { handleExport } = await import('../../utils/settingsExportImportUiCore.js');
    let authed = false;
    await handleExport(
      { showStatus: vi.fn() },
      () => {
        authed = true;
      }
    );
    expect(authed).toBe(false);
    expect(hoisted.mockExportSettings).toHaveBeenCalled();
    expect(hoisted.mockExportEncryptedSettings).not.toHaveBeenCalled();
    expect(hoisted.mockSaveEncryptedExportToFile).not.toHaveBeenCalled();
  });

  // PBI 2026-12-18-01: 表示 (loadSettings) と実行 (handleExport) が同じ述語を
  // 通ること。truth table を両経路に適用し、一致を 1 本で示す。
  it('表示と実行が同じ共有述語を通り、破損値でも両経路の暗号化可否が一致する', async () => {
    const { MasterPasswordController } = await import('../masterPassword.js');
    const { handleExport } = await import('../../utils/settingsExportImportUiCore.js');

    const cases: Array<[string, Record<string, unknown>]> = [
      ['未設定', {}],
      ['true', { mp_encrypt_on_export: true }],
      ['false', { mp_encrypt_on_export: false }],
      ["文字列 'false'", { mp_encrypt_on_export: 'false' }],
      ['null', { mp_encrypt_on_export: null }],
      ['0', { mp_encrypt_on_export: 0 }],
      ['{}', { mp_encrypt_on_export: {} }],
    ];

    for (const [label, stored] of cases) {
      const saved = { mp_protection_enabled: true, ...stored };

      // 表示経路
      vi.clearAllMocks();
      hoisted.mockGetAll.mockResolvedValue(saved);
      buildMasterPasswordDom();
      const controller = new MasterPasswordController();
      await controller.loadSettings();
      const displayed = (document.getElementById('encryptOnExport') as HTMLInputElement).checked;
      expect(
        hoisted.mockIsEncryptOnExportEnabled,
        `${label}: 表示経路が共有述語を通る`
      ).toHaveBeenCalledTimes(1);

      // 実行経路
      vi.clearAllMocks();
      hoisted.mockGetAll.mockResolvedValue(saved);
      hoisted.mockExportEncryptedSettings.mockResolvedValue({
        success: true,
        encryptedData: { ciphertext: 'test' },
      });
      let authOpened = false;
      await handleExport({ showStatus: vi.fn() }, (_type, action) => {
        authOpened = true;
        void action('password');
      });
      expect(
        hoisted.mockIsEncryptOnExportEnabled,
        `${label}: 実行経路が共有述語を通る`
      ).toHaveBeenCalledTimes(1);
      expect(authOpened, `${label}: 実行の暗号化可否が表示と一致する`).toBe(displayed);
    }
  });
});
