import * as THREE from 'three';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js';

import { initRenderer, initCamera, initSceneEnvironment } from './renderer.js';
import { createDitherPass, updateDitherUniforms } from './dither.js';
import { createAtmosphereState, sampleAtmosphere, updateLightRig } from './atmosphere.js';
import { createRipplePlane, triggerRipple, updateRipple } from './ripple.js';
import {
  createSkyDome,
  updateSkyDome,
  createCelestialSystem,
  updateCelestialSystem,
  createStarfield,
  updateStarfield,
  setStarfieldPixelRatio,
} from './sky.js';
import {
  createWorkstationGroup,
  updateWorkstation,
  createContactShadow,
  updateContactShadow,
} from './workstation.js';
import { createPromptParticles, createSteamParticles } from './particles.js';
import { createHeroSound } from './sound.js';
import { t } from '../ui/i18n.js';

// The name on the screen and the open notebook are momentary reveals: both close
// themselves again if the visitor does not.
const MOMENT_HOLD = 5;
const NOTEBOOK_HOLD = 9;

// Dolly targets. Zoom only starts after the pointer has come to rest on a prop,
// and then the whole wheel gesture is the camera's: from the first notch to the
// last, no wheel event may also move the page.
const ZOOM_HOVER_MS = 220;
const ZOOM_WHEEL_STEP = 1 / 420;
const WHEEL_LINE_PX = 33;
// Wheel events closer together than this are one gesture. A gesture that began
// away from a prop is a page scroll and stays one, even if the pointer later
// drifts across the desk while the page moves under it.
const WHEEL_GESTURE_GAP_MS = 240;
const ZOOM_TARGETS = {
  orb: { distance: 1.15, fov: 33, lookBias: 1 },
  laptop: { distance: 1.05, fov: 32, lookBias: 1 },
  notebook: { distance: 1.24, fov: 35, lookBias: 1 },
  moon: { distance: 0, fov: 18, lookBias: 0.92 },
};

// The hover clue lives in the scene, not the page: a soft additive halo that
// goes through the dither pass like everything else on the desk.
function createZoomHalo() {
  const size = 128;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d');
  const gradient = ctx.createRadialGradient(size / 2, size / 2, 0, size / 2, size / 2, size / 2);
  gradient.addColorStop(0, 'rgba(255, 255, 255, 0.5)');
  gradient.addColorStop(0.4, 'rgba(255, 255, 255, 0.15)');
  gradient.addColorStop(1, 'rgba(255, 255, 255, 0)');
  ctx.fillStyle = gradient;
  ctx.fillRect(0, 0, size, size);

  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;

  const material = new THREE.SpriteMaterial({
    map: texture,
    color: new THREE.Color('#a93724'),
    transparent: true,
    opacity: 0,
    depthWrite: false,
    depthTest: false,
    blending: THREE.AdditiveBlending,
  });

  const sprite = new THREE.Sprite(material);
  sprite.visible = false;
  sprite.renderOrder = 3;
  return sprite;
}

export class HeroScene {
  constructor(container, { initialTime = 0 } = {}) {
    if (!container) throw new Error('HeroScene needs a container element.');

    this.container = container;
    this.targetTimeOfDay = THREE.MathUtils.clamp(initialTime, 0, 1);
    this.currentTimeOfDay = this.targetTimeOfDay;

    this.onTimeChange = null;
    this.onPhaseRequest = null;

    this.reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    this.parallaxStrength = 0.26;
    this.pointerTarget = new THREE.Vector2(0, 0);
    this.pointerCurrent = new THREE.Vector2(0, 0);
    this.entrance = this.reducedMotion ? 1 : 0;

    this.atmosphere = createAtmosphereState();
    this.cameraBase = new THREE.Vector3(1.95, 1.95, 5.6);
    this.cameraLook = new THREE.Vector3(-0.75, 1.35, 0);
    this.compact = false;
    this.screenWorld = new THREE.Vector3();
    this.coreWorld = new THREE.Vector3();

    this._raycaster = new THREE.Raycaster();
    this._ndc = new THREE.Vector2();
    this._waterPlane = new THREE.Plane(new THREE.Vector3(0, 1, 0), 0);
    this._hitPoint = new THREE.Vector3();

    this.elapsed = 0;
    this.signatureUntil = 0;
    this.notebookUntil = 0;
    this.running = false;
    this._resizeRaf = 0;
    this.isVisible = true;
    this.disposed = false;
    this.width = 0;
    this.height = 0;
    this._lastUiCall = 0;
    this._lastHoverCheck = 0;
    this._lastPhase = '';

    this.baseFov = 38;
    // Phones and touch screens keep the scene at arm's length: see
    // _syncZoomAllowed. A tall but wide-enough desktop window keeps the close-up.
    this.coarsePointer = window.matchMedia('(pointer: coarse)');
    this.narrow = window.innerWidth < 760;
    this.zoomAllowed = !this.coarsePointer.matches && !this.narrow;
    this.zoom = { part: null, amount: 0, desired: 0 };
    this.hoverPart = null;
    this._hoverAt = 0;
    this._pinch = null;
    this._zoomCooldownUntil = 0;
    this._lastWheelAt = 0;
    this._camPos = new THREE.Vector3();
    this._camLook = new THREE.Vector3();
    this._camDir = new THREE.Vector3();
    this._camTarget = new THREE.Vector3();
    this._zoomFocus = new THREE.Vector3();
    this._bookQuat = new THREE.Quaternion();
    this._bookOffset = new THREE.Vector3();
    this._laptopDir = new THREE.Vector3();
    this._readLightPos = new THREE.Vector3();
    this._bookDrag = null;
    this._sketchDrag = null;
    this._lastSketchUv = null;
    this._haloRadii = {};

    this.sound = createHeroSound();

    this.clock = new THREE.Clock();
    this._listeners = null;

    this._init();
  }

  _init() {
    const { width, height } = this._measure();
    this.width = width;
    this.height = height;

    this.heroShell = this.container.closest('.hero');
    this.renderer = initRenderer(this.container);
    this.scene = new THREE.Scene();
    this.camera = initCamera(width / height);
    initSceneEnvironment(this.scene);

    const sun = new THREE.DirectionalLight('#ffffff', 2.4);
    sun.position.set(-6, 9, 4);
    const ambient = new THREE.AmbientLight('#ffffff', 1);
    const hemi = new THREE.HemisphereLight('#ffffff', '#445544', 0.6);
    const screen = new THREE.PointLight('#ffffff', 0, 8, 2);
    const core = new THREE.PointLight('#ffffff', 0, 8, 2);
    const notebookRead = new THREE.PointLight('#ffd7a8', 0, 2.6, 2);
    this.scene.add(sun, sun.target, ambient, hemi, screen, core, notebookRead);
    this.lights = { sun, ambient, hemi, screen, core, notebookRead };

    const dpr = this.renderer.getPixelRatio();

    this.skyDome = createSkyDome();
    this.scene.add(this.skyDome.mesh);

    this.starfield = createStarfield({ pixelRatio: dpr });
    this.scene.add(this.starfield.group);

    this.celestial = createCelestialSystem();
    this.scene.add(this.celestial.group);

    const isNarrow = width < 760;
    this.ripple = createRipplePlane({ segments: isNarrow ? 130 : 200 });
    this.scene.add(this.ripple.mesh);

    const maxAnisotropy = Math.min(4, this.renderer.capabilities.getMaxAnisotropy());
    this.workstation = createWorkstationGroup({
      pixelRatio: dpr,
      maxAnisotropy,
      onNotebookFlip: (intensity) => this.sound.playPageFlip(intensity),
      onNotebookCover: (opening) => this.sound.playBookCover(opening),
      onKeyClick: (row, isSpace) => this.sound.playKeyClick(row, isSpace),
      onShellCommand: (cmd) => this._handleShellCommand(cmd),
    });
    this.workstation.interact.reducedMotion = this.reducedMotion;
    this.scene.add(this.workstation.group);

    this.workstation.terminal.texture.anisotropy = maxAnisotropy;

    this.contactShadow = createContactShadow();
    this.scene.add(this.contactShadow.mesh);

    this.zoomHalo = createZoomHalo();
    this.scene.add(this.zoomHalo);

    this.promptParticles = createPromptParticles({
      start: this.workstation.localPoints.keyboard,
      end: this.workstation.localPoints.core,
      count: 54,
      pixelRatio: dpr,
    });
    this.workstation.group.add(this.promptParticles.points);

    this.steamParticles = createSteamParticles({
      origin: this.workstation.localPoints.steam,
      count: 300,
      pixelRatio: dpr,
    });
    this.workstation.group.add(this.steamParticles.points);

    this.composer = new EffectComposer(this.renderer);
    this.composer.setPixelRatio(dpr);
    this.composer.setSize(width, height);

    this.renderPass = new RenderPass(this.scene, this.camera);
    this.outputPass = new OutputPass();
    this.ditherPass = createDitherPass();

    this.composer.addPass(this.renderPass);
    this.composer.addPass(this.outputPass);
    this.composer.addPass(this.ditherPass);

    this.handleResize();
  }

  _measure() {
    const width = this.container.clientWidth || window.innerWidth;
    const height = this.container.clientHeight || window.innerHeight;
    return { width: Math.max(width, 1), height: Math.max(height, 1) };
  }

  setTimeOfDay(normalizedValue, { immediate = false } = {}) {
    this.targetTimeOfDay = THREE.MathUtils.clamp(Number(normalizedValue) || 0, 0, 1);
    if (immediate || !this.running) {
      this.currentTimeOfDay = this.targetTimeOfDay;
      this._lastPhase = '';
      if (this.onTimeChange) this.onTimeChange(this.currentTimeOfDay);
    }
  }

  updateSmoothTime(deltaTime) {
    const diff = Math.abs(this.targetTimeOfDay - this.currentTimeOfDay);
    const speed = this.reducedMotion ? 24 : diff > 0.18 ? 3.6 : 7.5;
    const k = 1 - Math.exp(-speed * deltaTime);
    this.currentTimeOfDay += (this.targetTimeOfDay - this.currentTimeOfDay) * k;

    if (Math.abs(this.targetTimeOfDay - this.currentTimeOfDay) < 0.00025) {
      this.currentTimeOfDay = this.targetTimeOfDay;
    }
  }

  _applyAtmosphere(atm) {
    this.scene.background.copy(atm.background);
    this.scene.fog.color.copy(atm.fog);
    this.scene.fog.density = atm.fogDensity;
    this.renderer.toneMappingExposure = atm.exposure;
  }

  _updateSmoothPointer(deltaTime) {
    if (this.reducedMotion) {
      this.pointerCurrent.set(0, 0);
      return;
    }
    const k = 1 - Math.exp(-3.4 * deltaTime);
    this.pointerCurrent.lerp(this.pointerTarget, k);
  }

  _updateCamera(deltaTime) {
    if (this.entrance < 1) {
      this.entrance = Math.min(1, this.entrance + deltaTime / 0.9);
    }
    const ease = 1 - Math.pow(1 - this.entrance, 3);
    const introOffset = 1 - ease;

    this._updateZoom(deltaTime);
    const zoom = this.zoom.amount;
    // The pointer sway belongs to the wide shot; up close it would smear the prop.
    const sway = 1 - Math.min(zoom, 1) * 0.85;

    this._camPos.set(
      this.cameraBase.x + this.pointerCurrent.x * this.parallaxStrength * sway,
      this.cameraBase.y - this.pointerCurrent.y * this.parallaxStrength * 0.5 * sway + introOffset * 0.12,
      this.cameraBase.z + introOffset * 0.45,
    );
    this._camLook.copy(this.cameraLook);
    let fov = this.baseFov;

    if (zoom > 0.0005 && this.zoom.part) {
      const z = zoom * zoom * (3 - 2 * zoom);
      const target = ZOOM_TARGETS[this.zoom.part];
      const focus = this._zoomFocus;
      if (this.zoom.part === 'notebook') {
        // Elevated reading angle above the open two-page sketchbook spread,
        // with a gentle vertical arc so the dolly clears the desk edge cleanly.
        this.workstation.notebook.getWorldQuaternion(this._bookQuat);
        this._bookOffset.set(0.10, 1.04, 0.68).applyQuaternion(this._bookQuat);
        this._camTarget.copy(focus).add(this._bookOffset);
        this._camPos.lerp(this._camTarget, z);
        this._camPos.y += Math.sin(z * Math.PI) * 0.16;
      } else if (target.distance > 0) {
        this._camDir.copy(focus).sub(this._camPos).normalize();
        if (this.zoom.part === 'laptop') {
          this.workstation.screenMesh.getWorldQuaternion(this._bookQuat);
          this._laptopDir.set(0, -0.18, -1).normalize().applyQuaternion(this._bookQuat);
          this._camDir.lerp(this._laptopDir, 0.36).normalize();
        }
        this._camTarget.copy(focus).addScaledVector(this._camDir, -target.distance);
        this._camPos.lerp(this._camTarget, z);
      }
      this._camLook.lerp(focus, target.lookBias * z);
      fov = THREE.MathUtils.lerp(this.baseFov, target.fov, z);
    }

    this.camera.position.copy(this._camPos);
    this.camera.lookAt(this._camLook);
    if (Math.abs(this.camera.fov - fov) > 0.01) {
      this.camera.fov = fov;
      this.camera.updateProjectionMatrix();
    }
  }

  _updateZoom(deltaTime) {
    const zoom = this.zoom;
    if (!zoom.part) return;

    if (deltaTime > 0) {
      const speed = zoom.desired > zoom.amount ? 5.2 : 4.2;
      zoom.amount += (zoom.desired - zoom.amount) * (1 - Math.exp(-speed * deltaTime));
      if (Math.abs(zoom.desired - zoom.amount) < 0.0015) zoom.amount = zoom.desired;
    } else {
      zoom.amount = zoom.desired;
    }

    if (zoom.amount < 0.002 && zoom.desired === 0) {
      const part = zoom.part;
      zoom.amount = 0;
      zoom.part = null;
      // A resize can finish the pull-back in a zero-delta frame, which skips the
      // threshold below; the copy and the exit chip must still come back.
      this._syncZoomUi(false);
      this._onZoomEnd(part);
      return;
    }

    this._syncZoomUi(zoom.amount > 0.02);

    const focus = this._zoomFocus;
    if (zoom.part === 'orb') this.workstation.core.group.getWorldPosition(focus);
    else if (zoom.part === 'laptop') this.workstation.screenAnchor.getWorldPosition(focus);
    else if (zoom.part === 'notebook') this.workstation.notebookPage.getWorldPosition(focus);
    else if (zoom.part === 'moon') {
      if (this.celestial.moonVisibility < 0.05) zoom.desired = 0;
      this.celestial.moonMesh.getWorldPosition(focus);
    }
  }

  _syncZoomUi(isZoomed) {
    if (!this.heroShell) return;
    const isNotebookZoom = Boolean(isZoomed && this.zoom.part === 'notebook');
    if (this._uiZoomed !== isZoomed) {
      this._uiZoomed = isZoomed;
      this.heroShell.classList.toggle('is-zoomed', isZoomed);
    }
    if (this._uiNotebookZoom !== isNotebookZoom) {
      this._uiNotebookZoom = isNotebookZoom;
      this.heroShell.classList.toggle('is-zoomed-notebook', isNotebookZoom);
      if (this.bookNav) this.bookNav.hidden = !isNotebookZoom;
    }
  }

  _beginZoom(part, value) {
    const zoom = this.zoom;
    if (!part || !this.zoomAllowed) return;
    if (zoom.part && zoom.part !== part && zoom.amount > 0.05) return;

    if (zoom.part !== part) {
      if (zoom.part) this._onZoomEnd(zoom.part);
      zoom.part = part;
      zoom.amount = 0;
      this._onZoomStart(part);
    }
    zoom.desired = THREE.MathUtils.clamp(value, 0, 1);
  }

  _onZoomStart(part) {
    // A close look should show what it was pointed at: the screen's name, the
    // notebook's first page. Both stay open until the camera pulls back.
    if (part === 'laptop') {
      this.signatureUntil = 0;
      const interact = this.workstation.interact;
      if (!interact.signature) {
        interact.signature = true;
        this.workstation.terminal.signature = true;
        this.workstation.terminal.lastDraw = -10;
      }
    } else if (part === 'notebook') {
      this.notebookUntil = 0;
      this.workstation.interact.notebookOpen = true;
    }
  }

  _onZoomEnd(part) {
    // Pulling back is not an invitation to dive straight in again on the next
    // notch: the pointer has to find the prop and rest on it anew.
    this._zoomCooldownUntil = performance.now() + 800;
    this.hoverPart = null;
    this._bookDrag = null;
    if (this._sketchDrag) {
      this._sketchDrag = null;
      this.workstation.notebookApi?.endSketchStroke();
    }
    this.sound.stopPenStroke();
    if (part === 'notebook' && this.workstation.notebookApi) {
      this.workstation.notebookApi.setHoverSide(null);
      this.workstation.notebookApi.setPenCursor(null, false);
    }
    const hold = this.elapsed + MOMENT_HOLD;
    if (part === 'laptop' && this.workstation.interact.signature) this.signatureUntil = hold;
    if (part === 'notebook' && this.workstation.interact.notebookOpen) {
      this.notebookUntil = this.elapsed + NOTEBOOK_HOLD;
    }
  }

  exitZoom = () => {
    // The single way back out, shared by the visible chip, Escape, a click on the
    // water, and leaving the hero.
    this._pinch = null;
    if (this._sketchDrag) {
      this._sketchDrag = null;
      this.workstation.notebookApi?.endSketchStroke();
    }
    this.sound.stopPenStroke();
    if (this.zoom.part) this.zoom.desired = 0;
  };

  _zoomPartAt(clientX, clientY) {
    const canvas = this.renderer.domElement;
    const rect = canvas.getBoundingClientRect();
    if (!rect.width || !rect.height) return null;

    const x = clientX - rect.left;
    const y = clientY - rect.top;
    if (x < 0 || y < 0 || x > rect.width || y > rect.height) return null;

    this._ndc.set((x / rect.width) * 2 - 1, -(y / rect.height) * 2 + 1);
    this._raycaster.setFromCamera(this._ndc, this.camera);

    const hits = this._raycaster.intersectObject(this.workstation.group, true);
    for (const hit of hits) {
      if (hit.object.isPoints || hit.object.isSprite || hit.object.isLine) continue;
      let node = hit.object;
      while (node) {
        const id = node.userData && node.userData.interactive;
        if (id === 'orb' || id === 'laptop' || id === 'notebook') return id;
        node = node.parent;
      }
    }

    if (this.celestial.moonVisibility > 0.3) {
      const moonHits = this._raycaster.intersectObject(this.celestial.moonMesh, false);
      if (moonHits.length) return 'moon';
    }
    return null;
  }

  _onWheel = (event) => {
    if (!this.zoomAllowed || this.reducedMotion || event.ctrlKey || event.metaKey) return;

    const now = performance.now();
    const delta = event.deltaMode === 1 ? event.deltaY * WHEEL_LINE_PX : event.deltaY;
    // A notch in the middle of a fling that started elsewhere is that fling's,
    // not an invitation to dive in.
    const freshGesture = now - this._lastWheelAt > WHEEL_GESTURE_GAP_MS;
    this._lastWheelAt = now;

    const zooming = Boolean(this.zoom.part) && (this.zoom.desired > 0.001 || this.zoom.amount > 0.02);
    // The props drift with the desk, so a pointer resting on one can fall off its
    // silhouette between the hover check and the wheel: keep the dwelled prop.
    const part = zooming
      ? this.zoom.part
      : this._zoomPartAt(event.clientX, event.clientY) || this.hoverPart;
    if (!part) return;

    if (!zooming) {
      // A page scroll that merely crosses a prop stays a page scroll: the
      // pointer has to have come to rest on it first, and the notch has to open
      // the gesture. Past that point the camera owns every notch until the
      // close-up is gone, so nothing both leans in and moves the page.
      if (now < this._zoomCooldownUntil) return;
      const rested = this.hoverPart === part && now - this._hoverAt >= ZOOM_HOVER_MS;
      if (!freshGesture || !rested || delta <= 0) return;
    }

    // Scrolling down goes in, scrolling back up comes out; at the far end the
    // wheel just holds there, and past zero the page scrolls again.
    const next = THREE.MathUtils.clamp(this.zoom.desired + delta * ZOOM_WHEEL_STEP, 0, 1);
    event.preventDefault();

    if (next <= 0 && this.zoom.amount <= 0.02) {
      this._beginZoom(part, 0);
      return;
    }

    this._beginZoom(part, next);
  };

  _onTouchStart = (event) => {
    if (!this.zoomAllowed || this.reducedMotion || event.touches.length !== 2) {
      this._pinch = null;
      return;
    }
    const [a, b] = event.touches;
    const part = this.zoom.part
      || this._zoomPartAt((a.clientX + b.clientX) / 2, (a.clientY + b.clientY) / 2);
    if (!part) {
      this._pinch = null;
      return;
    }

    // Two fingers on a prop are a close look, not a page pinch.
    event.preventDefault();
    this._pinch = {
      part,
      base: Math.max(Math.hypot(a.clientX - b.clientX, a.clientY - b.clientY), 1),
      engaged: false,
    };
  };

  _onTouchMove = (event) => {
    const pinch = this._pinch;
    if (!pinch || event.touches.length !== 2) return;

    const [a, b] = event.touches;
    const distance = Math.hypot(a.clientX - b.clientX, a.clientY - b.clientY);
    const ratio = distance / pinch.base;
    if (!pinch.engaged && Math.abs(1 - ratio) < 0.16) return;

    pinch.engaged = true;
    event.preventDefault();
    // Spreading the fingers pulls the camera in, as everywhere else that pinches.
    this._beginZoom(pinch.part, THREE.MathUtils.clamp((ratio - 1) * 2.6, 0, 1));
  };

  _onTouchEnd = (event) => {
    if (!this._pinch || event.touches.length >= 2) return;
    this._pinch = null;
    if (this.zoom.desired < 0.25) this.zoom.desired = 0;
  };

  _handleShellCommand(raw) {
    const cmd = raw.trim().toLowerCase();
    const interact = this.workstation.interact;
    if (!cmd) return '';
    if (cmd === 'help') return 'cmds: ls whoami thijn dawn day dusk night book clear';
    if (cmd === 'ls') return 'dither-studio  cortex  w3plan  papersplease';
    if (cmd === 'whoami') return 'thijn kohne · nl · local-first tools';
    if (cmd === 'clear') {
      this.workstation.terminal.shellActive = false;
      this.workstation.terminal.outputLine = '';
      return '';
    }
    if (cmd === 'thijn' || cmd === 'matrix') {
      interact.signature = true;
      interact.signaturePulse = 1;
      this.workstation.terminal.signature = true;
      this.workstation.terminal.lastDraw = -10;
      this.signatureUntil = this.zoom.part === 'laptop' ? 0 : this.elapsed + MOMENT_HOLD;
      return '';
    }
    if (cmd === 'book' || cmd === 'flip') {
      interact.notebookOpen = true;
      this.notebookUntil = this.elapsed + NOTEBOOK_HOLD;
      this.workstation.notebookApi.nextPage({ wrap: true });
      return 'notebook turned';
    }
    const phaseMap = { dawn: 'dawn', day: 'day', daylight: 'day', dusk: 'dusk', night: 'night', midnight: 'night' };
    if (phaseMap[cmd]) {
      const target = phaseMap[cmd];
      if (this.onPhaseRequest) this.onPhaseRequest(target);
      return `light -> ${target}`;
    }
    return `sh: ${cmd.slice(0, 14)} · try 'help'`;
  }

  _onKeyDown = (event) => {
    if (event.key === 'Escape' && this.zoom.part) {
      this.exitZoom();
      return;
    }

    const tag = event.target && event.target.tagName;
    if (
      tag === 'INPUT' ||
      tag === 'TEXTAREA' ||
      tag === 'SELECT' ||
      tag === 'BUTTON' ||
      tag === 'A' ||
      event.target?.getAttribute?.('role') === 'slider'
    ) {
      return;
    }

    if (this.zoom.part === 'notebook' && this.zoom.amount > 0.25 && this.workstation.notebookApi) {
      if (event.key === 'ArrowRight' || event.key === 'PageDown') {
        event.preventDefault();
        this.workstation.notebookApi.nextPage();
        return;
      }
      if (event.key === 'ArrowLeft' || event.key === 'PageUp') {
        event.preventDefault();
        this.workstation.notebookApi.prevPage();
        return;
      }
    }

    if (
      this.workstation.keyboard &&
      (this.zoom.part === 'laptop' || (!this.zoom.part && window.scrollY < 160))
    ) {
      this.workstation.keyboard.handleKeyDown(event, {
        captureSpace: this.zoom.part === 'laptop',
      });
    }
  };

  _onKeyUp = (event) => {
    if (this.workstation.keyboard) {
      this.workstation.keyboard.handleKeyUp(event);
    }
  };

  _tick = () => {
    if (!this.running) return;
    this._raf = requestAnimationFrame(this._tick);

    const rawDelta = this.clock.getDelta();
    const deltaTime = Math.min(rawDelta, 0.05);
    const timeDelta = Math.min(rawDelta, 0.25);
    this.elapsed += deltaTime;

    this.updateSmoothTime(timeDelta);
    const timeOfDay = this.currentTimeOfDay;
    const atm = sampleAtmosphere(timeOfDay, this.atmosphere);
    this._applyAtmosphere(atm);

    this._updateSmoothPointer(deltaTime);
    this._updateCamera(deltaTime);

    const motionTime = this.reducedMotion ? 0 : this.elapsed;
    const motionDt = this.reducedMotion ? 0 : deltaTime;

    updateCelestialSystem(
      this.celestial,
      this.camera,
      this.cameraBase,
      this.cameraLook,
      timeOfDay,
      motionTime,
      this.compact,
      this.zoom.part === 'moon' ? 1 + this.zoom.amount * 1.2 : 1,
    );
    updateSkyDome(this.skyDome, atm, this.celestial, motionTime);
    updateStarfield(this.starfield, atm, motionTime, atm.night, this.reducedMotion);

    updateWorkstation(
      this.workstation,
      motionTime,
      motionDt,
      atm.night,
      atm,
      this.reducedMotion ? null : this.pointerCurrent,
      this.celestial.celestialDir.x,
    );
    this._closeMomentaryReveals();
    this.workstation.group.updateMatrixWorld(true);
    this._updateZoomHalo(deltaTime);
    this.workstation.screenAnchor.getWorldPosition(this.screenWorld);
    this.workstation.core.coreAnchor.getWorldPosition(this.coreWorld);

    this.lights.screen.position.copy(this.screenWorld);
    this.lights.core.position.copy(this.coreWorld);
    this.workstation.notebookPage.getWorldPosition(this._readLightPos);
    this.lights.notebookRead.position.set(
      this._readLightPos.x + 0.12,
      this._readLightPos.y + 0.56,
      this._readLightPos.z + 0.22,
    );
    this.lights.notebookRead.intensity =
      this.zoom.part === 'notebook' ? this.zoom.amount * (0.22 + atm.night * 1.65) : 0;
    updateLightRig(this.lights, atm, this.celestial);

    updateRipple(this.ripple, atm, this.screenWorld, this.coreWorld, this.celestial);
    this.ripple.uniforms.uTime.value = motionTime;

    const ringBoost = (this.workstation.anim.ringBoostCurrent - 1) / 7;
    this.promptParticles.update(motionTime, atm, motionDt, {
      orbYOffset: this.workstation.orbYOffset,
      boost: ringBoost,
    });
    this.steamParticles.setIntensity(1 + (this.workstation.interact.steamClicks ?? 0) * 0.7);
    this.steamParticles.update(motionTime, atm, motionDt);

    updateContactShadow(this.contactShadow, atm, this.celestial, this.workstation);

    const closeRead =
      this.zoom.part === 'notebook' || this.zoom.part === 'laptop' ? this.zoom.amount : 0;
    this.ditherPass.uniforms.uLevels.value = 12.0 + closeRead * 6.0;
    this.ditherPass.uniforms.uStrength.value = 1.0 - closeRead * 0.22;
    this.ditherPass.uniforms.uTime.value = motionTime;
    this.composer.render(deltaTime);

    this._publishTime(atm);
  };

  _closeMomentaryReveals() {
    const interact = this.workstation.interact;

    // Closing a reveal while the visitor is zoomed in on it would undo the look.
    if (this.zoom.amount > 0.02) return;

    if (this.signatureUntil && this.elapsed >= this.signatureUntil) {
      this.signatureUntil = 0;
      interact.signature = false;
      this.workstation.terminal.signature = false;
      this.workstation.terminal.lastDraw = -10;
    }

    if (this.notebookUntil && this.elapsed >= this.notebookUntil) {
      this.notebookUntil = 0;
      interact.notebookOpen = false;
    }
  }

  _publishTime(atm) {
    if (!this.onTimeChange) return;
    const now = performance.now();
    if (atm.status === this._lastPhase && now - this._lastUiCall < 1000 / 24) return;
    this._lastPhase = atm.status;
    this._lastUiCall = now;
    this.onTimeChange(this.currentTimeOfDay);
  }

  // The orb, the mug, the laptop and the notebook answer clicks; everything
  // else is water.
  _pickInteractive() {
    this._raycaster.setFromCamera(this._ndc, this.camera);
    const hits = this._raycaster.intersectObject(this.workstation.group, true);
    for (const hit of hits) {
      // Decorative points and glow sprites are not clickable props.
      if (hit.object.isPoints || hit.object.isSprite || hit.object.isLine) continue;
      let node = hit.object;
      while (node) {
        if (node.userData && node.userData.interactive) return node.userData.interactive;
        node = node.parent;
      }
    }
    return null;
  }

  _pickNotebookSide() {
    this._raycaster.setFromCamera(this._ndc, this.camera);
    const hits = this._raycaster.intersectObject(this.workstation.notebook, true);
    for (const hit of hits) {
      if (hit.object.userData && hit.object.userData.disabled) continue;
      if (hit.object.userData && hit.object.userData.notebookSide) {
        return hit.object.userData.notebookSide;
      }
    }
    return null;
  }

  _pickNotebookAction() {
    this._raycaster.setFromCamera(this._ndc, this.camera);
    const hits = this._raycaster.intersectObject(this.workstation.notebook, true);
    for (const hit of hits) {
      if (hit.object.userData && hit.object.userData.disabled) continue;
      if (hit.object.userData && hit.object.userData.notebookAction) {
        return { action: hit.object.userData.notebookAction };
      }
      if (hit.object.userData && hit.object.userData.notebookSide) {
        return { action: 'side', side: hit.object.userData.notebookSide };
      }
    }
    return null;
  }

  _pickSketchUv() {
    const rightMesh = this.workstation.notebookApi.getRightPageMesh();
    if (!rightMesh) return null;
    this._raycaster.setFromCamera(this._ndc, this.camera);
    const hits = this._raycaster.intersectObject(rightMesh, false);
    if (hits.length > 0 && hits[0].uv) {
      return hits[0].uv;
    }
    return null;
  }

  _pickLaptopTarget() {
    this._raycaster.setFromCamera(this._ndc, this.camera);
    const hits = this._raycaster.intersectObject(this.workstation.screenMesh, true);
    for (const hit of hits) {
      if (hit.object === this.workstation.keys && hit.instanceId !== undefined) {
        return { kind: 'key', index: hit.instanceId };
      }
      if (hit.object.userData?.laptopPart === 'screen') {
        return { kind: 'screen' };
      }
    }
    return hits.length > 0 ? { kind: 'body' } : null;
  }

  _onPointerMove = (event) => {
    const canvas = this.renderer.domElement;
    const rect = canvas.getBoundingClientRect();
    const now = performance.now();

    if (this._sketchDrag && event.pointerId === this._sketchDrag.pointerId) {
      if (rect.width && rect.height) {
        this._ndc.set(
          ((event.clientX - rect.left) / rect.width) * 2 - 1,
          -((event.clientY - rect.top) / rect.height) * 2 + 1,
        );
        const uv = this._pickSketchUv();
        if (uv) {
          const drag = this._sketchDrag;
          const dist = Math.hypot(uv.x - drag.lastX, uv.y - drag.lastY);
          const dtSec = Math.max((now - drag.lastTime) / 1000, 0.008);
          drag.lastX = uv.x;
          drag.lastY = uv.y;
          drag.lastTime = now;
          this._lastSketchUv = uv;
          this.workstation.notebookApi.moveSketchStroke(uv.x, uv.y);
          this.workstation.notebookApi.setPenCursor(uv, true);
          if (dist > 0.0008) {
            this.sound.updatePenDraw(Math.min(1, (dist / dtSec) / 1.4));
          }
        }
      }
      return;
    }

    if (this._bookDrag && event.pointerId === this._bookDrag.pointerId) {
      const drag = this._bookDrag;
      const dx = event.clientX - drag.startX;
      const dtMs = Math.max(now - drag.prevTime, 4);
      drag.vx = (event.clientX - drag.prevX) / (dtMs / 1000);
      drag.prevX = event.clientX;
      drag.prevTime = now;

      if (!drag.active && Math.abs(dx) > 10) {
        drag.active = this.workstation.notebookApi.beginDrag(drag.side);
      }
      if (drag.active) {
        this.workstation.notebookApi.updateDrag((drag.startX - event.clientX) / 220);
        canvas.style.cursor = 'grabbing';
      }
      return;
    }

    const zoomedNotebook = this.zoom.part === 'notebook' && this.zoom.amount > 0.25;
    const zoomedLaptop = this.zoom.part === 'laptop' && this.zoom.amount > 0.25;
    const sketchMode = zoomedNotebook && this.workstation.notebookApi.isOnSketchPage();
    const checkGap = sketchMode ? 24 : zoomedNotebook || zoomedLaptop ? 55 : 120;
    if (rect.width && rect.height && now - this._lastHoverCheck > checkGap) {
      this._lastHoverCheck = now;
      this._ndc.set(
        ((event.clientX - rect.left) / rect.width) * 2 - 1,
        -((event.clientY - rect.top) / rect.height) * 2 + 1,
      );

      if (zoomedNotebook) {
        const api = this.workstation.notebookApi;
        const state = api.getState();
        this.workstation.interact.hoverPart = null;

        if (sketchMode) {
          const uv = this._pickSketchUv();
          if (uv) {
            this._lastSketchUv = uv;
            api.setPenCursor(uv, false);
            api.setHoverSide(null);
            canvas.style.cursor = 'crosshair';
          } else {
            api.setPenCursor(null, false);
            const side = this._pickNotebookSide();
            api.setHoverSide(side === 'left' ? 'left' : null);
            canvas.style.cursor = side === 'left' && state.canPrev ? 'pointer' : side ? 'default' : 'zoom-out';
          }
        } else {
          api.setPenCursor(null, false);
          const picked = this._pickNotebookAction();
          const side = picked?.action === 'side' ? picked.side : null;
          api.setHoverSide(side);
          if (picked?.action === 'pen') {
            canvas.style.cursor = 'pointer';
          } else if (side === 'right' && (state.canNext || state.currentPage > 0)) {
            canvas.style.cursor = 'pointer';
          } else if (side === 'left' && state.canPrev) {
            canvas.style.cursor = 'pointer';
          } else if (side) {
            canvas.style.cursor = 'default';
          } else {
            canvas.style.cursor = 'zoom-out';
          }
        }
      } else if (zoomedLaptop) {
        this.workstation.notebookApi.setPenCursor(null, false);
        this.workstation.notebookApi.setHoverSide(null);
        const laptopHit = this._pickLaptopTarget();
        canvas.style.cursor = laptopHit?.kind === 'key' || laptopHit?.kind === 'screen' ? 'pointer' : 'zoom-out';
      } else {
        this.workstation.notebookApi.setPenCursor(null, false);
        this.workstation.notebookApi.setHoverSide(null);
        const interactive = this._pickInteractive();
        this.workstation.interact.hoverPart = this.zoom.part ? null : interactive;

        const part =
          this.reducedMotion || !this.zoomAllowed
            ? null
            : this._zoomPartAt(event.clientX, event.clientY);
        if (!this.reducedMotion) {
          if (part !== this.hoverPart) {
            this.hoverPart = part;
            this._hoverAt = now;
          }
          canvas.style.cursor = part ? (this.zoom.part ? 'zoom-out' : 'zoom-in') : interactive ? 'pointer' : '';
        } else {
          canvas.style.cursor = interactive ? 'pointer' : '';
        }
      }
    }

    if (this.reducedMotion || event.pointerType === 'touch') return;
    const nx = (event.clientX / Math.max(window.innerWidth, 1)) * 2 - 1;
    const ny = (event.clientY / Math.max(window.innerHeight, 1)) * 2 - 1;
    this.pointerTarget.set(
      THREE.MathUtils.clamp(nx, -1, 1),
      THREE.MathUtils.clamp(ny, -1, 1),
    );
  };

  _updateZoomHalo(deltaTime) {
    const halo = this.zoomHalo;
    if (!halo) return;

    // The halo is the zoom hint: it fades in for a prop the pointer has found
    // and lets go as soon as the camera starts in.
    const part = this.zoom.part ? null : this.hoverPart;
    let target = 0;
    if (part && !this.reducedMotion && this.zoomAllowed) {
      target = 0.22 + Math.sin(this.elapsed * 2.2) * 0.035;
      if (part === 'orb') this.workstation.core.group.getWorldPosition(halo.position);
      else if (part === 'laptop') this.workstation.screenAnchor.getWorldPosition(halo.position);
      else if (part === 'notebook') this.workstation.notebookPage.getWorldPosition(halo.position);
      else if (part === 'moon') this.celestial.moonMesh.getWorldPosition(halo.position);
      const radius = this._haloRadius(part);
      halo.scale.set(radius, radius, 1);
    }

    const k = 1 - Math.exp(-9 * Math.max(deltaTime, 0.0001));
    halo.material.opacity += (target - halo.material.opacity) * k;
    halo.visible = halo.material.opacity > 0.004;
  }

  _haloRadius(part) {
    const cached = this._haloRadii[part];
    if (cached) return cached;

    let object = null;
    if (part === 'orb') object = this.workstation.core.group;
    else if (part === 'laptop') object = this.workstation.screenMesh;
    else if (part === 'notebook') object = this.workstation.notebook;
    else if (part === 'moon') object = this.celestial.moonMesh;

    let radius = 0.45;
    if (object) {
      const sphere = new THREE.Sphere();
      new THREE.Box3().setFromObject(object).getBoundingSphere(sphere);
      radius = Math.max(sphere.radius * 2.1, 0.32);
    }
    this._haloRadii[part] = radius;
    return radius;
  }

  _onPointerDown = (event) => {
    if (event.button !== 0) return;
    if (event.target !== this.renderer.domElement) return;
    const rect = this.renderer.domElement.getBoundingClientRect();
    if (!rect.width || !rect.height) return;

    this._ndc.set(
      ((event.clientX - rect.left) / rect.width) * 2 - 1,
      -((event.clientY - rect.top) / rect.height) * 2 + 1,
    );

    // Zoomed into the notebook: clicking or dragging pages flips them naturally;
    // on the sketch page, drawing with the pen strokes ink onto the paper.
    if (this.zoom.part === 'notebook' && this.zoom.amount > 0.02) {
      const api = this.workstation.notebookApi;
      if (api.isOnSketchPage()) {
        const uv = this._pickSketchUv();
        if (uv) {
          this._lastSketchUv = uv;
          this._sketchDrag = {
            pointerId: event.pointerId,
            lastX: uv.x,
            lastY: uv.y,
            lastTime: performance.now(),
          };
          api.beginSketchStroke(uv.x, uv.y);
          api.setPenCursor(uv, true);
          this.sound.updatePenDraw(0.25);
          return;
        }
      }

      const picked = this._pickNotebookAction();
      if (picked?.action === 'pen') {
        api.jumpToSketchPage();
        return;
      }
      if (picked?.action === 'side') {
        this._bookDrag = {
          pointerId: event.pointerId,
          side: picked.side,
          startX: event.clientX,
          prevX: event.clientX,
          prevTime: performance.now(),
          vx: 0,
          active: false,
        };
        return;
      }
      this.exitZoom();
      return;
    }

    // Zoomed into the laptop: clicking keys types via the user's keymap; clicking
    // the screen toggles the signature; clicking outside pulls back.
    if (this.zoom.part === 'laptop' && this.zoom.amount > 0.02) {
      const target = this._pickLaptopTarget();
      if (target?.kind === 'key') {
        this.workstation.keyboard.pressByIndex(target.index);
        return;
      }
      if (target?.kind === 'screen') {
        const interact = this.workstation.interact;
        interact.signature = !interact.signature;
        interact.signaturePulse = 1;
        this.workstation.terminal.signature = interact.signature;
        this.workstation.terminal.lastDraw = -10;
        this.signatureUntil = 0;
        return;
      }
      this.exitZoom();
      return;
    }

    // Up close on other props, a click or tap pulls back cleanly.
    if (this.zoom.part && this.zoom.amount > 0.02) {
      this.exitZoom();
      return;
    }

    // Interactive props work even with reduced motion; only the ripple is skipped.
    const part = this._pickInteractive();
    if (part) {
      const interact = this.workstation.interact;
      if (part === 'laptop') {
        const target = this._pickLaptopTarget();
        if (target?.kind === 'key') {
          this.workstation.keyboard.pressByIndex(target.index);
          return;
        }
      }
      if (event.detail >= 2 && this.zoomAllowed && !this.reducedMotion) return;

      if (part === 'orb') {
        interact.ringClicks = (interact.ringClicks + 1) % 4;
        interact.orbPulse = 1;
        this.sound.playOrbChime(interact.ringClicks);
        if (!this.reducedMotion) {
          triggerRipple(this.ripple, -0.1, 0.1, this.elapsed, 0.32);
        }
      } else if (part === 'mug') {
        interact.steamClicks = (interact.steamClicks + 1) % 4;
        interact.mugPulse = 1;
        this.steamParticles.pulse();
        this.sound.playMugTap();
      } else if (part === 'laptop') {
        interact.signature = !interact.signature;
        interact.signaturePulse = 1;
        this.workstation.terminal.signature = interact.signature;
        this.workstation.terminal.lastDraw = -10;
        this.signatureUntil = interact.signature ? this.elapsed + MOMENT_HOLD : 0;
      } else if (part === 'notebook') {
        const api = this.workstation.notebookApi;
        const picked = this._pickNotebookAction();
        if (picked?.action === 'pen') {
          interact.notebookOpen = true;
          this.notebookUntil = this.elapsed + NOTEBOOK_HOLD;
          api.jumpToSketchPage();
          return;
        }
        if (!interact.notebookOpen) {
          interact.notebookOpen = true;
          this.notebookUntil = this.elapsed + NOTEBOOK_HOLD;
        } else {
          const state = api.getState();
          const side = picked?.action === 'side' ? picked.side : null;
          if (side === 'left' && state.canPrev) {
            api.prevPage();
            this.notebookUntil = this.elapsed + NOTEBOOK_HOLD;
          } else if (state.canNext) {
            api.nextPage();
            this.notebookUntil = this.elapsed + NOTEBOOK_HOLD;
          } else {
            interact.notebookOpen = false;
            this.notebookUntil = 0;
            if (!this.reducedMotion) {
              triggerRipple(this.ripple, -0.35, 0.2, this.elapsed, 0.25);
            }
          }
        }
      }
      return;
    }

    // A click on open water pulls the camera back out before it ripples.
    if (this.zoom.part) {
      this.exitZoom();
      return;
    }

    if (this.reducedMotion) return;
    this._raycaster.setFromCamera(this._ndc, this.camera);
    if (this._raycaster.ray.intersectPlane(this._waterPlane, this._hitPoint)) {
      const len = Math.hypot(this._hitPoint.x, this._hitPoint.z);
      if (len <= 22) {
        triggerRipple(this.ripple, this._hitPoint.x, this._hitPoint.z, this.elapsed, 1.0);
      }
    }
  };

  _onDblClick = (event) => {
    if (!this.zoomAllowed || this.reducedMotion || this.zoom.part) return;
    if (event.target !== this.renderer.domElement) return;
    const rect = this.renderer.domElement.getBoundingClientRect();
    if (!rect.width || !rect.height) return;

    this._ndc.set(
      ((event.clientX - rect.left) / rect.width) * 2 - 1,
      -((event.clientY - rect.top) / rect.height) * 2 + 1,
    );
    const part = this._zoomPartAt(event.clientX, event.clientY);
    if (!part) return;
    if (part === 'laptop' && this._pickLaptopTarget()?.kind === 'key') return;
    this._beginZoom(part, 1);
  };

  _onPointerUp = (event) => {
    if (this._sketchDrag && event.pointerId === this._sketchDrag.pointerId) {
      this._sketchDrag = null;
      this.workstation.notebookApi.endSketchStroke();
      this.workstation.notebookApi.setPenCursor(this._lastSketchUv, false);
      this.sound.stopPenStroke();
      return;
    }

    const drag = this._bookDrag;
    if (!drag || event.pointerId !== drag.pointerId) return;
    this._bookDrag = null;
    this.renderer.domElement.style.cursor = this.zoom.part === 'notebook' ? 'pointer' : '';

    const api = this.workstation.notebookApi;
    if (drag.active) {
      api.endDrag(-drag.vx / 220);
      return;
    }

    if (drag.side === 'right') api.nextPage({ wrap: true });
    else if (drag.side === 'left') api.prevPage();
  };

  _resetPointer = () => {
    this.pointerTarget.set(0, 0);
    this.hoverPart = null;
    if (this._sketchDrag) {
      this._sketchDrag = null;
      this.workstation.notebookApi.endSketchStroke();
    }
    this.sound.stopPenStroke();
    this.workstation.notebookApi.setPenCursor(null, false);
    if (this._bookDrag) {
      if (this._bookDrag.active) this.workstation.notebookApi.endDrag(0);
      this._bookDrag = null;
    }
    if (this.workstation.keyboard) this.workstation.keyboard.releaseAll();
    this.workstation.interact.hoverPart = null;
    this.workstation.notebookApi.setHoverSide(null);
    this.exitZoom();
  };

  handleResize = () => {
    if (this.disposed || this._resizeRaf) return;
    // A mobile URL bar or an orientation flip fires resize in bursts; measure
    // once per frame instead of reallocating render targets for every event.
    this._resizeRaf = requestAnimationFrame(() => {
      this._resizeRaf = 0;
      this._applyResize();
    });
  };

  _applyResize() {
    if (this.disposed) return;

    const { width, height } = this._measure();
    const dpr = Math.min(window.devicePixelRatio || 1, 1.5);
    // A pixel or two of viewport churn while scrolling is not a layout change;
    // resizing for it re-quantises the dither grid and shows up as flicker.
    if (width === this.width && Math.abs(height - this.height) <= 2 && dpr === this._lastDpr) {
      return;
    }

    this.width = width;
    this.height = height;
    this._lastDpr = dpr;

    const narrow = width < 760;
    const compact = narrow || height > width * 1.05;
    this.compact = compact;
    this.narrow = narrow;
    this._syncZoomAllowed();

    this.renderer.setPixelRatio(dpr);
    this.renderer.setSize(width, height, false);
    this.composer.setPixelRatio(dpr);
    this.composer.setSize(width, height);

    this.camera.aspect = width / height;
    this.baseFov = compact ? 42 : 38;
    this.camera.fov = this.baseFov;
    this.camera.updateProjectionMatrix();

    if (compact) {
      this.cameraBase.set(1.8, 2.7, 10.4);
      this.cameraLook.set(0.1, 0.25, 0);
      this.parallaxStrength = 0.1;
    } else {
      this.cameraBase.set(1.95, 1.95, 5.6);
      this.cameraLook.set(-0.75, 1.35, 0);
      this.parallaxStrength = 0.26;
    }

    updateDitherUniforms(this.ditherPass, width, height, dpr);
    this.ditherPass.uniforms.uPixelSize.value = (narrow ? 2.2 : 2.0) * dpr;

    this.promptParticles.setPixelRatio(dpr);
    this.steamParticles.setPixelRatio(dpr);
    setStarfieldPixelRatio(this.starfield, dpr);

    this._updateCamera(0);
  };

  _bind() {
    if (this._listeners) return;
    this._listeners = new AbortController();
    const { signal } = this._listeners;

    window.addEventListener('pointermove', this._onPointerMove, { passive: true, signal });
    window.addEventListener('blur', this._resetPointer, { signal });
    window.addEventListener('resize', this.handleResize, { signal });
    document.addEventListener('visibilitychange', this._onVisibilityChange, { signal });

    const canvas = this.renderer.domElement;
    canvas.addEventListener('pointerdown', this._onPointerDown, { passive: true, signal });
    canvas.addEventListener('dblclick', this._onDblClick, { signal });
    window.addEventListener('pointerup', this._onPointerUp, { passive: true, signal });
    window.addEventListener('pointercancel', this._onPointerUp, { passive: true, signal });
    canvas.addEventListener('wheel', this._onWheel, { passive: false, signal });
    canvas.addEventListener('touchstart', this._onTouchStart, { passive: false, signal });
    canvas.addEventListener('touchmove', this._onTouchMove, { passive: false, signal });
    canvas.addEventListener('touchend', this._onTouchEnd, { passive: true, signal });
    canvas.addEventListener('touchcancel', this._onTouchEnd, { passive: true, signal });
    window.addEventListener('keydown', this._onKeyDown, { signal });
    window.addEventListener('keyup', this._onKeyUp, { signal });
    canvas.addEventListener('webglcontextlost', this._onContextLost, { signal });
    canvas.addEventListener('webglcontextrestored', this._onContextRestored, { signal });

    this.exitButton = this.heroShell && this.heroShell.querySelector('[data-hero-exit]');
    if (this.exitButton) this.exitButton.addEventListener('click', this.exitZoom, { signal });

    this.soundButton = this.heroShell && this.heroShell.querySelector('[data-sound-toggle]');
    if (this.soundButton) {
      const syncSoundBtn = (muted) => {
        this.soundButton.setAttribute('aria-pressed', String(!muted));
        this.soundButton.classList.toggle('is-muted', muted);
        const key = muted ? 'home.soundOffAria' : 'home.soundOnAria';
        this.soundButton.dataset.i18nAttr = `aria-label:${key}`;
        this.soundButton.setAttribute('aria-label', t(key));
      };
      this.sound.onChange = syncSoundBtn;
      this.soundButton.addEventListener('click', () => this.sound.toggle(), { signal });
    }

    this.bookNav = this.heroShell && this.heroShell.querySelector('[data-book-nav]');
    const bookPrev = this.bookNav && this.bookNav.querySelector('[data-book-prev]');
    const bookNext = this.bookNav && this.bookNav.querySelector('[data-book-next]');
    const bookCount = this.bookNav && this.bookNav.querySelector('[data-book-count]');
    const bookClear = this.bookNav && this.bookNav.querySelector('[data-book-clear]');

    if (bookPrev) {
      bookPrev.addEventListener('click', () => this.workstation.notebookApi.prevPage(), { signal });
    }
    if (bookNext) {
      bookNext.addEventListener('click', () => this.workstation.notebookApi.nextPage(), { signal });
    }
    if (bookClear) {
      bookClear.addEventListener('click', () => this.workstation.notebookApi.clearSketch(), { signal });
    }
    if (this.workstation.notebookApi) {
      this.workstation.notebookApi.onStateChange = ({
        currentPage,
        pageCount,
        canPrev,
        canNext,
        isSketchPage,
        hasStrokes,
      }) => {
        if (bookCount) bookCount.textContent = `${currentPage + 1} / ${pageCount}`;
        if (bookPrev) bookPrev.disabled = !canPrev;
        if (bookNext) bookNext.disabled = !canNext;
        if (bookClear) bookClear.hidden = !(isSketchPage && hasStrokes);
      };
    }

    this.coarsePointer.addEventListener('change', this._syncZoomAllowed, { signal });
  }

  _syncZoomAllowed = () => {
    // A close-up needs a hover to aim it and room to read: touch pointers and
    // phone-width viewports keep the wide shot, so a two-finger pinch stays a
    // page zoom instead of being swallowed by the scene. A tall desktop window
    // is still a desktop window and keeps the close-up.
    const allowed = !this.narrow && !this.coarsePointer.matches;
    if (allowed === this.zoomAllowed) return;
    this.zoomAllowed = allowed;
    if (!allowed) {
      this.hoverPart = null;
      this.exitZoom();
    }
  };

  _onVisibilityChange = () => {
    if (document.hidden) {
      this._pause();
    } else if (this.isVisible) {
      this._resume();
    }
  };

  _onContextLost = (event) => {
    event.preventDefault();
    this._pause();
  };

  _onContextRestored = () => {
    this.handleResize();
    this._resume();
  };

  _resume() {
    if (this.running || this.disposed) return;
    this.running = true;
    this.clock.getDelta();
    this._raf = requestAnimationFrame(this._tick);
  }

  _pause() {
    this.running = false;
    if (this._raf) cancelAnimationFrame(this._raf);
    this._raf = 0;
  }

  start() {
    if (this.disposed) return;
    this._bind();
    this._observe();
    this.isVisible = true;
    this._resume();
    if (!this.sound.isMuted()) {
      const warm = () => {
        if (!this.disposed) this.sound.preload();
      };
      if (typeof window.requestIdleCallback === 'function') {
        window.requestIdleCallback(warm, { timeout: 1200 });
      } else {
        window.setTimeout(warm, 400);
      }
    }
  }

  stop() {
    this._pause();
  }

  _observe() {
    if (!this._observer && 'IntersectionObserver' in window) {
      this._observer = new IntersectionObserver((entries) => {
        const entry = entries[0];
        if (!entry) return;
        this.isVisible = entry.isIntersecting;
        if (this.isVisible && !document.hidden) {
          this._resume();
        } else {
          this._pause();
          // Coming back to a hero still stuck up close, without its copy, would
          // read as a broken page.
          if (!this.isVisible) this.exitZoom();
        }
      }, { threshold: 0, rootMargin: '80px' });
      this._observer.observe(this.container);
    }

    if (!this._resizeObserver && 'ResizeObserver' in window) {
      this._resizeObserver = new ResizeObserver(() => this.handleResize());
      this._resizeObserver.observe(this.container);
    }
  }

  dispose() {
    if (this.disposed) return;
    this.disposed = true;
    this._pause();

    if (this._resizeRaf) cancelAnimationFrame(this._resizeRaf);
    this._resizeRaf = 0;
    if (this._observer) this._observer.disconnect();
    if (this._resizeObserver) this._resizeObserver.disconnect();
    if (this._listeners) this._listeners.abort();
    this._listeners = null;

    this.promptParticles.dispose();
    this.steamParticles.dispose();
    if (this.workstation.notebookApi) this.workstation.notebookApi.dispose();
    this.sound.dispose();

    const geometries = new Set();
    const materials = new Set();
    const textures = new Set();

    this.scene.traverse((object) => {
      if (object.geometry) geometries.add(object.geometry);
      if (!object.material) return;
      const list = Array.isArray(object.material) ? object.material : [object.material];
      for (const material of list) {
        materials.add(material);
        for (const key of ['map', 'normalMap', 'roughnessMap', 'metalnessMap', 'emissiveMap']) {
          if (material[key]) textures.add(material[key]);
        }
      }
    });

    for (const geometry of geometries) geometry.dispose();
    for (const material of materials) material.dispose();
    for (const texture of textures) texture.dispose();

    if (this.heroShell) {
      this.heroShell.classList.remove('is-zoomed', 'is-zoomed-notebook');
    }
    if (this.bookNav) this.bookNav.hidden = true;

    this.composer.dispose();
    this.renderer.dispose();
    this.renderer.domElement.remove();

    this.scene.clear();
    this.onTimeChange = null;
    this.onPhaseRequest = null;
  }
}
