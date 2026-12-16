// Little Pierre — TOD-adapting 8×8 Bayer dithered mascot cameos scattered across the site.
// Little Pierre's body smoothly shifts color with the hour (dawn berry, morning cobalt,
// midday emerald, dusk tangerine, midnight moonlit blue), while his props (paintbrush,
// checkerboard, flashcards, magnifying glass, silver laptop, golden stars, sunglasses,
// mug, book, and app-icon squircle) render in crisp true-color 8×8 Bayer halftone.
// Supports live TOD pose swaps (`data-dither-mascot-day` / `data-dither-mascot-night`)
// and zero-loop IntersectionObserver gating.

import { packRgba, readMascotTodPalette } from './mascotPalette.js';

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

const POSE_SRC = {
  sitting: '/mascot-sitting.png',
  happy: '/mascot-happy.png',
  confused: '/mascot-confused.png',
  sleeping: '/mascot-sleeping.png',
  peeking: '/mascot-peeking.png',
  hello: '/mascot-hello.png',
  mug: '/mascot-mug.png',
  lean: '/mascot-lean.png',
  reading: '/mascot-reading.png',
  icon: '/mascot-icon.png',
  study: '/mascot-study.png',
  artist: '/mascot-artist.png',
  detective: '/mascot-detective.png',
  laptop: '/mascot-laptop.png',
  stars: '/mascot-stars.png',
  cool: '/mascot-cool.png',
};

const STRICT_WHITE_POSES = new Set([
  'sleeping',
  'reading',
  'study',
  'artist',
  'detective',
  'laptop',
  'stars',
  'cool',
  'icon',
]);

const imageCache = new Map();

function loadPose(pose, cb) {
  const src = POSE_SRC[pose];
  if (!src) return;
  let entry = imageCache.get(pose);
  if (entry?.ready) {
    cb(entry.img);
    return;
  }
  if (!entry) {
    const img = new Image();
    img.decoding = 'async';
    entry = { img, ready: false, cbs: new Set() };
    imageCache.set(pose, entry);
    img.onload = () => {
      entry.ready = true;
      for (const fn of entry.cbs) fn(img);
      entry.cbs.clear();
    };
    img.src = src;
  }
  entry.cbs.add(cb);
}

function getActivePose(canvas) {
  const phase = document.documentElement.dataset.phase || 'day';
  const scheme = document.documentElement.dataset.scheme || 'day';

  const nightPose = canvas.dataset.ditherMascotNight;
  if (nightPose && POSE_SRC[nightPose] && (phase === 'night' || scheme === 'night')) {
    return nightPose;
  }

  const dayPose = canvas.dataset.ditherMascotDay;
  if (dayPose && POSE_SRC[dayPose] && phase === 'day') {
    return dayPose;
  }

  return canvas.dataset.ditherMascot;
}

function extractCameoSprite(canvas, img, pose) {
  const rect = canvas.getBoundingClientRect();
  const cssW = Math.max(rect.width || Number(canvas.dataset.width) || 92, 48);
  const cssH = Math.max(rect.height || Number(canvas.dataset.height) || 108, 48);
  const cell = cssW >= 150 ? 2.5 : 2;
  const cols = Math.max(24, Math.round(cssW / cell));
  const rows = Math.max(24, Math.round(cssH / cell));
  const flushBottom = pose === 'peeking' || canvas.hasAttribute('data-flush-bottom');

  const padX = 4;
  const padTop = 2;
  const padBottom = flushBottom ? 0 : 2;
  const scale = Math.min((cols - padX) / img.naturalWidth, (rows - padTop - padBottom) / img.naturalHeight);
  const dw = Math.max(1, Math.round(img.naturalWidth * scale));
  const dh = Math.max(1, Math.round(img.naturalHeight * scale));
  const dx = Math.round((cols - dw) / 2);
  const dy = flushBottom ? rows - dh : Math.round(rows - dh - padBottom);

  const off = document.createElement('canvas');
  off.width = cols;
  off.height = rows;
  const octx = off.getContext('2d', { willReadFrequently: true });
  octx.clearRect(0, 0, cols, rows);
  octx.drawImage(img, dx, dy, dw, dh);

  const data = octx.getImageData(0, 0, cols, rows).data;
  const total = cols * rows;
  const isBg = new Uint8Array(total);
  const queue = new Int32Array(total);
  let head = 0;
  let tail = 0;

  const strictWhite = STRICT_WHITE_POSES.has(pose);
  const looksLikeBg = (idx) => {
    const o = idx * 4;
    if (data[o + 3] < 24) return true;
    const r = data[o];
    const g = data[o + 1];
    const b = data[o + 2];
    const maxC = Math.max(r, g, b);
    const minC = Math.min(r, g, b);
    const chroma = maxC - minC;
    const luma = (r * 0.299 + g * 0.587 + b * 0.114) / 255;

    if (pose === 'stars') {
      // Preserve faint warm golden constellation aura above Little Pierre.
      const y = (idx / cols) | 0;
      if (y < rows * 0.38) return luma > 0.965 && chroma < 8;
      return (luma > 0.925 && chroma < 14) || (y > rows * 0.8 && luma > 0.86 && chroma < 12);
    }

    if (strictWhite) {
      const y = (idx / cols) | 0;
      if (luma > 0.925 && chroma < 14) return true;
      // Soft ambient studio floor shadow beneath feet (skip where low props sit).
      if (pose !== 'reading' && pose !== 'study' && pose !== 'icon' && y > rows * 0.82 && luma > 0.85 && chroma < 10) {
        return true;
      }
      return false;
    }

    const blueLead = b - Math.max(r, g);
    const warmLead = r - b;
    if (pose === 'mug' && warmLead > 16) return false;
    return blueLead < 20 && luma > 0.78 && chroma < 24;
  };

  const enqueue = (idx) => {
    if (isBg[idx] || !looksLikeBg(idx)) return;
    isBg[idx] = 1;
    queue[tail++] = idx;
  };

  for (let x = 0; x < cols; x += 1) {
    enqueue(x);
    if (!flushBottom) enqueue((rows - 1) * cols + x);
  }
  for (let y = 0; y < rows; y += 1) {
    enqueue(y * cols);
    enqueue(y * cols + (cols - 1));
  }

  while (head < tail) {
    const idx = queue[head++];
    const x = idx % cols;
    const y = (idx - x) / cols;
    if (x > 0) enqueue(idx - 1);
    if (x + 1 < cols) enqueue(idx + 1);
    if (y > 0) enqueue(idx - cols);
    if (y + 1 < rows) enqueue(idx + cols);
  }

  // Peel 1px bright anti-aliased fringe against white studio edges.
  const fringe = new Uint8Array(total);
  for (let y = 1; y < rows - (flushBottom ? 0 : 1); y += 1) {
    for (let x = 1; x < cols - 1; x += 1) {
      const idx = y * cols + x;
      if (isBg[idx]) continue;
      const touchesBg = isBg[idx - 1]
        || isBg[idx + 1]
        || isBg[idx - cols]
        || (y + 1 < rows && isBg[idx + cols]);
      if (touchesBg) {
        const o = idx * 4;
        const r = data[o];
        const g = data[o + 1];
        const b = data[o + 2];
        const chroma = Math.max(r, g, b) - Math.min(r, g, b);
        const luma = (r * 0.299 + g * 0.587 + b * 0.114) / 255;
        const cutoff = strictWhite ? 0.89 : 0.72;
        if (b - r < 34 && r - b < 24 && chroma < 22 && luma > cutoff) fringe[idx] = 1;
      }
    }
  }
  for (let i = 0; i < total; i += 1) {
    if (fringe[i]) isBg[i] = 1;
  }

  // Pixel classes:
  // 1 = Little Pierre's body (TOD-adapting ramp)
  // 2 = white pill eyes / floating Zs
  // 3 = true-color RGB Bayer prop (paintbrush, checkerboard, flashcards, magnifying glass, laptop, stars, sunglasses, icon squircle, mug, book)
  const mask = new Uint8Array(total);
  const tone = new Float32Array(total);
  const rgb = new Uint8Array(total * 3);

  for (let y = 0; y < rows; y += 1) {
    const rowOff = y * cols;
    for (let x = 0; x < cols; x += 1) {
      const idx = rowOff + x;
      if (isBg[idx]) continue;
      const o = idx * 4;
      const r = data[o];
      const g = data[o + 1];
      const b = data[o + 2];
      const luma = (r * 0.2126 + g * 0.7152 + b * 0.0722) / 255;
      const maxC = Math.max(r, g, b);
      const minC = Math.min(r, g, b);
      const sat = maxC > 0 ? (maxC - minC) / maxC : 0;

      // Little Pierre's signature royal/sky cobalt blue (cleanly distinct from teal, purple, charcoal, silver, gold, amber, terracotta).
      const isPierreBlue = (b > g + 8 && b > r + 24)
        || (pose !== 'icon' && pose !== 'cool' && pose !== 'laptop' && b > r + 14 && b > g + 4 && luma < 0.45);

      if (isPierreBlue) {
        mask[idx] = 1;
        tone[idx] = Math.min(1, Math.max(0, (luma - 0.12) / 0.56));
      } else if (
        sat < 0.26
        && luma > 0.62
        && !(pose === 'laptop' && y > rows * 0.5)
        && !(pose === 'reading' && y > rows * 0.72)
        && !(pose === 'study' && y > rows * 0.68)
        && !(pose === 'artist' && x > cols * 0.72)
        && !(pose === 'stars' && y < rows * 0.32)
      ) {
        mask[idx] = 2;
        tone[idx] = Math.min(1, Math.max(0, (luma - 0.6) / 0.36));
      } else {
        mask[idx] = 3;
        rgb[idx * 3] = r;
        rgb[idx * 3 + 1] = g;
        rgb[idx * 3 + 2] = b;
      }
    }
  }

  return { cols, rows, mask, tone, rgb };
}

function quantizeRamp(ramp, tVal, threshold) {
  const rampMax = ramp.length - 1;
  const scaled = tVal * rampMax;
  const base = Math.min(rampMax - 1, Math.floor(scaled));
  const frac = scaled - base;
  return ramp[frac > threshold ? base + 1 : base];
}

function quantizeChannel(val, levels, threshold) {
  const scaled = (val / 255) * levels;
  const base = Math.min(levels, Math.floor(scaled) + ((scaled - Math.floor(scaled)) > threshold ? 1 : 0));
  return Math.round((base / levels) * 255);
}

function paintCameo(canvas, sprite, palette) {
  const ctx = canvas.getContext('2d', { alpha: true });
  if (!ctx) return;

  const { cols, rows, mask, tone, rgb } = sprite;
  if (canvas.width !== cols || canvas.height !== rows) {
    canvas.width = cols;
    canvas.height = rows;
  }

  const out = ctx.createImageData(cols, rows);
  const buf32 = new Uint32Array(out.data.buffer);
  const { ramp, eyeShadow, eyeWhite } = palette;
  const isNight = document.documentElement.dataset.scheme === 'night';
  const propDim = isNight ? 0.88 : 1.0;

  for (let y = 0; y < rows; y += 1) {
    const by = (y & 7) * 8;
    const rowOff = y * cols;
    for (let x = 0; x < cols; x += 1) {
      const idx = rowOff + x;
      const m = mask[idx];
      if (m === 0) continue;
      const threshold = BAYER8[by + (x & 7)];
      if (m === 2) {
        buf32[idx] = tone[idx] > threshold * 0.62 ? eyeWhite : eyeShadow;
      } else if (m === 3) {
        const ro = idx * 3;
        const r = quantizeChannel(rgb[ro] * propDim, 4, threshold);
        const g = quantizeChannel(rgb[ro + 1] * propDim, 4, threshold);
        const b = quantizeChannel(rgb[ro + 2] * propDim, 4, threshold);
        buf32[idx] = packRgba(r, g, b, 255);
      } else {
        buf32[idx] = quantizeRamp(ramp, tone[idx], threshold);
      }
    }
  }

  ctx.putImageData(out, 0, 0);
}

export function initDitherMascots() {
  const nodes = [...document.querySelectorAll('[data-dither-mascot]')];
  if (nodes.length === 0) return () => {};

  const entries = nodes.map((canvas) => ({
    canvas,
    sprites: new Map(),
    loadingPoses: new Set(),
    visible: false,
    dirty: true,
  }));

  let themeTimer = 0;
  let resizeRaf = 0;

  const paintEntry = (entry, palette = readMascotTodPalette()) => {
    if (!entry.canvas.isConnected) return;
    const pose = getActivePose(entry.canvas);
    if (!POSE_SRC[pose]) return;

    const cachedSprite = entry.sprites.get(pose);
    if (cachedSprite) {
      paintCameo(entry.canvas, cachedSprite, palette);
      entry.dirty = false;
      return;
    }

    if (entry.loadingPoses.has(pose)) return;
    entry.loadingPoses.add(pose);
    loadPose(pose, (img) => {
      entry.loadingPoses.delete(pose);
      if (!entry.canvas.isConnected) return;
      const sprite = extractCameoSprite(entry.canvas, img, pose);
      entry.sprites.set(pose, sprite);
      if (entry.visible && getActivePose(entry.canvas) === pose) {
        paintCameo(entry.canvas, sprite, readMascotTodPalette());
        entry.dirty = false;
      }
    });
  };

  const paintVisible = () => {
    const palette = readMascotTodPalette();
    for (const entry of entries) {
      if (entry.visible && entry.dirty) paintEntry(entry, palette);
    }
  };

  const onTheme = () => {
    for (const entry of entries) entry.dirty = true;
    if (themeTimer) return;
    themeTimer = window.setTimeout(() => {
      themeTimer = 0;
      paintVisible();
    }, 95);
  };

  const onResize = () => {
    if (resizeRaf) return;
    resizeRaf = requestAnimationFrame(() => {
      resizeRaf = 0;
      for (const entry of entries) {
        entry.sprites.clear();
        entry.dirty = true;
      }
      paintVisible();
    });
  };

  window.addEventListener('thijnperd:themechange', onTheme);

  const io = 'IntersectionObserver' in window
    ? new IntersectionObserver((records) => {
      for (const rec of records) {
        const entry = entries.find((e) => e.canvas === rec.target);
        if (!entry) continue;
        entry.visible = rec.isIntersecting;
        if (entry.visible && entry.dirty) paintEntry(entry);
      }
    }, { rootMargin: '220px 0px' })
    : null;

  if (io) {
    for (const entry of entries) io.observe(entry.canvas);
  } else {
    for (const entry of entries) {
      entry.visible = true;
      paintEntry(entry);
    }
  }

  const ro = 'ResizeObserver' in window ? new ResizeObserver(onResize) : null;
  if (ro) {
    for (const entry of entries) ro.observe(entry.canvas);
  } else {
    window.addEventListener('resize', onResize, { passive: true });
  }

  return () => {
    if (themeTimer) clearTimeout(themeTimer);
    if (resizeRaf) cancelAnimationFrame(resizeRaf);
    window.removeEventListener('thijnperd:themechange', onTheme);
    if (io) io.disconnect();
    if (ro) ro.disconnect();
    else window.removeEventListener('resize', onResize);
  };
}
