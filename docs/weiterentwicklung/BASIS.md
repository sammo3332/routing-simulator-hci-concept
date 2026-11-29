# Ausgangsstand und gemeinsame Basis der Weiterentwicklung

Stand: 25. November 2026 · Zweig `claude/basis-fehlerbehebungen`

Dieses Dokument beschreibt, worauf alle Änderungspakete aufbauen. Es gehört
nicht zum Stand der Bachelorarbeit; die Evaluationsergebnisse der Arbeit
bleiben dem damals untersuchten Stand zugeordnet.

## 1. Gesicherte Stände

Drei Zweige zeigen unverändert auf die Stände, von denen die Weiterentwicklung
ausgeht. Tags ließen sich nicht hochladen (HTTP 403), deshalb dienen Zweige als
Sicherung.

- `claude/referenz-bachelorarbeit-ed3b68c` zeigt auf
  `ed3b68c36485f9a14062958832bc3fd9693e3975`, den technischen Referenzstand der
  Arbeit laut `README.md` und Studienprotokoll.
- `claude/referenz-vor-weiterentwicklung-99c2962` zeigt auf
  `99c2962962cc706f88a38af34254a180003d55ab`, den letzten Stand vor der
  Weiterentwicklung laut `docs/DRAGGABLE_NODES.md`.
- `claude/ausgangsstand-main-ba4c99a` zeigt auf
  `ba4c99ae7fc0209bfe7eb12aa0cca3956cab8790`, den Stand von `main` zu Beginn
  dieser Arbeit.

Welcher der beiden Referenz-Commits dem abgegebenen Stand entspricht, geht aus
dem Repository nicht eindeutig hervor. `main` und das Deployment wurden nicht
verändert.

## 2. Was der Ausgangsstand `ba4c99a` bereits enthält

Der Ausgangsstand kann TopoHub-JSON, SNDlib-XML und GraphML importieren (FA-01),
Zielknoten, Routingverfahren und Routingmetrik wählen (FA-02, FA-04, FA-05),
kürzeste Pfade und Bonsai-Greedy mit Arboreszenzen berechnen (FA-06 bis FA-09),
Kanten ausfallen lassen und wiederherstellen (FA-03, FA-11) und kritische
Ausfälle suchen (FA-12). Dazu kommen Zoom, Verschieben der Ansicht, Einpassen,
Knotenkürzel, Namensanzeige, Routenhervorhebung einschließlich „Keine Route
hervorheben“, ein einklappbarer Ergebnisbereich, die Routingzusammenfassung und
das Ereignisprotokoll.

Zwei Dinge entstanden erst nach der Bachelorarbeit: das Verschieben einzelner
Knoten mit „Knotenpositionen zurücksetzen“ (Commit `ba4c99a`, die
Browserprüfung dazu war dort noch offen) und die Szenarioserialisierung nur im
Domänenkern (FA-14: JSON-Schema, Export- und Importfunktionen, aber keine API
und keine Bedienelemente).

Nicht enthalten sind besser sichtbare graue Kanten, das Speichern und Laden von
Szenarien über die Oberfläche und das Windows-Programm.

## 3. Herkunft der Basiskorrekturen

Der Sitzungszweig `claude/gallant-fermat-h4hdmg` enthält aus der ersten Sitzung
zwei Commits (`c09e312`, `4f8f4d1`), die dort unverändert bleiben. Ihr Inhalt
wurde für die Paketzweige neu aufgeteilt, damit die Pakete einzeln wählbar
sind: Die drei Korrekturen unten, das Browser-Prüfskript und die
50-Knoten-Testtopologie liegen in der Basis, die deckend gezeichneten grauen
Kanten in Paket 1 und das Protokoll der Browserprüfung zum Knotenverschieben in
Paket 2.

## 4. Gemeinsame Korrekturen

Drei Korrekturen betreffen Abläufe, die mehrere Pakete benutzen. Layout und
Farben bleiben dabei unverändert.

### F-01 Dieselbe Datei erneut importieren

Wurde dieselbe Datei ein zweites Mal gewählt, löste die Oberfläche keinen Import
aus (im Test 0 Anfragen an das Backend). Das Dateifeld behielt seinen Wert, und
dann meldet der Browser keine Änderung. `src/components/FileUploader.jsx` leert
das Feld jetzt nach jeder Auswahl. Prüfung B-1: vorher 0 Anfragen, nachher 1.

### F-02 Mausrad über dem Graphen

Beim Zoomen mit dem Mausrad scrollte zusätzlich die Seite (im Test um 16
Pixel), und der Browser meldete jedes Mal „Unable to preventDefault inside
passive event listener invocation“. React registriert `onWheel` passiv;
`src/hooks/useGraphViewport.js` registriert den Listener jetzt direkt und nicht
passiv. Das Zoomverhalten ist gleich. Prüfung B-2 und B-3: vorher `scrollY` 16
und ein Konsolenfehler, nachher `scrollY` 0 und kein Konsolenfehler.

### F-03 Text „Interpretation des aktuellen Zustands“

Der Text enthielt „Kantenausfalle“ statt „Kantenausfälle“ und die Zeichenfolge
„. ;“ (bei 0 Ausfällen etwa „… 0 physisch unerreichbare Knoten. ; 0
Routingfehler …“). Geändert sind nur Schreibweise und Satzzeichen; Inhalt,
Reihenfolge und Begriffe bleiben, die Aufnahmen unten zeigen den Text bei 0
Ausfällen vorher und nachher. Die Textbildung liegt in
`src/utils/interpretation.js`. Geprüft wird das durch B-4 im Browser und vier
Tests in `tests/frontend/interpretation.test.js`.

| Vorher | Nachher |
|---|---|
| ![Vorher](screenshots/basis/interpretation_vorher.png) | ![Nachher](screenshots/basis/interpretation_nachher.png) |

## 5. Browserprüfung

`tests/browser/run-checks.cjs` führt alle Prüfgruppen unter
`tests/browser/checks/` aus; jedes Paket bringt seine eigene Gruppe mit. Zum
Starten laufen in zwei Terminals `npm run dev:api` und `npm run dev`, danach
`node tests/browser/run-checks.cjs`. Das Skript ist nicht Teil der CI und
braucht eine lokale Playwright-Installation mit Chromium. Mit `CHECKS=10,20`
lassen sich einzelne Gruppen wählen, ein zweites Argument nennt einen Ordner für
Screenshots.

Prüfumgebung dieser Arbeit: Chromium 158 (headless) über Playwright,
1440 × 900 CSS-Pixel, Linux-Container. Nicht geprüft: andere Browser, Touch,
Bildschirmleser, Nutzung durch Personen. `tests/fixtures/synthetic_50_nodes.json`
ist eine künstlich erzeugte Topologie mit 50 Knoten und 65 Kanten, keine reale
Netztopologie.

## 6. Ergebnis auf diesem Zweig

Die Browserprüfung der Basis bestand mit 5 von 5, `npm run test:frontend` mit
27 Tests und `python -m pytest -q` mit 52 Tests; `npm run lint` und
`npm run build` liefen ohne Fehler. Das belegt, dass die beschriebenen Fehler
im Test nicht mehr auftreten. Eine verbesserte Gebrauchstauglichkeit ist damit
nicht belegt.
