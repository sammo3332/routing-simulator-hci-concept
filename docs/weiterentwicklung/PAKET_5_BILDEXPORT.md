# Paket 5: Bildexport als SVG und PNG

Stand: 26. November 2026 · Zweig `claude/paket-5-bildexport`
Baut auf `claude/integration-gesamtvorschlag` auf (Stand `aaf4bd6`, Code wie
`439da19`).

Dieses Dokument beschreibt den Bildexport. Die Korrektur der Speichermeldung
steht getrennt in [KORREKTUR_SPEICHERMELDUNG.md](KORREKTUR_SPEICHERMELDUNG.md),
der Plan, auf dem die Umsetzung beruht, in
[PLAN_BILDEXPORT.md](PLAN_BILDEXPORT.md). Der Bildexport lässt sich in der
öffentlichen Demo ausprobieren, das Windows-Programm nicht.

## In einfachen Worten

Neben den Zoom-Schaltflächen über dem Graphen gibt es jetzt zwei weitere, „SVG“
und „PNG“. Ein Klick lädt ein Bild der gesamten Topologie herunter, so wie sie
gerade eingestellt ist: mit den verschobenen Knoten, den gewählten Routen, den
Pfeilen der Arboreszenz und den ausgefallenen Kanten. Über dem Bild stehen
Topologie, Zielknoten, Routingverfahren und Zahl der Ausfälle, darunter die
Legende. Es ist egal, wie weit gerade hineingezoomt ist.

Das Programm zeichnet dafür keinen zweiten Graphen. Es kopiert die Zeichnung,
die auf dem Bildschirm steht, entfernt alles, was nur zum Bedienen da ist
(unsichtbare Klickflächen, Tooltip, Auswahlmarkierung, Zoom), und setzt
Kopfzeile und Legende dazu. Das PNG entsteht, indem der Browser dieses SVG auf
eine Zeichenfläche malt. Es wird nichts neu berechnet und kein Server gefragt.

Wichtig: Das Programm kann nur den Download anstoßen. Ob die Datei danach auf
der Festplatte liegt, entscheidet der Browser oder im Windows-Programm der
Speichern-Dialog. Deshalb steht im Ereignisprotokoll „Download der SVG-Datei
gestartet“ und nicht „gespeichert“.

## Problem

Wer ein Bild des Graphen für eine Arbeit oder eine Besprechung brauchte, war auf
Bildschirmfotos angewiesen. Die zeigen nur den sichtbaren Ausschnitt in der
aktuellen Fenstergröße und enthalten Bedienelemente, Tooltip und Fokusrahmen. Ein
Szenario als JSON zu speichern ist kein Bildexport.

## Festlegungen vor der Umsetzung

Die Festlegungen des Autors vom 26. November 2026 stehen in
[PLAN_BILDEXPORT.md](PLAN_BILDEXPORT.md), und alle sind umgesetzt: gesamte
Topologie unabhängig von Zoom und Ausschnitt (E-18, E-19), bestehende
Farbbedeutungen und passende Legende (E-8, E-9), knappe Kopfzeile (E-10), keine
Bedienelemente, Tooltips und Fokusrahmen im Bild (E-4, E-34), eigenständiges SVG
(E-3), PNG mindestens 1600 Pixel breit (E-11), zwei Schaltflächen im
vorhandenen Stil bei bedienbarer Werkzeugleiste (E-2, E-30), keine Änderung von
Zustand und Ansicht und keine Routingberechnung (E-16). Verwendet werden nur
vorhandene Browserfunktionen (`cloneNode`, `getBBox`, `XMLSerializer`,
`canvas`).

## Umsetzung

### Bedienung und Inhalt

Am Ende der Werkzeugleiste „Graphansicht steuern“ stehen zwei Schaltflächen im
Stil der vorhandenen: „SVG“ lädt eine Vektorgrafik herunter, „PNG“ ein Bild von
mindestens 1600 Pixel Breite. Tooltip und Beschriftung für Hilfstechnik nennen
die Aktion. Während einer Berechnung sind beide gesperrt, damit kein
Zwischenstand exportiert wird; ohne geladene Topologie gibt es die
Werkzeugleiste gar nicht. Der Dateiname lautet
`graph-<Topologie>-<Datum>-<Uhrzeit>.svg` beziehungsweise `.png`. Das
Ereignisprotokoll und die Statuszeile melden `Download der SVG-Datei gestartet:
<Datei>.` beziehungsweise `Download der PNG-Datei gestartet: <Datei> (1760 ×
1104 Pixel).`, bei einem Fehler `FEHLER: PNG-Bild nicht erzeugt. <Grund>`.

Die Kopfzeile des Bildes nennt „Failover Routing Visualizer“, Topologie,
Zielknoten, Routingverfahren (bei „Kürzester Pfad“ mit Metrik) und die Zahl der
Ausfälle, bei Bonsai zusätzlich die gezeigte Arboreszenz und, wenn nicht alle
Routen zu sehen sind, die Routenanzeige. Darunter stehen die Zeichnung der
Ansicht mit Namen nach der Option „Namen“ und die Legende mit denselben
Einträgen, Farben und Bezeichnungen wie unter dem Graphen. Nicht im Bild sind
Klickflächen, Tooltip, die hellblaue Auswahlmarkierung der zuletzt gewählten
Kante, Zoom und Verschiebung, Fokusrahmen und Seitenleiste. Die Namen richten
sich nach der Option „Namen“ und nicht nach dem Zoom; Namen über 80 Zeichen
werden im Bild mit „…“ gekürzt, die Ansicht zeigt weiterhin den vollen Namen.

### Technik

Die Zeichnung der Ansicht (`<g data-graph-scene>`) wird mit `cloneNode` kopiert,
die Ansicht selbst bleibt unverändert (E-16). Aus der Kopie fallen Elemente mit
`data-export="skip"`, der Zoom (`transform`), Attribute der Bedienung und je nach
Option die Namen unwichtiger Knoten. Am Zeichencode der Ansicht ändern sich nur
einige wirkungslose `data-export*`-Attribute in `src/App.jsx` und die Legende,
die jetzt aus der gemeinsamen Liste in `graphLegend.js` gezeichnet wird, mit
gleicher Ausgabe. `composeGraphImage` (eine reine Funktion) setzt Kopfzeile,
Zeichnung und Legende auf den Hintergrund; Legendensymbole sind Vektorformen
statt Schriftzeichen. Das SVG wird mit `XMLSerializer` serialisiert, von in XML
1.0 unzulässigen Zeichen bereinigt und enthält keine Verweise nach außen, keine
Skripte und keine Schriftdatei (Schrift: `system-ui` mit Ersatzliste). Für das
PNG wird das SVG als Bild geladen und auf eine `canvas` gemalt, mindestens
zweifach und 1600 Pixel breit, höchstens 8192 Pixel je Seite und 48 Millionen
Pixel; `canvas.toBlob` liefert die Datei. Der Download läuft wie bei „Szenario
speichern“ über einen Link mit `download`.

Es gibt keine neue Abhängigkeit und keine Änderung am Backend. Die gebaute
Oberfläche wächst von 244,4 kB (gzip 76,5 kB) auf 254,8 kB (gzip 80,6 kB). Neu
oder geändert sind `src/utils/graphImageExport.js`, `src/utils/imageExport.js`,
`src/utils/graphLegend.js`, `src/components/GraphZoomControls.jsx`,
`src/App.jsx` und eine Zeile in `src/hooks/useRoutingSimulator.js`.

## Vorher und nachher

Sichtbar ändert sich die Werkzeugleiste um zwei Schaltflächen, alles andere in
der Oberfläche bleibt gleich. Die Aufnahmen zeigen den Stand dieses Pakets;
Werkzeugleiste bei 1440, 900 und 700 Pixel Breite, vorher und nachher:

| Breite | vorher | nachher |
|---|---|---|
| 1440 px | ![](screenshots/paket-5/werkzeugleiste_vorher_1440.png) | ![](screenshots/paket-5/werkzeugleiste_nachher_1440.png) |
| 900 px | ![](screenshots/paket-5/werkzeugleiste_vorher_900.png) | ![](screenshots/paket-5/werkzeugleiste_nachher_900.png) |
| 700 px | ![](screenshots/paket-5/werkzeugleiste_vorher_700.png) | ![](screenshots/paket-5/werkzeugleiste_nachher_700.png) |

Gemessen (E-30 und Messung am Stand davor): Bei 1440 und 900 Pixel Breite bleibt
die Werkzeugleiste einzeilig und wächst von 457 × 40 auf 550 × 40 Pixel, bei 700
Pixel (2 Zeilen, 353 × 73) und 560 Pixel (3 Zeilen, 213 × 106) ändert sich
nichts. Die Beschriftungen sind bewusst kurz: Mit „SVG-Bild“ wäre die
Werkzeugleiste bei 900 Pixel von einer auf zwei Zeilen gewachsen.

Dass die Oberfläche außerhalb der Werkzeugleiste unverändert ist, belegt
`tests/browser/dom-identity.cjs`: Es lädt die Anwendung vor und nach der
Änderung in acht Zuständen (kleine Topologie, Bonsai, hervorgehobene Route, ohne
Route, alle Namen, gezoomt, große und dichte Topologie) und vergleicht Graph,
Legende, Werkzeugleiste, Seitenleiste und sichtbaren Text Zeichen für Zeichen.
Alle 8 Zustände sind identisch, abgesehen von den `data-export*`-Attributen und
den zwei Schaltflächen.

## Beispiele

Zwei Beispiele sind aus der Oberfläche heruntergeladen (Dateien in
[`bildexport-beispiele/`](bildexport-beispiele/)); die Ansicht daneben zeigt
denselben Zustand. Das erste zeigt Bonsai mit Routingfehler trotz physischer
Verbindung (`bonsai_routing_failure.json`, Kante A–T ausgefallen, Arboreszenz T1;
[SVG](bildexport-beispiele/bonsai-ausfall.svg),
[PNG](bildexport-beispiele/bonsai-ausfall.png)), das zweite kürzesten Pfad auf
der dichten Topologie mit zwei Ausfällen (50 Knoten, 96 Kanten, acht umgeleitete
Knoten, alle erreichbar; [SVG](bildexport-beispiele/kuerzester-pfad-zwei-ausfaelle.svg),
[PNG](bildexport-beispiele/kuerzester-pfad-zwei-ausfaelle.png)). Das Bonsai-Beispiel
und seine Ansicht wurden nach der Korrektur der Schreibweise („Arboreszenz“) in
der Oberfläche neu erzeugt; im SVG unterscheiden sich nur drei Wörter, im PNG nur
der Beschriftungstext. Das zweite Beispiel enthält das Wort nicht.

| Export (PNG) | Ansicht |
|---|---|
| ![Export Bonsai](bildexport-beispiele/bonsai-ausfall.png) | ![Ansicht Bonsai](screenshots/paket-5/ansicht_bonsai-ausfall.png) |
| ![Export kürzester Pfad](bildexport-beispiele/kuerzester-pfad-zwei-ausfaelle.png) | ![Ansicht kürzester Pfad](screenshots/paket-5/ansicht_kuerzester-pfad-zwei-ausfaelle.png) |

## Prüfung

### Zahlen am Code-Stand `7cf4166`

Alle Prüfungen liefen unter Linux (Python 3.13, Node.js 22, Chromium 158
headless, 1440 × 900) gegen den Produktions-Build. Lint und Build bestanden,
`npm run test:frontend` ergab 58 von 58 Tests (41 vorher, 17 neu in
`tests/frontend/imageExport.test.js`), `python -m pytest -q` 128 von 128 (120
vorher, 8 neu für den Fenstertest in `tests/test_desktop_launcher.py`) und
`node tests/browser/run-checks.cjs <Adresse>` 113 von 113 (77 vorher, dazu S-3b
und die 35 neuen E-1 bis E-35 in `checks/50-bildexport.cjs`). Dieselben
Browserprüfungen bestanden in einem Netzwerk-Namespace nur mit `lo`
([Prüfbericht](PRUEFBERICHT.md), 3.1), dazu der Selbsttest des Launchers (11
Prüfungen, öffentlicher Host nicht erreichbar); `dom-identity.cjs` fand 8 von 8
Zuständen identisch. Selbsttests des Launchers zählen je nach Stand und Umgebung
verschieden viele Einzelprüfungen (9 in Paket 4 ohne Szenarien, 11 unter Linux
ohne Netzwerkschnittstelle, 12 unter Windows am Stand `7cf4166`); sie sind im
Prüfbericht, 4.2, aufgeführt. Zu den Commits: `598946d` (Meldung) ergänzt S-3b,
`6b67840` (Export) die Gruppe 50 mit E-1 bis E-34, 15 Frontend-Tests und
`dom-identity.cjs`, `fe3e356` (Fenstertest) 8 Backend-Tests, `7cf4166` (lange
Namen) E-35 und 2 Frontend-Tests.

Die Browserprüfungen öffnen die erzeugten Dateien, statt sie nur anzulegen. Das
SVG wird als eigenständiges Dokument geladen (Inhaltstyp `image/svg+xml`, kein
Parserfehler, kein Netzwerkzugriff) und als XML geparst. Das PNG wird dekodiert
und Pixel für Pixel ausgewertet: Signatur, Größe, undurchsichtig, Hintergrund,
Farben von Routen, Ausfällen, Ziel und Arboreszenz. Ein Rahmen von 8 Pixeln um
das PNG enthält nur Hintergrund und Trennlinien, ein abgeschnittener Name träfe
ihn. Vom SVG in PNG-Größe gerendert, weichen weniger als 2 % der Pixel ab
(gemessen: 0,0002 %). Linien, Farben, Strichmuster, Pfeile, Ausfallmarkierungen,
Knoten, Namen und Legende im SVG gleichen der Ansicht (E-5, E-6, E-9), für
Bonsai und kürzesten Pfad, hervorgehobene und ausgeblendete Routen sowie
kleine, große (50 Knoten, 65 Kanten) und dichte Topologie (96 Kanten). Bei 600 %
Zoom mit verschobenem Ausschnitt ist das SVG Zeichen für Zeichen gleich dem
Export bei Standardansicht (E-18). Der Export ändert den DOM nicht, löst keine
Anfrage an `/api/` aus und fügt dem Ereignisprotokoll genau eine Zeile hinzu
(E-16, E-17). Sonderzeichen in Namen ergeben gültiges XML (E-33), und ein
Tooltip oder Fokusrahmen gelangt nicht ins Bild (E-34).

Als Gegenproben wurden vier absichtliche Fehler in den Export eingebaut (Zoom
nicht entfernt, Breite der gewählten Kante nicht zurückgesetzt, unwichtige
Namen nicht entfernt, Klickflächen und Auswahlmarkierung nicht entfernt); die
Prüfungen erkannten alle und die Fehler wurden zurückgenommen. S-3b schlägt am
Stand vor der Meldungskorrektur fehl. Die 29 Szenariodateien der unabhängigen
Prüfung (`tests/review/files/ui_*.json`) ergaben jeweils gültiges SVG und
dekodierbares PNG. Dabei fiel auf, dass ein Name mit 100 000 Zeichen
(`ui_id_long.json`) die Seite zum Absturz brachte, weil die Kopfzeile Zeichen
für Zeichen gekürzt wurde; behoben in `7cf4166` (Halbierung statt Zeichen für
Zeichen, Namen im Bild auf 80 Zeichen begrenzt), die Datei dauert seither zwei
Sekunden. SVG und PNG zusammen brauchten bei 50 und bei 400 Knoten je 0,3
Sekunden (400 Knoten: SVG 269 kB, PNG 341 kB), bei 900 Knoten 0,6 Sekunden (SVG
704 kB, PNG 809 kB); dort überlappen die Knoten wie in der Ansicht bei
„Einpassen“. Die mit `7cf4166` neu erzeugten Beispiele waren Byte für Byte (SVG)
beziehungsweise Pixel für Pixel (PNG) gleich den abgelegten.

### Windows

Geprüft wurde auf einem Windows-Runner von GitHub, nicht auf einem
Arbeitsplatzrechner; alle Angaben stammen aus dem Protokoll des Laufs, die
Artefakte ließen sich nicht herunterladen, die Programmdatei wurde nicht von
Hand gestartet und das Bildschirmfoto nicht gesichtet. Einzelheiten stehen im
[Prüfbericht](PRUEFBERICHT.md), 4.8.

[Windows-App Nr. 8](https://github.com/sammo3332/routing-simulator-hci-concept/actions/runs/45839046074)
(26. November 2026, von Hand ausgelöst) war am Commit
`7cf416607d83453f856b6e3ba5299f3f47f04241` erfolgreich, auf Windows Server 2025
mit WebView2 157.0.4341.46. Die Programmdatei liegt als Artefakt
[`FailoverRoutingVisualizer-windows`](https://github.com/sammo3332/routing-simulator-hci-concept/actions/runs/45839046074/artifacts/15126998436)
(ZIP, 20 237 793 Bytes; Download nur mit GitHub-Anmeldung, GitHub löscht es am
24. Februar 2027), SHA-256
`3DF15124A54865705C50DFDE1FC9342F39BA7A70B78C0E367BE64E79F456BBD1`; die
Nachweise liegen im Artefakt
[`windows-pruefnachweise`](https://github.com/sammo3332/routing-simulator-hci-concept/actions/runs/45839046074/artifacts/15128145313).
Bestanden haben der Selbsttest der gepackten Datei (12 Einzelprüfungen), die
Launcher-Tests (32), die blockierenden Teile des Fenstertests (16 Prüfungen) und
im Fenster der Bildexport: SVG (parsebar, vier Knoten, Arboreszenzpfeil,
Kopfzeile, Legende, keine Verweise nach außen) und PNG (1760 × 1104 Pixel, 123
460 Bytes, dekodiert, undurchsichtig, sauberer Rand), dazu 0 Anfragen an die
API und unveränderter Zustand. Ebenso bestanden Szenario speichern und laden im
Fenster sowie die Prüfung mit gesperrtem Internetzugang, bei der Programm und
Seite `github.com` nicht erreichten (ohne Sperre erreichten sie es) und der
Export dieselben Werte lieferte. Der nicht blockierende Teil 4 (Windows-Dialog
„Speichern unter“ für das Szenario) bestand weiter nicht: Der Dialog öffnet
sich, das Hilfsskript kann ihn nicht bedienen ([Prüfbericht](PRUEFBERICHT.md),
4.3). Nicht belegt sind dieser Dialog für Bilder und der Betrieb auf einem
Arbeitsplatzrechner mit Windows 10 oder 11. Der frühere Lauf Nr. 7 am Commit
`fe3e356` war ebenfalls erfolgreich, sein Protokoll wurde nicht ausgewertet.

## Abnahmekriterien aus dem Plan

Die acht Kriterien aus [PLAN_BILDEXPORT.md](PLAN_BILDEXPORT.md) sind erfüllt, mit
vier Anmerkungen. Bei B-1 fehlen ohne Topologie die Schaltflächen (die ganze
Werkzeugleiste), statt inaktiv zu sein. B-6 gilt mit der Absicht, dass das
Ereignisprotokoll eine Zeile erhält. B-8 gilt mit Ausnahme der zwei neuen
Schaltflächen im vorhandenen Stil. B-7 ist auf dem Windows-Runner (auch mit
Firewall-Sperre) und unter Linux ohne Netzwerkschnittstelle erfüllt, nicht
geprüft sind der Windows-Dialog für Bilder und der Arbeitsplatzrechner. B-2 bis
B-5 sind durch E-1 bis E-26 belegt.

## Abhängigkeiten

Bildexport und Meldungskorrektur liegen in getrennten Commits und hängen nicht
voneinander ab: Auf dem Integrationsstand ließ sich jeder für sich übertragen,
mit nur der Meldungskorrektur bestanden die eigenen 78 Browserprüfungen, mit nur
dem Export die eigenen 111. Beide hängen aber von den Paketen ab, gemessen durch
einzelnes `git cherry-pick` auf `main`, die Basis und die Paketzweige. Die
Meldungskorrektur (`598946d`) braucht Paket 3, weil die Meldung dort entsteht:
Sie übertrug sich auf Basis plus Paket 3 (beide Varianten) und dem
Integrationszweig sauber, sonst gab es Konflikte. Der Bildexport (`6b67840`)
übertrug sich nur auf dem Integrationszweig sauber; sonst gab es Konflikte in
`src/App.jsx` (4 Blöcke auf `main`, Basis und Paket 4, 3 Blöcke bei Paket 1 und
Paket 3, 2 Blöcke bei Paket 2). Funktional braucht er Paket 1: Die gemeinsame
Legendenliste enthält den Eintrag „Kante ohne Route“ und die Farbe `EDGE_IDLE`
daraus. Die übrigen Konflikte entstehen an Nachbarzeilen, die die Pakete 2 und 3
verändert haben; sie sind klein, müssen aber von Hand gelöst werden. Das wurde
nicht durchgeführt, der Bildexport ist nur auf dem Integrationsstand geprüft,
und eine Unabhängigkeit von den Paketen wird nicht behauptet. Die
Fenstertest-Erweiterung `fe3e356` braucht Paket 4 und den Bildexport, die Basis
wird für die Browserprüfungen benötigt.

## Rückmeldung zum bisherigen Windows-Paket

Der Autor meldete am 26. November 2026 aus einer manuellen Prüfung: Start,
Szenariospeicherung, Wiederherstellung nach Neustart sowie Laden und
Neuberechnung ohne Internet hätten beim getesteten Ablauf funktioniert. Das ist
eine Angabe aus der Rückmeldung, ohne Protokoll; Rechner, Windows-Version und
Programmstand sind nicht genannt. Sie ist kein Nachweis für den Bildexport und
ersetzt nicht die automatisierte Prüfung des Speichern-Dialogs, die offen
bleibt ([PRUEFBERICHT.md](PRUEFBERICHT.md), 4.3).

Nachtrag vom 26. November 2026: Eine weitere manuelle Rückmeldung meldet für den
eigenen Windows-Rechner, dass sich SVG und PNG speichern und öffnen ließen, auch
ohne Internet. Das ist ebenfalls eine Angabe ohne Protokoll (Windows-Version,
genaue Programmdatei, Art der Internettrennung und die Kontrolle am geöffneten
Bild sind nicht festgehalten) und keine umfassende Abnahme. Sie betrifft den
Bildexport, ersetzt aber die automatisierte Prüfung des Speichern-Dialogs nicht
([PRUEFBERICHT.md](PRUEFBERICHT.md), 4.3;
[UEBERSICHT_FUER_ERIK.md](UEBERSICHT_FUER_ERIK.md)).

## Bewusst zurückgestellt

In diesem Paket wurden die lokale Absicherung der API (B12: keine Prüfung von
`Origin` und `Host`), ungültige Zahlen im Rumpf von Anfragen (A6), extreme
Koordinaten (A7, A7b) und große Rechenlasten (A2b) bewusst nicht bearbeitet; die
Einträge im [Prüfbericht](PRUEFBERICHT.md), Abschnitt 5, gelten für diesen
Paket-Stand unverändert. Auf `demo/weiterentwicklung` ist A6 inzwischen behoben
(Commit `405c718`) und A2b für die Demo gemildert (Prüfbericht, 6.4); im
Paketzweig und im Windows-Testpaket bleiben beide offen. Was der Export bei
zwei dieser Fälle macht, wurde nur beobachtet: Eine gespeicherte Knotenposition
von (99999, 99999), die die Prüfung noch zulässt (A7), ergibt ein SVG von rund
100 000 Einheiten Breite und ein PNG von 6926 × 6930 Pixeln mit winzigen Knoten,
das aber die gesamte Topologie zeigt. Mit `ui_pos_1e308_spread.json` (A7b)
entstand ein gültiges Bild, während die Ansicht Konsolenfehler zu Zeichenwerten
meldet; das ändert nichts am Befund.

## Grenzen

Geprüft wurde nur in Chromium (Linux) und im Windows-Fenster (WebView2) des
Runners. Firefox, Safari und andere Browser sind nicht geprüft; `getBBox`,
`XMLSerializer` und das Zeichnen eines SVG auf eine `canvas` sind dort Standard,
wurden aber nicht ausprobiert. Die Schrift im Bild ist die Systemschrift des
Rechners, auf dem das SVG geöffnet wird, und die Breite von Namen kann dort
leicht abweichen; das PNG enthält die Schrift des Rechners, der es erzeugt hat.
Bei sehr dichten Topologien überlappen Knoten wie in der Ansicht bei „Einpassen“;
das SVG lässt sich beliebig vergrößern, das PNG nicht über seine Auflösung
hinaus, und eine größere Auflösung lässt sich nicht wählen. Es gibt nur die
dunkle Darstellung, eine helle Variante für den Druck war nicht Teil der
Festlegungen und ist offen. Das Bild enthält nicht die Seitenleiste, die
Routingtabelle und die Interpretation. Die Ergebnisse sind Ergebnisse
automatischer Prüfungen; dass Nutzende das Bild oder die Schaltflächen besser
verstehen, wurde nicht untersucht.
