// @vitest-environment wasm-quickjs-dom
import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';

/**
 * PBI 2026-12-03-02: live preview and preset chips for the daily note
 * folder + filename template fields. The resolution logic itself is pinned
 * in dailyNotePathBuilder tests; here we pin the wiring: input events
 * re-render, presets fill both fields without saving, unsafe values leave
 * the preview quietly empty (field errors own the message), and rendering
 * is plain textContent (no innerHTML anywhere).
 */

vi.mock('../../../utils/i18n.js', async () => {
  const { mockGetMessage } = await import('../../../../testDir/i18nMock.js');
  const getMessage = vi.fn((key: string) => key);
  return mockGetMessage(getMessage);
});

import { wireDailyNoteFields, refreshDailyNotePreview } from '../dailyNoteFields.js';
import { useTimerClock } from '../../../../testDir/waitPolicy.js';

function buildDom(): void {
  document.body.innerHTML = `
    <input id="dailyPath" type="text" />
    <input id="dailyFilename" type="text" />
    <div id="dailyNotePreview" role="status" aria-live="polite"></div>
    <button type="button" class="daily-preset-chip" data-daily-preset="standard"></button>
    <button type="button" class="daily-preset-chip" data-daily-preset="monthly"></button>
    <button type="button" class="daily-preset-chip" data-daily-preset="dated"></button>
  `;
}

describe('dailyNoteFields live preview (PBI 2026-12-03-02)', () => {
  beforeEach(() => {
    // WHY local components: a UTC-noon instant is a different calendar day
    // east of UTC+12, which would make every assertion below TZ-dependent.
    useTimerClock();
    vi.setSystemTime(new Date(2026, 1, 4, 12, 0, 0));
    buildDom();
  });

  afterEach(() => {
    vi.useRealTimers();
  });

  it('renders the resolved full path for both fields on wire-up', () => {
    (document.getElementById('dailyPath') as HTMLInputElement).value = 'Journal/YYYY/MM/DD';
    (document.getElementById('dailyFilename') as HTMLInputElement).value = 'YYYY-MM-DD-Yasumaro';

    wireDailyNoteFields(document.body);

    expect(document.getElementById('dailyNotePreview')!.textContent).toBe(
      'dailyNotePreviewPrefixJournal/2026/02/04/2026-02-04-Yasumaro.md'
    );
  });

  it('re-renders on input events from either field', () => {
    wireDailyNoteFields(document.body);
    const folder = document.getElementById('dailyPath') as HTMLInputElement;
    const filename = document.getElementById('dailyFilename') as HTMLInputElement;
    const preview = document.getElementById('dailyNotePreview')!;

    folder.value = 'raw/YYYY-MM';
    folder.dispatchEvent(new Event('input'));
    expect(preview.textContent).toBe('dailyNotePreviewPrefixraw/2026-02/2026-02-04.md');

    filename.value = 'YYYY-MM-DD-Yasumaro';
    filename.dispatchEvent(new Event('input'));
    expect(preview.textContent).toBe('dailyNotePreviewPrefixraw/2026-02/2026-02-04-Yasumaro.md');
  });

  it('clears the preview quietly for an unsafe value (field errors own the message)', () => {
    wireDailyNoteFields(document.body);
    const filename = document.getElementById('dailyFilename') as HTMLInputElement;

    filename.value = '../escape';
    filename.dispatchEvent(new Event('input'));

    expect(document.getElementById('dailyNotePreview')!.textContent).toBe('');
  });

  it('renders through textContent only (no innerHTML on the preview path)', () => {
    wireDailyNoteFields(document.body);
    const filename = document.getElementById('dailyFilename') as HTMLInputElement;
    const preview = document.getElementById('dailyNotePreview')!;

    filename.value = '<img src=x onerror=alert(1)>';
    filename.dispatchEvent(new Event('input'));

    expect(preview.innerHTML).not.toContain('<img');
    expect(preview.textContent).toBe('dailyNotePreviewPrefix2026-02-04/<img src=x onerror=alert(1)>.md');
  });

  it('matches the recording path for an empty folder field (frozen date-folder quirk)', () => {
    wireDailyNoteFields(document.body);
    (document.getElementById('dailyPath') as HTMLInputElement).value = '';

    (document.getElementById('dailyPath') as HTMLInputElement).dispatchEvent(new Event('input'));

    // Recording resolves an empty folder to the date itself (buildDailyNotePath
    // frozen semantics), so the preview must not show a filename-only path.
    expect(document.getElementById('dailyNotePreview')!.textContent).toBe(
      'dailyNotePreviewPrefix2026-02-04/2026-02-04.md'
    );
  });

  it('preset chips fill both fields and refresh the preview without saving', () => {
    wireDailyNoteFields(document.body);

    (document.querySelector('[data-daily-preset="dated"]') as HTMLButtonElement).click();

    expect((document.getElementById('dailyPath') as HTMLInputElement).value).toBe('Journal/YYYY/MM/DD');
    expect((document.getElementById('dailyFilename') as HTMLInputElement).value).toBe('YYYY-MM-DD-Yasumaro');
    expect(document.getElementById('dailyNotePreview')!.textContent).toBe(
      'dailyNotePreviewPrefixJournal/2026/02/04/2026-02-04-Yasumaro.md'
    );
  });

  it('refreshDailyNotePreview follows a settings reload without input events', () => {
    wireDailyNoteFields(document.body);
    (document.getElementById('dailyPath') as HTMLInputElement).value = '092.Daily';
    (document.getElementById('dailyFilename') as HTMLInputElement).value = '';

    refreshDailyNotePreview();

    expect(document.getElementById('dailyNotePreview')!.textContent).toBe(
      'dailyNotePreviewPrefix092.Daily/2026-02-04.md'
    );
  });
});
