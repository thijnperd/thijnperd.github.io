// Shared Time-of-Day color-adapting palette for the Bayer-dithered mascot.
// Reads the live CSS accent/scheme set by adaptiveUI.js so the mascot shifts
// smoothly across dawn (berry-rose), morning (cobalt), midday (emerald),
// afternoon (amber), dusk (tangerine), and midnight (electric moonlit blue).

const IS_LITTLE_ENDIAN = new Uint8Array(new Uint32Array([0x11223344]).buffer)[0] === 0x44;

export function packRgba(r, g, b, a = 255) {
  if (IS_LITTLE_ENDIAN) {
    return ((a & 255) << 24) | ((b & 255) << 16) | ((g & 255) << 8) | (r & 255);
  }
  return ((r & 255) << 24) | ((g & 255) << 16) | ((b & 255) << 8) | (a & 255);
}

export function parseCssColor(raw, fallback) {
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

function rgbToHsl(r, g, b) {
  const rn = r / 255;
  const gn = g / 255;
  const bn = b / 255;
  const max = Math.max(rn, gn, bn);
  const min = Math.min(rn, gn, bn);
  const l = (max + min) / 2;
  let h = 0;
  let s = 0;
  if (max !== min) {
    const d = max - min;
    s = l > 0.5 ? d / (2 - max - min) : d / (max + min);
    if (max === rn) h = ((gn - bn) / d + (gn < bn ? 6 : 0)) / 6;
    else if (max === gn) h = ((bn - rn) / d + 2) / 6;
    else h = ((rn - gn) / d + 4) / 6;
  }
  return [h, s, l];
}

function hslToRgb(h, s, l) {
  const hn = ((h % 1) + 1) % 1;
  const sn = Math.min(Math.max(s, 0), 1);
  const ln = Math.min(Math.max(l, 0), 1);
  if (sn === 0) {
    const v = Math.round(ln * 255);
    return [v, v, v];
  }
  const q = ln < 0.5 ? ln * (1 + sn) : ln + sn - ln * sn;
  const p = 2 * ln - q;
  const hue2rgb = (t) => {
    let tn = t;
    if (tn < 0) tn += 1;
    if (tn > 1) tn -= 1;
    if (tn < 1 / 6) return p + (q - p) * 6 * tn;
    if (tn < 1 / 2) return q;
    if (tn < 2 / 3) return p + (q - p) * (2 / 3 - tn) * 6;
    return p;
  };
  return [
    Math.round(hue2rgb(hn + 1 / 3) * 255),
    Math.round(hue2rgb(hn) * 255),
    Math.round(hue2rgb(hn - 1 / 3) * 255),
  ];
}

/**
 * Derive a glossy 5-tone plush ramp + eye highlight/shadow from the active TOD CSS accent.
 */
export function readMascotTodPalette() {
  const styles = getComputedStyle(document.documentElement);
  const isNight = document.documentElement.dataset.scheme === 'night';
  const accent = parseCssColor(
    styles.getPropertyValue('--accent'),
    isNight ? [126, 178, 245] : [15, 102, 82],
  );

  const [h, rawS] = rgbToHsl(accent[0], accent[1], accent[2]);
  // Keep the mascot vibrant and plushy at every hour of the day.
  const baseS = Math.max(0.68, Math.min(0.92, rawS + 0.14));

  const stops = isNight
    ? [
      [h - 0.015, Math.min(0.94, baseS + 0.06), 0.24],
      [h - 0.008, Math.min(0.94, baseS + 0.04), 0.40],
      [h, baseS, 0.57],
      [h + 0.012, Math.max(0.65, baseS - 0.04), 0.73],
      [h + 0.018, Math.max(0.55, baseS - 0.14), 0.88],
    ]
    : [
      [h - 0.014, Math.min(0.94, baseS + 0.06), 0.19],
      [h - 0.006, Math.min(0.92, baseS + 0.04), 0.34],
      [h, baseS, 0.49],
      [h + 0.012, Math.max(0.64, baseS - 0.04), 0.67],
      [h + 0.018, Math.max(0.54, baseS - 0.14), 0.84],
    ];

  const ramp = stops.map(([sh, ss, sl]) => {
    const [r, g, b] = hslToRgb(sh, ss, sl);
    return packRgba(r, g, b, 255);
  });

  const [esR, esG, esB] = hslToRgb(h, 0.32, isNight ? 0.82 : 0.85);
  const eyeShadow = packRgba(esR, esG, esB, 255);
  const eyeWhite = packRgba(249, 252, 255, 255);

  // Warm ceramic terracotta ramp (mug prop) and warm paper ramp (open book prop)
  // that stay naturally readable while gently dimming at night.
  const mugRamp = isNight
    ? [
      packRgba(56, 24, 15, 255),
      packRgba(114, 48, 28, 255),
      packRgba(176, 86, 54, 255),
      packRgba(224, 146, 112, 255),
    ]
    : [
      packRgba(74, 31, 18, 255),
      packRgba(140, 60, 36, 255),
      packRgba(201, 107, 72, 255),
      packRgba(235, 177, 146, 255),
    ];

  const paperRamp = isNight
    ? [
      packRgba(76, 70, 64, 255),
      packRgba(132, 124, 112, 255),
      packRgba(196, 188, 174, 255),
      packRgba(236, 230, 220, 255),
    ]
    : [
      packRgba(92, 84, 72, 255),
      packRgba(156, 146, 130, 255),
      packRgba(216, 207, 192, 255),
      packRgba(245, 240, 230, 255),
    ];

  return { ramp, eyeShadow, eyeWhite, mugRamp, paperRamp };
}
