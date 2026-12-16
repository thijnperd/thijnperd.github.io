import * as THREE from 'three';
import { ShaderPass } from 'three/addons/postprocessing/ShaderPass.js';

export const DitherShader = {
  name: 'DitherShader',

  uniforms: {
    tDiffuse: { value: null },
    uResolution: { value: new THREE.Vector2(1, 1) },
    uPixelSize: { value: 1.6 },
    uLevels: { value: 14.0 },
    uStrength: { value: 0.82 },
    uEdgePreserve: { value: 0.72 },
    uVignette: { value: 0.11 },
    uTime: { value: 0 },
  },

  vertexShader: /* glsl */ `
    varying vec2 vUv;
    void main() {
      vUv = uv;
      gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
    }
  `,

  fragmentShader: /* glsl */ `
    uniform sampler2D tDiffuse;
    uniform vec2 uResolution;
    uniform float uPixelSize;
    uniform float uLevels;
    uniform float uStrength;
    uniform float uEdgePreserve;
    uniform float uVignette;
    uniform float uTime;
    varying vec2 vUv;

    // Compact recursive Bayer construction (2×2 → 4×4 → 8×8) without arrays.
    float bayer2(vec2 a) {
      a = floor(a);
      return fract(a.x / 2.0 + a.y * a.y * 0.75);
    }
    #define bayer4(a) (bayer2(0.5 * (a)) * 0.25 + bayer2(a))
    #define bayer8(a) (bayer4(0.5 * (a)) * 0.25 + bayer2(a))

    float luma(vec3 c) {
      return dot(c, vec3(0.2126, 0.7152, 0.0722));
    }

    void main() {
      // Sample at full native resolution so geometry edges and screen text stay crisp
      // instead of blocky/unrendered, while ordered Bayer cells quantise tonal gradients.
      vec3 color = texture2D(tDiffuse, vUv).rgb;

      // Local contrast detection: keep high-contrast micro-detail (terminal glyphs,
      // notebook ink, sharp silhouettes) crisp and unclouded while dithering smooth tones.
      vec2 texel = 1.0 / max(uResolution, vec2(1.0));
      float lC = luma(color);
      float lR = luma(texture2D(tDiffuse, vUv + vec2(texel.x, 0.0)).rgb);
      float lL = luma(texture2D(tDiffuse, vUv - vec2(texel.x, 0.0)).rgb);
      float lU = luma(texture2D(tDiffuse, vUv + vec2(0.0, texel.y)).rgb);
      float lD = luma(texture2D(tDiffuse, vUv - vec2(0.0, texel.y)).rgb);
      float edge = max(max(abs(lC - lR), abs(lC - lL)), max(abs(lC - lU), abs(lC - lD)));
      float detailMask = smoothstep(0.045, 0.22, edge) * uEdgePreserve;

      // Subtle perceptual vignette before quantisation so corners stay clean, not muddy.
      vec2 centred = vUv - 0.5;
      color *= 1.0 - uVignette * dot(centred, centred) * 1.35;

      // Zero-centred 8×8 Bayer threshold matrix on a stable device-pixel cell grid.
      vec2 block = floor(gl_FragCoord.xy / max(uPixelSize, 1.0));
      float threshold = (bayer8(block) + (0.5 / 64.0)) - 0.5;

      float effStrength = uStrength * (1.0 - detailMask * 0.85);
      float effLevels = mix(uLevels, uLevels * 2.2, detailMask);
      vec3 quantized = floor(color * effLevels + threshold * effStrength + 0.5) / effLevels;

      // Preserve razor-sharp edge pixels directly so fine text never clouds up.
      vec3 finalColor = mix(quantized, color, detailMask * 0.65);

      gl_FragColor = vec4(clamp(finalColor, 0.0, 1.0), 1.0);
    }
  `,
};

export function createDitherPass() {
  return new ShaderPass(DitherShader);
}

/**
 * Keeps the ordered Bayer dot grid visually consistent across 1080p, 4K retina and phones.
 */
export function updateDitherUniforms(pass, width, height, dpr) {
  pass.uniforms.uResolution.value.set(width * dpr, height * dpr);
  pass.uniforms.uPixelSize.value = 1.6 * dpr;
}

export function setDitherPixelSize(pass, cssPixels, dpr) {
  pass.uniforms.uPixelSize.value = cssPixels * dpr;
}
