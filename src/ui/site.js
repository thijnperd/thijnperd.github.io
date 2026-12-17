import { initI18n } from './i18n.js';
import { initLocalizedLinks } from './localizedLinks.js';
import { initTabBar } from './tabBar.js';
import { initPageTransition } from './pageTransition.js';
import { initFooterMountains } from './footerMountains.js';
import { initDitherMascots } from './ditherMascots.js';
import { initWorkCarousel } from './workCarousel.js';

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
  const printButton = document.querySelector('[data-print]');
  if (printButton) {
    printButton.addEventListener('click', () => window.print(), { signal: controller.signal });
  }

  const destroyTabBar = initTabBar();
  const destroyFooterMountains = initFooterMountains();
  const destroyDitherMascots = initDitherMascots();
  const destroyWorkCarousel = initWorkCarousel();
  initPageTransition();

  return () => {
    controller.abort();
    destroyTabBar();
    destroyFooterMountains();
    destroyDitherMascots();
    destroyWorkCarousel();
  };
}
