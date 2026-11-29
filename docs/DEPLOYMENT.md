# Deployment: Studiendienst und Demo

Technische Beschreibung: 24. September 2026 ·
Einordnung der Studie ergänzt: 14. Oktober 2026 ·
Demo ergänzt: 29. November 2026

Die Anwendung läuft auf Render in zwei getrennten Diensten: dem Studiendienst
`routing-simulator-hci-concept`
([Adresse](https://routing-simulator-hci-concept.onrender.com/)), der `main`
nach jedem Commit baut und der Benutzerstudie diente, und der Demo
`routing-simulator-weiterentwicklung`
([Adresse](https://routing-simulator-weiterentwicklung.onrender.com/)), die
die Weiterentwicklung nach der Abgabe zeigt und nur manuell aktualisiert wird.
Bis „Betriebsgrenzen“ geht es um den Studiendienst, danach um die Demo.

## Referenzstand und tatsächliche Erhebung

Die folgende Beschreibung hält die Deployment-Konfiguration und die damaligen
Prüfempfehlungen fest. Sie ist kein Protokoll jedes einzelnen Studienzugriffs.
Der technische Referenzstand der Bachelorarbeit ist
`ed3b68c36485f9a14062958832bc3fd9693e3975`.
Die jeweils ausgeführte Deployment-Version wurde nicht pro Fragebogen erfasst.
Ein für alle Antworten identischer Versionsstand ist daher nicht nachgewiesen.

Die Benutzerstudie ist abgeschlossen. Die am 13. Oktober ergänzten
Bedienmöglichkeiten und Bezeichnungen gehören zum späteren Entwicklungsstand
und wurden nicht erneut mit einer Benutzerstudie untersucht.

## Zielarchitektur

Für die Benutzerstudie werden Oberfläche und API als ein einzelner
Docker-Web-Service bereitgestellt:

```mermaid
flowchart TB
    U["Browser der Testperson"] -->|"HTTPS"| W["Ein Uvicorn-Prozess"]
    W --> A["FastAPI unter /api"]
    W --> F["Vite-Build aus /dist"]
    A --> S["Prozesslokaler SessionStore"]
```

Diese Form ist für den aktuellen Prototyp wichtig: Alle Requests einer Sitzung
erreichen denselben Prozess und damit denselben In-Memory-`SessionStore`.

## Repositorykonfiguration

- `Dockerfile`: baut das React-Frontend und die Python-Laufzeit in getrennten
  Stufen; das Endimage enthält keine Node-Entwicklungsumgebung. Auf dem Zweig
  `demo/weiterentwicklung` setzt es zusätzlich den Demo-Build und die Grenzen
  der Demo.
- `.dockerignore`: hält lokale Umgebungen, Tests und Dokumentation aus dem
  Build-Kontext heraus.
- `backend/api.py`: bindet `dist` nach den API-Routen als statische Anwendung
  ein.
- `render.yaml`: beschreibt einen Docker-Web-Service in Frankfurt, Plan `free`,
  Healthcheck `/api/health`. Auf `main` ist das der Studiendienst mit
  Deployment nach jedem Commit, auf dem Demo-Zweig die Demo ohne automatisches
  Deployment.

## Öffentliche Instanz des Studiendienstes

Es läuft genau eine Instanz mit einem Uvicorn-Prozess. Der kostenlose Dienst
kann nach Inaktivität verzögert starten; vor einem moderierten Test sollte
`/api/health` deshalb einmal aufgerufen werden. Für eine unmoderierte Studie
ist ein dauerhaft aktiver Plan vorzuziehen, wenn Kaltstarts die
Aufgabenbearbeitung beeinträchtigen.

## Öffentlicher Smoke-Test

Vor der Verteilung an die Teilnehmenden mussten diese Prüfungen auf der
öffentlichen Basis-URL bestanden sein (die Studie ist abgeschlossen; die Liste
bleibt als Funktionsprüfung nutzbar):

1. `/` zeigt die vollständige Oberfläche.
2. `/api/health` antwortet mit `{"status":"ok"}`.
3. `graphml_mini.graphml`, eine SNDlib-XML-Datei und eine TopoHub-JSON-Datei
   lassen sich importieren.
4. Ziel, Metrik und Strategie können geändert werden.
5. Ein Kantenausfall kann ausgelöst und repariert werden.
6. Die kritische Bonsai-Ausfallsuche liefert den dokumentierten Referenzfall.
7. Ein Browser-Neuladen darf die Oberfläche zurücksetzen; während einer
   laufenden Sitzung dürfen reguläre Änderungen aber kein `session not found`
   erzeugen.
8. Browserkonsole und Netzwerkansicht zeigen keine neuen Fehler.

## Betriebsgrenzen

- Nur ein Uvicorn-Worker und eine Serviceinstanz.
- Sessions sind flüchtig und gehen bei Neustart oder Deployment verloren.
- Keine personenbezogenen Daten in der Anwendung speichern.
- Für künftige Studien einen festen Deployment-Stand verwenden und den
  verwendeten Commit dokumentieren.
- Für die Benutzerstudie galt ausschließlich die Adresse des Studiendienstes.
  Die Demo gehört nicht zur Studie.

## Öffentliche Demo der Weiterentwicklung

Die Demo baut den Zweig `demo/weiterentwicklung` im kostenlosen Render-Tarif
und zeigt dauerhaft den Hinweis „Weiterentwicklung nach der Abgabe“. Vier der
fünf Weiterentwicklungen lassen sich dort ohne Anmeldung ausprobieren: graue
Kanten, Knoten verschieben, Szenarien und Bildexport. Das Windows-Programm
gehört nicht dazu ([WINDOWS_APP.md](WINDOWS_APP.md)).

Aktualisiert wird die Demo nur über Manual Deploy › Deploy latest commit im
Render-Dashboard. Nach einer Codeänderung auf dem Zweig läuft deshalb noch der
alte Stand, bis ein Deploy ausgelöst wird. Auto-Deploy steht laut Dashboard auf
Off (Angabe des Autors vom 29. November 2026; von außen lässt sich das nicht
prüfen, die Demo blieb aber nach mehreren Pushes unverändert). Zuletzt wurde am
29. November 2026 der Commit `80ef22c` bereitgestellt.

### Grenzen der Demo

Die Grenzen stehen als Umgebungsvariablen im `Dockerfile` des Demo-Zweigs. Ohne
sie verhält sich das Backend wie bisher (10 MiB je Datei, sonst keine Grenzen);
das gilt auch für das Windows-Programm.

- `FRV_MAX_UPLOAD_BYTES` = 1 048 576: Größe jeder hochgeladenen Datei
  (Topologie und Szenario), beim Lesen durchgesetzt.
- `FRV_MAX_NODES` = 300, `FRV_MAX_EDGES` = 1000: Größe der Topologie. Bei
  Szenarien wird sie vor der Neuberechnung geprüft; die Meldung nennt Anzahl
  und Grenze.
- `FRV_MAX_SESSIONS` = 100: Sitzungen im Arbeitsspeicher. Die am längsten
  unbenutzte wird verworfen, ihr Besitzer erhält danach „session not found“.
- `FRV_MAX_SEARCH_SECONDS` = 20: Zeitgrenze der Ausfallsuche.
- `FRV_NOINDEX` = 1: `robots.txt` und Header `X-Robots-Tag: noindex, nofollow`.

Unabhängig von diesen Einstellungen weist der Zweig nicht endliche Zahlen
(`NaN`, `Infinity`) im Rumpf einer Anfrage mit 422 ab statt mit einem
Serverfehler (Befund A6, Tests in `tests/test_demo_limits.py`).

Eine Ausfallsuche über 20 Sekunden wird abgebrochen. Der Abbruch ist ein Fehler
und kein Ergebnis: Die Antwort enthält weder „gefunden“ noch „nicht gefunden“,
und die Oberfläche nennt im Bereich „Automatische Prüfung“ die bis dahin
geprüften Kombinationen. Eine Suche, die rechtzeitig fertig wird, liefert
dasselbe Ergebnis wie ohne Grenze, weil Reihenfolge und Prüfung der
Kombinationen gleich bleiben (Test
`test_search_that_finishes_in_time_is_identical_to_an_unlimited_one`).

Die Grenzen wurden gewählt, bevor auf Render gemessen wurde. Gemessen wurde
danach ([Prüfbericht](weiterentwicklung/PRUEFBERICHT.md), Abschnitt 6.3): Die
Ausfallsuche brauchte auf der kostenlosen Instanz rund 0,6 s je Kombination bei
120 Knoten, ein Szenario mit 300 Knoten lud in 3,2 s. Lokal rechnet der Kern
300 Knoten und 900 Kanten in 0,14 s (kürzester Pfad) und 0,35 s
(Bonsai-Zerlegung). Größere Topologien können die Zeitgrenze deshalb
erreichen, ohne dass ein Ergebnis vorliegt.

### Was die Demo nicht schützt

- Der Rechenaufwand anderer Anfragen ist nur durch die Größengrenzen begrenzt:
  Die Dateigröße begrenzt für sich nicht die Rechenzeit (Befund A2b, hier
  gemildert, nicht behoben). Läuft eine Suche trotzdem aus dem Ruder, hilft
  Manual Deploy › Restart service.
- Es gibt keine Anmeldung und keine Begrenzung der Anfragen je Absender. Die
  Adresse ist nicht indexiert, aber für alle erreichbar, die sie kennen.
- Nach Inaktivität hält der kostenlose Tarif den Dienst an. Der nächste Aufruf
  startet langsamer, alle Sitzungen sind verloren; ein gespeichertes Szenario
  lässt sich danach wieder laden.
- Weitere Befunde bleiben offen, zum Beispiel A7b (extreme Koordinaten ergeben
  einen leeren Graphen) und B12 (der lokale Server des Windows-Programms prüft
  `Origin` und `Host` nicht), siehe
  [Prüfbericht](weiterentwicklung/PRUEFBERICHT.md), Abschnitte 5.2 und 5.3.

### Übernahme nach `main`

`Dockerfile` und `render.yaml` des Demo-Zweigs sind auf die Demo zugeschnitten.
Der Zweig darf deshalb nicht unverändert nach `main` übernommen werden, sonst
würde der Studiendienst bei seinem nächsten Deployment zur Demo. Übernommen
werden könnten die Code-Änderungen: Schutz- und Zeitgrenzen begrenzen ohne
Einstellungen nichts, die Korrektur von A6 wirkt immer.

### Einrichtung in Render

Einmalig und ohne Blueprint; der Studiendienst bleibt unberührt:

1. Im Dashboard New › Web Service, Git Provider und das Repository
   `sammo3332/routing-simulator-hci-concept` wählen.
2. Name `routing-simulator-weiterentwicklung`, Region Frankfurt (EU Central),
   Branch `demo/weiterentwicklung`, Language Docker (`./Dockerfile`), Instance
   Type Free, unter Advanced der Health Check Path `/api/health`. Umgebungsvariablen
   entfallen, sie stehen im `Dockerfile`.
3. Nach dem ersten Build unter Settings › Auto-Deploy die Option Off wählen.

So wurde der Dienst am 29. November 2026 eingerichtet; der Name war frei.

### Prüfung der Demo

Beide Skripte laufen gegen die öffentliche Adresse und gehören nicht zu
`pytest` oder zur CI. Sie legen Sitzungen an (das zweite über 100) und warten je
einmal rund 20 Sekunden auf den Abbruch einer Ausfallsuche. Nach jeder
Codeänderung gehören ein manueller Deploy und eine erneute Prüfung dazu.

```bash
EXPECT_DEMO=1 node tests/browser/run-checks.cjs https://routing-simulator-weiterentwicklung.onrender.com/
python3 tests/demo/api_checks.py https://routing-simulator-weiterentwicklung.onrender.com
```

Ergebnisse und Grenzen der Prüfung stehen im
[Prüfbericht](weiterentwicklung/PRUEFBERICHT.md), Abschnitt 6.
