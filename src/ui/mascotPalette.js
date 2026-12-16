// Shared Time-of-Day color-adapting palette for Little Pierre.
// Interpolates directly from the site's hand-tuned editorial CSS tokens
// (--portrait-lo, --accent, --portrait-hi) so Little Pierre stays tasteful,
// cohesive, and never oversaturated across dawn, daylight, dusk, and midnight.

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

function mixRgb(a, b, t) {
  const u = Math.min(Math.max(t, 0), 1);
  return [
    Math.round(a[0] + (b[0] - a[0]) * u),
    Math.round(a[1] + (b[1] - a[1]) * u),
    Math.round(a[2] + (b[2] - a[2]) * u),
  ];
}

function scaleRgb(c, factor) {
  return [
    Math.min(255, Math.max(0, Math.round(c[0] * factor))),
    Math.min(255, Math.max(0, Math.round(c[1] * factor))),
    Math.min(255, Math.max(0, Math.round(c[2] * factor))),
  ];
}

/**
 * Build a refined, editorial 5-tone Bayer plush ramp directly from the active
 * TOD CSS tokens (--portrait-lo -> --accent -> --portrait-hi) plus eye tones.
 */
export function readMascotTodPalette() {
  const styles = getComputedStyle(document.documentElement);
  const isNight = document.documentElement.dataset.scheme === 'night';
  const accent = parseCssColor(
    styles.getPropertyValue('--accent'),
    isNight ? [126, 178, 245] : [15, 102, 82],
  );
  const lo = parseCssColor(
    styles.getPropertyValue('--portrait-lo'),
    isNight ? [16, 31, 51] : [17, 60, 51],
  );
  const hi = parseCssColor(
    styles.getPropertyValue('--portrait-hi'),
    isNight ? [207, 226, 250] : [200, 230, 216],
  );
  const paper = parseCssColor(
    styles.getPropertyValue('--paper'),
    isNight ? [9, 13, 20] : [228, 233, 228],
  );

  // In light schemes, --accent is a rich mid-dark ink and --portrait-hi is a soft tint.
  // In dark schemes, --accent is already a bright moonlit tint, so step from --portrait-lo up through --accent to --portrait-hi.
  const tones = isNight
    ? [
      mixRgb(lo, paper, 0.25),
      mixRgb(lo, accent, 0.34),
      mixRgb(lo, accent, 0.68),
      mixRgb(accent, hi, 0.32),
      mixRgb(hi, [246, 250, 255], 0.36),
    ]
    : [
      scaleRgb(lo, 0.72),
      mixRgb(lo, accent, 0.52),
      mixRgb(accent, hi, 0.16),
      mixRgb(accent, hi, 0.56),
      mixRgb(hi, [248, 251, 249], 0.28),
    ];

  const ramp = tones.map(([r, g, b]) => packRgba(r, g, b, 255));

  const eyeShadowRgb = mixRgb(hi, [224, 229, 232], 0.55);
  const eyeShadow = packRgba(eyeShadowRgb[0], eyeShadowRgb[1], eyeShadowRgb[2], 255);
  const eyeWhite = packRgba(248, 251, 252, 255);

  return { ramp, eyeShadow, eyeWhite };
}
