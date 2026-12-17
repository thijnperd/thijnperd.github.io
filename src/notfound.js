// Fullscreen 8×8 Bayer dithered 404 stage:
// The confused squinting mascot stands on the left gazing directly into a
// Bayer-dithered "404" positioned squarely inside its eye-level field of view,
// adapting its color live to the current Time of Day.

import { readMascotTodPalette } from './ui/mascotPalette.js';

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

function readThemePalette() {
  const styles = getComputedStyle(document.documentElement);
  const isNight = document.documentElement.dataset.scheme === 'night';
  const paper = parseCssColor(styles.getPropertyValue('--paper'), isNight ? [9, 13, 20] : [228, 233, 228]);
  const ink = parseCssColor(styles.getPropertyValue('--ink'), isNight ? [232, 237, 245] : [17, 24, 21]);
  const accent = parseCssColor(styles.getPropertyValue('--accent'), isNight ? [126, 178, 245] : [15, 102, 82]);

  const gridDot = mixRgb(paper, ink, isNight ? 0.2 : 0.16);
  const glyphCore = mixRgb(paper, ink, isNight ? 0.9 : 0.88);
  const glyphMid = mixRgb(paper, accent, isNight ? 0.65 : 0.62);
  const shadowTone = mixRgb(paper, ink, isNight ? 0.34 : 0.28);
  const waveTone = mixRgb(paper, accent, isNight ? 0.26 : 0.19);
  const mascot = readMascotTodPalette();

  return {
    paper32: packRgba(paper[0], paper[1], paper[2], 255),
    ink32: packRgba(ink[0], ink[1], ink[2], 255),
    accent32: packRgba(accent[0], accent[1], accent[2], 255),
    gridDot32: packRgba(gridDot[0], gridDot[1], gridDot[2], 255),
    glyphCore32: packRgba(glyphCore[0], glyphCore[1], glyphCore[2], 255),
    glyphMid32: packRgba(glyphMid[0], glyphMid[1], glyphMid[2], 255),
    shadow32: packRgba(shadowTone[0], shadowTone[1], shadowTone[2], 255),
    wave32: packRgba(waveTone[0], waveTone[1], waveTone[2], 255),
    mascotRamp: mascot.ramp,
    mascotEyeShadow: mascot.eyeShadow,
    mascotEyeWhite: mascot.eyeWhite,
  };
}

/**
 * Flood-fill away the outer white backdrop from a mascot pose PNG while keeping
 * its interior white eyes 100% intact, returning compact typed arrays for fast Bayer rendering.
 */
export function extractMascotSprite(img, targetW, targetH) {
  const off = document.createElement('canvas');
  off.width = targetW;
  off.height = targetH;
  const octx = off.getContext('2d', { willReadFrequently: true });
  octx.clearRect(0, 0, targetW, targetH);
  octx.drawImage(img, 0, 0, img.naturalWidth, img.naturalHeight, 0, 0, targetW, targetH);

  const data = octx.getImageData(0, 0, targetW, targetH).data;
  const total = targetW * targetH;
  const isBg = new Uint8Array(total);
  const queue = new Int32Array(total);
  let head = 0;
  let tail = 0;

  const looksLikeBackdrop = (idx) => {
    const o = idx * 4;
    if (data[o + 3] < 32) return true;
    const r = data[o];
    const g = data[o + 1];
    const b = data[o + 2];
    const blueLead = b - Math.max(r, g);
    const luma = (r * 0.299 + g * 0.587 + b * 0.114) / 255;
    return blueLead < 24 && luma > 0.68;
  };

  const enqueue = (idx) => {
    if (isBg[idx] || !looksLikeBackdrop(idx)) return;
    isBg[idx] = 1;
    queue[tail++] = idx;
  };

  for (let x = 0; x < targetW; x += 1) {
    enqueue(x);
    enqueue((targetH - 1) * targetW + x);
  }
  for (let y = 0; y < targetH; y += 1) {
    enqueue(y * targetW);
    enqueue(y * targetW + (targetW - 1));
  }

  while (head < tail) {
    const idx = queue[head++];
    const x = idx % targetW;
    const y = (idx - x) / targetW;
    if (x > 0) enqueue(idx - 1);
    if (x + 1 < targetW) enqueue(idx + 1);
    if (y > 0) enqueue(idx - targetW);
    if (y + 1 < targetH) enqueue(idx + targetW);
  }

  // Peel 1px bright anti-aliased fringe along silhouette for crisp dark-mode edges.
  const fringe = new Uint8Array(total);
  for (let y = 1; y < targetH - 1; y += 1) {
    for (let x = 1; x < targetW - 1; x += 1) {
      const idx = y * targetW + x;
      if (isBg[idx]) continue;
      if (isBg[idx - 1] || isBg[idx + 1] || isBg[idx - targetW] || isBg[idx + targetW]) {
        const o = idx * 4;
        const r = data[o];
        const g = data[o + 1];
        const b = data[o + 2];
        const luma = (r * 0.299 + g * 0.587 + b * 0.114) / 255;
        if (b - r < 46 && luma > 0.66) fringe[idx] = 1;
      }
    }
  }
  for (let i = 0; i < total; i += 1) {
    if (fringe[i]) isBg[i] = 1;
  }

  let minX = targetW;
  let maxX = 0;
  let minY = targetH;
  let maxY = 0;
  const mask = new Uint8Array(total);
  const tone = new Float32Array(total);
  const isEye = new Uint8Array(total);

  for (let y = 0; y < targetH; y += 1) {
    for (let x = 0; x < targetW; x += 1) {
      const idx = y * targetW + x;
      if (isBg[idx]) continue;
      mask[idx] = 1;
      if (x < minX) minX = x;
      if (x > maxX) maxX = x;
      if (y < minY) minY = y;
      if (y > maxY) maxY = y;

      const o = idx * 4;
      const r = data[o];
      const g = data[o + 1];
      const b = data[o + 2];
      const luma = (r * 0.2126 + g * 0.7152 + b * 0.0722) / 255;
      const maxC = Math.max(r, g, b);
      const minC = Math.min(r, g, b);
      const sat = maxC > 0 ? (maxC - minC) / maxC : 0;

      if (sat < 0.3 && luma > 0.6) {
        isEye[idx] = 1;
        tone[idx] = Math.min(1, Math.max(0, (luma - 0.6) / 0.36));
      } else {
        tone[idx] = Math.min(1, Math.max(0, (luma - 0.12) / 0.56));
      }
    }
  }

  return { w: targetW, h: targetH, minX, maxX, minY, maxY, mask, tone, isEye };
}

function syncRequestedPath() {
  const el = document.querySelector('[data-notfound-path]');
  if (!el) return;
  const path = window.location.pathname || '/404';
  el.textContent = path.length > 42 ? `${path.slice(0, 39)}...` : path;
}

export function initNotFoundSignal(canvas) {
  if (!canvas || canvas.dataset.notfoundBound === '1') return;
  canvas.dataset.notfoundBound = '1';

  const ctx = canvas.getContext('2d', { alpha: false });
  if (!ctx) return;

  syncRequestedPath();

  const reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  const saveData = navigator.connection?.saveData === true;

  let cols = 0;
  let rows = 0;
  let portrait = false;
  let imgData = null;
  let buf32 = null;
  let baseBg32 = null;
  let glyphMask = null;
  let glyphBox = { minX: 0, maxX: 0, minY: 0, maxY: 0 };
  let sprite = null;
  let layout = { mascotX: 0, footY: 0, glyphCenterX: 0 };
  let palette = readThemePalette();

  let frameId = 0;
  let last = 0;
  let carry = 0;
  let time = 0;
  let visible = true;
  let running = false;
  let resizeFrame = 0;

  const mascotImg = new Image();
  mascotImg.decoding = 'async';
  let mascotLoaded = false;

  const rebuildStaticBg = () => {
    if (!cols || !rows) return;
    baseBg32 = new Uint32Array(cols * rows);
    const { paper32, gridDot32, wave32 } = palette;
    const gridSpacing = 14;
    const denomX = Math.max(cols - 1, 1);
    const denomY = Math.max(rows - 1, 1);
    const floorLine = portrait ? 0.74 : 0.78;

    for (let y = 0; y < rows; y += 1) {
      const v = y / denomY;
      const by = (y & 7) * 8;
      const rowOff = y * cols;
      const gy = y % gridSpacing;

      for (let x = 0; x < cols; x += 1) {
        const u = x / denomX;
        const gx = x % gridSpacing;
        let col32 = paper32;

        if (
          (gx === 7 && gy >= 6 && gy <= 8) ||
          (gy === 7 && gx >= 6 && gx <= 8)
        ) {
          col32 = gridDot32;
        }

        const horizon = floorLine + Math.sin(u * 5.2) * 0.014;
        if (v > horizon) {
          const d = Math.min(1, (v - horizon) / (1 - horizon + 0.01));
          const density = 0.05 + d * 0.34;
          if (BAYER8[by + (x & 7)] < density) col32 = wave32;
        }

        baseBg32[rowOff + x] = col32;
      }
    }
  };

  const build = () => {
    const rect = canvas.getBoundingClientRect();
    const cssW = Math.max(rect.width || window.innerWidth, 320);
    const cssH = Math.max(rect.height || window.innerHeight, 320);
    portrait = cssW < cssH * 1.05;

    const cell = cssW < 640 ? 3 : 4;
    cols = Math.max(100, Math.round(cssW / cell));
    rows = Math.max(96, Math.round(cssH / cell));

    canvas.width = cols;
    canvas.height = rows;
    imgData = ctx.createImageData(cols, rows);
    buf32 = new Uint32Array(imgData.data.buffer);

    // Position the "404" squarely INSIDE the confused mascot's upward-right FOV cone:
    // Mascot stands left-center; its squinting eyes (~50% height) look directly up-right
    // into a well-proportioned "404" floating slightly higher in the center-right.
    const mascotX = Math.round(portrait ? cols * 0.28 : cols * 0.27);
    const footY = Math.round(portrait ? rows * 0.72 : rows * 0.76);
    const glyphCenterX = portrait ? cols * 0.60 : cols * 0.57;
    const glyphCenterY = portrait ? rows * 0.34 : rows * 0.43;
    layout = { mascotX, footY, glyphCenterX };

    const glyph = document.createElement('canvas');
    glyph.width = cols;
    glyph.height = rows;
    const g = glyph.getContext('2d', { willReadFrequently: true });
    let size = portrait ? Math.min(rows * 0.24, cols * 0.44) : Math.min(rows * 0.35, cols * 0.24);
    g.font = `600 ${size}px "Clash Display", "Cabinet Grotesk", sans-serif`;
    const measured = g.measureText('404').width || 1;
    const maxTarget = portrait ? cols * 0.62 : cols * 0.36;
    if (measured > maxTarget) {
      size *= maxTarget / measured;
      g.font = `600 ${size}px "Clash Display", "Cabinet Grotesk", sans-serif`;
    }
    g.textAlign = 'center';
    g.textBaseline = 'middle';
    g.fillStyle = '#fff';
    g.fillText('404', glyphCenterX, glyphCenterY);

    const gData = g.getImageData(0, 0, cols, rows).data;
    glyphMask = new Uint8Array(cols * rows);
    let gMinX = cols;
    let gMaxX = 0;
    let gMinY = rows;
    let gMaxY = 0;
    for (let y = 0; y < rows; y += 1) {
      const rowOff = y * cols;
      for (let x = 0; x < cols; x += 1) {
        const idx = rowOff + x;
        if (gData[idx * 4 + 3] > 110) {
          glyphMask[idx] = 1;
          if (x < gMinX) gMinX = x;
          if (x > gMaxX) gMaxX = x;
          if (y < gMinY) gMinY = y;
          if (y > gMaxY) gMaxY = y;
        }
      }
    }
    glyphBox = { minX: gMinX, maxX: gMaxX, minY: gMinY, maxY: gMaxY };

    if (mascotLoaded && mascotImg.naturalWidth > 0) {
      const spriteH = Math.max(48, Math.round(rows * (portrait ? 0.32 : 0.42)));
      const aspect = mascotImg.naturalWidth / mascotImg.naturalHeight;
      const spriteW = Math.max(36, Math.round(spriteH * aspect));
      sprite = extractMascotSprite(mascotImg, spriteW, spriteH);
    }

    palette = readThemePalette();
    rebuildStaticBg();
  };

  const drawShadow = (cx, cy, rx, ry, intensity) => {
    const { shadow32 } = palette;
    for (let dy = -ry; dy <= ry; dy += 1) {
      const py = cy + dy;
      if (py < 0 || py >= rows) continue;
      const by = (py & 7) * 8;
      const rowOff = py * cols;
      for (let dx = -rx; dx <= rx; dx += 1) {
        const px = cx + dx;
        if (px < 0 || px >= cols) continue;
        const dist = Math.hypot(dx / rx, dy / ry);
        if (dist > 1) continue;
        const density = (1 - dist * dist) * intensity;
        if (BAYER8[by + (px & 7)] < density) {
          buf32[rowOff + px] = shadow32;
        }
      }
    }
  };

  const render = (t) => {
    if (!cols || !rows || !buf32 || !baseBg32 || !glyphMask) return;

    buf32.set(baseBg32);

    const { glyphCore32, glyphMid32 } = palette;
    const { mascotX, footY, glyphCenterX } = layout;

    // Ground shadow softly underneath the floating 404 inside the mascot's FOV.
    if (!portrait && glyphBox.maxX > glyphBox.minX) {
      const gRx = Math.round((glyphBox.maxX - glyphBox.minX) * 0.42);
      const gRy = Math.max(3, Math.round(rows * 0.022));
      drawShadow(Math.round(glyphCenterX), footY + 1, gRx, gRy, 0.28);
    }

    // Bayer-dithered "404" directly inside the mascot's FOV cone.
    if (glyphBox.maxX >= glyphBox.minX) {
      const spanX = Math.max(glyphBox.maxX - glyphBox.minX, 1);
      const spanY = Math.max(glyphBox.maxY - glyphBox.minY, 1);
      for (let y = glyphBox.minY; y <= glyphBox.maxY; y += 1) {
        const by = (y & 7) * 8;
        const rowOff = y * cols;
        const vLocal = (y - glyphBox.minY) / spanY;
        for (let x = glyphBox.minX; x <= glyphBox.maxX; x += 1) {
          const idx = rowOff + x;
          if (!glyphMask[idx]) continue;
          const uLocal = (x - glyphBox.minX) / spanX;
          const threshold = BAYER8[by + (x & 7)];
          const wave = 0.5 + 0.5 * Math.sin(t * 1.05 + uLocal * 4.2 - vLocal * 2.6);
          const density = 0.66 + 0.22 * (1 - vLocal * 0.4) + 0.09 * wave;
          if (threshold < density) {
            buf32[idx] = (density - threshold < 0.16) ? glyphMid32 : glyphCore32;
          }
        }
      }
    }

    // Grounded shadow beneath the confused mascot (calm, no jumping).
    const shadowRx = Math.max(10, Math.round(sprite ? (sprite.maxX - sprite.minX) * 0.44 : cols * 0.07));
    const shadowRy = Math.max(3, Math.round(rows * 0.024));
    drawShadow(mascotX, footY, shadowRx, shadowRy, 0.64);

    // Ordered 8×8 Bayer dithered confused mascot staring right into the "404".
    if (sprite) {
      const sw = sprite.maxX - sprite.minX + 1;
      const sh = sprite.maxY - sprite.minY + 1;
      const originX = Math.round(mascotX - sw / 2);
      const originY = Math.round(footY - sh + 2);
      const { mascotRamp, mascotEyeShadow, mascotEyeWhite } = palette;
      const rampMax = mascotRamp.length - 1;

      for (let sy = sprite.minY; sy <= sprite.maxY; sy += 1) {
        const py = originY + (sy - sprite.minY);
        if (py < 0 || py >= rows) continue;
        const by = (py & 7) * 8;
        const dstRow = py * cols;
        const srcRow = sy * sprite.w;

        for (let sx = sprite.minX; sx <= sprite.maxX; sx += 1) {
          const sIdx = srcRow + sx;
          if (!sprite.mask[sIdx]) continue;
          const px = originX + (sx - sprite.minX);
          if (px < 0 || px >= cols) continue;

          const threshold = BAYER8[by + (px & 7)];
          const tVal = sprite.tone[sIdx];

          if (sprite.isEye[sIdx]) {
            buf32[dstRow + px] = tVal > threshold * 0.65 ? mascotEyeWhite : mascotEyeShadow;
          } else {
            const scaled = tVal * rampMax;
            const base = Math.min(rampMax - 1, Math.floor(scaled));
            const frac = scaled - base;
            buf32[dstRow + px] = mascotRamp[frac > threshold ? base + 1 : base];
          }
        }
      }
    }

    ctx.putImageData(imgData, 0, 0);
  };

  const frame = (now) => {
    if (!running) return;
    frameId = requestAnimationFrame(frame);
    const delta = Math.min((now - last) / 1000, 0.1);
    last = now;
    carry += delta;
    if (carry < 1 / 16) return;
    time += carry;
    carry = 0;
    render(time);
  };

  const start = () => {
    if (running || reduceMotion || saveData) return;
    if (!visible || document.hidden) return;
    running = true;
    last = performance.now();
    frameId = requestAnimationFrame(frame);
  };

  const stop = () => {
    running = false;
    if (frameId) cancelAnimationFrame(frameId);
    frameId = 0;
  };

  const sync = () => {
    if (visible && !document.hidden) start();
    else stop();
  };

  const scheduleBuild = () => {
    if (resizeFrame) return;
    resizeFrame = requestAnimationFrame(() => {
      resizeFrame = 0;
      build();
      render(time);
    });
  };

  let intersectionObserver = null;
  let resizeObserver = null;
  let tornDown = false;

  const teardown = () => {
    if (tornDown) return;
    tornDown = true;
    stop();
    if (resizeFrame) {
      cancelAnimationFrame(resizeFrame);
      resizeFrame = 0;
    }
    intersectionObserver?.disconnect();
    resizeObserver?.disconnect();
    window.removeEventListener('resize', scheduleBuild);
    document.removeEventListener('visibilitychange', sync);
    window.removeEventListener('thijnperd:themechange', onThemeChange);
  };

  const onThemeChange = () => {
    if (!canvas.isConnected) {
      teardown();
      return;
    }
    palette = readThemePalette();
    rebuildStaticBg();
    if (!running) render(time);
  };
  window.addEventListener('thijnperd:themechange', onThemeChange);

  mascotImg.onload = () => {
    mascotLoaded = true;
    if (!canvas.isConnected) return;
    build();
    render(time);
  };
  mascotImg.src = '/Little%20Pierre/mascot-confused.png';

  build();
  render(time);

  document.fonts?.ready.then(() => {
    if (!canvas.isConnected) return;
    build();
    render(time);
  });

  resizeObserver = 'ResizeObserver' in window ? new ResizeObserver(scheduleBuild) : null;
  if (resizeObserver) {
    resizeObserver.observe(canvas);
  } else {
    window.addEventListener('resize', scheduleBuild, { passive: true });
  }

  intersectionObserver = 'IntersectionObserver' in window
    ? new IntersectionObserver(
      (entries) => {
        if (!canvas.isConnected) {
          teardown();
          return;
        }
        visible = entries[0]?.isIntersecting ?? true;
        sync();
      },
      { threshold: 0 },
    )
    : null;
  if (intersectionObserver) intersectionObserver.observe(canvas);

  document.addEventListener('visibilitychange', sync);
  start();
}

initNotFoundSignal(document.querySelector('[data-notfound-canvas]'));
