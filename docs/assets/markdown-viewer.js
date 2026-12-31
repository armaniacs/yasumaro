/**
 * Yasumaro Self-Contained Markdown, Mermaid Flowchart & JSON Canvas Renderer
 * - Zero external dependencies
 * - Block-state parser (never corrupts # comments inside fenced code blocks)
 * - GitHub Alerts ([!NOTE], [!TIP], [!IMPORTANT], [!WARNING], [!CAUTION])
 * - Accessible scrollable GFM tables & code blocks with copy button
 * - Inline SVG renderer for `mermaid` flowchart blocks
 * - Interactive spatial + outline viewer for Obsidian `.canvas` files
 * - Safe DOM mounting via strict allowlist DOMParser + replaceChildren (zero innerHTML sinks)
 */

import { openInLightbox } from './site-shell.js';

export const ALLOWED_DOC_PATHS = new Set([
  'SETUP_GUIDE.md',
  'OBSIDIAN_SETUP_GUIDE.md',
  'BUILT_IN_AI_SETUP_GUIDE.md',
  'FAQ.md',
  'AI_SUMMARY_GUIDE.md',
  'USER-GUIDE-AI-PROMPT.md',
  'CLEANSING_ORDER.md',
  'CLEANSING_CUSTOMIZATION_GUIDE.md',
  'ai-summary-cleansing-settings.canvas',
  'STORAGE_MODES.md',
  'MARKDOWN_DOWNLOAD.md',
  'DATA_ANALYTICS_GUIDE.md',
  'TAG_CLUSTER_GUIDE.md',
  'LOG_EXPORT_IMPORT_GUIDE.md',
  'ENCRYPTED_BACKUP_USER_GUIDE.md',
  'GITHUB_GIST_SYNC_GUIDE.md',
  'MCP_BRIDGE_RECIPE.md',
  'MIGRATION_GUIDE.md',
  'PRIVACY.md',
  'PII_FEATURE_GUIDE.md',
  'USER-GUIDE-UBLOCK-IMPORT.md',
  'TRUST_DOMAIN_GUIDE.md',
  'RECORDING_CONDITIONS.md',
  'AUDIT_LOG_GUIDE.md',
  'TOOLBAR_BADGE_GUIDE.md',
  'CSP_GUIDE.md',
  'ACCESSIBILITY.md',
  'i18n-guide.md',
  'TRANSLATION_SYNC.md',
  'RELEASE_VERIFICATION.md',
  'RELEASE_POLICY.md',
  'CI_SECURITY_CHECKLIST.md',
  'LOG_SENSITIVITY_POLICY.md',
  'EXTERNAL_API_RELIABILITY_GUIDELINE.md',
  'ESLINT_RULE_TESTING_GUIDELINE.md',
  'CWE_CLASSIFICATION_GUIDELINE.md',
  'RECALL_EVAL_GUIDE.md',
  'MANUAL_TEST_ARCHIVE.md',
  'PERFORMANCE_TEST.md',
  'DEPENDINGS.md',
  'blog-built-in-ai.md',
  'blog-6_5/ai-summary-cleansing-deep-dive.md',
  'blog-6_5/architecture-knowledge-graph-deep-dive.md',
  'blog-6_5/getting-started-with-yasumaro.md',
  'blog-6_5/offscreen-opfs-sqlite-coexistence-deep-dive.md',
  'blog-6_5/privacy-protection-deep-dive.md',
  'blog-6_5/v6_0-to-v6_5-diff.md',
  'blog-6_6/01_first-time-users.md',
  'blog-6_6/02_security_conscious.md',
  'blog-6_6/03_ai_enthusiasts.md',
  'blog-6_6/04_developers.md',
  'blog-6_9/data-analytics-panels.md',
  'blog-6_9/firefox-support-and-bundle-diet.md',
  'blog-6_9/legacy-db-compat-sunset-notice.md',
  'README.md',
  'CHANGELOG.md',
  'CONTRIBUTING.md',
]);

const ROOT_REPO_DOCS = new Set(['README.md', 'CHANGELOG.md', 'CONTRIBUTING.md']);

function hasShieldBadge(markup) {
  const urls = markup.match(/https?:\/\/[^\s"'<>)]+/g) ?? [];
  return urls.some((raw) => {
    try {
      return new URL(raw).hostname === 'img.shields.io';
    } catch {
      return false;
    }
  });
}

export function escapeHtml(str) {
  return String(str).replace(/[&<>"']/g, (ch) => ({
    '&': '&amp;',
    '<': '&lt;',
    '>': '&gt;',
    '"': '&quot;',
    "'": '&#39;',
  }[ch]));
}

export function slugifyHeading(rawText, slugCounts) {
  const plain = rawText
    .replace(/`([^`]+)`/g, '$1')
    .replace(/\[([^\]]+)\]\([^)]+\)/g, '$1')
    .replace(/[*_~]/g, '')
    .trim()
    .toLowerCase();
  const base = plain
    .replace(/[^\p{L}\p{N}\s-]/gu, '')
    .trim()
    .replace(/\s+/g, '-') || 'section';
  const count = slugCounts.get(base) || 0;
  slugCounts.set(base, count + 1);
  return count === 0 ? base : `${base}-${count}`;
}

function normalizeDocCandidate(rawHref, baseDir = '') {
  if (!rawHref) return null;
  let pathPart = rawHref;
  let hashPart = '';
  const hashIdx = rawHref.indexOf('#');
  if (hashIdx !== -1) {
    pathPart = rawHref.slice(0, hashIdx);
    hashPart = rawHref.slice(hashIdx);
  }

  const ghMatch = pathPart.match(/^https?:\/\/github\.com\/armaniacs\/yasumaro\/blob\/main\/(.+)$/);
  if (ghMatch) {
    const repoRel = ghMatch[1];
    if (repoRel.startsWith('docs/')) {
      const sub = repoRel.slice(5);
      if (ALLOWED_DOC_PATHS.has(sub)) return { doc: sub, hash: hashPart };
    }
    if (ALLOWED_DOC_PATHS.has(repoRel)) {
      return { doc: repoRel, hash: hashPart };
    }
    return null;
  }

  if (/^[a-z]+:/i.test(pathPart) || pathPart.startsWith('//') || !pathPart) {
    return null;
  }

  let cleaned = pathPart.replace(/^\.\//, '');
  if (cleaned.startsWith('docs/')) {
    cleaned = cleaned.slice(5);
  } else if (baseDir && !cleaned.startsWith('../')) {
    const combined = `${baseDir}/${cleaned}`.replace(/\/+/g, '/');
    if (ALLOWED_DOC_PATHS.has(combined)) {
      cleaned = combined;
    }
  } else if (cleaned.startsWith('../')) {
    const stripped = cleaned.replace(/^(\.\.\/)+/, '').replace(/^docs\//, '');
    if (ALLOWED_DOC_PATHS.has(stripped)) {
      cleaned = stripped;
    }
  }

  if (ALLOWED_DOC_PATHS.has(cleaned)) {
    return { doc: cleaned, hash: hashPart };
  }
  return null;
}

function resolveAssetUrl(src, docPath) {
  if (!src || /^[a-z]+:/i.test(src) || src.startsWith('//') || src.startsWith('/')) {
    return src;
  }
  const clean = src.replace(/^\.\//, '');
  if (clean.startsWith('docs/')) return clean.slice(5);
  const slashIdx = docPath ? docPath.lastIndexOf('/') : -1;
  if (slashIdx !== -1) {
    const dir = docPath.slice(0, slashIdx);
    return `${dir}/${clean}`;
  }
  return clean;
}

export function githubBlobUrl(docPath) {
  if (ROOT_REPO_DOCS.has(docPath)) {
    return `https://github.com/armaniacs/yasumaro/blob/main/${docPath}`;
  }
  return `https://github.com/armaniacs/yasumaro/blob/main/docs/${docPath}`;
}

export async function fetchDocContent(docPath) {
  if (!ALLOWED_DOC_PATHS.has(docPath)) {
    throw new Error('Unsupported document path');
  }
  const candidates = [docPath];
  if (ROOT_REPO_DOCS.has(docPath)) {
    candidates.push(`../${docPath}`);
    candidates.push(`https://raw.githubusercontent.com/armaniacs/yasumaro/main/${docPath}`);
  }
  for (const url of candidates) {
    try {
      const res = await fetch(url);
      if (res.ok) {
        return await res.text();
      }
    } catch (_) {}
  }
  throw new Error(`Could not load ${docPath}`);
}

export function splitBilingualMarkdown(md, viewLang = 'both') {
  const lines = md.replace(/\r\n/g, '\n').split('\n');
  let inFence = false;
  let fenceMarker = '';
  let hasJa = false;
  let hasEn = false;

  const blocks = [];
  let current = { kind: 'shared', lines: [] };
  blocks.push(current);

  for (const line of lines) {
    const fenceMatch = line.match(/^(`{3,}|~{3,})/);
    if (fenceMatch) {
      if (!inFence) {
        inFence = true;
        fenceMarker = fenceMatch[1][0];
      } else if (line.trim().startsWith(fenceMarker.repeat(3))) {
        inFence = false;
      }
    }

    if (!inFence && line.startsWith('## ')) {
      const heading = line.slice(3).trim();
      let nextKind = 'shared';
      if (/^日本語\b/.test(heading)) {
        nextKind = 'ja';
        hasJa = true;
      } else if (/^English\b/i.test(heading)) {
        nextKind = 'en';
        hasEn = true;
      }
      current = { kind: nextKind, lines: [line] };
      blocks.push(current);
      continue;
    }

    current.lines.push(line);
  }

  const isBilingual = hasJa && hasEn;
  if (!isBilingual || viewLang === 'both') {
    return { text: md, isBilingual };
  }

  const filtered = blocks
    .filter((b) => b.kind === 'shared' || b.kind === viewLang)
    .map((b) => {
      if (b.kind === 'shared') {
        return b.lines
          .filter((l) => !/^\s*\[日本語\]\(#[^)]+\)\s*\|\s*\[English\]\(#[^)]+\)\s*$/i.test(l))
          .join('\n');
      }
      return b.lines.slice(1).join('\n');
    })
    .join('\n\n')
    .replace(/(\n---\s*){2,}/g, '\n---\n');

  return { text: filtered, isBilingual: true };
}

function renderInline(raw, docPath, docsPageHref = 'guides.html') {
  const baseDir = docPath && docPath.includes('/') ? docPath.slice(0, docPath.lastIndexOf('/')) : '';
  const codeTokens = [];

  let text = raw.replace(/`([^`]+)`/g, (_, code) => {
    const idx = codeTokens.length;
    codeTokens.push(`<code>${escapeHtml(code)}</code>`);
    return `\u0000CODE${idx}\u0000`;
  });

  text = escapeHtml(text);
  text = text.replace(/&lt;br\s*\/?&gt;/gi, '<br>');

  text = text.replace(/!\[([^\]]*)\]\(([^)\s]+)(?:\s+&quot;[^&]*&quot;)?\)/g, (_, alt, src) => {
    const resolved = resolveAssetUrl(src, docPath);
    return `<img src="${resolved}" alt="${alt}" loading="lazy">`;
  });

  text = text.replace(/\[([^\]]+)\]\(([^)\s]+)(?:\s+&quot;[^&]*&quot;)?\)/g, (_, label, rawHref) => {
    const href = rawHref.replace(/&amp;/g, '&');
    const internalDoc = normalizeDocCandidate(href, baseDir);
    if (internalDoc) {
      const targetUrl = `${docsPageHref}?doc=${encodeURIComponent(internalDoc.doc)}${internalDoc.hash}`;
      return `<a href="${escapeHtml(targetUrl)}" data-doc-link="${escapeHtml(internalDoc.doc)}" data-doc-hash="${escapeHtml(internalDoc.hash)}">${label}</a>`;
    }
    if (/^javascript:|^vbscript:|^data:/i.test(href)) {
      return label;
    }
    const isExternal = /^https?:\/\//i.test(href);
    const extAttrs = isExternal ? ' target="_blank" rel="noopener noreferrer"' : '';
    return `<a href="${escapeHtml(href)}"${extAttrs}>${label}</a>`;
  });

  text = text
    .replace(/\*\*([^*]+)\*\*/g, '<strong>$1</strong>')
    .replace(/~~([^~]+)~~/g, '<del>$1</del>')
    .replace(/(^|[\s(])\*([^*\n]+)\*(?=[\s).,!?:;]|$)/g, '$1<em>$2</em>');

  text = text.replace(/\u0000CODE(\d+)\u0000/g, (_, idx) => codeTokens[Number(idx)]);

  return text;
}

export function renderMermaidFlowchart(code) {
  const lines = code.split('\n').map((l) => l.trim()).filter((l) => l && !l.startsWith('%%'));
  const header = lines[0] || '';
  const isVertical = /\b(TD|TB)\b/i.test(header);
  const nodes = new Map();
  const edges = [];

  function ensureNode(token) {
    const m = token.match(/^([A-Za-z0-9_-]+)(?:\(\[([\s\S]+?)\]\)|\[\(([\s\S]+?)\)\]|\[([\s\S]+?)\]|\(([\s\S]+?)\))?$/);
    if (!m) return null;
    const id = m[1];
    const rawLabel = m[2] || m[3] || m[4] || m[5] || id;
    const shape = m[2] ? 'stadium' : m[3] ? 'cylinder' : 'rect';
    if (!nodes.has(id) || rawLabel !== id) {
      nodes.set(id, {
        id,
        shape,
        lines: rawLabel.replace(/<br\s*\/?>/gi, '\n').split('\n').map((s) => s.trim()),
      });
    }
    return id;
  }

  for (let i = 1; i < lines.length; i += 1) {
    const line = lines[i];
    const edgeMatch = line.match(/^(.+?)\s*-->(?:\|([^|]*)\|)?\s*(.+)$/);
    if (edgeMatch) {
      const fromId = ensureNode(edgeMatch[1].trim());
      const toId = ensureNode(edgeMatch[3].trim());
      if (fromId && toId) {
        edges.push({ from: fromId, to: toId, label: (edgeMatch[2] || '').trim() });
      }
    } else {
      ensureNode(line);
    }
  }

  if (nodes.size === 0) {
    return `<pre tabindex="0"><code>${escapeHtml(code)}</code></pre>`;
  }

  const ranks = new Map();
  for (const id of nodes.keys()) ranks.set(id, 0);
  for (let pass = 0; pass < nodes.size; pass += 1) {
    for (const e of edges) {
      const nextRank = (ranks.get(e.from) || 0) + 1;
      if (nextRank > (ranks.get(e.to) || 0) && nextRank < nodes.size) {
        ranks.set(e.to, nextRank);
      }
    }
  }

  const columns = new Map();
  for (const [id, r] of ranks.entries()) {
    if (!columns.has(r)) columns.set(r, []);
    columns.get(r).push(id);
  }

  const nodeW = 168;
  const nodeH = 54;
  const gapMain = isVertical ? 92 : 228;
  const gapCross = isVertical ? 196 : 84;
  const pad = 28;

  const maxRank = Math.max(...columns.keys(), 0);
  const maxStack = Math.max(...Array.from(columns.values(), (arr) => arr.length), 1);

  const width = isVertical
    ? pad * 2 + maxStack * nodeW + (maxStack - 1) * (gapCross - nodeW)
    : pad * 2 + (maxRank + 1) * nodeW + maxRank * (gapMain - nodeW);
  const height = isVertical
    ? pad * 2 + (maxRank + 1) * nodeH + maxRank * (gapMain - nodeH)
    : pad * 2 + maxStack * nodeH + (maxStack - 1) * (gapCross - nodeH);

  const coords = new Map();
  for (const [r, ids] of columns.entries()) {
    const totalCross = isVertical
      ? ids.length * nodeW + (ids.length - 1) * (gapCross - nodeW)
      : ids.length * nodeH + (ids.length - 1) * (gapCross - nodeH);
    const startCross = ((isVertical ? width : height) - totalCross) / 2;

    ids.forEach((id, idx) => {
      const x = isVertical ? startCross + idx * gapCross : pad + r * gapMain;
      const y = isVertical ? pad + r * gapMain : startCross + idx * gapCross;
      coords.set(id, { x, y });
    });
  }

  const edgeSvg = edges.map((e) => {
    const a = coords.get(e.from);
    const b = coords.get(e.to);
    if (!a || !b) return '';
    const x1 = isVertical ? a.x + nodeW / 2 : a.x + nodeW;
    const y1 = isVertical ? a.y + nodeH : a.y + nodeH / 2;
    const x2 = isVertical ? b.x + nodeW / 2 : b.x;
    const y2 = isVertical ? b.y : b.y + nodeH / 2;
    const mx = (x1 + x2) / 2;
    const my = (y1 + y2) / 2;
    const d = isVertical
      ? `M ${x1} ${y1} C ${x1} ${my}, ${x2} ${my}, ${x2} ${y2}`
      : `M ${x1} ${y1} C ${mx} ${y1}, ${mx} ${y2}, ${x2} ${y2}`;
    const labelMarkup = e.label
      ? `<rect x="${mx - 34}" y="${my - 11}" width="68" height="20" rx="4" fill="var(--bg-page)" stroke="var(--border-hairline)" />
         <text x="${mx}" y="${my + 3}" text-anchor="middle" font-size="11" fill="var(--text-muted)">${escapeHtml(e.label)}</text>`
      : '';
    return `<path d="${d}" fill="none" stroke="var(--border-strong)" stroke-width="1.5" marker-end="url(#ym-arrow)" />${labelMarkup}`;
  }).join('');

  const nodeSvg = Array.from(nodes.values()).map((n) => {
    const c = coords.get(n.id);
    const rx = n.shape === 'stadium' ? 26 : 8;
    const stroke = n.shape === 'cylinder' ? 'var(--gold-ornament)' : 'var(--border-strong)';
    const textLines = n.lines.map((ln, idx) => {
      const offset = (idx - (n.lines.length - 1) / 2) * 15;
      return `<tspan x="${c.x + nodeW / 2}" dy="${idx === 0 ? offset : 15}">${escapeHtml(ln)}</tspan>`;
    }).join('');
    return `<g>
      <rect x="${c.x}" y="${c.y}" width="${nodeW}" height="${nodeH}" rx="${rx}" fill="var(--bg-subtle)" stroke="${stroke}" stroke-width="1.5" />
      <text x="${c.x + nodeW / 2}" y="${c.y + nodeH / 2 + 4}" text-anchor="middle" font-size="12.5" font-weight="600" fill="var(--text-primary)">${textLines}</text>
    </g>`;
  }).join('');

  return `<div class="md-diagram" role="img" aria-label="Architecture diagram">
    <svg width="${width}" height="${height}" viewBox="0 0 ${width} ${height}" xmlns="http://www.w3.org/2000/svg">
      <defs>
        <marker id="ym-arrow" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="6" markerHeight="6" orient="auto-start-reverse">
          <path d="M 0 1 L 10 5 L 0 9 z" fill="var(--border-strong)" />
        </marker>
      </defs>
      ${edgeSvg}
      ${nodeSvg}
    </svg>
  </div>`;
}

function parseTableRow(line) {
  let trimmed = line.trim();
  if (trimmed.startsWith('|')) trimmed = trimmed.slice(1);
  if (trimmed.endsWith('|')) trimmed = trimmed.slice(0, -1);
  return trimmed.split('|').map((cell) => cell.trim());
}

function renderListBlock(listLines, docPath, docsPageHref) {
  const root = { ordered: /^\d+\.\s/.test(listLines[0].trim()), items: [] };
  const stack = [{ indent: -1, list: root }];

  for (const rawLine of listLines) {
    const match = rawLine.match(/^(\s*)([-*+]|\d+\.)\s+(.*)$/);
    if (!match) {
      const top = stack[stack.length - 1].list;
      if (top.items.length > 0) {
        top.items[top.items.length - 1].html += ' ' + renderInline(rawLine.trim(), docPath, docsPageHref);
      }
      continue;
    }

    const indent = match[1].replace(/\t/g, '  ').length;
    const ordered = /^\d+\.$/.test(match[2]);
    let content = match[3];

    const taskMatch = content.match(/^\[([ xX])\]\s+(.*)$/);
    if (taskMatch) {
      const checked = taskMatch[1].toLowerCase() === 'x';
      content = `<input type="checkbox" disabled${checked ? ' checked' : ''}> ${renderInline(taskMatch[2], docPath, docsPageHref)}`;
    } else {
      content = renderInline(content, docPath, docsPageHref);
    }

    while (stack.length > 1 && indent <= stack[stack.length - 1].indent) {
      stack.pop();
    }

    const currentFrame = stack[stack.length - 1];
    if (indent > currentFrame.indent) {
      if (currentFrame.indent === -1) {
        root.ordered = ordered;
        root.items.push({ html: content, sublist: null });
        stack.push({ indent, list: root });
      } else {
        const parentItems = currentFrame.list.items;
        const lastItem = parentItems[parentItems.length - 1];
        if (!lastItem.sublist) {
          lastItem.sublist = { ordered, items: [] };
        }
        lastItem.sublist.items.push({ html: content, sublist: null });
        stack.push({ indent, list: lastItem.sublist });
      }
    } else {
      currentFrame.list.items.push({ html: content, sublist: null });
    }
  }

  function serializeList(listObj) {
    const tag = listObj.ordered ? 'ol' : 'ul';
    const inner = listObj.items
      .map((it) => `<li>${it.html}${it.sublist ? serializeList(it.sublist) : ''}</li>`)
      .join('');
    return `<${tag}>${inner}</${tag}>`;
  }

  return serializeList(root);
}

export function compileMarkdown(md, options = {}) {
  const { docPath = '', docsPageHref = 'guides.html', lang = 'ja' } = options;
  const lines = md.replace(/\r\n/g, '\n').split('\n');
  const slugCounts = new Map();
  const toc = [];
  const out = [];
  let i = 0;
  let tableCount = 0;

  while (i < lines.length) {
    const line = lines[i];

    if (!line.trim()) {
      i += 1;
      continue;
    }

    const fenceMatch = line.match(/^(\s*)(`{3,}|~{3,})([\w-]*)\s*$/);
    if (fenceMatch) {
      const markerChar = fenceMatch[2][0];
      const markerLen = fenceMatch[2].length;
      const codeLang = (fenceMatch[3] || '').toLowerCase();
      const codeLines = [];
      i += 1;
      while (i < lines.length && !new RegExp(`^\\s*${markerChar}{${markerLen},}\\s*$`).test(lines[i])) {
        codeLines.push(lines[i]);
        i += 1;
      }
      if (i < lines.length) i += 1;
      const rawCode = codeLines.join('\n');

      if (codeLang === 'mermaid') {
        out.push(renderMermaidFlowchart(rawCode));
      } else {
        const label = codeLang || 'code';
        const copyLabel = lang === 'en' ? 'Copy' : 'コピー';
        out.push(`<div class="md-code-figure">
          <div class="md-code-header">
            <span>${escapeHtml(label)}</span>
            <button type="button" class="md-copy-btn" data-copy-code>${copyLabel}</button>
          </div>
          <pre tabindex="0" role="region" aria-label="${escapeHtml(label)} code snippet"><code>${escapeHtml(rawCode)}</code></pre>
        </div>`);
      }
      continue;
    }

    if (/^\s*(?:---+|===+|\*\*\*+)\s*$/.test(line)) {
      out.push('<hr>');
      i += 1;
      continue;
    }

    const headingMatch = line.match(/^(#{1,4})\s+(.+?)\s*$/);
    if (headingMatch) {
      const level = headingMatch[1].length;
      const rawHeading = headingMatch[2];
      const id = slugifyHeading(rawHeading, slugCounts);
      const inlineHtml = renderInline(rawHeading, docPath, docsPageHref);
      const plainTitle = rawHeading.replace(/`([^`]+)`/g, '$1').replace(/[*_~]/g, '').replace(/\[([^\]]+)\]\([^)]+\)/g, '$1');

      if (level === 2 || level === 3) {
        toc.push({ level, id, title: plainTitle });
      }
      const anchor = level >= 2 ? `<a class="md-heading-anchor" href="#${escapeHtml(id)}" aria-label="${escapeHtml(plainTitle)}">#</a>` : '';
      out.push(`<h${level} id="${escapeHtml(id)}">${inlineHtml}${anchor}</h${level}>`);
      i += 1;
      continue;
    }

    const imgLineMatch = line.trim().match(/^!\[([^\]]*)\]\(([^)\s]+)\)$/);
    if (imgLineMatch) {
      const alt = imgLineMatch[1];
      const src = resolveAssetUrl(imgLineMatch[2], docPath);
      out.push(`<figure class="md-figure">
        <button type="button" class="md-figure-btn" data-zoom-src="${escapeHtml(src)}" data-zoom-alt="${escapeHtml(alt)}" aria-label="${escapeHtml(alt || 'Zoom screenshot')}">
          <img src="${escapeHtml(src)}" alt="${escapeHtml(alt)}" loading="lazy">
        </button>
        ${alt ? `<figcaption>${escapeHtml(alt)}</figcaption>` : ''}
      </figure>`);
      i += 1;
      continue;
    }

    if (/^\s*>\s?/.test(line)) {
      const quoteLines = [];
      while (i < lines.length && /^\s*>\s?/.test(lines[i])) {
        quoteLines.push(lines[i].replace(/^\s*>\s?/, ''));
        i += 1;
      }
      const firstLine = (quoteLines[0] || '').trim();
      const alertMatch = firstLine.match(/^\[!(NOTE|TIP|IMPORTANT|WARNING|CAUTION)\]$/i);
      if (alertMatch) {
        const kind = alertMatch[1].toLowerCase();
        const titles = {
          note: lang === 'en' ? 'Note' : '補足',
          tip: lang === 'en' ? 'Tip' : 'ヒント',
          important: lang === 'en' ? 'Important' : '重要',
          warning: lang === 'en' ? 'Warning' : '注意',
          caution: lang === 'en' ? 'Caution' : '警告',
        };
        const innerMd = compileMarkdown(quoteLines.slice(1).join('\n'), options).html;
        out.push(`<aside class="md-callout" data-callout="${kind}">
          <div class="md-callout-title">${escapeHtml(titles[kind] || alertMatch[1])}</div>
          <div>${innerMd}</div>
        </aside>`);
      } else {
        const innerMd = compileMarkdown(quoteLines.join('\n'), options).html;
        out.push(`<blockquote>${innerMd}</blockquote>`);
      }
      continue;
    }

    if (
      line.includes('|') &&
      i + 1 < lines.length &&
      /^\s*\|?[\s:-]+\|[\s|:-]*$/.test(lines[i + 1])
    ) {
      tableCount += 1;
      const headers = parseTableRow(line);
      i += 2;
      const rows = [];
      while (i < lines.length && lines[i].trim().startsWith('|')) {
        rows.push(parseTableRow(lines[i]));
        i += 1;
      }
      const thHtml = headers.map((h) => `<th scope="col">${renderInline(h, docPath, docsPageHref)}</th>`).join('');
      const plainHeaders = headers.map((h) => h.replace(/[*_`]/g, ''));
      const tbodyHtml = rows
        .map((cells) => {
          const tds = headers
            .map((_, idx) => {
              const val = cells[idx] ?? '';
              return `<td data-label="${escapeHtml(plainHeaders[idx] || '')}">${renderInline(val, docPath, docsPageHref)}</td>`;
            })
            .join('');
          return `<tr>${tds}</tr>`;
        })
        .join('');
      out.push(`<div tabindex="0" role="region" aria-label="Table ${tableCount}" class="table-wrapper stackable">
        <table>
          <thead><tr>${thHtml}</tr></thead>
          <tbody>${tbodyHtml}</tbody>
        </table>
      </div>`);
      continue;
    }

    if (/^\s*(?:[-*+]|\d+\.)\s+/.test(line)) {
      const listLines = [];
      while (
        i < lines.length &&
        (lines[i].trim() !== '' && (/^\s*(?:[-*+]|\d+\.)\s+/.test(lines[i]) || /^\s{2,}\S/.test(lines[i])))
      ) {
        listLines.push(lines[i]);
        i += 1;
      }
      out.push(renderListBlock(listLines, docPath, docsPageHref));
      continue;
    }

    if (/^\s*<p\s+align="center">/i.test(line)) {
      const rawBlock = [];
      while (i < lines.length) {
        rawBlock.push(lines[i]);
        if (/<\/p>/i.test(lines[i])) {
          i += 1;
          break;
        }
        i += 1;
      }
      const joined = rawBlock.join('\n');
      if (!hasShieldBadge(joined)) {
        const textOnly = joined.replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ').trim();
        if (textOnly) out.push(`<p><strong>${escapeHtml(textOnly)}</strong></p>`);
      }
      continue;
    }

    const paraLines = [];
    while (
      i < lines.length &&
      lines[i].trim() !== '' &&
      !/^(#{1,4}\s|`{3,}|~{3,}|\s*>\s?|\s*(?:---+|===+|\*\*\*+)\s*$|\s*(?:[-*+]|\d+\.)\s+|!\[[^\]]*\]\([^)]+\)$)/.test(lines[i]) &&
      !(lines[i].includes('|') && i + 1 < lines.length && /^\s*\|?[\s:-]+\|[\s|:-]*$/.test(lines[i + 1]))
    ) {
      paraLines.push(lines[i].trim());
      i += 1;
    }
    if (paraLines.length > 0) {
      out.push(`<p>${renderInline(paraLines.join(' '), docPath, docsPageHref)}</p>`);
    } else {
      i += 1;
    }
  }

  return { html: out.join('\n'), toc };
}

const ALLOWED_TAGS = new Set([
  'H1', 'H2', 'H3', 'H4', 'P', 'UL', 'OL', 'LI', 'A', 'STRONG', 'EM', 'DEL',
  'CODE', 'KBD', 'PRE', 'BLOCKQUOTE', 'ASIDE', 'ARTICLE', 'SECTION', 'HR', 'BR',
  'DIV', 'SPAN', 'TABLE', 'CAPTION', 'THEAD', 'TBODY', 'TR', 'TH', 'TD',
  'FIGURE', 'FIGCAPTION', 'IMG', 'BUTTON', 'INPUT',
  'SVG', 'DEFS', 'MARKER', 'PATH', 'G', 'RECT', 'TEXT', 'TSPAN',
]);

const ALLOWED_ATTRS = new Set([
  'id', 'class', 'href', 'target', 'rel', 'src', 'alt', 'loading', 'type',
  'disabled', 'checked', 'hidden', 'tabindex', 'role', 'aria-label',
  'aria-selected', 'aria-pressed', 'scope',
  'data-label', 'data-callout', 'data-copy-code', 'data-zoom-src', 'data-zoom-alt',
  'data-doc-link', 'data-doc-hash', 'data-canvas-zoom', 'data-canvas-mode',
  'width', 'height', 'viewbox', 'xmlns', 'refx', 'refy', 'markerwidth',
  'markerheight', 'orient', 'd', 'fill', 'stroke', 'stroke-width',
  'marker-end', 'x', 'y', 'rx', 'text-anchor', 'font-size', 'font-weight', 'dy',
  'style',
]);

export function safeMountHTML(container, rawHtml) {
  const parser = new DOMParser();
  const doc = parser.parseFromString(rawHtml, 'text/html');

  function cleanNode(node) {
    for (const child of Array.from(node.childNodes)) {
      if (child.nodeType === Node.ELEMENT_NODE) {
        if (!ALLOWED_TAGS.has(child.tagName.toUpperCase())) {
          child.remove();
          continue;
        }
        for (const attr of Array.from(child.attributes)) {
          const name = attr.name.toLowerCase();
          const val = attr.value;
          if (!ALLOWED_ATTRS.has(name)) {
            child.removeAttribute(attr.name);
            continue;
          }
          if ((name === 'href' || name === 'src') && /^\s*(javascript|vbscript|data):/i.test(val)) {
            child.removeAttribute(attr.name);
          }
          if (name === 'style' && /expression|url\s*\(|javascript:/i.test(val)) {
            child.removeAttribute(attr.name);
          }
        }
        cleanNode(child);
      } else if (child.nodeType === Node.COMMENT_NODE) {
        child.remove();
      }
    }
  }

  cleanNode(doc.body);
  container.replaceChildren(...Array.from(doc.body.childNodes));
}

export function wireMarkdownInteractions(container, lang = 'ja') {
  container.addEventListener('click', (e) => {
    const copyBtn = e.target.closest('[data-copy-code]');
    if (copyBtn) {
      const codeEl = copyBtn.closest('.md-code-figure')?.querySelector('code');
      if (codeEl && navigator.clipboard) {
        navigator.clipboard.writeText(codeEl.textContent || '').then(() => {
          const prev = copyBtn.textContent;
          copyBtn.textContent = lang === 'en' ? 'Copied' : 'コピー完了';
          setTimeout(() => {
            copyBtn.textContent = prev;
          }, 1600);
        }).catch(() => {});
      }
      return;
    }

    const zoomBtn = e.target.closest('[data-zoom-src]');
    if (zoomBtn) {
      openInLightbox(zoomBtn.dataset.zoomSrc, zoomBtn.dataset.zoomAlt || '');
    }
  });
}

export function renderJsonCanvas(container, rawJson, lang = 'ja') {
  const data = JSON.parse(rawJson);
  const nodes = Array.isArray(data.nodes) ? data.nodes : [];
  const groups = nodes.filter((n) => n.type === 'group');
  const textNodes = nodes.filter((n) => n.type === 'text');

  const maxX = Math.max(...nodes.map((n) => (n.x || 0) + (n.width || 300)), 1200) + 40;
  const maxY = Math.max(...nodes.map((n) => (n.y || 0) + (n.height || 200)), 800) + 40;

  const groupsHtml = groups
    .map((g) => `<div class="canvas-group" style="left:${Number(g.x) || 0}px;top:${Number(g.y) || 0}px;width:${Number(g.width) || 300}px;height:${Number(g.height) || 200}px">
      ${g.label ? `<span class="canvas-group-label">${escapeHtml(g.label)}</span>` : ''}
    </div>`)
    .join('');

  const nodesHtml = textNodes
    .map((n) => {
      const compiled = compileMarkdown(n.text || '', { lang }).html;
      return `<article class="canvas-node md-prose" style="left:${Number(n.x) || 0}px;top:${Number(n.y) || 0}px;width:${Number(n.width) || 320}px;height:${Number(n.height) || 160}px">${compiled}</article>`;
    })
    .join('');

  const outlineHtml = groups
    .map((g) => {
      const gx = Number(g.x) || 0;
      const gy = Number(g.y) || 0;
      const gw = Number(g.width) || 0;
      const gh = Number(g.height) || 0;
      const children = textNodes.filter((n) => {
        const nx = Number(n.x) || 0;
        const ny = Number(n.y) || 0;
        return nx >= gx && nx < gx + gw && ny >= gy && ny < gy + gh;
      });
      const childHtml = children.map((c) => compileMarkdown(c.text || '', { lang }).html).join('<hr>');
      return `<section><h2>${escapeHtml(g.label || 'Group')}</h2>${childHtml}</section>`;
    })
    .join('\n');

  const boardLabel = lang === 'en' ? 'Spatial Canvas' : 'キャンバス表示';
  const listLabel = lang === 'en' ? 'Structured View' : '一覧表示';

  const html = `<div class="canvas-stage-wrap">
    <div class="canvas-toolbar">
      <div class="segmented" role="tablist" aria-label="Canvas display mode">
        <button type="button" role="tab" aria-selected="true" data-canvas-mode="board">${boardLabel}</button>
        <button type="button" role="tab" aria-selected="false" data-canvas-mode="list">${listLabel}</button>
      </div>
      <div class="segmented" role="group" aria-label="Zoom">
        <button type="button" data-canvas-zoom="0.65">65%</button>
        <button type="button" data-canvas-zoom="0.85" aria-pressed="true">85%</button>
        <button type="button" data-canvas-zoom="1">100%</button>
      </div>
    </div>
    <div class="canvas-viewport" id="canvas-board-panel">
      <div class="canvas-board" id="canvas-board-inner" style="width:${maxX}px;height:${maxY}px;transform:scale(0.85)">
        ${groupsHtml}
        ${nodesHtml}
      </div>
    </div>
    <div class="md-prose" id="canvas-list-panel" hidden style="padding:1.5rem">
      ${outlineHtml}
    </div>
  </div>`;

  safeMountHTML(container, html);

  const boardPanel = container.querySelector('#canvas-board-panel');
  const listPanel = container.querySelector('#canvas-list-panel');
  const boardInner = container.querySelector('#canvas-board-inner');

  container.addEventListener('click', (e) => {
    const modeBtn = e.target.closest('[data-canvas-mode]');
    if (modeBtn) {
      const mode = modeBtn.dataset.canvasMode;
      container.querySelectorAll('[data-canvas-mode]').forEach((b) => {
        b.setAttribute('aria-selected', String(b === modeBtn));
      });
      if (boardPanel && listPanel) {
        boardPanel.hidden = mode !== 'board';
        listPanel.hidden = mode !== 'list';
      }
      return;
    }

    const zoomBtn = e.target.closest('[data-canvas-zoom]');
    if (zoomBtn && boardInner) {
      const scale = Number(zoomBtn.dataset.canvasZoom) || 1;
      boardInner.style.transform = `scale(${scale})`;
      container.querySelectorAll('[data-canvas-zoom]').forEach((b) => {
        b.setAttribute('aria-pressed', String(b === zoomBtn));
      });
    }
  });
}
