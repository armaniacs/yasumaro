/**
 * Capture store screenshots and visual-check images for a release, without
 * manual browser work.
 *
 * Reuses the chrome.* mock from capture-store-screenshots.mjs, but drives any
 * installed Chromium-family browser (Brave / Edge / Chrome) and does NOT force
 * colours, so the shots show the real stylesheet in light and dark.
 *
 * Usage:
 *   node scripts/capture-release-screenshots.mjs --mode=store  [--browser=brave]
 *   node scripts/capture-release-screenshots.mjs --mode=check  --out=/tmp/shots
 *
 * Modes:
 *   store  1280x800 store images (en -> <out>, ja -> <out>/ja), light theme.
 *   check  every main panel in en/ja (light) plus dark dashboard shots, and a
 *          computed-style contrast report for `.btn-activate` (check-report.json).
 */
import { chromium } from 'playwright';
import path from 'path';
import { fileURLToPath } from 'url';
import fs from 'fs';
import http from 'http';
import { mockChromeApisInitScript, dismissModals } from './capture-store-screenshots.mjs';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.join(__dirname, '..');
const DIST = path.join(ROOT, 'dist', 'chromium-mv3');
const VIEWPORT = { width: 1280, height: 800 };

const BROWSERS = {
  brave: '/Applications/Brave Browser.app/Contents/MacOS/Brave Browser',
  edge: '/Applications/Microsoft Edge.app/Contents/MacOS/Microsoft Edge',
};

const args = Object.fromEntries(
  process.argv.slice(2).filter((a) => a.startsWith('--')).map((a) => {
    const [k, v = 'true'] = a.slice(2).split('=');
    return [k, v];
  }),
);
const MODE = args.mode || 'store';
const BROWSER = args.browser || 'brave';
const OUT = path.resolve(args.out || path.join(ROOT, 'dev-docs', 'store-assets', 'screenshots'));

const CHECK_PANELS = [
  'panel-general', 'panel-domain', 'panel-prompt', 'panel-privacy', 'panel-content',
  'panel-tags', 'panel-diagnostics', 'panel-sqlite-history', 'panel-archive',
  'panel-export-import', 'panel-webhook-export', 'panel-ask-history', 'panel-session-timeline',
];

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

const MIME = {
  '.html': 'text/html', '.js': 'application/javascript', '.mjs': 'application/javascript',
  '.css': 'text/css', '.json': 'application/json', '.png': 'image/png',
  '.svg': 'image/svg+xml', '.wasm': 'application/wasm', '.ico': 'image/x-icon',
};

function serve(root) {
  return new Promise((resolve, reject) => {
    const server = http.createServer((req, res) => {
      const p = path.resolve(root, decodeURIComponent(new URL(req.url, 'http://x').pathname).slice(1));
      if (!p.startsWith(root + path.sep)) { res.writeHead(403); res.end(); return; }
      fs.readFile(p, (err, data) => {
        if (err) { res.writeHead(404); res.end(); return; }
        res.writeHead(200, { 'Content-Type': MIME[path.extname(p).toLowerCase()] || 'application/octet-stream' });
        res.end(data);
      });
    });
    server.listen(0, '127.0.0.1', () => resolve(server));
    server.on('error', reject);
  });
}

function loadMessages(lang) {
  return JSON.parse(fs.readFileSync(path.join(ROOT, 'public', '_locales', lang, 'messages.json'), 'utf-8'));
}

// Runs after the shared mock: aligns UI language, manifest version and consent
// record with the current build so no stale values or consent dialog appear.
function overrideScript({ lang, version, consentVersion }) {
  window.chrome.i18n.getUILanguage = () => lang;
  window.chrome.i18n.getAcceptLanguages = () => Promise.resolve([lang]);
  const manifest = window.chrome.runtime.getManifest();
  window.chrome.runtime.getManifest = () => ({ ...manifest, version });
  window.chrome.storage.local.set({
    privacy_consent: { hasConsented: true, consentDate: new Date().toISOString(), consentVersion },
    onboarding_wizard_completed: true,
    onboarding_wizard_type: 'obsidian',
    settings: { onboarding_wizard_completed: true, onboarding_wizard_type: 'obsidian' },
  });
}

async function newContext(browser, base, lang, colorScheme) {
  const pkg = JSON.parse(fs.readFileSync(path.join(ROOT, 'package.json'), 'utf-8'));
  const consentSrc = fs.readFileSync(path.join(ROOT, 'src', 'utils', 'storage', 'privacyConsent.ts'), 'utf-8');
  const consentVersion = /PRIVACY_POLICY_VERSION\s*=\s*'([^']+)'/.exec(consentSrc)[1];
  const context = await browser.newContext({ viewport: VIEWPORT, colorScheme, locale: lang });
  await context.addInitScript(mockChromeApisInitScript, { messages: loadMessages(lang), baseUrl: base });
  await context.addInitScript(overrideScript, { lang, version: args.version || pkg.version, consentVersion });
  return context;
}

async function openPanel(page, base, panelId) {
  await page.goto(`${base}/options.html`);
  await page.locator('#dashboardLayout').waitFor({ state: 'visible', timeout: 15000 });
  await dismissModals(page);
  await page.evaluate((id) => document.querySelector(`#sidebar .sidebar-nav-btn[data-panel="${id}"]`)?.click(), panelId);
  await sleep(600);
  await dismissModals(page);
  await page.locator(`#${panelId}`).waitFor({ state: 'visible', timeout: 10000 });
  await sleep(300);
}

async function shootPopupFramed(context, base, outPath, dark) {
  const page = await context.newPage();
  await page.goto(`${base}/popup.html`);
  await page.locator('#mainScreen').waitFor({ state: 'visible', timeout: 15000 });
  await sleep(800);
  const buf = await page.locator('body').screenshot();
  await page.close();
  const frame = await context.newPage();
  await frame.setViewportSize(VIEWPORT);
  const bg = dark ? '#0e0e12' : '#f5f0e8';
  await frame.setContent(`<!DOCTYPE html><html><body style="margin:0;width:1280px;height:800px;display:flex;align-items:center;justify-content:center;background:${bg}">
    <img style="max-height:720px;max-width:720px;border-radius:16px;box-shadow:0 32px 64px -12px rgba(0,0,0,.25)" src="data:image/png;base64,${buf.toString('base64')}"></body></html>`);
  await sleep(200);
  await frame.screenshot({ path: outPath });
  await frame.close();
}

async function runStore(browser, base) {
  for (const lang of ['en', 'ja']) {
    const dir = lang === 'en' ? OUT : path.join(OUT, 'ja');
    fs.mkdirSync(dir, { recursive: true });
    const context = await newContext(browser, base, lang, 'light');
    await shootPopupFramed(context, base, path.join(dir, 'popup.png'), false);
    const page = await context.newPage();
    for (const [panel, name, scrollTo] of [
      ['panel-sqlite-history', 'dashboard-history.png'],
      ['panel-privacy', 'privacy.png'],
      ['panel-general', 'dashboard-settings.png', '#aiProviderSection'],
    ]) {
      await openPanel(page, base, panel);
      if (scrollTo) await page.evaluate((s) => document.querySelector(s)?.scrollIntoView({ block: 'start' }), scrollTo);
      await sleep(300);
      await page.screenshot({ path: path.join(dir, name) });
    }
    await context.close();
    console.log(`store ${lang}: done -> ${dir}`);
  }
}

async function contrast(page) {
  return page.evaluate(() => {
    const parse = (c) => c.match(/[\d.]+/g).slice(0, 3).map(Number);
    const lin = (v) => { v /= 255; return v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4; };
    const lum = ([r, g, b]) => 0.2126 * lin(r) + 0.7152 * lin(g) + 0.0722 * lin(b);
    const b = document.createElement('button');
    b.className = 'btn-activate';
    b.textContent = 'x';
    document.body.appendChild(b);
    const cs = getComputedStyle(b);
    const color = cs.color;
    const background = cs.backgroundColor;
    b.remove();
    // color(srgb r g b) channels are 0-1; rgb() channels are 0-255.
    const channels = (c) => (c.startsWith('color(') ? parse(c).map((v) => v * 255) : parse(c));
    const [l1, l2] = [lum(channels(color)), lum(channels(background))].sort((x, y) => y - x);
    return { color, background, ratio: +((l1 + 0.05) / (l2 + 0.05)).toFixed(2),
      dark: matchMedia('(prefers-color-scheme: dark)').matches };
  });
}

// Flags raw message keys (camelCase / snake_case-only text nodes) and text
// that is clipped by its own box (overflow hidden with scroll size > box size).
async function lintPanel(page, panelId) {
  return page.evaluate((id) => {
    const root = document.getElementById(id);
    const rawKeys = [];
    const clipped = [];
    const walker = document.createTreeWalker(root, NodeFilter.SHOW_TEXT);
    for (let n = walker.nextNode(); n; n = walker.nextNode()) {
      const t = n.textContent.trim();
      if (/^[a-z]+(?:[A-Z][a-z0-9]+)+$|^[a-z]+(?:_[a-z0-9]+){2,}$/.test(t)) rawKeys.push(t);
    }
    for (const el of root.querySelectorAll('*')) {
      const cs = getComputedStyle(el);
      if (cs.display === 'none' || !el.textContent.trim() || el.children.length) continue;
      const hides = cs.overflowX === 'hidden' || cs.textOverflow === 'ellipsis';
      if (hides && el.scrollWidth > el.clientWidth + 1 && el.clientWidth > 0) {
        clipped.push(`${el.tagName.toLowerCase()}${el.id ? '#' + el.id : ''}: ${el.textContent.trim().slice(0, 50)}`);
      }
    }
    return { rawKeys, clipped };
  }, panelId);
}

async function runCheck(browser, base) {
  fs.mkdirSync(OUT, { recursive: true });
  const report = { contrast: {}, shots: [] };
  for (const scheme of ['light', 'dark']) {
    for (const lang of ['en', 'ja']) {
      if (scheme === 'dark' && lang === 'ja') continue;
      const context = await newContext(browser, base, lang, scheme);
      const page = await context.newPage();
      const panels = scheme === 'dark' ? ['panel-general', 'panel-sqlite-history', 'panel-privacy', 'panel-diagnostics'] : CHECK_PANELS;
      for (const panel of panels) {
        await openPanel(page, base, panel);
        if (panel === 'panel-general') report.contrast[scheme] = await contrast(page);
        report.lint = report.lint || {};
        report.lint[`${scheme}-${lang}-${panel}`] = await lintPanel(page, panel);
        const file = `${scheme}-${lang}-${panel}.png`;
        await page.screenshot({ path: path.join(OUT, file), fullPage: true });
        report.shots.push(file);
      }
      const popup = await context.newPage();
      await popup.goto(`${base}/popup.html`);
      await popup.locator('#mainScreen').waitFor({ state: 'visible', timeout: 15000 });
      await sleep(600);
      const file = `${scheme}-${lang}-popup.png`;
      await popup.screenshot({ path: path.join(OUT, file) });
      report.shots.push(file);
      await context.close();
    }
  }
  fs.writeFileSync(path.join(OUT, 'check-report.json'), JSON.stringify(report, null, 2));
  console.log(JSON.stringify(report.contrast, null, 2));
}

async function main() {
  if (!fs.existsSync(DIST)) throw new Error('dist/chromium-mv3 missing. Run npm run build first.');
  const exe = BROWSERS[BROWSER];
  if (!exe || !fs.existsSync(exe)) throw new Error(`browser not found: ${BROWSER}`);
  const server = await serve(DIST);
  const base = `http://127.0.0.1:${server.address().port}`;
  const browser = await chromium.launch({ executablePath: exe, headless: true });
  try {
    console.log(`browser: ${BROWSER} ${browser.version()}`);
    if (MODE === 'store') await runStore(browser, base);
    else if (MODE === 'check') await runCheck(browser, base);
    else throw new Error(`unknown mode: ${MODE}`);
  } finally {
    await browser.close();
    server.close();
  }
}

main().catch((e) => { console.error(e); process.exit(1); });
