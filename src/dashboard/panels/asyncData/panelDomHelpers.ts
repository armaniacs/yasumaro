import { errorMessage } from '../../../utils/errorUtils.js';

/**
 * Shared micro-DOM helpers for the asyncData panels (PBI 2026-12-05-11).
 *
 * These three one-liners used to live as private verbatim copies: `queryById`
 * in the two sqliteHistory split modules and the View, and the load/preview
 * error alert pair in every load-bearing sibling panel. Each new panel would
 * have copied all of them again, so they are concentrated here instead.
 * CSS class names stay caller-owned: the panel passes its pinned class
 * string explicitly (never derived from the panel name inside the helper).
 */

/** Element lookup by id inside a subtree (moved verbatim from the sqliteHistory split modules). */
export function queryById<T extends Element>(root: ParentNode, id: string): T | null {
  return root.querySelector(`#${id}`) as T | null;
}

/** Remove the panel's transient alert element of this class, if present (null container tolerated). */
export function clearAlert(container: HTMLElement | null, className: string): void {
  container?.querySelector(`.${className}`)?.remove();
}

/**
 * Paint a transient failure as a `role="alert"` div appended to the panel
 * container, replacing any previous alert of the same class so a retry never
 * stacks duplicates. The class name is the panel's pinned CSS contract and is
 * always passed explicitly from the caller.
 */
export function renderAlert(container: HTMLElement | null, className: string, error: unknown): void {
  if (!container) return;
  clearAlert(container, className);
  const alert = document.createElement('div');
  alert.className = className;
  alert.setAttribute('role', 'alert');
  alert.textContent = errorMessage(error);
  container.appendChild(alert);
}
