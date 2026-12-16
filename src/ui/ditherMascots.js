// Lightweight on-demand 8×8 Bayer dithered mascot cameos scattered around the site.
// Renders once per canvas when scrolled near view (0% CPU at rest).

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

const BLUE_RAMP = [
  packRgba(12, 42, 128, 255),
  packRgba(24, 78, 202, 255),
  packRgba(40, 118, 246, 255),
  packRgba(92, 164, 255, 255),
  packRgba(172, 212, 255, 255),
];
const EYE_SHADOW = packRgba(198, 216, 242, 255);
const EYE_WHITE = packRgba(248, 252, 255, 255);

const POSE_SRC = {
  sitting: '/mascot-sitting.png',
  happy: '/mascot-happy.png',
  confused: '/mascot-confused.png',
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

function renderDitheredMascot(canvas, img) {
  const ctx = canvas.getContext('2d', { alpha: true });
  if (!ctx) return;

  const rect = canvas.getBoundingClientRect();
  const cssW = Math.max(rect.width || Number(canvas.dataset.width) || 92, 48);
  const cssH = Math.max(rect.height || Number(canvas.dataset.height) || 108, 48);
  const cell = 2;
  const cols = Math.max(24, Math.round(cssW / cell));
  const rows = Math.max(24, Math.round(cssH / cell));

  canvas.width = cols;
  canvas.height = rows;

  // Fit aspect ratio cleanly inside (cols × rows) with a 2px safety margin for border flood-fill.
  const scale = Math.min((cols - 4) / img.naturalWidth, (rows - 4) / img.naturalHeight);
  const dw = Math.max(1, Math.round(img.naturalWidth * scale));
  const dh = Math.max(1, Math.round(img.naturalHeight * scale));
  const dx = Math.round((cols - dw) / 2);
  const dy = Math.round(rows - dh - 2);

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

  const looksLikeBg = (idx) => {
    const o = idx * 4;
    if (data[o + 3] < 24) return true;
    const r = data[o];
    const g = data[o + 1];
    const b = data[o + 2];
    const blueLead = b - Math.max(r, g);
    const luma = (r * 0.299 + g * 0.587 + b * 0.114) / 255;
    return blueLead < 24 && luma > 0.68;
  };

  const enqueue = (idx) => {
    if (isBg[idx] || !looksLikeBg(idx)) return;
    isBg[idx] = 1;
    queue[tail++] = idx;
  };

  for (let x = 0; x < cols; x += 1) {
    enqueue(x);
    enqueue((rows - 1) * cols + x);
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

  // Peel 1px bright anti-aliased fringe.
  const fringe = new Uint8Array(total);
  for (let y = 1; y < rows - 1; y += 1) {
    for (let x = 1; x < cols - 1; x += 1) {
      const idx = y * cols + x;
      if (isBg[idx]) continue;
      if (isBg[idx - 1] || isBg[idx + 1] || isBg[idx - cols] || isBg[idx + cols]) {
        const o = idx * 4;
        const luma = (data[o] * 0.299 + data[o + 1] * 0.587 + data[o + 2] * 0.114) / 255;
        if (data[o + 2] - data[o] < 44 && luma > 0.66) fringe[idx] = 1;
      }
    }
  }
  for (let i = 0; i < total; i += 1) {
    if (fringe[i]) isBg[i] = 1;
  }

  const out = ctx.createImageData(cols, rows);
  const buf32 = new Uint32Array(out.data.buffer);
  const rampMax = BLUE_RAMP.length - 1;

  for (let y = 0; y < rows; y += 1) {
    const by = (y & 7) * 8;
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
      const threshold = BAYER8[by + (x & 7)];

      if (sat < 0.3 && luma > 0.6) {
        const t = Math.min(1, Math.max(0, (luma - 0.6) / 0.36));
        buf32[idx] = t > threshold * 0.65 ? EYE_WHITE : EYE_SHADOW;
      } else {
        const t = Math.min(1, Math.max(0, (luma - 0.12) / 0.56));
        const scaled = t * rampMax;
        const base = Math.min(rampMax - 1, Math.floor(scaled));
        const frac = scaled - base;
        buf32[idx] = BLUE_RAMP[frac > threshold ? base + 1 : base];
      }
    }
  }

  ctx.putImageData(out, 0, 0);
}

export function initDitherMascots() {
  const nodes = [...document.querySelectorAll('[data-dither-mascot]')];
  if (nodes.length === 0) return () => {};

  const rendered = new WeakSet();
  const renderOne = (canvas) => {
    if (rendered.has(canvas) || !canvas.isConnected) return;
    const pose = canvas.dataset.ditherMascot;
    loadPose(pose, (img) => {
      if (!canvas.isConnected || rendered.has(canvas)) return;
      rendered.add(canvas);
      renderDitheredMascot(canvas, img);
    });
  };

  const io = 'IntersectionObserver' in window
    ? new IntersectionObserver((entries) => {
      for (const entry of entries) {
        if (entry.isIntersecting) {
          renderOne(entry.target);
          io.unobserve(entry.target);
        }
      }
    }, { rootMargin: '200px 0px' })
    : null;

  for (const node of nodes) {
    if (io) io.observe(node);
    else renderOne(node);
  }

  return () => {
    if (io) io.disconnect();
  };
}
