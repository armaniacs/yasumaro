/**
 * collectionScopeResolver.ts
 *
 * Thin dashboard seam over the V2 collection clause → storage query mapping
 * (PBI 2027-01-01-20). The implementation is owned by
 * `utils/collectionQueryV2.ts` so preview, history, report/background and ask
 * share one mapping; this module re-exports it to keep dashboard import paths
 * stable.
 */
export {
  mergeClauseResults,
  resolveClauseDayRange,
  resolveCollectionQueries,
  toCollectionStorageQuery,
} from '../../../utils/collectionQueryV2.js';
export type { ClauseStorageQuery } from '../../../utils/collectionQueryV2.js';
