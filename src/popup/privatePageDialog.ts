import type { PendingSave } from './mainTypes.js';
import { extractDomain } from '../utils/domainUtils.js';
import { startAutoCloseTimer } from './autoClose.js';
import { getMessage } from '../utils/i18n.js';
import { focusTrapManager } from '../utils/ui/focusTrap.js';
import { statusChannel } from '../utils/ui/statusChannel.js';
import { recordPendingPage } from '../messaging/pendingRecordGateway.js';
import { addDomainToWhitelist } from './whitelistWriter.js';
import { ErrorCode } from '../utils/logger/types.js';
import { logError } from '../utils/logger/api.js';
import { getUserErrorMessage } from './errorUtils.js';
import { wireOnce } from './domUtils.js';

export let currentPendingSave: PendingSave | null = null;

export function setCurrentPendingSave(save: PendingSave | null): void {
  currentPendingSave = save;
}

let privatePageTrapId: string | null = null;
let recordingFailedTrapId: string | null = null;

function releasePrivatePageTrap(): void {
  if (privatePageTrapId) {
    focusTrapManager.release(privatePageTrapId);
    privatePageTrapId = null;
  }
}

function releaseRecordingFailedTrap(): void {
  if (recordingFailedTrapId) {
    focusTrapManager.release(recordingFailedTrapId);
    recordingFailedTrapId = null;
  }
}

/**
 * Per-dialog differences handed to showDialog. The trap-id state stays
 * separate: releaseTrap/captureTrap close over each dialog's own module
 * variable, so two dialogs can never release each other's trap.
 */
interface DialogShowConfig {
  dialogId: string;
  messageId: string;
  messageKey: string;
  substitutions: string[];
  releaseTrap: () => void;
  captureTrap: (trapId: string) => void;
}

/** Shared button-handler tail: close the dialog, then release its trap. */
function closeDialogAndRelease(dialogId: string, release: () => void): void {
  const dialog = document.getElementById(dialogId) as HTMLDialogElement;
  dialog?.close();
  release();
}

/**
 * 'close' event (native Escape/backdrop/dialog.close) must always release
 * the trap, even for close paths that bypass the button handlers below.
 */
function ensureCloseRelease(dialog: HTMLDialogElement, onClose: () => void): void {
  const el = dialog as HTMLDialogElement & { dataset: DOMStringMap };
  if (el.dataset.focusTrapWired === 'true') return;
  el.dataset.focusTrapWired = 'true';
  dialog.addEventListener('close', onClose);
}

/**
 * Shared show structure for both dialogs. Everything but the config
 * differences (ids, message key, trap functions) is identical: message
 * fill, re-open guard, close-event release wiring, and the release-before-
 * re-trap order that prevents a double trap.
 */
function showDialog(config: DialogShowConfig): void {
  const dialog = document.getElementById(config.dialogId) as HTMLDialogElement;
  const messageEl = document.getElementById(config.messageId);

  if (messageEl) {
    messageEl.textContent = chrome.i18n.getMessage(config.messageKey, config.substitutions);
  }

  if (!dialog) return;
  // A second show while the dialog is already open throws InvalidStateError
  // on showModal — keep the displayed state instead.
  if (!dialog.open) dialog.showModal();
  ensureCloseRelease(dialog, config.releaseTrap);
  // Re-open guard: never double-trap
  config.releaseTrap();
  // Escape routes to the existing close path; 'close' event releases the trap
  config.captureTrap(focusTrapManager.trap(dialog, () => dialog.close()));
}

function showPrivatePageDialog(url: string, reason: string, headerValue: string): void {
  showDialog({
    dialogId: 'private-page-dialog',
    messageId: 'dialog-message',
    messageKey: 'warningPrivatePageMessage',
    // An auth-realm header, when present, is more specific than the reason.
    substitutions: [headerValue || reason, url],
    releaseTrap: releasePrivatePageTrap,
    captureTrap: (id) => { privatePageTrapId = id; },
  });
}

/**
 * Shows the failure dialog for pages that were withheld by an error rather than
 * by privacy detection. Only retrying makes sense here, so no whitelist options
 * are offered.
 */
function showRecordingFailedDialog(url: string, reasonLabel: string): void {
  showDialog({
    dialogId: 'recording-failed-dialog',
    messageId: 'recording-failed-message',
    messageKey: 'recordingFailedDialogMessage',
    substitutions: [reasonLabel, url],
    releaseTrap: releaseRecordingFailedTrap,
    captureTrap: (id) => { recordingFailedTrapId = id; },
  });
}

/**
 * Re-sends the pending page to the background worker.
 * @param force bypasses privacy detection; used only when the user explicitly
 *              chose to save a page that was flagged as private.
 */
async function recordPendingSave(force: boolean): Promise<void> {
  if (!currentPendingSave) return;

  // PBI 2026-09-12-01: the dead {type:'record'} envelope (VALID_MESSAGE_TYPES
  // never contained it) is replaced by the shared pending-record seam.
  const result = await recordPendingPage({
    title: currentPendingSave.title,
    url: currentPendingSave.url,
    content: currentPendingSave.content,
    force
  });

  const statusDiv = document.getElementById('mainStatus');
  if (result.success) {
    if (statusDiv) {
      statusChannel.report(statusDiv, getMessage('saveSuccess'), 'success');
    }
    startAutoCloseTimer();
  } else {
    if (statusDiv) {
      statusChannel.report(statusDiv, `${getMessage('saveError')}: ${result.error || 'Unknown error'}`, 'error');
    }
  }

  currentPendingSave = null;
}

async function recordWithForce(): Promise<void> {
  await recordPendingSave(true);
}

/**
 * Failure path for the dialog buttons. The dialog is already closed by the time
 * the awaited work runs, so a rejection has no surface of its own to fail on —
 * without this the popup kept the pre-dialog state and the click looked inert.
 *
 * The sentence derives from the error object, matching the result-failure
 * branch in recordPendingSave — one display contract inside this path.
 */
function reportDialogActionFailure(action: string, error: unknown): void {
  statusChannel.report('mainStatus', getUserErrorMessage(error), 'error');
  logError(`[privatePageDialog] ${action} failed`, { cause: error }, ErrorCode.INTERNAL_ERROR);
}

/**
 * PBI 2026-10-05-31: dialog button wiring is explicit — initPopup calls this
 * once instead of the module wiring buttons at import time.
 * Review follow-up: per-element `dataset.wired` markers (shared wireOnce
 * seam) instead of a module once-guard, so re-created DOM gets wired while
 * repeated init on the same DOM stays single-wired — symmetric with
 * pendingPages.setupEventListeners.
 */
export function wireDialogButtons(): void {
  wireOnce(document.getElementById('dialog-cancel'), (wiredEl) =>
    wiredEl.addEventListener('click', () => {
    closeDialogAndRelease('private-page-dialog', releasePrivatePageTrap);
    currentPendingSave = null;
  }));

  wireOnce(document.getElementById('dialog-save-once'), (wiredEl) =>
    wiredEl.addEventListener('click', async () => {
    closeDialogAndRelease('private-page-dialog', releasePrivatePageTrap);

    if (currentPendingSave) {
      try {
        await recordWithForce();
      } catch (e) {
        reportDialogActionFailure('Recording the private page', e);
      }
    }
  }));

  wireOnce(document.getElementById('dialog-save-domain'), (wiredEl) =>
    wiredEl.addEventListener('click', async () => {
    closeDialogAndRelease('private-page-dialog', releasePrivatePageTrap);

    if (currentPendingSave) {
      try {
        const domain = extractDomain(currentPendingSave.url);
        if (domain) {
          // PBI 2026-09-12-05: validated + deduped write through the shared seam.
          await addDomainToWhitelist(domain);
        }
        await recordWithForce();
      } catch (e) {
        reportDialogActionFailure('Whitelisting the domain', e);
      }
    }
  }));

  wireOnce(document.getElementById('recording-failed-dismiss'), (wiredEl) =>
    wiredEl.addEventListener('click', () => {
    closeDialogAndRelease('recording-failed-dialog', releaseRecordingFailedTrap);
    currentPendingSave = null;
  }));

  wireOnce(document.getElementById('recording-failed-retry'), (wiredEl) =>
    wiredEl.addEventListener('click', async () => {
    closeDialogAndRelease('recording-failed-dialog', releaseRecordingFailedTrap);

    if (currentPendingSave) {
      try {
        // Not a privacy decision: retry the normal path so detection still applies.
        await recordPendingSave(false);
      } catch (e) {
        reportDialogActionFailure('Retrying the recording', e);
      }
    }
  }));
}

export { showPrivatePageDialog, showRecordingFailedDialog };