# Windows-Programm

Der Failover Routing Visualizer lässt sich als einzelne Programmdatei
`FailoverRoutingVisualizer.exe` starten. Sie enthält die bestehende Oberfläche
und das bestehende Python-Backend; es müssen keine zwei Terminals geöffnet
werden. Das Programm gehört zur Weiterentwicklung nach der Bachelorarbeit und
ist nicht in `main` enthalten. Es ist auch nicht Teil der Browser-Demo
([DEPLOYMENT.md](DEPLOYMENT.md)); die Demo läuft ohne dieses Programm.

## Testpaket

Bereit steht ein Testpaket, kein Release. Es stammt aus dem Workflow-Lauf
[Windows-App Nr. 9](https://github.com/sammo3332/routing-simulator-hci-concept/actions/runs/46323156994)
am Stand `8160868` des Zweigs `demo/weiterentwicklung` (mit Szenarien und
Bildexport). Es enthält die korrigierte Schreibweise „Arboreszenz“ und die
Code-Änderungen des Demo-Zweigs; deren Grenzen (Dateigröße, Sitzungen,
Zeitgrenze der Suche) sind nur mit Umgebungsvariablen aktiv, die das Programm
nicht setzt. Frühere Pakete, etwa aus Lauf Nr. 8 (`7cf4166`), zeigen in Legende
und Bildkopf noch die frühere, fehlerhafte Schreibweise dieses Wortes.

Das Testpaket ist das Artefakt
[`FailoverRoutingVisualizer-windows`](https://github.com/sammo3332/routing-simulator-hci-concept/actions/runs/46323156994/artifacts/15334657200)
(ZIP, rund 20 MB) auf der Seite des Laufs unter „Artifacts“. Dafür ist eine
Anmeldung bei GitHub nötig, und GitHub löscht das Artefakt am 27. Februar 2027.
Es enthält die Programmdatei, ihre SHA-256-Prüfsumme, das Ergebnis des
Selbsttests und die Liste der installierten Paketversionen. SHA-256 der
Programmdatei:

```text
97CC4E3B398B081813CAFAB460B378BCCAE2E8871FD1B64DCD486C57D02D6169
```

## Starten und Beenden

1. ZIP entpacken und `FailoverRoutingVisualizer.exe` per Doppelklick starten.
2. Nach einigen Sekunden öffnet sich das Fenster „Failover Routing
   Visualizer“ mit der bekannten Oberfläche. Der Start dauert, weil sich das
   Programm zunächst in einen temporären Ordner entpackt.
3. Das Fenster schließen. Damit endet auch der lokale Server.

Die Datei ist nicht signiert, und es gibt kein Installationsprogramm. Beim
ersten Start zeigt Windows SmartScreen unter Umständen „Der Computer wurde durch
Windows geschützt“. Über „Weitere Informationen“ → „Trotzdem ausführen“ startet
das Programm.

## Voraussetzungen zur Laufzeit

- Windows 10 oder 11, 64 Bit. Geprüft ist das Programm auf dem Windows-Runner
  von GitHub (Windows Server 2025) und von Hand auf einem eigenen Windows-Rechner
  (siehe „Stand der Prüfung“).
- Microsoft Edge WebView2 Runtime: unter Windows 11 vorinstalliert, unter
  Windows 10 in der Regel über Edge vorhanden.
- .NET Framework 4.6.2 oder neuer, Bestandteil von Windows 10 und 11.

Python und Node.js werden zum Ausführen nicht benötigt. Fehlt die
WebView2-Laufzeit, öffnet das Programm die Oberfläche im Standardbrowser und
zeigt ein kleines Fenster mit der Schaltfläche „Beenden“. Dasselbe Verhalten
lässt sich mit `--browser` erzwingen. Alle Dateien der Oberfläche liegen in der
Programmdatei; die Startseite verweist auf keine externe Adresse.

## Lokaler Server

- Das Programm startet die vorhandene FastAPI-Anwendung als Thread in sich
  selbst, nicht als eigenen Hintergrundprozess. Im Task-Manager erscheinen zwei
  Einträge mit dem Programmnamen, weil sich die gepackte Datei beim Entpacken
  einmal selbst startet. Beide enden mit dem Schließen des Fensters.
- Der Server lauscht ausschließlich auf `127.0.0.1` und ist von anderen
  Rechnern aus nicht erreichbar.
- Der Port wird bei jedem Start frei gewählt. Mehrere Instanzen stören sich
  nicht; jede hat ihre eigenen Sitzungen.
- Sitzungen liegen wie bisher nur im Arbeitsspeicher. Nach dem Schließen ist
  der Zustand weg; zum Aufbewahren dient „Szenario speichern“.
- Protokoll: `%LOCALAPPDATA%\FailoverRoutingVisualizer\app.log` (wird
  fortgeschrieben, ab 1 MB einmal rotiert).
- Ein in Windows eingestellter Proxy stört den Start nicht.

Andere Programme und Webseiten im Browser desselben Rechners können die lokale
Adresse aufrufen, solange das Programm läuft. Eine Anmeldung gibt es nicht
(Befund B12, [Prüfbericht](weiterentwicklung/PRUEFBERICHT.md), Abschnitt 5.3).

## Speichern und Exportieren

„Szenario speichern“ ([Paket 3](weiterentwicklung/PAKET_3_SZENARIEN.md)) und die
Schaltflächen „SVG“ und „PNG“ über dem Graphen
([Paket 5](weiterentwicklung/PAKET_5_BILDEXPORT.md)) öffnen im Programmfenster
den Windows-Dialog „Speichern unter“. Beim Szenario werden der Ordner
„Downloads“ und der Dateiname des Szenarios vorgeschlagen.

## Stand der Prüfung

Auf dem Windows-Runner liefen Dateiimport, Routing, Szenario speichern und laden
sowie der Bildexport, während der ausgehende Internetverkehr des Programms und
der WebView2-Laufzeit per Firewall gesperrt war. Der Fenstertest prüft den
Export mit abgefangenen Downloads. Beim Szenario wurde das Öffnen des Dialogs
„Speichern unter“ beobachtet; dass die Datei nach dem Bestätigen mit der Endung
`.json` am gewählten Ort liegt, ist nicht automatisiert geprüft. Bei Bildern
ist weder das Öffnen noch das Bestätigen des Dialogs automatisiert geprüft.
Ebenfalls nicht automatisiert geprüft ist ein Rechner ganz ohne
Netzwerkverbindung.

Von Hand funktionierten auf einem eigenen Windows-Rechner das Speichern eines
Szenarios und sein Wiederherstellen nach einem Neustart. Ohne Internet
funktionierten dort das Laden und die Neuberechnung sowie das Speichern und
Öffnen von SVG und PNG. Windows-Version, Programmdatei und die Art der Trennung
vom Netz sind nicht festgehalten, ein Protokoll gibt es nicht. Einzelheiten
stehen in [Paket 4](weiterentwicklung/PAKET_4_WINDOWS_APP.md),
[Paket 5](weiterentwicklung/PAKET_5_BILDEXPORT.md) und im
[Prüfbericht](weiterentwicklung/PRUEFBERICHT.md), Abschnitt 4.3.

## Aufrufoptionen

| Option | Wirkung |
|---|---|
| `--browser` | Standardbrowser statt eines eigenen Fensters |
| `--port 8765` | fester Port statt eines freien Ports |
| `--smoke-test --result-file ergebnis.json` | ohne Fenster starten, Kernfunktionen prüfen, Ergebnis schreiben, beenden |
| `--window-test --result-file ergebnis.json` | Fenster öffnen, Oberfläche darin bedienen und prüfen (Dateiimport, Routing, Bildexport, Szenario speichern und laden, soweit vorhanden), beenden |
| `--probe-internet` | mit einem der beiden Tests: zusätzlich melden, ob `github.com` erreichbar ist (für Prüfungen ohne Internetzugang) |
| `--url-file adresse.txt` | Adresse des lokalen Servers in eine Datei schreiben |

## Selbst bauen

Voraussetzungen auf dem Build-Rechner: Windows, Python 3.12 und Node.js 22 im
`PATH`.

```powershell
powershell -ExecutionPolicy Bypass -File desktop\build_windows.ps1
```

Das Skript baut die Oberfläche (`npm ci`, `npm run build`), legt die
Umgebung `.venv-desktop` an, installiert die Pakete aus
`requirements-desktop.txt` mit den Versionen aus `requirements-lock.txt`,
packt das Programm mit PyInstaller und führt den Selbsttest aus. Ergebnis:
`build\desktop\FailoverRoutingVisualizer.exe`.

Der Fenstertest lässt sich anschließend so ausführen:

```powershell
powershell -ExecutionPolicy Bypass -File desktop\test_windows_window.ps1
```

Die Prüfung ohne Internetzugang braucht Administratorrechte, weil sie
vorübergehend Firewall-Regeln anlegt und wieder entfernt:

```powershell
powershell -ExecutionPolicy Bypass -File desktop\test_windows_offline.ps1
```

Derselbe Ablauf läuft im Workflow `.github/workflows/windows-app.yml` auf
`windows-latest` und stellt die Programmdatei als Artefakt
`FailoverRoutingVisualizer-windows` bereit (Aufbewahrung 90 Tage, Inhalt und
Download wie beim Testpaket). Maßgeblich ist die Programmdatei eines
vollständig erfolgreichen Laufs.

### Hinweise zur Reproduzierbarkeit

- `pywebview` und `pyinstaller` sind fest versioniert.
- Gemeinsame Pakete folgen den Versionen der Lock-Datei. Die Lock-Datei
  wurde unter Linux erzeugt; ihre Hashes werden für den Windows-Build nicht
  verwendet, weil unter Windows zusätzliche Pakete nötig sind
  (zum Beispiel `colorama`, `pythonnet`). Diese löst `pip` beim Build auf.
- Zwei Builds sind daher funktional gleich, aber nicht bitgleich.

## Ohne Packen starten (Entwicklung)

Zusätzlich zu den Laufzeitpaketen werden die Pakete aus
`requirements-desktop.txt` gebraucht, mit den Versionen der Lock-Datei:

```bash
python desktop/make_constraints.py
python -m pip install -r requirements-desktop.txt -c build/constraints-desktop.txt
```

```bash
npm run build
```

```bash
python -m desktop.launcher
```

Unter Linux und macOS steht dabei in der Regel kein eingebettetes Fenster zur
Verfügung; das Programm verwendet dann den Browser.
