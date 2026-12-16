// Fellowship-inspired vertical depth-stacked Selected Work carousel.
// Receding cards scale down behind the active front card and become progressively
// darker and more heavily Bayer-dithered the further back they sit (|offset| = 1, 2).

export function initWorkCarousel() {
  const root = document.querySelector('[data-work-carousel]');
  if (!root) return () => {};

  const slides = [...root.querySelectorAll('[data-carousel-slide]')];
  const panels = [...root.querySelectorAll('[data-carousel-panel]')];
  const tabs = [...root.querySelectorAll('[data-carousel-tab]')];
  const stage = root.querySelector('[data-carousel-stage]');
  const prevBtn = root.querySelector('[data-carousel-prev]');
  const nextBtn = root.querySelector('[data-carousel-next]');
  const counterEl = root.querySelector('[data-carousel-count]');

  const count = slides.length;
  if (count === 0) return () => {};

  let active = 0;
  let drag = null;
  let suppressClickUntil = 0;

  const controller = new AbortController();
  const { signal } = controller;

  const wrap = (idx) => ((idx % count) + count) % count;

  const signedOffset = (idx, center) => {
    let diff = idx - center;
    const half = Math.floor(count / 2);
    if (diff > half) diff -= count;
    if (diff < -half) diff += count;
    return diff;
  };

  const render = (dragPx = 0) => {
    const dragFrac = stage ? Math.max(-0.45, Math.min(0.45, dragPx / Math.max(stage.clientHeight * 0.42, 160))) : 0;

    for (let i = 0; i < count; i += 1) {
      const slide = slides[i];
      const rel = signedOffset(i, active);
      const absRel = Math.abs(rel);
      const isCurrent = rel === 0;

      slide.dataset.depth = String(rel);
      slide.dataset.absDepth = String(Math.min(absRel, 2));
      slide.classList.toggle('is-active', isCurrent);
      slide.setAttribute('aria-hidden', String(!isCurrent && absRel > 2));

      // Subtle tactile drag follow before snapping to prev/next on release.
      if (dragFrac !== 0) {
        slide.style.setProperty('--drag-y', `${(dragFrac * 54).toFixed(1)}px`);
      } else {
        slide.style.removeProperty('--drag-y');
      }
    }

    for (let i = 0; i < panels.length; i += 1) {
      const isCurrent = i === active;
      panels[i].classList.toggle('is-active', isCurrent);
      panels[i].hidden = !isCurrent;
    }

    for (let i = 0; i < tabs.length; i += 1) {
      const isCurrent = i === active;
      tabs[i].setAttribute('aria-pressed', String(isCurrent));
      tabs[i].classList.toggle('is-active', isCurrent);
    }

    if (counterEl) {
      counterEl.textContent = `${String(active + 1).padStart(2, '0')} / ${String(count).padStart(2, '0')}`;
    }
  };

  const goTo = (nextIdx) => {
    active = wrap(nextIdx);
    render(0);
  };

  const step = (delta) => goTo(active + delta);

  if (prevBtn) {
    prevBtn.addEventListener('click', () => step(-1), { signal });
  }
  if (nextBtn) {
    nextBtn.addEventListener('click', () => step(1), { signal });
  }

  tabs.forEach((tab, idx) => {
    tab.addEventListener('click', () => goTo(idx), { signal });
  });

  slides.forEach((slide, idx) => {
    slide.addEventListener('click', (event) => {
      if (performance.now() < suppressClickUntil) {
        event.preventDefault();
        return;
      }
      if (idx !== active) {
        event.preventDefault();
        goTo(idx);
      }
    }, { signal });
  });

  // Vertical drag / swipe support on the stacked stage.
  if (stage) {
    stage.addEventListener('pointerdown', (event) => {
      if (event.button !== 0) return;
      drag = {
        id: event.pointerId,
        startY: event.clientY,
        dy: 0,
        moved: false,
      };
      stage.classList.add('is-dragging');
    }, { signal });

    window.addEventListener('pointermove', (event) => {
      if (!drag || event.pointerId !== drag.id) return;
      drag.dy = event.clientY - drag.startY;
      if (Math.abs(drag.dy) > 10) drag.moved = true;
      if (drag.moved) render(drag.dy);
    }, { passive: true, signal });

    const finishDrag = (event) => {
      if (!drag || event.pointerId !== drag.id) return;
      const { dy, moved } = drag;
      drag = null;
      stage.classList.remove('is-dragging');
      if (moved) {
        suppressClickUntil = performance.now() + 180;
        if (dy < -42) step(1);
        else if (dy > 42) step(-1);
        else render(0);
      }
    };

    window.addEventListener('pointerup', finishDrag, { signal });
    window.addEventListener('pointercancel', finishDrag, { signal });
  }

  root.addEventListener('keydown', (event) => {
    if (event.key === 'ArrowDown' || event.key === 'ArrowRight') {
      event.preventDefault();
      step(1);
    } else if (event.key === 'ArrowUp' || event.key === 'ArrowLeft') {
      event.preventDefault();
      step(-1);
    }
  }, { signal });

  render(0);

  return () => {
    controller.abort();
  };
}
