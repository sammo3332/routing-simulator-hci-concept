# Produktionsdeployment für die Benutzerstudie

Technische Beschreibung: 24. September 2026
Einordnung der Studie ergänzt: 14. Oktober 2026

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
  Stufen; das Endimage enthält keine Node-Entwicklungsumgebung.
- `.dockerignore`: hält lokale Umgebungen, Tests und Dokumentation aus dem
  Build-Kontext heraus.
- `backend/api.py`: bindet `dist` nach den API-Routen als statische Anwendung
  ein.
- `render.yaml`: beschreibt einen Docker-Web-Service in Frankfurt, Plan
  `free`, Healthcheck `/api/health` und Deployment nach jedem Commit.

## Öffentliche Instanz

Die Anwendung ist unter
[routing-simulator-hci-concept.onrender.com](https://routing-simulator-hci-concept.onrender.com/)
veröffentlicht. Render baut den in `render.yaml` beschriebenen Docker-Service
aus dem Repository. Es wird genau eine Instanz mit einem Uvicorn-Prozess
verwendet.

Der kostenlose Dienst kann nach Inaktivität verzögert starten. Vor einem
moderierten Test sollte `/api/health` deshalb einmal aufgerufen werden. Für eine
unmoderierte Studie ist ein dauerhaft aktiver Plan vorzuziehen, wenn Kaltstarts
die Aufgabenbearbeitung beeinträchtigen.

## Öffentlicher Smoke-Test

Die Testversion darf erst an Teilnehmende verteilt werden, wenn diese Prüfungen
auf der öffentlichen Basis-URL bestanden sind:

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
- Für Tests und Benutzerstudie ausschließlich die oben genannte Render-URL
  verwenden.

## Öffentliche Demo der Weiterentwicklung (nach der Abgabe)

Stand der Beschreibung: 29. November 2026

Neben dem Dienst der Benutzerstudie gibt es einen zweiten, getrennten Dienst.
Er zeigt die fünf Weiterentwicklungen nach der Abgabe, damit man sie ohne
Anmeldung und Installation im Browser ausprobieren kann. Er gehört nicht zur
Benutzerstudie und ersetzt den Studiendienst nicht; die letzte Betriebsgrenze
oben („ausschließlich die oben genannte Render-URL“) gilt weiterhin für Tests
und Studien im Sinne der Arbeit.

| | Studiendienst | Demo der Weiterentwicklung |
|---|---|---|
| Render-Dienst | `routing-simulator-hci-concept` | `routing-simulator-weiterentwicklung` |
| Adresse | [routing-simulator-hci-concept.onrender.com](https://routing-simulator-hci-concept.onrender.com/) | [routing-simulator-weiterentwicklung.onrender.com](https://routing-simulator-weiterentwicklung.onrender.com/) |
| Git-Zweig | `main` | `demo/weiterentwicklung` |
| Deployment | nach jedem Commit | nur über „Manual Deploy“ |
| Oberfläche | unverändert | dauerhafter Hinweis „Weiterentwicklung nach der Abgabe“ |
| Zusätzliche Grenzen | keine | siehe unten |

### Schutzmaßnahmen

Die Grenzen stehen als Umgebungsvariablen im `Dockerfile` dieses Zweigs.
Ohne die Variablen verhält sich das Backend wie bisher (10 MiB je Datei, keine
Grenze für Knoten, Kanten und Sitzungen); das gilt auch für das Windows-Programm.

| Variable | Wert in der Demo | Wirkung |
|---|---|---|
| `FRV_MAX_UPLOAD_BYTES` | 1 048 576 | Größe jeder hochgeladenen Datei (Topologie und Szenario). Die Grenze wird beim Lesen durchgesetzt, nicht erst danach. |
| `FRV_MAX_NODES`, `FRV_MAX_EDGES` | 300 und 1000 | Größe der Topologie. Bei Szenarien wird sie vor der Neuberechnung geprüft. Die Meldung nennt Anzahl und Grenze. |
| `FRV_MAX_SESSIONS` | 100 | Zahl der im Arbeitsspeicher gehaltenen Sitzungen. Die am längsten unbenutzte wird verworfen; ihr Besitzer erhält dann „session not found“. |
| `FRV_MAX_SEARCH_SECONDS` | 20 | Zeitgrenze der automatischen Ausfallsuche (siehe unten). |
| `FRV_NOINDEX` | 1 | `robots.txt` und Header `X-Robots-Tag: noindex, nofollow`. |

Zusätzlich gilt in diesem Zweig ohne Konfiguration: Nicht endliche Zahlen im
Rumpf einer Anfrage (`NaN`, `Infinity`) werden mit 422 abgewiesen statt mit
einem Serverfehler (Befund A6). Tests: `tests/test_demo_limits.py`.

**Zeitgrenze der Ausfallsuche.** Eine Suche, die länger als 20 Sekunden dauert,
wird abgebrochen. Der Abbruch ist ein Fehler und kein Ergebnis: Die Antwort
enthält weder „gefunden“ noch „nicht gefunden“, und die Oberfläche zeigt im
Bereich „Automatische Prüfung“ eine Meldung, die das ausdrücklich sagt und die
Zahl der bis dahin geprüften Kombinationen nennt. Eine Suche, die rechtzeitig
fertig wird, liefert genau dasselbe Ergebnis wie ohne Grenze, denn Reihenfolge
und Prüfung der Kombinationen ändern sich nicht (Test
`test_search_that_finishes_in_time_is_identical_to_an_unlimited_one`). Ohne die
Variable gibt es keine Grenze, auch im Windows-Programm.

Die Zahlen sind gewählt, nicht auf Render gemessen. Zur Einordnung: Lokal
rechnete der Kern für 300 Knoten und 900 Kanten 0,14 s (kürzester Pfad) und
0,35 s (Bonsai-Zerlegung); die kostenlose Render-Instanz ist deutlich
langsamer.

### Hinweis zur Übernahme nach `main`

`Dockerfile` und `render.yaml` dieses Zweigs sind auf die Demo zugeschnitten:
Das `Dockerfile` baut mit der Kennzeichnung und setzt die Grenzen, `render.yaml`
nennt den Demo-Dienst. Der Zweig darf deshalb nicht unverändert nach `main`
übernommen werden, sonst würde der Studiendienst bei seinem nächsten Deployment
zur Demo. Übernommen werden könnten die Code-Änderungen (Schutzgrenzen,
Zeitgrenze, Korrektur von A6), die ohne Einstellungen nichts begrenzen.

### Was die Demo nicht schützt

- Der Rechenaufwand anderer Anfragen ist nur durch die Größengrenzen
  begrenzt (Befund A2b: gemildert, nicht behoben). Die Ausfallsuche hat eine
  Zeitgrenze; bei großen Topologien bricht sie deshalb oft ab, statt ein
  Ergebnis zu liefern. Läuft eine Suche trotzdem aus dem Ruder, hilft ein
  Neustart über **Manual Deploy › Restart service**.
- Es gibt keine Anmeldung und keine Begrenzung der Anfragen je Absender. Die
  Adresse ist nicht indexiert, aber für alle erreichbar, die sie kennen.
- Der kostenlose Plan hält den Dienst nach Inaktivität an. Beim nächsten Aufruf
  dauert der Start spürbar länger, und alle Sitzungen sind verloren. Ein
  gespeichertes Szenario lässt sich danach wieder laden.
- Weitere offene Befunde bleiben offen (zum Beispiel A7b, B12, Einzelheiten im
  [Prüfbericht](weiterentwicklung/PRUEFBERICHT.md)).

### Einrichtung in Render (einmalig, ohne Blueprint)

Der bestehende Dienst wird dabei nicht verändert.

1. Im Render-Dashboard **New › Web Service** wählen, **Git Provider** und das
   Repository `sammo3332/routing-simulator-hci-concept`.
2. Eintragen: **Name** `routing-simulator-weiterentwicklung`, **Region**
   Frankfurt (EU Central), **Branch** `demo/weiterentwicklung`, **Language**
   Docker (Dockerfile-Pfad `./Dockerfile`), Plan **Free**.
3. Unter **Advanced** den **Health Check Path** `/api/health` eintragen. Es
   werden keine Umgebungsvariablen eingetragen; sie stehen im Dockerfile.
4. **Deploy web service** wählen und den ersten Build abwarten (Reiter
   **Deploys**).
5. Unter **Settings › Auto-Deploy** die Option **Off** wählen. Spätere
   Aktualisierungen laufen über **Manual Deploy › Deploy latest commit**.

Der Dienst wurde am 29. November 2026 so eingerichtet (Tarif Free); der Name
war frei, die Adresse lautet wie in der Tabelle oben. Dass **Auto-Deploy** auf
**Off** steht, lässt sich von außen nicht prüfen; es steht in den Einstellungen
des Dienstes.

### Prüfung der Demo

Beide Skripte laufen gegen die öffentliche Adresse und gehören nicht zu
`pytest` oder zur CI. Sie legen Sitzungen an (das zweite über 100) und warten je
einmal rund 20 Sekunden auf den Abbruch einer Ausfallsuche.

```bash
EXPECT_DEMO=1 node tests/browser/run-checks.cjs https://routing-simulator-weiterentwicklung.onrender.com/
python3 tests/demo/api_checks.py https://routing-simulator-weiterentwicklung.onrender.com
```

Am 29. November 2026 bestanden 129 von 129 Browserprüfungen und 13 von 13
Prüfungen der Schutzgrenzen. Einzelheiten und Grenzen dieser Prüfung stehen im
[Prüfbericht](weiterentwicklung/PRUEFBERICHT.md), Abschnitt 6.
