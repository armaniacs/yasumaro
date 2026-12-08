#!/usr/bin/env node
/**
 * sync-docs-translations.mjs
 *
 * Keeps docs/index.html in sync with the Chrome extension's _locales messages.
 *
 * - Reads public/_locales/{ja,en}/messages.json
 * - Reads scripts/translation-key-map.json to map messages.json keys to
 *   docs/index.html TRANSLATIONS keys
 * - Replaces only the mapped TRANSLATIONS values in docs/index.html,
 *   preserving indentation and every unmapped line byte-for-byte.
 *   When no mapped value changes, the file is left untouched.
 *
 * Usage: node scripts/sync-docs-translations.mjs
 */

import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const root = path.resolve(__dirname, '..');

const defaultDocsPath = path.join(root, 'docs', 'index.html');
const defaultMapPath = path.join(__dirname, 'translation-key-map.json');
const defaultMessagesDir = path.join(root, 'public', '_locales');

function readJson(filePath) {
  return JSON.parse(fs.readFileSync(filePath, 'utf8'));
}

export function loadMessages(messagesDir, locale) {
  return readJson(path.join(messagesDir, locale, 'messages.json'));
}

export function loadKeyMap(mapPath = defaultMapPath) {
  if (!fs.existsSync(mapPath)) {
    return { ja: {}, en: {} };
  }
  return readJson(mapPath);
}

export function extractTranslations(html) {
  const start = html.match(/const TRANSLATIONS\s*=\s*\{/);
  if (!start || start.index === undefined) {
    throw new Error('TRANSLATIONS object not found in docs/index.html');
  }
  const openIndex = start.index + start[0].length - 1;
  const closeIndex = findMatchingBrace(html, openIndex);
  // The captured literal uses double-quoted keys and string-only values,
  // so it parses as JSON without code evaluation.
  let obj;
  try {
    obj = JSON.parse(html.slice(openIndex, closeIndex + 1));
  } catch (error) {
    throw new Error(
      `TRANSLATIONS object could not be parsed in docs/index.html: ${error.message}`,
    );
  }
  const end = html[closeIndex + 1] === ';' ? closeIndex + 2 : closeIndex + 1;
  return {
    text: html.slice(start.index, end),
    obj,
  };
}

export function applyMapping(translations, messages, mapping) {
  let changed = 0;
  for (const [messagesKey, docsKey] of Object.entries(mapping)) {
    const entry = messages[messagesKey];
    if (entry && typeof entry.message === 'string' && typeof docsKey === 'string') {
      if (translations[docsKey] !== entry.message) {
        translations[docsKey] = entry.message;
        changed += 1;
      }
    }
  }
  return changed;
}

function escapeRegExp(value) {
  return value.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

function findMatchingBrace(text, openIndex) {
  let inString = false;
  let escaped = false;
  let depth = 0;
  for (let i = openIndex; i < text.length; i += 1) {
    const ch = text[i];
    if (inString) {
      if (escaped) {
        escaped = false;
      } else if (ch === '\\') {
        escaped = true;
      } else if (ch === '"') {
        inString = false;
      }
    } else if (ch === '"') {
      inString = true;
    } else if (ch === '{') {
      depth += 1;
    } else if (ch === '}') {
      depth -= 1;
      if (depth === 0) {
        return i;
      }
    }
  }
  throw new Error(`Unbalanced braces in TRANSLATIONS object for docs/index.html`);
}

export function replaceMappedValue(block, locale, docsKey, value) {
  const localeMatch = block.match(new RegExp(`"${escapeRegExp(locale)}"\\s*:\\s*\\{`));
  if (!localeMatch || localeMatch.index === undefined) {
    throw new Error(`Locale "${locale}" not found in TRANSLATIONS object`);
  }
  const openIndex = localeMatch.index + localeMatch[0].length - 1;
  const closeIndex = findMatchingBrace(block, openIndex);
  const section = block.slice(openIndex, closeIndex + 1);
  const replacement = JSON.stringify(value);
  const entryPattern = new RegExp(
    `("${escapeRegExp(docsKey)}"\\s*:\\s*)"(?:[^"\\\\]|\\\\.)*"`,
  );
  const entryMatch = section.match(entryPattern);
  if (entryMatch && entryMatch.index !== undefined) {
    const updatedSection =
      section.slice(0, entryMatch.index) +
      entryMatch[1] +
      replacement +
      section.slice(entryMatch.index + entryMatch[0].length);
    return block.slice(0, openIndex) + updatedSection + block.slice(closeIndex + 1);
  }
  // The mapped docs key is new: append it before the closing brace,
  // matching the sibling entry indentation so the block stays valid JSON.
  const indentMatch = section.match(/\n([ \t]*)"[^\n]*"\s*:/);
  const lineStart = block.lastIndexOf('\n', closeIndex);
  const closeIndent = lineStart === -1 ? '' : block.slice(lineStart + 1, closeIndex).match(/^[ \t]*/)[0];
  const entryIndent = indentMatch ? indentMatch[1] : `${closeIndent}  `;
  const inner = section.slice(1, -1);
  const needsComma = inner.trim().length > 0 && !/,\s*$/.test(inner);
  const insertion = `${needsComma ? ',' : ''}\n${entryIndent}${JSON.stringify(docsKey)}: ${replacement}`;
  const updatedSection = `${section.slice(0, -1).replace(/\s*$/, '')}${insertion}\n${closeIndent}}`;
  return block.slice(0, openIndex) + updatedSection + block.slice(closeIndex + 1);
}

export function syncDocsTranslations(options = {}) {
  const {
    docsPath = defaultDocsPath,
    mapPath = defaultMapPath,
    messagesDir = defaultMessagesDir,
  } = options;
  const html = fs.readFileSync(docsPath, 'utf8');
  const { text, obj } = extractTranslations(html);
  const keyMap = loadKeyMap(mapPath);

  const changes = [];
  for (const locale of ['ja', 'en']) {
    if (!obj[locale] || typeof obj[locale] !== 'object') {
      obj[locale] = {};
    }
    const messages = loadMessages(messagesDir, locale);
    const mapping = keyMap[locale] || {};
    const before = { ...obj[locale] };
    applyMapping(obj[locale], messages, mapping);
    const seen = new Set();
    for (const docsKey of Object.values(mapping)) {
      if (typeof docsKey !== 'string' || seen.has(docsKey)) {
        continue;
      }
      seen.add(docsKey);
      if (obj[locale][docsKey] !== before[docsKey]) {
        changes.push({ locale, docsKey, value: obj[locale][docsKey] });
      }
    }
  }

  if (changes.length === 0) {
    return { changed: 0, wrote: false };
  }

  let updated = text;
  for (const { locale, docsKey, value } of changes) {
    updated = replaceMappedValue(updated, locale, docsKey, value);
  }
  const newHtml = html.replace(text, () => updated);

  fs.writeFileSync(docsPath, newHtml, 'utf8');
  return { changed: changes.length, wrote: true };
}

function main() {
  const result = syncDocsTranslations();
  if (result.wrote) {
    console.log(
      `docs/index.html translations synced from public/_locales messages (${result.changed} value(s) updated).`,
    );
  } else {
    console.log(
      'docs/index.html translations already in sync; no mapped values changed, file left untouched.',
    );
  }
}

if (import.meta.url === `file://${process.argv[1]}`) {
  main();
}
