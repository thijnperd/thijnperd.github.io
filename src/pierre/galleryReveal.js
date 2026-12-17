import { BAYER8 } from '../ui/bayer.js';

// Keep the dialog chrome still. Only the image beneath this low-resolution
// canvas changes, and only after the replacement has been decoded.
export function createGalleryReveal(frame, image) {
  const veil = document.createElement('canvas');
  veil.setAttribute('aria-hidden', 'true');
  veil.hidden = true;
  frame.append(veil);
  const context = veil.getContext('2d');
  const motion = matchMedia('(prefers-reduced-motion: no-preference)');
  let generation = 0;
  let raf = 0;

  function cancel() {
    generation++;
    cancelAnimationFrame(raf);
    veil.hidden = true;
    frame.removeAttribute('aria-busy');
  }

  function reveal() {
    const w = veil.width = Math.ceil(frame.clientWidth / 4);
    const h = veil.height = Math.ceil(frame.clientHeight / 4);
    if (!w || !h) return;
    const pixels = context.createImageData(w, h);
    const data = pixels.data;
    const rgb = getComputedStyle(frame).getPropertyValue('--paper-rgb').split(',').map(Number);
    const thresholds = new Float32Array(w*h);
    for (let y=0; y<h; y++) {
      for (let x=0; x<w; x++) {
        const i = y*w+x;
        thresholds[i] = .42*x/w + .12*y/h + .46*BAYER8[(y%8)*8+x%8];
        data[i*4] = rgb[0];
        data[i*4+1] = rgb[1];
        data[i*4+2] = rgb[2];
      }
    }
    veil.hidden = false;
    const start = performance.now();
    function paint(now) {
      const progress = (now-start)/390;
      if (progress >= 1) {
        veil.hidden = true;
        return;
      }
      for (let i=0; i<thresholds.length; i++) {
        data[4*i+3] = progress < thresholds[i] ? 255 : 0;
      }
      context.putImageData(pixels,0,0);
      raf = requestAnimationFrame(paint);
    }
    paint(start);
  }

  async function show(src, alt) {
    cancel();
    const token = generation;
    const next = new Image();
    frame.setAttribute('aria-busy','true');
    next.src = src;
    try {
      await next.decode();
    } catch {
      // Retain the browser's native fallback and alternative text.
    }
    if (generation !== token) return;
    image.alt = alt;
    image.src = src;
    frame.scrollTop = 0;
    frame.removeAttribute('aria-busy');
    if (context && motion.matches && next.naturalWidth) reveal();
  }
  return {show, cancel};
}
