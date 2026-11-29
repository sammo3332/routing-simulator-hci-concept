# Paket 3: Szenarien über die Oberfläche speichern und laden

Stand: 25. November 2026 · Zweig `claude/paket-3-szenarien`
Baut auf `claude/basis-fehlerbehebungen` auf, keine Abhängigkeit von anderen
Paketen.

## Problem

Besprochen wurde der Anwendungsfall, eine Konfiguration zu exportieren,
weiterzugeben und auf einem anderen Rechner mit denselben fachlichen
Einstellungen und Ausfällen wieder zu öffnen. Er ist im Repository nicht
beschrieben und stammt aus der Aufgabenstellung für diese Weiterentwicklung.

Der Ausgangsstand konnte Szenarien nur im Domänenkern serialisieren (FA-14), es
gab weder eine API-Anbindung noch ein Bedienelement. Sitzungen liegen nur im
Arbeitsspeicher des Backends und gehen bei jedem Neustart verloren.

## Umsetzung

### Dateiformat und API

Verwendet wird das vorhandene Schema
`backend/schemas/failover-scenario.schema.json` mit `format_version` „1.0“. Eine
gespeicherte Datei enthält `topology` (Knoten, Kanten, Gewichte, importierte
Koordinaten), `routing` (Zielknoten, Verfahren, Metrik), `failures`
(ausgefallene Kanten), `routing_snapshot` (Pfade zum Zeitpunkt des Speicherns,
nur zum Vergleich) sowie `scenario_id`, `name`, `created_at` und `metadata`.

Zwei Schnittstellen sind neu: `GET /api/sessions/{session_id}/scenario` gibt den
aktuellen Zustand als Szenario aus, `POST /api/sessions/import-scenario` prüft
ein Szenario, berechnet es neu und legt es als neue Sitzung an. Beim Laden wird
zuerst die Formatversion geprüft, dann das Schema, dann die fachliche
Gültigkeit (Zielknoten vorhanden, ausgefallene Kanten bekannt, Verfahren
unterstützt). Das Routingergebnis wird immer im Domänenkern neu berechnet; der
gespeicherte `routing_snapshot` wird nur verglichen, und bei einer Abweichung
zeigt die Oberfläche die Neuberechnung mit einem Hinweis. Erst danach entsteht
eine Sitzung, eine abgewiesene Datei verändert also weder den Sitzungsspeicher
noch die Oberfläche. Prüfung und Neuberechnung laufen außerhalb der
Ereignisschleife des Servers, andere Anfragen werden währenddessen weiter
beantwortet.

Fehlermeldungen für die Oberfläche nennen verständlich, was nicht stimmt. Fehlt
die Formatversion (`missing_format_version`), lautet die Meldung: „Die Datei
enthält keine Formatversion („format_version“) und ist daher kein Szenario
dieser Anwendung. Topologiedateien werden über „Topologie laden“ geöffnet.“ Bei
einer anderen Formatversion (`unsupported_format_version`) heißt es: „Die
Formatversion „2.0“ wird nicht unterstützt. Unterstützt wird: 1.0.“, bei einer
Formatversion, die kein Text ist, wird „1.0“ als Beispiel genannt. Für Dateien
ohne gültiges JSON gibt es `invalid_json`, für inhaltlich ungültige
`invalid_scenario` mit bis zu drei Einzelgründen aus der vorhandenen
Validierung (englisch, lange Angaben gekürzt) und für zu große Dateien
`file_too_large`: „Die Szenariodatei ist größer als 10 MiB.“ In der Demo lautet
die Grenze 1 MiB, siehe [DEPLOYMENT.md](../DEPLOYMENT.md).

Wird umgekehrt eine Szenariodatei unter „Topologie laden“ gewählt, lautet die
Meldung: „Diese Datei ist ein Szenario. Szenarien werden über „Szenario laden“
geöffnet.“

### Änderungen am Domänenkern

`check_format_version` und `ScenarioFormatVersionError` unterscheiden fehlende
und nicht unterstützte Versionen. `import_scenario_json` weist nicht endliche
Zahlen (`NaN`, `Infinity`, `1e400`) und übertief verschachtelte Dateien ab und
meldet einen nicht berechenbaren Zustand (etwa Bonsai auf einer nicht
zusammenhängenden Topologie) als ungültiges Szenario. `scenario_to_dict` behält
die Reihenfolge der Knoten und Kanten bei, weil die Oberfläche die Knotenkürzel
daraus ableitet; das Routing sortiert selbst. Es gibt keine zweite
Routingimplementierung.

### Oberfläche

Die Seitenleiste erhält unter „Topologie laden“ den Bereich „Szenario“ mit zwei
Schaltflächen im vorhandenen Stil der Schaltfläche „Alle Kanten
wiederherstellen“: „Szenario laden“ öffnet eine gespeicherte JSON-Datei,
„Szenario speichern“ lädt den aktuellen Zustand als
`szenario-<Topologie>-<Datum>-<Uhrzeit>.json` herunter.

Ein kurzer Text nennt, was ein Szenario enthält. Nach dem Laden steht dort
„Geladenes Szenario: <Datei>“, und der Bereich „Topologie laden“ zeigt keine
Datei als geladen an; er nennt nur noch eine tatsächlich geladene Datei, früher
auch den Namen einer abgewiesenen. Fehlermeldungen erscheinen in dem Bereich, in
dem die Datei gewählt wurde. Während eine Anfrage läuft, sind „Zielknoten“ und
„Routingmetrik“ gesperrt, und nur die zuletzt gestartete Anfrage darf den Zustand
setzen, sodass eine verspätete Antwort ein inzwischen geladenes Szenario nicht
ersetzen kann.

Die Aufnahmen zeigen den Stand dieses Pakets; die Bonsai-Aufnahmen wurden später
mit der korrigierten Schreibweise der Beschriftung („Arboreszenz“) neu erzeugt,
nur der Beschriftungstext unterscheidet sich.

![Geladenes Szenario](screenshots/paket-3/szenario_geladen.png)

Eine abgewiesene Datei mit nicht unterstützter Formatversion lässt den
vorherigen Zustand bestehen
([Aufnahme](screenshots/paket-3/fehler_formatversion.png)). Bei manipulierten
gespeicherten Ergebnissen erscheint der Hinweis auf die Abweichung
([Aufnahme](screenshots/paket-3/abweichende_ergebnisse.png)); die leere
Seitenleiste zeigt [seitenleiste_leer.png](screenshots/paket-3/seitenleiste_leer.png).

## Prüfung

Am 25. November 2026 lief im Browser (Chromium 158, headless) der vollständige
Ablauf: konfigurieren, Ausfälle setzen, „Szenario speichern“, Backend-Prozess
beenden und neu starten, neue Browsersitzung, „Szenario laden“ und den
sichtbaren fachlichen Zustand vergleichen (Ziel, Metrik, Verfahren, aktive
Ausfälle, Kennzahlen im Kopfbereich, vollständige Routingzusammenfassung). Der
Zustand war identisch bei `bonsai_routing_failure.json` (Ziel T, Bonsai, ein
Ausfall mit Routingfehler durch Schleife) und bei `synthetic_50_nodes.json`
(Ziel 12, Kantengewicht, drei Ausfälle).

Die Browserprüfung `tests/browser/checks/40-szenario.cjs` bestand mit 23 von
23. Sie deckt Speichern und Laden für beide Verfahren nach einem Neuladen der
Seite ab, das Weiterbearbeiten, das erneute Laden derselben Datei, fünf
Fehlerfälle mit unverändertem Zustand, eine Szenariodatei über „Topologie
laden“, die Sperre während des Ladens, manipulierte Ergebnisse und die
getrennte Anzeige beider Ladewege. `tests/test_scenario_api.py` (37 Tests)
arbeitet mit jeweils frischen Anwendungsinstanzen, also wie nach einem Neustart:
Export ist schemagültig, Zustand und Ergebnis sind nach Export und Import
identisch (bei Bonsai einschließlich Bäumen, Routen und Fehlerklassen),
manipulierte Ergebnisse werden nicht übernommen, ein fehlgeschlagener Import
lässt den Sitzungsspeicher unverändert, und nicht endliche Zahlen, übertiefe
Verschachtelung und nicht darstellbare Zeichen führen zu einer Ablehnung statt
zu einem Serverfehler. `tests/frontend/scenarioFile.test.js` hat 3 Tests zu
Dateiname und Beschreibung.

Die unabhängige Prüfung untersuchte den integrierten Stand mit 105 absichtlich
fehlerhaften oder ungewöhnlichen Dateien und Anfragen; Befunde und Umgang damit
stehen im [Prüfbericht](PRUEFBERICHT.md), Abschnitt 5.

## Optional: Ansichtszustand mitspeichern (eigener Commit)

Die beiden letzten Commits des Zweigs (Ansichtszustand speichern und die
zugehörige Begrenzung) sind vom übrigen Paket getrennt und können weggelassen
werden; ohne sie speichert ein Szenario nur den fachlichen Zustand. Ohne diesen
Teil steht das Paket als Zweig `claude/paket-3-szenarien-ohne-ansicht` bereit.

Problem: Eine von Hand aufgeräumte Anordnung und die Namensanzeige gehen beim
Weitergeben verloren, obwohl sie für das Erklären eines Zustands nützlich sein
können. Gespeichert werden jetzt die Option „Namen“
(`visualization.show_labels`) und die Positionen der von Hand verschobenen
Knoten (`visualization.node_display_positions`, Knoten-ID → `x`/`y`). Die
Positionen sind Anzeigekoordinaten der Zeichenfläche 800 × 410 und stehen
getrennt von `topology.nodes[].position`; die importierten geografischen
Koordinaten werden nie überschrieben. Das Schema erhält dafür das optionale Feld
`node_display_positions`, die Formatversion bleibt „1.0“, und Dateien ohne
verschobene Knoten enthalten das Feld nicht. `POST
/api/sessions/{session_id}/scenario` nimmt den Ansichtszustand entgegen, `GET`
bleibt ohne ihn nutzbar. Positionen für unbekannte Knoten und Positionen
jenseits von ±100 000 Einheiten werden beim Speichern und Laden abgewiesen. Nach
dem Laden ist „Knotenpositionen zurücksetzen“ aktiv und stellt die berechnete
Anordnung wieder her.

| Vor dem Speichern | Nach Neuladen der Seite und „Szenario laden“ |
|---|---|
| ![Vorher](screenshots/paket-3/ansicht_vor_dem_speichern.png) | ![Nachher](screenshots/paket-3/ansicht_nach_dem_laden.png) |

Geprüft wird das durch `tests/browser/checks/45-szenario-ansicht.cjs` (9 von 9:
Position und Namensanzeige wiederhergestellt, Koordinaten der Topologie
unverändert, fachlicher Zustand identisch, Zurücksetzen, Datei ohne
Ansichtszustand) und `tests/test_scenario_view_state.py` (7 Tests). Eine
Anwendung auf dem Stand vor diesem Commit weist Dateien mit
`node_display_positions` als ungültig ab, weil ihr Schema das Feld nicht kennt.

## Grenzen

Zum Ansichtszustand: Positionen aus einer Datei unterliegen nicht der
Begrenzung auf die sichtbare Fläche, die Paket 2 beim Ziehen anwendet. Liegen
Knoten sehr weit auseinander, zeigt auch „Einpassen“ nicht alle, weil die
kleinste Zoomstufe 50 % beträgt; sicher zurück holt sie nur „Knotenpositionen
zurücksetzen“. Die Grenze von ±100 000 Einheiten verhindert nur
Darstellungsfehler durch extreme Werte. Eine Datei mit leerem Feld
`visualization` schaltet die Namensanzeige ein (Vorgabewert des bestehenden
Modells).

Zu Datei und Format: Nur die Formatversion „1.0“ wird gelesen, eine Migration
älterer oder neuerer Formate gibt es nicht. Nicht gespeichert werden Zoomstufe,
Ausschnitt, die Auswahl „Route hervorheben“ (beim Laden steht sie auf „Alle
Routen“), die gewählte Arboreszenz, die Suchgrenze, das Ergebnis der
automatischen Prüfung und das Ereignisprotokoll. Der Vergleich mit
`routing_snapshot` umfasst Pfade sowie betroffene und geänderte Knoten, nicht
die Bonsai-Einzelschritte. Beim Laden und erneuten Speichern werden
`scenario_id`, `name`, `created_at` und `metadata` neu vergeben;
`search_configuration` und die Felder `show_baseline_routes` und
`show_current_routes` einer fremden Datei gehen verloren. Sehr große
Kantengewichte (um 1e308) können beim Summieren überlaufen, ein solches
Szenario wird abgewiesen. Die Datei ist nicht signiert und kann von Hand
verändert werden; geprüft wird ihre Gültigkeit, nicht ihre Herkunft.

Zu Betrieb und Prüfung: Geprüft wurde auf einem Rechner mit neu gestartetem
Backend, nicht auf zwei verschiedenen Rechnern oder Betriebssystemen; die Datei
enthält keine rechnerabhängigen Angaben. Wohin der Browser die heruntergeladene
Datei legt, bestimmt er selbst. Die Rechenzeit wächst mit der Größe der Topologie deutlich: Eine gültige Datei mit 2500
Knoten brauchte im Prüflauf rund 40 Sekunden, die Grenze von 10 MiB begrenzt
nur die Dateigröße. Das gilt ebenso für den bestehenden Topologieimport. Sitzungen
werden nie aus dem Arbeitsspeicher entfernt, jedes Laden legt eine
weitere an. Auf `demo/weiterentwicklung` begrenzen Einstellungen Dateigröße,
Knoten, Kanten und die Zahl der Sitzungen (Demo: 1 MiB, 300, 1000, 100), siehe
[DEPLOYMENT.md](../DEPLOYMENT.md).

`ARCHITECTURE.md` und `REQUIREMENTS.md` beschreiben die neuen Schnittstellen in
einem eigenen Abschnitt „Ergänzungen nach der Bachelorarbeit“; ihre übrigen
Teile beschreiben weiter den Stand der Arbeit.
