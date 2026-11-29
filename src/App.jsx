import { useState } from "react";
import AlgorithmSelector from "./components/AlgorithmSelector";
import DemoNotice from "./components/DemoNotice";
import DetailsPanelHandle from "./components/DetailsPanelHandle";
import FileUploader from "./components/FileUploader";
import ScenarioControls from "./components/ScenarioControls";
import GraphZoomControls from "./components/GraphZoomControls";
import SelectField from "./components/SelectField";
import SidebarSection from "./components/SidebarSection";
import { useGraphViewport } from "./hooks/useGraphViewport";
import { useGraphLayout } from "./hooks/useGraphLayout";
import { useResizableDetailsPanel } from "./hooks/useResizableDetailsPanel";
import { useRoutingSimulator } from "./hooks/useRoutingSimulator";
import { EDGE_IDLE, S } from "./styles/sharedStyles";
import { buildInterpretation } from "./utils/interpretation";
import { createGraphImage, downloadBlob } from "./utils/graphImageExport";
import { placeNodeTooltip, shortenSegmentEnd, visibleGraphBounds } from "./utils/graphLayout";
import { graphLegendItems } from "./utils/graphLegend";
import { exportHeaderItems } from "./utils/imageExport";
import { buildNodeAbbreviations, isNodeLabelVisible } from "./utils/nodePresentation";

const ROUTE_HIGHLIGHT_NONE = "__hide_routes__";
// Knotenradius 16 plus Abstand: die Pfeilspitze endet sichtbar am Knotenrand.
const TREE_ARROW_INSET = 19;

const panel = {
  background: "#131720",
  border: "1px solid #252b3b",
  borderRadius: 10,
};

function Metric({ label, value, color = "#e2e8f4" }) {
  return (
    <div>
      <div style={{ fontSize: 9, color: "#64708a", textTransform: "uppercase", letterSpacing: ".08em" }}>{label}</div>
      <div style={{ fontSize: 12, fontWeight: 800, color, ...S.mono }}>{value}</div>
    </div>
  );
}

function EmptyState() {
  return (
    <div style={{ height: "100%", display: "grid", placeItems: "center", padding: 30, textAlign: "center" }}>
      <div>
        <div style={{ fontSize: 38, marginBottom: 12 }}>🕸️</div>
        <div style={{ fontWeight: 800, fontSize: 16, marginBottom: 6 }}>Noch keine Topologie geladen</div>
        <div style={{ color: "#7a8499", maxWidth: 470, lineHeight: 1.6 }}>
          Lade links eine TopoHub-JSON-, SNDlib-XML- oder GraphML-Datei. Danach kannst du
          Zielknoten wählen, Kanten ausfallen lassen und die tatsächlich berechneten
          Routingzustände vergleichen. Ein gespeichertes Szenario öffnest du über
          „Szenario laden“.
        </div>
      </div>
    </div>
  );
}

function GraphNodeTooltip({ node, bounds }) {
  const label = node.label || node.id;
  const width = Math.min(190, Math.max(72, label.length * 6.2 + 20));
  const { x, y } = placeNodeTooltip(node.position, { width, height: 25 }, bounds);
  return (
    <g pointerEvents="none" aria-hidden="true" data-export="skip">
      <rect x={x} y={y} width={width} height={25} rx={5} fill="#080b12" stroke="#64748b" strokeWidth={1.5} />
      <text x={x + width / 2} y={y + 16.5} textAnchor="middle" fill="#f8fafc" fontSize={10.5} fontWeight="800">{label}</text>
    </g>
  );
}

export default function App() {
  const [eventLogOpen, setEventLogOpen] = useState(false);
  const [showAllNodeNames, setShowAllNodeNames] = useState(false);
  const [highlightedSourceNodeId, setHighlightedSourceNodeId] = useState("");
  const [hoveredNodeId, setHoveredNodeId] = useState("");
  const [exportingImage, setExportingImage] = useState(false);
  const simulator = useRoutingSimulator();
  const {
    simulation, topology, loading, error, eventLog, eventLogEndRef, logEvent,
    handleTopologyFile, topologyFileName, loadedScenario, scenarioError,
    loadScenarioFile, saveScenario, setTargetNode, setRoutingStrategy, setWeightMode,
    selectedTreeId, setSelectedTreeId, selectedTree, treeOptions,
    selectedLinkId, setSelectedLinkId, selectedLinkFailed,
    routingLinkOptions, nodeOptions, simulateLinkFailure, restoreSelectedLink,
    toggleLinkFailure, repairNetwork, graphNodes: originalGraphNodes,
    graphLinks: originalGraphLinks, routeRows, failedCount, affectedCount,
    criticalSearchMaxK, setCriticalSearchMaxK, criticalSearchResult,
    findCriticalFailures, applyCriticalFailureResult,
    T1, T2, RED, GOLD, SVG_W, SVG_H,
  } = simulator;
  const graphLayout = useGraphLayout({
    nodes: originalGraphNodes,
    links: originalGraphLinks,
    resetKey: simulation?.session_id,
  });
  const { nodes: graphNodes, links: graphLinks } = graphLayout;
  const graphViewport = useGraphViewport({
    width: SVG_W,
    height: SVG_H,
    nodes: graphNodes,
    resetKey: simulation?.session_id,
    onMoveNode: graphLayout.moveNode,
  });
  const detailsPanel = useResizableDetailsPanel(simulation?.session_id);

  const targetNodeId = simulation?.routing.target_node_id ?? "";
  const routingStrategy = simulation?.routing.strategy ?? "deterministic_shortest_path";
  const bonsai = simulation?.result.bonsai ?? null;
  const weightMode = simulation?.routing.weight_mode ?? "hop_count";
  const latestEvent = eventLog[eventLog.length - 1];
  const failedEdges = simulation
    ? topology.edges.filter(edge => simulation.failures.failed_edge_ids.includes(edge.id))
    : [];
  const unreachableNodeIds = bonsai?.physically_unreachable_node_ids
    ?? simulation?.result.affected_node_ids
    ?? [];
  const routingFailureNodeIds = bonsai?.routing_failure_node_ids ?? [];
  const failedRoutingNodeIdSet = new Set(simulation?.result.affected_node_ids ?? []);
  const reroutedNodeIds = (simulation?.result.changed_node_ids ?? [])
    .filter(nodeId => !failedRoutingNodeIdSet.has(nodeId));
  const reachableCount = simulation?.result.reachable_node_count ?? 0;
  const nodeCount = simulation?.result.node_count ?? 0;
  const networkStatus = routingFailureNodeIds.length
    ? { label: "Bonsai-Routingfehler", color: RED, background: "rgba(255,64,64,.10)" }
    : unreachableNodeIds.length
      ? { label: "Physisch getrennt", color: RED, background: "rgba(255,64,64,.10)" }
    : failedEdges.length
      ? { label: "Failover aktiv", color: GOLD, background: "rgba(251,191,36,.10)" }
      : { label: "Normalbetrieb", color: "#22c55e", background: "rgba(34,197,94,.10)" };
  const activeSourceNodeId = highlightedSourceNodeId
    && highlightedSourceNodeId !== targetNodeId
    && topology?.nodes.some(node => node.id === highlightedSourceNodeId)
    ? highlightedSourceNodeId
    : "";
  const showAllNodeLabels = showAllNodeNames || graphViewport.viewport.scale >= 1.25;
  const nodeAbbreviations = buildNodeAbbreviations(graphNodes);
  const hideRouteHighlights = highlightedSourceNodeId === ROUTE_HIGHLIGHT_NONE;
  const sourceNodeOptions = [
    { value: "", label: "Alle Routen" },
    { value: ROUTE_HIGHLIGHT_NONE, label: "Keine Route hervorheben" },
    ...nodeOptions.filter(option => option.value !== targetNodeId),
  ];
  const focusedBaselineEdgeIds = new Set(
    simulation?.result.baseline_paths?.[activeSourceNodeId]?.edge_ids ?? [],
  );
  const focusedCurrentEdgeIds = new Set(
    simulation?.result.current_paths?.[activeSourceNodeId]?.edge_ids ?? [],
  );
  const visibleGraphLinks = hideRouteHighlights
    ? graphLinks.map(link => ({ ...link, baseline: false, current: false }))
    : activeSourceNodeId
      ? graphLinks.map(link => ({
        ...link,
        baseline: focusedBaselineEdgeIds.has(link.id),
        current: focusedCurrentEdgeIds.has(link.id),
      }))
      : graphLinks;
  const visibleGraphNodes = [...graphNodes].sort((left, right) => {
    const leftPriority = left.target ? 2 : left.id === activeSourceNodeId ? 1 : 0;
    const rightPriority = right.target ? 2 : right.id === activeSourceNodeId ? 1 : 0;
    return leftPriority - rightPriority;
  });
  const hoveredNode = graphNodes.find(node => node.id === hoveredNodeId) ?? null;
  const hoveredNodeLabelVisible = hoveredNode
    ? isNodeLabelVisible(hoveredNode, showAllNodeLabels, activeSourceNodeId)
    : false;
  const failedEdgeSummary = failedEdges.length
    ? failedEdges.length <= 3
      ? failedEdges.map(edge => `${edge.id} ${edge.source}–${edge.target}`).join(", ")
      : failedEdges.map(edge => edge.id).join(", ")
    : "keine";
  const interpretation = simulation
    ? buildInterpretation({
      strategy: routingStrategy,
      edgeConnectivity: bonsai?.edge_connectivity ?? 0,
      failedEdgeCount: failedEdges.length,
      failedEdgeSummary,
      reroutedNodeIds,
      unreachableNodeIds,
      routingFailureNodeIds,
      targetNodeId,
      reachableCount,
      nodeCount,
    })
    : "";
  const latestStatusText = latestEvent
    ? latestEvent.msg.startsWith("Routing neu berechnet:")
      ? `Letzte Berechnung: ${reachableCount} von ${nodeCount} Knoten erreichen das Ziel.`
      : `Letzter Status: ${latestEvent.msg}`
    : "Noch keine Ereignisse.";
  const searchLimitOptions = Array.from(
    { length: Math.min(3, topology?.edges.length ?? 0) },
    (_, index) => ({
      value: String(index + 1),
      label: `Maximal ${index + 1} gleichzeitige${index ? "" : "r"} Ausfall${index ? "e" : ""}`,
    }),
  );
  const criticalEdges = criticalSearchResult?.status === "found"
    ? criticalSearchResult.failed_edge_ids.map(edgeId => {
      const edge = topology.edges.find(item => item.id === edgeId);
      return edge ? `${edge.id} ${edge.source}–${edge.target}` : edgeId;
    })
    : [];
  const legendItems = graphLegendItems({ T1, T2, RED, GOLD, EDGE_IDLE }, Boolean(bonsai));

  // Bild der gesamten Topologie als SVG oder PNG. Es wird nur aus der Ansicht
  // gelesen: keine Berechnung, keine Anfrage, keine Änderung an Zustand oder Ansicht.
  const exportGraphImage = async format => {
    if (!simulation || loading || exportingImage) return;
    setExportingImage(true);
    try {
      const topologyName = topology.name || topology.topology_id;
      const targetOption = nodeOptions.find(option => option.value === targetNodeId);
      const image = await createGraphImage({
        format,
        svgElement: graphViewport.svgRef.current,
        showAllNodeNames,
        topologyName,
        legendItems,
        headerItems: exportHeaderItems({
          topologyName,
          targetLabel: targetOption?.label ?? targetNodeId,
          strategy: routingStrategy,
          weightMode,
          failureCount: failedCount,
          treeId: bonsai ? (selectedTree?.tree_id ?? selectedTreeId) : "",
          routeDisplay: hideRouteHighlights
            ? "Keine Route hervorgehoben"
            : activeSourceNodeId ? `Route von ${activeSourceNodeId}` : "",
        }, {
          topology: "#60a5fa", target: GOLD, strategy: "#a78bfa", failure: RED, ok: "#22c55e", muted: "#9aa5bb",
        }),
      });
      downloadBlob(image.fileName, image.blob);
      // Bestätigt ist nur der angestoßene Download, nicht die Datei auf dem Datenträger.
      logEvent("info", `Download der ${format.toUpperCase()}-Datei gestartet: ${image.fileName}`
        + (format === "png" ? ` (${image.pixelWidth} × ${image.pixelHeight} Pixel).` : "."));
    } catch (exportError) {
      const message = exportError instanceof Error ? exportError.message : "Unbekannter Fehler";
      logEvent("alert", `FEHLER: ${format.toUpperCase()}-Bild nicht erzeugt. ${message}`);
    } finally {
      setExportingImage(false);
    }
  };

  return (
    <div style={{ height: "100vh", display: "flex", flexDirection: "column", background: "#0d0f14", color: "#e2e8f4", fontFamily: "system-ui,-apple-system,sans-serif", fontSize: 13, overflow: "hidden" }}>
      <DemoNotice />
      <style>{`
        * { box-sizing: border-box }
        ::-webkit-scrollbar { width: 5px; height: 5px }
        ::-webkit-scrollbar-thumb { background: #2e3650; border-radius: 4px }
        button:disabled { cursor: not-allowed !important; opacity: .45 }
      `}</style>

      <header style={{ height: 48, background: "#131720", borderBottom: "1px solid #252b3b", display: "flex", alignItems: "center", padding: "0 18px", gap: 12, flexShrink: 0 }}>
        <div style={{ width: 28, height: 28, borderRadius: 7, background: "linear-gradient(135deg,#2563eb,#7c3aed)", display: "grid", placeItems: "center" }}>↪</div>
        <div>
          <div style={{ fontWeight: 800 }}>Failover Routing Visualizer</div>
          <div style={{ fontSize: 9, color: "#64708a" }}>Interaktive Analyse von Failover-Routingzuständen</div>
        </div>
        {simulation && (
          <>
            <div style={{ width: 1, height: 24, background: "#252b3b", marginLeft: 8 }} />
            <Metric label="Topologie" value={topology.name || topology.topology_id} color="#60a5fa" />
            <Metric label="Knoten / Kanten" value={`${topology.nodes.length} / ${topology.edges.length}`} />
            <Metric label="Ausfälle" value={failedCount} color={failedCount ? RED : "#22c55e"} />
            <Metric label="Unerreichbar" value={affectedCount} color={affectedCount ? RED : "#22c55e"} />
          </>
        )}
        <div style={{ marginLeft: "auto", display: "flex", alignItems: "center", gap: 6, fontSize: 10, color: loading ? GOLD : "#22c55e", fontWeight: 700 }}>
          <span style={{ width: 7, height: 7, borderRadius: "50%", background: loading ? GOLD : "#22c55e" }} />
          {loading ? "Berechnung läuft" : "Bereit"}
        </div>
      </header>

      <div style={{ flex: 1, minHeight: 0, display: "flex" }}>
        <aside style={{ width: 285, flexShrink: 0, background: "#131720", borderRight: "1px solid #252b3b", overflowY: "auto" }}>
          <div style={{ padding: "14px 15px", borderBottom: "1px solid #252b3b" }}>
            <div style={{ fontSize: 11, fontWeight: 900, textTransform: "uppercase", letterSpacing: ".1em" }}>Simulationssteuerung</div>
            <div style={{ color: "#64708a", fontSize: 10, marginTop: 3 }}>Import → Ziel → Fehlerzustand</div>
          </div>

          <SidebarSection title="Topologie laden" accent="#3b82f6">
            <FileUploader onFile={handleTopologyFile} fileName={topologyFileName} disabled={loading} />
            {error && (
              <div role="alert" style={{ padding: "8px 9px", border: "1px solid rgba(255,64,64,.35)", background: "rgba(255,64,64,.08)", borderRadius: 6, color: "#ff8080", fontSize: 10, lineHeight: 1.45 }}>
                {error}
              </div>
            )}
          </SidebarSection>

          <SidebarSection title="Szenario" accent="#64708a">
            <ScenarioControls
              canSave={Boolean(simulation)}
              disabled={loading}
              loadedScenario={loadedScenario}
              error={scenarioError}
              onSave={() => saveScenario({
                show_labels: showAllNodeNames,
                node_display_positions: graphLayout.positions,
              })}
              onLoad={file => loadScenarioFile(file, next => {
                const view = next.scenario?.visualization;
                setShowAllNodeNames(Boolean(view?.show_labels));
                setHighlightedSourceNodeId("");
                graphLayout.restore(next.session_id, view?.node_display_positions);
              })}
            />
          </SidebarSection>

          <SidebarSection title="Routing-Einstellungen" accent="#a78bfa">
            <SelectField label="Zielknoten" value={targetNodeId} onChange={setTargetNode} options={nodeOptions} disabled={loading} />
            <AlgorithmSelector
              value={routingStrategy}
              onChange={setRoutingStrategy}
              disabled={!simulation || loading}
            />
            <SelectField
              label="Routingmetrik"
              value={weightMode}
              onChange={setWeightMode}
              disabled={loading || routingStrategy === "bonsai_greedy"}
              options={[
                { value: "hop_count", label: "Hop-Anzahl" },
                { value: "edge_weight", label: "Kantengewicht" },
              ]}
            />
            <SelectField
              label="Route hervorheben"
              value={hideRouteHighlights ? ROUTE_HIGHLIGHT_NONE : activeSourceNodeId}
              onChange={setHighlightedSourceNodeId}
              disabled={!simulation}
              options={sourceNodeOptions}
            />
            {bonsai && (
              <>
                <SelectField
                  label="Arboreszenz anzeigen"
                  value={selectedTree?.tree_id ?? selectedTreeId}
                  onChange={setSelectedTreeId}
                  options={treeOptions}
                />
                <div style={{ padding: "7px 8px", borderRadius: 6, background: "rgba(167,139,250,.08)", border: "1px solid rgba(167,139,250,.25)", color: "#c4b5fd", fontSize: 9.5, lineHeight: 1.45 }}>
                  Kantenkonnektivität k = {bonsai.edge_connectivity}. Die violetten Pfeile zeigen {selectedTree?.tree_id ?? "den gewählten Baum"} in Richtung des Zielknotens.
                </div>
              </>
            )}
            {!simulation && <div style={{ color: "#64708a", fontSize: 10 }}>Nach dem Import verfügbar.</div>}
          </SidebarSection>

          <SidebarSection title="Kantenfehler" accent={RED}>
            <div style={{ color: "#7a8499", fontSize: 9.5, lineHeight: 1.45, marginBottom: 9 }}>
              Kante im Graphen anklicken, um sie ausfallen zu lassen. Ein weiterer Klick stellt sie wieder her.
            </div>
            <SelectField label="Kante" value={selectedLinkId} onChange={setSelectedLinkId} options={routingLinkOptions} />
            <div style={{ marginBottom: 9, padding: "7px 8px", borderRadius: 6, background: "#181c2c", border: "1px solid #252b3b", color: failedEdges.length ? "#ff9a9a" : "#64708a", fontSize: 9.5, lineHeight: 1.45, overflowWrap: "anywhere" }}>
              <strong>Aktive Ausfälle ({failedEdges.length}):</strong>{" "}
              {failedEdges.length ? failedEdgeSummary : "keine"}
            </div>
            <button
              onClick={selectedLinkFailed ? restoreSelectedLink : simulateLinkFailure}
              disabled={!simulation || !selectedLinkId || loading}
              style={{ width: "100%", padding: "9px", borderRadius: 6, border: `1px solid ${selectedLinkFailed ? "rgba(34,197,94,.35)" : "rgba(255,64,64,.35)"}`, background: selectedLinkFailed ? "rgba(34,197,94,.12)" : "linear-gradient(135deg,#dc2626,#991b1b)", color: "white", fontWeight: 800, cursor: "pointer", marginBottom: 7 }}
            >
              {selectedLinkFailed ? "↻ Ausgewählte Kante wiederherstellen" : "✂ Ausgewählte Kante ausfallen lassen"}
            </button>
            <button
              onClick={repairNetwork}
              disabled={!failedCount || loading}
              style={{ width: "100%", padding: "8px", borderRadius: 6, border: "1px solid #2e3650", background: "transparent", color: "#9aa5bb", fontWeight: 700, cursor: "pointer" }}
            >
              Alle Kanten wiederherstellen
            </button>
          </SidebarSection>

          <SidebarSection title="Automatische Prüfung" accent={GOLD}>
            <div style={{ color: "#7a8499", fontSize: 9.5, lineHeight: 1.45, marginBottom: 9 }}>
              {routingStrategy === "bonsai_greedy"
                ? "Sucht die kleinste Kombination, bei der physisch noch ein Weg existiert, Bonsai das Ziel aber nicht erreicht."
                : "Sucht die kleinste Kombination ausgefallener Kanten, durch die Knoten das Ziel nicht mehr erreichen."}
            </div>
            <SelectField
              label="Suchgrenze"
              value={criticalSearchMaxK}
              onChange={value => {
                setCriticalSearchMaxK(value);
              }}
              options={searchLimitOptions}
            />
            <button
              onClick={findCriticalFailures}
              disabled={!simulation || loading || !searchLimitOptions.length}
              style={{ width: "100%", padding: "8px", borderRadius: 6, border: "1px solid rgba(251,191,36,.35)", background: "rgba(251,191,36,.10)", color: GOLD, fontWeight: 800, cursor: "pointer", marginBottom: 8 }}
            >
              {loading ? "Prüfung läuft …" : "Kritische Ausfälle suchen"}
            </button>

            {criticalSearchResult?.status === "found" && (
              <div role="status" style={{ padding: "8px", borderRadius: 6, border: "1px solid rgba(255,64,64,.30)", background: "rgba(255,64,64,.07)", fontSize: 9.5, lineHeight: 1.5 }}>
                <div style={{ color: RED, fontWeight: 800, marginBottom: 3 }}>
                  Kritische Kombination mit {criticalSearchResult.found_at_k} Kanten
                </div>
                <div style={{ overflowWrap: "anywhere" }}>{criticalEdges.join(", ")}</div>
                <div style={{ color: "#9aa5bb", marginTop: 3 }}>
                  Folge: {criticalSearchResult.affected_node_ids.length} {criticalSearchResult.failure_type === "routing_failure" ? "Routingfehler trotz physischer Verbindung" : "unerreichbare Knoten"} · {criticalSearchResult.tested_combinations} Kombinationen geprüft
                </div>
                <button
                  onClick={applyCriticalFailureResult}
                  disabled={loading}
                  style={{ width: "100%", marginTop: 7, padding: "7px", borderRadius: 5, border: `1px solid ${RED}`, background: "transparent", color: "#ff9a9a", fontWeight: 800, cursor: "pointer" }}
                >
                  In Simulation übernehmen
                </button>
              </div>
            )}

            {criticalSearchResult?.status === "failed" && (
              <div role="alert" style={{ padding: "8px", borderRadius: 6, border: "1px solid rgba(255,64,64,.35)", background: "rgba(255,64,64,.08)", color: "#ff8080", fontSize: 9.5, lineHeight: 1.5 }}>
                {criticalSearchResult.message}
              </div>
            )}

            {criticalSearchResult?.status === "not_found" && (
              <div role="status" style={{ padding: "8px", borderRadius: 6, border: "1px solid rgba(34,197,94,.30)", background: "rgba(34,197,94,.07)", color: "#9ad9ad", fontSize: 9.5, lineHeight: 1.5 }}>
                Keine kritische Kombination mit maximal {criticalSearchResult.max_k} Ausfällen gefunden. {criticalSearchResult.tested_combinations} Kombinationen wurden geprüft.
              </div>
            )}
          </SidebarSection>

        </aside>

        <main ref={detailsPanel.containerRef} style={{ flex: 1, minWidth: 0, minHeight: 0, padding: 12, display: "flex", flexDirection: "column" }}>
          <section style={{ ...panel, overflow: "hidden", display: "flex", flexDirection: "column", flex: "1 1 0", minHeight: 280 }}>
            <div style={{ height: 38, padding: "0 13px", borderBottom: "1px solid #252b3b", display: "flex", alignItems: "center", fontWeight: 800 }}>
              Netzwerkzustand
              {simulation && <span style={{ marginLeft: 8, color: "#64708a", fontSize: 10, fontWeight: 500 }}>{topology.source}</span>}
            </div>
            {simulation && (
              <div style={{ padding: "8px 12px", borderBottom: "1px solid #252b3b", display: "flex", alignItems: "center", gap: 14, flexWrap: "wrap", background: networkStatus.background }}>
                <div style={{ display: "flex", alignItems: "center", gap: 7, fontWeight: 900, color: networkStatus.color }}>
                  <span style={{ width: 8, height: 8, borderRadius: "50%", background: networkStatus.color }} />
                  {networkStatus.label}
                </div>
                <Metric label="Erreichbarkeit" value={`${reachableCount}/${nodeCount} erreichbar`} color={unreachableNodeIds.length ? RED : "#22c55e"} />
                <Metric label="Aktive Kantenausfälle" value={failedEdges.length} color={failedEdges.length ? RED : "#22c55e"} />
                <Metric label="Umgeleitete Routen" value={reroutedNodeIds.length} color={reroutedNodeIds.length ? T2 : "#22c55e"} />
                <Metric label="Physisch getrennte Knoten" value={unreachableNodeIds.length} color={unreachableNodeIds.length ? RED : "#22c55e"} />
              </div>
            )}
            <div style={{ flex: 1, minHeight: 0, position: "relative" }}>
              {simulation && (
                <GraphZoomControls
                  scale={graphViewport.viewport.scale}
                  showAllLabels={showAllNodeNames}
                  onZoomIn={graphViewport.zoomIn}
                  onZoomOut={graphViewport.zoomOut}
                  onFit={graphViewport.fit}
                  onResetPositions={graphLayout.reset}
                  hasMovedNodes={graphLayout.hasChanges}
                  onToggleLabels={() => setShowAllNodeNames(current => !current)}
                  onExportSvg={() => exportGraphImage("svg")}
                  onExportPng={() => exportGraphImage("png")}
                  exportDisabled={loading || exportingImage}
                />
              )}
              {!simulation ? <EmptyState /> : (
                <svg
                  ref={graphViewport.svgRef}
                  viewBox={`0 0 ${SVG_W} ${SVG_H}`}
                  tabIndex={0}
                  aria-label="Netzwerkgraph. Knoten ziehen, um ihre Position zu ändern. Mausrad zum Zoomen, freie Fläche zum Verschieben."
                  {...graphViewport.svgHandlers}
                  style={{
                    width: "100%",
                    height: "100%",
                    display: "block",
                    cursor: graphViewport.isPanning ? "grabbing" : "grab",
                    touchAction: "none",
                    userSelect: "none",
                  }}
                >
                  <defs>
                    <marker id="tree-arrow" markerWidth="7" markerHeight="7" refX="6" refY="3.5" orient="auto" markerUnits="strokeWidth">
                      <path d="M0,0 L7,3.5 L0,7 Z" fill="#a78bfa" />
                    </marker>
                  </defs>
                  <rect
                    x={0}
                    y={0}
                    width={SVG_W}
                    height={SVG_H}
                    fill="transparent"
                    data-pan-surface="true"
                  />
                  <g data-graph-scene="true" transform={`translate(${graphViewport.viewport.x} ${graphViewport.viewport.y}) scale(${graphViewport.viewport.scale})`}>
                  {visibleGraphLinks.map(link => {
                    const arcStart = link.treeArc?.source === link.source ? link.sourcePosition : link.targetPosition;
                    const arcTarget = link.treeArc?.target === link.target ? link.targetPosition : link.sourcePosition;
                    const arcEnd = link.treeArc ? shortenSegmentEnd(arcStart, arcTarget, TREE_ARROW_INSET) : null;
                    return (
                    <g
                      key={link.id}
                      role="button"
                      tabIndex={0}
                      aria-label={`Kante ${link.source} nach ${link.target} auswählen`}
                      onClick={() => toggleLinkFailure(link.id)}
                      onKeyDown={event => {
                        if (event.key === "Enter" || event.key === " ") {
                          event.preventDefault();
                          toggleLinkFailure(link.id);
                        }
                      }}
                      style={{ cursor: "pointer" }}
                    >
                      <line
                        x1={link.sourcePosition.x}
                        y1={link.sourcePosition.y}
                        x2={link.targetPosition.x}
                        y2={link.targetPosition.y}
                        stroke="transparent"
                        strokeWidth={16}
                        pointerEvents="stroke"
                        vectorEffect="non-scaling-stroke"
                        data-export="skip"
                      />
                      {link.baseline && !link.failed && (
                        <line
                          x1={link.sourcePosition.x}
                          y1={link.sourcePosition.y}
                          x2={link.targetPosition.x}
                          y2={link.targetPosition.y}
                          stroke={T2}
                          strokeWidth={link.current ? 7 : 3}
                          strokeDasharray={link.current ? "2 5" : undefined}
                          opacity={link.current ? .8 : 1}
                          strokeLinecap="round"
                          pointerEvents="none"
                          vectorEffect="non-scaling-stroke"
                        />
                      )}
                      <line
                        x1={link.sourcePosition.x}
                        y1={link.sourcePosition.y}
                        x2={link.targetPosition.x}
                        y2={link.targetPosition.y}
                        stroke={link.failed ? RED : link.current ? T1 : link.baseline ? T2 : EDGE_IDLE}
                        strokeWidth={link.selected && !hideRouteHighlights ? 5 : link.current ? 3.5 : 2}
                        data-export-stroke-width={link.current ? 3.5 : 2}
                        strokeDasharray={link.failed ? "8 6" : undefined}
                        strokeLinecap="round"
                        pointerEvents="none"
                        vectorEffect="non-scaling-stroke"
                      />
                      {link.treeArc && !link.failed && (
                        <line
                          x1={arcStart.x}
                          y1={arcStart.y}
                          x2={arcEnd.x}
                          y2={arcEnd.y}
                          stroke="#a78bfa"
                          strokeWidth={3}
                          opacity={.92}
                          markerEnd="url(#tree-arrow)"
                          pointerEvents="none"
                          vectorEffect="non-scaling-stroke"
                        />
                      )}
                      {link.selected && !link.failed && !hideRouteHighlights && (
                        <line
                          x1={link.sourcePosition.x}
                          y1={link.sourcePosition.y}
                          x2={link.targetPosition.x}
                          y2={link.targetPosition.y}
                          stroke="#38bdf8"
                          strokeWidth={6}
                          strokeDasharray="3 5"
                          opacity={.95}
                          strokeLinecap="round"
                          pointerEvents="none"
                          vectorEffect="non-scaling-stroke"
                          data-export="skip"
                        />
                      )}
                      {link.failed && (
                        <g pointerEvents="none">
                          <circle cx={link.midpoint.x} cy={link.midpoint.y} r={9} fill="#0d0f14" stroke={RED} strokeWidth={2} />
                          <text x={link.midpoint.x} y={link.midpoint.y + 4} textAnchor="middle" fill={RED} fontSize={12} fontWeight="900">×</text>
                        </g>
                      )}
                    </g>
                    );
                  })}
                  {visibleGraphNodes.map(node => {
                    const color = node.target ? GOLD : node.affected ? RED : node.changed ? T2 : "#7a8499";
                    const nodeName = node.label || node.id;
                    const importantNode = node.target || node.affected || node.changed || node.id === activeSourceNodeId;
                    const showNodeLabel = isNodeLabelVisible(node, showAllNodeLabels, activeSourceNodeId);
                    return (
                      <g
                        key={node.id}
                        data-graph-node-id={node.id}
                        aria-label={`Knoten ${nodeName}`}
                        onPointerEnter={() => setHoveredNodeId(node.id)}
                        onPointerLeave={() => setHoveredNodeId("")}
                        style={{ cursor: graphViewport.draggedNodeId === node.id ? "grabbing" : "grab" }}
                      >
                        {node.target && <circle cx={node.position.x} cy={node.position.y} r={26} fill="none" stroke={GOLD} opacity=".22" strokeWidth="4" />}
                        <circle cx={node.position.x} cy={node.position.y} r={16} fill="#181c2c" stroke={color} strokeWidth={node.target || node.affected ? 3 : 2} />
                        <text x={node.position.x} y={node.position.y + 4} textAnchor="middle" fill="#f3f6fc" fontSize={8.5} fontWeight="800">{nodeAbbreviations[node.id]}</text>
                        {showNodeLabel && (
                          <text x={node.position.x} y={node.position.y + 30} textAnchor="middle" fill={color} fontSize={9} fontWeight={importantNode ? 800 : 500} data-export={importantNode ? undefined : "label-optional"}>{nodeName}</text>
                        )}
                      </g>
                    );
                  })}
                  {hoveredNode && !hoveredNodeLabelVisible && (
                    <GraphNodeTooltip
                      node={hoveredNode}
                      bounds={visibleGraphBounds(graphViewport.viewport, SVG_W, SVG_H)}
                    />
                  )}
                  </g>
                </svg>
              )}
            </div>
            <div style={{ padding: "7px 12px", borderTop: "1px solid #252b3b", display: "flex", alignItems: "center", gap: 14, flexWrap: "wrap", color: "#7a8499", fontSize: 9.5 }}>
              <strong style={{ color: "#9aa5bb" }}>Legende</strong>
              {legendItems.map(item => (
                <span key={item.id}><span style={{ color: item.color }}>{item.glyph}</span> {item.label}</span>
              ))}
            </div>
          </section>

          <DetailsPanelHandle
            collapsed={detailsPanel.collapsed}
            detailsHeight={detailsPanel.detailsHeight}
            isResizing={detailsPanel.isResizing}
            summary={simulation
              ? `Erreichbarkeit ${reachableCount}/${nodeCount} · ${failedEdges.length} Ausfälle · ${routingFailureNodeIds.length} Routingfehler`
              : "Nach dem Import verfügbar"}
            onToggle={detailsPanel.toggleCollapsed}
            handlers={detailsPanel.separatorHandlers}
          />

          {!detailsPanel.collapsed && (
            <div
              id="routing-detail-panels"
              style={{
                height: detailsPanel.detailsHeight,
                flexShrink: 0,
                minHeight: 0,
                display: "grid",
                gridTemplateRows: "minmax(140px, 1fr) minmax(95px, .72fr)",
                gap: 9,
              }}
            >
          <section style={{ display: "grid", gridTemplateColumns: eventLogOpen ? "1.25fr 1fr" : "1fr", gap: 9, minHeight: 0 }}>
            <div style={{ ...panel, overflow: "hidden", display: "flex", flexDirection: "column" }}>
              <div style={{ padding: "8px 12px", borderBottom: "1px solid #252b3b", fontSize: 10, fontWeight: 800, textTransform: "uppercase", letterSpacing: ".08em" }}>Routingzusammenfassung</div>
              <div style={{ overflowY: "auto", flex: 1 }}>
                {!simulation ? <div style={{ padding: 14, color: "#64708a" }}>Noch keine Ergebnisse.</div> : (
                  <table style={{ width: "100%", borderCollapse: "collapse", fontSize: 10 }}>
                    <thead><tr>{["Knoten", "Status", "Aktueller Pfad", routingStrategy === "bonsai_greedy" ? "Wechsel" : "Kosten"].map(header => <th key={header} style={{ textAlign: "left", padding: "7px 10px", color: "#64708a", background: "#191d2c" }}>{header}</th>)}</tr></thead>
                    <tbody>
                      {routeRows.map(row => (
                        <tr key={row.nodeId} style={{ borderTop: "1px solid #202635" }}>
                          <td style={{ padding: "7px 10px", fontWeight: 800 }}>{row.nodeId}</td>
                          <td style={{ padding: "7px 10px", color: row.affected ? RED : row.changed ? T2 : "#22c55e" }}>
                            {row.bonsaiStatus === "physically_unreachable"
                              ? "physisch unerreichbar"
                              : row.bonsaiStatus === "loop"
                                ? "Bonsai-Schleife"
                                : row.bonsaiStatus === "dead_end"
                                  ? "Bonsai-Sackgasse"
                                  : row.bonsaiStatus === "delivered"
                                    ? row.changed ? "zugestellt · umgeleitet" : "zugestellt"
                                    : row.affected ? "nicht erreichbar" : row.changed ? "umgeleitet" : row.path ? "erreichbar" : "bereits ohne Baseline-Pfad"}
                          </td>
                          <td style={{ padding: "7px 10px", ...S.mono }}>{row.path?.node_ids.join(" → ") || "—"}</td>
                          <td style={{ padding: "7px 10px", ...S.mono }}>
                            {routingStrategy === "bonsai_greedy"
                              ? bonsai?.routes[row.nodeId]?.switch_count ?? "—"
                              : row.path?.total_weight ?? "—"}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                )}
              </div>
              <div style={{ padding: "6px 10px", borderTop: "1px solid #252b3b", display: "flex", alignItems: "center", gap: 10, minWidth: 0, color: "#7a8499", fontSize: 9.5 }}>
                <span style={{ flex: 1, minWidth: 0, overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>
                  {latestStatusText}
                </span>
                <button
                  type="button"
                  aria-expanded={eventLogOpen}
                  aria-controls="event-log-panel"
                  onClick={() => setEventLogOpen(open => !open)}
                  style={{ flexShrink: 0, padding: "5px 8px", borderRadius: 5, border: "1px solid #2e3650", background: "#181c2c", color: "#9aa5bb", fontSize: 9.5, fontWeight: 700, cursor: "pointer" }}
                >
                  {eventLogOpen ? "Ereignisprotokoll ausblenden" : `Ereignisprotokoll anzeigen (${eventLog.length})`}
                </button>
              </div>
            </div>

            {eventLogOpen && (
              <div id="event-log-panel" style={{ ...panel, background: "#080a0f", overflow: "hidden", display: "flex", flexDirection: "column" }}>
                <div style={{ padding: "8px 12px", borderBottom: "1px solid #202635", color: "#64708a", fontSize: 10, ...S.mono }}>Ereignisprotokoll</div>
                <div style={{ flex: 1, overflowY: "auto", padding: "7px 10px", fontSize: 10, lineHeight: 1.7, ...S.mono }}>
                  {eventLog.map(item => (
                    <div key={item.id}>
                      <span style={{ color: "#46516a" }}>[{item.time}] </span>
                      <span style={{ color: item.type === "alert" ? RED : item.type === "success" ? T1 : "#9aa5bb" }}>{item.msg}</span>
                    </div>
                  ))}
                  <div ref={eventLogEndRef} />
                </div>
              </div>
            )}
          </section>

          <section style={{ ...panel, padding: 14, overflowY: "auto" }}>
            <div style={{ fontWeight: 900, marginBottom: 8 }}>Interpretation des aktuellen Zustands</div>
            {!simulation ? (
              <div style={{ color: "#64708a" }}>Nach dem Import werden hier die fachlich relevanten Unterschiede zwischen Baseline und Fehlerzustand erklärt.</div>
            ) : (
              <div style={{ display: "grid", gridTemplateColumns: "repeat(5, minmax(0, 1fr))", gap: 9 }}>
                <Metric label="Ziel" value={simulation.routing.target_node_id} color={GOLD} />
                <Metric label="Strategie" value={routingStrategy === "bonsai_greedy" ? "Bonsai · Greedy" : "Kürzester Pfad"} color="#a78bfa" />
                <Metric label="Umgeleitete Routen" value={reroutedNodeIds.length} color={reroutedNodeIds.length ? T2 : "#22c55e"} />
                <Metric label="Physisch getrennt" value={unreachableNodeIds.length} color={unreachableNodeIds.length ? RED : "#22c55e"} />
                <Metric label="Routingfehler" value={routingFailureNodeIds.length} color={routingFailureNodeIds.length ? RED : "#22c55e"} />
                <div style={{ gridColumn: "1 / -1", color: "#9aa5bb", lineHeight: 1.55 }}>
                  {interpretation}
                </div>
              </div>
            )}
          </section>
            </div>
          )}
        </main>
      </div>
    </div>
  );
}
