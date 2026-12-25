Language: de

---

## `work/hilt/index.html`

**Hilt**

[h1] Hilt
[lede] Unser aktuelles Projekt, bei dem wir aktiv auf das MVP (Minimum Viable Product) hinarbeiten: ein lokaler Lern-Workspace, gemeinsam mit Yannis Raijmakers gebaut, der Notizen, Quellen, adaptive FSRS-Karteikarten und kalenderbasierte Planung zusammenführt — lokal auf einem reinen Rust-Kern laufend, mit lokaler KI und Cloud-KI sowie Online-Synchronisation über ein Google-Konto.
[spec · Role] Mitentwickler · Architektur, Rust-Kern, UI und Designsystem mit Yannis Raijmakers
[spec · Stack] Rust, SwiftUI, Dioxus, SQLite, FSRS, MCP
[spec · Status] Aktuelles Projekt · Arbeit am MVP (Minimum Viable Product)
[outcome] MVP in aktiver Entwicklung — lokal-first native Builds für macOS, iPadOS/iOS, Windows, Linux und WASM auf Basis einer einzigen reinen Rust-Engine, kombiniert mit lokaler KI, Cloud-KI und Online-Synchronisation über ein Google-Konto.
[alt] Hilt v3 Today-Ansicht unter macOS mit der Vier-Bereiche-Seitenleiste, der 14-Tage-Budgetleiste, dem täglichen FSRS-Wiederholungsblock, Lernaufgaben und dem Posteingang mit Wochenpuffer.
[caption] Der v3-Today-Bildschirm: Liquid-Glass-Seitenleiste mit vier Bereichen, 14-Tage-Budgetringe, täglicher FSRS-Wiederholungsblock und Lernaufgaben neben einem Posteingang, der den Wochenpuffer vor der Schlafenszeit verfolgt.

### Section 1 — "Schluss mit fünf zusammengeklebten Apps"
[h2] Schluss mit fünf zusammengeklebten Apps
[p] Effektiv zu lernen bedeutet oft, fünf Werkzeuge zu jonglieren, die nicht miteinander sprechen: Notion für Vorlesungsnotizen, Anki für Karteikarten, Google Calendar für Prüfungen, einen separaten Pomodoro-Timer und eine Aufgabenliste. Die Reibung entsteht in den Lücken dazwischen — Notizen bleiben passiv, Karten geraten aus dem Takt zu anstehenden Klausuren, und jede Sitzung beginnt mit der Frage, was überhaupt zuerst geöffnet werden soll.
[p] Hilt ist unser aktuelles Projekt auf dem Weg zum MVP (Minimum Viable Product). Es vereint den gesamten Lernkreislauf in einem Workspace, der lokal auf dem eigenen Gerät läuft — Quellen, Notizen, adaptive FSRS-Karteikarten, Fehlertelemetrie und kalenderbasierte Planung — und zugleich lokale KI, Cloud-KI sowie Online-Synchronisation mit Google-Konto, Kalendern und verbundenen Geräten unterstützt. Jede Funktion durchläuft denselben Filter: Reibung abbauen, Schwachstellen gezielt treffen oder aktives Abrufen erzwingen — niemals passives Organisieren hinzufügen.

### Section 2 — "Ein reiner Rust-Kern, zwei native UIs"
[h2] Ein reiner Rust-Kern, zwei native UIs
[p] Hilt startete als React- und Electron-PWA (`Hiltweb`). Sobald sich der Lernkreislauf im Unterricht auf Apple Pencil und iPadOS verlagerte, reichte eine Browser-Hülle nicht mehr aus — native Tinte, natives PDF-Rendering und verlässlicher App-Store-Speicher zählten mehr als eine einzelne Web-Oberfläche. Gleichzeitig brauchten Nutzer unter Windows, Linux und im Browser einen vollwertigen Client, ohne dass zwei Codebasen bei Wiederholungsplänen oder Migrationen still auseinanderdriften.
[p] Die Neuentwicklung verlagert jede Domänenregel in einen Rust-Workspace aus 11 Crates unter `core/`: Schematypen (`hilt-domain`), Migrationen und kaskadierende Mutationen (`hilt-workspace`), FSRS-Planung über `fsrs-rs` (`hilt-fsrs`), Prüfungs- und Kapazitätsplanung (`hilt-planner`), Notizblöcke und LaTeX (`hilt-notes`), Importer für Anki `.apkg`, ICS und `.pptx` (`hilt-import`), gebündelte SQLite-Persistenz (`hilt-store`) sowie den MCP-Server (`hilt-mcp`). Die Logik-Crates sind strikt rein — keine Uhr, kein Dateisystem, kein Netzwerk, keine Threads; Zeit wird als Parameter übergeben.
[p] SwiftUI auf macOS, iPadOS und iOS bindet den Kern über Mozilla UniFFI ein, während ein einziger Dioxus-Client exakt dieselben Crates für Windows, Linux und WASM direkt im Prozess verlinkt. Eine Suite aus 97 Golden Fixtures in CI lässt die eingefrorene TypeScript-Referenz und den Rust-Port über identische Workspaces und Wiederholungsfolgen laufen, damit während der Neuentwicklung nichts abdriftet.
[alt] Hilt v3 Plan-Ansicht mit einer dreitägigen Kalender-Zeitleiste aus synchronisierten ICS-Vorlesungen, automatisch gesetzten FSRS-Wiederholungsblöcken und einem Rückwärts-Prüfungsplaner mit prognostizierter Erinnerungsquote.
[caption] Kalenderbasierte Planung: schreibgeschützte ICS-Vorlesungen stehen neben automatisch gesetzten FSRS-Zeitfenstern und einem Rückwärts-Prüfungsplaner, der die prognostizierte Erinnerungsquote am Prüfungstag gegen das tägliche Lernbudget rechnet.

### Section 3 — "Notizen und Karten sind ein Objekt"
[h2] Notizen und Karten sind ein Objekt
[p] Notizen von Hand in ein getrenntes Karteikarten-Deck zu kopieren ist der Punkt, an dem die meisten Studierenden aufhören, Karten zu erstellen. In Hilt zeigt jede Notiz ihre erzeugten Karten, und jede Karte verweist zurück auf Notiz und Quellseite. Ein inline getipptes `>>`, eine `==cloze==`-Lücke oder eine ausgefüllte Cornell-Stichwortspalte synchronisiert direkt in FSRS, ohne die Seite zu verlassen.
[p] Ein verlässlicher Block-Editor über nativen Desktop und SwiftUI hinweg erforderte zwei ungewöhnliche Entscheidungen. Erstens ließen kontrollierte Textfelder den Cursor bei jeder Inline-Umformung springen, sodass wir das Transaktionsmodell von `taino-edit` direkt in `hilt-notes` portierten: Zeichenoffset-Diffs, cursorbewusstes Teilen von Blöcken, IME-sichere Komposition und zusammengefasstes Rückgängigmachen liegen einmal zentral in Rust. Zweitens kompiliert LaTeX in reinem Rust über `pulldown-latex` zu nativem MathML mit 11 MINT-Fachpaketen (`mhchem`, `siunitx`, Physikeinheiten) — ganz ohne KaTeX- oder MathJax-JavaScript-Paket.
[alt] Hilt v3 Doppelansicht aus Notiz und Quellen mit einer Cornell-Biochemie-Vorlesungsnotiz, Inline-FSRS-Chips, einer Slash-Datenbanktabelle, PDF-Markierungen und einer Audioleiste mit Zeitstempeln.
[caption] Doppelansicht Note + Sources: Cornell-Stichworte mit Inline-FSRS-Chips und einer `/database`-Tabelle neben markierten PDF-Seiten und einer Vorlesungsaufnahme mit Zeitstempeln.
[alt] Hilt v3 FSRS-Wiederholungssitzung im Fokusmodus mit grünem Fortschrittsbalken, Quellenlink, Kalibrierungsergebnis und den Bewertungsknöpfen Again, Hard, Good und Easy.
[caption] Ablenkungsfreie FSRS-Wiederholung: Die Navigation tritt zurück, jede Karte verweist auf ihre Vorlesungsquelle, und die Einschätzung vor der Antwort wird gegen das tatsächliche Ergebnis geprüft.

### Section 4 — "Ruhig gestaltet, ehrliche Telemetrie"
[h2] Ruhig gestaltet, ehrliche Telemetrie
[p] Frühe Produktentscheidungen schlossen Streaks, XP, Ranglisten, Maskottchen und Zuordnungsspiele im Quizlet-Stil aus. Solche Muster erzeugen Unruhe statt Beherrschung. Auch Notion-artige Datenbank-Baukästen ließen wir weg, weil sie zu stundenlangem Wiki-Konfigurieren verleiten, in dem Notizen liegen bleiben.
[p] Das v3-Design behandelt die App als ruhiges Werkzeug: Heller Modus als Basis, feine Haarlinien für Struktur, DM Mono für jede Zahl und Farbe streng nach Bedeutung — Cyan für Aktion und Jetzt, Hilt-Grün für Beherrschung und Abschluss sowie Fachfarben für die Zuordnung. Die Navigation schrumpfte von fünf Bereichen auf vier (`Today · Plan · Study · Courses`), wobei Insights und Kalibrierung in Study aufgehen, begleitet von einer Git-artigen 16-Wochen-Übersicht ohne Streak-Zähler.
[alt] Hilt v3 Study-Insights-Ansicht mit prognostizierter Erinnerungsquote pro Fach, Balken zur Vertrauenskalibrierung, einer grünen 16-Wochen-Lernübersicht ohne Streak-Zähler und einer Liste schwacher Stellen.
[caption] Ehrliche Telemetrie in Study: prognostizierte Erinnerungsquote pro Fach, Vertrauenskalibrierung (geraten gegenüber sicher), eine 16-Wochen-Lernübersicht und eine Liste schwacher Stellen.
[alt] Hilt v3 Today-Ansicht im Dunkelmodus mit derselben Liquid-Glass-Doppelarchitektur auf dunklen Farbtokens.
[caption] Der Dunkelmodus nutzt dieselbe Doppelblatt-Architektur und semantische Farbregeln für Lernsitzungen am späten Abend.

### Section 5 — "Lokale KI und Cloud-KI, die vorschlagen statt zu überschreiben"
[h2] Lokale KI und Cloud-KI, die vorschlagen statt zu überschreiben
[p] Hilt läuft lokal auf dem eigenen Rechner und unterstützt sowohl lokale KI als auch Cloud-KI. Lokale Modelle übernehmen schnelle, private Unterstützung offline, ohne Lernmaterial vom Gerät zu senden, während Cloud-KI-Modelle für anspruchsvollere Aufgaben wie Kartenentwürfe, Handschrift-zu-LaTeX-Umwandlung und quellengebundene Lernleitfäden genutzt werden können.
[p] Die Rust-Binary bringt zudem `hilt mcp` mit, einen lokalen Stdio-MCP-Server, der alle 17 Tool-Namen und Schemata gegenüber dem `~/.hiltapp/data.json`-Spiegel eingefroren hält, damit Assistenten wie Claude Desktop oder Cursor Decks, Schwachstellen und Prüfungspläne lesen können, ohne bestehende Einrichtungen zu brechen.
[p] Für lokale KI, Cloud-KI und MCP gilt dieselbe Leitplanke: KI schreibt niemals still in die Arbeit einer Person. Jede Ausgabe erscheint cyan getönt als Vorschlag mit Quellenlink zum Behalten oder Verwerfen.

### Section 6 — "Läuft lokal, synchronisiert online mit Google"
[h2] Läuft lokal, synchronisiert online mit Google
[p] Jeder Workspace läuft zuerst lokal — gespeichert in gebündeltem SQLite und JSON mit Zip-Backups samt Medien, sodass Notizen, Karten und Wiederholungen sofort öffnen und offline weiterfunktionieren.
[p] Auf dieser lokalen Basis unterstützt Hilt die Online-Synchronisation über ein Google-Konto, damit Workspaces, Lernfortschritt, Zeitpläne und Kalenderdaten zwischen macOS, iPadOS/iOS, Windows, Linux und dem Web aktuell bleiben — geräteübergreifende Kontinuität, ohne Lernmaterial in einem reinen Cloud-Silo einzusperren.

### Section 7 — "Auf dem Weg zum MVP"
[h2] Auf dem Weg zum MVP
[p] Hilt ist unser aktuelles aktives Projekt, und unser Fokus liegt darauf, das MVP (Minimum Viable Product) zu erreichen, statt es als fertige Version zu behandeln. Eine Engine mit zwei nativen UIs verhindert abweichende Regeln, verdoppelt aber die Oberflächenarbeit: Der Rust-Kern ist den nativen Hüllen voraus, und mehrere Ansichten, das PencilKit-Canvas sowie das PDF-Seitenpanel werden noch auf volle v3-Parität gebracht.
[p] Online-Synchronisation über Google-Konten, hybride Abläufe aus lokaler KI und Cloud-KI sowie geräteübergreifende Konfliktlösung werden aktuell für das MVP zusammengefügt und gehärtet, während der lokale SQLite-Workspace die führende Datenquelle bleibt.
[p] Während der MVP-Entwicklung bleiben noch einige technische Abwägungen bestehen: Im Dioxus-Notizeditor gilt Rückgängigmachen pro Notiz (begrenzt auf 100 zusammengefasste Schnappschüsse) statt über den gesamten Workspace, und native PDF-Betrachter melden keine fortlaufende Scrollposition an Rust zurück, sodass Seitenanker nur bei expliziter Navigation aktualisieren.

### Section 8 — "Mitverfolgen"
[h2] Mitverfolgen
[p] Die App ist noch vor dem MVP, daher gibt es noch keine öffentliche Version. Der Rust-Kern, ADRs und native Clients liegen im privaten Hiltapp-Repository.

### Pager titles
[pager] Dither Studio
[pager] Cortex

---

## `work/dither-studio/index.html`

**Dither Studio**

[h1] Dither Studio
[lede] Eine Dithering-Presse für Bilder und Videos, die vollständig auf dem Gerät läuft, auf dem sie geöffnet wird: kein Account, kein Upload, kein Build-Schritt.
[spec · Role] Eigenständiges Projekt
[spec · Stack] Vanilla JS, Canvas 2D
[spec · Status] Veröffentlicht, Web und Desktop
[alt] Der Dither Studio-Editor mit einem geditherten Kunstwerk auf dunkler Zeichenfläche sowie Steuerungen für Algorithmus, Palette und Effekte im linken Panel.
[caption] Der Editor im Ruhezustand: ein geordnetes Dithering auf der Zeichenfläche, mit Algorithmus, Palette und Effektstapel in der linken Leiste.

### Section 1 — "Die Aufgabe"
[h2] Die Aufgabe
[p] Dithering ist der Schritt zwischen einem Bild und der Maschine, die es druckt: erst die Palette reduzieren, dann entscheiden, welche Pixel welchen Tonwert behalten dürfen. Es ist der Look von Zeitungspapier, frühen Macintosh-Bildschirmen, Pixel Art und unzähligen Plattencovern. Die Werkzeuge dafür sind meist entweder ein Plug-in in einem größeren Bildbearbeitungsprogramm oder ein Web-Konverter, der die Datei hochlädt und ein JPEG zurückgibt.
[p] Dither Studio kehrt das um. Man öffnet einen Ordner, zieht ein Bild oder Video hinein, justiert das Ergebnis und exportiert. Nichts verlässt den Rechner, und das Dithering ist das eigentliche Produkt statt eines Effekts, der drei Menüs tief vergraben liegt.

### Section 2 — "Zwei Regeln, die alles geprägt haben"
[h2] Zwei Regeln, die alles geprägt haben
[li] Kein Build-Schritt. Die Web-Version startet direkt aus der `index.html`: einfache Skripte aus dem Ordner, kein Bundler, keine Framework-Runtime, die erst hochfahren muss, bevor das erste Pixel erscheint.
[li] Keine Laufzeitabhängigkeiten in den Web-Builds. Jeder Algorithmus, jede Palette und jeder Exportpfad ist Code im Ordner. Nichts bricht weg, weil ein Paket verschwindet. Die einzige Laufzeitabhängigkeit des Desktop-Builds ist Electron.
[p] Wegen dieser Regeln lässt sich die App einfach als Ordner weitergeben. Sie setzen aber auch die Obergrenze: Alles, was die App braucht, muss selbst geschrieben werden, nicht installiert.

### Section 3 — "Was tatsächlich drinsteckt"
[h2] Was tatsächlich drinsteckt
[li] 52 Dither-Algorithmen, von geordneten Mustern bis zur Fehlerdiffusion.
[li] 30 integrierte Farbsets sowie fünf installierbare Palettenpakete mit 25 weiteren Paletten.
[li] Ebenen pro Objekt im Desktop-Build, sodass Motiv und Hintergrund unterschiedlich gedithert werden können.
[li] Ein Stapel aus bis zu 25 Effekten, jeweils mit eigener Stärke und eigenem Modus.
[li] Textmodus, um ein Bild in ein Zeichenraster zu verwandeln.
[li] Video rein, WebM raus – mit demselben Effektstapel auf jedem einzelnen Frame.
[li] Exporte: PNG bis 8×, Textraster, WebM und ein JSON-Rezept der gesamten Einstellung.
[alt] Vier Dither Studio-Durchläufe desselben Porträts: radiales Leuchten, vertikales CRT-Halbtonraster, thermische Posterisierung und grobes warmes geordnetes Dithering.
[caption] Vier Durchläufe desselben Porträts – radiales Leuchten, vertikales CRT-Halbtonraster, thermische Posterisierung und grobes warmes geordnetes Dithering – erzeugt mit Algorithmus, Farbpalette und Effektstapel von Dither Studio.
[alt] 1:1-Ausschnittsvergleich dreier struktur sensitiver Raster auf demselben Foto: Matrix Rain, Ice Dot Field und Smooth Diffusion.
[caption] 1:1-Ausschnittsvergleich dreier struktursensitiver Raster auf demselben Foto – Matrix Rain, Ice Dot Field und Smooth Diffusion.

### Section 4 — "Drei Entscheidungen"
[h2] Drei Entscheidungen
[h3] Canvas 2D statt WebGL
[p] Die Engine ist reines JavaScript, das auf Pixelpuffern arbeitet: `process()` nimmt ein Quellbild und Einstellungen entgegen und gibt das geditherte Ergebnis als Daten zurück. Canvas 2D ist lediglich die Fläche, auf die gezeichnet wird – ein Canvas-Pixel pro Arbeitspixel mit `putImageData`, während der Zoom über CSS läuft, sodass ein Rendervorgang ein einziges Einfügen ist. Kein Shader, kein GPU-spezifischer Pfad. Genau deshalb läuft dieselbe Engine-Datei unverändert in der Web-Demo, im Launcher und in der Desktop-App.
[alt] Diagramm der Pixelpuffer-Pipeline von PREPARE (RGBA-Quelle, Tonwertanpassungen, Weichzeichnen/Schärfen, Downsampling) über PRESS (Dither und Tonemapping) bis FINISH (Effektstapel, Leuchten, Alpha, Nearest-Neighbour-Upscaling).
[caption] Die Pixelpuffer-Pipeline (PREPARE → PRESS → FINISH) innerhalb von `process()`, von der Tonwertvorbereitung und dem Downsampling über das Dithering bis zum Post-Effektstapel.
[h3] Ein Rezept ist eine Datei
[p] Die Einstellungen werden in ein einfaches JSON-Rezept serialisiert: Algorithmus, Palette, Ebenengeometrie und Effektstapel. Dadurch bleibt ein Ergebnis ohne Screenshots oder Notizen reproduzierbar, und der Zustand der App lässt sich in jedem Texteditor prüfen. Rezepte sind zugleich das, was in der App einem Preset-Format am nächsten kommt – es gibt keinen Account und keine Cloud-Bibliothek zum Synchronisieren.
[h3] Drei Builds, eine Engine
[p] Web-Demo, Launcher und Desktop-App teilen sich Engine, Beispieltabelle und Videotakt Byte für Byte, und ein Sync-Skript lässt den Build fehlschlagen, sobald eine Kopie abweicht. Die Hüllen sind getrennt: Die Demo ist auf den Browser zugeschnitten und bringt sechs Rezepte ohne Plug-ins oder eigenen Palettenimport mit, während die Desktop-App native Menüs und Dialoge, den vollständigen Katalog und das Tutorial ergänzt. Dieselbe Engine, unterschiedlich viel App drumherum.
[alt] Die Electron-Desktop-App von Dither Studio mit Bayer 8×8 auf einer 4-Farben-Game-Boy-Palette, nativen Anwendungsmenüs und dem Inspektionspanel mit 26 Rezepten.
[caption] Die Electron-Desktop-Hülle mit derselben Engine, nativen Menüs, Bayer 8×8 auf einem 4-Farben-Game-Boy-Farbset und dem 26-Rezepte-Inspektor.

### Section 5 — "Was rein lokal kostet"
[h2] Was rein lokal kostet
[p] Keine Synchronisation, keine geteilte Preset-Bibliothek, kein gemeinsames Bearbeiten. Das sind Funktionen, auf die ich bewusst verzichtet habe, aber umsonst ist das nicht: Jede einzelne davon muss von Hand erledigt werden, meist indem man eine Datei verschickt. Der Ausgleich ist, dass die App sofort startet, im Zug funktioniert und keine Arbeit durch eine abgelaufene Sitzung verlieren kann.
[p] Der Launch-Film war der beste Test für dieses Versprechen: 40 Sekunden in 1080p und 24 fps, direkt aus echten Engine-Exporten gerendert statt aus einem Mock-up. Hätte der Exportpfad ein schwaches Frame gehabt, wäre es im Film gelandet.

### Section 6 — "Ausprobieren"
[h2] Ausprobieren
[p] Die Web-App öffnet mit einem Beispielbild und ohne Anmeldung. Der Quellcode ist öffentlich, und der Launch-Film zeigt den gesamten Videopfad von Anfang bis Ende.
[p] Wie der geordnete Dither-Pass auf dieser Website funktioniert – 8×8 Bayer, vierzehn Stufen, Blöcke von 1,55–1,75 CSS-Pixeln –, steht in Der Hero ist gedithert, nicht weichgezeichnet.

### Pager titles
[pager] Ausgewählte Arbeiten
[pager] Hilt

---

## `work/cortex/index.html`

**Cortex**

[h1] Cortex
[lede] Ein Local-first-Studio, das einen Ordner mit Markdown direkt an Ort und Stelle liest: reichhaltige Notizen, verknüpfte PDF-Quellen, ein Bücherregal und acht Ansichten desselben Vaults. Keine Datenbank, kein Import, kein Account.
[spec · Role] Eigenständiges Projekt
[spec · Stack] Rust, axum, WebGL2
[spec · Status] Windows- und macOS-Desktop-Apps, statische Web-Demo
[outcome] Ein Vault mit 500 Notizen und 5,000 Links.
[alt] Die Brain-Ansicht von Cortex mit einem 332-Notizen-Demo-Vault als 3D-Kortexoberfläche mit Ordnerclustern und Wikilink-Bahnen.
[caption] Die Brain-Ansicht: ein 332-Notizen-Demo-Vault, gefaltet zu einer Kortexoberfläche, mit Ordnern als Clustern und Wikilinks als Bahnen dazwischen.

### Section 1 — "Notizen wachsen über Ordner hinaus"
[h2] Notizen wachsen über Ordner hinaus
[p] Ein Vault aus einigen hundert Markdown-Dateien hat Struktur, aber nicht die Struktur, die der Ordnerbaum vermuten lässt. Notizen, die Monate auseinanderliegen, greifen ineinander; Ordner sind bloß der Ort, an dem sie zufällig abgelegt wurden. Die meisten Tools antworten darauf mit einer Suche oder mit einem Graphen, der entweder ein dekorativer Haarknäuel ist oder Teil eines kostenpflichtigen Cloud-Dienstes.
[p] Cortex wählt die dritte Option: den Ordner so lesen, wie er ist, die Links parsen und denselben Daten mehrere Formen geben. Nichts wird importiert und nichts kopiert. Löscht man die App, liegen die Notizen noch exakt dort, wo sie immer waren.

### Section 2 — "Direkt lesen, einmal aufbauen"
[h2] Direkt lesen, einmal aufbauen
[p] Cortex zeigt auf einen Vault und parst ihn direkt: Markdown-Dateien, Frontmatter, Wikilinks. Daraus entsteht ein einziges In-Memory-Modell für die Sitzung. Es gibt keine Datenbank zu migrieren und keinen Index neu aufzubauen – der Ordner selbst ist die Quelle der Wahrheit.
[p] Das Layout ist deterministisch. Derselbe Vault erzeugt dieselbe Karte, und das ist wichtiger, als es klingt: Eine Karte, die bei jedem Start neu würfelt, ist ein Bildschirmschoner, keine Hilfe, um sich zu merken, wo etwas liegt. Der Stresstest-Vault umfasst 5,636 Notizen in 41 Ordnern mit 24,655 Links.
[alt] Die Galaxy-Ansicht von Cortex mit dem 332-Notizen-Demo-Vault als Ordnercluster mit lokalen Links und Beschriftungen.
[caption] Die Galaxy-Ansicht auf dem 332-Notizen-Demo-Vault – wechsle zwischen den Looks Classic, Rho Network und Quasar oder steige in Orbits um.

### Section 3 — "Ein Studio neben der Karte"
[h2] Ein Studio neben der Karte
[p] Das Notizstudio ist eine Werkstatt für dieselben Markdown-Dateien: ein Ordnerbaum, Tabs und ein Live-Titel über der Notiz, mit Auswahlblase, Slash-Befehlen, Eigenschaften, Tags und Wikilink-Autovervollständigung. Live, Source, Read und Split teilen eine Datei und speichern automatisch zurück auf die Festplatte.
[p] In den Vault gezogene PDFs öffnen als schreibgeschützte Quellen mit Seitennavigation und Markierungen, die zu Zitaten wie `[[Book.pdf#page=12|Book, p. 12]]` werden. Die Library ergänzt ein Bücherregal mit Lesefiltern, Seitenzahlen und Fortschritt, alles in einfachem Frontmatter gespeichert.
[alt] Das Notizstudio von Cortex mit Live-Editor, Titel, Eigenschaften, Formatierungsleiste, Wikilinks und einem Ordnerbaum.
[caption] Das Notizstudio: ein Live-Titel, Eigenschaften, Formatierungsleiste und Wikilinks über einfachem Markdown, mit dem Ordnerbaum in Reichweite.

### Section 4 — "Acht Ansichten, ein Modell"
[h2] Acht Ansichten, ein Modell
[p] Brain, Galaxy, Orbits, Timeline, Atlas, Library und Decisions sind Projektionen desselben geparsten Vaults, mit dem Notizstudio als Schreibtisch daneben:
[li] Notizstudio – Live-, Source-, Read- und Split-Bearbeitung von einfachem Markdown, mit Eigenschaften, Tags, PDF-Markierungen und Wikilinks.
[li] Brain – der Vault als gefaltete Oberfläche, Ordner als Regionen.
[li] Galaxy – was womit verlinkt ist, ohne dass der Ordnerbaum im Weg steht; Looks Classic, Rho Network und Quasar.
[li] Orbits – eine planetarische Lesart derselben Cluster und Links.
[li] Timeline – wann die Notizen geschrieben wurden und was sich zeitlich ballt.
[li] Atlas – Ordner als Länder, Notizen als Orte, Links als Straßen auf einer Karte, die jedes Mal auf dieselbe Weise wächst.
[li] Library – jeder Ordner als Kachel, skaliert nach seinem Anteil am Vault, mit den stärksten Notizen darin und einem Regal für Bücher und PDF-Quellen.
[li] Decisions – die Begründungsspur hinter einer Entscheidung, direkt neben der Entscheidung aufbewahrt.
[p] Der Look Rho Network macht aus Galaxy ein Schwarz-Weiß-Beobachtungsinstrument: ein Drahtgitter-Graticule-Globus im Kern, silberne Partikelringe für jeden Ordner, monochrome Sterne und ein Scanraster als Hintergrund. Classic und Quasar bleiben einen Klick entfernt.
[alt] Die Galaxy-Ansicht von Cortex im Look Rho Network: ein monochromer Drahtgitter-Globus im Zentrum silberner Orbitalringe.
[caption] Der Look Rho Network: ein schwarz-weißes digitales Observatorium mit einem Drahtgitter-Graticule-Globus als Kern.
[alt] Die Atlas-Ansicht von Cortex, die den 332-Notizen-Demo-Vault als kartografische Karte aus beschrifteten Ordner-Ländern mit Verbindungsrouten darstellt.
[caption] Die Atlas-Ansicht desselben 332-Notizen-Vaults – Ordner deterministisch als Länder angelegt, Notizen als Orte und Links als Routen.
[alt] Die Library-Ansicht von Cortex, in der jeder Ordner proportional skaliert ist, mit Journal bei 73%, Ideas bei 6% und Research bei 6% neben den wichtigsten Notizen.
[caption] Die Library-Ansicht skaliert jeden Ordner proportional (Journal 73%, Ideas 6%, Research 6%) und hebt die stärksten Notizen darin hervor.
[p] Die Decisions-Ansicht ist diejenige, die verändert, wie der Vault genutzt wird. Eine Notiz, die eine Entscheidung festhält, nützt nur etwas, wenn die Alternativen und die Begründung mit ihr überleben – und das ist zunächst ein Datenstrukturproblem, bevor es ein visuelles Problem ist.
[alt] Das Decisions-Board von Cortex, gruppiert nach Status, mit Konfidenzmetern, Prüfdaten und anklickbaren Quell-Tags.
[caption] Das Decisions-Board gruppiert nach Frontmatter-Status, mit Konfidenzmetern, Markierungen für fällige Prüfungen und Quellen mit einem Klick entfernt.

### Section 5 — "Rust, WebGL2 und ein lokaler Server"
[h2] Rust, WebGL2 und ein lokaler Server
[p] Der Rust-Kern übernimmt die rechenintensive Arbeit: Scannen, Parsen, Linkauflösung und Layout. Ein axum-Server stellt das einer handgeschriebenen WebGL2-Oberfläche bereit, wodurch Tausende Knoten interaktiv bleiben statt ein starres Bild zu sein. Die App läuft als lokaler Server, standardmäßig an Loopback gebunden, verpackt in native Windows- und macOS-Fenster samt Installer.
[code] left as is
[p] Der GitHub-Pages-Build ist ein statischer Export eines vorbereiteten Vaults, sodass sich die Ansichten ohne Installation ausprobieren lassen.

### Section 6 — "Was rein lokal kostet"
[h2] Was rein lokal kostet
[p] Es gibt keine mobile App und keine Synchronisation zwischen Geräten: Diesen Job müssen iCloud, Dropbox, Syncthing oder git übernehmen. Windows und macOS bekommen ein natives Fenster samt Tray; Linux liefert dieselbe Binary an den Browser. Das sind echte Grenzen. Sie sind aber auch der Grund, warum die App in einer Sekunde startet, nie nach einem Account fragt und ein Vault wie jeder andere Ordner verschoben, gesichert oder versioniert werden kann. Das größere Bild über alle fünf Projekte hinweg steht in Einfache Dateien, keine Accounts.

### Section 7 — "Ausprobieren"
[h2] Ausprobieren
[p] Öffne die Live-Demo, um dich mit dem Beispiel-Vault durch die acht Ansichten zu bewegen, oder lies den Quellcode.

### Pager titles
[pager] Hilt
[pager] W3Plan

## `work/w3plan/index.html`

**W3Plan**

[h1] W3Plan
[lede] Yannis Raijmakers, Billie und ich haben W3Plan für die Schülerinnen und Schüler von Were Di Drie entwickelt. Der Planer beginnt mit dem Klausurplan der Schule statt mit einer leeren Woche.
[spec · Role] Teamprojekt · gemeinsam mit Yannis Raijmakers & Billie
[spec · Stack] React 19, TypeScript, Electron
[spec · Status] Gebaut für Schülerinnen und Schüler von Were Di Drie
[outcome] Von 8+ Abschlussjahrgangs-Schülerinnen und -Schülern genutzt und von Lehrkräften gelobt.
[alt] Der Wochenkalender von W3Plan mit eingetragenen Schulklausuren, Fachbereichs-Lernblöcken und anstehenden Prüfungskarten in der linken Seitenleiste.
[caption] Eine Woche, in der die Schulklausuren bereits stehen: Fachbereichs-Lernblöcke im Kalender, dazu in der Seitenleiste die Prüfungen und wie viele Lernstunden schon eingeplant sind.

### Section 1 — "Allgemeine Planer fangen zu spät an"
[h2] Allgemeine Planer fangen zu spät an
[p] Eine Planer-App setzt voraus, dass man schon weiß, was zu tun ist. In der Schule kommt der schwierigste Teil früher: Der Prüfungsplan wird von der Schule veröffentlicht, die Lernstunden sollen auf Fächer verteilt werden, und beides liegt an verschiedenen Orten. Die meisten Schülerinnen und Schüler lösen das mit einem Papierkalender und einem Screenshot.
[p] W3Plan startet stattdessen bei den PTA-Daten der Schule und baut die Woche darum herum auf: Klausuren, Fachbereichsstunden, Checklisten pro Prüfung und Notenrechner an einem Ort.

### Section 2 — "Öffentliche Schuldaten, private Schülerdaten"
[h2] Öffentliche Schuldaten, private Schülerdaten
[p] Diese Trennung ist Absicht. PTA-Daten werden von der Schule veröffentlicht und deshalb als schreibgeschützter lokaler JSON-Datensatz mit der App ausgeliefert. Der eigene Plan einer Schülerin oder eines Schülers verlässt das Gerät nie und es gibt keine Schüler-Accounts – damit entfallen sowohl der Login-Ablauf als auch jeder Grund, Daten zentral zu speichern.
[p] Der Import umfasst 643 PTA-Bestandteile aus 29 Fächern, von denen 291 ein Datum tragen; eine separate SE-Übersicht ergänzt 133 Prüfungstermine. Klein genug, um es als schreibgeschützten Datensatz mitzuliefern, und groß genug, dass manuelles Eintippen nie realistisch war.
[alt] Die Periode-2-Übersicht von W3Plan über die Wochen 42 bis 49 mit einer wöchentlichen Belastungsanzeige über chronologischen PTA-Prüfungszeilen.
[caption] Periode-2-Übersicht (wk 42–wk 49), die einen wöchentlichen Auslastungsbalken (druk – volle Wochen) mit chronologischen PTA-Prüfungsterminen, Gewichtungen und Markierungen für den letzten Versuch verbindet.

### Section 3 — "Wie eine Woche aussieht"
[h2] Wie eine Woche aussieht
[li] Ein Wochenkalender mit Schulklausuren und Lernblöcken Seite an Seite.
[li] Fachbereichsstunden, damit Zeit nach Fächern statt nach Stimmung verteilt wird.
[li] Checklisten pro Prüfung für das, was tatsächlich gelernt werden muss.
[li] Notenrechner, denn die erste Frage nach einer Klausur ist, was sie am Durchschnitt ändert.
[alt] Das Prüfungsmodal von W3Plan für SE3 Straling, Quantum en Kern- en deeltjesprocessen (PTA 1605) mit Lernfortschritt sowie getrennten Doen- und Kennen-Checklisten.
[caption] Ein Arbeitsbereich pro Prüfung (SE3: Straling, Quantum en Kern- en deeltjesprocessen, PTA 1605) mit Fortschrittsanzeige und getrennten Doen- (Üben) und Kennen- (Theorie) Checklisten.
[alt] Der Tab Cijfers in W3Plan mit empfohlenen Nachprüfungen, sortiert danach, wie stark jeder Punkt den SE-Durchschnitt hebt, über dem gewichteten Zielnotenrechner.
[caption] Der Tab Cijfers ordnet empfohlene Nachprüfungen danach, wie stark jeder Punkt den SE-Durchschnitt hebt (+0,35 für Nederlands, +0,25 für Wiskunde B), über dem gewichteten Zielnotenrechner.

### Section 4 — "Zwei Entscheidungen"
[h2] Zwei Entscheidungen
[h3] Builds, die sich selbst aktualisieren
[p] Die Desktop-Builds aktualisieren sich automatisch und erscheinen als Windows-Installer sowie als DMG oder ZIP für macOS (die ZIP nutzt der Updater). Verteilung ist der unglamouröseste und anfälligste Teil einer Desktop-App: Installer, Update-Kanäle und zwei Plattformen, die auf unterschiedliche Weise scheitern. Zugleich ist es der Teil, der aus einem Projekt etwas macht, das Mitschülerinnen und Mitschüler wirklich nutzen können.
[p] Mehr dazu, warum die Verteilung der schwierige Teil war →
[h3] Eine Brücke, kein Autopilot
[p] W3Plan bringt eine lokale MCP-Brücke mit, damit ein Assistent die Woche lesen und Lernblöcke vorschlagen kann. Die Vorschläge landen im Kalender, wo man sie wie jeden anderen Eintrag prüfen kann – der Planer bleibt der Ort, an dem die Entscheidung getroffen wird.
[alt] Die Ansicht Vandaag in W3Plan mit gestrichelten Voorstel-Lernblockvorschlägen und Ein-Klick-Bestätigungsschaltflächen (Zet erin) neben aktuellen Lernthemen.
[caption] Die Ansicht Vandaag mit vorgeschlagenen Lernblöcken (Voorstel), die auf eine Ein-Klick-Freigabe (✓ Zet erin) warten, bevor sie in den Kalender übernommen werden.

### Section 5 — "Was es nicht kann"
[h2] Was es nicht kann
[p] Es gibt keinen Account und keine Synchronisation: Ein Plan lebt auf dem Gerät, auf dem die App läuft. Das ist der Preis dafür, Schülerdaten von Servern fernzuhalten – kein Login, keine Cloud-Kopie, nichts, das ablaufen kann –, bedeutet aber auch, dass die Woche nicht auf einen anderen Computer mitwandert.
[p] Der PTA-Datensatz stammt von Were Di Drie: 643 Bestandteile über 29 Fächer, schreibgeschützt im Build gebündelt. Eine andere Schule bedeutet einen anderen Datensatz, und ein neues Schuljahr bedeutet eine neue Version der App mit den aktuellen Daten.
[p] Die MCP-Brücke ist bewusst kein Autopilot. Sie kann die Woche lesen und Lernblöcke vorschlagen, sie aber nicht selbst in den Kalender eintragen; jeden einzelnen Block gibt weiterhin der Schüler oder die Schülerin frei.

### Section 6 — "Im Einsatz"
[h2] Im Einsatz
[p] Billie, Yannis Raijmakers und ich haben W3Plan für die Oberstufe von Were Di Drie entwickelt. Unser Datenmodell musste mit dem tatsächlichen Stundenplan der Schule zurechtkommen.
[blockquote] „Das hat meinen gesamten Planungs-Workflow ersetzt, und es ist jetzt sogar noch einfacher.“
[caption] Yannis Raijmakers Mitentwickler
[blockquote] „Man merkt, dass das auf sechs Jahren Planen-Lernen aufbaut. Alles ist in einer App.“
[caption] Mathelehrkraft Were Di Drie

### Section 7 — "Ausprobieren"
[h2] Ausprobieren
[p] Sieh dir das Walkthrough an oder lade die Builds aus dem Installers-Repository herunter.

### Pager titles
[pager] Cortex
[pager] PapersPlease

---

## `work/papersplease/index.html`

**PapersPlease**

[h1] PapersPlease
[lede] Ein Literatur-Crawler, der fünf akademische APIs durchsucht, die Abstracts liest und jene Paper behält, die die Frage tatsächlich beantworten – für Menschen und für Coding-Agents.
[spec · Role] Eigenständiges Projekt
[spec · Stack] Python 3.10+, Standardbibliothek
[spec · Status] Open Source
[alt] Die Terminal-UI von PapersPlease mit sechs passenden Forschungsartikeln, Relevanzwerten, Open-Access- und Sci-Hub-Links sowie dem Abstract-Detailbereich.
[caption] Der Terminal-Browser: relevante Paper im Scope mit Relevanzwerten, Zugangslinks und dem Abstract dauerhaft im Blick während der Entscheidung.

### Section 1 — "Suchen ist kein Screening"
[h2] Suchen ist kein Screening
[p] Akademische Suchen sind gut darin, Paper zu finden, die dasselbe Vokabular wie die Suchanfrage teilen, aber schlecht darin zu verstehen, was die Anfrage meinte. Eine Suche nach Krafttraining bei älteren Erwachsenen liefert Arbeiten über Kraft bei Kindern, Arbeiten, in denen Kraft Ergebnis statt Intervention ist, und Reviews, die jene Studien zitieren, die man eigentlich wollte.
[p] PapersPlease ergänzt den Schritt, der sonst von Hand passiert: Titel und Abstract lesen, entscheiden, ob das Paper im Scope liegt, angrenzend oder irrelevant ist, und erst dann dem Link folgen.

### Section 2 — "Eine Pipeline, vier Oberflächen"
[h2] Eine Pipeline, vier Oberflächen
[p] Derselbe Kern steckt hinter vier Arten, das Werkzeug zu nutzen:
[li] Eine CLI für einzelne Suchanfragen, mit Flags für Anzahl und Interaktivität.
[li] Eine TUI, um durch Treffer und Abstracts zu navigieren, ohne das Terminal zu verlassen.
[li] Eine Python-Bibliothek, um die Pipeline in ein anderes Skript einzubinden.
[li] Ein MCP-Server, damit ein Coding-Agent Literatur per Tool-Aufruf durchsuchen kann.
[p] Vier Oberflächen sind eine Entwurfsbedingung: Die Screening-Logik darf weder in der Ausgabeformatierung der CLI noch in den Widgets der TUI stecken; sie liegt an einer Stelle, und jede Oberfläche zeigt dieselben Urteile.
[alt] Die Live-Terminal-Pipeline von PapersPlease mit eingehenden Kandidatenzahlen von epmc, crossref, openalex und arxiv vor dem Abstract-Screening.
[caption] Live-Fortschritt über die fünf Pipeline-Stufen, während epmc, crossref, openalex und arxiv Kandidaten vor dem Abstract-Screening liefern.

### Section 3 — "Lesen vor dem Herunterladen"
[h2] Lesen vor dem Herunterladen
[p] PapersPlease fragt Europe PMC, Crossref, arXiv, Semantic Scholar und OpenAlex ab und prüft anschließend Titel und Abstract jedes Kandidaten auf den Scope: Werden Population, Intervention und Ergebnis untersucht, nach denen gefragt wurde, und stimmt die kausale Richtung? Ergebnisse werden als im Scope, angrenzend oder verworfen gruppiert, jeweils mit Relevanzwert.
[p] Für die übrigen Paper löst es Open-Access-Links auf und prüft, ob ein Download tatsächlich eine PDF-Datei ist und keine Landingpage. Ein Link mit 404 ist schlimmer als gar kein Link, weil er dieselbe Aufmerksamkeit kostet und nichts zurückgibt.
[code] left as is
[alt] Ausgabe von papersplease explain mit erweiterten Synonymfacetten für unhealthy diet und type 1 diabetes, Abdeckungsschwelle und kausaler Richtung.
[caption] `papersplease explain` prüft den Offline-Scope-Vertrag – erweiterte Synonymfacetten, Abdeckungsgrenze (≥ 0.70) und kausale Richtung (unhealthy diet → type 1 diabetes).

### Section 4 — "Null Abhängigkeiten"
[h2] Null Abhängigkeiten
[p] Der Kern läuft auf der Python-Standardbibliothek: HTTP, JSON, die CLI und die Terminal-Oberfläche. Die einzige optionale Ergänzung ist die PDF-Textextraktion. Dadurch lässt sich das Werkzeug überall installieren, wo Python läuft – ohne Lockfile, das veraltet, und ohne transitive Überraschungen. Der Kompromiss ist real – HTTP-Retries, Terminal-Layout und Argument-Parsing sind selbst geschrieben statt importiert –, aber das Tool bleibt klein genug, um es an einem Nachmittag zu lesen.

### Section 5 — "Was es nicht kann"
[h2] Was es nicht kann
[p] Das ist eine Screening-Hilfe, kein systematisches Review. Abstracts lassen Methoden weg, übertreiben Befunde und irren manchmal; die Heuristik wird auch mal ein relevantes Paper aussortieren. Die Abdeckung beschränkt sich auf die fünf abgefragten Quellen, und das letzte Urteil bleibt das Lesen des Papers. Aufgabe des Werkzeugs ist es, diesen Stapel kleiner und besser beschriftet zu machen, nicht ihn zu ersetzen.
[alt] Vollständiger CLI-Scope-Bericht von PapersPlease, der Kandidaten in IN SCOPE, ADJACENT und REJECTED einteilt und Begründungen für fachliche Ausschlüsse zeigt.
[caption] Der vollständige CLI-Scope-Bericht trennt Kandidaten in IN SCOPE, ADJACENT und REJECTED – einschließlich fachlicher Ausschlüsse wie dem Herausfiltern von Herzhypertrophie bei einer Suche nach Muskelhypertrophie.
[p] Warum ein Werkzeug wie dieses nichts an einen Dienst schreibt und was das bringt und kostet, steht in Einfache Dateien, keine Accounts.

### Section 6 — "Ausprobieren"
[h2] Ausprobieren
[p] Im Repository finden sich die Installationszeile, die Nutzung von CLI und TUI sowie die MCP-Konfiguration.

### Pager titles
[pager] W3Plan
[pager] Wie der Hero gedithert wird

---

## `writing/school-planner-distribution/index.html`

**Ein Schulplaner ist ein Verteilungsproblem**

[crumb topic] Desktop · W3Plan
[kind] Essay
[h1] Ein Schulplaner ist ein Verteilungsproblem
[lede] Der Kalender ist der Teil, den man sieht. Was W3Plan nutzbar machte, waren die Daten der Schule, ein Installer, der sich selbst aktualisiert, und eine Grenze, die Schülerpläne auf dem Gerät hält.
[spec · Published] 27. Nov. 2026
[spec · Reading] 4 Minuten
[spec · Topics] Desktop, Verteilung
[spec · Project] W3Plan

### Section 1 — "Der Kalender ist der einfache Teil"
[h2] Der Kalender ist der einfache Teil
[p] Eine Planer-App setzt voraus, dass man schon weiß, was zu tun ist. In der Schule kommt die schwierigste Frage früher: Welche Klausuren stehen an, zu welchen Fächern gehören sie und wie viele Lernstunden verdient jede einzelne? Die Schule veröffentlicht einen Prüfungsplan, die Lernstunden sollen auf Fächer verteilt werden, und beides liegt an verschiedenen Orten. Die meisten Schülerinnen und Schüler lösen das mit einem Papierkalender und einem Screenshot.
[p] W3Plan startet stattdessen beim PTA-Export der Schule. Klausuren, Fachbereichsstunden, Checklisten pro Prüfung und Notenrechner sitzen alle in einem Kalender, weil der Kalender nun einmal die Form ist, die eine Woche hat. Die Oberfläche ist der sichtbare Teil. Es ist nicht der Teil, der am meisten Sorgfalt verlangte.

### Section 2 — "Der Import ist das Produkt"
[h2] Der Import ist das Produkt
[p] Der aktuelle Import umfasst 643 PTA-Bestandteile aus 29 Fächern. 291 davon tragen ein Datum; eine separate SE-Übersicht ergänzt 133 Prüfungstermine. Das ist zu viel zum Eintippen von Hand und klein genug, um es als schreibgeschützten Datensatz mitzuliefern. Die App lädt ihn direkt aus einem gebündelten lokalen JSON-Datensatz.
[p] Genau das ist der Unterschied zwischen einer Demo-Woche und einer echten. Sobald die Schulklausuren im Kalender stehen, hat ein Lernblock etwas, worauf er sich verteilen lässt. Ohne den Import ist der Planer ein hübscheres leeres Blatt; mit ihm kennt der erste Bildschirm die Woche bereits.

### Section 3 — "Die Datenschutzgrenze vereinfacht die Architektur"
[h2] Die Datenschutzgrenze vereinfacht die Architektur
[p] PTA-Daten werden von der Schule veröffentlicht und daher als öffentlich und schreibgeschützt behandelt. Der eigene Plan eines Schülers ist es nicht. Er bleibt auf dem Gerät, und es gibt keine Schüler-Accounts. Diese eine Entscheidung streicht Login-Ablauf, Sitzungsablauf, Passwort-Reset und jeden Grund, eine Kopie fremder Wochen auf einem Server vorzuhalten.
[p] Sie streicht auch eine Funktion: Es gibt keine Account-Synchronisation zwischen Geräten, der Plan lebt also auf dem Gerät, auf dem er erstellt wurde. Das ist ein realer Preis, aber einer, der sich in einem Satz erklären lässt. Ein Planer für eine Schulwoche braucht kein mandantenfähiges Backend, um nützlich zu sein.

### Section 4 — "Verteilung ist das Feature"
[h2] Verteilung ist das Feature
[p] Die Desktop-Builds aktualisieren sich selbst. Sie erscheinen als Windows-Installer sowie als DMG oder ZIP auf macOS; die ZIP nutzt der Updater. Installieren und Aktualisieren erwiesen sich als der unglamouröseste und anfälligste Teil der App: zwei Plattformen, zwei Sätze an Fehlerbildern und keine Möglichkeit, ein kaputtes Release einfach auf einem Server zu korrigieren.
[p] Ein Web-Build vermeidet Installer, hebt aber die Datengrenze nicht auf: Der Plan muss trotzdem auf dem Gerät bleiben, statt zu einer Server-Sitzung zu werden. Der Desktop-Build ist die Version, die einen Klassenraum-Laptop erreicht und ihre Dateien dort behält. Der Preis ist, dass die Verteilung selbst zum Produkt wird.

### Section 5 — "Acht Schülerinnen und Schüler sind ein echter Test"
[h2] Acht Schülerinnen und Schüler sind ein echter Test
[p] W3Plan wurde für Oberstufenschülerinnen und -schüler an Were Di Drie gebaut. Es wird von 8+ Abschlussjahrgangs-Schülerinnen und -Schülern genutzt und von Lehrkräften gelobt. Das ist kein Massenmarkt, aber genug, um die Stellen zu prüfen, die eine Beispielwoche nie berührt: ein echter PTA-Export, eine echte Klausurphase und ein echter Mensch, der entscheidet, ob er dem Plan vertraut.
[p] Das Projekt ist Teamarbeit. Billie, Yannis Raijmakers und ich haben die erste Basis-App gemeinsam gebaut, und Yannis und ich haben sie für die Schule weiterentwickelt. Die Aufteilung war weniger wichtig als die gemeinsame Bedingung: Das Datenmodell musste den Kontakt mit einem echten Schulkalender überstehen.

### Section 6 — "Was noch fehlt"
[h2] Was noch fehlt
[p] Es gibt keine mobile App, keine Account-Synchronisation, und der Import ist von den Daten einer einzigen Schule geprägt. Das sind dieselben Grenzen wie bei der Local-first-Entscheidung, nur von der anderen Seite betrachtet. Eine weitere Schule aufzunehmen hieße, einen anderen Export abzubilden, nicht eine weitere Ansicht in den Kalender zu bauen.
[p] Das ist die Lehre, die sich lohnt zu behalten: Bei einem Werkzeug rund um eine Institution sollte man mit den Daten und der Installation beginnen. Der Kalender ist das Letzte, was man poliert, nicht das Erste. W3Plan ist dann am besten, wenn die Schuldaten schon da sind und man nur noch entscheiden muss, was man mit der Woche macht.

### Pager titles
[pager] Cortex lässt dich klug aussehen
[pager] Der Hero ist gedithert, nicht weichgezeichnet

---

## `writing/dithering-the-hero/index.html`

**Der Hero ist gedithert, nicht weichgezeichnet**

[crumb topic] Rendering
[kind] Essay
[h1] Der Hero ist gedithert, nicht weichgezeichnet
[lede] Die Szene auf der Startseite ist ein normaler Three.js-Render, der anschließend mit einem kantenerhaltenden 8×8-Bayer-Pass am Schreibtisch auf vierzehn Basisstufen pro Kanal quantisiert wird und auf See auf zehn Stufen auf einem groben Druckraster. Dieser eine Pass macht den größten Teil des Looks aus.
[spec · Published] 27. Nov. 2026
[spec · Reading] 9 Minuten
[spec · Topics] GLSL, Rendering, Three.js
[spec · Source] GitHub ↗
[alt] Die Startseite um Mitternacht: ein geditherter Nachthimmel mit Vollmond und Sternen, ein schwebender Schreibtisch über gekräuseltem Wasser mit Laptop, Notizbuch, Rooibos-Teebecher, kreisendem Kristall und der Figur von Little Pierre neben dem Namen Thijn Köhne in großer weißer Schrift.
[caption] Mitternacht auf der Startseite. An Himmel und Mondreflexion zeigt sich das Dithering am klarsten: Verläufe, die sonst Stufen bilden würden, brechen in ein stabiles 8×8-Muster auf, während Schreibtisch, Terminalglyphen und Little Pierre scharf bleiben.

### Section 1 — "Warum überhaupt dithern"
[h2] Warum überhaupt dithern
[p] Ein weicher Farbverlauf gehört zu den schwierigsten Dingen auf einem 8-Bit-Display. Geht man langsam genug durch einen Himmel, reihen sich die Rundungsfehler zu sichtbaren Bändern auf. Die übliche Lösung ist Rauschen, das Banding gegen Körnung eintauscht.
[p] Dithering geht diesen Tausch absichtlich ein. Man reduziert die Palette auf eine bewusst kleine Zahl von Stufen und entscheidet dann anhand von Helligkeit und Schwellenmuster, welche Stufe jedes Pixel bekommt. Aus der Ferne mittelt das Auge das Muster wieder zu einem Tonwert; aus der Nähe ist es eine Textur. Diese Textur ist der Sinn der Sache, kein Nebeneffekt.
[p] Am Schreibtisch nutzt der Hero tagsüber vierzehn Basisstufen, die um Mitternacht auf zwanzig steigen und an kontrastreichen Kanten auf rund einunddreißig anwachsen. Beim Hineinzoomen in Notizbuch oder Laptop steigt die Stufenzahl auf achtundzwanzig und die Blöcke schrumpfen in Richtung eines CSS-Pixels. Grob genug, damit Himmel und Wasser eine deutliche Rastertextur zeigen, und scharf genug, damit Holz, Terminaltext und Little Pierre klar lesbar bleiben.

### Section 2 — "Bayer, ganz ohne Nachschlagetabelle"
[h2] Bayer, ganz ohne Nachschlagetabelle
[p] Geordnetes Dithering nutzt eine feste Schwellenmatrix: ein 8×8-Raster aus Werten, das sich über den Bildschirm wiederholt. Üblicherweise speichert man 64 Zahlen in einem Array oder einer Textur. Der Shader baut dasselbe Muster stattdessen rekursiv auf, aus einer einzigen Zwei-mal-zwei-Funktion:
[code] left as is
[p] Jeder Schritt halbiert die Koordinate, wertet das kleinere Muster aus und faltet es mit einem Viertel Gewicht wieder ein. Das Ergebnis ist ein Schwellenfeld mit 64 Werten im Bereich 0–1, erzeugt aus wenigen Instruktionen und ohne Speicher. Zieht man 0.5 ab, entsteht der vorzeichenbehaftete Versatz, den der Quantisierer braucht.
[p] Das Muster ist der Grund, warum das Ergebnis wie Druckgrafik wirkt statt wie Fernsehrauschen. Rauschen ändert sich pro Pixel und pro Frame; Bayer wiederholt sich, sodass das Auge Halt findet und das Bild ruhig bleibt, selbst wenn sich die Kamera bewegt.

### Section 3 — "Ein Pass, nach dem Tonemapping"
[h2] Ein Pass, nach dem Tonemapping
[p] Die Szene wird normal gerendert, per Tonemapping angepasst und durch einen `OutputPass` in den Darstellungsfarbraum überführt; erst danach übernimmt der Dither-Pass, sodass die Stufen im Darstellungsraum quantisiert werden statt im linearen Raum, in dem die Szene beleuchtet wurde.
[p] Frühere Versionen rasteten den Texturzugriff zuerst auf einen groben Block ein, wodurch feiner Laptop-Text und schmale Geometriekanten wolkig wirkten. Der aktuelle Pass liest genau ein Sample in nativer Auflösung und nutzt Hardware-Bildschirmableitungen (`dFdx`/`dFdy`), um scharfe Kanten ohne zusätzliche Speicherbandbreite zu schützen:
[code] left as is
[p] Genau diese Aufteilung mit nur einem Texturzugriff ist der Trick. Offene Verläufe im Himmel, im Wasser und in weichen Schatten haben Ableitungen nahe null und erhalten das volle 8×8-Bayer-Raster. Kontrastreiche Silhouetten und Terminalglyphen lösen `detailMask` aus, reduzieren die Dither-Stärke und erweitern die Farbstufen, sodass Text gestochen scharf bleibt, ohne einen Fünf-Tap-Filter zu bezahlen. Eine leichte Vignette dunkelt die Ecken vor der Quantisierung leicht ab, sodass sie in sauberem Halbton münden statt abzuschneiden.
[alt] Detailausschnitte in 2×-Pixelvergrößerung aus dem Hero: links das 8×8-Bayer-Muster über Abendhimmel und Bergen, rechts Laptop-Terminaltext und Little-Pierre-Figur im Mitternachtsbild, geschützt durch die Ableitungskantenmaske.
[caption] 2×-Nearest-Neighbour-Ausschnitte. Links: offene Himmels- und Bergverläufe in der Abenddämmerung bekommen die volle 8×8-Bayer-Matrix. Rechts: im Mitternachtsbild lösen kontrastreiche Terminalglyphen und Silhouetten `detailMask` aus und bleiben scharf.

### Section 4 — "Das Raster ist 1,55 bis 1,75 CSS-Pixel breit"
[h2] Das Raster ist 1,55 bis 1,75 CSS-Pixel breit
[p] Der Pass verwendet `gl_FragCoord` nicht mehr. `uResolution` enthält die Canvasgröße in CSS-Pixeln, und der Shader teilt sie durch `uPixelSize`, um eine ganze Zahl von Zellen in Breite und Höhe zu erhalten: `cells = max(vec2(1.0), floor(uResolution / uPixelSize + 0.5))`. Jedes Fragment ordnet sein `vUv` diesem Zellenraster zu. Da die Zelle in CSS-Pixeln statt in Gerätepixeln definiert ist, behält das Muster seine Breite vom Smartphone bis zum 4K-Monitor, ohne je mit dem Pixelverhältnis skaliert zu werden.
[p] Am Schreibtisch liegt `uPixelSize` auf breiten Bildschirmen bei 1,55 CSS-Pixeln und auf schmalen bei 1,75. Der Composer rendert weiterhin in physischer Auflösung: Der Renderer begrenzt sein Pixelverhältnis nach Hardware-Stufe — 1.0 auf Smartphones und schwächeren Laptops, 1.25 auf integrierten GPUs und 1.5 auf Desktop-GPUs — und die Ziele des Composers erhalten explizit die Größe dieses Puffers, mit `setPixelRatio(1)`. Beim Hineinzoomen in Notizbuch oder Laptop wandert die Zelle in Richtung eines CSS-Pixels, die Stufenzahl steigt von 14 auf 28 und die Dither-Stärke sinkt von 0,8 auf 0,26, damit die gelesene Seite sauber bleibt.

### Section 5 — "Auf See wird das Raster zum Druckbild"
[h2] Auf See wird das Raster zum Druckbild
[p] Scrollt man am Schreibtisch vorbei, ist der Hero kein Schreibtisch mehr. Eine Karte entfaltet sich, die Kamera zieht sich zu einem Kutter zurück, der Little Pierre zwischen fünf Hafeninseln fährt — eine pro Projekt, gebaut aus instanzierten Quadern, Kegeln und Felsen in `src/hero/archipelago.js` — und der Dither-Pass bekommt eine neue Aufgabe. Sobald die Geschichte `storyZoom` 0.4025 überschreitet, verkleinert `_sizeScene()` den Zeichenpuffer auf ein Sample pro gedrucktem Pixel: ein Raster aus 2 CSS-Pixeln auf Hochformat-Bildschirmen und 3 bis 5 Pixeln auf breiten Bildschirmen, gewählt aus der Viewporthöhe mit `round(height / 260)` und zwischen 3 und 5 begrenzt.
[p] Auf See erhält `uPixelSize` genau diese Zahl, sodass jede Bayer-Zelle auf genau einem gerenderten Pixel landet. `uLevels` sinkt auf 10 und steigt um Mitternacht auf 16; `uStrength` steigt auf 0.94; Kantenerhalt ist abgeschaltet. Das Canvas nutzt `image-rendering: pixelated`, und wenn das Fill-Rate-Budget es erlaubt, rendert der Composer den winzigen Puffer zuerst in doppelter Größe, damit der Pass sauberere Farbproben erhält als ein Texel pro Zelle. Das Ergebnis ist keine weiche Szene mit einem Muster darüber: Es ist eine gedruckte Karte, mit einem 4×4-Bayer-Sonnenuntergang, der auf einer Leine auf der ersten Insel trocknet, und einer harten Pixelkante. Der Rasterwechsel geschieht einmal, wenn die Geschichte die Schwelle überschreitet, sodass das Bayer-Muster nie kriecht, während die Kamera reist.
[alt] Die Startseite auf See bei Tageslicht: die Insel von Dither Studio auf einem runden Kai mit einer Druckwerkstatt mit rotem Dach, Wasserrad und Posterleine, Little Pierre auf dem Kutter am Anleger und die geditherte See als grobes Druckraster neben Projekttitel und Links.
[caption] Auf See bei Tageslicht (12:00): Die Kamera hat den Schreibtisch verlassen, das Pixelraster ist auf 3 CSS-Pixel gewachsen, und See, Insel und Boot wirken wie eine grob gedruckte Karte statt wie eine weiche 3D-Szene.

### Section 6 — "Die Palette bewegt sich mit der Szene"
[h2] Die Palette bewegt sich mit der Szene
[p] Dithering ist nur die halbe Optik. Die andere Hälfte ist, dass die Palette nicht fest ist: Die Atmosphäre der Szene wird kontinuierlich über einen vollen 24-Stunden-Zyklus aus sieben Stützstellen abgetastet — Mitternacht, Morgengrauen, Morgenrot, Tageslicht, goldene Dämmerung, Zwielicht und zurück zu Mitternacht — per Smoothstep interpoliert.
[p] Derselbe Skalar steuert die gesamte Seite. Ein passendes Paar aus heller und dunkler Palette wird auf der CPU abgetastet und in CSS Custom Properties geschrieben, sodass Papier, Tinte, Akzentfarbe, der geditherte Berg-Footer und Little Pierre gemeinsam mit dem Himmel wandern. Eine Zahl, ein Licht.
[p] Deshalb lässt sich auch der Regler ziehen, statt ein Theme umzuschalten. Es gibt keinen diskreten Dark Mode zum Aktivieren: Es gibt eine Tageszeit, und alles tastet sie ab.
[alt] Die Startseite im Morgengrauen: ein rosenroter geditherter Himmel über Bergsilhouetten, beerenroter UI-Akzent, Porzellan-Espressotasse und Little Pierre auf dem schwebenden Schreibtisch.
[caption] Morgengrauen (06:36): tiefer Rosé-Himmel, beerenroter Typografie-Akzent und Morgenespresso.
[alt] Die Startseite bei Tageslicht: ein salbeigrüner geditherter Himmel über sonnigem Wasser, tief smaragdgrüner UI-Akzent, dunkles Laptop-Terminal und blauer Little Pierre.
[caption] Tageslicht (12:00): salbeigrüner Himmel und helles Wasser zusammen mit smaragdgrünen Typografie-Tokens.
[alt] Die Startseite zur goldenen Dämmerung: ein aprikot-bernsteinfarbener geditherter Himmel, warme Papiertöne, Terrakotta-Akzent und der abendliche Rooibos-Teebecher auf dem Schreibtisch.
[caption] Goldene Dämmerung (18:14): tiefstehende warme Sonne, bernsteinfarbene Papier-Tokens und der Wechsel von Espresso zu Rooibos-Tee.
[alt] Die Startseite im Zwielicht: ein dunkler pflaumenfarbener Himmel über Bergsilhouetten, helle Schrift auf dunklem UI, beleuchtetes Laptop-Terminal, dampfender Becher und leuchtender kreisender Kristall.
[caption] Zwielicht (20:10): die Seite wechselt auf helle Schrift vor dunklem Grund, der Laptop-Bildschirm beleuchtet den Schreibtisch und der kreisende Kristall beginnt zu leuchten.

### Section 7 — "Was es kostet"
[h2] Was es kostet
[p] Die neue Szene bringt mehr als Inseln: Die Sonne wirft echte Schatten aus einer 1024-Pixel-Schattenkarte (512 auf der niedrigen Stufe), und Himmel, Wasser und die fünf Häfen tasten alle dieselbe Tageszeitpalette ab wie der Schreibtisch. Der Post-Pass ist günstig; die Szene nicht. Eine komplette Three.js-Szene mit eigener Wellenfläche, Partikeln, Schatten und Composer ist viel Arbeit für einen Hintergrund. Deshalb wird das Modul erst im Leerlauf geladen statt im ersten Payload, der Renderer pausiert, sobald der Hero aus dem Sichtfeld scrollt oder der Tab verborgen ist, und Besucher mit Save-Data erhalten stattdessen einen statischen Hintergrund. Bei `prefers-reduced-motion` bleibt die Uhr stehen: kein Driften, kein Einblenden, keine Wellen, aber das Dithering bleibt.
[p] Damit Smartphones und ältere PCs flüssig bleiben, stuft `detectRenderQuality()` die Hardware vorab ein — mit geringerer Wassertessellation, weniger Partikeln, niedrigerem Pixelverhältnis und geringerer Bildrate auf schwächeren GPUs sowie 12 fps für Software-Renderer — während ein Laufzeitwächter die Auflösung automatisch senkt, sobald Framezeiten abrutschen. Eingaben erhalten auf einem begrenzten Gerät trotzdem sofort das nächste Frame; nur Umgebungsbewegung wartet auf den Ruherhythmus. Die 2D-Bayer-Cameos und der Berg-Footer zeichnen nur beim Hereinscrollen und brauchen im Ruhezustand null CPU.

### Section 8 — "Nachlesen"
[h2] Nachlesen
[p] Der Pass liegt in `src/hero/dither.js`, die Qualitätsstufen in `src/hero/renderer.js`, die Palette in `src/hero/atmosphere.js` sowie die Reihenfolge der Passes und die Rastergröße in `src/hero/HeroScene.js`. Die fünf Inseln und die Route stehen in `src/hero/archipelago.js` und der Kartenscroll in `src/hero/voyage.js`. Der Quellcode der Website liegt auf GitHub.

### Pager titles
[pager] Ein Schulplaner ist ein Verteilungsproblem
[pager] Einfache Dateien, keine Accounts

---

## `writing/plain-files/index.html`

**Einfache Dateien, keine Accounts**

[crumb topic] Local-first
[kind] Essay
[h1] Einfache Dateien, keine Accounts
[lede] Fünf Projekte, eine Regel: Die Daten gehören in einen Ordner, den man prüfen, verschieben und sichern kann, ohne einen Server um Erlaubnis zu fragen.
[spec · Published] 27. Nov. 2026
[spec · Reading] 7 Minuten
[spec · Topics] Local-first, Dateiformate
[spec · Projects] Fünf

### Section 1 — "Der Standard ist der Computer von jemand anderem"
[h2] Der Standard ist der Computer von jemand anderem
[p] Die meiste Software setzt heute einen Account voraus. Notizen, Bilder, Pläne und Recherchen leben in einem Dienst, in einem Format, das dieser Dienst bestimmt, erreichbar solange der Dienst erreichbar ist. Das ist ein gutes Geschäft für die Synchronisation und ein schlechtes für alles andere: Das Werkzeug kann verschwinden, das Format sich ändern, der Preis steigen, und die Daten lassen sich ohne die App, die sie geschrieben hat, nicht öffnen.
[p] Die fünf Projekte auf dieser Seite zeigen in die andere Richtung. Nicht weil die Cloud böse wäre, sondern weil die lokale Version für genau diese Werkzeuge einfacher, schneller und leichter vertrauenswürdig ist. Die Datei ist die Oberfläche.

### Section 2 — "Wie das in der Praxis aussieht"
[h2] Wie das in der Praxis aussieht
[li] Hilt legt Notizen, Karten und Pläne in einer lokalen SQLite-Datei ab; die Cloud-Synchronisation ist eine optionale Schicht darüber, nicht der Ort, an dem die Daten leben.
[li] Der Web-Build von Dither Studio öffnet direkt aus seinem eigenen Ordner, ohne Build-Schritt und ohne Laufzeitabhängigkeiten. Ein fertiges Bild wird als PNG, Text, WebM oder JSON-Rezept exportiert; das Rezept ist das gesamte Setup, lesbar in jedem Editor.
[li] Cortex liest einen Markdown-Vault dort, wo er bereits liegt. Es gibt keinen Import, keine Datenbank und keine Kopie. Wird die App gelöscht, bleiben die Notizen unberührt.
[li] W3Plan hält den Plan einer Schülerin oder eines Schülers auf dem Gerät. Die PTA-Daten der Schule werden als schreibgeschützter JSON-Datensatz mitgeliefert, getrennt vom eigenen Plan.
[li] PapersPlease schreibt überhaupt nichts an einen Dienst. Es fragt öffentliche APIs ab, verlinkt Open-Access-Paper und überlässt das Lesen dir.

### Section 3 — "Was das einbringt"
[h2] Was das einbringt
[p] Es geht einfach auf. Keine Sitzungsprüfung, kein Ladezustand, kein „Wenden Sie sich an Ihren Administrator“. Ein Ordner mit statischen Dateien ist die schnellste Art App, die es gibt.
[p] Es funktioniert offline. Im Zug, im Keller, in einem Schulnetz, das alles blockiert. Dem Werkzeug ist das egal, weil nichts Wesentliches auf einem entfernten Server liegt.
[p] Die Dateien überleben die App. Markdown, PNG, WebM und JSON bleiben ohne diese Codebasis lesbar. Das ist der eigentliche Exit-Plan: keine Datenexport-Funktion, sondern Daten, die nie exportiert werden mussten.
[p] Backups sind langweilig. Ein Ordner lässt sich kopieren, zippen, in git legen oder auf einen USB-Stick ziehen. Es gibt keinen Wiederherstellungsablauf zu testen und keine Account-Wiederherstellung zu verlieren.
[p] Es gibt kein Berechtigungsmodell. Keine Freigabeeinstellungen, keine Rollen, kein Link, der versehentlich öffentlich ist. Zugriff ist schlicht das, was das Dateisystem sagt.

### Section 4 — "Was es kostet"
[h2] Was es kostet
[p] Keine Synchronisation. Zwei Geräte bedeuten zwei Kopien, und sie zusammenzuführen ist Sache des Nutzers. Das ist der größte Preis und derjenige, der manche Produkte vollständig ausschließt.
[p] Keine Zusammenarbeit. Zwei Menschen, die gleichzeitig dieselbe Datei bearbeiten, sind ein hartes Problem, und „leg es in einen geteilten Ordner“ ist keine Lösung. Ein Werkzeug, das Echtzeit-Zusammenarbeit braucht, braucht einen Server; etwas anderes vorzugeben verschiebt nur den Konflikt.
[p] Die Backups liegen bei dir. Local-first bedeutet, dass auch der Fehlerfall lokal ist. Ein gelöschter Ordner ist weg, sofern man selbst keine Kopie angelegt hat.
[p] Verteilung ist dein Problem. Installer, Updates und Code-Signing sind die unglamouröse Steuer auf Desktop-Software. W3Plan liefert automatisch aktualisierende Builds für Windows und macOS, und diese Maschinerie verlangte mehr Sorgfalt als so manches Feature.
[p] Lokale Rechenleistung hat eine Obergrenze. Alles, was ein großes Modell oder viel CPU braucht, ist ohne Server schwerer – und manchmal lokal schlicht nicht sinnvoll.

### Section 5 — "Wo die Cloud ihren Platz verdient"
[h2] Wo die Cloud ihren Platz verdient
[p] W3Plan ist ein sauberes Beispiel für diese Grenze. Der PTA-Kalender der Schule besteht aus veröffentlichten Daten, die alle Schülerinnen und Schüler brauchen und niemand verändern darf. Ihn als schreibgeschützten JSON-Datensatz auszuliefern – getrennt vom eigenen Plan und aktualisiert, sobald die Schule einen neuen Export veröffentlicht – hält die Trennung klar, weil die Daten einen Eigentümer und eine Richtung haben: von der Schule veröffentlicht, von der App gelesen, nie zurückgeschrieben.
[p] Das ist eine brauchbare Faustregel. Daten, die eine Person selbst erstellt, bleiben lokal. Daten, die eine Institution veröffentlicht, können abgerufen werden. Daten, die zwei Menschen gleichzeitig bearbeiten müssen, brauchen ein echtes Synchronisationsmodell – und das Produkt sollte das offen sagen, statt so zu tun, als wäre ein Ordner eines.

### Section 6 — "Der Test"
[h2] Der Test
[p] Eine einfache Frage entscheidet die meisten dieser Fälle: Wenn der Dienst morgen verschwände, was hätte der Nutzer noch? Lautet die Antwort „einen Ordner mit Dateien, die sich überall öffnen lassen“, stimmt das Design wahrscheinlich. Lautet die Antwort „einen Anmeldebildschirm“, lohnt sich die Frage, was der Account eigentlich bringt.
[p] Die Projekte sind über den Arbeitsbereich verlinkt; jedes hat eine ausführlichere Beschreibung, einschließlich der Stellen, an denen Local-first die schwierigere Wahl war.

### Pager titles
[pager] Der Hero ist gedithert, nicht weichgezeichnet
[pager] Little Pierre, ein Maskottchen, das still bleibt

---

## `writing/little-pierre/index.html`

**Little Pierre, ein Maskottchen, das still bleibt**

[crumb topic] Design
[kind] Essay
[h1] Little Pierre, ein Maskottchen, das still bleibt
[lede] Eine blaue Kapsel mit zwei weißen Pillen als Augen und zwei kurzen Füßchen. Warum Little Pierre den Regeln klassischer Charakter-Reduktion folgt, wie seine Farbe mit der Stunde wandert und warum er auf diesem Portfolio willkommen, in Hilt aber verboten ist.
[spec · Published] 16. Dez. 2026
[spec · Reading] 8 Minuten
[spec · Topics] Maskottchen-Design, Charakter, Dithering
[spec · Source] GitHub ↗
[alt] Vier Bayer-geditherte Ansichten von Little Pierre über die 24-Stunden-Palette: Beere im Morgengrauen, Smaragd mit Sonnenbrille am Tag, Bernstein lesend zur goldenen Dämmerung und mondbeschienenes Kobalt schlafend um Mitternacht.
[caption] Eine Figur zu vier Stunden desselben Tages. Der kobaltblaue Quell-Render wird clientseitig auf eine fünftönige 8×8-Bayer-Rampe aus den aktiven Seitentokens abgebildet.

### Section 1 — "Warum hier ein Maskottchen, und nicht in Hilt"
[h2] Warum hier ein Maskottchen, und nicht in Hilt
[p] Die meisten Software-Maskottchen scheitern aus demselben Grund: Sie wissen nicht, wann sie den Bildschirm verlassen sollten. Clippy setzte sich auf einen unfertigen Brief und bot an, ihn umzuformatieren. Duolingos Duo verwandelt einen verpassten Tag in Schuldgefühle über einen Streak-Zähler. Beide Fehler teilen eine Prämisse — die Figur redet auf die Person ein und unterbricht die Arbeit.
[p] Little Pierre tut nichts davon. Er hat keine Sprechblasen, keine Modalfenster, keine Benachrichtigungszähler und keine Streak-Logik. Auf der Startseite sitzt er als kleine Plüschfigur am rechten Rand des Schreibtischs; auf Unterseiten steht er am Rand neben Überschriften oder lugt über den Footer. Ein Klick lässt ihn wackeln, und nichts geht kaputt, wenn man ihn komplett ignoriert.
[p] Diese Grenze erklärt auch, wo er fehlt. Wie in der Hilt-Fallstudie beschrieben, hat Hilt Maskottchen neben XP, Bestenlisten und Streak-Zählern ausdrücklich verboten. Ein Lernwerkzeug ist ein Instrument: Farbe und Bildschirmfläche gehören dort ausschließlich Abrufwerten, Lernplänen und Quellenmaterial. Ein persönliches Portfolio ist eher eine Werkbank als ein Instrumentenbrett, und nur dort verdient ein Schreibtischbegleiter seinen Platz.

### Section 2 — "Zuerst reduzieren: Formensprache, Silhouette und Kindchenschema"
[h2] Zuerst reduzieren: Formensprache, Silhouette und Kindchenschema
[p] Charakterdesign beginnt bei primitiver Geometrie noch vor jedem Oberflächendetail. Dreiecke stehen für Tempo, Spannung oder Warnung; Quadrate wirken starr und architektonisch; Kreise und abgerundete Kapseln wirken nahbar und ruhig. Little Pierre ist eine einzige vertikale Kapsel mit zwei kleinen Pillenfüßchen — ohne eine einzige scharfe Ecke in der Außenkontur.
[p] Dieser Grad an Reduktion folgt Scott McClouds Prinzip der Verstärkung durch Vereinfachung aus Understanding Comics. Anatomische Details zu entfernen macht eine Figur nicht leerer; es rückt sie von einem konkreten Gesicht weg hin zu einem universellen Zeichen, in das man hineinliest, während Schreibtisch und Terminal drumherum konkret bleiben — was McCloud den Maskierungseffekt nennt. Dick Bruna verbrachte über ein Jahrzehnt damit, Nijntje (Miffy) auf zwei Punkte und ein Kreuz zu reduzieren, aus demselben Grund: Bleibt nichts Überflüssiges übrig, trägt jede verbleibende Kurve die ganze Figur.
[p] Die Proportionen folgen außerdem Konrad Lorenz’ Kindchenschema von 1943: ein kopfdominanter 1:1-Körper ohne separaten Hals, eine hohe runde Kuppel, große Augen leicht unterhalb der Mittellinie, ein winziger Mund eng dazwischen und kurze runde Füßchen. Übertreibt man diese Verhältnisse Richtung Realismus, landet man im Uncanny Valley; hält man sie streng geometrisch, bleibt die Figur warm, ohne Lebendigkeit vorzutäuschen.
[p] Der praktische Test sind Silhouette und Maßstab. Bei `72` Pixeln Breite im Über-mich-Cameo (`4.5rem`), im `104×104`-Kolophon-Icon oder groß auf der Vollbild-404-Bühne muss der Umriss sofort als eine feste Form mit zwei vertikalen Pillen darin lesbar bleiben.

### Section 3 — "Keine Arme, schwebende Requisiten"
[h2] Keine Arme, schwebende Requisiten
[p] Little Pierre hat keine Arme. Auf einem kleinen geordneten Dither-Raster — oft `46` bis `68` Zellen breit — brechen abstehende Gliedmaßen die Silhouette auf, verheddern sich mit Nachbartext und schneiden bei Haltungswechseln in Requisiten. Arme wegzulassen hält den Rumpf aus jedem Blickwinkel sauber.
[p] Um die `19` Posen in `POSE_SRC` zu unterscheiden, liegen Gegenstände an drei klaren Stellen statt in Händen: auf dem Boden vor den Füßen (`reading`, `study`, `laptop`), oben auf der Kuppel (der Tropenhelm in `cortex`, die Polizeimütze in `papersplease`, die Maler-Kappe in `dither-studio`) oder frei seitlich schwebend (die `Z`-Buchstaben in `sleeping`, das Sternbild in `stars`, die CMYK-Farbrolle in `dither-studio`).
[p] Selbst die Mehrfiguren-Variante `w3plan` hält die Regel ein. Statt unterschiedliche Kleidung oder Arme für ein dreiköpfiges Team zu zeichnen, besteht das Trio aus drei Kapseln, die sich nur durch leichte Höhenunterschiede, eine Brille, einen stehenden Laptop und einen Kameragurt unterscheiden.
[caption] Live gerenderte 8×8-Bayer-Cameos aus `src/ui/ditherMascots.js`: die Basissilhouette neben fünf projektbezogenen Varianten mit Kopfbedeckung, Bodenobjekten und schwebenden Seitenrequisiten.

### Section 4 — "Fünf Ausdrücke und der Test für den schlimmsten Fall"
[h2] Fünf Ausdrücke und der Test für den schlimmsten Fall
[p] Ein Maskottchen, das auf einer Startseite freundlich wirkt, versagt oft auf einer Fehlerseite. Fröhliches Lächeln neben einer defekten URL wirkt überheblich, weshalb Little Pierre zuerst am ungünstigsten Zustand geprüft wurde: der `404`-Seite.
[p] Weil das Gesicht nur aus zwei Pillen und einem kleinen Bogen besteht, decken fünf Ausdrücke die gesamte Website ab, ohne den Körper neu zu zeichnen. Durch Variation von Pillenhöhe, Krümmung oder Winkel entstehen `hello` (offene Pillen), `happy` (aufwärts gebogene Augen), `confused` (ein zusammengekniffenes Auge unter gesenkter Braue neben einem größeren offenen Auge), `cool` (dunkle Sonnenbrille) und `sleeping` (abwärts gebogene Lider und schwebende Zs).
[p] Auf `404.html` setzt `src/notfound.js` das `confused`-Sprite links auf die Bühne (ungefähr bei `27%` auf dem Desktop, `28%` im Hochformat) mit Blick schräg nach rechts oben in eine Bayer-geditherte `404` direkt in seinem Sichtfeld. Die Figur prüft den fehlenden Pfad gemeinsam mit dem Besuch, statt einen Fehler zu feiern.
[caption] Die fünf Kernausdrücke live gerendert. Mit der Tageszeit-Schaltfläche in der Kopfzeile durch Morgengrauen, Tageslicht, Dämmerung und Mitternacht schalten; die gesamte Reihe wechselt in Echtzeit die Palette.

### Section 5 — "Ein Kobaltkanal, fünf redaktionelle Töne"
[h2] Ein Kobaltkanal, fünf redaktionelle Töne
[p] Ein festes gesättigtes Markenblau beißt sich, sobald das Licht der Website von smaragdgrünem Tageslicht zu rosigem Morgengrauen, bernsteinfarbener Dämmerung oder mondbeschienener Mitternacht wandert. Damit Little Pierre zu Papier und Tinte passt, dient sein kobaltblauer Quellfarbton als Maskenkanal statt als festes Pigment.
[p] Wenn `extractCameoSprite()` in `src/ui/ditherMascots.js` ein Posen-PNG lädt, entfernt es zuerst den Hintergrund — entweder direkt über echte Alpha-Transparenz bei freigestellten PNGs oder per Rand-Floodfill samt zweistufiger Kantenglättung gegen helle Säume, damit im Dark Mode weder weiße Halos noch graue Bodenschatten entstehen. Jedes verbleibende Pixel fällt in eine von drei Klassen:
[li] Klasse 1 (Körper). Kobaltblaue Körperpixel werden auf Helligkeit abgebildet und über eine 8×8-Bayer-Matrix in eine fünftönige redaktionelle Rampe quantisiert, die `readMascotTodPalette()` in `src/ui/mascotPalette.js` aus den aktiven CSS-Tokens `--portrait-lo`, `--accent` und `--portrait-hi` berechnet.
[li] Klasse 2 (Augen und Zs). Innenliegende weiße Pillenaugen und schwebende Schlaf-Zs laufen über `eyeWhite` und `eyeShadow`, damit die Augen unabhängig von der Körperdunkelheit klar bleiben.
[li] Klasse 3 (Requisiten). Objekte unter dem Schutz von `isProtectedPropZone()` und `isNonBodyProp()` — Lernkarten samt Bleistift, die CMYK-Rolle von `dither-studio`, die Schatzkarte von `cortex`, die Mütze von `papersplease` — werden in vierstufigem Echtfarben-RGB-Bayer-Halbton gerendert, nachts auf `0.88` abgedimmt.
[code] left as is
[p] Dieselbe Uhr steuert Posen dort, wo der Kontext es anbietet. Im Über-Bereich der Startseite setzt `data-dither-mascot-day="cool"` tagsüber eine Sonnenbrille auf, während `data-dither-mascot-night="sleeping"` ihn bei Nacht zum Schlafen einrollt.

### Section 6 — "Vom 2D-Cameo zur 3D-Schreibtischfigur"
[h2] Vom 2D-Cameo zur 3D-Schreibtischfigur
[p] Auf dem Schreibtisch im Hero wechselt Little Pierre über `createMascotPlush()` in `src/hero/workstation.js`, das das Rig aus `makePierre()` in `src/pierre/pierre.js` montiert, von einem 2D-Sprite in Three.js-Geometrie. Ein Profil aus 97 Punkten, gedreht mit `LatheGeometry` (`96` radiale Segmente), ergibt eine weiche, leicht eckige Kapsel. Seine Augen sind zwei `CapsuleGeometry`-Pillen in dunkleren Kobalträndern, sein Mund ist ein gebogenes `ShapeGeometry`-Lächeln mit kleiner Zunge, und seine zwei Stiefel sind aus einer `CatmullRomCurve3`-Kurve von der Sohle bis zur Hüfte gedreht.
[p] Körper und Stiefel teilen sich ein festes kobaltblaues `MeshStandardMaterial` (`#3989dc`, `roughness: 0.52`); die weißen Augen nutzen `roughness: 0.38`. Anders als die 2D-Bayer-Cameos tastet die 3D-Figur keine Tageszeit-Rampe ab. Sie bleibt in jedem Licht dasselbe Kobaltblau, während Sonne, Himmel und Lampen der Schreibtischszene sie von Morgengrauen bis Mitternacht beleuchten.
[p] Eine einzige Funktion, `pose()`, lenkt das Rig: Standardmäßig atmet und blinzelt er mit leichtem Kopfschwung und blickt `Curious`, solange der Zeiger auf ihm ruht. Ein Klick auf ihn oder `pierre` im Laptop-Terminal spielt den 2,4 Sekunden langen `Celebrate`-Clip ab: Er hüpft, kickt einen Stiefel und landet zurück in `Idle`. Bei `prefers-reduced-motion` löst ein Klick keinen Hüpfer aus.
[alt] Nahaufnahme der 3D-Figur von Little Pierre auf dem Hero-Schreibtisch neben Laptop und Becher, gerendert durch den 8×8-Bayer-Dither-Pass der Szene.
[caption] Little Pierre auf der Hero-Arbeitsfläche: die 97-Punkt-`LatheGeometry`-Kapsel und die gedrehten Stiefel aus `src/pierre/pierre.js`, montiert durch `src/hero/workstation.js`.
[alt] Die von src/notfound.js gerenderte 404-Bühne mit dem ratlosen Little Pierre links, der schräg nach rechts oben auf eine Bayer-geditherte 404 blickt.
[caption] Die `404`-Bühne in `src/notfound.js`: Der Worst-Case-Test stellt das ratlose Sprite neben die fehlende Route, statt sie anzulächeln.

### Section 7 — "Fünf Regeln, die bleiben"
[h2] Fünf Regeln, die bleiben
[li] Aus der Arbeit heraushalten. Ein Begleiter gehört an den Rand oder auf den Schreibtisch, niemals über ein Dokument, einen Lernstapel oder eine Schaltfläche.
[li] Reduzieren, bis nur die Silhouette trägt. Bleibt eine Figur bei 46 Pixeln Breite im monochromen Raster lesbar, waren zusätzliche Linien nur Rauschen.
[li] Verwickelnde Gliedmaßen weglassen. Schwebende Requisiten und Kopfbedeckungen markieren neunzehn Kontexte sauber, ohne kleine Sprites zu überladen.
[li] Den Fehlerzustand zuerst entwerfen. Jedes Maskottchen gegen eine 404 oder einen leeren Zustand prüfen, bevor es auf eine Startseite darf.
[li] Die Palette der Seite teilen. Charakterfarbe als Kanal behandeln, der das Licht der Website abliest statt dagegen anzukämpfen.
[p] Die 2D-Pipeline liegt in `src/ui/ditherMascots.js` und `src/ui/mascotPalette.js`, die 3D-Figur in `src/pierre/pierre.js` und `src/hero/workstation.js` und die 404-Bühne in `src/notfound.js`. Der Dither-Shader selbst ist in Der Hero ist gedithert, nicht weichgezeichnet beschrieben, und die Bauhinweise finden sich über das Kolophon.

### Pager titles
[pager] Einfache Dateien, keine Accounts
[pager] Die Punkte waren zuerst da