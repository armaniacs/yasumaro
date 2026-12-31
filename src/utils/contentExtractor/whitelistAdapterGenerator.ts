/**
 * Whitelist adapter auto-generation helpers — pure functions for estimating
 * content selectors from HTML. The pure core lives in whitelistAdapterCore.mjs
 * so the Node CLI script imports the same implementation instead of a copy.
 */
import { setElementHtml } from '../htmlFragment.js';
import {
    CANDIDATE_SELECTORS,
    SAMPLE_HTML,
    buildAdapterDraft,
    buildLlmPrompt,
    estimateSelectorsRegex,
    scoreSelectorsWithDocument,
    toAdapterName,
    toHostname,
} from './whitelistAdapterCore.mjs';

export {
    CANDIDATE_SELECTORS,
    SAMPLE_HTML,
    buildLlmPrompt,
    estimateSelectorsRegex,
    toAdapterName,
    toHostname,
};
export type { AdapterDraft, SelectorScore } from './whitelistAdapterCore.mjs';

/**
 * Estimate content selectors by measuring text length of each candidate.
 * Pure function: creates a JSDOM-like environment via DOMParser if available,
 * otherwise falls back to regex heuristic.
 */
export function estimateSelectors(html: string) {
    const doc = getDocument(html);
    if (doc) {
        return scoreSelectorsWithDocument(doc);
    }
    return estimateSelectorsRegex(html);
}

function getDocument(html: string): Document | null {
    const g: unknown = globalThis as unknown as Record<string, unknown>;
    const gDoc = (g as Record<string, unknown>)['document'] as Document | undefined;
    try {
        if (typeof (globalThis as unknown as Record<string, unknown>)['DOMParser'] !== 'undefined') {
            const Parser = (globalThis as unknown as { DOMParser: typeof DOMParser }).DOMParser;
            const parser = new Parser();
            const parsed = parser.parseFromString(html, 'text/html');
            if (parsed && parsed.body) return parsed;
        }
        if (gDoc && typeof gDoc.createElement === 'function') {
            const container = gDoc.createElement('div');
            setElementHtml(container, html);
            return container as unknown as Document;
        }
    } catch {
        return null;
    }
    return null;
}

export function generateAdapterDraft(sourceUrl: string, html: string) {
    return buildAdapterDraft(sourceUrl, estimateSelectors(html));
}
