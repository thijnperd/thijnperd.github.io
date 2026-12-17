import * as THREE from 'three';

const MAX_IMPULSES = 4;

const vertexShader = /* glsl */ `
  uniform float uTime;
  uniform vec3 uOrigin;
  uniform vec4 uImpulses[${MAX_IMPULSES}];

  varying vec3 vWorldPosition;
  varying vec3 vNormal;
  varying float vHeight;
  varying float vViewDepth;
  varying float vImpulseGlow;

  float swellWave(vec2 p, vec2 dir, float freq, float speed, float amp, float sharp) {
    float phase = dot(p, dir) * freq - uTime * speed;
    float s = sin(phase);
    if (sharp > 1.0) {
      s = pow(max(0.5 + 0.5 * s, 0.0001), sharp) * 2.0 - 1.0;
    }
    return s * amp;
  }

  float impulseWave(vec2 p, vec4 imp) {
    if (imp.w <= 0.001) return 0.0;
    float age = uTime - imp.z;
    if (age < 0.0 || age > 6.5) return 0.0;

    float d = length(p - imp.xy);
    float front = age * 3.6;
    float distFromFront = d - front;
    float packet = exp(-distFromFront * distFromFront * 0.30);
    float decay = exp(-age * 0.68) * exp(-d * 0.08);
    return sin(distFromFront * 3.0) * packet * decay * 0.055 * imp.w;
  }

  float waveHeight(vec2 p, out float impSum) {
    vec2 d = p - uOrigin.xz;
    float r = length(d);

    // Distance taper keeps the far horizon serene and Moire-free.
    float farFade = exp(-r * 0.015);

    // Four gentle non-orthogonal swells give calm, organic water motion.
    float w1 = swellWave(p, vec2(0.862, 0.507), 0.28, 0.40, 0.044, 1.18);
    float w2 = swellWave(p, vec2(-0.421, 0.907), 0.42, 0.54, 0.028, 1.12);
    float w3 = swellWave(p, vec2(0.242, -0.970), 0.68, 0.68, 0.014, 1.0);
    float w4 = swellWave(p, vec2(-0.928, -0.372), 0.98, 0.82, 0.007, 1.0);

    // Whisper-soft concentric aura ripples beneath the levitating desk.
    float aura = sin(r * 1.65 - uTime * 0.88) * 0.026 * exp(-r * 0.17);
    float auraSub = sin(r * 3.0 - uTime * 1.32 + 1.4) * 0.008 * exp(-r * 0.28);

    impSum = 0.0;
    for (int i = 0; i < ${MAX_IMPULSES}; i++) {
      impSum += impulseWave(p, uImpulses[i]);
    }

    return (w1 + w2 + w3 + w4) * farFade + aura + auraSub + impSum;
  }

  void main() {
    vec3 displaced = position;
    float impSum = 0.0;
    float h0 = waveHeight(position.xz, impSum);
    displaced.y += h0;

    // Tight finite-difference normal over the high-density near-field grid.
    float eps = 0.20;
    float dummyX = 0.0;
    float dummyZ = 0.0;
    float hx = waveHeight(position.xz + vec2(eps, 0.0), dummyX);
    float hz = waveHeight(position.xz + vec2(0.0, eps), dummyZ);
    vec3 normal = normalize(vec3(h0 - hx, eps, h0 - hz));

    vec4 world = modelMatrix * vec4(displaced, 1.0);
    vec4 mvPosition = viewMatrix * world;

    vWorldPosition = world.xyz;
    vNormal = normalize(mat3(modelMatrix) * normal);
    vHeight = displaced.y;
    vViewDepth = -mvPosition.z;
    vImpulseGlow = abs(impSum);

    gl_Position = projectionMatrix * mvPosition;
  }
`;

const fragmentShader = /* glsl */ `
  uniform vec3 uDeep;
  uniform vec3 uShallow;
  uniform vec3 uSky;
  uniform vec3 uSkyMid;
  uniform vec3 uSkyTop;
  uniform vec3 uSunDir;
  uniform vec3 uSunColor;
  uniform float uSunIntensity;
  uniform vec3 uCelestialDir;
  uniform vec3 uCelestialColor;
  uniform float uCelestialPower;
  uniform vec3 uAmbient;
  uniform float uAmbientIntensity;
  uniform vec3 uLightPosA;
  uniform vec3 uLightColorA;
  uniform float uLightPowerA;
  uniform vec3 uLightPosB;
  uniform vec3 uLightColorB;
  uniform float uLightPowerB;
  uniform vec3 uFogColor;
  uniform float uFogDensity;
  uniform float uNight;
  uniform vec3 uOrigin;
  uniform float uTime;
  uniform vec4 uImpulses[${MAX_IMPULSES}];

  varying vec3 vWorldPosition;
  varying vec3 vNormal;
  varying float vHeight;
  varying float vViewDepth;
  varying float vImpulseGlow;

  // Analytical gradient of a directional capillary wave train.
  vec2 waveGrad(vec2 p, vec2 dir, float freq, float speed, float amp) {
    float phase = dot(p, dir) * freq - uTime * speed;
    return dir * (cos(phase) * freq * amp);
  }

  // Smooth per-pixel radial gradient for click ripples (gentle, liquid rings).
  void addImpulseDetail(vec2 p, vec4 imp, inout vec2 grad, inout float crest) {
    if (imp.w <= 0.001) return;
    float age = uTime - imp.z;
    if (age < 0.0 || age > 6.5) return;

    vec2 delta = p - imp.xy;
    float d = length(delta);
    float front = age * 3.6;
    float x = d - front;
    float packet = exp(-x * x * 0.32);
    if (packet < 0.002) return;

    float decay = exp(-age * 0.68) * exp(-d * 0.08);
    float k = 3.2;
    float s = sin(x * k);
    float c = cos(x * k);
    float amp = 0.036 * imp.w * decay;
    float dhdr = amp * packet * (c * k - s * 0.64 * x);
    vec2 radial = delta / max(d, 0.002);

    grad += radial * dhdr;
    crest += max(0.0, s) * packet * decay * imp.w;
  }

  vec3 localGlow(vec3 base, vec3 lightPos, vec3 lightColor, float power, vec3 normal, vec3 viewDir) {
    vec3 toLight = lightPos - vWorldPosition;
    float dist = length(toLight);
    vec3 l = toLight / max(dist, 0.0001);

    float atten = power / (1.0 + dist * dist * 1.15);
    float diffuse = clamp(dot(normal, l), 0.0, 1.0);

    vec3 halfVec = normalize(l + viewDir);
    float specBroad = pow(max(dot(normal, halfVec), 0.0), 22.0);
    float specSharp = pow(max(dot(normal, halfVec), 0.0), 110.0);

    return base + lightColor * atten * (0.09 + diffuse * 0.24 + specBroad * 1.45 + specSharp * 2.6);
  }

  void main() {
    vec2 xz = vWorldPosition.xz;
    vec3 viewDir = normalize(cameraPosition - vWorldPosition);
    vec3 baseNormal = normalize(vNormal);

    // Smoothly attenuate high-frequency ripples with distance so the horizon
    // reflects cleanly without aliasing or dither shimmer.
    float midFade = exp(-vViewDepth * 0.028);
    float fineFade = exp(-vViewDepth * 0.072);

    // Subtle multi-directional capillary ripples (calm glassy pond shimmer).
    vec2 detailGrad = vec2(0.0);
    detailGrad += waveGrad(xz, vec2(0.84, 0.54), 1.85, 0.95, 0.0085) * midFade;
    detailGrad += waveGrad(xz, vec2(-0.56, 0.83), 2.65, 1.18, 0.0058) * midFade;
    detailGrad += waveGrad(xz, vec2(0.32, -0.95), 3.95, 1.45, 0.0034) * fineFade;
    detailGrad += waveGrad(xz, vec2(-0.91, -0.41), 5.60, 1.72, 0.0020) * fineFade;
    detailGrad += waveGrad(xz, vec2(0.66, -0.75), 7.80, 1.95, 0.0012) * fineFade;

    // Gentle radial aura ripple gradient around the desk.
    vec2 rp = xz - uOrigin.xz;
    float r = length(rp);
    vec2 rDir = rp / max(r, 0.002);
    float auraEnv = exp(-r * 0.22) * midFade;
    detailGrad += rDir * (cos(r * 2.1 - uTime * 0.95) * 0.018 * auraEnv);
    detailGrad += rDir * (cos(r * 4.4 - uTime * 1.45 + 0.9) * 0.008 * exp(-r * 0.34) * fineFade);

    // Smooth analytical click impulses.
    float impulseCrest = 0.0;
    for (int i = 0; i < ${MAX_IMPULSES}; i++) {
      addImpulseDetail(xz, uImpulses[i], detailGrad, impulseCrest);
    }

    // Combine macro vertex normal with gentle per-pixel analytical slope.
    vec3 normal = normalize(vec3(
      baseNormal.x - detailGrad.x,
      baseNormal.y,
      baseNormal.z - detailGrad.y
    ));

    float facing = clamp(dot(normal, viewDir), 0.0, 1.0);
    vec3 reflDir = reflect(-viewDir, normal);
    vec3 sunDir = normalize(uSunDir);
    vec3 celDir = normalize(uCelestialDir);

    // Water body color: smooth, calm depth gradient between troughs and crests.
    float heightMix = smoothstep(-0.13, 0.14, vHeight + impulseCrest * 0.04);
    vec3 bodyColor = mix(uDeep, uShallow, heightMix * (0.76 + 0.24 * facing));

    // Gentle directional shading without crushing night colors into flat black.
    float sunDiffuse = clamp(dot(normal, sunDir), 0.0, 1.0);
    vec3 lightFloor = mix(vec3(0.60), uAmbient * (0.74 + 0.26 * uAmbientIntensity), 0.52);
    vec3 waterLit = bodyColor * (lightFloor + uSunColor * sunDiffuse * uSunIntensity * 0.16);

    // Soft backlit subsurface scattering through gentle crests.
    float crestMask = smoothstep(-0.01, 0.10, vHeight);
    float sss = pow(clamp(dot(viewDir, -celDir + normal * 0.45), 0.0, 1.0), 3.0) * crestMask;
    vec3 sssTint = mix(uShallow, uCelestialColor, 0.26);
    waterLit += sssTint * sss * (0.12 + 0.24 * uCelestialPower) * (1.0 - 0.35 * uNight);

    // Reflected sky gradient (horizon -> mid -> zenith) plus soft solar/lunar horizon sheen.
    float reflY = clamp(reflDir.y, 0.0, 1.0);
    vec3 skyRefl = mix(uSky, uSkyMid, smoothstep(0.0, 0.28, reflY));
    skyRefl = mix(skyRefl, uSkyTop, smoothstep(0.24, 0.78, reflY));
    float reflSun = max(dot(reflDir, celDir), 0.0);
    float moonlight = smoothstep(0.32, 1.0, uNight);
    skyRefl += uCelestialColor * pow(reflSun, 8.0) * mix(0.14, 0.025, moonlight) * uCelestialPower;

    // Schlick Fresnel reflection: deeper water below, glassy sky mirror toward the horizon.
    float fresnel = 0.05 + 0.95 * pow(1.0 - facing, 4.0);
    float reflStrength = fresnel * (0.54 + 0.24 * uNight);
    vec3 color = mix(waterLit, skyRefl, clamp(reflStrength, 0.0, 0.86));

    // Dual-lobe celestial glitter path: soft column + delicate wave glints.
    float glitterBroad = pow(reflSun, 26.0) * 0.38;
    float glitterTight = pow(reflSun, 175.0) * 1.35;
    float specFade = 1.0 - smoothstep(14.0, 118.0, vViewDepth);
    float glitter = glitterBroad * mix(1.0, 0.08, moonlight)
                  + glitterTight * specFade * mix(1.0, 0.16, moonlight);
    color += uCelestialColor * glitter * uCelestialPower * (0.8 + 0.28 * uNight);

    // Restrained crest sheen on interactive click ripples.
    float impHighlight = clamp(impulseCrest * 0.36 + vImpulseGlow * 0.35, 0.0, 0.14);
    color += mix(uSky, uLightColorB, 0.45) * impHighlight;

    // Shimmering reflections of the laptop screen and floating geometric orb.
    color = localGlow(color, uLightPosA, uLightColorA, uLightPowerA, normal, viewDir);
    color = localGlow(color, uLightPosB, uLightColorB, uLightPowerB, normal, viewDir);

    // Manual FogExp2 matching THREE.FogExp2 so the sea dissolves cleanly into the horizon.
    float fogFactor = 1.0 - exp(-uFogDensity * uFogDensity * vViewDepth * vViewDepth);
    color = mix(color, uFogColor, clamp(fogFactor, 0.0, 0.985));

    gl_FragColor = vec4(color, 1.0);
  }
`;

// Non-uniform planar grid: ~5x denser around the desk where waves and ripples
// are viewed up close, smoothly stretching to the full horizon radius.
function createWarpedWaterGeometry(size, segments) {
  const geometry = new THREE.PlaneGeometry(2, 2, segments, segments);
  const pos = geometry.attributes.position;
  const half = size * 0.5;

  for (let i = 0; i < pos.count; i += 1) {
    const ux = pos.getX(i);
    const uy = pos.getY(i);
    const wx = Math.sign(ux) * (0.16 * Math.abs(ux) + 0.84 * Math.pow(Math.abs(ux), 3)) * half;
    const wy = Math.sign(uy) * (0.16 * Math.abs(uy) + 0.84 * Math.pow(Math.abs(uy), 3)) * half;
    pos.setXY(i, wx, wy);
  }
  pos.needsUpdate = true;
  geometry.rotateX(-Math.PI / 2);
  geometry.computeBoundingSphere();
  return geometry;
}

export function createRipplePlane({ segments = 190, size = 260 } = {}) {
  const geometry = createWarpedWaterGeometry(size, segments);

  const impulses = Array.from({ length: MAX_IMPULSES }, () => new THREE.Vector4(0, 0, -100, 0));

  const uniforms = {
    uTime: { value: 0 },
    uOrigin: { value: new THREE.Vector3(0, 0, 0) },
    uImpulses: { value: impulses },
    uDeep: { value: new THREE.Color('#0b3a33') },
    uShallow: { value: new THREE.Color('#68bda4') },
    uSky: { value: new THREE.Color('#dcebe4') },
    uSkyMid: { value: new THREE.Color('#a9d3c3') },
    uSkyTop: { value: new THREE.Color('#68b099') },
    uSunDir: { value: new THREE.Vector3(-0.6, 0.8, 0.4) },
    uSunColor: { value: new THREE.Color('#fff3da') },
    uSunIntensity: { value: 2.5 },
    uCelestialDir: { value: new THREE.Vector3(0.2, 0.2, -1) },
    uCelestialColor: { value: new THREE.Color('#fff3da') },
    uCelestialPower: { value: 1.0 },
    uAmbient: { value: new THREE.Color('#d9ece1') },
    uAmbientIntensity: { value: 1.1 },
    uLightPosA: { value: new THREE.Vector3(0, 1.4, 0) },
    uLightColorA: { value: new THREE.Color('#d6f1e5') },
    uLightPowerA: { value: 0.6 },
    uLightPosB: { value: new THREE.Vector3(1, 2.3, 0) },
    uLightColorB: { value: new THREE.Color('#9ff0d6') },
    uLightPowerB: { value: 1.1 },
    uFogColor: { value: new THREE.Color('#e7efe7') },
    uFogDensity: { value: 0.027 },
    uNight: { value: 0 },
  };

  const material = new THREE.ShaderMaterial({
    uniforms,
    vertexShader,
    fragmentShader,
    fog: false,
  });

  const mesh = new THREE.Mesh(geometry, material);
  mesh.frustumCulled = false;
  mesh.renderOrder = -1;

  return { mesh, uniforms, material, geometry, impulses, nextImpulse: 0 };
}

export function triggerRipple(ripple, worldX, worldZ, elapsed, strength = 1.0) {
  const slot = ripple.impulses[ripple.nextImpulse];
  slot.set(worldX, worldZ, elapsed, strength);
  ripple.nextImpulse = (ripple.nextImpulse + 1) % MAX_IMPULSES;
}

export function updateRipple(ripple, atm, lightA, lightB, celestial) {
  const u = ripple.uniforms;
  u.uDeep.value.copy(atm.waterDeep);
  u.uShallow.value.copy(atm.waterShallow);
  u.uSky.value.copy(atm.skyHorizon).lerp(atm.waterSky, 0.35);
  u.uSkyMid.value.copy(atm.skyMid);
  u.uSkyTop.value.copy(atm.skyTop);
  u.uSunColor.value.copy(atm.sunColor);
  u.uSunIntensity.value = atm.sunIntensity;
  if (celestial) {
    u.uSunDir.value.copy(celestial.celestialDir);
    u.uCelestialDir.value.copy(celestial.celestialDir);
    u.uCelestialColor.value.copy(celestial.celestialColor);
    u.uCelestialPower.value = celestial.celestialPower;
  } else {
    u.uSunDir.value.copy(atm.sunPosition).normalize();
  }
  u.uAmbient.value.copy(atm.ambientColor);
  u.uAmbientIntensity.value = atm.ambientIntensity;
  u.uFogColor.value.copy(atm.fog);
  u.uFogDensity.value = atm.fogDensity;
  u.uNight.value = atm.night;

  if (lightA) u.uLightPosA.value.copy(lightA);
  if (lightB) u.uLightPosB.value.copy(lightB);
  u.uLightColorA.value.copy(atm.screenTint);
  const spill = THREE.MathUtils.lerp(0.95, 0.18, THREE.MathUtils.smoothstep(atm.night, 0.32, 1));
  u.uLightPowerA.value = atm.screenLight * spill;
  u.uLightColorB.value.copy(atm.coreTint);
  u.uLightPowerB.value = atm.coreLight * spill;
}
