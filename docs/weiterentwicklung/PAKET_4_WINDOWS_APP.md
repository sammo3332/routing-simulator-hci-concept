# Paket 4: Windows-App

Stand: 25. November 2026 · Zweig `claude/paket-4-windows-app`
Baut auf `claude/basis-fehlerbehebungen` auf, keine Abhängigkeit von anderen
Paketen.

Bedienung, Voraussetzungen und Buildanleitung stehen in
[WINDOWS_APP.md](../WINDOWS_APP.md). Dieses Dokument beschreibt Problem,
Umsetzung, Prüfung und Grenzen. Das Windows-Programm ist nicht Teil der
öffentlichen Browser-Demo (siehe [DEPLOYMENT.md](../DEPLOYMENT.md)); sie zeigt
nur die übrigen vier Weiterentwicklungen.

## Problem

Zum lokalen Arbeiten mussten Backend und Frontend bisher in zwei Terminals
gestartet werden (`npm run dev:api`, `npm run dev`), oder es wurde Docker
benötigt. Für die Nutzung auf einem Windows-Rechner ohne Entwicklungsumgebung
gab es keinen Weg.

## Umsetzung

`desktop/launcher.py` startet die vorhandene FastAPI-Anwendung
(`backend.api.create_app`) zusammen mit der gebauten Oberfläche (`dist/`); es
gibt keine zweite Routingimplementierung und keine zweite Oberfläche. Der Server
läuft als Thread im Programm selbst und lauscht nur auf `127.0.0.1`, den Port
vergibt das Betriebssystem. Im Task-Manager erscheinen dennoch zwei Einträge mit
dem Programmnamen, weil die gepackte Datei sich entpackt und dabei einmal selbst
startet (PyInstaller); beide enden mit dem Schließen des Fensters.

Die Oberfläche erscheint in einem eigenen Fenster (pywebview mit Microsoft Edge
WebView2), das Schließen beendet Server und Programm. Fehlt WebView2, öffnet sich
der Standardbrowser mit einem kleinen Fenster zum Beenden; pywebview würde sonst
stillschweigend die veraltete MSHTML-Engine verwenden, in der die Oberfläche
nicht läuft, deshalb prüft der Launcher die Laufzeit selbst. Anfragen des
Launchers an den eigenen Server umgehen einen eingestellten Proxy, und Downloads
sind im Fenster zugelassen, damit „Szenario speichern“ aus Paket 3 einen
Speichern-Dialog öffnen kann. PyInstaller packt alles in eine Datei
`FailoverRoutingVisualizer.exe` (`desktop/failover_routing_visualizer.spec`);
`desktop/build_windows.ps1` ist der reproduzierbare Buildweg, und
`.github/workflows/windows-app.yml` führt ihn auf `windows-latest` aus und
stellt die Programmdatei als Artefakt bereit.

Vier eingebaute Prüfungen laufen nur mit der jeweiligen Option. `--smoke-test`
prüft ohne Fenster Auslieferung der Oberfläche, Dateiimport, kürzesten Pfad und
Bonsai mit Ausfall, die Bindung an `127.0.0.1` und dass der Port über die
Netzwerkadresse des Rechners nicht erreichbar ist (mit Paket 3 zusätzlich
Szenario speichern und laden, Schema- und Formatversionsprüfung).
`--window-test` prüft im echten Fenster Zeichnung, Import und Bonsai mit Ausfall
(mit Paket 5 auch den Export als SVG und PNG, mit Paket 3 Szenario speichern,
Zustand ändern und laden). `--native-save-file <Pfad>` läuft wie `--window-test`,
aber „Szenario speichern“ geht über den echten Speichern-Dialog, den ein
Hilfsskript (`desktop/windows_save_dialog_helper.ps1`) bedienen soll; auf dem
Runner ist das bisher nicht gelungen. `--probe-internet` meldet, ob Programm und
Seite `github.com` erreichen, und dient nur der Prüfung ohne Internetzugang; im
normalen Betrieb baut das Programm keine Verbindung nach außen auf.

## Prüfung

### Auf Windows (GitHub-Runner `windows-latest`)

[Lauf Nr. 5](https://github.com/sammo3332/routing-simulator-hci-concept/actions/runs/45723755291)
vom 25. November 2026 war erfolgreich. Geprüft wurde Commit
`095a2426c9efbe586b64684239d8d815e2789c65` (dieser Zweig ohne die nachfolgenden
reinen Dokumentations-Commits) auf Microsoft Windows Server 2025 Datacenter
(10.0.26100) mit WebView2 157.0.4341.46; die Programmdatei hat die SHA-256-Summe
`45C5A7241B83DA06C6AD5B4F57A34579B46120813E8D619AABB7464B3E471E26`. Bestanden
haben der Build, der Selbsttest der gepackten Datei (9 Einzelprüfungen),
`tests/test_desktop_launcher.py` unter Windows (24 Tests) und die drei Teile des
Fenstertests: Oberfläche gezeichnet, Dateiimport (4 Knoten), Bonsai mit einem
Ausfall („Failover aktiv“, Erreichbarkeit 4/4); Start per Programmdatei mit
Fenstertitel „Failover Routing Visualizer“, antwortender API, Bindung nur an
`127.0.0.1` und nach dem Schließen kein Prozess, freier Port; Ausweichweg
`--browser`. Die Szenario-Prüfungen entfallen, weil dieser Zweig Paket 3 nicht
enthält; sie laufen auf dem Integrationszweig ([Prüfbericht](PRUEFBERICHT.md),
4.1).

Für die Prüfung ohne Internetzugang wurde der ausgehende Verkehr der
Programmdatei und von `msedgewebview2.exe` mit Windows-Firewall-Regeln gesperrt.
Ohne Sperre erreichten Programm und Seite `github.com`, mit Sperre keines von
beiden, und Selbsttest wie Fenstertest bestanden jeweils. Das belegt für diesen
Runner, dass Dateiimport und Routing in der gepackten Datei ohne Internet
funktionieren; nicht belegt ist der Betrieb auf einem Rechner ganz ohne
Netzwerkverbindung ([Prüfbericht](PRUEFBERICHT.md), 4.4). Die Nachweise des
Laufs liegen im Artefakt `windows-pruefnachweise`; die Artefakte ließen sich aus
der Entwicklungsumgebung nicht herunterladen, die Angaben stammen aus dem
Protokoll, und das Bildschirmfoto wurde nicht gesichtet. Frühere Läufe
gehören zur Entstehung: Lauf Nr. 1 scheiterte an einem ungeeigneten Nachweis
(Diagnoseschnittstelle von WebView2 nicht erreichbar), Nr. 2 bestand mit dem
ersten Fenstertest, Nr. 3 mit denselben Prüfungen wie Nr. 5 am Stand `4377d5b`;
die Läufe Nr. 4 und Nr. 6 gehören zum Integrationszweig.

### Auf Linux (kein Windows-Nachweis)

Diese Prüfungen belegen die Logik des Launchers, nicht das Verhalten unter
Windows. `tests/test_desktop_launcher.py` (24 Tests) prüft Start auf
`127.0.0.1`, Auslieferung von Oberfläche und API, vollständiges Beenden mit
freiem Port, verschiedene Ports für zwei Instanzen, den Selbsttest, den Start
trotz nicht antwortendem Proxy, das Anhängen des Protokolls, Fehlerpfade, das
Ausweichen auf den Browser und den Ablauf des Fenstertests gegen eine
nachgebildete Seite. Dieser Ablauf wurde einmalig auch gegen die echte
Oberfläche in Chromium ausgeführt; das dafür benutzte Skript liegt nicht im
Repository. Der PyInstaller-Build der Linux-Variante bestand den Selbsttest der
gepackten Datei (9 Einzelprüfungen, Stand `4377d5b`).

### Befunde der unabhängigen Prüfung

Behoben sind der Start, der nach 30 Sekunden scheiterte, wenn ein Proxy ohne
Ausnahme für `127.0.0.1` eingestellt war (Test
`test_local_requests_ignore_a_configured_proxy`), der unsichtbar weiterlaufende
Browsermodus ohne tkinter (jetzt ein Meldungsfenster, dessen „OK“ das Programm
beendet), ein zusätzlich geöffneter Browser nach einem Fehler im Fenster, das
Überschreiben des Protokolls der ersten Instanz (es wird angehängt) und falsche
Umlaute in Windows PowerShell 5.1 bei Skripten ohne Byte-Order-Mark. Berichtigt
sind die Aussage „kein zweiter Hintergrundprozess“ und eine Prüfung des
Selbsttests, die externe Verweise nur in der Startseite suchte; die Aussage zur
Nutzung ohne Internet stützt sich jetzt auf die Prüfung mit Firewall-Sperre.
Dokumentiert, aber nicht geändert: Die Programmdatei wird vor dem Fenstertest
bereitgestellt, maßgeblich ist ein vollständig erfolgreicher Lauf. Offen sind,
dass der Workflow nach einer Übernahme in `main` nicht automatisch läuft, und der
fehlende Schutz gegen Anfragen anderer Webseiten des eigenen Browsers an den
lokalen Port (siehe Grenzen und [Prüfbericht](PRUEFBERICHT.md), Abschnitt 5).

## Verhältnis zur Demo

Das aktuelle Testpaket stammt vom Demo-Zweig (Lauf Nr. 9, Stand `8160868`,
[Prüfbericht](PRUEFBERICHT.md), 4.9). Es enthält die korrigierte Schreibweise des
Wortes Arboreszenz und die Korrekturen des Demo-Zweigs, etwa die Abweisung
ungültiger Zahlen mit 422 (A6). Die Grenzen der Demo (Dateigröße, Knoten, Kanten,
Sitzungen, Zeitgrenze der Ausfallsuche) gelten für das Windows-Programm nicht,
weil es die dafür nötigen Einstellungen nicht setzt. Frühere Pakete (zum Beispiel
Lauf Nr. 8, `7cf4166`) zeigen in der Legende noch die frühere, falsche
Schreibweise.

## Grenzen

- Geprüft wurde nur auf dem Windows-Runner von GitHub (Windows Server 2025),
  nicht auf Windows 10 oder 11 an einem Arbeitsplatzrechner. Die Prüfung ohne
  Internetzugang sperrt den Verkehr per Firewall; ein Rechner ohne jede
  Netzwerkverbindung (Flugmodus, gezogenes Kabel) wurde nicht geprüft.
- Das Speichern über den Windows-Dialog „Speichern unter“ ist nicht
  automatisiert belegt. Im Lauf Nr. 6 (Integrationszweig) öffnete sich der
  Dialog, aber das Hilfsskript konnte ihn über die Windows-UI-Automation nicht
  bedienen; der Dialog wurde nicht bestätigt und keine Datei geschrieben. Der
  Prüfteil ist als nicht blockierend gekennzeichnet ([Prüfbericht](PRUEFBERICHT.md),
  4.3). Belegt ist das Speichern und Laden im Fenster über die in der Seite
  abgefangene Datei. Der Dialog sollte auf einem Arbeitsplatzrechner einmal von
  Hand geprüft werden, einschließlich der Endung `.json` der gespeicherten Datei.
- Die Programmdatei ist nicht signiert; SmartScreen und Virenscanner können beim
  ersten Start warnen. Es gibt kein Installationsprogramm, keine Verknüpfung im
  Startmenü, kein eigenes Programmsymbol und keine automatische Aktualisierung.
- Das Artefakt des Workflows lässt sich nur angemeldet von GitHub laden und wird
  nach 90 Tagen gelöscht, ein Release wurde nicht angelegt. Der Workflow läuft
  nur für `claude/paket-4-windows-app` und `claude/integration-gesamtvorschlag`
  sowie von Hand; nach einer Übernahme in `main` muss der Auslöser angepasst
  werden.
- Der Build ist funktional reproduzierbar, aber nicht bitgleich: Nur unter
  Windows benötigte Pakete (`pythonnet`, `colorama` und weitere) werden beim
  Build aufgelöst und sind nicht fest versioniert; die installierten Versionen
  stehen in `paketversionen.txt` im Artefakt.
- Sitzungen liegen nur im Arbeitsspeicher; nach dem Schließen ist der Zustand
  weg, sofern er nicht als Szenario gespeichert wurde. Wird das Programm hart
  beendet (Task-Manager), bleibt der von PyInstaller entpackte temporäre Ordner
  unter `%TEMP%` liegen.
- Andere Programme desselben Rechners und Webseiten im Browser desselben
  Rechners können den lokalen Port ansprechen, solange das Programm läuft. Es
  gibt keine Anmeldung und keine Prüfung der Herkunft; der Port wechselt bei
  jedem Start, und die Daten sind nicht vertraulich.
- macOS und Linux sind nicht Ziel dieses Pakets.
