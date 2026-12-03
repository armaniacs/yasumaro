import { type PanelLifecycle } from '../types.js';
import { loadSettingsToInputs } from '../../../utils/settingsFormBinding.js';
import { GENERAL_SETTINGS_SCHEMA } from '../../../utils/settingsSchemas.js';
import { settingsRepository } from '../../../utils/storage/SettingsRepository.js';
import { type Settings } from '../../../utils/storage/types.js';
import {
  loadGeneralSettings,
  handlePurgeNow, handleContentPurgeNow,
  setupRetentionUnlimitedWarning,
  setupVisibilityToggles,
} from '../../generalSettings/settingsForm.js';
import {
  handleSaveOnly, handleTestObsidian, handleTestAi, handleTestLocalMarkdown,
} from '../../generalSettings/connectionTests.js';
import { handleManualLocalMarkdownExport } from '../../localMarkdownExport.js';
import { generateReviewSummary } from '../../reviewSummaryHandler.js';
import { wireProviderPresetButtons } from '../../generalSettings/providerPresets.js';
import { setupAllFieldValidations, setupObsidianHostValidation, setupGeminiApiVersionValidation } from '../../settings/fieldValidation.js';
import { createAiProviderLayoutController } from './generalSettingsLayout.js';
import { mountWizardReopen } from './generalSettingsWizard.js';
import { mountModelsDevDialog } from './generalSettingsModelsDev.js';
import { refreshSessionLockState } from '../../generalSettings/sessionLockGuard.js';
import { wireDailyNoteFields, refreshDailyNotePreview } from '../../generalSettings/dailyNoteFields.js';
import { logError } from '../../../utils/logger/api.js';
import { ErrorCode } from '../../../utils/logger/types.js';
import { errorMessage } from '../../../utils/errorUtils.js';

const REVIEW_SUMMARY_BUTTONS: ReadonlyArray<{ btnId: string; periodType: 'weekly' | 'monthly' }> = [
  { btnId: 'generateWeeklySummaryBtn', periodType: 'weekly' },
  { btnId: 'generateMonthlySummaryBtn', periodType: 'monthly' },
];

/**
 * Review summary buttons live only on this panel, so their handlers do too.
 * A thin shell over generateReviewSummary, parameterized by period.
 */
async function handleGenerateReviewSummary(btnId: string, periodType: 'weekly' | 'monthly'): Promise<void> {
  const btn = document.getElementById(btnId) as HTMLButtonElement | null;
  const statusEl = document.getElementById('reviewSummaryStatus') as HTMLElement | null;
  await generateReviewSummary({ button: btn, statusElement: statusEl, periodType });
}

export function createGeneralSettingsPanel(): PanelLifecycle & { refresh?: () => Promise<void> } {
  let panelContainer: HTMLElement | null = null;
  // One mutable snapshot shared by mount() and refresh(). The layout toggle
  // reads it lazily, so a per-path local would leave it rebuilding the A/B
  // inputs from the values captured at mount time after any refresh or
  // external write.
  let currentSettings: Settings = {};
  // Shared by refresh() and the import/restore listener so both update the
  // same snapshot and the same inputs. mount() applies the snapshot through
  // the same core once the layout module has built the A mount, so the
  // mount path and the reload paths cannot drift.
  const reloadFromRepository = async (): Promise<void> => {
    const container = panelContainer;
    if (!container) return;
    currentSettings = await settingsRepository.getAll();
    loadSettingsToInputs(container, currentSettings, GENERAL_SETTINGS_SCHEMA);
    await loadGeneralSettings(currentSettings);
    // デイリーノート 2 欄のプレビューは loadSettingsToInputs が input
    // イベントを発火させないため、再読込経路で明示的に追従させる。
    refreshDailyNotePreview();
    // PBI 2026-11-23-03: 設定の再読み込み (import/restore 完了時を含む) でも
    // ロック表示を追従させる。refreshSessionLockState は失敗時に未ロック扱い
    // へ倒す全域関数のため、ここでの例外処理は不要。
    await refreshSessionLockState(container);
  };
  return {
    id: 'panel-general',
    category: 'static-form',
    async mount(container) {
      panelContainer = container;

      const layout = createAiProviderLayoutController({
        container,
        getSettings: () => currentSettings,
      });
      await layout.prepare();

      // PBI 2026-11-23-03 のロック表示は reloadFromRepository の末尾で
      // 追従する (mount / refresh / import-restore の全経路)。
      await reloadFromRepository();

      setupVisibilityToggles(container);

      for (const { btnId, periodType } of REVIEW_SUMMARY_BUTTONS) {
        container.querySelector(`#${btnId}`)?.addEventListener('click', () => handleGenerateReviewSummary(btnId, periodType));
      }

      layout.wire();

      // E2E検出の修正: プロバイダ欄は layout.wire() で後から描画されるため、
      // reload直後の抑止では間に合わない。描画後に抑止を追従させる。
      await refreshSessionLockState(container);

      mountWizardReopen(container);

      wireDailyNoteFields(container);

      const bindTopButton = (id: string, handler: () => void) => {
        container.querySelector(`#${id}`)?.addEventListener('click', () => handler());
      };

      bindTopButton('saveTop', handleSaveOnly);
      bindTopButton('testObsidianBtnTop', handleTestObsidian);
      bindTopButton('testAiBtnTop', handleTestAi);
      bindTopButton('testLocalMarkdownBtnTop', handleTestLocalMarkdown);
      bindTopButton('localExportManualBtn', handleManualLocalMarkdownExport);

      const aiProviderSelect = document.getElementById('aiProvider') as HTMLSelectElement | null;
      setupAllFieldValidations(
        document.getElementById('protocol') as HTMLInputElement | null,
        document.getElementById('port') as HTMLInputElement | null,
        undefined,
        undefined,
        undefined,
        () => aiProviderSelect?.value ?? '',
      );
      setupObsidianHostValidation(container.querySelector('#obsidianHost') as HTMLInputElement | null);
      setupGeminiApiVersionValidation(container.querySelector('#geminiApiVersion') as HTMLInputElement | null);

      mountModelsDevDialog(container);

      wireProviderPresetButtons(container);

      document.getElementById('save')?.addEventListener('click', handleSaveOnly);
      document.getElementById('testObsidianBtn')?.addEventListener('click', handleTestObsidian);
      document.getElementById('testAiBtn')?.addEventListener('click', handleTestAi);
      container.querySelector('#testLocalMarkdownBtnBottom')?.addEventListener('click', () => handleTestLocalMarkdown());
      // The purge handlers render their own failure text; this boundary only
      // stops an unexpected throw from escaping as an unhandled rejection.
      const onPurgeClick = (handler: () => Promise<void>) => async (): Promise<void> => {
        try {
          await handler();
        } catch (error) {
          void logError('General settings: purge failed', { error: errorMessage(error) }, ErrorCode.INTERNAL_ERROR, 'generalSettingsPanel');
        }
      };
      document.getElementById('purgeNowBtn')?.addEventListener('click', onPurgeClick(handlePurgeNow));
      document.getElementById('contentPurgeNowBtn')?.addEventListener('click', onPurgeClick(handleContentPurgeNow));

      // Unlimited-retention warning follows the two record-layer bound selects.
      setupRetentionUnlimitedWarning();

      // Settings import/restore completion (exportImport.ts, encryptedBackupPanel.ts)
      // is signalled with this document event; those flows only see settings
      // modules, so the panel — which owns the snapshot the layout toggle
      // reads — listens itself instead of exposing its instance. A failed
      // reload is logged and must not break the flow's own completion status.
      document.addEventListener('reload-general-settings', async () => {
        try {
          await reloadFromRepository();
        } catch (error) {
          void logError('General settings: reload after import/restore failed', { error: errorMessage(error) }, ErrorCode.INTERNAL_ERROR, 'generalSettingsPanel');
        }
      });
    },
    async refresh() {
      await reloadFromRepository();
    },
  };
}
