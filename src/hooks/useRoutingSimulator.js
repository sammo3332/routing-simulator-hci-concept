import { useEffect, useMemo, useRef, useState } from "react";
import { describeScenario, downloadJson, scenarioFileName } from "../utils/scenarioFile";
import {
  exportScenario,
  importScenario,
  importTopology,
  searchCriticalFailures,
  updateSimulationSession,
} from "../services/backendService";
import { EDGE_IDLE, GOLD, PAD, RED, SVG_H, SVG_W, T1, T2 } from "../styles/sharedStyles";

function timestamp() {
  return new Date().toLocaleTimeString("de-DE", { hour12: false });
}

function edgeUnion(pathMap = {}) {
  const result = new Set();
  Object.values(pathMap).forEach(path => path?.edge_ids?.forEach(id => result.add(id)));
  return result;
}

function layoutNodes(nodes) {
  const positioned = nodes.filter(node => node.position);
  const canUsePositions = positioned.length === nodes.length && nodes.length > 1;
  if (canUsePositions) {
    const xs = nodes.map(node => node.position.x);
    const ys = nodes.map(node => node.position.y);
    const minX = Math.min(...xs);
    const maxX = Math.max(...xs);
    const minY = Math.min(...ys);
    const maxY = Math.max(...ys);
    if (maxX > minX && maxY > minY) {
      return Object.fromEntries(nodes.map(node => [
        node.id,
        {
          x: PAD + ((node.position.x - minX) / (maxX - minX)) * (SVG_W - PAD * 2),
          y: PAD + (1 - (node.position.y - minY) / (maxY - minY)) * (SVG_H - PAD * 2),
        },
      ]));
    }
  }
  return Object.fromEntries(nodes.map((node, index) => {
    const angle = (Math.PI * 2 * index) / Math.max(nodes.length, 1) - Math.PI / 2;
    return [
      node.id,
      {
        x: SVG_W / 2 + Math.cos(angle) * (SVG_W * 0.34),
        y: SVG_H / 2 + Math.sin(angle) * (SVG_H * 0.34),
      },
    ];
  }));
}

export function useRoutingSimulator() {
  const [simulation, setSimulation] = useState(null);
  const [selectedLinkId, setSelectedLinkId] = useState("");
  const [selectedTreeId, setSelectedTreeId] = useState("T1");
  const [criticalSearchMaxK, setCriticalSearchMaxK] = useState("2");
  const [criticalSearchResult, setCriticalSearchResult] = useState(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  // Name der zuletzt erfolgreich geladenen Topologiedatei; leer, wenn der
  // Zustand aus einem Szenario stammt.
  const [topologyFileName, setTopologyFileName] = useState(null);
  const [loadedScenario, setLoadedScenario] = useState(null);
  const [scenarioError, setScenarioError] = useState("");
  const [eventLog, setEventLog] = useState([
    { id: 1, time: timestamp(), type: "info", msg: "Bereit. Bitte TopoHub-JSON, SNDlib-XML oder GraphML laden." },
  ]);
  const logId = useRef(1);
  const eventLogEndRef = useRef(null);

  useEffect(() => {
    eventLogEndRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [eventLog]);

  const addLog = (type, msg) => {
    setEventLog(previous => [
      ...previous,
      { id: ++logId.current, time: timestamp(), type, msg },
    ]);
  };

  // Nur die zuletzt gestartete Anfrage darf den Zustand setzen. Eine verspätete
  // Antwort darf zum Beispiel ein inzwischen geladenes Szenario nicht ersetzen.
  const latestRequest = useRef(0);

  const run = async (description, operation) => {
    const requestId = ++latestRequest.current;
    setLoading(true);
    setError("");
    setScenarioError("");
    addLog("info", description);
    try {
      const next = await operation();
      if (requestId !== latestRequest.current) return null;
      setSimulation(next);
      if (!selectedLinkId || !next.topology.edges.some(edge => edge.id === selectedLinkId)) {
        setSelectedLinkId(next.topology.edges[0]?.id ?? "");
      }
      return next;
    } catch (requestError) {
      const message = requestError instanceof Error ? requestError.message : "Unbekannter Fehler";
      if (requestId !== latestRequest.current) return null;
      setError(message);
      addLog("alert", `FEHLER: ${message}`);
      return null;
    } finally {
      if (requestId === latestRequest.current) setLoading(false);
    }
  };

  const handleTopologyFile = async file => {
    const importTime = timestamp();
    const next = await run(
      `Importiere „${file.name}“…`,
      () => importTopology(file),
    );
    if (next) {
      // Erst nach erfolgreichem Import: ein fehlgeschlagener Import lässt den
      // bisherigen Zustand samt Suchergebnis unverändert.
      setCriticalSearchResult(null);
      setTopologyFileName(file.name);
      setLoadedScenario(null);
      setCriticalSearchMaxK(String(Math.min(2, next.topology.edges.length)));
      setEventLog([
        {
          id: ++logId.current,
          time: importTime,
          type: "info",
          msg: `Importiere „${file.name}“…`,
        },
        {
          id: ++logId.current,
          time: timestamp(),
          type: "success",
          msg: `Topologie geladen: ${next.topology.nodes.length} Knoten, ${next.topology.edges.length} Kanten.`,
        },
      ]);
    }
  };

  // Stellt einen gespeicherten fachlichen Zustand wieder her. Schlägt das
  // Laden fehl, bleibt der bisherige Zustand vollständig erhalten.
  // `onLoaded` erhält die Antwort unmittelbar vor der Übernahme, damit die
  // Ansicht (z. B. Knotenpositionen) im selben Schritt gesetzt werden kann.
  const loadScenarioFile = async (file, onLoaded) => {
    const importTime = timestamp();
    const requestId = ++latestRequest.current;
    setLoading(true);
    setError("");
    setScenarioError("");
    addLog("info", `Lade Szenario „${file.name}“…`);
    try {
      const next = await importScenario(file);
      if (requestId !== latestRequest.current) return null;
      onLoaded?.(next);
      setSimulation(next);
      setSelectedLinkId(next.topology.edges[0]?.id ?? "");
      setSelectedTreeId("T1");
      setCriticalSearchResult(null);
      setCriticalSearchMaxK(String(Math.min(2, next.topology.edges.length)));
      setTopologyFileName(null);
      setLoadedScenario({ fileName: file.name, snapshot: next.scenario?.snapshot ?? "absent" });
      const entries = [
        { type: "info", time: importTime, msg: `Lade Szenario „${file.name}“…` },
        { type: "success", time: timestamp(), msg: `Szenario geladen: ${describeScenario(next)}.` },
        {
          type: "success",
          time: timestamp(),
          msg: `Routing neu berechnet: ${next.result.reachable_node_count}/${next.result.node_count} Knoten erreichen das Ziel.`,
        },
      ];
      if (next.scenario?.snapshot === "differs") {
        entries.push({
          type: "alert",
          time: timestamp(),
          msg: "Gespeicherte Ergebnisse weichen von der Neuberechnung ab; angezeigt wird die Neuberechnung.",
        });
      }
      setEventLog(entries.map(entry => ({ ...entry, id: ++logId.current })));
      return next;
    } catch (requestError) {
      const message = requestError instanceof Error ? requestError.message : "Unbekannter Fehler";
      if (requestId !== latestRequest.current) return null;
      setScenarioError(message);
      addLog("alert", `FEHLER: Szenario nicht geladen. ${message}`);
      return null;
    } finally {
      if (requestId === latestRequest.current) setLoading(false);
    }
  };

  const saveScenario = async (visualization = null) => {
    if (!simulation) return;
    setLoading(true);
    setScenarioError("");
    try {
      const scenario = await exportScenario(simulation.session_id, visualization);
      const fileName = scenarioFileName(simulation.topology.name || simulation.topology.topology_id);
      downloadJson(fileName, scenario);
      // Bestätigt ist nur, dass der Download angestoßen wurde. Ob die Datei auf
      // dem Datenträger liegt, entscheidet der Browser bzw. der Speichern-Dialog
      // (der auch abgebrochen werden kann); dahin reicht die Seite nicht.
      addLog("info", `Download der Szenariodatei gestartet: ${fileName} (${describeScenario(simulation)}).`);
    } catch (requestError) {
      const message = requestError instanceof Error ? requestError.message : "Unbekannter Fehler";
      setScenarioError(message);
      addLog("alert", `FEHLER: Szenario nicht gespeichert. ${message}`);
    } finally {
      setLoading(false);
    }
  };

  const updateSession = async (patch, message) => {
    if (!simulation) return;
    const next = await run(message, () => updateSimulationSession(simulation.session_id, patch));
    if (next) {
      addLog(
        "success",
        `Routing neu berechnet: ${next.result.reachable_node_count}/${next.result.node_count} Knoten erreichen das Ziel.`,
      );
    }
    return next;
  };

  const setTargetNode = targetNodeId => updateSession(
    { target_node_id: targetNodeId },
    `Setze Zielknoten auf ${targetNodeId}.`,
  ).then(() => setCriticalSearchResult(null));

  const setWeightMode = weightMode => updateSession(
    { weight_mode: weightMode },
    `Wechsle Routingmetrik auf ${weightMode === "hop_count" ? "Hop-Anzahl" : "Kantengewicht"}.`,
  ).then(() => setCriticalSearchResult(null));

  const setRoutingStrategy = strategy => updateSession(
    { strategy },
    `Wechsle Routingstrategie auf ${strategy === "bonsai_greedy" ? "Bonsai (Greedy)" : "Kürzester Pfad"}.`,
  ).then(next => {
    if (next) setSelectedTreeId("T1");
    setCriticalSearchResult(null);
  });

  const findCriticalFailures = async () => {
    if (!simulation) return;
    setLoading(true);
    setError("");
    setCriticalSearchResult(null);
    const maxK = Number(criticalSearchMaxK);
    addLog(
      "info",
      `Suche kritische Kombinationen mit maximal ${maxK} Kantenausfällen.`,
    );
    try {
      const result = await searchCriticalFailures(simulation.session_id, maxK);
      setCriticalSearchResult(result);
      if (result.status === "found") {
        const consequence = result.failure_type === "routing_failure"
          ? `${result.affected_node_ids.length} Bonsai-Routingfehler`
          : `${result.affected_node_ids.length} unerreichbare Knoten`;
        addLog(
          "success",
          `Kritische Kombination gefunden: ${result.failed_edge_ids.join(", ")} (${consequence}).`,
        );
      } else {
        addLog(
          "success",
          `Keine kritische Kombination mit maximal ${maxK} Ausfällen gefunden.`,
        );
      }
    } catch (requestError) {
      const message = requestError instanceof Error
        ? requestError.message
        : "Unbekannter Fehler";
      // Eine gescheiterte oder abgebrochene Suche ist kein Ergebnis. Die
      // Meldung erscheint dort, wo die Suche gestartet wurde.
      setCriticalSearchResult({ status: "failed", message });
      addLog("alert", `FEHLER: ${message}`);
    } finally {
      setLoading(false);
    }
  };

  const applyCriticalFailureResult = () => {
    if (criticalSearchResult?.status !== "found") return;
    updateSession(
      { failed_edge_ids: criticalSearchResult.failed_edge_ids },
      `Übernehme kritische Kombination: ${criticalSearchResult.failed_edge_ids.join(", ")}.`,
    );
  };

  const simulateLinkFailure = () => {
    if (!simulation || !selectedLinkId) return;
    const failures = new Set(simulation.failures.failed_edge_ids);
    failures.add(selectedLinkId);
    updateSession(
      { failed_edge_ids: [...failures] },
      `Schalte Kante ${selectedLinkId} aus.`,
    );
  };

  const restoreSelectedLink = () => {
    if (!simulation || !selectedLinkId) return;
    updateSession(
      {
        failed_edge_ids: simulation.failures.failed_edge_ids.filter(
          edgeId => edgeId !== selectedLinkId,
        ),
      },
      `Stelle Kante ${selectedLinkId} wieder her.`,
    );
  };

  const toggleLinkFailure = edgeId => {
    if (!simulation || !edgeId || loading) return;
    const failures = new Set(simulation.failures.failed_edge_ids);
    const restoring = failures.delete(edgeId);
    if (!restoring) failures.add(edgeId);
    setSelectedLinkId(edgeId);
    updateSession(
      { failed_edge_ids: [...failures] },
      restoring
        ? `Stelle Kante ${edgeId} wieder her.`
        : `Schalte Kante ${edgeId} aus.`,
    );
  };

  const repairNetwork = () => updateSession(
    { failed_edge_ids: [] },
    "Stelle alle Kanten wieder her.",
  );

  const topology = simulation?.topology;
  const bonsai = simulation?.result.bonsai ?? null;
  const selectedTree = bonsai?.arborescences.find(
    tree => tree.tree_id === selectedTreeId,
  ) ?? bonsai?.arborescences[0] ?? null;
  const treeArcByEdgeId = useMemo(
    () => new Map((selectedTree?.arcs ?? []).map(arc => [arc.edge_id, arc])),
    [selectedTree],
  );
  const failedEdgeIds = useMemo(
    () => new Set(simulation?.failures.failed_edge_ids ?? []),
    [simulation],
  );
  const affectedNodeIds = useMemo(
    () => new Set(simulation?.result.affected_node_ids ?? []),
    [simulation],
  );
  const changedNodeIds = useMemo(
    () => new Set(simulation?.result.changed_node_ids ?? []),
    [simulation],
  );
  const baselineEdgeIds = useMemo(
    () => edgeUnion(simulation?.result.baseline_paths),
    [simulation],
  );
  const currentEdgeIds = useMemo(
    () => edgeUnion(simulation?.result.current_paths),
    [simulation],
  );
  const positions = useMemo(
    () => layoutNodes(topology?.nodes ?? []),
    [topology],
  );

  const graphNodes = (topology?.nodes ?? []).map(node => ({
    ...node,
    position: positions[node.id],
    target: node.id === simulation.routing.target_node_id,
    affected: affectedNodeIds.has(node.id),
    changed: changedNodeIds.has(node.id),
  }));
  const graphLinks = (topology?.edges ?? []).map(edge => {
    const sourcePosition = positions[edge.source];
    const targetPosition = positions[edge.target];
    const failed = failedEdgeIds.has(edge.id);
    const current = currentEdgeIds.has(edge.id);
    const baseline = baselineEdgeIds.has(edge.id);
    return {
      ...edge,
      sourcePosition,
      targetPosition,
      midpoint: {
        x: (sourcePosition.x + targetPosition.x) / 2,
        y: (sourcePosition.y + targetPosition.y) / 2,
      },
      failed,
      current,
      baseline,
      selected: edge.id === selectedLinkId,
      treeArc: treeArcByEdgeId.get(edge.id) ?? null,
      color: failed ? RED : current ? T1 : baseline ? T2 : EDGE_IDLE,
    };
  });

  const routingLinkOptions = (topology?.edges ?? []).map(edge => ({
    value: edge.id,
    label: `${failedEdgeIds.has(edge.id) ? "⚠ " : ""}${edge.source} ↔ ${edge.target} (${edge.id})`,
  }));
  const nodeOptions = (topology?.nodes ?? []).map(node => ({
    value: node.id,
    label: node.label ? `${node.label} (${node.id})` : node.id,
  }));
  const routeRows = Object.entries(simulation?.result.current_paths ?? {})
    .filter(([nodeId]) => nodeId !== simulation.routing.target_node_id)
    .map(([nodeId, path]) => ({
      nodeId,
      path,
      affected: affectedNodeIds.has(nodeId),
      changed: changedNodeIds.has(nodeId),
      bonsaiStatus: bonsai?.route_status_by_node[nodeId] ?? null,
    }))
    .sort((left, right) => left.nodeId.localeCompare(right.nodeId));

  return {
    simulation,
    topology,
    loading,
    error,
    eventLog,
    eventLogEndRef,
    logEvent: addLog,
    handleTopologyFile,
    topologyFileName,
    loadedScenario,
    scenarioError,
    loadScenarioFile,
    saveScenario,
    setTargetNode,
    setRoutingStrategy,
    setWeightMode,
    selectedTreeId,
    setSelectedTreeId,
    selectedTree,
    treeOptions: (bonsai?.arborescences ?? []).map(tree => ({
      value: tree.tree_id,
      label: `${tree.tree_id} · Tiefe ${tree.depth}`,
    })),
    selectedLinkId,
    setSelectedLinkId,
    selectedLinkFailed: failedEdgeIds.has(selectedLinkId),
    routingLinkOptions,
    nodeOptions,
    simulateLinkFailure,
    restoreSelectedLink,
    toggleLinkFailure,
    repairNetwork,
    criticalSearchMaxK,
    setCriticalSearchMaxK,
    criticalSearchResult,
    findCriticalFailures,
    applyCriticalFailureResult,
    graphNodes,
    graphLinks,
    routeRows,
    failedCount: failedEdgeIds.size,
    affectedCount: affectedNodeIds.size,
    T1,
    T2,
    RED,
    GOLD,
    SVG_W,
    SVG_H,
  };
}
