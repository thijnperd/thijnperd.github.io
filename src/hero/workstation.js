import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { createGlowSprite } from './sky.js';
import { createNotebook } from './notebook.js';
import { createKeyboardController } from './keyboard.js';

const MONO = "'IBM Plex Mono', ui-monospace, 'SFMono-Regular', monospace";

// One palette, evolved from the original: the desk edge leans a touch more
// towards rust so the warm/cool split against the water reads at night.
const COLORS = {
  deskTop: '#cbb99d',
  deskLip: '#e4d6bb',
  deskEdge: '#8d7259',
  deskUnder: '#6b5a46',
  deskGap: '#2c241d',
  laptopShell: '#d3d6d0',
  laptopLid: '#242a2b',
  keyboard: '#2b312d',
  keyWell: '#161b1a',
  trackpad: '#c2c6bf',
  grille: '#8f948e',
  hinge: '#3a403c',
  mug: '#efe7d8',
  espressoCup: '#f4eee3',
  espressoStripe: '#633a24',
  coffee: '#2a1710',
  coaster: '#a38b6b',
  teaTag: '#e0c3a4',
  teaTagInk: '#7d3a22',
};

// Smooth Time-of-Day color ramp for Little Pierre on the desk, matching the
// site's muted editorial CSS tokens across dawn, daylight, dusk, and midnight.
const MASCOT_TOD_STOPS = [
  { t: 0.0, body: new THREE.Color('#4c7bc0'), spec: new THREE.Color('#b6d1f5'), mouth: new THREE.Color('#13243f') },
  { t: 0.16, body: new THREE.Color('#6474b8'), spec: new THREE.Color('#c2c8ee'), mouth: new THREE.Color('#1d254a') },
  { t: 0.275, body: new THREE.Color('#9e445e'), spec: new THREE.Color('#e3b8c0'), mouth: new THREE.Color('#3e1826') },
  { t: 0.36, body: new THREE.Color('#2d6796'), spec: new THREE.Color('#a6c9e3'), mouth: new THREE.Color('#16334c') },
  { t: 0.5, body: new THREE.Color('#1d725f'), spec: new THREE.Color('#9dcbbd'), mouth: new THREE.Color('#0c332b') },
  { t: 0.66, body: new THREE.Color('#8e6022'), spec: new THREE.Color('#dec59a'), mouth: new THREE.Color('#3b280e') },
  { t: 0.76, body: new THREE.Color('#a04620'), spec: new THREE.Color('#e5b493'), mouth: new THREE.Color('#471e0f') },
  { t: 0.88, body: new THREE.Color('#5a7fc2'), spec: new THREE.Color('#b8cef2'), mouth: new THREE.Color('#182a4c') },
  { t: 1.0, body: new THREE.Color('#4c7bc0'), spec: new THREE.Color('#b6d1f5'), mouth: new THREE.Color('#13243f') },
];
const _mascotBody = new THREE.Color();
const _mascotSpec = new THREE.Color();
const _mascotMouth = new THREE.Color();

function sampleMascotTod(t) {
  const clamped = THREE.MathUtils.clamp(Number.isFinite(t) ? t : 0.5, 0, 1);
  let idx = 0;
  for (let i = 0; i < MASCOT_TOD_STOPS.length - 1; i += 1) {
    if (clamped >= MASCOT_TOD_STOPS[i].t) idx = i;
  }
  const a = MASCOT_TOD_STOPS[idx];
  const b = MASCOT_TOD_STOPS[Math.min(idx + 1, MASCOT_TOD_STOPS.length - 1)];
  const span = Math.max(b.t - a.t, 0.0001);
  const u = smoothUnit((clamped - a.t) / span);
  _mascotBody.lerpColors(a.body, b.body, u);
  _mascotSpec.lerpColors(a.spec, b.spec, u);
  _mascotMouth.lerpColors(a.mouth, b.mouth, u);
}

// The cup holds espresso in the morning/day, then switches to a tall rooibos
// tea mug from dusk through the night.
const ESPRESSO_SPECULAR = new THREE.Color('#c88b58');
const ROOIBOS_LIQUID = new THREE.Color('#973715');
const ROOIBOS_SPECULAR = new THREE.Color('#d9854e');

const smoothUnit = (x) => {
  const v = THREE.MathUtils.clamp(x, 0, 1);
  return v * v * (3 - 2 * v);
};

// 0 = morning/day espresso cup, 1 = evening/night rooibos tea mug.
function rooibosMix(t) {
  if (!Number.isFinite(t)) return 0;
  if (t < 0.13) return 1;
  if (t < 0.27) return 1 - smoothUnit((t - 0.13) / 0.14);
  if (t < 0.6) return 0;
  if (t < 0.735) return smoothUnit((t - 0.6) / 0.135);
  return 1;
}

// Scale: 1 unit is roughly 37 cm. Generous desk spacing keeps every prop's
// silhouette clear from the hero camera angle (no overlap between laptop, orb,
// notebook/pen, or cup steam).
const DESK = { w: 3.12, d: 1.74, t: 0.085 };
const TOP = 0.04; // desk surface height in workstation space
const LAYOUT = {
  laptop: { x: -0.2, z: -0.1, ry: 0.05 },
  notebook: { x: -1.1, z: 0.26, ry: 0.14 },
  mug: { x: 1.08, z: 0.3, ry: -0.58 },
  mascot: { x: 0.64, z: 0.37, ry: -0.34 },
  orb: { x: 0.56, y: 0.94, z: -0.34 },
};

// Scratch objects for the per-frame update (no allocations in the loop).
const _color = new THREE.Color();
const _dummy = new THREE.Object3D();

// Terminal screen texture (throttled ~3fps idle, ~10fps zoomed, 0fps when powered off),
// rendered at 1.5× pixel density (768×480 -> 512×320 logical) for sharp glyphs without heavy uploads.
const TERM_W = 512;
const TERM_H = 320;
const TERM_SCALE = 1.5;
const TITLEBAR_H = 30;
const WIN_BTN_W = 36;

export function getTerminalWindowRect(windowState) {
  if (windowState === 'windowed') {
    return { x: 34, y: 24, w: 444, h: 272 };
  }
  return { x: 0, y: 0, w: TERM_W, h: TERM_H };
}

export function hitTestTerminal(terminal, u, v) {
  if (!terminal || !Number.isFinite(u) || !Number.isFinite(v)) return null;
  const x = u * TERM_W;
  const y = (1 - v) * TERM_H;
  const state = terminal.windowState || 'maximized';

  // Powered-off screen: clicking anywhere wakes the laptop back up.
  if (state === 'off') return 'power-on';

  // Minimized zen-clock bar: clicking anywhere restores the terminal.
  if (state === 'minimized') return 'restore';

  // Open window (maximized or windowed): check Windows caption buttons first.
  const win = getTerminalWindowRect(state);
  const inWin = x >= win.x && x <= win.x + win.w && y >= win.y && y <= win.y + win.h;
  if (inWin) {
    if (y <= win.y + TITLEBAR_H) {
      const right = win.x + win.w;
      if (x >= right - WIN_BTN_W) return 'close';
      if (x >= right - WIN_BTN_W * 2) return 'max';
      if (x >= right - WIN_BTN_W * 3) return 'min';
      return 'titlebar';
    }
    return 'body';
  }

  // Clicking outside the floating windowed frame restores maximized mode.
  return 'void';
}

export function createTerminalTexture() {
  const canvas = document.createElement('canvas');
  canvas.width = Math.round(TERM_W * TERM_SCALE);
  canvas.height = Math.round(TERM_H * TERM_SCALE);

  const ctx = canvas.getContext('2d');
  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.generateMipmaps = false;
  texture.minFilter = THREE.LinearFilter;
  texture.magFilter = THREE.LinearFilter;

  const terminal = {
    canvas,
    ctx,
    texture,
    lastDraw: -10,
    lastTier: -1,
    signatureReveal: 1,
    signatureStartedAt: -10,
    shellActive: false,
    inputBuffer: '',
    outputLine: '',
    windowState: 'maximized', // 'maximized' | 'windowed' | 'minimized' | 'off'
    lastOpenState: 'maximized',
    hoverControl: null,
    isZoomed: false,
    dirty: false,
  };

  drawTerminal(terminal, 0, 'day');
  texture.needsUpdate = true;

  return terminal;
}

const TIERS = {
  dawn: { idx: 0, glow: 8, accent: '#f3a696', ink: '#f8ebe7', dim: 'rgba(248,214,205,0.44)', status: 'dawn' },
  day: { idx: 1, glow: 0, accent: '#5fd2ae', ink: '#dcf3e8', dim: 'rgba(190,230,216,0.42)', status: 'daylight' },
  dusk: { idx: 2, glow: 12, accent: '#ffb27a', ink: '#ffe9d5', dim: 'rgba(255,214,180,0.44)', status: 'dusk' },
  night: { idx: 3, glow: 18, accent: '#ff9a63', ink: '#fff2e9', dim: 'rgba(255,214,190,0.46)', status: 'midnight' },
};

/* The laptop's screensaver: code rain, with the name stamped into it. */

const RAIN_GLYPHS = 'アイウエオカキクケコサシスセソタチツテトナニヌネノ0123456789THIJNKÖHNE<>/[]{}+-=*$'.split('');

function hash2(x, y) {
  const s = Math.sin(x * 127.1 + y * 311.7) * 43758.5453;
  return s - Math.floor(s);
}

// The word is rasterised once into a dot mask; each redraw only tints that mask
// with the hour's palette. Walking the dot grid every frame would cost more
// than the rest of the screen.
let signatureMask = null;
let signatureMaskKey = '';

function getSignatureMask(w, h) {
  const key = `${w}x${h}`;
  if (signatureMask && signatureMaskKey === key) return signatureMask;

  const mask = document.createElement('canvas');
  mask.width = w;
  mask.height = h;
  const mctx = mask.getContext('2d', { willReadFrequently: true });
  mctx.font = `700 104px ${MONO}`;
  if ('letterSpacing' in mctx) mctx.letterSpacing = '16px';
  mctx.textAlign = 'center';
  mctx.textBaseline = 'middle';
  mctx.fillStyle = '#ffffff';
  mctx.fillText('THIJN', w / 2 + 8, h / 2 + 2);

  const data = mctx.getImageData(0, 0, w, h).data;

  const dots = document.createElement('canvas');
  dots.width = w;
  dots.height = h;
  const dctx = dots.getContext('2d');
  dctx.fillStyle = '#ffffff';

  const step = 6;
  for (let y = 0; y < h; y += step) {
    for (let x = 0; x < w; x += step) {
      if (data[(y * w + x) * 4 + 3] > 150) dctx.fillRect(x, y, step - 2, step - 2);
    }
  }

  signatureMask = dots;
  signatureMaskKey = key;
  return signatureMask;
}

const _sigSource = new THREE.Color();
const _sigAccent = new THREE.Color();
const _sigHead = new THREE.Color();
const _sigTrail = new THREE.Color();
const _sigDeep = new THREE.Color();
const _sigWhite = new THREE.Color('#ffffff');

const hexColor = (color) => `#${color.getHexString()}`;
const hexAlpha = (color, alpha) => {
  const a = Math.round(THREE.MathUtils.clamp(alpha, 0, 1) * 255).toString(16).padStart(2, '0');
  return `#${color.getHexString()}${a}`;
};

// The name wears the hour: mint at noon, coral at dawn, ember after dusk. The
// palette follows the atmosphere continuously, so the time slider moves it too.
function signaturePalette(source) {
  _sigSource.set(source);
  _sigAccent.copy(_sigSource);
  _sigHead.copy(_sigAccent).lerp(_sigWhite, 0.82);
  _sigTrail.copy(_sigAccent).multiplyScalar(0.72);
  _sigDeep.copy(_sigAccent).multiplyScalar(0.085);
  return _sigAccent.getHexString() + _sigHead.getHexString();
}

function getTintedSignature(terminal, w, h, paletteKey) {
  if (!terminal.signatureCanvas || terminal.signatureCanvas.width !== w) {
    const canvas = document.createElement('canvas');
    canvas.width = w;
    canvas.height = h;
    terminal.signatureCanvas = canvas;
    terminal.signatureCtx = canvas.getContext('2d');
    terminal.signatureKey = '';
  }
  if (terminal.signatureKey === paletteKey) return terminal.signatureCanvas;

  terminal.signatureKey = paletteKey;
  const ctx = terminal.signatureCtx;
  ctx.setTransform(1, 0, 0, 1, 0, 0);
  ctx.globalCompositeOperation = 'source-over';
  ctx.clearRect(0, 0, w, h);

  const gradient = ctx.createLinearGradient(0, h * 0.28, 0, h * 0.74);
  gradient.addColorStop(0, hexColor(_sigHead));
  gradient.addColorStop(0.42, hexColor(_sigAccent));
  gradient.addColorStop(1, hexColor(_sigTrail));
  ctx.fillStyle = gradient;
  ctx.fillRect(0, 0, w, h);
  ctx.globalCompositeOperation = 'destination-in';
  ctx.drawImage(getSignatureMask(w, h), 0, 0);
  ctx.globalCompositeOperation = 'source-over';

  return terminal.signatureCanvas;
}

function drawSignature(terminal, elapsed, paletteKey, tier, win) {
  const { ctx } = terminal;
  const bodyY = win.y + TITLEBAR_H;
  const bodyH = win.h - TITLEBAR_H;

  ctx.save();
  ctx.beginPath();
  ctx.rect(win.x, bodyY, win.w, bodyH);
  ctx.clip();

  ctx.fillStyle = hexColor(_sigDeep);
  ctx.fillRect(win.x, bodyY, win.w, bodyH);

  // Falling columns; each head drags a short tail of glyphs behind it.
  const cellW = 22;
  const cellH = 16;
  const rows = Math.floor((bodyH - 10) / cellH);
  const tick = Math.floor(elapsed * 6);
  ctx.font = `500 13px ${MONO}`;
  ctx.textAlign = 'center';
  for (let c = 0; c < Math.floor(win.w / cellW); c += 1) {
    const span = rows + 9;
    const head = ((elapsed * (5 + hash2(c, 3) * 9) + hash2(c, 7) * span) % span) - 4;
    const first = Math.max(0, Math.floor(head) - 7);
    const last = Math.min(rows - 1, Math.floor(head));
    for (let r = first; r <= last; r += 1) {
      const behind = head - r;
      if (behind < 0) continue;
      const glyph = RAIN_GLYPHS[Math.floor(hash2(c * 5.3, r + tick) * 1000) % RAIN_GLYPHS.length];
      ctx.fillStyle = behind < 1
        ? hexColor(_sigHead)
        : hexAlpha(_sigTrail, 0.5 * (1 - behind / 7));
      ctx.fillText(glyph, win.x + c * cellW + cellW / 2, bodyY + 12 + r * cellH);
    }
  }

  // Dot-matrix name: a soft bloom pass, then the crisp dots on top.
  const stamp = getTintedSignature(terminal, TERM_W, TERM_H, paletteKey);
  const scale = Math.min(win.w / TERM_W, bodyH / (TERM_H - TITLEBAR_H));
  const dw = TERM_W * scale;
  const dh = TERM_H * scale;
  const dx = win.x + (win.w - dw) / 2;
  const dy = bodyY + (bodyH - dh) / 2;
  ctx.save();
  ctx.shadowColor = hexColor(_sigAccent);
  ctx.shadowBlur = 18;
  ctx.globalAlpha = 0.55;
  ctx.drawImage(stamp, dx, dy, dw, dh);
  ctx.restore();
  ctx.drawImage(stamp, dx, dy, dw, dh);

  ctx.fillStyle = hexColor(_sigAccent);
  ctx.globalAlpha = 0.8;
  ctx.fillRect(win.x + win.w / 2 - 58, win.y + win.h - 42, 116, 2);
  ctx.globalAlpha = 1;

  ctx.textAlign = 'center';
  ctx.font = `400 11.5px ${MONO}`;
  ctx.fillStyle = tier.dim;
  ctx.fillText('local-first · 5 projects', win.x + win.w / 2, win.y + win.h - 20);
  ctx.textAlign = 'left';

  ctx.fillStyle = 'rgba(0,0,0,0.16)';
  for (let sy = bodyY; sy < win.y + win.h; sy += 4) ctx.fillRect(win.x, sy, win.w, 1);

  // Phosphor top-to-bottom scan-in sweep when revealing the signature.
  const reveal = terminal.signatureReveal ?? 1;
  if (reveal < 0.995) {
    const scanY = bodyY + bodyH * reveal;
    ctx.fillStyle = '#071712';
    ctx.fillRect(win.x, scanY, win.w, win.y + win.h - scanY);
    ctx.fillStyle = hexColor(_sigHead);
    ctx.globalAlpha = 0.85 * (1 - reveal);
    ctx.fillRect(win.x, Math.max(bodyY, scanY - 3), win.w, 3);
    ctx.globalAlpha = 1;
  }

  ctx.restore();
}

function drawRoundedRect(ctx, x, y, w, h, r) {
  const rad = Math.min(r, w / 2, h / 2);
  ctx.beginPath();
  ctx.moveTo(x + rad, y);
  ctx.lineTo(x + w - rad, y);
  ctx.quadraticCurveTo(x + w, y, x + w, y + rad);
  ctx.lineTo(x + w, y + h - rad);
  ctx.quadraticCurveTo(x + w, y + h, x + w - rad, y + h);
  ctx.lineTo(x + rad, y + h);
  ctx.quadraticCurveTo(x, y + h, x, y + h - rad);
  ctx.lineTo(x, y + rad);
  ctx.quadraticCurveTo(x, y, x + rad, y);
  ctx.closePath();
}

function drawScreenOff(ctx, terminal) {
  // Powered-off matte dark laptop panel — no fake desktop screen.
  ctx.fillStyle = '#040607';
  ctx.fillRect(0, 0, TERM_W, TERM_H);

  // Subtle diagonal matte-glass reflection across the turned-off display.
  const sheen = ctx.createLinearGradient(0, 0, TERM_W, TERM_H);
  sheen.addColorStop(0, 'rgba(255,255,255,0.035)');
  sheen.addColorStop(0.45, 'rgba(255,255,255,0.008)');
  sheen.addColorStop(1, 'rgba(0,0,0,0)');
  ctx.fillStyle = sheen;
  ctx.fillRect(0, 0, TERM_W, TERM_H);

  // Subtle standby indicator dot in the bottom-right corner.
  ctx.fillStyle = 'rgba(255,255,255,0.22)';
  ctx.beginPath();
  ctx.arc(TERM_W - 18, TERM_H - 16, 2.2, 0, Math.PI * 2);
  ctx.fill();

  // Whisper hint only when hovering the turned-off screen up close.
  if (terminal.hoverControl === 'power-on') {
    ctx.textAlign = 'center';
    ctx.font = `400 11px ${MONO}`;
    ctx.fillStyle = 'rgba(255,255,255,0.34)';
    ctx.fillText('display off · click or press any key to wake', TERM_W / 2, TERM_H / 2 + 4);
    ctx.textAlign = 'left';
  }
}

function drawMinimizedZen(ctx, elapsed, tier) {
  const { accent, ink, dim, status } = tier;

  // Minimalist zen clock & light-phase focus display (distinct from terminal & screen-off).
  ctx.fillStyle = '#06110e';
  ctx.fillRect(0, 0, TERM_W, TERM_H);

  // Subtle ambient dot field.
  ctx.fillStyle = 'rgba(255,255,255,0.045)';
  for (let gy = 18; gy < TERM_H; gy += 18) {
    for (let gx = 18; gx < TERM_W; gx += 18) {
      ctx.fillRect(gx, gy, 1.5, 1.5);
    }
  }

  const now = new Date();
  const clock = `${String(now.getHours()).padStart(2, '0')}:${String(now.getMinutes()).padStart(2, '0')}`;

  ctx.textAlign = 'center';
  ctx.font = `600 66px ${MONO}`;
  ctx.fillStyle = ink;
  ctx.fillText(clock, TERM_W / 2, TERM_H * 0.48);

  // Accent divider + live light status.
  ctx.fillStyle = accent;
  ctx.fillRect(TERM_W / 2 - 44, TERM_H * 0.57, 88, 2);

  ctx.font = `500 13px ${MONO}`;
  ctx.fillStyle = accent;
  ctx.fillText(`standby · ${status}`, TERM_W / 2, TERM_H * 0.67);

  // Subtle breathing wave dots.
  for (let i = 0; i < 9; i += 1) {
    const a = 0.25 + 0.7 * Math.abs(Math.sin(elapsed * 1.4 + i * 0.55));
    ctx.fillStyle = accent;
    ctx.globalAlpha = a * 0.7;
    ctx.fillRect(TERM_W / 2 - 36 + i * 9, TERM_H * 0.75, 4, 4);
  }
  ctx.globalAlpha = 1;

  ctx.font = `400 10.5px ${MONO}`;
  ctx.fillStyle = dim;
  ctx.fillText('click or type to restore terminal', TERM_W / 2, TERM_H - 22);
  ctx.textAlign = 'left';
}

function drawWindowVoid(ctx) {
  // Clean dark matte frame behind the inset floating window (no desktop clutter).
  ctx.fillStyle = '#040a0c';
  ctx.fillRect(0, 0, TERM_W, TERM_H);
  ctx.fillStyle = 'rgba(255,255,255,0.045)';
  for (let gy = 14; gy < TERM_H; gy += 14) {
    for (let gx = 14; gx < TERM_W; gx += 14) {
      ctx.fillRect(gx, gy, 1.25, 1.25);
    }
  }
}

function drawWindowsCaptionButtons(ctx, win, state, hoverControl, ink, dim) {
  const right = win.x + win.w;
  const cy = win.y + TITLEBAR_H / 2;
  const minX = right - WIN_BTN_W * 3;
  const maxX = right - WIN_BTN_W * 2;
  const closeX = right - WIN_BTN_W;

  // Hover fills (Close turns Windows crimson).
  if (hoverControl === 'min') {
    ctx.fillStyle = 'rgba(255,255,255,0.12)';
    ctx.fillRect(minX, win.y, WIN_BTN_W, TITLEBAR_H);
  }
  if (hoverControl === 'max') {
    ctx.fillStyle = 'rgba(255,255,255,0.12)';
    ctx.fillRect(maxX, win.y, WIN_BTN_W, TITLEBAR_H);
  }
  if (hoverControl === 'close') {
    ctx.fillStyle = '#c42b1c';
    ctx.fillRect(closeX, win.y, WIN_BTN_W, TITLEBAR_H);
  }

  ctx.strokeStyle = hoverControl === 'min' ? ink : dim;
  ctx.lineWidth = 1.25;
  ctx.lineCap = 'square';

  // Minimize: crisp horizontal dash (—)
  const minCx = minX + WIN_BTN_W / 2;
  ctx.beginPath();
  ctx.moveTo(minCx - 5, cy + 1);
  ctx.lineTo(minCx + 5, cy + 1);
  ctx.stroke();

  // Maximize / Restore: single square when windowed, overlapping double-square when maximized
  const maxCx = maxX + WIN_BTN_W / 2;
  ctx.strokeStyle = hoverControl === 'max' ? ink : dim;
  if (state === 'maximized') {
    ctx.strokeRect(maxCx - 4.5, cy - 2.5, 7, 7);
    ctx.beginPath();
    ctx.moveTo(maxCx - 2.5, cy - 4.5);
    ctx.lineTo(maxCx + 4.5, cy - 4.5);
    ctx.lineTo(maxCx + 4.5, cy + 2.5);
    ctx.stroke();
  } else {
    ctx.strokeRect(maxCx - 4.5, cy - 4.5, 9, 9);
  }

  // Close: crisp diagonal X (×)
  const closeCx = closeX + WIN_BTN_W / 2;
  ctx.strokeStyle = hoverControl === 'close' ? '#ffffff' : dim;
  ctx.beginPath();
  ctx.moveTo(closeCx - 4.5, cy - 4.5);
  ctx.lineTo(closeCx + 4.5, cy + 4.5);
  ctx.moveTo(closeCx + 4.5, cy - 4.5);
  ctx.lineTo(closeCx - 4.5, cy + 4.5);
  ctx.stroke();
}

function drawTerminal(terminal, elapsed, phaseKey = 'day', atm = null) {
  const { ctx } = terminal;
  const w = TERM_W;
  const h = TERM_H;

  const tier = TIERS[phaseKey] || TIERS.day;
  const { glow, accent, ink, dim, status } = tier;
  const signatureKey = signaturePalette(atm ? atm.coreColor : accent);
  const dots = '.'.repeat(1 + (Math.floor(elapsed * 2) % 3));
  const state = terminal.windowState || 'maximized';

  ctx.setTransform(TERM_SCALE, 0, 0, TERM_SCALE, 0, 0);
  ctx.globalAlpha = 1;
  ctx.shadowBlur = 0;
  ctx.textAlign = 'left';

  if (state === 'off') {
    drawScreenOff(ctx, terminal);
    return;
  }

  if (state === 'minimized') {
    drawMinimizedZen(ctx, elapsed, tier);
    return;
  }

  if (state === 'windowed') {
    drawWindowVoid(ctx);
  }

  const win = getTerminalWindowRect(state);
  const isWindowed = state === 'windowed';

  ctx.save();
  if (isWindowed) {
    ctx.shadowColor = 'rgba(0,0,0,0.55)';
    ctx.shadowBlur = 18;
    ctx.shadowOffsetY = 6;
    drawRoundedRect(ctx, win.x, win.y, win.w, win.h, 7);
    ctx.fillStyle = '#071712';
    ctx.fill();
    ctx.shadowBlur = 0;
    ctx.shadowOffsetY = 0;
    drawRoundedRect(ctx, win.x, win.y, win.w, win.h, 7);
    ctx.clip();
  } else {
    ctx.fillStyle = '#071712';
    ctx.fillRect(win.x, win.y, win.w, win.h);
  }

  // Windows Terminal title bar.
  ctx.fillStyle = terminal.signature ? hexColor(_sigDeep) : '#0c241d';
  ctx.fillRect(win.x, win.y, win.w, TITLEBAR_H);

  // Subtle active tab pill on the left (Windows Terminal aesthetic).
  drawRoundedRect(ctx, win.x + 8, win.y + 5, 198, TITLEBAR_H - 5, 5);
  ctx.fillStyle = terminal.signature ? 'rgba(255,255,255,0.06)' : '#071712';
  ctx.fill();

  ctx.font = `600 10.5px ${MONO}`;
  ctx.fillStyle = accent;
  ctx.fillText('>_', win.x + 16, win.y + 20);

  ctx.font = `500 10.5px ${MONO}`;
  ctx.fillStyle = ink;
  ctx.fillText('thijn@win  ~/projects', win.x + 34, win.y + 20);

  // Live clock neatly tucked left of the Windows caption buttons.
  const now = new Date();
  const clock = `${String(now.getHours()).padStart(2, '0')}:${String(now.getMinutes()).padStart(2, '0')}`;
  ctx.textAlign = 'right';
  ctx.font = `400 10px ${MONO}`;
  ctx.fillStyle = dim;
  ctx.fillText(clock, win.x + win.w - WIN_BTN_W * 3 - 10, win.y + 19);
  ctx.textAlign = 'left';

  // Windows minimize / maximize-restore / close controls on top-right.
  drawWindowsCaptionButtons(ctx, win, state, terminal.hoverControl, ink, dim);

  ctx.fillStyle = 'rgba(255,255,255,0.08)';
  ctx.fillRect(win.x, win.y + TITLEBAR_H - 1, win.w, 1);

  if (terminal.signature) {
    drawSignature(terminal, elapsed, signatureKey, tier, win);
  } else {
    const ox = win.x;
    const oy = win.y;
    const scaleY = isWindowed ? 0.88 : 1;

    // Accent rail down the left edge.
    ctx.globalAlpha = 0.45;
    ctx.fillStyle = accent;
    ctx.fillRect(ox + 18, oy + 46, 2, win.h - 76);
    ctx.globalAlpha = 1;

    ctx.font = `500 ${isWindowed ? 14.5 : 16}px ${MONO}`;
    let y = oy + (isWindowed ? 68 : 78);

    ctx.fillStyle = accent;
    ctx.fillText('>', ox + 32, y);
    ctx.fillStyle = ink;
    ctx.fillText(`building${dots}`, ox + 50, y);

    y += Math.round(26 * scaleY);
    ctx.font = `400 ${isWindowed ? 10.5 : 11.5}px ${MONO}`;
    ctx.fillStyle = dim;
    ctx.fillText('dither-studio · hilt · cortex · w3plan · papersplease', ox + 32, y);

    y += Math.round(38 * scaleY);
    ctx.font = `500 ${isWindowed ? 12.5 : 13.5}px ${MONO}`;
    ctx.fillStyle = dim;
    ctx.fillText('> light:', ox + 32, y);

    y += Math.round(30 * scaleY);
    ctx.font = `600 ${isWindowed ? 24 : 27}px ${MONO}`;
    ctx.fillStyle = accent;
    if (glow > 0) {
      ctx.shadowColor = accent;
      ctx.shadowBlur = glow;
    }
    ctx.fillText(status, ox + 32, y);
    ctx.shadowBlur = 0;

    y += Math.round(34 * scaleY);
    const barWidth = isWindowed ? 152 : 176;
    ctx.fillStyle = 'rgba(255,255,255,0.09)';
    ctx.fillRect(ox + 32, y, barWidth, 5);
    const progress = 0.28 + 0.68 * ((elapsed * 0.055) % 1);
    ctx.fillStyle = accent;
    ctx.fillRect(ox + 32, y, barWidth * progress, 5);

    ctx.font = `400 10px ${MONO}`;
    ctx.fillStyle = dim;
    ctx.fillText('build', ox + 32, y - 8);
    ctx.fillText(`${Math.round(progress * 100)}%`, ox + 32 + barWidth + 10, y + 5);

    const barX = ox + win.w - (isWindowed ? 116 : 162);
    for (let b = 0; b < 8; b += 1) {
      const amp = 0.25 + 0.75 * Math.abs(Math.sin(elapsed * 2.1 + b * 0.85));
      const bh = Math.round(amp * (isWindowed ? 15 : 18));
      ctx.fillStyle = accent;
      ctx.globalAlpha = 0.22 + amp * 0.48;
      ctx.fillRect(barX + b * 11, y + 5 - bh, 6, bh);
    }
    ctx.globalAlpha = 1;

    if (terminal.shellActive || terminal.inputBuffer || terminal.outputLine) {
      const promptY = oy + win.h - 20;
      if (terminal.outputLine) {
        ctx.font = `400 10.5px ${MONO}`;
        ctx.fillStyle = ink;
        const maxWidth = win.w - 64;
        const rawLines = String(terminal.outputLine).split('\n');
        const wrapped = [];
        for (const raw of rawLines) {
          if (ctx.measureText(raw).width <= maxWidth) {
            wrapped.push(raw);
            continue;
          }
          const words = raw.split(' ');
          let line = '';
          for (const word of words) {
            const candidate = line ? `${line} ${word}` : word;
            if (line && ctx.measureText(candidate).width > maxWidth) {
              wrapped.push(line);
              line = word;
            } else {
              line = candidate;
            }
          }
          if (line) wrapped.push(line);
        }
        const visible = wrapped.slice(0, 2);
        const startY = visible.length > 1 ? promptY - 38 : promptY - 22;
        for (let i = 0; i < visible.length; i += 1) {
          ctx.fillText(visible[i], ox + 32, startY + i * 15);
        }
      }
      ctx.font = `500 12.5px ${MONO}`;
      ctx.fillStyle = accent;
      const prompt = `PS> ${terminal.inputBuffer}`;
      ctx.fillText(prompt, ox + 32, promptY);
      const cursorX = ox + 32 + ctx.measureText(prompt).width + 3;
      ctx.globalAlpha = Math.floor(elapsed * 2.2) % 2 === 0 ? 0.95 : 0.15;
      ctx.fillRect(Math.min(ox + win.w - 32, cursorX), promptY - 11, 7, 14);
      ctx.globalAlpha = 1;
    } else {
      const idleY = oy + win.h - 22;
      ctx.fillStyle = accent;
      ctx.globalAlpha = Math.floor(elapsed * 1.8) % 2 === 0 ? 0.95 : 0.12;
      ctx.fillRect(ox + 32, idleY - 12, 8, 15);
      ctx.globalAlpha = 1;
      ctx.font = `400 11px ${MONO}`;
      ctx.fillStyle = dim;
      ctx.fillText('local-first · 5 projects  ·  cd <project>', ox + 48, idleY);
    }

    ctx.fillStyle = 'rgba(0,0,0,0.08)';
    for (let sy = oy + TITLEBAR_H; sy < oy + win.h; sy += 4) ctx.fillRect(ox, sy, win.w, 1);
  }

  ctx.restore();

  if (isWindowed) {
    drawRoundedRect(ctx, win.x + 0.5, win.y + 0.5, win.w - 1, win.h - 1, 7);
    ctx.strokeStyle = 'rgba(255,255,255,0.22)';
    ctx.lineWidth = 1;
    ctx.stroke();
  }

  // Very gentle top screen sheen.
  const gradient = ctx.createLinearGradient(0, 0, 0, h);
  gradient.addColorStop(0, 'rgba(0,0,0,0.14)');
  gradient.addColorStop(0.25, 'rgba(0,0,0,0)');
  ctx.fillStyle = gradient;
  ctx.fillRect(0, 0, w, h);
}

// Adaptive texture cadence: 0fps when powered off, ~3fps in wide view, ~10fps zoomed in.
export function updateTerminalTexture(terminal, elapsed, atm = null) {
  const phaseKey = (atm && atm.key) || 'day';
  const tier = (TIERS[phaseKey] || TIERS.day).idx;
  const isOff = terminal.windowState === 'off';
  const signature = Boolean(terminal.signature) && !isOff;
  if (signature && !terminal.lastSignature) {
    terminal.signatureStartedAt = elapsed;
    terminal.signatureReveal = 0;
  }
  if (signature) {
    terminal.signatureReveal = Math.min(1, Math.max(0, (elapsed - terminal.signatureStartedAt) / 0.36));
  } else {
    terminal.signatureReveal = 1;
  }

  let interval = terminal.isZoomed ? 1 / 10 : 1 / 3;
  if (signature && terminal.signatureReveal < 1) interval = 1 / 20;
  else if (signature) interval = 1 / 9;
  else if (isOff) interval = Infinity;

  const signatureKey = signature
    ? signaturePalette(atm ? atm.coreColor : TIERS[phaseKey].accent)
    : '';
  const due =
    terminal.dirty ||
    elapsed - terminal.lastDraw > interval ||
    tier !== terminal.lastTier ||
    signature !== terminal.lastSignature ||
    signatureKey !== terminal.lastSignatureKey;
  if (!due) return;

  terminal.dirty = false;
  terminal.lastDraw = elapsed;
  terminal.lastTier = tier;
  terminal.lastSignature = signature;
  terminal.lastSignatureKey = signatureKey;
  drawTerminal(terminal, elapsed, phaseKey, atm);
  terminal.texture.needsUpdate = true;
}

/* Generated textures (created once per workstation, disposed with it) */

function seededRandom(seed) {
  let s = seed;
  return () => {
    s = (s * 16807) % 2147483647;
    return (s - 1) / 2147483646;
  };
}

// Broad, low-frequency grain: anything finer would only fight the dither.
function createWoodTexture() {
  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 128;
  const ctx = canvas.getContext('2d');
  ctx.fillStyle = '#f6f2ec';
  ctx.fillRect(0, 0, 256, 128);

  const rand = seededRandom(11);
  for (let i = 0; i < 26; i += 1) {
    const y = rand() * 128;
    const amp = 1.5 + rand() * 4;
    const freq = 1 + Math.floor(rand() * 2);
    const dark = rand() > 0.42;
    ctx.strokeStyle = dark
      ? `rgba(118,92,64,${0.05 + rand() * 0.09})`
      : `rgba(255,255,255,${0.08 + rand() * 0.1})`;
    ctx.lineWidth = 1.5 + rand() * 5;
    ctx.beginPath();
    for (let x = 0; x <= 256; x += 8) {
      const yy = y + Math.sin((x / 256) * Math.PI * 2 * freq + i * 1.7) * amp;
      if (x === 0) ctx.moveTo(x, yy);
      else ctx.lineTo(x, yy);
    }
    ctx.stroke();
  }

  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  return texture;
}

// White radial falloff: the alpha source for contact decals and light spill.
function createRadialTexture() {
  const canvas = document.createElement('canvas');
  canvas.width = 64;
  canvas.height = 64;
  const ctx = canvas.getContext('2d');
  const gradient = ctx.createRadialGradient(32, 32, 0, 32, 32, 32);
  gradient.addColorStop(0, 'rgba(255,255,255,1)');
  gradient.addColorStop(0.35, 'rgba(255,255,255,0.62)');
  gradient.addColorStop(0.7, 'rgba(255,255,255,0.18)');
  gradient.addColorStop(1, 'rgba(255,255,255,0)');
  ctx.fillStyle = gradient;
  ctx.fillRect(0, 0, 64, 64);
  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  return texture;
}

// Page layers on the notebook's block edge.
function createPageTexture() {
  const canvas = document.createElement('canvas');
  canvas.width = 32;
  canvas.height = 32;
  const ctx = canvas.getContext('2d');
  ctx.fillStyle = '#ffffff';
  ctx.fillRect(0, 0, 32, 32);
  ctx.fillStyle = 'rgba(120,108,88,0.22)';
  for (let y = 3; y < 32; y += 6) ctx.fillRect(0, y, 32, 2);
  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  return texture;
}

// Velvety roasted-hazelnut espresso crema with a dark rim and warm center swirl.
function createCremaTexture() {
  const size = 64;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d');
  const cx = size / 2;
  const cy = size / 2;

  const base = ctx.createRadialGradient(cx - 3, cy - 3, 2, cx, cy, cx);
  base.addColorStop(0, '#c0824a');
  base.addColorStop(0.42, '#995b2d');
  base.addColorStop(0.78, '#6a381b');
  base.addColorStop(1, '#361a0d');
  ctx.fillStyle = base;
  ctx.fillRect(0, 0, size, size);

  // Subtle tiger-stripe crema mottling.
  const rand = seededRandom(43);
  for (let i = 0; i < 18; i += 1) {
    const a = rand() * Math.PI * 2;
    const rad = rand() * (cx * 0.72);
    const rx = 2 + rand() * 5;
    const ry = 1.5 + rand() * 3.5;
    ctx.save();
    ctx.translate(cx + Math.cos(a) * rad, cy + Math.sin(a) * rad);
    ctx.rotate(rand() * Math.PI);
    ctx.fillStyle = rand() > 0.45 ? 'rgba(218, 164, 108, 0.22)' : 'rgba(54, 24, 10, 0.22)';
    ctx.beginPath();
    ctx.ellipse(0, 0, rx, ry, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }

  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  return texture;
}

/* Geometry helpers */

function paint(geometry, hex) {
  const color = new THREE.Color(hex);
  const count = geometry.attributes.position.count;
  const colors = new Float32Array(count * 3);
  for (let i = 0; i < count; i += 1) {
    colors[i * 3] = color.r;
    colors[i * 3 + 1] = color.g;
    colors[i * 3 + 2] = color.b;
  }
  geometry.setAttribute('color', new THREE.BufferAttribute(colors, 3));
  return geometry;
}

function place(geometry, x = 0, y = 0, z = 0, rx = 0, ry = 0, rz = 0) {
  _dummy.position.set(x, y, z);
  _dummy.rotation.set(rx, ry, rz);
  _dummy.scale.set(1, 1, 1);
  _dummy.updateMatrix();
  geometry.applyMatrix4(_dummy.matrix);
  return geometry;
}

function merge(parts) {
  const merged = mergeGeometries(parts, false);
  for (const part of parts) part.dispose();
  return merged;
}

// Zero-cost hit proxy: never drawn (material.visible = false) but still raycast,
// so small props get a generous, honest click target.
function createHitProxy(geometry, hitMat) {
  const mesh = new THREE.Mesh(geometry, hitMat);
  mesh.userData.hitProxy = true;
  return mesh;
}

/* Procedural models */

function paintDeskSlab(geometry) {
  const pos = geometry.attributes.position;
  const nor = geometry.attributes.normal;
  const count = pos.count;
  const colors = new Float32Array(count * 3);
  const top = new THREE.Color(COLORS.deskTop);
  const lip = new THREE.Color(COLORS.deskLip);
  const edge = new THREE.Color(COLORS.deskEdge);
  const under = new THREE.Color(COLORS.deskUnder);
  const c = new THREE.Color();
  for (let i = 0; i < count; i += 1) {
    const ny = nor.getY(i);
    const y = pos.getY(i);
    if (ny > 0.94) c.copy(top);
    else if (ny > 0.2) c.copy(lip); // bevel catches light: the bright front edge
    else if (ny > -0.35) c.copy(edge).lerp(under, THREE.MathUtils.clamp(0.5 - y / DESK.t, 0, 1) * 0.6);
    else c.copy(under);
    colors[i * 3] = c.r;
    colors[i * 3 + 1] = c.g;
    colors[i * 3 + 2] = c.b;
  }
  geometry.setAttribute('color', new THREE.BufferAttribute(colors, 3));
}

function createDesk(textures) {
  const desk = new THREE.Group();

  // Lambert is plenty for matte wood under a dither pass, and far cheaper than PBR.
  const slabGeo = new RoundedBoxGeometry(DESK.w, DESK.t, DESK.d, 4, 0.024);
  paintDeskSlab(slabGeo);
  const slabMat = new THREE.MeshLambertMaterial({
    color: '#ffffff',
    vertexColors: true,
    map: textures.wood,
  });
  const slab = new THREE.Mesh(slabGeo, slabMat);
  slab.position.y = TOP - DESK.t / 2;
  desk.add(slab);

  // Recessed apron: the shadow gap that makes the top read thin and floating.
  const apronMat = new THREE.MeshLambertMaterial({ color: COLORS.deskGap });
  const apron = new THREE.Mesh(
    new RoundedBoxGeometry(DESK.w - 0.24, 0.075, DESK.d - 0.26, 2, 0.02),
    apronMat,
  );
  apron.position.y = TOP - DESK.t - 0.032;
  desk.add(apron);

  const plane = new THREE.PlaneGeometry(1, 1);
  plane.rotateX(-Math.PI / 2);

  // Soft contact shadows under each prop: one instanced draw.
  const aoMat = new THREE.MeshBasicMaterial({
    color: '#000000',
    map: textures.radial,
    transparent: true,
    opacity: 0.34,
    depthWrite: false,
    polygonOffset: true,
    polygonOffsetFactor: -2,
    polygonOffsetUnits: -2,
  });
  const ao = new THREE.InstancedMesh(plane, aoMat, 4);
  const L = LAYOUT;
  const aoSpecs = [
    [L.laptop.x, L.laptop.z + 0.02, L.laptop.ry, 1.25, 0.95],
    [L.mug.x, L.mug.z, 0, 0.5, 0.5],
    [L.notebook.x, L.notebook.z, L.notebook.ry, 0.62, 0.82],
    [L.mascot.x, L.mascot.z + 0.015, L.mascot.ry, 0.34, 0.36],
  ];
  aoSpecs.forEach(([x, z, ry, sx, sz], i) => {
    _dummy.position.set(x, TOP + 0.0015, z);
    _dummy.rotation.set(0, ry, 0);
    _dummy.scale.set(sx, 1, sz);
    _dummy.updateMatrix();
    ao.setMatrixAt(i, _dummy.matrix);
  });
  ao.instanceMatrix.needsUpdate = true;
  ao.renderOrder = 1;
  ao.raycast = () => {};
  desk.add(ao);

  // Light spill: the screen's cool pool and the orb's warm one, additive, one draw.
  const spillMat = new THREE.MeshBasicMaterial({
    color: '#ffffff',
    map: textures.radial,
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    polygonOffset: true,
    polygonOffsetFactor: -3,
    polygonOffsetUnits: -3,
  });
  const spill = new THREE.InstancedMesh(plane, spillMat, 2);
  const spillSpecs = [
    [L.laptop.x + 0.04, L.laptop.z + 0.42, L.laptop.ry, 1.75, 1.25],
    [L.orb.x, L.orb.z, 0, 1.2, 1.2],
  ];
  spillSpecs.forEach(([x, z, ry, sx, sz], i) => {
    _dummy.position.set(x, TOP + 0.002, z);
    _dummy.rotation.set(0, ry, 0);
    _dummy.scale.set(sx, 1, sz);
    _dummy.updateMatrix();
    spill.setMatrixAt(i, _dummy.matrix);
    spill.setColorAt(i, _color.setRGB(0, 0, 0));
  });
  spill.instanceMatrix.needsUpdate = true;
  spill.renderOrder = 2;
  spill.raycast = () => {};
  desk.add(spill);

  return { desk, spill };
}

function createLaptop(terminal, detailMat, textures) {
  const laptop = new THREE.Group();
  laptop.position.set(LAYOUT.laptop.x, TOP, LAYOUT.laptop.z);
  laptop.rotation.y = LAYOUT.laptop.ry;

  const W = 0.86;
  const D = 0.6;
  const H = 0.026;
  const deckY = H + 0.0005;
  const wellZ = -0.085;

  // Modern Windows ultrabook chassis: dark graphite/slate lid & deck with crisp chamfers.
  const shellMat = new THREE.MeshPhongMaterial({
    color: '#343b3e',
    specular: '#6c767b',
    shininess: 52,
  });
  const keyMat = new THREE.MeshPhongMaterial({
    color: '#ffffff',
    specular: '#3a403c',
    shininess: 24,
  });

  const base = new THREE.Mesh(new RoundedBoxGeometry(W, H, D, 3, 0.005), shellMat);
  base.position.y = H / 2;
  laptop.add(base);

  // Key well, precision Windows touchpad, top-firing vents, status LED, and dual-barrel hinge.
  const deck = new THREE.Mesh(
    merge([
      place(paint(new THREE.BoxGeometry(0.75, 0.0012, 0.295), '#171c1e'), 0, deckY, wellZ),
      place(paint(new THREE.BoxGeometry(0.28, 0.0012, 0.162), '#262c2f'), 0, deckY, 0.172),
      place(paint(new THREE.BoxGeometry(0.28, 0.0014, 0.002), '#485256'), 0, deckY + 0.0002, 0.252),
      place(paint(new THREE.BoxGeometry(0.68, 0.0012, 0.016), '#1d2224'), 0, deckY, -0.258),
      place(paint(new THREE.BoxGeometry(0.11, 0.0035, 0.004), '#171c1e'), 0, H * 0.55, D / 2 + 0.0005),
      place(
        paint(new THREE.CylinderGeometry(0.0115, 0.0115, 0.22, 12), '#22282a'),
        -0.25, 0.018, -D / 2 + 0.004, 0, 0, Math.PI / 2,
      ),
      place(
        paint(new THREE.CylinderGeometry(0.0115, 0.0115, 0.22, 12), '#22282a'),
        0.25, 0.018, -D / 2 + 0.004, 0, 0, Math.PI / 2,
      ),
    ]),
    detailMat,
  );
  laptop.add(deck);

  // Keys sit in the well with visible gaps; 5 rows, spacebar row included.
  const pitchX = 0.74 / 13.4;
  const pitchZ = 0.054;
  const keyGeo = new RoundedBoxGeometry(0.044, 0.0045, 0.042, 1, 0.0016);
  const rows = [
    new Array(13).fill(1),
    new Array(13).fill(1),
    new Array(13).fill(1),
    new Array(13).fill(1),
    [1, 1, 1.5, 6, 1.5, 1, 1],
  ];
  const keyCount = rows.reduce((sum, row) => sum + row.length, 0);
  const keys = new THREE.InstancedMesh(keyGeo, keyMat, keyCount);
  const keySpecs = [];
  let keyIndex = 0;
  const rowWidth = 13 * pitchX;
  rows.forEach((row, r) => {
    let cursor = -rowWidth / 2;
    for (const units of row) {
      const width = units * pitchX;
      const kx = cursor + width / 2;
      const ky = deckY + 0.0028;
      const kz = wellZ + (r - 2) * pitchZ;
      const sx = (width - 0.011) / 0.044;
      const sz = r === 0 ? 0.62 : 1;
      _dummy.position.set(kx, ky, kz);
      _dummy.rotation.set(0, 0, 0);
      _dummy.scale.set(sx, 1, sz);
      _dummy.updateMatrix();
      keys.setMatrixAt(keyIndex, _dummy.matrix);
      keys.setColorAt(keyIndex, _color.set(COLORS.keyboard));
      keySpecs.push({ x: kx, y: ky, z: kz, sx, sz });
      keyIndex += 1;
      cursor += width;
    }
  });
  keys.instanceMatrix.needsUpdate = true;
  if (keys.instanceColor) keys.instanceColor.needsUpdate = true;
  keys.userData.laptopPart = 'keys';
  laptop.add(keys);

  // Backlight seam between keyboard and hinge (the original accent strip).
  const glowMat = new THREE.MeshBasicMaterial({ color: '#5fd2ae' });
  const glowStrip = new THREE.Mesh(new THREE.BoxGeometry(0.52, 0.0014, 0.0045), glowMat);
  glowStrip.position.set(0, deckY + 0.0004, -0.255);
  laptop.add(glowStrip);

  // Display lid, opened to ~107 degrees around the hinge axis.
  const lidPivot = new THREE.Group();
  lidPivot.position.set(0, 0.019, -D / 2 + 0.004);
  lidPivot.rotation.x = -0.3;
  laptop.add(lidPivot);

  const LW = W;
  const LH = 0.57;
  const LT = 0.011;
  const lidY = LH / 2 + 0.004;

  const lid = new THREE.Mesh(new RoundedBoxGeometry(LW, LH, LT, 3, 0.005), shellMat);
  lid.position.y = lidY;
  lidPivot.add(lid);

  // Glass bezel inset from the aluminium rim, so the lid has a lip.
  const bezelMat = new THREE.MeshPhongMaterial({
    color: '#0b100f',
    specular: '#59605d',
    shininess: 90,
  });
  const bezel = new THREE.Mesh(new THREE.PlaneGeometry(LW - 0.014, LH - 0.014), bezelMat);
  bezel.position.set(0, lidY, LT / 2 + 0.0006);
  bezel.userData.laptopPart = 'screen';
  lidPivot.add(bezel);

  const screenMat = new THREE.MeshBasicMaterial({
    map: terminal.texture,
    toneMapped: true,
  });
  const screen = new THREE.Mesh(new THREE.PlaneGeometry(0.775, 0.484), screenMat);
  screen.position.set(0, lidY + 0.012, LT / 2 + 0.0013);
  screen.userData.laptopPart = 'display';
  lidPivot.add(screen);

  // Subtle Windows-style top webcam pill on the upper bezel.
  const camPill = new THREE.Mesh(
    new THREE.PlaneGeometry(0.042, 0.008),
    new THREE.MeshBasicMaterial({ color: '#1b2224' }),
  );
  camPill.position.set(0, lidY + LH / 2 - 0.014, LT / 2 + 0.0014);
  camPill.raycast = () => {};
  lidPivot.add(camPill);

  // A broad, low-opacity halo behind the lid: the screen spills light around
  // the bezel at night without becoming a bright rectangle. It lies in the lid
  // plane on purpose: a camera-facing sprite tilts into the panel and cuts a
  // hard diagonal across the screen at most view angles.
  const screenGlow = new THREE.Mesh(
    new THREE.PlaneGeometry(1.12, 0.72),
    new THREE.MeshBasicMaterial({
      color: '#ffc48a',
      map: textures.radial,
      transparent: true,
      opacity: 0.04,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
    }),
  );
  screenGlow.position.set(0, lidY, -0.06);
  screenGlow.raycast = () => {};
  lidPivot.add(screenGlow);

  // Anchor used to aim the screen point light and the prompt particles.
  const screenAnchor = new THREE.Object3D();
  screenAnchor.position.set(0, lidY, 0.2);
  lidPivot.add(screenAnchor);

  const keyboardAnchor = new THREE.Object3D();
  keyboardAnchor.position.set(0, 0.05, -0.04);
  laptop.add(keyboardAnchor);

  return { laptop, screenMat, glowMat, screenAnchor, keyboardAnchor, lidPivot, screenGlow, keys, keySpecs };
}

function createMug(hitMat, textures) {
  const mug = new THREE.Group();
  mug.position.set(LAYOUT.mug.x, TOP, LAYOUT.mug.z);

  /* 1. Morning / Day vessel: Italian porcelain espresso demitasse + ceramic saucer */
  const espressoGroup = new THREE.Group();
  mug.add(espressoGroup);

  const espressoCeramicMat = new THREE.MeshPhongMaterial({
    color: COLORS.espressoCup,
    specular: '#6c665d',
    shininess: 64,
  });

  // Sculpted concave ceramic saucer with a foot ring and central cup well.
  const saucerProfile = [
    [0.0001, 0.0], [0.084, 0.0], [0.092, 0.004], [0.124, 0.011],
    [0.145, 0.022], [0.147, 0.025], [0.141, 0.026], [0.118, 0.017],
    [0.072, 0.012], [0.054, 0.011], [0.048, 0.009], [0.0001, 0.009],
  ].map(([x, y]) => new THREE.Vector2(x, y));
  const saucer = new THREE.Mesh(new THREE.LatheGeometry(saucerProfile, 44), espressoCeramicMat);
  espressoGroup.add(saucer);

  const espressoBody = new THREE.Group();
  espressoBody.position.y = 0.01;
  espressoBody.rotation.y = LAYOUT.mug.ry;
  espressoGroup.add(espressoBody);

  // Classic thick-walled tulip demitasse silhouette (~6 cm tall).
  const demitasseProfile = [
    [0.0001, 0.0], [0.042, 0.0], [0.047, 0.008], [0.056, 0.026],
    [0.070, 0.060], [0.079, 0.102], [0.083, 0.136], [0.082, 0.144],
    [0.077, 0.147], [0.072, 0.143], [0.070, 0.118], [0.062, 0.068],
    [0.047, 0.032], [0.0001, 0.024],
  ].map(([x, y]) => new THREE.Vector2(x, y));
  const demitasseLathe = new THREE.LatheGeometry(demitasseProfile, 40);

  const espArc = Math.PI * 1.18;
  const espHandle = new THREE.TorusGeometry(0.035, 0.0105, 10, 24, espArc);
  espHandle.rotateZ(-espArc / 2);
  espHandle.translate(0.088, 0.084, 0);

  const espressoShell = new THREE.Mesh(merge([demitasseLathe, espHandle]), espressoCeramicMat);
  espressoBody.add(espressoShell);

  // Warm roasted-espresso pinstripe band near the upper rim.
  const stripeMat = new THREE.MeshLambertMaterial({ color: COLORS.espressoStripe });
  const stripe = new THREE.Mesh(new THREE.TorusGeometry(0.0822, 0.0022, 6, 40), stripeMat);
  stripe.rotation.x = Math.PI / 2;
  stripe.position.y = 0.132;
  espressoBody.add(stripe);

  const cremaMat = new THREE.MeshPhongMaterial({
    color: '#ffffff',
    map: textures.crema,
    specular: ESPRESSO_SPECULAR,
    shininess: 96,
  });
  const crema = new THREE.Mesh(new THREE.CircleGeometry(0.071, 32), cremaMat);
  crema.rotation.x = -Math.PI / 2;
  crema.position.y = 0.121;
  espressoBody.add(crema);

  const espressoRippleMat = new THREE.MeshBasicMaterial({
    color: '#f2cfb0',
    transparent: true,
    opacity: 0,
    depthWrite: false,
  });
  const espressoRipple = new THREE.Mesh(new THREE.RingGeometry(0.015, 0.023, 24), espressoRippleMat);
  espressoRipple.rotation.x = -Math.PI / 2;
  espressoRipple.position.y = 0.1225;
  espressoRipple.visible = false;
  espressoRipple.raycast = () => {};
  espressoBody.add(espressoRipple);

  /* 2. Evening / Night vessel: tall ceramic mug + wooden coaster + rooibos tea tag */
  const teaGroup = new THREE.Group();
  mug.add(teaGroup);

  const coasterMat = new THREE.MeshLambertMaterial({ color: COLORS.coaster });
  const coaster = new THREE.Mesh(new THREE.CylinderGeometry(0.146, 0.149, 0.009, 40), coasterMat);
  coaster.position.y = 0.0045;
  teaGroup.add(coaster);

  const body = new THREE.Group();
  body.position.y = 0.009;
  body.rotation.y = LAYOUT.mug.ry;
  teaGroup.add(body);

  // Lathe profile: foot chamfer, a gentle taper, a rounded rim and a real wall.
  const profile = [
    [0.0001, 0.0], [0.086, 0.0], [0.095, 0.008], [0.099, 0.04],
    [0.104, 0.14], [0.108, 0.226], [0.107, 0.236], [0.103, 0.24],
    [0.098, 0.236], [0.096, 0.21], [0.092, 0.06], [0.082, 0.03], [0.0001, 0.026],
  ].map(([x, y]) => new THREE.Vector2(x, y));
  const lathe = new THREE.LatheGeometry(profile, 44);

  const arc = Math.PI * 1.22;
  const handle = new THREE.TorusGeometry(0.056, 0.0135, 10, 26, arc);
  handle.rotateZ(-arc / 2);
  handle.translate(0.128, 0.128, 0);

  // Glazed ceramic: soft, wide specular.
  const mugMat = new THREE.MeshPhongMaterial({
    color: COLORS.mug,
    specular: '#5d5a54',
    shininess: 46,
  });
  const shell = new THREE.Mesh(merge([lathe, handle]), mugMat);
  body.add(shell);

  const coffeeMat = new THREE.MeshPhongMaterial({
    color: ROOIBOS_LIQUID,
    specular: ROOIBOS_SPECULAR,
    shininess: 110,
  });
  const coffee = new THREE.Mesh(new THREE.CircleGeometry(0.0955, 36), coffeeMat);
  coffee.rotation.x = -Math.PI / 2;
  coffee.position.y = 0.198;
  body.add(coffee);

  // Subtle concentric ripple ring on the liquid surface when the mug is tapped.
  const coffeeRippleMat = new THREE.MeshBasicMaterial({
    color: '#ffe8d2',
    transparent: true,
    opacity: 0,
    depthWrite: false,
  });
  const coffeeRipple = new THREE.Mesh(new THREE.RingGeometry(0.022, 0.032, 28), coffeeRippleMat);
  coffeeRipple.rotation.x = -Math.PI / 2;
  coffeeRipple.position.y = 0.1995;
  coffeeRipple.visible = false;
  coffeeRipple.raycast = () => {};
  body.add(coffeeRipple);

  // The paper tag of a rooibos bag, hung over the rim on the side away from the
  // handle: a string down the wall and a small printed tag at its end.
  const tagMat = new THREE.MeshLambertMaterial({
    color: COLORS.teaTag,
    emissive: '#b39a7f',
    transparent: true,
    opacity: 0,
    side: THREE.DoubleSide,
  });
  const tagInkMat = new THREE.MeshLambertMaterial({
    color: COLORS.teaTagInk,
    emissive: '#5a2b19',
    transparent: true,
    opacity: 0,
    side: THREE.DoubleSide,
  });
  const teaTag = new THREE.Group();
  const teaPivot = new THREE.Group();
  teaTag.add(teaPivot);

  const rimAngle = Math.PI * 0.407;
  const rimDir = new THREE.Vector3(Math.cos(rimAngle), 0, Math.sin(rimAngle));
  const rimPoint = new THREE.Vector3(rimDir.x * 0.099, 0.242, rimDir.z * 0.099);
  teaPivot.position.copy(rimPoint);

  const tagTopLocal = rimDir.clone().multiplyScalar(0.03).add(new THREE.Vector3(0, -0.072, 0));
  const string = new THREE.Mesh(
    new THREE.CylinderGeometry(0.0021, 0.0021, tagTopLocal.length(), 6, 1),
    tagMat,
  );
  string.position.copy(tagTopLocal).multiplyScalar(0.5);
  string.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), tagTopLocal.clone().normalize());
  teaPivot.add(string);

  const tag = new THREE.Mesh(new THREE.BoxGeometry(0.05, 0.067, 0.0024), tagMat);
  tag.position.copy(tagTopLocal).addScaledVector(rimDir, 0.006).add(new THREE.Vector3(0, -0.031, 0));
  tag.rotation.set(0.04, Math.atan2(rimDir.x, rimDir.z), -0.12);
  teaPivot.add(tag);

  const ink = new THREE.Mesh(new THREE.PlaneGeometry(0.034, 0.005), tagInkMat);
  ink.position.set(0, 0.012, 0.0015);
  tag.add(ink);
  const stitch = new THREE.Mesh(new THREE.CircleGeometry(0.0042, 8), tagInkMat);
  stitch.position.set(0, 0.0245, 0.0015);
  tag.add(stitch);

  teaTag.userData.materials = [tagMat, tagInkMat];
  teaTag.userData.pivot = teaPivot;
  body.add(teaTag);

  const hit = createHitProxy(new THREE.CylinderGeometry(0.17, 0.17, 0.28, 12), hitMat);
  hit.position.y = 0.14;
  mug.add(hit);

  const steamAnchor = new THREE.Object3D();
  steamAnchor.position.set(0, 0.14, 0);
  mug.add(steamAnchor);

  return {
    mug,
    espressoGroup,
    espressoBody,
    espressoRipple,
    teaGroup,
    teaBody: body,
    steamAnchor,
    coffeeMat,
    coffeeRipple,
    teaTag,
  };
}

function createMascotPlush(hitMat) {
  const mascot = new THREE.Group();
  mascot.position.set(LAYOUT.mascot.x, TOP, LAYOUT.mascot.z);
  mascot.rotation.y = LAYOUT.mascot.ry;
  mascot.scale.setScalar(1.14);

  const plushRig = new THREE.Group();
  mascot.add(plushRig);

  // Soft matte-velvet plush material whose hue adapts live to the time of day.
  const plushMat = new THREE.MeshPhongMaterial({
    color: '#1d725f',
    emissive: '#1d725f',
    emissiveIntensity: 0.04,
    specular: '#9dcbbd',
    shininess: 18,
  });
  const eyeMat = new THREE.MeshPhongMaterial({
    color: '#f8fcff',
    specular: '#ffffff',
    shininess: 68,
  });
  const smileMat = new THREE.MeshLambertMaterial({ color: '#0c332b' });
  const shadesFrameMat = new THREE.MeshPhongMaterial({
    color: '#1b1f24',
    specular: '#6c7682',
    shininess: 48,
  });
  const shadesLensMat = new THREE.MeshPhongMaterial({
    color: '#0b0e12',
    specular: '#b8c8dc',
    shininess: 95,
  });

  // Slightly sleeker oblong sitting bean/pill plush body — still softly plump at the base.
  const bodyProfile = [
    [0.0001, 0.0],
    [0.060, 0.0],
    [0.080, 0.016],
    [0.090, 0.048],
    [0.088, 0.092],
    [0.080, 0.142],
    [0.075, 0.194],
    [0.071, 0.232],
    [0.058, 0.260],
    [0.034, 0.278],
    [0.0001, 0.285],
  ].map(([x, y]) => new THREE.Vector2(x, y));
  const bodyGeo = new THREE.LatheGeometry(bodyProfile, 28);
  const body = new THREE.Mesh(bodyGeo, plushMat);
  body.scale.set(1.0, 1.0, 0.96);
  body.rotation.x = -0.06; // subtle cozy seated lean
  plushRig.add(body);

  // Two cozy sitting feet sticking forward-outward on the desk.
  const footGeo = new THREE.CapsuleGeometry(0.025, 0.044, 6, 14);
  for (const side of [-1, 1]) {
    const foot = new THREE.Mesh(footGeo, plushMat);
    foot.position.set(side * 0.056, 0.030, 0.074);
    foot.rotation.set(Math.PI * 0.34, side * 0.36, side * -0.14);
    plushRig.add(foot);
  }

  // Five swappable 3D expressions (toggled on click with random face + wobble).
  const faces = [];

  // Shared geometries for mouths and eyes.
  const pillEyeGeo = new THREE.CapsuleGeometry(0.0132, 0.027, 6, 12);
  const arcEyeGeo = new THREE.TorusGeometry(0.013, 0.0048, 6, 14, Math.PI * 0.86);
  const smileGeo = new THREE.TorusGeometry(0.0125, 0.0032, 6, 14, Math.PI * 0.82);
  const openMouthGeo = new THREE.CircleGeometry(0.0145, 14, Math.PI, Math.PI);

  // Face 0: Classic smile
  const faceSmile = new THREE.Group();
  for (const side of [-1, 1]) {
    const eye = new THREE.Mesh(pillEyeGeo, eyeMat);
    eye.position.set(side * 0.027, 0.196, 0.059);
    eye.scale.set(1, 1, 0.56);
    eye.rotation.set(-0.08, side * 0.24, 0);
    faceSmile.add(eye);
  }
  const smile0 = new THREE.Mesh(smileGeo, smileMat);
  smile0.position.set(0, 0.163, 0.069);
  smile0.rotation.set(-0.08, 0, Math.PI + 0.28);
  faceSmile.add(smile0);
  plushRig.add(faceSmile);
  faces.push(faceSmile);

  // Face 1: Happy laughing (^ ^ eyes + open grin)
  const faceHappy = new THREE.Group();
  for (const side of [-1, 1]) {
    const eye = new THREE.Mesh(arcEyeGeo, eyeMat);
    eye.position.set(side * 0.028, 0.195, 0.060);
    eye.rotation.set(-0.08, side * 0.24, 0.22);
    faceHappy.add(eye);
  }
  const mouthHappy = new THREE.Mesh(openMouthGeo, smileMat);
  mouthHappy.position.set(0, 0.168, 0.070);
  mouthHappy.rotation.set(-0.08, 0, 0);
  faceHappy.add(mouthHappy);
  faceHappy.visible = false;
  plushRig.add(faceHappy);
  faces.push(faceHappy);

  // Face 2: Confused squint (half-closed left eye + tall right eye + puzzled frown)
  const faceConfused = new THREE.Group();
  const squintEye = new THREE.Mesh(new THREE.CapsuleGeometry(0.012, 0.010, 6, 10), eyeMat);
  squintEye.position.set(-0.027, 0.192, 0.060);
  squintEye.scale.set(1.12, 0.72, 0.56);
  squintEye.rotation.set(-0.08, -0.24, 0.18);
  faceConfused.add(squintEye);
  const brow = new THREE.Mesh(new THREE.CapsuleGeometry(0.0055, 0.022, 4, 8), plushMat);
  brow.position.set(-0.027, 0.205, 0.063);
  brow.rotation.set(-0.08, -0.24, Math.PI * 0.5 + 0.22);
  faceConfused.add(brow);
  const wideEye = new THREE.Mesh(pillEyeGeo, eyeMat);
  wideEye.position.set(0.027, 0.200, 0.059);
  wideEye.scale.set(1, 1.08, 0.56);
  wideEye.rotation.set(-0.08, 0.24, 0);
  faceConfused.add(wideEye);
  const frown = new THREE.Mesh(smileGeo, smileMat);
  frown.position.set(0, 0.155, 0.069);
  frown.rotation.set(-0.08, 0, 0.28);
  faceConfused.add(frown);
  faceConfused.visible = false;
  plushRig.add(faceConfused);
  faces.push(faceConfused);

  // Face 3: Cozy sleepy (downward curved closed eyes + soft tiny smile)
  const faceSleepy = new THREE.Group();
  for (const side of [-1, 1]) {
    const eye = new THREE.Mesh(arcEyeGeo, eyeMat);
    eye.position.set(side * 0.027, 0.197, 0.060);
    eye.rotation.set(-0.08, side * 0.24, Math.PI + 0.22);
    faceSleepy.add(eye);
  }
  const smileSleepy = new THREE.Mesh(smileGeo, smileMat);
  smileSleepy.position.set(0, 0.163, 0.069);
  smileSleepy.scale.setScalar(0.84);
  smileSleepy.rotation.set(-0.08, 0, Math.PI + 0.28);
  faceSleepy.add(smileSleepy);
  faceSleepy.visible = false;
  plushRig.add(faceSleepy);
  faces.push(faceSleepy);

  // Face 4: Cool sunglasses + cheerful grin
  const faceCool = new THREE.Group();
  const frameGeo = new RoundedBoxGeometry(0.036, 0.027, 0.009, 2, 0.004);
  const lensGeo = new RoundedBoxGeometry(0.029, 0.020, 0.006, 2, 0.003);
  const armGeo = new THREE.BoxGeometry(0.005, 0.007, 0.058);
  for (const side of [-1, 1]) {
    const frame = new THREE.Mesh(frameGeo, shadesFrameMat);
    frame.position.set(side * 0.026, 0.197, 0.068);
    frame.rotation.set(-0.08, side * 0.18, 0);
    faceCool.add(frame);

    const lens = new THREE.Mesh(lensGeo, shadesLensMat);
    lens.position.set(side * 0.026, 0.197, 0.071);
    lens.rotation.set(-0.08, side * 0.18, 0);
    faceCool.add(lens);

    const arm = new THREE.Mesh(armGeo, shadesFrameMat);
    arm.position.set(side * 0.062, 0.198, 0.039);
    arm.rotation.set(-0.08, side * -0.18, 0);
    faceCool.add(arm);
  }
  const bridge = new THREE.Mesh(new THREE.BoxGeometry(0.018, 0.006, 0.008), shadesFrameMat);
  bridge.position.set(0, 0.201, 0.070);
  bridge.rotation.x = -0.08;
  faceCool.add(bridge);
  const mouthCool = new THREE.Mesh(openMouthGeo, smileMat);
  mouthCool.position.set(0, 0.165, 0.069);
  mouthCool.rotation.set(-0.08, 0, 0);
  faceCool.add(mouthCool);
  faceCool.visible = false;
  plushRig.add(faceCool);
  faces.push(faceCool);

  const hit = createHitProxy(new THREE.CylinderGeometry(0.115, 0.125, 0.30, 12), hitMat);
  hit.position.set(0, 0.15, 0.015);
  mascot.add(hit);

  return { mascot, plushRig, plushMat, smileMat, faces };
}

/* Orb: faceted core, fresnel glass shell, comet rings, satellites, halos */

const SHELL_VERTEX = /* glsl */ `
  varying vec3 vViewPos;
  void main() {
    vec4 mv = modelViewMatrix * vec4(position, 1.0);
    vViewPos = mv.xyz;
    gl_Position = projectionMatrix * mv;
  }
`;

const SHELL_FRAGMENT = /* glsl */ `
  uniform vec3 uColor;
  uniform float uIntensity;
  varying vec3 vViewPos;
  void main() {
    // Flat facet normals from screen derivatives: a cut-crystal shell.
    vec3 n = normalize(cross(dFdx(vViewPos), dFdy(vViewPos)));
    vec3 v = normalize(-vViewPos);
    float facing = abs(dot(n, v));
    float rim = pow(1.0 - facing, 2.8);
    float glint = pow(max(dot(n, normalize(vec3(-0.35, 0.75, 0.55))), 0.0), 34.0);
    vec3 col = uColor * (0.02 + rim * 0.7) + vec3(glint * 0.28);
    gl_FragColor = vec4(col, uIntensity);
  }
`;

const RING_VERTEX = /* glsl */ `
  varying float vU;
  void main() {
    vU = uv.x;
    gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
  }
`;

const RING_FRAGMENT = /* glsl */ `
  uniform vec3 uColor;
  uniform float uOpacity;
  uniform float uTrail;
  uniform float uBase;
  varying float vU;
  void main() {
    // Bright head at u = 1, an exponential tail behind it.
    float head = exp(-uTrail * (1.0 - vU));
    float alpha = uOpacity * (uBase + (1.0 - uBase) * head);
    gl_FragColor = vec4(uColor * (0.82 + 0.35 * head), alpha);
  }
`;

const GLINT_VERTEX = /* glsl */ `
  attribute float aAlpha;
  attribute float aSize;
  uniform float uPixelRatio;
  varying float vAlpha;
  void main() {
    vAlpha = aAlpha;
    vec4 mv = modelViewMatrix * vec4(position, 1.0);
    gl_PointSize = aSize * uPixelRatio * (26.0 / max(-mv.z, 0.1));
    gl_Position = projectionMatrix * mv;
  }
`;

const GLINT_FRAGMENT = /* glsl */ `
  uniform vec3 uColor;
  varying float vAlpha;
  void main() {
    float d = length(gl_PointCoord - 0.5);
    float g = smoothstep(0.5, 0.0, d);
    gl_FragColor = vec4(uColor, g * g * vAlpha);
  }
`;

function createCometRing(radius, tube) {
  const geometry = new THREE.TorusGeometry(radius, tube, 6, 150);
  const pos = geometry.attributes.position;
  const uv = geometry.attributes.uv;
  for (let i = 0; i < pos.count; i += 1) {
    const u = uv.getX(i) * Math.PI * 2;
    const cx = Math.cos(u) * radius;
    const cy = Math.sin(u) * radius;
    const tail = 1 - uv.getX(i);
    const s = 0.45 + 0.55 * Math.exp(-1.9 * tail);
    pos.setXYZ(i, cx + (pos.getX(i) - cx) * s, cy + (pos.getY(i) - cy) * s, pos.getZ(i) * s);
  }
  pos.needsUpdate = true;

  const uniforms = {
    uColor: { value: new THREE.Color('#9ff0d6') },
    uOpacity: { value: 0.6 },
    uTrail: { value: 5 },
    uBase: { value: 0.82 },
  };
  // Normal blending, not additive: an additive ring disappears against the
  // near-white daylight sky, and these rings have to read at every hour.
  const material = new THREE.ShaderMaterial({
    uniforms,
    vertexShader: RING_VERTEX,
    fragmentShader: RING_FRAGMENT,
    transparent: true,
    depthWrite: false,
  });
  return { mesh: new THREE.Mesh(geometry, material), uniforms, material };
}

const RING_TILT_A = [1.08, 0.12, 0.38];
const RING_TILT_B = [-1.02, -0.42, -0.5];

export function createGeometricCore(hitMat = new THREE.MeshBasicMaterial({ visible: false })) {
  const group = new THREE.Group();
  group.position.set(LAYOUT.orb.x, LAYOUT.orb.y, LAYOUT.orb.z);

  const coreGeo = new THREE.IcosahedronGeometry(0.122, 0);
  const coreMat = new THREE.MeshPhongMaterial({
    color: '#146b58',
    emissive: '#5fd2ae',
    emissiveIntensity: 1.1,
    specular: '#ffffff',
    shininess: 90,
    flatShading: true,
  });
  const core = new THREE.Mesh(coreGeo, coreMat);
  group.add(core);

  const edgesMat = new THREE.LineBasicMaterial({
    color: '#b6ffe9',
    transparent: true,
    opacity: 0.28,
  });
  const edges = new THREE.LineSegments(new THREE.EdgesGeometry(coreGeo), edgesMat);
  core.add(edges);

  const shellUniforms = {
    uColor: { value: new THREE.Color('#b6ffe9') },
    uIntensity: { value: 0.45 },
  };
  const shellMat = new THREE.ShaderMaterial({
    uniforms: shellUniforms,
    vertexShader: SHELL_VERTEX,
    fragmentShader: SHELL_FRAGMENT,
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
  });
  const shell = new THREE.Mesh(new THREE.IcosahedronGeometry(0.188, 1), shellMat);
  group.add(shell);

  const ringPartsA = createCometRing(0.255, 0.009);
  const ringA = new THREE.Group();
  ringA.rotation.set(...RING_TILT_A);
  ringA.add(ringPartsA.mesh);
  group.add(ringA);

  const ringPartsB = createCometRing(0.325, 0.0075);
  const ringB = new THREE.Group();
  ringB.rotation.set(...RING_TILT_B);
  ringB.add(ringPartsB.mesh);
  group.add(ringB);

  // Layered halo: compact and refined so it doesn't add dither noise across the desk.
  const glow = createGlowSprite({ color: '#7cf7d9', size: 0.82, opacity: 0.06 });
  group.add(glow);
  const glowInner = createGlowSprite({ color: '#7cf7d9', size: 0.34, opacity: 0.14 });
  group.add(glowInner);

  // Three orbiting micro-octahedra, one instanced draw.
  const satelliteMat = new THREE.MeshBasicMaterial({ color: '#c9fff1' });
  const satellites = new THREE.InstancedMesh(new THREE.OctahedronGeometry(0.016, 0), satelliteMat, 3);
  satellites.frustumCulled = false;
  group.add(satellites);

  const hit = createHitProxy(new THREE.SphereGeometry(0.36, 14, 10), hitMat);
  group.add(hit);

  const coreAnchor = new THREE.Object3D();
  group.add(coreAnchor);

  return {
    group,
    core,
    edgesMat,
    shell,
    shellUniforms,
    ringA,
    ringB,
    ringSpinA: ringPartsA.mesh,
    ringSpinB: ringPartsB.mesh,
    ringUniformsA: ringPartsA.uniforms,
    ringUniformsB: ringPartsB.uniforms,
    satellites,
    satelliteMat,
    coreMat,
    coreAnchor,
    glow,
    glowInner,
    baseY: group.position.y,
  };
}

// Satellite glints riding the orb rings: one clean points draw (no loose dust speckles).
function createGlints(pixelRatio) {
  const count = 3;
  const geometry = new THREE.BufferGeometry();
  const positions = new Float32Array(count * 3);
  const alphas = new Float32Array(count);
  const sizes = new Float32Array(count);
  for (let i = 0; i < count; i += 1) sizes[i] = 2.0;
  geometry.setAttribute('position', new THREE.BufferAttribute(positions, 3));
  geometry.setAttribute('aAlpha', new THREE.BufferAttribute(alphas, 1));
  geometry.setAttribute('aSize', new THREE.BufferAttribute(sizes, 1));
  const material = new THREE.ShaderMaterial({
    uniforms: {
      uColor: { value: new THREE.Color('#ffd2b0') },
      uPixelRatio: { value: pixelRatio },
    },
    vertexShader: GLINT_VERTEX,
    fragmentShader: GLINT_FRAGMENT,
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
  });
  const points = new THREE.Points(geometry, material);
  points.frustumCulled = false;
  return { points, positions, alphas, material, geometry };
}

/* Assembly & per-frame update */

export function createWorkstationGroup({
  pixelRatio = 1,
  maxAnisotropy = 4,
  onNotebookFlip = null,
  onNotebookCover = null,
  onKeyClick = null,
  onShellCommand = null,
} = {}) {
  const group = new THREE.Group();
  group.position.y = 1.02;

  const textures = {
    wood: createWoodTexture(),
    radial: createRadialTexture(),
    pages: createPageTexture(),
    crema: createCremaTexture(),
  };
  const detailMat = new THREE.MeshLambertMaterial({ vertexColors: true });
  const hitMat = new THREE.MeshBasicMaterial({ visible: false });

  const terminal = createTerminalTexture();
  const deskParts = createDesk(textures);
  const laptopParts = createLaptop(terminal, detailMat, textures);
  const mugParts = createMug(hitMat, textures);
  const mascotParts = createMascotPlush(hitMat);
  const notebookParts = createNotebook({
    textures,
    detailMat,
    hitMat,
    position: { x: LAYOUT.notebook.x, y: TOP, z: LAYOUT.notebook.z },
    rotationY: LAYOUT.notebook.ry,
    maxAnisotropy,
    onFlipSound: onNotebookFlip,
    onCoverSound: onNotebookCover,
  });
  const coreParts = createGeometricCore(hitMat);
  const glints = createGlints(pixelRatio);

  group.add(
    deskParts.desk,
    laptopParts.laptop,
    mugParts.mug,
    mascotParts.mascot,
    notebookParts.group,
    coreParts.group,
    glints.points,
  );

  // Resolve anchors through the real transforms (the props are rotated).
  group.updateMatrixWorld(true);
  const toLocal = (object) => group.worldToLocal(object.getWorldPosition(new THREE.Vector3()));
  const keyboardLocal = toLocal(laptopParts.keyboardAnchor);
  const steamLocal = toLocal(mugParts.steamAnchor);
  const screenLocal = toLocal(laptopParts.screenAnchor);

  // Which part of the scene answers a click, found by walking up from the hit mesh.
  coreParts.group.userData.interactive = 'orb';
  mugParts.mug.userData.interactive = 'mug';
  mascotParts.mascot.userData.interactive = 'mascot';
  laptopParts.laptop.userData.interactive = 'laptop';
  notebookParts.group.userData.interactive = 'notebook';

  const interact = {
    ringClicks: 0,
    steamClicks: 0,
    signature: false,
    notebookOpen: false,
    hoverPart: null,
    orbPulse: 0,
    mugPulse: 0,
    mascotPulse: 0,
    signaturePulse: 0,
    reducedMotion: false,
  };

  const keyboard = createKeyboardController({
    onKeyClick,
    onChar(ch) {
      if (terminal.windowState === 'minimized' || terminal.windowState === 'off') {
        terminal.windowState = terminal.lastOpenState || 'maximized';
      }
      if (terminal.signature) {
        interact.signature = false;
        terminal.signature = false;
      }
      terminal.shellActive = true;
      if (terminal.inputBuffer.length < 34) {
        terminal.inputBuffer += ch;
      }
      terminal.dirty = true;
    },
    onBackspace() {
      if (terminal.windowState === 'minimized' || terminal.windowState === 'off') {
        terminal.windowState = terminal.lastOpenState || 'maximized';
      }
      if (terminal.signature) {
        interact.signature = false;
        terminal.signature = false;
      }
      if (terminal.inputBuffer.length > 0) {
        terminal.inputBuffer = terminal.inputBuffer.slice(0, -1);
      } else {
        terminal.outputLine = '';
        terminal.shellActive = false;
      }
      terminal.dirty = true;
    },
    onEnter() {
      if (terminal.windowState === 'minimized' || terminal.windowState === 'off') {
        terminal.windowState = terminal.lastOpenState || 'maximized';
        terminal.dirty = true;
        return;
      }
      if (terminal.signature) {
        interact.signature = false;
        terminal.signature = false;
      }
      const cmd = terminal.inputBuffer.trim();
      terminal.inputBuffer = '';
      terminal.shellActive = true;
      if (onShellCommand) {
        const reply = onShellCommand(cmd);
        if (reply !== undefined) terminal.outputLine = reply;
      }
      terminal.dirty = true;
    },
  });

  const workstation = {
    group,
    terminal,
    desk: deskParts.desk,
    spill: deskParts.spill,
    core: coreParts,
    glints,
    textures,
    notebook: notebookParts.group,
    notebookHinge: notebookParts.hinge,
    notebookPage: notebookParts.focusAnchor,
    notebookApi: notebookParts.api,
    keyboard,
    keys: laptopParts.keys,
    keySpecs: laptopParts.keySpecs,
    coffeeMat: mugParts.coffeeMat,
    coffeeRipple: mugParts.coffeeRipple,
    espressoGroup: mugParts.espressoGroup,
    espressoBody: mugParts.espressoBody,
    espressoRipple: mugParts.espressoRipple,
    teaGroup: mugParts.teaGroup,
    teaBody: mugParts.teaBody,
    teaTag: mugParts.teaTag,
    mascotRig: mascotParts.plushRig,
    mascotPlushMat: mascotParts.plushMat,
    mascotSmileMat: mascotParts.smileMat,
    mascotFaces: mascotParts.faces,
    mascotFaceIndex: 0,
    cupEspresso: 1,
    interact,
    screenAnchor: laptopParts.screenAnchor,
    screenMat: laptopParts.screenMat,
    screenGlow: laptopParts.screenGlow,
    glowMat: laptopParts.glowMat,
    screenMesh: laptopParts.laptop,
    baseY: group.position.y,
    floatOffset: 0,
    orbYOffset: 0,
    localPoints: {
      keyboard: keyboardLocal,
      core: coreParts.group.position.clone(),
      steam: steamLocal,
      screen: screenLocal,
    },
    anim: {
      coreAngle: 0,
      innerAngle: 0,
      ringAngleA: 0.2,
      ringAngleB: 0.75,
      ringOrbitA: 0.4,
      ringOrbitB: 2.1,
      orbitAngle: 0,
      ringBoostCurrent: 1,
      orbPulse: 0,
      mugRecoil: 0,
      mascotSquish: 0,
      mascotRollDir: 1,
      mascotRollAmp: 0.18,
      mascotPitchAmp: 0.08,
      mascotYawAmp: 0.12,
      mascotFreq: 2.3,
      signatureFlash: 0,
      teaTagAngle: 0,
      teaTagVel: 0,
      hoverOrb: 0,
      hoverLaptop: 0,
      keyPulseStep: -1,
    },
    pixelRatio,
  };

  return workstation;
}

// Satellites ride the ring paths, not loose curves, so the particles and their
// paths move as one system.
const RING_SATELLITES = [
  { ring: 'a', radius: 0.255, offset: 0 },
  { ring: 'b', radius: 0.325, offset: 1.15 },
  { ring: 'a', radius: 0.255, offset: Math.PI * 1.06 },
];
const _sat = new THREE.Vector3();

export function updateWorkstation(
  workstation,
  elapsed,
  deltaTime,
  timeOfDay,
  atm,
  pointer,
  celestialDirX = 0,
  deskMotion = 1,
) {
  const { group, core, terminal, screenMat, glowMat, anim, spill, glints, interact } = workstation;
  const dt = Math.min(Math.max(deltaTime || 0, 0), 0.05);
  const night = timeOfDay;
  const reducedMotion = Boolean(interact?.reducedMotion);

  // Consume one-shot click pulses.
  if (interact.orbPulse > 0) {
    anim.orbPulse = Math.min(1, anim.orbPulse + interact.orbPulse);
    interact.orbPulse = 0;
  }
  if (interact.mugPulse > 0) {
    anim.mugRecoil = Math.min(1, anim.mugRecoil + interact.mugPulse);
    interact.mugPulse = 0;
  }
  if (interact.mascotPulse > 0) {
    anim.mascotSquish = 1;
    anim.mascotRollDir = Math.random() < 0.5 ? -1 : 1;
    anim.mascotRollAmp = 0.16 + Math.random() * 0.12;
    anim.mascotPitchAmp = (Math.random() - 0.45) * 0.22;
    anim.mascotYawAmp = (Math.random() - 0.5) * 0.34;
    anim.mascotFreq = 2.0 + Math.random() * 1.1;
    if (workstation.mascotFaces && workstation.mascotFaces.length > 1) {
      const n = workstation.mascotFaces.length;
      const nextFace = (workstation.mascotFaceIndex + 1 + Math.floor(Math.random() * (n - 1))) % n;
      workstation.mascotFaceIndex = nextFace;
      for (let i = 0; i < n; i += 1) {
        workstation.mascotFaces[i].visible = i === nextFace;
      }
    }
    interact.mascotPulse = 0;
  }
  if (interact.signaturePulse > 0) {
    anim.signatureFlash = Math.min(1, anim.signatureFlash + interact.signaturePulse);
    interact.signaturePulse = 0;
  }

  anim.orbPulse = Math.max(0, anim.orbPulse - dt * 1.9);
  anim.mugRecoil = Math.max(0, anim.mugRecoil - dt * 1.45);
  anim.mascotSquish = Math.max(0, anim.mascotSquish - dt * 1.8);
  anim.signatureFlash = Math.max(0, anim.signatureFlash - dt * 2.2);

  // Cute squishy plush bounce & live TOD color adaptation on the sitting mascot.
  if (workstation.mascotPlushMat && atm) {
    sampleMascotTod(atm.t);
    workstation.mascotPlushMat.color.copy(_mascotBody);
    workstation.mascotPlushMat.specular.copy(_mascotSpec);
    workstation.mascotPlushMat.emissive.copy(_mascotBody);
    workstation.mascotPlushMat.emissiveIntensity = 0.04 + night * 0.24;
    if (workstation.mascotSmileMat) {
      workstation.mascotSmileMat.color.copy(_mascotMouth);
    }
  }
  if (workstation.mascotRig) {
    const s = anim.mascotSquish;
    if (s > 0.005) {
      const w = Math.sin(s * Math.PI * 2.5) * s;
      const sway = Math.sin(s * Math.PI * anim.mascotFreq) * s;
      workstation.mascotRig.scale.set(1 + w * 0.13, 1 - w * 0.15, 1 + w * 0.13);
      workstation.mascotRig.position.y = Math.sin(s * Math.PI) * s * 0.026;
      workstation.mascotRig.rotation.set(
        sway * anim.mascotPitchAmp,
        Math.sin(s * Math.PI * 1.5) * s * anim.mascotYawAmp,
        sway * anim.mascotRollDir * anim.mascotRollAmp,
      );
    } else {
      workstation.mascotRig.scale.set(1, 1, 1);
      workstation.mascotRig.position.y = 0;
      workstation.mascotRig.rotation.set(0, 0, 0);
    }
  }

  // Smooth levitation & pointer-reactive tilt in wide view; settle completely
  // rock-steady when zoomed in (deskMotion -> 0) so close-up reading/typing never jitters.
  const calm = THREE.MathUtils.clamp(deskMotion, 0, 1);
  const px = pointer ? pointer.x * calm : 0;
  const py = pointer ? pointer.y * calm : 0;
  const targetFloat = (Math.sin(elapsed * 0.85) * 0.042 + Math.sin(elapsed * 1.38 + 1.2) * 0.011) * calm;
  const targetRz = Math.sin(elapsed * 0.5) * 0.0085 * calm - px * 0.016;
  const targetRx = Math.cos(elapsed * 0.42) * 0.006 * calm + py * 0.012;

  if (calm < 0.001) {
    const settleK = dt > 0 ? 1 - Math.exp(-12 * dt) : 1;
    workstation.floatOffset *= 1 - settleK;
    group.rotation.z *= 1 - settleK;
    group.rotation.x *= 1 - settleK;
    if (Math.abs(workstation.floatOffset) < 0.0001) workstation.floatOffset = 0;
    if (Math.abs(group.rotation.z) < 0.0001) group.rotation.z = 0;
    if (Math.abs(group.rotation.x) < 0.0001) group.rotation.x = 0;
  } else {
    const smoothK = dt > 0 ? 1 - Math.exp(-10 * dt) : 1;
    workstation.floatOffset += (targetFloat - workstation.floatOffset) * smoothK;
    group.rotation.z += (targetRz - group.rotation.z) * smoothK;
    group.rotation.x += (targetRx - group.rotation.x) * smoothK;
  }
  group.position.y = workstation.baseY + workstation.floatOffset;

  // Morning/day uses the porcelain espresso cup on its saucer; evening/night
  // switches to the tall ceramic rooibos tea mug on its coaster.
  const tea = rooibosMix(atm ? atm.t : 0.5);
  workstation.cupEspresso = 1 - tea;

  const espressoScale = 1 - smoothUnit((tea - 0.36) / 0.14);
  const teaScale = smoothUnit((tea - 0.5) / 0.14);
  const tapBounce = Math.sin(anim.mugRecoil * Math.PI) * 0.008;

  if (workstation.espressoGroup) {
    workstation.espressoGroup.visible = espressoScale > 0.01;
    if (workstation.espressoGroup.visible) {
      workstation.espressoGroup.scale.setScalar(Math.max(0.01, espressoScale));
      workstation.espressoBody.position.y = 0.01 + tapBounce;
    }
  }
  if (workstation.teaGroup) {
    workstation.teaGroup.visible = teaScale > 0.01;
    if (workstation.teaGroup.visible) {
      workstation.teaGroup.scale.setScalar(Math.max(0.01, teaScale));
      workstation.teaBody.position.y = 0.009 + tapBounce;
    }
  }

  // Keep steam origin aligned to whichever vessel rim is currently on the desk.
  const espressoSteamY = TOP + 0.136;
  const teaSteamY = TOP + 0.214;
  workstation.localPoints.steam.y = THREE.MathUtils.lerp(espressoSteamY, teaSteamY, tea);

  // Concentric liquid ripple on whichever cup is active when tapped.
  const ripple = workstation.coffeeRipple;
  const espRipple = workstation.espressoRipple;
  if (anim.mugRecoil > 0.02) {
    const p = 1 - anim.mugRecoil;
    if (espRipple && workstation.espressoGroup?.visible) {
      espRipple.visible = true;
      espRipple.scale.setScalar(0.5 + p * 2.0);
      espRipple.material.opacity = (1 - p) * 0.46;
    } else if (espRipple) {
      espRipple.visible = false;
    }
    if (ripple && workstation.teaGroup?.visible) {
      ripple.visible = true;
      ripple.scale.setScalar(0.5 + p * 2.2);
      ripple.material.opacity = (1 - p) * 0.42;
      ripple.material.color.copy(ROOIBOS_SPECULAR);
    } else if (ripple) {
      ripple.visible = false;
    }
  } else {
    if (ripple) ripple.visible = false;
    if (espRipple) espRipple.visible = false;
  }

  // The tea bag tag fades in once the rooibos mug has settled on the desk.
  const tagFade = smoothUnit((tea - 0.56) / 0.24);
  workstation.teaTag.visible = tagFade > 0.01 && Boolean(workstation.teaGroup?.visible);
  if (workstation.teaTag.visible) {
    workstation.teaTag.position.y = (1 - tagFade) * -0.04;
    workstation.teaTag.rotation.z = (1 - tagFade) * 0.35;
    const tagMats = workstation.teaTag.userData.materials;
    for (let i = 0; i < tagMats.length; i += 1) tagMats[i].opacity = tagFade;

    const teaPivot = workstation.teaTag.userData.pivot;
    if (teaPivot) {
      if (dt > 0 && !reducedMotion) {
        const targetAngle =
          Math.sin(elapsed * 1.15) * 0.032 -
          group.rotation.z * 2.4 +
          Math.sin(anim.mugRecoil * Math.PI * 3.5) * anim.mugRecoil * 0.14;
        anim.teaTagVel = (anim.teaTagVel + (targetAngle - anim.teaTagAngle) * 28 * dt) * Math.exp(-5.5 * dt);
        anim.teaTagAngle += anim.teaTagVel * dt;
      } else {
        anim.teaTagAngle = 0;
        anim.teaTagVel = 0;
      }
      teaPivot.rotation.z = anim.teaTagAngle;
      teaPivot.rotation.x = Math.cos(elapsed * 0.85) * 0.022;
    }
  }

  // Integrate rotation angles via deltaTime so time-of-day shifts never jump rotation.
  anim.coreAngle += dt * (0.34 + night * 0.72);
  anim.innerAngle += dt * (0.78 + night * 1.15);
  // Smoothly ramp ring speed when clicking the orb instead of snapping.
  const clicks = Math.min(3, interact?.ringClicks ?? 0);
  const ringBoostTarget = 2 ** clicks;
  const boostK = dt > 0 ? 1 - Math.exp(-4.5 * dt) : 1;
  anim.ringBoostCurrent += (ringBoostTarget - anim.ringBoostCurrent) * boostK;
  const ringBoost = anim.ringBoostCurrent;

  const hoverOrbTarget = interact?.hoverPart === 'orb' ? 1 : 0;
  const hoverOrbK = dt > 0 ? 1 - Math.exp(-7 * dt) : 1;
  anim.hoverOrb += (hoverOrbTarget - anim.hoverOrb) * hoverOrbK;

  const hoverLaptopTarget = interact?.hoverPart === 'laptop' ? 1 : 0;
  anim.hoverLaptop += (hoverLaptopTarget - anim.hoverLaptop) * hoverOrbK;

  anim.ringAngleA += dt * (0.48 + night * 0.34) * ringBoost;
  anim.ringAngleB += dt * (0.38 + night * 0.28) * ringBoost;
  // The ring planes themselves revolve around the orb.
  anim.ringOrbitA += dt * (0.19 + night * 0.09);
  anim.ringOrbitB -= dt * (0.15 + night * 0.08);
  anim.orbitAngle += dt * (0.68 + night * 0.42);

  // Update the flippable multi-page notebook and pen.
  if (workstation.notebookApi) {
    workstation.notebookApi.setCoverHover(interact?.hoverPart === 'notebook');
    workstation.notebookApi.update(
      elapsed,
      dt,
      Boolean(interact?.notebookOpen),
      reducedMotion,
      celestialDirX,
    );
  }

  // Update interactive 3D keyboard (physical keystrokes, clicks, and ambient typing).
  if (workstation.keyboard) {
    workstation.keyboard.update(
      elapsed,
      dt,
      workstation.keys,
      workstation.keySpecs,
      atm,
      reducedMotion,
      Boolean(terminal.signature),
    );
  }

  // Slow breathing that every glow shares.
  const breath = 0.5 + 0.5 * Math.sin(elapsed * 1.15);
  const pulseLift = Math.sin(anim.orbPulse * Math.PI);

  const orbYOffset = Math.sin(elapsed * 1.25 + 0.8) * 0.05;
  workstation.orbYOffset = orbYOffset;
  core.group.position.y = core.baseY + orbYOffset;
  core.core.rotation.y = anim.coreAngle;
  core.core.rotation.x = Math.sin(elapsed * 0.42) * 0.16;
  core.shell.rotation.y = -anim.innerAngle * 0.3;
  core.shell.rotation.z = anim.coreAngle * 0.2;
  core.shell.scale.setScalar(1 + pulseLift * 0.14);

  // Ring planes revolve around the orb while the comet heads spin along them.
  core.ringA.rotation.set(
    RING_TILT_A[0] + Math.sin(elapsed * 0.34) * 0.08 + anim.hoverOrb * 0.07,
    RING_TILT_A[1] + anim.ringOrbitA,
    RING_TILT_A[2] + Math.cos(elapsed * 0.23) * 0.05,
  );
  core.ringB.rotation.set(
    RING_TILT_B[0] + Math.cos(elapsed * 0.28) * 0.07 - anim.hoverOrb * 0.06,
    RING_TILT_B[1] + anim.ringOrbitB,
    RING_TILT_B[2] + Math.sin(elapsed * 0.19) * 0.1,
  );
  core.ringSpinA.rotation.z = anim.ringAngleA * 2.2;
  core.ringSpinB.rotation.z = -anim.ringAngleB * 2.2;

  // Satellites (instanced) and their glints (points, workstation space). Each
  // rides a ring path, so the particles travel the orbit they outline while
  // that orbit revolves around the core.
  const orbit = anim.orbitAngle;
  const cx = core.group.position.x;
  const cy = core.group.position.y;
  const cz = core.group.position.z;
  const gp = glints.positions;
  for (let i = 0; i < 3; i += 1) {
    const spec = RING_SATELLITES[i];
    const onB = spec.ring === 'b';
    const theta = (onB ? -anim.ringAngleB * 2.2 : anim.ringAngleA * 2.2) + spec.offset;
    _sat
      .set(Math.cos(theta) * spec.radius, Math.sin(theta) * spec.radius, 0)
      .applyEuler((onB ? core.ringB : core.ringA).rotation);
    const x = _sat.x;
    const y = _sat.y;
    const z = _sat.z;
    _dummy.position.set(x, y, z);
    _dummy.rotation.set(orbit * 1.7 + i, orbit * 2.3, 0);
    _dummy.scale.set(1, 1, 1);
    _dummy.updateMatrix();
    core.satellites.setMatrixAt(i, _dummy.matrix);
    gp[i * 3] = cx + x;
    gp[i * 3 + 1] = cy + y;
    gp[i * 3 + 2] = cz + z;
    glints.alphas[i] = 0.16 + night * 0.5 + pulseLift * 0.25;
  }
  core.satellites.instanceMatrix.needsUpdate = true;

  glints.geometry.attributes.position.needsUpdate = true;
  glints.geometry.attributes.aAlpha.needsUpdate = true;
  glints.material.uniforms.uColor.value.copy(atm.coreTint);

  // Material energy follows the atmosphere: quiet in daylight, luminous at night.
  core.coreMat.emissive.copy(atm.coreColor);
  // A hot emissive clips every facet to one flat shape; let the lit base colour
  // carry the crystal and use the emissive only to lift it after dark.
  core.coreMat.emissiveIntensity = (0.1 + night * 0.5 + pulseLift * 0.28) * (0.94 + breath * 0.06);
  core.coreMat.color.copy(atm.coreColor).multiplyScalar(0.34 + night * 0.26);
  core.edgesMat.color.copy(atm.coreTint);
  core.edgesMat.opacity = Math.min(1, 0.45 + night * 0.28 + anim.hoverOrb * 0.22 + pulseLift * 0.25);
  core.shellUniforms.uColor.value.copy(atm.coreTint);
  core.shellUniforms.uIntensity.value = 0.26 + night * 0.3 + pulseLift * 0.22;
  core.satelliteMat.color.copy(atm.coreTint);

  // Boosted rings burn brighter and leave a longer afterimage.
  const boost = (ringBoost - 1) / 7;
  const ua = core.ringUniformsA;
  ua.uColor.value.copy(atm.coreColor).multiplyScalar(0.9 + night * 0.25);
  ua.uOpacity.value = Math.min(1, 0.7 + night * 0.2 + boost * 0.1 + pulseLift * 0.15);
  ua.uTrail.value = 5.2 - boost * 3.7;
  const ub = core.ringUniformsB;
  // The pale tint alone vanishes on the near-white daylight sky, so the second
  // ring keeps most of the saturated core colour and only leans warm at night.
  ub.uColor.value.copy(atm.coreColor).lerp(atm.coreTint, 0.4 + night * 0.2);
  ub.uOpacity.value = Math.min(1, 0.58 + night * 0.25 + boost * 0.1 + pulseLift * 0.15);
  ub.uTrail.value = 4.4 - boost * 3.1;

  core.glow.material.color.copy(atm.coreTint);
  core.glow.material.opacity = (0.015 + night * 0.075 + pulseLift * 0.065) * (0.88 + breath * 0.12);
  core.glow.scale.setScalar(0.75 + night * 0.22 + breath * 0.04 + pulseLift * 0.12);
  core.glowInner.material.color.copy(atm.coreColor).lerp(atm.coreTint, 0.5);
  core.glowInner.material.opacity = (0.04 + night * 0.16 + pulseLift * 0.12) * (0.9 + breath * 0.1);
  core.glowInner.scale.setScalar(0.42 + breath * 0.03 + pulseLift * 0.08);

  // Screen illuminates the desk as daylight drops; fades cleanly off when powered down.
  const screenPower = terminal.windowState === 'off' ? 0 : terminal.windowState === 'minimized' ? 0.55 : 1;
  const flash = Math.sin(anim.signatureFlash * Math.PI);
  const screenScalar = screenPower > 0
    ? (1.08 + night * 0.45 + flash * 0.15 + anim.hoverLaptop * 0.08) * (0.35 + 0.65 * screenPower)
    : 0.72;
  screenMat.color.setRGB(screenScalar, screenScalar, screenScalar);
  glowMat.color.copy(atm.screenTint).multiplyScalar((0.5 + night * 2.4 + flash * 1.4 + anim.hoverLaptop * 0.8) * screenPower);

  workstation.screenGlow.material.color.copy(atm.screenTint);
  workstation.screenGlow.material.opacity = (0.015 + night * 0.13 + flash * 0.07 + anim.hoverLaptop * 0.04) * screenPower;

  // Light pools on the wood: cool-ish screen spill, warm breathing orb pool.
  spill.setColorAt(0, _color.copy(atm.screenTint).multiplyScalar((0.03 + night * 0.26 + flash * 0.08) * screenPower));
  spill.setColorAt(1, _color.copy(atm.coreTint).multiplyScalar((0.03 + night * 0.3 + pulseLift * 0.12) * (0.85 + breath * 0.15)));
  spill.instanceColor.needsUpdate = true;

  updateTerminalTexture(terminal, elapsed, atm);
}

/* Contact shadow decal */

export function createContactShadow() {
  const geometry = new THREE.PlaneGeometry(6.6, 3.0);
  geometry.rotateX(-Math.PI / 2);

  const uniforms = {
    uStrength: { value: 0.3 },
    uColor: { value: new THREE.Color('#000000') },
  };

  const material = new THREE.ShaderMaterial({
    uniforms,
    transparent: true,
    depthWrite: false,
    vertexShader: /* glsl */ `
      varying vec2 vUv;
      void main() {
        vUv = uv;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
      }
    `,
    fragmentShader: /* glsl */ `
      uniform float uStrength;
      uniform vec3 uColor;
      varying vec2 vUv;
      void main() {
        vec2 p = (vUv - 0.5) * 2.0;
        float d = length(p * vec2(1.0, 0.74));
        float a = smoothstep(1.0, 0.02, d);
        a *= a;
        gl_FragColor = vec4(uColor, a * uStrength);
      }
    `,
  });

  const mesh = new THREE.Mesh(geometry, material);
  mesh.position.set(-0.45, 0.12, 0.05);
  mesh.renderOrder = 1;

  return { mesh, uniforms, material };
}

export function updateContactShadow(shadow, atm, celestial, workstation = null) {
  const dir = celestial ? celestial.celestialDir : atm.sunPosition;
  const elevation = celestial
    ? Math.max(celestial.sunElevation, celestial.moonElevation * 0.85, 0.12)
    : THREE.MathUtils.clamp(dir.y / 9.5, 0.08, 1);
  const low = 1 - elevation;
  const lift = workstation ? workstation.floatOffset || 0 : 0;
  shadow.uniforms.uStrength.value = atm.shadowStrength * (1 - lift * 2.2);
  shadow.mesh.scale.set((1 + low * 0.72) * (1 + lift * 0.65), 1, (1 + low * 0.18) * (1 + lift * 0.65));
  shadow.mesh.position.x = -0.35 - Math.sign(dir.x || -1) * low * 0.85;
  shadow.mesh.position.z = 0.05 + low * 0.22;
}

export function disposeWorkstation(workstation) {
  if (workstation.notebookApi) workstation.notebookApi.dispose();
  const geometries = new Set();
  const materials = new Set();
  const textures = new Set(Object.values(workstation.textures || {}));
  workstation.group.traverse((object) => {
    if (object.geometry) geometries.add(object.geometry);
    if (object.isInstancedMesh) object.dispose();
    if (!object.material) return;
    const list = Array.isArray(object.material) ? object.material : [object.material];
    for (const material of list) {
      materials.add(material);
      if (material.map) textures.add(material.map);
    }
  });
  for (const geometry of geometries) geometry.dispose();
  for (const material of materials) material.dispose();
  for (const texture of textures) texture.dispose();
  workstation.terminal.texture.dispose();
}
