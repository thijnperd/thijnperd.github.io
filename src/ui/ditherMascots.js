// Little Pierre — TOD-adapting 8×8 Bayer dithered mascot cameos scattered across the site.
// Little Pierre's body smoothly shifts color with the hour while his props render in
// crisp true-color 8×8 Bayer halftone. Clean studio-backdrop + floor-shadow removal and
// edge-defringing prevent white outlines in dark mode.

import { packRgba, readMascotTodPalette } from './mascotPalette.js';

import { BAYER8 } from './bayer.js';

const POSE_SRC = {
  sitting: '/Little%20Pierre/mascot-sitting.png',
  happy: '/Little%20Pierre/mascot-happy.png',
  confused: '/Little%20Pierre/mascot-confused.png',
  sleeping: '/Little%20Pierre/mascot-sleeping.png',
  peeking: '/Little%20Pierre/mascot-peeking.png',
  hello: '/Little%20Pierre/mascot-hello.png',
  lean: '/Little%20Pierre/mascot-lean.png',
  reading: '/Little%20Pierre/mascot-reading.png',
  icon: '/Little%20Pierre/mascot-icon-undithered.png',
  study: '/Little%20Pierre/mascot-study.png',
  artist: '/Little%20Pierre/mascot-artist.png',
  detective: '/Little%20Pierre/mascot-detective.png',
  laptop: '/Little%20Pierre/mascot-laptop.png',
  stars: '/Little%20Pierre/mascot-stars.png',
  cool: '/Little%20Pierre/mascot-cool.png',
  w3plan: '/Little%20Pierre/mascot-w3plan.png',
  papersplease: '/Little%20Pierre/mascot-papersplease.png',
  cortex: '/Little%20Pierre/mascot-cortex.png',
  'dither-studio': '/Little%20Pierre/mascot-dither-studio.png',
};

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

  // Auto-detect pre-cut transparent PNGs (e.g. if run through a background remover):
  // if the image's top corners have real transparency, trust alpha directly with zero heuristics.
  const tlAlpha = data[(Math.min(rows - 1, dy + 1) * cols + Math.min(cols - 1, dx + 1)) * 4 + 3];
  const trAlpha = data[(Math.min(rows - 1, dy + 1) * cols + Math.max(0, dx + dw - 2)) * 4 + 3];
  const hasRealAlpha = tlAlpha < 20 && trAlpha < 20;

  // Protected zones where light/neutral props intentionally live near the exterior.
  const isProtectedPropZone = (x, y) => {
    const nx = (x - dx) / Math.max(dw, 1);
    const ny = (y - dy) / Math.max(dh, 1);
    if (pose === 'sleeping') return y < rows * 0.45 && x < cols * 0.42; // floating Zs
    if (pose === 'reading') return y > rows * 0.72 && x > cols * 0.48; // cream book
    if (pose === 'study') return y > rows * 0.7 && x > cols * 0.5; // flashcards + pencil
    if (pose === 'laptop') return y > rows * 0.46 && y < rows * 0.8 && x > cols * 0.42; // silver laptop
    if (pose === 'w3plan') return y > rows * 0.66 && x > cols * 0.18 && x < cols * 0.54; // trio laptop
    if (pose === 'artist') return y > rows * 0.2 && y < rows * 0.58 && x > cols * 0.7; // checkerboard tile
    if (pose === 'stars') return y < rows * 0.36 && x > cols * 0.45; // golden constellation
    if (pose === 'papersplease') return ny < 0.25 || nx > 0.72; // police cap + STOP sign
    if (pose === 'cortex') return ny < 0.22 || (ny > 0.43 && nx > 0.44); // pith helmet + treasure map
    if (pose === 'dither-studio') return ny < 0.19 || nx < 0.20 || ny > 0.45; // cap + CMYK roller + apron
    return false;
  };

  // True-color dark/cyan props that must never be absorbed into Little Pierre's TOD cobalt body.
  const isNonBodyProp = (x, y, r, g, b, luma) => {
    const nx = (x - dx) / Math.max(dw, 1);
    const ny = (y - dy) / Math.max(dh, 1);
    if (pose === 'papersplease') {
      return ny < 0.255 && (b - r < 72 || luma < 0.36);
    }
    if (pose === 'dither-studio') {
      if (ny < 0.25 && (b - r < 72 || luma < 0.38)) return true; // charcoal cap
      if (nx < 0.20 && ny > 0.32 && ny < 0.58) return true; // floating CMYK paint roller
      if (ny > 0.52 && ny < 0.85 && nx > 0.46 && (g > 125 || b - g < 60)) return true; // apron cyan splatter
      if (g > 130 && (b - g) < 52) return true; // bright cyan paint accents
    }
    return false;
  };

  if (hasRealAlpha) {
    const alphaCutoff = pose === 'stars' ? 48 : 150;
    for (let i = 0; i < total; i += 1) {
      if (data[i * 4 + 3] < alphaCutoff) isBg[i] = 1;
    }
  } else {
    const queue = new Int32Array(total);
    let head = 0;
    let tail = 0;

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
      const x = idx % cols;
      const y = (idx - x) / cols;

      if (pose === 'stars' && isProtectedPropZone(x, y)) {
        return luma > 0.965 && chroma < 8;
      }

      if (isProtectedPropZone(x, y)) {
        return luma > 0.935 && chroma < 12;
      }

      // Outside protected prop zones: remove pure white studio backdrop AND soft neutral gray
      // contact shadows under feet/belly so dark mode never gets white puddles around Little Pierre.
      if (luma > 0.91 && chroma < 16) return true;
      if (pose !== 'icon' && chroma < 24 && luma > 0.62) return true;
      if (pose !== 'icon' && y > rows * 0.72 && chroma < 28 && luma > 0.45) return true;
      return false;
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

    // Two-pass anti-aliased edge defringe: strips bright blended halo pixels against the
    // white studio render so Little Pierre has zero white outline in dark mode.
    for (let pass = 0; pass < 2; pass += 1) {
      const fringe = new Uint8Array(total);
      for (let y = 1; y < rows - (flushBottom ? 0 : 1); y += 1) {
        for (let x = 1; x < cols - 1; x += 1) {
          const idx = y * cols + x;
          if (isBg[idx] || isProtectedPropZone(x, y)) continue;
          const touchesBg = isBg[idx - 1]
            || isBg[idx + 1]
            || isBg[idx - cols]
            || (y + 1 < rows && isBg[idx + cols]);
          if (!touchesBg) continue;
          const o = idx * 4;
          const r = data[o];
          const g = data[o + 1];
          const b = data[o + 2];
          const chroma = Math.max(r, g, b) - Math.min(r, g, b);
          const luma = (r * 0.299 + g * 0.587 + b * 0.114) / 255;
          if (pose === 'icon') {
            if (luma > 0.58 && chroma < 24) fringe[idx] = 1;
          } else if ((chroma < 32 && luma > 0.52) || (b - r < 48 && luma > 0.72)) {
            fringe[idx] = 1;
          }
        }
      }
      for (let i = 0; i < total; i += 1) {
        if (fringe[i]) isBg[i] = 1;
      }
    }
  }

  // Pixel classes:
  // 1 = Little Pierre's body (TOD-adapting ramp)
  // 2 = interior white pill eyes / floating Zs
  // 3 = true-color RGB Bayer prop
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

      const touchesBg = (x > 0 && isBg[idx - 1])
        || (x + 1 < cols && isBg[idx + 1])
        || (y > 0 && isBg[idx - cols])
        || (y + 1 < rows && isBg[idx + cols]);

      const isFloatingZ = pose === 'sleeping' && y < rows * 0.45 && x < cols * 0.42;

      // Little Pierre's cobalt blue body (and slightly desaturated anti-aliased blue rims).
      const isPierreBlue = !isNonBodyProp(x, y, r, g, b, luma) && (
        (b > g + 8 && b > r + 22)
        || (touchesBg && !isProtectedPropZone(x, y) && pose !== 'icon' && b > r + 8 && b >= g)
        || (pose !== 'icon' && pose !== 'cool' && pose !== 'laptop' && pose !== 'papersplease' && pose !== 'dither-studio' && b > r + 14 && b > g + 4 && luma < 0.46)
      );

      if (isPierreBlue) {
        mask[idx] = 1;
        // Gently pull down any bright anti-aliased edge pixel so rims never flash pale on dark mode.
        const rawTone = Math.min(1, Math.max(0, (luma - 0.12) / 0.56));
        tone[idx] = touchesBg ? Math.min(rawTone, 0.58) : rawTone;
      } else if (
        isFloatingZ
        || (!touchesBg && sat < 0.26 && luma > 0.62 && !isProtectedPropZone(x, y))
      ) {
        mask[idx] = 2;
        tone[idx] = Math.min(1, Math.max(0, (luma - 0.58) / 0.36));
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

export function initDitherMascots(nodes = [...document.querySelectorAll('[data-dither-mascot]')]) {
  if (nodes.length === 0) return () => {};

  const entries = nodes.map((canvas) => ({
    canvas,
    sprites: new Map(),
    loadingPoses: new Set(),
    visible: false,
    dirty: true,
  }));

  const byCanvas = new Map(entries.map(entry => [entry.canvas, entry]));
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

  const changes = new MutationObserver(records => {
    for (const { target } of records) {
      const entry = byCanvas.get(target);
      entry.dirty = true;
      if (entry.visible) paintEntry(entry);
    }
  });
  for (const canvas of nodes) changes.observe(canvas, {
    attributes:true, attributeFilter:['data-dither-mascot']
  });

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
    changes.disconnect();
    if (io) io.disconnect();
    if (ro) ro.disconnect();
    else window.removeEventListener('resize', onResize);
  };
}
