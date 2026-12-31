#!/usr/bin/env node
/**
 * generate-whitelist-adapter.mjs — ホワイトリストアダプタ雛形を生成するヘルパー
 *
 * 使い方:
 *   node scripts/generate-whitelist-adapter.mjs https://example.com
 *   node scripts/generate-whitelist-adapter.mjs https://example.com --html "<html>..."
 *   node scripts/generate-whitelist-adapter.mjs https://example.com --html-file ./page.html
 *   node scripts/generate-whitelist-adapter.mjs --help
 *
 * 出力:
 *   dev-docs/whitelist-adapter-draft.json  — 推定結果 JSON（手動レビュー後に whitelistAdapters.ts へ反映）
 *   dev-docs/whitelist-adapter-prompt.md   — LLM に投げるプロンプトテンプレート
 *
 * 推定ロジックは src/utils/contentExtractor/whitelistAdapterCore.mjs を共有する。
 * 本スクリプトは引数解析・HTML 取得・ファイル出力だけを担当する。
 */

import { writeFileSync, mkdirSync, readFileSync } from 'node:fs';
import { resolve, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import {
  SAMPLE_HTML,
  buildAdapterDraft,
  buildLlmPrompt,
  estimateSelectorsRegex,
  scoreSelectorsWithDocument,
} from '../src/utils/contentExtractor/whitelistAdapterCore.mjs';

const __dirname = dirname(fileURLToPath(import.meta.url));
const projectRoot = resolve(__dirname, '..');

function printHelp() {
  console.log(`
Usage: node scripts/generate-whitelist-adapter.mjs [URL] [options]

Arguments:
  URL                          対象ページの URL (例: https://example.com)

Options:
  --help, -h                   このヘルプを表示
  --html <string>              HTML を直接渡す（fetch せずに解析）
  --html-file <path>           HTML ファイルのパスを渡す
  --out <path>                 draft JSON の出力先 (default: dev-docs/whitelist-adapter-draft.json)
  --prompt-out <path>          プロンプト出力先 (default: dev-docs/whitelist-adapter-prompt.md)
  --no-prompt                  プロンプトファイルを生成しない
  --stdout                     JSON をファイルではなく stdout に出力

Example:
  node scripts/generate-whitelist-adapter.mjs https://example.com --html-file ./page.html
`.trim());
}

function parseArgs(argv) {
  const args = {
    url: null,
    html: null,
    htmlFile: null,
    out: null,
    promptOut: null,
    noPrompt: false,
    stdout: false,
    help: false,
  };
  const positional = [];
  for (let i = 2; i < argv.length; i++) {
    const arg = argv[i];
    if (arg === '--help' || arg === '-h') args.help = true;
    else if (arg === '--html') args.html = argv[++i] ?? null;
    else if (arg === '--html-file') args.htmlFile = argv[++i] ?? null;
    else if (arg === '--out') args.out = argv[++i] ?? null;
    else if (arg === '--prompt-out') args.promptOut = argv[++i] ?? null;
    else if (arg === '--no-prompt') args.noPrompt = true;
    else if (arg === '--stdout') args.stdout = true;
    else if (arg.startsWith('--')) {
      console.error(`Unknown option: ${arg}`);
      args.help = true;
    } else {
      positional.push(arg);
    }
  }
  if (positional.length > 0) args.url = positional[0];
  return args;
}

async function getHtml(args) {
  if (args.html) return { html: args.html, source: 'arg --html' };
  if (args.htmlFile) {
    const p = resolve(args.htmlFile);
    try {
      return { html: readFileSync(p, 'utf8'), source: `file ${p}` };
    } catch (error) {
      console.error(`[generate-whitelist-adapter] Failed to read --html-file ${p}: ${error.message}`);
      process.exit(1);
    }
  }
  if (args.url) {
    const url = args.url.startsWith('http') ? args.url : `https://${args.url}`;
    try {
      console.log(`[generate-whitelist-adapter] Fetching ${url} ...`);
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), 8000);
      const response = await fetch(url, {
        signal: controller.signal,
        headers: { 'User-Agent': 'yasumaro-whitelist-generator/1.0' },
      });
      clearTimeout(timer);
      if (!response.ok) throw new Error(`HTTP ${response.status} ${response.statusText}`);
      const html = await response.text();
      console.log(`[generate-whitelist-adapter] Fetched ${html.length} chars from ${url}`);
      return { html, source: url };
    } catch (error) {
      console.warn(`[generate-whitelist-adapter] Fetch failed (${error.message}), falling back to sample HTML`);
      return { html: SAMPLE_HTML, source: `${url} (fallback sample)` };
    }
  }
  console.warn('[generate-whitelist-adapter] No URL or HTML provided, using sample HTML');
  return { html: SAMPLE_HTML, source: 'sample' };
}

async function estimateSelectors(html) {
  try {
    const { JSDOM } = await import('jsdom');
    const scores = scoreSelectorsWithDocument(new JSDOM(html).window.document);
    if (scores.length > 0) return scores;
  } catch {
    // jsdom unavailable — use the shared regex fallback.
  }
  return estimateSelectorsRegex(html);
}

async function main() {
  const args = parseArgs(process.argv);
  if (args.help) {
    printHelp();
    process.exit(0);
  }

  const requestedUrl = args.url ?? 'https://example.com';
  const { html, source } = await getHtml(args);
  const candidates = await estimateSelectors(html);
  const baseDraft = buildAdapterDraft(requestedUrl, candidates);
  const draft = {
    ...baseDraft,
    source,
    adapterTemplate: `{
        name: '${baseDraft.name}',
        domains: ['${baseDraft.hostname}'],
        detectSelector: '${baseDraft.detectSelector}',
        contentSelectors: [${baseDraft.contentSelectors.map((s) => `'${s}'`).join(', ')}],
    },`,
    notes: '手動レビュー後に src/utils/contentExtractor/whitelistAdapters.ts の WHITELIST_ADAPTERS に追加してください。candidates はテキスト量順。',
  };

  const outPath = resolve(args.out ?? resolve(projectRoot, 'dev-docs/whitelist-adapter-draft.json'));
  const promptOutPath = resolve(args.promptOut ?? resolve(projectRoot, 'dev-docs/whitelist-adapter-prompt.md'));

  if (args.stdout) {
    console.log(JSON.stringify(draft, null, 2));
  } else {
    mkdirSync(dirname(outPath), { recursive: true });
    writeFileSync(outPath, JSON.stringify(draft, null, 2) + '\n', 'utf8');
    console.log(`[generate-whitelist-adapter] Draft written to ${outPath}`);
    console.log(`[generate-whitelist-adapter] Host: ${draft.hostname}, detect: ${draft.detectSelector}, content: ${draft.contentSelectors.join(', ')}`);
    if (draft.candidates.length > 0) {
      console.log('[generate-whitelist-adapter] Candidates (textLength desc):');
      draft.candidates.slice(0, 5).forEach((c) => {
        console.log(`  - ${c.selector}: ${c.textLength} chars (${c.elementCount} elements)`);
      });
    } else {
      console.log('[generate-whitelist-adapter] No candidates matched — defaulting to article');
    }
    console.log(`[generate-whitelist-adapter] Adapter template:\n${draft.adapterTemplate}`);
  }

  if (!args.noPrompt) {
    const prompt = buildLlmPrompt(html, draft.hostname);
    if (!args.stdout) {
      mkdirSync(dirname(promptOutPath), { recursive: true });
      writeFileSync(promptOutPath, prompt, 'utf8');
      console.log(`[generate-whitelist-adapter] Prompt written to ${promptOutPath}`);
    } else {
      console.log('\n--- LLM Prompt ---\n' + prompt);
    }
  }
}

await main();
