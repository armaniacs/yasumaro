/**
 * wordClusterPanel.ts (PanelLifecycle)
 * Keyword cooccurrence cluster graph (PBI 2026-09-24-07). Extracts keywords
 * from each row's summary+title (keywordExtractor), fakes them as "#kw"
 * pseudo-tags (wordClusterAdapter), then reuses the tag-cluster pipeline
 * unchanged: narrowEntriesToTopTagsHybrid → computeTagCooccurrenceHybrid →
 * the shared clusterGraphRenderer (node cap, layout, SVG with pan/zoom).
 *
 * Fetch strategy follows the domain-analysis panel (explicit-apply): the
 * panel passes no onChange handler and the Run button reads the current
 * filter selection via getRange() to trigger the single capped query
 * (PBI 2026-09-24-11 contract) — keyword extraction reruns client-side over
 * the whole fetch, so a reload per preset click is disproportionate.
 *
 * Click-through on keyword nodes reuses the tag navigate-to-history pattern;
 * keywords are not stored tags, so the history search may be empty —
 * accepted for v1 (PBI acceptance criteria: click-through is unified on
 * search navigation).
 */

import { type TagNode } from '../../../utils/tagCooccurrence.js';
import {
  computeTagCooccurrenceHybrid,
  narrowEntriesToTopTagsHybrid,
} from '../../../utils/tagCooccurrenceHybrid.js';
import {
  MAX_QUERY_ROWS,
  MAX_TAG_CLUSTER_TAGS,
} from '../../../utils/computeLimits.js';
import { TagClusterLoadingManager } from '../../tagClusterLoading.js';
import { TagClusterPanZoomController } from '../../tagClusterPanZoom.js';
import { buildWordClusterRows } from '../../wordClusterAdapter.js';
import { fetchPeriodRows } from '../fetchPeriodRows.js';
import { PanelNotices } from '../PanelNotices.js';
import { getMessageOr, getMessageWithSubstitutions as msg } from '../../../utils/i18n.js';
import { createAsyncDataPanelLifecycle } from './asyncDataPanelLifecycle.js';
import {
  limitClusterNodes,
  renderClusterGraph,
} from './clusterGraphRenderer.js';
import { showRowCapNotice } from '../rowCapNotice.js';
import { type PanelLifecycle } from '../types.js';
import { logError } from '../../../utils/logger/api.js';
import { ErrorCode } from '../../../utils/logger/types.js';
import { errorMessage } from '../../../utils/errorUtils.js';

// Keywords are longer than tags; the aria-label stays a compact summary.
const ARIA_LABEL_MAX_KEYWORDS = 8;

export function createWordClusterPanel(): PanelLifecycle {
  let svg: SVGSVGElement | null = null;
  let truncatedNotice: HTMLElement | null = null;
  let rowCapNotice: HTMLElement | null = null;
  let excludedNotice: HTMLElement | null = null;
  let runButton: HTMLButtonElement | null = null;
  let panZoomController: TagClusterPanZoomController | null = null;
  // WHY: the empty-state element doubles as the error surface (one element,
  // two modes, two empty wordings swapped via setEmptyMessage). The row-cap
  // notice describes the FETCH, so it is fetch-scoped; loading status and
  // the aggregation notices are re-decided per fetch.
  const notices = new PanelNotices();

  const lifecycle = createAsyncDataPanelLifecycle({
    label: 'wordClusterPanel',
    notices: [notices],
    filterHostSelector: '#wordClusterFilter',
    // WHY: 'last7' as the landing view (user decision 2026-09-24) — an
    // all-time keyword graph is too noisy to be useful at first sight; 'all'
    // stays one click away. No auto-apply: the explicit-apply host reads
    // getRange() at reload time (Run button applies the range;
    // PBI 2026-09-24-11 contract).
    initialPreset: 'last7',
    isReady: () => svg !== null,
    resetOutput: () => {
      panZoomController?.cleanup();
      panZoomController = null;
      if (!svg) return;
      while (svg.firstChild) svg.removeChild(svg.firstChild);
      svg.removeAttribute('viewBox');
    },
    // WHY: isReady() already gated this load; the check narrows the captured
    // host for the body.
    load: async ({ range, isStale }) => {
      if (!svg) return;
      notices.show('loading');

      const loadingManager = new TagClusterLoadingManager(svg);
      loadingManager.show();

      try {
        const fetched = await fetchPeriodRows({
          since: range.since,
          until: range.until,
          limit: MAX_QUERY_ROWS,
          label: 'wordCluster',
        });
        const rows = fetched.rows;
        if (isStale()) {
          loadingManager.cleanup();
          return;
        }
        loadingManager.updateStep(0);

        // WHY: queryLogs caps the fetch at MAX_QUERY_ROWS, so when the period
        // holds more rows the analyzed set is a prefix — the PBI requires
        // the truncation to be visible (BDD "上限 10000 行での期間フィルタ").
        if (fetched.capped) {
          showRowCapNotice({
            notices,
            messageKey: 'wordClusterRowCapNotice',
            fallback: `The query hit the ${MAX_QUERY_ROWS}-row limit — aggregating the most recent ${rows.length} of ${fetched.total} records.`,
            shown: rows.length,
            total: fetched.total,
            limit: MAX_QUERY_ROWS,
          });
        }

        const adapter = buildWordClusterRows(rows);
        if (adapter.summaryExcludedCount > 0 && excludedNotice) {
          excludedNotice.textContent = msg(
            'wordClusterExcludedCount',
            { count: adapter.summaryExcludedCount },
            'Excluded {count} rows without a usable summary (AI failure or fallback text); titles were still used.',
          );
          notices.show('excluded');
        }

        if (adapter.rows.length === 0) {
          loadingManager.cleanup();
          notices.hide('loading');
          // Every fetched row was skipped (no usable text) → the no-usable-rows
          // empty state; rows existed but zero keywords survived filtering →
          // the no-keywords empty state (PBI empty-state distinction).
          const noUsableRows = adapter.skippedRows === rows.length;
          notices.setEmptyMessage(
            noUsableRows ? 'wordClusterEmpty' : 'wordClusterEmptyNoKeywords',
            noUsableRows
              ? 'No records with usable text in the selected period. Try a wider range.'
              : 'Records were found, but no keywords remained after filtering.',
          );
          notices.show('empty');
          return;
        }

        // Narrow to the most frequent keywords BEFORE cooccurrence — same
        // O(n^2) bound as the tag-cluster panel (VULN-053), now over the
        // pseudo-tag rows.
        const narrowedRows = await narrowEntriesToTopTagsHybrid(adapter.rows, MAX_TAG_CLUSTER_TAGS);
        const { nodes, edges } = await computeTagCooccurrenceHybrid(narrowedRows);
        if (isStale()) {
          loadingManager.cleanup();
          return;
        }
        loadingManager.updateStep(1);

        if (nodes.length === 0) {
          loadingManager.cleanup();
          notices.hide('loading');
          notices.setEmptyMessage(
            'wordClusterEmptyNoKeywords',
            'Records were found, but no keywords remained after filtering.',
          );
          notices.show('empty');
          return;
        }

        const limited = limitClusterNodes(nodes, edges, notices);
        loadingManager.updateStep(2);

        panZoomController = renderClusterGraph({
          svg,
          nodes: limited.nodes,
          edges: limited.edges,
          // WHY: a text alternative for the graph (PBI a11y requirement) — the
          // top keyword list changes per render, so the aria-label is rebuilt
          // from the localized panel title plus the rendered keyword list.
          ariaLabel: buildGraphAriaLabel,
          // Keywords are not tags, so the graph drops the tag panels' '#'.
          labelPrefix: '',
          buttons: {
            zoomInBtn: document.getElementById('wordClusterZoomIn'),
            zoomOutBtn: document.getElementById('wordClusterZoomOut'),
            resetBtn: document.getElementById('wordClusterZoomReset'),
          },
        });

        loadingManager.updateStep(3);
        loadingManager.cleanup();
        notices.hide('loading');
      } catch (error) {
        loadingManager.cleanup();
        notices.hide('loading');
        // User notice via notices.showError stays; the cause now also goes
        // through the structured-log seam instead of console.
        void logError('[wordClusterPanel] load failed', { error: errorMessage(error) }, ErrorCode.STORAGE_READ_FAILURE, 'wordClusterPanel');
        if (isStale()) return;
        notices.showError('wordClusterError', 'Failed to load the word cluster. Try again.');
      }
    },
    teardown: () => {
      panZoomController?.cleanup();
      panZoomController = null;
    },
  });

  function buildGraphAriaLabel(nodes: TagNode[]): string {
    const topKeywords = nodes
      .slice(0, ARIA_LABEL_MAX_KEYWORDS)
      .map((node) => node.tag)
      .join(', ');
    return `${getMessageOr('wordClusterTitle', 'Word Cluster')}: ${topKeywords}`;
  }

  return {
    id: 'panel-word-cluster',
    category: 'async-data',
    mount(container) {
      // WHY: `querySelector<SVGSVGElement>` types the node at the source (no
      // cast); the null case is kept and handled by downstream guards.
      svg = container.querySelector<SVGSVGElement>('#wordClusterSvg');
      truncatedNotice = container.querySelector('#wordClusterTruncatedNotice');
      rowCapNotice = container.querySelector('#wordClusterRowCapNotice');
      excludedNotice = container.querySelector('#wordClusterExcludedNotice');
      runButton = container.querySelector('#wordClusterRunBtn');

      notices.register('empty', container.querySelector('#wordClusterEmptyState'), {
        i18nKey: 'wordClusterEmpty',
        fallbackText: 'No records with usable text in the selected period. Try a wider range.',
      });
      notices.register('truncated', truncatedNotice);
      notices.register('rowCap', rowCapNotice, { fetchScoped: true });
      notices.register('excluded', excludedNotice);
      notices.register('loading', container.querySelector('#wordClusterLoadingStatus'));

      lifecycle.mount(container);

      runButton?.addEventListener('click', () => {
        void lifecycle.reload();
      });
    },
    async load() {
      await lifecycle.reload();
    },
    destroy() {
      lifecycle.destroy();
      runButton = null;
      truncatedNotice = null;
      rowCapNotice = null;
      excludedNotice = null;
      svg = null;
    },
  };
}
