# Paket 1: Kantenlesbarkeit

Stand: 25. November 2026 · Zweig `claude/paket-1-kantenlesbarkeit`
Baut auf `claude/basis-fehlerbehebungen` auf, keine Abhängigkeit von anderen
Paketen.

## Problem

Kanten, die auf keiner Route liegen, wurden mit `#31394d` und 35 % Deckkraft auf
dem Flächenhintergrund `#131720` gezeichnet, rechnerisch ein Kontrast von
1,14:1. Mit „Keine Route hervorheben“ betrifft das alle Kanten, die
Verbindungen der Topologie sind dann kaum zu erkennen. Im Normalfall betrifft es
die Kanten, die bei einem Ausfall als Ausweichweg in Frage kommen. Die Legende
erklärte die graue Kante nicht.

## Umsetzung

Kanten ohne Route verwenden jetzt den in der Oberfläche schon vorhandenen
Grauton `#64708a` und werden deckend gezeichnet (`EDGE_IDLE` in
`src/styles/sharedStyles.js`). Die Legende erhält den Eintrag „Kante ohne
Route“ im vorhandenen Stil. Strichstärke, Linienart und alle übrigen Farben
bleiben gleich: Grün ist die aktuelle Route, Violett die Route vor dem Ausfall
beziehungsweise die Arboreszenz, Rot gestrichelt die ausgefallene Kante.

Der Kontrast zum Hintergrund steigt von 1,14:1 auf 3,61:1. Als Richtwert dient
die Mindestanforderung 3:1 für grafische Objekte aus WCAG 2.1, Erfolgskriterium
1.4.11. Grün (13,23:1), Violett (6,79:1) und Rot (5,17:1) bleiben unverändert.

## Vorher und nachher

Die Aufnahmen zeigen den Stand des Pakets, also noch ohne spätere Änderungen
wie die Schaltflächen für den Bildexport. Die Bonsai-Aufnahmen wurden später mit
der korrigierten Schreibweise der Legende („Arboreszenz“) neu erzeugt; nur der
Beschriftungstext unterscheidet sich.

50 Knoten, 65 Kanten, „Keine Route hervorheben“:

| Vorher | Nachher |
|---|---|
| ![Vorher](screenshots/paket-1/gross_keine_route_vorher.png) | ![Nachher](screenshots/paket-1/gross_keine_route_nachher.png) |

Kleine Topologie im Bonsai-Modus:

| Vorher | Nachher |
|---|---|
| ![Vorher](screenshots/paket-1/klein_bonsai_vorher.png) | ![Nachher](screenshots/paket-1/klein_bonsai_nachher.png) |

50 Knoten, 96 Kanten, mit Kantenausfällen:

| Vorher | Nachher |
|---|---|
| ![Vorher](screenshots/paket-1/dicht_ausfaelle_vorher.png) | ![Nachher](screenshots/paket-1/dicht_ausfaelle_nachher.png) |

Weitere Paare liegen in `screenshots/paket-1/`: kleine Topologie im
Normalbetrieb und mit Ausfall sowie 50 Knoten mit „Alle Routen“ (65 und 96
Kanten).

## Prüfung

Die Browserprüfung `tests/browser/checks/20-kanten.cjs` lief vor und nach der
Änderung mit demselben Skript. Drei Prüfungen schlugen vorher fehl und
bestehen jetzt: K-1 (Kontrast der Kante ohne Route mindestens 3:1, vorher
1,14:1, nachher 3,61:1), K-5 (die Legende erklärt die graue Kante) und K-7
(in der dichten Topologie erreichen alle 47 Kanten ohne Route 3:1). Vorher wie
nachher bestehen K-2 (aktuelle Route bleibt grün und kontraststärker als
Grau), K-3 (ausgefallene Kante bleibt rot gestrichelt), K-4 (Kante ohne Route
ist durchgezogen und damit von der Ausfalllinie unterscheidbar) und K-6
(Arboreszenzpfeile bleiben im Bonsai-Modus vorhanden). Dazu prüft
`tests/frontend/edgeContrast.test.js`, dass der Kontrast mindestens 3:1 beträgt
und Routen- sowie Ausfallfarben kontraststärker bleiben als Grau. Die
Kontrastwerte sind aus der im Browser tatsächlich gezeichneten Farbe und
Deckkraft berechnet.

## Grenzen

Nicht belegt ist, ob Nutzende Kanten jetzt schneller finden oder Aufgaben
besser lösen; es gab keine Prüfung mit Personen. Die großen Topologien sind
künstlich erzeugt, Atlanta und Germany50 liegen nicht im Repository und waren
aus der Prüfumgebung nicht abrufbar. In der dichten Topologie werden die grauen
Kanten zwischen eng liegenden Knoten deutlicher sichtbar; die Routen bleiben in
den Aufnahmen klar dominant, ob das als unruhiger empfunden wird, ist nicht
untersucht. Farbfehlsichtigkeit wurde nicht gesondert geprüft, Grau und Rot
unterscheiden sich aber zusätzlich durch die Linienart. Die Pfeilspitzen der
Arboreszenz liegen unter den Knotenkreisen; das ist unabhängig von diesem Paket
und wird in Paket 2 behandelt.
