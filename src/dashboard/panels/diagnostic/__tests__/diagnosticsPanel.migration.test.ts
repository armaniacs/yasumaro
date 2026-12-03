// @vitest-environment wasm-quickjs-dom
import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest';
import { diagnosticsCollector, type DiagnosticsSnapshot } from '../DiagnosticsCollector.js';
import { createDiagnosticsPanel } from '../diagnosticsPanel.js';
import { getMessageOr } from '../../../../utils/i18n.js';
import type { PanelLifecycle } from '../../types.js';

vi.mock('../DiagnosticsCollector.js', () => ({
  diagnosticsCollector: {
    collect: vi.fn(),
  },
}));

function baseSnapshot(overrides: Partial<DiagnosticsSnapshot['sqlite']> = {}): DiagnosticsSnapshot {
  return {
    storage: { bytesUsedKb: '0', savedUrls: '0' },
    sqlite: {
      initialized: true,
      path: 'OPFS:/test.db',
      fallback: false,
      fts5: true,
      opfsMigrationV2Done: true,
      idbMigrationV2Done: true,
      ...overrides,
    },
    deficiencies: [],
    builtInAi: null,
    obsidian: { protocol: 'https', port: '27124', apiKey: '', dailyPath: '' },
    aiProviders: [],
    aiProviderDetails: [],
    extInfo: { version: '0.0.0', name: 'Yasumaro' },
    divergence: { dashboardDetectsOpfs: false, offscreenUsesFallback: false },
    settingsLoadFailed: false,
    debugMode: false,
  };
}

describe('diagnosticsPanel — legacy migration status', () => {
  let panel: PanelLifecycle;
  let container: HTMLDivElement;

  beforeEach(() => {
    if (!(global as unknown as Record<string, unknown>).chrome) {
      (global as unknown as Record<string, unknown>).chrome = {} as unknown as never;
    }
    const chromeAny = (global as unknown as { chrome: Record<string, unknown> }).chrome as Record<string, unknown>;
    const runtime = (chromeAny.runtime as Record<string, unknown>) || {};
    runtime.getManifest = vi.fn(() => ({ version: '0.0.0', name: 'Yasumaro', manifest_version: 3 }));
    chromeAny.runtime = runtime as unknown as typeof chromeAny.runtime;

    vi.mocked(diagnosticsCollector).collect.mockReset();

    panel = createDiagnosticsPanel();
    container = document.createElement('div');
    container.id = 'panel-diagnostics';
    container.innerHTML = `
      <div id="diagStorageStats"></div>
      <div id="diagExtInfo"></div>
      <div id="diagObsidianSettings"></div>
      <div id="diagAiSettings"></div>
      <div id="diagConnectionResult"></div>
      <div id="diagSqliteStats"></div>
      <div id="diagDeficiencyStats"></div>
      <div id="diagBuiltInAiStats"></div>
      <button id="diagBuiltInAiDownloadBtn"></button>
      <div id="diagCompileOptionsStats"></div>
      <div id="diagDivergenceWarning"></div>
      <div id="diagMigrationStats"></div>
      <div id="diagCompileOptionsSection"></div>
      <input id="diagDebugModeToggle" type="checkbox" />
      <button id="diagTestObsidianBtn"></button>
      <button id="diagTestAiBtn"></button>
      <button id="diagTestSqliteBtn"></button>
      <div id="diagSqliteResult"></div>
      <button id="diagMigrateBtn"></button>
      <div id="diagMigrateResult"></div>
      <button id="diagBackfillBtn"></button>
      <div id="diagBackfillResult"></div>
      <button id="diagCleanupBtn"></button>
      <div id="diagCleanupResult"></div>
      <div id="diagBuiltInAiDownloadResult"></div>
    `;
    document.body.appendChild(container);
  });

  afterEach(() => {
    document.body.innerHTML = '';
    vi.restoreAllMocks();
  });

  it('shows completed when both migration flags are true', async () => {
    vi.mocked(diagnosticsCollector).collect.mockResolvedValue(baseSnapshot());

    await panel.mount(container);
    await panel.load?.();

    const migrationStats = container.querySelector('#diagMigrationStats');
    expect(migrationStats?.textContent).toContain('Completed');
  });

  it('shows not completed when either migration flag is false', async () => {
    vi.mocked(diagnosticsCollector).collect.mockResolvedValue(baseSnapshot({ idbMigrationV2Done: false }));

    await panel.mount(container);
    await panel.load?.();

    const migrationStats = container.querySelector('#diagMigrationStats');
    expect(migrationStats?.textContent).toContain('Not completed');
  });

  it('shows unavailable when sqlite status is null', async () => {
    vi.mocked(diagnosticsCollector).collect.mockResolvedValue({
      ...baseSnapshot(),
      sqlite: null,
    });

    await panel.mount(container);
    await panel.load?.();

    const migrationStats = container.querySelector('#diagMigrationStats');
    expect(migrationStats?.textContent).toContain('Failed to check');
  });

  it('shows checking (not a warning) when OPFS migration has not been attempted yet', async () => {
    vi.mocked(diagnosticsCollector).collect.mockResolvedValue(baseSnapshot({
      opfsMigrationV2Done: false,
      opfsMigrationV2LastAttemptedAt: null,
    }));

    await panel.mount(container);
    await panel.load?.();

    const migrationStats = container.querySelector('#diagMigrationStats');
    expect(migrationStats?.textContent).toContain('Checking...');
    expect(migrationStats?.textContent).not.toContain('Not completed');
  });

  it('shows pending (warning) when OPFS migration was attempted but not done', async () => {
    vi.mocked(diagnosticsCollector).collect.mockResolvedValue(baseSnapshot({
      opfsMigrationV2Done: false,
      opfsMigrationV2LastAttemptedAt: '2026-08-29T00:00:00.000Z',
    }));

    await panel.mount(container);
    await panel.load?.();

    const migrationStats = container.querySelector('#diagMigrationStats');
    expect(migrationStats?.textContent).toContain('Not completed');
    expect(migrationStats?.textContent).toContain('Pending');
  });

  it('shows not-applicable (no warning) for IDB when done=false but no legacy IDB DB was found', async () => {
    vi.mocked(diagnosticsCollector).collect.mockResolvedValue(baseSnapshot({
      idbMigrationV2Done: false,
      idbLegacyDbName: null,
    }));

    await panel.mount(container);
    await panel.load?.();

    const migrationStats = container.querySelector('#diagMigrationStats');
    expect(migrationStats?.textContent).toContain('Not applicable');
    expect(migrationStats?.textContent).toContain('Completed');

    // The IDB path row's value must not be styled as a warning/masked — legacy DB confirmed absent.
    const rows = Array.from(migrationStats?.querySelectorAll('.diag-stat-row') ?? []);
    const idbRow = rows.find((r) => r.textContent?.includes('IDB path'));
    expect(idbRow?.querySelector('.diag-stat-value')?.classList.contains('diag-stat-masked')).toBe(false);
  });

  it('shows pending (warning) for IDB when done=false and a legacy IDB DB was found', async () => {
    vi.mocked(diagnosticsCollector).collect.mockResolvedValue(baseSnapshot({
      idbMigrationV2Done: false,
      idbLegacyDbName: 'idb-batch-atomic',
    }));

    await panel.mount(container);
    await panel.load?.();

    const migrationStats = container.querySelector('#diagMigrationStats');
    expect(migrationStats?.textContent).toContain('Pending');
    expect(migrationStats?.textContent).toContain('idb-batch-atomic');
  });

  it('shows current engine, record count, and storage used', async () => {
    vi.mocked(diagnosticsCollector).collect.mockResolvedValue({
      ...baseSnapshot(),
      storage: { bytesUsedKb: '42.0', savedUrls: '123' },
    });

    await panel.mount(container);
    await panel.load?.();

    const migrationStats = container.querySelector('#diagMigrationStats');
    expect(migrationStats?.textContent).toContain('OPFS');
    expect(migrationStats?.textContent).toContain('123');
    expect(migrationStats?.textContent).toContain('42.0 KB');
  });

  // PBI 2026-12-03-08: the two static explanatory notes are pinned here before
  // the always-true hint checks are removed, so the refactor can be judged by
  // DOM equivalence: same elements, same classes, same order in the section.
  // Expected text is read through getMessageOr itself, so the pin holds
  // whichever string the environment resolves (locale bundle or fallback).
  describe('static explanatory notes (pinned DOM output)', () => {
    function helpNotes(migrationStats: Element | null): HTMLParagraphElement[] {
      return Array.from(migrationStats?.querySelectorAll('p.help-text') ?? []) as HTMLParagraphElement[];
    }

    function expectedStaticNotes(): string[] {
      return [
        getMessageOr('diagMigrationNoAbsolutePath', 'sandbox note missing'),
        getMessageOr('diagMigrationIdbExplanation', 'idb note missing'),
      ];
    }

    async function renderMigrationWith(overrides: Partial<DiagnosticsSnapshot> = {}): Promise<Element | null> {
      vi.mocked(diagnosticsCollector).collect.mockResolvedValue({ ...baseSnapshot(), ...overrides });
      await panel.mount(container);
      await panel.load?.();
      return container.querySelector('#diagMigrationStats');
    }

    it('renders exactly the sandbox note and the IDB note as p.help-text, in that order', async () => {
      const notes = helpNotes(await renderMigrationWith());

      expect(notes.map((n) => n.textContent)).toEqual(expectedStaticNotes());
      for (const note of notes) {
        expect(note.tagName).toBe('P');
        expect(note.className).toBe('help-text');
      }
    });

    it('renders both notes regardless of the migration state (they are static, not state-derived)', async () => {
      const legacyPresentNote = getMessageOr('diagMigrationLegacyStillPresent', 'legacy note missing');
      for (const [sqliteOverrides, conditionalNotes] of [
        [{ opfsMigrationV2Done: false, opfsMigrationV2LastAttemptedAt: null }, []],
        [{ opfsMigrationV2Done: false, opfsMigrationV2LastAttemptedAt: '2026-08-29T00:00:00.000Z' }, []],
        [{ idbMigrationV2Done: false, idbLegacyDbName: null }, []],
        [{ idbMigrationV2Done: true, idbLegacyDbName: 'idb-batch-atomic' }, [legacyPresentNote]],
      ] as Array<[Partial<NonNullable<DiagnosticsSnapshot['sqlite']>>, string[]]>) {
        const notes = helpNotes(await renderMigrationWith({
          sqlite: {
            ...baseSnapshot().sqlite,
            ...sqliteOverrides,
          } as NonNullable<DiagnosticsSnapshot['sqlite']>,
        }));

        expect(notes.map((n) => n.textContent)).toEqual([...expectedStaticNotes(), ...conditionalNotes]);
      }
    });

    it('places both notes before the conditional stale-checking hint', async () => {
      const snapshot = baseSnapshot({
        opfsMigrationV2Done: false,
        opfsMigrationV2LastAttemptedAt: null,
      });
      snapshot.storage = { bytesUsedKb: '1', savedUrls: '3' };

      const notes = helpNotes(await renderMigrationWith(snapshot));

      expect(notes.map((n) => n.textContent)).toEqual([
        ...expectedStaticNotes(),
        getMessageOr('diagMigrationCheckingStaleHint', 'stale hint missing'),
      ]);
    });
  });
});
