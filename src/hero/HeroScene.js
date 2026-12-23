import { createArchipelago } from './archipelago.js';
import { createPrint } from './print.js';
import * as THREE from 'three';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js';

import { initRenderer, initCamera, initSceneEnvironment, detectRenderQuality } from './renderer.js';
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
  hitTestTerminal,
} from './workstation.js';
import { createPromptParticles, createSteamParticles } from './particles.js';
import { createHeroSound } from './sound.js';
import { getLanguage, t } from '../ui/i18n.js';
import { TRANSLATED_PAGES } from '../ui/translatedPages.js';
import { navigateWithDither } from '../ui/pageTransition.js';

// Momentary reveals in wide view (mobile / reduced motion) close themselves
// again if the visitor does not interact further.
const MOMENT_HOLD = 5;
const NOTEBOOK_HOLD = 9;

// Inspectable close-up targets: single click zooms smoothly in; clicking
// outside, pressing Esc, using the Step back pill, or scrolling steps back out.
const ZOOM_TARGETS = {
  laptop: { distance: 1.02, fov: 32, lookBias: 1 },
  notebook: { distance: 1.24, fov: 35, lookBias: 1 },
  moon: { distance: 0, fov: 18, lookBias: 0.92 },
};

// Shell `cd` targets on the 3D laptop terminal -> project case studies & writing.
const SHELL_ROUTES = {
  'dither-studio': '/work/dither-studio/',
  dither: '/work/dither-studio/',
  ditherstudio: '/work/dither-studio/',
  hilt: '/work/hilt/',
  hiltapp: '/work/hilt/',
  cortex: '/work/cortex/',
  'obsidian-cortex': '/work/cortex/',
  w3plan: '/work/w3plan/',
  w3: '/work/w3plan/',
  papersplease: '/work/papersplease/',
  'papers-please': '/work/papersplease/',
  papers: '/work/papersplease/',
  writing: '/writing/',
  writings: '/writing/',
  essays: '/writing/',
  'dithering-the-hero': '/writing/dithering-the-hero/',
  'plain-files': '/writing/plain-files/',
  'school-planner-distribution': '/writing/school-planner-distribution/',
  'little-pierre': '/writing/little-pierre/',
  pierre: '/writing/little-pierre/',
  cv: '/cv/',
  colophon: '/colophon/',
};

const CANONICAL_TARGETS = [
  'dither-studio',
  'hilt',
  'cortex',
  'w3plan',
  'papersplease',
  'writing',
  'dithering-the-hero',
  'plain-files',
  'school-planner-distribution',
  'little-pierre',
  'cv',
  'colophon',
];

const LOCALIZED_PAGE_PATHS = new Set(['/writing/', '/cv/']);

function resolveLocalizedPath(englishPath) {
  const lang = getLanguage();
  if (
    lang &&
    lang !== 'en' &&
    (TRANSLATED_PAGES[lang]?.[englishPath] || LOCALIZED_PAGE_PATHS.has(englishPath))
  ) {
    return `/${lang}${englishPath}`;
  }
  return englishPath;
}

export class HeroScene {
  constructor(container, { initialTime = 0, context } = {}) {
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
    this.storyZoom = 0;
    this.route = 0;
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
    this._navTimer = 0;
    this.isVisible = true;
    this.disposed = false;
    this.width = 0;
    this.height = 0;
    this._lastUiCall = 0;
    this._lastHoverCheck = 0;
    this._lastPhase = '';

    this.baseFov = 38;
    // Restrict desk controls to precise pointers. The moon is a single tap.
    this.coarsePointer = window.matchMedia('(pointer: coarse)');
    this.narrow = window.innerWidth < 760;
    this.zoomAllowed = !this.coarsePointer.matches && !this.narrow;
    this.zoom = { part: null, amount: 0, desired: 0 };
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

    this.sound = createHeroSound();

    this.lastFrame = 0;
    this._listeners = null;

    this._init(context);
  }

  _init(context) {
    const { width, height } = this._measure();
    this.width = width;
    this.height = height;

    this.heroShell = this.container.closest('.hero');
    this.renderer = initRenderer(this.container, context);
    this.quality = detectRenderQuality(this.renderer);
    this._dprScale = 1;
    this._frameCarry = 0;
    this._perfTotal = 0;
    this._perfCount = 0;
    this._perfEvaluated = false;

    this.scene = new THREE.Scene();
    this.camera = initCamera(width / height);
    initSceneEnvironment(this.scene);

    const sun = new THREE.DirectionalLight('#ffffff', 2.4);
    sun.position.set(-6, 9, 4);
    this.renderer.shadowMap.enabled=true;
    this.renderer.shadowMap.type=THREE.PCFShadowMap;
    sun.castShadow=true;
    Object.assign(sun.shadow.camera,{left:-12,right:12,bottom:-12,top:12,near:.1,far:36});
    sun.shadow.camera.updateProjectionMatrix();
    const shadowSize = this.quality.tier === 'low' ? 512 : 1024;
    sun.shadow.mapSize.set(shadowSize, shadowSize);
    sun.shadow.normalBias=.018;
    sun.shadow.bias=-.0002;
    const ambient = new THREE.AmbientLight('#ffffff', 1);
    const hemi = new THREE.HemisphereLight('#ffffff', '#445544', 0.6);
    const screen = new THREE.PointLight('#ffffff', 0, 8, 2);
    const core = new THREE.PointLight('#ffffff', 0, 8, 2);
    const notebookRead = new THREE.PointLight('#ffd7a8', 0, 2.6, 2);
    // Cool reflected light from the water on the camera side of the desk.
    const bounce = new THREE.DirectionalLight('#b8d7ff', 0);
    bounce.position.set(4, 2, 6);
    this.scene.add(sun, sun.target, ambient, hemi, screen, core, notebookRead, bounce);
    this.lights = { sun, ambient, hemi, screen, core, notebookRead, bounce };

    const dpr = this.renderer.getPixelRatio();

    this.skyDome = createSkyDome();
    this.scene.add(this.skyDome.mesh);

    this.starfield = createStarfield({ pixelRatio: dpr });
    this.scene.add(this.starfield.group);

    this.celestial = createCelestialSystem();
    this.scene.add(this.celestial.group);

    this.ripple = createRipplePlane({ segments: this.quality.rippleSegments });
    this.scene.add(this.ripple.mesh);
    this.voyage = createArchipelago(this.scene, this.ripple.uniforms,this.renderer);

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
    this.print = createPrint(this.scene,this.workstation.group);

    this.workstation.terminal.texture.anisotropy = maxAnisotropy;

    this.contactShadow = createContactShadow();
    this.scene.add(this.contactShadow.mesh);

    this.promptParticles = createPromptParticles({
      start: this.workstation.localPoints.keyboard,
      end: this.workstation.localPoints.core,
      count: 18,
      pixelRatio: dpr,
    });
    this.workstation.group.add(this.promptParticles.points);

    this.steamParticles = createSteamParticles({
      origin: this.workstation.localPoints.steam,
      count: this.quality.steamCount,
      pixelRatio: dpr,
    });
    this.workstation.group.add(this.steamParticles.points);

    this.composer = new EffectComposer(this.renderer);
    // Targets are sized in physical texels by _sizeScene.
    this.composer.setPixelRatio(1);

    this.renderPass = new RenderPass(this.scene, this.camera);
    this.outputPass = new OutputPass();
    this.ditherPass = createDitherPass();

    this.composer.addPass(this.renderPass);
    this.composer.addPass(this.outputPass);
    this.composer.addPass(this.ditherPass);

    // Apply initial camera & dither resolution synchronously before frame 1.
    this._applyResize();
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

    const zoom = this.zoom.amount;
    // The pointer sway belongs strictly to the wide shot; up close it settles to zero.
    const sway = Math.max(0, 1 - zoom * 1.25);

    this._camPos.set(
      this.cameraBase.x + this.pointerCurrent.x * this.parallaxStrength * sway,
      this.cameraBase.y - this.pointerCurrent.y * this.parallaxStrength * 0.5 * sway + introOffset * 0.12,
      this.cameraBase.z + introOffset * 0.45,
    );
    this._camLook.copy(this.cameraLook);
    // Leave room below the navigation for the moon at its highest point.
    // Widen and tilt up together so the desk stays clear of the mobile copy.
    const night = THREE.MathUtils.smoothstep(this.atmosphere.night, .55, .96);
    this._camLook.y += night * (this.compact ? .44 : .34);
    let fov = THREE.MathUtils.lerp(this.baseFov, this.nightFov, night);

    if (zoom > 0.0005 && this.zoom.part) {
      const z = zoom * zoom * (3 - 2 * zoom);
      const target = ZOOM_TARGETS[this.zoom.part];
      const focus = this._zoomFocus;
      if (this.zoom.part === 'laptop') this.workstation.screenAnchor.getWorldPosition(focus);
      else if (this.zoom.part === 'notebook') this.workstation.notebookPage.getWorldPosition(focus);
      else if (this.zoom.part === 'moon') {
        this.celestial.moonMesh.getWorldPosition(focus);
        focus.y += this.celestial.moonMesh.scale.x * .09;
      }

      if (this.zoom.part === 'notebook') {
        // Elevated reading angle above the open two-page sketchbook spread,
        // with a gentle vertical arc so the dolly clears the desk edge cleanly.
        this.workstation.notebook.getWorldQuaternion(this._bookQuat);
        this._bookOffset.set(0.10, 1.04, 0.68).applyQuaternion(this._bookQuat);
        this._camTarget.copy(focus).add(this._bookOffset);
        this._camPos.lerp(this._camTarget, z);
        this._camPos.y += Math.sin(z * Math.PI) * 0.16;
      } else if (target && target.distance > 0) {
        this._camDir.copy(focus).sub(this._camPos).normalize();
        if (this.zoom.part === 'laptop') {
          this.workstation.screenMesh.getWorldQuaternion(this._bookQuat);
          this._laptopDir.set(0, -0.18, -1).normalize().applyQuaternion(this._bookQuat);
          this._camDir.lerp(this._laptopDir, 0.36).normalize();
        }
        this._camTarget.copy(focus).addScaledVector(this._camDir, -target.distance);
        this._camPos.lerp(this._camTarget, z);
      }
      if (target) {
        this._camLook.lerp(focus, target.lookBias * z);
        fov = THREE.MathUtils.lerp(fov, target.fov, z);
      }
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

    if (deltaTime > 0 && !this.reducedMotion) {
      const speed = zoom.desired > zoom.amount ? 5.6 : 4.8;
      zoom.amount += (zoom.desired - zoom.amount) * (1 - Math.exp(-speed * deltaTime));
      if (Math.abs(zoom.desired - zoom.amount) < 0.0015) zoom.amount = zoom.desired;
    } else {
      zoom.amount = zoom.desired;
    }

    if (zoom.amount < 0.002 && zoom.desired === 0) {
      const part = zoom.part;
      zoom.amount = 0;
      zoom.part = null;
      this._syncZoomUi(false);
      this._onZoomEnd(part);
      return;
    }

    this._syncZoomUi(zoom.amount > 0.02);

    if (zoom.part === 'moon' && this.celestial.moonVisibility < 0.05) {
      zoom.desired = 0;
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

  _enterZoom(part) {
    if (!ZOOM_TARGETS[part] || (part !== 'moon' && (!this.zoomAllowed || this.reducedMotion))) return;
    const zoom = this.zoom;
    if (zoom.part && zoom.part !== part) {
      this._onZoomEnd(zoom.part);
      zoom.amount = 0;
    }
    if (zoom.part !== part) {
      zoom.part = part;
      this._onZoomStart(part);
    }
    zoom.desired = 1;
    this.workstation.interact.hoverPart = null;
  }

  _onZoomStart(part) {
    if (part === 'laptop') {
      // Show the live interactive terminal prompt right away so visitors can
      // type commands (`ls`, `cd hilt`, `help`) or use the Windows controls immediately.
      this.signatureUntil = 0;
      const interact = this.workstation.interact;
      const term = this.workstation.terminal;
      interact.signature = false;
      term.signature = false;
      term.isZoomed = true;
      if (term.windowState === 'off' || term.windowState === 'minimized') {
        term.windowState = term.lastOpenState || 'maximized';
      }
      term.shellActive = true;
      term.dirty = true;
    } else if (part === 'notebook') {
      this.notebookUntil = 0;
      this.workstation.interact.notebookOpen = true;
    }
  }

  _onZoomEnd(part) {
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
    if (part === 'laptop') {
      this.workstation.terminal.isZoomed = false;
      this.workstation.terminal.shellActive = false;
      this.workstation.terminal.inputBuffer = '';
      this.workstation.terminal.dirty = true;
      if (this.workstation.terminal.hoverControl) {
        this.workstation.terminal.hoverControl = null;
        this.workstation.terminal.dirty = true;
      }
      if (this.workstation.interact.signature) {
        this.signatureUntil = this.elapsed + MOMENT_HOLD;
      }
    }
    if (part === 'notebook' && this.workstation.interact.notebookOpen) {
      this.notebookUntil = this.elapsed + NOTEBOOK_HOLD;
    }
  }

  exitZoom = () => {
    this._releaseCanvasCapture();
    if (this._sketchDrag) {
      this._sketchDrag = null;
      this.workstation.notebookApi?.endSketchStroke();
    }
    if (this._bookDrag) {
      if (this._bookDrag.active) this.workstation.notebookApi?.endDrag(0);
      this._bookDrag = null;
    }
    this.sound.stopPenStroke();
    if (this.renderer?.domElement) this.renderer.domElement.style.cursor = '';
    if (this.zoom.part) this.zoom.desired = 0;
  };

  _captureCanvasPointer(pointerId) {
    this._capturedPointerId = pointerId;
    try {
      this.renderer.domElement.setPointerCapture(pointerId);
    } catch {
      /* ignore synthetic or unsupported capture */
    }
  }

  _releaseCanvasCapture(pointerId = this._capturedPointerId) {
    if (pointerId === undefined || pointerId === null) return;
    if (pointerId === this._capturedPointerId) this._capturedPointerId = null;
    try {
      if (this.renderer.domElement.hasPointerCapture(pointerId)) {
        this.renderer.domElement.releasePointerCapture(pointerId);
      }
    } catch {
      /* ignore */
    }
  }

  _pickMoon() {
    if (this.celestial.moonVisibility <= 0.3) return false;
    this._raycaster.setFromCamera(this._ndc, this.camera);
    const hits = this._raycaster.intersectObject(this.celestial.moonMesh, false);
    if (!hits.length || !hits[0].uv) return false;
    // Only match the visible lunar disc & inner halo, not the transparent quad corners.
    const du = hits[0].uv.x - 0.5;
    const dv = hits[0].uv.y - 0.5;
    return Math.hypot(du, dv) <= 0.24;
  }

  // Never hijack normal page scrolling to enter zoom. When already zoomed into
  // a prop, scrolling cleanly steps back out (up = exit in place without
  // overscroll; down = exit and allow normal scrolling down the page).
  _onWheel = (event) => {
    if (!this.zoom.part || this.zoom.desired <= 0) return;
    if (event.ctrlKey || event.metaKey) return;
    if (event.deltaY < 0) {
      event.preventDefault();
    }
    this.exitZoom();
  };

  _handleShellCommand(raw) {
    const trimmed = raw.trim();
    if (!trimmed) return '';
    const parts = trimmed.split(/\s+/);
    const head = parts[0].toLowerCase();
    const argRaw = parts.slice(1).join(' ').trim();
    const interact = this.workstation.interact;

    if (head === 'help') {
      return 'ls  cd <project>  pwd  whoami  book  pierre  clear\ndawn  day  dusk  night  thijn  (tab: cd)';
    }
    if (head === 'ls') {
      return 'dither-studio  hilt  cortex  w3plan  papersplease  writing';
    }
    if (head === 'pwd') {
      return '~/projects';
    }
    if (head === 'whoami') {
      return 'thijn kohne · nl · local-first tools';
    }
    if (head === 'clear') {
      this.workstation.terminal.shellActive = this.zoom.part === 'laptop';
      this.workstation.terminal.outputLine = '';
      return '';
    }
    if (head === 'cd') {
      if (!argRaw || argRaw === '~' || argRaw === '.' || argRaw === '..' || argRaw === 'projects') {
        return '~/projects  (try: cd hilt, cd dither-studio, cd writing)';
      }
      const normalized = argRaw
        .toLowerCase()
        .replace(/^~\/projects\//, '')
        .replace(/^\.\//, '')
        .replace(/^\/?(?:work|writing)\//, '')
        .replace(/^\/+|\/+$/g, '');

      let route = SHELL_ROUTES[normalized];
      if (!route && normalized.length >= 2) {
        const matches = CANONICAL_TARGETS.filter((name) => name.startsWith(normalized));
        if (matches.length === 1) route = SHELL_ROUTES[matches[0]];
      }

      if (route) {
        const destination = resolveLocalizedPath(route);
        if (this._navTimer) clearTimeout(this._navTimer);
        this._navTimer = window.setTimeout(() => {
          this._navTimer = 0;
          if (this.disposed) return;
          // Project the 3D laptop screen position so the dither wave radiates right from it.
          const rect = this.renderer.domElement.getBoundingClientRect();
          this.workstation.screenAnchor.getWorldPosition(this._hitPoint).project(this.camera);
          const originX = rect.left + (this._hitPoint.x * 0.5 + 0.5) * rect.width;
          const originY = rect.top + (-this._hitPoint.y * 0.5 + 0.5) * rect.height;
          navigateWithDither(destination, { originX, originY });
        }, this.reducedMotion ? 0 : 240);
        return `opening ${destination} ...`;
      }
      return `cd: not found '${argRaw.slice(0, 16)}' · try 'ls'`;
    }
    if (head === 'thijn' || head === 'matrix') {
      interact.signature = true;
      interact.signaturePulse = 1;
      this.workstation.terminal.signature = true;
      this.workstation.terminal.lastDraw = -10;
      this.signatureUntil = this.zoom.part === 'laptop' ? 0 : this.elapsed + MOMENT_HOLD;
      return '';
    }
    if (head === 'pierre' || (head === 'little' && argRaw.toLowerCase() === 'pierre')) {
      interact.mascotPulse = 1;
      this.sound.playOrbChime(Math.floor(Math.random() * 4));
      return 'Little Pierre · desk plushie & dither companion';
    }
    if (head === 'book' || head === 'flip') {
      interact.notebookOpen = true;
      this.notebookUntil = this.elapsed + NOTEBOOK_HOLD;
      this.workstation.notebookApi.nextPage({ wrap: true });
      return 'notebook turned';
    }
    const phaseMap = { dawn: 'dawn', day: 'day', daylight: 'day', dusk: 'dusk', night: 'night', midnight: 'night' };
    if (phaseMap[head]) {
      const target = phaseMap[head];
      if (this.onPhaseRequest) this.onPhaseRequest(target);
      return `light -> ${target}`;
    }
    return `sh: ${head.slice(0, 14)} · try 'help'`;
  }

  _tryTabAutocomplete() {
    const term = this.workstation.terminal;
    const match = term.inputBuffer.match(/^cd\s+(\S*)$/i);
    if (!match) return false;
    const prefix = match[1].toLowerCase();
    const candidates = CANONICAL_TARGETS.filter((name) => name.startsWith(prefix));
    if (candidates.length === 1) {
      term.inputBuffer = `cd ${candidates[0]}`;
      term.dirty = true;
      return true;
    }
    if (candidates.length > 1) {
      term.outputLine = candidates.slice(0, 6).join('  ');
      term.dirty = true;
      return true;
    }
    return false;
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
      event.target?.isContentEditable ||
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

    const laptopActive = this.zoom.part === 'laptop';
    const wideAtTop = !this.zoom.part && window.scrollY < 160;
    const shellOpen = Boolean(this.workstation.terminal.shellActive || this.workstation.terminal.inputBuffer);

    if (laptopActive && event.key === 'Tab' && this._tryTabAutocomplete()) {
      event.preventDefault();
      this.sound.playKeyClick(1, false);
      return;
    }

    if (this.workstation.keyboard && (laptopActive || wideAtTop)) {
      this.workstation.keyboard.handleKeyDown(event, {
        captureSpace: laptopActive || shellOpen,
        captureControlKeys: laptopActive || shellOpen,
        preventPrintable: laptopActive,
      });
    }
  };

  _onKeyUp = (event) => {
    if (this.workstation.keyboard) {
      this.workstation.keyboard.handleKeyUp(event);
    }
  };

  _tick = (now) => {
    if (!this.running) return;
    this._raf = requestAnimationFrame(this._tick);

    const rawDelta = Math.max(0, (now - this.lastFrame) / 1000);
    this.lastFrame = now;

    // Input gets the next available frame, even on a capped device. Only
    // ambient motion (sails, waves etc.) should wait for the idle cadence.
    const travelling = this.updateVoyage?.(rawDelta);
    const minInterval = this.quality?.minFrameInterval || 0;
    this._frameCarry += rawDelta;
    if (!travelling && this._frameCarry < minInterval * .92) return;
    const stepRaw = this._frameCarry;
    this._frameCarry = 0;

    // Measure real frame time, excluding deliberate gaps in capped frames.
    if (!this._perfEvaluated && !this.reducedMotion && rawDelta > .001 && rawDelta < .25) {
      this._perfTotal += rawDelta;
      this._perfCount += 1;
      if (this._perfCount >= 36) {
        const avgMs = (this._perfTotal / this._perfCount) * 1000;
        this._perfEvaluated = true;
        if (avgMs > 28) {
          this._dprScale = Math.max(0.72, this._dprScale * 0.78);
          this.quality.minFrameInterval = Math.max(this.quality.minFrameInterval || 0, 1 / 30);
          this._lastDpr = 0;
          this._applyResize();
        }
      }
    }

    const deltaTime = Math.min(stepRaw, 0.05);
    const timeDelta = Math.min(stepRaw, 0.25);
    this.elapsed += deltaTime;

    this.updateSmoothTime(timeDelta);
    const timeOfDay = this.currentTimeOfDay;
    const atm = sampleAtmosphere(timeOfDay, this.atmosphere);
    this._applyAtmosphere(atm);

    this._updateSmoothPointer(deltaTime);
    this._updateZoom(deltaTime);

    const motionTime = this.reducedMotion ? 0 : this.elapsed;
    const motionDt = this.reducedMotion ? 0 : deltaTime;

    const closeRead =
      this.zoom.part === 'notebook' || this.zoom.part === 'laptop' ? this.zoom.amount : 0;
    const deskMotion = Math.max(0, 1 - closeRead * 1.25);

    this.workstation.group.visible = this.storyZoom < .82;
    // Update workstation transforms FIRST so the camera locks to the exact current-frame
    // screen/notebook anchor with zero 1-frame lag or sway jitter when zoomed in.
    if (this.workstation.group.visible) {
      updateWorkstation(
        this.workstation,
        motionTime,
        motionDt,
        atm.night,
        atm,
        this.reducedMotion ? null : this.pointerCurrent,
        this.celestial.celestialDir.x,
        deskMotion,
      );
      this._closeMomentaryReveals();
      this.workstation.group.updateMatrixWorld(true);
    }

    this._updateCamera(deltaTime);
    this.voyage(this.camera, motionTime, this.storyZoom, this.route, atm.night);
    this.scene.fog.density = THREE.MathUtils.lerp(.025 + .033 * atm.night, .008, this.storyZoom);
    this.ripple.uniforms.uVoyage.value = THREE.MathUtils.smoothstep(this.storyZoom,.4025,.97);
    this.contactShadow.mesh.visible = this.workstation.group.visible;
    this.print.update(this.camera,this.storyZoom);

    updateCelestialSystem(
      this.celestial,
      this.camera,
      this.cameraBase,
      this.cameraLook,
      timeOfDay,
      motionTime,
      this.compact,
      this.zoom.part === 'moon' ? this.zoom.amount : 0,
    );
    updateSkyDome(this.skyDome, atm, this.celestial, motionTime);
    updateStarfield(this.starfield, atm, motionTime, atm.night, this.reducedMotion);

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
    const {sun}=this.lights;
    sun.position.x-=8; sun.position.z-=18;
    sun.target.position.x-=8; sun.target.position.z-=18;
    this.renderer.shadowMap.autoUpdate=this.storyZoom>.16;
    if (this.workstation.terminal.windowState === 'off') {
      this.lights.screen.intensity = 0;
    } else if (this.workstation.terminal.windowState === 'minimized') {
      this.lights.screen.intensity *= 0.45;
    }

    updateRipple(this.ripple, atm, this.screenWorld, this.coreWorld, this.celestial);
    this.ripple.uniforms.uTime.value = motionTime;

    if (this.workstation.group.visible) {
      const ringBoost = (this.workstation.anim.ringBoostCurrent - 1) / 7;
      this.promptParticles.update(motionTime, atm, motionDt, {
        orbYOffset: this.workstation.orbYOffset,
        boost: ringBoost,
      });
      this.steamParticles.setIntensity(1 + (this.workstation.interact.steamClicks ?? 0) * 0.7);
      const mouthScale = 0.72 + 0.28 * (1 - (this.workstation.cupEspresso ?? 0));
      this.steamParticles.update(motionTime, atm, motionDt, { mouthScale });

      updateContactShadow(this.contactShadow, atm, this.celestial, this.workstation);
    }

    // Switch grids under the turning postcard. Keep them fixed through
    // every crossing so the Bayer pattern never crawls during a zoom.
    if (this.atSea !== (this.storyZoom >= .4025)) this._sizeScene();
    const ink = this.ditherPass.uniforms;
    ink.uPixelSize.value = this.atSea ? this.seaPixel : THREE.MathUtils.lerp(this.narrow ? 1.75 : 1.55, 1, closeRead);
    ink.uLevels.value = (this.atSea ? 10 : 14 + closeRead * 14) + atm.night * 6;
    ink.uStrength.value = this.atSea ? .94 : .8 - closeRead * .54;
    ink.uEdgePreserve.value = this.atSea ? 0 : .72 + closeRead * .24;
    this.composer.render(deltaTime);
    if (this.onFirstFrame) {
      this.onFirstFrame();
      this.onFirstFrame = null;
    }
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

  // The orb, the cup, the laptop and the notebook answer clicks; everything
  // else is water (or the moon at night).
  _pickInteractive() {
    this._raycaster.setFromCamera(this._ndc, this.camera);
    const hits = this._raycaster.intersectObject(this.workstation.group, true);
    for (const hit of hits) {
      // Decorative points, glow sprites, and overlays are not clickable props.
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
      if (hit.object.userData?.laptopPart === 'display' && hit.uv) {
        const control = hitTestTerminal(this.workstation.terminal, hit.uv.x, hit.uv.y);
        return { kind: 'display', control, uv: hit.uv };
      }
      if (hit.object.userData?.laptopPart === 'screen') {
        return { kind: 'screen' };
      }
    }
    return hits.length > 0 ? { kind: 'body' } : null;
  }

  _handleTerminalControl(control) {
    const term = this.workstation.terminal;
    const interact = this.workstation.interact;

    // Minimize (—): switch to calm minimalist Zen Clock standby AND smoothly step back out of zoom.
    if (control === 'min') {
      if (term.windowState === 'maximized' || term.windowState === 'windowed') {
        term.lastOpenState = term.windowState;
      }
      interact.signature = false;
      term.signature = false;
      term.windowState = 'minimized';
      term.hoverControl = null;
      term.dirty = true;
      this.sound.playKeyClick(0, false);
      this.exitZoom();
      return true;
    }

    // Maximize / Window (❐ / □): toggle between full-screen terminal and floating inset window.
    if (control === 'max') {
      const next = term.windowState === 'windowed' ? 'maximized' : 'windowed';
      term.windowState = next;
      term.lastOpenState = next;
      term.dirty = true;
      this.sound.playKeyClick(0, false);
      return true;
    }

    // Close (×): power the laptop screen completely OFF (no fake desktop screen).
    if (control === 'close') {
      term.windowState = 'off';
      term.hoverControl = null;
      interact.signature = false;
      term.signature = false;
      term.inputBuffer = '';
      term.outputLine = '';
      term.dirty = true;
      this.signatureUntil = 0;
      this.sound.playKeyClick(2, false);
      return true;
    }

    // Clicking the powered-off or minimized screen wakes/restores the terminal cleanly.
    if (control === 'power-on' || control === 'restore') {
      term.windowState = term.lastOpenState || 'maximized';
      term.hoverControl = null;
      term.shellActive = true;
      term.dirty = true;
      this.sound.playKeyClick(1, false);
      return true;
    }

    // Clicking outside the floating windowed frame maximizes it back.
    if (control === 'void') {
      term.windowState = 'maximized';
      term.lastOpenState = 'maximized';
      term.dirty = true;
      this.sound.playKeyClick(0, false);
      return true;
    }

    if (control === 'body') {
      interact.signature = !interact.signature;
      interact.signaturePulse = 1;
      term.signature = interact.signature;
      term.lastDraw = -10;
      term.dirty = true;
      this.signatureUntil = 0;
      return true;
    }

    return false;
  }

  _onPointerMove = (event) => {
    if (this.storyZoom > .33 || !this.isVisible) return;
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
    const checkGap = sketchMode ? 24 : zoomedNotebook || zoomedLaptop ? 55 : 90;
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
        const nextControl =
          laptopHit?.kind === 'display' &&
          ['min', 'max', 'close', 'power-on', 'restore'].includes(laptopHit.control)
            ? laptopHit.control
            : null;
        if (this.workstation.terminal.hoverControl !== nextControl) {
          this.workstation.terminal.hoverControl = nextControl;
          this.workstation.terminal.dirty = true;
        }
        canvas.style.cursor =
          laptopHit?.kind === 'key' ||
          laptopHit?.kind === 'display' ||
          laptopHit?.kind === 'screen'
            ? 'pointer'
            : 'zoom-out';
      } else if (this.zoom.part) {
        this.workstation.notebookApi.setPenCursor(null, false);
        this.workstation.notebookApi.setHoverSide(null);
        this.workstation.interact.hoverPart = null;
        canvas.style.cursor = 'zoom-out';
      } else {
        this.workstation.notebookApi.setPenCursor(null, false);
        this.workstation.notebookApi.setHoverSide(null);
        const interactive = this._pickInteractive();
        this.workstation.interact.hoverPart = interactive;

        const canZoom = this.zoomAllowed && !this.reducedMotion;
        if (interactive === 'laptop' || interactive === 'notebook') {
          canvas.style.cursor = canZoom ? 'zoom-in' : 'pointer';
        } else if (interactive) {
          canvas.style.cursor = 'pointer';
        } else if (this._pickMoon()) {
          canvas.style.cursor = 'zoom-in';
        } else {
          canvas.style.cursor = '';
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

  _onPointerDown = (event) => {
    if (event.button !== 0) return;
    if (event.target !== this.renderer.domElement) return;
    const rect = this.renderer.domElement.getBoundingClientRect();
    if (!rect.width || !rect.height) return;

    this._ndc.set(
      ((event.clientX - rect.left) / rect.width) * 2 - 1,
      -((event.clientY - rect.top) / rect.height) * 2 + 1,
    );

    // 1. Zoomed into the notebook: draw on the sketch page, flip pages by click/drag,
    // click the pen to jump to the sketch page, or click outside to step back.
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
          this._captureCanvasPointer(event.pointerId);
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
        this._captureCanvasPointer(event.pointerId);
        return;
      }
      this.exitZoom();
      return;
    }

    // 2. Zoomed into the laptop: click keys to type, use Windows caption controls
    // (minimize, maximize/window, close), desktop shortcuts, taskbar, or click outside to step back.
    if (this.zoom.part === 'laptop' && this.zoom.amount > 0.02) {
      const target = this._pickLaptopTarget();
      if (target?.kind === 'key') {
        this.workstation.keyboard.pressByIndex(target.index);
        return;
      }
      if (target?.kind === 'display') {
        this._handleTerminalControl(target.control);
        return;
      }
      if (target?.kind === 'screen') {
        return;
      }
      this.exitZoom();
      return;
    }

    // 3. Zoomed into the moon (or closing): any click steps cleanly back.
    if (this.zoom.part && this.zoom.amount > 0.02) {
      this.exitZoom();
      return;
    }

    // 4. Wide hero view: inspectable props (laptop, notebook, moon) zoom in on a
    // single click; tactile props (orb, espresso cup / tea mug) respond in place.
    const canZoom = this.zoomAllowed && !this.reducedMotion;
    const part = this._pickInteractive();
    if (part) {
      const interact = this.workstation.interact;

      if (part === 'orb') {
        interact.ringClicks = (interact.ringClicks + 1) % 4;
        interact.orbPulse = 1;
        this.sound.playOrbChime(interact.ringClicks);
        if (!this.reducedMotion) {
          triggerRipple(this.ripple, 0.25, -0.15, this.elapsed, 0.32);
        }
        return;
      }

      if (part === 'mug') {
        interact.steamClicks = (interact.steamClicks + 1) % 4;
        interact.mugPulse = 1;
        this.steamParticles.pulse();
        this.sound.playMugTap();
        return;
      }

      if (part === 'mascot') {
        interact.mascotPulse = 1;
        this.sound.playOrbChime(Math.floor(Math.random() * 4));
        return;
      }

      if (part === 'laptop') {
        if (canZoom) {
          this._enterZoom('laptop');
          return;
        }
        const target = this._pickLaptopTarget();
        if (target?.kind === 'key') {
          this.workstation.keyboard.pressByIndex(target.index);
          return;
        }
        interact.signature = !interact.signature;
        interact.signaturePulse = 1;
        this.workstation.terminal.signature = interact.signature;
        this.workstation.terminal.lastDraw = -10;
        this.signatureUntil = interact.signature ? this.elapsed + MOMENT_HOLD : 0;
        return;
      }

      if (part === 'notebook') {
        const api = this.workstation.notebookApi;
        const picked = this._pickNotebookAction();
        if (canZoom) {
          this._enterZoom('notebook');
          if (picked?.action === 'pen') api.jumpToSketchPage();
          return;
        }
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
        return;
      }
    }

    if (this._pickMoon()) {
      this._enterZoom('moon');
      return;
    }

    // Open water click -> expanding analytical ripple.
    if (this.reducedMotion) return;
    this._raycaster.setFromCamera(this._ndc, this.camera);
    if (this._raycaster.ray.intersectPlane(this._waterPlane, this._hitPoint)) {
      const len = Math.hypot(this._hitPoint.x, this._hitPoint.z);
      if (len <= 22) {
        triggerRipple(this.ripple, this._hitPoint.x, this._hitPoint.z, this.elapsed, 1.0);
      }
    }
  };

  _onPointerUp = (event) => {
    if (this._sketchDrag && event.pointerId === this._sketchDrag.pointerId) {
      this._releaseCanvasCapture(event.pointerId);
      this._sketchDrag = null;
      this.workstation.notebookApi.endSketchStroke();
      this.workstation.notebookApi.setPenCursor(this._lastSketchUv, false);
      this.sound.stopPenStroke();
      return;
    }

    const drag = this._bookDrag;
    if (!drag || event.pointerId !== drag.pointerId) return;
    this._releaseCanvasCapture(event.pointerId);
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
    this._releaseCanvasCapture();
    this.pointerTarget.set(0, 0);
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
  };

  handleResize = () => {
    if (this.disposed || this._resizeRaf) return;
    this._resizeRaf = requestAnimationFrame(() => {
      this._resizeRaf = 0;
      this._applyResize();
    });
  };

  _applyResize() {
    if (this.disposed) return;

    const { width, height } = this._measure();
    const maxDpr = (this.quality?.maxDpr || 1.5) * (this._dprScale || 1);
    const dpr = Math.min(window.devicePixelRatio || 1, maxDpr);
    if (width === this.width && Math.abs(height - this.height) <= 2 && Math.abs(dpr - (this._lastDpr || 0)) < 0.01) {
      return;
    }

    this.width = width;
    this.height = height;
    this._lastDpr = dpr;

    const narrow = width < 760;
    const compact = height >= width;
    this.compact = compact;
    this.narrow = narrow;
    this._syncZoomAllowed();

    this._sizeScene();

    this.camera.aspect = width / height;
    this.baseFov = compact ? 42 : 38;
    this.camera.fov = this.baseFov;
    this.camera.updateProjectionMatrix();

    if (compact) {
      this.cameraBase.set(1.65, 2.56, Math.max(8.35, 4.78 / this.camera.aspect));
      this.cameraLook.set(-.04, -.14, 0);
      // At midnight the moon is about .11 radians above the horizon.
      const pitch = Math.atan2(this.cameraBase.y - (this.cameraLook.y + .44), Math.hypot(1.69, this.cameraBase.z));
      this.nightFov = Math.max(this.baseFov, THREE.MathUtils.radToDeg(2 * Math.atan(Math.tan(pitch + .11) / .74)));
      this.parallaxStrength = 0.1;
    } else {
      // Leave the left two fifths clear for the name on squarer displays.
      const fit = THREE.MathUtils.clamp((1.68 - width / height) / .56, 0, 1);
      this.cameraBase.set(2.12, 2.21, 5.95 + fit * 2.5);
      this.cameraLook.set(-1.32 - fit * .48, 1.02, 0);
      this.nightFov = this.baseFov + 4;
      this.parallaxStrength = 0.26;
    }

    this.promptParticles.setPixelRatio(dpr);
    this.steamParticles.setPixelRatio(dpr);
    setStarfieldPixelRatio(this.starfield, dpr);

    this._updateCamera(0);
  }

  _sizeScene() {
    const { width, height, _lastDpr: dpr } = this;
    this.atSea = this.storyZoom >= .4025;
    this.seaPixel = this.compact ? 2 : THREE.MathUtils.clamp(Math.round(height / 260), 3, 5);
    const scale = this.atSea ? 1 / this.seaPixel : dpr;
    const cols = Math.max(1, Math.round(width * scale));
    const rows = Math.max(1, Math.round(height * scale));
    // A linear lookup at the centre of four texels gives a single clean
    // colour per printed pixel, without losing thin spars and clock hands.
    const samples = this.atSea && cols * rows * 4 <= width * height * dpr * dpr * 1.2 ? 2 : 1;
    this.renderer.setDrawingBufferSize(cols, rows, 1);
    this.renderer.domElement.style.imageRendering = this.atSea ? 'pixelated' : 'auto';
    this.composer.setSize(cols * samples, rows * samples);
    updateDitherUniforms(this.ditherPass, width, height);
  }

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
    window.addEventListener('pointerup', this._onPointerUp, { passive: true, signal });
    window.addEventListener('pointercancel', this._onPointerUp, { passive: true, signal });
    canvas.addEventListener('wheel', this._onWheel, { passive: false, signal });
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
    const allowed = !this.narrow && !this.coarsePointer.matches;
    if (allowed === this.zoomAllowed) return;
    this.zoomAllowed = allowed;
    if (!allowed) {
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
    this.lastFrame = performance.now();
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
          if (!this.isVisible) this.exitZoom();
        }
      }, { threshold: 0, rootMargin: '0px' });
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

    if (this._navTimer) clearTimeout(this._navTimer);
    this._navTimer = 0;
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
      if (object.isInstancedMesh) object.dispose();
      if (!object.material) return;
      const list = Array.isArray(object.material) ? object.material : [object.material];
      for (const material of list) {
        materials.add(material);
        for (const key of ['map', 'normalMap', 'roughnessMap', 'metalnessMap', 'lightMap', 'emissiveMap']) {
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

    this.ditherPass.dispose();
    this.outputPass.dispose();
    this.composer.dispose();
    this.voyage.dispose();
    this.lights.sun.shadow.dispose();
    this.renderer.dispose();
    this.renderer.domElement.remove();

    this.scene.clear();
    this.onTimeChange = null;
    this.onPhaseRequest = null;
  }
}
