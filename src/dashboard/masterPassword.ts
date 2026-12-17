/**
 * masterPassword.ts
 * Master password settings management for the dashboard
 *
 * MasterPasswordController クラスとして実装し、DOM参照と状態を
 * インスタンスプロパティに集約する。テスト容易性を向上させる。
 */

import { getMessage, getMessageOr, getMessageWithSubstitutions } from '../utils/i18n.js';
import { showStatus } from '../utils/ui/settingsUiHelper.js';
import { errorMessage } from '../utils/errorUtils.js';
import {
  calculatePasswordStrength
} from '../utils/masterPassword.js';
import {
  setMasterPassword as setMasterPasswordService,
  changeMasterPassword as changeMasterPasswordService,
  removeMasterPassword as removeMasterPasswordService,
  recoverForgotMasterPassword as recoverForgotMasterPasswordService,
  verifyMasterPasswordWithRehash,
  isMasterPasswordEnabled,
  ReencryptionAbortedError,
  MasterPasswordAlreadySetError,
  PendingRotationMismatchError,
  RotationInProgressError,
} from '../utils/storage/encryptionSession.js';
import { settingsRepository } from '../utils/storage/SettingsRepository.js';
import { isEncryptOnExportEnabled } from '../utils/storage/encryptOnExportPolicy.js';
import { StorageKeys } from '../utils/storage/types.js';
import {
  validateAndSetPasswordErrors,
  validateAndSetMatchErrors,
  updatePasswordStrengthDisplay
} from '../utils/masterPasswordUiCore.js';
import { checkRateLimit, recordFailedAttempt, resetFailedAttempts } from '../utils/rateLimiter.js';
import { focusTrapManager } from '../utils/ui/focusTrap.js';
import { showConfirmDialog } from '../utils/ui/confirmDialog.js';
import { SplitBackupError, splitTooLargeBudgetFields } from './encryptedBackupSplitCodec.js';

/**
 * DOM要素の参照を保持するインターフェース。
 * テストで注入可能にする。
 */
export interface MasterPasswordDomRefs {
  masterPasswordEnabled: HTMLInputElement | null;
  masterPasswordOptions: HTMLElement | null;
  masterPasswordWarning: HTMLElement | null;
  encryptOnExport: HTMLInputElement | null;
  setMasterPasswordNowBtn: HTMLButtonElement | null;
  changeMasterPasswordBtn: HTMLButtonElement | null;
  forgotMasterPasswordBtn: HTMLButtonElement | null;
  passwordModal: HTMLElement | null;
  passwordModalTitle: HTMLElement | null;
  passwordModalDesc: HTMLElement | null;
  masterPasswordInput: HTMLInputElement | null;
  masterPasswordConfirm: HTMLInputElement | null;
  passwordStrengthError: HTMLElement | null;
  passwordMatchError: HTMLElement | null;
  passwordStrengthBar: HTMLElement | null;
  passwordStrengthText: HTMLElement | null;
  confirmPasswordGroup: HTMLElement | null;
  closePasswordModalBtn: HTMLButtonElement | null;
  cancelPasswordBtn: HTMLButtonElement | null;
  savePasswordBtn: HTMLButtonElement | null;
  passwordAuthModal: HTMLElement | null;
  masterPasswordAuthInput: HTMLInputElement | null;
  passwordAuthError: HTMLElement | null;
  passwordAuthProgress: HTMLElement | null;
  closePasswordAuthModalBtn: HTMLButtonElement | null;
  cancelPasswordAuthBtn: HTMLButtonElement | null;
  submitPasswordAuthBtn: HTMLButtonElement | null;
}

/**
 * デフォルトのDOM参照を解決する。
 */
function resolveDefaultDomRefs(): MasterPasswordDomRefs {
  return {
    masterPasswordEnabled: document.getElementById('masterPasswordEnabled') as HTMLInputElement | null,
    masterPasswordOptions: document.getElementById('masterPasswordOptions') as HTMLElement | null,
    masterPasswordWarning: document.getElementById('masterPasswordWarning') as HTMLElement | null,
    encryptOnExport: document.getElementById('encryptOnExport') as HTMLInputElement | null,
    setMasterPasswordNowBtn: document.getElementById('setMasterPasswordNowBtn') as HTMLButtonElement | null,
    changeMasterPasswordBtn: document.getElementById('changeMasterPassword') as HTMLButtonElement | null,
    forgotMasterPasswordBtn: document.getElementById('forgotMasterPasswordBtn') as HTMLButtonElement | null,
    passwordModal: document.getElementById('passwordModal') as HTMLElement | null,
    passwordModalTitle: document.getElementById('passwordModalTitle') as HTMLElement | null,
    passwordModalDesc: document.getElementById('passwordModalDesc') as HTMLElement | null,
    masterPasswordInput: document.getElementById('masterPasswordInput') as HTMLInputElement | null,
    masterPasswordConfirm: document.getElementById('masterPasswordConfirm') as HTMLInputElement | null,
    passwordStrengthError: document.getElementById('passwordStrengthError') as HTMLElement | null,
    passwordMatchError: document.getElementById('passwordMatchError') as HTMLElement | null,
    passwordStrengthBar: document.querySelector('#passwordStrength .strength-fill') as HTMLElement | null,
    passwordStrengthText: document.getElementById('passwordStrengthText') as HTMLElement | null,
    confirmPasswordGroup: document.getElementById('confirmPasswordGroup') as HTMLElement | null,
    closePasswordModalBtn: document.getElementById('closePasswordModalBtn') as HTMLButtonElement | null,
    cancelPasswordBtn: document.getElementById('cancelPasswordBtn') as HTMLButtonElement | null,
    savePasswordBtn: document.getElementById('savePasswordBtn') as HTMLButtonElement | null,
    passwordAuthModal: document.getElementById('passwordAuthModal') as HTMLElement | null,
    masterPasswordAuthInput: document.getElementById('masterPasswordAuthInput') as HTMLInputElement | null,
    passwordAuthError: document.getElementById('passwordAuthError') as HTMLElement | null,
    passwordAuthProgress: document.getElementById('passwordAuthProgress') as HTMLElement | null,
    closePasswordAuthModalBtn: document.getElementById('closePasswordAuthModalBtn') as HTMLButtonElement | null,
    cancelPasswordAuthBtn: document.getElementById('cancelPasswordAuthBtn') as HTMLButtonElement | null,
    submitPasswordAuthBtn: document.getElementById('submitPasswordAuthBtn') as HTMLButtonElement | null,
  };
}

/**
 * マスターパスワード設定を管理するコントローラー。
 * DOM参照と状態をインスタンスプロパティに保持し、テスト容易性を向上させる。
 */
export class MasterPasswordController {
  private dom: MasterPasswordDomRefs;
  private passwordTrapId: string | null = null;
  private passwordAuthTrapId: string | null = null;
  private passwordModalMode: 'set' | 'change' = 'set';
  private pendingPasswordAction: ((password: string) => Promise<void>) | null = null;
  // Old password captured by the auth modal for the change flow. The change
  // modal itself only collects the new password, so the old one must travel
  // here. Cleared on modal close and after a successful save — never on
  // failure, so the open change modal stays retryable. Never persisted.
  private pendingOldPassword: string | null = null;
  // Two-step confirm state for the forgot entry (PBI 2026-11-23-04): the
  // first click only arms, the second click runs the deletion. Never persisted.
  private forgotArmed = false;
  private saveInFlight = false;
  // initEventListeners() is called from every panel that hosts a password
  // modal user (currently panel-privacy and panel-export-import, while the
  // modal DOM itself is a single global). Without this flag the second mount
  // would attach every listener twice and each click would run twice.
  private listenersAttached = false;
  // Checkbox state before the user's toggle; the DOM value is already flipped
  // by the time save runs, so it cannot be read back then.
  private preToggleChecked = false;

  constructor(domRefs?: MasterPasswordDomRefs) {
    this.dom = domRefs ?? resolveDefaultDomRefs();
  }

  private updateMasterPasswordWarningVisibility(isSet: boolean): void {
    if (this.dom.masterPasswordWarning) {
      this.dom.masterPasswordWarning.classList.toggle('hidden', isSet);
    }
  }

  private updatePasswordStrength(password: string): void {
    updatePasswordStrengthDisplay(
      password,
      this.dom.passwordStrengthBar,
      this.dom.passwordStrengthText,
      calculatePasswordStrength,
    );
  }

  private setModalVisible(modal: HTMLElement, onCancel: () => void, focusTarget?: HTMLElement | null): string {
    modal.classList.remove('hidden');
    modal.style.display = 'flex';
    void modal.offsetHeight;
    modal.classList.add('show');
    const trapId = focusTrapManager.trap(modal, onCancel);
    focusTarget?.focus();
    return trapId;
  }

  private hideModal(modal: HTMLElement, trapId: string | null): string | null {
    modal.classList.remove('show');
    modal.style.display = 'none';
    modal.classList.add('hidden');
    if (trapId) { focusTrapManager.release(trapId); return null; }
    return trapId;
  }

  showPasswordModal(mode: 'set' | 'change' = 'set'): void {
    if (!this.dom.passwordModal) return;
    this.passwordModalMode = mode;
    const titleKey = mode === 'change' ? 'changeMasterPassword' : 'setMasterPassword';
    if (this.dom.passwordModalTitle) this.dom.passwordModalTitle.textContent = getMessage(titleKey);
    if (this.dom.passwordModalDesc) this.dom.passwordModalDesc.textContent = getMessage('setMasterPasswordDesc');
    // Only the set flow collects a confirmation; hide label, input and error together.
    this.dom.confirmPasswordGroup?.classList.toggle('hidden', mode === 'change');
    if (this.dom.masterPasswordInput) this.dom.masterPasswordInput.value = '';
    if (this.dom.masterPasswordConfirm) this.dom.masterPasswordConfirm.value = '';
    if (this.dom.passwordStrengthError) this.dom.passwordStrengthError.textContent = '';
    if (this.dom.passwordMatchError) this.dom.passwordMatchError.textContent = '';
    this.updatePasswordStrength('');
    this.passwordTrapId = this.setModalVisible(this.dom.passwordModal, () => this.cancelPasswordModal(), this.dom.masterPasswordInput);
  }

  closePasswordModal(): void {
    if (!this.dom.passwordModal) return;
    this.passwordTrapId = this.hideModal(this.dom.passwordModal, this.passwordTrapId);
    if (this.dom.masterPasswordInput) this.dom.masterPasswordInput.value = '';
    if (this.dom.masterPasswordConfirm) this.dom.masterPasswordConfirm.value = '';
    if (this.dom.passwordStrengthError) this.dom.passwordStrengthError.textContent = '';
    if (this.dom.passwordMatchError) this.dom.passwordMatchError.textContent = '';
    this.pendingOldPassword = null;
    this.updatePasswordStrength('');
  }

  // User-initiated dismissal: the checkbox may have been toggled optimistically,
  // so re-read storage instead of trusting the DOM.
  private cancelPasswordModal(): void {
    this.closePasswordModal();
    void this.loadSettings();
  }

  private cancelPasswordAuthModal(): void {
    this.closePasswordAuthModal();
    void this.loadSettings();
  }

  private async savePassword(): Promise<void> {
    if (!this.dom.masterPasswordInput) return;
    // No re-entry while a rotation is running: set/change derive a fresh salt
    // per call, so two concurrent runs could persist mismatched KEK pairs.
    if (this.saveInFlight) return;
    this.saveInFlight = true;
    const saveBtn = this.dom.savePasswordBtn;
    if (saveBtn) saveBtn.disabled = true;
    try {
      await this.savePasswordInner();
    } finally {
      this.saveInFlight = false;
      if (saveBtn) saveBtn.disabled = false;
    }
  }

  private abortMessage(e: ReencryptionAbortedError): string {
    const fields = e.fields.join(', ');
    return getMessageWithSubstitutions(
      'masterPasswordReencryptAborted',
      { fields },
      `Some items could not be decrypted (${fields}). Re-enter them, then retry.`,
    );
  }

  /**
   * Paint a set/change failure where the user acts (the open modal) as well
   * as the behind-modal page status. Failures reported only to `status` are
   * invisible while the modal overlay covers the page.
   */
  private showSetModalError(message: string): void {
    if (this.dom.passwordStrengthError) {
      this.dom.passwordStrengthError.textContent = message;
      this.dom.passwordStrengthError.classList.add('visible');
    }
    showStatus('status', message, 'error');
  }

  private async savePasswordInner(): Promise<void> {
    if (!this.dom.masterPasswordInput) return;
    const password = this.dom.masterPasswordInput.value;
    const confirmPasswordValue = this.dom.masterPasswordConfirm?.value ?? '';

    if (validateAndSetPasswordErrors(password, this.dom.passwordStrengthError)) return;

    if (this.passwordModalMode === 'set') {
      if (validateAndSetMatchErrors(password, confirmPasswordValue, this.dom.passwordMatchError)) return;
    }

    // Validation passed: drop stale messages from a previous failed save in
    // this same modal session so only fresh results show.
    for (const el of [this.dom.passwordStrengthError, this.dom.passwordMatchError]) {
      if (el) {
        el.textContent = '';
        el.classList.remove('visible');
      }
    }

    try {
      showStatus('status', getMessageOr('masterPasswordStageRotating', '鍵を導出して再暗号化しています...'), 'updating');
      if (this.passwordModalMode === 'change') {
        const oldPassword = this.pendingOldPassword;
        if (!oldPassword) {
          this.showSetModalError(getMessageOr('passwordRequired', 'Please enter your master password.'));
          return;
        }
        const changed = await changeMasterPasswordService(oldPassword, password);
        if (!changed) {
          this.showSetModalError(getMessageOr('passwordIncorrect', 'Incorrect password.'));
          return;
        }
      } else {
        await setMasterPasswordService(password);
      }
      this.pendingOldPassword = null;
      showStatus('status', getMessageOr('masterPasswordReencryptedKept', 'Master password updated. API keys were kept.'), 'success');
      this.closePasswordModal();
      if (this.dom.masterPasswordEnabled) this.dom.masterPasswordEnabled.checked = true;
      if (this.dom.masterPasswordOptions) this.dom.masterPasswordOptions.classList.remove('hidden');
      this.updateMasterPasswordWarningVisibility(true);
    } catch (e) {
      // In change mode the checkbox was never toggled by this flow.
      if (this.passwordModalMode === 'set' && this.dom.masterPasswordEnabled) {
        this.dom.masterPasswordEnabled.checked = this.preToggleChecked;
      }
      if (e instanceof ReencryptionAbortedError) {
        this.showSetModalError(this.abortMessage(e));
      } else if (e instanceof MasterPasswordAlreadySetError) {
        this.showSetModalError(getMessage('masterPasswordAlreadySet'));
      } else if (e instanceof PendingRotationMismatchError) {
        this.showSetModalError(getMessage('masterPasswordPendingRotationMismatch'));
      } else if (e instanceof RotationInProgressError) {
        this.showSetModalError(getMessage('masterPasswordRotationInProgress'));
      } else {
        this.showSetModalError(errorMessage(e));
      }
    }
  }

  setPasswordAuthProgress(message: string | null): void {
    if (!this.dom.passwordAuthProgress) return;
    this.dom.passwordAuthProgress.textContent = message ?? '';
    this.dom.passwordAuthProgress.classList.toggle('hidden', message == null || message === '');
  }

  setPasswordAuthBusy(busy: boolean): void {
    const submitBtn = this.dom.submitPasswordAuthBtn;
    const input = this.dom.masterPasswordAuthInput;
    if (submitBtn) {
      if (busy) {
        submitBtn.dataset.label = submitBtn.textContent ?? '';
        submitBtn.disabled = true;
        submitBtn.textContent = getMessageOr('processing', 'Processing...');
      } else {
        submitBtn.disabled = false;
        const label = submitBtn.dataset.label;
        if (label !== undefined && label !== '') {
          submitBtn.textContent = label;
          delete submitBtn.dataset.label;
        } else {
          submitBtn.textContent = getMessage('confirm');
        }
      }
    }
    if (input) input.disabled = busy;
  }

  showPasswordAuthModal(actionType: 'export' | 'import', action: (password: string) => Promise<void>): void {
    if (!this.dom.passwordAuthModal) return;
    this.pendingPasswordAction = action;
    if (this.dom.masterPasswordAuthInput) this.dom.masterPasswordAuthInput.value = '';
    if (this.dom.passwordAuthError) this.dom.passwordAuthError.textContent = '';
    this.passwordAuthTrapId = this.setModalVisible(this.dom.passwordAuthModal, () => this.cancelPasswordAuthModal(), this.dom.masterPasswordAuthInput);
    this.setPasswordAuthProgress(null);
    this.setPasswordAuthBusy(false);
  }

  closePasswordAuthModal(): void {
    if (!this.dom.passwordAuthModal) return;
    this.passwordAuthTrapId = this.hideModal(this.dom.passwordAuthModal, this.passwordAuthTrapId);
    if (this.dom.masterPasswordAuthInput) this.dom.masterPasswordAuthInput.value = '';
    if (this.dom.passwordAuthError) this.dom.passwordAuthError.textContent = '';
    this.pendingPasswordAction = null;
    this.setPasswordAuthProgress(null);
    this.setPasswordAuthBusy(false);
  }

  private async authenticatePassword(): Promise<void> {
    // Re-entry guard first: Enter key calls here directly and bypasses the
    // disabled submit button, so a second call while an action runs must be a
    // no-op before it touches verification or rate limiting.
    const submitBtn = this.dom.submitPasswordAuthBtn;
    if (submitBtn?.disabled) return;
    if (!this.dom.masterPasswordAuthInput) return;
    const password = this.dom.masterPasswordAuthInput.value;
    if (!password) {
      if (this.dom.passwordAuthError) {
        this.dom.passwordAuthError.textContent = getMessageOr('passwordRequired', 'Please enter your master password.');
        this.dom.passwordAuthError.classList.add('visible');
      }
      return;
    }

    const rateLimitResult = await checkRateLimit();
    if (!rateLimitResult.success) {
      if (this.dom.passwordAuthError) {
        this.dom.passwordAuthError.textContent = rateLimitResult.error || 'Too many attempts.';
        this.dom.passwordAuthError.classList.add('visible');
      }
      return;
    }

    this.setPasswordAuthBusy(true);
    this.setPasswordAuthProgress(getMessageOr('masterPasswordStageRotating', 'Verifying...'));
    const result = await verifyMasterPasswordWithRehash(password);
    if (result.success) {
      await resetFailedAttempts();
      const action = this.pendingPasswordAction;
      // Run the action before closing the modal: on failure the modal stays
      // open with the error, instead of closing into a silent broken state.
      // (Re-entry already guarded at the top: submitBtn is disabled below.)
      const submitBtn = this.dom.submitPasswordAuthBtn;
      if (submitBtn) submitBtn.disabled = true;
      try {
        if (action) await action(password);
        // The change action closes the auth modal itself before opening the
        // change modal (single focus trap at a time); close here otherwise.
        if (this.dom.passwordAuthModal && !this.dom.passwordAuthModal.classList.contains('hidden')) {
          this.setPasswordAuthProgress(null);
          this.closePasswordAuthModal();
        }
      } catch (e) {
        // Clear the in-progress line first: leaving "Verifying..." beside the
        // error made it ambiguous whether the action was still running.
        this.setPasswordAuthProgress(null);
        if (this.dom.passwordAuthError) {
          let authErrorMessage: string;
          if (e instanceof ReencryptionAbortedError) {
            authErrorMessage = this.abortMessage(e);
          } else if (e instanceof SplitBackupError && e.code === 'split-backup-too-large') {
            // The create-side budget gate: show the localized guidance in
            // the modal where the user looks first, not the codec's
            // internal English message (the panel mirrors it on status).
            authErrorMessage = getMessageWithSubstitutions(
              'encryptedBackupSplitCreateTooLarge',
              splitTooLargeBudgetFields(e) ?? {},
              'This history DB exceeds the restorable limit even in split form. Organize your history and try again.',
            );
          } else if (e instanceof RotationInProgressError) {
            authErrorMessage = getMessage('masterPasswordRotationInProgress');
          } else {
            authErrorMessage = errorMessage(e);
          }
          this.dom.passwordAuthError.textContent = authErrorMessage;
          this.dom.passwordAuthError.classList.add('visible');
        }
      } finally {
        this.setPasswordAuthBusy(false);
      }
    } else {
      this.setPasswordAuthBusy(false);
      this.setPasswordAuthProgress(null);
      await recordFailedAttempt();
      if (this.dom.passwordAuthError) {
        this.dom.passwordAuthError.textContent = getMessageOr('passwordIncorrect', result.error || 'Incorrect password.');
        this.dom.passwordAuthError.classList.add('visible');
      }
    }
  }

  // Forgot entry wording resolves through locale keys (PBI 2026-12-09-04):
  // the button, armed confirm, dialog and done states all read the same
  // keys so English-locale users can read the irreversible operation.
  // Fallbacks are the previous hard-coded Japanese strings, byte-identical.
  private forgotButtonLabel(): string {
    return getMessageOr('forgotMasterPassword', 'パスワードを忘れた場合（保護とAPIキーを削除）');
  }

  private forgotConfirmLabel(): string {
    return getMessageOr('forgotMasterPasswordConfirm', '本当に削除しますか? もう一度押すと保護とAPIキーを削除します');
  }

  private forgotDoneMessage(): string {
    return getMessageOr('forgotMasterPasswordDone', '保護を無効化しAPIキーを削除しました。APIキーを再入力してください。旧パスなしでの維持はできません。');
  }

  private forgotConfirmDialogMessage(): string {
    return getMessageOr('forgotMasterPasswordDialogMessage', '保護とAPIキーを削除します。この操作は元に戻せません。APIキーは再入力が必要です。実行しますか?');
  }

  private disarmForgot(): void {
    if (!this.forgotArmed) return;
    this.forgotArmed = false;
    const btn = this.dom.forgotMasterPasswordBtn;
    if (btn) {
      const label = btn.dataset.label;
      if (label !== undefined && label !== '') {
        btn.textContent = label;
        delete btn.dataset.label;
      } else {
        btn.textContent = this.forgotButtonLabel();
      }
    }
  }

  private async handleForgotClick(): Promise<void> {
    const btn = this.dom.forgotMasterPasswordBtn;
    if (!btn || btn.disabled) return;
    if (!this.forgotArmed) {
      this.forgotArmed = true;
      btn.dataset.label = btn.textContent ?? '';
      btn.textContent = this.forgotConfirmLabel();
      return;
    }
    // Second click never deletes by itself: an explicit confirmation dialog
    // gates the destructive recovery (cspSettings.ts follows the same seam).
    btn.disabled = true;
    let confirmed = false;
    try {
      confirmed = await showConfirmDialog({
        message: this.forgotConfirmDialogMessage(),
        dangerous: true,
      });
    } catch {
      confirmed = false;
    }
    if (!confirmed) {
      this.disarmForgot();
      btn.disabled = false;
      return;
    }
    this.disarmForgot();
    try {
      await recoverForgotMasterPasswordService();
      if (this.dom.masterPasswordEnabled) this.dom.masterPasswordEnabled.checked = false;
      if (this.dom.masterPasswordOptions) this.dom.masterPasswordOptions.classList.add('hidden');
      this.updateMasterPasswordWarningVisibility(false);
      showStatus('status', this.forgotDoneMessage(), 'success');
    } catch (e) {
      showStatus('status', errorMessage(e), 'error');
    } finally {
      btn.disabled = false;
    }
  }

  private beginChange(): void {
    this.showPasswordAuthModal('export', async (password) => {
      // The change modal only collects the new password; carry the old one
      // here so savePassword() can call the service change route.
      this.pendingOldPassword = password;
      // Close the auth modal before opening the change modal: two live
      // focus traps would fight over focus and leak keydown handlers.
      // (This action cannot fail, so closing first is safe.)
      this.closePasswordAuthModal();
      this.showPasswordModal('change');
    });
  }

  // The checkbox can disagree with storage (cancelling the remove auth modal
  // leaves it unchecked while the password stays enabled), so storage decides
  // whether "enable" means set or change.
  private async beginSetOrChange(): Promise<void> {
    const alreadySet = await isMasterPasswordEnabled();
    if (alreadySet) {
      this.beginChange();
    } else {
      this.showPasswordModal('set');
    }
  }

  /**
   * イベントリスナーを初期化する。
   */
  initEventListeners(): void {
    if (this.listenersAttached) return;
    this.listenersAttached = true;
    const { dom } = this;

    if (dom.masterPasswordEnabled && dom.masterPasswordOptions) {
      dom.masterPasswordEnabled.addEventListener('change', async (e: Event) => {
        const isChecked = (e.target as HTMLInputElement).checked;
        this.preToggleChecked = !isChecked;
        if (isChecked) {
          await this.beginSetOrChange();
        } else {
          this.showPasswordAuthModal('export', async (password) => {
            try {
              await removeMasterPasswordService(password);
            } catch (e) {
              // Roll back to the pre-action state; the auth modal stays open
              // with the error (handled by authenticatePassword).
              if (dom.masterPasswordEnabled) dom.masterPasswordEnabled.checked = true;
              if (dom.masterPasswordOptions) dom.masterPasswordOptions.classList.remove('hidden');
              this.updateMasterPasswordWarningVisibility(true);
              throw e;
            }
            if (dom.masterPasswordEnabled) dom.masterPasswordEnabled.checked = false;
            dom.masterPasswordOptions!.classList.add('hidden');
            this.updateMasterPasswordWarningVisibility(false);
            showStatus('status', getMessageOr('masterPasswordReencryptedKept', 'Master password updated. API keys were kept.'), 'success');
          });
        }
      });
    }

    dom.setMasterPasswordNowBtn?.addEventListener('click', async () => {
      this.preToggleChecked = dom.masterPasswordEnabled?.checked ?? false;
      if (dom.masterPasswordEnabled) dom.masterPasswordEnabled.checked = true;
      await this.beginSetOrChange();
    });

    // PBI 2026-12-09-01: 「エクスポート時に暗号化」チェックの読み書き配線。
    // 表示は loadSettings が保存値から決め、操作はここで即時保存する。
    dom.encryptOnExport?.addEventListener('change', () => {
      void this.saveEncryptOnExport(dom.encryptOnExport?.checked ?? false);
    });

    dom.changeMasterPasswordBtn?.addEventListener('click', () => this.beginChange());

    if (dom.forgotMasterPasswordBtn && !dom.forgotMasterPasswordBtn.textContent) {
      dom.forgotMasterPasswordBtn.textContent = this.forgotButtonLabel();
    }
    dom.forgotMasterPasswordBtn?.addEventListener('click', () => this.handleForgotClick());

    dom.masterPasswordInput?.addEventListener('input', () => {
      if (dom.masterPasswordInput) this.updatePasswordStrength(dom.masterPasswordInput.value);
    });

    dom.closePasswordModalBtn?.addEventListener('click', () => this.cancelPasswordModal());
    dom.cancelPasswordBtn?.addEventListener('click', () => this.cancelPasswordModal());
    dom.savePasswordBtn?.addEventListener('click', () => this.savePassword());
    dom.passwordModal?.addEventListener('click', (e: MouseEvent) => {
      if (e.target === dom.passwordModal) this.cancelPasswordModal();
    });

    dom.closePasswordAuthModalBtn?.addEventListener('click', () => this.cancelPasswordAuthModal());
    dom.cancelPasswordAuthBtn?.addEventListener('click', () => this.cancelPasswordAuthModal());
    dom.submitPasswordAuthBtn?.addEventListener('click', () => this.authenticatePassword());
    dom.masterPasswordAuthInput?.addEventListener('keypress', (e: KeyboardEvent) => {
      if (e.key === 'Enter') this.authenticatePassword();
    });
    dom.passwordAuthModal?.addEventListener('click', (e: MouseEvent) => {
      if (e.target === dom.passwordAuthModal) this.cancelPasswordAuthModal();
    });
  }

  /**
   * 設定をロードする。
   * encryptOnExport の表示は保存値に連動する。解釈 (false だけが平文、未設定・
   * 破損値はオン表示) の owner は isEncryptOnExportEnabled で、エクスポート
   * 実行の分岐も同じ述語を通る (PBI 2026-12-09-01 / 2026-12-18-01)。
   * 読み取りに失敗したら現在の表示のままにして、パネル初期化を壊さない。
   * エクスポート実行時は handleExport が保存値を再読するため、表示だけ
   * が古い状態にはならない。
   */
  async loadSettings(): Promise<void> {
    // Reloading re-reads storage: drop the armed confirm so a stale first
    // click can never turn the next click into a deletion.
    this.disarmForgot();
    const isSet = await isMasterPasswordEnabled();
    if (this.dom.masterPasswordEnabled) this.dom.masterPasswordEnabled.checked = isSet;
    if (this.dom.masterPasswordOptions) {
      if (isSet) {
        this.dom.masterPasswordOptions.classList.remove('hidden');
      } else {
        this.dom.masterPasswordOptions.classList.add('hidden');
      }
    }
    this.updateMasterPasswordWarningVisibility(isSet);
    try {
      const settings = await settingsRepository.getAll();
      if (this.dom.encryptOnExport) {
        this.dom.encryptOnExport.checked = isEncryptOnExportEnabled(settings);
      }
    } catch {
      // Keep the current display; the export path re-reads the saved value
      // at click time, so a failed load cannot cause a plaintext surprise.
    }
  }

  /**
   * 「エクスポート時に暗号化」チェックの保存。
   * settingsRepository.set は単一書き込み経路 (SettingsRepository.persistMerged
   * → StorageTransaction.withLock) を通るため、AGENTS.md の withOptimisticLock
   * 要件を満たす。失敗時は表示を操作前に戻して状態に知らせる。
   */
  private async saveEncryptOnExport(checked: boolean): Promise<void> {
    const cb = this.dom.encryptOnExport;
    try {
      await settingsRepository.set(StorageKeys.MP_ENCRYPT_ON_EXPORT, checked);
    } catch (e) {
      if (cb) cb.checked = !checked;
      showStatus('status', `${getMessageOr('saveError', 'Failed to save settings')}: ${errorMessage(e)}`, 'error');
    }
  }
}

// ─── Backward-compatible exports ───────────────────────────────────────

let defaultController: MasterPasswordController | null = null;

function getOrCreateController(): MasterPasswordController {
  if (!defaultController) {
    defaultController = new MasterPasswordController();
  }
  return defaultController;
}

export function initMasterPasswordSettings(): void {
  getOrCreateController().initEventListeners();
}

export async function loadMasterPasswordSettings(): Promise<void> {
  return getOrCreateController().loadSettings();
}

export function showPasswordAuthModal(actionType: 'export' | 'import', action: (password: string) => Promise<void>): void {
  getOrCreateController().showPasswordAuthModal(actionType, action);
}

export function closePasswordModal(): void {
  getOrCreateController().closePasswordModal();
}

export function setPasswordAuthProgress(message: string | null): void {
  getOrCreateController().setPasswordAuthProgress(message);
}

export function setPasswordAuthBusy(busy: boolean): void {
  getOrCreateController().setPasswordAuthBusy(busy);
}
