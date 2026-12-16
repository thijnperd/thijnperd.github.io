// Live 8×8 Bayer dithered 404 stage featuring the dithered mascot over a
// theme-aware halftone 404 backdrop, architectural '+' grid, and interactive hop.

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

// Curated 6-tone electric cobalt/sky/white Bayer palette for the mascot so its
// glossy 3D shading and crisp white pill eyes translate into tactile halftone dots.
const MASCOT_BLUE_RAMP = [
  packRgba(12, 42, 128, 255),
  packRgba(24, 78, 202, 255),
  packRgba(40, 118, 246, 255),
  packRgba(92, 164, 255, 255),
  packRgba(172, 212, 255, 255),
];
const MASCOT_EYE_SHADOW = packRgba(198, 216, 242, 255);
const MASCOT_EYE_WHITE = packRgba(248, 252, 255, 255);

function readThemePalette() {
  const styles = getComputedStyle(document.documentElement);
  const isNight = document.documentElement.dataset.scheme === 'night';
  const paper = parseCssColor(styles.getPropertyValue('--paper'), isNight ? [9, 13, 20] : [228, 233, 228]);
  const ink = parseCssColor(styles.getPropertyValue('--ink'), isNight ? [232, 237, 245] : [17, 24, 21]);
  const accent = parseCssColor(styles.getPropertyValue('--accent'), isNight ? [126, 178, 245] : [15, 102, 82]);

  const gridDot = mixRgb(paper, ink, isNight ? 0.2 : 0.16);
  const glyphTone = mixRgb(paper, ink, isNight ? 0.17 : 0.13);
  const glyphEdge = mixRgb(paper, accent, isNight ? 0.42 : 0.36);
  const shadowTone = mixRgb(paper, ink, isNight ? 0.32 : 0.28);
  const waveTone = mixRgb(paper, accent, isNight ? 0.32 : 0.24);

  return {
    paper32: packRgba(paper[0], paper[1], paper[2], 255),
    ink32: packRgba(ink[0], ink[1], ink[2], 255),
    accent32: packRgba(accent[0], accent[1], accent[2], 255),
    gridDot32: packRgba(gridDot[0], gridDot[1], gridDot[2], 255),
    glyph32: packRgba(glyphTone[0], glyphTone[1], glyphTone[2], 255),
    glyphEdge32: packRgba(glyphEdge[0], glyphEdge[1], glyphEdge[2], 255),
    shadow32: packRgba(shadowTone[0], shadowTone[1], shadowTone[2], 255),
    wave32: packRgba(waveTone[0], waveTone[1], waveTone[2], 255),
  };
}

/**
 * Sample the loaded mascot image into a compact grid, flood-fill away the outer
 * white + crosshair background (preserving the white eyes inside the blue body),
 * and store per-pixel { mask, tone, isEye } for fast ordered Bayer rendering.
 */
function extractMascotSprite(img, targetW, targetH) {
  const off = document.createElement('canvas');
  off.width = targetW;
  off.height = targetH;
  const octx = off.getContext('2d', { willReadFrequently: true });
  octx.clearRect(0, 0, targetW, targetH);

  // Crop slightly to focus tightly on the mascot figure (skip outer empty grid margin).
  const sx = Math.round(img.naturalWidth * 0.14);
  const sy = Math.round(img.naturalHeight * 0.14);
  const sw = Math.round(img.naturalWidth * 0.72);
  const sh = Math.round(img.naturalHeight * 0.74);
  octx.drawImage(img, sx, sy, sw, sh, 0, 0, targetW, targetH);

  const data = octx.getImageData(0, 0, targetW, targetH).data;
  const total = targetW * targetH;
  const isBg = new Uint8Array(total);
  const queue = new Int32Array(total);
  let head = 0;
  let tail = 0;

  const looksLikeBackdrop = (idx) => {
    const o = idx * 4;
    const r = data[o];
    const g = data[o + 1];
    const b = data[o + 2];
    const blueLead = b - Math.max(r, g);
    const luma = (r * 0.299 + g * 0.587 + b * 0.114) / 255;
    // The backdrop and '+' marks are neutral white/light-gray; the mascot is vivid blue.
    return blueLead < 26 && luma > 0.62;
  };

  const enqueue = (idx) => {
    if (isBg[idx]) return;
    if (!looksLikeBackdrop(idx)) return;
    isBg[idx] = 1;
    queue[tail++] = idx;
  };

  // Seed flood-fill from all four outer borders so interior white eyes stay untouched.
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

  // Peel 1px of soft bright anti-aliased fringe along the silhouette so dark mode has zero halo.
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
        if (b - r < 48 && luma > 0.66) fringe[idx] = 1;
      }
    }
  }
  for (let i = 0; i < total; i += 1) {
    if (fringe[i]) isBg[i] = 1;
  }

  // Compute tight bounding box and normalized shading/eye classification.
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

      // White pill eyes sit inside the blue body with very low saturation and high brightness.
      if (sat < 0.28 && luma > 0.62) {
        isEye[idx] = 1;
        tone[idx] = Math.min(1, Math.max(0, (luma - 0.62) / 0.34));
      } else {
        // Stretch blue body shading nicely across the 5-step Bayer ramp.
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
  let imgData = null;
  let buf32 = null;
  let glyphMask = null;
  let sprite = null;
  let palette = readThemePalette();

  let frameId = 0;
  let last = 0;
  let carry = 0;
  let time = 0;
  let hopAge = 10;
  let visible = true;
  let running = false;
  let resizeFrame = 0;

  // Load the user's mascot image once and rebuild the sprite whenever canvas resizes.
  const mascotImg = new Image();
  mascotImg.decoding = 'async';
  let mascotLoaded = false;

  const build = () => {
    const rect = canvas.getBoundingClientRect();
    const cssW = Math.max(rect.width || 480, 220);
    const cssH = Math.max(rect.height || 360, 200);
    const cell = cssW < 520 ? 3 : 3.5;
    cols = Math.max(96, Math.round(cssW / cell));
    rows = Math.max(76, Math.round(cssH / cell));

    canvas.width = cols;
    canvas.height = rows;
    imgData = ctx.createImageData(cols, rows);
    buf32 = new Uint32Array(imgData.data.buffer);

    // Rasterize giant "404" background watermark into a binary mask.
    const glyph = document.createElement('canvas');
    glyph.width = cols;
    glyph.height = rows;
    const g = glyph.getContext('2d', { willReadFrequently: true });
    let size = Math.min(rows * 0.72, 92);
    g.font = `600 ${size}px "Clash Display", "Cabinet Grotesk", sans-serif`;
    const measured = g.measureText('404').width || 1;
    const target = cols * 0.84;
    if (measured > target) {
      size *= target / measured;
      g.font = `600 ${size}px "Clash Display", "Cabinet Grotesk", sans-serif`;
    }
    g.textAlign = 'center';
    g.textBaseline = 'middle';
    g.fillStyle = '#fff';
    g.fillText('404', cols / 2, rows * 0.45);
    const gData = g.getImageData(0, 0, cols, rows).data;
    glyphMask = new Uint8Array(cols * rows);
    for (let i = 0; i < glyphMask.length; i += 1) {
      glyphMask[i] = gData[i * 4 + 3] > 120 ? 1 : 0;
    }

    if (mascotLoaded && mascotImg.naturalWidth > 0) {
      const spriteH = Math.max(44, Math.round(rows * 0.72));
      const aspect = (mascotImg.naturalWidth * 0.72) / (mascotImg.naturalHeight * 0.74);
      const spriteW = Math.max(36, Math.round(spriteH * aspect));
      sprite = extractMascotSprite(mascotImg, spriteW, spriteH);
    }

    palette = readThemePalette();
  };

  const render = (t) => {
    if (!cols || !rows || !buf32 || !glyphMask) return;

    const { paper32, gridDot32, glyph32, glyphEdge32, shadow32, wave32, accent32 } = palette;
    const denomX = Math.max(cols - 1, 1);
    const denomY = Math.max(rows - 1, 1);

    // Cheerful springy hop when clicked + gentle idle bob.
    const hopActive = hopAge < 0.7;
    const hopPhase = hopActive ? hopAge / 0.7 : 0;
    const hopLift = hopActive ? Math.sin(hopPhase * Math.PI) * rows * 0.12 : 0;
    const idleBob = reduceMotion ? 0 : Math.sin(t * 2.2) * 1.6;
    const liftPx = Math.round(hopLift + idleBob);

    // 1. Background: architectural '+' grid + subtle Bayer dithered 404 watermark + horizon wave.
    const gridSpacing = 12;
    for (let y = 0; y < rows; y += 1) {
      const v = y / denomY;
      const by = (y & 7) * 8;
      const rowOff = y * cols;
      const gy = y % gridSpacing;
      const waveHeight = 0.8 + 0.03 * Math.sin(t * 0.85) + 0.02 * Math.cos(y * 0.08);

      for (let x = 0; x < cols; x += 1) {
        const idx = rowOff + x;
        const threshold = BAYER8[by + (x & 7)];
        const u = x / denomX;
        let col32 = paper32;

        // Subtle '+' crosshairs echoing the mascot's studio grid.
        const gx = x % gridSpacing;
        if (
          (gx === 6 && gy >= 5 && gy <= 7) ||
          (gy === 6 && gx >= 5 && gx <= 7)
        ) {
          col32 = gridDot32;
        }

        // Subtle animated bottom halftone floor horizon.
        const floorRidge = waveHeight + Math.sin(u * 7.0 + t * 0.6) * 0.025;
        if (v > floorRidge) {
          const d = Math.min(1, (v - floorRidge) / (1 - floorRidge + 0.01));
          const density = 0.08 + d * 0.48;
          if (threshold < density) col32 = wave32;
        }

        // Giant dithered "404" watermark behind the mascot.
        if (glyphMask[idx]) {
          const shimmer = 0.5 + 0.5 * Math.sin(t * 1.1 + u * 5.2 - v * 3.0);
          const density = 0.34 + shimmer * 0.24;
          if (threshold < density) {
            col32 = density - threshold < 0.11 ? glyphEdge32 : glyph32;
          }
        }

        // Click hop radial dither ring pulse.
        if (hopActive) {
          const dx = (u - 0.5) * (cols / rows);
          const dy = v - 0.82;
          const dist = Math.hypot(dx, dy);
          const ringR = hopPhase * 0.65;
          const band = Math.abs(dist - ringR);
          if (band < 0.045 && threshold < (1 - hopPhase) * 0.85) {
            col32 = accent32;
          }
        }

        buf32[idx] = col32;
      }
    }

    // 2. Dithered elliptical ground shadow beneath the mascot's feet.
    const footY = Math.round(rows * 0.83);
    const shadowScale = 1 - Math.min(0.32, (hopLift + Math.max(0, idleBob)) / (rows * 0.32));
    const shadowRx = Math.max(10, Math.round(cols * 0.14 * shadowScale));
    const shadowRy = Math.max(3, Math.round(rows * 0.038 * shadowScale));
    const centerX = Math.round(cols * 0.5);

    for (let dy = -shadowRy; dy <= shadowRy; dy += 1) {
      const py = footY + dy;
      if (py < 0 || py >= rows) continue;
      const by = (py & 7) * 8;
      const rowOff = py * cols;
      for (let dx = -shadowRx; dx <= shadowRx; dx += 1) {
        const px = centerX + dx;
        if (px < 0 || px >= cols) continue;
        const dist = Math.hypot(dx / shadowRx, dy / shadowRy);
        if (dist > 1) continue;
        const density = (1 - dist * dist) * 0.72 * shadowScale;
        if (BAYER8[by + (px & 7)] < density) {
          buf32[rowOff + px] = shadow32;
        }
      }
    }

    // 3. Ordered 8×8 Bayer dithered mascot sprite.
    if (sprite) {
      const sw = sprite.maxX - sprite.minX + 1;
      const sh = sprite.maxY - sprite.minY + 1;
      const originX = Math.round(centerX - sw / 2);
      const originY = Math.round(footY - sh + 2 - liftPx);
      const rampMax = MASCOT_BLUE_RAMP.length - 1;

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
            buf32[dstRow + px] = tVal > threshold * 0.65 ? MASCOT_EYE_WHITE : MASCOT_EYE_SHADOW;
          } else {
            const scaled = tVal * rampMax;
            const base = Math.min(rampMax - 1, Math.floor(scaled));
            const frac = scaled - base;
            buf32[dstRow + px] = MASCOT_BLUE_RAMP[frac > threshold ? base + 1 : base];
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
    if (carry < 1 / 30) return;
    time += carry;
    if (hopAge < 10) hopAge += carry;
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

  const onCanvasClick = () => {
    hopAge = 0;
    if (!running) render(time);
  };
  canvas.addEventListener('click', onCanvasClick);

  const onThemeChange = () => {
    if (!canvas.isConnected) {
      stop();
      window.removeEventListener('thijnperd:themechange', onThemeChange);
      return;
    }
    palette = readThemePalette();
    if (!running) render(time);
  };
  window.addEventListener('thijnperd:themechange', onThemeChange);

  mascotImg.onload = () => {
    mascotLoaded = true;
    if (!canvas.isConnected) return;
    build();
    render(time);
  };
  mascotImg.src = '/mascot-404.jpg';

  build();
  render(time);

  document.fonts?.ready.then(() => {
    if (!canvas.isConnected) return;
    build();
    render(time);
  });

  const resizeObserver = 'ResizeObserver' in window ? new ResizeObserver(scheduleBuild) : null;
  if (resizeObserver) {
    resizeObserver.observe(canvas);
  } else {
    window.addEventListener('resize', scheduleBuild, { passive: true });
  }

  if (reduceMotion || saveData) return;

  const intersectionObserver = 'IntersectionObserver' in window
    ? new IntersectionObserver(
      (entries) => {
        if (!canvas.isConnected) {
          stop();
          intersectionObserver.disconnect();
          resizeObserver?.disconnect();
          document.removeEventListener('visibilitychange', sync);
          window.removeEventListener('thijnperd:themechange', onThemeChange);
          canvas.removeEventListener('click', onCanvasClick);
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
