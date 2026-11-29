# Korrektur der Meldung nach „Szenario speichern“

Stand: 26. November 2026 · Zweig `claude/paket-5-bildexport`
Baut auf Paket 3 (Szenarien speichern und laden) auf, hängt aber nicht vom
Bildexport ab.

## Problem

Nach „Szenario speichern“ stand im Ereignisprotokoll und in der Statuszeile
„Szenario gespeichert: <Datei> (…)“, im Protokoll in Grün. Die Seite löst aber
nur einen Download aus. Ob danach eine Datei auf dem Datenträger liegt,
entscheidet der Browser; im Windows-Programm lässt sich der Dialog „Speichern
unter“ sogar abbrechen. Davon erfährt die Seite nichts, die Meldung behauptete
also mehr, als sie wissen kann.

## Änderung

Geändert ist eine Zeile in `src/hooks/useRoutingSimulator.js` (Funktion
`saveScenario`). Der Text lautet jetzt „Download der Szenariodatei gestartet:
<Datei> (<Kurzbeschreibung>).“, und der Eintrag ist eine Information (graue
Protokollzeile) statt eines Erfolgs (grün), denn Grün hieße „erfolgreich
abgeschlossen“. Unverändert bleiben die Beschriftung „Szenario speichern“, die
Fehlermeldung „FEHLER: Szenario nicht gespeichert. …“ (sie stimmt, weil dann
nichts zum Download bereitsteht) sowie Dateiinhalt, Dateiname und Ablauf.

Statuszeile und Ereignisprotokoll nach „Szenario speichern“ mit
`bonsai_routing_failure.json`, vorher (Stand `aaf4bd6`) und nachher:

![Meldung vorher](screenshots/paket-5/meldung_vorher.png)

![Meldung nachher](screenshots/paket-5/meldung_nachher.png)

## Prüfung, Abhängigkeiten, Grenzen

Die Browserprüfung S-3b in `tests/browser/checks/40-szenario.cjs` erwartet
„Download der Szenariodatei gestartet“ in Statuszeile und Protokoll und das
Wort „gespeichert“ in keiner von beiden. Sie schlägt am Stand davor fehl und
besteht mit der Änderung; die Gruppe besteht mit 24 von 24.

Die Meldung entsteht in Paket 3. Der Bildexport verwendet dieselbe
Unterscheidung (siehe [PAKET_5_BILDEXPORT.md](PAKET_5_BILDEXPORT.md)), aber
keinen gemeinsamen Code, beide Änderungen liegen in getrennten Commits. Geprüft
wurde der Wortlaut in der Oberfläche, nicht, wie Nutzende die Meldung
verstehen; eine verbesserte Gebrauchstauglichkeit ist nicht belegt.
