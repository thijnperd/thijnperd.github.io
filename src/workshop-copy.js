import { TRANSLATIONS } from './ui/translations.js';
import { htmlUrl, links } from '../links.js';

export const projects = [
  ['dither-studio', 'Dither Studio', links.ditherRepo, links.dither],
  ['hilt', 'Hilt'],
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
      'How few colours does a sunset need? I built Dither Studio to try print patterns on photos and film, frame by frame. Version 1.6.0 runs on Windows, macOS and Linux. You can try it in the browser, too.',
      'Hoeveel kleuren heeft een zonsondergang nodig? Ik bouwde Dither Studio om drukpatronen uit te proberen op foto’s en film, beeld voor beeld. Versie 1.6.0 draait op Windows, macOS en Linux. Je kunt het ook in de browser proberen.',
      'Wie wenige Farben braucht ein Sonnenuntergang? Mit Dither Studio probiere ich Druckraster auf Fotos und Filmen aus, Bild für Bild. Version 1.6.0 läuft unter Windows, macOS und Linux. Im Browser kannst du es selbst ausprobieren.',
    ),
    t(
      'Why was I copying my notes into flashcards? Yannis Raijmakers and I built a study space where a review card can take me straight back to the passage it came from. The same Rust core runs on desktop and mobile.',
      'Waarom schreef ik mijn notities over op leerkaartjes? Yannis Raijmakers en ik bouwden een studieomgeving waarin ik van een kaartje zo terugspring naar de oorspronkelijke tekst. Dezelfde Rust-kern draait op de computer en op de telefoon.',
      'Warum schrieb ich meine Notizen auf Lernkarten ab? Yannis Raijmakers und ich bauten einen Lernort, an dem ich von der Karte direkt zur Textstelle zurückfinde. Derselbe Rust-Kern läuft auf dem Desktop und auf dem Smartphone.',
    ),
    t(
      'My notes fit in folders. The connections between them didn’t. I built eight ways to read and explore the same Markdown files, from a live writing studio to a monochrome observatory.',
      'Mijn notities pasten in mappen. De verbanden ertussen niet. Ik maakte acht manieren om dezelfde Markdown-bestanden te lezen en te verkennen, van een live schrijfstudio tot een monochroom observatorium.',
      'Meine Notizen passten in Ordner. Die Verbindungen dazwischen nicht. Ich entwickelte acht Wege, dieselben Markdown-Dateien zu lesen und zu erkunden, von einem Live-Schreibstudio bis zu einem monochromen Observatorium.',
    ),
    t(
      'Our school had already published 643 assessment entries. Why did every student have to type them in again? Billie, Yannis and I started a planner that opens with the school calendar ready. At least eight final-year students used it, and teachers praised it.',
      'Onze school had al 643 PTA-onderdelen gepubliceerd. Waarom moest iedereen die overtypen? Billie, Yannis en ik begonnen aan een planner waarin de toetskalender al klaarstaat. Minstens acht examenleerlingen gebruikten de planner en docenten waren er lovend over.',
      'Unsere Schule hatte schon 643 Prüfungseinträge veröffentlicht. Warum sollten wir sie alle abtippen? Billie, Yannis und ich begannen mit einem Planer, der den Schulkalender gleich mitbringt. Mindestens acht Schüler im Abschlussjahr nutzten ihn, und Lehrkräfte lobten ihn.',
    ),
    t(
      'A paper can match every keyword and still miss the question. I built a terminal tool that reads titles and abstracts from five sources and shows me why each result made the cut.',
      'Een artikel kan alle zoekwoorden bevatten en toch mijn vraag missen. Mijn terminaltool leest titels en samenvattingen uit vijf bronnen en laat zien waarom een artikel door de selectie komt.',
      'Ein Artikel kann alle Suchbegriffe enthalten und trotzdem an meiner Frage vorbeigehen. Mein Terminalwerkzeug liest Titel und Abstracts aus fünf Quellen und erklärt die Auswahl.',
    ),
  ];
}

const previews = ['dither', 'hilt', 'cortex', 'w3plan', 'papers'];

function screenshot(lang, i, loading = 'lazy') {
  const preview = previews[i];
  const altKey = 'slide' + preview[0].toUpperCase() + preview.slice(1) + 'Alt';
  return `<img src="/work/${preview}-720.${i === 0 ? 'jpg' : 'webp'}" width="720" height="450" alt="${TRANSLATIONS[lang].home[altKey]}" loading="${loading}" decoding="async">`;
}

function projectLinks([slug, name, repo, url], lang, t) {
  const { home } = TRANSLATIONS[lang];
  const resource = (href, label) =>
    `<a href="${htmlUrl(href)}" target="_blank" rel="noopener noreferrer">${label}<span class="visually-hidden"> · ${name}</span> <span aria-hidden="true">↗</span></a>`;

  // Hilt is private. W3Plan publishes installers, not its source.
  if (slug === 'hilt') {
    return `<a href="/work/hilt/#rust-core">${t('Rust architecture', 'Rust-architectuur', 'Rust-Architektur')} <span aria-hidden="true">→</span></a>`;
  }
  const destinations = [];
  if (url) destinations.push(resource(url, slug === 'w3plan' ? home.linkWalkthrough : home.linkLiveDemo));
  if (repo) destinations.push(resource(repo, slug === 'w3plan' ? t('Installers', 'Installers', 'Installer') : 'GitHub'));
  return destinations.join('\n          ');
}

function workIndex(lang, t, map) {
  const { home, ui } = TRANSLATIONS[lang];
  const solo = t('Solo', 'Zelfstandig', 'Eigenprojekt');
  const withTeam = t('With', 'Met', 'Mit');
  const notes = {
    'dither-studio': [solo, 'JavaScript · Canvas 2D · Electron', t(
      'I built a photo and video editor with 52 dithering algorithms. The same engine runs in the browser and on desktop.',
      'Ik bouwde een foto- en video-editor met 52 ditheralgoritmen. Dezelfde code draait in de browser en op de desktop.',
      'Mein Bild- und Videoeditor bietet 52 Dither-Algorithmen. Dieselbe Engine läuft im Browser und auf dem Desktop.')],
    hilt: [withTeam + ' Yannis Raijmakers', 'Rust · SwiftUI · Dioxus', t(
      'We’re building a study app for desktop and mobile. We test our Rust rewrite against the TypeScript original in 97 scenarios.',
      'We bouwen een studieapp voor desktop en mobiel. We vergelijken de Rust-versie met het TypeScript-origineel in 97 scenario’s.',
      'Wir entwickeln eine Lernapp für Desktop und Mobilgeräte. In 97 Testfällen vergleichen wir die Rust-Version mit dem TypeScript-Original.')],
    cortex: [solo, 'Rust · axum · WebGL2', t(
      'I turned a folder of Markdown files into a 3D map and tested it with 5,636 notes and 24,655 links.',
      'Ik maakte van een map met Markdown-bestanden een 3D-kaart en testte die met 5,636 notities en 24,655 links.',
      'Ich habe einen Markdown-Ordner in eine 3D-Karte verwandelt und sie mit 5,636 Notizen und 24,655 Links getestet.')],
    w3plan: [withTeam + ' Yannis &amp; Billie', 'TypeScript · React · Electron', t(
      'We built a planner from 643 school assessments across 29 subjects. At least eight final-year students used it.',
      'We verwerkten 643 PTA-onderdelen in een schoolplanner waarmee minstens acht examenleerlingen hun werk planden.',
      'Aus 643 Prüfungseinträgen entstand unser Schulplaner. Mindestens acht Schüler nutzten ihn im Abschlussjahr.')],
    papersplease: [solo, 'Python · CLI · MCP', t(
      'I built a terminal tool that searches five academic databases and explains why each paper matches a research question.',
      'Ik bouwde een terminaltool die vijf wetenschappelijke databanken doorzoekt en per artikel uitlegt waarom het bij je vraag past.',
      'Mein Terminalwerkzeug durchsucht fünf wissenschaftliche Datenbanken und erklärt, warum eine Studie zur Forschungsfrage passt.')],
  };
  return `<div class="work-index">
    <header class="work-index__cover">
      <div class="work-index__nav">
        <a href="#top">↑ ${t('Back to the desk', 'Terug naar het bureau', 'Zurück zum Schreibtisch')}</a>
        <a href="#map">${map} ↓</a>
      </div>
      <h2 id="work-title">${home.workTitle}</h2>
      <figure class="work-preview">
        ${screenshot(lang, 0)}
        <figcaption><span>01 / ${String(projects.length).padStart(2, '0')}</span> <span>${projects[0][1]}</span></figcaption>
      </figure>
      <div class="work-index__next">
        <a href="#about">${ui.navAbout}</a>
        <a href="/cv/">${ui.navCv}</a>
        <a href="#contact">${ui.navContact} →</a>
      </div>
    </header>
    <ol class="work-index__list" role="list" aria-labelledby="work-title">
      ${projects.map((project, i) => {
        const [slug, name] = project;
        const [credit, stack, summary] = notes[slug];
        return `<li class="work-entry">
        ${screenshot(lang, i)}
        <h3 id="entry-${slug}" class="work-entry__name">${name}</h3>
        <p class="work-entry__credit">${credit} · ${stack}</p>
        <p id="note-${slug}" class="work-entry__note">${summary}</p>
        <div class="work-entry__links">
          <a class="work-entry__study" href="/work/${slug}/" aria-labelledby="entry-${slug} study-${slug}" aria-describedby="note-${slug}"><span id="study-${slug}">${home.linkCaseStudy}</span> <span aria-hidden="true">→</span></a>
          ${projectLinks(project, lang, t)}
        </div>
      </li>`;
      }).join('\n      ')}
    </ol>
  </div>`;
}

export function exhibition(lang) {
  const t = language(lang);
  const copy = stories(t);
  const map = t('Island map', 'Eilandkaart', 'Inselkarte');
  const more = TRANSLATIONS[lang].home.aboutTitle;
  return `${workIndex(lang, t, map)}
  <div class="sea-chart" id="map" tabindex="-1">
    <nav class="waters" aria-label="${map}">
      ${projects.map(([slug, name]) => `<a class="port" href="#island-${slug}"><span>${name}</span></a>`).join('\n      ')}
    </nav>
    <a class="chart-index" href="#work">↑ ${TRANSLATIONS[lang].ui.navWork}</a>
    <a class="depart" href="#island-${projects[0][0]}">${t('Follow Little Pierre', 'Volg Little Pierre', 'Little Pierre folgen')} ↓</a>
  </div>
  ${projects.map(([slug, name], i) => {
    const next = projects[i + 1];
    return `<article id="island-${slug}" class="island" tabindex="-1" aria-labelledby="name-${slug}">
    <div class="logbook">
      <div class="logbook__route">
        <span>${String(i + 1).padStart(2, '0')} / ${String(projects.length).padStart(2, '0')}</span>
        <a class="logbook__map" href="#map">↑ ${map}</a>
        <a class="logbook__map" href="#work">${TRANSLATIONS[lang].ui.navWork}</a>
      </div>
      <h3 id="name-${slug}">${name}</h3>
      <p>${linkCollaborators(copy[i])}</p>
      <a class="logbook__study" href="/work/${slug}/">
        ${screenshot(lang, i)}
        <span>${t('Read case study', 'Lees de case study', 'Fallstudie lesen')} →</span>
      </a>
      <div class="destinations">
        ${projectLinks(projects[i], lang, t)}
      </div>
      <a class="logbook__next" href="${next ? '#island-' + next[0] : '#about'}">${next ? next[1] : more} ↓</a>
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
        <div class="keepsake__chart">
          <nav class="log-chart" aria-label="${t('Island log', 'Eilandlogboek', 'Insellogbuch')}">
            <img loading="lazy" src="/sea-chart.svg" width="800" height="500" alt="" />
            ${projects.map(([slug, name]) => `<a data-log-stop="${slug}" href="/work/${slug}/" aria-label="${name}" title="${name}"></a>`).join('\n            ')}
          </nav>
          <img class="keepsake__chart-pierre" loading="lazy" decoding="async" src="/Little%20Pierre/mascot-reading.png" width="413" height="512" alt="" />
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
