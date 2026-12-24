import { readFileSync } from 'node:fs';
import path from 'node:path';
import { describe, expect, it } from 'vitest';
import {
  buildShortcutKeyEvents,
  CONTEXT_MENU_ITEM_ID,
  COVERAGE,
  formatCoverageLabel,
  RECORD_COMMAND_NAME,
  renderEntryPointNote,
  summarizeEntryPointCoverage,
} from '../ga-smoke/flows/browserUiEntryPoints.mjs';
import { evaluateTabWalk } from '../ga-smoke/flows/popupKeyboardA11y.mjs';
import {
  computeBrowserStatus,
  DEFAULT_UI_AUTOMATION_BROWSERS,
  parseUiAutomationArgs,
  renderUiAutomationMarkdown,
} from '../ga-smoke/uiAutomation.mjs';

const ROOT = path.resolve(__dirname, '../..');

describe('GA Smoke UI automation ― entry point identifiers', () => {
  it('matches the manifest command, its suggested key and the context menu item id', () => {
    const wxtConfig = readFileSync(path.join(ROOT, 'wxt.config.ts'), 'utf-8');
    expect(wxtConfig).toContain(`'${RECORD_COMMAND_NAME}': {`);
    expect(wxtConfig).toMatch(/suggested_key:\s*\{\s*default:\s*'Alt\+Shift\+Y'\s*\}/);
    const contextMenu = readFileSync(path.join(ROOT, 'src/background/handlers/contextMenuHandlers.ts'), 'utf-8');
    expect(contextMenu).toContain(`id: '${CONTEXT_MENU_ITEM_ID}'`);
  });

  it('builds Alt+Shift+Y key events with the native key code the platform matches accelerators on', () => {
    const mac = buildShortcutKeyEvents('darwin');
    expect(mac.map((e) => e.type)).toEqual(['rawKeyDown', 'keyUp']);
    for (const e of mac) {
      expect(e.modifiers).toBe(1 | 8);
      expect(e.code).toBe('KeyY');
      expect(e.nativeVirtualKeyCode).toBe(0x10);
    }
    expect(buildShortcutKeyEvents('win32')[0]?.nativeVirtualKeyCode).toBe(89);
  });
});

describe('GA Smoke UI automation ― coverage labelling', () => {
  it('never reports handler-level dispatch as UI coverage', () => {
    const summary = summarizeEntryPointCoverage([
      { entryPoint: 'shortcut', coverage: COVERAGE.UI_E2E, status: 'pass' },
      { entryPoint: 'shortcut', coverage: COVERAGE.HANDLER, status: 'pass' },
      { entryPoint: 'omnibox', coverage: COVERAGE.HANDLER, status: 'pass' },
      { entryPoint: 'omnibox', coverage: COVERAGE.NOT_AUTOMATABLE, status: 'not-automatable' },
      { entryPoint: 'contextMenu', coverage: COVERAGE.HANDLER, status: 'fail' },
      { entryPoint: 'contextMenu', coverage: COVERAGE.NOT_AUTOMATABLE, status: 'not-automatable' },
    ]);
    expect(summary.shortcut).toEqual({ coverage: COVERAGE.UI_E2E, failed: false, uiCoveredAutomatically: true });
    expect(summary.omnibox).toEqual({ coverage: COVERAGE.HANDLER, failed: false, uiCoveredAutomatically: false });
    expect(summary.contextMenu).toEqual({
      coverage: COVERAGE.NOT_AUTOMATABLE,
      failed: true,
      uiCoveredAutomatically: false,
    });

    const note = renderEntryPointNote(summary);
    expect(note).toContain(`Alt+Shift+Y=${formatCoverageLabel(COVERAGE.UI_E2E)}`);
    expect(note).toContain(`omnibox(y)=${formatCoverageLabel(COVERAGE.HANDLER)}`);
    expect(note).toContain('[失敗あり]');
    expect(formatCoverageLabel(COVERAGE.HANDLER)).toContain('UI未経由');
  });
});

describe('GA Smoke UI automation ― popup Tab walk judgement', () => {
  const expected = ['#a', '#b', '#c'];

  it('passes a DOM-ordered walk that leaves the page after the last control', () => {
    const walk = evaluateTabWalk(['#a', '#b', '#c', 'BODY'], expected);
    expect(walk).toMatchObject({ missing: [], orderMatches: true, trapped: false });
  });

  it('accepts wrapping to the first control once every control was visited', () => {
    expect(evaluateTabWalk(['#a', '#b', '#c', '#a'], expected).trapped).toBe(false);
  });

  it('flags a cycle that never reaches the remaining controls as a trap', () => {
    const walk = evaluateTabWalk(['#a', '#b', '#a', '#b'], expected);
    expect(walk.trapped).toBe(true);
    expect(walk.missing).toEqual(['#c']);
  });

  it('flags an order that differs from the DOM order', () => {
    const walk = evaluateTabWalk(['#b', '#a', '#c', 'BODY'], expected);
    expect(walk.orderMatches).toBe(false);
    expect(walk.trapped).toBe(false);
  });
});

describe('GA Smoke UI automation ― CLI and report', () => {
  it('parses browsers and rejects unknown arguments', () => {
    expect(parseUiAutomationArgs([]).browsers).toEqual(DEFAULT_UI_AUTOMATION_BROWSERS);
    expect(parseUiAutomationArgs(['--browsers=edge,brave', '--skip-build'])).toMatchObject({
      browsers: ['edge', 'brave'],
      skipBuild: true,
    });
    expect(() => parseUiAutomationArgs(['--browsers=safari'])).toThrow(/Unknown browser/);
    expect(() => parseUiAutomationArgs(['--assisted'])).toThrow(/Unknown argument/);
  });

  it('fails a browser run only on a failed automated check', () => {
    expect(
      computeBrowserStatus({
        entryPoints: { results: [{ status: 'pass' }, { status: 'not-automatable' }] },
        a11y: [{ status: 'pass' }],
      }),
    ).toBe('pass');
    expect(computeBrowserStatus({ entryPoints: { results: [] }, a11y: [{ status: 'fail' }] })).toBe('fail');
  });

  it('renders a Shift-JIS-safe report that labels every coverage level', () => {
    const md = renderUiAutomationMarkdown({
      metadata: { extensionVersion: '6.10.0', gitSha: 'abc1234', timestamp: 't', os: 'macOS', nodeVersion: 'v26' },
      runs: {
        edge: {
          browserVersion: '159',
          status: 'pass',
          entryPoints: {
            results: [
              { entryPoint: 'omnibox', method: 'dispatch', coverage: COVERAGE.HANDLER, status: 'pass', note: 'ok \u2014 ok' },
            ],
            summary: summarizeEntryPointCoverage([
              { entryPoint: 'omnibox', coverage: COVERAGE.HANDLER, status: 'pass' },
            ]),
          },
          a11y: [{ id: 'B1', title: 't', status: 'pass', note: 'a|b' }],
        },
      },
    });
    expect(md).not.toContain('\u2014');
    expect(md).toContain(formatCoverageLabel(COVERAGE.HANDLER));
    expect(md).toContain('a/b');
  });
});
