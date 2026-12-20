const clamp = (n, min = 0, max = 1) => Math.min(max, Math.max(min, n));

// Stops are the pier, chart and five berths. A translated story can take
// more than one screen, so interpolate between its measured boundaries.
export function positionAt(y, stops) {
  for (let i = 1; i < stops.length; i++) {
    if (y < stops[i]) {
      return i - 1 + clamp((y - stops[i - 1]) / Math.max(1, stops[i] - stops[i - 1]));
    }
  }
  return stops.length - 1;
}

// Smooth wheel notches without adding momentum to the document. At speed
// the camera stays within a fifth of a chapter, even after an anchor jump.
export function follow(position, target, seconds) {
  const delta = clamp(target - position, -.2, .2);
  if (Math.abs(delta) < .0005) return target;
  return target - delta * Math.exp(-19 * seconds);
}

export function bindVoyage(hero, passage, signal) {
  const chart = passage.querySelector('.sea-chart');
  const islands = [...passage.querySelectorAll('.island')];
  const sections = [passage, chart, ...islands];
  const needsChartShift = !CSS.supports('animation-range: exit-crossing -50% exit-crossing 50%');
  let stops, target, position;
  let dirty = true;

  function onScroll() {
    const next = positionAt(window.scrollY, stops);
    if (target !== next) dirty = true;
    target = next;
  }

  function measure() {
    const y = window.scrollY;
    stops = sections.map(el => el.getBoundingClientRect().top + y);
    onScroll();
    position = target;
    dirty = true;
  }

  // Called before the scene's frame limiter. The camera, chapter copy and
  // projected chart labels must all correspond to the same rendered frame.
  hero.updateVoyage = seconds => {
    if (!dirty) return false;
    position = hero.reducedMotion ? target : follow(position, target, seconds);
    dirty = position !== target;
    const progress = hero.reducedMotion ? Math.round(position) : position;
    hero.storyZoom = clamp(progress);
    hero.route = Math.max(0, progress - 1);
    const chartVisibility = clamp(1 - Math.abs(position - 1) / .32);
    passage.style.setProperty('--sail', hero.storyZoom);
    passage.style.setProperty('--chart', chartVisibility);
    passage.style.setProperty('--arrival', clamp((position - 1.12) * 2));
    if (!hero.reducedMotion) {
      // Older browsers still need the map links aligned with their 3D islands.
      if (needsChartShift) {
        const limit = (stops[2] - stops[1]) * .32;
        chart.style.setProperty('--shift', clamp(window.scrollY - stops[1], -limit, limit) + 'px');
      }
      islands.forEach((island, i) => {
        const offset = position - i - 2;
        const distance = Math.abs(offset);
        island.style.setProperty('--read', clamp((.46 - distance) * 4));
        island.classList.toggle('in-transit', distance > .4);
      });
    }
    passage.classList.toggle('at-sea', hero.storyZoom > .33);
    passage.classList.toggle('on-chart', chartVisibility > .05);
    if (hero.storyZoom > .1 && hero.zoom.part) hero.exitZoom();
    return true;
  };

  measure();
  hero.updateVoyage(0);
  const observer = new ResizeObserver(measure);
  sections.forEach(section => observer.observe(section));
  window.addEventListener('scroll', onScroll, { passive: true, signal });
  signal.addEventListener('abort', () => observer.disconnect(), { once: true });
}
