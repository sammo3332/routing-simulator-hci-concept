"""Prüfung der Schutzmaßnahmen einer öffentlichen Demo über die HTTP-Schnittstelle.

Aufruf: python3 tests/demo/api_checks.py <Basis-URL der Demo>

Prüft gegen eine laufende Instanz mit den Grenzen aus dem Dockerfile (1 MiB,
300 Knoten, 100 Sitzungen, 20 s Zeitgrenze der Ausfallsuche). Das Skript legt
über 100 Sitzungen an und wartet einmal etwa 20 Sekunden auf den Abbruch einer
Ausfallsuche. Nicht Teil von `pytest` oder der CI; Exit-Code 1, sobald eine
Prüfung fehlschlägt.
"""
import json, sys, threading, time, urllib.request, urllib.error
BASE = sys.argv[1].rstrip("/")
import pathlib
FX = str(pathlib.Path(__file__).resolve().parents[1] / "fixtures") + "/"

def req(method, path, body=None, headers=None, timeout=120):
    data = body if isinstance(body, (bytes, type(None))) else json.dumps(body).encode()
    r = urllib.request.Request(BASE + path, data=data, method=method, headers=headers or {"Content-Type": "application/json"})
    t = time.time()
    try:
        with urllib.request.urlopen(r, timeout=timeout) as resp:
            raw, code = resp.read(), resp.status
    except urllib.error.HTTPError as e:
        raw, code = e.read(), e.code
    try: js = json.loads(raw)
    except Exception: js = raw[:200]
    return code, js, time.time() - t

def upload(name, payload=None):
    payload = open(FX + name, "rb").read() if payload is None else payload
    return req("POST", f"/api/sessions/import?filename={name}", payload, {"Content-Type": "application/octet-stream"})

results = []
def check(id_, text, ok, detail=""):
    results.append(ok); print(("bestanden       " if ok else "NICHT bestanden") + f" | {id_} | {text}" + (f" | {detail}" if detail else ""), flush=True)

# --- A6: ungültige Zahlen
code, js, _ = upload("topohub_mini.json"); sid = js["session_id"]
for name, path, body in [
    ("NaN in Anzeigeposition", f"/api/sessions/{sid}/scenario", '{"visualization":{"node_display_positions":{"A":{"x":NaN,"y":0}}}}'),
    ("-Infinity in Anzeigeposition", f"/api/sessions/{sid}/scenario", '{"visualization":{"node_display_positions":{"A":{"x":0,"y":-Infinity}}}}'),
    ("NaN als Suchgrenze", f"/api/sessions/{sid}/critical-failure-search", '{"max_k": NaN}'),
]:
    code, js, _ = req("POST", path, body.encode())
    check("P-1", f"Ungültige Zahl ({name}) gibt 422 statt 500", code == 422 and isinstance(js.get("detail"), list) and "input" not in js["detail"][0], f"HTTP {code}")
code, js, _ = req("PATCH", f"/api/sessions/{sid}", b'{"target_node_id": NaN}')
check("P-1", "Ungültige Zahl im PATCH gibt 422 statt 500", code == 422, f"HTTP {code}")

# --- Größen: Szenariodatei über 1 MiB, Szenario mit zu vielen Knoten
code, js, _ = req("POST", "/api/sessions/import-scenario", b" " * (1024 * 1024 + 2048))
check("P-2", "Szenariodatei über 1 MiB: 413 mit Code file_too_large", code == 413 and js.get("code") == "file_too_large" and "1 MiB" in js.get("detail", ""), f"HTTP {code} {js.get('detail')}")
n = 301
scenario = {"format_version": "1.0", "scenario_id": "s", "topology": {"topology_id": "t", "directed": False, "multigraph": False,
    "nodes": [{"id": f"n{i}"} for i in range(n)], "edges": [{"id": f"e{i}", "source": f"n{i}", "target": f"n{(i+1)%n}", "weight": 1} for i in range(n)]},
    "routing": {"strategy": "deterministic_shortest_path", "target_node_id": "n0", "weight_mode": "hop_count", "tie_breaker": "lexicographic_node_and_edge_id"},
    "failures": {"failed_edge_ids": []}}
code, js, dt = req("POST", "/api/sessions/import-scenario", json.dumps(scenario).encode())
check("P-3", "Szenario mit 301 Knoten: 422 vor der Neuberechnung, Code topology_too_large", code == 422 and js.get("code") == "topology_too_large" and "höchstens 300 Knoten" in js.get("detail", ""), f"HTTP {code} in {dt:.2f}s")
scenario["topology"]["nodes"] = scenario["topology"]["nodes"][:300]; scenario["topology"]["edges"] = scenario["topology"]["edges"][:299]
code, js, dt = req("POST", "/api/sessions/import-scenario", json.dumps(scenario).encode())
check("P-3b", "Szenario mit genau 300 Knoten wird noch geladen", code == 200, f"HTTP {code} in {dt:.2f}s")
code, js, _ = upload("x.json", json.dumps({"directed": False, "multigraph": False, "graph": {"name": "k"}, "nodes": [{"id": i} for i in range(5)], "edges": [{"source": i, "target": (i+1) % 5} for i in range(5)]}).encode())
check("P-3c", "Kleine Topologie im Rahmen der Grenzen wird geladen", code == 200, f"HTTP {code}")

# --- Sitzungsgrenze (100)
code, js, _ = upload("topohub_mini.json"); first = js["session_id"]
code, _, _ = req("GET", f"/api/sessions/{first}/scenario")
check("P-4", "Neue Sitzung ist zunächst abrufbar", code == 200, f"HTTP {code}")
last = None
for i in range(101):
    code, js, _ = upload("topohub_mini.json"); assert code == 200, code; last = js["session_id"]
c_first, j_first, _ = req("GET", f"/api/sessions/{first}/scenario")
c_last, _, _ = req("GET", f"/api/sessions/{last}/scenario")
check("P-4", "Nach über 100 weiteren Sitzungen ist die älteste verworfen (404 „session not found“), die neueste abrufbar", c_first == 404 and j_first.get("detail") == "session not found" and c_last == 200, f"älteste HTTP {c_first}, neueste HTTP {c_last}")

# --- Ausfallsuche: Zeitgrenze und Erreichbarkeit während der Suche
nodes = [{"id": i, "name": f"R{i}", "pos": [i % 12, i // 12]} for i in range(120)]
edges = [{"source": i, "target": (i + s) % 120, "dist": 1} for i in range(120) for s in (1, 2)]
code, js, _ = upload("ring.json", json.dumps({"directed": False, "multigraph": False, "graph": {"name": "ring"}, "nodes": nodes, "edges": edges}).encode())
ring = js["session_id"]; out = {}
def search():
    out["r"] = req("POST", f"/api/sessions/{ring}/critical-failure-search", {"max_k": 3}, timeout=180)
th = threading.Thread(target=search); th.start(); time.sleep(2)
health = [req("GET", "/api/health", timeout=30) for _ in range(4)]; th.join()
code, js, dt = out["r"]
check("P-5", "Suche über der Zeitgrenze: 422, Code search_time_limit, kein Status und kein Ergebnis, nach ca. 20 s", code == 422 and js.get("code") == "search_time_limit" and "status" not in js and "result" not in js and 19 <= dt <= 40, f"HTTP {code} nach {dt:.1f}s: {js.get('detail', '')[:110]}")
check("P-6", "Während der Suche bleibt /api/health erreichbar (alle Antworten 200)", all(h[0] == 200 for h in health), "Antwortzeiten " + ", ".join(f"{h[2]:.2f}s" for h in health))
code, js, dt = req("GET", f"/api/sessions/{ring}/scenario")
check("P-7", "Die Sitzung ist nach dem abgebrochenen Suchlauf unverändert abrufbar", code == 200, f"HTTP {code}")
print(f"\n{sum(results)} von {len(results)} Prüfungen bestanden.")
sys.exit(0 if all(results) else 1)
