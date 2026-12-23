import * as THREE from 'three';

/**
 * Classifies the visitor's hardware so low-end laptops and phones get a smooth
 * experience (lower pixel fill-rate, lighter water mesh, 30fps cadence) instead
 * of choking on desktop-grade fragment shading.
 */
export function detectRenderQuality(renderer) {
  const coarse = window.matchMedia?.('(pointer: coarse)').matches === true;
  const narrow = window.innerWidth < 760;
  const cores = navigator.hardwareConcurrency || 4;
  const mem = navigator.deviceMemory || 8;

  let gpuName = '';
  try {
    const gl = renderer?.getContext?.();
    const dbg = gl?.getExtension?.('WEBGL_debug_renderer_info');
    if (dbg) gpuName = String(gl.getParameter(dbg.UNMASKED_RENDERER_WEBGL) || '');
  } catch {
    /* ignore blocked extension */
  }

  const isSoftware = /swiftshader|llvmpipe|software|basic render/i.test(gpuName);
  const isIntegrated = /intel|uhd|iris|mali|adreno\s*[3456]|powervr|apple gpu/i.test(gpuName);

  if (isSoftware || coarse || narrow || cores <= 4 || mem <= 4) {
    return {
      tier: 'low',
      maxDpr: isSoftware ? 0.64 : 1.0,
      rippleSegments: isSoftware ? 36 : 56,
      steamCount: 44,
      minFrameInterval: isSoftware ? 1 / 12 : 1 / 30,
    };
  }

  if (isIntegrated || cores <= 6) {
    return {
      tier: 'mid',
      maxDpr: 1.25,
      rippleSegments: 84,
      steamCount: 68,
      minFrameInterval: 1 / 30,
    };
  }

  return {
    tier: 'high',
    maxDpr: 1.5,
    rippleSegments: 112,
    steamCount: 84,
    minFrameInterval: 0,
  };
}

// Keep backbuffer MSAA off since EffectComposer renders into its own lightweight target.
export function initRenderer(container, context) {
  const renderer = new THREE.WebGLRenderer({
    canvas: context?.canvas,
    context,
    antialias: false,
    alpha: false,
    stencil: false,
    powerPreference: 'high-performance',
  });

  const quality = detectRenderQuality(renderer);
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, quality.maxDpr));
  renderer.setSize(
    container.clientWidth || window.innerWidth,
    container.clientHeight || window.innerHeight,
    false,
  );
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.02;

  const canvas = renderer.domElement;
  canvas.setAttribute('aria-hidden', 'true');
  canvas.style.display = 'block';
  canvas.style.width = '100%';
  canvas.style.height = '100%';
  container.appendChild(canvas);

  return renderer;
}

export function initCamera(aspect) {
  const camera = new THREE.PerspectiveCamera(38, aspect, 0.1, 200);
  camera.position.set(1.95, 1.95, 5.6);
  return camera;
}

export function initSceneEnvironment(scene) {
  scene.background = new THREE.Color('#e9f1e8');
  scene.fog = new THREE.FogExp2('#e7efe7', 0.027);
  return scene.fog;
}
