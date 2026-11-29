# Paket 2: Knotenverschieben

Stand: 25. November 2026 · Zweig `claude/paket-2-knotenverschieben`
Baut auf `claude/basis-fehlerbehebungen` auf, keine Abhängigkeit von anderen
Paketen.

Das Verschieben einzelner Knoten ist bereits im Ausgangsstand `ba4c99a`
enthalten, seine Browserprüfung war dort offen. Dieses Paket holt die Prüfung
nach und behebt die dabei gefundenen Fehler. Die Bedienung selbst steht in
[DRAGGABLE_NODES.md](../DRAGGABLE_NODES.md).

## Gefundene Probleme

Erstens ließ sich ein Knoten aus der Graphfläche herausziehen, etwa hinter die
Seitenleiste, und war danach nicht mehr sichtbar (Prüfung N-9c: Knotenmitte bei
x = 100, die Graphfläche beginnt bei x = 306). Zweitens erschien der
Namens-Tooltip eines verschobenen Knotens weit entfernt, wenn der Knoten
außerhalb des ursprünglichen Zeichenbereichs lag (N-11a: 212 Einheiten
seitlicher Versatz). Drittens endeten die Pfeilspitzen der Arboreszenz in der
Knotenmitte und wurden vom Knotenkreis verdeckt, die Richtung war nicht
ablesbar (N-7b: Abstand der Pfeilspitze zur Knotenmitte 0). Das war schon vor
dem Knotenverschieben so.

Keine Fehler zeigten sich bei Beschriftungen, verbundenen Kanten,
Ausfallmarkierungen, Zoom, Verschieben der Gesamtansicht, Einstellungswechseln,
Zurücksetzen und erneutem Import.

## Umsetzung

Der erste Commit (`ee8f3ba`) hält Knoten und Tooltip im sichtbaren Bereich. Beim
Ziehen wird die Knotenmitte auf die sichtbare Graphfläche begrenzt
(`clampPointToRect` in `src/hooks/useGraphViewport.js`), unabhängig davon, wo
der Knoten gegriffen wurde; der Knoten bleibt am Rand stehen, das Verschieben
der Gesamtansicht ist nicht betroffen. Der Tooltip richtet sich nach dem
sichtbaren Ausschnitt statt nach dem festen Bereich 0 bis 800
(`placeNodeTooltip`, `visibleGraphBounds`).

Der zweite Commit (`a4f3f07`) steht getrennt, weil er sichtbar ist: Die
Pfeillinie der Arboreszenz endet 19 Einheiten vor der Mitte des Zielknotens
(Radius 16), sodass die Spitze am Knotenrand zu sehen ist (`shortenSegmentEnd`).
Farbe, Strichstärke und Bedeutung bleiben gleich.

Positionsänderungen bleiben reiner Darstellungszustand im Frontend. Topologie,
importierte Koordinaten und Routingergebnisse werden nicht verändert.

## Vorher und nachher

Die Aufnahmen zeigen den Stand des Pakets. Die Bonsai-Aufnahmen wurden später
mit der korrigierten Schreibweise der Legende („Arboreszenz“) neu erzeugt; nur
der Beschriftungstext unterscheidet sich.

Arboreszenzpfeile (`topohub_mini.json`, Bonsai, zweiter Baum, ein Knoten
verschoben):

| Vorher | Nachher |
|---|---|
| ![Vorher](screenshots/paket-2/bonsai_zweiter_baum_vorher.png) | ![Nachher](screenshots/paket-2/bonsai_zweiter_baum_nachher.png) |

Tooltip an einem weit nach links unten verschobenen Knoten (50 Knoten,
herausgezoomt):

| Vorher | Nachher |
|---|---|
| ![Vorher](screenshots/paket-2/tooltip_weit_verschoben_vorher.png) | ![Nachher](screenshots/paket-2/tooltip_weit_verschoben_nachher.png) |

Die Ausfallmarkierung zwischen zwei verschobenen Knoten war schon vorher
korrekt, eine Aufnahme liegt in `screenshots/paket-2/ausfall_verschoben_nachher.png`.

## Prüfung

Die Browserprüfung `tests/browser/checks/30-knoten.cjs` lief mit demselben
Skript vor und nach den Änderungen: vorher 29 von 33, nachher 33 von 33. Vier
Prüfungen schlugen vorher fehl: N-7b (die Pfeilspitze endet sichtbar am Rand des
Zielknotens), N-9c (der Knoten bleibt in der sichtbaren Graphfläche), N-9e (am
Rand gegriffen und bei 600 % Zoom bleibt die Knotenmitte in der Graphfläche)
und N-11a (der Tooltip erscheint am weit verschobenen Knoten). Die übrigen 29
bestehen vorher wie nachher. Sie decken ab: Ziehen bewegt nur den gezogenen
Knoten, Kanten und Beschriftung folgen, das Verschieben löst keine
API-Anfrage aus und ändert keine Kennzahl, Kantenausfälle erhalten die manuelle
Position, Ziel, Metrik, Verfahren und die angezeigte Arboreszenz erhalten die
Anordnung, „Einpassen“ behält sie, „Zurücksetzen“ stellt Positionen und
Ausfälle wieder her, ein anderer oder erneuter Import übernimmt keine
Anordnung, und die Konsole bleibt fehlerfrei. „Vorher“ ist der Basiszweig;
N-10c (dieselbe Datei direkt erneut importiert) setzt die Korrektur F-01 der
Basis voraus, im Ausgangsstand `ba4c99a` löste der direkte erneute Import
nichts aus.

Automatische Tests: `tests/frontend/graphLayoutStability.test.js` (8 Tests)
zusätzlich zu den bestehenden 8 Geometrietests, die weiterhin prüfen, dass
`applyNodePositions` Topologiedaten und Routingmerkmale nicht verändert.

## Grenzen

Geprüft wurde ein automatisierter Mausablauf in Chromium; Touch, andere Browser
und Nutzung durch Personen sind nicht geprüft. Knoten lassen sich weiterhin
nicht per Tastatur verschieben. Die Anordnung geht beim Neuladen der Seite
verloren; Paket 3 enthält einen getrennten, optionalen Commit, der sie in einem
Szenario mitspeichert. Der Tooltip skaliert wie bisher mit der Zoomstufe. Bei
sehr kurzen Kanten (unter 38 Einheiten, also bei fast überlappenden Knoten)
endet der Pfeil in der Kantenmitte und die Spitze bleibt verdeckt; in der
dichten Testtopologie betrifft das 14 von 49 Pfeilen. Ein Knoten kann am Rand
der Graphfläche unter der Werkzeugleiste liegen und bleibt dort greifbar,
sobald die Ansicht verschoben oder eingepasst wird.
