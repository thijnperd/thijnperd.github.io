import { saveDitherPrint } from './workshopFolder.js';
import { htmlUrl, links } from '../links.js';

export function mountPrintStudio(host, t, signal) {
  const one = (q) => host.querySelector(q);
  host.className = 'station';
  const algos = [
    { id: 'bayer8', label: 'Bayer 8×8', text: false },
    { id: 'atkinson', label: 'Atkinson', text: false },
    { id: 'floyd-steinberg', label: 'Floyd–Steinberg', text: false },
    { id: 'ascii', label: 'ASCII', text: true },
  ];
  host.innerHTML = `<div class="tour">
    <small>${t('Press · Sea chart', 'Drukpers · Zeekaart', 'Druckpresse · Seekarte')}</small>
    ${algos.map((a, i) => `<button type="button" data-algo="${a.id}" aria-pressed="${i === 0}">${a.label}</button>`).join('')}
    <button type="button" class="tour__save" data-save-print>${t('Save print to workshop ↓', 'Bewaar afdruk in werkplaats ↓', 'Druck in Werkstatt sichern ↓')}</button>
    <a target="_blank" rel="noopener" href="${htmlUrl(links.dither)}">${t('Open studio', 'Open studio', 'Studio öffnen')} ↗</a>
  </div>
  <div class="scope"><iframe title="Dither Studio" src="/press/index.html?embed=1"></iframe></div>`;

  const frame = one('iframe');
  let studio = null;
  const algoButtons = [...host.querySelectorAll('[data-algo]')];
  const saveBtn = one('[data-save-print]');
  const controls = [...algoButtons, saveBtn];
  controls.forEach((btn) => { btn.disabled = true; });

  const applyAlgo = (item) => {
    algoButtons.forEach((b) => b.setAttribute('aria-pressed', String(b.dataset.algo === item.id)));
    if (!studio) return;
    if (item.text) {
      studio.setText(true);
    } else {
      studio.setText(false);
      studio.setSetting('algorithm', item.id);
    }
  };

  algoButtons.forEach((btn, i) => {
    btn.onclick = () => applyAlgo(algos[i]);
  });

  frame.addEventListener(
    'load',
    () => {
      studio = frame.contentDocument?.defaultView?.__dither || null;
      if (!studio) return;
      studio.loadDataURL('/sea-chart.svg', 'Thijn · Sea chart');
      controls.forEach((btn) => { btn.disabled = false; });
    },
    { signal },
  );

  saveBtn.onclick = () => {
    const canvas = frame.contentDocument?.getElementById('canvas');
    if (!canvas) return;
    try {
      const dataUrl = canvas.toDataURL('image/png');
      const stats = studio?.stats?.() || {};
      saveDitherPrint({
        dataUrl,
        algorithm: stats.textMode ? 'ascii' : stats.algorithm || 'bayer8',
        palette: stats.palette || 'bw',
        settings: {
          algorithm: stats.algorithm || 'bayer8',
          palette: stats.palette || 'bw',
          pixelSize: stats.pixelSize || 2,
          ditherStrength: stats.ditherStrength ?? 1,
          textMode: Boolean(stats.textMode),
        },
      });
      saveBtn.textContent = t('Saved to workshop ✓', 'Opgeslagen in werkplaats ✓', 'In Werkstatt gesichert ✓');
      saveBtn.setAttribute('aria-pressed', 'true');
      window.setTimeout(() => {
        if (signal.aborted || !saveBtn.isConnected) return;
        saveBtn.textContent = t('Save print to workshop ↓', 'Bewaar afdruk in werkplaats ↓', 'Druck in Werkstatt sichern ↓');
        saveBtn.removeAttribute('aria-pressed');
      }, 2600);
    } catch {
      /* ignore canvas export errors */
    }
  };
}
