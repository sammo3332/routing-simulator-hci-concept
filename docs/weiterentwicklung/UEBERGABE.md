# Übergabe: Stand der Weiterentwicklung

Stand: 29. November 2026

Dieses Dokument fasst zusammen, was vorliegt, wie die Teile zusammenhängen und
was offen ist. Belege und Einzelheiten stehen im [Prüfbericht](PRUEFBERICHT.md)
und in den Paketdokumenten. Eine kurze Übersicht für Erik (was sich geändert
hat, wie es sich ausprobieren lässt, was geprüft ist) steht in
[UEBERSICHT_FUER_ERIK.md](UEBERSICHT_FUER_ERIK.md).

Die Weiterentwicklung nach der Bachelorarbeit besteht aus fünf Paketen auf
eigenen Zweigen (Abschnitte 1 und 2). Auf `claude/docs-weiterentwicklung` sind
README, `ARCHITECTURE.md`, `REQUIREMENTS.md`, die Windows-Anleitung und die
Übersicht für Erik an den Stand von Paket 5 angepasst (27. November 2026); der
Code entspricht dort unverändert `7cf4166`.

Auf `demo/weiterentwicklung` läuft seit dem 29. November 2026 eine öffentliche
Demo: https://routing-simulator-weiterentwicklung.onrender.com/ (eigener
Render-Dienst, kostenloser Tarif, gekennzeichnet als „Weiterentwicklung nach der
Abgabe“). Im Browser lassen sich vier der fünf Weiterentwicklungen ausprobieren;
das Windows-Programm gibt es separat (Abschnitt 4). Der Zweig enthält zusätzlich
Schutzgrenzen (Dateigröße, Topologiegröße, Sitzungen, Zeitgrenze der
Ausfallsuche) und die Korrektur von A6; Einzelheiten stehen in
[DEPLOYMENT.md](../DEPLOYMENT.md) und im [Prüfbericht](PRUEFBERICHT.md),
Abschnitt 6.

Code und Verhalten von `main` und der Webanwendung aus `main` sind unverändert,
ebenso die Referenzstände der Bachelorarbeit. `main` steht auf `e1ab78f`: Der
Inhalt entspricht `ba4c99a` bis auf eine geänderte Zeile in
`docs/DRAGGABLE_NODES.md`; im Verlauf stehen ein versehentlicher Merge von
Pull Request #10 (`1a9d2d8`) und seine Rücknahme (`53b5573`, Pull Request #11,
Merge `c8af93b`). Von den Paketen ist außer dem Knotenverschieben nichts in
`main`. Die Evaluationsergebnisse der Arbeit beziehen sich auf den damals
untersuchten Stand; keines der Pakete wurde mit Nutzenden geprüft.

## 1. Zweige

Alle Zweige liegen auf GitHub unter
`https://github.com/sammo3332/routing-simulator-hci-concept/tree/<Zweig>`.

| Zweig | Inhalt | Geprüfter Commit |
|---|---|---|
| `main` | Stand der Webanwendung aus `main` | `e1ab78f` (Inhalt wie `ba4c99a`, eine Zeile Dokumentation geändert) |
| `claude/referenz-bachelorarbeit-ed3b68c` | technischer Referenzstand der Arbeit | `ed3b68c` (unverändert) |
| `claude/referenz-vor-weiterentwicklung-99c2962` | letzter Stand vor der Weiterentwicklung | `99c2962` (unverändert) |
| `claude/ausgangsstand-main-ba4c99a` | `main` zu Beginn dieser Arbeit | `ba4c99a` (unverändert) |
| `claude/basis-fehlerbehebungen` | gemeinsame Fehlerbehebungen und Prüfwerkzeug | `8bb6823` |
| `claude/paket-1-kantenlesbarkeit` | Basis + Paket 1 | `62e88d9` |
| `claude/paket-2-knotenverschieben` | Basis + Paket 2 | `bc116ac` |
| `claude/paket-3-szenarien` | Basis + Paket 3 einschließlich Ansichtszustand | `4e21d7d` |
| `claude/paket-3-szenarien-ohne-ansicht` | Basis + Paket 3 ohne Ansichtszustand | `f17fb2e` |
| `claude/paket-4-windows-app` | Basis + Paket 4 | `095a242`, danach nur Dokumentation |
| `claude/integration-gesamtvorschlag` | Basis + alle vier Pakete + Prüfskripte der unabhängigen Prüfung | `439da19`, danach nur Dokumentation |
| `claude/paket-5-bildexport` | Integrationsstand + Korrektur der Speichermeldung + Bildexport + Erweiterung des Fenstertests | Code `7cf4166`, danach nur Dokumentation |
| `claude/docs-weiterentwicklung` | Stand von `claude/paket-5-bildexport` mit überarbeiteter Dokumentation | Code wie `7cf4166`; nur Dokumentation geändert |
| `demo/weiterentwicklung` | Stand von `claude/docs-weiterentwicklung` plus Schutzgrenzen, Zeitgrenze der Ausfallsuche, Korrektur von A6, Kennzeichnung und Render-Konfiguration der Demo; nicht unverändert nach `main` übernehmen (Abschnitt 8) | Code `dcc131d` (`0aebdce` plus Schreibweise „Arboreszenz“, reine Textänderung), danach nur Dokumentation und Bilder. Bereitgestellt ist `80ef22c` (manueller Deploy am 29. November 2026, öffentlich geprüft, Prüfbericht 6). |
| `claude/gallant-fermat-h4hdmg` | Sitzungszweig: Integrationsstand per Merge; zusätzlich aus der ersten Sitzung das frühere Änderungsprotokoll mit seinen Bildschirmfotos und das frühere Prüfskript `tests/browser/interaction-checks.cjs` | Anwendung und Tests wie Integrationszweig; der Unterschied besteht nur aus den genannten Dateien |

Die vollständigen Commit-Kennungen und alle Testzahlen stehen im
[Prüfbericht](PRUEFBERICHT.md), Abschnitt 1.

## 2. Übersicht je Paket

Die Testzahlen je Zweig stehen im [Prüfbericht](PRUEFBERICHT.md), Abschnitt 1.

### Basis (Voraussetzung für alle Pakete)

Zweig `claude/basis-fehlerbehebungen`, aufbauend auf `main` (`ba4c99a`). Drei
Fehlerbehebungen (dieselbe Datei erneut importieren, Mausrad scrollt die Seite
nicht mehr mit, Schreibfehler im Interpretationstext), dazu das
Browser-Prüfwerkzeug und eine Testtopologie mit 50 Knoten. Commits: `c325f7f`
(Fehlerbehebungen), `0f7cecb`, `32f59cd`, `affe3f1` (Prüfwerkzeug), `a860922`,
`8bb6823` (Dokumentation). Keine offenen Punkte. Dokument: [BASIS.md](BASIS.md).

### Paket 1: Kantenlesbarkeit

Zweig `claude/paket-1-kantenlesbarkeit`; baut auf der Basis auf, kein anderes
Paket nötig. Kanten ohne Route im vorhandenen Grauton `#64708a`, deckend
(Kontrast 3,61:1 statt 1,14:1), dazu der Legendeneintrag „Kante ohne Route“.
Commit: `e06c35e` (Umsetzung und Tests), danach Dokumentation.
Offen: Es wurden nur künstliche große Topologien geprüft (Atlanta und Germany50
liegen nicht im Repository), Farbfehlsichtigkeit wurde nicht gesondert
geprüft. Dokument: [PAKET_1_KANTENLESBARKEIT.md](PAKET_1_KANTENLESBARKEIT.md).

### Paket 2: Knotenverschieben

Zweig `claude/paket-2-knotenverschieben`; baut auf der Basis auf, kein anderes
Paket nötig. Prüfung und Stabilisierung des bereits in `main` enthaltenen
Knotenverschiebens: Knoten bleiben in der sichtbaren Fläche, der Tooltip
erscheint am verschobenen Knoten, die Pfeilspitzen der Arboreszenz sind
sichtbar. Commits: `ee8f3ba` (Stabilisierung), `a4f3f07` (Pfeilspitzen, eine
sichtbare Änderung, getrennt), `bc116ac` (Korrektur aus der unabhängigen
Prüfung), danach Dokumentation. Offen: Knoten lassen sich nicht per
Tastatur verschieben, bei sehr kurzen Kanten bleibt die Pfeilspitze verdeckt,
ein Knoten kann unter der Werkzeugleiste liegen, Touch ist nicht geprüft.
Dokument: [PAKET_2_KNOTENVERSCHIEBEN.md](PAKET_2_KNOTENVERSCHIEBEN.md).

### Paket 3: Szenarien speichern und laden

Zweige `claude/paket-3-szenarien` (vollständig) und
`claude/paket-3-szenarien-ohne-ansicht` (ohne Ansichtszustand); beide bauen auf
der Basis auf, kein anderes Paket nötig. Der Ansichtszustand nutzt das
Knotenverschieben aus `main`, nicht Paket 2. „Szenario speichern“ und
„Szenario laden“ in der Seitenleiste, dazu die API; Ergebnisse werden beim Laden
immer neu berechnet; verständliche Fehler bei fehlender oder nicht
unterstützter Formatversion und bei ungültigen Dateien; optional Namensanzeige
und verschobene Knoten als Ansichtszustand. Commits: `8b883fc` (API), `a0496c0`
(Oberfläche), `3d3ce76` (Korrekturen aus der unabhängigen Prüfung), `45873d9`, `4e21d7d`
(Ansichtszustand, optional), dazu Dokumentation.
Zusätzlich lief der vollständige Ablauf mit neu gestartetem Backend für beide
Verfahren. Offen: Die Rechenzeit sehr großer Topologien ist nicht begrenzt;
nicht endliche Zahlen im Rumpf einer Anfrage führen zu Serverfehler 500 (auf
`demo/weiterentwicklung` behoben); es wird nur Formatversion 1.0 gelesen; nicht
auf zwei verschiedenen Rechnern geprüft. Die neuen Schnittstellen stehen
inzwischen in `ARCHITECTURE.md` und `REQUIREMENTS.md` (Zweig
`claude/docs-weiterentwicklung`). Dokument:
[PAKET_3_SZENARIEN.md](PAKET_3_SZENARIEN.md).

### Paket 4: Windows-App

Zweig `claude/paket-4-windows-app`; baut auf der Basis auf (nur durch den Zweig:
der Code des Pakets berührt ausschließlich neue Dateien und `.gitignore`), kein
anderes Paket nötig. `FailoverRoutingVisualizer.exe` startet das vorhandene
Backend und die vorhandene Oberfläche in einem eigenen Fenster; der Server
lauscht nur auf `127.0.0.1`, endet mit dem Schließen des Fensters, und es gibt
einen Ausweichweg über den Browser. Commits: `cd78b4e` (Launcher), `533952a`,
`7b7346d`, `4377d5b`, `095a242` (Build und Prüfung unter Windows), `9c25bc5`
(Korrekturen aus der unabhängigen Prüfung), dazu Dokumentation. Offen: nur auf Windows Server 2025 geprüft; Speichern über den
Windows-Dialog nicht belegt (Abschnitt 4); nicht signiert, kein
Installationsprogramm; der Workflow läuft nach einer Übernahme in `main` nicht
automatisch; keine Prüfung der Herkunft von Anfragen an den lokalen Port.
Dokumente: [PAKET_4_WINDOWS_APP.md](PAKET_4_WINDOWS_APP.md) und
[WINDOWS_APP.md](../WINDOWS_APP.md).

### Paket 5: Bildexport und Korrektur der Speichermeldung

Zweig `claude/paket-5-bildexport`, aufgebaut auf dem Integrationsstand. Die
Schaltflächen „SVG“ und „PNG“ in der Werkzeugleiste der Graphansicht erzeugen
ein Bild der gesamten Topologie im aktuellen Zustand (verschobene Knoten,
gewählte Routen- und Arboreszenzanzeige, Ausfälle) mit Kopfzeile und Legende,
unabhängig von Zoom und Ausschnitt. Dazu die Meldung „Download der
Szenariodatei gestartet“ statt „Szenario gespeichert“, denn die Seite kann nur
den Download anstoßen. Commits: `598946d` (Meldungskorrektur), `6b67840`
(Bildexport), `fe3e356` (Fenstertest), `7cf4166` (lange Namen), danach
Dokumentation. Abhängigkeiten: siehe Abschnitt 3; die beiden Commits hängen
nicht voneinander ab. Die Oberfläche war vor und nach der
Änderung in 8 von 8 verglichenen Zuständen identisch. Offen: Speichern-Dialog
von Windows für Bilder nicht automatisiert geprüft (Rückmeldung von Hand ohne
Protokoll, Abschnitt 4); nur Chromium und WebView2; nur dunkle Darstellung; die
bei den Paketen 3 und 4 genannten Befunde bleiben offen. Dokumente:
[PAKET_5_BILDEXPORT.md](PAKET_5_BILDEXPORT.md),
[KORREKTUR_SPEICHERMELDUNG.md](KORREKTUR_SPEICHERMELDUNG.md) und
[PLAN_BILDEXPORT.md](PLAN_BILDEXPORT.md).

## 3. Was lässt sich einzeln übernehmen?

Jeder Paketzweig besteht aus `main`, der Basis und genau einem Paket und wurde
in diesem Zustand geprüft (Abschnitt 2). Daraus folgt:

- Basis und die Pakete 1 bis 4 lassen sich einzeln übernehmen, die Pakete nur
  zusammen mit der Basis. Paket 3 gibt es mit und ohne Ansichtszustand (eigene
  Zweige). Paket 4 wurde zusätzlich auf dem Windows-Runner geprüft und hängt
  technisch nicht von den Korrekturen der Basis ab.
- Paket 2 ohne die Pfeilspitzen: mit `git revert a4f3f07`. Lint und 33
  Frontend-Tests bestanden; Browserprüfungen wurden dafür nicht ausgeführt.
- Jede Kombination aus zwei oder drei Paketen ließ sich ohne Konflikt
  zusammenführen; Lint, Frontend- und Backend-Tests und Build bestanden,
  Browserprüfungen liefen nicht (Prüfbericht, Abschnitt 2). Alle vier Pakete
  zusammen sind der vollständig geprüfte Integrationszweig.
- Meldungskorrektur (Paket 5): hängt von Paket 3 ab; ohne Konflikt auf Paket 3
  in beiden Varianten und auf der Integration, auf den übrigen Zweigen nicht
  anwendbar.
- Bildexport (Paket 5): nur auf dem Integrationsstand. Dort ist er ohne Konflikt
  übertragbar und geprüft; auf Zweigen mit einzelnen Paketen gibt es Konflikte in
  `src/App.jsx`, die nicht gelöst und nicht geprüft wurden. Er hängt funktional
  von Paket 1 (Legende) ab, im Text von den Paketen 2 und 3.

Die vorhandene CI ist für diese Zweige nicht gelaufen: Sie startet nur bei Pull
Requests und auf `main`, und ein Pull Request wurde nicht angelegt. Ihre
Schritte wurden lokal nachgestellt, bis auf den Bau des Container-Images
([Prüfbericht](PRUEFBERICHT.md), Abschnitt 1).

Inhaltliche Berührungspunkte, die keine Abhängigkeit sind:

- Paket 4 erlaubt Downloads im Fenster, damit „Szenario speichern“ aus Paket 3
  dort einen Speichern-Dialog öffnet. Ohne Paket 3 ist das wirkungslos.
- Die Selbsttests von Paket 4 prüfen Szenarien nur, wenn Paket 3 enthalten ist.
- Positionen aus einer Szenariodatei (Paket 3) unterliegen nicht der
  Begrenzung, die Paket 2 beim Ziehen anwendet.

Übernehmen, ausgehend von `main` (Beispiel Paket 1):

```bash
git checkout -b auswahl main
```

```bash
git merge --no-ff origin/claude/paket-1-kantenlesbarkeit
```

Weitere Pakete folgen mit je einem weiteren `git merge --no-ff`. Für den
Gesamtvorschlag genügt `origin/claude/integration-gesamtvorschlag`.

## 4. Windows-Programm

Das Testpaket `FailoverRoutingVisualizer.exe` liegt als Artefakt bei GitHub; es
gibt kein Release und kein Installationsprogramm. Für den Download ist eine
Anmeldung bei GitHub nötig. Drei Programmdateien stammen aus vollständig
erfolgreichen Läufen:

- Aktuell, mit Bildexport und korrigierter Schreibweise: [Windows-App Nr. 9](https://github.com/sammo3332/routing-simulator-hci-concept/actions/runs/46323156994), Stand `8160868` des Zweigs `demo/weiterentwicklung`, 29. November 2026, von Hand ausgelöst. Artefakt [`FailoverRoutingVisualizer-windows`](https://github.com/sammo3332/routing-simulator-hci-concept/actions/runs/46323156994/artifacts/15334657200) (ZIP, rund 20 MB); GitHub löscht es am 27. Februar 2027.
- Mit Bildexport, frühere Schreibweise (alle vier Pakete und Paket 5): [Windows-App Nr. 8](https://github.com/sammo3332/routing-simulator-hci-concept/actions/runs/45839046074), Commit `7cf4166`, 26. November 2026. Artefakt [`FailoverRoutingVisualizer-windows`](https://github.com/sammo3332/routing-simulator-hci-concept/actions/runs/45839046074/artifacts/15126998436) (ZIP, rund 20 MB); GitHub löscht es am 24. Februar 2027.
- Ohne Bildexport (Pakete 1 bis 4): [Windows-App Nr. 6](https://github.com/sammo3332/routing-simulator-hci-concept/actions/runs/45723785015), Commit `439da19`. Artefakt [`FailoverRoutingVisualizer-windows`](https://github.com/sammo3332/routing-simulator-hci-concept/actions/runs/45723785015/artifacts/15073317724) (ZIP, rund 20 MB); GitHub löscht es am 23. Februar 2027. Eine Programmdatei nur mit Paket 4 liegt im [Lauf Nr. 5](https://github.com/sammo3332/routing-simulator-hci-concept/actions/runs/45723755291) (Commit `095a242`).

Prüfsummen, Werkzeugversionen und Ergebnisse stehen im
[Prüfbericht](PRUEFBERICHT.md), Abschnitt 4. Das aktuelle Paket enthält die
korrigierte Schreibweise und die Korrektur A6 des Demo-Zweigs (die Grenzen der
Demo sind im Programm nicht aktiv); die früheren Pakete zeigen in der
Oberfläche noch die frühere, fehlerhafte Schreibweise. Von Hand ausprobiert
wurde bisher nur ein früheres Paket (4.3), das aktuelle ist auf GitHub gebaut
und automatisch geprüft (4.9). Gestartet wird per
Doppelklick; bei der SmartScreen-Warnung führen „Weitere Informationen“ und
„Trotzdem ausführen“ weiter, denn die Datei ist nicht signiert.
Voraussetzungen, Aufrufoptionen und die Buildanleitung stehen in
[WINDOWS_APP.md](../WINDOWS_APP.md).

Geprüft ist auf einem Windows-Runner von GitHub (Windows Server 2025): Start,
eigenes Fenster, Server nur auf `127.0.0.1`, Beenden mit dem Fenster, Ausweichweg
über den Browser, Dateiimport, Routing sowie „Szenario speichern“ und „Szenario
laden“ (mit in der Seite abgefangener Datei), bei der Datei mit Bildexport auch
SVG und PNG, jeweils auch mit gesperrtem Internetzugang. Nicht automatisiert
belegt ist der Windows-Dialog „Speichern unter“ bis zur Datei auf dem
Datenträger; dafür liegt eine Rückmeldung des Autors von Hand ohne Protokoll vor
(Prüfbericht, 4.3). Nicht geprüft sind ein Arbeitsplatzrechner, Windows 10 und
11, SmartScreen, Virenscanner und ein Rechner ganz ohne Netzwerkverbindung. Die
Programmdateien wurden aus der Cloud-Sitzung der Prüfumgebung nicht
heruntergeladen und nicht von Hand gestartet (Prüfbericht, 4 und 4.7).

Beim ersten Start von Hand prüfen:

1. Startet das Programm per Doppelklick, und erscheint das Fenster?
2. Topologie laden, Zielknoten wählen, eine Kante ausfallen lassen.
3. „Szenario speichern“: Liegt nach dem Bestätigen des Dialogs eine Datei mit
   der Endung `.json` im gewählten Ordner? Nach Schließen und Neustart: Stellt
   „Szenario laden“ Topologie, Zielknoten, Verfahren und Ausfälle wieder her?
4. Ist nach dem Schließen im Task-Manager kein Eintrag
   „FailoverRoutingVisualizer“ mehr vorhanden?
5. Nur bei der Datei mit Bildexport: Auf „SVG“ und „PNG“ klicken und jeweils den
   Dialog bestätigen. Liegt eine Datei mit der Endung `.svg` beziehungsweise
   `.png` im gewählten Ordner, und zeigt sie die gesamte Topologie mit Kopfzeile
   und Legende, auch wenn im Programm stark hineingezoomt war?

## 5. Bildexport als PNG oder SVG

Umgesetzt in Paket 5 (Zweig `claude/paket-5-bildexport`). Der Bildexport war
eine vereinbarte Funktion, die bei der Abschlussprüfung der Pakete 1 bis 4
fehlte und als offen gemeldet wurde; zuvor war er in keinem Zweig, Issue oder
Pull Request vorhanden. Beschreibung, Beispiele, Prüfung und Grenzen:
[PAKET_5_BILDEXPORT.md](PAKET_5_BILDEXPORT.md); der ursprüngliche Plan mit den
Abweichungen: [PLAN_BILDEXPORT.md](PLAN_BILDEXPORT.md).

Offen beim Bildexport: die automatisierte Prüfung des Windows-Dialogs
„Speichern unter“ für Bilder (nur eine Rückmeldung von Hand ohne Protokoll,
Abschnitt 4), Firefox und Safari, eine helle Variante für den Druck.

## 6. Unabhängige Prüfung

Ein getrennter Prüflauf hat den integrierten Stand untersucht: kein kritischer,
drei größere und mehrere kleinere Befunde. Alle drei größeren (A1 bis A3) sind
behoben. Offen ist der Teilaspekt A2b, die Rechenzeit sehr großer Topologien;
auf dem Demo-Zweig ist er gemildert. Die vollständige Liste mit Stand und
Nachweis je Befund steht im [Prüfbericht](PRUEFBERICHT.md), Abschnitt 5. Die
Skripte des Prüflaufs liegen unter
[`tests/review/`](../../tests/review/README.md).

## 7. Starten

Entwicklung und Prüfungen starten auf jedem Zweig gleich. Die Python-Umgebung
wird vorher wie im [README](../../README.md#lokal-im-browser) eingerichtet.
Danach: `npm ci`, in zwei Terminals `npm run dev:api` und `npm run dev`, dann
`http://127.0.0.1:5173` öffnen. Geprüft wird mit `npm run test:frontend`,
`python -m pytest -q` und `node tests/browser/run-checks.cjs`; das
Browser-Prüfskript braucht die laufende Anwendung und eine lokale
Playwright-Installation.

## 8. Offene Entscheidungen

1. Welche Pakete werden übernommen (jetzt einschließlich Paket 5), und wann
   nach `main`? Bis dahin bleibt die Webanwendung auf dem Stand von `main`; die
   Weiterentwicklung zeigt unabhängig davon die Demo.
2. Paket 2: mit oder ohne die sichtbar geänderten Pfeilspitzen?
3. Paket 3: mit oder ohne Ansichtszustand?
4. Paket 5 (Bildexport und Meldungskorrektur): übernehmen? Der Bildexport
   lässt sich ohne Konfliktlösung nur auf dem Integrationsstand übernehmen
   (Abschnitt 3); soll er auf einzelne Pakete übertragen werden? Soll zusätzlich
   eine helle Variante für den Druck folgen? Die Meldungskorrektur hängt nur von
   Paket 3 ab.
5. Windows-Programm: Soll der Build nach einer Übernahme auch für `main`
   laufen? Wird eine Signatur oder ein Installationsprogramm gewünscht? Soll
   ein Release angelegt werden, damit die Programmdatei ohne Ablaufdatum
   bereitsteht?
6. Windows-Programm: Das Speichern über den Windows-Dialog ist nicht
   automatisiert belegt (Abschnitt 4). Für Szenarien und für den Bildexport liegt
   je eine Rückmeldung von Hand vor (26. November 2026, ohne Protokoll). Genügt
   die Prüfung von Hand, oder soll das Hilfsskript des Fenstertests weiter
   angepasst werden? Solange es den Dialog nicht bedienen kann, meldet der nicht
   blockierende vierte Teil des Fenstertests in jedem Lauf „nicht bestanden“.
7. Welcher der beiden Referenz-Commits (`ed3b68c` oder `99c2962`) ist der
   abgegebene Stand der Arbeit? Beide sind gesichert.
8. Erledigt: `ARCHITECTURE.md` und `REQUIREMENTS.md` haben auf
   `claude/docs-weiterentwicklung` je einen gekennzeichneten Abschnitt
   „Ergänzungen nach der Bachelorarbeit“; die Teile zum Stand der Arbeit sind
   unverändert.
9. Sollen die offenen Befunde der unabhängigen Prüfung behoben werden
   (Prüfbericht, Abschnitt 5: A2b, A6, A7, A7b, A11, A12, A13, B11, B12, B14,
   B16)? Paket 5 hat A2b, A6, A7, A7b und B12 bewusst nicht bearbeitet. Auf
   `demo/weiterentwicklung` ist A6 behoben, A2b und B16 sind für die Demo
   gemildert (Prüfbericht 6.4); in den Paketzweigen bleiben sie offen.
10. Aus der ersten Sitzung weiterhin offen: weißer Seitenrand von 8 Pixeln mit
    16 Pixeln Überlauf (A11).
11. Der Zweig `claude/pushtest-probe` entstand beim Prüfen der Schreibrechte. Er
    zeigt auf einen Commit des Sitzungszweigs, enthält nichts Eigenes und ließ
    sich aus der Cloud-Sitzung der Prüfumgebung nicht löschen. Soll er auf GitHub
    gelöscht werden?
12. Demo: Wie lange soll sie laufen, und wer aktualisiert sie (in Render über
    „Manual Deploy“)? Soll die Korrektur von A6 (`405c718`) einzeln in die Pakete
    oder nach `main` übernommen werden? `Dockerfile` und `render.yaml` des
    Demo-Zweigs gehören nicht nach `main`: Das `Dockerfile` setzt die
    Kennzeichnung und die Grenzen der Demo, `render.yaml` nennt den Demo-Dienst.
