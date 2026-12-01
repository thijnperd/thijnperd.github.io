// Subtle procedural Web Audio micro-foley for desk interactions.
// Synthesized purely with AudioContext (zero external audio files, muted opt-out
// persisted in localStorage, never starts before a direct user gesture).

const STORAGE_KEY = 'thijnperd:hero-sound';

function readStoredMute() {
  try {
    return window.localStorage.getItem(STORAGE_KEY) === 'off';
  } catch {
    return false;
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
  let lastScratchAt = 0;
  let listener = null;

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

    const now = audio.currentTime;
    for (const [freq, amp, dur] of [[1920, 0.045, 0.09], [3280, 0.022, 0.065]]) {
      const osc = audio.createOscillator();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(freq, now);
      const gain = audio.createGain();
      gain.gain.setValueAtTime(0.0001, now);
      gain.gain.linearRampToValueAtTime(amp, now + 0.003);
      gain.gain.exponentialRampToValueAtTime(0.0001, now + dur);
      osc.connect(gain).connect(audio.destination);
      osc.start(now);
      osc.stop(now + dur + 0.01);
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

  function playPenScratch(speed = 0.5) {
    const nowMs = performance.now();
    if (nowMs - lastScratchAt < 48) return;
    lastScratchAt = nowMs;

    const audio = ensureContext();
    if (!audio || !noiseBuffer) return;

    const now = audio.currentTime;
    const src = audio.createBufferSource();
    src.buffer = noiseBuffer;
    const bp = audio.createBiquadFilter();
    bp.type = 'bandpass';
    bp.Q.setValueAtTime(2.6, now);
    bp.frequency.setValueAtTime(2400 + Math.min(1, speed) * 900, now);

    const gain = audio.createGain();
    gain.gain.setValueAtTime(0.0001, now);
    gain.gain.linearRampToValueAtTime(0.022, now + 0.008);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + 0.042);

    src.connect(bp).connect(gain).connect(audio.destination);
    src.start(now);
    src.stop(now + 0.045);
  }

  return {
    playPageFlip,
    playBookCover,
    playKeyClick,
    playMugTap,
    playOrbChime,
    playPenScratch,
    isMuted: () => muted,
    setMuted(next) {
      muted = Boolean(next);
      writeStoredMute(muted);
      emitChange();
    },
    toggle() {
      muted = !muted;
      writeStoredMute(muted);
      if (!muted) ensureContext();
      emitChange();
      return muted;
    },
    set onChange(fn) {
      listener = fn;
      emitChange();
    },
    dispose() {
      if (ctx && ctx.state !== 'closed') {
        ctx.close().catch(() => {});
      }
      ctx = null;
      noiseBuffer = null;
      listener = null;
    },
  };
}
