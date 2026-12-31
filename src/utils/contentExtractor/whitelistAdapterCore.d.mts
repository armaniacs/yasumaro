export interface SelectorScore {
  selector: string;
  textLength: number;
  elementCount: number;
}

export interface AdapterDraft {
  hostname: string;
  name: string;
  detectSelector: string;
  contentSelectors: string[];
  excludeSelectors: string[];
  metadataPatterns: string[];
  candidates: SelectorScore[];
  generatedAt: string;
  sourceUrl: string;
}

export const CANDIDATE_SELECTORS: readonly string[];
export const SAMPLE_HTML: string;
export function scoreSelectorsWithDocument(doc: Pick<Document, 'querySelectorAll'>): SelectorScore[];
export function estimateSelectorsRegex(html: string): SelectorScore[];
export function toHostname(urlOrHost: string): string;
export function toAdapterName(hostname: string): string;
export function buildAdapterDraft(sourceUrl: string, candidates: SelectorScore[]): AdapterDraft;
export function buildLlmPrompt(html: string, hostname: string): string;
