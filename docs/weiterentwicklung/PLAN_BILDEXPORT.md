# Bildexport des Graphen als PNG und SVG: Plan

Stand des Plans: 25. November 2026 · Status am 26. November 2026: umgesetzt in
[Paket 5](PAKET_5_BILDEXPORT.md), Zweig `claude/paket-5-bildexport`.

Dieses Dokument gibt den Plan vom 25. November sinngemäß wieder; die
Beschreibung des Befunds und die Prüfverfahren je Abnahmekriterium sind gekürzt,
sie stehen jetzt in [PAKET_5_BILDEXPORT.md](PAKET_5_BILDEXPORT.md). Die
Festlegungen des Autors und die Abweichungen der Umsetzung stehen am Ende. Der
Befund galt für den Stand vor Paket 5.

## Befund

Ein Export der Graphansicht als Bild war in keinem Stand vorhanden. Am 25.
November 2026 wurden der Quellcode (lokal und alle Zweige auf GitHub), die
Dokumentation, das archivierte Handout sowie Issues und Pull Requests nach den
üblichen Bausteinen eines Bildexports und nach Erwähnungen durchsucht
(`toDataURL`, `toBlob`, `XMLSerializer`, `canvas`, `image/png`, `image/svg`,
„Bildexport“, „als PNG“, „als SVG“ und Ähnliches). Einziger Treffer war der
Verweis auf das Favicon. Der Bildexport war auch nicht Teil der vier Pakete
dieser Weiterentwicklung; „Szenario speichern“ aus Paket 3 erzeugt eine
JSON-Datei und ist kein Bildexport.

Wo der Bildexport vereinbart wurde, lässt sich aus dem Repository nicht
belegen. Der Plan geht davon aus, dass er gewünscht ist.

## Vorschlag zur Umsetzung

Eigenes Paket auf eigenem Zweig (`claude/paket-5-bildexport`), aufbauend auf
`claude/basis-fehlerbehebungen`, unabhängig von den Paketen 1 bis 4. Nur
Frontend, keine neue Abhängigkeit, keine Änderung am Backend.

1. SVG erzeugen: Die vorhandene Graphzeichnung (das `<svg>` der Ansicht) wird
   kopiert und für den Export aufbereitet, mit dunklem Hintergrund wie in der
   Oberfläche, festen Schriftangaben, Legende und einer Kopfzeile mit Topologie,
   Zielknoten, Routingverfahren und Zahl der Ausfälle. Elemente, die nur der
   Bedienung dienen, entfallen (unsichtbare Klickflächen, Tooltip,
   Auswahlmarkierung, Fokusrahmen). Ausgabe über `XMLSerializer`.
2. PNG erzeugen: Das SVG wird im Browser in ein Bild geladen und auf eine
   Zeichenfläche (`canvas`) in doppelter Auflösung gezeichnet; Ausgabe mit
   `canvas.toBlob`.
3. Bedienung: Zwei Schaltflächen im vorhandenen Stil der Werkzeugleiste
   „Graphansicht steuern“, zum Beispiel „SVG“ und „PNG“ mit erklärendem Tooltip,
   ohne geladene Topologie inaktiv. Dateiname
   `graph-<Topologie>-<Datum>-<Uhrzeit>.svg` beziehungsweise `.png`.
4. Windows-Programm: Der Export nutzt denselben Download-Weg wie „Szenario
   speichern“; im Programmfenster erscheint der Speichern-Dialog.
5. Prüfung: eine eigene Browser-Prüfgruppe
   (`tests/browser/checks/50-bildexport.cjs`) und eine Erweiterung des
   Fenstertests des Windows-Programms.

Aufwand: voraussichtlich ein halber bis ein Arbeitstag einschließlich Prüfung
und Dokumentation. Das war eine Schätzung vom 25. November, gemessen wurde der
Aufwand nicht.

## Abnahmekriterien

- B-1: Mit geladener Topologie lassen sich eine SVG- und eine PNG-Datei
  speichern, ohne Topologie sind die Schaltflächen inaktiv.
- B-2: Das Bild zeigt den aktuellen fachlichen Zustand: Zielknoten, aktuelle
  Routen, Routen vor dem Ausfall, ausgefallene Kanten mit Kreuz, Kanten ohne
  Route und im Bonsai-Modus die Pfeile der gewählten Arboreszenz.
- B-3: Farben und Linienarten entsprechen der Legende der Oberfläche, und die
  Legende ist im Bild enthalten.
- B-4: Die gesamte Topologie ist sichtbar, unabhängig von Zoom und Ausschnitt;
  manuell verschobene Knoten und die Option „Namen“ werden berücksichtigt.
- B-5: Das SVG ist eigenständig (gültiges XML, keine externen Verweise), das PNG
  mindestens 1600 Pixel breit und nicht leer.
- B-6: Der Export verändert weder Ansicht noch Zustand und löst keine
  API-Anfrage aus.
- B-7: Der Export funktioniert im Windows-Programm und ohne Internetzugang.
- B-8: Layout, Begriffe und Farbbedeutungen der Oberfläche bleiben unverändert,
  und es entsteht kein neuer Schaltflächenstil.

Ihr Stand und die Prüfungen dazu stehen in
[PAKET_5_BILDEXPORT.md](PAKET_5_BILDEXPORT.md).

## Offene Fragen und Festlegungen (26. November 2026)

Vor der Umsetzung waren vier Fragen zu entscheiden. Der Autor hat sie am 26.
November 2026 so beantwortet:

1. Soll das Bild die gesamte Topologie zeigen (Vorschlag) oder genau den
   sichtbaren Ausschnitt? Festgelegt: die gesamte Topologie, unabhängig von Zoom
   und Ausschnitt.
2. Sollen Legende und Kopfzeile im Bild stehen (Vorschlag: ja)? Festgelegt: ja,
   die Kopfzeile nennt Topologie, Zielknoten, Routingverfahren und Zahl der
   Ausfälle.
3. Wird zusätzlich eine helle Variante für den Druck gewünscht, etwa für
   Abbildungen in einer Arbeit? Der Plan sieht nur die dunkle Darstellung der
   Oberfläche vor. Festgelegt: Eine helle Variante wurde nicht beauftragt und
   ist nicht umgesetzt.
4. Platz der Schaltflächen: Werkzeugleiste der Graphansicht (Vorschlag) oder
   Seitenleiste? Festgelegt: die Werkzeugleiste, die bei kleinen Fenstern
   bedienbar bleiben muss.

## Abweichungen der Umsetzung

Die Umsetzung baut auf dem Integrationsstand statt auf der Basis auf und hängt
funktional von Paket 1 ab (Legende), siehe
[PAKET_5_BILDEXPORT.md](PAKET_5_BILDEXPORT.md), „Abhängigkeiten“. Ohne Topologie
gibt es die Werkzeugleiste und damit die Schaltflächen gar nicht, statt dass sie
inaktiv sind. Die Kopfzeile nennt zusätzlich bei Bonsai die gezeigte
Arboreszenz und, wenn nicht alle Routen zu sehen sind, die Routenanzeige. Namen
an Knoten werden im Bild auf 80 Zeichen gekürzt, weil ein Name mit 100 000
Zeichen die Seite abstürzen ließ. Die Beschriftung der Schaltflächen bleibt kurz
(„SVG“, „PNG“), damit die Werkzeugleiste bei 900 Pixel Breite einzeilig bleibt.
Zusätzlich zur geplanten Prüfung gibt es einen Vergleich der Oberfläche vor und
nach der Änderung.
