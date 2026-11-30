// Nimmt die Beispielbilder der Übersicht für Erik aus der laufenden Anwendung auf.
// Die Topologiedatei (SNDlib-XML „germany50.xml“) wird unverändert importiert; sie liegt
// nicht im Repository. Nicht Teil von `npm test` oder der CI.
//
//   node tests/demo/beispielbilder_germany50.cjs kanten  <Basis-URL> <germany50.xml> <Ausgabe.png>
//   node tests/demo/beispielbilder_germany50.cjs export  <Basis-URL> <germany50.xml> <Ausgabeordner>
//
// kanten: „Keine Route hervorheben“ bei Zielknoten Aachen (Vorgabe nach dem Import),
//         Kürzester Pfad, Hop-Anzahl, Ansicht nach dem Import ohne Zoom oder Verschieben.
//         Dasselbe Skript läuft gegen den Stand vor und nach der Verbesserung der Kanten.
// export: Kürzester Pfad mit zwei ausgefallenen Kanten (Umgebungsvariable AUSFAELLE, Vorgabe
//         L47,L79: Hannover–Bremen und Augsburg–Muenchen), Export über die Schaltfläche „PNG“
//         und die Ansicht dazu.
const crypto = require("node:crypto");
const fs = require("node:fs");
const path = require("node:path");
const { chromium } = require("playwright");

const [mode, baseUrl, xmlPath, out] = process.argv.slice(2);
if (!mode || !baseUrl || !xmlPath || !out) throw new Error("Aufruf: siehe Kopf der Datei");

(async () => {
  const browser = await chromium.launch();
  const context = await browser.newContext({
    viewport: { width: 1440, height: 900 }, deviceScaleFactor: 2, acceptDownloads: true,
  });
  const page = await context.newPage();
  await page.goto(baseUrl);
  await page.locator('input[type="file"][accept*=".graphml"]').setInputFiles(xmlPath);
  await page.getByText("Bereit", { exact: true }).waitFor({ timeout: 60000 });
  await page.waitForTimeout(400);

  const card = page.locator("main > section").first();
  const settle = async () => { await page.getByText("Bereit", { exact: true }).waitFor(); await page.waitForTimeout(300); };

  if (mode === "kanten") {
    const highlight = page.locator("aside select").filter({ has: page.locator("option", { hasText: "Keine Route hervorheben" }) });
    await highlight.selectOption({ label: "Keine Route hervorheben" });
    await settle();
  } else if (mode === "export") {
    const edgeSelect = page.locator("aside select").filter({ has: page.locator("option", { hasText: "↔" }) }).first();
    for (const id of (process.env.AUSFAELLE || "L47,L79").split(",")) {
      const labels = await edgeSelect.locator("option").allInnerTexts();
      await edgeSelect.selectOption({ index: labels.findIndex(text => text.includes(`(${id})`)) });
      await page.getByRole("button", { name: /Ausgewählte Kante ausfallen lassen/ }).click();
      await settle();
    }
  } else throw new Error(`unbekannter Modus: ${mode}`);

  // Zustand festhalten, damit zwei Aufnahmen verglichen werden können.
  const nodes = await page.evaluate(() => [...document.querySelectorAll("[data-graph-node-id] circle")]
    .map(circle => [circle.parentElement.dataset.graphNodeId, circle.getAttribute("cx"), circle.getAttribute("cy")].join(":")).sort());
  const zoom = await page.locator("output").innerText();
  const target = await page.locator("aside select").first().evaluate(select => select.selectedOptions[0]?.textContent);
  await page.evaluate(() => document.activeElement?.blur?.());
  if (mode === "kanten") {
    await card.screenshot({ path: out });
  } else {
    fs.mkdirSync(out, { recursive: true });
    const [download] = await Promise.all([page.waitForEvent("download"), page.getByRole("button", { name: "Graph als PNG-Bild herunterladen" }).click()]);
    await download.saveAs(path.join(out, "germany50-zwei-ausfaelle.png"));
    await card.screenshot({ path: path.join(out, "germany50-ansicht.png") });
  }
  console.log(JSON.stringify({
    modus: mode, fenster: "1440x900", skalierung: 2, zielknoten: target, zoom,
    knoten: nodes.length, positionen_sha256: crypto.createHash("sha256").update(nodes.join("|")).digest("hex").slice(0, 16),
  }));
  await browser.close();
})();
