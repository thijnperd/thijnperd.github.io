import { initSite } from './ui/site.js';
import { initAnalytics, track } from './analytics.js';
import {
  createAdaptiveUI,
  getLiveTimeOfDay,
  getStoredTimeOfDay,
  getTimeOfDayFromClock,
  storeTimeOfDay,
} from './ui/adaptiveUI.js';

const PHASE_PRESETS = { dawn: 0.275, day: 0.5, dusk: 0.76, night: 0.96 };

let activeCleanup = null;

export function registerPageCleanup(fn) {
  activeCleanup = typeof fn === 'function' ? fn : null;
}

export function teardownCurrentPage() {
  if (!activeCleanup) return;
  const fn = activeCleanup;
  activeCleanup = null;
  try {
    fn();
  } catch {
    /* best effort teardown */
  }
}

export function mountSubPage() {
  teardownCurrentPage();

  const controller = new AbortController();
  const { signal } = controller;
  const destroySite = initSite();
  initAnalytics();

  const adaptiveUI = createAdaptiveUI(getStoredTimeOfDay() ?? getLiveTimeOfDay() ?? getTimeOfDayFromClock());

  // Wait until the mark clears the mobile tab bar. Animate only on first entry.
  const mark = document.querySelector('.quote-mark');
  if (mark && 'IntersectionObserver' in window && !matchMedia('(prefers-reduced-motion: reduce)').matches) {
    mark.classList.add('is-pierre');
    const observer = new IntersectionObserver(([entry]) => {
      if (entry.intersectionRatio < 0.9) return;
      observer.disconnect();
      mark.classList.replace('is-pierre', 'is-quote');
    }, { threshold: 0.9, rootMargin: '0px 0px -80px' });
    observer.observe(mark);
    signal.addEventListener('abort', () => observer.disconnect(), { once: true });
  }

  const phaseCycleBtn = document.querySelector('[data-phase-cycle]');

  if (phaseCycleBtn) {
    phaseCycleBtn.addEventListener('click', () => {
      const phase = document.documentElement.dataset.phase || 'day';
      const order = { dawn: 'day', day: 'dusk', dusk: 'night', night: 'dawn' };
      const nextPhase = order[phase] || 'day';
      const nextTime = PHASE_PRESETS[nextPhase];
      track(`phase-${nextPhase}`);
      storeTimeOfDay(nextTime);
      adaptiveUI.update(nextTime);
    }, { signal });
  }

  let destroyed = false;
  const destroy = () => {
    if (destroyed) return;
    destroyed = true;
    controller.abort();
    destroySite();
    adaptiveUI.destroy();
  };

  window.addEventListener('pagehide', (event) => {
    if (event.persisted) return;
    destroy();
  }, { signal });

  window.addEventListener('pageshow', (event) => {
    if (!event.persisted || destroyed) return;
    adaptiveUI.update(getStoredTimeOfDay() ?? getTimeOfDayFromClock());
  }, { signal });

  registerPageCleanup(destroy);
}

export async function mountHomePage({ isSwap = false } = {}) {
  teardownCurrentPage();
  const { initHomeRuntime } = await import('./homeRuntime.js');
  const runtime = initHomeRuntime({ isSwap });
  registerPageCleanup(runtime.destroy);
  await Promise.race([
    runtime.ready,
    new Promise((resolve) => window.setTimeout(resolve, 1400)),
  ]);
}
