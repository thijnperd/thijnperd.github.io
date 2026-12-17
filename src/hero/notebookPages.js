import * as THREE from 'three';
import { drawDeterministicDoodles } from './notebookDoodles.js';

/**
 * Notebook Page Registry
 *
 * Adding a new page requires no code changes:
 * 1. Drop an image file (.png, .webp, .jpg, .jpeg, .avif) into `src/hero/notebook-pages/`.
 * 2. Name it with a numeric prefix to control order (e.g. `03-sketch.webp`).
 *    Transparent PNGs/WebPs are centered directly; flat white backgrounds are removed automatically.
 * 3. Optional per-page tuning can be added in `PAGE_OVERRIDES` below by filename stem.
 * 4. A final interactive dot-grid sketch page is always appended automatically.
 */

const PAGE_MODULES = import.meta.glob('./notebook-pages/*.{png,webp,jpg,jpeg,avif}', {
  eager: true,
  import: 'default',
});

const PAGE_OVERRIDES = {
  '01-antigravity': {
    scale: 1.0,
    doodleDensity: 0.96,
    caption: 'study 01 · antigravity',
    note: 'prism scribble · hand-drawn',
    href: '/writing/dithering-the-hero/',
  },
  '02-green-mark': {
    scale: 1.0,
    doodleDensity: 0.96,
    caption: 'study 02 · freebuff',
    note: 'felt-tip on cotton paper',
    href: '#work',
  },
  '03-chatgpt': {
    scale: 1.0,
    doodleDensity: 0.96,
    caption: 'study 03 · ChatGPT',
    note: 'interlocking loops',
  },
};

export const PAGE_WIDTH = 640;
export const PAGE_HEIGHT = 880;

const PAPER_BG = '#f2ebdb';
const SKETCH_STORAGE_KEY = 'thijnperd:notebook-sketch:v1';
const MAX_STORED_STROKES = 200;
const MAX_STORED_POINTS = 8000;
const MONO = "'IBM Plex Mono', ui-monospace, monospace";

function seededRandom(seed) {
  let s = seed >>> 0 || 1;
  return () => {
    s = (s * 1664525 + 1013904223) >>> 0;
    return s / 4294967296;
  };
}

function hashString(str) {
  let h = 2166136261;
  for (let i = 0; i < str.length; i += 1) {
    h ^= str.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return h >>> 0;
}

function paintPaperBase(ctx, { spineSide = 'left', seed = 23 } = {}) {
  const w = ctx.canvas.width;
  const h = ctx.canvas.height;

  ctx.fillStyle = PAPER_BG;
  ctx.fillRect(0, 0, w, h);

  // Spine gutter shadow.
  const gutterW = 76;
  const gutter = spineSide === 'left'
    ? ctx.createLinearGradient(0, 0, gutterW, 0)
    : ctx.createLinearGradient(w, 0, w - gutterW, 0);
  gutter.addColorStop(0, 'rgba(98, 79, 54, 0.27)');
  gutter.addColorStop(0.45, 'rgba(98, 79, 54, 0.09)');
  gutter.addColorStop(1, 'rgba(98, 79, 54, 0)');
  ctx.fillStyle = gutter;
  ctx.fillRect(spineSide === 'left' ? 0 : w - gutterW, 0, gutterW, h);

  // Soft page edge shading so the paper reads curved and tactile.
  const vignette = ctx.createRadialGradient(w * 0.5, h * 0.5, 160, w * 0.5, h * 0.5, 640);
  vignette.addColorStop(0, 'rgba(255, 255, 255, 0.13)');
  vignette.addColorStop(1, 'rgba(104, 84, 58, 0.15)');
  ctx.fillStyle = vignette;
  ctx.fillRect(0, 0, w, h);

  const rand = seededRandom(seed);
  for (let i = 0; i < 1800; i += 1) {
    const x = rand() * w;
    const y = rand() * h;
    ctx.fillStyle = rand() > 0.45
      ? `rgba(255,255,255,${(0.05 + rand() * 0.08).toFixed(3)})`
      : `rgba(104,88,62,${(0.03 + rand() * 0.05).toFixed(3)})`;
    ctx.fillRect(x, y, 1 + rand() * 1.4, 1 + rand() * 1.3);
  }
}

function addPaperTooth(ctx, seed) {
  const w = ctx.canvas.width;
  const h = ctx.canvas.height;
  const rand = seededRandom(seed ^ 0x517cc1b7);
  for (let i = 0; i < 2000; i += 1) {
    const x = rand() * w;
    const y = rand() * h;
    ctx.fillStyle = rand() > 0.48
      ? `rgba(255,255,255,${(0.04 + rand() * 0.07).toFixed(3)})`
      : `rgba(92,76,54,${(0.025 + rand() * 0.05).toFixed(3)})`;
    ctx.fillRect(x, y, 1 + rand() * 1.5, 1 + rand() * 1.3);
  }
}

// Runtime safety fallback: if someone drops a raw JPG or white-background PNG
// into `src/hero/notebook-pages/`, strip the flat white background and unmix
// color channels so anti-aliased strokes blend cleanly onto cream paper.
function prepareArtworkSource(img, forceRemoveBg) {
  const w = img.naturalWidth || img.width;
  const h = img.naturalHeight || img.height;
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d', { willReadFrequently: true });
  ctx.drawImage(img, 0, 0, w, h);

  const imgData = ctx.getImageData(0, 0, w, h);
  const d = imgData.data;

  const cornerOffsets = [
    0,
    (w - 1) * 4,
    (h - 1) * w * 4,
    ((h - 1) * w + (w - 1)) * 4,
  ];
  const cornersWhite = cornerOffsets.every(
    (idx) => d[idx + 3] > 240 && Math.min(d[idx], d[idx + 1], d[idx + 2]) > 220,
  );

  if (forceRemoveBg || (forceRemoveBg === undefined && cornersWhite)) {
    const bgR = Math.max(240, (d[0] + d[(w - 1) * 4]) * 0.5) / 255;
    const bgG = Math.max(240, (d[1] + d[(w - 1) * 4 + 1]) * 0.5) / 255;
    const bgB = Math.max(240, (d[2] + d[(w - 1) * 4 + 2]) * 0.5) / 255;

    for (let i = 0; i < d.length; i += 4) {
      const r = Math.min(1, d[i] / 255 / bgR);
      const g = Math.min(1, d[i + 1] / 255 / bgG);
      const b = Math.min(1, d[i + 2] / 255 / bgB);
      const aRaw = Math.max(0, Math.min(1, 1 - Math.min(r, g, b)));
      const alpha = Math.max(0, Math.min(1, (aRaw - 0.035) / (0.7 - 0.035)));
      if (alpha <= 0.001) {
        d[i] = 0;
        d[i + 1] = 0;
        d[i + 2] = 0;
        d[i + 3] = 0;
      } else {
        const denom = Math.max(alpha, aRaw, 0.001);
        d[i] = Math.round(Math.max(0, Math.min(1, 1 - (1 - r) / denom)) * 255);
        d[i + 1] = Math.round(Math.max(0, Math.min(1, 1 - (1 - g) / denom)) * 255);
        d[i + 2] = Math.round(Math.max(0, Math.min(1, 1 - (1 - b) / denom)) * 255);
        d[i + 3] = Math.round(alpha * 255);
      }
    }
    ctx.putImageData(imgData, 0, 0);
  }

  // Tight bounding box around opaque pixels for optical centering.
  let minX = w;
  let minY = h;
  let maxX = -1;
  let maxY = -1;
  for (let y = 0; y < h; y += 1) {
    const row = y * w * 4;
    for (let x = 0; x < w; x += 1) {
      if (d[row + x * 4 + 3] > 20) {
        if (x < minX) minX = x;
        if (x > maxX) maxX = x;
        if (y < minY) minY = y;
        if (y > maxY) maxY = y;
      }
    }
  }

  if (maxX < minX || maxY < minY) {
    return { canvas, sx: 0, sy: 0, sw: w, sh: h };
  }

  const pad = 2;
  const sx = Math.max(0, minX - pad);
  const sy = Math.max(0, minY - pad);
  const ex = Math.min(w, maxX + 1 + pad);
  const ey = Math.min(h, maxY + 1 + pad);
  return { canvas, sx, sy, sw: ex - sx, sh: ey - sy };
}

function renderArtworkLayer(sourceInfo, { scale = 1, tilt = 0 } = {}) {
  const artworkCanvas = document.createElement('canvas');
  artworkCanvas.width = PAGE_WIDTH;
  artworkCanvas.height = PAGE_HEIGHT;
  const actx = artworkCanvas.getContext('2d');

  const maxW = 336 * scale;
  const maxH = 384 * scale;
  const fit = Math.min(maxW / Math.max(1, sourceInfo.sw), maxH / Math.max(1, sourceInfo.sh));
  const dw = sourceInfo.sw * fit;
  const dh = sourceInfo.sh * fit;

  const centerX = PAGE_WIDTH * 0.53;
  const centerY = PAGE_HEIGHT * 0.49;

  actx.save();
  actx.translate(centerX, centerY);
  actx.rotate(tilt);
  actx.drawImage(
    sourceInfo.canvas,
    sourceInfo.sx,
    sourceInfo.sy,
    sourceInfo.sw,
    sourceInfo.sh,
    -dw * 0.5,
    -dh * 0.5,
    dw,
    dh,
  );
  actx.restore();

  return artworkCanvas;
}

function renderBleedThrough(versoCtx, inkCanvas) {
  const bw = 160;
  const bh = 220;
  const blurCanvas = document.createElement('canvas');
  blurCanvas.width = bw;
  blurCanvas.height = bh;
  const bctx = blurCanvas.getContext('2d');
  bctx.drawImage(inkCanvas, 0, 0, bw, bh);

  versoCtx.save();
  versoCtx.translate(PAGE_WIDTH, 0);
  versoCtx.scale(-1, 1);
  versoCtx.globalAlpha = 0.065;
  versoCtx.drawImage(blurCanvas, 0, 0, PAGE_WIDTH, PAGE_HEIGHT);
  versoCtx.restore();
}

function drawVersoMarginalia(versoCtx, { caption, note }) {
  if (!caption && !note) return;
  versoCtx.save();
  const x = 36;
  const y = PAGE_HEIGHT - 44;

  versoCtx.strokeStyle = 'rgba(74, 62, 46, 0.24)';
  versoCtx.lineWidth = 1.2;
  versoCtx.beginPath();
  versoCtx.moveTo(x, y - 16);
  versoCtx.lineTo(x + 92, y - 16);
  versoCtx.stroke();

  if (caption) {
    versoCtx.font = `500 12px ${MONO}`;
    versoCtx.fillStyle = 'rgba(54, 45, 34, 0.58)';
    versoCtx.textAlign = 'left';
    versoCtx.fillText(caption, x, y);
  }
  if (note) {
    versoCtx.font = `400 11px ${MONO}`;
    versoCtx.fillStyle = 'rgba(74, 62, 46, 0.42)';
    versoCtx.textAlign = 'left';
    versoCtx.fillText(note, x, y + 17);
  }
  versoCtx.restore();
}

function drawFolio(ctx, index) {
  ctx.save();
  ctx.font = `500 13px ${MONO}`;
  ctx.fillStyle = 'rgba(74, 62, 46, 0.34)';
  ctx.textAlign = 'right';
  ctx.fillText(String(index + 1).padStart(2, '0'), PAGE_WIDTH - 26, PAGE_HEIGHT - 20);
  ctx.restore();
}

function composeImageRecto(entry, progress) {
  const { rectoCtx, paperCanvas, doodleCanvas, artworkCanvas, recto } = entry;
  if (!paperCanvas || !doodleCanvas || !artworkCanvas) return;

  rectoCtx.drawImage(paperCanvas, 0, 0);

  if (progress >= 0.995) {
    rectoCtx.drawImage(doodleCanvas, 0, 0);
  } else if (progress > 0.02) {
    const cx = PAGE_WIDTH * 0.53;
    const cy = PAGE_HEIGHT * 0.49;
    const radius = 90 + progress * 470;
    rectoCtx.save();
    rectoCtx.beginPath();
    rectoCtx.arc(cx, cy, radius, 0, Math.PI * 2);
    rectoCtx.clip();
    rectoCtx.globalAlpha = Math.min(1, progress * 1.4);
    rectoCtx.drawImage(doodleCanvas, 0, 0);
    rectoCtx.restore();
  }

  rectoCtx.globalAlpha = 0.96;
  rectoCtx.drawImage(artworkCanvas, 0, 0);
  rectoCtx.globalAlpha = 1;

  drawFolio(rectoCtx, entry.index);
  addPaperTooth(rectoCtx, entry.stemHash + 41);
  recto.needsUpdate = true;

  if (progress >= 0.995) {
    // Release intermediate layers once the ink reveal completes.
    entry.paperCanvas = null;
    entry.doodleCanvas = null;
    entry.artworkCanvas = null;
  }
}

/* Interactive blank sketch page (dot grid + localStorage persistence) */

function loadStoredSketch() {
  try {
    const raw = window.localStorage.getItem(SKETCH_STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    return parsed
      .filter((stroke) => Array.isArray(stroke) && stroke.length > 0)
      .slice(0, MAX_STORED_STROKES)
      .map((stroke) =>
        stroke
          .filter((pt) => Array.isArray(pt) && Number.isFinite(pt[0]) && Number.isFinite(pt[1]))
          .map(([u, v]) => [THREE.MathUtils.clamp(u, 0, 1), THREE.MathUtils.clamp(v, 0, 1)]),
      );
  } catch {
    return [];
  }
}

function saveStoredSketch(strokes) {
  try {
    let pts = 0;
    const capped = [];
    for (let i = Math.max(0, strokes.length - MAX_STORED_STROKES); i < strokes.length; i += 1) {
      const s = strokes[i];
      if (pts + s.length > MAX_STORED_POINTS) break;
      capped.push(s);
      pts += s.length;
    }
    window.localStorage.setItem(SKETCH_STORAGE_KEY, JSON.stringify(capped));
  } catch {
    /* ignore storage quota failures */
  }
}

function paintDotGrid(ctx) {
  ctx.save();
  ctx.fillStyle = 'rgba(84, 70, 52, 0.2)';
  for (let y = 44; y <= PAGE_HEIGHT - 44; y += 28) {
    for (let x = 76; x <= PAGE_WIDTH - 36; x += 28) {
      ctx.beginPath();
      ctx.arc(x, y, 1.35, 0, Math.PI * 2);
      ctx.fill();
    }
  }
  ctx.restore();
}

function drawStrokePolyline(ctx, stroke) {
  if (stroke.length === 0) return;
  ctx.save();
  ctx.strokeStyle = '#1d1b18';
  ctx.fillStyle = '#1d1b18';
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';
  ctx.lineWidth = 4.6;
  ctx.globalAlpha = 0.92;

  if (stroke.length === 1) {
    ctx.beginPath();
    ctx.arc(stroke[0][0] * PAGE_WIDTH, (1 - stroke[0][1]) * PAGE_HEIGHT, 2.3, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
    return;
  }

  ctx.beginPath();
  ctx.moveTo(stroke[0][0] * PAGE_WIDTH, (1 - stroke[0][1]) * PAGE_HEIGHT);
  for (let i = 1; i < stroke.length - 1; i += 1) {
    const x1 = stroke[i][0] * PAGE_WIDTH;
    const y1 = (1 - stroke[i][1]) * PAGE_HEIGHT;
    const x2 = stroke[i + 1][0] * PAGE_WIDTH;
    const y2 = (1 - stroke[i + 1][1]) * PAGE_HEIGHT;
    ctx.quadraticCurveTo(x1, y1, (x1 + x2) * 0.5, (y1 + y2) * 0.5);
  }
  const last = stroke[stroke.length - 1];
  ctx.lineTo(last[0] * PAGE_WIDTH, (1 - last[1]) * PAGE_HEIGHT);
  ctx.stroke();
  ctx.restore();
}

function createPageEntry(stem, url, index, maxAnisotropy) {
  const stemHash = hashString(stem);
  const override = PAGE_OVERRIDES[stem] || {};

  const rectoCanvas = document.createElement('canvas');
  rectoCanvas.width = PAGE_WIDTH;
  rectoCanvas.height = PAGE_HEIGHT;
  const rectoCtx = rectoCanvas.getContext('2d');
  paintPaperBase(rectoCtx, { spineSide: 'left', seed: stemHash + 17 });

  const versoCanvas = document.createElement('canvas');
  versoCanvas.width = PAGE_WIDTH;
  versoCanvas.height = PAGE_HEIGHT;
  const versoCtx = versoCanvas.getContext('2d');
  paintPaperBase(versoCtx, { spineSide: 'right', seed: stemHash + 31 });

  const recto = new THREE.CanvasTexture(rectoCanvas);
  recto.colorSpace = THREE.SRGBColorSpace;
  recto.anisotropy = maxAnisotropy;

  const verso = new THREE.CanvasTexture(versoCanvas);
  verso.colorSpace = THREE.SRGBColorSpace;
  verso.anisotropy = maxAnisotropy;

  return {
    id: stem,
    url,
    index,
    stemHash,
    override,
    isSketchPage: false,
    caption: override.caption || stem.replace(/^\d+-/, '').replace(/-/g, ' '),
    note: override.note || '',
    href: override.href || '',
    decoded: false,
    revealRequested: false,
    revealDone: false,
    revealProgress: 0,
    revealElapsed: 0,
    paperCanvas: null,
    doodleCanvas: null,
    artworkCanvas: null,
    rectoCanvas,
    rectoCtx,
    versoCanvas,
    versoCtx,
    recto,
    verso,
  };
}

function createSketchEntry(index, maxAnisotropy) {
  const rectoCanvas = document.createElement('canvas');
  rectoCanvas.width = PAGE_WIDTH;
  rectoCanvas.height = PAGE_HEIGHT;
  const rectoCtx = rectoCanvas.getContext('2d');

  const versoCanvas = document.createElement('canvas');
  versoCanvas.width = PAGE_WIDTH;
  versoCanvas.height = PAGE_HEIGHT;
  const versoCtx = versoCanvas.getContext('2d');
  paintPaperBase(versoCtx, { spineSide: 'right', seed: 991 });
  addPaperTooth(versoCtx, 997);

  const recto = new THREE.CanvasTexture(rectoCanvas);
  recto.colorSpace = THREE.SRGBColorSpace;
  recto.anisotropy = maxAnisotropy;

  const verso = new THREE.CanvasTexture(versoCanvas);
  verso.colorSpace = THREE.SRGBColorSpace;
  verso.anisotropy = maxAnisotropy;

  return {
    id: 'sketch-pad',
    index,
    isSketchPage: true,
    caption: 'sketchbook · open page',
    note: 'stored locally in browser',
    href: '',
    rectoCanvas,
    rectoCtx,
    versoCanvas,
    versoCtx,
    recto,
    verso,
  };
}

export function createNotebookPageStore({ maxAnisotropy = 4 } = {}) {
  const imageEntries = Object.entries(PAGE_MODULES)
    .sort(([a], [b]) => a.localeCompare(b, undefined, { numeric: true, sensitivity: 'base' }))
    .map(([path, url], index) => {
      const filename = path.split('/').pop() || `page-${index + 1}`;
      const stem = filename.replace(/\.[^.]+$/, '');
      return createPageEntry(stem, url, index, maxAnisotropy);
    });

  const sketchEntry = createSketchEntry(imageEntries.length, maxAnisotropy);
  const entries = [...imageEntries, sketchEntry];

  let strokes = loadStoredSketch();
  let activeStroke = null;
  let sketchListener = null;
  let disposed = false;

  function redrawSketchPage() {
    const { rectoCtx, recto, index } = sketchEntry;
    paintPaperBase(rectoCtx, { spineSide: 'left', seed: 701 });
    paintDotGrid(rectoCtx);

    if (strokes.length === 0 && !activeStroke) {
      rectoCtx.save();
      rectoCtx.font = `400 13px ${MONO}`;
      rectoCtx.fillStyle = 'rgba(74, 62, 46, 0.36)';
      rectoCtx.textAlign = 'center';
      rectoCtx.fillText('draw here with the pen', PAGE_WIDTH * 0.54, PAGE_HEIGHT * 0.52);
      rectoCtx.restore();
    } else {
      for (const s of strokes) drawStrokePolyline(rectoCtx, s);
      if (activeStroke) drawStrokePolyline(rectoCtx, activeStroke);
    }

    drawFolio(rectoCtx, index);
    addPaperTooth(rectoCtx, 733);
    recto.needsUpdate = true;
  }

  redrawSketchPage();

  for (const entry of imageEntries) {
    const img = new Image();
    img.decoding = 'async';
    img.src = entry.url;
    const decodePromise = typeof img.decode === 'function'
      ? img.decode().catch(() => new Promise((resolve, reject) => {
        if (img.complete && img.naturalWidth > 0) resolve();
        else {
          img.onload = resolve;
          img.onerror = reject;
        }
      }))
      : new Promise((resolve, reject) => {
        img.onload = resolve;
        img.onerror = reject;
      });

    decodePromise
      .then(() => {
        if (disposed) return;

        const sourceInfo = prepareArtworkSource(img, entry.override.removeWhiteBg);
        const tilt = entry.override.tilt ?? (((entry.stemHash % 29) / 28 - 0.5) * 0.028);
        const artworkCanvas = renderArtworkLayer(sourceInfo, {
          scale: entry.override.scale ?? 1.0,
          tilt,
        });

        const paperCanvas = document.createElement('canvas');
        paperCanvas.width = PAGE_WIDTH;
        paperCanvas.height = PAGE_HEIGHT;
        paintPaperBase(paperCanvas.getContext('2d'), { spineSide: 'left', seed: entry.stemHash + 17 });

        const doodleCanvas = document.createElement('canvas');
        doodleCanvas.width = PAGE_WIDTH;
        doodleCanvas.height = PAGE_HEIGHT;
        drawDeterministicDoodles(doodleCanvas.getContext('2d'), artworkCanvas, {
          gutterWidth: 72,
          margin: 28,
          density: entry.override.doodleDensity ?? 1.05,
        });

        // Verso bleed-through uses combined doodle + artwork ink.
        const inkSheet = document.createElement('canvas');
        inkSheet.width = PAGE_WIDTH;
        inkSheet.height = PAGE_HEIGHT;
        const inkCtx = inkSheet.getContext('2d');
        inkCtx.drawImage(doodleCanvas, 0, 0);
        inkCtx.globalAlpha = 0.96;
        inkCtx.drawImage(artworkCanvas, 0, 0);
        inkCtx.globalAlpha = 1;

        const { versoCtx } = entry;
        paintPaperBase(versoCtx, { spineSide: 'right', seed: entry.stemHash + 31 });
        renderBleedThrough(versoCtx, inkSheet);
        drawVersoMarginalia(versoCtx, { caption: entry.caption, note: entry.note });
        addPaperTooth(versoCtx, entry.stemHash + 59);
        entry.verso.needsUpdate = true;

        entry.paperCanvas = paperCanvas;
        entry.doodleCanvas = doodleCanvas;
        entry.artworkCanvas = artworkCanvas;
        entry.decoded = true;

        if (entry.revealRequested && !entry.revealDone) {
          composeImageRecto(entry, entry.revealProgress);
        } else if (entry.revealDone) {
          composeImageRecto(entry, 1);
        } else {
          composeImageRecto(entry, 0);
        }
      })
      .catch(() => {
        /* leave fallback textured paper intact */
      });
  }

  function triggerInkReveal(index, reducedMotion = false) {
    const entry = entries[index];
    if (!entry || entry.isSketchPage || entry.revealDone) return;
    entry.revealRequested = true;
    if (reducedMotion) {
      entry.revealProgress = 1;
      entry.revealDone = true;
      if (entry.decoded) composeImageRecto(entry, 1);
    } else if (!entry.revealElapsed) {
      entry.revealProgress = 0.04;
      if (entry.decoded) composeImageRecto(entry, entry.revealProgress);
    }
  }

  function tickInkReveals(dt, reducedMotion = false) {
    for (const entry of imageEntries) {
      if (!entry.decoded || !entry.revealRequested || entry.revealDone) continue;
      if (reducedMotion || dt <= 0) {
        entry.revealProgress = 1;
        entry.revealDone = true;
        composeImageRecto(entry, 1);
        continue;
      }

      const prevStep = Math.floor(entry.revealElapsed * 24);
      entry.revealElapsed += dt;
      const p = Math.min(1, entry.revealElapsed / 0.48);
      entry.revealProgress = 1 - Math.pow(1 - p, 2);
      const nextStep = Math.floor(entry.revealElapsed * 24);

      if (p >= 1) {
        entry.revealDone = true;
        composeImageRecto(entry, 1);
      } else if (nextStep !== prevStep) {
        composeImageRecto(entry, entry.revealProgress);
      }
    }
  }

  function beginStroke(u, v) {
    const cu = THREE.MathUtils.clamp(u, 0.08, 0.96);
    const cv = THREE.MathUtils.clamp(v, 0.04, 0.96);
    activeStroke = [[cu, cv]];
    redrawSketchPage();
    if (sketchListener) sketchListener(true);
  }

  function moveStroke(u, v) {
    if (!activeStroke) return;
    const cu = THREE.MathUtils.clamp(u, 0.08, 0.96);
    const cv = THREE.MathUtils.clamp(v, 0.04, 0.96);
    const prev = activeStroke[activeStroke.length - 1];
    if (Math.hypot((cu - prev[0]) * PAGE_WIDTH, (cv - prev[1]) * PAGE_HEIGHT) < 2.2) return;
    activeStroke.push([cu, cv]);

    // Incremental single-segment draw keeps pointermove 60fps without overdraw darkening.
    const ctx = sketchEntry.rectoCtx;
    const n = activeStroke.length;
    ctx.save();
    ctx.strokeStyle = '#1d1b18';
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    ctx.lineWidth = 4.6;
    ctx.globalAlpha = 0.92;
    ctx.beginPath();
    if (n === 2) {
      const p0 = activeStroke[0];
      const p1 = activeStroke[1];
      ctx.moveTo(p0[0] * PAGE_WIDTH, (1 - p0[1]) * PAGE_HEIGHT);
      ctx.lineTo(((p0[0] + p1[0]) * 0.5) * PAGE_WIDTH, (1 - (p0[1] + p1[1]) * 0.5) * PAGE_HEIGHT);
    } else {
      const p0 = activeStroke[n - 3];
      const p1 = activeStroke[n - 2];
      const p2 = activeStroke[n - 1];
      ctx.moveTo(((p0[0] + p1[0]) * 0.5) * PAGE_WIDTH, (1 - (p0[1] + p1[1]) * 0.5) * PAGE_HEIGHT);
      ctx.quadraticCurveTo(
        p1[0] * PAGE_WIDTH,
        (1 - p1[1]) * PAGE_HEIGHT,
        ((p1[0] + p2[0]) * 0.5) * PAGE_WIDTH,
        (1 - (p1[1] + p2[1]) * 0.5) * PAGE_HEIGHT,
      );
    }
    ctx.stroke();
    ctx.restore();
    sketchEntry.recto.needsUpdate = true;
  }

  function endStroke() {
    if (!activeStroke) return;
    strokes.push(activeStroke);
    activeStroke = null;
    saveStoredSketch(strokes);
    redrawSketchPage();
    if (sketchListener) sketchListener(strokes.length > 0);
  }

  function clearSketch() {
    strokes = [];
    activeStroke = null;
    saveStoredSketch(strokes);
    redrawSketchPage();
    if (sketchListener) sketchListener(false);
  }

  return {
    getPageCount: () => entries.length,
    getSketchPageIndex: () => sketchEntry.index,
    getPage(index) {
      if (entries.length === 0) return null;
      const clamped = Math.max(0, Math.min(entries.length - 1, index));
      return entries[clamped];
    },
    getPageMeta(index) {
      const entry = entries[Math.max(0, Math.min(entries.length - 1, index))];
      if (!entry) return null;
      return {
        id: entry.id,
        caption: entry.caption,
        note: entry.note,
        href: entry.href,
        isSketchPage: entry.isSketchPage,
      };
    },
    triggerInkReveal,
    tickInkReveals,
    beginStroke,
    moveStroke,
    endStroke,
    clearSketch,
    hasStrokes: () => strokes.length > 0 || activeStroke !== null,
    set onSketchChange(fn) {
      sketchListener = fn;
    },
    dispose() {
      disposed = true;
      for (const entry of entries) {
        entry.recto.dispose();
        entry.verso.dispose();
      }
    },
  };
}
