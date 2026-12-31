// @vitest-environment wasm-quickjs-dom
/**
 * safeExternalLink.test.ts
 * PBI 2027-01-01-21: shared safe external-link presenters.
 * Both HTML-string and DOM forms must gate on isSecureUrl: http(s) becomes a
 * target=_blank rel=noopener noreferrer anchor, every other scheme becomes
 * inert text (never an anchor), with escaping on both URL and label.
 */
import { describe, it, expect, beforeEach, afterEach } from 'vitest';
import {
  appendSafeExternalLink,
  renderSafeExternalLinkHtml,
} from '../safeExternalLink.js';
import { escapeHtml } from '../htmlEscape.js';

const SECURE_URLS = ['https://example.com/path?q=1', 'http://example.com/'];
const UNSAFE_URLS = [
  'javascript:alert(1)',
  'data:text/html,<script>alert(1)</script>',
  'file:///etc/passwd',
  'ftp://example.com/file.txt',
  'chrome://settings',
  'not-a-url',
  '',
];

describe('renderSafeExternalLinkHtml', () => {
  it.each(SECURE_URLS)('renders %s as an anchor with target and rel', (url) => {
    const html = renderSafeExternalLinkHtml(url, 'Example');
    expect(html).toBe(
      `<a href="${escapeHtml(url)}" target="_blank" rel="noopener noreferrer">Example</a>`,
    );
  });

  it.each(UNSAFE_URLS)('renders %s as inert text, not an anchor', (url) => {
    const html = renderSafeExternalLinkHtml(url, 'Inert label');
    expect(html).toBe('Inert label');
    expect(html).not.toContain('<a');
  });

  it('escapes the label in both anchor and inert forms', () => {
    const label = '<img src=x onerror=alert(1)>';
    const secure = renderSafeExternalLinkHtml('https://example.com', label);
    expect(secure).toContain('&lt;img src=x onerror=alert(1)&gt;');
    expect(secure).not.toContain('<img');
    const inert = renderSafeExternalLinkHtml('javascript:alert(1)', label);
    expect(inert).toBe(escapeHtml(label));
  });

  it('escapes quotes and markup in the href', () => {
    const url = 'https://example.com/?q="><script>alert(1)</script>';
    const html = renderSafeExternalLinkHtml(url, 'T');
    expect(html).toContain(`href="${escapeHtml(url)}"`);
    expect(html).not.toContain('<script>');
  });

  it('applies class, escaped extra attributes, and inert span options', () => {
    expect(
      renderSafeExternalLinkHtml('https://example.com/a', 'A', {
        className: 'entry-link',
        attributes: { 'data-entry-id': '11' },
      }),
    ).toBe(
      '<a class="entry-link" data-entry-id="11" href="https:&#x2F;&#x2F;example.com&#x2F;a" target="_blank" rel="noopener noreferrer">A</a>',
    );
    expect(
      renderSafeExternalLinkHtml('ftp://example.com/a', 'A', {
        className: 'entry-link',
        inertSpan: true,
      }),
    ).toBe('<span class="entry-link">A</span>');
  });

  it('keeps extra attributes off inert output', () => {
    const html = renderSafeExternalLinkHtml('javascript:alert(1)', 'A', {
      className: 'entry-link',
      attributes: { 'data-entry-id': '11' },
      inertSpan: true,
    });
    expect(html).toBe('<span class="entry-link">A</span>');
    expect(html).not.toContain('data-entry-id');
  });
});

describe('appendSafeExternalLink', () => {
  let container: HTMLElement;

  beforeEach(() => {
    container = document.createElement('div');
    document.body.appendChild(container);
  });

  afterEach(() => {
    document.body.innerHTML = '';
  });

  it.each(SECURE_URLS)('appends an anchor with target/rel for %s', (url) => {
    appendSafeExternalLink(container, url, 'Example');
    const anchors = container.querySelectorAll('a');
    expect(anchors).toHaveLength(1);
    expect(anchors[0]?.getAttribute('href')).toBe(url);
    expect(anchors[0]?.getAttribute('target')).toBe('_blank');
    expect(anchors[0]?.getAttribute('rel')).toBe('noopener noreferrer');
    expect(anchors[0]?.textContent).toBe('Example');
  });

  it.each(UNSAFE_URLS)('appends inert text for %s', (url) => {
    appendSafeExternalLink(container, url, 'Inert label');
    expect(container.querySelectorAll('a')).toHaveLength(0);
    expect(container.querySelectorAll('span')).toHaveLength(1);
    const span = container.querySelector('span');
    expect(span?.getAttribute('href')).toBeNull();
    expect(span?.textContent).toBe('Inert label');
  });

  it('keeps harmful labels as text content (no markup parsing)', () => {
    const label = '<img src=x onerror=alert(1)>';
    appendSafeExternalLink(container, 'https://example.com', label);
    expect(container.querySelector('img')).toBeNull();
    expect(container.querySelector('a')?.textContent).toBe(label);
  });

  it('applies the optional class to both forms', () => {
    appendSafeExternalLink(container, 'https://example.com', 'A', { className: 'c' });
    expect(container.querySelector('a')?.className).toBe('c');
    appendSafeExternalLink(container, 'javascript:alert(1)', 'B', { className: 'c' });
    expect(container.querySelector('span')?.className).toBe('c');
  });
});
