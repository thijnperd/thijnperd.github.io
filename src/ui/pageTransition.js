import gsap from 'gsap';
import { teardownCurrentPage, mountHomePage, mountSubPage } from '../pageLifecycle.js';

// Standard ordered 8x8 Bayer threshold matrix normalized to (0, 1).
const BAYER8 = (() => {
  const m2 = [0, 2, 3, 1];
  const bayer = (n, x, y) => {
    if (n === 2) return m2[(y & 1) * 2 + (x & 1)];
    const h = n >> 1;
    return 4 * bayer(h, x % h, y % h) + m2[((y / h) | 0) * 2 + ((x / h) | 0)];
  };
  const table = new Float32Array(64);
  for (let y = 0; y < 8; y += 1) {
    for (let x = 0; x < 8; x += 1) {
      table[y * 8 + x] = (bayer(8, x, y) + 0.5) / 64;
    }
  }
  return table;
})();

const IS_LITTLE_ENDIAN = new Uint8Array(new Uint32Array([0x11223344]).buffer)[0] === 0x44;

function packRgba(r, g, b, a = 255) {
  if (IS_LITTLE_ENDIAN) {
    return ((a & 255) << 24) | ((b & 255) << 16) | ((g & 255) << 8) | (r & 255);
  }
  return ((r & 255) << 24) | ((g & 255) << 16) | ((b & 255) << 8) | (a & 255);
}

function parseCssColor(raw, fallback) {
  const str = (raw || '').trim();
  const rgbMatch = str.match(/^rgba?\(\s*(\d+(?:\.\d+)?)\s*[,\s]\s*(\d+(?:\.\d+)?)\s*[,\s]\s*(\d+(?:\.\d+)?)/i);
  if (rgbMatch) {
    return [
      Math.round(Number(rgbMatch[1])),
      Math.round(Number(rgbMatch[2])),
      Math.round(Number(rgbMatch[3])),
    ];
  }
  const hexMatch = str.match(/^#([0-9a-f]{3}|[0-9a-f]{6})$/i);
  if (hexMatch) {
    let hex = hexMatch[1];
    if (hex.length === 3) hex = hex[0] + hex[0] + hex[1] + hex[1] + hex[2] + hex[2];
    const n = parseInt(hex, 16);
    return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
  }
  return fallback;
}

function mixRgb(a, b, t) {
  return [
    Math.round(a[0] + (b[0] - a[0]) * t),
    Math.round(a[1] + (b[1] - a[1]) * t),
    Math.round(a[2] + (b[2] - a[2]) * t),
  ];
}

function readPalette() {
  const styles = getComputedStyle(document.documentElement);
  const isNight = document.documentElement.dataset.scheme === 'night';
  const paper = parseCssColor(styles.getPropertyValue('--paper'), isNight ? [10, 13, 16] : [228, 230, 225]);
  const ink = parseCssColor(styles.getPropertyValue('--ink'), isNight ? [233, 234, 228] : [18, 22, 20]);
  const accent = parseCssColor(styles.getPropertyValue('--accent'), isNight ? [240, 116, 67] : [169, 55, 36]);
  const mid = mixRgb(paper, ink, isNight ? 0.2 : 0.17);
  const accentSoft = mixRgb(paper, accent, 0.68);
  return {
    paper32: packRgba(paper[0], paper[1], paper[2], 255),
    mid32: packRgba(mid[0], mid[1], mid[2], 255),
    ink32: packRgba(ink[0], ink[1], ink[2], 255),
    accent32: packRgba(accent[0], accent[1], accent[2], 255),
    accentSoft32: packRgba(accentSoft[0], accentSoft[1], accentSoft[2], 255),
  };
}

function prefersReducedMotion() {
  return window.matchMedia?.('(prefers-reduced-motion: reduce)').matches === true;
}

function nextFrames(count = 1) {
  return new Promise((resolve) => {
    const step = (remaining) => {
      if (remaining <= 0) resolve();
      else requestAnimationFrame(() => step(remaining - 1));
    };
    step(count);
  });
}

// Persistent dither veil runtime shared across all pages.
let initialized = false;
let canvas = null;
let ctx = null;
let cols = 0;
let rows = 0;
let imgData = null;
let buf32 = null;
let field = null;
let activeTimeline = null;
let isSwapping = false;
let currentPathname = window.location.pathname;
let currentSearch = window.location.search;

function ensureCanvas() {
  if (canvas && canvas.isConnected) return canvas;
  canvas = document.createElement('canvas');
  canvas.className = 'page-dither-veil';
  canvas.setAttribute('aria-hidden', 'true');
  document.documentElement.appendChild(canvas);
  ctx = canvas.getContext('2d', { alpha: true });
  return canvas;
}

function prepareSurface(ox = 0.5, oy = 0.5) {
  ensureCanvas();
  const vw = Math.max(window.innerWidth, 1);
  const vh = Math.max(window.innerHeight, 1);
  // Crisp 5–6 CSS px Bayer blocks keep the ordered halftone matrix legible and tactile.
  const cell = vw >= 1440 ? 6 : 5;
  cols = Math.max(64, Math.ceil(vw / cell));
  rows = Math.max(44, Math.ceil(vh / cell));

  if (canvas.width !== cols || canvas.height !== rows || !imgData) {
    canvas.width = cols;
    canvas.height = rows;
    imgData = ctx.createImageData(cols, rows);
    buf32 = new Uint32Array(imgData.data.buffer);
  }

  field = new Float32Array(cols * rows);
  const aspect = vw / vh;
  const cx = Math.min(Math.max(ox, 0), 1);
  const cy = Math.min(Math.max(oy, 0), 1);

  let minV = Infinity;
  let maxV = -Infinity;
  for (let y = 0; y < rows; y += 1) {
    const v = y / Math.max(rows - 1, 1);
    const dy = v - cy;
    const rowOff = y * cols;
    for (let x = 0; x < cols; x += 1) {
      const u = x / Math.max(cols - 1, 1);
      const dx = (u - cx) * aspect;
      const radial = Math.hypot(dx, dy);
      const sweep = u * 0.34 + v * 0.24;
      const ripple = Math.sin(u * 9.5 + v * 6.0) * Math.cos(u * 5.5 - v * 8.5) * 0.05;
      const val = radial * 0.72 + sweep + ripple;
      field[rowOff + x] = val;
      if (val < minV) minV = val;
      if (val > maxV) maxV = val;
    }
  }

  const invSpan = 1 / Math.max(maxV - minV, 0.0001);
  for (let i = 0; i < field.length; i += 1) {
    field[i] = (field[i] - minV) * invSpan;
  }
}

function clearBuffer() {
  if (!buf32 || !ctx) return;
  buf32.fill(0);
  ctx.putImageData(imgData, 0, 0);
}

function fillSolid(palette) {
  if (!buf32 || !ctx) return;
  buf32.fill(palette.paper32);
  ctx.putImageData(imgData, 0, 0);
}

/**
 * Render one frame of the ordered 8x8 Bayer halftone wipe.
 * mode === 'cover': transparent -> Bayer halftone wave -> solid paper.
 * mode === 'reveal': solid paper -> Bayer halftone wave -> transparent.
 */
function renderDitherFrame(head, spread, edgeGlow, palette, mode) {
  if (!buf32 || !field || !ctx) return;

  const invSpread = 1 / Math.max(spread, 0.0001);
  const { paper32, mid32, ink32, accent32, accentSoft32 } = palette;
  const accentBand = 0.085 * edgeGlow;
  const inkBand = 0.175 * edgeGlow;
  const isReveal = mode === 'reveal';

  for (let y = 0; y < rows; y += 1) {
    const by = (y & 7) * 8;
    const rowOff = y * cols;
    for (let x = 0; x < cols; x += 1) {
      const idx = rowOff + x;
      const wave = (head - field[idx]) * invSpread;
      const cov = isReveal ? 1 - wave : wave;

      if (cov <= 0) {
        buf32[idx] = 0;
        continue;
      }
      if (cov >= 1) {
        buf32[idx] = paper32;
        continue;
      }

      const threshold = BAYER8[by + (x & 7)];
      if (cov > threshold) {
        const delta = cov - threshold;
        if (delta < accentBand) {
          buf32[idx] = ((x + y) & 1) === 0 ? accent32 : accentSoft32;
        } else if (delta < inkBand) {
          buf32[idx] = ((x ^ y) & 3) === 0 ? ink32 : mid32;
        } else if (cov < 0.72 && ((x + y) & 1) === 0 && delta < 0.28) {
          buf32[idx] = mid32;
        } else {
          buf32[idx] = paper32;
        }
      } else {
        buf32[idx] = 0;
      }
    }
  }

  ctx.putImageData(imgData, 0, 0);
}

function syncHeadMetadata(incomingDoc) {
  document.title = incomingDoc.title || document.title;

  const nextDesc = incomingDoc.querySelector('meta[name="description"]')?.getAttribute('content');
  const curDesc = document.querySelector('meta[name="description"]');
  if (curDesc && nextDesc) curDesc.setAttribute('content', nextDesc);

  const nextCanonical = incomingDoc.querySelector('link[rel="canonical"]')?.getAttribute('href');
  const curCanonical = document.querySelector('link[rel="canonical"]');
  if (curCanonical && nextCanonical) curCanonical.setAttribute('href', nextCanonical);

  // Keep hreflang alternates accurate so the language switch navigates cleanly.
  document.head.querySelectorAll('link[rel="alternate"][hreflang]').forEach((node) => node.remove());
  for (const alt of incomingDoc.head.querySelectorAll('link[rel="alternate"][hreflang]')) {
    document.head.appendChild(document.importNode(alt, true));
  }
}

function swapDocumentBody(incomingDoc, targetUrl, pushHistory) {
  const nextHtml = incomingDoc.documentElement;
  const nextBody = incomingDoc.body;

  // Strip executable script tags and initial-boot skeleton before transplanting markup.
  const fragment = document.createDocumentFragment();
  for (const child of [...nextBody.childNodes]) {
    if (child.nodeName === 'SCRIPT') continue;
    if (child.nodeType === 1 && child.classList?.contains('page-skeleton')) continue;
    fragment.appendChild(document.importNode(child, true));
  }

  // Tear down outgoing page timers, WebGL hero, sliders, and listeners cleanly.
  teardownCurrentPage();

  if (nextHtml?.lang) document.documentElement.lang = nextHtml.lang;
  syncHeadMetadata(incomingDoc);

  document.body.className = nextBody.className;
  for (const attr of [...document.body.attributes]) {
    if (attr.name.startsWith('data-')) document.body.removeAttribute(attr.name);
  }
  for (const attr of [...nextBody.attributes]) {
    if (attr.name.startsWith('data-')) document.body.setAttribute(attr.name, attr.value);
  }

  document.body.replaceChildren(fragment);

  if (pushHistory) {
    const nextUrl = targetUrl.pathname + targetUrl.search + targetUrl.hash;
    history.pushState(null, '', nextUrl);
  }
  currentPathname = targetUrl.pathname;
  currentSearch = targetUrl.search;

  // Jump scroll instantaneously while covered by the solid dither veil so smooth
  // scrolling never glides visibly after the reveal finishes.
  const prevBehavior = document.documentElement.style.scrollBehavior;
  document.documentElement.style.scrollBehavior = 'auto';
  if (targetUrl.hash) {
    const targetEl = document.getElementById(targetUrl.hash.slice(1));
    if (targetEl) targetEl.scrollIntoView({ behavior: 'auto', block: 'start' });
    else window.scrollTo(0, 0);
  } else {
    window.scrollTo(0, 0);
  }
  document.documentElement.style.scrollBehavior = prevBehavior;
}

async function fetchDocument(urlHref) {
  const response = await fetch(urlHref, {
    credentials: 'same-origin',
    headers: { Accept: 'text/html' },
  });
  if (!response.ok) throw new Error(`HTTP ${response.status}`);
  const html = await response.text();
  const doc = new DOMParser().parseFromString(html, 'text/html');
  if (!doc.body || !doc.getElementById('main')) {
    throw new Error('Unexpected HTML document');
  }
  return doc;
}

function playCoverTimeline(palette) {
  return new Promise((resolve) => {
    const spread = 0.56;
    const state = { head: 0, edge: 0 };

    if (activeTimeline) activeTimeline.kill();
    const tl = gsap.timeline({
      onComplete: () => {
        fillSolid(palette);
        activeTimeline = null;
        resolve();
      },
    });

    tl.to(state, {
      head: 1 + spread + 0.02,
      duration: 0.72,
      ease: 'sine.inOut',
      onUpdate: () => renderDitherFrame(state.head, spread, state.edge, palette, 'cover'),
    }, 0);

    tl.to(state, {
      edge: 1,
      duration: 0.22,
      ease: 'sine.out',
    }, 0);

    tl.to(state, {
      edge: 0,
      duration: 0.2,
      ease: 'sine.in',
    }, 0.5);

    activeTimeline = tl;
  });
}

function playRevealTimeline(palette) {
  return new Promise((resolve) => {
    const spread = 0.58;
    const state = { head: 0, edge: 1 };

    if (activeTimeline) activeTimeline.kill();
    const tl = gsap.timeline({
      onComplete: () => {
        clearBuffer();
        activeTimeline = null;
        resolve();
      },
    });

    tl.to(state, {
      head: 1 + spread + 0.02,
      duration: 0.78,
      ease: 'sine.inOut',
      onUpdate: () => renderDitherFrame(state.head, spread, state.edge, palette, 'reveal'),
    }, 0);

    tl.to(state, {
      edge: 0.12,
      duration: 0.66,
      ease: 'sine.out',
    }, 0.1);

    activeTimeline = tl;
  });
}

/**
 * Perform a smooth, jitter-free GSAP 8x8 Bayer dither page swap to `targetUrl`.
 */
export async function navigateWithDither(
  targetUrl,
  { originX, originY, pushHistory = true } = {},
) {
  if (!targetUrl || isSwapping) return;

  let resolved;
  try {
    resolved = new URL(targetUrl, window.location.href);
  } catch {
    window.location.assign(targetUrl);
    return;
  }

  if (resolved.origin !== window.location.origin) {
    window.location.assign(resolved.href);
    return;
  }

  if (prefersReducedMotion()) {
    window.location.assign(resolved.href);
    return;
  }

  isSwapping = true;

  const vw = Math.max(window.innerWidth, 1);
  const vh = Math.max(window.innerHeight, 1);
  const ox = Number.isFinite(originX) ? Math.min(Math.max(originX / vw, 0.05), 0.95) : 0.5;
  const oy = Number.isFinite(originY) ? Math.min(Math.max(originY / vh, 0.05), 0.95) : 0.5;

  // Fetch the incoming document in parallel while the dither cover sweeps out.
  const docPromise = fetchDocument(resolved.href);
  docPromise.catch(() => {});

  // Prepare a 100% transparent canvas buffer BEFORE making the veil visible
  // so frame 0 has zero flash or compositing jitter.
  prepareSurface(ox, oy);
  clearBuffer();
  const palette = readPalette();
  canvas.classList.add('is-active', 'is-blocking');

  // Wait one frame so the transparent veil is composited cleanly, then start cover.
  await nextFrames(1);
  await playCoverTimeline(palette);

  let incomingDoc;
  try {
    incomingDoc = await docPromise;
  } catch {
    // Fallback to standard browser navigation if fetch fails.
    isSwapping = false;
    window.location.assign(resolved.href);
    return;
  }

  // Swap DOM and boot the incoming page completely hidden behind solid paper.
  swapDocumentBody(incomingDoc, resolved, pushHistory);

  const isHome = document.body?.dataset?.i18nPage === 'home';
  if (isHome) {
    await mountHomePage({ isSwap: true });
  } else {
    mountSubPage();
    if (document.querySelector('[data-notfound-canvas]')) {
      import('../notfound.js').catch(() => {});
    }
  }

  // Let layout, fonts, and first paint finish cleanly behind the solid veil.
  await nextFrames(2);

  // Release pointer blocking early once reveal starts, and sweep the Bayer dither away.
  const nextPalette = readPalette();
  fillSolid(nextPalette);
  canvas.classList.remove('is-blocking');
  await playRevealTimeline(nextPalette);

  // Keep the 100% transparent frame on screen for 1 rAF before hiding visibility
  // so there is zero trailing compositing pop.
  await nextFrames(1);
  canvas.classList.remove('is-active');
  isSwapping = false;

  // Catch up if the user hit Back/Forward again while the swap was in flight.
  if (
    window.location.pathname !== currentPathname ||
    window.location.search !== currentSearch
  ) {
    navigateWithDither(window.location.href, { pushHistory: false });
  }
}

function shouldInterceptLinkClick(event) {
  if (event.defaultPrevented) return null;
  if (event.button !== 0) return null;
  if (event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return null;

  const anchor = event.target?.closest?.('a[href]');
  if (!anchor) return null;
  if (anchor.hasAttribute('download')) return null;

  const target = (anchor.getAttribute('target') || '').trim().toLowerCase();
  if (target && target !== '_self') return null;

  const rawHref = anchor.getAttribute('href');
  if (!rawHref || rawHref.startsWith('#') || rawHref.startsWith('mailto:') || rawHref.startsWith('tel:')) {
    return null;
  }

  let url;
  try {
    url = new URL(anchor.href, window.location.href);
  } catch {
    return null;
  }

  if (url.origin !== window.location.origin) return null;
  if (/\.(xml|pdf|zip|png|jpe?g|webp|svg)$/i.test(url.pathname)) return null;
  // Same-document hash jump (e.g. `/#work` when already on `/`).
  if (url.pathname === window.location.pathname && url.search === window.location.search) {
    return null;
  }

  return url.href;
}

export function initPageTransition() {
  if (initialized) return;
  initialized = true;

  // Pre-mount the hidden veil canvas so clicks never mutate DOM structure mid-frame.
  ensureCanvas();

  document.addEventListener('click', (event) => {
    const dest = shouldInterceptLinkClick(event);
    if (!dest) return;
    event.preventDefault();
    navigateWithDither(dest, { originX: event.clientX, originY: event.clientY });
  });

  window.addEventListener('popstate', () => {
    if (
      window.location.pathname === currentPathname &&
      window.location.search === currentSearch
    ) {
      return;
    }
    navigateWithDither(window.location.href, { pushHistory: false });
  });

  window.addEventListener('pageshow', (event) => {
    if (!event.persisted) return;
    isSwapping = false;
    if (activeTimeline) {
      activeTimeline.kill();
      activeTimeline = null;
    }
    if (canvas) {
      clearBuffer();
      canvas.classList.remove('is-active', 'is-blocking');
    }
  });
}
