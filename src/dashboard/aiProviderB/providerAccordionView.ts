import { getMessageOr } from '../../utils/i18n.js';
import { clearElement } from '../../utils/domClear.js';
import { PROVIDER_CATALOG, PROVIDER_VIEW_METADATA } from '../../utils/storage/providerCatalogData.js';
import { providerIdsInOrder, renderProviderSettings } from '../aiProviderCatalogView.js';

export interface BProviderAccordionView {
  container: HTMLElement;
  destroy(): void;
}

/**
 * B layout: one `<details>` accordion per provider. The settings body is built
 * from the catalog (renderProviderSettings sets `body.id = "<id>Settings"`), so
 * this view owns its DOM rather than borrowing static divs.
 */
export function createBProviderAccordionView(container: HTMLElement): BProviderAccordionView {
  clearElement(container);
  const created: HTMLElement[] = [];

  for (const id of providerIdsInOrder()) {
    const details = document.createElement('details');
    details.className = 'b-provider-details';
    details.dataset.provider = `${id}Settings`;

    const summary = document.createElement('summary');
    summary.className = 'b-provider-summary';
    const entry = PROVIDER_CATALOG.get(id);
    summary.textContent = (entry && getMessageOr(entry.labelI18nKey, entry?.label || id)) || entry?.label || id;

    const body = document.createElement('div');
    renderProviderSettings(body, id);
    body.style.display = 'block';

    details.append(summary, body);
    // Initial open state is view-only data: read from the canonical
    // PROVIDER_VIEW_METADATA map, never from the catalog entry.
    if (PROVIDER_VIEW_METADATA.get(id)?.defaultOpen === true) details.open = true;
    container.appendChild(details);
    created.push(details);
  }

  return {
    container,
    destroy() {
      created.forEach((d) => d.remove());
      clearElement(container);
    },
  };
}
