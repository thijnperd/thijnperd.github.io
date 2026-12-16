// Ordered 8×8 Bayer dithered mountain range for the site footer horizon.
// Renders three sculpted alpine ridge layers with directional sunlit/shadow facets
// over a transparent sky so the oversized footer wordmark peeks cleanly behind the peaks.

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

function readPalette() {
  const styles = getComputedStyle(document.documentElement);
  const isNight = document.documentElement.dataset.scheme === 'night';
  const paper = parseCssColor(styles.getPropertyValue('--paper'), isNight ? [9, 13, 20] : [228, 233, 228]);
  const accent = parseCssColor(styles.getPropertyValue('--accent'), isNight ? [126, 178, 245] : [15, 102, 82]);
  const hi = parseCssColor(styles.getPropertyValue('--portrait-hi'), isNight ? [207, 226, 250] : [200, 230, 216]);
  const lo = parseCssColor(styles.getPropertyValue('--portrait-lo'), isNight ? [16, 31, 51] : [17, 60, 51]);

  if (isNight) {
    // Crisp moonlit alpine ridges on deep night sky.
    const c0 = mixRgb(paper, lo, 0.45);
    const c1 = mixRgb(lo, accent, 0.22);
    const c2 = mixRgb(lo, accent, 0.48);
    const c3 = mixRgb(accent, hi, 0.45);
    const c4 = mixRgb(hi, [242, 248, 255], 0.55);
    return [c0, c1, c2, c3, c4].map((c) => packRgba(c[0], c[1], c[2], 255));
  }

  // Sunlit snowy alpine peaks tinted harmoniously with the live time-of-day palette.
  const snowWhite = [248, 251, 252];
  const coolTint = mixRgb(hi, [212, 228, 244], 0.48);
  const c0 = mixRgb(lo, accent, 0.28);
  const c1 = mixRgb(lo, coolTint, 0.42);
  const c2 = mixRgb(accent, coolTint, 0.68);
  const c3 = mixRgb(coolTint, snowWhite, 0.56);
  const c4 = mixRgb(paper, snowWhite, 0.78);
  return [c0, c1, c2, c3, c4].map((c) => packRgba(c[0], c[1], c[2], 255));
}

// Sculpted peak layout: each ridge is a sum of sharp-crested triangular peaks
// with secondary shoulders so each mountain catches light on its left slope and
// casts a crisp dithered shadow down its right face.
const LAYERS = [
  {
    // Far alpine range (soft misty horizon peaks)
    base: 0.54,
    lightBias: 0.72,
    contrast: 0.28,
    peaks: [
      { cx: 0.08, h: 0.28, w: 0.24 },
      { cx: 0.29, h: 0.34, w: 0.26 },
      { cx: 0.53, h: 0.38, w: 0.28 },
      { cx: 0.77, h: 0.31, w: 0.25 },
      { cx: 0.94, h: 0.26, w: 0.22 },
    ],
  },
  {
    // Mid-range sculpted peaks overlapping the wordmark
    base: 0.68,
    lightBias: 0.62,
    contrast: 0.42,
    peaks: [
      { cx: 0.03, h: 0.32, w: 0.22 },
      { cx: 0.21, h: 0.42, w: 0.24 },
      { cx: 0.44, h: 0.48, w: 0.27 },
      { cx: 0.68, h: 0.39, w: 0.23 },
      { cx: 0.87, h: 0.45, w: 0.25 },
    ],
  },
  {
    // Foreground bold snow ridges framing the bottom edge
    base: 0.82,
    lightBias: 0.56,
    contrast: 0.52,
    peaks: [
      { cx: 0.11, h: 0.46, w: 0.24 },
      { cx: 0.35, h: 0.36, w: 0.21 },
      { cx: 0.58, h: 0.43, w: 0.25 },
      { cx: 0.82, h: 0.50, w: 0.27 },
      { cx: 1.01, h: 0.34, w: 0.20 },
    ],
  },
];

function evalLayer(layer, u) {
  let maxPeak = 0;
  let dominantSlope = 0;
  let dominantPeak = null;

  for (let i = 0; i < layer.peaks.length; i += 1) {
    const p = layer.peaks[i];
    const dx = u - p.cx;
    const adx = Math.abs(dx) / p.w;
    if (adx >= 1.15) continue;
    // Softened ridge crest: slightly rounded peak tip with faceted flanks.
    const t = Math.max(0, 1 - adx);
    const height = p.h * (t * t * (1.35 - 0.35 * t));
    if (height > maxPeak) {
      maxPeak = height;
      dominantPeak = p;
      dominantSlope = dx >= 0 ? 1 : -1;
    }
  }

  // Fine natural rock/snow undulation along the ridge.
  const ripple =
    Math.sin(u * 23.0 + layer.base * 11.0) * 0.014 +
    Math.sin(u * 51.0 - layer.base * 7.0) * 0.006;
  const ridgeY = layer.base - maxPeak + ripple;
  return { ridgeY, dominantSlope, dominantPeak };
}

function renderMountains(canvas) {
  const ctx = canvas.getContext('2d', { alpha: true });
  if (!ctx) return;

  const rect = canvas.getBoundingClientRect();
  const width = Math.max(rect.width || 640, 200);
  const height = Math.max(rect.height || 180, 96);
  const cell = width < 640 ? 2 : 3;
  const cols = Math.max(120, Math.round(width / cell));
  const rows = Math.max(48, Math.round(height / cell));

  canvas.width = cols;
  canvas.height = rows;

  const img = ctx.createImageData(cols, rows);
  const buf32 = new Uint32Array(img.data.buffer);
  const palette = readPalette();
  const levels = palette.length - 1;

  // Precompute ridgelines & slope info per column for all 3 layers.
  const layerCols = LAYERS.map((layer) => {
    const ridgeYs = new Float32Array(cols);
    const slopes = new Float32Array(cols);
    const peakXs = new Float32Array(cols);
    for (let x = 0; x < cols; x += 1) {
      const u = x / Math.max(cols - 1, 1);
      const res = evalLayer(layer, u);
      ridgeYs[x] = res.ridgeY;
      slopes[x] = res.dominantSlope;
      peakXs[x] = res.dominantPeak ? res.dominantPeak.cx : u;
    }
    return { layer, ridgeYs, slopes, peakXs };
  });

  const denomY = Math.max(rows - 1, 1);

  for (let y = 0; y < rows; y += 1) {
    const v = y / denomY;
    const by = (y & 7) * 8;
    const rowOff = y * cols;

    for (let x = 0; x < cols; x += 1) {
      // Find the frontmost (last) mountain layer covering (x, y).
      let hit = -1;
      for (let l = LAYERS.length - 1; l >= 0; l -= 1) {
        if (v >= layerCols[l].ridgeYs[x]) {
          hit = l;
          break;
        }
      }
      if (hit === -1) continue;

      const { layer, ridgeYs, peakXs } = layerCols[hit];
      const depthBelowRidge = Math.max(0, v - ridgeYs[x]);
      const u = x / Math.max(cols - 1, 1);

      // Compute directional ridge lighting with a slightly curving ridge spine
      // descending from each summit so each peak reads as sculpted 3D terrain.
      const spineBend = Math.sin(depthBelowRidge * 14 + hit * 2.1) * 0.022 * depthBelowRidge * 4;
      const side = (u - (peakXs[x] + spineBend));
      const facet = Math.tanh(side * 28); // -1 sunlit left slope, +1 shaded right slope

      // Local slope derivative reinforces sunlit vs shaded faces.
      const prevY = ridgeYs[Math.max(0, x - 1)];
      const nextY = ridgeYs[Math.min(cols - 1, x + 1)];
      const deriv = (nextY - prevY) * cols * 0.065;

      // Snow crest highlight near the top of the ridge, softly darkening into the valley.
      const crest = Math.exp(-depthBelowRidge * 10.5);
      const mistBottom = Math.pow(Math.max(0, (v - 0.72) / 0.28), 1.4) * 0.26;

      let tone =
        layer.lightBias -
        facet * layer.contrast * 0.55 -
        Math.max(-0.35, Math.min(0.35, deriv)) * 0.28 +
        crest * 0.24 -
        depthBelowRidge * 0.22 +
        mistBottom;

      // Subtle atmospheric perspective: distant ridge is brighter/softer.
      if (hit === 0) tone = tone * 0.7 + 0.26;
      else if (hit === 1) tone = tone * 0.85 + 0.10;

      tone = Math.min(Math.max(tone, 0), 1);

      // Quantize cleanly through the 8×8 Bayer threshold matrix.
      const threshold = BAYER8[by + (x & 7)];
      const scaled = tone * levels;
      const baseIdx = Math.min(levels - 1, Math.floor(scaled));
      const frac = scaled - baseIdx;
      const idx = frac > threshold ? baseIdx + 1 : baseIdx;
      buf32[rowOff + x] = palette[idx];
    }
  }

  ctx.putImageData(img, 0, 0);
}

export function initFooterMountains() {
  const canvases = [...document.querySelectorAll('[data-footer-mountains]')];
  if (canvases.length === 0) return () => {};

  let resizeRaf = 0;
  const drawAll = () => {
    for (const canvas of canvases) {
      if (canvas.isConnected) renderMountains(canvas);
    }
  };

  const scheduleDraw = () => {
    if (resizeRaf) return;
    resizeRaf = requestAnimationFrame(() => {
      resizeRaf = 0;
      drawAll();
    });
  };

  drawAll();

  const onTheme = () => drawAll();
  window.addEventListener('thijnperd:themechange', onTheme);

  const ro = 'ResizeObserver' in window ? new ResizeObserver(scheduleDraw) : null;
  if (ro) {
    for (const canvas of canvases) ro.observe(canvas);
  } else {
    window.addEventListener('resize', scheduleDraw, { passive: true });
  }

  return () => {
    if (resizeRaf) cancelAnimationFrame(resizeRaf);
    window.removeEventListener('thijnperd:themechange', onTheme);
    if (ro) ro.disconnect();
    else window.removeEventListener('resize', scheduleDraw);
  };
}
