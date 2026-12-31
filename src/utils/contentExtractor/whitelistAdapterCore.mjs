/**
 * Pure whitelist-adapter estimation helpers shared by the TypeScript module
 * and the Node CLI script (`scripts/generate-whitelist-adapter.mjs`).
 */

export const CANDIDATE_SELECTORS = [
  'article',
  'main',
  '.post-content',
  '.entry-content',
  '#content',
  '.article-body',
  '#article-body',
  '.post',
  '.entry',
  '.content',
  '#main',
  '.main-content',
  '[role="main"]',
  '.markdown-body',
  '.prose',
  '#novel_honbun',
  '.znc-Either',
];

export const SAMPLE_HTML = `<!DOCTYPE html><html><body>
<article><p>This is the main article content. It contains enough text to be considered the primary content of the page. Lorem ipsum dolor sit amet, consectetur adipiscing elit. Sed do eiusmod tempor incididunt ut labore et dolore magna aliqua.</p><p>Second paragraph with more content to increase text length significantly.</p></article>
<div class="sidebar">sidebar ads</div>
</body></html>`;

export function scoreSelectorsWithDocument(doc) {
  const scores = [];
  for (const sel of CANDIDATE_SELECTORS) {
    try {
      const els = doc.querySelectorAll(sel);
      if (els.length === 0) continue;
      let total = 0;
      els.forEach((el) => {
        const text = (el.textContent || '').trim();
        total += text.length;
      });
      if (total > 0) {
        scores.push({ selector: sel, textLength: total, elementCount: els.length });
      }
    } catch {
      // invalid selector — skip
    }
  }
  scores.sort((a, b) => b.textLength - a.textLength);
  return scores;
}

export function estimateSelectorsRegex(html) {
  const scores = [];
  const patterns = {
    article: /<article[^>]*>([\s\S]*?)<\/article>/gi,
    main: /<main[^>]*>([\s\S]*?)<\/main>/gi,
    '.post-content': /class="[^"]*post-content[^"]*"[^>]*>([\s\S]*?)<\/div>/gi,
    '.entry-content': /class="[^"]*entry-content[^"]*"[^>]*>([\s\S]*?)<\/div>/gi,
    '#content': /id="content"[^>]*>([\s\S]*?)<\/div>/gi,
    '.article-body': /class="[^"]*article-body[^"]*"[^>]*>([\s\S]*?)<\/div>/gi,
    '#article-body': /id="article-body"[^>]*>([\s\S]*?)<\/div>/gi,
    '.post': /class="[^"]*\bpost\b[^"]*"[^>]*>([\s\S]*?)<\/div>/gi,
    '.entry': /class="[^"]*\bentry\b[^"]*"[^>]*>([\s\S]*?)<\/div>/gi,
    '.content': /class="[^"]*\bcontent\b[^"]*"[^>]*>([\s\S]*?)<\/div>/gi,
    '#main': /id="main"[^>]*>([\s\S]*?)<\/div>/gi,
    '.main-content': /class="[^"]*main-content[^"]*"[^>]*>([\s\S]*?)<\/div>/gi,
  };
  for (const sel of CANDIDATE_SELECTORS) {
    const re = patterns[sel];
    if (!re) continue;
    let total = 0;
    let count = 0;
    let m;
    re.lastIndex = 0;
    while ((m = re.exec(html)) !== null) {
      const inner = (m[1] || '').replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ').trim();
      total += inner.length;
      count++;
    }
    if (count > 0 && total > 0) {
      scores.push({ selector: sel, textLength: total, elementCount: count });
    }
  }
  scores.sort((a, b) => b.textLength - a.textLength);
  return scores;
}

export function toHostname(urlOrHost) {
  try {
    const u = new URL(urlOrHost);
    return u.hostname;
  } catch {
    return urlOrHost.replace(/^https?:\/\//, '').split('/')[0] || urlOrHost;
  }
}

export function toAdapterName(hostname) {
  return hostname.replace(/^www\./, '').replace(/[^a-zA-Z0-9]+/g, '-').replace(/^-|-$/g, '') || 'custom';
}

export function buildAdapterDraft(sourceUrl, candidates) {
  const hostname = toHostname(sourceUrl);
  const top = candidates[0];
  const detectSelector = top?.selector ?? 'article';
  const contentSelectors = [];
  if (top) {
    contentSelectors.push(top.selector);
    for (let i = 1; i < candidates.length && contentSelectors.length < 2; i++) {
      const candidate = candidates[i];
      if (candidate.textLength >= top.textLength * 0.3 && !contentSelectors.includes(candidate.selector)) {
        contentSelectors.push(candidate.selector);
      }
    }
  } else {
    contentSelectors.push('article');
  }
  return {
    hostname,
    name: toAdapterName(hostname),
    detectSelector,
    contentSelectors,
    excludeSelectors: [],
    metadataPatterns: [],
    candidates,
    generatedAt: new Date().toISOString(),
    sourceUrl,
  };
}

export function buildLlmPrompt(html, hostname) {
  const truncated = html.length > 8000 ? html.slice(0, 8000) + '\n...[truncated]' : html;
  const fewShot = `既存アダプタ例:
- togetter.com -> detect: .tweet_body, content: [.tweet_body, .item_text]
- wikipedia.org -> detect: #mw-content-text, content: [div.mw-parser-output], exclude: [.mw-editsection, .reflist, .navbox]
- zenn.dev -> detect: .znc-Either, content: [.znc-Either]`;

  return `# ホワイトリストアダプタ生成プロンプト

対象ホスト: ${hostname}

${fewShot}

以下のHTMLから本文セレクタを推論せよ。

## 制約
- 本文を最も多く含む要素の CSS セレクタを 1〜3 個提案すること
- 広告・ナビ・サイドバー・コメント欄は除外すること
- \`article\`, \`main\`, \`.post-content\`, \`.entry-content\`, \`#content\` 等の汎用セレクタを優先して検討すること
- 広すぎるセレクタ (\`body\`, \`div\`, \`*\`) は提案しないこと
- 回答は JSON 形式で: \`{"detectSelector": "...", "contentSelectors": ["..."], "excludeSelectors": ["..."], "reason": "..."}\`

## HTML

\`\`\`html
${truncated}
\`\`\`

## 回答

上記 JSON のみを出力せよ。
`;
}
