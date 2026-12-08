// @vitest-environment wasm-quickjs-dom
/**
 * masterPassword-forgot-i18n.test.ts (PBI 2026-12-09-04)
 * Forgot (master-password removal) wording must come from locale keys so
 * English-locale users can read the irreversible operation. Outside-In:
 * this file is RED before the rewire (labels are hard-coded Japanese) and
 * GREEN after (every state resolves through getMessageOr / data-i18n).
 */
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';

vi.mock('../../utils/i18n.js', async () => {
  const { mockGetMessage: i18nMock } = await import('../../../testDir/i18nMock.js');
  const getMessage = vi.fn((key: string) => `i18n_${key}`);
  return i18nMock(getMessage);
});

vi.mock('../../utils/ui/settingsUiHelper.js', () => ({
  showStatus: vi.fn(),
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

vi.mock('../../utils/storage/encryptionSession.js', () => ({
  setMasterPassword: vi.fn(),
  changeMasterPassword: vi.fn(),
  removeMasterPassword: vi.fn(),
  recoverForgotMasterPassword: vi.fn(),
  verifyMasterPasswordWithRehash: vi.fn(),
  isMasterPasswordEnabled: vi.fn(),
  ReencryptionAbortedError: class ReencryptionAbortedError extends Error {
    fields: readonly string[];
    constructor(fields: readonly string[]) {
      super(`ReencryptionAbortedError: ${fields.length} field(s)`);
      this.name = 'ReencryptionAbortedError';
      this.fields = fields;
    }
  },
  MasterPasswordAlreadySetError: class MasterPasswordAlreadySetError extends Error {},
  PendingRotationMismatchError: class PendingRotationMismatchError extends Error {},
  RotationInProgressError: class RotationInProgressError extends Error {},
}));

vi.mock('../../utils/masterPasswordUiCore.js', () => ({
  validateAndSetPasswordErrors: vi.fn().mockReturnValue(false),
  validateAndSetMatchErrors: vi.fn().mockReturnValue(false),
  updatePasswordStrengthDisplay: vi.fn(),
}));

vi.mock('../../utils/rateLimiter.js', () => ({
  checkRateLimit: vi.fn().mockResolvedValue({ success: true }),
  recordFailedAttempt: vi.fn().mockResolvedValue(undefined),
  resetFailedAttempts: vi.fn().mockResolvedValue(undefined),
}));

vi.mock('../../utils/ui/confirmDialog.js', () => ({
  showConfirmDialog: vi.fn(),
  showAlertDialog: vi.fn(),
}));

vi.stubGlobal('chrome', {
  storage: {
    local: {
      get: vi.fn(),
      set: vi.fn(),
      remove: vi.fn(),
    },
    session: {
      get: vi.fn(() => Promise.resolve({})),
      set: vi.fn(() => Promise.resolve()),
      remove: vi.fn(() => Promise.resolve()),
    },
  },
});

import { showStatus } from '../../utils/ui/settingsUiHelper.js';
import {
  recoverForgotMasterPassword as recoverService,
  isMasterPasswordEnabled,
} from '../../utils/storage/encryptionSession.js';
import { showConfirmDialog } from '../../utils/ui/confirmDialog.js';
import { MasterPasswordController } from '../masterPassword.js';
import { drainMacrotask, waitForMock } from '../../../testDir/waitPolicy.js';

function setupForgotDOM(): void {
  document.body.innerHTML = [
    '<input type="checkbox" id="masterPasswordEnabled" />',
    '<div id="masterPasswordOptions"></div>',
    '<div id="masterPasswordWarning"></div>',
    '<button id="setMasterPasswordNowBtn"></button>',
    '<button id="changeMasterPassword"></button>',
    '<button id="forgotMasterPasswordBtn"></button>',
  ].join('\n');
}

beforeEach(() => {
  vi.clearAllMocks();
  setupForgotDOM();
  vi.mocked(isMasterPasswordEnabled).mockResolvedValue(true);
});

describe('masterPassword forgot wording comes from locale keys (PBI 2026-12-09-04)', () => {
  it('initial button label resolves through the forgotMasterPassword key', () => {
    const controller = new MasterPasswordController();
    controller.initEventListeners();
    const btn = document.getElementById('forgotMasterPasswordBtn') as HTMLButtonElement;
    expect(btn.textContent).toBe('i18n_forgotMasterPassword');
  });

  it('armed confirm label resolves through the forgotMasterPasswordConfirm key', async () => {
    const controller = new MasterPasswordController();
    controller.initEventListeners();
    const btn = document.getElementById('forgotMasterPasswordBtn') as HTMLButtonElement;
    btn.click();
    await drainMacrotask();
    expect(btn.textContent).toBe('i18n_forgotMasterPasswordConfirm');
  });

  it('declining the confirm dialog restores the SAME key-derived label (no second copy)', async () => {
    const controller = new MasterPasswordController();
    controller.initEventListeners();
    vi.mocked(showConfirmDialog).mockResolvedValue(false);
    const btn = document.getElementById('forgotMasterPasswordBtn') as HTMLButtonElement;
    const initial = btn.textContent;
    expect(initial).toBe('i18n_forgotMasterPassword');

    btn.click();
    await drainMacrotask();
    btn.click();
    await waitForMock(() => expect(showConfirmDialog).toHaveBeenCalledTimes(1));
    await drainMacrotask();

    expect(recoverService).not.toHaveBeenCalled();
    expect(btn.textContent).toBe(initial);
  });

  it('confirm dialog message resolves through the forgotMasterPasswordDialogMessage key', async () => {
    const controller = new MasterPasswordController();
    controller.initEventListeners();
    vi.mocked(showConfirmDialog).mockResolvedValue(true);
    vi.mocked(recoverService).mockResolvedValue(undefined);
    const btn = document.getElementById('forgotMasterPasswordBtn') as HTMLButtonElement;
    btn.click();
    await drainMacrotask();
    btn.click();
    await waitForMock(() => expect(showConfirmDialog).toHaveBeenCalledTimes(1));
    expect(showConfirmDialog).toHaveBeenCalledWith(
      expect.objectContaining({ message: 'i18n_forgotMasterPasswordDialogMessage', dangerous: true }),
    );
  });

  it('done status resolves through the forgotMasterPasswordDone key', async () => {
    const controller = new MasterPasswordController();
    controller.initEventListeners();
    vi.mocked(showConfirmDialog).mockResolvedValue(true);
    vi.mocked(recoverService).mockResolvedValue(undefined);
    const btn = document.getElementById('forgotMasterPasswordBtn') as HTMLButtonElement;
    btn.click();
    await drainMacrotask();
    btn.click();
    await waitForMock(() => expect(recoverService).toHaveBeenCalledTimes(1));
    await drainMacrotask();
    expect(showStatus).toHaveBeenCalledWith('status', 'i18n_forgotMasterPasswordDone', 'success');
  });
});

describe('forgot locale dictionaries (PBI 2026-12-09-04)', () => {
  const enMessages = JSON.parse(
    readFileSync(resolve(process.cwd(), 'public/_locales/en/messages.json'), 'utf-8'),
  ) as Record<string, { message: string }>;
  const jaMessages = JSON.parse(
    readFileSync(resolve(process.cwd(), 'public/_locales/ja/messages.json'), 'utf-8'),
  ) as Record<string, { message: string }>;

  it('Japanese wording is byte-identical to the previous hard-coded strings', () => {
    expect(jaMessages['forgotMasterPassword']?.message).toBe(
      'パスワードを忘れた場合（保護とAPIキーを削除）',
    );
    expect(jaMessages['forgotMasterPasswordDesc']?.message).toBe(
      '旧パスなしでの維持はできません。保護の認証記録とAPIキーのみ削除し、他の設定は残します。削除後にAPIキーを再入力してください。',
    );
    expect(jaMessages['forgotMasterPasswordConfirm']?.message).toBe(
      '本当に削除しますか? もう一度押すと保護とAPIキーを削除します',
    );
    expect(jaMessages['forgotMasterPasswordDialogMessage']?.message).toBe(
      '保護とAPIキーを削除します。この操作は元に戻せません。APIキーは再入力が必要です。実行しますか?',
    );
    expect(jaMessages['forgotMasterPasswordDone']?.message).toBe(
      '保護を無効化しAPIキーを削除しました。APIキーを再入力してください。旧パスなしでの維持はできません。',
    );
  });

  it('English wording is English (no Japanese left) for every forgot state', () => {
    for (const key of [
      'forgotMasterPassword',
      'forgotMasterPasswordDesc',
      'forgotMasterPasswordConfirm',
      'forgotMasterPasswordDialogMessage',
      'forgotMasterPasswordDone',
    ]) {
      const message = enMessages[key]?.message;
      expect(message, `en key missing: ${key}`).toBeTruthy();
      // eslint-disable-next-line no-control-regex
      expect(message, `en key still Japanese: ${key}`).not.toMatch(
        // eslint-disable-next-line no-misleading-character-class
        /[぀-ヿ一-鿿（）]/,
      );
    }
    expect(enMessages['forgotMasterPassword']?.message).toMatch(/forgot/i);
    expect(enMessages['forgotMasterPasswordDone']?.message).toMatch(/re-enter/i);
  });
});
