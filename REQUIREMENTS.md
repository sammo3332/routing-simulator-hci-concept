# Implementierter Anforderungsumfang

Stand: 24. September 2026 · ergänzt am 27. November 2026 um den Abschnitt
[Ergänzungen nach der Bachelorarbeit](#ergänzungen-nach-der-bachelorarbeit)

Dieses Dokument beschreibt ausschließlich den im aktuellen Repository
implementierten und überprüften Funktionsumfang des Failover Routing
Visualizers. Maßgeblich sind der Code auf `main`, die automatisierten Tests und
die aktuelle [Architekturdokumentation](ARCHITECTURE.md).

Die Abschnitte bis einschließlich „Automatisierte Nachweise“ beschreiben den
Stand der Bachelorarbeit; ihre IDs bleiben unverändert. Was danach auf dem
Entwicklungszweig hinzukam, steht gesondert am Ende.

## Produktziel

Der Prototyp unterstützt die interaktive Untersuchung von
Failover-Routingzuständen. Nutzende können eine Netzwerktopologie importieren,
ein Ziel und ein Routingverfahren wählen, physische Kanten ausfallen lassen und
die daraus entstehenden Pfade und Fehlerzustände nachvollziehen.

Das System stellt zwei deterministische Referenzverfahren gegenüber:

1. Neuberechnung kürzester Pfade nach einer Zustandsänderung.
2. Vorberechnetes lokales Failover mit einer Greedy-Konstruktion nach dem
   Bonsai-Prinzip.

## Funktionale Anforderungen

| ID | Implementierte Anforderung | Umsetzung und sichtbares Verhalten |
|---|---|---|
| FA-01 | Topologieimport | TopoHub-Node-Link-JSON, SNDlib-XML und GraphML werden über das Backend eingelesen, validiert und in ein gemeinsames Topologiemodell überführt. Unterstützt wird bei GraphML ein einzelner einfacher Knoten-/Kanten-Graph; gemischte Kantenrichtungen und Hyperkanten werden abgewiesen. |
| FA-02 | Zielknotenauswahl | Der Zielknoten beziehungsweise die Wurzel kann im React-Frontend gewählt werden. Nach einer Änderung wird der Routingzustand über die API neu berechnet. |
| FA-03 | Ausfallsimulation | Einzelne physische Kanten können über den Graphen oder die Kantenauswahl deaktiviert werden. Mehrere gleichzeitige Kantenausfälle werden als gemeinsamer Fehlerzustand verwaltet. |
| FA-04 | Routingverfahren | Nutzende können zwischen `deterministic_shortest_path` und `bonsai_greedy` wechseln. |
| FA-05 | Routingmetrik | Das Shortest-Path-Verfahren unterstützt `hop_count` und `edge_weight`. Die Bonsai-Simulation verwendet Hop-Anzahl. |
| FA-06 | Kürzeste Pfade | Für jeden Knoten wird ein deterministischer Pfad zum Ziel berechnet. Gleiche Kosten werden durch eine stabile Sortierung von Knoten- und Kantenfolgen aufgelöst. |
| FA-07 | Bonsai-Arboreszenzen | Für eine zusammenhängende ungerichtete Topologie werden die Kantenkonnektivität und entsprechend viele vollständige gerichtete Arboreszenzen zum Ziel berechnet. |
| FA-08 | Bonsai-Failover | Trifft ein Paket im aktiven Baum auf eine ausgefallene Kante, wechselt die Simulation am aktuellen Knoten zyklisch zur nächsten Arboreszenz. |
| FA-09 | Fehlerklassifikation | Zustellung, physische Unerreichbarkeit, Bonsai-Schleife und Bonsai-Sackgasse werden getrennt erkannt und ausgegeben. |
| FA-10 | Ergebnisdarstellung | Baseline- und aktuelle Pfade, geänderte und betroffene Knoten, ausgefallene Kanten, Baumwechsel und Fehlerklassen werden im Frontend dargestellt. |
| FA-11 | Netzwerkreparatur | Eine ausgewählte Kante oder alle ausgefallenen Kanten können wiederhergestellt werden. Anschließend wird der Routingzustand neu berechnet. |
| FA-12 | Kritische Ausfallsuche | Ausfallkombinationen werden ab Größe eins bis zu einer gewählten Grenze systematisch geprüft. Für Shortest Path wird physische Unerreichbarkeit gesucht; für Bonsai werden Routingfehler trotz vorhandener physischer Verbindung gesucht. |
| FA-13 | Routenerklärung | Das Backend liefert für jede Bonsai-Route Knoten, Kanten, Anzahl der Baumwechsel und einen schrittweisen Trace mit `forward`, `switch`, `delivered`, `dead_end`, `loop` oder `physically_unreachable`. |
| FA-14 | Szenarioserialisierung im Domänenkern | Szenarien können im UI-unabhängigen Domänenkern anhand eines versionierten JSON-Schemas importiert und exportiert sowie erneut berechnet werden. |

## Benutzeroberfläche und HCI-Anforderungen

| ID | Implementiertes Qualitätsziel | Umsetzung |
|---|---|---|
| HCI-01 | Sichtbarkeit des Systemstatus | Kopfbereich, Kennzahlen, Graph, Routentabelle und Ereignisprotokoll zeigen den aktuellen Zustand konsistent an. |
| HCI-02 | Visuelle Unterscheidbarkeit | Ziel, aktuelle Route, Baseline, ausgewählte Arboreszenz und ausgefallene Kanten besitzen unterscheidbare Farben, Linienarten und Beschriftungen. |
| HCI-03 | Kontrolle und Reversibilität | Ausfälle können gezielt ausgelöst und rückgängig gemacht werden. Ziel, Strategie, Metrik, Baum und hervorgehobene Route sind direkt wählbar. |
| HCI-04 | Verständliche Fehlerdiagnose | Physische Trennung, Schleife und Sackgasse werden fachlich getrennt benannt und in den Ergebnisdaten ausgewiesen. |
| HCI-05 | Navigation großer Graphen | Zoom, Pan, automatisches Einpassen, einklappbare Detailbereiche und Hervorhebung einer einzelnen Route unterstützen die Untersuchung größerer Topologien. |
| HCI-06 | Identifizierbare Knoten | Deterministische eindeutige Kürzel reduzieren Überlagerungen. Vollständige Knotennamen stehen per Tooltip und über eine optionale Namensanzeige zur Verfügung. |
| HCI-07 | Tastaturbedienbare Graphsteuerung | Zoom-, Einpass- und Detailpanel-Steuerungen sind als beschriftete Bedienelemente ausgeführt und per Tastatur erreichbar. |
| HCI-08 | Nachvollziehbare Interaktion | Import, Konfigurationsänderungen, Ausfälle, Reparaturen und Suchergebnisse werden im Ereignisprotokoll dokumentiert. |

Die HCI-Gestaltung orientiert sich insbesondere an der Sichtbarkeit des
Systemstatus, Kontrolle, Konsistenz, Fehlervermeidung und Fehlerdiagnose
([Nielsen 1994](https://doi.org/10.1145/191666.191729)). Für große Graphen wird
das Prinzip „Overview first, zoom and filter, then details-on-demand“ verwendet
([Shneiderman 1996](https://doi.org/10.1109/VL.1996.545307)). Die
maschinenlesbaren Literaturangaben stehen in
[`docs/references.bib`](docs/references.bib).

## Bonsai-Berechnung

Die Bonsai-Implementierung arbeitet auf einer zusammenhängenden ungerichteten
physischen Topologie und führt folgende Schritte aus:

1. Jede ungerichtete Kante wird in zwei gerichtete Bögen überführt.
2. Die globale Kantenkonnektivität `k` wird mit einer
   Unit-Capacity-Max-Flow-Berechnung bestimmt.
3. Der Greedy-Builder erzeugt nacheinander `k` vollständige Arboreszenzen mit
   jeweils genau einem nächsten Hop pro Nicht-Zielknoten.
4. Bei der Auswahl früher Baumkanten wird geprüft, ob genügend gerichtete
   Restpfade für die folgenden Bäume erhalten bleiben.
5. Für jeden Startknoten wird der Paketweg schrittweise simuliert.
6. Bei einer ausgefallenen Baumkante wird am aktuellen Knoten zur nächsten
   Arboreszenz gewechselt.
7. Wiederholte Simulationszustände werden als Schleife erkannt; ein fehlender
   nächster Hop wird als Sackgasse erkannt.
8. Die physische Erreichbarkeit wird unabhängig vom Ergebnis des
   Bonsai-Routings geprüft.

Eine berechnete Bonsai-Zerlegung wird in der Sitzung wiederverwendet, solange
Topologie und Zielknoten unverändert bleiben. Details stehen in
[docs/BONSAI.md](docs/BONSAI.md) und
[docs/BONSAI_VALIDATION.md](docs/BONSAI_VALIDATION.md).

## Systemarchitektur

| Baustein | Implementierte Aufgabe |
|---|---|
| React | Darstellung und Interaktionssteuerung im Browser |
| Vite | Entwicklungsserver, Produktions-Build und lokale Weiterleitung von `/api` an FastAPI |
| FastAPI | HTTP-Schnittstelle für Import, Sitzungsänderungen und kritische Ausfallsuche |
| `SessionStore` | Thread-sichere, prozesslokale Speicherung unveränderlicher Simulationssitzungen |
| Failover-Domänenkern | Parser, Validierung, Shortest Path, Bonsai-Greedy, Failover-Simulation, Suche und Serialisierung |
| JSON über HTTP | Austausch vollständig konsistenter Simulationszustände zwischen Frontend und Backend |

Frontend und Routingkern sind über die API voneinander getrennt. Das Frontend
berechnet keine Routingpfade, sondern bildet die vom Backend gelieferten
Topologie-, Pfad- und Statusdaten ab.

## HTTP-Schnittstellen

| Methode und Pfad | Implementierte Funktion |
|---|---|
| `GET /api/health` | Erreichbarkeit der FastAPI-Anwendung prüfen |
| `POST /api/sessions/import` | Topologiedatei einlesen, eine Sitzung erzeugen und den ersten Routingzustand berechnen |
| `PATCH /api/sessions/{session_id}` | Ziel, Routingstrategie, Metrik oder ausgefallene Kanten aktualisieren und das Ergebnis neu berechnen |
| `POST /api/sessions/{session_id}/critical-failure-search` | Kleinste kritische Ausfallkombination bis zur angegebenen Suchgrenze ermitteln |

Die später hinzugekommenen Endpunkte für Szenarien stehen unter
[Ergänzungen nach der Bachelorarbeit](#ergänzungen-nach-der-bachelorarbeit).

## Validierung und Reproduzierbarkeit

- Importdateien sind auf 10 MiB begrenzt.
- Topologie-, Knoten- und Kantenstrukturen werden vor der Berechnung validiert.
- Unbekannte Zielknoten und Kanten-IDs werden abgewiesen.
- XML-Dateien mit DTD- oder Entity-Deklarationen werden abgewiesen.
- Sitzungsänderungen werden vor der Speicherung vollständig geprüft.
- Topologieelemente, Kandidaten und Gleichstände werden deterministisch
  sortiert.
- Die Bonsai-Zerlegung wird bei reinen Fehlerzustandsänderungen aus der Sitzung
  wiederverwendet.
- Die automatische Ausfallsuche verändert den aktiven Sitzungszustand nicht.

## Automatisierte Nachweise

Für den technischen Referenzstand
`ed3b68c36485f9a14062958832bc3fd9693e3975` wurden am 24. September 2026 folgende
Prüfergebnisse dokumentiert. Die Tabelle ist kein neuer Testlauf des aktuellen
`main`-Standes und kein Beleg für einen einheitlichen Stand aller Studiensitzungen:

| Prüfung | Ergebnis |
|---|---:|
| Python-/Backend-/API-/Routingtests | 52 bestanden |
| Frontend-Logiktests | 15 bestanden |
| JavaScript-Linting mit Oxlint | bestanden |
| Produktions-Build mit Vite | bestanden |

Die Tests decken insbesondere Topologieimport, Shortest Path, Bonsai-Aufbau,
Routing-Trace, Fehlerklassifikation, kritische Ausfallsuche,
Szenarioserialisierung, API-Verhalten, Graph-Viewport und Knotendarstellung ab.

Weitere Nachweise befinden sich in der
[Bonsai-Validierung](docs/BONSAI_VALIDATION.md), der
[HCI-Evaluation](docs/hci/HCI_EVALUATION.md) und der
[Architekturdokumentation](ARCHITECTURE.md).

## Ergänzungen nach der Bachelorarbeit

Stand: 26. November 2026 · Entwicklungszweig `claude/paket-5-bildexport`,
Code-Stand `7cf4166`

Die folgenden Anforderungen kamen nach der Bachelorarbeit hinzu. Sie gehören
nicht zum evaluierten Stand und wurden nicht in einer Benutzerstudie
untersucht. Ihre IDs beginnen mit `WE` (Weiterentwicklung), damit sie sich
nicht mit den Anforderungen der Arbeit vermischen.

| ID | Anforderung | Umsetzung und sichtbares Verhalten | Enthalten in |
|---|---|---|---|
| WE-01 | Knoten einzeln verschieben | Ein Knoten lässt sich mit der linken Maustaste ziehen; Kanten, Routen und Markierungen folgen. „Knotenpositionen zurücksetzen“ stellt die berechnete Anordnung wieder her. Die Positionen sind reine Anzeigedaten; Topologie und Routing bleiben unverändert. Auf dem Entwicklungszweig bleibt ein gezogener Knoten in der sichtbaren Fläche, sein Tooltip erscheint am Knoten, und die Pfeilspitzen der Arboreszenz sind sichtbar. | `main` (`ba4c99a`); Stabilisierung nur auf dem Entwicklungszweig |
| WE-02 | Lesbare Kanten ohne Route | Kanten, die auf keiner angezeigten Route liegen, sind deckend im vorhandenen Grauton gezeichnet. Die Legende erklärt sie als „Kante ohne Route“. | Entwicklungszweig |
| WE-03 | Szenario speichern | „Szenario speichern“ lädt den fachlichen Zustand als JSON-Datei im vorhandenen Szenarioformat 1.0 herunter: Topologie, Zielknoten, Verfahren, Metrik, Ausfälle und die Pfade zum Zeitpunkt des Speicherns. Die aktuelle Einstellung zur Namensanzeige und manuell verschobene Knotenpositionen werden ebenfalls mitgespeichert. Die Szenariodatei kann lokal gespeichert werden; die laufende Sitzung liegt weiterhin nur im Arbeitsspeicher des Backends und geht bei einem Backend-Neustart verloren. Es entsteht keine dauerhaft gespeicherte Serversitzung. Die Anforderung erweitert FA-14 um API und Bedienelement. | Entwicklungszweig |
| WE-04 | Szenario laden | „Szenario laden“ prüft Formatversion, Schema und Inhalt, berechnet alle Ergebnisse im Domänenkern neu und legt eine neue Sitzung an. Gespeicherte Pfade werden nur verglichen; bei einer Abweichung erscheint ein Hinweis. Eine abgewiesene Datei verändert den Zustand nicht und erhält eine verständliche Fehlermeldung. | Entwicklungszweig |
| WE-05 | Graphexport als SVG und PNG | „SVG“ und „PNG“ in der Werkzeugleiste laden ein Bild der gesamten Topologie im aktuellen Zustand herunter, unabhängig von Zoom und Ausschnitt, mit Kopfzeile und Legende. Das SVG ist eigenständig, das PNG mindestens 1600 Pixel breit. Der Export stellt keine Anfrage an die API und berechnet kein Routing. | Entwicklungszweig |
| WE-06 | Windows-Programm | `FailoverRoutingVisualizer.exe` startet die vorhandene Oberfläche und den vorhandenen Python-Kern in einem eigenen Fenster. Der Server lauscht nur auf `127.0.0.1` und endet mit dem Fenster; ohne WebView2 öffnet sich der Standardbrowser. Python, Node.js und eine Internetverbindung sind zur Laufzeit nicht nötig. | Entwicklungszweig, Testpaket |

### Zusätzliche HTTP-Schnittstellen

| Methode und Pfad | Implementierte Funktion |
|---|---|
| `GET /api/sessions/{session_id}/scenario` | aktuellen Zustand der Sitzung als Szenario ausgeben |
| `POST /api/sessions/{session_id}/scenario` | wie `GET`, zusätzlich mit dem Ansichtszustand aus der Oberfläche |
| `POST /api/sessions/import-scenario` | Szenariodatei prüfen, Ergebnisse neu berechnen und als neue Sitzung anlegen |

### Zusätzliche Validierung

- Szenariodateien sind auf 10 MiB begrenzt.
- Gelesen wird nur die Formatversion „1.0“; eine fehlende oder andere Version
  wird mit eigener Meldung abgewiesen.
- Nicht endliche Zahlen und übertief verschachtelte Dateien werden abgewiesen.
- Anzeigepositionen für unbekannte Knoten und Werte jenseits von ±100 000
  Einheiten werden beim Speichern und beim Laden abgewiesen.

### Automatisierte Nachweise der Weiterentwicklung

Für den Code-Stand `7cf416607d83453f856b6e3ba5299f3f47f04241` wurden am
26. November 2026 folgende Ergebnisse dokumentiert. Die Tabelle zum Stand der
Arbeit oben bleibt davon unberührt.

| Prüfung | Ergebnis |
|---|---:|
| Python-/Backend-/API-Tests | 128 bestanden |
| Frontend-Logiktests | 58 bestanden |
| Browserprüfungen in Chromium | 113 von 113 bestanden |
| JavaScript-Linting mit Oxlint | bestanden |
| Produktions-Build mit Vite | bestanden |
| Windows-Runner von GitHub, Lauf Nr. 8: Build, Selbsttest, Launcher-Tests, blockierende Teile des Fenstertests mit Szenario und Bildexport, Betrieb bei gesperrtem Internetzugang | bestanden |

Der nicht blockierende Teil des Fenstertests zum Windows-Dialog „Speichern
unter“ ist nicht bestanden; das Speichern über diesen Dialog ist damit nicht
automatisiert belegt. Manuelle Rückmeldungen und weitere Grenzen stehen im
[Prüfbericht](docs/weiterentwicklung/PRUEFBERICHT.md) und in der
[Übergabe](docs/weiterentwicklung/UEBERGABE.md).
