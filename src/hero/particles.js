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

export function createPromptParticles({ start, end, count = 52, pixelRatio = 1 }) {
  const system = createPointSystem(count, new THREE.Color('#9ff0d6'), 0.7, pixelRatio);
  const seeds = [];

  for (let i = 0; i < count; i += 1) {
    seeds.push({
      u: Math.random(),
      offset: Math.random(),
      speed: 0.075 + Math.random() * 0.11,
      lift: 0.3 + Math.random() * 0.5,
      sway: 0.12 + Math.random() * 0.22,
      phase: Math.random() * Math.PI * 2,
      size: 0.7 + Math.random() * 1.0,
    });
    system.sizes[i] = seeds[i].size;
  }

  const startVec = start.clone();
  const endVec = end.clone();
  const controlA = startVec.clone().add(new THREE.Vector3(0.05, 0.55, 0.06));
  const controlB = endVec.clone().add(new THREE.Vector3(0.1, -0.18, 0.1));
  const temp = new THREE.Vector3();

  function update(elapsed, atm, deltaTime = 0) {
    const dt = Math.min(Math.max(deltaTime, 0), 0.05);
    for (let i = 0; i < seeds.length; i += 1) {
      const seed = seeds[i];
      seed.u = (seed.u + dt * seed.speed) % 1;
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

    system.material.uniforms.uColor.value.copy(atm.coreTint).multiplyScalar(0.6 + atm.night * 0.8);
    system.material.uniforms.uOpacity.value = 0.2 + atm.night * 0.54;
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

/* Steam: a plume of overlapping soft wisps, not a string of discs. Every puff is
   a billboarded quad whose edge is eaten by noise, and the slow fat puffs that
   form the column share the geometry with the small ones that peel off it, so
   they blend into one body of smoke that curls and thins out as it rises. One
   draw call, no textures. */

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

  void main() {
    // Each puff gets its own noise domain, so no two share a silhouette and the
    // edge never reads as a circle.
    float a = vSeed * 6.2831853;
    vec2 p = mat2(cos(a), -sin(a), sin(a), cos(a)) * vUv;

    float n = noise(p * 1.7 + vSeed * 19.0) * 0.66 + noise(p * 3.7 - vSeed * 7.0) * 0.34;
    float r = length(p) + (n - 0.5) * 0.62;
    float body = 1.0 - smoothstep(0.0, 1.02, r);
    body *= body;
    // A finer octave thins the rim into vapour instead of a soft-edged blob.
    body *= 0.45 + 0.55 * noise(p * 5.3 + vSeed * 31.0);
    if (body < 0.004) discard;

    gl_FragColor = vec4(uColor, body * vAlpha * uOpacity);
  }
`;

export function createSteamParticles({ origin, count = 120 }) {
  const total = Math.max(60, Math.min(240, Math.round(count)));
  // A little under half of the pool is the slow, fat core that keeps the
  // column continuous; the rest are the light puffs that drift off it.
  const coreCount = Math.round(total * 0.42);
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
      speed: core ? 0.045 + Math.random() * 0.035 : 0.1 + Math.random() * 0.07,
      phase: Math.random() * Math.PI * 2,
      swirl: core ? 0.35 + Math.random() * 0.35 : 0.85 + Math.random() * 0.85,
      width: core ? 0.15 + Math.random() * 0.07 : 0.04 + Math.random() * 0.05,
      stretch: core ? 1.2 + Math.random() * 0.4 : 1.4 + Math.random() * 0.9,
      weight: core ? 0.16 + Math.random() * 0.1 : 0.22 + Math.random() * 0.16,
      side: Math.random() * 2 - 1,
      turn: (Math.random() - 0.5) * (core ? 0.6 : 1.3),
      spin: (Math.random() - 0.5) * (core ? 0.25 : 0.6),
      seed: Math.random(),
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

  function update(elapsed, atm, deltaTime = 0) {
    const dt = Math.min(Math.max(deltaTime, 0), 0.05);
    gust = Math.max(0, gust - dt * 0.55);

    const level = (intensity - 1) / 1.6; // 0 … 1 over the three clicks
    const g = gust * gust;
    const height = 0.8 + level * 0.36 + g * 0.16;
    const width = 1 + level * 0.5 + g * 0.55;
    const speedScale = 1 + level * 0.22 + g * 0.5;
    // Density: more of the pool is alive with each click.
    const alive = total * (0.62 + 0.38 * level);
    // The whole plume leans one way and back, slowly, like air in a room.
    const bend = Math.sin(elapsed * 0.33) * 0.09 + gust * 0.05 * Math.sin(elapsed * 2.1);

    for (let i = 0; i < total; i += 1) {
      const seed = seeds[i];
      seed.u += dt * seed.speed * speedScale;
      if (seed.u >= 1) {
        seed.u -= 1;
        seed.side = Math.random() * 2 - 1;
        seed.phase = Math.random() * Math.PI * 2;
      }
      const u = seed.u;

      // Fast near the rim, slowing as the smoke cools and thickens.
      const lift = Math.pow(u, 0.9);
      // Narrow where it leaves the cup, wide and loose where it disperses.
      const spread = (0.01 + lift * 0.16) * width;
      const t = elapsed * seed.swirl;
      const curlX =
        Math.sin(lift * 3.4 + t * 1.15 + seed.phase) * spread +
        Math.sin(lift * 7.6 - t * 2.1 + seed.phase * 1.7) * spread * 0.42 +
        seed.side * spread * 0.5;
      const curlZ =
        Math.cos(lift * 3.0 + t * 0.95 + seed.phase * 1.3) * spread * 0.7 +
        Math.cos(lift * 6.4 + t * 1.9 + seed.phase) * spread * 0.3;

      const cx = origin.x + curlX + bend * lift * lift;
      const cy = origin.y + height * lift;
      const cz = origin.z + curlZ - 0.02 * lift;

      // Puffs widen as they rise, but only so far: past the middle of the plume
      // they thin into fine, faint filaments instead of growing into balls.
      const grow = (0.55 + 0.8 * lift) * width;
      const w = seed.width * grow;
      const h = w * seed.stretch;

      const fadeIn = Math.min(1, u / 0.07);
      const fadeOut = Math.pow(1 - u, 1.25);
      const active = Math.min(1, Math.max(0, alive - i));
      const alpha = fadeIn * fadeOut * active * seed.weight;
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
    material.uniforms.uOpacity.value = (0.9 + (1 - night) * 0.62) * (1 + level * 0.22);
  }

  // Clicking the mug thickens the plume: denser, taller, wider, plus a gust.
  function setIntensity(value) {
    const next = Math.max(1, Math.min(2.6, value));
    if (Math.abs(next - intensity) < 0.001) return;
    if (next > intensity) gust = 1;
    intensity = next;
  }

  function setPixelRatio() {
    // The quads are sized in world space, so the plume keeps its shape at any
    // resolution; nothing to rescale.
  }

  function dispose() {
    geometry.dispose();
    material.dispose();
  }

  return { points: mesh, update, setIntensity, setPixelRatio, dispose };
}
