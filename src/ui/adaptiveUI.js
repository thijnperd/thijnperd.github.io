import { t } from './i18n.js';

const LIGHT_STOPS = [
  { t: 0.24, ink: '#181d26', paper: '#e4e6ec', accent: '#9e3b58', muted: '#4a5366', selBg: '#a63f5d', selFg: '#fbf7f8', portraitHi: '#f0c8bd', portraitLo: '#3a4b66' },
  { t: 0.275, ink: '#181d26', paper: '#e4e6ec', accent: '#9e3b58', muted: '#4a5366', selBg: '#a63f5d', selFg: '#fbf7f8', portraitHi: '#f0c8bd', portraitLo: '#3a4b66' },
  { t: 0.36, ink: '#141c24', paper: '#e2e8ed', accent: '#235a8a', muted: '#425161', selBg: '#276496', selFg: '#f5f9fc', portraitHi: '#cde0ee', portraitLo: '#1f4160' },
  { t: 0.5, ink: '#111815', paper: '#e4e9e4', accent: '#0f6652', muted: '#3f5049', selBg: '#14725c', selFg: '#f4faf7', portraitHi: '#c8e6d8', portraitLo: '#113c33' },
  { t: 0.66, ink: '#1d1911', paper: '#e7e1cc', accent: '#7d4f10', muted: '#524734', selBg: '#8a5814', selFg: '#fcf8ef', portraitHi: '#ebd9b2', portraitLo: '#3e331c' },
  { t: 0.76, ink: '#24160b', paper: '#e8d4b4', accent: '#96350d', muted: '#5a402a', selBg: '#a33d12', selFg: '#fdf6ec', portraitHi: '#f2c494', portraitLo: '#4a2520' },
  { t: 0.8, ink: '#24160b', paper: '#e8d4b4', accent: '#96350d', muted: '#5a402a', selBg: '#a33d12', selFg: '#fdf6ec', portraitHi: '#f2c494', portraitLo: '#4a2520' },
];

const DARK_MORNING_STOPS = [
  { t: 0.0, ink: '#e8edf5', paper: '#090d14', accent: '#7eb2f5', muted: '#8f9db3', selBg: '#3968a8', selFg: '#f2f7ff', portraitHi: '#cfe2fa', portraitLo: '#101f33' },
  { t: 0.16, ink: '#eaeef6', paper: '#0e1320', accent: '#94a6f5', muted: '#95a0b8', selBg: '#46589e', selFg: '#f4f6ff', portraitHi: '#d8d8fa', portraitLo: '#182442' },
  { t: 0.24, ink: '#eceef6', paper: '#151928', accent: '#c098f2', muted: '#9ca4ba', selBg: '#634899', selFg: '#f8f4ff', portraitHi: '#e6ccf5', portraitLo: '#242345' },
];

const DARK_EVENING_STOPS = [
  { t: 0.8, ink: '#f0ece8', paper: '#161b29', accent: '#eb8d70', muted: '#a4a4b8', selBg: '#944a38', selFg: '#fff6f2', portraitHi: '#f5ccb8', portraitLo: '#262542' },
  { t: 0.89, ink: '#eaeef6', paper: '#0e131e', accent: '#8ca8f2', muted: '#95a0b8', selBg: '#415c9e', selFg: '#f4f7ff', portraitHi: '#d4dff8', portraitLo: '#162440' },
  { t: 0.96, ink: '#e8edf5', paper: '#090d14', accent: '#7eb2f5', muted: '#8f9db3', selBg: '#3968a8', selFg: '#f2f7ff', portraitHi: '#cfe2fa', portraitLo: '#101f33' },
  { t: 1.0, ink: '#e8edf5', paper: '#090d14', accent: '#7eb2f5', muted: '#8f9db3', selBg: '#3968a8', selFg: '#f2f7ff', portraitHi: '#cfe2fa', portraitLo: '#101f33' },
];

const STATUS_ICONS = {
  dawn: '<svg viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.35" stroke-linecap="round" stroke-linejoin="round"><path d="M1.8 11.8h12.4M4.4 11.8a3.6 3.6 0 0 1 7.2 0M8 2.6v2.8M6.2 4.4 8 2.6l1.8 1.8M3.3 7.2l1 1M12.7 7.2l-1 1"/></svg>',
  day: '<svg viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.35" stroke-linecap="round"><circle cx="8" cy="8" r="2.8"/><path d="M8 1.5v1.6M8 12.9v1.6M1.5 8h1.6M12.9 8h1.6M3.4 3.4l1.1 1.1M11.5 11.5l1.1 1.1M12.6 3.4l-1.1 1.1M4.5 11.5l-1.1 1.1"/></svg>',
  dusk: '<svg viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.35" stroke-linecap="round"><path d="M1.8 11.2h12.4M4.4 11.2a3.6 3.6 0 0 1 7.2 0M8 3.2v1.6M3.4 5.5l1.1 1.1M12.6 5.5l-1.1 1.1"/></svg>',
  night: '<svg viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.35" stroke-linecap="round" stroke-linejoin="round"><path d="M12.8 9.6A5.2 5.2 0 0 1 6.4 3.2a5.2 5.2 0 1 0 6.4 6.4Z"/><path d="M11.6 3v1.8M10.7 3.9h1.8"/></svg>',
};

const PHASE_KEYS = {
  dawn: { status: 'phase.dawn', hint: 'phase.hintDawn' },
  day: { status: 'phase.day', hint: 'phase.hintDay' },
  dusk: { status: 'phase.dusk', hint: 'phase.hintDusk' },
  night: { status: 'phase.night', hint: 'phase.hintNight' },
};

const FAVICON_BAYER_PATH = 'M0 0h2v2h-2zM4 0h2v2h-2zM8 0h24v2h-24zM2 2h2v2h-2zM6 2h2v2h-2zM10 2h2v2h-2zM14 2h2v2h-2zM18 2h2v2h-2zM22 2h6v2h-6zM30 2h2v2h-2zM0 4h2v2h-2zM4 4h2v2h-2zM8 4h2v2h-2zM12 4h6v2h-6zM20 4h12v2h-12zM6 6h2v2h-2zM10 6h2v2h-2zM14 6h2v2h-2zM18 6h2v2h-2zM22 6h2v2h-2zM26 6h2v2h-2zM30 6h2v2h-2zM0 8h2v2h-2zM4 8h2v2h-2zM8 8h2v2h-2zM12 8h2v2h-2zM16 8h16v2h-16zM2 10h2v2h-2zM6 10h2v2h-2zM10 10h2v2h-2zM14 10h2v2h-2zM18 10h2v2h-2zM22 10h2v2h-2zM26 10h2v2h-2zM30 10h2v2h-2zM0 12h2v2h-2zM4 12h2v2h-2zM8 12h2v2h-2zM12 12h2v2h-2zM16 12h2v2h-2zM20 12h6v2h-6zM28 12h4v2h-4zM6 14h2v2h-2zM14 14h2v2h-2zM18 14h2v2h-2zM22 14h2v2h-2zM26 14h2v2h-2zM30 14h2v2h-2zM0 16h2v2h-2zM4 16h2v2h-2zM8 16h2v2h-2zM12 16h2v2h-2zM16 16h6v2h-6zM24 16h8v2h-8zM10 18h2v2h-2zM14 18h2v2h-2zM18 18h2v2h-2zM22 18h2v2h-2zM26 18h2v2h-2zM30 18h2v2h-2zM0 20h2v2h-2zM4 20h2v2h-2zM8 20h2v2h-2zM12 20h2v2h-2zM16 20h2v2h-2zM20 20h2v2h-2zM24 20h2v2h-2zM28 20h4v2h-4zM14 22h2v2h-2zM22 22h2v2h-2zM26 22h2v2h-2zM30 22h2v2h-2zM0 24h2v2h-2zM4 24h2v2h-2zM8 24h2v2h-2zM12 24h2v2h-2zM16 24h2v2h-2zM20 24h2v2h-2zM24 24h6v2h-6zM10 26h2v2h-2zM18 26h2v2h-2zM22 26h2v2h-2zM26 26h2v2h-2zM30 26h2v2h-2zM4 28h2v2h-2zM8 28h2v2h-2zM12 28h2v2h-2zM16 28h2v2h-2zM20 28h2v2h-2zM24 28h2v2h-2zM28 28h2v2h-2zM22 30h2v2h-2zM26 30h2v2h-2zM30 30h2v2h-2z';

const FAVICON_PALETTES = {
  dawn: { bg: '#314057', dither: '#9e3b58', tk: '#f9ecee', rim: 'rgba(158,59,88,0.42)' },
  day: { bg: '#113c33', dither: '#167a62', tk: '#eaf6ef', rim: 'rgba(22,122,98,0.45)' },
  dusk: { bg: '#43211a', dither: '#9c3a12', tk: '#faf0e3', rim: 'rgba(156,58,18,0.45)' },
  night: { bg: '#0e1c30', dither: '#376098', tk: '#eaf2fd', rim: 'rgba(126,178,245,0.42)' },
};

function buildFaviconUri({ bg, dither, tk, rim }) {
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 32 32"><defs><clipPath id="c"><rect width="32" height="32" rx="6.5"/></clipPath></defs><g clip-path="url(#c)"><rect width="32" height="32" fill="${bg}"/><path d="${FAVICON_BAYER_PATH}" fill="${dither}"/><path d="M5 7H18.5L14.5 11H12.5V26H8.5V11H5ZM21.5 7H27L18 16L27 26H21.7L15.5 19.1V13Z" fill="${tk}"/></g><rect x="0.5" y="0.5" width="31" height="31" rx="6.25" fill="none" stroke="${rim}" stroke-width="1"/></svg>`;
  return `data:image/svg+xml,${encodeURIComponent(svg)}`;
}

const FAVICON_URIS = {
  dawn: buildFaviconUri(FAVICON_PALETTES.dawn),
  day: buildFaviconUri(FAVICON_PALETTES.day),
  dusk: buildFaviconUri(FAVICON_PALETTES.dusk),
  night: buildFaviconUri(FAVICON_PALETTES.night),
};

export function formatLocalClock(date = new Date()) {
  const hours = String(date.getHours()).padStart(2, '0');
  const minutes = String(date.getMinutes()).padStart(2, '0');
  return `${hours}:${minutes}`;
}

const TIME_STORAGE_KEY = 'thijnperd-time';
let liveTimeOfDay = null;

export function getLiveTimeOfDay() {
  return liveTimeOfDay;
}

export function getStoredTimeOfDay() {
  try {
    const raw = sessionStorage.getItem(TIME_STORAGE_KEY);
    if (raw === null) return null;
    const parsed = Number(raw);
    if (!Number.isFinite(parsed)) return null;
    return Math.min(Math.max(parsed, 0), 1);
  } catch {
    return null;
  }
}

export function storeTimeOfDay(value) {
  try {
    if (value === null) return sessionStorage.removeItem(TIME_STORAGE_KEY);
    const clamped = Math.min(Math.max(Number(value) || 0, 0), 1);
    sessionStorage.setItem(TIME_STORAGE_KEY, String(clamped));
  } catch {
    /* ignore blocked storage */
  }
}

export function getTimeOfDayFromClock(date = new Date()) {
  return (date.getHours() + date.getMinutes() / 60) / 24;
}

const smoothstep = (x) => x * x * (3 - 2 * x);

function hexToRgb(hex) {
  const value = parseInt(hex.replace('#', ''), 16);
  return { r: (value >> 16) & 255, g: (value >> 8) & 255, b: value & 255 };
}

function compileStops(stops) {
  return stops.map((stop) => ({
    t: stop.t,
    ink: hexToRgb(stop.ink),
    paper: hexToRgb(stop.paper),
    accent: hexToRgb(stop.accent),
    muted: hexToRgb(stop.muted),
    selBg: hexToRgb(stop.selBg),
    selFg: hexToRgb(stop.selFg),
    portraitHi: hexToRgb(stop.portraitHi),
    portraitLo: hexToRgb(stop.portraitLo),
  }));
}

const LIGHT_RGB = compileStops(LIGHT_STOPS);
const DARK_MORNING_RGB = compileStops(DARK_MORNING_STOPS);
const DARK_EVENING_RGB = compileStops(DARK_EVENING_STOPS);

// A continuous sky across the day/night boundary. Only text polarity changes
// at the contrast crossover. Interpolating black through gray to white would
// make the copy disappear midway through the transition.
const twilight = [
  [.70, '#e9ddc9'], [.75, '#edccaa'], [.781, '#daaa94'],
  [.81, '#b48a86'], [.837, '#856f80'], [.862, '#574b64'],
  [.892, '#302d46'], [.92, '#181b30'], [.96, '#090d14']
].map(([t, color]) => ({t, paper:hexToRgb(color)}));

function readable(color, luminance, dark) {
  const result = {...color};
  for (let i=0; i<10; i++) {
    const value = relativeLight(result);
    if ((Math.max(value,luminance)+.05)/(Math.min(value,luminance)+.05) >= 4.5) break;
    for (const channel of ['r','g','b']) {
      result[channel] = Math.round(result[channel]*.6 + (dark ? 102 : 0));
    }
  }
  return result;
}

function relativeLight({r,g,b}) {
  const linear = c => c <= 10 ? c/3294.6 : ((c/255+.055)/1.055)**2.4;
  return .2126*linear(r)+.7152*linear(g)+.0722*linear(b);
}

function samplePair(stops, key, t) {
  let index = 0;
  for (let i = 0; i < stops.length - 1; i += 1) {
    if (t >= stops[i].t) index = i;
  }
  const aStop = stops[index];
  const bStop = stops[Math.min(index + 1, stops.length - 1)];
  const span = Math.max(bStop.t - aStop.t, 0.0001);
  const local = smoothstep(Math.min(Math.max((t - aStop.t) / span, 0), 1));
  const a = aStop[key];
  const b = bStop[key];

  return {
    r: Math.round(a.r + (b.r - a.r) * local),
    g: Math.round(a.g + (b.g - a.g) * local),
    b: Math.round(a.b + (b.b - a.b) * local),
  };
}

function rgbCss({ r, g, b }) {
  return `rgb(${r}, ${g}, ${b})`;
}

function rgbaCss({ r, g, b }, alpha) {
  return `rgba(${r}, ${g}, ${b}, ${alpha})`;
}

export function createAdaptiveUI(initialTime = getTimeOfDayFromClock()) {
  const root = document.documentElement;
  const statusText = document.querySelector('[data-status-text]');
  const statusIcon = document.querySelector('[data-status-icon]');
  const skyClockNodes = document.querySelectorAll('[data-sky-clock]');
  const phaseLongNodes = document.querySelectorAll('[data-phase-long]');
  const phaseCycleBtn = document.querySelector('[data-phase-cycle]');
  const phaseSetButtons = document.querySelectorAll('[data-phase-set]');
  const heroHint = document.querySelector('[data-hero-hint]');
  const themeMeta = document.querySelector('meta[name="theme-color"]');
  const schemeMeta = document.querySelector('meta[name="color-scheme"]');
  const faviconLink = document.querySelector('link[rel="icon"]');

  const controller = new AbortController();
  const { signal } = controller;

  let activePhase = 'day';
  const storyClock = !!document.querySelector('[data-sky-clock]');
  let currentClock = formatLocalClock();
  let lastPhase = '';
  let lastScheme = '';
  let lastKey = '';
  let switchRaf = 0;

  function phaseStatusText(phase) {
    return t(PHASE_KEYS[phase]?.status || 'phase.day');
  }

  function syncClockNodes() {
    for (const node of skyClockNodes) node.textContent = currentClock;
    const label = phaseStatusText(activePhase);
    for (const node of phaseLongNodes) node.textContent = `${label} · ${currentClock}`;
  }

  function refreshClock() {
    if (storyClock) return;
    const next = formatLocalClock();
    if (next === currentClock) return;
    currentClock = next;
    syncClockNodes();
  }

  function syncPhaseCopy(phase) {
    const keys = PHASE_KEYS[phase] || PHASE_KEYS.day;
    const statusLabel = t(keys.status);
    if (statusText) statusText.textContent = statusLabel;
    if (phaseCycleBtn) {
      phaseCycleBtn.setAttribute('aria-label', `${t('phase.cycleAriaPrefix')} ${statusLabel}`);
    }
    if (heroHint) heroHint.textContent = t(keys.hint);
    syncClockNodes();
  }

  const clockTimer = window.setInterval(refreshClock, 1000);
  document.addEventListener('visibilitychange', () => {
    if (!document.hidden) refreshClock();
  }, { signal });
  window.addEventListener('thijnperd:langchange', () => {
    syncPhaseCopy(activePhase);
  }, { signal });

  function update(t) {
    const value = Math.min(Math.max(Number(t) || 0, 0), 1);
    liveTimeOfDay = value;
    const dusk = value >= .70;
    const paper = samplePair(dusk ? twilight : value < .24 ? DARK_MORNING_RGB : LIGHT_RGB, 'paper', value);
    const luminance = relativeLight(paper);
    const scheme = value >= .24 && luminance >= .179 ? 'day' : 'night';
    const stops = scheme === 'day'
      ? LIGHT_RGB
      : value < 0.24
        ? DARK_MORNING_RGB
        : DARK_EVENING_RGB;

    const foreground = key => {
      const color = samplePair(stops,key,value);
      return dusk ? readable(color,luminance,scheme === 'night') : color;
    };
    const ink = foreground('ink');
    const accent = foreground('accent');
    const muted = foreground('muted');
    const selBg = samplePair(stops, 'selBg', value);
    const selFg = samplePair(stops, 'selFg', value);
    const portraitHi = samplePair(stops, 'portraitHi', value);
    const portraitLo = samplePair(stops, 'portraitLo', value);

    const phase = (value < 0.21 || value >= 0.855)
      ? 'night'
      : value < 0.36
        ? 'dawn'
        : value < 0.70
          ? 'day'
          : 'dusk';
    const nightLinear = value < 0.5
      ? Math.max(0, 1 - value / 0.34)
      : Math.max(0, (value - 0.66) / 0.34);
    const nightScalar = smoothstep(Math.min(nightLinear, 1));
    const key = [
      ink.r, ink.g, ink.b,
      paper.r, paper.g, paper.b,
      accent.r, accent.g, accent.b,
      muted.r, muted.g, muted.b,
      selBg.r, selBg.g, selBg.b,
      selFg.r, selFg.g, selFg.b,
      portraitHi.r, portraitHi.g, portraitHi.b,
      portraitLo.r, portraitLo.g, portraitLo.b,
      phase,
      scheme,
    ].join(',');

    // The clock still advances when consecutive minutes share a palette.
    if (storyClock) {
      const minutes = Math.round(value * 1440);
      const next = String(Math.floor(minutes / 60)).padStart(2,'0') + ':' + String(minutes % 60).padStart(2,'0');
      if (currentClock !== next) {
        currentClock = next;
        syncClockNodes();
      }
    }
    if (key === lastKey) return;
    lastKey = key;

    const schemeChanged = lastScheme !== '' && scheme !== lastScheme;
    if (schemeChanged) {
      if (switchRaf) cancelAnimationFrame(switchRaf);
      root.classList.add('scheme-switching');
    }
    lastScheme = scheme;

    root.style.setProperty('--ink', rgbCss(ink));
    root.style.setProperty('--ink-rgb', `${ink.r}, ${ink.g}, ${ink.b}`);
    root.style.setProperty('--paper', rgbCss(paper));
    root.style.setProperty('--paper-rgb', `${paper.r}, ${paper.g}, ${paper.b}`);
    root.style.setProperty('--accent', rgbCss(accent));
    root.style.setProperty('--accent-rgb', `${accent.r}, ${accent.g}, ${accent.b}`);
    root.style.setProperty('--muted', rgbCss(muted));
    root.style.setProperty('--selection-bg', rgbCss(selBg));
    root.style.setProperty('--selection-fg', rgbCss(selFg));
    root.style.setProperty('--portrait-hi', rgbCss(portraitHi));
    root.style.setProperty('--portrait-lo', rgbCss(portraitLo));
    root.style.setProperty('--line', rgbaCss(ink, 0.16));
    root.style.setProperty('--line-strong', rgbaCss(ink, 0.34));
    root.style.setProperty('--surface', rgbaCss(ink, 0.045));
    root.style.setProperty('--night', nightScalar.toFixed(3));
    root.dataset.scheme = scheme;

    if (schemeMeta) schemeMeta.setAttribute('content', scheme === 'night' ? 'dark' : 'light');

    if (phase !== lastPhase) {
      lastPhase = phase;
      activePhase = phase;
      root.dataset.phase = phase;

      if (statusIcon) statusIcon.innerHTML = STATUS_ICONS[phase] || STATUS_ICONS.day;
      syncPhaseCopy(phase);
      for (const btn of phaseSetButtons) {
        btn.setAttribute('aria-pressed', String(btn.dataset.phaseSet === phase));
      }
      if (faviconLink) faviconLink.setAttribute('href', FAVICON_URIS[phase] || FAVICON_URIS.day);
    }

    if (schemeChanged) {
      void root.offsetHeight;
      switchRaf = requestAnimationFrame(() => {
        switchRaf = 0;
        root.classList.remove('scheme-switching');
      });
    }

    if (themeMeta) themeMeta.setAttribute('content', rgbCss(paper));
    window.dispatchEvent(new CustomEvent('thijnperd:themechange', {
      detail: { t: value, phase, scheme },
    }));
  }

  syncClockNodes();
  update(initialTime);

  return {
    update,
    destroy() {
      window.clearInterval(clockTimer);
      controller.abort();
      if (switchRaf) cancelAnimationFrame(switchRaf);
    },
  };
}
