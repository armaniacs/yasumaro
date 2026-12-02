/**
 * Yasumaro GitHub Pages Shared Shell
 * - Popover polyfill fallback check
 * - Responsive single-tree site navbar (ResizeObserver inline-fit detection)
 * - Scrolled header state
 * - Shared language persistence ('ja' | 'en')
 * - Version loader & accessible media lightbox
 */

// Feature-detect native Popover API before loading polyfill
if (typeof HTMLElement !== 'undefined' && !Object.hasOwn(HTMLElement.prototype, 'popover')) {
  import('https://unpkg.com/@oddbird/popover-polyfill@latest/dist/popover.min.js').catch(() => {});
}

export function getSavedLang() {
  const params = new URLSearchParams(window.location.search);
  const urlLang = params.get('lang');
  if (urlLang === 'ja' || urlLang === 'en') return urlLang;
  try {
    const saved = localStorage.getItem('ow-lang');
    if (saved === 'ja' || saved === 'en') return saved;
  } catch (_) {}
  return (navigator.language || 'ja').toLowerCase().startsWith('ja') ? 'ja' : 'en';
}

export function saveLang(lang) {
  try {
    localStorage.setItem('ow-lang', lang);
  } catch (_) {}
}

export function initSiteHeader() {
  const header = document.querySelector('.site-header');
  if (!header) return { remeasure: () => {} };

  const inner = header.querySelector('.header-inner');
  const menu = header.querySelector('.site-menu');
  let lastCollapsedWidth = 0;

  function syncScroll() {
    header.classList.toggle('is-scrolled', window.scrollY > 12);
  }
  syncScroll();
  window.addEventListener('scroll', syncScroll, { passive: true });

  if (!inner || !menu) return { remeasure: () => {} };

  function measure(force = false) {
    const currentWidth = inner.clientWidth;
    const isCurrentlyWide = header.classList.contains('is-wide');

    if (!force && !isCurrentlyWide && currentWidth <= lastCollapsedWidth) {
      return;
    }

    let wasOpen = false;
    try {
      wasOpen = menu.matches(':popover-open');
    } catch (_) {
      wasOpen = menu.classList.contains(':popover-open');
    }

    header.classList.add('is-measuring', 'is-wide');
    menu.removeAttribute('popover');

    const fitsInline = inner.scrollWidth <= inner.clientWidth;

    if (fitsInline) {
      lastCollapsedWidth = 0;
    } else {
      header.classList.remove('is-wide');
      menu.setAttribute('popover', 'auto');
      lastCollapsedWidth = currentWidth;
      if (wasOpen && typeof menu.showPopover === 'function') {
        try {
          menu.showPopover();
        } catch (_) {}
      }
    }

    requestAnimationFrame(() => {
      header.classList.remove('is-measuring');
    });
  }

  measure(true);

  if (typeof ResizeObserver !== 'undefined') {
    const ro = new ResizeObserver(() => measure(false));
    ro.observe(header);
  } else {
    window.addEventListener('resize', () => measure(true));
  }

  menu.addEventListener('click', (e) => {
    const link = e.target.closest('a');
    if (link && !header.classList.contains('is-wide') && typeof menu.hidePopover === 'function') {
      try {
        menu.hidePopover();
      } catch (_) {}
    }
  });

  return { remeasure: () => measure(true) };
}

export function loadSiteVersion() {
  fetch('version.json')
    .then((r) => (r.ok ? r.json() : null))
    .then((data) => {
      if (!data || !data.version) return;
      const ver = 'v' + data.version;
      document.querySelectorAll('[data-version-text]').forEach((el) => {
        el.textContent = ver;
      });
    })
    .catch(() => {});
}

export function ensureLightbox() {
  let dialog = document.getElementById('site-media-lightbox');
  if (dialog) return dialog;

  dialog = document.createElement('dialog');
  dialog.id = 'site-media-lightbox';
  dialog.className = 'media-lightbox';
  dialog.setAttribute('closedby', 'any');

  const frame = document.createElement('div');
  frame.className = 'lightbox-frame';

  const bar = document.createElement('div');
  bar.className = 'lightbox-bar';

  const caption = document.createElement('span');
  caption.id = 'site-lightbox-caption';

  const closeForm = document.createElement('form');
  closeForm.method = 'dialog';
  const closeBtn = document.createElement('button');
  closeBtn.type = 'submit';
  closeBtn.className = 'lightbox-close';
  closeBtn.textContent = 'Esc / Close';
  closeForm.appendChild(closeBtn);

  bar.append(caption, closeForm);

  const body = document.createElement('div');
  body.className = 'lightbox-body';
  const img = document.createElement('img');
  img.id = 'site-lightbox-img';
  img.alt = '';
  body.appendChild(img);

  frame.append(bar, body);
  dialog.appendChild(frame);
  document.body.appendChild(dialog);

  // Fallback backdrop click for browsers without closedby="any"
  dialog.addEventListener('click', (e) => {
    if (e.target === dialog) dialog.close();
  });

  return dialog;
}

export function openInLightbox(src, altText) {
  const dialog = ensureLightbox();
  const img = dialog.querySelector('#site-lightbox-img');
  const caption = dialog.querySelector('#site-lightbox-caption');
  img.src = src;
  img.alt = altText || '';
  caption.textContent = altText || '';
  if (typeof dialog.showModal === 'function') {
    dialog.showModal();
  }
}
