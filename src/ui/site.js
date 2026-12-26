import { initI18n, t } from './i18n.js';
import { initLocalizedLinks } from './localizedLinks.js';
import { initTabBar } from './tabBar.js';
import { initPageTransition } from './pageTransition.js';
import { initFooterMountains } from './footerMountains.js';
import { initDitherMascots } from './ditherMascots.js';
import { mountWorkshop } from '../workshop.js';

function bindCopyEmail(signal) {
  const button = document.querySelector('[data-copy-email]');
  const address = document.querySelector('.contact__email [data-label="email"]');
  const status = document.querySelector('[data-copy-status]');
  if (!button || !address || !status) return;
  button.hidden = false;
  let timer;
  button.addEventListener('click', async () => {
    clearTimeout(timer);
    try {
      await navigator.clipboard.writeText(address.textContent.trim());
      if (signal.aborted) return;
      status.textContent = t('home.copied');
    } catch {
      if (signal.aborted) return;
      // Private browsing and some embedded browsers deny clipboard access.
      const range = document.createRange();
      range.selectNodeContents(address);
      const selection = window.getSelection();
      selection.removeAllRanges();
      selection.addRange(range);
      status.textContent = t('home.copyManually');
    }
    timer = setTimeout(() => { status.textContent = ''; }, 4500);
  }, { signal });
  signal.addEventListener('abort', () => clearTimeout(timer), { once: true });
}

export function initSite() {
  // Use the same primary destinations on article, case study and home routes.
  // Keep the existing language switch and page-specific current-link markers.
  const nav = document.querySelector('.page-bar .page-nav');
  if (nav && !nav.querySelector('[data-i18n="ui.navAbout"]')) {
    const home = nav.querySelector('[data-i18n="ui.navWork"]')?.getAttribute('href')?.split('#')[0] || '/';
    nav.querySelector('[data-i18n="ui.navColophon"]')?.remove();
    for (const section of ['About','Contact']) {
      const link = document.createElement('a');
      link.href = home + '#' + section.toLowerCase();
      link.dataset.i18n = 'ui.nav' + section;
      link.textContent = section;
      nav.append(link);
    }
  }
  initI18n();
  initLocalizedLinks();

  const year = document.querySelector('[data-year]');
  if (year) year.textContent = String(new Date().getFullYear());

  const controller = new AbortController();
  bindCopyEmail(controller.signal);
  const printButton = document.querySelector('[data-print]');
  if (printButton) {
    printButton.hidden = false;
    printButton.addEventListener('click', () => window.print(), { signal: controller.signal });
  }

  const destroyTabBar = initTabBar();
  const destroyFooterMountains = initFooterMountains();
  const destroyDitherMascots = initDitherMascots();
  mountWorkshop(controller.signal);
  initPageTransition();

  return () => {
    controller.abort();
    destroyTabBar();
    destroyFooterMountains();
    destroyDitherMascots();
  };
}
