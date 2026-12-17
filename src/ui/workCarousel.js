// Horizontal scrollable depth-stacked Selected Work carousel.
// Backed by a native horizontal scroll-snap container (`data-carousel-scroller`) with
// a sticky visual stage so trackpad two-finger scroll, mobile touch swipe, scrollbar
// dragging, mouse drag, peeking-card clicks, tabs, and arrow keys all drive continuous
// real-time depth scaling, progressive darkening, and Bayer halftone dithering.

export function initWorkCarousel() {
  const root = document.querySelector('[data-work-carousel]');
  if (!root) return () => {};

  const scroller = root.querySelector('[data-carousel-scroller]');
  const stage = root.querySelector('[data-carousel-stage]');
  const slides = [...root.querySelectorAll('[data-carousel-slide]')];
  const panels = [...root.querySelectorAll('[data-carousel-panel]')];
  const tabs = [...root.querySelectorAll('[data-carousel-tab]')];
  const prevBtn = root.querySelector('[data-carousel-prev]');
  const nextBtn = root.querySelector('[data-carousel-next]');
  const counterEl = root.querySelector('[data-carousel-count]');

  const count = slides.length;
  if (count === 0 || !scroller) return () => {};

  let active = 0;
  let rafId = 0;
  let drag = null;
  let suppressClickUntil = 0;
  const motionQuery = typeof window.matchMedia === 'function'
    ? window.matchMedia('(prefers-reduced-motion: reduce)')
    : null;

  const controller = new AbortController();
  const { signal } = controller;

  const getStepPx = () => {
    const maxScroll = Math.max(scroller.scrollWidth - scroller.clientWidth, 1);
    return count > 1 ? maxScroll / (count - 1) : 1;
  };

  const getProgress = () => {
    if (count <= 1) return 0;
    const maxScroll = scroller.scrollWidth - scroller.clientWidth;
    if (maxScroll <= 1) return active;
    return Math.max(0, Math.min(count - 1, (scroller.scrollLeft / maxScroll) * (count - 1)));
  };

  const syncDetails = (nextActive) => {
    active = nextActive;
    for (let i = 0; i < panels.length; i += 1) {
      const isCurrent = i === active;
      panels[i].classList.toggle('is-active', isCurrent);
      panels[i].hidden = !isCurrent;
    }
    for (let i = 0; i < slides.length; i += 1) {
      const link = slides[i].querySelector('.work-slide__link');
      if (link) link.tabIndex = i === active ? 0 : -1;
    }
    for (let i = 0; i < tabs.length; i += 1) {
      const isCurrent = i === active;
      tabs[i].setAttribute('aria-pressed', String(isCurrent));
      tabs[i].classList.toggle('is-active', isCurrent);
    }
    if (counterEl) {
      counterEl.textContent = `${String(active + 1).padStart(2, '0')} / ${String(count).padStart(2, '0')}`;
    }
    if (prevBtn) prevBtn.disabled = active <= 0;
    if (nextBtn) nextBtn.disabled = active >= count - 1;
    root.dispatchEvent(new CustomEvent('projectchange', { detail: active }));
  };

  const renderAt = (progress) => {
    const nearest = Math.max(0, Math.min(count - 1, Math.round(progress)));
    if (nearest !== active) syncDetails(nearest);

    for (let i = 0; i < count; i += 1) {
      const slide = slides[i];
      const rel = i - progress;
      const absRel = Math.abs(rel);
      const clampedRel = Math.max(-2.4, Math.min(2.4, rel));
      const depth = Math.min(absRel, 2.25);

      // Sublinear horizontal fan so receding cards stack neatly behind the center card.
      const txPct = Math.sign(clampedRel) * (Math.pow(Math.abs(clampedRel), 0.84) * 36);
      const scale = Math.max(0.58, 1 - depth * 0.145);
      const z = Math.round(40 - depth * 12);
      const opacity = depth > 1.95 ? Math.max(0, 1 - (depth - 1.95) * 3.1) : 1;

      // Progressive darkening + Bayer halftone intensification with depth.
      const brightness = Math.max(0.24, 1 - depth * 0.36);
      const contrast = 1 + depth * 0.16;
      const saturate = Math.max(0.24, 1 - depth * 0.35);
      const ditherMid = Math.min(0.98, Math.pow(Math.min(depth, 1.35) / 1.35, 0.85) * 0.96);
      const ditherDeep = Math.min(0.94, Math.max(0, (depth - 0.32) / 1.52) * 0.94);

      slide.style.setProperty('--tx', `${txPct.toFixed(2)}%`);
      slide.style.setProperty('--scale', scale.toFixed(4));
      slide.style.setProperty('--z', String(z));
      slide.style.setProperty('--slide-opacity', opacity.toFixed(3));
      slide.style.setProperty('--img-filter', absRel < 0.04
        ? 'none'
        : `brightness(${brightness.toFixed(3)}) contrast(${contrast.toFixed(3)}) saturate(${saturate.toFixed(3)})`);
      slide.style.setProperty('--dither-mid', ditherMid.toFixed(3));
      slide.style.setProperty('--dither-deep', ditherDeep.toFixed(3));

      const isCurrent = absRel < 0.35;
      slide.classList.toggle('is-active', isCurrent);
      slide.dataset.side = rel < -0.35 ? 'left' : rel > 0.35 ? 'right' : 'center';
      slide.dataset.absDepth = String(Math.min(2, Math.round(absRel)));
      slide.style.pointerEvents = opacity < 0.08 ? 'none' : '';
    }
  };

  const scheduleRender = () => {
    if (rafId) return;
    rafId = requestAnimationFrame(() => {
      rafId = 0;
      renderAt(getProgress());
    });
  };

  const scrollToIndex = (idx, instant = false) => {
    const target = Math.max(0, Math.min(count - 1, idx));
    if (!instant && !root.dispatchEvent(new CustomEvent('projectrequest', {
      detail:target, cancelable:true
    }))) return;
    const stepPx = getStepPx();
    scroller.scrollTo({
      left: Math.round(target * stepPx),
      behavior: instant || motionQuery?.matches ? 'auto' : 'smooth',
    });
    syncDetails(target);
  };

  let vertical = false;
  root.addEventListener('projectprogress', ({ detail }) => {
    vertical = detail !== null;
    if (vertical) {
      if (rafId) cancelAnimationFrame(rafId);
      rafId = 0;
      renderAt(detail);
    } else {
      scrollToIndex(active, true);
      scheduleRender();
    }
  }, { signal });
  scroller.addEventListener('scroll', () => {
    if (!vertical) scheduleRender();
  }, { passive: true, signal });

  // Shift+wheel or horizontal wheel scrolls smoothly; vertical mouse wheel stays free for page scroll
  // unless user holds Shift or uses a horizontal trackpad/wheel gesture.
  scroller.addEventListener('wheel', (event) => {
    if (vertical) return;
    if (Math.abs(event.deltaX) > Math.abs(event.deltaY)) return; // let native horizontal scroll run
    if (event.shiftKey && Math.abs(event.deltaY) > 0) {
      event.preventDefault();
      scroller.scrollLeft += event.deltaY;
    }
  }, { passive: false, signal });

  if (prevBtn) {
    prevBtn.addEventListener('click', () => scrollToIndex(active - 1), { signal });
  }
  if (nextBtn) {
    nextBtn.addEventListener('click', () => scrollToIndex(active + 1), { signal });
  }

  tabs.forEach((tab, idx) => {
    tab.addEventListener('click', () => scrollToIndex(idx), { signal });
  });

  slides.forEach((slide, idx) => {
    slide.addEventListener('click', (event) => {
      if (performance.now() < suppressClickUntil) {
        event.preventDefault();
        return;
      }
      if (idx !== active) {
        event.preventDefault();
        scrollToIndex(idx);
      }
    }, { signal });
  });

  // Desktop mouse drag-to-scroll on the horizontal stage (touch uses native horizontal scrolling).
  if (stage) {
    stage.addEventListener('dragstart', (event) => event.preventDefault(), { signal });

    stage.addEventListener('pointerdown', (event) => {
      if (event.pointerType !== 'mouse' || event.button !== 0) return;
      drag = {
        id: event.pointerId,
        startX: event.clientX,
        startScroll: scroller.scrollLeft,
        startIndex: active,
        moved: false,
      };
      scroller.classList.add('is-dragging');
    }, { signal });

    window.addEventListener('pointermove', (event) => {
      if (!drag || event.pointerId !== drag.id) return;
      const dx = event.clientX - drag.startX;
      if (Math.abs(dx) > 6) drag.moved = true;
      if (drag.moved) {
        if (vertical) {
          renderAt(Math.max(0, Math.min(count - 1, drag.startIndex - dx / getStepPx())));
        } else scroller.scrollLeft = drag.startScroll - dx * 1.15;
      }
    }, { passive: true, signal });

    const finishDrag = (event) => {
      if (!drag || event.pointerId !== drag.id) return;
      const { moved, startIndex, startX } = drag;
      drag = null;
      scroller.classList.remove('is-dragging');
      if (moved) {
        suppressClickUntil = performance.now() + 200;
        scrollToIndex(vertical ? startIndex + Math.round((startX-event.clientX)/getStepPx()) : Math.round(getProgress()));
      }
    };

    window.addEventListener('pointerup', finishDrag, { signal });
    window.addEventListener('pointercancel', finishDrag, { signal });
  }

  root.addEventListener('keydown', (event) => {
    if (event.defaultPrevented || event.altKey || event.ctrlKey || event.metaKey || event.shiftKey) return;
    const target = event.target;
    if (target instanceof Element && target.closest('input, textarea, select, [contenteditable="true"]')) return;
    if (event.key === 'ArrowRight') {
      event.preventDefault();
      scrollToIndex(active + 1);
    } else if (event.key === 'ArrowLeft') {
      event.preventDefault();
      scrollToIndex(active - 1);
    }
  }, { signal });

  const ro = 'ResizeObserver' in window
    ? new ResizeObserver(() => {
      if (!vertical) renderAt(getProgress());
    })
    : null;
  if (ro) ro.observe(scroller);

  syncDetails(0);
  renderAt(0);

  return () => {
    if (rafId) cancelAnimationFrame(rafId);
    if (ro) ro.disconnect();
    controller.abort();
  };
}
