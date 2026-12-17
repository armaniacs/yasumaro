// @layer 0 — Foundation: export-time encryption predicate (no chrome, no storage, no imports)
//
// fail-closed: only an explicit `false` means "write plaintext". An unset,
// non-boolean or otherwise corrupted stored value encrypts, because a plaintext
// export is the unrecoverable direction of this decision (PBI 2026-12-09-01).
// getAll() default-fills `true` for users with no saved value, so the
// corruption case is the one this predicate actually guards.
//
// The settings checkbox (dashboard/masterPassword.ts) and the export branch
// (utils/settingsExportImportUiCore.ts) both call this function, so the
// displayed state and the executed state cannot disagree (PBI 2026-12-18-01).
// Do not restate `!== false` at a call site: the whole point is that one file
// owns the interpretation.
//
// Deliberately NOT symmetric with `mp_protection_enabled` (`=== true`,
// fail-open): an unset protection flag means "no master password", which is a
// different question. The two predicates must stay separate.

/**
 * The one field this predicate reads.
 *
 * Structural on purpose: call sites pass the whole `Settings` object (or a raw
 * stored record) without a cast. Typing the field as `boolean` would push
 * `as unknown as Settings` into every caller and let the type system claim a
 * fail-closed guarantee it cannot keep — corrupted values arrive from outside
 * the type.
 */
export interface EncryptOnExportSettings {
  readonly mp_encrypt_on_export?: unknown;
}

/** True unless the stored value is exactly `false` (fail-closed). */
export function isEncryptOnExportEnabled(settings: EncryptOnExportSettings): boolean {
  return settings.mp_encrypt_on_export !== false;
}
