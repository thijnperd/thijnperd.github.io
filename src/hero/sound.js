// Procedural Web Audio micro-foley + clipped real audio samples for desk interactions.
// AudioContext never starts before a direct user gesture. Sound is opt-in: a first visit is
// silent until the visitor turns it on, and that choice persists in localStorage.

import mugTap1Url from './audio/mug-tap-1.mp3';
import mugTap2Url from './audio/mug-tap-2.mp3';
import mugTap3Url from './audio/mug-tap-3.mp3';
import pencilDrawUrl from './audio/pencil-draw.mp3';

const STORAGE_KEY = 'thijnperd:hero-sound';
const MUG_URLS = [mugTap1Url, mugTap2Url, mugTap3Url];

function readStoredMute() {
  try {
    return window.localStorage.getItem(STORAGE_KEY) !== 'on';
  } catch {
    return true;
  }
}

function writeStoredMute(muted) {
  try {
    window.localStorage.setItem(STORAGE_KEY, muted ? 'off' : 'on');
  } catch {
    /* ignore storage failures */
  }
}

export function createHeroSound() {
  let ctx = null;
  let noiseBuffer = null;
  let muted = readStoredMute();
  let listener = null;
  let disposed = false;

  const rawCache = new Map();
  const rawInFlight = new Map();
  const mugBuffers = [null, null, null];
  const mugDecodeInFlight = [null, null, null];
  let mugIndex = 0;

  let pencilBuffer = null;
  let pencilDecodeInFlight = null;
  let penSource = null;
  let penGain = null;
  let penIdleTimer = 0;
  let penStopTimer = 0;
  let penActive = false;
  let penPendingSpeed = 0.5;

  function fetchBytes(url) {
    if (disposed) return Promise.resolve(null);
    if (rawCache.has(url)) return Promise.resolve(rawCache.get(url));
    if (rawInFlight.has(url)) return rawInFlight.get(url);

    const promise = fetch(url)
      .then((response) => (response.ok ? response.arrayBuffer() : null))
      .then((buf) => {
        if (!disposed && buf) rawCache.set(url, buf);
        rawInFlight.delete(url);
        return buf;
      })
      .catch(() => {
        rawInFlight.delete(url);
        return null;
      });
    rawInFlight.set(url, promise);
    return promise;
  }

  function preload() {
    if (disposed || muted || typeof fetch !== 'function') return;
    for (const url of MUG_URLS) fetchBytes(url);
    fetchBytes(pencilDrawUrl);
  }

  function decodeFromUrl(url, audio) {
    return fetchBytes(url).then((raw) => {
      if (!raw || disposed || !audio || audio.state === 'closed') return null;
      return audio.decodeAudioData(raw.slice(0)).catch(() => null);
    });
  }

  function loadMugBuffer(slot) {
    if (mugBuffers[slot]) return Promise.resolve(mugBuffers[slot]);
    if (mugDecodeInFlight[slot]) return mugDecodeInFlight[slot];
    const audio = ensureContext();
    if (!audio) return Promise.resolve(null);

    const promise = decodeFromUrl(MUG_URLS[slot], audio).then((decoded) => {
      if (!disposed && decoded) mugBuffers[slot] = decoded;
      mugDecodeInFlight[slot] = null;
      return mugBuffers[slot];
    });
    mugDecodeInFlight[slot] = promise;
    return promise;
  }

  function loadPencilBuffer() {
    if (pencilBuffer) return Promise.resolve(pencilBuffer);
    if (pencilDecodeInFlight) return pencilDecodeInFlight;
    const audio = ensureContext();
    if (!audio) return Promise.resolve(null);

    const promise = decodeFromUrl(pencilDrawUrl, audio).then((decoded) => {
      if (!disposed && decoded) pencilBuffer = decoded;
      pencilDecodeInFlight = null;
      return pencilBuffer;
    });
    pencilDecodeInFlight = promise;
    return promise;
  }

  function ensureContext() {
    if (muted) return null;
    const AudioCtx = window.AudioContext || window.webkitAudioContext;
    if (!AudioCtx) return null;

    if (!ctx) {
      ctx = new AudioCtx();
      // Pre-build a 0.4s white-noise buffer reused across paper & key transients.
      const length = Math.floor(ctx.sampleRate * 0.4);
      noiseBuffer = ctx.createBuffer(1, length, ctx.sampleRate);
      const channel = noiseBuffer.getChannelData(0);
      for (let i = 0; i < length; i += 1) {
        channel[i] = Math.random() * 2 - 1;
      }
    }

    if (ctx.state === 'suspended') {
      ctx.resume().catch(() => {});
    }
    return ctx;
  }

  function emitChange() {
    if (listener) listener(muted);
  }

  function playPageFlip(intensity = 1) {
    const audio = ensureContext();
    if (!audio || !noiseBuffer) return;

    const now = audio.currentTime;
    const src = audio.createBufferSource();
    src.buffer = noiseBuffer;

    const filter = audio.createBiquadFilter();
    filter.type = 'bandpass';
    filter.Q.setValueAtTime(1.1, now);
    filter.frequency.setValueAtTime(820, now);
    filter.frequency.exponentialRampToValueAtTime(2200, now + 0.055);
    filter.frequency.exponentialRampToValueAtTime(640, now + 0.16);

    const gain = audio.createGain();
    const peak = Math.min(0.11, 0.075 * Math.max(0.5, intensity));
    gain.gain.setValueAtTime(0.0001, now);
    gain.gain.linearRampToValueAtTime(peak, now + 0.025);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + 0.17);

    src.connect(filter).connect(gain).connect(audio.destination);
    src.start(now);
    src.stop(now + 0.18);
  }

  function playBookCover(opening = true) {
    const audio = ensureContext();
    if (!audio || !noiseBuffer) return;

    const now = audio.currentTime;
    const osc = audio.createOscillator();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(opening ? 132 : 148, now);
    osc.frequency.exponentialRampToValueAtTime(opening ? 58 : 52, now + 0.095);

    const gain = audio.createGain();
    gain.gain.setValueAtTime(0.0001, now);
    gain.gain.linearRampToValueAtTime(0.075, now + 0.008);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + 0.105);

    osc.connect(gain).connect(audio.destination);
    osc.start(now);
    osc.stop(now + 0.11);

    // Subtle cloth brush over the hardcover.
    const brush = audio.createBufferSource();
    brush.buffer = noiseBuffer;
    const lp = audio.createBiquadFilter();
    lp.type = 'lowpass';
    lp.frequency.setValueAtTime(950, now);
    const bGain = audio.createGain();
    bGain.gain.setValueAtTime(0.0001, now);
    bGain.gain.linearRampToValueAtTime(0.022, now + 0.014);
    bGain.gain.exponentialRampToValueAtTime(0.0001, now + 0.09);
    brush.connect(lp).connect(bGain).connect(audio.destination);
    brush.start(now);
    brush.stop(now + 0.1);
  }

  function playKeyClick(row = 2, isSpace = false) {
    const audio = ensureContext();
    if (!audio || !noiseBuffer) return;

    const now = audio.currentTime;
    // Crisp top-out click transient.
    const click = audio.createBufferSource();
    click.buffer = noiseBuffer;
    const hp = audio.createBiquadFilter();
    hp.type = 'highpass';
    hp.frequency.setValueAtTime(isSpace ? 2200 : 3100, now);
    const cGain = audio.createGain();
    cGain.gain.setValueAtTime(0.048, now);
    cGain.gain.exponentialRampToValueAtTime(0.0001, now + 0.015);
    click.connect(hp).connect(cGain).connect(audio.destination);
    click.start(now);
    click.stop(now + 0.018);

    // Subtle keybed thock pitched slightly per row.
    const thock = audio.createOscillator();
    thock.type = 'triangle';
    const baseHz = isSpace ? 168 : 225 + (3 - row) * 14;
    thock.frequency.setValueAtTime(baseHz, now);
    thock.frequency.exponentialRampToValueAtTime(92, now + 0.028);
    const tGain = audio.createGain();
    tGain.gain.setValueAtTime(0.055, now);
    tGain.gain.exponentialRampToValueAtTime(0.0001, now + 0.032);
    thock.connect(tGain).connect(audio.destination);
    thock.start(now);
    thock.stop(now + 0.036);
  }

  function playMugTap() {
    const audio = ensureContext();
    if (!audio) return;

    const slot = mugIndex;
    mugIndex = (mugIndex + 1) % MUG_URLS.length;

    // Warm up remaining mug variations after first interaction.
    for (let i = 0; i < MUG_URLS.length; i += 1) {
      if (i !== slot && !mugBuffers[i]) loadMugBuffer(i);
    }

    const trigger = (buffer) => {
      if (!buffer || muted || disposed || !ctx || ctx.state === 'closed') return;
      const now = ctx.currentTime;
      const src = ctx.createBufferSource();
      src.buffer = buffer;
      src.playbackRate.setValueAtTime(0.97 + Math.random() * 0.06, now);

      const gain = ctx.createGain();
      gain.gain.setValueAtTime(0.32, now);
      src.connect(gain).connect(ctx.destination);
      src.start(now);
    };

    if (mugBuffers[slot]) {
      trigger(mugBuffers[slot]);
    } else {
      loadMugBuffer(slot).then(trigger);
    }
  }

  function playOrbChime(level = 0) {
    const audio = ensureContext();
    if (!audio) return;

    const notes = [523.25, 659.25, 783.99, 1046.5];
    const root = notes[((level % notes.length) + notes.length) % notes.length];
    const now = audio.currentTime;

    for (const [freq, amp, dur] of [[root, 0.042, 0.24], [root * 2, 0.016, 0.16]]) {
      const osc = audio.createOscillator();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(freq, now);
      const gain = audio.createGain();
      gain.gain.setValueAtTime(0.0001, now);
      gain.gain.linearRampToValueAtTime(amp, now + 0.012);
      gain.gain.exponentialRampToValueAtTime(0.0001, now + dur);
      osc.connect(gain).connect(audio.destination);
      osc.start(now);
      osc.stop(now + dur + 0.01);
    }
  }

  function stopPenStroke(immediate = false) {
    if (penIdleTimer) {
      clearTimeout(penIdleTimer);
      penIdleTimer = 0;
    }
    if (penStopTimer) {
      clearTimeout(penStopTimer);
      penStopTimer = 0;
    }
    penActive = false;

    if (!penSource) return;

    if (immediate || !ctx || ctx.state === 'closed' || !penGain) {
      try {
        penSource.stop();
      } catch {
        /* ignore stop errors */
      }
      try {
        penSource.disconnect();
        if (penGain) penGain.disconnect();
      } catch {
        /* ignore disconnect errors */
      }
      penSource = null;
      penGain = null;
      return;
    }

    const now = ctx.currentTime;
    penGain.gain.cancelScheduledValues(now);
    penGain.gain.setTargetAtTime(0.0001, now, 0.022);
    penStopTimer = window.setTimeout(() => {
      penStopTimer = 0;
      if (penActive || !penSource) return;
      try {
        penSource.stop();
      } catch {
        /* ignore stop errors */
      }
      try {
        penSource.disconnect();
        if (penGain) penGain.disconnect();
      } catch {
        /* ignore disconnect errors */
      }
      penSource = null;
      penGain = null;
    }, 90);
  }

  function applyPenEnvelope() {
    if (!penActive || muted || disposed || !ctx || ctx.state === 'closed' || !pencilBuffer) {
      return;
    }

    const now = ctx.currentTime;
    if (!penSource) {
      const src = ctx.createBufferSource();
      src.buffer = pencilBuffer;
      src.loop = true;
      const loopStart = Math.min(0.1, Math.max(0, pencilBuffer.duration * 0.1));
      const loopEnd = Math.max(loopStart + 0.4, pencilBuffer.duration - loopStart);
      src.loopStart = loopStart;
      src.loopEnd = loopEnd;

      const gain = ctx.createGain();
      gain.gain.setValueAtTime(0.0001, now);
      src.connect(gain).connect(ctx.destination);

      const span = Math.max(0.05, loopEnd - loopStart - 0.1);
      src.start(now, loopStart + Math.random() * span);
      penSource = src;
      penGain = gain;
    }

    penGain.gain.cancelScheduledValues(now);
    penSource.playbackRate.setTargetAtTime(0.92 + penPendingSpeed * 0.24, now, 0.04);
    penGain.gain.setTargetAtTime(0.22 + penPendingSpeed * 0.3, now, 0.025);
  }

  function updatePenDraw(speed = 0.5) {
    const audio = ensureContext();
    if (!audio) return;

    penActive = true;
    penPendingSpeed = Math.max(0, Math.min(1, Number(speed) || 0));

    if (penStopTimer) {
      clearTimeout(penStopTimer);
      penStopTimer = 0;
    }
    if (penIdleTimer) clearTimeout(penIdleTimer);
    penIdleTimer = window.setTimeout(() => {
      penIdleTimer = 0;
      stopPenStroke(false);
    }, 95);

    if (pencilBuffer) {
      applyPenEnvelope();
    } else {
      loadPencilBuffer().then(applyPenEnvelope);
    }
  }

  return {
    preload,
    playPageFlip,
    playBookCover,
    playKeyClick,
    playMugTap,
    playOrbChime,
    updatePenDraw,
    stopPenStroke,
    playPenScratch: updatePenDraw,
    isMuted: () => muted,
    setMuted(next) {
      muted = Boolean(next);
      writeStoredMute(muted);
      if (muted) stopPenStroke(true);
      else preload();
      emitChange();
    },
    toggle() {
      muted = !muted;
      writeStoredMute(muted);
      if (muted) {
        stopPenStroke(true);
      } else {
        ensureContext();
        preload();
      }
      emitChange();
      return muted;
    },
    set onChange(fn) {
      listener = fn;
      emitChange();
    },
    dispose() {
      disposed = true;
      stopPenStroke(true);
      if (ctx && ctx.state !== 'closed') {
        ctx.close().catch(() => {});
      }
      ctx = null;
      noiseBuffer = null;
      rawCache.clear();
      rawInFlight.clear();
      mugBuffers.fill(null);
      mugDecodeInFlight.fill(null);
      pencilBuffer = null;
      pencilDecodeInFlight = null;
      listener = null;
    },
  };
}
