import * as THREE from 'three';

// Crisp antialiasing feeds clean geometry edges into the ordered Bayer dither pass.
export function initRenderer(container) {
  const renderer = new THREE.WebGLRenderer({
    antialias: true,
    alpha: false,
    stencil: false,
    powerPreference: 'high-performance',
  });

  // Allow up to 2x DPR so edges, terminal glyphs, and Bayer cells stay razor-sharp.
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
  renderer.setSize(container.clientWidth || window.innerWidth, container.clientHeight || window.innerHeight, false);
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
