# Translation source — case studies and essays

Everything on this site is translated (English, Dutch, German) except the seven long-form documents:
the five case studies and the three essays. Their bodies are hard-coded English, which is why the
Dutch and German versions of those pages show a note saying so.

This file holds every translatable string from those seven pages, in reading order.

## How to work with it

- Translate the text after each marker, e.g. `[p] The calendar is the easy part` → translate
  "The calendar is the easy part".
- Keep the marker on the line; it is how the text is put back into the page.
- Keep the `### Section` headings as they are — they carry the section order. You can translate the
  quoted heading inside them; the `[h2]` line right below is the heading that is used.
- Keep line breaks between blocks. You can reflow a block across several lines if that is easier.
- **Do not translate** product and project names (Dither Studio, Cortex, W3Plan, PapersPlease,
  Three.js, Electron, Rust, WebGL, …), code in backticks, file names, numbers, or URLs.
- **Do not translate** the `[pager]` lines that are just project names (Cortex, W3Plan, …); the
  essay titles there do need translating.
- Leave the `[alt]` lines translated: they are read by screen readers.
- Nothing else in the file needs filling in. Add which language it is at the top, e.g.
  `Language: nl`, so it is unambiguous when several versions come back.
- Shell commands and code listings are left out of this file on purpose: they stay in English
  in every language, so there is nothing to do for them. Where a sentence runs into a listing,
  a `[code]` line marks the spot: leave it where it is and keep the punctuation around it as is.

Return the file as it is (same markers) and it gets wired into the matching pages.

---

## `work/hilt/index.html`

**Hilt**

[h1] Hilt
[lede] Our current project, actively building toward the MVP (minimum viable product): a local-first study workspace built with Yannis Raijmakers that puts notes, sources, adaptive FSRS flashcards and calendar-aware planning in one place — running locally on one pure Rust core with local and cloud AI plus online syncing to a Google account.
[spec · Role] Co-creator · architecture, Rust core, UI & design system with Yannis Raijmakers
[spec · Stack] Rust, SwiftUI, Dioxus, SQLite, FSRS, MCP
[spec · Status] Current project · working on the MVP (minimum viable product)
[outcome] MVP in active development — local-first native builds on macOS, iPadOS/iOS, Windows, Linux and WASM backed by one pure Rust engine, combining local and cloud AI with online Google account sync.
[alt] Hilt v3 Today view on macOS showing the 4-place sidebar, 14-day study budget strip, daily FSRS review block, study tasks and inbox with weekly cushion.
[caption] The v3 Today screen: a 4-place Liquid Glass sidebar, 14-day budget rings, the daily FSRS review block and study tasks beside an Inbox that tracks weekly cushion before bedtime.

### Section 1 — "Stop duct-taping five apps together"
[h2] Stop duct-taping five apps together
[p] Studying well usually means juggling five tools that never talk to each other: Notion for lecture notes, Anki for flashcards, Google Calendar for exams, a separate Pomodoro timer and a to-do list. The friction sits in the gaps between them — notes stay passive, cards drift out of sync with upcoming tests, and every session starts with deciding what to open first.
[p] Hilt is our current project as we work toward the MVP (minimum viable product). It puts the full study loop in one workspace that runs locally on your device — sources, notes, adaptive FSRS flashcards, mistake telemetry and calendar-aware planning — while supporting both local and cloud AI alongside online syncing to your Google account, calendars and connected devices. Every feature is filtered through one rule: reduce friction, target weak spots or enforce active recall — never add passive organising.

### Section 2 — "One pure Rust core, two native UIs"
[h2] One pure Rust core, two native UIs
[p] Hilt started as a React and Electron PWA (`Hiltweb`). Once the study loop centred on Apple Pencil and iPadOS in class, a browser shell was no longer enough — native ink, native PDF rendering and App Store storage guarantees mattered more than a single web UI. At the same time, Windows, Linux and browser users still needed a first-class client without letting two codebases quietly disagree on review schedules or workspace migrations.
[p] The rewrite moves every domain rule into an 11-crate Rust workspace under `core/`: schema types (`hilt-domain`), migrations and cascading mutations (`hilt-workspace`), FSRS scheduling over `fsrs-rs` (`hilt-fsrs`), exam and capacity planning (`hilt-planner`), note blocks and LaTeX (`hilt-notes`), importers for Anki `.apkg`, ICS and `.pptx` (`hilt-import`), bundled SQLite persistence (`hilt-store`) and the MCP server (`hilt-mcp`). The logic crates are strictly pure — no clock, filesystem, network or threads; time is passed in as a parameter.
[p] SwiftUI on macOS, iPadOS and iOS binds to the core through Mozilla UniFFI, while a single Dioxus client links the exact same crates in-process for Windows, Linux and WASM. A 97-case golden-fixture suite in CI runs both the frozen TypeScript reference and the Rust port over identical workspaces and review sequences so nothing drifts during the rewrite.
[alt] Hilt v3 Plan view showing a 3-day calendar timeline with synced ICS lectures, auto-placed FSRS review blocks and a backwards exam planner sidebar with predicted recall.
[caption] Calendar-aware planning: read-only ICS lectures sit alongside auto-placed FSRS review slots and a backwards exam planner that computes predicted recall on test day against the daily study budget.

### Section 3 — "Notes and cards are one thing"
[h2] Notes and cards are one thing
[p] Copy-pasting notes into a separate flashcard deck is where most students stop making cards. In Hilt, every note shows the cards it generated and every card links back to its note and source page. Typing `>>` inline, wrapping a phrase in `==cloze==` or filling a Cornell cue column syncs straight into FSRS without leaving the page.
[p] Building a reliable block editor across native desktop and SwiftUI forced two unusual choices. First, controlled text inputs teleported the caret on every inline rewrite, so we ported `taino-edit`'s transaction model directly into `hilt-notes`: character-offset diffs, caret-aware block splits, IME-safe composition and coalesced undo live once in Rust. Second, LaTeX compiles to native MathML in pure Rust via `pulldown-latex` with 11 STEM subject packs (`mhchem`, `siunitx`, physics units) — zero KaTeX or MathJax JavaScript bundle.
[alt] Hilt v3 Note and Sources dual-sheet view with a Cornell biochemistry lecture note, inline FSRS chips, a slash-database table, PDF highlights and a timestamped audio bar.
[caption] Dual-sheet Note + Sources: Cornell cues with inline FSRS chips and a `/database` table beside highlighted PDF pages and a timestamped lecture audio bar.
[alt] Hilt v3 FSRS review session in focus mode showing a green progress bar, source link, confidence calibration result and Again, Hard, Good, Easy rating buttons.
[caption] Distraction-free FSRS review: navigation steps aside, each card links back to its lecture source, and pre-answer confidence is checked against actual recall.

### Section 4 — "Calm by design, honest telemetry"
[h2] Calm by design, honest telemetry
[p] Early product decisions ruled out streaks, XP, leaderboards, mascots and Quizlet-style matching games. Those patterns manufacture anxiety instead of mastery. We also skipped Notion-style database builders, which invite hours of wiki configuration where notes go to die.
[p] The v3 design treats the app as a quiet instrument: light mode first, hairline structure, DM Mono for every figure, and colour reserved strictly for meaning — Study Sky cyan for action and now, Hilt Green for mastery and completion, and subject colours for course identity. Navigation collapsed from five places down to four (`Today · Plan · Study · Courses`), folding Insights and Calibration into Study alongside a 16-week Git-style record that shows real consistency without a streak counter.
[alt] Hilt v3 Study Insights view displaying predicted recall per course, confidence calibration bars, a 16-week green study record without streak counters and a Weak Spots list.
[caption] Honest telemetry inside Study: predicted recall per course, confidence calibration (guessing vs. certain), a 16-week study record and a Weak Spots sheet.
[alt] Hilt v3 Today view in Dark Mode using the same Liquid Glass dual-sheet architecture mapped to Color Dark tokens.
[caption] Dark Mode uses the same dual-sheet architecture and semantic colour rules for late-evening review sessions.

### Section 5 — "Local and cloud AI that proposes, never overwrites"
[h2] Local and cloud AI that proposes, never overwrites
[p] Hilt runs locally on your machine and supports both local AI and cloud AI. Local models handle lightweight, private assistance offline without sending study material off the device, while cloud AI models can be used for heavier tasks such as card drafting, handwriting-to-LaTeX conversion and source-grounded study guides.
[p] The Rust binary also ships with `hilt mcp`, a local stdio MCP server that keeps all 17 tool names and schemas frozen against the `~/.hiltapp/data.json` mirror so assistants like Claude Desktop or Cursor can inspect decks, weak spots and exam schedules without breaking existing setups.
[p] One guardrail applies across local AI, cloud AI and MCP: AI never writes silently into a student's work. Every output arrives as a cyan-tinted proposal with a source link that you keep or discard.

### Section 6 — "Runs locally, syncs online with Google"
[h2] Runs locally, syncs online with Google
[p] Every workspace runs locally first — stored in bundled SQLite and JSON with media-inclusive zip backups so notes, cards and reviews open instantly and keep working offline.
[p] On top of local execution, Hilt supports online syncing through a Google account so workspaces, review progress, schedules and calendar data stay up to date across macOS, iPadOS/iOS, Windows, Linux and the web — giving you cross-device continuity without locking your study data into a cloud-only silo.

### Section 7 — "On the way to the MVP"
[h2] On the way to the MVP
[p] Hilt is our current active project, and we are focused on reaching the MVP (minimum viable product) rather than treating it as a finished release. One engine with two native UIs removes rule drift, but it doubles UI surface work: the Rust core is ahead of the native shells, and several screens, the PencilKit canvas and the PDF side pane are still being brought to full v3 parity.
[p] Online Google-account syncing, hybrid local-and-cloud AI workflows and cross-device conflict handling are being wired up and hardened for the MVP while keeping the local SQLite workspace as the source of truth.
[p] A few technical trade-offs also remain during MVP development: in the Dioxus note editor, undo is note-local (capped at 100 coalesced snapshots) rather than workspace-wide, and native PDF viewers cannot report continuous scroll positions back to Rust, so page anchors update on explicit navigation.

### Section 8 — "Follow along"
[h2] Follow along
[p] The app is still pre-MVP, so there is no public build yet. The Rust core, ADRs and native clients live in the private Hiltapp repository.

### Pager titles
[pager] Dither Studio
[pager] Cortex

---

## `work/dither-studio/index.html`

**Dither Studio**

[h1] Dither Studio
[lede] A dithering press for images and video that runs entirely on the machine it opens on: no account, no upload, no build step.
[spec · Role] Independent project
[spec · Stack] Vanilla JS, Canvas 2D
[spec · Status] Shipped, web and desktop
[alt] Dither Studio editor showing a dithered artwork on a dark canvas with algorithm, palette and effect controls in the left panel.
[caption] The editor at rest: an ordered dither on the canvas, with the algorithm, palette and effect stack in the left rail.

### Section 1 — "The brief"
[h2] The brief
[p] Dithering is the step between an image and the machine that prints it: reduce the palette, then decide which pixels get to keep which tone. It is the look of newsprint, early Macintosh screens, pixel art and a lot of album covers. The tools that do it are usually either a plugin inside a larger editor or a web converter that uploads your file and hands back a JPEG.
[p] Dither Studio is the opposite arrangement. You open a folder, drop in an image or a video, tune the result, and export. Nothing leaves the machine, and the dither is the product rather than an effect buried three menus deep.

### Section 2 — "Two rules that shaped everything"
[h2] Two rules that shaped everything
[li] No build step. The web build opens straight from `index.html`: plain scripts loaded from the folder, no bundler, no framework runtime to boot before the first pixel appears.
[li] No runtime dependencies in the web builds. Every algorithm, palette and export path is code in the folder. Nothing breaks because a package disappeared. The desktop build's only runtime dependency is Electron.
[p] Those rules are why the app can be handed over as a folder. They also set the ceiling: anything the app needs has to be written, not installed.

### Section 3 — "What is actually in it"
[h2] What is actually in it
[li] 52 dither algorithms, from ordered patterns to error diffusion.
[li] 30 built-in ink sets, plus five installable palette packs that add 25 palettes.
[li] Per-object layers on the desktop build, so a subject and a background can dither differently.
[li] A stack of up to 25 effects, each with its own amount and mode.
[li] Text mode, for turning an image into a grid of characters.
[li] Video in, WebM out, with the same stack applied per frame.
[li] Exports: PNG up to 8×, text grids, WebM, and a JSON recipe of the whole setup.
[alt] Four Dither Studio passes on the same portrait: radial glow, vertical CRT halftone, thermal posterization, and coarse warm ordered dither.
[caption] Four passes on the same portrait — radial glow, vertical CRT halftone, thermal posterization, and coarse warm ordered dither — produced with Dither Studio's algorithm, ink palette, and effect stack.
[alt] 1:1 crop comparison of three structure-aware screens on the same photograph: Matrix Rain, Ice Dot Field, and Smooth Diffusion.
[caption] 1:1 crop comparison of three structure-aware screens on the same photograph — Matrix Rain, Ice Dot Field, and Smooth Diffusion.

### Section 4 — "Three decisions"
[h2] Three decisions
[h3] Canvas 2D, not WebGL
[p] The engine is plain JavaScript working on pixel buffers: `process()` takes a source image and settings and returns the dithered result as data. Canvas 2D is only the surface it is drawn onto — one canvas pixel per working pixel, with `putImageData`, and zoom handled in CSS so a render is a single paste. No shader, no GPU-specific path. That is what lets the same engine file run unchanged in the web demo, the launcher and the desktop app.
[alt] Diagram of the pixel-buffer pipeline from PREPARE (RGBA source, tone adjustments, blur/sharpen, downsampling) through PRESS (dither and tone map) to FINISH (effects stack, glow, alpha, nearest-neighbour upscale).
[caption] The pixel-buffer pipeline (PREPARE → PRESS → FINISH) running inside `process()`, from tone prep and downsampling through dithering and the post-effect stack.
[h3] A recipe is a file
[p] The settings serialise into a plain JSON recipe: algorithm, palette, layer geometry and the effect stack. That makes a result reproducible without screenshots or notes, and it means the app's state is inspectable with a text editor. Recipes are also the closest thing the app has to a preset format — there is no account or cloud library to sync them through.
[h3] Three builds, one engine
[p] The web demo, the launcher and the desktop app share the engine, the sample table and the video clock byte for byte, and a sync script fails the build if a copy drifts. The shells are separate: the demo is tuned for a browser and ships six recipes with no plugins or custom palette import, while the desktop app adds native menus and dialogs, the full catalogue and the tutorial. Same engine, different amounts of app around it.
[alt] Dither Studio Electron desktop app running Bayer 8×8 on a 4-color Game Boy palette with native application menus and the 21-recipe inspector panel.
[caption] The Electron desktop shell running the same engine with native menus, Bayer 8×8 on a 4-color Game Boy ink set, and the 21-recipe inspector.

### Section 5 — "What local-only costs"
[h2] What local-only costs
[p] No sync, no shared preset library, no collaborative editing. Those are features I chose not to have, but they are not free: every one of them is something a user has to do by hand, usually by sending a file. The compensation is that the app opens instantly, works on a train, and cannot lose your work to a session expiry.
[p] The launch film was the best test of that promise: 40 seconds at 1080p and 24 fps, rendered directly from real engine exports rather than a mock-up. If the export path had a weak frame, it would be in the film.

### Section 6 — "Try it"
[h2] Try it
[p] The web app opens with a sample image and no sign-in. The source is public, and the launch film shows the video path end to end.
[p] For how the ordered-dither pass on this site works — 8×8 Bayer, fourteen levels, 1.55–1.75 CSS-pixel blocks — read The hero is dithered, not blurred.

### Pager titles
[pager] Selected work
[pager] Hilt

---

## `work/cortex/index.html`

**Cortex**

[h1] Cortex
[lede] A local-first studio that reads a folder of Markdown in place: rich notes, linked PDF sources, a book shelf, and eight views of the same vault. No database, no import, no account.
[spec · Role] Independent project
[spec · Stack] Rust, axum, WebGL2
[spec · Status] Windows & macOS desktop apps, static web demo
[outcome] A 500-note vault with 5,000 links.
[alt] Cortex Brain view showing a 332-note demo vault rendered as a 3D cortical surface with folder clusters and wikilink tracts.
[caption] The Brain view: a 332-note demo vault folded into a cortical surface, with folders as clusters and wikilinks as tracts between them.

### Section 1 — "Notes outgrow folders"
[h2] Notes outgrow folders
[p] A vault of a few hundred Markdown files has structure, but not the structure the folder tree suggests. Notes written months apart connect; folders are just where they happened to be filed. Most tools answer this with search, or with a graph that is either a decorative hairball or a feature of a paid cloud service.
[p] Cortex takes the third option: read the folder as it is, parse the links, and give the same data several shapes. Nothing is imported and nothing is copied. If you delete the app, the notes are still exactly where they were.

### Section 2 — "Read in place, build once"
[h2] Read in place, build once
[p] Cortex points at a vault and parses it directly: Markdown files, frontmatter, wikilinks. That becomes one in-memory model for the session. There is no database to migrate and no index to rebuild — the folder is the source of truth.
[p] Layout is deterministic. The same vault produces the same map, which matters more than it sounds: a map that reshuffles every launch is a screensaver, not a way to remember where something lives. The stress-test vault is 5,636 notes across 41 folders, with 24,655 links.
[alt] Cortex Galaxy view showing the 332-note demo vault as folder clusters with local links and labels.
[caption] The Galaxy view on the 332-note demo vault — switch between Classic, Rho Network and Quasar looks, or step into Orbits.

### Section 3 — "A studio beside the map"
[h2] A studio beside the map
[p] The Notes studio is a workspace over the same Markdown files: a folder tree, tabs and a live title above the note, with a selection bubble, slash commands, properties, tags and wikilink autocomplete. Live, Source, Read and Split share one file and auto-save back to disk.
[p] PDFs dropped into the vault open as read-only sources with page navigation and passage marks that become citations such as `[[Book.pdf#page=12|Book, p. 12]]`. The Library adds a book shelf with reading filters, page counts and progress, all kept in plain frontmatter.
[alt] Cortex Notes studio showing a live editor with a title, properties, formatting toolbar, wikilinks and a folder tree.
[caption] The Notes studio: a live title, properties, formatting toolbar and wikilinks over plain Markdown, with the folder tree in reach.

### Section 4 — "Eight views, one model"
[h2] Eight views, one model
[p] Brain, Galaxy, Orbits, Timeline, Atlas, Library and Decisions are projections of the same parsed vault, with the Notes studio as the writing desk beside them:
[li] Notes studio — Live, Source, Read and Split editing over plain Markdown, with properties, tags, PDF marks and wikilinks.
[li] Brain — the vault as a folded surface, folders as regions.
[li] Galaxy — what links to what, without the folder tree in the way; Classic, Rho Network and Quasar looks.
[li] Orbits — a planetary reading of the same clusters and links.
[li] Timeline — when the notes were written, and what clusters in time.
[li] Atlas — folders as countries, notes as places, links as roads, on a map that grows the same way every time.
[li] Library — every folder as a box, sized by how much of the vault it holds, with its strongest notes inside and a shelf for books and PDF sources.
[li] Decisions — the reasoning trail behind a choice, kept next to the choice.
[p] The Rho Network look turns Galaxy into a black-and-white tracking instrument: a wireframe graticule globe at the core, silver particle rings for each folder, monochrome stars and a scan-grid backdrop. Classic and Quasar stay one click away.
[alt] Cortex Galaxy view in the Rho Network look: a monochrome wireframe globe at the centre of silver orbital rings.
[caption] The Rho Network look: a black-and-white digital observatory with a wireframe graticule globe at its core.
[alt] Cortex Atlas view rendering the 332-note demo vault as a cartographic map of labelled folder countries connected by routes.
[caption] The Atlas view over the same 332-note vault — folders laid out deterministically as countries, notes as places, and links as routes.
[alt] Cortex Library view showing every folder sized proportionally, with Journal at 73%, Ideas at 6%, and Research at 6% alongside top notes.
[caption] The Library view sizing each folder by its share of the vault (Journal 73%, Ideas 6%, Research 6%) with its strongest notes surfaced inside.
[p] The decisions view is the one that changes how the vault gets used. A note that records a decision is only useful if the alternatives and the reason survive with it, and that is a data-shape problem before it is a visual one.
[alt] Cortex Decisions board grouped by status with confidence meters, review dates, and clickable source tags.
[caption] The Decisions board grouped by frontmatter status, with confidence meters, review-due flags, and sources kept one click away.

### Section 5 — "Rust, WebGL2, and a local server"
[h2] Rust, WebGL2, and a local server
[p] The Rust core does the expensive part: scanning, parsing, link resolution and layout. An axum server exposes that to a hand-written WebGL2 interface, which is what makes thousands of nodes interactive rather than a static image. The app runs as a local server bound to loopback by default, wrapped in native Windows and macOS windows and an installer.
[code] left as is
[p] The GitHub Pages build is a static export of a seeded vault, so the views can be tried without installing anything.

### Section 6 — "What local-only costs"
[h2] What local-only costs
[p] There is no mobile app and no sync between machines: iCloud, Dropbox, Syncthing or git have to do that job. Windows and macOS get a native window and tray; Linux serves the same binary to your browser. Those are real limits. They are also the reason the app opens in a second and never asks for an account, and the reason a vault can be moved, backed up or versioned like any other folder. The wider case, across all five projects, is in Plain files, no accounts.

### Section 7 — "Try it"
[h2] Try it
[p] Open the live demo to move through the eight views with the sample vault, or read the source.

### Pager titles
[pager] Hilt
[pager] W3Plan

## `work/w3plan/index.html`

**W3Plan**

[h1] W3Plan
[lede] A study and exam planner that starts from the school's actual test calendar instead of a blank week—started as a base app built by the three of us with Yannis Raijmakers and Billie, then developed further by Yannis and me for students at Were Di Drie.
[spec · Role] Team project · base app built with Yannis Raijmakers & Billie; continued by Yannis & me
[spec · Stack] React 19, TypeScript, Electron
[spec · Status] Built for Were Di Drie students
[outcome] Adopted by 8+ final-year students and praised by teachers.
[alt] W3Plan weekly calendar showing scheduled school exams, domain study blocks and upcoming test cards in the left sidebar.
[caption] A week with the school's exams already on it: domain study blocks on the calendar, tests and how many study hours are already planned in the sidebar.

### Section 1 — "Generic planners start too late"
[h2] Generic planners start too late
[p] A planner app assumes you already know what has to be done. At school, the hardest part comes earlier: the test calendar is published by the school, the study hours are supposed to be divided across subjects, and the two live in different places. Most students resolve this with a paper agenda and a screenshot.
[p] W3Plan starts from the school's PTA data and builds the week around it: exams, domain hours, per-test checklists and grade calculators in one place.

### Section 2 — "Public school data, private student data"
[h2] Public school data, private student data
[p] The split is deliberate. PTA data is published by the school, so it ships as a read-only local JSON dataset bundled with the app. A student's own schedule never leaves the device and there are no student accounts, which removes both the login flow and the reason to store anyone's data centrally.
[p] The import covers 643 PTA components across 29 subjects, 291 of which carry a date; a separate SE overview adds 133 test moments. That is small enough to ship as a read-only dataset and large enough that manual entry was never realistic.
[alt] W3Plan Period 2 overview spanning weeks 42 to 49 with a weekly busy-week workload indicator above chronological PTA exam rows.
[caption] Period 2 overview (wk 42–wk 49) combining a weekly workload bar (druk busy weeks) with chronological PTA exam moments, weights, and laatste kans markers.

### Section 3 — "What a week looks like"
[h2] What a week looks like
[li] A weekly calendar with school exams and study blocks side by side.
[li] Domain hours, so time is divided across subjects rather than by mood.
[li] Per-test checklists for what actually has to be learned.
[li] Grade calculators, because the next question after a test is what it did to the average.
[alt] W3Plan per-test modal for SE3 Straling, Quantum en Kern- en deeltjesprocessen (PTA 1605) showing study progress and split Doen and Kennen checklists.
[caption] A per-test workspace (SE3: Straling, Quantum en Kern- en deeltjesprocessen, PTA 1605) with progress tracking and split Doen (practice) and Kennen (theory) checklists.
[alt] W3Plan Cijfers tab listing recommended exam retakes ordered by how much each point raises the SE average above the weighted target-grade calculator.
[caption] The Cijfers tab ranking recommended retakes by how much each point raises the SE average (+0,35 for Nederlands, +0,25 for Wiskunde B), above the weighted target-grade calculator.

### Section 4 — "Two decisions"
[h2] Two decisions
[h3] Builds that update themselves
[p] The desktop builds auto-update, and ship as a Windows installer and as a DMG or ZIP on macOS (the ZIP is what the updater uses). Distribution is the least glamorous and most fragile part of a desktop app: installers, update channels and two platforms that fail in different ways. It is also the part that turns a project into something classmates can actually use.
[p] More on why the distribution was the hard part →
[h3] A bridge, not an autopilot
[p] W3Plan ships with a local MCP bridge so an assistant can read the week and propose study blocks. The proposals land in the calendar, where a student can review them like any other entry — the planner stays the place where the decision is made.
[alt] W3Plan Vandaag view displaying dashed Voorstel study block suggestions with one-click Zet erin confirmation buttons beside current study topics.
[caption] The Vandaag view showing proposed study blocks (Voorstel) waiting for one-click approval (✓ Zet erin) before entering the calendar.

### Section 5 — "What it cannot do"
[h2] What it cannot do
[p] There is no account and no sync: a schedule lives on the machine the app runs on. That is the trade for keeping student data off a server — no login, no cloud copy, nothing to expire — but it also means the week does not follow you to another computer.
[p] The PTA dataset is Were Di Drie's: 643 components across 29 subjects, bundled read-only with the build. Another school means another dataset, and a new school year means shipping the app with the new one.
[p] The MCP bridge is deliberately not an autopilot. It can read the week and suggest study blocks, but it cannot put them on the calendar; a student still approves each one.

### Section 6 — "In use"
[h2] In use
[p] W3Plan is a team project. Billie, Yannis Raijmakers and I built the base app together as a trio, and Yannis and I kept developing it further for senior secondary students at Were Di Drie — which meant the data model had to survive contact with a real school calendar rather than a sample one.
[blockquote] “This replaced my whole planning workflow, and it’s even easier now.”
[caption] Yannis Raijmakers Co-creator
[blockquote] “You can tell this was built on six years of learning to plan. It’s all in one app.”
[caption] Maths teacher Were Di Drie

### Section 7 — "Try it"
[h2] Try it
[p] Watch the walkthrough or get the builds from the installers repository.

### Pager titles
[pager] Cortex
[pager] PapersPlease

---

## `work/papersplease/index.html`

**PapersPlease**

[h1] PapersPlease
[lede] A literature crawler that searches five academic APIs, reads the abstracts, and keeps the papers that actually answer the question — for people and for coding agents.
[spec · Role] Independent project
[spec · Stack] Python 3.10+, standard library
[spec · Status] Open source
[alt] PapersPlease terminal UI showing six in-scope research papers, relevance scores, open-access and Sci-Hub links, and the abstract detail pane.
[caption] The terminal browser: in-scope papers with relevance scores, access links, and the abstract kept in view while deciding.

### Section 1 — "Search is not screening"
[h2] Search is not screening
[p] Academic search is good at finding papers that share vocabulary with a query and bad at knowing what the query meant. A search for strength training in older adults returns work on strength in children, work where strength is an outcome rather than an intervention, and reviews that cite the papers you actually wanted.
[p] PapersPlease adds the step that usually happens by hand: read the title and abstract, decide whether the paper is in scope, adjacent or irrelevant, and only then follow the link.

### Section 2 — "One pipeline, four surfaces"
[h2] One pipeline, four surfaces
[p] The same core sits behind four ways to use it:
[li] A CLI for a single query, with flags for count and interactivity.
[li] A TUI for moving through results and abstracts without leaving the terminal.
[li] A Python library for putting the pipeline inside another script.
[li] An MCP server so a coding agent can search literature as a tool call.
[p] Four surfaces is a constraint on the design: the screening logic cannot live in the CLI's output formatting or the TUI's widgets, so it sits in one place and every surface renders the same verdicts.
[alt] PapersPlease terminal live pipeline showing candidate counts arriving from epmc, crossref, openalex, and arxiv before abstract screening.
[caption] Live progress across the five pipeline stages as epmc, crossref, openalex, and arxiv return candidates before abstract screening.

### Section 3 — "Reading before downloading"
[h2] Reading before downloading
[p] PapersPlease queries Europe PMC, Crossref, arXiv, Semantic Scholar and OpenAlex, then screens each candidate's title and abstract for scope: does it study the population, intervention and outcome the query asked about, and does the causal direction match? Results are grouped as in-scope, adjacent or rejected, with a relevance score.
[p] For the papers that survive, it resolves open-access links and verifies that a download is actually a PDF rather than a landing page. A link that 404s is worse than no link, because it costs the same attention and returns nothing.
[code] left as is
[alt] Output of papersplease explain showing expanded synonym facets for unhealthy diet and type 1 diabetes, coverage threshold, and causal direction.
[caption] `papersplease explain` inspecting the offline scope contract — expanded synonym facets, coverage guard (≥ 0.70), and causal direction (unhealthy diet → type 1 diabetes).

### Section 4 — "Zero dependencies"
[h2] Zero dependencies
[p] The core runs on the Python standard library: HTTP, JSON, the CLI and the terminal interface. The only optional extra is PDF text extraction. That makes it installable anywhere Python exists, with no lockfile to rot and no transitive surprises. The trade-off is real — HTTP retries, terminal layout and argument parsing are written rather than imported — but it keeps the tool small enough to read in an afternoon.

### Section 5 — "What it cannot do"
[h2] What it cannot do
[p] This is a screening aid, not a systematic review. Abstracts omit methods, overstate findings and sometimes lie; the heuristics will put a relevant paper in the rejected group. Coverage is limited to the five sources it queries, and the final judgement is still reading the paper. The tool's job is to make that pile smaller and better labelled, not to replace it.
[alt] Full PapersPlease CLI scope report grouping candidates into IN SCOPE, ADJACENT, and REJECTED buckets with explanation lines for domain-sense exclusions.
[caption] The full CLI scope report separating IN SCOPE, ADJACENT, and REJECTED candidates — including domain-sense rejections like filtering out cardiac hypertrophy on a muscle-hypertrophy query.
[p] Why a tool like this writes nothing to a service, and what that buys and costs, is in Plain files, no accounts.

### Section 6 — "Try it"
[h2] Try it
[p] The repository has the install line, the CLI and TUI usage, and the MCP configuration.

### Pager titles
[pager] W3Plan
[pager] How the hero is dithered

---

## `writing/school-planner-distribution/index.html`

**A school planner is a distribution problem**

[crumb topic] Desktop · W3Plan
[kind] Essay
[h1] A school planner is a distribution problem
[lede] The calendar is the part you see. What made W3Plan usable was the school's data, an installer that updates itself, and a boundary that keeps student schedules on the device.
[spec · Published] 27 Nov 2026
[spec · Reading] 4 minutes
[spec · Topics] Desktop, distribution
[spec · Project] W3Plan

### Section 1 — "The calendar is the easy part"
[h2] The calendar is the easy part
[p] A planner app assumes you already know what has to be done. At school, the hardest question comes earlier: which tests are coming, which subjects they belong to, and how many study hours each one deserves. The school publishes a test calendar, the study hours are supposed to be divided across subjects, and the two live in different places. Most students resolve this with a paper agenda and a screenshot.
[p] W3Plan starts from the school's PTA export instead. Exams, domain hours, per-test checklists and grade calculators all sit on one calendar, because the calendar is already the shape the week has. The interface is the visible part. It is not the part that took the most care.

### Section 2 — "Import is the product"
[h2] Import is the product
[p] The current import covers 643 PTA components across 29 subjects. 291 of those carry a date; a separate SE overview adds 133 test moments. That is too much to enter by hand and small enough to ship as a read-only dataset. The app loads it directly from a bundled local JSON dataset.
[p] This is the difference between a demo week and a real one. Once the school's exams are on the calendar, a study block has something to divide. Without the import, the planner is a nicer-looking blank page; with it, the first screen already knows the week.

### Section 3 — "The privacy boundary simplifies the architecture"
[h2] The privacy boundary simplifies the architecture
[p] PTA data is published by the school, so it is treated as public and read-only. A student's own schedule is not. It stays on the device, and there are no student accounts. That one decision removes the login flow, the session expiry, the password reset and the reason to keep a copy of anyone's week on a server.
[p] It also removes a feature: there is no account sync between machines, so the schedule lives with the device it was made on. That is a real cost, but it is the kind of cost that can be explained in a sentence. A planner for a school week does not need a multi-tenant backend to be useful.

### Section 4 — "Distribution is the feature"
[h2] Distribution is the feature
[p] The desktop builds auto-update. They ship as a Windows installer and as a DMG or ZIP on macOS; the ZIP is what the updater uses. Installing and updating turn out to be the least glamorous and most fragile part of the app: two platforms, two sets of failure modes, and no way to fix a bad release by editing a server.
[p] A web build avoids installers, but it does not remove the data boundary: the schedule still has to stay on the device rather than becoming a server session. The desktop build is the version that reaches a classroom laptop and keeps its files there. The cost is that distribution becomes the product.

### Section 5 — "Eight students is a real test"
[h2] Eight students is a real test
[p] W3Plan was built for senior secondary students at Were Di Drie. It has been adopted by 8+ final-year students and praised by teachers. That is not a mass market, but it is enough to test the parts a sample week never does: a real PTA export, a real exam period, and a real student deciding whether to trust the plan.
[p] The project is a team effort. Billie, Yannis Raijmakers and I built the initial base app together, and Yannis and I kept developing it out for the school. The division mattered less than the shared constraint: the data model had to survive contact with a real school calendar.

### Section 6 — "What is still missing"
[h2] What is still missing
[p] There is no mobile app, no account sync, and the import is shaped by one school's data. Those are the same boundaries as the local-first choice, seen from the other side. Adding another school would mean mapping another export, not adding another view to the calendar.
[p] That is the lesson worth keeping: for a tool built around an institution, start with the data and the install. The calendar is the last thing to polish, not the first. W3Plan is at its best when the school's data is already there and the student only has to decide what to do with the week.

### Pager titles
[pager] The forgetting curve is not a schedule
[pager] The hero is dithered, not blurred

---

## `writing/dithering-the-hero/index.html`

**The hero is dithered, not blurred**

[crumb topic] Rendering
[kind] Essay
[h1] The hero is dithered, not blurred
[lede] The scene on the home page is a normal Three.js render quantised down to fourteen base levels per channel with an edge-preserving 8×8 Bayer pass at the desk, and down to ten levels on a coarse printed grid at sea. That single pass is most of the look.
[spec · Published] 27 Nov 2026
[spec · Reading] 9 minutes
[spec · Topics] GLSL, rendering, Three.js
[spec · Source] GitHub ↗
[alt] The home page at midnight: a dithered night sky with a full moon and stars, a floating desk over rippled water holding a laptop, notebook, rooibos tea mug, orbiting crystal and Little Pierre plushie, beside the name Thijn Köhne in large white type.
[caption] Midnight on the home page. The sky and moon reflection are where the dither is easiest to see: gradients that would normally band are broken into a stable 8×8 pattern instead, while the desk, terminal glyphs and Little Pierre stay crisp.

### Section 1 — "Why dither at all"
[h2] Why dither at all
[p] A smooth gradient is one of the hardest things to show on an 8-bit display. Step through a sky slowly enough and the rounding errors line up into visible bands. The usual fix is to add noise, which trades banding for grain.
[p] Dithering makes the trade on purpose. Reduce the palette to a deliberately small number of levels, then choose which level each pixel gets based on its brightness and a threshold pattern. At a distance the eye averages the pattern back into a tone; up close it is a texture. That texture is the point, not a side effect.
[p] At the desk the hero uses fourteen base levels by day, rising to twenty at midnight, and expands to roughly thirty-one along high-contrast edges. Zooming into the notebook or the laptop raises the level count to twenty-eight and narrows the blocks toward one CSS pixel. Coarse enough that sky and water show a deliberate halftone texture, crisp enough that wood, terminal text and Little Pierre stay legible.

### Section 2 — "Bayer, without the lookup table"
[h2] Bayer, without the lookup table
[p] Ordered dithering uses a fixed matrix of thresholds: an 8×8 grid of values that repeats across the screen. The usual implementation stores 64 numbers in an array or a texture. The shader builds the same pattern recursively instead, from one two-by-two function:
[code] left as is
[p] Each step halves the coordinate, evaluates the smaller pattern, and folds it back in at a quarter of the weight. The result is a 64-value threshold field in the range 0–1, generated from a few instructions and no memory. Subtracting 0.5 turns it into the signed offset the quantiser wants.
[p] The pattern is why the result reads as print rather than television static. Noise varies per pixel and per frame; Bayer repeats, so the eye can lock onto it and the image holds still even when the camera moves.

### Section 3 — "One pass, after the tone map"
[h2] One pass, after the tone map
[p] The scene is rendered normally, tone-mapped and converted to display space by an `OutputPass`, and only then handed to the dither pass, so the levels are quantised in display space rather than the linear space the scene was lit in.
[p] Earlier versions snapped the texture fetch to a coarse block first, which made fine laptop text and thin geometry edges look cloudy. The current pass takes one native-resolution sample and uses hardware screen-space derivatives (`dFdx`/`dFdy`) to protect sharp edges at zero extra texture bandwidth:
[code] left as is
[p] That single-tap split is the trick. Open gradients in the sky, sea and soft shadows have near-zero derivatives, so they receive the full 8×8 Bayer texture. High-contrast silhouettes and terminal glyphs trigger `detailMask`, relaxing dither strength and widening colour levels so text stays razor sharp without paying for a five-tap filter. A light vignette darkens the corners before quantisation, so they settle into clean halftone instead of clipping.
[alt] 2× nearest-neighbour detail crops of the hero: the left panel shows the 8×8 Bayer pattern across the dusk sky and mountain gradient; the right panel shows the midnight laptop terminal text and Little Pierre plushie kept sharp by the derivative edge mask.
[caption] 2× nearest-neighbour crops. Left: open dusk sky and mountain gradients take the full 8×8 Bayer matrix. Right: in the midnight frame, high-contrast terminal glyphs and silhouettes trigger `detailMask` and stay sharp.

### Section 4 — "The grid is 1.55 to 1.75 CSS pixels wide"
[h2] The grid is 1.55 to 1.75 CSS pixels wide
[p] The pass does not use `gl_FragCoord` any more. `uResolution` carries the canvas size in CSS pixels, and the shader divides it by `uPixelSize` to get a whole number of cells across and down: `cells = max(vec2(1.0), floor(uResolution / uPixelSize + 0.5))`. Each fragment maps its `vUv` into that cell grid. Because the cell is defined in CSS pixels rather than device pixels, the pattern keeps its width from a phone to a 4K monitor without ever scaling by the pixel ratio.
[p] At the desk `uPixelSize` is 1.55 CSS pixels on wide screens and 1.75 on narrow ones. The composer still renders at physical resolution: the renderer caps its pixel ratio by hardware tier — 1.0 on phones and low-power laptops, 1.25 on integrated GPUs and 1.5 on desktop GPUs — and the composer's targets are sized explicitly from that buffer, with `setPixelRatio(1)`. Zooming into the notebook or the laptop lerps the cell toward one CSS pixel, raises the level count from 14 to 28 and lowers dither strength from 0.8 to 0.26 so the page being read stays clean.

### Section 5 — "At sea, the grid becomes print"
[h2] At sea, the grid becomes print
[p] Scroll past the desk and the hero stops being a desk. A chart unfolds, the camera pulls back to a cutter carrying Little Pierre between five harbour islands — one per project, built from instanced boxes, cones and rocks in `src/hero/archipelago.js` — and the dither pass changes job. Once the story passes `storyZoom` 0.4025, `_sizeScene()` drops the drawing buffer to one sample per printed pixel: a grid of 2 CSS pixels on portrait screens and 3 to 5 pixels on wide ones, picked from the viewport height with `round(height / 260)` and clamped between 3 and 5.
[p] At sea `uPixelSize` is set to that same number, so each Bayer cell lands on exactly one rendered pixel. `uLevels` drops to 10, rising to 16 at midnight; `uStrength` rises to 0.94; edge preservation is switched off. The canvas uses `image-rendering: pixelated`, and when the fill-rate budget allows, the composer first renders the tiny buffer at twice its size so the pass gets cleaner colour samples than one texel per cell. The result is not a smooth scene with a pattern on top: it is a printed map, with a 4×4 Bayer sunset drying on a line on the first island, a hard pixel edge and a postcard that curls off the desk toward the camera as the pier shrinks away (`src/hero/print.js`). The grid switch happens once when the story crosses the threshold, so the Bayer pattern never crawls while the camera travels.
[alt] The home page at sea in daylight: the Dither Studio island on a round quay with a red-roofed print workshop, water wheel and poster line, Little Pierre on the cutter at the dock, and the dithered sea rendered as a coarse printed grid beside the project title and links.
[caption] At sea in daylight (12:00): the camera has left the desk, the pixel grid has widened to 3 CSS pixels, and the sea, island and boat read as a coarse printed map rather than a smooth 3D scene.

### Section 6 — "The palette moves with the scene"
[h2] The palette moves with the scene
[p] Dithering is only half of the look. The other half is that the palette is not fixed: the scene's atmosphere is sampled continuously across a full 24-hour cycle of seven stops — midnight, pre-dawn, dawn, daylight, golden dusk, twilight and back to midnight — interpolated with a smoothstep.
[p] The same scalar drives the entire page. A matching pair of light and dark editorial palettes is sampled on the CPU and written to CSS custom properties, so the paper, ink, accent, favicon, dithered mountain footer and Little Pierre all shift together with the sky. One number, one light.
[p] That is also why the dial can be dragged instead of toggling a theme. There is no discrete dark mode to switch: there is a time of day, and everything samples it.
[alt] The home page at dawn: a rose dithered sky over mountain silhouettes, berry-red UI accent, porcelain espresso cup and Little Pierre plushie on the floating desk.
[caption] Dawn (06:36): low rose sky, berry editorial accent and morning espresso.
[alt] The home page in daylight: a sage-mint dithered sky over sunlit water, deep emerald UI accent, dark laptop terminal and blue Little Pierre plushie.
[caption] Daylight (12:00): sage-mint sky and sunlit water paired with deep emerald type tokens.
[alt] The home page at golden dusk: an apricot-amber dithered sky, warm paper tones, terracotta UI accent and the evening rooibos tea mug appearing on the desk.
[caption] Golden dusk (18:14): low warm sun, amber paper tokens, and the cup transitioning from espresso to rooibos tea.
[alt] The home page at twilight: a dark plum sky over mountain silhouettes, light-on-dark UI, lit laptop terminal, steaming mug and a glowing orbiting crystal.
[caption] Twilight (20:10): the page switches to light-on-dark type, the laptop screen lights the desk and the orbiting crystal starts to glow.

### Section 7 — "What it costs"
[h2] What it costs
[p] The new scene adds more than islands: the sun casts real shadows from a 1024-pixel shadow map (512 on the low tier), and the sky, water and five harbours all sample the same time-of-day palette as the desk. The post pass is cheap; the scene is not. A full Three.js scene with a custom ripple plane, particles, shadows and a composer is a lot of work for a background, so the module is loaded on idle rather than in the first payload, the renderer pauses when the hero scrolls out of view or the tab is hidden, and visitors with Save-Data get a static background instead. With `prefers-reduced-motion`, the clock stops: no drift, no entrance, no ripples, but the dither remains.
[p] To keep phones and low-end PCs smooth, `detectRenderQuality()` classifies hardware upfront — dropping water tessellation, particle counts, pixel ratio and frame cadence on modest GPUs, and capping software renderers at 12 fps — while a runtime frame-time guard steps resolution down automatically if frames slip. Input still gets the next frame on a capped device; only ambient motion waits for the idle cadence. The 2D Bayer cameos and mountain footer only paint when scrolled into view, using zero CPU at rest.

### Section 8 — "Read it"
[h2] Read it
[p] The pass is in `src/hero/dither.js`, the quality tiers in `src/hero/renderer.js`, the palette in `src/hero/atmosphere.js`, and the order of passes and grid sizing in `src/hero/HeroScene.js`. The five islands and the route are in `src/hero/archipelago.js`, the chart scroll in `src/hero/voyage.js`, and the travelling postcard in `src/hero/print.js`. The source for the site is on GitHub.

### Pager titles
[pager] A school planner is a distribution problem
[pager] Plain files, no accounts

---

## `writing/plain-files/index.html`

**Plain files, no accounts**

[crumb topic] Local-first
[kind] Essay
[h1] Plain files, no accounts
[lede] Five projects, one rule: the data belongs in a folder the person can inspect, move and back up without asking a server for permission.
[spec · Published] 27 Nov 2026
[spec · Reading] 7 minutes
[spec · Topics] Local-first, file formats
[spec · Projects] Five

### Section 1 — "The default is somebody else's computer"
[h2] The default is somebody else's computer
[p] Most software now assumes an account. Notes, images, plans and research live in a service, in a format the service defines, reachable while the service is reachable. It is a good deal for synchronisation, and a bad one for everything else: the tool can disappear, the format can change, the price can move, and the data cannot be opened without the app that wrote it.
[p] The five projects on this site point the other way. Not because the cloud is evil, but because for these particular tools the local version is simpler, faster and easier to trust. The file is the interface.

### Section 2 — "What that looks like in practice"
[h2] What that looks like in practice
[li] Hilt keeps notes, cards and plans in a local SQLite file; cloud sync is an optional layer above it, not the place the data lives.
[li] Dither Studio's web build opens from its own folder with no build step and no runtime dependencies. A finished piece exports as PNG, text, WebM or a JSON recipe; the recipe is the whole setup, readable in any editor.
[li] Cortex reads a vault of Markdown where it already lives. There is no import, no database and no copy. If the app is deleted, the notes are untouched.
[li] W3Plan keeps a student's schedule on the device. The school's PTA data ships as a read-only JSON dataset, kept separate from a student's own schedule.
[li] PapersPlease writes nothing to a service at all. It queries public APIs, links to open-access papers, and leaves the reading to you.

### Section 3 — "What it buys"
[h2] What it buys
[p] It opens. No session check, no loading state, no "contact your administrator". A folder of static files is the fastest kind of app there is.
[p] It works offline. On a train, in a basement, on a school network that blocks everything. The tool does not care, because nothing essential is remote.
[p] The files outlive the app. Markdown, PNG, WebM and JSON are readable without this codebase. That is the real exit plan: not a data export feature, but data that never needed exporting.
[p] Backups are boring. A folder can be copied, zipped, put in git or dropped on a USB stick. There is no restore flow to test and no account recovery to lose.
[p] There is no permission model. No sharing settings, no roles, no link that is accidentally public. Access is whatever the filesystem says it is.

### Section 4 — "What it costs"
[h2] What it costs
[p] No sync. Two machines mean two copies, and merging them is the user's problem. This is the biggest cost and the one that rules out some products entirely.
[p] No collaboration. Two people editing the same file at the same time is a hard problem, and "put it in a shared folder" is not a solution. A tool that needs real-time collaboration needs a server; pretending otherwise just moves the conflict.
[p] You own the backups. Local-first means the failure mode is local too. A deleted folder is gone unless the person made a copy.
[p] Distribution is on you. Installers, updates and code signing are the unglamorous tax on desktop software. W3Plan ships auto-updating builds for Windows and macOS, and that machinery took more care than some of the features.
[p] Local compute has a ceiling. Anything that needs a large model or a lot of CPU is harder without a server, and sometimes not worth doing locally at all.

### Section 5 — "Where the cloud earns its place"
[h2] Where the cloud earns its place
[p] W3Plan is a clean example of that boundary. The school's PTA calendar is published data that every student needs and no student should edit. Shipping it as a read-only JSON dataset — separate from the student's own schedule and updated when the school publishes a new export — keeps the division clear because the data has an owner and a direction: published by the school, consumed by the app, never written back.
[p] That is a reasonable rule of thumb. Data a person creates stays local. Data an institution publishes can be fetched. Data two people must edit at once needs a real sync model, and the product should say so rather than pretend a folder is one.

### Section 6 — "The test"
[h2] The test
[p] A simple question decides most of these cases: if the service disappeared tomorrow, what would the user still have? If the answer is "a folder of files that open in anything", the design is probably right. If the answer is "a login screen", it is worth asking what the account is actually buying.
[p] The projects are linked from the work section; each has a longer write-up, including the parts where local-first was the harder choice.

### Pager titles
[pager] The hero is dithered, not blurred
[pager] Little Pierre, a mascot that stays quiet

---

## `writing/little-pierre/index.html`

**Little Pierre, a mascot that stays quiet**

[crumb topic] Design
[kind] Essay
[h1] Little Pierre, a mascot that stays quiet
[lede] A blue capsule with two white pills for eyes and two stubby feet. Why Little Pierre follows the rules of classic character reduction, how his colour moves with the hour, and why he is welcome on this portfolio and banned from Hilt.
[spec · Published] 16 Dec 2026
[spec · Reading] 8 minutes
[spec · Topics] Mascot design, character, dithering
[spec · Source] GitHub ↗
[alt] Four Bayer-dithered views of Little Pierre across the 24-hour palette: berry at dawn, emerald with sunglasses at daylight, amber reading at golden dusk, and moonlit cobalt sleeping at midnight.
[caption] One character across four hours of the same day. The cobalt source render is re-mapped client-side onto a five-tone 8×8 Bayer ramp pulled from the active page tokens.

### Section 1 — "Why a mascot here, and not in Hilt"
[h2] Why a mascot here, and not in Hilt
[p] Most software mascots fail for the same reason: they do not know when to leave the screen. Clippy sat on top of an unfinished letter and offered to reformat it. Duolingo's Duo turns a missed day into guilt over a streak counter. Both mistakes share a premise — the character talks at the user and interrupts the work.
[p] Little Pierre does none of those things. He has no speech bubbles, no modal overlays, no notification badges and no streak logic. On the home page he sits as a small plush object on the right edge of the desk; on subpages he stands in the margin next to headings or peeks over the footer. Clicking him makes him wobble, and nothing breaks if you ignore him entirely.
[p] That boundary also explains where he is absent. As the Hilt case study notes, Hilt explicitly banned mascots alongside XP, leaderboards and streak counters. A study tool is an instrument: colour and screen space there belong strictly to recall scores, schedules and source material. A personal portfolio is a workshop desk rather than an instrument panel, which is the only place a desk companion earns its footprint.

### Section 2 — "Reduction first: shape language, silhouette and Kindchenschema"
[h2] Reduction first: shape language, silhouette and Kindchenschema
[p] Character design starts with primitive geometry before any surface detail. Triangles carry speed, tension or warning; squares read as rigid and architectural; circles and rounded capsules read as approachable and calm. Little Pierre is a single vertical capsule with two small pill feet — zero sharp corners anywhere on the outer contour.
[p] That level of stripping down follows Scott McCloud's rule of amplification through simplification from Understanding Comics. Removing anatomical detail does not make a figure emptier; it moves it away from one specific face toward a universal icon the viewer reads into, while leaving the desk and terminal concrete around it — what McCloud calls the masking effect. Dick Bruna spent over a decade reducing Nijntje (Miffy) to two dots and a cross for the same reason: when nothing extra remains, every remaining curve carries the whole character.
[p] The proportions also follow Konrad Lorenz's 1943 Kindchenschema (baby schema): a 1:1 head-dominant body without a separate neck, a high rounded dome, large eyes set slightly below the midline, a tiny mouth tucked close between them and short rounded feet. Pushing those ratios too far toward realism hits the uncanny valley; keeping them strictly geometric keeps the figure warm without pretending to be alive.
[p] The practical test is silhouette and scale. At `72` pixels wide on the about cameo (`4.5rem`), in the `104×104` colophon icon or scaled up onto the full-screen 404 stage, the outline has to read immediately as one solid shape with two vertical pills inside it.

### Section 3 — "No arms, floating props"
[h2] No arms, floating props
[p] Little Pierre has no arms. On a small ordered-dither grid — often `46` to `68` cells across — protruding limbs break the silhouette, tangle with neighbouring text and clip into props whenever a pose changes. Dropping arms keeps the torso clean from every angle.
[p] To differentiate the `19` poses registered in `POSE_SRC`, objects sit in three predictable places instead of hands: on the ground in front of his feet (`reading`, `study`, `laptop`), on top of the dome (the explorer helmet in `cortex`, the police cap in `papersplease`, the painter cap in `dither-studio`), or floating clear to one side (the `Z` letters in `sleeping`, the constellation in `stars`, the CMYK roller in `dither-studio`).
[p] Even the multi-character `w3plan` variant keeps the rule. Rather than drawing different outfits or limbs for a three-person team, the trio is built from three capsules distinguished only by subtle height differences, a pair of glasses, a seated laptop and a camera strap.
[caption] Live 8×8 Bayer cameos rendered by `src/ui/ditherMascots.js`: the base silhouette beside five project-specific variants using hats, ground objects and floating side props.

### Section 4 — "Five expressions and the worst-case test"
[h2] Five expressions and the worst-case test
[p] A mascot that looks pleasant on a landing page often fails on an error screen. Cheery smiles next to a broken URL read as smug, so Little Pierre was tested on the worst-case state first: the `404` page.
[p] Because the face is only two pills and a small arc, five expressions cover the whole site without redrawing the body. Swapping pill height, curvature or angle gives `hello` (open pills), `happy` (upward arcs), `confused` (one squinting eye under a lowered brow beside a taller open eye), `cool` (dark sunglasses) and `sleeping` (downward arcs and floating Zs).
[p] On `404.html`, `src/notfound.js` puts the `confused` sprite on the left side of the stage (roughly `27%` across on desktop, `28%` in portrait) looking directly up and right into a Bayer-dithered `404` positioned inside his eye-level cone. He inspects the missing route alongside the visitor instead of celebrating an error.
[caption] The five core expressions rendered live. Drag the time-of-day dial to watch the entire row shift palette in real time.

### Section 5 — "One cobalt channel, five editorial tones"
[h2] One cobalt channel, five editorial tones
[p] A fixed saturated brand blue clashes as soon as the site's light changes from emerald daylight to rose dawn, amber dusk or moonlit midnight. To keep Little Pierre coherent with the paper and ink around him, his cobalt source colour is treated as a mask channel rather than a final pigment.
[p] When `extractCameoSprite()` in `src/ui/ditherMascots.js` loads a pose PNG, it first strips the backdrop — either directly from real alpha on pre-cut PNGs or via edge flood-fill followed by a two-pass anti-aliased edge defringe so dark mode never gets white halos or gray contact puddles. Every remaining pixel is sorted into one of three classes:
[li] Class 1 (body). Cobalt-blue body pixels are mapped to brightness and quantised through an 8×8 Bayer matrix across a 5-tone editorial ramp built by `readMascotTodPalette()` in `src/ui/mascotPalette.js` from the active CSS tokens `--portrait-lo`, `--accent` and `--portrait-hi`.
[li] Class 2 (eyes and Zs). Interior white pill eyes and floating sleeping Zs render through `eyeWhite` and `eyeShadow` so the eyes stay crisp regardless of how dark the body turns.
[li] Class 3 (props). Objects guarded by `isProtectedPropZone()` and `isNonBodyProp()` — flashcard pencils, the `dither-studio` CMYK roller, the `cortex` treasure map, the `papersplease` cap — render in 4-level-per-channel true-color RGB Bayer halftone, dimmed to `0.88` at night.
[code] left as is
[p] The same clock drives poses where context calls for it. On the About section of the home page, `data-dither-mascot-day="cool"` puts sunglasses on him during daylight and `data-dither-mascot-night="sleeping"` curls him to sleep once the sky hits night.

### Section 6 — "From 2D cameo to 3D desk plushie"
[h2] From 2D cameo to 3D desk plushie
[p] On the hero desk, Little Pierre moves from a 2D sprite into Three.js geometry via `createMascotPlush()` in `src/hero/workstation.js`. An 11-point profile revolved through `LatheGeometry` (`28` radial segments, `0.285` units tall, tilted back `-0.06` radians) gives him the exact same silhouette as the 2D illustrations, paired with two `CapsuleGeometry` feet resting on the oak desk.
[p] His surface uses a matte `MeshPhongMaterial` (`shininess: 18`) whose body, specular and mouth colours sample the 9-stop `MASCOT_TOD_STOPS` ramp continuously with the atmosphere clock, so the 3D plushie and the 2D Bayer cameos below the fold always wear the same light.
[p] Five swappable 3D face groups — `faceSmile`, `faceHappy`, `faceConfused`, `faceSleepy` and `faceCool` — sit flush against the front of the capsule. Clicking him on the desk, or typing `pierre` inside the laptop terminal, triggers a damped squash-and-stretch wobble and switches randomly to a new expression.
[alt] Close-up of the 3D Little Pierre plushie sitting on the hero desk beside the laptop and mug, rendered through the scene's 8×8 Bayer dither pass.
[caption] Little Pierre on the hero workstation in `src/hero/workstation.js`: 11-point `LatheGeometry` capsule and matte plush shader.
[alt] The 404 stage rendered by src/notfound.js showing confused Little Pierre on the left looking up-right at a Bayer-dithered 404.
[caption] The `404` stage in `src/notfound.js`: worst-case testing puts the confused sprite beside the missing route rather than smiling at it.

### Section 7 — "Five rules that stay behind"
[h2] Five rules that stay behind
[li] Stay out of the work. A companion belongs in the margin or on the desk, never over a document, a study deck or a button the user came to click.
[li] Reduce until only the silhouette remains. If a character still reads at 46 pixels wide in monochrome dither, extra lines were noise.
[li] Drop limbs that tangle. Floating props and headwear identify nineteen contexts cleanly without turning small sprites into clutter.
[li] Design the error state first. Test every mascot against a 404 or empty state before keeping it on a landing page.
[li] Share the page's palette. Treat character colour as a channel that reads the site's light rather than fighting it.
[p] The 2D pipeline lives in `src/ui/ditherMascots.js` and `src/ui/mascotPalette.js`, the 3D plushie in `src/hero/workstation.js`, and the 404 stage in `src/notfound.js`. The dithering shader itself is covered in The hero is dithered, not blurred, and the site build notes sit in the colophon.

### Pager titles
[pager] Plain files, no accounts
[pager] The dots came first
