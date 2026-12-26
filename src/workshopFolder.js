import { WORKSHOP_NOTES } from './workshopData.js';
import { projects } from './workshop-copy.js';
import { htmlUrl, links } from '../links.js';

const SESSION_KEY = 'thijnperd:workshop-session:v1';
export const PROGRESS_KEY = 'thijnperd:workshop-progress:v1';
const SKETCH_KEY = 'thijnperd:notebook-sketch:v1';

const encoder = new TextEncoder();

// Only the project slugs and a count persist. Keep the much larger print session-only.
let progress = { studies: [], githubClicks: 0 };
let memoryOnly = false;
function readProgress() {
  if (memoryOnly) return progress;
  try {
    const data = JSON.parse(localStorage.getItem(PROGRESS_KEY));
    progress = {
      studies: projects.map(([slug]) => slug).filter(slug => Array.isArray(data?.studies) && data.studies.includes(slug)),
      githubClicks: Number.isSafeInteger(data?.githubClicks) && data.githubClicks > 0 ? data.githubClicks : 0,
    };
  } catch {
    // Private browsing may disable storage.
  }
  return progress;
}

function writeProgress(next) {
  progress = next;
  try {
    localStorage.setItem(PROGRESS_KEY, JSON.stringify(next));
  } catch {
    // Keep counting in this tab if storage is unavailable.
    memoryOnly = true;
  }
  window.dispatchEvent(new CustomEvent('thijnperd:workshopchange'));
}

export function recordCaseStudy(slug) {
  const current = readProgress();
  if (!current.studies.includes(slug)) {
    writeProgress({ ...current, studies: [...current.studies, slug] });
  }
}

export function recordGithubClick() {
  const current = readProgress();
  writeProgress({ ...current, githubClicks: current.githubClicks + 1 });
}

let savedPrint = null;
try {
  savedPrint = JSON.parse(sessionStorage.getItem(SESSION_KEY))?.savedPrint ?? null;
} catch { /* use the default sea chart */ }

export function saveDitherPrint({ dataUrl, algorithm, palette, settings } = {}) {
  if (!dataUrl) return;
  savedPrint = {
    dataUrl,
    algorithm: algorithm || 'bayer8',
    palette: palette || 'bw',
    settings: settings || null,
    savedAt: new Date().toISOString(),
  };
  try {
    sessionStorage.setItem(SESSION_KEY, JSON.stringify({ savedPrint }));
  } catch { /* keep the in-memory print */ }
  window.dispatchEvent(new CustomEvent('thijnperd:workshopchange'));
}

export function readStoredSketchStrokes() {
  try {
    const raw = localStorage.getItem(SKETCH_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

export function getWorkshopSummary() {
  const strokes = readStoredSketchStrokes();
  return {
    ...readProgress(),
    savedPrint,
    hasSketch: strokes.length > 0,
    sketchStrokes: strokes.length,
    noteCount: WORKSHOP_NOTES.length,
  };
}

function sketchToSvg(strokes) {
  const W = 640;
  const H = 880;
  const dots = [];
  for (let y = 44; y <= H - 44; y += 28) {
    for (let x = 52; x <= W - 40; x += 28) {
      dots.push(`<circle cx="${x}" cy="${y}" r="1.15" fill="#9c8d74" opacity="0.48"/>`);
    }
  }
  const paths = strokes
    .filter((s) => Array.isArray(s) && s.length > 0)
    .map((stroke) => {
      if (stroke.length === 1) {
        const [u, v] = stroke[0];
        return `<circle cx="${(u * W).toFixed(1)}" cy="${((1 - v) * H).toFixed(1)}" r="2.4" fill="#1d1b18"/>`;
      }
      const d = stroke
        .map(([u, v], idx) => `${idx === 0 ? 'M' : 'L'}${(u * W).toFixed(1)} ${((1 - v) * H).toFixed(1)}`)
        .join(' ');
      return `<path d="${d}" fill="none" stroke="#1d1b18" stroke-width="4.4" stroke-linecap="round" stroke-linejoin="round" opacity="0.92"/>`;
    })
    .join('\n  ');

  return `<?xml version="1.0" encoding="UTF-8"?>
<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${W} ${H}" width="${W}" height="${H}">
  <rect width="${W}" height="${H}" fill="#f2ebdb"/>
  <g>${dots.join('')}</g>
  ${paths}
</svg>
`;
}

// IEEE 802.3 CRC-32 lookup table for valid uncompressed STORE ZIP entries.
const CRC_TABLE = (() => {
  const table = new Uint32Array(256);
  for (let i = 0; i < 256; i += 1) {
    let c = i;
    for (let k = 0; k < 8; k += 1) {
      c = (c & 1) ? (0xedb88320 ^ (c >>> 1)) : (c >>> 1);
    }
    table[i] = c >>> 0;
  }
  return table;
})();

function crc32(bytes) {
  let crc = 0xffffffff;
  for (let i = 0; i < bytes.length; i += 1) {
    crc = CRC_TABLE[(crc ^ bytes[i]) & 0xff] ^ (crc >>> 8);
  }
  return (crc ^ 0xffffffff) >>> 0;
}

function dosTimeDate(date = new Date()) {
  const yr = Math.max(1980, date.getFullYear()) - 1980;
  const dosDate = (yr << 9) | ((date.getMonth() + 1) << 5) | date.getDate();
  const dosTime = (date.getHours() << 11) | (date.getMinutes() << 5) | (date.getSeconds() >> 1);
  return { dosTime, dosDate };
}

export function buildZip(entries) {
  const localParts = [];
  const centralParts = [];
  let offset = 0;
  const { dosTime, dosDate } = dosTimeDate();

  for (const entry of entries) {
    const nameBytes = encoder.encode(entry.name);
    const dataBytes = entry.data instanceof Uint8Array ? entry.data : encoder.encode(String(entry.data));
    const crc = crc32(dataBytes);
    const size = dataBytes.length;

    const lfh = new Uint8Array(30 + nameBytes.length);
    const lv = new DataView(lfh.buffer);
    lv.setUint32(0, 0x04034b50, true);
    lv.setUint16(4, 20, true);
    lv.setUint16(6, 0x0800, true); // UTF-8 filename flag
    lv.setUint16(8, 0, true); // STORE
    lv.setUint16(10, dosTime, true);
    lv.setUint16(12, dosDate, true);
    lv.setUint32(14, crc, true);
    lv.setUint32(18, size, true);
    lv.setUint32(22, size, true);
    lv.setUint16(26, nameBytes.length, true);
    lv.setUint16(28, 0, true);
    lfh.set(nameBytes, 30);

    localParts.push(lfh, dataBytes);

    const cdh = new Uint8Array(46 + nameBytes.length);
    const cv = new DataView(cdh.buffer);
    cv.setUint32(0, 0x02014b50, true);
    cv.setUint16(4, 20, true);
    cv.setUint16(6, 20, true);
    cv.setUint16(8, 0x0800, true);
    cv.setUint16(10, 0, true);
    cv.setUint16(12, dosTime, true);
    cv.setUint16(14, dosDate, true);
    cv.setUint32(16, crc, true);
    cv.setUint32(20, size, true);
    cv.setUint32(24, size, true);
    cv.setUint16(28, nameBytes.length, true);
    cv.setUint16(30, 0, true);
    cv.setUint16(32, 0, true);
    cv.setUint16(34, 0, true);
    cv.setUint16(36, 0, true);
    cv.setUint32(38, 0, true);
    cv.setUint32(42, offset, true);
    cdh.set(nameBytes, 46);

    centralParts.push(cdh);
    offset += lfh.length + dataBytes.length;
  }

  let centralSize = 0;
  for (const part of centralParts) centralSize += part.length;

  const eocd = new Uint8Array(22);
  const ev = new DataView(eocd.buffer);
  ev.setUint32(0, 0x06054b50, true);
  ev.setUint16(4, 0, true);
  ev.setUint16(6, 0, true);
  ev.setUint16(8, entries.length, true);
  ev.setUint16(10, entries.length, true);
  ev.setUint32(12, centralSize, true);
  ev.setUint32(16, offset, true);
  ev.setUint16(20, 0, true);

  return new Blob([...localParts, ...centralParts, eocd], { type: 'application/zip' });
}

function dataUrlToBytes(dataUrl) {
  const comma = dataUrl.indexOf(',');
  if (comma === -1) return null;
  const bin = atob(dataUrl.slice(comma + 1));
  const bytes = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i += 1) bytes[i] = bin.charCodeAt(i);
  return bytes;
}

function offlinePocketHtml(summary, clockText, phase) {
  const projectRows = projects
    .map(([slug, name, repo, url]) => {
      const visited = summary.studies.includes(slug) ? ' (case study opened)' : '';
      const study = `${links.site}/work/${slug}/`;
      const resources = [`<a href="${htmlUrl(study)}">Case study</a>`];
      if (url) resources.push(`<a href="${htmlUrl(url)}">${slug === 'w3plan' ? 'Walkthrough' : 'Demo'}</a>`);
      if (repo) resources.push(`<a href="${htmlUrl(repo)}">${slug === 'w3plan' ? 'Installers' : 'GitHub'}</a>`);
      return `<li><strong>${name}</strong>${visited} — ${resources.join(' · ')}</li>`;
    })
    .join('\n      ');

  const noteCards = WORKSHOP_NOTES.map(
    (note) => `<article class="card">
      <h3>${note.title}</h3>
      <pre>${note.body.replace(/&/g, '&amp;').replace(/</g, '&lt;')}</pre>
    </article>`,
  ).join('\n    ');

  return `<!doctype html>
<html lang="en">
<head>
  <meta charset="utf-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1" />
  <title>Thijn's Workshop — Offline Edition</title>
  <style>
    body { margin: 0; font: 16px/1.6 system-ui, -apple-system, sans-serif; background: #e4e9e4; color: #111815; padding: clamp(1.2rem, 4vw, 3.5rem); }
    main { max-width: 56rem; margin: auto; }
    h1 { font-size: clamp(2rem, 4vw, 3.2rem); letter-spacing: -0.03em; margin: 0 0 .5rem; }
    h2 { margin: 2.5rem 0 .8rem; font-size: 1.35rem; border-top: 1px solid #11181529; padding-top: 1.4rem; }
    .meta { font: 13px/1.5 ui-monospace, monospace; color: #3f5049; margin-bottom: 1.5rem; }
    a { color: #0f6652; }
    ul { padding-left: 1.25rem; }
    .grid { display: grid; grid-template-columns: repeat(auto-fit, minmax(260px, 1fr)); gap: 1rem; }
    .card { background: #f4f7f4; border: 1px solid #1118151f; padding: 1rem; border-radius: 8px; }
    .card h3 { margin: 0 0 .5rem; font-size: 1rem; }
    pre { white-space: pre-wrap; font: 12px/1.45 ui-monospace, monospace; margin: 0; color: #2b3832; }
  </style>
</head>
<body>
  <main>
    <h1>Thijn Köhne — Workshop Archive</h1>
    <p class="meta">Packaged locally at ${clockText} (${phase}) · Works completely offline via file://</p>
    <p>Everything you made or explored in this portfolio belongs to you in plain files: Markdown notes with wikilinks, a Dither Studio recipe, a standalone Bayer 8×8 experiment, and any sketch you drew on the desk.</p>
    <h2>Projects</h2>
    <ul>
      ${projectRows}
    </ul>
    <h2>Included Files</h2>
    <ul>
      <li><a href="experiments/bayer-dithering.html">experiments/bayer-dithering.html</a> — interactive 8×8 Bayer playground</li>
      <li><a href="prints/dither-recipe.json">prints/dither-recipe.json</a> — Dither Studio recipe</li>
      ${summary.hasSketch ? '<li><a href="sketches/my-drawing.svg">sketches/my-drawing.svg</a> — your notebook sketch</li>' : ''}
    </ul>
    <h2>Notes</h2>
    <div class="grid">
      ${noteCards}
    </div>
  </main>
</body>
</html>
`;
}

const BAYER_EXPERIMENT_HTML = `<!doctype html>
<html lang="en">
<head>
  <meta charset="utf-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1" />
  <title>8×8 Bayer Dithering — Standalone Experiment</title>
  <style>
    body { margin: 0; font: 15px/1.55 system-ui, sans-serif; background: #101715; color: #eaf1ec; padding: 2rem; }
    main { max-width: 54rem; margin: auto; display: grid; gap: 1.5rem; }
    h1 { margin: 0; letter-spacing: -0.02em; }
    .controls { display: flex; flex-wrap: wrap; gap: 1.25rem; font: 13px ui-monospace, monospace; background: #17221f; padding: 1rem; border-radius: 8px; }
    label { display: grid; gap: .35rem; }
    canvas { width: 100%; height: auto; image-rendering: pixelated; border-radius: 8px; border: 1px solid #ffffff22; }
  </style>
</head>
<body>
  <main>
    <h1>8×8 Bayer Threshold Playground</h1>
    <div class="controls">
      <label>Pixel block: <span id="px-val">3</span>px <input id="px" type="range" min="1" max="8" value="3"></label>
      <label>Palette levels: <span id="lv-val">4</span> <input id="lv" type="range" min="2" max="12" value="4"></label>
      <label>Dither strength: <span id="st-val">0.90</span> <input id="st" type="range" min="0" max="1.2" step="0.05" value="0.90"></label>
    </div>
    <canvas id="out" width="480" height="270"></canvas>
  </main>
  <script>
    const B8 = [
      0,48,12,60,3,51,15,63, 32,16,44,28,35,19,47,31,
      8,56,4,52,11,59,7,55, 40,24,36,20,43,27,39,23,
      2,50,14,62,1,49,13,61, 34,18,46,30,33,17,45,29,
      10,58,6,54,9,57,5,53, 42,26,38,22,41,25,37,21
    ].map(n => (n + 0.5) / 64 - 0.5);
    const canvas = document.getElementById('out');
    const ctx = canvas.getContext('2d');
    const pxIn = document.getElementById('px');
    const lvIn = document.getElementById('lv');
    const stIn = document.getElementById('st');
    function draw() {
      const px = Number(pxIn.value), lv = Number(lvIn.value), st = Number(stIn.value);
      document.getElementById('px-val').textContent = px;
      document.getElementById('lv-val').textContent = lv;
      document.getElementById('st-val').textContent = st.toFixed(2);
      const w = canvas.width, h = canvas.height;
      const img = ctx.createImageData(w, h);
      const d = img.data;
      for (let y = 0; y < h; y++) {
        for (let x = 0; x < w; x++) {
          const u = x / w, v = y / h;
          const sun = Math.max(0, 1 - Math.hypot(u - 0.68, (v - 0.42) * (h / w)) * 3.2);
          const horizon = v > 0.62 ? 0.12 + 0.2 * Math.sin(u * 18 + v * 28) * (1 - v) : 0;
          const r0 = Math.min(1, 0.08 + (1 - v) * 0.45 + sun * 0.72 + horizon * 0.2);
          const g0 = Math.min(1, 0.15 + (1 - v) * 0.42 + sun * 0.45 + horizon * 0.4);
          const b0 = Math.min(1, 0.22 + (1 - v) * 0.36 + sun * 0.18 + horizon * 0.45);
          const bx = Math.floor(x / px) & 7, by = Math.floor(y / px) & 7;
          const th = B8[by * 8 + bx] * st;
          const i = (y * w + x) * 4;
          d[i] = Math.max(0, Math.min(255, Math.round((Math.floor(r0 * (lv - 1) + th + 0.5) / (lv - 1)) * 255)));
          d[i+1] = Math.max(0, Math.min(255, Math.round((Math.floor(g0 * (lv - 1) + th + 0.5) / (lv - 1)) * 255)));
          d[i+2] = Math.max(0, Math.min(255, Math.round((Math.floor(b0 * (lv - 1) + th + 0.5) / (lv - 1)) * 255)));
          d[i+3] = 255;
        }
      }
      ctx.putImageData(img, 0, 0);
    }
    [pxIn, lvIn, stIn].forEach(el => el.addEventListener('input', draw));
    draw();
  </script>
</body>
</html>
`;

export async function downloadWorkshopFolder() {
  const summary = getWorkshopSummary();
  const strokes = readStoredSketchStrokes();
  const phase = document.documentElement.dataset.phase || 'day';
  const clockText = document.querySelector('[data-sky-clock]')?.textContent?.trim() || '12:00';

  const entries = [];

  const visitedLine = summary.studies.length
    ? summary.studies.join(', ')
    : 'none opened yet (all 5 project notes are still included below)';

  const readme = `# Thijn's Workshop — Personal Visit Archive

Packaged locally in your browser at ${clockText} (${phase}). No account, no server upload.

- Case studies opened on this browser: ${visitedLine}
- GitHub link clicks: ${summary.githubClicks}
- Custom Dither Studio print: ${summary.savedPrint ? `yes (${summary.savedPrint.algorithm})` : 'default sea chart included'}
- Notebook sketch included: ${strokes.length ? `yes (${strokes.length} strokes)` : 'not drawn yet — open the notebook on the desk to draw one'}
- 3D Printable Little Pierre STL (29 MB, linked separately to keep this zip light): ${links.site}/Little%20Pierre/3D/Little-Pierre-Sitting-v3.stl

## Contents

- \`index.html\` — offline pocket edition of the portfolio
- \`notes/*.md\` — 7 interconnected Markdown notes (compatible with Cortex / Obsidian)
- \`prints/\` — your print and a Dither Studio v1 JSON recipe
- \`experiments/bayer-dithering.html\` — standalone 8×8 Bayer dithering playground
${strokes.length ? '- `sketches/my-drawing.svg` — vector export of your desk notebook drawing\n' : ''}
Everything you made here is yours to keep.
`;

  entries.push({ name: 'thijns-workshop/README.md', data: readme });
  entries.push({
    name: 'thijns-workshop/index.html',
    data: offlinePocketHtml(summary, clockText, phase),
  });
  entries.push({
    name: 'thijns-workshop/experiments/bayer-dithering.html',
    data: BAYER_EXPERIMENT_HTML,
  });

  for (const note of WORKSHOP_NOTES) {
    entries.push({
      name: `thijns-workshop/notes/${note.filename}`,
      data: note.body,
    });
  }

  const recipe = {
    app: 'dither-studio',
    version: 1,
    settings: summary.savedPrint?.settings || {
      algorithm: summary.savedPrint?.algorithm || 'bayer8',
      palette: summary.savedPrint?.palette || 'bw',
      pixelSize: 2,
    },
  };
  entries.push({
    name: 'thijns-workshop/prints/dither-recipe.json',
    data: JSON.stringify(recipe, null, 2),
  });

  let printBytes = summary.savedPrint?.dataUrl ? dataUrlToBytes(summary.savedPrint.dataUrl) : null;
  let printFilename = 'my-print.png';
  if (!printBytes) {
    printFilename = 'sea-chart.svg';
    try {
      const resp = await fetch('/sea-chart.svg');
      if (resp.ok) printBytes = new Uint8Array(await resp.arrayBuffer());
    } catch {
      printBytes = null;
    }
  }
  if (printBytes) {
    entries.push({
      name: `thijns-workshop/prints/${printFilename}`,
      data: printBytes,
    });
  }

  if (strokes.length > 0) {
    entries.push({
      name: 'thijns-workshop/sketches/my-drawing.svg',
      data: sketchToSvg(strokes),
    });
  }

  const blob = buildZip(entries);
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = 'thijns-workshop.zip';
  document.body.append(link);
  link.click();
  link.remove();
  window.setTimeout(() => URL.revokeObjectURL(url), 4000);

  return {
    fileCount: entries.length,
    customPrint: Boolean(summary.savedPrint),
    hasSketch: strokes.length > 0,
    visitedCount: summary.studies.length,
  };
}
