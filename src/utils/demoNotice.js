// Kennzeichnung der öffentlichen Demo. Sie wird nur in dem Build angezeigt, der
// mit VITE_DEMO=weiterentwicklung gebaut wurde (siehe Dockerfile); die
// Webanwendung der Bachelorarbeit und das Windows-Programm bleiben unverändert.

export const DEMO_BADGE = "Weiterentwicklung nach der Abgabe";

export const DEMO_TEXT =
  "Öffentliche Demo mit den fünf Weiterentwicklungen nach der Bachelorarbeit – nicht der abgegebene Stand "
  + "und nicht mit Nutzenden geprüft. Hochgeladene Dateien liegen nur im Arbeitsspeicher des Servers und können "
  + "verschwinden; Größe und Umfang sind begrenzt. Bitte keine vertraulichen Daten hochladen.";

export const DEMO_REFERENCE_LABEL = "Webanwendung der Arbeit";
export const DEMO_REFERENCE_URL = "https://routing-simulator-hci-concept.onrender.com";

export const DEMO_DOCUMENT_TITLE = "Failover Routing Visualizer – Weiterentwicklung (Demo)";

export function isDemoBuild(env) {
  return env?.VITE_DEMO === "weiterentwicklung";
}
