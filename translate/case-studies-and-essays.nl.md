Language: nl

---

## `work/hilt/index.html`

**Hilt**

[h1] Hilt
[lede] Ons huidige project, waarmee we actief toewerken naar het MVP (minimum viable product): een local-first studiewerkruimte gebouwd met Yannis Raijmakers die notities, bronnen, adaptieve FSRS-flashcards en agendaplanning samenbrengt — lokaal draaiend op één pure Rust-kern met lokale en cloud-AI plus online synchronisatie met een Google-account.
[spec · Role] Medebedenker · architectuur, Rust-kern, UI en designsystem met Yannis Raijmakers
[spec · Stack] Rust, SwiftUI, Dioxus, SQLite, FSRS, MCP
[spec · Status] Huidig project · in ontwikkeling richting MVP (minimum viable product)
[outcome] MVP in actieve ontwikkeling — local-first native builds op macOS, iPadOS/iOS, Windows, Linux en WASM op één pure Rust-engine, met zowel lokale als cloud-AI en online synchronisatie via een Google-account.
[alt] Hilt v3 Today-weergave op macOS met de zijbalk van vier plekken, 14-daagse budgetstrook, dagelijks FSRS-herhaalblok, studietaken en inbox met weekmarge.
[caption] Het v3 Today-scherm: een Liquid Glass-zijbalk met vier plekken, 14-daagse budgetringen, het dagelijkse FSRS-herhaalblok en studietaken naast een Inbox die de weekmarge vóór bedtijd bijhoudt.

### Section 1 — "Stoppen met vijf apps aan elkaar plakken"
[h2] Stoppen met vijf apps aan elkaar plakken
[p] Goed studeren betekent meestal jongleren met vijf tools die niet met elkaar praten: Notion voor collegenotities, Anki voor flashcards, Google Calendar voor tentamens, een losse Pomodoro-timer en een takenlijst. De wrijving zit in de naden ertussen — notities blijven passief, kaarten lopen uit de pas met aankomende toetsen en elke sessie begint met kiezen wat je als eerste opent.
[p] Hilt is ons huidige project terwijl we toewerken naar het MVP (minimum viable product). Het brengt de hele studieloop samen in één werkruimte die lokaal op je apparaat draait — bronnen, notities, adaptieve FSRS-flashcards, fouttelemetrie en agendabewuste planning — en ondersteunt tegelijk lokale en cloud-AI naast online synchronisatie met je Google-account, agenda's en gekoppelde apparaten. Elke functie gaat door één filter: wrijving verlagen, zwakke plekken aanpakken of actief terughalen afdwingen — nooit passief organiseren toevoegen.

### Section 2 — "Eén pure Rust-kern, twee native UI's"
[h2] Eén pure Rust-kern, twee native UI's
[p] Hilt begon als een React- en Electron-PWA (`Hiltweb`). Zodra de studieloop draaide om Apple Pencil en iPadOS in de les, voldeed een browsershell niet meer — native inkt, native PDF-weergave en opslaggaranties in de App Store wogen zwaarder dan één gedeelde web-UI. Tegelijk hadden gebruikers op Windows, Linux en web een volwaardige client nodig zonder dat twee codebases stilzwijgend uit elkaar lopen op herhaalschema's of werkruimtemigraties.
[p] De herschrijving verplaatst alle domeinregels naar een Rust-workspace van 11 crates onder `core/`: schematypen (`hilt-domain`), migraties en gekoppelde mutaties (`hilt-workspace`), FSRS-planning via `fsrs-rs` (`hilt-fsrs`), tentamen- en capaciteitsplanning (`hilt-planner`), notitieblokken en LaTeX (`hilt-notes`), importers voor Anki `.apkg`, ICS en `.pptx` (`hilt-import`), gebundelde SQLite-opslag (`hilt-store`) en de MCP-server (`hilt-mcp`). De logicacrates zijn strikt puur — geen klok, bestandssysteem, netwerk of threads; tijd komt binnen als parameter.
[p] SwiftUI op macOS, iPadOS en iOS praat via Mozilla UniFFI met de kern, terwijl één Dioxus-client precies dezelfde crates in-process koppelt voor Windows, Linux en WASM. Een set van 97 golden fixtures in CI draait zowel de bevroren TypeScript-referentie als de Rust-poort over identieke werkruimtes en herhaalreeksen, zodat niets verloopt tijdens de herschrijving.
[alt] Hilt v3 Plan-weergave met een driedaagse tijdlijn van gesynchroniseerde ICS-colleges, automatisch geplaatste FSRS-herhaalblokken en een achterwaartse tentamenplanner met voorspelde herinnering.
[caption] Agendabewuste planning: alleen-lezen ICS-colleges staan naast automatisch geplaatste FSRS-blokken en een achterwaartse tentamenplanner die de voorspelde herinnering op toetsdag afzet tegen het dagelijkse studiebudget.

### Section 3 — "Notities en kaarten zijn één ding"
[h2] Notities en kaarten zijn één ding
[p] Notities kopiëren naar een los flashcard-deck is het punt waarop de meeste studenten stoppen met kaarten maken. In Hilt toont elke notitie de kaarten die eruit voortkomen en linkt elke kaart terug naar zijn notitie en bronpagina. Inline `>>` typen, een begrip in `==cloze==` zetten of een Cornell-trefwoordkolom invullen synchroniseert direct naar FSRS zonder de pagina te verlaten.
[p] Een betrouwbare blok-editor bouwen voor native desktop en SwiftUI dwong twee ongebruikelijke keuzes af. Ten eerste lieten gecontroleerde tekstvelden de cursor verspringen bij elke inline herschrijving, dus portten we het transactiemodel van `taino-edit` rechtstreeks naar `hilt-notes`: diffs op tekenoffset, cursorbewuste bloksplitsingen, IME-veilige invoer en samengevoegd ongedaan maken leven één keer in Rust. Ten tweede compileert LaTeX in puur Rust via `pulldown-latex` naar native MathML met 11 bètavakpakketten (`mhchem`, `siunitx`, natuurkundige eenheden) — zonder KaTeX- of MathJax-bundel in JavaScript.
[alt] Hilt v3 Note en Sources dubbele weergave met een Cornell-collegenotitie biochemie, inline FSRS-chips, een slash-databasetabel, PDF-markeringen en een audiobalk met tijdstempels.
[caption] Dubbel paneel Note + Sources: Cornell-trefwoorden met inline FSRS-chips en een `/database`-tabel naast gemarkeerde PDF-pagina's en een collegeropname met tijdstempels.
[alt] Hilt v3 FSRS-herhaalsessie in focusmodus met een groene voortgangsbalk, bronlink, kalibratieresultaat en de knoppen Again, Hard, Good en Easy.
[caption] Afleidingsvrij herhalen met FSRS: navigatie stapt opzij, elke kaart linkt terug naar zijn collegebron en vertrouwen vóór het antwoord wordt vergeleken met de echte uitkomst.

### Section 4 — "Rustig ontworpen, eerlijke telemetrie"
[h2] Rustig ontworpen, eerlijke telemetrie
[p] Vroege productbeslissingen schrapten streaks, XP, ranglijsten, mascottes en koppelspelletjes zoals bij Quizlet. Zulke patronen kweken onrust in plaats van beheersing. Ook Notion-achtige databasebouwers sloegen we over, omdat die uitnodigen tot urenlang wiki's inrichten waarin notities blijven liggen.
[p] Het v3-ontwerp benadert de app als een rustig instrument: lichte modus als basis, haarlijnen voor structuur, DM Mono voor elk getal en kleur strikt gereserveerd voor betekenis — cyaan voor actie en nu, Hilt-groen voor beheersing en afgerond werk, en vakkleuren voor herkomst. De navigatie kromp van vijf plekken terug naar vier (`Today · Plan · Study · Courses`), waarbij Insights en kalibratie binnen Study vallen naast een Git-achtige studiegrafiek van 16 weken die echte regelmaat toont zonder reeksteller.
[alt] Hilt v3 Study Insights-weergave met voorspelde herinnering per vak, balken voor vertrouwenskalibratie, een groene studiegrafiek van 16 weken zonder reeksteller en een lijst met zwakke plekken.
[caption] Eerlijke telemetrie binnen Study: voorspelde herinnering per vak, vertrouwenskalibratie (gokken tegenover zeker), een studiegrafiek van 16 weken en een overzicht van zwakke plekken.
[alt] Hilt v3 Today-weergave in donkere modus met dezelfde Liquid Glass-architectuur met twee panelen op donkere kleurtokens.
[caption] De donkere modus gebruikt dezelfde tweepaneelsarchitectuur en semantische kleurregels voor herhaalsessies later op de avond.

### Section 5 — "Lokale en cloud-AI die voorstelt, nooit overschrijft"
[h2] Lokale en cloud-AI die voorstelt, nooit overschrijft
[p] Hilt draait lokaal op je machine en ondersteunt zowel lokale AI als cloud-AI. Lokale modellen verzorgen lichte, privé-ondersteuning offline zonder studiemateriaal het apparaat te laten verlaten, terwijl cloud-AI-modellen ingezet kunnen worden voor zwaardere taken zoals kaarten voorstellen, handschrift omzetten naar LaTeX en brongedragen studiegidsen.
[p] De Rust-binary bevat daarnaast `hilt mcp`, een lokale stdio MCP-server die alle 17 toolnamen en schema's bevroren houdt op de `~/.hiltapp/data.json`-spiegel, zodat assistenten zoals Claude Desktop of Cursor decks, zwakke plekken en tentamenplanningen kunnen lezen zonder bestaande configuraties te breken.
[p] Eén vaste regel geldt voor lokale AI, cloud-AI en MCP: AI schrijft nooit stilzwijgend in het werk van een student. Elk voorstel verschijnt cyaangetint met een bronlink die je zelf bewaart of weggooit.

### Section 6 — "Draait lokaal, synchroniseert online met Google"
[h2] Draait lokaal, synchroniseert online met Google
[p] Elke werkruimte draait eerst lokaal — opgeslagen in gebundelde SQLite en JSON met zip-back-ups inclusief media, zodat notities, kaarten en herhalingen direct openen en offline blijven werken.
[p] Boven op de lokale uitvoering ondersteunt Hilt online synchronisatie via een Google-account, zodat werkruimtes, studievoortgang, planningen en agendagegevens synchroon blijven op macOS, iPadOS/iOS, Windows, Linux en het web — met continuïteit tussen apparaten zonder je studiemateriaal op te sluiten in een afgesloten clouddienst.

### Section 7 — "Op weg naar het MVP"
[h2] Op weg naar het MVP
[p] Hilt is ons huidige actieve project en we richten ons op het neerzetten van het MVP (minimum viable product) in plaats van het te behandelen als een afgeronde release. Eén engine met twee native UI's voorkomt afwijkende regels, maar verdubbelt het UI-werk: de Rust-kern loopt voor op de native schillen en verschillende schermen, het PencilKit-canvas en het PDF-zijpaneel worden nog naar volledige v3-pariteit gebracht.
[p] Online synchronisatie via een Google-account, hybride lokale-en-cloud-AI-workflows en conflictafhandeling tussen apparaten worden op dit moment aan elkaar gekoppeld en verstevigd voor het MVP, met de lokale SQLite-werkruimte als bron van waarheid.
[p] Tijdens de MVP-ontwikkeling blijven er nog enkele technische afwegingen: in de Dioxus-notitie-editor werkt ongedaan maken per notitie (tot 100 samengevoegde snapshots) in plaats van over de hele werkruimte, en native PDF-viewers geven geen doorlopende scrollpositie terug aan Rust, waardoor pagina-ankers pas bij expliciete navigatie bijwerken.

### Section 8 — "Volg het project"
[h2] Volg het project
[p] De app is nog vóór de MVP-fase, dus er is nog geen publieke versie. De Rust-kern, ADR's en native clients staan in de privé-Hiltapp-repository.

### Pager titles
[pager] Dither Studio
[pager] Cortex

---

## `work/dither-studio/index.html`

**Dither Studio**

[h1] Dither Studio
[lede] Een ditherpers voor afbeeldingen en video die volledig draait op de machine waarop je hem opent: geen account, geen upload, geen build-stap.
[spec · Role] Onafhankelijk project
[spec · Stack] Vanilla JS, Canvas 2D
[spec · Status] Uitgebracht, web en desktop
[alt] De Dither Studio-editor met een geditherd kunstwerk op een donker canvas en bedieningselementen voor algoritme, palet en effecten in het linkerpaneel.
[caption] De editor in rust: een geordende dither op het canvas, met het algoritme, het palet en de effectenstapel in de linkerkolom.

### Section 1 — "De opdracht"
[h2] De opdracht
[p] Dithering is de stap tussen een afbeelding en de machine die hem afdrukt: eerst het palet verkleinen, dan beslissen welke pixels welke tint mogen houden. Het is de uitstraling van krantenpapier, vroege Macintosh-schermen, pixel art en talloze platenhoezen. De tools die dit doen zijn meestal óf een plug-in in een groter bewerkingsprogramma, óf een webconverter die je bestand uploadt en een JPEG teruggeeft.
[p] Dither Studio draait dat om. Je opent een map, sleept er een afbeelding of video in, stelt het resultaat bij en exporteert. Niets verlaat de machine, en de dither is het product zelf in plaats van een effect weggestopt achter drie menu's.

### Section 2 — "Twee regels die alles bepaalden"
[h2] Twee regels die alles bepaalden
[li] Geen build-stap. De webversie opent direct vanuit `index.html`: gewone scripts uit de map, geen bundler, geen framework-runtime die eerst moet opstarten voordat de eerste pixel verschijnt.
[li] Geen runtime-afhankelijkheden in de webversies. Elk algoritme, palet en exportpad is code in de map zelf. Er gaat niets stuk omdat een pakket verdwijnt. De enige runtime-afhankelijkheid van de desktopversie is Electron.
[p] Dankzij die regels kun je de app gewoon als map doorgeven. Ze bepalen ook het plafond: alles wat de app nodig heeft, moet zelf geschreven worden, niet geïnstalleerd.

### Section 3 — "Wat er daadwerkelijk in zit"
[h2] Wat er daadwerkelijk in zit
[li] 52 ditheralgoritmes, van geordende patronen tot foutdiffusie.
[li] 30 ingebouwde inktsets, plus vijf installeerbare paletpakketten die 25 extra paletten toevoegen.
[li] Lagen per object in de desktopversie, zodat onderwerp en achtergrond elk anders geditherd kunnen worden.
[li] Een stapel van maximaal 25 effecten, elk met eigen sterkte en modus.
[li] Tekstmodus, om een afbeelding om te zetten in een raster van tekens.
[li] Video erin, WebM eruit, met dezelfde stapel toegepast op elk frame.
[li] Exports: PNG tot 8×, tekstrasters, WebM en een JSON-recept van de hele opstelling.
[alt] Vier Dither Studio-bewerkingen van hetzelfde portret: radiale gloed, verticale CRT-halftoon, thermische posterisatie en grove warme geordende dither.
[caption] Vier bewerkingen van hetzelfde portret — radiale gloed, verticale CRT-halftoon, thermische posterisatie en grove warme geordende dither — gemaakt met het algoritme, het inktpalet en de effectenstapel van Dither Studio.
[alt] 1:1-uitsnedevergelijking van drie structuurbewuste rasters op dezelfde foto: Matrix Rain, Ice Dot Field en Smooth Diffusion.
[caption] 1:1-uitsnedevergelijking van drie structuurbewuste rasters op dezelfde foto — Matrix Rain, Ice Dot Field en Smooth Diffusion.

### Section 4 — "Drie keuzes"
[h2] Drie keuzes
[h3] Canvas 2D, geen WebGL
[p] De engine is gewone JavaScript die op pixelbuffers werkt: `process()` neemt een bronafbeelding en instellingen aan en geeft het geditherde resultaat als data terug. Canvas 2D is alleen het oppervlak waarop dat getekend wordt — één canvaspixel per werkpixel, met `putImageData`, en zoomen via CSS zodat een render één enkele plakbewerking is. Geen shaders, geen GPU-specifiek pad. Daardoor draait precies hetzelfde engine-bestand ongewijzigd in de webdemo, de launcher en de desktop-app.
[alt] Diagram van de pixelbuffer-pijplijn van PREPARE (RGBA-bron, tooncorrecties, vervagen/verscherpen, downsampling) via PRESS (dither en tonemap) naar FINISH (effectenstapel, gloed, alpha, nearest-neighbour-upscaling).
[caption] De pixelbuffer-pijplijn (PREPARE → PRESS → FINISH) binnen `process()`, van toonvoorbereiding en downsampling tot dithering en de nabewerkingseffecten.
[h3] Een recept is een bestand
[p] De instellingen worden geserialiseerd naar een gewoon JSON-recept: algoritme, palet, laaggeometrie en de effectenstapel. Daardoor is een resultaat reproduceerbaar zonder schermafbeeldingen of notities, en kun je de status van de app gewoon in een teksteditor bekijken. Recepten zijn ook het dichtste dat de app bij een presetformaat komt — er is geen account of cloudbibliotheek om ze mee te synchroniseren.
[h3] Drie builds, één engine
[p] De webdemo, de launcher en de desktop-app delen de engine, de voorbeeldtabel en de videoklok byte voor byte, en een sync-script laat de build falen als een kopie afwijkt. De schillen zijn gescheiden: de demo is afgestemd op de browser en bevat zes recepten zonder plug-ins of import van eigen paletten, terwijl de desktop-app native menu's en dialoogvensters, de volledige catalogus en de handleiding toevoegt. Dezelfde engine, met een andere hoeveelheid app eromheen.
[alt] De Electron-desktop-app van Dither Studio met Bayer 8×8 op een 4-kleuren Game Boy-palet, inclusief native applicatiemenu's en het inspectiepaneel met 21 recepten.
[caption] De Electron-desktopschil die dezelfde engine draait met native menu's, Bayer 8×8 op een 4-kleuren Game Boy-inktset en de inspector met 21 recepten.

### Section 5 — "Wat lokaal werken kost"
[h2] Wat lokaal werken kost
[p] Geen synchronisatie, geen gedeelde presetbibliotheek, niet samen bewerken. Dat zijn functies waar ik bewust niet voor gekozen heb, maar gratis zijn ze niet: stuk voor stuk zijn het dingen die een gebruiker zelf moet doen, meestal door een bestand door te sturen. Daar staat tegenover dat de app direct opent, in de trein werkt en je werk nooit kan kwijtraken door een verlopen sessie.
[p] De lanceringsfilm was de beste test voor die belofte: 40 seconden op 1080p en 24 fps, direct gerenderd uit echte engine-exports in plaats van een mock-up. Als het exportpad een zwak frame had gehad, had dat in de film gezeten.

### Section 6 — "Probeer het"
[h2] Probeer het
[p] De webapp opent met een voorbeeldafbeelding en zonder inloggen. De broncode is openbaar en de lanceringsfilm laat het hele videopad van begin tot eind zien.
[p] Lees De hero is geditherd, niet vervaagd voor hoe de geordende dither-pass op deze site werkt — 8×8 Bayer, veertien niveaus, blokken van 1,55–1,75 CSS-pixels.

### Pager titles
[pager] Geselecteerd werk
[pager] Hilt

---

## `work/cortex/index.html`

**Cortex**

[h1] Cortex
[lede] Een local-first studio die een map met Markdown ter plekke leest: rijke notities, gelinkte PDF-bronnen, een boekenplank en acht weergaven van dezelfde kluis. Geen database, geen import, geen account.
[spec · Role] Onafhankelijk project
[spec · Stack] Rust, axum, WebGL2
[spec · Status] Windows- en macOS-desktopapps, statische webdemo
[outcome] Een kluis van 500 notities met 5,000 links.
[alt] De Brain-weergave van Cortex met een demo-kluis van 332 notities weergegeven als een 3D-hersenschors met mapclusters en wikilink-banen.
[caption] De Brain-weergave: een demo-kluis van 332 notities gevouwen tot een hersenschors, met mappen als clusters en wikilinks als banen ertussen.

### Section 1 — "Notities ontgroeien mappen"
[h2] Notities ontgroeien mappen
[p] Een kluis met een paar honderd Markdown-bestanden heeft structuur, maar niet de structuur die de mappenboom doet vermoeden. Notities die maanden uit elkaar zijn geschreven raken met elkaar verbonden; mappen zijn alleen maar de plek waar ze toevallig zijn opgeslagen. De meeste tools lossen dit op met een zoekfunctie, of met een graaf die óf een decoratieve haarbal is óf een betaalde cloudfunctie.
[p] Cortex kiest de derde optie: lees de map zoals hij is, parse de links en geef dezelfde data meerdere vormen. Er wordt niets geïmporteerd en niets gekopieerd. Als je de app verwijdert, staan je notities nog precies waar ze stonden.

### Section 2 — "Ter plekke lezen, één keer opbouwen"
[h2] Ter plekke lezen, één keer opbouwen
[p] Cortex wijst naar een kluis en parset die rechtstreeks: Markdown-bestanden, frontmatter, wikilinks. Dat vormt één in-memory model voor de sessie. Er is geen database om te migreren en geen index om opnieuw op te bouwen — de map is de bron van waarheid.
[p] De lay-out is deterministisch. Dezelfde kluis levert dezelfde kaart op, en dat is belangrijker dan het klinkt: een kaart die bij elke start opnieuw schudt is een screensaver, geen manier om te onthouden waar iets ligt. De stresstest-kluis bevat 5,636 notities verspreid over 41 mappen, met 24,655 links.
[alt] De Galaxy-weergave van Cortex met de demo-kluis van 332 notities als mapclusters met lokale links en labels.
[caption] De Galaxy-weergave van de demo-kluis van 332 notities — wissel tussen de looks Classic, Rho Network en Quasar, of stap over naar Orbits.

### Section 3 — "Een studio naast de kaart"
[h2] Een studio naast de kaart
[p] De Notitiestudio is een werkruimte over dezelfde Markdown-bestanden: een mappenboom, tabbladen en een live titel boven de notitie, met een selectiebubbel, slash-opdrachten, eigenschappen, tags en wikilink-autocomplete. Live, Source, Read en Split delen één bestand en slaan automatisch terug op schijf op.
[p] PDF's die je in de kluis sleept, openen als alleen-lezen bronnen met paginanavigatie en markeringen die citaten worden zoals `[[Book.pdf#page=12|Book, p. 12]]`. De Library voegt een boekenplank toe met leesfilters, paginatellingen en voortgang, allemaal bewaard in gewone frontmatter.
[alt] De Notitiestudio van Cortex met een live editor, titel, eigenschappen, opmaakbalk, wikilinks en een mappenboom.
[caption] De Notitiestudio: een live titel, eigenschappen, opmaakbalk en wikilinks boven gewone Markdown, met de mappenboom binnen handbereik.

### Section 4 — "Acht weergaven, één model"
[h2] Acht weergaven, één model
[p] Brain, Galaxy, Orbits, Timeline, Atlas, Library en Decisions zijn projecties van dezelfde geparste kluis, met de Notitiestudio als schrijftafel ernaast:
[li] Notitiestudio — Live, Source, Read en Split bewerken van gewone Markdown, met eigenschappen, tags, PDF-markeringen en wikilinks.
[li] Brain — de kluis als een gevouwen oppervlak, mappen als regio's.
[li] Galaxy — wat waarnaar linkt, zonder de mappenboom in de weg; looks Classic, Rho Network en Quasar.
[li] Orbits — een planetair beeld van dezelfde clusters en links.
[li] Timeline — wanneer de notities zijn geschreven en wat zich in de tijd groepeert.
[li] Atlas — mappen als landen, notities als plaatsen, links als wegen, op een kaart die elke keer op dezelfde manier groeit.
[li] Library — elke map als een vak, geschaald naar hoeveel van de kluis hij bevat, met de sterkste notities erin en een plank voor boeken en PDF-bronnen.
[li] Decisions — het redeneerspoor achter een keuze, bewaard naast de keuze zelf.
[p] De Rho Network-look maakt van Galaxy een zwart-wit volginstrument: een draadmodel-graticulebol in het midden, zilveren deeltjesringen per map, monochrome sterren en een scanraster als achtergrond. Classic en Quasar blijven één klik weg.
[alt] De Galaxy-weergave van Cortex in de Rho Network-look: een monochrome draadmodelbol in het midden van zilveren orbitale ringen.
[caption] De Rho Network-look: een zwart-wit digitaal observatorium met een draadmodel-graticulebol als kern.
[alt] De Atlas-weergave van Cortex waarin de demo-kluis van 332 notities wordt getekend als een landkaart met gelabelde maplanden verbonden door routes.
[caption] De Atlas-weergave van dezelfde kluis van 332 notities — mappen deterministisch neergelegd als landen, notities als plaatsen en links als routes.
[alt] De Library-weergave van Cortex waarin elke map naar verhouding is geschaald, met Journal op 73%, Ideas op 6% en Research op 6% naast de belangrijkste notities.
[caption] De Library-weergave die elke map schaalt naar zijn aandeel in de kluis (Journal 73%, Ideas 6%, Research 6%) en de sterkste notities naar voren haalt.
[p] De decisions-weergave is de weergave die verandert hoe je de kluis gebruikt. Een notitie die een besluit vastlegt is alleen nuttig als de alternatieven en de reden mee bewaard blijven, en dat is eerst een datastructuurprobleem voordat het een visueel probleem is.
[alt] Het Decisions-bord van Cortex gegroepeerd op status, met vertrouwensmeters, controledata en aanklikbare brontags.
[caption] Het Decisions-bord gegroepeerd op frontmatter-status, met vertrouwensmeters, markeringen voor geplande controle en bronnen binnen één klik.

### Section 5 — "Rust, WebGL2 en een lokale server"
[h2] Rust, WebGL2 en een lokale server
[p] De Rust-kern doet het zware werk: scannen, parsen, links oplossen en de lay-out berekenen. Een axum-server stelt dat beschikbaar aan een handgeschreven WebGL2-interface, waardoor duizenden knooppunten interactief blijven in plaats van een statisch plaatje. De app draait als lokale server die standaard aan loopback is gebonden, verpakt in native Windows- en macOS-vensters en een installer.
[code] left as is
[p] De GitHub Pages-build is een statische export van een gevulde voorbeeldkluis, zodat je de weergaven kunt uitproberen zonder iets te installeren.

### Section 6 — "Wat lokaal werken kost"
[h2] Wat lokaal werken kost
[p] Er is geen mobiele app en er is geen synchronisatie tussen machines: daarvoor heb je iCloud, Dropbox, Syncthing of git nodig. Windows en macOS krijgen een native venster en systeemvak; Linux serveert dezelfde binary aan je browser. Dat zijn echte beperkingen. Het is ook de reden dat de app binnen een seconde opent, nooit om een account vraagt en dat een kluis verplaatst, geback-upt of geversioneerd kan worden zoals elke andere map. Het bredere verhaal, over alle vijf de projecten heen, staat in Platte bestanden, geen accounts.

### Section 7 — "Probeer het"
[h2] Probeer het
[p] Open de live demo om met de voorbeeldkluis door de acht weergaven te bewegen, of bekijk de broncode.

### Pager titles
[pager] Hilt
[pager] W3Plan

## `work/w3plan/index.html`

**W3Plan**

[h1] W3Plan
[lede] Een studie- en toetsplanner die begint vanuit het echte toetsrooster van de school in plaats van een lege week — gestart als basisapp door ons drieën met Yannis Raijmakers en Billie, en daarna verder ontwikkeld door Yannis en mij voor leerlingen van Were Di Drie.
[spec · Role] Teamproject · basisapp gebouwd met Yannis Raijmakers & Billie; voortgezet door Yannis & mij
[spec · Stack] React 19, TypeScript, Electron
[spec · Status] Gebouwd voor leerlingen van Were Di Drie
[outcome] Gebruikt door 8+ examenleerlingen en geprezen door docenten.
[alt] De weekkalender van W3Plan met ingeplande schooltoetsen, domeinstudieblokken en aankomende toetskaarten in de linkerzijbalk.
[caption] Een week waarop de schooltoetsen al staan: domeinstudieblokken in de kalender, en in de zijbalk de toetsen en hoeveel studie-uren er al zijn ingepland.

### Section 1 — "Algemene planners beginnen te laat"
[h2] Algemene planners beginnen te laat
[p] Een planner-app gaat ervan uit dat je al weet wat er moet gebeuren. Op school zit het lastigste stuk daarvoor: het toetsrooster wordt door de school gepubliceerd, de studie-uren moeten over vakken worden verdeeld, en die twee staan op verschillende plekken. De meeste leerlingen lossen dat op met een papieren agenda en een screenshot.
[p] W3Plan begint bij de PTA-data van de school en bouwt de week daaromheen: toetsen, domeinuren, checklists per toets en cijfercalculators op één plek.

### Section 2 — "Openbare schooldata, persoonlijke leerlingdata"
[h2] Openbare schooldata, persoonlijke leerlingdata
[p] Die scheiding is bewust. PTA-data wordt door de school gepubliceerd en zit daarom als alleen-lezen lokale JSON-dataset bij de app inbegrepen. De eigen planning van een leerling verlaat het apparaat nooit en er zijn geen leerlingaccounts, wat zowel de inlogflow als elke reden om gegevens centraal op te slaan overbodig maakt.
[p] De import omvat 643 PTA-onderdelen over 29 vakken, waarvan 291 met een datum; een apart SE-overzicht voegt nog eens 133 toetsmomenten toe. Klein genoeg om als alleen-lezen dataset mee te leveren, en groot genoeg dat handmatig overtypen nooit realistisch was.
[alt] Het Periode 2-overzicht van W3Plan van week 42 tot en met 49 met een wekelijkse drukte-indicator boven chronologische PTA-toetsrijen.
[caption] Periode 2-overzicht (wk 42–wk 49) dat een wekelijkse druktebalk (druk) combineert met chronologische PTA-toetsmomenten, wegingen en laatste kans-markeringen.

### Section 3 — "Hoe een week eruitziet"
[h2] Hoe een week eruitziet
[li] Een weekkalender met schooltoetsen en studieblokken naast elkaar.
[li] Domeinuren, zodat tijd over vakken wordt verdeeld in plaats van op gevoel.
[li] Checklists per toets voor wat er daadwerkelijk geleerd moet worden.
[li] Cijfercalculators, want de eerste vraag na een toets is wat het met je gemiddelde doet.
[alt] De toetsmodal van W3Plan voor SE3 Straling, Quantum en Kern- en deeltjesprocessen (PTA 1605) met studievoortgang en gesplitste Doen- en Kennen-checklists.
[caption] Een werkruimte per toets (SE3: Straling, Quantum en Kern- en deeltjesprocessen, PTA 1605) met voortgangsregistratie en gesplitste Doen- (oefenen) en Kennen- (theorie) checklists.
[alt] Het tabblad Cijfers van W3Plan met aanbevolen herkansingen gerangschikt op hoeveel elk punt het SE-gemiddelde verhoogt, boven de gewogen streefcijfercalculator.
[caption] Het tabblad Cijfers dat aanbevolen herkansingen rangschikt op hoeveel elk punt het SE-gemiddelde verhoogt (+0,35 voor Nederlands, +0,25 voor Wiskunde B), boven de gewogen streefcijfercalculator.

### Section 4 — "Twee keuzes"
[h2] Twee keuzes
[h3] Builds die zichzelf bijwerken
[p] De desktopbuilds updaten automatisch en worden geleverd als Windows-installer en als DMG of ZIP op macOS (de ZIP wordt door de updater gebruikt). Distributie is het minst glamoureuze en meest kwetsbare deel van een desktop-app: installers, updatekanalen en twee platformen die elk op hun eigen manier stukgaan. Het is ook het deel dat van een project iets maakt wat klasgenoten echt kunnen gebruiken.
[p] Meer over waarom distributie het lastigste deel was →
[h3] Een brug, geen automatische piloot
[p] W3Plan bevat een lokale MCP-brug zodat een assistent de week kan lezen en studieblokken kan voorstellen. De voorstellen verschijnen in de kalender, waar een leerling ze net als elke andere afspraak kan beoordelen — de planner blijft de plek waar de beslissing valt.
[alt] De weergave Vandaag van W3Plan met gestippelde Voorstel-studieblokken en knoppen voor bevestiging met één klik (Zet erin) naast actuele studieonderwerpen.
[caption] De weergave Vandaag met voorgestelde studieblokken (Voorstel) die wachten op goedkeuring met één klik (✓ Zet erin) voordat ze in de kalender komen.

### Section 5 — "Wat het niet kan"
[h2] Wat het niet kan
[p] Er is geen account en geen synchronisatie: een planning leeft op de machine waarop de app draait. Dat is de ruil om leerlinggegevens van een server te houden — geen login, geen cloudkopie, niets dat kan verlopen — maar het betekent ook dat de week niet meereist naar een andere computer.
[p] De PTA-dataset is die van Were Di Drie: 643 onderdelen over 29 vakken, alleen-lezen meegebundeld met de build. Een andere school betekent een andere dataset, en een nieuw schooljaar betekent een nieuwe build met de bijgewerkte gegevens.
[p] De MCP-brug is bewust geen automatische piloot. Hij kan de week lezen en studieblokken voorstellen, maar ze niet zelf in de kalender zetten; een leerling keurt elk blok nog altijd zelf goed.

### Section 6 — "In gebruik"
[h2] In gebruik
[p] W3Plan is een teamproject. Billie, Yannis Raijmakers en ik bouwden samen als drietal de basisapp, en Yannis en ik ontwikkelden die verder voor bovenbouwleerlingen van Were Di Drie — wat betekende dat het datamodel bestand moest zijn tegen een echt schoolrooster in plaats van een voorbeeldrooster.
[blockquote] “Dit heeft mijn hele planningsworkflow vervangen, en het is nu nog makkelijker.”
[caption] Yannis Raijmakers Medemaker
[blockquote] “Je merkt dat dit gebouwd is op zes jaar leren plannen. Het zit allemaal in één app.”
[caption] Docent wiskunde Were Di Drie

### Section 7 — "Probeer het"
[h2] Probeer het
[p] Bekijk de walkthrough of haal de builds uit de installers-repository.

### Pager titles
[pager] Cortex
[pager] PapersPlease

---

## `work/papersplease/index.html`

**PapersPlease**

[h1] PapersPlease
[lede] Een literatuurcrawler die vijf academische API's doorzoekt, de abstracts leest en de artikelen bewaart die de vraag daadwerkelijk beantwoorden — voor mensen én voor coding agents.
[spec · Role] Onafhankelijk project
[spec · Stack] Python 3.10+, standaardbibliotheek
[spec · Status] Open source
[alt] De terminal-UI van PapersPlease met zes relevante onderzoeksartikelen, relevantiescores, open-access- en Sci-Hub-links en het detailpaneel met het abstract.
[caption] De terminalbrowser: artikelen binnen scope met relevantiescores, toegangslinks en het abstract steeds in beeld tijdens het beoordelen.

### Section 1 — "Zoeken is geen screenen"
[h2] Zoeken is geen screenen
[p] Academische zoekmachines zijn goed in het vinden van artikelen die dezelfde woorden gebruiken als je zoekopdracht, maar slecht in begrijpen wat je bedoelde. Een zoekopdracht naar krachttraining bij ouderen levert onderzoek op naar spierkracht bij kinderen, onderzoek waarbij kracht een uitkomst is in plaats van een interventie, en overzichtsartikelen die de studies citeren die je eigenlijk zocht.
[p] PapersPlease voegt de stap toe die normaal met de hand gebeurt: titel en abstract lezen, bepalen of het artikel binnen scope valt, aangrenzend is of irrelevant, en pas daarna de link volgen.

### Section 2 — "Eén pijplijn, vier interfaces"
[h2] Eén pijplijn, vier interfaces
[p] Dezelfde kern zit achter vier manieren om de tool te gebruiken:
[li] Een CLI voor één enkele zoekopdracht, met vlaggen voor aantallen en interactiviteit.
[li] Een TUI om door resultaten en abstracts te bladeren zonder de terminal te verlaten.
[li] Een Python-bibliotheek om de pijplijn in een ander script op te nemen.
[li] Een MCP-server zodat een coding agent literatuur kan doorzoeken als tool-aanroep.
[p] Vier interfaces is een ontwerpbeperking: de screeninglogica kan niet in de uitvoeropmaak van de CLI of in de widgets van de TUI wonen, dus staat die op één plek en geeft elke interface exact hetzelfde oordeel weer.
[alt] De live terminalpijplijn van PapersPlease met binnenkomende kandidaataantallen uit epmc, crossref, openalex en arxiv vóór het screenen van de abstracts.
[caption] Live voortgang over de vijf pijplijnstadia terwijl epmc, crossref, openalex en arxiv kandidaten teruggeven vóór de abstract-screening.

### Section 3 — "Lezen vóór downloaden"
[h2] Lezen vóór downloaden
[p] PapersPlease bevraagt Europe PMC, Crossref, arXiv, Semantic Scholar en OpenAlex, en screent vervolgens de titel en het abstract van elke kandidaat op scope: onderzoekt het de populatie, interventie en uitkomst waar de vraag over ging, en klopt de causale richting? Resultaten worden ingedeeld als binnen scope, aangrenzend of afgewezen, voorzien van een relevantiescore.
[p] Voor de artikelen die overblijven zoekt het open-access-links op en controleert het of een download ook echt een PDF is in plaats van een landingspagina. Een link die een 404 geeft is erger dan geen link, want hij kost evenveel aandacht en levert niets op.
[code] left as is
[alt] Uitvoer van papersplease explain met uitgebreide synoniemfacetten voor unhealthy diet en type 1 diabetes, dekkingsdrempel en causale richting.
[caption] `papersplease explain` inspecteert het offline scope-contract — uitgebreide synoniemfacetten, dekkingsgrens (≥ 0.70) en causale richting (unhealthy diet → type 1 diabetes).

### Section 4 — "Nul afhankelijkheden"
[h2] Nul afhankelijkheden
[p] De kern draait op de standaardbibliotheek van Python: HTTP, JSON, de CLI en de terminalinterface. De enige optionele uitbreiding is tekstextractie uit PDF's. Daardoor is de tool overal te installeren waar Python staat, zonder lockfile die veroudert en zonder transitieve verrassingen. De afweging is reëel — HTTP-retries, terminallay-out en argumentparsing zijn zelf geschreven in plaats van geïmporteerd — maar de tool blijft klein genoeg om in één middag door te lezen.

### Section 5 — "Wat het niet kan"
[h2] Wat het niet kan
[p] Dit is een hulpmiddel bij het screenen, geen systematische review. Abstracts laten methodes weg, overdrijven resultaten en zitten er soms naast; de heuristiek zal weleens een relevant artikel in de afgewezen groep plaatsen. De dekking blijft beperkt tot de vijf bronnen die worden bevraagd, en het eindoordeel is nog altijd zelf het artikel lezen. De taak van de tool is om die stapel kleiner en beter gelabeld te maken, niet om hem te vervangen.
[alt] Volledig CLI-scoperapport van PapersPlease dat kandidaten indeelt in IN SCOPE, ADJACENT en REJECTED met toelichtingen voor domeinspecifieke uitsluitingen.
[caption] Het volledige CLI-scoperapport dat kandidaten scheidt in IN SCOPE, ADJACENT en REJECTED — inclusief domeinspecifieke afwijzingen zoals het wegfilteren van harthypertrofie bij een zoekopdracht naar spierhypertrofie.
[p] Waarom een tool als deze niets naar een dienst schrijft, en wat dat oplevert en kost, lees je in Platte bestanden, geen accounts.

### Section 6 — "Probeer het"
[h2] Probeer het
[p] In de repository staan de installatieregel, het gebruik van de CLI en TUI en de MCP-configuratie.

### Pager titles
[pager] W3Plan
[pager] Hoe de hero wordt geditherd

---

## `writing/school-planner-distribution/index.html`

**Een schoolplanner is een distributieprobleem**

[crumb topic] Desktop · W3Plan
[kind] Essay
[h1] Een schoolplanner is een distributieprobleem
[lede] De kalender is het stuk dat je ziet. Wat W3Plan bruikbaar maakte waren de gegevens van de school, een installer die zichzelf bijwerkt en een grens die leerlingplanningen op het apparaat houdt.
[spec · Published] 27 nov 2026
[spec · Reading] 4 minuten
[spec · Topics] Desktop, distributie
[spec · Project] W3Plan

### Section 1 — "De kalender is het makkelijke deel"
[h2] De kalender is het makkelijke deel
[p] Een planner-app gaat ervan uit dat je al weet wat er moet gebeuren. Op school komt de moeilijkste vraag eerder: welke toetsen komen eraan, bij welke vakken horen ze en hoeveel studie-uren verdient elk vak? De school publiceert een toetsrooster, de studie-uren moeten over vakken worden verdeeld, en die twee staan op verschillende plekken. De meeste leerlingen lossen dat op met een papieren agenda en een screenshot.
[p] W3Plan vertrekt in plaats daarvan vanuit de PTA-export van de school. Toetsen, domeinuren, checklists per toets en cijfercalculators staan allemaal op één kalender, omdat de kalender nu eenmaal de vorm is die een week heeft. De interface is het zichtbare deel. Het is niet het deel waar de meeste zorg in ging zitten.

### Section 2 — "De import is het product"
[h2] De import is het product
[p] De huidige import omvat 643 PTA-onderdelen over 29 vakken. Daarvan hebben er 291 een datum; een apart SE-overzicht voegt nog 133 toetsmomenten toe. Dat is te veel om met de hand in te voeren en klein genoeg om als alleen-lezen dataset mee te leveren. De app laadt die rechtstreeks vanuit een meegebundelde lokale JSON-dataset.
[p] Dat is het verschil tussen een demoweek en een echte week. Zodra de schooltoetsen op de kalender staan, heeft een studieblok iets om over te verdelen. Zonder de import is de planner een mooiere lege bladzijde; mét import kent het eerste scherm de week al.

### Section 3 — "De privacygrens vereenvoudigt de architectuur"
[h2] De privacygrens vereenvoudigt de architectuur
[p] PTA-data wordt door de school gepubliceerd en dus behandeld als openbaar en alleen-lezen. De eigen planning van een leerling is dat niet. Die blijft op het apparaat, en er zijn geen leerlingaccounts. Die ene keuze schrapt de inlogflow, sessieverloop, wachtwoordherstel en elke reden om een kopie van iemands week op een server te bewaren.
[p] Het schrapt ook een functie: er is geen accountsynchronisatie tussen apparaten, dus de planning blijft op het apparaat waarop hij is gemaakt. Dat is een echte prijs, maar wel het soort prijs dat je in één zin kunt uitleggen. Een planner voor een schoolweek heeft geen multi-tenant backend nodig om nuttig te zijn.

### Section 4 — "Distributie is de functie"
[h2] Distributie is de functie
[p] De desktopbuilds updaten zichzelf. Ze worden geleverd als Windows-installer en als DMG of ZIP op macOS; de ZIP is wat de updater gebruikt. Installeren en bijwerken bleken het minst glamoureuze en meest kwetsbare deel van de app: twee platformen, twee reeksen manieren waarop iets mis kan gaan, en geen mogelijkheid om een slechte release op te lossen door iets op een server aan te passen.
[p] Een webversie vermijdt installers, maar neemt de datagrens niet weg: de planning moet nog steeds op het apparaat blijven in plaats van een serversessie te worden. De desktopbuild is de versie die een klaslokaallaptop bereikt en zijn bestanden daar houdt. De prijs is dat distributie zelf het product wordt.

### Section 5 — "Acht leerlingen is een echte test"
[h2] Acht leerlingen is een echte test
[p] W3Plan is gebouwd voor bovenbouwleerlingen van Were Di Drie. De app wordt gebruikt door 8+ examenleerlingen en is geprezen door docenten. Dat is geen massamarkt, maar genoeg om de onderdelen te testen die een voorbeeldweek nooit raakt: een echte PTA-export, een echte toetsweek en een echte leerling die bepaalt of de planning te vertrouwen is.
[p] Het project is teamwerk. Billie, Yannis Raijmakers en ik bouwden samen de eerste basisapp, en Yannis en ik ontwikkelden hem verder voor de school. De taakverdeling deed er minder toe dan de gezamenlijke voorwaarde: het datamodel moest overleven zodra het een echt schoolrooster tegenkwam.

### Section 6 — "Wat er nog ontbreekt"
[h2] Wat er nog ontbreekt
[p] Er is geen mobiele app, geen accountsynchronisatie en de import is gevormd naar de data van één school. Dat zijn dezelfde grenzen als de local-first-keuze, maar dan vanaf de andere kant bekeken. Een andere school toevoegen zou betekenen dat je een andere export in kaart brengt, niet dat je nog een extra weergave aan de kalender toevoegt.
[p] Dat is de les die het waard is om te onthouden: begin bij een tool rond een instelling met de data en de installatie. De kalender is het laatste dat je oppoetst, niet het eerste. W3Plan is op zijn best wanneer de schooldata er al staat en de leerling alleen nog hoeft te beslissen wat er met de week gebeurt.

### Pager titles
[pager] De vergeetcurve is geen schema
[pager] De hero is geditherd, niet vervaagd

---

## `writing/dithering-the-hero/index.html`

**De hero is geditherd, niet vervaagd**

[crumb topic] Rendering
[kind] Essay
[h1] De hero is geditherd, niet vervaagd
[lede] De scène op de homepagina is een gewone Three.js-render die per kanaal wordt gekwantiseerd naar veertien basisniveaus met een randbehoudende 8×8 Bayer-pass aan het bureau, en naar tien niveaus op een grof gedrukt raster op zee. Die ene pass bepaalt het grootste deel van de uitstraling.
[spec · Published] 27 nov 2026
[spec · Reading] 9 minuten
[spec · Topics] GLSL, rendering, Three.js
[spec · Source] GitHub ↗
[alt] De homepagina om middernacht: een geditherde nachthemel met volle maan en sterren, een zwevend bureau boven rimpelend water met een laptop, notitieboek, rooibostheemok, draaiend kristal en een knuffel van Kleine Pierre naast de naam Thijn Köhne in grote witte letters.
[caption] Middernacht op de homepagina. In de lucht en de maanreflectie is de dither het duidelijkst te zien: verlopen die normaal banden zouden tonen breken open in een stabiel 8×8-patroon, terwijl het bureau, de terminaltekens en Kleine Pierre scherp blijven.

### Section 1 — "Waarom überhaupt ditheren"
[h2] Waarom überhaupt ditheren
[p] Een vloeiend kleurverloop is een van de moeilijkste dingen om op een 8-bit scherm weer te geven. Loop langzaam genoeg door een lucht en de afrondingsfouten vormen zichtbare banden. De gebruikelijke oplossing is ruis toevoegen, waarmee je banding inruilt voor korrel.
[p] Dithering maakt die ruil met opzet. Breng het palet terug tot een bewust klein aantal niveaus en kies vervolgens welk niveau elke pixel krijgt op basis van zijn helderheid en een drempelpatroon. Van een afstand middelt het oog het patroon weer tot een tint; van dichtbij is het een textuur. Die textuur is het doel, geen bijwerking.
[p] Aan het bureau gebruikt de hero veertien basisniveaus overdag, oplopend tot twintig om middernacht, en langs contrastrijke randen ongeveer eenendertig. Inzoomen op het notitieboek of de laptop verhoogt het aantal niveaus tot achtentwintig en verkleint de blokken richting één CSS-pixel. Grof genoeg om lucht en water een bewuste rastertextuur te geven, scherp genoeg om hout, terminaltekst en Little Pierre helder leesbaar te houden.

### Section 2 — "Bayer, zonder opzoektabel"
[h2] Bayer, zonder opzoektabel
[p] Geordende dithering gebruikt een vaste matrix van drempelwaarden: een 8×8-raster van getallen dat zich over het scherm herhaalt. De gebruikelijke implementatie slaat 64 getallen op in een array of een textuur. De shader bouwt ditzelfde patroon in plaats daarvan recursief op, vanuit één twee-bij-twee-functie:
[code] left as is
[p] Elke stap halveert de coördinaat, evalueert het kleinere patroon en vouwt het met een kwart van het gewicht terug. Het resultaat is een drempelveld van 64 waarden tussen 0 en 1, opgebouwd uit een paar instructies en zonder geheugen. Door 0.5 af te trekken krijg je de positieve of negatieve verschuiving die de kwantiseerder nodig heeft.
[p] Het patroon is de reden dat het resultaat oogt als drukwerk in plaats van televisieruis. Ruis verschilt per pixel en per frame; Bayer herhaalt zich, waardoor het oog houvast krijgt en het beeld stil blijft staan, zelfs als de camera beweegt.

### Section 3 — "Eén pass, na de tone map"
[h2] Eén pass, na de tone map
[p] De scène wordt normaal gerenderd, getone-mapped en door een `OutputPass` naar weergaveruimte omgezet, en pas daarna aan de dither-pass doorgegeven. Zo worden de niveaus gekwantificeerd in weergaveruimte in plaats van in de lineaire ruimte waarin de scène is belicht.
[p] Eerdere versies klikten de textuurfetch eerst vast op een grof blok, waardoor fijne laptoptekst en dunne randen wazig werden. De huidige pass doet één sample op volledige resolutie en gebruikt hardwarematige schermruimte-afgeleiden (`dFdx`/`dFdy`) om scherpe randen te beschermen zonder extra geheugenbandbreedte:
[code] left as is
[p] Die enkele sample maakt het verschil. Open kleurverlopen in de lucht, de zee en zachte schaduwen hebben bijna nul afgeleide en krijgen dus het volledige 8×8 Bayer-raster. Contrasterende silhouetten en terminaltekens activeren `detailMask`, waardoor de dithersterkte afneemt en het aantal kleurniveaus verbreedt zodat tekst vlijmscherp blijft zonder een vijf-taps filter te betalen. Een lichte vignetcorrectie maakt de hoeken vóór de kwantisatie iets donkerder, zodat ze in schone halftoon overgaan in plaats van af te knippen.
[alt] Detailuitsneden op 2× schaal zonder interpolatie uit de hero: links het 8×8 Bayer-patroon over de avondlucht en de bergen; rechts de terminaltekst op de laptop in het middernachtbeeld en de knuffel van Kleine Pierre scherp gehouden door het afgeleide-randmasker.
[caption] Uitsneden op 2× schaal (nearest-neighbour). Links: open lucht- en bergverlopen in de avondschemering krijgen de volledige 8×8 Bayer-matrix. Rechts: in het middernachtbeeld activeren contrastrijke terminaltekens en silhouetten `detailMask` en blijven scherp.

### Section 4 — "Het raster is 1,55 tot 1,75 CSS-pixels breed"
[h2] Het raster is 1,55 tot 1,75 CSS-pixels breed
[p] De pass gebruikt `gl_FragCoord` niet meer. `uResolution` bevat de canvashoogte en -breedte in CSS-pixels, en de shader deelt die door `uPixelSize` om een heel aantal cellen in de breedte en de hoogte te krijgen: `cells = max(vec2(1.0), floor(uResolution / uPixelSize + 0.5))`. Elk fragment koppelt zijn `vUv` aan dat cellenraster. Omdat de cel in CSS-pixels is gedefinieerd en niet in apparaatpixels, houdt het patroon zijn breedte van telefoon tot 4K-monitor zonder ooit met de pixelratio te schalen.
[p] Aan het bureau staat `uPixelSize` op 1,55 CSS-pixel op brede schermen en op 1,75 op smalle. De composer rendert nog steeds op fysieke resolutie: de renderer begrenst zijn pixelratio per hardwareklasse — 1.0 op telefoons en lichte laptops, 1.25 op geïntegreerde GPU's en 1.5 op desktop-GPU's — en de doelen van de composer krijgen expliciet de maat van die buffer, met `setPixelRatio(1)`. Inzoomen op het notitieboek of de laptop schuift de cel richting één CSS-pixel, verhoogt het aantal niveaus van 14 naar 28 en verlaagt de dithersterkte van 0,8 naar 0,26 zodat de pagina die je leest schoon blijft.

### Section 5 — "Op zee wordt het raster drukwerk"
[h2] Op zee wordt het raster drukwerk
[p] Scrol voorbij het bureau en de hero is geen bureau meer. Een kaart vouwt open, de camera trekt terug naar een kotter die Kleine Pierre tussen vijf haveneilanden vaart — één per project, opgebouwd uit geïnstantieerde dozen, kegels en rotsen in `src/hero/archipelago.js` — en de dither-pass krijgt een andere taak. Zodra het verhaal `storyZoom` 0.4025 passeert, verkleint `_sizeScene()` de tekenbuffer tot één sample per gedrukte pixel: een raster van 2 CSS-pixels op staande schermen en 3 tot 5 pixels op brede schermen, gekozen uit de viewporthoogte met `round(height / 260)` en begrensd tussen 3 en 5.
[p] Op zee krijgt `uPixelSize` datzelfde getal, zodat elke Bayer-cel precies op één gerenderde pixel valt. `uLevels` zakt naar 10 en stijgt naar 16 om middernacht; `uStrength` stijgt naar 0.94; randbehoud wordt uitgeschakeld. Het canvas gebruikt `image-rendering: pixelated` en, wanneer het fill-rate-budget het toelaat, rendert de composer de kleine buffer eerst op tweemaal zo groot formaat zodat de pass schonere kleursamples krijgt dan één texel per cel. Het resultaat is geen gladde scène met een patroon eroverheen: het is een gedrukte kaart, met een 4×4 Bayer-zonsondergang die op een waslijn op het eerste eiland droogt, een harde pixelrand en een ansichtkaart die van het bureau naar de camera krult terwijl de steiger kleiner wordt (`src/hero/print.js`). De rasterwissel gebeurt één keer wanneer het verhaal de drempel passeert, zodat het Bayer-patroon nooit kruipt terwijl de camera reist.
[alt] De homepagina op zee bij daglicht: het eiland van Dither Studio op een ronde kade met een drukkerij met rood dak, waterrad en lijn met posters, Kleine Pierre op de kotter aan de kade, en de geditherde zee als grof gedrukt raster naast de projecttitel en links.
[caption] Op zee bij daglicht (12:00): de camera heeft het bureau verlaten, het pixelraster is verbreed naar 3 CSS-pixels en de zee, het eiland en de boot lezen als een grof gedrukte kaart in plaats van een gladde 3D-scène.

### Section 6 — "Het palet beweegt mee met de scène"
[h2] Het palet beweegt mee met de scène
[p] Dithering is maar de helft van de uitstraling. De andere helft is dat het palet niet vaststaat: de atmosfeer van de scène wordt continu gesampled over een volledige 24-uurscyclus van zeven punten — middernacht, voor de dageraad, dageraad, daglicht, gouden schemering, avondschemering en terug naar middernacht — geïnterpoleerd met een smoothstep.
[p] Dezelfde scalar stuurt de hele pagina aan. Een bijpassend paar lichte en donkere redactionele paletten wordt op de CPU gesampled en naar CSS custom properties geschreven, zodat het papier, de inkt, de accentkleur, het favicon, de geditherde bergfooter en Little Pierre allemaal meebewegen met de lucht. Eén getal, één licht.
[p] Dat is ook waarom je aan de knop kunt draaien in plaats van een thema om te schakelen. Er is geen aparte donkere modus om aan te zetten: er is een tijdstip op de dag, en alles bemonstert dat tijdstip.
[alt] De homepagina bij zonsopkomst: een geditherde rozerode lucht boven bergsilhouetten, bessenrood UI-accent, porseleinen espressokopje en Kleine Pierre op het zwevende bureau.
[caption] Ochtendgloren (06:36): lage rozerode lucht, bessenaccent in de typografie en ochtendespresso.
[alt] De homepagina bij daglicht: een saliegroene geditherde lucht boven zonverlicht water, diep smaragdgroen accent, donkere laptopterminal en blauwe Kleine Pierre.
[caption] Daglicht (12:00): saliegroene lucht en zonlicht op het water naast diep smaragdgroene typetokens.
[alt] De homepagina bij gouden schemering: een abrikooskleurige geditherde hemel, warme papiertinten, terracotta UI-accent en de avondmok rooibosthee die op het bureau verschijnt.
[caption] Gouden schemering (18:14): lage warme zon, amberkleurige papiertokens en het kopje dat wisselt van espresso naar rooibosthee.
[alt] De homepagina in de avondschemering: een donker pruimkleurige hemel boven bergsilhouetten, lichte tekst op donkere UI, verlichte laptopterminal, dampende mok en gloeiend draaiend kristal.
[caption] Avondschemering (20:10): de pagina schakelt over naar lichte tekst op een donker palet, het laptopscherm licht het bureau op en het draaiende kristal begint te gloeien.

### Section 7 — "Wat het kost"
[h2] Wat het kost
[p] De nieuwe scène voegt meer toe dan eilanden: de zon werpt echte schaduwen vanuit een schaduwmap van 1024 pixels (512 op de lichte klasse), en de lucht, het water en de vijf havens gebruiken allemaal hetzelfde dag-nachtpalet als het bureau. De nabewerkingspass is goedkoop; de scène niet. Een volledige Three.js-scène met een eigen rimpelvlak, deeltjes, schaduwen en een composer is veel werk voor een achtergrond. Daarom wordt de module pas geladen wanneer de browser rust heeft in plaats van in de eerste payload, pauzeert de renderer zodra de hero uit beeld scrolt of het tabblad verborgen is, en krijgen bezoekers met Save-Data een statische achtergrond. Met `prefers-reduced-motion` stopt de klok: geen drift, geen intrede, geen rimpelingen, maar de dither blijft.
[p] Om telefoons en oudere pc's soepel te houden deelt `detectRenderQuality()` hardware vooraf in — met minder watersegmenten, minder deeltjes, lagere pixelratio en een lagere frame-cadans op bescheiden GPU's, en software-renderers op 12 fps — terwijl een runtime-bewaker de resolutie automatisch terugschakelt als frames te traag worden. Invoer krijgt op een begrensd apparaat altijd het volgende frame; alleen omgevingsbeweging wacht op het rusttempo. De 2D Bayer-cameo's en de bergfooter tekenen alleen wanneer ze in beeld scrollen en verbruiken in rust geen CPU.

### Section 8 — "Lees de code"
[h2] Lees de code
[p] De pass staat in `src/hero/dither.js`, de kwaliteitsklassen in `src/hero/renderer.js`, het palet in `src/hero/atmosphere.js` en de volgorde van de passes plus de rasterschaling in `src/hero/HeroScene.js`. De vijf eilanden en de route staan in `src/hero/archipelago.js`, het kaartscrollen in `src/hero/voyage.js` en de reizende ansichtkaart in `src/hero/print.js`. De broncode van de site staat op GitHub.

### Pager titles
[pager] Een schoolplanner is een distributieprobleem
[pager] Platte bestanden, geen accounts

---

## `writing/plain-files/index.html`

**Platte bestanden, geen accounts**

[crumb topic] Local-first
[kind] Essay
[h1] Platte bestanden, geen accounts
[lede] Vijf projecten, één regel: de data hoort in een map die de gebruiker kan inzien, verplaatsen en back-uppen zonder een server om toestemming te vragen.
[spec · Published] 27 nov 2026
[spec · Reading] 7 minuten
[spec · Topics] Local-first, bestandsformaten
[spec · Projects] Vijf

### Section 1 — "De standaard is de computer van iemand anders"
[h2] De standaard is de computer van iemand anders
[p] De meeste software gaat tegenwoordig uit van een account. Notities, afbeeldingen, planningen en onderzoek leven in een dienst, in een formaat dat die dienst bepaalt, bereikbaar zolang de dienst bereikbaar is. Dat is een goede deal voor synchronisatie en een slechte voor al het andere: de tool kan verdwijnen, het formaat kan veranderen, de prijs kan stijgen en de data gaat niet open zonder de app die haar schreef.
[p] De vijf projecten op deze site wijzen de andere kant op. Niet omdat de cloud slecht is, maar omdat de lokale versie voor precies deze tools eenvoudiger, sneller en makkelijker te vertrouwen is. Het bestand is de interface.

### Section 2 — "Hoe dat er in de praktijk uitziet"
[h2] Hoe dat er in de praktijk uitziet
[li] Hilt bewaart notities, kaarten en planningen in een lokaal SQLite-bestand; cloudsynchronisatie is een optionele laag erbovenop, niet de plek waar de data woont.
[li] De webversie van Dither Studio opent vanuit zijn eigen map, zonder build-stap en zonder runtime-afhankelijkheden. Een afgewerkt beeld exporteert als PNG, tekst, WebM of een JSON-recept; dat recept is de hele opstelling, leesbaar in elke editor.
[li] Cortex leest een kluis met Markdown op de plek waar die al staat. Er is geen import, geen database en geen kopie. Als de app wordt verwijderd, blijven de notities onaangeraakt.
[li] W3Plan houdt de planning van een leerling op het apparaat. De PTA-data van de school wordt meegeleverd als alleen-lezen JSON-dataset, los van het eigen rooster van de leerling.
[li] PapersPlease schrijft überhaupt niets naar een dienst. Het bevraagt openbare API's, linkt naar open-access-artikelen en laat het lezen aan jou.

### Section 3 — "Wat het oplevert"
[h2] Wat het oplevert
[p] Het gaat open. Geen sessiecontrole, geen laadscherm, geen "neem contact op met je beheerder". Een map met statische bestanden is de snelste soort app die er bestaat.
[p] Het werkt offline. In de trein, in een kelder, op een schoolnetwerk dat alles blokkeert. De tool merkt er niets van, omdat niets essentieels op afstand staat.
[p] De bestanden overleven de app. Markdown, PNG, WebM en JSON blijven leesbaar zonder deze codebase. Dat is het echte exitplan: geen data-exportfunctie, maar data die nooit geëxporteerd hoefde te worden.
[p] Back-ups zijn saai. Een map kun je kopiëren, zippen, in git zetten of op een USB-stick slepen. Er is geen herstelflow om te testen en geen accountherstel om kwijt te raken.
[p] Er is geen rechtenmodel. Geen deelinstellingen, geen rollen, geen link die per ongeluk openbaar staat. Toegang is simpelweg wat het bestandssysteem zegt dat het is.

### Section 4 — "Wat het kost"
[h2] Wat het kost
[p] Geen synchronisatie. Twee machines betekent twee kopieën, en die samenvoegen is het probleem van de gebruiker. Dit is de grootste prijs en degene die sommige producten volledig uitsluit.
[p] Niet samenwerken. Twee mensen die tegelijk hetzelfde bestand bewerken is een lastig probleem, en "zet het in een gedeelde map" is geen oplossing. Een tool die realtime samenwerking nodig heeft, heeft een server nodig; doen alsof dat niet zo is verschuift alleen het conflict.
[p] Je bent zelf eigenaar van je back-ups. Local-first betekent dat het ook lokaal misgaat. Een verwijderde map is weg, tenzij iemand zelf een kopie maakte.
[p] Distributie komt op jouw bord. Installers, updates en code signing zijn de ondankbare belasting op desktopsoftware. W3Plan levert automatisch bijwerkende builds voor Windows en macOS, en dat mechanisme vroeg meer zorg dan sommige functies.
[p] Lokale rekenkracht heeft een plafond. Alles wat een groot model of veel CPU vraagt is lastiger zonder server, en soms simpelweg niet de moeite waard om lokaal te doen.

### Section 5 — "Waar de cloud zijn plek verdient"
[h2] Waar de cloud zijn plek verdient
[p] W3Plan is een helder voorbeeld van die grens. Het PTA-rooster van de school is gepubliceerde data die elke leerling nodig heeft en die geen enkele leerling mag aanpassen. Door het mee te leveren als alleen-lezen JSON-dataset — gescheiden van de eigen planning van de leerling en bijgewerkt zodra de school een nieuwe export publiceert — blijft de scheiding scherp omdat de data een eigenaar en een richting heeft: gepubliceerd door de school, gelezen door de app, nooit teruggeschreven.
[p] Dat is een bruikbare vuistregel. Data die iemand zelf maakt blijft lokaal. Data die een instelling publiceert kan worden opgehaald. Data die twee mensen tegelijk moeten bewerken heeft een echt synchronisatiemodel nodig, en het product moet dat eerlijk zeggen in plaats van te doen alsof een map dat is.

### Section 6 — "De test"
[h2] De test
[p] Eén simpele vraag beslist de meeste van deze gevallen: als de dienst morgen verdween, wat heeft de gebruiker dan nog? Als het antwoord "een map met bestanden die overal in opengaan" is, klopt het ontwerp waarschijnlijk. Als het antwoord "een inlogscherm" is, is het de moeite waard om je af te vragen wat dat account nu eigenlijk oplevert.
[p] De projecten zijn gelinkt vanuit de sectie werk; elk project heeft een uitgebreider verhaal, inclusief de plekken waar local-first de moeilijkere keuze was.

### Pager titles
[pager] De hero is geditherd, niet vervaagd
[pager] Kleine Pierre, een mascotte die stil blijft

---

## `writing/little-pierre/index.html`

**Kleine Pierre, een mascotte die stil blijft**

[crumb topic] Ontwerp
[kind] Essay
[h1] Kleine Pierre, een mascotte die stil blijft
[lede] Een blauwe capsule met twee witte pillen als ogen en twee korte voetjes. Waarom Kleine Pierre de regels van klassieke karakterreductie volgt, hoe zijn kleur meebeweegt met het uur en waarom hij welkom is op dit portfolio maar verboden in Hilt.
[spec · Published] 16 dec 2026
[spec · Reading] 8 minuten
[spec · Topics] Mascotte-ontwerp, karakter, dithering
[spec · Source] GitHub ↗
[alt] Vier Bayer-geditherde weergaven van Kleine Pierre verspreid over het etmaalpalet: bes bij dageraad, smaragd met zonnebril bij daglicht, amber lezend bij gouden schemering en maanverlicht kobalt slapend om middernacht.
[caption] Eén figuurtje verdeeld over vier uren van dezelfde dag. De kobaltblauwe bronrender wordt aan de clientzijde afgebeeld op een vijfkleurig 8×8 Bayer-verloop uit de actieve paginatokens.

### Section 1 — "Waarom hier een mascotte, en niet in Hilt"
[h2] Waarom hier een mascotte, en niet in Hilt
[p] De meeste softwaremascottes gaan om dezelfde reden onderuit: ze weten niet wanneer ze van het scherm moeten verdwijnen. Clippy ging boven op een onafgemaakte brief zitten en stelde voor om hem opnieuw op te maken. Duolingo's Duo maakt van een gemiste dag schuldgevoel over een reeks. Beide fouten delen hetzelfde uitgangspunt — het personage praat tegen je en onderbreekt je werk.
[p] Kleine Pierre doet niets van dat alles. Hij heeft geen tekstballonnen, geen overlays, geen meldingsbadges en geen reekstellers. Op de startpagina zit hij als klein pluchen figuurtje rechts op het bureau; op subpagina's staat hij in de marge naast koppen of gluurt hij boven de footer uit. Als je op hem klikt wiebelt hij even, en er gaat niets stuk als je hem volledig negeert.
[p] Die grens verklaart ook waar hij ontbreekt. Zoals in de Hilt-casestudy staat, zijn mascottes in Hilt bewust verbannen naast XP, klassementen en reeksen. Een studietool is een instrument: kleur en schermruimte horen daar strikt bij herhaalscores, planningen en bronmateriaal. Een persoonlijk portfolio is eerder een werkbank dan een instrumentenpaneel, en alleen daar verdient een bureaugenoot zijn plek.

### Section 2 — "Eerst reduceren: vormentaal, silhouet en Kindchenschema"
[h2] Eerst reduceren: vormentaal, silhouet en Kindchenschema
[p] Karakterontwerp begint bij primitieve geometrie voordat er enig oppervlaktedetail bij komt. Driehoeken geven snelheid, spanning of waarschuwing aan; vierkanten ogen stug en architectonisch; cirkels en afgeronde capsules voelen benaderbaar en kalm. Kleine Pierre is één verticale capsule met twee korte pilvoetjes — nergens op de buitenomtrek zit een scherpe hoek.
[p] Die mate van vereenvoudiging volgt Scott McClouds regel van versterking door vereenvoudiging uit Understanding Comics. Anatomisch detail weghalen maakt een figuur niet leger; het verschuift hem van één specifiek gezicht naar een universeel icoon waar je als kijker zelf betekenis in legt, terwijl het bureau en de terminal eromheen juist concreet blijven — wat McCloud het maskereffect noemt. Dick Bruna besteedde ruim tien jaar aan het terugbrengen van Nijntje tot twee stippen en een kruisje om dezelfde reden: als niets overbodigs overblijft, draagt elke resterende lijn het hele karakter.
[p] De verhoudingen volgen ook Konrad Lorenz' Kindchenschema uit 1943: een kop-dominant lichaam zonder aparte nek in een 1:1-verhouding, een hoge ronde schedel, grote ogen net onder het midden, een klein mondje ertussen en korte ronde voetjes. Trek je die verhoudingen te ver richting realisme door, dan beland je in de uncanny valley; houd je ze strikt geometrisch, dan blijft het figuurtje warm zonder te doen alsof hij leeft.
[p] De praktijkproef draait om silhouet en schaal. Op `72` pixels breed bij de cameo in Over (`4.5rem`), in het `104×104`-icoon op het colofon of uitvergroot naar het volledige 404-scherm moet de omtrek meteen leesbaar zijn als één gesloten vorm met twee verticale pillen erin.

### Section 3 — "Geen armen, zwevende rekwisieten"
[h2] Geen armen, zwevende rekwisieten
[p] Kleine Pierre heeft geen armen. Op een klein geordend ditherraster — vaak `46` tot `68` cellen breed — breken uitstekende ledematen het silhouet, raken ze verstrikt in naastgelegen tekst en botsen ze met voorwerpen zodra een houding verandert. Armen weglaten houdt de romp uit elke hoek zuiver.
[p] Om de `19` houdingen in `POSE_SRC` van elkaar te onderscheiden staan voorwerpen op drie vaste plekken in plaats van in handen: op de grond voor zijn voeten (`reading`, `study`, `laptop`), boven op zijn bolle hoofd (de ontdekkershelm in `cortex`, de politiepet in `papersplease`, de schilderspet in `dither-studio`) of vrij zwevend ernaast (de letters `Z` in `sleeping`, het sterrenbeeld in `stars`, de CMYK-verfroller in `dither-studio`).
[p] Zelfs de groepsvariant `w3plan` houdt vast aan die regel. In plaats van aparte kleding of armen voor een team van drie te tekenen, bestaat het trio uit drie capsules die alleen verschillen in subtiele hoogte, een bril, een laptop op de grond en een camerariem.
[caption] Live 8×8 Bayer-cameo's gerenderd door `src/ui/ditherMascots.js`: het basissilhouet naast vijf projectvarianten met hoofddeksels, voorwerpen op de grond en losse rekwisieten ernaast.

### Section 4 — "Vijf uitdrukkingen en de test voor het ergste geval"
[h2] Vijf uitdrukkingen en de test voor het ergste geval
[p] Een mascotte die op een landingspagina vriendelijk oogt, valt op een foutpagina vaak door de mand. Blije glimlachen naast een kapotte URL voelen al snel zelfgenoegzaam, dus werd Kleine Pierre eerst getest op het lastigste scherm: de `404`-pagina.
[p] Omdat het gezicht alleen uit twee pillen en een boogje bestaat, dekken vijf uitdrukkingen de hele site zonder het lichaam opnieuw te tekenen. Door pilhoogte, kromming of hoek te variëren ontstaan `hello` (open pillen), `happy` (opwaartse boogjes), `confused` (één dichtgeknepen oog onder een frons naast een groter open oog), `cool` (donkere zonnebril) en `sleeping` (neerwaartse boogjes en zwevende Z's).
[p] Op `404.html` zet `src/notfound.js` de `confused`-sprite links op het toneel (grofweg op `27%` op desktop, `28%` in staand formaat), schuin omhoog kijkend naar een Bayer-geditherde `404` pal binnen zijn blikveld. Hij bekijkt de ontbrekende route samen met de bezoeker in plaats van een foutmelding toe te juichen.
[caption] De vijf basisuitdrukkingen live gerenderd. Sleep de tijdschuif om de hele rij in real time van palet te zien wisselen.

### Section 5 — "Eén kobaltkanaal, vijf redactionele tinten"
[h2] Eén kobaltkanaal, vijf redactionele tinten
[p] Een vaste felle merkkleur blauw botst zodra het licht van de site verschuift van smaragdgroen daglicht naar roze dageraad, amberkleurige schemering of maanverlicht middernacht. Om Kleine Pierre samenhangend te houden met papier en inkt om hem heen, wordt zijn kobaltblauwe bronkleur behandeld als maskerkanaal in plaats van definitief pigment.
[p] Zodra `extractCameoSprite()` in `src/ui/ditherMascots.js` een pose-PNG laadt, verwijdert de functie eerst de achtergrond — rechtstreeks via echte transparantie op vooraf uitgesneden PNG's of met een rand-floodfill gevolgd door een dubbele randontdoening tegen lichte randjes, zodat de donkere modus nooit witte halo's of grijze vloerschaduwen toont. Elke overgebleven pixel krijgt één van drie klassen:
[li] Klasse 1 (lichaam). Kobaltblauwe lichaamspixels worden omgezet naar helderheid en gekwantiseerd door een 8×8 Bayer-matrix over een vijfkleurig redactioneel verloop dat `readMascotTodPalette()` in `src/ui/mascotPalette.js` opbouwt uit de actieve CSS-tokens `--portrait-lo`, `--accent` en `--portrait-hi`.
[li] Klasse 2 (ogen en Z's). De witte pilogen en zwevende slaap-Z's renderen via `eyeWhite` en `eyeShadow`, zodat de ogen helder blijven hoe donker het lichaam ook wordt.
[li] Klasse 3 (rekwisieten). Voorwerpen beschermd door `isProtectedPropZone()` en `isNonBodyProp()` — flitskaarten en potlood, de `dither-studio` CMYK-roller, de schatkaart van `cortex`, de pet van `papersplease` — renderen in kleurechte 4-niveau RGB Bayer-halftoon, 's nachts gedimd naar `0.88`.
[code] left as is
[p] Dezelfde klok stuurt ook houdingen aan waar dat past. In de Over-sectie op de startpagina zet `data-dither-mascot-day="cool"` overdag een zonnebril op zijn neus, terwijl `data-dither-mascot-night="sleeping"` hem 's nachts oprolt om te slapen.

### Section 6 — "Van 2D-cameo naar 3D-knuffel op het bureau"
[h2] Van 2D-cameo naar 3D-knuffel op het bureau
[p] Op het bureau in de hero verhuist Kleine Pierre van een 2D-sprite naar Three.js-geometrie via `createMascotPlush()` in `src/hero/workstation.js`. Een profiel van elf punten gedraaid met `LatheGeometry` (`28` radiale segmenten, `0.285` eenheden hoog en `-0.06` radialen achterover gekanteld) geeft hem exact hetzelfde silhouet als de 2D-tekeningen, samen met twee `CapsuleGeometry`-voetjes op het eiken blad.
[p] Zijn oppervlak gebruikt een matte `MeshPhongMaterial` (`shininess: 18`) waarvan lichaams-, glans- en mondkleur continu meebewegen langs een negen-staps `MASCOT_TOD_STOPS`-verloop op de dagklok, zodat de 3D-knuffel en de 2D Bayer-cameo's verderop op de pagina altijd hetzelfde licht vangen.
[p] Vijf verwisselbare 3D-gezichtsgroepen — `faceSmile`, `faceHappy`, `faceConfused`, `faceSleepy` en `faceCool` — sluiten strak aan op de voorkant van de capsule. Klikken op het figuurtje, of `pierre` typen in de laptopterminal, geeft een gedempte indruk-en-uitrek-wiebel en kiest willekeurig een andere uitdrukking.
[alt] Close-up van de 3D-knuffel van Kleine Pierre op het hero-bureau naast de laptop en het kopje, gerenderd door de 8×8 Bayer dither-pass van de scène.
[caption] Kleine Pierre op het hero-bureau in `src/hero/workstation.js`: een elf-punts `LatheGeometry`-capsule met mat pluchen materiaal.
[alt] Het 404-scherm uit src/notfound.js met een verwarde Kleine Pierre links die schuin omhoog naar een Bayer-geditherde 404 kijkt.
[caption] Het `404`-scherm in `src/notfound.js`: testen op het ergste geval zet de verwarde sprite naast de ontbrekende route in plaats van er vrolijk naar te zwaaien.

### Section 7 — "Vijf regels die blijven hangen"
[h2] Vijf regels die blijven hangen
[li] Blijf uit de weg van het werk. Een metgezel hoort in de marge of op het bureau, nooit boven op een document, een leerset of een knop waarop iemand wil klikken.
[li] Reduceer tot alleen het silhouet overblijft. Als een personage op 46 pixels breed in monochroom raster leesbaar blijft, waren extra lijnen ruis.
[li] Laat ledematen weg die in de knoop raken. Zwevende rekwisieten en hoofddeksels maken negentien contexten helder zonder kleine sprites vol te proppen.
[li] Ontwerp eerst het foutscherm. Test elke mascotte op een 404 of lege status voordat hij op een landingspagina komt.
[li] Deel het palet van de pagina. Behandel karakterkleur als een kanaal dat het licht van de site volgt in plaats van ertegenin te gaan.
[p] De 2D-pijplijn staat in `src/ui/ditherMascots.js` en `src/ui/mascotPalette.js`, de 3D-knuffel in `src/hero/workstation.js` en het 404-toneel in `src/notfound.js`. De dither-shader zelf wordt besproken in De hero is geditherd, niet vervaagd, en de bouwnotities van de site staan in het colofon.

### Pager titles
[pager] Platte bestanden, geen accounts
[pager] De stippen waren er eerder