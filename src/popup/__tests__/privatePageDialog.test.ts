// @vitest-environment wasm-quickjs-dom
import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { drainMacrotask } from '../../../testDir/waitPolicy.js';
import { setupPopupDom } from './helpers/popupDom.js';
const { hoistedMockGet, hoistedMockSave } = vi.hoisted(() => ({
  hoistedMockGet: vi.fn().mockResolvedValue({ domain_whitelist: [] }),
  hoistedMockSave: vi.fn().mockResolvedValue(undefined),
}));

// Mock dependencies used by privatePageDialog.ts
vi.mock('../../utils/domainUtils.js', () => ({
  extractDomain: vi.fn((url: string) => {
    try {
      return new URL(url).hostname;
    } catch {
      return '';
    }
  }),
}));

vi.mock('../../utils/storage/types.js', async (importOriginal) => {
  const actual = (await importOriginal()) as Record<string, unknown>;
  const overrides = {

    getSettings: hoistedMockGet,
    saveSettings: hoistedMockSave,
    StorageKeys: {
      DOMAIN_WHITELIST: 'domain_whitelist',
    },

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
vi.mock('../../utils/storage/defaults.js', async (importOriginal) => {
  const actual = (await importOriginal()) as Record<string, unknown>;
  const overrides = {

    getSettings: hoistedMockGet,
    saveSettings: hoistedMockSave,
    StorageKeys: {
      DOMAIN_WHITELIST: 'domain_whitelist',
    },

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
vi.mock('../../utils/storage/encryptionSession.js', async (importOriginal) => {
  const actual = (await importOriginal()) as Record<string, unknown>;
  const overrides = {

    getSettings: hoistedMockGet,
    saveSettings: hoistedMockSave,
    StorageKeys: {
      DOMAIN_WHITELIST: 'domain_whitelist',
    },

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
vi.mock('../../utils/storage/SettingsRepository.js', async (importOriginal) => {
  const actual = (await importOriginal()) as Record<string, unknown>;
  return {
    ...actual,
    settingsRepository: {
      getAll: hoistedMockGet,
      setAll: hoistedMockSave,
      getMany: hoistedMockGet,
      // PBI 2026-10-18-12: the whitelist array is written through the
      // lock-internal updater seam (updateDomainWhitelist).
      updateDomainWhitelist: vi.fn().mockResolvedValue({ whitelist: [], changed: true }),
      clearCache: vi.fn(),
    },
    SettingsRepository: class {
      getAll = hoistedMockGet;
      setAll = hoistedMockSave;
      getMany = hoistedMockGet;
      updateDomainWhitelist = vi.fn().mockResolvedValue({ whitelist: [], changed: true });
      clearCache = vi.fn();
    },
  };
});
vi.mock('../../utils/storage/savedUrlRepository.js', async (importOriginal) => {
  const actual = (await importOriginal()) as Record<string, unknown>;
  const overrides = {

    getSettings: hoistedMockGet,
    saveSettings: hoistedMockSave,
    StorageKeys: {
      DOMAIN_WHITELIST: 'domain_whitelist',
    },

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
vi.mock('../../utils/storage/domainFilterCache.js', async (importOriginal) => {
  const actual = (await importOriginal()) as Record<string, unknown>;
  const overrides = {

    getSettings: hoistedMockGet,
    saveSettings: hoistedMockSave,
    StorageKeys: {
      DOMAIN_WHITELIST: 'domain_whitelist',
    },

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
vi.mock('../../utils/storage/quota.js', async (importOriginal) => {
  const actual = (await importOriginal()) as Record<string, unknown>;
  const overrides = {

    getSettings: hoistedMockGet,
    saveSettings: hoistedMockSave,
    StorageKeys: {
      DOMAIN_WHITELIST: 'domain_whitelist',
    },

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

vi.mock('../autoClose.js', () => ({
  startAutoCloseTimer: vi.fn(),
}));

// The dialog buttons close themselves before the awaited write runs, so a
// rejection has no dialog left to land in — the boundary reports to #mainStatus
// and the log instead. Mocked so the assertion can see the call and so the
// real logger never touches chrome.storage here.
const hoistedMockLogError = vi.hoisted(() => vi.fn());
vi.mock('../../utils/logger/types.js', async () =>
  (await import('../../../testDir/mocks/logger.js')).createLoggerModuleMock({
    ErrorCode: { INTERNAL_ERROR: 'INT_001' },
  }),
);
vi.mock('../../utils/logger/core.js', async () =>
  (await import('../../../testDir/mocks/logger.js')).createLoggerModuleMock({
    logError: hoistedMockLogError,
    ErrorCode: { INTERNAL_ERROR: 'INT_001' },
  }),
);
vi.mock('../../utils/logger/api.js', async () =>
  (await import('../../../testDir/mocks/logger.js')).createLoggerModuleMock({
    logError: hoistedMockLogError,
    ErrorCode: { INTERNAL_ERROR: 'INT_001' },
  }),
);

vi.mock('../../utils/i18n.js', async () => {
  const { mockGetMessage: i18nMock } = await import('../../../testDir/i18nMock.js');
  const getMessage = vi.fn((key: string) => {
    const messages: Record<string, string> = {
      saveSuccess: 'Saved to Obsidian',
      saveError: 'Save error',
      errorGeneric: 'An error occurred.',
    };
    return messages[key] || key;
  });
  return i18nMock(getMessage);
});

/**
 * Helper: set up the DOM needed by privatePageDialog before importing.
 * The module has top-level event listeners attached via document.getElementById,
 * so the DOM must exist before the module is imported.
 *
 * Also polyfills HTMLDialogElement methods (showModal/close) since jsdom
 * does not implement them.
 */
function setupDialogDOM() {
  setupPopupDom({ includePending: false });
}

/**
 * Helper: create a minimal PendingSave object.
 */
function createPendingSave(overrides = {}) {
  return {
    title: 'Test Page',
    url: 'https://example.com/test-page',
    content: 'Test content',
    privacyData: null,
    ...overrides,
  };
}

describe('privatePageDialog', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    setupDialogDOM();
    // Ensure chrome.runtime.sendMessage returns a promise by default.
    // The vitest.setup.ts beforeEach reassigns it to the callback-based mock,
    // so we must override it here again with a promise-returning version.
    (global.chrome.runtime.sendMessage as any).mockResolvedValue({ success: true });
  });

  afterEach(async () => {
    // Release any focus trap on the registry-current instance BEFORE resetModules
    // (static imports would reference a stale instance after resets).
    const { focusTrapManager } = await import('../../utils/ui/focusTrap.js');
    focusTrapManager.releaseAll();
    vi.resetModules();
    // Restore DOM
    document.body.innerHTML = '';
  });

  describe('exports', () => {
    it('should export setCurrentPendingSave function', async () => {
      const mod = await import('../privatePageDialog.js');
      mod.wireDialogButtons();
      expect(typeof mod.setCurrentPendingSave).toBe('function');
    });

    it('should export showPrivatePageDialog function', async () => {
      const mod = await import('../privatePageDialog.js');
      mod.wireDialogButtons();
      expect(typeof mod.showPrivatePageDialog).toBe('function');
    });

    it('should export currentPendingSave variable', async () => {
      const mod = await import('../privatePageDialog.js');
      mod.wireDialogButtons();
      expect('currentPendingSave' in mod).toBe(true);
    });
  });

  describe('setCurrentPendingSave', () => {
    it('should set currentPendingSave to the given value', async () => {
      const mod = await import('../privatePageDialog.js');
      mod.wireDialogButtons();
      const save = createPendingSave();
      mod.setCurrentPendingSave(save);
      expect(mod.currentPendingSave).toEqual(save);
    });

    it('should set currentPendingSave to null', async () => {
      const mod = await import('../privatePageDialog.js');
      mod.wireDialogButtons();
      mod.setCurrentPendingSave(createPendingSave());
      mod.setCurrentPendingSave(null);
      expect(mod.currentPendingSave).toBeNull();
    });
  });

  describe('showPrivatePageDialog', () => {
    it('should show the dialog and set message text', async () => {
      // Override chrome.i18n.getMessage for this test
      (global.chrome.i18n.getMessage as any).mockImplementation(
        (key: string, substitutions?: string[]) => {
          if (key === 'warningPrivatePageMessage') {
            return `Warning: ${substitutions?.[0]} - ${substitutions?.[1]}`;
          }
          return key;
        }
      );

      const mod = await import('../privatePageDialog.js');
      mod.wireDialogButtons();
      mod.showPrivatePageDialog(
        'https://example.com/private',
        'auth_required',
        'Basic Auth'
      );

      const dialog = document.getElementById('private-page-dialog') as HTMLDialogElement;
      const messageEl = document.getElementById('dialog-message');

      expect(messageEl!.textContent).toContain('Basic Auth');
      expect(messageEl!.textContent).toContain('https://example.com/private');
      // showModal should have been called on the dialog
      expect(dialog.open).toBe(true);
    });

    it('should use reason when headerValue is empty', async () => {
      (global.chrome.i18n.getMessage as any).mockImplementation(
        (key: string, substitutions?: string[]) => {
          if (key === 'warningPrivatePageMessage') {
            return `Warning: ${substitutions?.[0]} - ${substitutions?.[1]}`;
          }
          return key;
        }
      );

      const mod = await import('../privatePageDialog.js');
      mod.wireDialogButtons();
      mod.showPrivatePageDialog('https://example.com', 'no_reason', '');

      const messageEl = document.getElementById('dialog-message');
      expect(messageEl!.textContent).toContain('no_reason');
    });

    it('should handle missing message element gracefully', async () => {
      document.getElementById('dialog-message')!.remove();

      const mod = await import('../privatePageDialog.js');
      mod.wireDialogButtons();
      // Should not throw when messageEl is null
      expect(() => {
        mod.showPrivatePageDialog('https://example.com', 'reason', 'header');
      }).not.toThrow();
      // The dialog still opens even though the message text cannot be set.
      const dialog = document.getElementById('private-page-dialog') as HTMLDialogElement;
      expect(dialog.open).toBe(true);
    });

    it('should handle missing dialog element gracefully', async () => {
      document.getElementById('private-page-dialog')!.remove();

      const mod = await import('../privatePageDialog.js');
      mod.wireDialogButtons();
      // Should not throw when dialog is null
      expect(() => {
        mod.showPrivatePageDialog('https://example.com', 'reason', 'header');
      }).not.toThrow();
      // The function returns early: no dialog is created and no focus trap is registered.
      expect(document.getElementById('private-page-dialog')).toBeNull();
      const { focusTrapManager } = await import('../../utils/ui/focusTrap.js');
      expect(focusTrapManager.handlers.size).toBe(0);
    });
  });

  describe('dialog-cancel button', () => {
    it('should close the dialog and clear currentPendingSave when cancel is clicked', async () => {
      const mod = await import('../privatePageDialog.js');
      mod.wireDialogButtons();
      mod.setCurrentPendingSave(createPendingSave());

      const dialog = document.getElementById('private-page-dialog') as HTMLDialogElement;
      dialog.showModal(); // Open the dialog first
      expect(dialog.open).toBe(true);

      document.getElementById('dialog-cancel')!.click();

      expect(dialog.open).toBe(false);
      expect(mod.currentPendingSave).toBeNull();
    });
  });

  describe('dialog-save-once button', () => {
    it('should send MANUAL_RECORD via the pending-record seam with force=true and show success', async () => {
      (global.chrome.runtime.sendMessage as any).mockResolvedValue({ success: true });

      const mod = await import('../privatePageDialog.js');
      mod.wireDialogButtons();
      mod.setCurrentPendingSave(createPendingSave());

      document.getElementById('dialog-save-once')!.click();

      await vi.waitFor(() => {
        expect(global.chrome.runtime.sendMessage).toHaveBeenCalledWith({
          type: 'MANUAL_RECORD',
          protocolVersion: 1,
          payload: {
            title: 'Test Page',
            url: 'https://example.com/test-page',
            content: 'Test content',
            force: true,
          },
        });
      });

      const statusDiv = document.getElementById('mainStatus');
      // The gateway seam adds await hops before the status update lands.
      await vi.waitFor(() => {
        expect(statusDiv!.textContent).toBe('Saved to Obsidian');
      });
      expect(statusDiv!.className).toBe('status-message success');
      expect(mod.currentPendingSave).toBeNull();
    });

    it('should show error when record fails', async () => {
      (global.chrome.runtime.sendMessage as any).mockResolvedValue({
        success: false,
        error: 'Connection failed',
      });

      const mod = await import('../privatePageDialog.js');
      mod.wireDialogButtons();
      mod.setCurrentPendingSave(createPendingSave());

      document.getElementById('dialog-save-once')!.click();

      await vi.waitFor(() => {
        const statusDiv = document.getElementById('mainStatus');
        expect(statusDiv!.textContent).toContain('Save error');
        expect(statusDiv!.textContent).toContain('Connection failed');
        expect(statusDiv!.className).toBe('status-message error');
      });

      expect(mod.currentPendingSave).toBeNull();
    });

    it('shows the save error path when sendMessage rejects (caught by the gateway seam)', async () => {
      (global.chrome.runtime.sendMessage as any).mockRejectedValue(
        new Error('Extension context invalidated')
      );

      const mod = await import('../privatePageDialog.js');
      mod.wireDialogButtons();
      mod.setCurrentPendingSave(createPendingSave());

      // The gateway seam normalizes send failures into a failure result, so
      // the dialog now reports the error instead of leaking an unhandled
      // rejection (PBI 2026-09-12-01).
      document.getElementById('dialog-save-once')!.click();

      await vi.waitFor(() => {
        const statusDiv = document.getElementById('mainStatus');
        expect(statusDiv!.textContent).toContain('Save error');
        expect(statusDiv!.textContent).toContain('Extension context invalidated');
        expect(statusDiv!.className).toBe('status-message error');
      });

      expect(mod.currentPendingSave).toBeNull();
    });

    it('should do nothing when currentPendingSave is null', async () => {
      const mod = await import('../privatePageDialog.js');
      mod.wireDialogButtons();
      mod.setCurrentPendingSave(null);

      document.getElementById('dialog-save-once')!.click();

      // The handler returns before any await when there is nothing pending, so
      // one macrotask turn is enough to prove no send was attempted.
      await drainMacrotask();

      expect(global.chrome.runtime.sendMessage).not.toHaveBeenCalled();
    });
  });

  describe('dialog-save-domain button', () => {
    it('should add domain to whitelist and record with force', async () => {
      const { settingsRepository } = await import('../../utils/storage/SettingsRepository.js');
      (settingsRepository.getAll as any).mockResolvedValue({ domain_whitelist: [] });

      const mod = await import('../privatePageDialog.js');
      mod.wireDialogButtons();
      mod.setCurrentPendingSave(
        createPendingSave({ url: 'https://example.com/some-page' })
      );

      document.getElementById('dialog-save-domain')!.click();

      await vi.waitFor(() => {
        // The whitelist array is written through the lock-internal updater
        // seam (PBI 2026-10-18-12); the updater appends to the CURRENT
        // whitelist it receives.
        const updater = (settingsRepository.updateDomainWhitelist as ReturnType<typeof vi.fn>).mock.calls[0]?.[0] as (current: string[]) => string[];
        expect(updater([])).toEqual(['example.com']);
      });

      expect(global.chrome.runtime.sendMessage).toHaveBeenCalledWith({
        type: 'MANUAL_RECORD',
        protocolVersion: 1,
        payload: expect.objectContaining({ force: true }),
      });
    });

    it('should not duplicate existing domain in whitelist', async () => {
      const { settingsRepository } = await import('../../utils/storage/SettingsRepository.js');
      (settingsRepository.getAll as any).mockResolvedValue({
        domain_whitelist: ['example.com'],
      });

      const mod = await import('../privatePageDialog.js');
      mod.wireDialogButtons();
      mod.setCurrentPendingSave(
        createPendingSave({ url: 'https://example.com/another-page' })
      );

      document.getElementById('dialog-save-domain')!.click();

      // saveSettings should NOT be called because the domain already exists
      // (the source code checks !whitelist.includes(domain) before saving).
      // recordWithForce should still be called though.
      await vi.waitFor(() => {
        expect(global.chrome.runtime.sendMessage).toHaveBeenCalled();
      });

      expect(settingsRepository.setAll).not.toHaveBeenCalled();
    });

    it('should handle missing domain extraction gracefully', async () => {
      const { extractDomain } = await import('../../utils/domainUtils.js');
      (extractDomain as any).mockReturnValueOnce('');

      const mod = await import('../privatePageDialog.js');
      mod.wireDialogButtons();
      mod.setCurrentPendingSave(
        createPendingSave({ url: 'invalid-url' })
      );

      document.getElementById('dialog-save-domain')!.click();

      await vi.waitFor(() => {
        // Should still attempt record
        expect(global.chrome.runtime.sendMessage).toHaveBeenCalled();
      });
    });
  });

  describe('recordWithForce (internal)', () => {
    it('should close the dialog before recording', async () => {
      const mod = await import('../privatePageDialog.js');
      mod.wireDialogButtons();
      mod.setCurrentPendingSave(createPendingSave());

      const dialog = document.getElementById('private-page-dialog') as HTMLDialogElement;
      dialog.showModal();

      // Click save-once which calls recordWithForce after closing dialog
      document.getElementById('dialog-save-once')!.click();

      await vi.waitFor(() => {
        expect(global.chrome.runtime.sendMessage).toHaveBeenCalled();
      });

      // Dialog should be closed
      expect(dialog.open).toBe(false);
    });
  });

  describe('edge cases', () => {
    it('should handle missing mainStatus element in recordWithForce', async () => {
      document.getElementById('mainStatus')!.remove();

      const mod = await import('../privatePageDialog.js');
      mod.wireDialogButtons();
      mod.setCurrentPendingSave(createPendingSave());

      // Should not throw
      document.getElementById('dialog-save-once')!.click();

      await vi.waitFor(() => {
        expect(global.chrome.runtime.sendMessage).toHaveBeenCalled();
      });
    });

    it('should handle record response with undefined error field', async () => {
      // Bare failure maps to the gateway sentence (PBI 2026-10-24-01):
      // the guard no longer passes error-less failures through.
      (global.chrome.runtime.sendMessage as any).mockResolvedValue({
        success: false,
      });

      const mod = await import('../privatePageDialog.js');
      mod.wireDialogButtons();
      mod.setCurrentPendingSave(createPendingSave());

      document.getElementById('dialog-save-once')!.click();

      await vi.waitFor(() => {
        const statusDiv = document.getElementById('mainStatus');
        expect(statusDiv!.textContent).toContain('Invalid PENDING_RECORD response');
      });
    });

    it('should call startAutoCloseTimer on successful save', async () => {
      const { startAutoCloseTimer } = await import('../autoClose.js');

      const mod = await import('../privatePageDialog.js');
      mod.wireDialogButtons();
      mod.setCurrentPendingSave(createPendingSave());

      document.getElementById('dialog-save-once')!.click();

      await vi.waitFor(() => {
        expect(startAutoCloseTimer).toHaveBeenCalled();
      });
    });

    it('should not call startAutoCloseTimer on failed save', async () => {
      (global.chrome.runtime.sendMessage as any).mockResolvedValue({
        success: false,
        error: 'Error',
      });
      const { startAutoCloseTimer } = await import('../autoClose.js');

      const mod = await import('../privatePageDialog.js');
      mod.wireDialogButtons();
      mod.setCurrentPendingSave(createPendingSave());

      document.getElementById('dialog-save-once')!.click();

      await vi.waitFor(() => {
        const statusDiv = document.getElementById('mainStatus');
        expect(statusDiv!.textContent).toContain('Save error');
      });

      expect(startAutoCloseTimer).not.toHaveBeenCalled();
    });
  });

  describe('dialog buttons — rejected dependency', () => {
    function expectReported(detail: string): void {
      const statusDiv = document.getElementById('mainStatus');
      expect(statusDiv!.textContent).toContain(detail);
      expect(statusDiv!.className).toBe('status-message error');
      expect(hoistedMockLogError).toHaveBeenCalledWith(
        expect.stringContaining('[privatePageDialog]'),
        expect.objectContaining({ cause: expect.any(Error) }),
        'INT_001'
      );
    }

    it('reports a rejected domain write after the dialog is already closed', async () => {
      const { settingsRepository } = await import('../../utils/storage/SettingsRepository.js');
      (settingsRepository.getAll as any).mockResolvedValue({ domain_whitelist: [] });
      (settingsRepository.updateDomainWhitelist as any).mockRejectedValueOnce(new Error('settings are locked'));

      const mod = await import('../privatePageDialog.js');
      mod.wireDialogButtons();
      mod.showPrivatePageDialog('https://example.com/private', 'auth_required', 'Basic Auth');
      mod.setCurrentPendingSave(createPendingSave({ url: 'https://example.com/some-page' }));

      document.getElementById('dialog-save-domain')!.click();

      await vi.waitFor(() => expect(hoistedMockLogError).toHaveBeenCalled());
      expectReported('settings are locked');
      expect((document.getElementById('private-page-dialog') as HTMLDialogElement).open).toBe(false);
    });
  });

  describe('focusTrap wiring (PBI-25)', () => {
    // NOTE: this file uses vi.resetModules + dynamic imports, so the
    // focusTrapManager must also be resolved dynamically per test —
    // a static import would reference a stale registry instance.
    async function freshTrapManager() {
      const m = await import('../../utils/ui/focusTrap.js');
      return m.focusTrapManager as typeof import('../../utils/ui/focusTrap.js').focusTrapManager;
    }

    function trapCountFor(focusTrapManager: { handlers: Map<string, { element: HTMLElement }> }, id: string): number {
      const el = document.getElementById(id);
      return [...focusTrapManager.handlers.values()].filter((h) => h.element === el).length;
    }

    it('showPrivatePageDialog traps focus and cancel releases it', async () => {
      const mod = await import('../privatePageDialog.js');
      mod.wireDialogButtons();
      const focusTrapManager = await freshTrapManager();
      const trapSpy = vi.spyOn(focusTrapManager, 'trap');
      const releaseSpy = vi.spyOn(focusTrapManager, 'release');
      try {
        mod.showPrivatePageDialog('https://example.com/private', 'auth_required', 'Basic Auth');

        const dialog = document.getElementById('private-page-dialog') as HTMLDialogElement;
        expect(dialog.open).toBe(true);
        expect(trapSpy).toHaveBeenCalledTimes(1);
        expect(trapSpy).toHaveBeenCalledWith(dialog, expect.any(Function));
        expect(trapCountFor(focusTrapManager, 'private-page-dialog')).toBe(1);

        document.getElementById('dialog-cancel')!.click();
        expect(releaseSpy).toHaveBeenCalled();
        expect(trapCountFor(focusTrapManager, 'private-page-dialog')).toBe(0);
      } finally {
        trapSpy.mockRestore();
        releaseSpy.mockRestore();
      }
    });

    it('save-once/save-domain each release the trap', async () => {
      const mod = await import('../privatePageDialog.js');
      mod.wireDialogButtons();
      const focusTrapManager = await freshTrapManager();
      const releaseSpy = vi.spyOn(focusTrapManager, 'release');
      try {
        for (const btnId of ['dialog-save-once', 'dialog-save-domain']) {
          mod.setCurrentPendingSave(createPendingSave());
          mod.showPrivatePageDialog('https://example.com/private', 'reason', 'header');
          expect(trapCountFor(focusTrapManager, 'private-page-dialog')).toBe(1);
          document.getElementById(btnId)!.click();
          // Allow async handlers (whitelist save + record) to settle
          await vi.waitFor(() => {
            expect(trapCountFor(focusTrapManager, 'private-page-dialog')).toBe(0);
          });
        }
        expect(releaseSpy).toHaveBeenCalled();
      } finally {
        releaseSpy.mockRestore();
      }
    });

    it('native close (Escape path) releases the trap', async () => {
      const mod = await import('../privatePageDialog.js');
      mod.wireDialogButtons();
      const focusTrapManager = await freshTrapManager();
      const releaseSpy = vi.spyOn(focusTrapManager, 'release');
      try {
        mod.showPrivatePageDialog('https://example.com/private', 'reason', 'header');
        expect(trapCountFor(focusTrapManager, 'private-page-dialog')).toBe(1);

        (document.getElementById('private-page-dialog') as any).close();
        expect(releaseSpy).toHaveBeenCalled();
        expect(trapCountFor(focusTrapManager, 'private-page-dialog')).toBe(0);
      } finally {
        releaseSpy.mockRestore();
      }
    });

    it('re-open does not double-trap the private-page dialog', async () => {
      const mod = await import('../privatePageDialog.js');
      mod.wireDialogButtons();
      const focusTrapManager = await freshTrapManager();
      const trapSpy = vi.spyOn(focusTrapManager, 'trap');
      try {
        mod.showPrivatePageDialog('https://example.com/a', 'reason', 'header');
        mod.showPrivatePageDialog('https://example.com/b', 'reason', 'header');
        expect(trapSpy).toHaveBeenCalledTimes(2);
        expect(trapCountFor(focusTrapManager, 'private-page-dialog')).toBe(1);
      } finally {
        trapSpy.mockRestore();
      }
    });

    it('showRecordingFailedDialog traps focus and dismiss/retry release it', async () => {
      const mod = await import('../privatePageDialog.js');
      mod.wireDialogButtons();
      const focusTrapManager = await freshTrapManager();
      const trapSpy = vi.spyOn(focusTrapManager, 'trap');
      const releaseSpy = vi.spyOn(focusTrapManager, 'release');
      try {
        mod.showRecordingFailedDialog('https://example.com/page', 'Network error');

        const dialog = document.getElementById('recording-failed-dialog') as HTMLDialogElement;
        expect(dialog.open).toBe(true);
        expect(trapSpy).toHaveBeenCalledWith(dialog, expect.any(Function));
        expect(trapCountFor(focusTrapManager, 'recording-failed-dialog')).toBe(1);

        document.getElementById('recording-failed-dismiss')!.click();
        expect(trapCountFor(focusTrapManager, 'recording-failed-dialog')).toBe(0);

        mod.setCurrentPendingSave(createPendingSave());
        mod.showRecordingFailedDialog('https://example.com/page', 'Network error');
        expect(trapCountFor(focusTrapManager, 'recording-failed-dialog')).toBe(1);
        document.getElementById('recording-failed-retry')!.click();
        await vi.waitFor(() => {
          expect(trapCountFor(focusTrapManager, 'recording-failed-dialog')).toBe(0);
        });
        expect(releaseSpy).toHaveBeenCalled();
      } finally {
        trapSpy.mockRestore();
        releaseSpy.mockRestore();
      }
    });

    it('button handlers close first, then release (closeDialogAndRelease order)', async () => {
      const mod = await import('../privatePageDialog.js');
      mod.wireDialogButtons();
      const focusTrapManager = await freshTrapManager();
      mod.showPrivatePageDialog('https://example.com/private', 'auth_required', 'Basic Auth');
      const dialog = document.getElementById('private-page-dialog') as HTMLDialogElement;
      expect(dialog.open).toBe(true);

      // The helper closes while the trap is still held: the explicit release
      // runs after close() (and the polyfilled 'close' event releases inside
      // close()), but a release must never precede the close.
      let releaseCalls = 0;
      let releasesBeforeClose = -1;
      const origRelease = focusTrapManager.release.bind(focusTrapManager);
      const releaseSpy = vi.spyOn(focusTrapManager, 'release').mockImplementation((trapId: string) => {
        releaseCalls += 1;
        origRelease(trapId);
      });
      const origClose = dialog.close.bind(dialog);
      const closeSpy = vi.spyOn(dialog, 'close').mockImplementation(() => {
        releasesBeforeClose = releaseCalls;
        origClose();
      });
      try {
        document.getElementById('dialog-cancel')!.click();
        expect(dialog.open).toBe(false);
        expect(releasesBeforeClose).toBe(0);
        expect(releaseCalls).toBeGreaterThanOrEqual(1);
        expect(trapCountFor(focusTrapManager, 'private-page-dialog')).toBe(0);
      } finally {
        closeSpy.mockRestore();
        releaseSpy.mockRestore();
      }
    });

    it('interleaved dialogs keep separate trap state', async () => {
      const mod = await import('../privatePageDialog.js');
      mod.wireDialogButtons();
      const focusTrapManager = await freshTrapManager();
      mod.showPrivatePageDialog('https://example.com/a', 'reason', 'header');
      mod.showRecordingFailedDialog('https://example.com/b', 'Network error');
      expect(trapCountFor(focusTrapManager, 'private-page-dialog')).toBe(1);
      expect(trapCountFor(focusTrapManager, 'recording-failed-dialog')).toBe(1);

      // Closing one dialog must not release the other's trap: the trap-id
      // state is per-dialog even though both go through the shared showDialog.
      document.getElementById('dialog-cancel')!.click();
      expect(trapCountFor(focusTrapManager, 'private-page-dialog')).toBe(0);
      expect(trapCountFor(focusTrapManager, 'recording-failed-dialog')).toBe(1);

      document.getElementById('recording-failed-dismiss')!.click();
      expect(trapCountFor(focusTrapManager, 'recording-failed-dialog')).toBe(0);
    });
  });
});

describe('wireDialogButtons remount symmetry (review follow-up)', () => {
  it('repeated wiring of the same DOM stays single-wired', async () => {
    setupDialogDOM();
    const mod = await import('../privatePageDialog.js');
    mod.wireDialogButtons();
    mod.wireDialogButtons();
    mod.setCurrentPendingSave(createPendingSave());

    const dialog = document.getElementById('private-page-dialog') as HTMLDialogElement;
    dialog.showModal();
    document.getElementById('dialog-cancel')!.click();
    expect(mod.currentPendingSave).toBeNull();
  });

  it('wires re-created DOM after a rebuild', async () => {
    const mod = await import('../privatePageDialog.js');
    mod.wireDialogButtons();
    setupDialogDOM();
    mod.wireDialogButtons();
    mod.setCurrentPendingSave(createPendingSave());

    const dialog = document.getElementById('private-page-dialog') as HTMLDialogElement;
    dialog.showModal();
    document.getElementById('dialog-cancel')!.click();
    expect(mod.currentPendingSave).toBeNull();
  });
});
