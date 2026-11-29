import assert from "node:assert/strict";
import test from "node:test";

import {
  DEMO_BADGE,
  DEMO_DOCUMENT_TITLE,
  DEMO_TEXT,
  isDemoBuild,
} from "../../src/utils/demoNotice.js";

test("die Kennzeichnung erscheint nur im Demo-Build", () => {
  assert.equal(isDemoBuild({ VITE_DEMO: "weiterentwicklung" }), true);
  assert.equal(isDemoBuild({}), false);
  assert.equal(isDemoBuild({ VITE_DEMO: "1" }), false);
  assert.equal(isDemoBuild(undefined), false);
});

test("die Kennzeichnung nennt Weiterentwicklung, Grenzen und Datenschutzhinweis", () => {
  assert.match(DEMO_BADGE, /Weiterentwicklung nach der Abgabe/);
  assert.match(DEMO_DOCUMENT_TITLE, /Weiterentwicklung/);
  assert.match(DEMO_TEXT, /nicht der abgegebene Stand/);
  assert.match(DEMO_TEXT, /nicht mit Nutzenden geprüft/);
  assert.match(DEMO_TEXT, /Arbeitsspeicher/);
  assert.match(DEMO_TEXT, /begrenzt/);
  assert.match(DEMO_TEXT, /keine vertraulichen Daten/);
});

test("die Kennzeichnung behauptet keine Verbesserung", () => {
  assert.doesNotMatch(DEMO_TEXT, /besser|verbessert|gebrauchstauglich/i);
});
