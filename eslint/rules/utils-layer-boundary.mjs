/**
 * ESLint rule: utils-layer-boundary
 *
 * Enforces the src/utils/ layer definitions from dev-docs/LAYERS.md:
 * - Layer 0 (Foundation, pure): no `chrome` global usage, no static imports
 *   of Layer 1 / Layer 2 / Barrel modules.
 * - Layer 1 (Infrastructure): no static imports of Layer 2 modules.
 *
 * Only static `ImportDeclaration` is inspected. Dynamic `import()` is
 * intentionally out of scope: it is the sanctioned technique for avoiding
 * cycles (see ADR 2026-08-20-utils-layer-circular-dependency), so ADR-recorded
 * circular exceptions pass this rule by construction.
 *
 * Type-only imports (`import type`) are skipped: they are erased at compile
 * time and create no runtime dependency edge.
 *
 * The utils→background / utils→UI edge check below is different: it covers
 * every file under src/utils/, not just the classified ones, and it also
 * inspects dynamic `import()` and re-exports. A module can hide a reverse edge
 * behind any of the three syntaxes, and the unclassified tail of src/utils/
 * was exactly where that happened — an audit module reached the SQLite
 * gateway through `await import()` and the linter could not see it.
 * dev-docs/LAYERS.md records the sanctioned exceptions.
 *
 * The layer file lists below are the single source of truth (SSOT) for the
 * mechanical check. dev-docs/LAYERS.md documents the mapping in its
 * "Mechanical enforcement" section. Drift between these lists and the LAYERS.md
 * classification tables is reported by `npm run lint:layers-docs`
 * (scripts/lint-layers-docs.mjs); legitimate docs-only entries live in that
 * script's DOCS_ONLY_ALLOWLIST.
 */

const LAYER0_FILES = [
  'src/utils/errorUtils.ts',
  'src/utils/objectUtils.ts',
  'src/utils/string.ts',
  'src/utils/htmlEscape.ts',
  'src/utils/urlUtils.ts',
  'src/utils/wildcardToRegex.ts',
  'src/utils/pathSanitizer.ts',
  'src/utils/cssUtils.ts',
  'src/utils/crypto/primitives.ts',
  'src/utils/crypto/envelope.ts',
  'src/utils/crypto/types.ts',
  'src/utils/crypto/cryptoParams.ts',
  'src/utils/logger/types.ts',
  'src/utils/logger/buffer.ts',
  'src/utils/commonTypes.ts',
  'src/utils/svgNamespace.ts',
  'src/utils/types.ts',
  'src/utils/urlEntry.ts',
  'src/utils/luhn.ts',
  'src/utils/urlHash.ts',
  'src/utils/backoff.ts',
  'src/utils/httpFailureMessages.ts',
  'src/utils/summaryFallback.ts',
  // Degraded-summary generator for the cost-aware cascade (PBI 2026-10-23-03).
  'src/utils/degradedSummary.ts',
  'src/utils/failureTaxonomy.ts',
  'src/utils/vfsCapabilities.ts',
  // PBI 2026-11-26-09: single import-row contract shared by messaging and dashboard.
  'src/utils/logImportContract.ts',
  'src/utils/storage/apiKeyTransition.ts',
  // Canonical API-key field list: dependency-free by design (PBI 2026-09-27).
  'src/utils/storage/apiKeyFields.ts',
  // Encrypt-on-export fail-closed predicate: the one owner of the `!== false`
  // reading, shared by the export path and the settings display (PBI 2026-12-18-01).
  'src/utils/storage/encryptOnExportPolicy.ts',
  // Visit-gating default thresholds: no imports (PBI 2026-09-28-28).
  'src/utils/visitThresholds.ts',
  // Cap registry: dependency-free constants.
  'src/utils/limits.ts',
  'src/utils/loopbackPorts.ts',
  'src/utils/recordingGateTable.ts',
  'src/utils/listSources.ts',
  'src/utils/cleansingBadge.ts',
  'src/utils/registrableDomain.ts',
  // Element-clearing seam: pure over Element, shared by popup and dashboard
  // renderers so neither needs an upward sibling-layer import (PBI 2026-10-09-15).
  'src/utils/domClear.ts',
  // Confirm-token scope SHA-256: chrome-independent pure function, shared by
  // background (confirmTokenManager) and the neutral messaging layer so the
  // latter keeps no dynamic edge to background (PBI 2026-10-09-16).
  'src/utils/scopeHash.ts',
  // Web Locks wrapper for cross-context shared-state initialization (PBI 2026-12-19).
  'src/utils/crossContextLock.ts',
];

// Layer 1 files enforced by this rule (v1 scope). Files listed in LAYERS.md
// but deleted since (settingsStore.ts, optimisticLock.ts) are omitted; modules
// not yet classified in LAYERS.md (domainUtils.ts, DomainFilter.ts, …) are out
// of scope until classified — see LAYERS.md "Mechanical enforcement".
const LAYER1_FILES = [
  'src/utils/storage/types.ts',
  'src/utils/storage/defaults.ts',
  // Per-domain egress policy resolver (PBI 2026-10-23-01). Lives outside
  // defaults.ts on purpose: defaults -> domainUtils -> SettingsRepository ->
  // settingsMigration -> defaults would close a utils-internal cycle.
  'src/utils/storage/aiDomainPolicy.ts',
  // Saved-collection normalizer: validation lives here so the settings
  // pipeline never pulls the repository chain (PBI 2026-10-23-06).
  'src/utils/storage/savedCollections.ts',
  // Auto-tag rule normalizer + matcher: same placement reason (PBI 2026-10-23-06).
  'src/utils/storage/autoTagRules.ts',
  // Settings key classification SSOT (additive / sensitive / device-local /
  // non-restorable): derives REQUIRED_EXPORT_KEYS so export validation and
  // encrypted-backup restore share one classification (PBI 2026-12-05-06).
  'src/utils/storage/settingsClassification.ts',
  // webhookExport shared core (settings / destinations / history / crypto /
  // payload): moved from src/background/webhookExport/ so the dashboard reads
  // them without a background import (PBI 2026-12-05-03). Only the Sender
  // (send execution) stays in src/background/webhookExport/.
  'src/utils/storage/webhookExportPayload.ts',
  'src/utils/storage/webhookExportDestinations.ts',
  'src/utils/storage/webhookExportCrypto.ts',
  'src/utils/storage/webhookExportSettings.ts',
  'src/utils/storage/webhookExportHistory.ts',
  'src/utils/storage/encryptionSession.ts',
  // Encryption session cluster split (PBI 2026-11-28-04): the facade keeps the
  // public surface; the siblings hold the moved responsibilities.
  'src/utils/storage/encryptionSessionCore.ts',
  'src/utils/storage/masterPasswordLifecycle.ts',
  'src/utils/storage/anonymousSecretEnvelope.ts',
  'src/utils/storage/exportHmacSecret.ts',
  'src/utils/storage/sessionStoragePort.ts',
  'src/utils/storage/apiKeyReencryption.ts',
  // Settings migration cluster split (PBI 2026-12-03-10): the facade keeps the
  // public surface; the siblings hold the moved responsibilities (state is the
  // pure core).
  'src/utils/storage/settingsMigration.ts',
  'src/utils/storage/settingsMigrationState.ts',
  'src/utils/storage/settingsMigrationRunner.ts',
  'src/utils/storage/apiKeyMigration.ts',
  'src/utils/storage/providerLoopbackMigration.ts',
  'src/utils/storage/savedUrlRepository.ts',
  'src/utils/storage/domainFilterCache.ts',
  'src/utils/storage/privacyConsent.ts',
  'src/utils/storage/quota.ts',
  'src/utils/storage/storageMaintenance.ts',
  // Decrypt-free settings snapshot for content scripts (PBI 2026-09-28-30).
  'src/utils/storage/settingsSnapshot.ts',
  'src/utils/storage/rotationLock.ts',
  'src/utils/Mutex.ts',
  'src/utils/rateLimiter.ts',
  'src/utils/trustDb/domainValidation.ts',
  'src/utils/trustDb/managedStringList.ts',
  // Reclassified 2026-09-17 (PBI 05): chrome.storage side effects, formerly
  // mislisted as Layer 0 in LAYERS.md.
  'src/utils/crypto/hmacKeyStore.ts',
  'src/utils/trustDb/TrustDbAdmin.ts',
  'src/utils/ui/confirmDialog.ts',
  'src/utils/copyMarkdownButton.ts',
  'src/utils/pendingRowRenderer.ts',
  'src/utils/pendingRowActions.ts',
  // Export download helpers split out of settingsExportImport.ts: shared
  // pad-start timestamped filename + Blob anchor-click download (PBI
  // 2026-12-03-14). DOM side effects, import-free otherwise.
  'src/utils/exportDownload.ts',
  'src/utils/storage/trancoConsent.ts',
  'src/utils/storage/providerAllowlist.ts',
  'src/utils/storage/providerDefaultBaseUrls.ts',
  // Provider catalog pure data (rows, derivation, lookups, view metadata):
  // moved from background/ai so UI code never imports the provider strategy
  // graph. Strategy construction stays in background/ai (PBI 2026-12-06-03).
  'src/utils/storage/providerCatalogData.ts',
  // Provider → settings-key resolution, returned to the low tier next to the
  // rows it reads (PBI 2026-09-21-06 moved it to background/ai; the reason
  // is gone since the catalog core is neutral). (PBI 2026-12-06-03)
  'src/utils/storage/aiModelKey.ts',
  'src/utils/storage/storagePort.ts',
  'src/utils/storage/structuredCloneBoundary.ts',
  'src/utils/storage/SettingsRepository.ts',
  'src/utils/storage/storageTransaction.ts',
];

// Layer 2 modules (High-level Utilities per LAYERS.md). Matched by path
// suffix with or without extension, so both `./x.js` and `../x.ts` resolve.
const LAYER2_MODULES = [
  'src/utils/pageContentPipeline.ts',
  'src/utils/aiSummaryCleaner/',
  'src/utils/sentenceExtractor.ts',
  'src/utils/promptSanitizer.ts',
  'src/utils/piiSanitizer.ts',
  'src/utils/obsidianConfigValidator.ts',
  'src/utils/fetch.ts',
  'src/utils/ssrfGuard.ts',
  'src/utils/cspValidator.ts',
  'src/utils/ublockParser/',
  'src/utils/ublockMatcher.ts',
  // Reclassified 2026-09-17 (PBI 05): depends on Layer 2 piiSanitizer,
  // formerly mislisted as Layer 0 in LAYERS.md.
  'src/utils/logger/sanitize.ts',
  'src/utils/promptSafety.ts',
  'src/utils/trustDb/TrustLookup.ts',
  'src/utils/trustDb/TrustDecision.ts',
  // Tag cooccurrence compute layer relocated from src/dashboard/ (PBI
  // 2026-09-22-02): pure functions plus the WASM hybrid wrapper shared by
  // the dashboard panels and the wasm/tag-cooccur parity/bench suites.
  'src/utils/tagCooccurrence.ts',
  'src/utils/tagCooccurrenceHybrid.ts',
];

// Barrel shims are excluded from this rule: new imports through them are
// already discouraged by no-restricted-imports (warn) in eslint.config.js.
// Double-reporting the same edge in two rules would obscure the layer signal.
const BARREL_MODULES = ['src/utils/crypto/index.ts'];

// Sibling layers a src/utils/ module must never reach, in any syntax: the
// direction inverts utils' role as the lowest layer (LAYERS.md "依存ルール").
// src/messaging/ is deliberately absent — a re-export shim may point there.
const FORBIDDEN_TARGET_LAYERS = [
  'src/background/',
  'src/popup/',
  'src/dashboard/',
  'src/content/',
  'src/offscreen/',
  'src/messaging/',
];

// The one deliberate compatibility re-export barrel in src/utils/ that points
// at src/messaging/. Its consumer surface is audited separately.
const MESSAGING_SHIM_ALLOWLIST = ['src/utils/auditLog.ts'];

// Reverse edges that exist on purpose. Each one is a documented cycle escape,
// not a missing classification; removing an entry here must come with a
// reclassification, not a suppression.
const SANCTIONED_REVERSE_EDGES = [
  // ADR 2026-08-20-utils-layer-circular-dependency: the purge health check
  // must reach the SQLite client; static import is still forbidden.
  'src/utils/storage/storageMaintenance.ts',
];

function normalizePath(p) {
  return p.replace(/\\/g, '/');
}

function stripExtension(p) {
  return p.replace(/\.(js|ts|mts|cts|mjs)$/, '');
}

/**
 * Resolve a static import source to a normalized path for suffix matching.
 * Relative sources are resolved against the importing file; bare specifiers
 * (node builtins, npm packages) return null (out of scope).
 */
function resolveImport(currentFile, source) {
  if (!source.startsWith('.')) {
    return null;
  }
  const dir = currentFile.slice(0, currentFile.lastIndexOf('/'));
  const parts = `${dir}/${source}`.split('/');
  const out = [];
  for (const part of parts) {
    if (part === '' || part === '.') {
      continue;
    }
    if (part === '..') {
      out.pop();
    } else {
      out.push(part);
    }
  }
  return stripExtension(out.join('/'));
}

function matchesAny(resolved, entries) {
  // `resolved` may carry an arbitrary absolute prefix (repo root differs
  // between machines and RuleTester fixtures), so file entries match by
  // suffix and directory entries (trailing slash) match by path segment.
  return entries.some((e) => {
    const isDir = e.endsWith('/');
    const base = stripExtension(isDir ? e.slice(0, -1) : e);
    if (resolved === base || resolved.endsWith(`/${base}`)) {
      return true;
    }
    return isDir && resolved.includes(`/${base}/`);
  });
}

function isAllowlisted(allow, currentFile, resolved) {
  const current = stripExtension(currentFile);
  return allow.some(
    (entry) =>
      (current === stripExtension(entry.from) || current.endsWith(`/${stripExtension(entry.from)}`)) &&
      matchesAny(resolved, [entry.to]),
  );
}

export default {
  meta: {
    type: 'suggestion',
    docs: {
      description: 'enforce src/utils/ layer boundaries (Layer 0 purity, Layer 1 → Layer 2 ban)',
    },
    messages: {
      layer0Chrome:
        'Layer 0 (Foundation) module must not reference the `chrome` global. Move chrome-dependent logic to Layer 1. See dev-docs/LAYERS.md.',
      layer0ForbiddenImport:
        "Layer 0 (Foundation) module must not statically import '{{target}}' ({{targetLayer}}). Layer 0 may only depend on Layer 0. See dev-docs/LAYERS.md.",
      layer1ForbiddenImport:
        "Layer 1 (Infrastructure) module must not statically import '{{target}}' (Layer 2). Use dynamic import() for sanctioned circular exceptions only. See dev-docs/LAYERS.md.",
      utilsReverseEdge:
        "src/utils/ module must not reach '{{target}}'. This inverts the layer order; a runtime dependency on a sibling layer belongs in src/messaging/ or the caller injects it. See dev-docs/LAYERS.md.",
    },
    schema: [
      {
        type: 'object',
        properties: {
          allow: {
            type: 'array',
            items: {
              type: 'object',
              properties: {
                from: { type: 'string' },
                to: { type: 'string' },
                reason: { type: 'string' },
              },
              required: ['from', 'to'],
              additionalProperties: false,
            },
          },
        },
        additionalProperties: false,
      },
    ],
  },

  create(context) {
    const filename = normalizePath(context.filename || context.getFilename());
    const options = context.options[0] || {};
    const allow = options.allow || [];

    const inLayer0 = LAYER0_FILES.some((f) => filename.endsWith(f));
    const inLayer1 = LAYER1_FILES.some((f) => filename.endsWith(f));

    // The reverse-edge check covers the whole src/utils/ tree, classified or
    // not, so it must not be gated by the layer early return below.
    const utilsRootIndex = filename.lastIndexOf('src/utils/');
    const inUtils = utilsRootIndex !== -1;
    const utilsPrefix = inUtils ? filename.slice(0, utilsRootIndex + 'src/utils/'.length) : '';
    const utilsPrefixResolved = utilsPrefix.replace(/^\/+/, '');
    const reverseEdgeSanctioned = SANCTIONED_REVERSE_EDGES.some((f) => filename.endsWith(f));

    /**
     * True when the module specifier of an import / re-export node points from
     * a src/utils/ module at a sibling layer. Static imports, dynamic imports
     * and re-exports are all inspected, because a shim can carry the same
     * runtime edge a direct import did.
     */
    function checkReverseEdge(node) {
      if (!inUtils || reverseEdgeSanctioned) {
        return;
      }
      if (node.importKind === 'type' || node.exportKind === 'type') {
        return;
      }
      const source = node.source && node.source.value;
      if (typeof source !== 'string') {
        return;
      }
      const resolved = resolveImport(filename, source);
      if (resolved === null || resolved.startsWith(utilsPrefix)) {
        return;
      }
      if (!matchesAny(resolved, FORBIDDEN_TARGET_LAYERS)) {
        return;
      }
      if (
        matchesAny(resolved, ['src/messaging/']) &&
        matchesAny(stripExtension(filename), MESSAGING_SHIM_ALLOWLIST)
      ) {
        return;
      }
      if (isAllowlisted(allow, filename, resolved)) {
        return;
      }
      context.report({ node, messageId: 'utilsReverseEdge', data: { target: source } });
    }

    if (!inLayer0 && !inLayer1) {
      return inUtils
        ? {
            ImportDeclaration: checkReverseEdge,
            ImportExpression: checkReverseEdge,
            ExportNamedDeclaration: checkReverseEdge,
            ExportAllDeclaration: checkReverseEdge,
          }
        : {};
    }

    /** True when `chrome` in this scope is a local binding, not the global. */
    function isLocalChrome(node) {
      let scope = context.sourceCode.getScope(node);
      while (scope) {
        if (scope.set.has('chrome')) {
          return true;
        }
        scope = scope.upper;
      }
      return false;
    }

    function checkStaticImport(node) {
      checkReverseEdge(node);
      if (node.importKind === 'type') {
        return;
      }
      const source = node.source && node.source.value;
      if (typeof source !== 'string') {
        return;
      }
      const resolved = resolveImport(filename, source);
      if (resolved === null) {
        return;
      }
      if (inLayer0) {
        if (!resolved.startsWith(utilsPrefixResolved)) {
          if (!matchesAny(resolved, FORBIDDEN_TARGET_LAYERS) && !isAllowlisted(allow, filename, resolved)) {
            context.report({ node, messageId: 'layer0ForbiddenImport', data: { target: source, targetLayer: 'outside src/utils/' } });
          }
          return;
        }
        const layer1Hit = matchesAny(resolved, LAYER1_FILES);
        if (layer1Hit) {
          if (!isAllowlisted(allow, filename, resolved)) {
            context.report({ node, messageId: 'layer0ForbiddenImport', data: { target: source, targetLayer: 'Layer 1' } });
          }
          return;
        }
        if (matchesAny(resolved, LAYER2_MODULES)) {
          if (!isAllowlisted(allow, filename, resolved)) {
            context.report({ node, messageId: 'layer0ForbiddenImport', data: { target: source, targetLayer: 'Layer 2' } });
          }
          return;
        }
        if (matchesAny(resolved, BARREL_MODULES)) {
          if (!isAllowlisted(allow, filename, resolved)) {
            context.report({ node, messageId: 'layer0ForbiddenImport', data: { target: source, targetLayer: 'Barrel' } });
          }
        }
        return;
      }
      if (inLayer1 && matchesAny(resolved, LAYER2_MODULES)) {
        if (!isAllowlisted(allow, filename, resolved)) {
          context.report({ node, messageId: 'layer1ForbiddenImport', data: { target: source } });
        }
      }
    }

    const visitors = {
      ImportDeclaration: checkStaticImport,
      ImportExpression: checkReverseEdge,
      ExportNamedDeclaration: checkReverseEdge,
      ExportAllDeclaration: checkReverseEdge,
    };

    if (inLayer0) {
      // MemberExpression on the `chrome` global (e.g. chrome.storage.local).
      // Comments and string literals never reach this visitor, so prose like
      // "has no chrome.storage side effects" is not flagged. A bare
      // `typeof chrome` guard (UnaryExpression) is not usage either.
      visitors.MemberExpression = (node) => {
        if (node.object.type !== 'Identifier' || node.object.name !== 'chrome') {
          return;
        }
        if (isLocalChrome(node)) {
          return;
        }
        context.report({ node, messageId: 'layer0Chrome' });
      };
    }

    return visitors;
  },
};
