import { language, projects } from './workshop-copy.js';
import { mountPrintStudio } from './stations.js';
import { t as translate } from './ui/i18n.js';
import { BAYER8 } from './ui/bayer.js';
import { downloadWorkshopFolder, getWorkshopSummary, PROGRESS_KEY, recordCaseStudy, recordGithubClick } from './workshopFolder.js';

function mountWorkPreview(signal) {
  const preview = document.querySelector('.work-preview');
  if (!preview) return;
  const image = preview.querySelector('img');
  const [counter, title] = preview.querySelectorAll('figcaption span');
  const entries = document.querySelectorAll('.work-entry');
  const total = String(entries.length).padStart(2, '0');
  entries.forEach((entry, index) => {
    const show = () => {
      if (!preview.offsetWidth) return; // Narrow layouts show every screenshot inline.
      const source = entry.querySelector('img');
      if (source.src === image.src) return;
      image.src = source.src;
      image.alt = source.alt;
      counter.textContent = String(index + 1).padStart(2, '0') + ' / ' + total;
      title.textContent = entry.querySelector('h3').textContent;
    };
    entry.addEventListener('pointerenter', show, { signal });
    entry.addEventListener('focusin', show, { signal });
  });
}

function parseRgb(str, fallback) {
  const m = /rgba?\((\d+),\s*(\d+),\s*(\d+)/.exec(str || '');
  if (!m) return fallback;
  return [Number(m[1]), Number(m[2]), Number(m[3])];
}

function readThemeColors() {
  const style = getComputedStyle(document.documentElement);
  return {
    paper: parseRgb(style.getPropertyValue('--paper'), [228, 233, 228]),
    ink: parseRgb(style.getPropertyValue('--ink'), [17, 24, 21]),
    accent: parseRgb(style.getPropertyValue('--accent'), [15, 102, 82]),
    night: document.documentElement.dataset.scheme === 'night',
  };
}

function mountDeskReveal(signal) {
  const root = document.querySelector('[data-desk-reveal]');
  if (!root) return;
  const canvas = root.querySelector('[data-desk-dither]');
  const pins = [...root.querySelectorAll('[data-pin]')];
  const legendItems = [...root.querySelectorAll('[data-pin-item]')];
  if (!canvas) return;

  const highlightPin = (id) => {
    pins.forEach((p) => p.classList.toggle('is-active', p.dataset.pin === id));
    legendItems.forEach((li) => li.classList.toggle('is-active', li.dataset.pinItem === id));
  };
  pins.forEach((p) => {
    p.addEventListener('mouseenter', () => highlightPin(p.dataset.pin), { signal });
    p.addEventListener('focus', () => highlightPin(p.dataset.pin), { signal });
    p.addEventListener('click', () => highlightPin(p.dataset.pin), { signal });
    p.addEventListener('mouseleave', () => highlightPin(''), { signal });
    p.addEventListener('blur', () => highlightPin(''), { signal });
  });
  legendItems.forEach((li) => {
    li.addEventListener('mouseenter', () => highlightPin(li.dataset.pinItem), { signal });
    li.addEventListener('mouseleave', () => highlightPin(''), { signal });
  });

  let img = null;

  const paintDither = () => {
    if (!root.open || !img?.naturalWidth || signal.aborted) return;
    // Deliberately coarse 176px halftone so the desk silhouette and palette read artistically
    // without exposing exact photographic detail.
    const w = 176;
    const h = Math.round((w * img.naturalHeight) / Math.max(1, img.naturalWidth));
    canvas.width = w;
    canvas.height = h;
    const ctx = canvas.getContext('2d', { willReadFrequently: true });
    if (!ctx) return;
    ctx.save();
    ctx.filter = 'blur(1.1px) contrast(1.08)';
    ctx.drawImage(img, 0, 0, w, h);
    ctx.restore();
    const frame = ctx.getImageData(0, 0, w, h);
    const d = frame.data;
    const { paper, ink, accent, night } = readThemeColors();
    const dark = night ? paper : ink;
    const light = night ? ink : paper;

    for (let y = 0; y < h; y += 1) {
      const by = (y & 7) * 8;
      for (let x = 0; x < w; x += 1) {
        const i = (y * w + x) * 4;
        const r = d[i];
        const g = d[i + 1];
        const b = d[i + 2];
        const rawLuma = (0.2126 * r + 0.7152 * g + 0.0722 * b) / 255;
        const luma = Math.min(1, Math.max(0, (rawLuma - 0.14) / 0.74));
        const th = BAYER8[by + (x & 7)];
        const isWarmRed = r > g + 36 && r > b + 36;
        const c = isWarmRed && luma + (th - 0.5) * 0.45 > 0.3
          ? accent
          : luma > th * 0.9 + 0.05
            ? light
            : dark;
        d[i] = c[0];
        d[i + 1] = c[1];
        d[i + 2] = c[2];
        d[i + 3] = 255;
      }
    }
    ctx.putImageData(frame, 0, 0);
  };

  const load = () => {
    if (!root.open) return;
    if (img) return paintDither();
    img = new Image();
    img.decoding = 'async';
    img.onload = paintDither;
    img.src = '/desk.webp';
  };

  root.addEventListener('toggle', load, { signal });
  load();
  window.addEventListener('thijnperd:themechange', paintDither, { signal });
}

function mountDrawerFlow(signal) {
  const canvas = document.querySelector('[data-drawer-flow]');
  if (!canvas) return;
  const ctx = canvas.getContext('2d');
  if (!ctx) return;

  const reduced = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
  const w = canvas.width;
  const h = canvas.height;
  const particles = Array.from({ length: 34 }, (_, i) => ({
    x: ((i * 73) % w),
    y: ((i * 41) % h),
    len: 0,
  }));

  let raf = 0;
  let visible = false;
  let t = 0;

  const drawStep = (clearBg = false) => {
    if (clearBg) {
      ctx.clearRect(0, 0, w, h);
    } else {
      ctx.fillStyle = 'rgba(128, 128, 128, 0.08)';
      ctx.globalCompositeOperation = 'destination-out';
      ctx.fillRect(0, 0, w, h);
      ctx.globalCompositeOperation = 'source-over';
    }
    const accent = getComputedStyle(document.documentElement).getPropertyValue('--accent').trim() || '#0f6652';
    ctx.strokeStyle = accent;
    ctx.lineWidth = 1.25;
    ctx.beginPath();
    for (const p of particles) {
      const angle = Math.sin(p.x * 0.032 + t) * 1.4 + Math.cos(p.y * 0.045 - t * 0.7) * 1.1;
      const nx = p.x + Math.cos(angle) * 2.1;
      const ny = p.y + Math.sin(angle) * 2.1;
      ctx.moveTo(p.x, p.y);
      ctx.lineTo(nx, ny);
      p.x = (nx + w) % w;
      p.y = (ny + h) % h;
    }
    ctx.stroke();
  };

  if (reduced) {
    drawStep(true);
    for (let k = 0; k < 22; k += 1) {
      t += 0.05;
      drawStep(false);
    }
    return;
  }

  const loop = () => {
    if (signal.aborted || !visible) {
      raf = 0;
      return;
    }
    t += 0.015;
    drawStep(false);
    raf = requestAnimationFrame(loop);
  };

  const io = new IntersectionObserver((records) => {
    visible = records.some((r) => r.isIntersecting);
    if (visible && !raf && !signal.aborted) raf = requestAnimationFrame(loop);
  });
  io.observe(canvas);
  signal.addEventListener(
    'abort',
    () => {
      io.disconnect();
      if (raf) cancelAnimationFrame(raf);
    },
    { once: true },
  );
}

function mountPierreTurntable(signal) {
  const display = document.querySelector('[data-pierre-turntable]');
  if (!display) return;
  const ctx2d = display.getContext('2d', { willReadFrequently: true });
  if (!ctx2d) return;

  const modeBtns = [...document.querySelectorAll('[data-pierre-mode]')];
  let dithered = false;
  let angleDeg = 28;
  let dragging = false;
  let lastX = 0;
  let visible = false;
  let raf = 0;
  let disposed = false;

  let threeState = null;
  let loading = false;
  let fallbackImg = null;

  const setMode = (mode) => {
    dithered = mode === 'bayer';
    modeBtns.forEach((b) => b.setAttribute('aria-pressed', String(b.dataset.pierreMode === mode)));
    renderFrame();
  };
  modeBtns.forEach((b) => b.addEventListener('click', () => setMode(b.dataset.pierreMode), { signal }));

  display.addEventListener(
    'pointerdown',
    (e) => {
      dragging = true;
      lastX = e.clientX;
      try {
        display.setPointerCapture(e.pointerId);
      } catch {
        /* ignore */
      }
    },
    { signal },
  );
  display.addEventListener(
    'pointermove',
    (e) => {
      if (!dragging) return;
      const dx = e.clientX - lastX;
      lastX = e.clientX;
      angleDeg = (angleDeg + dx * 0.9) % 360;
      renderFrame();
    },
    { signal },
  );
  ['pointerup', 'pointercancel'].forEach((ev) => {
    display.addEventListener(
      ev,
      () => {
        dragging = false;
      },
      { signal },
    );
  });

  function applyBayerToDisplay() {
    const w = display.width;
    const h = display.height;
    const imgData = ctx2d.getImageData(0, 0, w, h);
    const d = imgData.data;
    const { paper, ink, accent, night } = readThemeColors();
    const dark = night ? paper : ink;
    const light = night ? ink : paper;
    const px = 2;

    for (let y = 0; y < h; y += 1) {
      const by = (Math.floor(y / px) & 7) * 8;
      for (let x = 0; x < w; x += 1) {
        const i = (y * w + x) * 4;
        if (d[i + 3] < 32) continue;
        const th = BAYER8[by + (Math.floor(x / px) & 7)];
        const luma = (0.2126 * d[i] + 0.7152 * d[i + 1] + 0.0722 * d[i + 2]) / 255;
        let out;
        if (luma > 0.78) {
          out = light;
        } else if (d[i + 2] > d[i] + 35 && luma > th * 0.5 + 0.16) {
          out = accent;
        } else {
          out = luma > th * 0.7 + 0.12 ? light : dark;
        }
        d[i] = out[0];
        d[i + 1] = out[1];
        d[i + 2] = out[2];
        d[i + 3] = 255;
      }
    }
    ctx2d.putImageData(imgData, 0, 0);
  }

  function renderFrame() {
    if (disposed || signal.aborted) return;
    const w = display.width;
    const h = display.height;
    ctx2d.clearRect(0, 0, w, h);

    if (threeState) {
      threeState.model.rotation.y = angleDeg * Math.PI / 180;
      threeState.renderer.render(threeState.scene, threeState.camera);
      ctx2d.drawImage(threeState.renderer.domElement, 0, 0, w, h);
    } else if (fallbackImg?.complete) {
      const scale = Math.min((w * 0.76) / fallbackImg.naturalWidth, (h * 0.84) / fallbackImg.naturalHeight);
      const dw = fallbackImg.naturalWidth * scale;
      const dh = fallbackImg.naturalHeight * scale;
      ctx2d.drawImage(fallbackImg, (w - dw) / 2, (h - dh) / 2, dw, dh);
    }
    if (dithered) applyBayerToDisplay();
  }

  const reduced = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
  const tick = () => {
    if (disposed || signal.aborted || !visible) {
      raf = 0;
      return;
    }
    if (!dragging && !reduced) {
      angleDeg = (angleDeg + 0.35) % 360;
      renderFrame();
    }
    raf = requestAnimationFrame(tick);
  };

  async function initStage() {
    if (loading || threeState || fallbackImg || disposed || signal.aborted) return;
    loading = true;
    try {
      if (document.documentElement.classList.contains('no-webgl')) throw new Error('Use printed Pierre');
      const [THREE, { PLYLoader }, response] = await Promise.all([
        import('three'), import('three/addons/loaders/PLYLoader.js'),
        fetch('/Little%20Pierre/3D/Little-Pierre-Sitting-v3.ply', { signal }),
      ]);
      if (!response.ok) throw new Error('Pierre preview unavailable');
      const data = await response.arrayBuffer();
      if (disposed || signal.aborted) return;
      // The coloured preview is baked from the download by scripts/bake-pierre-preview.mjs.
      const geometry = new PLYLoader().parse(data);
      geometry.computeVertexNormals();
      geometry.computeBoundingBox();
      const { min, max } = geometry.boundingBox;
      const height = max.y - min.y;
      geometry.translate(0, -(max.y + min.y) / 2, 0);
      const model = new THREE.Mesh(geometry, new THREE.MeshStandardMaterial({ vertexColors: true, roughness: .52 }));
      const scene = new THREE.Scene();
      scene.add(model);
      // Fit the whole sweep of the toes as the print rotates around its upright axis.
      const aspect = display.width / display.height;
      const radius = Math.hypot(Math.max(-min.x, max.x), Math.max(-min.z, max.z));
      const half = Math.max(height / 2 + radius * .12, radius / aspect) * 1.08;
      const camera = new THREE.OrthographicCamera(-half * aspect, half * aspect, half, -half, 1, 400);
      camera.position.set(0, 24, 200);
      camera.lookAt(0, 0, 0);

      scene.add(new THREE.AmbientLight('#ffffff', 1.25));
      const key = new THREE.DirectionalLight('#fff5e4', 2.2);
      key.position.set(3, 5, 4);
      scene.add(key);
      const rim = new THREE.DirectionalLight('#9fd4ff', 0.9);
      rim.position.set(-3, 2, -3);
      scene.add(rim);

      const renderer = new THREE.WebGLRenderer({ alpha: true, antialias: true });
      renderer.setSize(display.width, display.height, false);
      threeState = { renderer, scene, camera, model };
      renderFrame();
      if (visible && !raf) raf = requestAnimationFrame(tick);
    } catch {
      if (signal.aborted) return;
      fallbackImg = new Image();
      fallbackImg.onload = renderFrame;
      fallbackImg.src = '/Little%20Pierre/mascot-sitting.png';
    }
  }

  const io = new IntersectionObserver(
    (records) => {
      visible = records.some((r) => r.isIntersecting);
      if (visible) {
        initStage();
        if (!raf && threeState) raf = requestAnimationFrame(tick);
      }
    },
    { rootMargin: '220px 0px' },
  );
  io.observe(display);
  window.addEventListener('thijnperd:themechange', renderFrame, { signal });

  signal.addEventListener(
    'abort',
    () => {
      disposed = true;
      io.disconnect();
      if (raf) cancelAnimationFrame(raf);
      if (threeState) {
        threeState.scene.traverse((obj) => {
          if (obj.geometry) obj.geometry.dispose();
          if (obj.material) {
            if (Array.isArray(obj.material)) obj.material.forEach((m) => m.dispose());
            else obj.material.dispose();
          }
        });
        threeState.renderer.dispose();
        threeState = null;
      }
    },
    { once: true },
  );
}

function mountTakeHome(t, signal) {
  const logStops = document.querySelectorAll('[data-log-stop]');
  const manifests = [...document.querySelectorAll('[data-workshop-manifest]')];
  const downloadBtns = [...document.querySelectorAll('[data-workshop-download]')];
  const statuses = [...document.querySelectorAll('[data-workshop-status]')];
  const morningBtn = document.querySelector('[data-back-morning]');

  const renderManifest = () => {
    const s = getWorkshopSummary();
    for (const stop of logStops) {
      const opened = s.studies.includes(stop.dataset.logStop);
      stop.classList.toggle('is-opened', opened);
      const label = stop.title + (opened ? t(' · Opened', ' · Geopend', ' · Geöffnet') : '');
      stop.setAttribute('aria-label', label);
    }
    for (const ul of manifests) {
      ul.innerHTML = `
        <li><span>${t('Case studies opened', 'Geopende casestudy’s', 'Geöffnete Fallstudien')}</span><strong>${s.studies.length} / ${projects.length}</strong></li>
        <li><span>${t('GitHub link clicks', 'Klikken op GitHub-links', 'Klicks auf GitHub-Links')}</span><strong>${s.githubClicks}</strong></li>
        <li><span>${t('Dither Studio print', 'Dither Studio-afdruk', 'Dither-Studio-Druck')}</span><strong>${s.savedPrint ? s.savedPrint.algorithm : t('Sea chart', 'Zeekaart', 'Seekarte')}</strong></li>
        <li><span>${t('Notebook sketch', 'Notitieboekschets', 'Notizbuch-Skizze')}</span><strong>${s.hasSketch ? `${s.sketchStrokes} ${t('strokes', 'lijnen', 'Striche')}` : t('Optional', 'Optioneel', 'Optional')}</strong></li>
        <li><span>${t('Plain files', 'Platte bestanden', 'Klartext-Dateien')}</span><strong>${s.noteCount} .md + Bayer HTML</strong></li>
      `;
    }
  };
  renderManifest();
  window.addEventListener('thijnperd:workshopchange', renderManifest, { signal });
  window.addEventListener('storage', event => {
    if (event.key === PROGRESS_KEY || event.key === null) renderManifest();
  }, { signal });
  window.addEventListener('pageshow', renderManifest, { signal });

  for (const btn of downloadBtns) {
    btn.addEventListener(
      'click',
      async () => {
        btn.disabled = true;
        try {
          const res = await downloadWorkshopFolder();
          const msg = t(
            `Packaged ${res.fileCount} files locally (thijns-workshop.zip) ✓`,
            `${res.fileCount} bestanden lokaal verpakt (thijns-workshop.zip) ✓`,
            `${res.fileCount} Dateien lokal gepackt (thijns-workshop.zip) ✓`,
          );
          statuses.forEach((el) => {
            el.textContent = msg;
          });
        } finally {
          btn.disabled = false;
        }
      },
      { signal },
    );
  }

  if (morningBtn) {
    morningBtn.addEventListener(
      'click',
      () => {
        window.dispatchEvent(new CustomEvent('thijnperd:settime', { detail: 0.275 }));
      },
      { signal },
    );
  }
}

export function mountWorkshop(signal) {
  const t = language(document.documentElement.lang);
  const study = location.pathname.match(/\/work\/([^/]+)/)?.[1];
  const sections = document.querySelector('.case-sections');
  const essay = location.pathname.match(/\/writing\/([^/]+)/)?.[1];

  if (sections && (study || essay)) {
    const route = document.documentElement.lang;
    const prefix = ['nl', 'de'].includes(route) ? '/' + route : '';
    const links = document.createElement('nav');
    links.className = 'island-links';
    const go = (href, text) => {
      const link = document.createElement('a');
      link.href = prefix + href;
      link.textContent = text;
      links.append(link);
      return link;
    };
    const back = study && projects.some(([slug]) => slug === study)
      ? go('/#island-' + study, t('Back to the island', 'Terug naar het eiland', 'Zurück zur Insel'))
      : go('/#map', t('Island map', 'Eilandkaart', 'Inselkarte'));
    const thumb = new Image();
    thumb.src = '/sea-chart.svg';
    thumb.alt = '';
    back.prepend(thumb);
    go('/#work', t('Selected work', 'Geselecteerd werk', 'Ausgewählte Projekte'));
    const related = [
      ['dithering-the-hero', 'writing.w2Title', [0]],
      ['little-pierre', 'writing.w4Title', [1]],
      ['school-planner-distribution', 'writing.w1Title', [3]],
      ['plain-files', 'writing.w3Title', [2, 4]],
    ];
    for (const [slug, title, indices] of related) {
      if (essay === slug) for (const i of indices) go('/work/' + projects[i][0] + '/', projects[i][1] + ' →');
      if (indices.some((i) => projects[i][0] === study)) go('/writing/' + slug + '/', translate(title) + ' →');
    }
    sections.before(links);
  }

  if (sections && projects.some(([slug]) => slug === study)) {
    recordCaseStudy(study);
  }
  if (sections && study === 'dither-studio') {
    const demo = document.createElement('div');
    demo.id = 'demo';
    sections.before(demo);
    mountPrintStudio(demo, t, signal);
  }

  mountWorkPreview(signal);
  mountDeskReveal(signal);
  mountDrawerFlow(signal);
  mountPierreTurntable(signal);
  mountTakeHome(t, signal);

  function countGithubLink(event) {
    if (event.type === 'auxclick' && event.button !== 1) return;
    const link = event.target.closest('a[href^="https://"]');
    if (!link || link.classList.contains('made-by')) return;
    if (link.hostname === 'github.com' || link.hostname.endsWith('.github.io')) recordGithubClick();
  }
  document.addEventListener('click', countGithubLink, { signal });
  document.addEventListener('auxclick', countGithubLink, { signal });
}
