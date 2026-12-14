import * as THREE from 'three';

const STEAM_WHITE = new THREE.Color('#ffffff');
// White smoke has nothing to stand against under a bright sky: in daylight the
// plume takes a shade of the paper's grey so it reads as vapour, not glare.
const STEAM_SHADE = new THREE.Color('#5f6c66');

const POINT_VERTEX = /* glsl */ `
  attribute float aAlpha;
  attribute float aSize;
  uniform float uPixelRatio;
  varying float vAlpha;

  void main() {
    vAlpha = aAlpha;
    vec4 mvPosition = modelViewMatrix * vec4(position, 1.0);
    gl_PointSize = aSize * uPixelRatio * (26.0 / max(-mvPosition.z, 0.1));
    gl_Position = projectionMatrix * mvPosition;
  }
`;

const POINT_FRAGMENT = /* glsl */ `
  uniform vec3 uColor;
  uniform float uOpacity;
  varying float vAlpha;

  void main() {
    float dist = length(gl_PointCoord - vec2(0.5));
    float glow = smoothstep(0.5, 0.02, dist);
    gl_FragColor = vec4(uColor, glow * vAlpha * uOpacity);
  }
`;

function createPointSystem(count, color, opacity, pixelRatio) {
  const geometry = new THREE.BufferGeometry();
  const positions = new Float32Array(count * 3);
  const alphas = new Float32Array(count);
  const sizes = new Float32Array(count);

  geometry.setAttribute('position', new THREE.BufferAttribute(positions, 3));
  geometry.setAttribute('aAlpha', new THREE.BufferAttribute(alphas, 1));
  geometry.setAttribute('aSize', new THREE.BufferAttribute(sizes, 1));

  const material = new THREE.ShaderMaterial({
    uniforms: {
      uColor: { value: color.clone() },
      uOpacity: { value: opacity },
      uPixelRatio: { value: pixelRatio },
    },
    vertexShader: POINT_VERTEX,
    fragmentShader: POINT_FRAGMENT,
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
  });

  const points = new THREE.Points(geometry, material);
  points.frustumCulled = false;

  return { points, geometry, material, positions, alphas, sizes, count };
}

export function createPromptParticles({ start, end, count = 18, pixelRatio = 1 }) {
  const system = createPointSystem(count, new THREE.Color('#9ff0d6'), 0.55, pixelRatio);
  const seeds = [];

  for (let i = 0; i < count; i += 1) {
    seeds.push({
      u: i / count + Math.random() * (0.4 / count),
      offset: Math.random(),
      speed: 0.065 + Math.random() * 0.08,
      lift: 0.22 + Math.random() * 0.34,
      sway: 0.06 + Math.random() * 0.12,
      phase: Math.random() * Math.PI * 2,
      size: 0.55 + Math.random() * 0.65,
    });
    system.sizes[i] = seeds[i].size;
  }

  const startVec = start.clone();
  const baseEndVec = end.clone();
  const endVec = end.clone();
  const controlA = startVec.clone().add(new THREE.Vector3(0.05, 0.55, 0.06));
  const baseControlB = end.clone().add(new THREE.Vector3(0.1, -0.18, 0.1));
  const controlB = baseControlB.clone();
  const temp = new THREE.Vector3();

  function update(elapsed, atm, deltaTime = 0, { orbYOffset = 0, boost = 0 } = {}) {
    const dt = Math.min(Math.max(deltaTime, 0), 0.05);
    const speedBoost = 1 + boost * 0.45;
    endVec.y = baseEndVec.y + orbYOffset;
    controlB.y = baseControlB.y + orbYOffset;

    for (let i = 0; i < seeds.length; i += 1) {
      const seed = seeds[i];
      seed.u = (seed.u + dt * seed.speed * speedBoost) % 1;
      const u = seed.u;

      const inv = 1 - u;
      temp.set(0, 0, 0);
      temp.addScaledVector(startVec, inv * inv * inv);
      temp.addScaledVector(controlA, 3 * inv * inv * u);
      temp.addScaledVector(controlB, 3 * inv * u * u);
      temp.addScaledVector(endVec, u * u * u);

      temp.x += Math.sin(elapsed * 1.1 + seed.phase) * seed.sway * Math.sin(u * Math.PI);
      temp.z += Math.cos(elapsed * 0.9 + seed.phase) * seed.sway * 0.6 * Math.sin(u * Math.PI);
      temp.y += Math.sin(u * Math.PI) * seed.lift * 0.12;

      system.positions[i * 3] = temp.x;
      system.positions[i * 3 + 1] = temp.y;
      system.positions[i * 3 + 2] = temp.z;

      const fade = Math.sin(u * Math.PI);
      const shimmer = 0.8 + 0.2 * Math.sin(elapsed * 3.1 + seed.phase);
      system.alphas[i] = fade * shimmer * (0.22 + atm.night * 0.78) * (0.45 + seed.offset * 0.55);
    }

    system.geometry.attributes.position.needsUpdate = true;
    system.geometry.attributes.aAlpha.needsUpdate = true;

    system.material.uniforms.uColor.value.copy(atm.coreTint).multiplyScalar(0.55 + atm.night * 0.75);
    system.material.uniforms.uOpacity.value = (0.14 + atm.night * 0.42) * (1 + boost * 0.3);
  }

  function setPixelRatio(ratio) {
    system.material.uniforms.uPixelRatio.value = ratio;
  }

  function dispose() {
    system.geometry.dispose();
    system.material.dispose();
  }

  return { points: system.points, update, setPixelRatio, dispose };
}

/* Steam: a slow, flowing ribbon of overlapping soft wisps, not a string of discs
   and not a jet. Every puff is a billboarded quad whose edge is eaten by noise,
   and they all ride the same travelling S-curve, so the plume bends as one body
   of air and dissolves as it rises. One draw call, no textures. */

const STEAM_VERTEX = /* glsl */ `
  attribute vec2 aCorner;
  attribute vec2 aSize;
  attribute float aAlpha;
  attribute float aSeed;
  attribute float aRot;

  varying vec2 vUv;
  varying float vAlpha;
  varying float vSeed;

  void main() {
    vUv = aCorner;
    vAlpha = aAlpha;
    vSeed = aSeed;

    // Billboards face the camera by construction: the quad is built in view
    // space, where x/y are the screen plane.
    vec4 mvPosition = modelViewMatrix * vec4(position, 1.0);
    float c = cos(aRot);
    float s = sin(aRot);
    mvPosition.xy += mat2(c, -s, s, c) * aCorner * aSize * 0.5;
    gl_Position = projectionMatrix * mvPosition;
  }
`;

const STEAM_FRAGMENT = /* glsl */ `
  uniform vec3 uColor;
  uniform float uOpacity;

  varying vec2 vUv;
  varying float vAlpha;
  varying float vSeed;

  float hash(vec2 p) {
    return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453);
  }

  float noise(vec2 p) {
    vec2 i = floor(p);
    vec2 f = fract(p);
    f = f * f * (3.0 - 2.0 * f);
    return mix(
      mix(hash(i), hash(i + vec2(1.0, 0.0)), f.x),
      mix(hash(i + vec2(0.0, 1.0)), hash(i + vec2(1.0, 1.0)), f.x),
      f.y
    );
  }

  float fbm(vec2 p) {
    float v = 0.0;
    float amp = 0.55;
    for (int i = 0; i < 3; i++) {
      v += noise(p) * amp;
      p = p * 2.07 + vec2(7.3, 3.1);
      amp *= 0.55;
    }
    return v;
  }

  void main() {
    float a = vSeed * 6.2831853;
    vec2 p = mat2(cos(a), -sin(a), sin(a), cos(a)) * vUv;

    // The silhouette is not an ellipse: a slow domain warp curls its edge, and
    // each puff has its own warp, so no two agree on a shape.
    vec2 warp = vec2(fbm(p * 1.15 + vSeed * 6.0), fbm(p * 1.15 - vSeed * 4.0 + 3.7));
    vec2 q = p * 1.35 + (warp - 0.35) * 1.1;

    float shape = fbm(q + vSeed * 11.0);
    float r = length(p) * (0.8 + shape * 0.5);
    float body = smoothstep(1.0, 0.1, r);

    // Vapour hangs in threads. A ridge of the noise field decides where a puff
    // is thin enough to see through, which is what separates steam from smoke.
    float thread = abs(fbm(q * 2.4 + vSeed * 17.0) - 0.5) * 2.0;
    body *= 0.18 + 0.82 * smoothstep(0.75, 0.0, thread);
    // And where the edge has begun, it dissolves into the air instead of ending.
    body *= smoothstep(0.0, 0.3, 1.0 - r);
    body *= body;
    if (body < 0.003) discard;

    gl_FragColor = vec4(uColor, body * vAlpha * uOpacity);
  }
`;

// Steam does not leave a cup from one spot: it lifts off the whole surface. Every
// puff gets its own point on the mouth and picks a new one each time it is reborn,
// so the plume is several columns that drift together instead of a single jet.
const MOUTH_RADIUS = 0.052;
function mouthPoint() {
  const angle = Math.random() * Math.PI * 2;
  const radius = Math.sqrt(Math.random()) * MOUTH_RADIUS;
  return { ox: Math.cos(angle) * radius, oz: Math.sin(angle) * radius };
}

export function createSteamParticles({ origin, count = 110 }) {
  const total = Math.max(50, Math.min(180, Math.round(count)));
  // A third of the pool is the dense haze that keeps the mouth of the cup
  // continuous; the rest are the loose wisps that stray off the ribbon.
  const coreCount = Math.round(total * 0.3);
  const verts = total * 4;

  const CORNERS = [-1, -1, 1, -1, 1, 1, -1, 1];
  const positions = new Float32Array(verts * 3);
  const corners = new Float32Array(verts * 2);
  const sizes = new Float32Array(verts * 2);
  const alphas = new Float32Array(verts);
  const seedsAttr = new Float32Array(verts);
  const rots = new Float32Array(verts);
  const index = new Uint16Array(total * 6);

  const seeds = [];
  for (let i = 0; i < total; i += 1) {
    const core = i < coreCount;
    const seed = {
      u: i / total + Math.random() * (0.5 / total),
      // Smoke off a cup of coffee is slow. Nothing here is thrown upward.
      speed: core ? 0.02 + Math.random() * 0.016 : 0.028 + Math.random() * 0.026,
      phase: Math.random() * Math.PI * 2,
      // How far a puff strays from the ribbon; the loose haze wanders further
      // than the dense wisps sitting at the mouth of the cup.
      drift: core ? 0.35 + Math.random() * 0.3 : 0.8 + Math.random() * 0.9,
      width: core ? 0.12 + Math.random() * 0.06 : 0.05 + Math.random() * 0.06,
      // Barely taller than wide: long stretched shapes are what made the plume
      // read as a jet of steam rather than vapour.
      stretch: core ? 1.0 + Math.random() * 0.18 : 1.02 + Math.random() * 0.22,
      weight: core ? 0.13 + Math.random() * 0.06 : 0.15 + Math.random() * 0.1,
      // A few puffs carry the body of the plume, most are barely there: vapour
      // is never an even fog, and that unevenness is most of what sells it.
      density: 0.3 + Math.pow(Math.random(), 1.7) * 0.95,
      side: Math.random() * 2 - 1,
      turn: (Math.random() - 0.5) * 1.1,
      spin: (Math.random() - 0.5) * 0.35,
      seed: Math.random(),
      ...mouthPoint(),
    };
    seeds.push(seed);

    const base = i * 4;
    index.set([base, base + 1, base + 2, base, base + 2, base + 3], i * 6);
    for (let v = 0; v < 4; v += 1) {
      const at = base + v;
      corners[at * 2] = CORNERS[v * 2];
      corners[at * 2 + 1] = CORNERS[v * 2 + 1];
      seedsAttr[at] = seed.seed;
    }
  }

  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.BufferAttribute(positions, 3).setUsage(THREE.DynamicDrawUsage));
  geometry.setAttribute('aCorner', new THREE.BufferAttribute(corners, 2));
  geometry.setAttribute('aSize', new THREE.BufferAttribute(sizes, 2).setUsage(THREE.DynamicDrawUsage));
  geometry.setAttribute('aAlpha', new THREE.BufferAttribute(alphas, 1).setUsage(THREE.DynamicDrawUsage));
  geometry.setAttribute('aSeed', new THREE.BufferAttribute(seedsAttr, 1));
  geometry.setAttribute('aRot', new THREE.BufferAttribute(rots, 1).setUsage(THREE.DynamicDrawUsage));
  geometry.setIndex(new THREE.BufferAttribute(index, 1));

  const material = new THREE.ShaderMaterial({
    uniforms: {
      uColor: { value: new THREE.Color('#f5efe2') },
      uOpacity: { value: 1 },
    },
    vertexShader: STEAM_VERTEX,
    fragmentShader: STEAM_FRAGMENT,
    transparent: true,
    depthWrite: false,
    side: THREE.DoubleSide,
    // Smoke is milky, not glowing: additive white would vanish against the
    // daylight sky and stack into a hot line at midnight.
    blending: THREE.NormalBlending,
  });

  const mesh = new THREE.Mesh(geometry, material);
  mesh.frustumCulled = false;
  mesh.renderOrder = 2;
  // The plume is atmosphere: clicks and the zoom ray stay with the props.
  mesh.raycast = () => {};

  let intensity = 1;
  let gust = 0;
  const tint = new THREE.Color();

  function update(elapsed, atm, deltaTime = 0, { mouthScale = 1 } = {}) {
    const dt = Math.min(Math.max(deltaTime, 0), 0.05);
    gust = Math.max(0, gust - dt * 0.55);

    const level = (intensity - 1) / 1.6; // 0 … 1 over the three clicks
    const g = gust * gust;
    const scale = 0.76 + 0.24 * THREE.MathUtils.clamp(mouthScale, 0.5, 1.2);
    const height = (0.62 + level * 0.26 + g * 0.12) * scale;
    const width = (0.84 + level * 0.34 + g * 0.34) * scale;
    const speedScale = 1 + level * 0.16 + g * 0.3;
    // Density: more of the pool is alive with each click.
    const alive = total * (0.74 + 0.26 * level);
    // The air in the room: one slow lean the whole plume shares, so the ribbon
    // sways even at the height where the individual puffs are spent.
    const lean = Math.sin(elapsed * 0.23) * 0.05 + Math.sin(elapsed * 0.11 + 1.7) * 0.032;

    for (let i = 0; i < total; i += 1) {
      const seed = seeds[i];
      seed.u += dt * seed.speed * speedScale;
      if (seed.u >= 1) {
        seed.u -= 1;
        seed.side = Math.random() * 2 - 1;
        seed.phase = Math.random() * Math.PI * 2;
        Object.assign(seed, mouthPoint());
      }
      const u = seed.u;

      // It leaves the cup unhurried and keeps slowing as it cools.
      const lift = Math.pow(u, 0.82);
      // One shared, slowly travelling S-curve carries every puff, so the plume
      // bends as a single ribbon of air instead of boiling in place like a jet.
      const ribbonX =
        Math.sin(lift * 3.8 - elapsed * 0.62) * 0.085 +
        Math.sin(lift * 1.5 - elapsed * 0.3 + 1.3) * 0.05;
      const ribbonZ = Math.cos(lift * 2.6 - elapsed * 0.44) * 0.052;
      const anchor = lift * lift * 0.5 + lift * 0.55;

      // Individual straying: a whisper at the rim, loose haze higher up.
      const spread = (0.01 + lift * 0.025 * seed.drift + lift * lift * 0.082 * seed.drift) * width;
      const wobbleX = Math.sin(elapsed * 0.45 + seed.phase) * spread * 0.55 + seed.side * spread * 0.6;
      const wobbleZ = Math.cos(elapsed * 0.37 + seed.phase * 1.4) * spread * 0.5;

      const cx = origin.x + seed.ox * mouthScale + (ribbonX + lean) * anchor * width + wobbleX;
      const cy = origin.y + height * lift;
      const cz = origin.z + seed.oz * mouthScale + ribbonZ * anchor - 0.012 * lift + wobbleZ;

      // It spreads and softens on the way up, then simply dissolves: no puff
      // holds its shape long enough to look blown out of a boiler.
      const grow = (0.7 + 0.8 * lift) * width;
      const w = seed.width * grow;
      const h = w * seed.stretch;

      const fadeIn = Math.min(1, u / 0.1);
      // Falls away early, so the plume thins into the room instead of ending.
      const fadeOut = Math.pow(1 - u, 1.35);
      const active = Math.min(1, Math.max(0, alive - i));
      // The air right over a hot cup is still clear: the vapour only turns
      // visible once it has cooled a little, so it gathers with height instead
      // of starting as a solid band at the rim.
      const cooled = 0.35 + 0.65 * Math.min(1, lift * 2.4);
      const alpha = fadeIn * fadeOut * active * cooled * seed.weight * seed.density;
      const rot = seed.turn + Math.sin(elapsed * 0.5 + seed.phase) * seed.spin;

      const base = i * 4;
      for (let v = 0; v < 4; v += 1) {
        const at = base + v;
        const p = at * 3;
        positions[p] = cx;
        positions[p + 1] = cy;
        positions[p + 2] = cz;
        sizes[at * 2] = w;
        sizes[at * 2 + 1] = h;
        alphas[at] = alpha;
        rots[at] = rot;
      }
    }

    geometry.attributes.position.needsUpdate = true;
    geometry.attributes.aSize.needsUpdate = true;
    geometry.attributes.aAlpha.needsUpdate = true;
    geometry.attributes.aRot.needsUpdate = true;

    // Steam takes the colour of the light around it: warm screen at night.
    const night = atm.night;
    tint.copy(atm.screenTint).lerp(STEAM_WHITE, 0.82);
    tint.lerp(STEAM_SHADE, (1 - night) * 0.9);
    material.uniforms.uColor.value.copy(tint);
    // White at midnight needs far less body than a grey veil against the day
    // sky: the same alpha reads as a solid column on one and as nothing on the other.
    material.uniforms.uOpacity.value = (0.62 + (1 - night) * 1.55) * (1 + level * 0.22);
  }

  // Clicking the mug thickens the plume: denser, taller, wider, plus a gust.
  function setIntensity(value) {
    const next = Math.max(1, Math.min(2.6, value));
    if (Math.abs(next - intensity) < 0.001) return;
    if (next > intensity) gust = 1;
    intensity = next;
  }

  function pulse() {
    gust = 1;
  }

  function setPixelRatio() {
    // The quads are sized in world space, so the plume keeps its shape at any
    // resolution; nothing to rescale.
  }

  function dispose() {
    geometry.dispose();
    material.dispose();
  }

  return { points: mesh, update, setIntensity, pulse, setPixelRatio, dispose };
}
