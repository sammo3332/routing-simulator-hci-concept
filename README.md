# Failover Routing Visualizer

Browserbasierter Prototyp zur interaktiven Untersuchung von
Failover-Routingzuständen. Die Anwendung entstand im Rahmen einer
Bachelorarbeit an der TU Dortmund und stellt eine deterministische
Kürzeste-Pfad-Strategie einem vorbereiteten lokalen Failover nach dem
Bonsai-Prinzip gegenüber.

![Failover Routing Visualizer mit einer größeren Topologie](docs/hci/screenshots/06_large_graph_abbreviations.png)

## Welcher Stand liegt wo?

Der Stand der Bachelorarbeit liegt auf zwei Referenzzweigen:
[`claude/referenz-bachelorarbeit-ed3b68c`](https://github.com/sammo3332/routing-simulator-hci-concept/tree/claude/referenz-bachelorarbeit-ed3b68c)
(`ed3b68c`, technischer Referenzstand der Arbeit) und
[`claude/referenz-vor-weiterentwicklung-99c2962`](https://github.com/sammo3332/routing-simulator-hci-concept/tree/claude/referenz-vor-weiterentwicklung-99c2962)
(`99c2962`, letzter Stand vor der Weiterentwicklung).

[`main`](https://github.com/sammo3332/routing-simulator-hci-concept/tree/main)
enthält den Stand `99c2962` und zusätzlich das Verschieben einzelner Knoten
(`ba4c99a`). Die Spitze `e1ab78f` unterscheidet sich davon nur durch eine
geänderte Zeile in `docs/DRAGGABLE_NODES.md`; im Verlauf stehen außerdem ein
versehentlicher Merge von Pull Request #10 und dessen Rücknahme. Aus `main`
baut Render die Webanwendung
[routing-simulator-hci-concept.onrender.com](https://routing-simulator-hci-concept.onrender.com/),
den Studiendienst. Von den Neuerungen enthält sie nur das Verschieben einzelner
Knoten (geprüft am 29. November 2026).

Die Weiterentwicklung liegt auf
[`claude/paket-5-bildexport`](https://github.com/sammo3332/routing-simulator-hci-concept/tree/claude/paket-5-bildexport)
(Code-Stand `7cf4166`) und, ergänzt um die Schutzmaßnahmen der Demo, auf
[`demo/weiterentwicklung`](https://github.com/sammo3332/routing-simulator-hci-concept/tree/demo/weiterentwicklung).
Aus diesem Zweig baut Render die öffentliche Demo
[routing-simulator-weiterentwicklung.onrender.com](https://routing-simulator-weiterentwicklung.onrender.com/)
im kostenlosen Tarif, ein eigener Dienst, der von Hand aktualisiert wird
(Auto-Deploy ist ausgeschaltet). Die Demo ist als „Weiterentwicklung nach
der Abgabe“ gekennzeichnet und enthält alle Neuerungen außer dem
Windows-Programm; geprüft wurde sie am 29. November 2026
([Prüfbericht](docs/weiterentwicklung/PRUEFBERICHT.md), Abschnitt 6). Die
Webanwendung aus `main` und die Referenzstände bleiben davon unberührt.
Einzelheiten stehen in [docs/DEPLOYMENT.md](docs/DEPLOYMENT.md).

## Funktionen

Grundfunktionen, auch in `main` und in der Webanwendung:

- Import von TopoHub-Node-Link-JSON, SNDlib-XML und einem begrenzten
  GraphML-Teilformat
- deterministische kürzeste Pfade mit Hop-Anzahl oder Kantengewicht
- Bonsai-Greedy mit vollständigen, bogendisjunkten Arboreszenzen
- manuelle, reversible Kantenausfälle und automatische Suche nach kritischen
  Ausfallkombinationen
- getrennte Erkennung physischer Trennung, Routing-Schleife und Sackgasse
- Vergleich von Ausgangs- und Fehlerzustand mit Pfaden, Statusangaben,
  Routentabelle und Ereignisprotokoll
- Zoom, Verschieben, automatisches Einpassen, Knotenkürzel und Hervorhebung
  einzelner Routen für größere Topologien

Nach der Bachelorarbeit sind fünf Neuerungen hinzugekommen:

- Einzelne Knoten lassen sich mit der Maus ziehen, „Knotenpositionen
  zurücksetzen“ stellt die berechnete Anordnung wieder her. In `main` gibt es
  das seit `ba4c99a`, auf dem Entwicklungszweig und in der Demo ist es
  zusätzlich stabilisiert.
- Kanten ohne Route sind deckend gezeichnet und in der Legende als „Kante ohne
  Route“ erklärt.
- „Szenario speichern“ lädt Topologie, Zielknoten, Verfahren, Metrik, Ausfälle,
  Namensanzeige und manuell verschobene Knotenpositionen als JSON-Datei
  herunter; „Szenario laden“ stellt den Zustand wieder her und berechnet alle
  Ergebnisse neu.
- „PNG“ und „SVG“ laden ein Bild der gesamten Topologie im aktuellen Zustand
  herunter, mit Kopfzeile und Legende und unabhängig vom Zoom.
- `FailoverRoutingVisualizer.exe` startet Oberfläche und Python-Kern in einem
  eigenen Fenster, ohne Python, Node.js und Internetverbindung.

Die ersten vier laufen auch in der Demo; das Windows-Programm gibt es nur als
[Testpaket](#windows-testpaket).

Die Anwendung entwickelt keine neue Routingheuristik. Sie verwendet bewusst
deterministische Referenzverfahren, um Zustandsänderungen reproduzierbar
darzustellen. Nicht Bestandteil des Prototyps sind unter anderem dauerhafte
Sitzungen, Mehrbenutzerbetrieb, Round-Robin-Verfahren und garantierte
Konvergenzzeiten. Auch eine gespeicherte Szenariodatei ist keine dauerhafte
Sitzung: Sitzungen liegen weiterhin nur im Arbeitsspeicher des Backends.

Die neuen Funktionen wurden nicht in einer Benutzerstudie untersucht. Die
Ergebnisse der Bachelorarbeit beziehen sich auf den damals evaluierten Stand.

## Architektur

```mermaid
flowchart LR
    U[Browser] --> F[React-Frontend]
    F -->|HTTP /api| A[FastAPI]
    A --> S[In-Memory-Sitzungen]
    A --> C[Failover-Domänenkern]
    C --> P[Import und Validierung]
    C --> R[Routing und Ausfallsuche]
```

Das Frontend stellt ausschließlich die vom Backend berechneten Zustände dar.
Parser, Validierung, Routing, Fehlerklassifikation und Szenarioserialisierung
liegen im UI-unabhängigen Python-Domänenkern. Das Windows-Programm startet
dieselbe FastAPI-Anwendung auf `127.0.0.1` in einem eigenen Fenster, der
Bildexport entsteht im Frontend. Eine ausführliche Beschreibung steht in
[ARCHITECTURE.md](ARCHITECTURE.md).

## Ausprobieren

### Öffentliche Demo

Vier der fünf Neuerungen lassen sich ohne Anmeldung und Installation in der
[Demo](https://routing-simulator-weiterentwicklung.onrender.com/) ausprobieren.
Der kostenlose Tarif startet nach einer Pause langsamer, und Sitzungen liegen
nur im Arbeitsspeicher des Servers; ein gespeichertes Szenario lässt sich
danach wieder laden. Dateien dürfen höchstens 1 MiB groß sein, Topologien
höchstens 300 Knoten und 1000 Kanten haben; die Ausfallsuche bricht nach
20 Sekunden ohne Ergebnis ab. Bitte keine vertraulichen Daten hochladen.
Beispieltopologien: [`tests/fixtures/`](tests/fixtures/).

### Lokal im Browser

Vorausgesetzt werden Python 3.12 sowie Node.js 22 oder eine kompatible Version.
Für die Neuerungen vorher einen Zweig mit der Weiterentwicklung auschecken,
zum Beispiel `demo/weiterentwicklung` (die Grenzen der Demo gelten nur im
Docker-Image):

```bash
git checkout demo/weiterentwicklung
```

```bash
python -m venv .venv
source .venv/bin/activate
python -m pip install --require-hashes -r requirements-lock.txt
npm ci
```

Unter Windows wird die virtuelle Umgebung mit
`.venv\Scripts\activate` aktiviert. Anschließend werden API und Frontend in
zwei Terminals gestartet:

```bash
npm run dev:api
```

```bash
npm run dev
```

Das Frontend ist danach unter `http://127.0.0.1:5173` erreichbar. Vite leitet
Anfragen an `/api` an FastAPI auf Port 8000 weiter. Gut zum Ausprobieren
eignen sich `bonsai_routing_failure.json` und `synthetic_50_nodes.json` aus
[`tests/fixtures/`](tests/fixtures/).

### Windows-Testpaket

Für Windows gibt es ein ungesigniertes Testpaket, kein Release:

- Programmdatei `FailoverRoutingVisualizer.exe` aus dem Workflow-Lauf
  [Windows-App Nr. 9](https://github.com/sammo3332/routing-simulator-hci-concept/actions/runs/46323156994)
  am Stand `8160868` des Zweigs `demo/weiterentwicklung`.
- Download als Artefakt
  [`FailoverRoutingVisualizer-windows`](https://github.com/sammo3332/routing-simulator-hci-concept/actions/runs/46323156994/artifacts/15334657200)
  (ZIP, rund 20 MB) auf der Seite des Laufs unter „Artifacts“. Dafür ist eine
  Anmeldung bei GitHub nötig. GitHub löscht das Artefakt am 27. Februar 2027.
- Nicht signiert: Beim ersten Start kann Windows SmartScreen warnen; über
  „Weitere Informationen“ → „Trotzdem ausführen“ startet das Programm. Es gibt
  kein Installationsprogramm.
- SHA-256 der Programmdatei:
  `97CC4E3B398B081813CAFAB460B378BCCAE2E8871FD1B64DCD486C57D02D6169`

Das Paket enthält die korrigierte Schreibweise „Arboreszenz“ und die
Code-Änderungen des Demo-Zweigs, deren Grenzen das Programm nicht aktiviert.
Gebaut und automatisch geprüft ist es auf GitHub (Selbsttest, Fenstertest,
Prüfung ohne Internetzugang; [Prüfbericht](docs/weiterentwicklung/PRUEFBERICHT.md),
Abschnitt 4.9). Von Hand ausprobiert wurde bisher nur ein früheres Paket, das
nicht genauer festgehalten ist (Abschnitt 4.3). Die früheren Pakete zeigen noch
die frühere Schreibweise; das aus Lauf Nr. 8 (`7cf4166`) bleibt bis zum
24. Februar 2027 abrufbar. Start, Voraussetzungen und Buildanleitung stehen in
der [Windows-Anleitung](docs/WINDOWS_APP.md).

### Container

```bash
docker build -t failover-routing-visualizer .
docker run --rm -p 8000:8000 failover-routing-visualizer
```

Oberfläche und Healthcheck liegen anschließend unter
`http://127.0.0.1:8000/` und `http://127.0.0.1:8000/api/health`. Auf dem
Demo-Zweig baut das `Dockerfile` die Demo: Kennzeichnung und Grenzen sind darin
festgelegt.

## Prüfungen

```bash
npm run test:backend
npm run test:frontend
npm run lint
npm run build
```

Die Browserprüfungen brauchen die laufende Anwendung und eine lokale
Playwright-Installation mit Chromium:

```bash
node tests/browser/run-checks.cjs http://127.0.0.1:5173/
```

Für den technischen Referenzstand
`ed3b68c36485f9a14062958832bc3fd9693e3975` wurden am 24. September 2026
52 bestandene Backend-, API- und Routingtests, 15 bestandene
Frontend-Logiktests, Linting und Build dokumentiert. Die Bonsai-Implementierung
wurde für alle verbundenen einfachen Graphen mit bis zu fünf Knoten gegen ein
unabhängiges Kantenschnitt-Orakel geprüft
([docs/BONSAI_VALIDATION.md](docs/BONSAI_VALIDATION.md)).

Für die Weiterentwicklung bestehen Backend-, Frontend- und Browserprüfungen; auf
dem Demo-Zweig sind es 169 Backend-Tests, 61 Frontend-Tests und 129
Browserprüfungen. Das Windows-Programm wurde auf einem
Windows-Runner von GitHub gebaut und im eigenen Fenster geprüft, auch bei
gesperrtem Internetzugang. Die vorhandene CI lief für diese Zweige nicht, weil
kein Pull Request angelegt wurde. Alle Zahlen mit Commit und Skript stehen im
[Prüfbericht](docs/weiterentwicklung/PRUEFBERICHT.md).

Nach Angabe des Autors funktionierten am 26. November 2026 auf seinem eigenen
Windows-Rechner Start, Szenariospeicherung und Wiederherstellung nach einem
Neustart, Laden und Neuberechnung ohne Internet sowie das Speichern und Öffnen
von SVG und PNG, auch ohne Internet. Windows-Version und genaue Programmdatei
sind nicht festgehalten; ein Protokoll gibt es nicht.

Nicht automatisiert geprüft sind der Windows-Dialog „Speichern unter“ bis zur
Datei auf dem Datenträger, Windows 10 und 11 auf einem Arbeitsplatzrechner und
ein Rechner ganz ohne Netzwerkverbindung. Nicht geprüft sind andere Browser als
Chromium und WebView2 und eine Szenariodatei auf einem zweiten Rechner. Der
Container-Build des Demo-Zweigs lief bei Render, nicht lokal und nicht in der
CI. Der Referenzstand der Arbeit belegt kein für alle Studienantworten
identisches Deployment; Erhebung und spätere Änderungen der Oberfläche sind im
[Studienprotokoll](docs/hci/USER_STUDY_PROTOCOL.md) und in der
[HCI-Dokumentation](docs/hci/HCI_EVALUATION.md) getrennt beschrieben.

## Dokumentation

Stand der Bachelorarbeit:

- [REQUIREMENTS.md](REQUIREMENTS.md) und [ARCHITECTURE.md](ARCHITECTURE.md):
  Anforderungsumfang, Systemstruktur, Zustandsmodell und Datenfluss, jeweils mit
  gesondertem Abschnitt zu den Ergänzungen nach der Arbeit
- [docs/BONSAI.md](docs/BONSAI.md) und
  [docs/BONSAI_VALIDATION.md](docs/BONSAI_VALIDATION.md): Bonsai-Semantik,
  Grenzen und Validierung
- [docs/hci/HCI_EVALUATION.md](docs/hci/HCI_EVALUATION.md) und
  [docs/hci/USER_STUDY_PROTOCOL.md](docs/hci/USER_STUDY_PROTOCOL.md): formative
  Entwicklung, Evaluationsdesign und Benutzerstudie

Nach der Bachelorarbeit (nicht Teil des evaluierten Stands):

- [docs/weiterentwicklung/UEBERSICHT_FUER_ERIK.md](docs/weiterentwicklung/UEBERSICHT_FUER_ERIK.md):
  kurze Übersicht, was sich geändert hat und wie man es ausprobiert
- [docs/DEPLOYMENT.md](docs/DEPLOYMENT.md): Docker-Image, Studiendienst, Demo
  und deren Grenzen
- [docs/WINDOWS_APP.md](docs/WINDOWS_APP.md) und
  [docs/DRAGGABLE_NODES.md](docs/DRAGGABLE_NODES.md): Windows-Programm und
  Knotenverschieben
- [docs/weiterentwicklung/UEBERGABE.md](docs/weiterentwicklung/UEBERGABE.md):
  Pakete, Zweige, Übernahme und offene Entscheidungen
- [docs/weiterentwicklung/PRUEFBERICHT.md](docs/weiterentwicklung/PRUEFBERICHT.md):
  technische Nachweise mit Testzahlen je Commit, Windows-Läufen und
  unabhängiger Prüfung
- Paketdokumente
  [1](docs/weiterentwicklung/PAKET_1_KANTENLESBARKEIT.md),
  [2](docs/weiterentwicklung/PAKET_2_KNOTENVERSCHIEBEN.md),
  [3](docs/weiterentwicklung/PAKET_3_SZENARIEN.md),
  [4](docs/weiterentwicklung/PAKET_4_WINDOWS_APP.md) und
  [5](docs/weiterentwicklung/PAKET_5_BILDEXPORT.md): Einzelheiten und Grenzen je
  Neuerung

## Reproduzierbarer Bonsai-Fehlerfall

1. `tests/fixtures/bonsai_routing_failure.json` importieren.
2. Zielknoten `T` und `Bonsai (Greedy)` auswählen.
3. In der automatischen Prüfung nach maximal einem Ausfall suchen.
4. Das Ergebnis in die Simulation übernehmen.

Der Fall zeigt einen weiterhin vorhandenen physischen Pfad von `A` nach `T`,
während die vorberechnete Bonsai-Strategie in eine Schleife gerät.
