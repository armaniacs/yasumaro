/**
 * safeExternalLink.ts
 * Shared safe external-link presenters (PBI 2027-01-01-21).
 *
 * Every externally-derived URL goes through `isSecureUrl` (http/https only).
 * Secure URLs render as anchors with `target="_blank"` and
 * `rel="noopener noreferrer"`; everything else renders as inert text, never a
 * link. Both the HTML-string and DOM forms keep this single gate so a panel
 * cannot drift into its own regex or skip the check.
 */
import { escapeHtml } from './htmlEscape.js';
import { isSecureUrl } from './urlUtils.js';

export interface SafeExternalLinkHtmlOptions {
  /** Class applied to the anchor (and to the inert span when `inertSpan` is set). */
  className?: string;
  /** Extra attributes on the anchor; names and values are HTML-escaped. */
  attributes?: Readonly<Record<string, string>>;
  /** Wrap inert text in a span (used where a CSS hook must remain on non-links). */
  inertSpan?: boolean;
}

/** Renders the optional class and extra attributes for an anchor. */
function anchorExtras(options: SafeExternalLinkHtmlOptions): string {
  let out = options.className ? ` class="${escapeHtml(options.className)}"` : '';
  if (options.attributes) {
    for (const [name, value] of Object.entries(options.attributes)) {
      out += ` ${escapeHtml(name)}="${escapeHtml(value)}"`;
    }
  }
  return out;
}

/**
 * HTML-string presenter for an external link.
 *
 * @param url - candidate URL (attacker-influenced)
 * @param text - visible label
 * @returns anchor HTML for http(s), escaped inert text otherwise
 */
export function renderSafeExternalLinkHtml(
  url: string,
  text: string,
  options: SafeExternalLinkHtmlOptions = {},
): string {
  const escapedText = escapeHtml(text);
  if (!isSecureUrl(url)) {
    if (options.inertSpan) {
      const classAttr = options.className ? ` class="${escapeHtml(options.className)}"` : '';
      return `<span${classAttr}>${escapedText}</span>`;
    }
    return escapedText;
  }
  return `<a${anchorExtras(options)} href="${escapeHtml(url)}" target="_blank" rel="noopener noreferrer">${escapedText}</a>`;
}

export interface SafeExternalLinkDomOptions {
  /** Class applied to the anchor or the inert span. */
  className?: string;
}

/**
 * DOM presenter for an external link. Appends an anchor with the safe target
 * and rel attributes for http(s), or an inert span otherwise.
 */
export function appendSafeExternalLink(
  container: HTMLElement,
  url: string,
  text: string,
  options: SafeExternalLinkDomOptions = {},
): void {
  if (isSecureUrl(url)) {
    const anchor = document.createElement('a');
    if (options.className) anchor.className = options.className;
    anchor.setAttribute('href', url);
    anchor.setAttribute('target', '_blank');
    anchor.setAttribute('rel', 'noopener noreferrer');
    anchor.textContent = text;
    container.appendChild(anchor);
    return;
  }
  const span = document.createElement('span');
  if (options.className) span.className = options.className;
  span.textContent = text;
  container.appendChild(span);
}
