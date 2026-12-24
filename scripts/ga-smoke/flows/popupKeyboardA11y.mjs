/**
 * popupKeyboardA11y.mjs ― Keyboard-only accessibility checks for popup.html
 * of the real `OW_E2E_PROBE=0` artifact (WCAG 2.1 SC 2.1.1 Keyboard, 2.1.2 No
 * Keyboard Trap, 2.4.3 Focus Order, 2.4.7 Focus Visible).
 *
 * The popup document is opened as an extension tab: the toolbar action popup
 * itself is browser UI that automation cannot open, so window sizing and the
 * hand-over of focus from the toolbar button are outside this check.
 *
 * Phase A runs on a fresh profile (privacy consent dialog), phase B on the
 * main screen after consent. Only real key events are sent (Playwright
 * keyboard -> CDP Input); no element is focused or clicked programmatically.
 */

import { querySqliteRows } from './helpers.mjs';

const MAX_TAB_STEPS = 40;
const SETTLE_MS = 150;
const RECORD_WAIT_MS = 20_000;
const RELOAD_SETTLE_MS = 1_000;

/** Selector for elements that are keyboard-focusable in DOM order. */
export const FOCUSABLE_SELECTOR = [
  'a[href]',
  'button:not([disabled])',
  'input:not([disabled]):not([type="hidden"])',
  'select:not([disabled])',
  'textarea:not([disabled])',
  '[tabindex]:not([tabindex="-1"])',
].join(',');

/**
 * Judge a recorded Tab walk. `sequence` is the list of focused element keys
 * after each Tab press (`'BODY'` when focus left the document's controls),
 * `expected` the visible focusable elements in DOM order.
 */
export function evaluateTabWalk(sequence, expected) {
  const firstExit = sequence.indexOf('BODY');
  const firstLoopIndex = sequence.findIndex((key, idx) => idx > 0 && key === sequence[0]);
  const cycleEnd = [firstExit, firstLoopIndex].filter((i) => i > 0).sort((a, b) => a - b)[0] ?? sequence.length;
  const cycle = sequence.slice(0, cycleEnd);
  const missing = expected.filter((key) => !cycle.includes(key));
  const unexpected = cycle.filter((key) => !expected.includes(key));
  const orderMatches = cycle.length === expected.length && cycle.every((key, i) => key === expected[i]);
  // A trap is a cycle that repeats without ever reaching the end of the
  // document's controls, i.e. it neither exits to the browser nor wraps after
  // covering every expected control.
  const exits = firstExit > 0 || (firstLoopIndex > 0 && missing.length === 0);
  return { cycle, missing, unexpected, orderMatches, exits, trapped: !exits };
}

// Both functions below run inside the page (serialized by the driver), so
// each carries its own copy of the element key logic.
function describeActiveElementInPage() {
  const keyOf = (node) => {
    if (node.id) return `#${node.id}`;
    const cls = node.classList.length ? `.${[...node.classList].join('.')}` : '';
    const type = node.dataset?.type ? `[data-type=${node.dataset.type}]` : '';
    return `${node.tagName.toLowerCase()}${cls}${type}`;
  };
  const el = document.activeElement;
  if (!el || el === document.body || el === document.documentElement) return { key: 'BODY' };
  const cs = getComputedStyle(el);
  const outlineVisible = cs.outlineStyle !== 'none' && parseFloat(cs.outlineWidth) > 0;
  const shadowVisible = cs.boxShadow && cs.boxShadow !== 'none';
  return {
    key: keyOf(el),
    focusVisible: el.matches(':focus-visible'),
    indicator: outlineVisible || Boolean(shadowVisible),
    outline: `${cs.outlineStyle} ${cs.outlineWidth} ${cs.outlineColor}`,
    boxShadow: cs.boxShadow,
    inDialog: Boolean(el.closest('dialog[open]')),
    inWizard: Boolean(el.closest('#onboardingWizard')),
  };
}

function collectExpectedFocusable({ focusableSelector, scopeSelector = null }) {
  const keyOf = (node) => {
    if (node.id) return `#${node.id}`;
    const cls = node.classList.length ? `.${[...node.classList].join('.')}` : '';
    const type = node.dataset?.type ? `[data-type=${node.dataset.type}]` : '';
    return `${node.tagName.toLowerCase()}${cls}${type}`;
  };
  const scope = scopeSelector ? document.querySelector(scopeSelector) : document;
  if (!scope) return [];
  const isRendered = (el) => {
    if (el.closest('.hidden,[hidden]')) return false;
    const r = el.getBoundingClientRect();
    if (r.width === 0 && r.height === 0) return false;
    const cs = getComputedStyle(el);
    return cs.visibility !== 'hidden' && cs.display !== 'none';
  };
  return [...scope.querySelectorAll(focusableSelector)]
    .filter(isRendered)
    .filter((el) => !el.closest('dialog:not([open])'))
    .map(keyOf);
}

async function settle() {
  await new Promise((r) => setTimeout(r, SETTLE_MS));
}

async function press(raw, key, { shift = false } = {}) {
  if (shift) await raw.keyboard.down('Shift');
  await raw.keyboard.press(key);
  if (shift) await raw.keyboard.up('Shift');
  await settle();
}

async function active(raw) {
  return raw.evaluate(describeActiveElementInPage);
}

async function tabUntil(raw, predicate, maxSteps = MAX_TAB_STEPS) {
  for (let i = 0; i < maxSteps; i++) {
    await press(raw, 'Tab');
    const a = await active(raw);
    if (predicate(a)) return a;
  }
  return null;
}

async function walkTabs(raw, maxSteps = MAX_TAB_STEPS) {
  const steps = [];
  for (let i = 0; i < maxSteps; i++) {
    await press(raw, 'Tab');
    const a = await active(raw);
    steps.push(a);
    if (a.key === 'BODY' && i > 0) break;
    if (i > 0 && a.key === steps[0].key) break;
  }
  return steps;
}

// Reloading is the only way to reset Chromium's sequential focus navigation
// starting point; blur() keeps it at the previously focused node.
async function resetFocusStart(popup) {
  await popup.reload();
  await popup.waitForSelector('#recordBtn', { visible: true, timeout: 15_000 });
  // Status panel and banners render after async storage reads.
  await new Promise((r) => setTimeout(r, RELOAD_SETTLE_MS));
}

function check(results, log, id, title, pass, note, details = null) {
  const entry = { id, title, status: pass ? 'pass' : 'fail', note, details };
  results.push(entry);
  log(`    [${entry.status.toUpperCase()}] ${id} ${title} ― ${note}`);
  return entry;
}

/** Phase A: privacy consent dialog on a fresh profile (must run before consent). */
export async function runConsentDialogKeyboardChecks({ session, log = console.log }) {
  const results = [];
  const popup = await session.openExtensionPage('popup.html');
  const raw = popup.raw;
  try {
    await popup.waitForSelector('#privacyConsentModal', { visible: true, timeout: 15_000 });
    await settle();
    const initial = await active(raw);
    check(results, log, 'A1', '同意ダイアログ表示時に焦点がダイアログ内にある', initial.inDialog, `初期焦点=${initial.key}`);

    const steps = await walkTabs(raw, 12);
    const keys = steps.map((s) => s.key);
    const allInDialog = steps.every((s) => s.inDialog);
    check(
      results,
      log,
      'A2',
      'Tab の巡回がモーダルダイアログ内に留まる(aria-modal の期待動作)',
      allInDialog && keys.includes('#consentCheckbox') && keys.includes('#declineConsentBtn'),
      `巡回=${keys.join(' > ')}`,
      { steps },
    );
    const invisible = steps.filter((s) => s.key !== 'BODY' && !(s.focusVisible && s.indicator));
    check(results, log, 'A3', 'ダイアログ内の各焦点に可視の焦点表示がある', invisible.length === 0, invisible.length === 0 ? '全要素で outline/box-shadow を確認' : `焦点表示なし=${invisible.map((s) => s.key).join(', ')}`, { invisible });

    await press(raw, 'Escape');
    const stillOpen = await raw.evaluate(() => document.getElementById('privacyConsentModal')?.open === true);
    check(results, log, 'A4', 'Escape で同意ダイアログが閉じない(明示的な同意操作を要求する仕様)', stillOpen, stillOpen ? 'Escape 後も open' : 'Escape で閉じた');

    const onCheckbox = await tabUntil(raw, (a) => a.key === '#consentCheckbox', 12);
    await press(raw, ' ');
    const checkboxState = await raw.evaluate(() => ({
      checked: document.getElementById('consentCheckbox')?.checked === true,
      acceptEnabled: document.getElementById('acceptConsentBtn')?.disabled === false,
    }));
    check(
      results,
      log,
      'A5',
      'Space で同意チェックボックスを切り替えられ、承諾ボタンが有効になる',
      Boolean(onCheckbox) && checkboxState.checked && checkboxState.acceptEnabled,
      `checked=${checkboxState.checked}, acceptEnabled=${checkboxState.acceptEnabled}`,
    );

    const onAccept = await tabUntil(raw, (a) => a.key === '#acceptConsentBtn', 12);
    await press(raw, 'Enter');
    await popup.waitForSelector('#privacyConsentModal', { hidden: true, timeout: 10_000 }).catch(() => undefined);
    const closed = await raw.evaluate(() => document.getElementById('privacyConsentModal')?.open !== true);
    check(results, log, 'A6', 'Tab で承諾ボタンへ移動し Enter で同意を確定できる', Boolean(onAccept) && closed, closed ? '承諾後にダイアログが閉じた' : 'ダイアログが閉じない');
    // Let the consent write settle before the page goes away.
    await new Promise((r) => setTimeout(r, 1000));
  } finally {
    await popup.close();
  }
  return results;
}

/**
 * Phase B: main screen after consent.
 *
 * The popup reads the active tab of its window. Opened as a tab it would read
 * itself (an extension URL, for which the status panel and the Record button
 * are hidden), so `targetUrl` is opened, brought to the front, and the popup
 * document is (re)loaded as a background tab of the same window. Playwright
 * keeps focus emulation on for background pages, so key events still reach it.
 */
export async function runMainScreenKeyboardChecks({ session, targetUrl, recordTag, log = console.log }) {
  const results = [];
  const target = await session.openPage(targetUrl);
  const popup = await session.openExtensionPage('popup.html');
  const raw = popup.raw;
  const pageErrors = [];
  raw.on?.('pageerror', (err) => pageErrors.push(err.message));
  try {
    await target.raw.bringToFront();
    await resetFocusStart(popup);
    // #pageUrl is visually truncated, so match on the host and path only.
    const shownUrl = await popup.getText('#pageUrl').catch(() => '');
    const { host, pathname } = new URL(targetUrl);
    if (!shownUrl.includes(`${host}${pathname}`)) {
      throw new Error(`popup did not pick up the target tab as the active tab (pageUrl="${shownUrl}")`);
    }
    const consentOpen = await raw.evaluate(() => document.getElementById('privacyConsentModal')?.open === true);
    if (consentOpen) throw new Error('privacy consent dialog is still open; run the consent phase first');

    // The first-run onboarding wizard (role=dialog, aria-modal, focus trap)
    // overlays the main screen until it is completed or skipped.
    await popup.waitForSelector('#onboardingWizard:not(.hidden)', { visible: true, timeout: 5_000 }).catch(() => undefined);
    const wizardOpen = await popup.isVisible('#onboardingWizard:not(.hidden)');
    if (wizardOpen) {
      const wizardExpected = await raw.evaluate(collectExpectedFocusable, {
        focusableSelector: FOCUSABLE_SELECTOR,
        scopeSelector: '#onboardingWizard',
      });
      const wizardSteps = await walkTabs(raw, wizardExpected.length + 3);
      const wizardKeys = wizardSteps.map((s) => s.key);
      const allInside = wizardSteps.every((s) => s.inWizard);
      const coversAll = wizardExpected.every((k) => wizardKeys.includes(k));
      check(
        results,
        log,
        'W1',
        '初回ウィザードで Tab がウィザード内を巡回し全選択肢に届く(aria-modal の期待動作)',
        allInside && coversAll,
        `巡回=${wizardKeys.join(' > ')}`,
        { wizardExpected, wizardSteps },
      );
      const wizardInvisible = wizardSteps.filter((s) => s.key !== 'BODY' && !(s.focusVisible && s.indicator));
      check(
        results,
        log,
        'W2',
        'ウィザード内の各焦点に可視の焦点表示がある',
        wizardInvisible.length === 0,
        wizardInvisible.length === 0 ? '全要素で outline/box-shadow を確認' : `焦点表示なし=${wizardInvisible.map((s) => `${s.key}(${s.outline})`).join(', ')}`,
      );
      await press(raw, 'Escape');
      await popup.waitForSelector('#onboardingWizard', { hidden: true, timeout: 5_000 }).catch(() => undefined);
      const wizardClosed = !(await popup.isVisible('#onboardingWizard:not(.hidden)'));
      const afterEscape = await active(raw);
      check(
        results,
        log,
        'W3',
        'Escape でウィザードを閉じられる(フォーカストラップから抜けられる)',
        wizardClosed,
        `${wizardClosed ? '閉じた' : '閉じない'} / Escape 後の焦点=${afterEscape.key}`,
      );
      if (!wizardClosed) throw new Error('onboarding wizard did not close on Escape; main screen checks cannot run');
    } else {
      check(results, log, 'W0', '初回ウィザード', true, 'ウィザードは表示されなかった(確認対象なし)');
    }

    await resetFocusStart(popup);
    const expected = await raw.evaluate(collectExpectedFocusable, { focusableSelector: FOCUSABLE_SELECTOR });
    const steps = await walkTabs(raw);
    const walk = evaluateTabWalk(
      steps.map((s) => s.key),
      expected,
    );
    check(
      results,
      log,
      'B1',
      '表示中の操作要素すべてに Tab で到達できる',
      walk.missing.length === 0,
      walk.missing.length === 0 ? `到達=${walk.cycle.length} 要素` : `未到達=${walk.missing.join(', ')}`,
      { expected, cycle: walk.cycle },
    );
    check(
      results,
      log,
      'B2',
      'Tab 順序が DOM 順と一致する(正の tabindex による乱れがない)',
      walk.orderMatches,
      walk.orderMatches ? walk.cycle.join(' > ') : `実際=${walk.cycle.join(' > ')} / 期待=${expected.join(' > ')}`,
    );
    check(results, log, 'B3', 'フォーカストラップがない(末尾の次でページ外へ抜けるか先頭へ戻る)', !walk.trapped, walk.trapped ? '同じ部分集合を巡回し続けた' : '末尾の次で焦点がページの操作要素を抜けた');

    const invisible = steps.filter((s) => s.key !== 'BODY' && !(s.focusVisible && s.indicator));
    check(
      results,
      log,
      'B4',
      'Tab で焦点が当たった各要素に可視の焦点表示がある',
      invisible.length === 0,
      invisible.length === 0 ? '全要素で :focus-visible と outline/box-shadow を確認' : `焦点表示なし=${invisible.map((s) => `${s.key}(${s.outline})`).join(', ')}`,
      { steps },
    );

    // Reverse walk: Shift+Tab from the last control must visit the cycle in reverse.
    const lastKey = walk.cycle[walk.cycle.length - 1];
    const reverse = [];
    if (lastKey) {
      await resetFocusStart(popup);
      const atLast = await tabUntil(raw, (a) => a.key === lastKey);
      if (atLast) {
        for (let i = 0; i < walk.cycle.length - 1; i++) {
          await press(raw, 'Tab', { shift: true });
          reverse.push((await active(raw)).key);
        }
      }
    }
    const expectedReverse = walk.cycle.slice(0, -1).reverse();
    const reverseOk = reverse.length === expectedReverse.length && reverse.every((k, i) => k === expectedReverse[i]);
    check(results, log, 'B5', 'Shift+Tab で逆順に移動できる', reverseOk, reverseOk ? '逆順一致' : `実際=${reverse.join(' > ')}`);

    // Activation: the status details disclosure button (no navigation side effects).
    await resetFocusStart(popup);
    const onToggle = await tabUntil(raw, (a) => a.key === '#statusToggleBtn');
    const readToggle = () =>
      raw.evaluate(() => ({
        expanded: document.getElementById('statusToggleBtn')?.getAttribute('aria-expanded'),
        detailsHidden: document.getElementById('statusDetails')?.classList.contains('hidden'),
      }));
    await press(raw, 'Enter');
    const afterEnter = await readToggle();
    await press(raw, ' ');
    const afterSpace = await readToggle();
    check(
      results,
      log,
      'B6',
      'Enter / Space で詳細表示ボタンを操作でき aria-expanded が追従する',
      Boolean(onToggle) && afterEnter.expanded === 'true' && afterEnter.detailsHidden === false && afterSpace.expanded === 'false' && afterSpace.detailsHidden === true,
      `Enter後 expanded=${afterEnter.expanded} hidden=${afterEnter.detailsHidden} / Space後 expanded=${afterSpace.expanded} hidden=${afterSpace.detailsHidden}`,
    );

    const beforeEsc = await active(raw);
    await press(raw, 'Escape');
    const afterEsc = await active(raw);
    const dialogsOpen = await raw.evaluate(() => [...document.querySelectorAll('dialog')].filter((d) => d.open).map((d) => d.id));
    check(
      results,
      log,
      'B7',
      'メイン画面での Escape が焦点を失わせず、ダイアログも開かない',
      dialogsOpen.length === 0 && afterEsc.key === beforeEsc.key,
      `Escape 前=${beforeEsc.key} 後=${afterEsc.key}, open dialog=${dialogsOpen.join(',') || 'なし'}`,
    );

    // Record Now activated from the keyboard must record the active tab
    // through the real popup path.
    await resetFocusStart(popup);
    const onRecord = await tabUntil(raw, (a) => a.key === '#recordBtn');
    if (onRecord) await press(raw, 'Enter');
    let recorded = false;
    const deadline = Date.now() + RECORD_WAIT_MS;
    while (onRecord && !recorded && Date.now() < deadline) {
      const rows = await querySqliteRows(popup, { search: recordTag }).catch(() => []);
      recorded = rows.some((r) => String(r.url || '').includes(recordTag));
      if (!recorded) await new Promise((r) => setTimeout(r, 1000));
    }
    check(
      results,
      log,
      'B8',
      'Tab で「今すぐ記録」へ移動し Enter で前面タブを記録できる',
      Boolean(onRecord) && recorded,
      !onRecord ? '#recordBtn に Tab で到達できない' : recorded ? 'SQLite に記録を確認' : `${RECORD_WAIT_MS / 1000} 秒以内に記録されない`,
    );

    check(results, log, 'B9', 'キーボード操作中にページエラーが出ない', pageErrors.length === 0, pageErrors.length === 0 ? 'pageerror なし' : pageErrors.join(' | '));
  } finally {
    await popup.close();
    await target.close();
  }
  return results;
}
