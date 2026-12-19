// Curated set of interconnected Markdown notes that power both the interactive
// Portfolio Map in the Cortex station and the downloadable `notes/` folder.

export const WORKSHOP_NOTES = [
  {
    id: 'dither-studio',
    filename: 'Dither Studio.md',
    title: 'Dither Studio',
    group: 'graphics',
    year: 2025,
    x: 0.2,
    y: 0.28,
    links: ['local-first', 'little-pierre'],
    body: `---
title: Dither Studio
kind: project
stack: [Canvas 2D, Vanilla JS, Electron]
status: released
---

# Dither Studio

How few colours does a sunset need?

Dither Studio is an offline dithering workbench for images and video: 52 algorithms, 30 palettes, 25 effects, text/ASCII mode, and JSON recipes that stay portable between the zero-dependency web app and the desktop app.

- Choosing Canvas 2D kept pixel-level threshold math transparent and direct.
- Every preset exports as plain JSON so recipes outlive any single version of the app.
- Connected to [[Local-first software]] and the Bayer pass behind [[Little Pierre]].
`,
  },
  {
    id: 'hilt',
    filename: 'Hilt.md',
    title: 'Hilt',
    group: 'planning',
    year: 2026,
    x: 0.5,
    y: 0.22,
    links: ['local-first', 'w3plan', 'little-pierre'],
    body: `---
title: Hilt
kind: project
stack: [Rust, SwiftUI, Dioxus, MCP]
status: active
---

# Hilt

Why copy notes into separate flashcards?

Built with Yannis Raijmakers, Hilt keeps study notes, source material, adaptive FSRS flashcards, and day planning connected over one shared 11-crate Rust core.

- One pure-Rust engine drives SwiftUI, Dioxus, and a 17-tool MCP server.
- Unlike the rest of this portfolio, Hilt deliberately leaves [[Little Pierre]] outside the study workspace so every bit of colour serves reading or scheduling.
- Shares its offline-first architecture with [[Local-first software]] and lessons from [[W3Plan]].
`,
  },
  {
    id: 'cortex',
    filename: 'Cortex.md',
    title: 'Cortex',
    group: 'knowledge',
    year: 2025,
    x: 0.78,
    y: 0.28,
    links: ['local-first', 'papersplease'],
    body: `---
title: Cortex
kind: project
stack: [Rust, axum, WebGL2, Markdown]
status: daily-use
---

# Cortex

My notes outgrew their folders.

Cortex reads an existing Markdown vault in place and turns it into a Notes studio, PDF sources, a book shelf and eight views over one parsed model—Brain, Galaxy, Orbits, Timeline, Atlas, Library and Decisions—without locking notes into a proprietary database.

- Delete the application and every Markdown file remains readable where you left it.
- Built around the principles in [[Local-first software]] and related to [[PapersPlease]].
`,
  },
  {
    id: 'w3plan',
    filename: 'W3Plan.md',
    title: 'W3Plan',
    group: 'planning',
    year: 2025,
    x: 0.34,
    y: 0.66,
    links: ['local-first', 'hilt'],
    body: `---
title: W3Plan
kind: project
stack: [TypeScript, React, Electron]
status: classroom-tested
---

# W3Plan

Our school had 643 assessment entries across 29 subjects. Why type them twice?

Billie, Yannis, and I built the first version; Yannis and I refined it for classmates. Schedules, checklists per exam, and grade calculators stay local on the student's machine.

- Keeps student planning private and instant with zero account setup.
- Trade-off: sacrifices automatic cross-device cloud sync in favour of [[Local-first software]].
- Direct precursor to the scheduling model in [[Hilt]].
`,
  },
  {
    id: 'papersplease',
    filename: 'PapersPlease.md',
    title: 'PapersPlease',
    group: 'knowledge',
    year: 2026,
    x: 0.68,
    y: 0.66,
    links: ['local-first', 'cortex'],
    body: `---
title: PapersPlease
kind: project
stack: [Python, CLI, TUI, MCP]
status: open-source
---

# PapersPlease

A keyword match can still be the wrong paper.

PapersPlease screens abstracts across five academic APIs using Python's standard library at its core, grouping candidates into In Scope, Adjacent, and Rejected—while letting the researcher inspect and override heuristic misses.

- Runs locally from CLI, TUI, Python library, or MCP server.
- Pairs well with [[Cortex]] and [[Local-first software]].
`,
  },
  {
    id: 'local-first',
    filename: 'Local-first software.md',
    title: 'Local-first software',
    group: 'principle',
    year: 2025,
    x: 0.5,
    y: 0.48,
    links: ['dither-studio', 'hilt', 'cortex', 'w3plan', 'papersplease'],
    body: `---
title: Local-first software
kind: essay
route: /writing/plain-files/
---

# Plain files, no accounts

Five projects, one rule: the data belongs in a folder the person can inspect.

- [[Dither Studio]] saves effects as readable JSON recipes.
- [[Cortex]] reads plain Markdown folders in place.
- [[W3Plan]] keeps school schedules on the student's device.
- [[Hilt]] compiles one local Rust core for every surface.
- [[PapersPlease]] keeps literature screening transparent in the terminal.
`,
  },
  {
    id: 'little-pierre',
    filename: 'Little Pierre.md',
    title: 'Little Pierre',
    group: 'graphics',
    year: 2026,
    x: 0.18,
    y: 0.72,
    links: ['dither-studio', 'hilt'],
    body: `---
title: Little Pierre
kind: essay
route: /writing/little-pierre/
---

# Little Pierre, a mascot that stays quiet

A blue capsule with two pill eyes and no arms.

- Rendered across the site with the 8×8 Bayer dithered palette shifting from dawn to midnight.
- Available as a 3D-printable model (\`Little-Pierre-Sitting-v3.stl\`).
- Stays visible around the desk and islands, and steps outside during [[Hilt]] study sessions.
- Uses the same dithering sensibility explored in [[Dither Studio]].
`,
  },
];

export const GROUP_LABELS = {
  graphics: { en: 'Graphics & Print', nl: 'Grafiek & Print', de: 'Grafik & Druck' },
  planning: { en: 'Planning & Memory', nl: 'Planning & Geheugen', de: 'Planung & Lernen' },
  knowledge: { en: 'Knowledge & Research', nl: 'Kennis & Onderzoek', de: 'Wissen & Forschung' },
  principle: { en: 'Core Philosophy', nl: 'Kernprincipe', de: 'Grundprinzip' },
};
