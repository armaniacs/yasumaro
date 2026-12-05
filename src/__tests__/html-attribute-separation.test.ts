/**
 * html-attribute-separation.test.ts
 *
 * Browsers silently recover from `id="a"class="b"`, so the missing separator
 * never surfaces at runtime. This gate rejects it in tracked HTML.
 */
import { describe, it, expect } from 'vitest';
import { execFileSync } from 'node:child_process';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { repoRootFromUrl } from '../../testDir/repoRoot.js';

const RAW_TEXT_ELEMENTS = new Set(['script', 'style', 'textarea', 'title']);
const SPACE = /[\t\n\f\r ]/;

interface Violation {
  line: number;
  snippet: string;
}

function findUnseparatedAttributes(html: string): Violation[] {
  const violations: Violation[] = [];
  const skipSpace = (from: number): number => {
    let i = from;
    while (SPACE.test(html.charAt(i))) i++;
    return i;
  };
  const skipPast = (needle: string, from: number): number => {
    const at = html.indexOf(needle, from);
    return at === -1 ? html.length : at + needle.length;
  };

  let pos = 0;
  while ((pos = html.indexOf('<', pos)) !== -1) {
    if (html.startsWith('<!--', pos)) {
      // HTML also closes a comment at `<!-->`, `<!--->` and `--!>`.
      const abrupt = /^<!---?>/.exec(html.slice(pos, pos + 6));
      if (abrupt) {
        pos += abrupt[0].length;
        continue;
      }
      const end = /--!?>/g;
      end.lastIndex = pos + 4;
      pos = end.exec(html) ? end.lastIndex : html.length;
      continue;
    }
    const open = /^<([a-zA-Z][^\t\n\f\r />]*)/.exec(html.slice(pos));
    if (!open) {
      pos = /^<[!?/]/.test(html.slice(pos, pos + 2)) ? skipPast('>', pos) : pos + 1;
      continue;
    }

    let i = pos + open[0].length;
    while (i < html.length) {
      i = skipSpace(i);
      if (html.charAt(i) === '>') break;
      if (html.charAt(i) === '/') {
        i++;
        continue;
      }
      // The first character may be '=', which HTML treats as part of the name.
      i++;
      while (i < html.length && !/[\t\n\f\r />=]/.test(html.charAt(i))) i++;
      i = skipSpace(i);
      if (html.charAt(i) !== '=') continue;
      i = skipSpace(i + 1);

      const quote = html.charAt(i);
      if (quote !== '"' && quote !== "'") {
        while (i < html.length && !/[\t\n\f\r >]/.test(html.charAt(i))) i++;
        continue;
      }
      i = skipPast(quote, i + 1);
      if (i < html.length && !/[\t\n\f\r />]/.test(html.charAt(i))) {
        violations.push({
          line: html.slice(0, i).split('\n').length,
          snippet: html.slice(Math.max(pos, i - 40), i + 20),
        });
      }
    }
    pos = i + 1;

    const name = open[1]!.toLowerCase();
    if (RAW_TEXT_ELEMENTS.has(name)) {
      const close = new RegExp(`</${name}(?=[\\t\\n\\f\\r />])`, 'ig');
      close.lastIndex = pos;
      pos = close.exec(html)?.index ?? html.length;
    }
  }
  return violations;
}

describe('findUnseparatedAttributes', () => {
  it.each([
    ['double quoted', '<div id="save"class="x"></div>'],
    ['single quoted', "<div id='save'class='x'></div>"],
    ['multi-line tag', '<input\n  type="text"\n  id="a"required>'],
    ['after a value containing ">"', '<a title="a > b"href="#">x</a>'],
    ['on a script start tag', '<script type="module"src="a.js"></script>'],
    ['after a script body', '<script>1</script><p id="a"hidden></p>'],
    ['after an empty comment "<!-->"', '<!--><p id="a"class="b"></p>'],
    ['after an empty comment "<!--->"', '<!---><p id="a"class="b"></p>'],
    ['after a comment closed by "--!>"', '<!-- x --!><p id="a"class="b"></p>'],
  ])('reports a missing separator (%s)', (_label, html) => {
    expect(findUnseparatedAttributes(html)).toHaveLength(1);
  });

  it('reports the line of the offending value', () => {
    expect(findUnseparatedAttributes('<p>\n</p>\n<p id="a"class="b"></p>')[0]?.line).toBe(3);
  });

  it.each([
    ['separated attributes', '<div id="a" class="b"\n\tdata-x="c"></div>'],
    ['self-closing', '<br class="a"/><img src="a" />'],
    ['quotes in text', '<p>say "hi"there</p>'],
    ['quotes inside a value', `<p title='say "hi"there'></p>`],
    ['unquoted value', '<p data-x=a"b></p>'],
    ['comment', '<!-- <div id="a"class="b"> -->'],
    ['comment opening with "!>"', '<!--!> <div id="a"class="b"> -->'],
    ['script body', `<script>const s = '<div id="a"class="b">';</script>`],
    ['style body', '<style>a::after { content: \'<i id="a"b>\'; }</style>'],
    ['doctype', '<!DOCTYPE html PUBLIC "a""b">'],
  ])('accepts valid markup (%s)', (_label, html) => {
    expect(findUnseparatedAttributes(html)).toEqual([]);
  });
});

/** Tracked HTML that may legitimately break the rule, each with the reason why. */
const EXCLUDED_FILES: ReadonlyMap<string, string> = new Map<string, string>([]);

describe('tracked HTML', () => {
  const root = repoRootFromUrl(import.meta.url);
  const tracked = execFileSync('git', ['ls-files', '-z'], { cwd: root, encoding: 'utf8' })
    .split('\0')
    .filter((file) => file.endsWith('.html'));

  it('lists only tracked files as exclusions', () => {
    expect([...EXCLUDED_FILES.keys()].filter((file) => !tracked.includes(file))).toEqual([]);
  });

  it('separates every quoted attribute value from what follows', () => {
    const files = tracked.filter((file) => !EXCLUDED_FILES.has(file));
    expect(files.length).toBeGreaterThan(0);

    const violations = files.flatMap((file) =>
      findUnseparatedAttributes(readFileSync(join(root, file), 'utf8')).map(
        ({ line, snippet }) => `${file}:${line}: ${snippet}`,
      ),
    );
    expect(violations).toEqual([]);
  });
});
