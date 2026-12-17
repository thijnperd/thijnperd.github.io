import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';
import { ScrollToPlugin } from 'gsap/ScrollToPlugin';

gsap.registerPlugin(ScrollTrigger, ScrollToPlugin);

// A short, deliberate wheel gesture commits to the next scene. Tiny trackpad
// movements return to the current stop. Native scroll stays in charge of input.
function snap(direction, value, count) {
  const index = value * count;
  const nearest = Math.round(index);
  if (Math.abs(index - nearest) < .055) return nearest / count;
  return (direction > 0 ? Math.ceil(index) : Math.floor(index)) / count;
}

function stops(count, busy) {
  return {
    snapTo:(value, trigger) => busy() ? value : snap(trigger.direction, value, count),
    inertia:false, delay:.075, duration:{min:.19, max:.48}, ease:'power2.inOut'
  };
}

export function mountScroll(stage, runway, carousel) {
  const media = gsap.matchMedia();
  const work = document.querySelector('#work');
  const top = document.querySelector('#top');
  let navigation;
  const busy = () => navigation?.isActive();
  const finish = () => { navigation = null; };
  function go(y, duration = .56) {
    navigation?.kill();
    navigation = gsap.to(window, {
      scrollTo:{y, autoKill:true, onAutoKill:finish},
      duration, ease:'power3.inOut', overwrite:'auto', onComplete:finish
    });
  }

  media.add('(prefers-reduced-motion: no-preference)', () => {
    const intro = ScrollTrigger.create({
      trigger:top, start:'top top', endTrigger:work, end:'top top',
      snap:stops(1, () => busy() || top.offsetHeight > innerHeight + 20)
    });
    return () => intro.kill();
  });

  media.add('(min-width: 1000px) and (min-height: 700px) and (prefers-reduced-motion: no-preference)', () => {
    const count = carousel.querySelectorAll('[data-carousel-tab]').length - 1;
    const controller = new AbortController();
    const { signal } = controller;
    const setProgress = detail => carousel.dispatchEvent(new CustomEvent('projectprogress', {detail}));
    runway.classList.add('is-pinned');
    const sync = self => {
      const index = self.progress * count;
      // Hold the frame for reading at either end of each transition.
      const edge = Math.floor(index);
      const t = gsap.utils.clamp(0, 1, (index - edge - .19) / .62);
      setProgress(edge + t*t*(3-2*t));
      stage.style.setProperty('--completion', (index+1)/(count+1));
    };
    const chapters = ScrollTrigger.create({
      trigger:runway, start:'top top', end:'bottom bottom',
      onUpdate:sync, onRefresh:sync, snap:stops(count, busy)
    });
    sync(chapters);
    // Let the browser handle reading, zoom, touch, keyboard and scrollbars.
    // Only advance a chapter when a vertical wheel gesture starts at a stop.
    let tailUntil = 0;
    let direction = 0;
    let accumulated = 0;
    let previous = 0;
    window.addEventListener('wheel', event => {
      if (event.defaultPrevented || event.ctrlKey || event.shiftKey || event.metaKey ||
          Math.abs(event.deltaX) >= Math.abs(event.deltaY) || !event.cancelable ||
          document.querySelector('dialog[open]') || top.classList.contains('is-zoomed') ||
          event.target.closest?.('input, textarea, select, [contenteditable=true]')) return;
      const now = performance.now();
      const sign = Math.sign(event.deltaY);
      if (now < tailUntil && sign === direction) {
        event.preventDefault();
        tailUntil = Math.max(tailUntil, now + 105);
        return;
      }
      if (busy() || scrollY > chapters.end + 4) return;
      const stride = (chapters.end - chapters.start) / count;
      const current = scrollY < chapters.start/2 ? -1 : Math.round((scrollY-chapters.start)/stride);
      const position = i => i < 0 ? 0 : chapters.start + stride*i;
      if (Math.abs(scrollY-position(current)) > 5 || current+sign < -1) return;
      if (now-previous > 140 || direction !== sign) accumulated = 0;
      direction = sign;
      previous = now;
      accumulated += Math.abs(event.deltaY) * (event.deltaMode === 0 ? 1 : 16);
      event.preventDefault();
      if (accumulated < 7) return;
      accumulated = 0;
      tailUntil = now+520;
      const next = current+sign;
      const destination = next > count
        ? document.querySelector('#experiments').getBoundingClientRect().top + scrollY - 32
        : position(next);
      go(destination, current === -1 || next === -1 ? .7 : .5);
    }, {signal,passive:false});
    carousel.addEventListener('projectrequest', e => {
      e.preventDefault();
      const snapTween = chapters.getTween(true);
      if (snapTween) snapTween.kill();
      go(chapters.start + (chapters.end-chapters.start) * e.detail / count);
    }, {signal});

    // Keep horizontal trackpads and touchscreens usable in the pinned layout.
    const scroller = carousel.querySelector('[data-carousel-scroller]');
    let lastWheel = 0, touchX, touchY;
    function step(direction) {
      const i = Math.round(chapters.progress * count) + direction;
      if (i >= 0 && i <= count) go(chapters.start+(chapters.end-chapters.start)*i/count);
    }
    scroller.addEventListener('wheel', e => {
      const dx = e.shiftKey ? e.deltaY : e.deltaX;
      if (!dx || (!e.shiftKey && Math.abs(dx) <= Math.abs(e.deltaY))) return;
      e.preventDefault();
      const now = performance.now();
      if (now - lastWheel > 220 && !busy()) step(Math.sign(dx));
      lastWheel = now;
    }, {passive:false, signal});
    scroller.addEventListener('touchstart', e => {
      touchX = e.touches[0].clientX;
      touchY = e.touches[0].clientY;
    }, {passive:true, signal});
    scroller.addEventListener('touchend', e => {
      const dx = touchX - e.changedTouches[0].clientX;
      if (Math.abs(dx) > Math.max(50, Math.abs(touchY-e.changedTouches[0].clientY))) step(Math.sign(dx));
    }, {signal});
    return () => {
      controller.abort();
      navigation?.kill();
      chapters.kill();
      runway.classList.remove('is-pinned');
      setProgress(null);
    };
  });

  return () => media.revert();
}
