# Weiterentwicklung des Failover Routing Visualizers

Stand: 29. November 2026

Nach der Abgabe habe ich den Visualizer an fünf Stellen weiterentwickelt. Am
abgegebenen Stand habe ich dabei nichts verändert: Die Referenzstände der Arbeit
sind gesichert, und `main` hat denselben Code wie vorher.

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
Route“. Die Bilder zeigen Germany50 (`germany50.xml`, Ziel Aachen) mit „Keine
Route hervorheben“ vor und nach der Änderung, mit gleichem Fenster, Zoom und
Ausschnitt.

| Vorher | Nachher |
|---|---|
| <img src="screenshots/paket-1/germany50_keine_route_vorher.png" width="280" alt="Germany50 mit „Keine Route hervorheben“, vorher: die grauen Kanten sind kaum zu sehen"> | <img src="screenshots/paket-1/germany50_keine_route_nachher.png" width="280" alt="Germany50 mit „Keine Route hervorheben“, nachher: die Kanten sind deutlich sichtbar"> |

## 2. Knoten verschieben

Einzelne Knoten ließen sich schon in `main` verschieben, aber mit drei
Schwächen: Man konnte sie aus der Zeichenfläche hinausziehen, der Tooltip eines
weit verschobenen Knotens erschien an der falschen Stelle, und die Pfeilspitzen
der Arboreszenz verschwanden unter dem Knoten. Das ist behoben. Gut zu sehen ist
es mit `germany50.xml` und „Bonsai (Greedy)“: zum Beispiel Hannover weit ziehen
und mit „Knotenpositionen zurücksetzen“ wieder zurückholen.

## 3. Szenarien speichern und laden

Bisher ging jeder eingestellte Zustand verloren, sobald man die Seite neu lud
oder das Programm schloss. Wer eine Konfiguration auf einem anderen Rechner mit
denselben Einstellungen und Ausfällen öffnen wollte, musste alles von Hand
nachbauen. Jetzt schreibt „Szenario speichern“ Topologie, Zielknoten, Verfahren,
Metrik und Ausfälle in eine JSON-Datei, dazu die Namensanzeige und verschobene
Knotenpositionen, und „Szenario laden“ stellt das wieder her. Die Ergebnisse
stehen nicht in der Datei, sondern werden beim Laden neu berechnet. Zum
Ausprobieren: `germany50.xml` laden, eine Kante ausfallen lassen, speichern, die
Seite neu laden und die Datei wieder öffnen.

## 4. Ein Windows-Programm

Bisher brauchte der lokale Start Python, Node.js und zwei Terminals. Ich wollte
den Visualizer stattdessen wie ein gewöhnliches Programm benutzen können: per
Doppelklick starten, ohne Terminal und auch ohne Internetverbindung.
`FailoverRoutingVisualizer.exe` öffnet die Oberfläche in einem eigenen Fenster, Python und Node.js sind nicht
nötig, und der lokale Server ist nur vom eigenen Rechner aus erreichbar. Das
Programm ist nicht signiert, Windows kann deshalb warnen, und der Download von
GitHub braucht eine Anmeldung ([Anleitung](../../README.md#windows-testpaket)).

## 5. Graph als PNG oder SVG exportieren

Bisher blieb nur ein Bildschirmfoto, das lediglich den sichtbaren Ausschnitt
samt Bedienelementen zeigt. Die Schaltflächen „SVG“ und „PNG“ über dem Graphen
speichern jetzt ein Bild der gesamten Topologie im aktuellen Zustand, mit
Kopfzeile und Legende und unabhängig vom Zoom. Beim Bildexport wird das Routing
nicht neu berechnet. Zum Ausprobieren: `germany50.xml` laden, zwei Kanten
ausfallen lassen, stark hineinzoomen und „PNG“ klicken. Das Bild unten ist ein
Export davon (ohne Zoom, Ziel Aachen, ausgefallen: Hannover–Bremen, Augsburg–München).

<img src="bildexport-beispiele/germany50-zwei-ausfaelle.png" width="290" alt="Exportiertes Bild: Germany50 mit zwei ausgefallenen Kanten, Kopfzeile und Legende">

## Zur Demo

Der kostenlose Dienst startet nach einer Pause langsamer. Sitzungen liegen nur
im Arbeitsspeicher des Servers und gehen mit der Zeit verloren; ein gespeichertes
Szenario lässt sich danach wieder laden. Dateien dürfen höchstens 1 MiB groß
sein, eine Topologie höchstens 300 Knoten und 1000 Kanten haben, und die
Ausfallsuche bricht nach 20 Sekunden ohne Ergebnis ab. Bitte keine
vertraulichen Daten hochladen. Als Beispiel dient durchgängig `germany50.xml`, die
SNDlib-Topologie aus der Arbeit; sie liegt nicht im Repository. Kleine Testdateien
liegen in
[`tests/fixtures/`](https://github.com/sammo3332/routing-simulator-hci-concept/tree/demo/weiterentwicklung/tests/fixtures),
der Code der Demo auf dem Zweig
[`demo/weiterentwicklung`](https://github.com/sammo3332/routing-simulator-hci-concept/tree/demo/weiterentwicklung).

## Einschränkungen

Die automatischen Tests laufen ohne Fehler, auch gegen die Demo. Das
Windows-Programm habe ich auf meinem eigenen Windows-Rechner ausprobiert, auch
ohne Internet, allerdings an einem früheren Testpaket und ohne Protokoll; eine
umfassende Abnahme war das nicht. Mit Nutzenden habe ich die neuen Funktionen
nicht untersucht, die Ergebnisse der Benutzerstudie beziehen sich auf den damals
untersuchten Stand. Nicht geprüft sind außerdem andere Browser als Chromium,
Windows 10 und 11 auf einem Arbeitsplatzrechner und eine Szenariodatei auf einem
zweiten Rechner. Bekannte Schwächen, etwa bei sehr großen Topologien, sind nicht
behoben. Die Einzelheiten stehen im [Prüfbericht](PRUEFBERICHT.md), einen
Überblick über alle Zweige gibt die [Übergabe](UEBERGABE.md).
