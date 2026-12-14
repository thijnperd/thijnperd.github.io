import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { createNotebookPageStore } from './notebookPages.js';

const NW = 0.42;
const ND = 0.58;
const PW = NW - 0.024;
const PD = ND - 0.024;
const SEG_U = 22;
const SEG_V = 8;
const DU = PW / SEG_U;
const SHEET_THICKNESS_OFFSET = 0.0006;

const COLORS = {
  cover: '#37594b',
  endpaper: '#ded4be',
  endpaperTape: '#2c493d',
  spine: '#2a463b',
  pages: '#e7e0cf',
  band: '#1c2a24',
  ribbon: '#a2593b',
  pen: '#d9c9a4',
  penTip: '#242a2b',
  penMetal: '#a7aaa4',
};

const _dummy = new THREE.Object3D();
const _penRestPos = new THREE.Vector3();
const _penWritePos = new THREE.Vector3();
const _penTargetTip = new THREE.Vector3();
const _penTipOffset = new THREE.Vector3();
const _penRestQuat = new THREE.Quaternion();
const _penWriteQuat = new THREE.Quaternion().setFromEuler(new THREE.Euler(0, 2.38, -0.92, 'YXZ'));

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

function createHitProxy(geometry, hitMat) {
  const mesh = new THREE.Mesh(geometry, hitMat);
  mesh.userData.hitProxy = true;
  return mesh;
}

/* Curved two-sided sheet mesh (zero z-fighting, true FrontSide lighting) */

function createSheetMesh(orderBase = 2) {
  const cols = SEG_U + 1;
  const rows = SEG_V + 1;
  const vertCount = cols * rows;

  const rectoGeo = new THREE.BufferGeometry();
  const versoGeo = new THREE.BufferGeometry();

  const rectoPos = new Float32Array(vertCount * 3);
  const versoPos = new Float32Array(vertCount * 3);
  const rectoUv = new Float32Array(vertCount * 2);
  const versoUv = new Float32Array(vertCount * 2);
  const rectoColor = new Float32Array(vertCount * 3).fill(1);
  const versoColor = new Float32Array(vertCount * 3).fill(1);

  for (let j = 0; j < rows; j += 1) {
    const v = j / SEG_V - 0.5;
    for (let i = 0; i < cols; i += 1) {
      const u = i / SEG_U;
      const idx = (j * cols + i) * 2;
      rectoUv[idx] = u;
      rectoUv[idx + 1] = 0.5 - v;
      versoUv[idx] = 1 - u;
      versoUv[idx + 1] = 0.5 - v;
    }
  }

  const rectoIdx = [];
  const versoIdx = [];
  for (let j = 0; j < SEG_V; j += 1) {
    for (let i = 0; i < SEG_U; i += 1) {
      const a = j * cols + i;
      const b = a + 1;
      const c = a + cols + 1;
      const d = a + cols;
      // Counter-clockwise when seen from +Y (right-side up) on recto.
      rectoIdx.push(a, d, b, b, d, c);
      // Reversed winding faces +Y after the sheet flips 180 deg to the left side.
      versoIdx.push(a, b, d, b, c, d);
    }
  }

  rectoGeo.setAttribute('position', new THREE.BufferAttribute(rectoPos, 3).setUsage(THREE.DynamicDrawUsage));
  rectoGeo.setAttribute('uv', new THREE.BufferAttribute(rectoUv, 2));
  rectoGeo.setAttribute('color', new THREE.BufferAttribute(rectoColor, 3).setUsage(THREE.DynamicDrawUsage));
  rectoGeo.setIndex(rectoIdx);

  versoGeo.setAttribute('position', new THREE.BufferAttribute(versoPos, 3).setUsage(THREE.DynamicDrawUsage));
  versoGeo.setAttribute('uv', new THREE.BufferAttribute(versoUv, 2));
  versoGeo.setAttribute('color', new THREE.BufferAttribute(versoColor, 3).setUsage(THREE.DynamicDrawUsage));
  versoGeo.setIndex(versoIdx);

  const rectoMat = new THREE.MeshLambertMaterial({
    color: '#ffffff',
    vertexColors: true,
    side: THREE.FrontSide,
    transparent: true,
    opacity: 1,
  });
  const versoMat = new THREE.MeshLambertMaterial({
    color: '#ffffff',
    vertexColors: true,
    side: THREE.FrontSide,
    transparent: true,
    opacity: 1,
  });

  const rectoMesh = new THREE.Mesh(rectoGeo, rectoMat);
  const versoMesh = new THREE.Mesh(versoGeo, versoMat);
  rectoMesh.renderOrder = orderBase;
  versoMesh.renderOrder = orderBase;

  const group = new THREE.Group();
  group.add(rectoMesh, versoMesh);

  return {
    group,
    rectoMesh,
    versoMesh,
    rectoGeo,
    versoGeo,
    rectoMat,
    versoMat,
    rectoPos,
    versoPos,
    rectoColor,
    versoColor,
  };
}

function setSheetTextures(sheet, rectoTex, versoTex) {
  if (rectoTex && sheet.rectoMat.map !== rectoTex) {
    sheet.rectoMat.map = rectoTex;
    sheet.rectoMat.needsUpdate = true;
  }
  if (versoTex && sheet.versoMat.map !== versoTex) {
    sheet.versoMat.map = versoTex;
    sheet.versoMat.needsUpdate = true;
  }
}

function setSheetOpacity(sheet, opacity) {
  const clamped = THREE.MathUtils.clamp(opacity, 0, 1);
  sheet.rectoMat.opacity = clamped;
  sheet.versoMat.opacity = clamped;
  const write = clamped > 0.98;
  sheet.rectoMat.depthWrite = write;
  sheet.versoMat.depthWrite = write;
}

function smoothstep(edge0, edge1, x) {
  const t = THREE.MathUtils.clamp((x - edge0) / (edge1 - edge0), 0, 1);
  return t * t * (3 - 2 * t);
}

function deformSheet(
  sheet,
  p,
  {
    velocity = 0,
    hoverLift = 0,
    settle = 0,
    yBase = 0.0385,
    shadowReach = 0,
    shadowStrength = 0,
  } = {},
) {
  const { rectoGeo, versoGeo, rectoPos, versoPos, rectoColor, versoColor } = sheet;
  const cols = SEG_U + 1;
  const rows = SEG_V + 1;

  const clampedP = THREE.MathUtils.clamp(p, 0, 1);
  const mid = Math.sin(clampedP * Math.PI);
  const velSign = Math.tanh(velocity * 2.3);

  for (let j = 0; j < rows; j += 1) {
    const v = j / SEG_V - 0.5;
    const z = v * PD;
    const cornerMask = Math.pow(Math.max(0, v + 0.5), 1.7);

    let x = 0;
    let y = yBase;

    for (let i = 0; i < cols; i += 1) {
      const idx = (j * cols + i) * 3;
      rectoPos[idx] = x;
      rectoPos[idx + 1] = y;
      rectoPos[idx + 2] = z;

      const uVert = i / SEG_U;
      const gutterAo = 0.87 + 0.13 * smoothstep(0, 0.18, uVert);
      let cast = 0;
      if (shadowStrength > 0.005) {
        cast = (1 - smoothstep(Math.max(0, shadowReach - 0.28), shadowReach + 0.08, uVert)) * shadowStrength;
      }
      const shade = Math.max(0.58, gutterAo * (1 - cast));
      rectoColor[idx] = shade;
      rectoColor[idx + 1] = shade;
      rectoColor[idx + 2] = shade;
      versoColor[idx] = gutterAo;
      versoColor[idx + 1] = gutterAo;
      versoColor[idx + 2] = gutterAo;

      if (i === SEG_U) break;

      const u = (i + 0.5) / SEG_U;
      // Resting profiles on the right (p=0) and left (p=1) stacks.
      const alphaRight = 0.11 * Math.exp(-u * 6.5) - 0.044 * u * (1 - u * 0.35);
      const alphaLeft = Math.PI - 0.14 * Math.exp(-u * 5.2) + 0.072 * (1 - Math.exp(-u * 2.8));
      const baseAlpha = THREE.MathUtils.lerp(alphaRight, alphaLeft, clampedP);

      // Air drag and bottom-corner peel twist during flight.
      const lag = -velSign * mid * 0.56 * Math.pow(u, 1.15);
      const peel = velSign * mid * 0.21 * (v + 0.15) * Math.pow(u, 1.05);
      const settleWave = settle * Math.sin(u * Math.PI) * 0.16;

      // Subtle corner curl preview when resting under pointer hover.
      const curlSign = clampedP < 0.5 ? 1 : -1;
      const curl = curlSign * hoverLift * 0.42 * Math.pow(u, 2.15) * cornerMask;

      const alpha = baseAlpha + lag + peel + settleWave + curl;
      x += DU * Math.cos(alpha);
      y += DU * Math.sin(alpha);
      // Keep the outer edge cleanly resting above the inside front cover.
      if (clampedP > 0.72 && y < 0.0235) y = 0.0235;
    }
  }

  const posAttr = rectoGeo.attributes.position;
  posAttr.needsUpdate = true;
  rectoGeo.attributes.color.needsUpdate = true;
  versoGeo.attributes.color.needsUpdate = true;
  rectoGeo.computeVertexNormals();
  if (clampedP === 0) rectoGeo.computeBoundingSphere();

  const norArr = rectoGeo.attributes.normal.array;
  let versoNorAttr = versoGeo.attributes.normal;
  if (!versoNorAttr) {
    versoNorAttr = new THREE.BufferAttribute(new Float32Array(norArr.length), 3).setUsage(THREE.DynamicDrawUsage);
    versoGeo.setAttribute('normal', versoNorAttr);
  }
  const versoNor = versoNorAttr.array;

  for (let k = 0; k < rectoPos.length; k += 3) {
    const nx = norArr[k];
    const ny = norArr[k + 1];
    const nz = norArr[k + 2];
    versoPos[k] = rectoPos[k] - nx * SHEET_THICKNESS_OFFSET;
    versoPos[k + 1] = rectoPos[k + 1] - ny * SHEET_THICKNESS_OFFSET;
    versoPos[k + 2] = rectoPos[k + 2] - nz * SHEET_THICKNESS_OFFSET;
    versoNor[k] = -nx;
    versoNor[k + 1] = -ny;
    versoNor[k + 2] = -nz;
  }

  versoGeo.attributes.position.needsUpdate = true;
  versoNorAttr.needsUpdate = true;
}

/* Main notebook + pen assembly */

export function createNotebook({
  textures,
  detailMat,
  hitMat,
  position,
  rotationY,
  maxAnisotropy = 4,
  onFlipSound = null,
  onCoverSound = null,
}) {
  const pageStore = createNotebookPageStore({ maxAnisotropy });
  const pageCount = Math.max(1, pageStore.getPageCount());

  const group = new THREE.Group();
  group.position.set(position.x, position.y, position.z);
  group.rotation.y = rotationY;

  const coverMat = new THREE.MeshLambertMaterial({ color: COLORS.cover });

  // Back hardcover.
  const back = new THREE.Mesh(
    place(new RoundedBoxGeometry(NW, 0.006, ND, 2, 0.0025), 0, 0.003, 0),
    coverMat,
  );
  group.add(back);

  // Page block (bulk of bound pages on the right half).
  const pagesMat = new THREE.MeshLambertMaterial({
    color: COLORS.pages,
    map: textures.pages,
  });
  const pagesBlock = new THREE.Mesh(
    new RoundedBoxGeometry(NW - 0.016, 0.031, ND - 0.014, 1, 0.003),
    pagesMat,
  );
  pagesBlock.position.set(0.006, 0.0215, 0);
  group.add(pagesBlock);

  // Spine cylinder.
  const spine = new THREE.Mesh(
    place(
      paint(new THREE.CylinderGeometry(0.0215, 0.0215, ND, 16), COLORS.spine),
      -NW / 2 + 0.004,
      0.0215,
      0,
      Math.PI / 2,
      0,
      0,
    ),
    detailMat,
  );
  group.add(spine);

  // Articulated front cover hinge + inside endpaper + left-spread hit proxy.
  const hinge = new THREE.Group();
  hinge.position.set(-NW / 2 + 0.004, 0.042, 0);
  group.add(hinge);

  const front = new THREE.Mesh(
    place(new RoundedBoxGeometry(NW, 0.006, ND, 2, 0.0025), NW / 2 - 0.004, -0.003, 0),
    coverMat,
  );
  hinge.add(front);

  const endpaperGeo = new THREE.PlaneGeometry(NW - 0.02, ND - 0.018);
  endpaperGeo.rotateX(Math.PI / 2);
  const endpaperMat = new THREE.MeshLambertMaterial({ color: COLORS.endpaper });
  const endpaper = new THREE.Mesh(endpaperGeo, endpaperMat);
  endpaper.position.set(NW / 2 - 0.004, -0.0062, 0);
  hinge.add(endpaper);

  const tapeGeo = new THREE.PlaneGeometry(0.028, ND - 0.018);
  tapeGeo.rotateX(Math.PI / 2);
  const tapeMat = new THREE.MeshLambertMaterial({ color: COLORS.endpaperTape });
  const tape = new THREE.Mesh(tapeGeo, tapeMat);
  tape.position.set(0.012, -0.0064, 0);
  hinge.add(tape);

  const leftHit = createHitProxy(new THREE.BoxGeometry(NW + 0.04, 0.09, ND + 0.04), hitMat);
  leftHit.position.set(NW / 2 - 0.004, -0.024, 0);
  leftHit.userData.notebookSide = 'left';
  leftHit.userData.disabled = true;
  leftHit.visible = false;
  hinge.add(leftHit);

  // Animated elastic closure band (slides off the fore-edge as the cover lifts).
  const bandGroup = new THREE.Group();
  bandGroup.position.set(NW / 2 - 0.05, 0.0215, 0);
  const bandMat = new THREE.MeshLambertMaterial({ color: COLORS.band });
  const band = new THREE.Mesh(new THREE.BoxGeometry(0.014, 0.0446, ND + 0.004), bandMat);
  bandGroup.add(band);
  group.add(bandGroup);

  // Animated ribbon bookmark hanging from the lower edge.
  const ribbonPivot = new THREE.Group();
  ribbonPivot.position.set(0.068, 0.014, ND / 2 - 0.004);
  const ribbonGeo = place(new THREE.BoxGeometry(0.013, 0.0018, 0.084), 0, 0, 0.04, 0.24, 0.12, 0);
  const ribbonMat = new THREE.MeshLambertMaterial({ color: COLORS.ribbon });
  const ribbon = new THREE.Mesh(ribbonGeo, ribbonMat);
  ribbonPivot.add(ribbon);
  group.add(ribbonPivot);

  // Sheet pivot aligned at the inside spine edge.
  const sheetPivot = new THREE.Group();
  sheetPivot.position.set(-NW / 2 + 0.014, 0, 0);
  group.add(sheetPivot);

  const rightBase = createSheetMesh(1);
  const leftBase = createSheetMesh(1);
  const flipPool = [createSheetMesh(2), createSheetMesh(3), createSheetMesh(4)];
  sheetPivot.add(rightBase.group, leftBase.group);
  for (const s of flipPool) {
    s.group.visible = false;
    sheetPivot.add(s.group);
  }

  // Pen lying neatly parallel to the notebook's right edge with generous clearance from the laptop.
  const penBaseX = 0.258;
  const penBaseZ = 0.07;
  const penBaseRy = Math.PI / 2 - 0.04;

  const penShadowMat = new THREE.MeshBasicMaterial({
    color: '#000000',
    map: textures.radial,
    transparent: true,
    opacity: 0.28,
    depthWrite: false,
    polygonOffset: true,
    polygonOffsetFactor: -2,
    polygonOffsetUnits: -2,
  });
  const penShadow = new THREE.Mesh(new THREE.PlaneGeometry(0.38, 0.09), penShadowMat);
  penShadow.rotation.order = 'YXZ';
  penShadow.rotation.set(-Math.PI / 2, penBaseRy, 0);
  penShadow.position.set(penBaseX, 0.0018, penBaseZ);
  penShadow.raycast = () => {};
  group.add(penShadow);

  const pen = new THREE.Group();
  pen.position.set(penBaseX, 0.0086, penBaseZ);
  pen.rotation.y = penBaseRy;

  const barrelMat = new THREE.MeshPhongMaterial({ color: COLORS.pen, specular: '#6c6455', shininess: 52 });
  const barrel = new THREE.Mesh(
    place(new THREE.CylinderGeometry(0.0085, 0.0085, 0.3, 14), 0, 0, 0, 0, 0, Math.PI / 2),
    barrelMat,
  );
  pen.add(barrel);

  const penParts = new THREE.Mesh(
    merge([
      place(paint(new THREE.ConeGeometry(0.0085, 0.04, 14), COLORS.penTip), 0.17, 0, 0, 0, 0, -Math.PI / 2),
      place(paint(new THREE.CylinderGeometry(0.0089, 0.0089, 0.05, 14), COLORS.penTip), -0.165, 0, 0, 0, 0, Math.PI / 2),
      place(paint(new THREE.CylinderGeometry(0.0092, 0.0092, 0.008, 14), COLORS.penMetal), -0.136, 0, 0, 0, 0, Math.PI / 2),
      place(paint(new THREE.BoxGeometry(0.085, 0.0028, 0.0042), COLORS.penMetal), -0.13, 0.0098, 0),
    ]),
    detailMat,
  );
  pen.add(penParts);

  const penHit = createHitProxy(new THREE.BoxGeometry(0.4, 0.07, 0.085), hitMat);
  penHit.userData.notebookAction = 'pen';
  pen.add(penHit);

  group.add(pen);

  // Right-side hit target (covers closed book and open right page).
  const rightHit = createHitProxy(new THREE.BoxGeometry(NW + 0.04, 0.16, ND + 0.08), hitMat);
  rightHit.position.set(0, 0.07, 0);
  rightHit.userData.notebookSide = 'right';
  group.add(rightHit);

  // Camera & halo focus anchor centered over the right page.
  const focusAnchor = new THREE.Object3D();
  focusAnchor.position.set(0.006, 0.042, 0);
  group.add(focusAnchor);

  // State machine for cover spring, current page, active flips, and drag.
  let openPos = 0;
  let openVel = 0;
  let lastNotifiedOpen = false;
  let currentPage = 0;
  let leftRestingPage = -1;
  let rightRestingPage = 0;
  let hoverSide = null;
  let coverHover = false;
  let coverHoverAmt = 0;
  let hoverRightLift = 0;
  let hoverLeftLift = 0;
  let rightSettle = 0;
  let leftSettle = 0;
  let penNudge = 0;
  let ribbonFlutter = 0;
  let penLift = 0;
  let penHoverUv = null;
  let penDrawing = false;
  const smoothPenUv = { u: 0.52, v: 0.5 };

  // Each active flip: { sheet, pageIndex, progress, velocity, target, dragging, delay, direction }
  const activeFlips = [];
  let activeDrag = null;

  function isOnSketchPage() {
    return currentPage === pageStore.getSketchPageIndex();
  }

  function syncRestingSheets() {
    rightRestingPage = currentPage;
    leftRestingPage = currentPage - 1;
    const rightTex = pageStore.getPage(rightRestingPage)?.recto;
    if (rightTex) setSheetTextures(rightBase, rightTex, rightTex);

    if (leftRestingPage >= 0) {
      const leftTex = pageStore.getPage(leftRestingPage)?.verso;
      if (leftTex) setSheetTextures(leftBase, leftTex, leftTex);
    }
  }

  syncRestingSheets();
  deformSheet(rightBase, 0, { yBase: 0.0382 });
  deformSheet(leftBase, 1, { yBase: 0.0382 });

  let stateListener = null;
  function emitState() {
    if (!stateListener) return;
    const meta = pageStore.getPageMeta(currentPage);
    stateListener({
      currentPage,
      pageCount,
      isOpen: openPos > 0.45,
      canPrev: currentPage > 0,
      canNext: currentPage < pageCount - 1,
      isSketchPage: isOnSketchPage(),
      hasStrokes: pageStore.hasStrokes(),
      meta,
    });
  }

  pageStore.onSketchChange = () => emitState();

  function acquireFlipSheet() {
    const used = new Set(activeFlips.map((f) => f.sheet));
    return flipPool.find((s) => !used.has(s)) || null;
  }

  function startFlip(sheetPageIndex, fromP, toP, { initialVelocity = 0, delay = 0 } = {}) {
    // Reuse an in-flight flip of the same page if the user reversed direction mid-turn.
    const existing = activeFlips.find((f) => f.pageIndex === sheetPageIndex && !f.dragging);
    if (existing) {
      existing.target = toP;
      existing.direction = toP > existing.progress ? 1 : -1;
      existing.velocity = initialVelocity;
      existing.delay = 0;
      if (onFlipSound) onFlipSound(Math.abs(initialVelocity) || 1);
      return true;
    }

    const sheet = acquireFlipSheet();
    if (!sheet) return false;
    const data = pageStore.getPage(sheetPageIndex);
    if (!data) return false;

    setSheetTextures(sheet, data.recto, data.verso);
    sheet.group.visible = openPos > 0.04;
    activeFlips.push({
      sheet,
      pageIndex: sheetPageIndex,
      progress: fromP,
      velocity: initialVelocity,
      target: toP,
      dragging: false,
      delay,
      direction: toP > fromP ? 1 : -1,
    });
    ribbonFlutter = Math.min(1, ribbonFlutter + 0.55);
    penNudge = Math.min(1, penNudge + 0.45);
    if (onFlipSound && delay <= 0.01) onFlipSound(Math.abs(initialVelocity) || 1);
    return true;
  }

  function completeFlip(flip) {
    flip.sheet.group.visible = false;
    if (activeFlips.length === 0) {
      syncRestingSheets();
      if (flip.target >= 0.5) leftSettle = 0.22;
      else rightSettle = 0.22;
    } else if (flip.target >= 0.5) {
      // Settled onto the left stack while another flip is still in flight.
      leftRestingPage = Math.min(currentPage - 1, Math.max(leftRestingPage, flip.pageIndex));
      if (leftRestingPage >= 0) {
        const leftData = pageStore.getPage(leftRestingPage);
        if (leftData) setSheetTextures(leftBase, leftData.verso, leftData.verso);
      }
      leftSettle = 0.22;
    } else {
      // Settled onto the right stack while another flip is still in flight.
      rightRestingPage = Math.max(currentPage, Math.min(rightRestingPage, flip.pageIndex));
      const rightData = pageStore.getPage(rightRestingPage);
      if (rightData) setSheetTextures(rightBase, rightData.recto, rightData.recto);
      rightSettle = 0.22;
    }
    emitState();
  }

  function goToPage(index, { immediate = false } = {}) {
    const target = THREE.MathUtils.clamp(Math.round(index), 0, pageCount - 1);
    if (target === currentPage && activeFlips.length === 0) return false;

    if (immediate) {
      for (const f of activeFlips) f.sheet.group.visible = false;
      activeFlips.length = 0;
      currentPage = target;
      syncRestingSheets();
      emitState();
      return true;
    }

    const diff = target - currentPage;
    if (diff === 0) return false;

    if (diff > 0) {
      const steps = Math.min(diff, flipPool.length - activeFlips.length);
      if (steps <= 0) return false;
      const startIdx = currentPage;
      currentPage = startIdx + steps;
      rightRestingPage = currentPage;
      const rightData = pageStore.getPage(rightRestingPage);
      if (rightData) setSheetTextures(rightBase, rightData.recto, rightData.recto);
      for (let i = 0; i < steps; i += 1) {
        startFlip(startIdx + i, 0, 1, { initialVelocity: 0.72, delay: i * 0.085 });
      }
    } else {
      const steps = Math.min(-diff, flipPool.length - activeFlips.length);
      if (steps <= 0) return false;
      const startIdx = currentPage;
      currentPage = startIdx - steps;
      leftRestingPage = currentPage - 1;
      if (leftRestingPage >= 0) {
        const leftData = pageStore.getPage(leftRestingPage);
        if (leftData) setSheetTextures(leftBase, leftData.verso, leftData.verso);
      }
      for (let i = 0; i < steps; i += 1) {
        startFlip(startIdx - 1 - i, 1, 0, { initialVelocity: -0.72, delay: i * 0.085 });
      }
    }
    emitState();
    return true;
  }

  function nextPage({ wrap = false, immediate = false } = {}) {
    if (currentPage < pageCount - 1) return goToPage(currentPage + 1, { immediate });
    if (wrap && currentPage > 0) return goToPage(0, { immediate });
    return false;
  }

  function prevPage({ immediate = false } = {}) {
    if (currentPage > 0) return goToPage(currentPage - 1, { immediate });
    return false;
  }

  function beginDrag(side) {
    if (openPos < 0.45 || activeDrag) return false;
    if (side === 'right' && currentPage < pageCount - 1) {
      const sheet = acquireFlipSheet();
      if (!sheet) return false;
      const pageIdx = currentPage;
      const data = pageStore.getPage(pageIdx);
      setSheetTextures(sheet, data.recto, data.verso);
      currentPage += 1;
      rightRestingPage = currentPage;
      const nextData = pageStore.getPage(rightRestingPage);
      if (nextData) setSheetTextures(rightBase, nextData.recto, nextData.recto);
      sheet.group.visible = true;
      activeDrag = {
        sheet,
        pageIndex: pageIdx,
        progress: 0.01,
        velocity: 0,
        target: 1,
        dragging: true,
        delay: 0,
        direction: 1,
        startedSide: 'right',
      };
      activeFlips.push(activeDrag);
      emitState();
      return true;
    }

    if (side === 'left' && currentPage > 0) {
      const sheet = acquireFlipSheet();
      if (!sheet) return false;
      const pageIdx = currentPage - 1;
      const data = pageStore.getPage(pageIdx);
      setSheetTextures(sheet, data.recto, data.verso);
      currentPage -= 1;
      leftRestingPage = currentPage - 1;
      if (leftRestingPage >= 0) {
        const underLeft = pageStore.getPage(leftRestingPage);
        if (underLeft) setSheetTextures(leftBase, underLeft.verso, underLeft.verso);
      }
      sheet.group.visible = true;
      activeDrag = {
        sheet,
        pageIndex: pageIdx,
        progress: 0.99,
        velocity: 0,
        target: 0,
        dragging: true,
        delay: 0,
        direction: -1,
        startedSide: 'left',
      };
      activeFlips.push(activeDrag);
      emitState();
      return true;
    }

    return false;
  }

  function updateDrag(normalizedDelta) {
    if (!activeDrag) return;
    const prev = activeDrag.progress;
    const next = activeDrag.startedSide === 'right'
      ? THREE.MathUtils.clamp(normalizedDelta, 0.01, 0.99)
      : THREE.MathUtils.clamp(1 + normalizedDelta, 0.01, 0.99);
    activeDrag.velocity = (next - prev) * 18;
    activeDrag.progress = next;
  }

  function endDrag(velocityHint = 0) {
    if (!activeDrag) return;
    const drag = activeDrag;
    activeDrag = null;
    drag.dragging = false;

    const committed = drag.progress + velocityHint * 0.18 > 0.45;
    if (committed) {
      // Finish on left stack (p -> 1).
      if (drag.startedSide === 'left') {
        currentPage += 1;
        rightRestingPage = currentPage;
        const rightData = pageStore.getPage(rightRestingPage);
        if (rightData) setSheetTextures(rightBase, rightData.recto, rightData.recto);
      }
      drag.target = 1;
      drag.direction = 1;
    } else {
      // Finish on right stack (p -> 0).
      if (drag.startedSide === 'right') {
        currentPage -= 1;
        leftRestingPage = currentPage - 1;
        if (leftRestingPage >= 0) {
          const leftData = pageStore.getPage(leftRestingPage);
          if (leftData) setSheetTextures(leftBase, leftData.verso, leftData.verso);
        }
      }
      drag.target = 0;
      drag.direction = -1;
    }
    emitState();
  }

  function update(elapsed, dt, isOpen, reducedMotion = false, lightDirX = 0) {
    const openTarget = isOpen ? 1 : 0;
    if (!isOpen && activeDrag) endDrag(0);

    if (reducedMotion || dt <= 0) {
      openPos = openTarget;
      openVel = 0;
      rightSettle = 0;
      leftSettle = 0;
      if (activeFlips.length > 0) {
        for (const f of activeFlips) {
          f.sheet.group.visible = false;
        }
        activeFlips.length = 0;
        syncRestingSheets();
      }
    } else {
      // Critically-damped physical spring for the hardcover hinge.
      const stiffness = isOpen ? 76 : 92;
      const damping = isOpen ? 15.2 : 18.0;
      const force = (openTarget - openPos) * stiffness;
      openVel = (openVel + force * dt) * Math.exp(-damping * dt);
      openPos += openVel * dt;
      if (Math.abs(openTarget - openPos) < 0.001 && Math.abs(openVel) < 0.002) {
        openPos = openTarget;
        openVel = 0;
      }
      rightSettle *= Math.exp(-9 * dt);
      leftSettle *= Math.exp(-9 * dt);
    }

    const clampedOpen = THREE.MathUtils.clamp(openPos, 0, 1.04);
    const openUnit = THREE.MathUtils.clamp(openPos, 0, 1);

    // Subtle cover peek when hovered closed, inviting a click.
    const coverHoverTarget = !isOpen && coverHover ? 1 : 0;
    const chK = dt > 0 && !reducedMotion ? 1 - Math.exp(-10 * dt) : 1;
    coverHoverAmt += (coverHoverTarget - coverHoverAmt) * chK;
    if (coverHoverAmt < 0.002 && !coverHoverTarget) coverHoverAmt = 0;

    // Lower hinge smoothly onto the desk once cover lifts past vertical.
    const flatPhase = THREE.MathUtils.clamp((openUnit - 0.35) / 0.65, 0, 1);
    const drop = flatPhase * flatPhase * (3 - 2 * flatPhase);
    hinge.position.y = 0.042 - drop * 0.032;
    hinge.rotation.z = clampedOpen * 3.12 + coverHoverAmt * 0.14 * (1 - openUnit);

    // Retract the elastic closure band cleanly beneath the back cover when opening.
    const bandPull = THREE.MathUtils.clamp(openUnit / 0.28, 0, 1);
    const bandEase = bandPull * bandPull * (3 - 2 * bandPull);
    bandGroup.visible = bandPull < 0.99;
    bandGroup.position.x = NW / 2 - 0.05 + bandEase * 0.075;
    bandGroup.scale.set(1, 1 - bandEase * 0.72, 1 + bandEase * 0.05);
    bandGroup.position.y = 0.0215 - bandEase * 0.015;

    // Gentle ribbon sway and page-flip flutter.
    ribbonFlutter = Math.max(0, ribbonFlutter - dt * 1.4);
    ribbonPivot.rotation.z = Math.sin(elapsed * 1.6) * (0.025 + ribbonFlutter * 0.08);
    ribbonPivot.rotation.x = Math.cos(elapsed * 1.2) * (0.018 + ribbonFlutter * 0.05);

    // 3D Pen rest pose vs. interactive sketch-page writing pickup.
    penNudge = Math.max(0, penNudge - dt * 1.6);
    const penActive = openUnit > 0.72 && isOnSketchPage() && penHoverUv !== null;
    const liftTarget = penActive ? 1 : 0;
    const liftK = dt > 0 && !reducedMotion ? 1 - Math.exp(-13 * dt) : 1;
    penLift += (liftTarget - penLift) * liftK;
    if (penLift < 0.003 && !penActive) penLift = 0;

    if (penHoverUv) {
      const uvK = dt > 0 && !reducedMotion ? 1 - Math.exp(-28 * dt) : 1;
      smoothPenUv.u += (penHoverUv.u - smoothPenUv.u) * uvK;
      smoothPenUv.v += (penHoverUv.v - smoothPenUv.v) * uvK;
    }

    const restX = penBaseX + openUnit * 0.014 + Math.sin(penNudge * Math.PI) * 0.008;
    const restRy = penBaseRy + Math.sin(penNudge * Math.PI) * 0.035;
    _penRestPos.set(restX, 0.0086, penBaseZ);
    _penRestQuat.setFromAxisAngle(THREE.Object3D.DEFAULT_UP, restRy);

    if (penLift > 0.002) {
      const tipX = -NW / 2 + 0.014 + smoothPenUv.u * PW;
      const tipY = 0.041 + (penDrawing ? 0.0005 : 0.022);
      const tipZ = (0.5 - smoothPenUv.v) * PD;
      _penTargetTip.set(tipX, tipY, tipZ);
      _penTipOffset.set(0.19, 0, 0).applyQuaternion(_penWriteQuat);
      _penWritePos.copy(_penTargetTip).sub(_penTipOffset);

      const easeLift = penLift * penLift * (3 - 2 * penLift);
      pen.position.lerpVectors(_penRestPos, _penWritePos, easeLift);
      pen.position.y += Math.sin(easeLift * Math.PI) * 0.075;
      pen.quaternion.slerpQuaternions(_penRestQuat, _penWriteQuat, easeLift);

      penShadow.position.set(pen.position.x, 0.0018, pen.position.z);
      penShadow.rotation.y = THREE.MathUtils.lerp(restRy, 2.38, easeLift);
      penShadowMat.opacity = 0.3 * (1 - easeLift * 0.72);
    } else {
      pen.position.copy(_penRestPos);
      pen.quaternion.copy(_penRestQuat);
      penShadow.position.set(restX, 0.0018, penBaseZ);
      penShadow.rotation.y = restRy;
      penShadowMat.opacity = 0.3;
    }

    const penHitActive = !(openUnit > 0.7 && isOnSketchPage());
    penHit.visible = penHitActive;
    penHit.userData.disabled = !penHitActive;

    // Update left-spread hit proxy availability whenever the cover is open.
    const leftInteractive = openUnit > 0.45;
    leftHit.visible = leftInteractive;
    leftHit.userData.disabled = !leftInteractive;

    // First-view ink-in bloom on the active right page.
    if (openUnit > 0.35) {
      pageStore.triggerInkReveal(currentPage, reducedMotion);
    }
    pageStore.tickInkReveals(dt, reducedMotion);

    // Hover corner-curl easing.
    const rightHoverTarget = openUnit > 0.7 && hoverSide === 'right' && currentPage < pageCount - 1 ? 1 : 0;
    const leftHoverTarget = openUnit > 0.7 && hoverSide === 'left' && currentPage > 0 ? 1 : 0;
    const hoverK = dt > 0 ? 1 - Math.exp(-11 * dt) : 1;
    hoverRightLift += (rightHoverTarget - hoverRightLift) * hoverK;
    hoverLeftLift += (leftHoverTarget - hoverLeftLift) * hoverK;

    // Sheet visibility & opacity fade with the opening cover.
    const sheetAlpha = THREE.MathUtils.clamp((openUnit - 0.08) / 0.35, 0, 1);
    const sheetsVisible = sheetAlpha > 0.01;

    // Compute dynamic cast shadow from active turning pages onto resting spreads.
    let rightShadowReach = 0;
    let rightShadowStrength = 0;
    let leftShadowReach = 0;
    let leftShadowStrength = 0;
    const lightBias = THREE.MathUtils.clamp(lightDirX || 0, -1, 1);
    for (let i = 0; i < activeFlips.length; i += 1) {
      const fp = activeFlips[i].progress;
      if (fp > 0.02 && fp < 0.7) {
        const str = Math.sin((fp / 0.7) * Math.PI) * 0.28 * (1 - lightBias * 0.18);
        if (str > rightShadowStrength) {
          rightShadowStrength = str;
          rightShadowReach = Math.max(0.2, Math.cos(fp * Math.PI * 0.55));
        }
      }
      if (fp > 0.3 && fp < 0.98) {
        const str = Math.sin(((1 - fp) / 0.7) * Math.PI) * 0.28 * (1 + lightBias * 0.18);
        if (str > leftShadowStrength) {
          leftShadowStrength = str;
          leftShadowReach = Math.max(0.2, Math.cos((1 - fp) * Math.PI * 0.55));
        }
      }
    }

    rightBase.group.visible = sheetsVisible;
    if (sheetsVisible) {
      setSheetOpacity(rightBase, sheetAlpha);
      deformSheet(rightBase, 0, {
        hoverLift: hoverRightLift,
        settle: Math.sin(elapsed * 26) * rightSettle,
        yBase: 0.0382,
        shadowReach: rightShadowReach,
        shadowStrength: rightShadowStrength,
      });
    }

    const hasLeftUnderlay = leftRestingPage >= 0;
    leftBase.group.visible = sheetsVisible && hasLeftUnderlay && openUnit > 0.48;
    if (leftBase.group.visible) {
      const leftAlpha = THREE.MathUtils.clamp((openUnit - 0.48) / 0.28, 0, 1);
      setSheetOpacity(leftBase, leftAlpha);
      deformSheet(leftBase, 1, {
        hoverLift: hoverLeftLift,
        settle: -Math.sin(elapsed * 26) * leftSettle,
        yBase: 0.0382,
        shadowReach: leftShadowReach,
        shadowStrength: leftShadowStrength,
      });
    }

    // Update active flipping sheets.
    for (let i = activeFlips.length - 1; i >= 0; i -= 1) {
      const flip = activeFlips[i];
      if (!flip.dragging) {
        if (flip.delay > 0) {
          flip.delay -= dt;
        } else {
          // Damped spring trajectory toward target (0 or 1).
          const stiffness = 36;
          const damping = 10.6;
          const force = (flip.target - flip.progress) * stiffness;
          flip.velocity = (flip.velocity + force * dt) * Math.exp(-damping * dt);
          flip.progress += flip.velocity * dt;

          if (Math.abs(flip.target - flip.progress) < 0.008 && Math.abs(flip.velocity) < 0.04) {
            flip.progress = flip.target;
            flip.velocity = 0;
            activeFlips.splice(i, 1);
            completeFlip(flip);
            continue;
          }
        }
      }

      flip.sheet.group.visible = sheetsVisible;
      if (sheetsVisible) {
        setSheetOpacity(flip.sheet, sheetAlpha);
        deformSheet(flip.sheet, flip.progress, {
          velocity: flip.velocity,
          yBase: 0.0394 + i * 0.0014,
        });
      }
    }

    // Shift focus anchor gently toward book center when open so both pages sit nicely in frame.
    const spreadShift = openUnit * (currentPage > 0 ? -0.105 : -0.025);
    focusAnchor.position.x = 0.006 + spreadShift;

    const nowOpen = openUnit > 0.45;
    if (nowOpen !== lastNotifiedOpen) {
      lastNotifiedOpen = nowOpen;
      if (onCoverSound) onCoverSound(nowOpen);
      emitState();
    }
  }

  return {
    group,
    hinge,
    focusAnchor,
    api: {
      nextPage,
      prevPage,
      goToPage,
      jumpToSketchPage({ immediate = false } = {}) {
        return goToPage(pageStore.getSketchPageIndex(), { immediate });
      },
      beginDrag,
      updateDrag,
      endDrag,
      setHoverSide(side) {
        hoverSide = side;
      },
      setCoverHover(active) {
        coverHover = Boolean(active);
      },
      isOnSketchPage,
      getRightPageMesh: () => rightBase.rectoMesh,
      setPenCursor(uv, drawing = false) {
        penHoverUv = uv ? { u: uv.x ?? uv.u ?? 0.5, v: uv.y ?? uv.v ?? 0.5 } : null;
        penDrawing = Boolean(drawing && uv);
      },
      beginSketchStroke: (u, v) => pageStore.beginStroke(u, v),
      moveSketchStroke: (u, v) => pageStore.moveStroke(u, v),
      endSketchStroke: () => pageStore.endStroke(),
      clearSketch: () => pageStore.clearSketch(),
      hasSketchStrokes: () => pageStore.hasStrokes(),
      getCurrentPageMeta: () => pageStore.getPageMeta(currentPage),
      set onStateChange(fn) {
        stateListener = fn;
        emitState();
      },
      getState() {
        return {
          currentPage,
          pageCount,
          isOpen: openPos > 0.45,
          canPrev: currentPage > 0,
          canNext: currentPage < pageCount - 1,
          isSketchPage: isOnSketchPage(),
          hasStrokes: pageStore.hasStrokes(),
          meta: pageStore.getPageMeta(currentPage),
        };
      },
      update,
      dispose() {
        pageStore.dispose();
      },
    },
  };
}
