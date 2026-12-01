// Deterministic black-marker doodle generator inspired by hand-inked sketchbook
// motifs. Fingerprints the artwork pixels on a page, runs an exact 2D Euclidean
// distance transform over its alpha silhouette, and surrounds the shape with
// contour-aligned motifs that never overlap the artwork or one another.

const GRID_W = 160;
const GRID_H = 220;
const INF = 1e9;
const INK_COLOR = '#1c1b18';
let activeInkColor = INK_COLOR;

function mulberry32(seed) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function hashImageData(data, extraSeed = 0) {
  let h = (2166136261 ^ (extraSeed >>> 0)) >>> 0;
  for (let i = 0; i < data.length; i += 4) {
    const a = data[i + 3] >> 4;
    const r = a ? data[i] >> 4 : 0;
    const g = a ? data[i + 1] >> 4 : 0;
    const b = a ? data[i + 2] >> 4 : 0;
    const packed = (r << 12) | (g << 8) | (b << 4) | a;
    h ^= packed ^ ((i >> 2) & 0xff);
    h = Math.imul(h, 16777619);
  }
  return (h >>> 0) || 0x9e3779b9;
}

// 1D squared Euclidean distance transform (Felzenszwalb & Huttenlocher, O(n)).
function edt1d(f, n, v, z, d) {
  let k = 0;
  v[0] = 0;
  z[0] = -INF;
  z[1] = INF;
  for (let q = 1; q < n; q += 1) {
    let s = (f[q] + q * q - (f[v[k]] + v[k] * v[k])) / (2 * q - 2 * v[k]);
    while (s <= z[k]) {
      k -= 1;
      s = (f[q] + q * q - (f[v[k]] + v[k] * v[k])) / (2 * q - 2 * v[k]);
    }
    k += 1;
    v[k] = q;
    z[k] = s;
    z[k + 1] = INF;
  }
  k = 0;
  for (let q = 0; q < n; q += 1) {
    while (z[k + 1] < q) k += 1;
    const delta = q - v[k];
    d[q] = delta * delta + f[v[k]];
  }
}

// Exact 2D Euclidean distance (in grid cells) from the nearest solid pixel.
function computeDistanceField(solid, w, h) {
  const field = new Float32Array(w * h);
  for (let i = 0; i < w * h; i += 1) {
    field[i] = solid[i] ? 0 : INF;
  }

  const maxDim = Math.max(w, h);
  const f = new Float32Array(maxDim);
  const d = new Float32Array(maxDim);
  const v = new Int32Array(maxDim);
  const z = new Float32Array(maxDim + 1);

  for (let x = 0; x < w; x += 1) {
    for (let y = 0; y < h; y += 1) f[y] = field[y * w + x];
    edt1d(f, h, v, z, d);
    for (let y = 0; y < h; y += 1) field[y * w + x] = d[y];
  }

  for (let y = 0; y < h; y += 1) {
    const row = y * w;
    for (let x = 0; x < w; x += 1) f[x] = field[row + x];
    edt1d(f, w, v, z, d);
    for (let x = 0; x < w; x += 1) field[row + x] = Math.sqrt(d[x]);
  }

  return field;
}

function buildAnalysis(artworkCanvas, extraSeed) {
  const analysis = document.createElement('canvas');
  analysis.width = GRID_W;
  analysis.height = GRID_H;
  const actx = analysis.getContext('2d', { willReadFrequently: true });
  actx.clearRect(0, 0, GRID_W, GRID_H);
  actx.drawImage(artworkCanvas, 0, 0, GRID_W, GRID_H);

  const img = actx.getImageData(0, 0, GRID_W, GRID_H).data;
  const seed = hashImageData(img, extraSeed);
  const solid = new Uint8Array(GRID_W * GRID_H);

  let count = 0;
  let sumX = 0;
  let sumY = 0;
  const buckets = Array.from({ length: 12 }, () => ({ n: 0, r: 0, g: 0, b: 0 }));

  for (let y = 0; y < GRID_H; y += 1) {
    for (let x = 0; x < GRID_W; x += 1) {
      const idx = y * GRID_W + x;
      const p = idx * 4;
      const a = img[p + 3];
      if (a > 24) {
        solid[idx] = 1;
        sumX += x;
        sumY += y;
        count += 1;

        if (a > 110) {
          const r = img[p];
          const g = img[p + 1];
          const b = img[p + 2];
          const max = Math.max(r, g, b);
          const min = Math.min(r, g, b);
          const chroma = max - min;
          if (chroma > 28) {
            let h = 0;
            if (max === r) h = ((g - b) / chroma) % 6;
            else if (max === g) h = (b - r) / chroma + 2;
            else h = (r - g) / chroma + 4;
            h = (h / 6 + 1) % 1;
            const bIdx = Math.floor(h * 12) % 12;
            buckets[bIdx].n += 1;
            buckets[bIdx].r += r;
            buckets[bIdx].g += g;
            buckets[bIdx].b += b;
          }
        }
      }
    }
  }

  let bestBucket = null;
  for (const b of buckets) {
    if (b.n > 6 && (!bestBucket || b.n > bestBucket.n)) bestBucket = b;
  }
  const accentColor = bestBucket
    ? `rgb(${Math.round((bestBucket.r / bestBucket.n) * 0.72)}, ${Math.round((bestBucket.g / bestBucket.n) * 0.72)}, ${Math.round((bestBucket.b / bestBucket.n) * 0.72)})`
    : INK_COLOR;

  // Fallback anchor when an image has no opaque pixels yet.
  if (count === 0) {
    const cx = Math.round(GRID_W * 0.53);
    const cy = Math.round(GRID_H * 0.48);
    for (let y = cy - 18; y <= cy + 18; y += 1) {
      for (let x = cx - 18; x <= cx + 18; x += 1) {
        if ((x - cx) ** 2 + (y - cy) ** 2 <= 18 * 18) {
          solid[y * GRID_W + x] = 1;
          sumX += x;
          sumY += y;
          count += 1;
        }
      }
    }
  }

  const dist = computeDistanceField(solid, GRID_W, GRID_H);
  return {
    seed,
    dist,
    accentColor,
    centroidX: sumX / count,
    centroidY: sumY / count,
  };
}

function contourTangentAt(dist, gx, gy) {
  const x0 = Math.max(0, Math.min(GRID_W - 1, Math.round(gx) - 1));
  const x1 = Math.max(0, Math.min(GRID_W - 1, Math.round(gx) + 1));
  const y0 = Math.max(0, Math.min(GRID_H - 1, Math.round(gy) - 1));
  const y1 = Math.max(0, Math.min(GRID_H - 1, Math.round(gy) + 1));
  const dx = dist[Math.round(gy) * GRID_W + x1] - dist[Math.round(gy) * GRID_W + x0];
  const dy = dist[y1 * GRID_W + Math.round(gx)] - dist[y0 * GRID_W + Math.round(gx)];
  if (Math.hypot(dx, dy) < 0.05) return 0;
  return Math.atan2(dx, -dy);
}

/* Organic black-marker drawing helpers */

function setInk(ctx, rand, alphaMin = 0.87, alphaMax = 0.96) {
  ctx.strokeStyle = activeInkColor;
  ctx.fillStyle = activeInkColor;
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';
  ctx.globalAlpha = alphaMin + rand() * (alphaMax - alphaMin);
}

function traceSmoothCurve(ctx, pts, closed = false) {
  const n = pts.length;
  if (n < 2) return;
  ctx.beginPath();
  if (closed) {
    const startX = (pts[n - 1][0] + pts[0][0]) * 0.5;
    const startY = (pts[n - 1][1] + pts[0][1]) * 0.5;
    ctx.moveTo(startX, startY);
    for (let i = 0; i < n; i += 1) {
      const curr = pts[i];
      const next = pts[(i + 1) % n];
      ctx.quadraticCurveTo(curr[0], curr[1], (curr[0] + next[0]) * 0.5, (curr[1] + next[1]) * 0.5);
    }
    ctx.closePath();
  } else {
    ctx.moveTo(pts[0][0], pts[0][1]);
    for (let i = 1; i < n - 1; i += 1) {
      const mx = (pts[i][0] + pts[i + 1][0]) * 0.5;
      const my = (pts[i][1] + pts[i + 1][1]) * 0.5;
      ctx.quadraticCurveTo(pts[i][0], pts[i][1], mx, my);
    }
    ctx.lineTo(pts[n - 1][0], pts[n - 1][1]);
  }
}

function strokeOrganic(ctx, pts, { width = 5, closed = false, jitter = 1.1, rand }) {
  const perturbed = pts.map(([x, y]) => [
    x + (rand() - 0.5) * jitter * 2,
    y + (rand() - 0.5) * jitter * 2,
  ]);
  traceSmoothCurve(ctx, perturbed, closed);
  ctx.lineWidth = width * 1.18;
  ctx.stroke();
}

/* Image-3 motif library */

function drawBlobStar5(ctx, x, y, r, angle, rand) {
  setInk(ctx, rand, 0.9, 0.97);
  const pts = [];
  const lobes = 5;
  const innerRatio = 0.43 + rand() * 0.08;
  for (let i = 0; i < lobes * 2; i += 1) {
    const a = angle + (i * Math.PI) / lobes + (rand() - 0.5) * 0.14;
    const baseR = i % 2 === 0 ? r * (0.88 + rand() * 0.2) : r * innerRatio * (0.9 + rand() * 0.2);
    pts.push([x + Math.cos(a) * baseR, y + Math.sin(a) * baseR]);
  }
  strokeOrganic(ctx, pts, { width: 4.5 + rand() * 1.4, closed: true, jitter: 0.9, rand });
}

function drawSpiral(ctx, x, y, r, angle, rand) {
  setInk(ctx, rand, 0.89, 0.96);
  const dir = rand() > 0.5 ? 1 : -1;
  const turns = 2.25 + rand() * 0.95;
  const ovalX = 0.88 + rand() * 0.24;
  const ovalY = 0.88 + rand() * 0.24;
  const steps = 34;
  const pts = [];
  for (let i = 0; i <= steps; i += 1) {
    const t = i / steps;
    const theta = angle + dir * t * turns * Math.PI * 2;
    const rad = Math.pow(t, 0.88) * r * (0.95 + Math.sin(t * 9) * 0.05);
    const lx = Math.cos(theta) * rad * ovalX;
    const ly = Math.sin(theta) * rad * ovalY;
    const ca = Math.cos(angle);
    const sa = Math.sin(angle);
    pts.push([x + lx * ca - ly * sa, y + lx * sa + ly * ca]);
  }
  strokeOrganic(ctx, pts, { width: 4.0 + rand() * 1.3, closed: false, jitter: 0.55, rand });
}

function drawStarburst(ctx, x, y, r, angle, rand) {
  setInk(ctx, rand, 0.9, 0.97);
  const rays = 6 + Math.floor(rand() * 3);
  const width = 4.0 + rand() * 1.3;
  const dotCore = rand() > 0.42;

  if (dotCore) {
    ctx.beginPath();
    ctx.arc(x, y, r * 0.22, 0, Math.PI * 2);
    ctx.fill();
  }

  for (let i = 0; i < rays; i += 1) {
    const a = angle + (i / rays) * Math.PI * 2 + (rand() - 0.5) * 0.16;
    const startR = dotCore ? r * (0.42 + rand() * 0.12) : r * (0.04 + rand() * 0.08);
    const endR = r * (0.84 + rand() * 0.24);
    const midR = (startR + endR) * 0.5;
    const bend = (rand() - 0.5) * 3.0;
    const nx = -Math.sin(a);
    const ny = Math.cos(a);
    traceSmoothCurve(ctx, [
      [x + Math.cos(a) * startR, y + Math.sin(a) * startR],
      [x + Math.cos(a) * midR + nx * bend, y + Math.sin(a) * midR + ny * bend],
      [x + Math.cos(a) * endR, y + Math.sin(a) * endR],
    ]);
    ctx.lineWidth = width;
    ctx.stroke();
  }
}

function drawWavySquiggle(ctx, x, y, r, angle, rand) {
  setInk(ctx, rand, 0.88, 0.96);
  const cycles = 2.0 + rand() * 1.2;
  const len = r * 1.9;
  const amp = r * (0.28 + rand() * 0.14);
  const ca = Math.cos(angle);
  const sa = Math.sin(angle);
  const pts = [];
  const steps = 20;
  for (let i = 0; i <= steps; i += 1) {
    const t = i / steps - 0.5;
    const lx = t * len;
    const ly = Math.sin(t * Math.PI * 2 * cycles) * amp;
    pts.push([x + lx * ca - ly * sa, y + lx * sa + ly * ca]);
  }
  const width = 4.4 + rand() * 1.4;
  strokeOrganic(ctx, pts, { width, closed: false, jitter: 0.75, rand });

  // Occasional parallel echo curve or trailing marker dots (very Image 3).
  if (rand() > 0.45) {
    const echo = pts.map(([px, py]) => [px - sa * 12, py + ca * 12]);
    strokeOrganic(ctx, echo.slice(3, steps - 2), { width: width * 0.85, closed: false, jitter: 0.65, rand });
  } else {
    const side = rand() > 0.5 ? 1 : -1;
    for (let d = -1; d <= 1; d += 2) {
      const dx = x + ca * r * 0.42 * d - sa * amp * 0.95 * side;
      const dy = y + sa * r * 0.42 * d + ca * amp * 0.95 * side;
      ctx.beginPath();
      ctx.arc(dx, dy, 3.3 + rand() * 1.4, 0, Math.PI * 2);
      ctx.fill();
    }
  }
}

function drawDashFanArc(ctx, x, y, r, angle, rand) {
  setInk(ctx, rand, 0.87, 0.95);
  const count = 7 + Math.floor(rand() * 4);
  const sweep = 1.55 + rand() * 0.55;
  const baseRadius = r * 0.95;
  const tickLen = r * 0.42;
  const cx = x - Math.cos(angle) * baseRadius * 0.45;
  const cy = y - Math.sin(angle) * baseRadius * 0.45;
  ctx.lineWidth = 4.0 + rand() * 1.1;

  for (let i = 0; i < count; i += 1) {
    const u = i / (count - 1) - 0.5;
    const a = angle + u * sweep + (rand() - 0.5) * 0.05;
    const r0 = baseRadius * 0.68 + (rand() - 0.5) * 2.5;
    const r1 = r0 + tickLen * (0.82 + rand() * 0.34);
    ctx.beginPath();
    ctx.moveTo(cx + Math.cos(a) * r0, cy + Math.sin(a) * r0);
    ctx.lineTo(cx + Math.cos(a) * r1, cy + Math.sin(a) * r1);
    ctx.stroke();
  }
}

function drawArcTrio(ctx, x, y, r, angle, rand) {
  setInk(ctx, rand, 0.88, 0.95);
  const span = 1.2 + rand() * 0.45;
  const cx = x - Math.cos(angle) * r * 0.65;
  const cy = y - Math.sin(angle) * r * 0.65;
  const width = 4.0 + rand() * 1.1;

  for (let ring = 0; ring < 3; ring += 1) {
    const rad = r * (0.62 + ring * 0.34);
    const pts = [];
    const aStart = angle - span * (0.48 - ring * 0.04);
    const aEnd = angle + span * (0.48 - ring * 0.04);
    for (let s = 0; s <= 6; s += 1) {
      const a = aStart + (aEnd - aStart) * (s / 6);
      pts.push([cx + Math.cos(a) * rad, cy + Math.sin(a) * rad]);
    }
    strokeOrganic(ctx, pts, { width, closed: false, jitter: 0.65, rand });
  }
}

function drawHeart(ctx, x, y, r, angle, rand) {
  setInk(ctx, rand, 0.9, 0.97);
  const tilt = (rand() - 0.5) * 0.55;
  const ct = Math.cos(tilt);
  const st = Math.sin(tilt);
  const scale = r * 0.062;
  const pts = [];
  const steps = 18;
  for (let i = 0; i < steps; i += 1) {
    const t = (i / steps) * Math.PI * 2;
    const hx = 16 * Math.pow(Math.sin(t), 3) * scale;
    const hy = -(13 * Math.cos(t) - 5 * Math.cos(2 * t) - 2 * Math.cos(3 * t) - Math.cos(4 * t)) * scale;
    pts.push([x + hx * ct - hy * st, y + hx * st + hy * ct]);
  }
  strokeOrganic(ctx, pts, { width: 4.5 + rand() * 1.2, closed: true, jitter: 0.75, rand });
}

function drawLadderRail(ctx, x, y, r, angle, rand) {
  setInk(ctx, rand, 0.89, 0.96);
  const len = r * 1.85;
  const halfGap = r * 0.24;
  const bow = (rand() - 0.5) * 5;
  const ca = Math.cos(angle);
  const sa = Math.sin(angle);
  const toWorld = (lx, ly) => [x + lx * ca - ly * sa, y + lx * sa + ly * ca];

  const width = 3.8 + rand() * 1.0;
  for (const s of [-1, 1]) {
    strokeOrganic(
      ctx,
      [
        toWorld(-len * 0.5, s * halfGap),
        toWorld(0, s * halfGap + bow),
        toWorld(len * 0.5, s * halfGap),
      ],
      { width, closed: false, jitter: 0.6, rand },
    );
  }
  const rungs = 4 + Math.floor(rand() * 2);
  ctx.lineWidth = width * 0.9;
  for (let i = 0; i < rungs; i += 1) {
    const u = -0.38 + (0.76 * i) / (rungs - 1);
    const p0 = toWorld(u * len - 3, -halfGap);
    const p1 = toWorld(u * len + 4, halfGap);
    ctx.beginPath();
    ctx.moveTo(p0[0], p0[1]);
    ctx.lineTo(p1[0], p1[1]);
    ctx.stroke();
  }
}

function drawSparkleStar4(ctx, x, y, r, angle, rand) {
  setInk(ctx, rand, 0.89, 0.96);
  const pts = [];
  const inner = 0.42 + rand() * 0.08;
  for (let i = 0; i < 8; i += 1) {
    const a = angle + (i * Math.PI) / 4 + (rand() - 0.5) * 0.1;
    const rad = i % 2 === 0 ? r * (0.9 + rand() * 0.18) : r * inner;
    pts.push([x + Math.cos(a) * rad, y + Math.sin(a) * rad]);
  }
  strokeOrganic(ctx, pts, { width: 4.1 + rand() * 1.1, closed: true, jitter: 0.7, rand });
}

function drawParallelDashes(ctx, x, y, r, angle, rand) {
  setInk(ctx, rand, 0.88, 0.96);
  const count = 3 + (rand() > 0.55 ? 1 : 0);
  const ca = Math.cos(angle);
  const sa = Math.sin(angle);
  const spacing = r * 0.44;
  const width = 4.3 + rand() * 1.2;

  for (let i = 0; i < count; i += 1) {
    const offset = (i - (count - 1) * 0.5) * spacing;
    const halfLen = r * (0.68 - Math.abs(i - (count - 1) * 0.5) * 0.1 + rand() * 0.16);
    const bow = (rand() - 0.5) * 3.2;
    const p0 = [x - ca * halfLen - sa * offset, y - sa * halfLen + ca * offset];
    const p1 = [x - sa * (offset + bow), y + ca * (offset + bow)];
    const p2 = [x + ca * halfLen - sa * offset, y + sa * halfLen + ca * offset];
    strokeOrganic(ctx, [p0, p1, p2], { width, closed: false, jitter: 0.55, rand });
  }
}

function drawRing(ctx, x, y, r, angle, rand) {
  setInk(ctx, rand, 0.89, 0.96);
  const pts = [];
  const ovalX = 0.88 + rand() * 0.24;
  const ovalY = 0.88 + rand() * 0.24;
  const steps = 12;
  for (let i = 0; i < steps; i += 1) {
    const a = angle + (i / steps) * Math.PI * 2;
    const rad = r * (0.86 + rand() * 0.18);
    pts.push([x + Math.cos(a) * rad * ovalX, y + Math.sin(a) * rad * ovalY]);
  }
  strokeOrganic(ctx, pts, { width: 4.1 + rand() * 1.2, closed: true, jitter: 0.65, rand });
}

function drawCrossOrHook(ctx, x, y, r, angle, rand) {
  setInk(ctx, rand, 0.88, 0.96);
  const variant = rand();
  const width = 4.1 + rand() * 1.1;

  if (variant < 0.38) {
    // Chunky hand-drawn X
    for (const s of [-1, 1]) {
      const a = angle + s * (Math.PI * 0.25) + (rand() - 0.5) * 0.16;
      const rad = r * (0.78 + rand() * 0.22);
      strokeOrganic(
        ctx,
        [
          [x - Math.cos(a) * rad, y - Math.sin(a) * rad],
          [x + (rand() - 0.5) * 2, y + (rand() - 0.5) * 2],
          [x + Math.cos(a) * rad, y + Math.sin(a) * rad],
        ],
        { width, closed: false, jitter: 0.55, rand },
      );
    }
  } else if (variant < 0.72) {
    // Organic curved C-hook / comma
    const pts = [];
    const span = 2.6 + rand() * 1.1;
    for (let i = 0; i <= 8; i += 1) {
      const a = angle + (i / 8 - 0.5) * span;
      const rad = r * (0.75 + 0.12 * Math.sin(i));
      pts.push([x + Math.cos(a) * rad, y + Math.sin(a) * rad]);
    }
    strokeOrganic(ctx, pts, { width, closed: false, jitter: 0.6, rand });
  } else {
    // Compact 5-ray asterisk
    for (let i = 0; i < 5; i += 1) {
      const a = angle + (i * Math.PI * 2) / 5 + (rand() - 0.5) * 0.18;
      const rad = r * (0.8 + rand() * 0.2);
      ctx.beginPath();
      ctx.moveTo(x, y);
      ctx.lineTo(x + Math.cos(a) * rad, y + Math.sin(a) * rad);
      ctx.lineWidth = width;
      ctx.stroke();
    }
  }
}

function drawDotAccent(ctx, x, y, r, angle, rand) {
  setInk(ctx, rand, 0.86, 0.96);
  const kind = rand();
  if (kind < 0.52) {
    // Solid round marker dot
    const dotR = Math.max(3.1, Math.min(8.4, r * (0.52 + rand() * 0.35)));
    ctx.beginPath();
    ctx.arc(x, y, dotR, 0, Math.PI * 2);
    ctx.fill();
  } else if (kind < 0.82) {
    // Curved 3-4 dot constellation trail along contour tangent
    const count = 3 + (rand() > 0.6 ? 1 : 0);
    const step = Math.max(7, r * 0.78);
    const ca = Math.cos(angle);
    const sa = Math.sin(angle);
    const curve = (rand() - 0.5) * 0.65;
    for (let i = 0; i < count; i += 1) {
      const u = i - (count - 1) * 0.5;
      const px = x + ca * u * step - sa * (u * u * curve * 4);
      const py = y + sa * u * step + ca * (u * u * curve * 4);
      ctx.beginPath();
      ctx.arc(px, py, 3.0 + rand() * 1.5, 0, Math.PI * 2);
      ctx.fill();
    }
  } else {
    // Tiny double tick marks (" // ")
    const ca = Math.cos(angle + Math.PI * 0.5);
    const sa = Math.sin(angle + Math.PI * 0.5);
    const nx = -sa;
    const ny = ca;
    ctx.lineWidth = 3.6 + rand() * 0.8;
    const tick = Math.max(6.5, r * 0.65);
    for (const offset of [-3.6, 3.6]) {
      ctx.beginPath();
      ctx.moveTo(x + nx * offset - ca * tick, y + ny * offset - sa * tick);
      ctx.lineTo(x + nx * offset + ca * tick, y + ny * offset + sa * tick);
      ctx.stroke();
    }
  }
}

/* Occupancy & contour-aware placement */

function canPlace(occupied, gx, gy, gr, pad) {
  const rad = gr + pad;
  if (gx - rad < 0 || gx + rad >= GRID_W || gy - rad < 0 || gy + rad >= GRID_H) return false;
  const cx = Math.round(gx);
  const cy = Math.round(gy);
  if (occupied[cy * GRID_W + cx]) return false;

  for (const ring of [1.0, 0.56]) {
    const rr = rad * ring;
    for (let i = 0; i < 8; i += 1) {
      const a = (i * Math.PI) / 4;
      const px = Math.round(gx + Math.cos(a) * rr);
      const py = Math.round(gy + Math.sin(a) * rr);
      if (px < 0 || px >= GRID_W || py < 0 || py >= GRID_H) return false;
      if (occupied[py * GRID_W + px]) return false;
    }
  }
  return true;
}

function markOccupied(occupied, gx, gy, gr, pad) {
  const rad = gr + pad;
  const r2 = rad * rad;
  const x0 = Math.max(0, Math.floor(gx - rad));
  const x1 = Math.min(GRID_W - 1, Math.ceil(gx + rad));
  const y0 = Math.max(0, Math.floor(gy - rad));
  const y1 = Math.min(GRID_H - 1, Math.ceil(gy + rad));
  for (let y = y0; y <= y1; y += 1) {
    const dy = y - gy;
    const row = y * GRID_W;
    for (let x = x0; x <= x1; x += 1) {
      const dx = x - gx;
      if (dx * dx + dy * dy <= r2) occupied[row + x] = 1;
    }
  }
}

function shuffle(arr, rand) {
  const copy = arr.slice();
  for (let i = copy.length - 1; i > 0; i -= 1) {
    const j = Math.floor(rand() * (i + 1));
    [copy[i], copy[j]] = [copy[j], copy[i]];
  }
  return copy;
}

/**
 * Surrounds `artworkCanvas` deterministically with black-marker doodles derived
 * from Image 3, aligned to the exact silhouette contour via Euclidean distance.
 */
export function drawDeterministicDoodles(ctx, artworkCanvas, options = {}) {
  const pageW = ctx.canvas.width;
  const pageH = ctx.canvas.height;
  const sx = pageW / GRID_W;
  const sy = pageH / GRID_H;
  const cellScale = (sx + sy) * 0.5;

  const {
    gutterWidth = 68,
    margin = 26,
    density = 1.0,
    seedSalt = 0,
  } = options;

  const { seed, dist, accentColor, centroidX, centroidY } = buildAnalysis(artworkCanvas, seedSalt);
  const rand = mulberry32(seed);
  activeInkColor = INK_COLOR;
  let accentBudget = accentColor === INK_COLOR ? 0 : 4;

  const occupied = new Uint8Array(GRID_W * GRID_H);
  const gutterG = Math.ceil(gutterWidth / sx);
  const marginX = Math.ceil(margin / sx);
  const marginY = Math.ceil(margin / sy);
  const safeGapG = 4.6;

  for (let y = 0; y < GRID_H; y += 1) {
    const row = y * GRID_W;
    for (let x = 0; x < GRID_W; x += 1) {
      const inMargin =
        x < gutterG ||
        x >= GRID_W - marginX ||
        y < marginY ||
        y >= GRID_H - marginY;
      if (inMargin || dist[row + x] < safeGapG) {
        occupied[row + x] = 1;
      }
    }
  }

  ctx.save();

  // Tier 1: Hero ring around the artwork silhouette (angular sectors + pockets).
  const heroDeck = shuffle(
    [
      drawBlobStar5,
      drawSpiral,
      drawStarburst,
      drawWavySquiggle,
      drawDashFanArc,
      drawArcTrio,
      drawBlobStar5,
      drawSpiral,
      drawStarburst,
      drawWavySquiggle,
      drawHeart,
      drawLadderRail,
      drawDashFanArc,
    ],
    rand,
  );

  const heroTarget = Math.max(8, Math.round(11 * density));
  const sectorCount = heroTarget;
  const baseAngle = rand() * Math.PI * 2;
  let heartUsed = false;
  let ladderUsed = false;
  let deckCursor = 0;

  for (let s = 0; s < sectorCount; s += 1) {
    let drawFn = heroDeck[deckCursor % heroDeck.length];
    deckCursor += 1;
    if (drawFn === drawHeart && heartUsed) drawFn = drawSpiral;
    if (drawFn === drawLadderRail && ladderUsed) drawFn = drawWavySquiggle;

    const rGrid = 7.0 + rand() * 3.5; // ~28–42 px radius on 640x880
    const pad = 1.55;
    let best = null;

    // Sample candidate points within the sector and prefer those hugging the halo.
    const sectorAngle = baseAngle + (s / sectorCount) * Math.PI * 2;
    const halfSpan = (Math.PI / sectorCount) * 1.25;

    for (let tries = 0; tries < 44; tries += 1) {
      let gx;
      let gy;
      if (tries < 30) {
        const a = sectorAngle + (rand() * 2 - 1) * halfSpan;
        const radial = 22 + rand() * 68;
        gx = centroidX + Math.cos(a) * radial;
        gy = centroidY + Math.sin(a) * radial;
      } else {
        gx = gutterG + rGrid + rand() * (GRID_W - gutterG - marginX - rGrid * 2);
        gy = marginY + rGrid + rand() * (GRID_H - marginY * 2 - rGrid * 2);
      }

      if (!canPlace(occupied, gx, gy, rGrid, pad)) continue;
      const d = dist[Math.round(gy) * GRID_W + Math.round(gx)];
      const idealDist = rGrid + safeGapG + 4.0;
      if (d < rGrid + 2.0) continue;

      const score = -Math.abs(d - idealDist) + rand() * 2.4;
      if (!best || score > best.score) {
        best = { gx, gy, score };
      }
    }

    if (!best) continue;
    markOccupied(occupied, best.gx, best.gy, rGrid, pad);
    const tangent = contourTangentAt(dist, best.gx, best.gy);
    const angle =
      drawFn === drawDashFanArc || drawFn === drawArcTrio
        ? Math.atan2(centroidY - best.gy, centroidX - best.gx)
        : tangent + (rand() - 0.5) * 0.55;

    const useAccent = accentBudget > 0 && (drawFn === drawHeart || (s % 5 === 1 && rand() < 0.45));
    activeInkColor = useAccent ? accentColor : INK_COLOR;
    if (useAccent) accentBudget -= 1;

    drawFn(ctx, best.gx * sx, best.gy * sy, rGrid * cellScale, angle, rand);
    if (drawFn === drawHeart) heartUsed = true;
    if (drawFn === drawLadderRail) ladderUsed = true;
  }

  // Tier 2: Medium accents tucked into remaining pockets and outer corners.
  const mediumPool = [drawSparkleStar4, drawParallelDashes, drawRing, drawCrossOrHook, drawSpiral];
  const mediumCount = Math.max(8, Math.round(14 * density));

  for (let m = 0; m < mediumCount; m += 1) {
    const drawFn = mediumPool[(m + Math.floor(rand() * mediumPool.length)) % mediumPool.length];
    const rGrid = 4.1 + rand() * 1.9; // ~16–24 px
    const pad = 1.2;
    let best = null;

    for (let tries = 0; tries < 36; tries += 1) {
      const gx = gutterG + rGrid + rand() * (GRID_W - gutterG - marginX - rGrid * 2);
      const gy = marginY + rGrid + rand() * (GRID_H - marginY * 2 - rGrid * 2);
      if (!canPlace(occupied, gx, gy, rGrid, pad)) continue;
      const d = dist[Math.round(gy) * GRID_W + Math.round(gx)];
      if (d < rGrid + 1.6) continue;
      // Favor hugging closer pockets slightly while still filling outer rhythm.
      const score = -Math.abs(d - (rGrid + 12)) * 0.45 + rand() * 6;
      if (!best || score > best.score) {
        best = { gx, gy, score };
      }
    }

    if (!best) continue;
    markOccupied(occupied, best.gx, best.gy, rGrid, pad);
    const angle = contourTangentAt(dist, best.gx, best.gy) + (rand() - 0.5) * 1.1;
    const useAccent = accentBudget > 0 && rand() < 0.14;
    activeInkColor = useAccent ? accentColor : INK_COLOR;
    if (useAccent) accentBudget -= 1;
    drawFn(ctx, best.gx * sx, best.gy * sy, rGrid * cellScale, angle, rand);
  }

  // Tier 3: Rhythmic dots, dotted trails, tiny ticks and O-rings.
  const microCount = Math.max(18, Math.round(40 * density));
  for (let k = 0; k < microCount; k += 1) {
    const isRing = k % 5 === 0;
    const rGrid = isRing ? 2.4 + rand() * 1.0 : 1.6 + rand() * 1.0;
    const pad = 0.85;
    let placed = null;

    for (let tries = 0; tries < 24; tries += 1) {
      const gx = gutterG + rGrid + rand() * (GRID_W - gutterG - marginX - rGrid * 2);
      const gy = marginY + rGrid + rand() * (GRID_H - marginY * 2 - rGrid * 2);
      if (!canPlace(occupied, gx, gy, rGrid, pad)) continue;
      const d = dist[Math.round(gy) * GRID_W + Math.round(gx)];
      if (d < rGrid + 1.3) continue;
      placed = { gx, gy };
      break;
    }

    if (!placed) continue;
    markOccupied(occupied, placed.gx, placed.gy, rGrid, pad);
    const tangent = contourTangentAt(dist, placed.gx, placed.gy);
    const useAccent = accentBudget > 0 && k % 9 === 3;
    activeInkColor = useAccent ? accentColor : INK_COLOR;
    if (useAccent) accentBudget -= 1;
    if (isRing) {
      drawRing(ctx, placed.gx * sx, placed.gy * sy, rGrid * cellScale, tangent, rand);
    } else {
      drawDotAccent(ctx, placed.gx * sx, placed.gy * sy, rGrid * cellScale, tangent, rand);
    }
  }

  activeInkColor = INK_COLOR;
  ctx.restore();
}
