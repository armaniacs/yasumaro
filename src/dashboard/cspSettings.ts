/**
 * cspSettings.ts
 * Dashboard CSP設定UI管理
 * 条件付きCSP設定の表示・保存・読み込み
 *
 * CspSettingsController クラスとして実装し、DOM参照を
 * コンストラクタで注入可能にする。
 */

import { StorageKeys } from '../utils/storage/types.js';
import { clearElement } from '../utils/domClear.js';
import { CSPValidator } from '../utils/cspValidator.js';
import { OPTIONAL_AI_PROVIDER_HOST_PERMISSIONS } from '../utils/cspDomains.js';
import { settingsRepository, SettingsRepository } from '../utils/storage/SettingsRepository.js';
import { LogType } from '../utils/logger/types.js';
import { addLog } from '../utils/logger/core.js';
import { errorMessage } from '../utils/errorUtils.js';
import { getMessage } from '../utils/i18n.js';
import { showConfirmDialog } from '../utils/ui/confirmDialog.js';
import { showStatus, type StatusType } from '../utils/ui/settingsUiHelper.js';
import { getRegistryEntry } from '../utils/storage/providerCatalogData.js';

/**
 * CSP設定UIのDOM参照インターフェース。
 */
export interface CspSettingsDomRefs {
  conditionalCspEnabled: HTMLInputElement | null;
  cspProviderList: HTMLElement | null;
  cspProviderSearch: HTMLInputElement | null;
  cspSaveButton: HTMLElement | null;
  cspResetButton: HTMLElement | null;
  cspSaveMessage: HTMLElement | null;
  cspResetMessage: HTMLElement | null;
}

function resolveDefaultDomRefs(): CspSettingsDomRefs {
  return {
    conditionalCspEnabled: document.getElementById('conditionalCspEnabled') as HTMLInputElement | null,
    cspProviderList: document.getElementById('cspProviderList'),
    cspProviderSearch: document.getElementById('cspProviderSearch') as HTMLInputElement | null,
    cspSaveButton: document.getElementById('cspSaveButton'),
    cspResetButton: document.getElementById('cspResetButton'),
    cspSaveMessage: document.getElementById('cspSaveMessage'),
    cspResetMessage: document.getElementById('cspResetMessage'),
  };
}

/**
 * Essential permission types and the list-source host each one requests.
 * The requested origin is looked up in OPTIONAL_AI_PROVIDER_HOST_PERMISSIONS
 * (SSOT-derived from listSources.ts), so the mapping only records the host
 * semantic of each type and never a second copy of the origin value.
 */
const ESSENTIAL_PERMISSION_HOSTS: Record<string, string> = {
  'github-raw': 'raw.githubusercontent.com',
  'tranco': 'tranco-list.eu',
};

/**
 * CSP設定UI管理コントローラー。
 * DOM参照は各メソッド呼び出し時に解決し、シングルトンでも安全に再利用できる。
 */
export class CspSettingsController {
  private resolveDom: () => CspSettingsDomRefs;
  private repo: SettingsRepository;
  private abortController: AbortController | null = null;

  constructor(domRefs?: CspSettingsDomRefs, repo: SettingsRepository = settingsRepository) {
    if (domRefs) {
      this.resolveDom = () => domRefs;
    } else {
      this.resolveDom = resolveDefaultDomRefs;
    }
    this.repo = repo;
  }

  /**
   * CSP設定をロードしてUIに反映
   */
  async loadCSPSettings(): Promise<void> {
    // Dispose listeners from a previous load so re-mount/re-load does not
    // stack duplicate handlers on the same elements.
    this.abortController?.abort();
    const controller = new AbortController();
    this.abortController = controller;

    try {
      const settings = await this.repo.getAll();
      const dom = this.resolveDom();

      if (dom.conditionalCspEnabled) {
        dom.conditionalCspEnabled.checked = settings[StorageKeys.CONDITIONAL_CSP_ENABLED] !== false;
      }

      CSPValidator.initializeFromSettings(settings);

      await this.renderProviderList(settings[StorageKeys.CONDITIONAL_CSP_PROVIDERS] ?? []);

      this.bindSearchInput(controller.signal);
      this.bindSaveButton(controller.signal);
      this.bindResetButton(controller.signal);
    } catch (error) {
      addLog(LogType.ERROR, 'CSP settings load failed', { error: errorMessage(error) });
    }
  }

  /**
   * 利用可能なプロバイダーリストを描画
   */
  async renderProviderList(selectedProviders: string[]): Promise<void> {
    const container = this.resolveDom().cspProviderList;
    if (!container) return;

    const availableProviders = CSPValidator.getAvailableProviders();

    const sortedProviders = [...availableProviders].sort((a, b) => {
      const aSelected = selectedProviders.includes(a);
      const bSelected = selectedProviders.includes(b);
      if (aSelected && !bSelected) return -1;
      if (!aSelected && bSelected) return 1;
      return a.localeCompare(b);
    });

    clearElement(container);

    for (const provider of sortedProviders) {
      const domain = CSPValidator.getProviderDomain(provider);
      if (!domain) continue;

      const isSelected = selectedProviders.includes(provider);

      const row = document.createElement('div');
      row.className = 'csp-provider-row' + (isSelected ? ' csp-provider-row--active' : '');

      const checkbox = document.createElement('input');
      checkbox.type = 'checkbox';
      checkbox.id = `csp-provider-${provider}`;
      checkbox.className = 'csp-provider-checkbox';
      checkbox.dataset.provider = provider;
      checkbox.checked = isSelected;

      const label = document.createElement('label');
      label.htmlFor = `csp-provider-${provider}`;
      label.className = 'csp-provider-label';
      label.textContent = `${provider} (${domain})`;

      row.appendChild(checkbox);
      row.appendChild(label);
      container.appendChild(row);
    }
  }

  /**
   * CSP設定を保存
   */
  async saveCSPSettings(): Promise<void> {
    try {
      const dom = this.resolveDom();
      const enabled = dom.conditionalCspEnabled ? dom.conditionalCspEnabled.checked : true;

      const checkboxes = document.querySelectorAll('.csp-provider-checkbox:checked');
      const selectedProviders: string[] = [];
      checkboxes.forEach(checkbox => {
        const provider = checkbox.getAttribute('data-provider');
        if (provider) selectedProviders.push(provider);
      });

      await this.repo.setAll({
        [StorageKeys.CONDITIONAL_CSP_ENABLED]: enabled,
        [StorageKeys.CONDITIONAL_CSP_PROVIDERS]: selectedProviders
      });

      CSPValidator.reset();
      CSPValidator.initializeFromSettings({
        conditional_csp_enabled: enabled,
        conditional_csp_providers: selectedProviders
      });

      this.showMessage(dom.cspSaveMessage, getMessage('cspSaveSuccess'), 'success');
    } catch (error) {
      addLog(LogType.ERROR, 'CSP settings save failed', { error: errorMessage(error) });
      this.showMessage(this.resolveDom().cspSaveMessage, getMessage('cspSaveError'), 'error');
    }
  }

  private bindSearchInput(signal: AbortSignal): void {
    const searchInput = this.resolveDom().cspProviderSearch;
    if (!searchInput) return;

    searchInput.addEventListener('input', () => {
      const query = searchInput.value.toLowerCase();
      const rows = document.querySelectorAll<HTMLElement>('.csp-provider-row');
      rows.forEach(row => {
        const label = row.querySelector('.csp-provider-label')?.textContent?.toLowerCase() || '';
        row.style.display = label.includes(query) ? '' : 'none';
      });
    }, { signal });
  }

  private bindSaveButton(signal: AbortSignal): void {
    const saveButton = this.resolveDom().cspSaveButton;
    if (saveButton) {
      saveButton.addEventListener('click', async (e) => {
        e.preventDefault();
        await this.saveCSPSettings();
      }, { signal });
    }
  }

  private bindResetButton(signal: AbortSignal): void {
    const resetButton = this.resolveDom().cspResetButton;
    if (resetButton) {
      resetButton.addEventListener('click', async (e) => {
        e.preventDefault();
        // Destructive reset needs an explicit confirmation — the accessible
        // dialog seam (PBI 2026-09-17-19) replaces the former window.confirm.
        const confirmed = await showConfirmDialog({
          message: getMessage('cspResetConfirm'),
          dangerous: true,
        });
        if (confirmed) {
          await this.resetCSPSettings();
        }
      }, { signal });
    }
  }

  private async resetCSPSettings(): Promise<void> {
    try {
      await this.repo.setAll({
        [StorageKeys.CONDITIONAL_CSP_ENABLED]: true,
        [StorageKeys.CONDITIONAL_CSP_PROVIDERS]: []
      });

      await this.loadCSPSettings();
      this.showMessage(this.resolveDom().cspResetMessage, getMessage('cspResetSuccess'), 'success');
    } catch (error) {
      addLog(LogType.ERROR, 'CSP settings reset failed', { error: errorMessage(error) });
      this.showMessage(this.resolveDom().cspResetMessage, getMessage('cspResetError'), 'error');
    }
  }

  /**
   * 保存/リセットメッセージ要素にテキストを表示し、3秒後に非表示化する。
   * window.alert の代替として、cspSaveMessage/cspResetMessage 要素にインライン表示する。
   * durationMs は成功・エラーとも 3000ms（元の style.display 経路の契約）。
   */
  private showMessage(element: HTMLElement | null, text: string, type: StatusType): void {
    showStatus(element, text, type, { durationMs: 3000 });
  }

  private static resolveProviderOrigin(provider: string): string | null {
    const catalogEntry = getRegistryEntry(provider);
    if (catalogEntry?.cspDomain) {
      try {
        const u = new URL(catalogEntry.cspDomain);
        return `${u.protocol}//${u.host}/*`;
      } catch {
        return `https://${catalogEntry.cspDomain}/*`;
      }
    }
    const domain = CSPValidator.getProviderDomain(provider);
    if (domain) return `https://${domain}/*`;
    return null;
  }

  static async requestProviderPermission(provider: string): Promise<boolean> {
    try {
      const origin = CspSettingsController.resolveProviderOrigin(provider);
      if (!origin) {
        addLog(LogType.WARN, 'Unknown CSP provider', { provider });
        return false;
      }
      const granted = await chrome.permissions.request({ origins: [origin] });
      return granted === true;
    } catch (error) {
      addLog(LogType.ERROR, 'Failed to request provider permission', { provider, error: errorMessage(error) });
      return false;
    }
  }

  static async requestEssentialPermission(type: string): Promise<boolean> {
    try {
      const host = ESSENTIAL_PERMISSION_HOSTS[type];
      if (!host) {
        addLog(LogType.WARN, 'Unknown essential permission type', { type });
        return false;
      }
      // The origin pattern is selected from the manifest optional permissions
      // SSOT (cspDomains.ts, derived from listSources.ts) instead of a
      // hand-copied literal: a host change in the SSOT updates the request,
      // and a source that leaves the optional permissions fails closed.
      const origin = OPTIONAL_AI_PROVIDER_HOST_PERMISSIONS.find(
        (pattern) => pattern === `https://${host}/*`,
      );
      if (!origin) {
        addLog(LogType.WARN, 'Essential permission origin is not declared as an optional host permission', { type });
        return false;
      }
      const granted = await chrome.permissions.request({ origins: [origin] });
      return granted === true;
    } catch (error) {
      addLog(LogType.ERROR, 'Failed to request essential permission', { type, error: errorMessage(error) });
      return false;
    }
  }

  static async hasPermission(provider: string): Promise<boolean> {
    try {
      const origin = CspSettingsController.resolveProviderOrigin(provider);
      if (!origin) return false;
      const hasPermission = await chrome.permissions.contains({ origins: [origin] });
      return hasPermission === true;
    } catch (error) {
      addLog(LogType.ERROR, 'Failed to check provider permission', { provider, error: errorMessage(error) });
      return false;
    }
  }
}

/**
 * デフォルトインスタンス。既存呼び出し元（staticPanels.ts等）はこれを使う。
 */
export const cspSettings = new CspSettingsController();
