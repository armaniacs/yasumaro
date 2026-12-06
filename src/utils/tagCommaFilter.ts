/**
 * tagCommaFilter.ts
 *
 * Legacy comma-split tag predicate: partial match on the raw tag text.
 *
 * Hoisted from src/offscreen/queryPlan.ts (PBI 2026-12-06-01): the only
 * remaining dashboard → offscreen runtime edge was two test files importing
 * `tagMatchesFilter` from the offscreen SQL layer. This module is the single
 * owner — offscreen/queryPlan.ts re-exports it, so the SQL generator's
 * legacy fallback and the direct callers cannot drift.
 *
 * Deliberately NOT unified with rowMatchesTagLike (utils/tagLike.ts):
 * that predicate implements SQL LIKE semantics (case-insensitive, commas
 * are literal, %/_ are wildcards), while this one keeps the legacy
 * comma-split partial-match semantics pinned by tagCorpusParity.test.ts.
 * Merging them would silently change six pinned expectations.
 */

/** Comma-split partial match on the raw tag text (legacy semantics, frozen). */
export function tagMatchesFilter(tags: string | null | undefined, tagFilter: string): boolean {
  const tagsString = tags || '';
  if (typeof tagsString !== 'string') return false;
  return tagsString.split(',').some((tag) => tag.trim().includes(tagFilter));
}
