import * as THREE from 'three';

// Physical key layout matching the 59 instanced keycaps on the 3D laptop:
// Row 0..3 have 13 keys each; Row 4 has 7 keys (modifiers, Space, arrows).
const KEY_CODES = [
  'Digit1', 'Digit2', 'Digit3', 'Digit4', 'Digit5', 'Digit6', 'Digit7', 'Digit8', 'Digit9', 'Digit0', 'Minus', 'Equal', 'Backspace',
  'Tab', 'KeyQ', 'KeyW', 'KeyE', 'KeyR', 'KeyT', 'KeyY', 'KeyU', 'KeyI', 'KeyO', 'KeyP', 'BracketLeft', 'BracketRight',
  'CapsLock', 'KeyA', 'KeyS', 'KeyD', 'KeyF', 'KeyG', 'KeyH', 'KeyJ', 'KeyK', 'KeyL', 'Semicolon', 'Quote', 'Enter',
  'ShiftLeft', 'KeyZ', 'KeyX', 'KeyC', 'KeyV', 'KeyB', 'KeyN', 'KeyM', 'Comma', 'Period', 'Slash', 'ArrowUp', 'ShiftRight',
  'ControlLeft', 'AltLeft', 'MetaLeft', 'Space', 'ArrowLeft', 'ArrowDown', 'ArrowRight',
];

const CODE_TO_INDEX = new Map(KEY_CODES.map((code, index) => [code, index]));

const CODE_ALIASES = {
  Backquote: 'Digit1',
  Backslash: 'BracketRight',
  IntlBackslash: 'ShiftLeft',
  Delete: 'Backspace',
  ControlRight: 'MetaLeft',
  AltRight: 'ArrowLeft',
  MetaRight: 'ArrowLeft',
  NumpadEnter: 'Enter',
  Numpad0: 'Digit0',
  Numpad1: 'Digit1',
  Numpad2: 'Digit2',
  Numpad3: 'Digit3',
  Numpad4: 'Digit4',
  Numpad5: 'Digit5',
  Numpad6: 'Digit6',
  Numpad7: 'Digit7',
  Numpad8: 'Digit8',
  Numpad9: 'Digit9',
  NumpadAdd: 'Equal',
  NumpadSubtract: 'Minus',
  NumpadDecimal: 'Period',
  NumpadDivide: 'Slash',
};

const DEFAULT_KEYMAP = {
  Digit1: '1', Digit2: '2', Digit3: '3', Digit4: '4', Digit5: '5',
  Digit6: '6', Digit7: '7', Digit8: '8', Digit9: '9', Digit0: '0',
  Minus: '-', Equal: '=',
  KeyQ: 'q', KeyW: 'w', KeyE: 'e', KeyR: 'r', KeyT: 't',
  KeyY: 'y', KeyU: 'u', KeyI: 'i', KeyO: 'o', KeyP: 'p',
  BracketLeft: '[', BracketRight: ']',
  KeyA: 'a', KeyS: 's', KeyD: 'd', KeyF: 'f', KeyG: 'g',
  KeyH: 'h', KeyJ: 'j', KeyK: 'k', KeyL: 'l', Semicolon: ';', Quote: "'",
  KeyZ: 'z', KeyX: 'x', KeyC: 'c', KeyV: 'v', KeyB: 'b',
  KeyN: 'n', KeyM: 'm', Comma: ',', Period: '.', Slash: '/',
  Space: ' ',
};

const _dummy = new THREE.Object3D();
const _restColor = new THREE.Color('#2b312d');
const _activeColor = new THREE.Color('#82dec0');
const _workColor = new THREE.Color();

function rowForIndex(idx) {
  if (idx < 52) return Math.floor(idx / 13);
  return 4;
}

function resolveIndex(code) {
  if (CODE_TO_INDEX.has(code)) return CODE_TO_INDEX.get(code);
  const alias = CODE_ALIASES[code];
  return alias ? CODE_TO_INDEX.get(alias) ?? -1 : -1;
}

export function createKeyboardController({ onChar, onBackspace, onEnter, onKeyClick } = {}) {
  const count = KEY_CODES.length;
  const codeToChar = new Map(Object.entries(DEFAULT_KEYMAP));
  const depths = new Float32Array(count);
  const renderedDepths = new Float32Array(count);
  const pulseUntil = new Float64Array(count);
  const held = new Set();

  let shiftHeld = false;
  let capsLock = false;
  let lastManualTime = -10;
  let idleStep = -1;
  let idleIdx = -1;
  let lastGlowSignature = '';

  // Query the user's actual OS keyboard layout (AZERTY, QWERTZ, Colemak, Dvorak, etc.)
  // when Keyboard.getLayoutMap() is supported.
  if (typeof navigator !== 'undefined' && navigator.keyboard?.getLayoutMap) {
    navigator.keyboard.getLayoutMap()
      .then((layoutMap) => {
        for (const code of KEY_CODES) {
          const mapped = layoutMap.get(code);
          if (typeof mapped === 'string' && mapped.length === 1) {
            codeToChar.set(code, mapped);
          }
        }
      })
      .catch(() => {
        /* ignore permission or context rejections */
      });
  }

  function resolveCharForCode(code) {
    const base = codeToChar.get(code);
    if (!base) return '';
    if (base.length !== 1) return base;
    const upper = shiftHeld ^ capsLock;
    return upper ? base.toUpperCase() : base;
  }

  function pressByIndex(idx) {
    if (idx < 0 || idx >= count) return false;
    const code = KEY_CODES[idx];
    const nowSec = performance.now() / 1000;
    pulseUntil[idx] = nowSec + 0.16;
    lastManualTime = nowSec;

    if (onKeyClick) onKeyClick(rowForIndex(idx), code === 'Space');

    if (code === 'Backspace') {
      if (onBackspace) onBackspace();
    } else if (code === 'Enter') {
      if (onEnter) onEnter();
    } else if (code === 'CapsLock') {
      capsLock = !capsLock;
    } else if (code === 'Tab') {
      if (onChar) onChar('  ');
    } else {
      const ch = resolveCharForCode(code);
      if (ch && onChar) onChar(ch);
    }
    return true;
  }

  function handleKeyDown(event, { captureSpace = false, captureControlKeys = true, preventPrintable = false } = {}) {
    if (event.ctrlKey || event.metaKey || event.altKey) return false;

    shiftHeld = event.shiftKey;
    if (event.getModifierState) {
      capsLock = event.getModifierState('CapsLock');
    }

    // Learn the user's real OS keymap adaptively for browsers without getLayoutMap().
    if (event.key && event.key.length === 1 && !event.shiftKey && CODE_TO_INDEX.has(event.code)) {
      codeToChar.set(event.code, event.key);
    }

    const idx = resolveIndex(event.code);
    let handled = false;
    if (event.key === 'Backspace') {
      if (captureControlKeys) {
        event.preventDefault();
        if (onBackspace) onBackspace();
        handled = true;
      }
    } else if (event.key === 'Enter') {
      if (captureControlKeys) {
        event.preventDefault();
        if (onEnter) onEnter();
        handled = true;
      }
    } else if (event.key === ' ') {
      if (captureSpace) {
        event.preventDefault();
        if (onChar) onChar(' ');
        handled = true;
      }
    } else if (event.key && event.key.length === 1) {
      if (preventPrintable || event.key === '/' || event.key === "'") {
        event.preventDefault();
      }
      if (onChar) onChar(event.key);
      handled = true;
    }

    if (handled && idx >= 0) {
      held.add(idx);
      lastManualTime = performance.now() / 1000;
    }

    if (handled && !event.repeat && onKeyClick) {
      const row = idx >= 0 ? rowForIndex(idx) : 2;
      onKeyClick(row, event.code === 'Space');
    }

    return handled;
  }

  function handleKeyUp(event) {
    shiftHeld = event.shiftKey;
    const idx = resolveIndex(event.code);
    if (idx >= 0) held.delete(idx);
  }

  function releaseAll() {
    held.clear();
    shiftHeld = false;
  }

  function update(elapsed, dt, keysMesh, keySpecs, atm, reducedMotion, signatureActive) {
    if (!keysMesh || !keySpecs || keySpecs.length === 0) return;

    const nowSec = performance.now() / 1000;
    const manualQuiet = nowSec - lastManualTime > 4.2;

    // Gentle ambient coding keystrokes when the terminal build log is running.
    let nextIdle = -1;
    if (manualQuiet && !signatureActive && !reducedMotion && dt > 0) {
      const step = Math.floor(elapsed * 5.2);
      if (step !== idleStep) {
        idleStep = step;
        if (step % 7 !== 0) {
          nextIdle = (step * 37 + 11) % (keySpecs.length - 7);
          pulseUntil[nextIdle] = nowSec + 0.14;
        }
      }
      idleIdx = nextIdle >= 0 ? nextIdle : idleIdx;
    } else {
      idleIdx = -1;
    }

    if (atm?.screenTint) {
      _activeColor.copy(_restColor).lerp(atm.screenTint, 0.8);
    }
    const glowKey = _activeColor.getHexString();
    const tintChanged = glowKey !== lastGlowSignature;
    lastGlowSignature = glowKey;

    let matrixDirty = false;
    let colorDirty = false;
    const k = dt > 0 && !reducedMotion ? 1 - Math.exp(-26 * dt) : 1;

    for (let i = 0; i < count; i += 1) {
      const target = held.has(i) || pulseUntil[i] > nowSec ? 1 : 0;
      const prev = depths[i];
      depths[i] = prev + (target - prev) * k;
      if (Math.abs(depths[i]) < 0.004 && target === 0) depths[i] = 0;

      const delta = Math.abs(depths[i] - renderedDepths[i]);
      if (delta > 0.004 || (tintChanged && depths[i] > 0.01)) {
        const spec = keySpecs[i];
        const d = depths[i];
        renderedDepths[i] = d;
        _dummy.position.set(spec.x, spec.y - d * 0.003, spec.z);
        _dummy.rotation.set(0, 0, 0);
        _dummy.scale.set(spec.sx, 1, spec.sz);
        _dummy.updateMatrix();
        keysMesh.setMatrixAt(i, _dummy.matrix);
        matrixDirty = true;

        _workColor.copy(_restColor).lerp(_activeColor, d * 0.85);
        keysMesh.setColorAt(i, _workColor);
        colorDirty = true;
      }
    }

    if (matrixDirty) keysMesh.instanceMatrix.needsUpdate = true;
    if (colorDirty && keysMesh.instanceColor) keysMesh.instanceColor.needsUpdate = true;
  }

  return {
    pressByIndex,
    handleKeyDown,
    handleKeyUp,
    releaseAll,
    update,
  };
}
