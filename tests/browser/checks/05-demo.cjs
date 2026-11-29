// Öffentliche Demo: Kennzeichnung und Schutzgrenzen.
//
// EXPECT_DEMO=1 prüft eine Demo-Instanz (Dockerfile: VITE_DEMO und FRV_*),
// ohne diese Variable muss die Kennzeichnung fehlen. Die Grenzen der Demo
// stehen im Dockerfile; abweichende Werte lassen sich über DEMO_MAX_NODES und
// DEMO_MAX_UPLOAD_BYTES angeben.
const fs = require("node:fs");
const os = require("node:os");
const path = require("node:path");

const EXPECT_DEMO = process.env.EXPECT_DEMO === "1";
const MAX_NODES = Number(process.env.DEMO_MAX_NODES || 300);
const MAX_UPLOAD_BYTES = Number(process.env.DEMO_MAX_UPLOAD_BYTES || 1024 * 1024);
const SEARCH_LIMIT_SECONDS = Number(process.env.DEMO_MAX_SEARCH_SECONDS || 20);

module.exports = {
  name: EXPECT_DEMO ? "Demo: Kennzeichnung und Grenzen" : "Demo-Kennzeichnung fehlt im regulären Build",
  async run({ page, check, upload, FIXTURES, baseUrl, shot, consoleErrors }) {
    const requestHosts = new Set();
    page.on("request", request => { if (/^https?:/.test(request.url())) requestHosts.add(new URL(request.url()).host); });
    const banner = page.getByRole("note");
    if (!EXPECT_DEMO) {
      check("D-0", "Reguläre Webanwendung: keine Demo-Kennzeichnung, Titel unverändert",
        (await banner.count()) === 0 && (await page.title()) === "Failover Routing Visualizer", await page.title());
      return;
    }

    const bannerText = (await banner.innerText()).replace(/\s+/g, " ");
    check("D-1", "Kennzeichnung „Weiterentwicklung nach der Abgabe“ ist sichtbar",
      await banner.isVisible() && /Weiterentwicklung nach der Abgabe/i.test(bannerText), bannerText.slice(0, 80));
    check("D-2", "Text grenzt die Demo vom abgegebenen Stand ab, nennt fehlende Nutzerprüfung, Arbeitsspeicher und Grenzen",
      /nicht der abgegebene Stand/.test(bannerText) && /nicht mit Nutzenden geprüft/.test(bannerText)
        && /Arbeitsspeicher/.test(bannerText) && /begrenzt/.test(bannerText) && /keine vertraulichen Daten/.test(bannerText));
    const link = banner.locator("a");
    check("D-3", "Verweis auf die Webanwendung der Arbeit öffnet in neuem Tab",
      (await link.getAttribute("href")) === "https://routing-simulator-hci-concept.onrender.com"
        && (await link.getAttribute("target")) === "_blank");
    check("D-4", "Titel des Browser-Tabs nennt die Weiterentwicklung", /Weiterentwicklung/.test(await page.title()), await page.title());
    await shot("demo_start.png");

    for (const width of [1440, 900, 560]) {
      await page.setViewportSize({ width, height: 900 });
      await page.waitForTimeout(150);
      const layout = await page.evaluate(() => {
        const note = document.querySelector('[role="note"]').getBoundingClientRect();
        const header = document.querySelector("header").getBoundingClientRect();
        return {
          noteBottom: note.bottom, headerTop: header.top, headerBottom: header.bottom,
          scrollsX: document.documentElement.scrollWidth > window.innerWidth,
          bannerHeight: note.height, viewport: window.innerHeight,
        };
      });
      check(`D-5@${width}`, `Bei ${width} px Breite überdeckt die Kennzeichnung nichts und die Seite scrollt nicht seitwärts`,
        layout.noteBottom <= layout.headerTop + 0.5 && layout.headerBottom < layout.viewport && !layout.scrollsX,
        `Kennzeichnung ${Math.round(layout.bannerHeight)} px hoch`);
    }
    await page.setViewportSize({ width: 1440, height: 900 });

    const robots = await page.request.get(new URL("robots.txt", baseUrl).href);
    const health = await page.request.get(new URL("api/health", baseUrl).href);
    check("D-6", "Suchmaschinen werden ausgeschlossen: robots.txt und Header X-Robots-Tag",
      robots.status() === 200 && /Disallow: \//.test(await robots.text())
        && /noindex/.test(health.headers()["x-robots-tag"] ?? ""), health.headers()["x-robots-tag"] ?? "kein Header");

    // Gültiger Zustand, danach zu große Dateien: Zustand bleibt unverändert.
    await upload(FIXTURES.small);
    const header = () => page.locator("header").innerText().then(text => text.replace(/\s+/g, " "));
    const validHeader = await header();
    const topologyInput = page.locator('input[type="file"][accept*=".graphml"]');
    const alertText = async () => (await page.locator("aside [role=alert]").first().innerText().catch(() => "")).replace(/\s+/g, " ");

    await topologyInput.setInputFiles({
      name: "zu-gross.json", mimeType: "application/json", buffer: Buffer.alloc(MAX_UPLOAD_BYTES + 1024, 0x20),
    });
    await page.waitForTimeout(1500);
    const sizeMessage = await alertText();
    check("D-7", "Zu große Datei: verständliche Meldung mit der Grenze, Zustand unverändert",
      /größer als/.test(sizeMessage) && (await header()) === validHeader, sizeMessage);

    const nodes = Array.from({ length: MAX_NODES + 1 }, (_, id) => ({ id, name: `K${id}`, pos: [id % 20, Math.floor(id / 20)] }));
    const edges = nodes.map((_, id) => ({ source: id, target: (id + 1) % nodes.length, dist: 1 }));
    const bigFile = path.join(fs.mkdtempSync(path.join(os.tmpdir(), "demo-limit-")), "viele-knoten.json");
    fs.writeFileSync(bigFile, JSON.stringify({ directed: false, multigraph: false, graph: { name: "zu gross" }, nodes, edges }));
    await topologyInput.setInputFiles(bigFile);
    await page.waitForTimeout(2500);
    const nodeMessage = await alertText();
    check("D-8", "Zu viele Knoten: verständliche Meldung mit Anzahl und Grenze, Zustand unverändert",
      new RegExp(`${MAX_NODES + 1} Knoten`).test(nodeMessage) && new RegExp(`höchstens ${MAX_NODES} Knoten`).test(nodeMessage)
        && (await header()) === validHeader, nodeMessage);
    await shot("demo_grenze.png", page.locator("aside"));

    await upload(FIXTURES.large);
    const shownNodes = await page.locator("[data-graph-node-id]").count();
    check("D-9", "Nach den abgewiesenen Dateien lässt sich eine zulässige Topologie (50 Knoten) laden",
      shownNodes === 50, `${shownNodes} Knoten sichtbar`);

    // Ausfallsuche: eine Suche über der Zeitgrenze liefert kein Ergebnis.
    // Ein Ring, in dem jeder Knoten mit seinen vier nächsten Nachbarn verbunden ist,
    // ist 4-fach kantenzusammenhängend: Bis zur Suchgrenze 3 gibt es keinen kritischen
    // Ausfall, die Suche läuft also bis zur Zeitgrenze.
    const ringNodes = Array.from({ length: 120 }, (_, id) => ({ id, name: `R${id}`, pos: [id % 12, Math.floor(id / 12)] }));
    const ringEdges = ringNodes.flatMap((_, id) => [1, 2].map(step => ({ source: id, target: (id + step) % 120, dist: 1 })));
    const ringFile = path.join(path.dirname(bigFile), "ring-4.json");
    fs.writeFileSync(ringFile, JSON.stringify({ directed: false, multigraph: false, graph: { name: "ring-4" }, nodes: ringNodes, edges: ringEdges }));
    await upload(ringFile);
    await page.locator("select").filter({ has: page.locator("option", { hasText: "Maximal 3" }) }).selectOption("3");
    const searchButton = page.getByRole("button", { name: "Kritische Ausfälle suchen" });
    const started = Date.now();
    await searchButton.click();
    const searchAlert = page.locator('aside [role="alert"]').filter({ hasText: "abgebrochen" });
    await searchAlert.waitFor({ timeout: (SEARCH_LIMIT_SECONDS + 40) * 1000 });
    const seconds = (Date.now() - started) / 1000;
    const abortText = (await searchAlert.innerText()).replace(/\s+/g, " ");
    const asideText = (await page.locator("aside").innerText()).replace(/\s+/g, " ");
    check("D-11", "Suche über der Zeitgrenze: Abbruchmeldung im Suchbereich, ohne Ergebnis und ohne „Keine kritische Kombination“",
      new RegExp(`nach ${SEARCH_LIMIT_SECONDS} Sekunden abgebrochen`).test(abortText) && /Es gibt kein Ergebnis/.test(abortText)
        && !/Keine kritische Kombination/.test(asideText) && !/Kritische Kombination mit/.test(asideText)
        && await searchButton.isEnabled(),
      `${seconds.toFixed(1)} s bis zur Meldung: ${abortText.slice(0, 150)}`);
    check("D-12", "Der Abbruch kommt rechtzeitig (höchstens Zeitgrenze plus 15 Sekunden)", seconds <= SEARCH_LIMIT_SECONDS + 15, `${seconds.toFixed(1)} s`);
    await searchAlert.scrollIntoViewIfNeeded();
    await shot("demo_suche_abgebrochen.png", page.locator("aside"));

    // Eine Suche innerhalb der Zeitgrenze liefert weiterhin ein Ergebnis.
    await upload(FIXTURES.large);
    await searchButton.click();
    await page.locator('aside [role="status"]').filter({ hasText: /Kritische Kombination mit|Keine kritische Kombination/ }).waitFor({ timeout: 30000 });
    check("D-13", "Eine Suche innerhalb der Zeitgrenze liefert wie bisher ein Ergebnis",
      (await page.locator('aside [role="alert"]').filter({ hasText: "abgebrochen" }).count()) === 0,
      (await page.locator('aside [role="status"]').filter({ hasText: /Kombination/ }).first().innerText()).replace(/\s+/g, " ").slice(0, 100));

    check("D-14", "Alle Netzwerkanfragen dieser Prüfgruppe gehen an die eigene Adresse, keine an Drittserver",
      requestHosts.size === 1 && requestHosts.has(new URL(baseUrl).host), [...requestHosts].join(", "));

    check("D-10", "Keine unerwarteten Konsolenfehler außer den erwarteten Abweisungen (413/422)",
      consoleErrors.every(message => /status of (413|422)|Failed to load resource/.test(message)), consoleErrors.join(" | ").slice(0, 160));
  },
};
