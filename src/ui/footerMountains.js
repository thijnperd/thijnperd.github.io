// Full-bleed color-adapting 8×8 Bayer dithered mountain range built from /footer-mountains.png.
// Splits the photo's atmospheric depth bands into a distant misty back layer and a
// closer foreground ridge layer so the oversized Pierre wordmark sits BETWEEN the mountains.
// Zero animation loop + IntersectionObserver gating so hero scrubbing stays 60fps.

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
  const rgb = str.match(/^rgba?\(\s*(\d+(?:\.\d+)?)\s*[,\s]\s*(\d+(?:\.\d+)?)\s*[,\s]\s*(\d+(?:\.\d+)?)/i);
  if (rgb) return [Math.round(Number(rgb[1])), Math.round(Number(rgb[2])), Math.round(Number(rgb[3]))];
  const hex = str.match(/^#([0-9a-f]{3}|[0-9a-f]{6})$/i);
  if (hex) {
    let h = hex[1];
    if (h.length === 3) h = h[0] + h[0] + h[1] + h[1] + h[2] + h[2];
    const n = parseInt(h, 16);
    return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
  }
  return fallback;
}

function mixRgb(a, b, t) {
  const u = Math.min(Math.max(t, 0), 1);
  return [
    Math.round(a[0] + (b[0] - a[0]) * u),
    Math.round(a[1] + (b[1] - a[1]) * u),
    Math.round(a[2] + (b[2] - a[2]) * u),
  ];
}

// Live time-of-day adapting 5-tone mountain palette:
// index 0 = deepest foreground ridge, index 4 = softest distant misty peak.
function readThemeRamp() {
  const styles = getComputedStyle(document.documentElement);
  const isNight = document.documentElement.dataset.scheme === 'night';
  const paper = parseCssColor(styles.getPropertyValue('--paper'), isNight ? [9, 13, 20] : [228, 233, 228]);
  const ink = parseCssColor(styles.getPropertyValue('--ink'), isNight ? [232, 237, 245] : [17, 24, 21]);
  const accent = parseCssColor(styles.getPropertyValue('--accent'), isNight ? [126, 178, 245] : [15, 102, 82]);
  const hi = parseCssColor(styles.getPropertyValue('--portrait-hi'), isNight ? [207, 226, 250] : [200, 230, 216]);
  const lo = parseCssColor(styles.getPropertyValue('--portrait-lo'), isNight ? [16, 31, 51] : [17, 60, 51]);

  if (isNight) {
    // Night: deep midnight foreground ridges, slate-blue mid ridges, moonlit mist distant peaks.
    const c0 = mixRgb(paper, [4, 7, 12], 0.65);
    const c1 = mixRgb(paper, lo, 0.82);
    const c2 = mixRgb(lo, accent, 0.34);
    const c3 = mixRgb(lo, accent, 0.56);
    const c4 = mixRgb(paper, hi, 0.36);
    return {
      frontRamp: [c0, c1, c2, c3].map((c) => packRgba(c[0], c[1], c[2], 255)),
      backRamp: [c2, c3, c4].map((c) => packRgba(c[0], c[1], c[2], 255)),
    };
  }

  // Day / Dawn / Dusk: rich deep portrait-lo/ink foreground, accent-tinted mid ridges, soft misty distant peaks.
  const c0 = mixRgb(ink, lo, 0.45);
  const c1 = mixRgb(lo, accent, 0.32);
  const c2 = mixRgb(accent, paper, 0.36);
  const c3 = mixRgb(accent, paper, 0.62);
  const c4 = mixRgb(hi, paper, 0.45);
  return {
    frontRamp: [c0, c1, c2, c3].map((c) => packRgba(c[0], c[1], c[2], 255)),
    backRamp: [c2, c3, c4].map((c) => packRgba(c[0], c[1], c[2], 255)),
  };
}

let sharedImage = null;
let sharedImageReady = false;
const waitingCallbacks = new Set();

function loadMountainImage(onReady) {
  if (sharedImageReady && sharedImage) {
    onReady(sharedImage);
    return;
  }
  waitingCallbacks.add(onReady);
  if (sharedImage) return;

  sharedImage = new Image();
  sharedImage.decoding = 'async';
  sharedImage.onload = () => {
    sharedImageReady = true;
    for (const cb of waitingCallbacks) cb(sharedImage);
    waitingCallbacks.clear();
  };
  sharedImage.src = '/footer-mountains.png';
}

/**
 * Sample the mountain photo cleanly into a normalized (cols × rows) grayscale field,
 * using seamless edge-mirroring for wide screens and detecting the exact top sky boundary
 * per column so the mountain silhouette rises organically out of the page background.
 */
function sampleMountainField(img, cols, rows) {
  const off = document.createElement('canvas');
  off.width = cols;
  off.height = rows;
  const octx = off.getContext('2d', { willReadFrequently: true });

  // Vertical crop focuses on the full multi-range silhouette (skipping blank sky & extra black floor).
  const srcW = img.naturalWidth;
  const srcH = img.naturalHeight;
  const sy = Math.round(srcH * 0.14);
  const sh = Math.round(srcH * 0.76);

  // Maintain natural peak proportions without vertical squashing: tile with seamless horizontal mirroring if wide.
  const tileW = Math.max(Math.round(rows * (srcW / sh) * 1.18), Math.round(cols * 0.55));
  if (tileW >= cols) {
    const dx = Math.round((cols - tileW) / 2);
    octx.drawImage(img, 0, sy, srcW, sh, dx, 0, tileW, rows);
  } else {
    // Center primary tile and mirror outward seamlessly to left and right.
    const centerX = Math.round((cols - tileW) / 2);
    octx.drawImage(img, 0, sy, srcW, sh, centerX, 0, tileW, rows);

    // Mirror left wing
    let lx = centerX;
    let flip = true;
    while (lx > 0) {
      octx.save();
      if (flip) {
        octx.translate(lx, 0);
        octx.scale(-1, 1);
        octx.drawImage(img, 0, sy, srcW, sh, 0, 0, tileW, rows);
      } else {
        octx.drawImage(img, 0, sy, srcW, sh, lx - tileW, 0, tileW, rows);
      }
      octx.restore();
      lx -= tileW;
      flip = !flip;
    }

    // Mirror right wing
    let rx = centerX + tileW;
    flip = true;
    while (rx < cols) {
      octx.save();
      if (flip) {
        octx.translate(rx + tileW, 0);
        octx.scale(-1, 1);
        octx.drawImage(img, 0, sy, srcW, sh, 0, 0, tileW, rows);
      } else {
        octx.drawImage(img, 0, sy, srcW, sh, rx, 0, tileW, rows);
      }
      octx.restore();
      rx += tileW;
      flip = !flip;
    }
  }

  const rgba = octx.getImageData(0, 0, cols, rows).data;
  const luma = new Float32Array(cols * rows);
  const skyEdgeRow = new Int16Array(cols);

  for (let i = 0; i < luma.length; i += 1) {
    const o = i * 4;
    luma[i] = (rgba[o] * 0.299 + rgba[o + 1] * 0.587 + rgba[o + 2] * 0.114) / 255;
  }

  // Per-column sky threshold: walk down from the top until luminance drops cleanly
  // into the distant mountain ridge (below the bright misty sky ~0.88–0.96).
  for (let x = 0; x < cols; x += 1) {
    let skyMax = luma[x];
    let edge = rows;
    for (let y = 0; y < rows; y += 1) {
      const v = luma[y * cols + x];
      if (v > skyMax) skyMax = v;
      // The distant peaks start where luminance drops noticeably below the bright sky.
      if (v < Math.min(0.865, skyMax - 0.045)) {
        edge = y;
        break;
      }
    }
    skyEdgeRow[x] = edge;
  }

  return { cols, rows, luma, skyEdgeRow };
}

function renderMountainPair(backCanvas, frontCanvas, img, cachedField) {
  const host = frontCanvas || backCanvas;
  if (!host || !img) return cachedField;

  const rect = host.getBoundingClientRect();
  const width = Math.max(rect.width || window.innerWidth, 320);
  const height = Math.max(rect.height || 260, 160);
  const cell = width < 700 ? 2 : 3;
  const cols = Math.max(160, Math.round(width / cell));
  const rows = Math.max(72, Math.round(height / cell));

  let field = cachedField;
  if (!field || field.cols !== cols || field.rows !== rows) {
    field = sampleMountainField(img, cols, rows);
  }

  const { luma, skyEdgeRow } = field;
  const { frontRamp, backRamp } = readThemeRamp();

  const bCtx = backCanvas?.getContext('2d', { alpha: true });
  const fCtx = frontCanvas?.getContext('2d', { alpha: true });
  if (backCanvas) {
    backCanvas.width = cols;
    backCanvas.height = rows;
  }
  if (frontCanvas) {
    frontCanvas.width = cols;
    frontCanvas.height = rows;
  }

  const bImg = bCtx ? bCtx.createImageData(cols, rows) : null;
  const fImg = fCtx ? fCtx.createImageData(cols, rows) : null;
  const bBuf = bImg ? new Uint32Array(bImg.data.buffer) : null;
  const fBuf = fImg ? new Uint32Array(fImg.data.buffer) : null;

  // Depth cutoff separating distant misty peaks (BEHIND Pierre) from
  // closer dark ridges & foreground peaks (IN FRONT OF Pierre).
  const FRONT_CUTOFF = 0.46;
  const frontMaxIdx = frontRamp.length - 1;
  const backMaxIdx = backRamp.length - 1;

  for (let y = 0; y < rows; y += 1) {
    const by = (y & 7) * 8;
    const rowOff = y * cols;
    for (let x = 0; x < cols; x += 1) {
      if (y < skyEdgeRow[x]) continue;

      const idx = rowOff + x;
      const v = luma[idx];
      const threshold = BAYER8[by + (x & 7)];

      if (v < FRONT_CUTOFF) {
        // Closer dark rocky ridges & bold foreground mountain silhouette -> FRONT canvas.
        if (fBuf) {
          const norm = Math.min(1, Math.max(0, v / FRONT_CUTOFF));
          const scaled = norm * frontMaxIdx;
          const base = Math.min(frontMaxIdx - 1, Math.floor(scaled));
          const frac = scaled - base;
          fBuf[idx] = frontRamp[frac > threshold ? base + 1 : base];
        }
      } else if (v < 0.895) {
        // Distant misty mountain silhouettes -> BACK canvas (behind the wordmark).
        if (bBuf) {
          const norm = Math.min(1, Math.max(0, (v - FRONT_CUTOFF) / (0.895 - FRONT_CUTOFF)));
          // Soften the very faintest mist edge with ordered Bayer fade to transparent sky.
          if (norm > 0.84) {
            const alpha = (1 - (norm - 0.84) / 0.16);
            if (threshold > alpha) continue;
          }
          const scaled = norm * backMaxIdx;
          const base = Math.min(backMaxIdx - 1, Math.floor(scaled));
          const frac = scaled - base;
          bBuf[idx] = backRamp[frac > threshold ? base + 1 : base];
        }
      }
    }
  }

  if (bCtx && bImg) bCtx.putImageData(bImg, 0, 0);
  if (fCtx && fImg) fCtx.putImageData(fImg, 0, 0);
  return field;
}

export function initFooterMountains() {
  const horizons = [...document.querySelectorAll('[data-footer-horizon]')];
  if (horizons.length === 0) return () => {};

  const media = gsap.matchMedia();
  media.add('(prefers-reduced-motion: no-preference)', () => {
    for (const trigger of horizons) {
      const pierre = trigger.querySelector('.footer-horizon__pierre');
      const parallax = gsap.timeline({
        scrollTrigger: {
          trigger, start: 'top bottom', end: 'bottom bottom',
          scrub: .28, invalidateOnRefresh: true,
        },
      });
      parallax.from(trigger.querySelector('[data-footer-mountains-back]'),
        { yPercent: 14, ease: 'none', duration: 1 }, 0)
        .from(trigger.querySelector('[data-footer-mountains-front]'),
          { yPercent: 5, ease: 'none', duration: 1 }, 0);

      if (pierre) {
        gsap.fromTo(
          pierre,
          { yPercent: 118, rotation: -7, scale: 0.92, transformOrigin: '50% 100%' },
          {
            yPercent: -4,
            rotation: 0,
            scale: 1,
            duration: 0.85,
            ease: 'back.out(1.45)',
            scrollTrigger: {
              trigger,
              start: 'top 86%',
              toggleActions: 'play none none reverse',
              invalidateOnRefresh: true,
            },
          },
        );
      }
    }
  });

  let refreshTimer = 0;
  const bodyRo = 'ResizeObserver' in window
    ? new ResizeObserver(() => {
      if (refreshTimer) clearTimeout(refreshTimer);
      refreshTimer = window.setTimeout(() => {
        refreshTimer = 0;
        ScrollTrigger.refresh();
      }, 120);
    })
    : null;
  if (bodyRo && document.body) bodyRo.observe(document.body);

  const entries = horizons.map((el) => ({
    el,
    back: el.querySelector('[data-footer-mountains-back]'),
    front: el.querySelector('[data-footer-mountains-front]'),
    field: null,
    visible: false,
    dirty: true,
  }));

  let imgRef = null;
  let themeTimer = 0;
  let resizeRaf = 0;

  const paintEntry = (entry) => {
    if (!imgRef || !entry.el.isConnected) return;
    entry.field = renderMountainPair(entry.back, entry.front, imgRef, entry.field);
    entry.dirty = false;
  };

  const paintVisible = () => {
    for (const entry of entries) {
      if (entry.visible && entry.dirty) paintEntry(entry);
    }
  };

  const onTheme = () => {
    for (const entry of entries) entry.dirty = true;
    if (themeTimer) return;
    // Throttle theme redraws to ~10fps max and only when footer is on screen.
    themeTimer = window.setTimeout(() => {
      themeTimer = 0;
      paintVisible();
    }, 100);
  };

  const onResize = () => {
    if (resizeRaf) return;
    resizeRaf = requestAnimationFrame(() => {
      resizeRaf = 0;
      for (const entry of entries) {
        entry.field = null;
        entry.dirty = true;
      }
      paintVisible();
    });
  };

  window.addEventListener('thijnperd:themechange', onTheme);

  const io = 'IntersectionObserver' in window
    ? new IntersectionObserver((records) => {
      for (const rec of records) {
        const entry = entries.find((e) => e.el === rec.target);
        if (!entry) continue;
        entry.visible = rec.isIntersecting;
        if (entry.visible && entry.dirty) paintEntry(entry);
      }
    }, { rootMargin: '220px 0px' })
    : null;

  if (io) {
    for (const entry of entries) io.observe(entry.el);
  } else {
    for (const entry of entries) entry.visible = true;
  }

  const ro = 'ResizeObserver' in window ? new ResizeObserver(onResize) : null;
  if (ro) {
    for (const entry of entries) ro.observe(entry.el);
  } else {
    window.addEventListener('resize', onResize, { passive: true });
  }

  loadMountainImage((img) => {
    imgRef = img;
    paintVisible();
  });

  return () => {
    media.revert();
    if (bodyRo) bodyRo.disconnect();
    if (refreshTimer) clearTimeout(refreshTimer);
    if (themeTimer) clearTimeout(themeTimer);
    if (resizeRaf) cancelAnimationFrame(resizeRaf);
    window.removeEventListener('thijnperd:themechange', onTheme);
    if (io) io.disconnect();
    if (ro) ro.disconnect();
    else window.removeEventListener('resize', onResize);
  };
}
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';

gsap.registerPlugin(ScrollTrigger);

