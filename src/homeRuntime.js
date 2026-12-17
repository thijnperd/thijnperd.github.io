import { initTimeSlider, initHorizontalTimeSlider } from './ui/timeSlider.js';
import {
  createAdaptiveUI,
  getLiveTimeOfDay,
  getStoredTimeOfDay,
  getTimeOfDayFromClock,
  storeTimeOfDay,
} from './ui/adaptiveUI.js';
import { initSite } from './ui/site.js';
import { mountChapters } from './pierre/chapters.js';
import { initAnalytics, track } from './analytics.js';

const PHASE_PRESETS = { dawn: 0.275, day: 0.5, dusk: 0.76, night: 0.96 };

export function initHomeRuntime({ isSwap = false } = {}) {
  const root = document.documentElement;
  const initialTime = getStoredTimeOfDay() ?? getLiveTimeOfDay() ?? getTimeOfDayFromClock();
  const controller = new AbortController();
  const { signal } = controller;

  const destroySite = initSite();
  initAnalytics();

  const adaptiveUI = createAdaptiveUI(initialTime);

  const canvasHost = document.querySelector('[data-hero-canvas]');
  const dialHost = document.querySelector('[data-time-slider]');
  const hDialHost = document.querySelector('[data-time-slider-horizontal]');
  const phaseCycleBtn = document.querySelector('[data-phase-cycle]');
  const phaseSetBtns = document.querySelectorAll('[data-phase-set]');

  let hero = null;
  let slider = null;
  let hSlider = null;
  let heroRequested = false;
  let destroyed = false;
  let currentTarget = initialTime;
  let followDay = getStoredTimeOfDay() === null;
  let storyTime = .275;

  let resolveReady;
  const ready = new Promise((resolve) => {
    resolveReady = resolve;
  });
  const markReady = () => {
    if (resolveReady) {
      const fn = resolveReady;
      resolveReady = null;
      fn();
    }
  };

  function setTime(next, { immediate = false, persist = true } = {}) {
    const clamped = Math.min(Math.max(Number(next) || 0, 0), 1);
    currentTarget = clamped;
    if (persist) {
      followDay = false;
      document.querySelector('.story-clock')?.setAttribute('aria-pressed','false');
      storeTimeOfDay(clamped);
    }
    if (slider) slider.setValue(clamped);
    if (hSlider) hSlider.setValue(clamped);
    if (hero) {
      hero.setTimeOfDay(clamped, { immediate });
    } else {
      adaptiveUI.update(clamped);
    }
  }

  function showFallback(error, { warn = true } = {}) {
    if (destroyed) return;
    if (warn) console.warn('[hero] Falling back to the static background:', error);
    root.classList.remove('is-booting');
    root.classList.add('no-webgl');
    if (canvasHost) canvasHost.querySelectorAll('canvas').forEach((node) => node.remove());
    if (dialHost) dialHost.hidden = true;
    adaptiveUI.update(currentTarget);
    markReady();
  }

  async function loadHero() {
    if (destroyed || heroRequested || hero) return;
    heroRequested = true;

    try {
      const { HeroScene } = await import('./hero/HeroScene.js');
      if (destroyed) return;
      if (!canvasHost) throw new Error('Missing hero canvas host.');

      hero = new HeroScene(canvasHost, { initialTime: currentTarget });
      hero.onTimeChange = (value) => adaptiveUI.update(value);
      hero.onPhaseRequest = (phase) => {
        const target = PHASE_PRESETS[phase];
        if (target !== undefined) setTime(target);
      };
      hero.setTimeOfDay(currentTarget, { immediate: true });
      hero.start();
      if (!hero.reducedMotion) {
        import('./pierre/journey.js').then(({ mountJourney }) => {
          if (!destroyed && hero) mountJourney(hero, signal);
        }).catch(error => console.warn('[Pierre] Keeping static cameos', error));
      }
      root.classList.add('has-webgl');
      root.classList.remove('is-booting');
      // Wait one rAF so the WebGL canvas has painted its first frame.
      requestAnimationFrame(() => markReady());
    } catch (error) {
      if (hero) {
        try {
          hero.dispose();
        } catch {
          /* best effort */
        }
        hero = null;
      }
      showFallback(error);
    }
  }

  try {
    slider = initTimeSlider(dialHost, {
      value: initialTime,
      onChange: (value) => setTime(value, { immediate: true }),
    });
  } catch (error) {
    showFallback(error);
  }

  try {
    hSlider = initHorizontalTimeSlider(hDialHost, {
      value: initialTime,
      onChange: (value) => setTime(value, { immediate: true }),
    });
  } catch {
    /* mobile horizontal slider falls back silently */
  }

  mountChapters(signal, () => {
    followDay = true;
    storeTimeOfDay(null);
    setTime(storyTime, { immediate:true, persist:false });
  }, followDay, value => {
    storyTime = value;
    if (followDay && Math.abs(currentTarget - value) > .0005) {
      setTime(value, { immediate:true, persist:false });
    }
  });
  const saveData = navigator.connection && navigator.connection.saveData === true;

  if (saveData) {
    root.classList.remove('is-booting');
    root.classList.add('no-webgl');
    if (dialHost) dialHost.hidden = true;
    markReady();
  } else if (isSwap) {
    root.classList.remove('is-booting');
    loadHero();
  } else {
    requestAnimationFrame(() => loadHero());
  }

  if (phaseCycleBtn) {
    phaseCycleBtn.addEventListener('click', () => {
      const phase = document.documentElement.dataset.phase || 'day';
      const order = { dawn: 'day', day: 'dusk', dusk: 'night', night: 'dawn' };
      const nextPhase = order[phase] || 'day';
      track(`phase-${nextPhase}`);
      setTime(PHASE_PRESETS[nextPhase]);
    }, { signal });
  }

  for (const btn of phaseSetBtns) {
    btn.addEventListener('click', () => {
      const target = PHASE_PRESETS[btn.dataset.phaseSet];
      if (target !== undefined) {
        track(`phase-${btn.dataset.phaseSet}`);
        setTime(target, { immediate: true });
      }
    }, { signal });
  }

  function destroy() {
    if (destroyed) return;
    destroyed = true;
    markReady();
    controller.abort();
    destroySite();
    adaptiveUI.destroy();
    if (slider) slider.destroy();
    if (hSlider) hSlider.destroy();
    if (hero) {
      try {
        hero.dispose();
      } catch {
        /* best effort */
      }
      hero = null;
    }
    root.classList.remove('has-webgl', 'no-webgl', 'is-booting');
  }

  window.addEventListener('pagehide', (event) => {
    if (event.persisted) {
      if (hero) hero.stop();
      return;
    }
    destroy();
  }, { signal });

  window.addEventListener('pageshow', (event) => {
    if (!event.persisted || destroyed) return;
    const restored = getStoredTimeOfDay();
    if (restored !== null) setTime(restored, { immediate: true, persist: false });
    if (hero && !hero.disposed) {
      hero.exitZoom();
      hero.start();
    }
  }, { signal });

  return { ready, destroy };
}
