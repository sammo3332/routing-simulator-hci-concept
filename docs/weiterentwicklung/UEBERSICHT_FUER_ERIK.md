# Übersicht für Erik

Failover Routing Visualizer · Weiterentwicklung nach der Bachelorarbeit ·
Stand: 29. November 2026

Nach der Abgabe habe ich den Visualizer an fünf Stellen weiterentwickelt. Drei
Punkte gehen, soweit ich mich erinnere, auf Rückmeldungen aus der
Abschlusspräsentation zurück (graue Kanten, Knoten verschieben, Bildexport),
einer auf einen besprochenen Anwendungsfall (Szenarien), und das
Windows-Programm war mein eigener Wunsch. Am abgegebenen Stand habe ich nichts
verändert: Die Referenzstände der Arbeit sind gesichert, und `main` hat
denselben Code wie vorher.

Vier der fünf Punkte lassen sich direkt im Browser ausprobieren, ohne Anmeldung
und ohne Installation:
[routing-simulator-weiterentwicklung.onrender.com](https://routing-simulator-weiterentwicklung.onrender.com/).
Die Demo ist ein eigener Dienst und oben als „Weiterentwicklung nach der
Abgabe“ gekennzeichnet. Das Windows-Programm gibt es separat. In der
ursprünglichen Webanwendung ist von den fünf Punkten nur das Verschieben
einzelner Knoten enthalten, noch ohne die Korrekturen aus Punkt 2.

## 1. Graue Kanten besser sichtbar

Kanten ohne Route waren so dunkel und durchscheinend gezeichnet, dass sie sich
auf einem Beamer kaum erkennen ließen. Bei „Keine Route hervorheben“ betraf das
die ganze Topologie. Jetzt sind sie deckend und heller gezeichnet, in einem Grau,
das es in der Oberfläche schon gab, und die Legende erklärt sie als „Kante ohne
Route“. Den Unterschied sieht man am besten mit `synthetic_50_nodes.json` und
„Keine Route hervorheben“.

| Vorher | Nachher |
|---|---|
| <img src="screenshots/paket-1/gross_keine_route_vorher.png" width="220" alt="50 Knoten mit „Keine Route hervorheben“, vorher"> | <img src="screenshots/paket-1/gross_keine_route_nachher.png" width="220" alt="50 Knoten mit „Keine Route hervorheben“, nachher"> |

## 2. Knoten verschieben

Einzelne Knoten ließen sich schon in `main` verschieben, aber mit drei
Schwächen: Man konnte sie aus der Zeichenfläche hinausziehen, der Tooltip eines
weit verschobenen Knotens erschien an der falschen Stelle, und die Pfeilspitzen
der Arboreszenz verschwanden unter dem Knoten. Das ist behoben. Gut zu sehen ist
es mit `bonsai_routing_failure.json` und „Bonsai (Greedy)“: einen Knoten ziehen
und mit „Knotenpositionen zurücksetzen“ wieder zurückholen.

## 3. Szenarien speichern und laden

Ein besprochener Anwendungsfall war, eine Konfiguration weiterzugeben und auf
einem anderen Rechner mit denselben Einstellungen und Ausfällen zu öffnen.
Bisher ging der Zustand beim Schließen verloren. Jetzt schreibt „Szenario
speichern“ Topologie, Zielknoten, Verfahren, Metrik und Ausfälle in eine
JSON-Datei, dazu die Namensanzeige und verschobene Knotenpositionen, und
„Szenario laden“ stellt das wieder her. Die Ergebnisse stehen nicht in der
Datei, sondern werden beim Laden neu berechnet. Zum Ausprobieren: Topologie
laden, eine Kante ausfallen lassen, speichern, die Seite neu laden und die Datei
wieder öffnen.

## 4. Ein Windows-Programm

Das war mein eigener Wunsch: Ich wollte das Werkzeug per Doppelklick starten
können, ohne zwei Terminals und ohne Internetverbindung.
`FailoverRoutingVisualizer.exe` öffnet die Oberfläche in einem eigenen Fenster.
Python und Node.js sind dafür nicht nötig, und der lokale Server ist nur vom
eigenen Rechner aus erreichbar. Das Programm ist nicht signiert, Windows kann
deshalb warnen, und der Download von GitHub braucht eine Anmeldung
([Anleitung](../../README.md#windows-testpaket)).

## 5. Graph als PNG oder SVG exportieren

Bisher blieb nur ein Bildschirmfoto, das lediglich den sichtbaren Ausschnitt
samt Bedienelementen zeigt. Die Schaltflächen „SVG“ und „PNG“ über dem Graphen
speichern jetzt ein Bild der gesamten Topologie im aktuellen Zustand, mit
Kopfzeile und Legende und unabhängig vom Zoom. Beim Bildexport wird das Routing
nicht neu berechnet. Zum Ausprobieren: Topologie laden, stark hineinzoomen und
„PNG“ klicken.

<img src="bildexport-beispiele/bonsai-ausfall.png" width="280" alt="Exportiertes Bild: Bonsai-Topologie mit einem Ausfall, Kopfzeile und Legende">

## Zur Demo

Der kostenlose Dienst startet nach einer Pause langsamer. Sitzungen liegen nur
im Arbeitsspeicher des Servers und gehen mit der Zeit verloren; ein gespeichertes
Szenario lässt sich danach wieder laden. Dateien dürfen höchstens 1 MiB groß
sein, eine Topologie höchstens 300 Knoten und 1000 Kanten haben, und die
Ausfallsuche bricht nach 20 Sekunden ohne Ergebnis ab. Bitte keine
vertraulichen Daten hochladen. Testdateien liegen in
[`tests/fixtures/`](https://github.com/sammo3332/routing-simulator-hci-concept/tree/demo/weiterentwicklung/tests/fixtures),
der Code der Demo auf dem Zweig
[`demo/weiterentwicklung`](https://github.com/sammo3332/routing-simulator-hci-concept/tree/demo/weiterentwicklung).

## Was geprüft ist und was offen bleibt

Die automatischen Tests laufen ohne Fehler, auch gegen die Demo. Das
Windows-Programm habe ich außerdem selbst auf meinem Windows-Rechner
ausprobiert: Start, Szenario speichern und nach einem Neustart wiederherstellen,
Laden und Neuberechnung ohne Internet sowie SVG und PNG speichern und öffnen,
auch ohne Internet. Das hat funktioniert. Windows-Version und genaue
Programmdatei habe ich nicht notiert; eine umfassende Abnahme war das nicht.

Mit Nutzenden habe ich die neuen Funktionen nicht untersucht, die Ergebnisse der
Benutzerstudie beziehen sich auf den damals untersuchten Stand. Offen sind
außerdem eine automatisierte Prüfung des Windows-Dialogs „Speichern unter“,
Windows 10 und 11 auf einem Arbeitsplatzrechner, andere Browser als Chromium und
WebView2 sowie eine Szenariodatei auf einem zweiten Rechner. Bekannte Schwächen,
etwa bei sehr großen Topologien und bei der Absicherung des lokalen Servers im
Windows-Programm, sind nicht behoben. Die Einzelheiten stehen im
[Prüfbericht](PRUEFBERICHT.md), einen Überblick über alle Zweige gibt die
[Übergabe](UEBERGABE.md).
