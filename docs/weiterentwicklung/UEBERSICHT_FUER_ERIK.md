# Übersicht für Erik

Failover Routing Visualizer · Weiterentwicklung nach der Bachelorarbeit ·
Stand: 29. November 2026

Nach der Bachelorarbeit wurde der Visualizer an fünf Stellen
weiterentwickelt. Alle fünf lassen sich ohne Anmeldung und Installation in
einer öffentlichen Demo ausprobieren:
**[routing-simulator-weiterentwicklung.onrender.com](https://routing-simulator-weiterentwicklung.onrender.com/)**.
Sie ist ein eigener, als „Weiterentwicklung nach der Abgabe“ gekennzeichneter
Dienst aus dem Zweig
[`demo/weiterentwicklung`](https://github.com/sammo3332/routing-simulator-hci-concept/tree/demo/weiterentwicklung).
In `main` und in der ursprünglichen Webanwendung ist davon nur das Verschieben
einzelner Knoten enthalten, noch ohne die Korrekturen aus Punkt 2. Die
Referenzstände der Arbeit sind unverändert. Die Benutzerstudie bezieht sich
auf den damals untersuchten Stand; die neuen Funktionen wurden nicht mit
Nutzenden geprüft.

**Zur Demo:** Der kostenlose Dienst startet nach einer Pause langsamer;
Sitzungen liegen nur im Arbeitsspeicher, Szenarien daher als Datei speichern.
Grenzen: 1 MiB, 300 Knoten, 1000 Kanten; die Ausfallsuche bricht nach 20 Sekunden
ohne Ergebnis ab. Keine vertraulichen Daten hochladen. Testdateien:
[`tests/fixtures/`](https://github.com/sammo3332/routing-simulator-hci-concept/tree/demo/weiterentwicklung/tests/fixtures).
Das Windows-Programm (Punkt 4) gibt es nur als
[Windows-Testpaket](../../README.md#windows-testpaket).

## 1. Graue Kanten sind besser zu erkennen

In der Abschlusspräsentation kam nach meiner Erinnerung die Rückmeldung, dass
die grauen Kanten über den Beamer kaum zu sehen waren, besonders bei „Keine
Route hervorheben“. Kanten ohne Route sind jetzt deckend in einem helleren,
schon vorhandenen Grau gezeichnet, die Legende nennt sie „Kante ohne Route“.
Am deutlichsten: `synthetic_50_nodes.json` mit „Keine Route hervorheben“.

| Vorher | Nachher |
|---|---|
| <img src="screenshots/paket-1/gross_keine_route_vorher.png" width="240" alt="50 Knoten mit „Keine Route hervorheben“, vorher"> | <img src="screenshots/paket-1/gross_keine_route_nachher.png" width="240" alt="50 Knoten mit „Keine Route hervorheben“, nachher"> |

## 2. Einzelne Knoten lassen sich verschieben

Auch der Wunsch, einzelne Knoten zu verschieben, geht nach meiner Erinnerung
auf die Abschlusspräsentation zurück. Die Funktion war schon in `main`, hatte
aber drei Schwächen: Knoten ließen sich aus der Graphfläche ziehen, der
Tooltip erschien bei weit verschobenen Knoten an der falschen Stelle, und
Pfeilspitzen der Aboreszenz verschwanden unter dem Knoten. Das ist behoben
(`bonsai_routing_failure.json`, „Bonsai (Greedy)“, Knoten ziehen).

## 3. Szenarien lassen sich speichern und wieder laden

Ein besprochener Anwendungsfall war, eine Konfiguration weiterzugeben und auf
einem anderen Rechner mit denselben Einstellungen und Ausfällen zu öffnen. Neu
sind „Szenario speichern“ und „Szenario laden“. Die JSON-Datei enthält
Topologie, Zielknoten, Verfahren, Metrik, Ausfälle, Namensanzeige und manuell
verschobene Knotenpositionen; beim Laden werden alle Ergebnisse neu berechnet.

## 4. Ein Windows-Programm, das auch ohne Internet läuft

Das war mein eigener Ergänzungswunsch: das Werkzeug per Doppelklick starten,
ohne zwei Terminals und ohne Internet. `FailoverRoutingVisualizer.exe` startet
Oberfläche und Python-Kern in einem eigenen Fenster; der lokale Server ist nur
vom eigenen Rechner erreichbar. Es ist nicht signiert (SmartScreen: „Weitere
Informationen“, „Trotzdem ausführen“). Mehr in der
[Windows-Anleitung](../WINDOWS_APP.md).

## 5. Der Graph lässt sich als PNG oder SVG exportieren

Auch ein Bildexport wurde nach meiner Erinnerung in der Abschlusspräsentation
angeregt. Bisher gab es nur Bildschirmfotos des sichtbaren Ausschnitts samt
Bedienelementen. „SVG“ und „PNG“ über dem Graphen laden jetzt ein Bild der
gesamten Topologie im aktuellen Zustand herunter, mit Kopfzeile und Legende,
unabhängig vom Zoom. Beim Bildexport wird das Routing nicht neu berechnet.

<img src="bildexport-beispiele/bonsai-ausfall.png" width="320" alt="Exportiertes Bild: Bonsai-Topologie mit einem Ausfall, Kopfzeile und Legende">

## Was geprüft ist und was nicht

**In der öffentlichen Demo** liefen am 29. November 2026 die Browserprüfungen
des Repositories zu den Punkten 1, 2, 3 und 5 (auch Szenario speichern und
laden, PNG- und SVG-Export): 129 von 129 bestanden, dazu 13 von
13 Prüfungen der Schutzgrenzen. Punkt 4 lässt sich im Browser nicht prüfen.

**Automatisiert** bestanden am Code-Stand
[`7cf4166`](https://github.com/sammo3332/routing-simulator-hci-concept/commit/7cf416607d83453f856b6e3ba5299f3f47f04241)
alle Backend-, Frontend- und Browserprüfungen. Das Windows-Programm wurde im
[Lauf Nr. 8](https://github.com/sammo3332/routing-simulator-hci-concept/actions/runs/45839046074)
auf einem Windows-Server-Rechner von GitHub gebaut und im eigenen Fenster
geprüft, auch bei gesperrtem Internetzugang.

**Von Hand** habe ich auf meinem Windows-Rechner ausprobiert: Start, Szenario
speichern und nach einem Neustart wiederherstellen, Laden und Neuberechnung
ohne Internet sowie SVG und PNG speichern und öffnen, auch ohne Internet. Das
hat funktioniert. Windows-Version und genaue Programmdatei habe ich nicht
notiert; das war keine umfassende Abnahme.

**Offen** sind eine Untersuchung mit Nutzenden, eine automatisierte Prüfung des
Windows-Dialogs „Speichern unter“, Windows 10 und 11 auf einem
Arbeitsplatzrechner, andere Browser als Chromium und WebView2 sowie eine
Szenariodatei auf einem zweiten Rechner. Nicht behoben sind die lokale
Absicherung des Windows-Programms, extreme Koordinaten und der Rechenaufwand
außerhalb der Ausfallsuche; ungültige Zahlen in Anfragen sind auf dem
Demo-Zweig behoben.

Einzelheiten: [Übergabe](UEBERGABE.md), [Prüfbericht](PRUEFBERICHT.md) und die
Paketdokumente [1](PAKET_1_KANTENLESBARKEIT.md),
[2](PAKET_2_KNOTENVERSCHIEBEN.md), [3](PAKET_3_SZENARIEN.md),
[4](PAKET_4_WINDOWS_APP.md) und [5](PAKET_5_BILDEXPORT.md).

