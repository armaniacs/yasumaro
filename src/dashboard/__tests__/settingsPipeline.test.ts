// @vitest-environment wasm-quickjs-dom
/**
 * settingsPipeline.test.ts
 * Branch-coverage tests for saveDashboardSettings and GENERAL_SETTINGS_VALIDATION_FIELDS.
 */
import { describe, it, expect, vi, beforeEach } from 'vitest';

const { mockGetSettings: hoistedGetSettings, mockSaveSettings: hoistedSaveSettings } = vi.hoisted(() => ({
  mockGetSettings: vi.fn(),
  mockSaveSettings: vi.fn(),
}));


vi.mock('../../utils/storage/SettingsRepository.js', async (importOriginal) => {
  const actual = (await importOriginal()) as Record<string, unknown>;
  return {
    ...actual,
    settingsRepository: {
      getAll: hoistedGetSettings,
      setAll: hoistedSaveSettings,
      getMany: hoistedGetSettings,
      clearCache: vi.fn(),
    },
    SettingsRepository: class {
      getAll = hoistedGetSettings;
      setAll = hoistedSaveSettings;
      getMany = hoistedGetSettings;
      clearCache = vi.fn();
    },
  };
});

vi.mock('../../utils/storage/domainFilterCache.js', async (importOriginal) => {
  const actual = (await importOriginal()) as Record<string, unknown>;
  return {
    ...actual,
    updateDomainFilterCache: vi.fn().mockResolvedValue(undefined),
  };
});

vi.mock('../../utils/settingsFormBinding.js', () => ({
  extractSettingsFromInputs: vi.fn(),
  extractLocalMarkdownExportTiming: vi.fn(),
  isProviderConnectionField: (key: string) => /_(base_url|model|api_key)$/i.test(key),
}));

vi.mock('../../utils/settingsSchemas.js', () => ({
  GENERAL_SETTINGS_SCHEMA: [],
}));

vi.mock('../generalSettings/settingsForm.js', () => ({
  collectProviderPrioritySlots: vi.fn().mockReturnValue(['gemini']),
}));

vi.mock('../aiProviderB/priorityListView.js', async (importOriginal) => {
  const actual = await importOriginal<typeof import('../aiProviderB/priorityListView.js')>();
  return {
    ...actual,
    collectBProviderPrioritySlots: vi.fn(actual.collectBProviderPrioritySlots),
  };
});

vi.mock('../settings/fieldValidation.js', () => ({
  clearAllFieldErrors: vi.fn(),
  validateAllFields: vi.fn().mockReturnValue(true),
  setFieldError: vi.fn(),
  ErrorPair: class {},
}));

vi.mock('../../utils/i18n.js', async () => {
  const { mockGetMessage } = await import('../../../testDir/i18nMock.js');
  const getMessage = vi.fn((key: string) => key);
  return mockGetMessage(getMessage);
});

vi.mock('../utils/confirmDialog.js', () => ({
  showConfirmDialog: vi.fn().mockResolvedValue(true),
}));

import { saveDashboardSettings, GENERAL_SETTINGS_VALIDATION_FIELDS, NUMERIC_TO_NULL, applyNumericNullCoercion, renderBPriorityWarnings } from '../settingsPipeline.js';
import { collectProviderPrioritySlots } from '../generalSettings/settingsForm.js';
import { collectBProviderPrioritySlots } from '../aiProviderB/priorityListView.js';
import { settingsRepository } from '../../utils/storage/SettingsRepository.js';
import * as formBinding from '../../utils/settingsFormBinding.js';
import * as fieldValidation from '../settings/fieldValidation.js';
import { GENERAL_SETTINGS_FIELDS } from '../settings/fieldDescriptor.js';
import { showConfirmDialog } from '../utils/confirmDialog.js';
import { MODEL_RESET_MARKER } from '../modelReset.js';
import { initLogger, resetLoggerWiring, getLogs, clearPendingLogs } from '../../utils/logger/core.js';
import { InMemoryLogAdapter } from '../../utils/logger/storageAdapter.js';
import { ImmediateFlushScheduler } from '../../utils/logger/flushScheduler.js';
import { waitForMock } from '../../../testDir/waitPolicy.js';

const mockGetSettings = vi.mocked(settingsRepository.getAll);
const mockSaveSettings = vi.mocked(settingsRepository.setAll);
const mockExtract = vi.mocked(formBinding.extractSettingsFromInputs);
const mockExtractTiming = vi.mocked(formBinding.extractLocalMarkdownExportTiming);
const mockValidateAll = vi.mocked(fieldValidation.validateAllFields);
const mockSetFieldError = vi.mocked(fieldValidation.setFieldError);
const mockConfirm = vi.mocked(showConfirmDialog);

function setupInputs(protocol = 'https', obsidianHost = '127.0.0.1', geminiVersion = 'v1beta') {
  document.body.innerHTML = `
    <input id="protocol" value="${protocol}" />
    <input id="port" value="27123" />
    <input id="obsidianHost" value="${obsidianHost}" />
    <input id="geminiApiVersion" value="${geminiVersion}" />
    <input id="minVisitDuration" value="5" />
    <input id="minScrollDepth" value="50" />
    <input id="maxTokensPerPrompt" value="1000" />
  `;
}

function setupBDom(): void {
  setupInputs('https');
  const list = document.createElement('div');
  list.id = 'bPriorityList';
  list.innerHTML = `
    <div class="b-priority-row">
      <select>
        <option value="">--</option>
        <option value="openai" selected>openai</option>
        <option value="gemini">gemini</option>
      </select>
      <input class="b-priority-model-input" value="gpt-4o" />
    </div>
  `;
  document.body.appendChild(list);
}

beforeEach(() => {
  vi.clearAllMocks();
  mockGetSettings.mockResolvedValue({ existing: 'value' } as never);
  mockSaveSettings.mockResolvedValue(undefined);
  mockExtract.mockReturnValue({});
  mockExtractTiming.mockReturnValue(undefined);
});

describe('saveDashboardSettings', () => {
  it('returns success with defaults', async () => {
    setupInputs('https');
    mockExtract.mockReturnValue({
      sqlite_retention_days: '7',
      sqlite_max_records: '1000',
      content_retention_days: '30',
      content_max_records: '500',
    });

    const result = await saveDashboardSettings();

    expect(result.success).toBe(true);
    // Delta contract (PBI 2026-09-17-17): only the extracted form keys enter
    // the payload — stored keys absent from the form are not re-written.
    // PBI 2026-10-18-12: the write options carry the coalesced-conflict hook.
    expect(mockSaveSettings).toHaveBeenCalledWith(
      {
        ai_provider_priority_list: ['gemini'],
        // PBI 2026-10-23-02: the per-media map rides the same save (empty
        // when the inputs are blank — defaults stay in force).
        media_thresholds: {},
        sqlite_retention_days: 7,
        sqlite_max_records: 1000,
        content_retention_days: 30,
        content_max_records: 500,
      },
      expect.objectContaining({ onConflictCoalesced: expect.any(Function) }),
    );
  });

  it('does not blank a stored provider connection field with an empty extracted value', async () => {
    setupInputs('https');
    mockGetSettings.mockResolvedValue({
      openai_base_url: 'https://api.ai.sakura.ad.jp/v1',
      openai_model: 'preview/gemma-4-31B-it',
      openai_api_key: { iv: 'x', ciphertext: 'y' },
      openai_2_base_url: '',
    });
    // A broken form yields empty strings for provider fields.
    mockExtract.mockReturnValue({
      openai_base_url: '',
      openai_model: '',
      openai_api_key: '',
      openai_2_base_url: '',
      openai_2_model: 'llama-3',
    });

    await saveDashboardSettings();

    const saved = mockSaveSettings.mock.calls[0]?.[0] as Record<string, unknown>;
    // Empty extracted values for stored non-empty provider fields are SKIPPED
    // (absent from the delta) — the storage keeps the stored values.
    expect('openai_base_url' in saved).toBe(false);
    expect('openai_model' in saved).toBe(false);
    expect('openai_api_key' in saved).toBe(false);
    // A genuinely new non-empty value is still written
    expect(saved.openai_2_model).toBe('llama-3');
    // Empty over empty is harmless
    expect(saved.openai_2_base_url).toBe('');
  });

  it('calls onSuccess callback when provided', async () => {
    setupInputs('https');
    const onSuccess = vi.fn();
    const result = await saveDashboardSettings({ onSuccess });
    expect(result.success).toBe(true);
    expect(onSuccess).toHaveBeenCalled();
  });

  describe('model reset markers (PBI 2026-12-02-04)', () => {
    function makeMarkedModelInput(storageKey: string): HTMLInputElement {
      const el = document.createElement('input');
      el.type = 'text';
      el.setAttribute('data-storage-key', storageKey);
      el.setAttribute(MODEL_RESET_MARKER, 'true');
      el.value = '';
      document.body.appendChild(el);
      return el;
    }

    it('writes null for a marked model key, bypassing the blank-value guard', async () => {
      setupInputs('https');
      makeMarkedModelInput('gemini_model');
      mockGetSettings.mockResolvedValue({ gemini_model: 'gemini-1.5-flash' });
      // A broken form would extract '' — the marker converts it to null.
      mockExtract.mockReturnValue({ gemini_model: '' });

      await saveDashboardSettings();

      const saved = mockSaveSettings.mock.calls[0]?.[0] as Record<string, unknown>;
      // null (not ''): provider constructors fall back to the recommended
      // default on null/absent, while '' would be used verbatim and break
      // every summary call.
      expect(saved.gemini_model).toBeNull();
    });

    it('writes null even when the marked key was absent from the extraction', async () => {
      setupInputs('https');
      makeMarkedModelInput('openai_model');
      mockGetSettings.mockResolvedValue({});
      mockExtract.mockReturnValue({});

      await saveDashboardSettings();

      const saved = mockSaveSettings.mock.calls[0]?.[0] as Record<string, unknown>;
      expect(saved.openai_model).toBeNull();
    });

    it('clears the markers after a successful save', async () => {
      setupInputs('https');
      const el = makeMarkedModelInput('gemini_model');
      mockGetSettings.mockResolvedValue({});
      mockExtract.mockReturnValue({});

      await saveDashboardSettings();

      expect(el.hasAttribute(MODEL_RESET_MARKER)).toBe(false);
    });

    it('respects a value typed after the reset click instead of writing null', async () => {
      // Review fix (PR #231): the marker expresses "unset this model", but a
      // manual re-entry after the click is a newer intent. The typed value
      // must win on save instead of being clobbered to null.
      setupInputs('https');
      makeMarkedModelInput('gemini_model');
      mockGetSettings.mockResolvedValue({ gemini_model: 'gemini-1.5-flash' });
      mockExtract.mockReturnValue({ gemini_model: 'llama3' });

      await saveDashboardSettings();

      const saved = mockSaveSettings.mock.calls[0]?.[0] as Record<string, unknown>;
      expect(saved.gemini_model).toBe('llama3');
    });

    it('keeps the markers when the save fails, so the next Save retries the intent', async () => {
      setupInputs('https');
      const el = makeMarkedModelInput('gemini_model');
      mockGetSettings.mockResolvedValue({});
      mockExtract.mockReturnValue({});
      // Once-scoped: the module-level default (true) must survive this test.
      mockValidateAll.mockReturnValueOnce(false);

      const result = await saveDashboardSettings();
      expect(result.success).toBe(false);
      expect(el.hasAttribute(MODEL_RESET_MARKER)).toBe(true);
    });

    it('protects a stored null model from being clobbered back to an empty string', async () => {
      // The reset state (stored null) must survive later saves that leave the
      // model field empty: null is the deliberate "follow the default" state,
      // and '' would be used verbatim by GeminiProvider.
      setupInputs('https');
      mockGetSettings.mockResolvedValue({ gemini_model: null } as unknown as Awaited<ReturnType<typeof settingsRepository.getAll>>);
      mockExtract.mockReturnValue({ gemini_model: '' });

      await saveDashboardSettings();

      const saved = mockSaveSettings.mock.calls[0]?.[0] as Record<string, unknown>;
      expect('gemini_model' in saved).toBe(false);
    });
  });

  it('uses custom formSelector and passes extraValidationPairs', async () => {
    setupInputs('https');
    const extraPairs: fieldValidation.ErrorPair[] = [
      [null, 'extraError'],
    ];
    mockExtract.mockReturnValue({});
    await saveDashboardSettings({ formSelector: '#custom-form', extraValidationPairs: extraPairs });
    expect(fieldValidation.clearAllFieldErrors).toHaveBeenCalledWith(
      expect.arrayContaining(extraPairs),
    );
  });

  it('returns validation_failed when the descriptor sweep rejects a field', async () => {
    setupInputs('https');
    mockValidateAll.mockReturnValueOnce(false);
    const result = await saveDashboardSettings();
    expect(result.success).toBe(false);
    expect(result.error).toBe('validation_failed');
  });

  it('sweeps every field through the descriptor table (no per-field wiring)', async () => {
    setupInputs('https');
    await saveDashboardSettings();
    // The sweep resolves its own inputs from the table, so the call site
    // passes no field list — a new table row needs no edit here.
    expect(mockValidateAll).toHaveBeenCalledWith();
  });

  it('returns http_confirm_cancelled when user cancels http protocol', async () => {
    setupInputs('http');
    mockConfirm.mockResolvedValueOnce(false);
    const result = await saveDashboardSettings();
    expect(result.success).toBe(false);
    expect(result.error).toBe('http_confirm_cancelled');
  });

  it('returns http_non_loopback_blocked when http targets a non-loopback host', async () => {
    setupInputs('http', '192.168.1.10');
    const result = await saveDashboardSettings();
    expect(result.success).toBe(false);
    expect(result.error).toBe('http_non_loopback_blocked');
    // Gate must run BEFORE the confirm dialog: no dialog on a blocked config
    expect(mockConfirm).not.toHaveBeenCalled();
    // Field error is surfaced on the host input
    expect(mockSetFieldError).toHaveBeenCalledTimes(1);
  });

  it('proceeds when http protocol is confirmed', async () => {
    setupInputs('http');
    mockConfirm.mockResolvedValueOnce(true);
    const result = await saveDashboardSettings();
    expect(result.success).toBe(true);
  });

  it('skips timing extraction when includeTiming is false', async () => {
    setupInputs('https');
    await saveDashboardSettings({ includeTiming: false });
    expect(mockExtractTiming).not.toHaveBeenCalled();
  });

  it('includes timing when extractLocalMarkdownExportTiming returns a value', async () => {
    setupInputs('https');
    mockExtractTiming.mockReturnValueOnce('on_save');
    await saveDashboardSettings();
    expect(mockSaveSettings).toHaveBeenCalledWith(
      expect.objectContaining({ local_markdown_export_timing: 'on_save' }),
      expect.objectContaining({ onConflictCoalesced: expect.any(Function) }),
    );
  });

  it('converts empty string and undefined retention values to null', async () => {
    setupInputs('https');
    mockExtract.mockReturnValue({
      sqlite_retention_days: '',
      sqlite_max_records: undefined,
      content_retention_days: '30',
      content_max_records: '',
    });
    await saveDashboardSettings();
    expect(mockSaveSettings).toHaveBeenCalledWith(
      expect.objectContaining({
        sqlite_retention_days: null,
        sqlite_max_records: null,
        content_retention_days: 30,
        content_max_records: null,
      }),
      expect.objectContaining({ onConflictCoalesced: expect.any(Function) }),
    );
  });

  it('converts numeric string retention values to numbers', async () => {
    setupInputs('https');
    mockExtract.mockReturnValue({
      sqlite_retention_days: '14',
      sqlite_max_records: '2000',
      content_retention_days: '60',
      content_max_records: '1000',
    });
    await saveDashboardSettings();
    expect(mockSaveSettings).toHaveBeenCalledWith(
      expect.objectContaining({
        sqlite_retention_days: 14,
        sqlite_max_records: 2000,
        content_retention_days: 60,
        content_max_records: 1000,
      }),
      expect.objectContaining({ onConflictCoalesced: expect.any(Function) }),
    );
  });

  it('handles missing DOM elements gracefully (null inputs)', async () => {
    document.body.innerHTML = '';
    mockValidateAll.mockReturnValueOnce(true);
    mockExtract.mockReturnValue({});
    const result = await saveDashboardSettings();
    expect(result.success).toBe(true);
  });

  it("returns collector_failed without writing when priority collection throws (PBI 2026-10-02-09)", async () => {
    // Parity: the pre-consolidation save path let the A-collector throw abort
    // the save; the consolidated helper swallowed it and persisted []. The
    // restore decision aborts again via this catch, preserving stored slots.
    setupInputs('https');
    vi.mocked(collectProviderPrioritySlots).mockImplementationOnce(() => {
      throw new Error('injected collector failure');
    });
    const result = await saveDashboardSettings();
    expect(result).toEqual({ success: false, error: 'collector_failed' });
    expect(mockSaveSettings).not.toHaveBeenCalled();
  });

  it('aborts a B-layout save when the B collector throws instead of persisting A-fallback content', async () => {
    // Parity: pre-fix the B-collector throw was swallowed into the A
    // collector (['gemini'] here) and saved while the B UI still showed valid
    // rows — the same collector_failed abort as an A-throw must apply.
    setupBDom();
    mockGetSettings.mockResolvedValue({ ai_provider_layout: 'b' } as never);
    vi.mocked(collectBProviderPrioritySlots).mockImplementationOnce(() => {
      throw new Error('injected B-collector failure');
    });

    const result = await saveDashboardSettings();

    expect(result).toEqual({ success: false, error: 'collector_failed' });
    expect(mockSaveSettings).not.toHaveBeenCalled();
  });

  it('saves the B rows content when the B collector succeeds (UI and saved value agree)', async () => {
    setupBDom();
    mockGetSettings.mockResolvedValue({ ai_provider_layout: 'b' } as never);

    const result = await saveDashboardSettings();

    expect(result.success).toBe(true);
    expect(mockSaveSettings).toHaveBeenCalledWith(
      expect.objectContaining({
        ai_provider_priority_list: [{ provider: 'openai', model: 'gpt-4o' }],
      }),
      expect.objectContaining({ onConflictCoalesced: expect.any(Function) }),
    );
  });
});

describe('NUMERIC_TO_NULL coercion table', () => {
  it('covers the four retention keys', () => {
    expect([...NUMERIC_TO_NULL].sort()).toEqual(
      ['content_max_records', 'content_retention_days', 'sqlite_max_records', 'sqlite_retention_days'].sort(),
    );
  });

  it("maps '' and undefined to null and numeric strings via Number()", () => {
    const delta: Record<string, unknown> = {
      sqlite_retention_days: '',
      sqlite_max_records: undefined,
      content_retention_days: '30',
      content_max_records: '0',
    };
    applyNumericNullCoercion(delta);
    expect(delta).toEqual({
      sqlite_retention_days: null,
      sqlite_max_records: null,
      content_retention_days: 30,
      content_max_records: 0,
    });
  });

  it('saves with a single pipeline snapshot read (plus downstream reads)', async () => {
    setupInputs('https');
    mockExtract.mockReturnValue({});
    await saveDashboardSettings();
    // Pipeline snapshot (layout + blank-guard share one getAll) plus the
    // provider-origin confirmation and domain-filter cache reads — previously
    // 4 (2 pipeline + 2 downstream).
    expect(mockGetSettings).toHaveBeenCalledTimes(3);
  });
});

describe('renderBPriorityWarnings', () => {
  it('renders the duplicate warning and marks duplicate rows', () => {
    setupBDom();
    const bList = document.getElementById('bPriorityList') as HTMLElement;
    bList.innerHTML += `
    <div class="b-priority-row">
      <select>
        <option value="openai" selected>openai</option>
      </select>
      <input class="b-priority-model-input" value="gpt-4o" />
    </div>
    `;
    const { p1Empty } = renderBPriorityWarnings(bList);
    expect(p1Empty).toBe(false);
    const warn = bList.querySelector('.b-priority-warn') as HTMLElement | null;
    expect(warn).not.toBeNull();
    expect(warn!.classList.contains('field-error')).toBe(true);
    expect(warn!.getAttribute('role')).toBe('alert');
    expect(warn!.textContent).toBe('aiProviderPriorityDuplicateWarning');
    expect(bList.querySelectorAll('.b-priority-row.has-error')).toHaveLength(2);
  });

  it('renders the P1-required warning and removes it once P1 is filled', () => {
    setupBDom();
    const bList = document.getElementById('bPriorityList') as HTMLElement;
    (bList.querySelector('.b-priority-row select') as HTMLSelectElement).value = '';
    expect(renderBPriorityWarnings(bList).p1Empty).toBe(true);
    const reqWarn = bList.querySelector('.b-priority-req-warn') as HTMLElement | null;
    expect(reqWarn).not.toBeNull();
    expect(reqWarn!.classList.contains('field-error')).toBe(true);
    expect(reqWarn!.getAttribute('role')).toBe('alert');
    expect(reqWarn!.textContent).toBe('aiProviderPriority1Required');
    expect(bList.querySelectorAll('.b-priority-row.has-error')).toHaveLength(1);
    (bList.querySelector('.b-priority-row select') as HTMLSelectElement).value = 'openai';
    expect(renderBPriorityWarnings(bList).p1Empty).toBe(false);
    expect(bList.querySelector('.b-priority-req-warn')).toBeNull();
    expect(bList.querySelectorAll('.b-priority-row.has-error')).toHaveLength(0);
  });
});

describe('GENERAL_SETTINGS_VALIDATION_FIELDS', () => {
  it('contains 10 entries (7 legacy + dailyPath + dailyFilename + localMarkdownExportPath)', () => {
    expect(GENERAL_SETTINGS_VALIDATION_FIELDS).toHaveLength(10);
  });

  it('projects the descriptor table so cleared errorIds cannot drift from the raisers', () => {
    expect(GENERAL_SETTINGS_VALIDATION_FIELDS).toEqual(
      GENERAL_SETTINGS_FIELDS.map(({ storageKey, elementId, errorId }) => ({ storageKey, elementId, errorId })),
    );
  });
});

describe('logInfo argument contract', () => {
  beforeEach(() => {
    clearPendingLogs();
    initLogger({ storage: new InMemoryLogAdapter(), scheduler: new ImmediateFlushScheduler() });
  });

  afterEach(() => {
    resetLoggerWiring();
    clearPendingLogs();
  });

  it("records the collector failure text in the message slot with settingsPipeline as source", async () => {
    setupInputs('https');
    mockGetSettings.mockResolvedValue({ ai_provider_layout: 'a' } as never);
    vi.mocked(collectProviderPrioritySlots).mockImplementationOnce(() => {
      throw new Error('injected collector failure');
    });

    const result = await saveDashboardSettings();
    expect(result).toEqual({ success: false, error: 'collector_failed' });

    await waitForMock(async () => {
      const logs = await getLogs();
      const entry = logs.find((l) => l.message === 'Provider priority collection failed; aborting save');
      expect(entry).toBeDefined();
      expect(entry!.type).toBe('INFO');
      const details = entry!.details as Record<string, unknown>;
      expect(details._source).toBe('settingsPipeline');
      expect(details.layout).toBe('a');
    });
  });

  it("records the skipped-provider-field note in the message slot with settingsPipeline as source", async () => {
    setupInputs('https');
    mockGetSettings.mockResolvedValue({
      openai_base_url: 'https://api.ai.sakura.ad.jp/v1',
      openai_model: 'preview/gemma-4-31B-it',
      openai_api_key: { iv: 'x', ciphertext: 'y' },
    } as never);
    mockExtract.mockReturnValue({
      openai_base_url: '',
      openai_model: '',
      openai_api_key: '',
    });

    await saveDashboardSettings();

    await waitForMock(async () => {
      const logs = await getLogs();
      const entry = logs.find((l) => (l.details as Record<string, unknown>).key === 'openai_base_url');
      expect(entry).toBeDefined();
      expect(entry!.message).toBe('Skipped overwriting a stored provider connection field with an empty value');
      expect((entry!.details as Record<string, unknown>)._source).toBe('settingsPipeline');
    });
  });
});
