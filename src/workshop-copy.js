import { TRANSLATIONS } from './ui/translations.js';
import { htmlUrl, links } from '../links.js';

export const projects = [
  ['dither-studio', 'Dither Studio', links.ditherRepo, links.dither],
  ['hilt', 'Hilt', links.hiltRepo],
  ['cortex', 'Cortex', links.cortexRepo, links.cortex],
  ['w3plan', 'W3Plan', links.w3planRepo, links.w3plan],
  ['papersplease', 'PapersPlease', links.papersRepo],
];

export function language(lang) {
  return (en, nl, de) => ({ nl, de }[lang] || en);
}

// Keep short and full credits linked, including repeated mentions in translations.
export function linkCollaborators(text) {
  return text.replace(/\b(?:Yannis(?: Raijmakers)?|Billie(?: Mastenbroek)?)\b/g, name => {
    const person = name.startsWith('Yannis') ? 'yannis' : 'billie';
    return `<a class="collaborator" data-link="${person}" href="${htmlUrl(links[person])}" target="_blank" rel="noopener noreferrer">${name}</a>`;
  });
}

export function stories(t) {
  return [
    t(
      'How few colours does a sunset need? I built a print studio in the browser so I could try different patterns on photos and film, frame by frame, offline.',
      'Hoeveel kleuren heeft een zonsondergang nodig? Ik bouwde een drukkerij in de browser om offline patronen uit te proberen op foto’s en film, beeld voor beeld.',
      'Wie wenige Farben braucht ein Sonnenuntergang? Ich baute eine Druckwerkstatt im Browser, um offline Muster auf Fotos und Filmen auszuprobieren, Bild für Bild.',
    ),
    t(
      'Why was I copying my notes into flashcards? Yannis Raijmakers and I built a study space where a review card can take me straight back to the passage it came from.',
      'Waarom schreef ik mijn notities over op leerkaartjes? Yannis Raijmakers en ik bouwden een studieomgeving waarin ik van een kaartje zo terugspring naar de oorspronkelijke tekst.',
      'Warum schrieb ich meine Notizen auf Lernkarten ab? Yannis Raijmakers und ich bauten einen Lernort, an dem ich von der Karte direkt zur Textstelle zurückfinde.',
    ),
    t(
      'My notes fit in folders. The connections between them didn’t. I built eight ways to read and explore the same Markdown files, from a live writing studio to a monochrome observatory.',
      'Mijn notities pasten in mappen. De verbanden ertussen niet. Ik maakte acht manieren om dezelfde Markdown-bestanden te lezen en te verkennen, van een live schrijfstudio tot een monochroom observatorium.',
      'Meine Notizen passten in Ordner. Die Verbindungen dazwischen nicht. Ich entwickelte acht Wege, dieselben Markdown-Dateien zu lesen und zu erkunden, von einem Live-Schreibstudio bis zu einem monochromen Observatorium.',
    ),
    t(
      'Our school had already published 643 assessment entries. Why did every student have to type them in again? Billie, Yannis and I started a planner that opens with the school calendar ready.',
      'Onze school had al 643 PTA-onderdelen gepubliceerd. Waarom moest iedereen die overtypen? Billie, Yannis en ik begonnen aan een planner waarin de toetskalender al klaarstaat.',
      'Unsere Schule hatte schon 643 Prüfungseinträge veröffentlicht. Warum sollten wir sie alle abtippen? Billie, Yannis und ich begannen mit einem Planer, der den Schulkalender gleich mitbringt.',
    ),
    t(
      'A paper can match every keyword and still miss the question. I built a terminal tool that reads titles and abstracts from five sources and shows me why each result made the cut.',
      'Een artikel kan alle zoekwoorden bevatten en toch mijn vraag missen. Mijn terminaltool leest titels en samenvattingen uit vijf bronnen en laat zien waarom een artikel door de selectie komt.',
      'Ein Artikel kann alle Suchbegriffe enthalten und trotzdem an meiner Frage vorbeigehen. Mein Terminalwerkzeug liest Titel und Abstracts aus fünf Quellen und erklärt die Auswahl.',
    ),
  ];
}

const previews = ['dither', 'hilt', 'cortex', 'w3plan', 'papers'];

export function exhibition(lang) {
  const t = language(lang);
  const copy = stories(t);
  const map = t('Island map', 'Eilandkaart', 'Inselkarte');
  const more = t('More experiments', 'Meer experimenten', 'Weitere Experimente');
  return `<h2 class="visually-hidden" id="work-title">${t('Selected work', 'Geselecteerd werk', 'Ausgewählte Projekte')}</h2>
  <div class="sea-chart">
    <nav class="waters" aria-label="${map}">
      ${projects.map(([slug, name]) => `<a class="port" href="#island-${slug}"><span>${name}</span></a>`).join('\n      ')}
    </nav>
    <a class="depart" href="#island-${projects[0][0]}">${t('Follow Little Pierre', 'Volg Little Pierre', 'Little Pierre folgen')} ↓</a>
  </div>
  ${projects.map(([slug, name, repo, url], i) => {
    const next = projects[i + 1];
    const preview = previews[i];
    const altKey = 'slide' + preview[0].toUpperCase() + preview.slice(1) + 'Alt';
    return `<article id="island-${slug}" class="island" tabindex="-1" aria-labelledby="name-${slug}">
    <div class="logbook">
      <a class="logbook__map" href="#work">↑ ${map}</a>
      <h3 id="name-${slug}">${name}</h3>
      <p>${linkCollaborators(copy[i])}</p>
      <a class="logbook__study" href="/work/${slug}/">
        <img src="/work/${preview}-720.${i === 0 ? 'jpg' : 'webp'}" alt="${TRANSLATIONS[lang].home[altKey]}" loading="lazy" decoding="async">
        <span>${t('Read case study', 'Lees de case study', 'Fallstudie lesen')} →</span>
      </a>
      <div class="destinations">
        ${url ? `<a href="${htmlUrl(url)}" target="_blank" rel="noopener">${t('Open', 'Open', 'Öffnen')} ${name} ↗</a>` : ''}
        <a href="${htmlUrl(repo)}" target="_blank" rel="noopener">GitHub ↗</a>
      </div>
      <a class="logbook__next" href="${next ? '#island-' + next[0] : '#experiments'}">${next ? next[1] : more} ↓</a>
    </div>
  </article>`;
  }).join('\n  ')}`;
}

export function ending(lang) {
  const t = language(lang);
  return `<div class="bench">
    <div class="keepsake" id="pierre-stl">
      <div class="keepsake__pierre">
        <h2>${t('Print Little Pierre.', 'Print Little Pierre.', 'Druck dir Little Pierre.')}</h2>
        <p>${t('Drag to inspect the 3D form, switch between smooth shading and 8 × 8 Bayer dithering, or download the watertight STL for your printer.', 'Sleep om het 3D-model te draaien, wissel tussen glad en 8 × 8 Bayer-dithering, of download het waterdichte STL-bestand.', 'Ziehen zum Drehen, zwischen glatter Ansicht und 8 × 8-Bayer-Dither wechseln oder die druckfertige STL-Datei laden.')}</p>
        <div class="pierre-stage">
          <canvas data-pierre-turntable width="360" height="290" aria-label="${t('Interactive 3D turntable of Little Pierre', 'Interactieve 3D-draaischijf van Little Pierre', 'Interaktive 3D-Drehscheibe von Little Pierre')}"></canvas>
          <div class="pierre-stage__controls">
            <span>${t('Drag to rotate', 'Sleep om te draaien', 'Ziehen zum Drehen')}</span>
            <div role="group" aria-label="${t('Shading mode', 'Weergavemodus', 'Darstellungsmodus')}">
              <button type="button" data-pierre-mode="smooth" aria-pressed="true">${t('Smooth', 'Glad', 'Glatt')}</button>
              <button type="button" data-pierre-mode="bayer">Bayer 8×8</button>
            </div>
          </div>
        </div>
        <a download href="/Little%20Pierre/3D/Little-Pierre-Sitting-v3.stl">Little Pierre · STL ↓ 29 MB</a>
      </div>

      <div class="keepsake__takehome">
        <h3>${t('Take the workshop home.', 'Neem de werkplaats mee naar huis.', 'Nimm die Werkstatt mit nach Hause.')}</h3>
        <div class="postcard">
          <img loading="lazy" src="/postcard.png" alt="" />
          <img loading="lazy" src="/Little%20Pierre/mascot-sleeping.png" alt="Little Pierre" />
        </div>
        <ul class="workshop-manifest" data-workshop-manifest></ul>
        <div class="keepsake__actions">
          <button type="button" class="btn btn--primary" data-workshop-download>${t('Take your files home ↓', 'Neem je bestanden mee naar huis ↓', 'Dateien mit nach Hause nehmen ↓')}</button>
          <span class="keepsake__status" data-workshop-status aria-live="polite"></span>
        </div>
      </div>
    </div>
  </div>`;
}
