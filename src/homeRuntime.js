import { bindVoyage } from './hero/voyage.js';
import { initTimeSlider, initHorizontalTimeSlider } from './ui/timeSlider.js';
import {
  createAdaptiveUI,
  getLiveTimeOfDay,
  getStoredTimeOfDay,
  storeTimeOfDay,
} from './ui/adaptiveUI.js';
import { initSite } from './ui/site.js';
import { initAnalytics, track } from './analytics.js';

const PHASE_PRESETS = { dawn: 0.275, day: 0.5, dusk: 0.76, night: 0.96 };

export function initHomeRuntime({ isSwap = false } = {}) {
  const root = document.documentElement;
  const initialTime = getStoredTimeOfDay() ?? getLiveTimeOfDay() ?? 0.705;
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
    root.classList.remove('has-webgl');
    root.classList.add('no-webgl');
    if (canvasHost) canvasHost.querySelectorAll('canvas').forEach((node) => node.remove());
    adaptiveUI.update(currentTarget);
    markReady();
  }

  async function loadHero() {
    if (destroyed || heroRequested || hero) return;
    heroRequested = true;

    try {
      // Reuse the tested context. Unsupported browsers need neither Three.js
      // nor a failed renderer construction to show the printed voyage.
      const context = document.createElement('canvas').getContext('webgl2', {
        powerPreference: 'high-performance', alpha: false, antialias: false,
      });
      if (!context) return showFallback(null, { warn: false });

      const { HeroScene } = await import('./hero/HeroScene.js');
      if (destroyed) return;
      if (!canvasHost) throw new Error('Missing hero canvas host.');

      hero = new HeroScene(canvasHost, { initialTime: currentTarget, context });
      hero.onTimeChange = (value) => adaptiveUI.update(value);
      hero.onPhaseRequest = (phase) => {
        const target = PHASE_PRESETS[phase];
        if (target !== undefined) setTime(target);
      };
      hero.setTimeOfDay(currentTarget, { immediate: true });
      hero.onFirstFrame = () => {
        root.classList.add('has-webgl');
        markReady();
      };
      bindVoyage(hero, canvasHost.closest('.passage'), signal);
      hero.start();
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
    console.warn('[hero] Time dial unavailable:', error);
  }

  try {
    hSlider = initHorizontalTimeSlider(hDialHost, {
      value: initialTime,
      onChange: (value) => setTime(value, { immediate: true }),
    });
  } catch {
    /* mobile horizontal slider falls back silently */
  }

  const saveData = navigator.connection && navigator.connection.saveData === true;

  if (saveData) {
    showFallback(null, { warn: false });
  } else if (isSwap) {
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

  window.addEventListener('thijnperd:settime', (event) => {
    const target = Number(event.detail);
    if (Number.isFinite(target)) setTime(target);
  }, { signal });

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
    root.classList.remove('has-webgl', 'no-webgl');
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
