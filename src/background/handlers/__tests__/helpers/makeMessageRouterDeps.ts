/**
 * makeMessageRouterDeps - type-safe MessageRouterDeps mock factory
 * (PBI 2026-12-02-01, phase 1: port-unit mock factory pattern).
 *
 * The overnight type-error repayment (baseline 437 -> 1) showed every test
 * hand-building the wide MessageRouterDeps object with a mix of structural
 * impls, `undefined as never` placeholders and `as unknown as` casts for the
 * class-typed members. This factory is the single place that tracks the port:
 *
 * - The returned literal is checked with `satisfies MessageRouterDeps`, so a
 *   product-side change to the port or to any member signature surfaces as a
 *   compile error HERE, not as per-test casts.
 * - Overrides are `Partial<MessageRouterDeps>`: whole members only, member
 *   names and shapes are compile-checked at the call site too.
 * - `obsidian` / `aiService` deps are `Pick<...>` structural types, so their
 *   stubs need no cast at all - only valid return shapes (the old inline
 *   casts existed because `{ success: true }` alone does not satisfy
 *   AiConnectionTestResult / ObsidianConnectionResult).
 * - `RecordingAdmission` is a class with private deps, so no literal can
 *   satisfy it. `makeRecordingAdmissionStub` keeps the `admit` signature
 *   drift-checked via `satisfies Pick<RecordingAdmission, 'admit'>` and needs
 *   a single documented boundary cast - the factory module's only one.
 *
 * Defaults mirror consentStateChanged.test.ts's former hand-built makeDeps.
 * Members a test never exercises are inert typed stubs; assertable members
 * should be passed as overrides.
 */

import type {
  MessageRouterDeps,
} from '../../MessageRouter.js';
import type {
  AdmissionOutcome,
  RecordingAdmission,
  RecordingAdmit,
} from '../../../recording/recordingAdmission.js';

/**
 * Build a RecordingAdmission-shaped stub. The real class keeps its deps
 * private, so a literal cannot satisfy the class shape; the cast below is the
 * module's only boundary cast and the `satisfies` keeps the admit signature
 * drift-checked against the real class.
 */
export function makeRecordingAdmissionStub(
  admit: RecordingAdmit = async (_kind, _sender) => ({ settings: {} }),
): RecordingAdmission {
  return ({ admit } satisfies Pick<RecordingAdmission, 'admit'>) as RecordingAdmission;
}

export function makeMessageRouterDeps(
  overrides: Partial<MessageRouterDeps> = {},
): MessageRouterDeps {
  return {
    runtimeId: 'test-extension-id',
    dashboardSqliteHandler: () => undefined,
    recordingPipeline: { record: async () => ({ success: true }) },
    tabCache: { add: () => undefined, update: () => undefined },
    recordingAdmission: makeRecordingAdmissionStub(),
    fetchManualContent: async () => '',
    fetchRegenerated: async () => ({ content: '' }),
    setUrlContent: async () => undefined,
    autoSavedBadgeTabs: { add: () => undefined, has: () => false },
    obsidian: {
      testConnection: async () => ({ success: true, message: 'ok' }),
    },
    aiService: {
      testConnection: async () => ({ success: true, message: 'ok', providers: [] }),
      generateSummary: async () => ({ success: true, summary: '' }),
    },
    clearSettingsCache: () => undefined,
    notifyAiTestProgress: () => undefined,
    askEvidenceSearch: async () => ({ success: true, data: { rows: [], total: 0 } }),
    researchReportGenerator: {
      generate: async () => ({ success: true, recordCount: 0, deliveredTo: [] }),
    },
    buildAllowedUrls: () => new Set(),
    getSettings: async () => ({}),
    isDomainAllowed: async () => true,
    getPrivacyCache: () => null,
    updateActivity: async () => undefined,
    lockSession: async () => undefined,
    initExportScheduler: async () => undefined,
    updateConsentBadge: async () => undefined,
    generateWeeklySummary: async () => ({ generated: true, reason: 'generated' as const }),
    generateMonthlySummary: async () => ({ generated: true, reason: 'generated' as const }),
    ...overrides,
  } satisfies MessageRouterDeps;
}
