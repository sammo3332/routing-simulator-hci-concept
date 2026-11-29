from __future__ import annotations

import json
import os

from collections import OrderedDict
from collections.abc import Mapping
from dataclasses import dataclass, replace
from datetime import datetime, timezone
from pathlib import Path
from threading import RLock
from uuid import uuid4

from fastapi import FastAPI, HTTPException, Query, Request
from fastapi.exceptions import RequestValidationError
from fastapi.responses import JSONResponse, PlainTextResponse
from fastapi.staticfiles import StaticFiles
from starlette.concurrency import run_in_threadpool
from pydantic import BaseModel, ConfigDict, Field

from .failover_core.bonsai import (
    BonsaiDecomposition,
    build_greedy_arborescences,
    compute_bonsai_routing_result,
)
from .failover_core.models import (
    FailureState,
    RoutingConfig,
    RoutingResult,
    Position,
    Scenario,
    SearchResult,
    Topology,
    VisualizationState,
)
from .failover_core.routing import compute_routing_result
from .failover_core.search import (
    SearchTimeLimitExceeded,
    find_first_minimal_failure,
)
from .failover_core.serialization import (
    _routing_snapshot_to_dict,
    import_scenario_json,
    scenario_to_dict,
)
from .failover_core.topology_import import (
    DEFAULT_MAX_FILE_SIZE_BYTES,
    TopologyImportError,
    import_graphml_bytes,
    import_sndlib_xml_bytes,
    import_topohub_json_bytes,
)
from .failover_core.validation import (
    ScenarioFormatVersionError,
    ScenarioTooLargeError,
    ScenarioValidationError,
)


# Anzeigekoordinaten liegen in der Zeichenfläche 800 x 410 und ihrer Umgebung.
DISPLAY_POSITION_LIMIT = 100_000


def _environment_limit(environ: Mapping[str, str], name: str) -> int | None:
    """A positive integer from the environment, or None if it is not set."""
    raw = environ.get(name, "").strip()
    if not raw:
        return None
    try:
        value = int(raw)
    except ValueError:
        value = 0
    if value < 1:
        raise ValueError(f"{name} must be a positive integer, got {raw!r}")
    return value


@dataclass(frozen=True, slots=True)
class ImportLimits:
    """Size limits for uploaded files.

    Without configuration the behaviour is unchanged: 10 MiB per file and no
    limit on nodes and edges. A public demo sets stricter values through the
    environment (``FRV_MAX_UPLOAD_BYTES``, ``FRV_MAX_NODES``,
    ``FRV_MAX_EDGES``).
    """

    max_file_bytes: int = DEFAULT_MAX_FILE_SIZE_BYTES
    max_nodes: int | None = None
    max_edges: int | None = None

    @classmethod
    def from_environment(
        cls, environ: Mapping[str, str] | None = None
    ) -> "ImportLimits":
        environ = os.environ if environ is None else environ
        return cls(
            max_file_bytes=(
                _environment_limit(environ, "FRV_MAX_UPLOAD_BYTES")
                or DEFAULT_MAX_FILE_SIZE_BYTES
            ),
            max_nodes=_environment_limit(environ, "FRV_MAX_NODES"),
            max_edges=_environment_limit(environ, "FRV_MAX_EDGES"),
        )


def _format_bytes(count: int) -> str:
    if count >= 1024 * 1024 and count % (1024 * 1024) == 0:
        return f"{count // (1024 * 1024)} MiB"
    if count >= 1024:
        return f"{count / 1024:.0f} KiB"
    return f"{count} Byte"


def _too_large_file_detail(subject: str, limit: int) -> str:
    return f"{subject} ist größer als {_format_bytes(limit)}."


def _too_large_topology_detail(nodes: int, edges: int, limits: ImportLimits) -> str:
    parts = []
    if limits.max_nodes is not None:
        parts.append(f"{limits.max_nodes} Knoten")
    if limits.max_edges is not None:
        parts.append(f"{limits.max_edges} Kanten")
    return (
        f"Die Topologie hat {nodes} Knoten und {edges} Kanten. Diese Instanz "
        f"verarbeitet höchstens {' und '.join(parts)}."
    )


def _search_aborted_detail(error: SearchTimeLimitExceeded) -> str:
    tested = f"{error.tested_combinations:,}".replace(",", ".")
    return (
        f"Die Suche wurde nach {error.limit_seconds:g} Sekunden abgebrochen. "
        f"Bis dahin waren {tested} Kombinationen geprüft. Es gibt kein "
        "Ergebnis: Es wurde keine kritische Kombination gefunden, und es ist "
        "nicht ausgeschlossen, dass es eine gibt. Bitte eine kleinere "
        "Suchgrenze oder eine kleinere Topologie wählen."
    )


class PayloadTooLarge(Exception):
    """The request body is larger than the configured limit."""


async def _read_limited_body(request: Request, limit: int) -> bytes:
    """Read the body, but stop as soon as it exceeds ``limit`` bytes."""
    declared = request.headers.get("content-length", "")
    if declared.isdigit() and int(declared) > limit:
        raise PayloadTooLarge
    chunks: list[bytes] = []
    size = 0
    async for chunk in request.stream():
        size += len(chunk)
        if size > limit:
            raise PayloadTooLarge
        chunks.append(chunk)
    return b"".join(chunks)


@dataclass(frozen=True, slots=True)
class SimulationSession:
    session_id: str
    topology: Topology
    routing: RoutingConfig
    failures: FailureState
    bonsai_decomposition: BonsaiDecomposition | None = None


class SessionStore:
    """Sessions live in memory only.

    With ``max_sessions`` set, the least recently used session is dropped when
    the limit is exceeded, so a long-running public instance cannot grow
    without bound. Without it the store is unbounded, as before.
    """

    def __init__(self, max_sessions: int | None = None) -> None:
        if max_sessions is not None and max_sessions < 1:
            raise ValueError("max_sessions must be at least 1")
        self._sessions: OrderedDict[str, SimulationSession] = OrderedDict()
        self._max_sessions = max_sessions
        self._lock = RLock()

    def __len__(self) -> int:
        with self._lock:
            return len(self._sessions)

    def _store(self, session: SimulationSession) -> None:
        """Insert or refresh a session; the caller holds the lock."""
        self._sessions[session.session_id] = session
        self._sessions.move_to_end(session.session_id)
        if self._max_sessions is not None:
            while len(self._sessions) > self._max_sessions:
                self._sessions.popitem(last=False)

    def create(self, topology: Topology) -> SimulationSession:
        target = sorted(node.id for node in topology.nodes)[0]
        session = SimulationSession(
            session_id=str(uuid4()),
            topology=topology,
            routing=RoutingConfig(target_node_id=target),
            failures=FailureState(),
        )
        with self._lock:
            self._store(session)
        return session

    def add(self, session: SimulationSession) -> SimulationSession:
        """Store an already validated state, for example a loaded scenario."""
        with self._lock:
            self._store(session)
        return session

    def get(self, session_id: str) -> SimulationSession:
        with self._lock:
            session = self._sessions.get(session_id)
            if session is not None:
                self._sessions.move_to_end(session_id)
        if session is None:
            raise KeyError(session_id)
        return session

    def update(
        self,
        session_id: str,
        *,
        target_node_id: str | None = None,
        strategy: str | None = None,
        weight_mode: str | None = None,
        failed_edge_ids: frozenset[str] | None = None,
    ) -> SimulationSession:
        with self._lock:
            session = self._sessions.get(session_id)
            if session is None:
                raise KeyError(session_id)
            routing = replace(
                session.routing,
                target_node_id=target_node_id or session.routing.target_node_id,
                strategy=strategy or session.routing.strategy,
                weight_mode=weight_mode or session.routing.weight_mode,
            )
            failures = (
                replace(session.failures, failed_edge_ids=failed_edge_ids)
                if failed_edge_ids is not None
                else session.failures
            )
            bonsai_decomposition = None
            if routing.strategy == "bonsai_greedy":
                if (
                    session.bonsai_decomposition is not None
                    and session.routing.target_node_id == routing.target_node_id
                ):
                    bonsai_decomposition = session.bonsai_decomposition
                else:
                    bonsai_decomposition = build_greedy_arborescences(
                        session.topology, routing.target_node_id
                    )
            updated = replace(
                session,
                routing=routing,
                failures=failures,
                bonsai_decomposition=bonsai_decomposition,
            )
            node_ids = {node.id for node in updated.topology.nodes}
            edge_ids = {edge.id for edge in updated.topology.edges}
            if updated.routing.target_node_id not in node_ids:
                raise ValueError("target node does not exist")
            if updated.routing.weight_mode not in {"hop_count", "edge_weight"}:
                raise ValueError(
                    "weight_mode must be 'hop_count' or 'edge_weight'"
                )
            if updated.routing.strategy not in {
                "deterministic_shortest_path",
                "bonsai_greedy",
            }:
                raise ValueError("unsupported routing strategy")
            unknown = sorted(updated.failures.failed_edge_ids - edge_ids)
            if unknown:
                raise ValueError(
                    f"unknown failed edge IDs: {', '.join(unknown)}"
                )
            self._store(updated)
        return updated


class SessionUpdate(BaseModel):
    model_config = ConfigDict(extra="forbid")

    target_node_id: str | None = None
    strategy: str | None = None
    weight_mode: str | None = None
    failed_edge_ids: list[str] | None = None


class DisplayPosition(BaseModel):
    model_config = ConfigDict(extra="forbid", allow_inf_nan=False)

    x: float = Field(ge=-DISPLAY_POSITION_LIMIT, le=DISPLAY_POSITION_LIMIT)
    y: float = Field(ge=-DISPLAY_POSITION_LIMIT, le=DISPLAY_POSITION_LIMIT)


class ScenarioViewState(BaseModel):
    """Display state of the user interface; not part of the topology."""

    model_config = ConfigDict(extra="forbid")

    show_labels: bool = False
    node_display_positions: dict[str, DisplayPosition] = Field(
        default_factory=dict
    )


class ScenarioExportRequest(BaseModel):
    model_config = ConfigDict(extra="forbid")

    visualization: ScenarioViewState | None = None


class CriticalFailureSearchRequest(BaseModel):
    model_config = ConfigDict(extra="forbid")

    max_k: int = Field(ge=1)


class ScenarioImportError(Exception):
    """A scenario file was rejected; ``detail`` is shown to the user."""

    def __init__(
        self,
        code: str,
        detail: str,
        *,
        errors: tuple[str, ...] = (),
        status_code: int = 422,
    ) -> None:
        super().__init__(detail)
        self.code = code
        self.detail = detail
        self.errors = errors
        self.status_code = status_code


_TOPOLOGY_HINT = " Topologiedateien werden über „Topologie laden“ geöffnet."
_SCENARIO_HINT = (
    "Diese Datei ist ein Szenario. Szenarien werden über „Szenario laden“ "
    "geöffnet."
)


def _looks_like_scenario(payload: bytes) -> bool:
    try:
        data = json.loads(payload.decode("utf-8-sig"))
    except (ValueError, RecursionError):
        return False
    return isinstance(data, dict) and "format_version" in data and "topology" in data


def _load_scenario(payload: bytes, limits: ImportLimits | None = None):
    limits = limits or ImportLimits()
    if len(payload) > limits.max_file_bytes:
        raise ScenarioImportError(
            "file_too_large",
            _too_large_file_detail("Die Szenariodatei", limits.max_file_bytes),
            status_code=413,
        )
    try:
        text = payload.decode("utf-8-sig")
    except UnicodeDecodeError as error:
        raise ScenarioImportError(
            "invalid_json",
            "Die Datei ist kein gültiges JSON und kann nicht als Szenario "
            "gelesen werden." + _TOPOLOGY_HINT,
        ) from error
    try:
        return import_scenario_json(
            text, max_nodes=limits.max_nodes, max_edges=limits.max_edges
        )
    except ScenarioTooLargeError as error:
        raise ScenarioImportError(
            "topology_too_large",
            _too_large_topology_detail(error.nodes, error.edges, limits),
            errors=error.errors,
        ) from error
    except ScenarioFormatVersionError as error:
        if error.found is None:
            raise ScenarioImportError(
                "missing_format_version",
                "Die Datei enthält keine Formatversion („format_version“) "
                "und ist daher kein Szenario dieser Anwendung."
                + _TOPOLOGY_HINT,
                errors=error.errors,
            ) from error
        if not isinstance(error.found, str):
            raise ScenarioImportError(
                "unsupported_format_version",
                "Die Formatversion muss als Text angegeben sein, zum "
                f"Beispiel \"{error.supported[0]}\".",
                errors=error.errors,
            ) from error
        shown = error.found if len(error.found) <= 40 else error.found[:40] + "…"
        raise ScenarioImportError(
            "unsupported_format_version",
            f"Die Formatversion „{shown}“ wird nicht unterstützt. "
            f"Unterstützt wird: {', '.join(error.supported)}.",
            errors=(f"unsupported format_version {shown!r}",),
        ) from error
    except ScenarioValidationError as error:
        if any(item.startswith("invalid JSON") for item in error.errors):
            raise ScenarioImportError(
                "invalid_json",
                "Die Datei ist kein gültiges JSON und kann nicht als "
                "Szenario gelesen werden." + _TOPOLOGY_HINT,
                errors=error.errors,
            ) from error
        shown = "; ".join(item[:200] for item in error.errors[:3])
        more = len(error.errors) - 3
        raise ScenarioImportError(
            "invalid_scenario",
            "Das Szenario ist ungültig und wurde nicht geladen: "
            + shown
            + (f" (und {more} weitere)" if more > 0 else ""),
            errors=tuple(item[:500] for item in error.errors[:20]),
        ) from error
    except (OverflowError, RecursionError) as error:
        raise ScenarioImportError(
            "invalid_scenario",
            "Das Szenario ist ungültig und wurde nicht geladen: Zahlenwerte "
            "oder Verschachtelung liegen außerhalb des verarbeitbaren Bereichs.",
        ) from error


def _visualization_to_dict(state: VisualizationState | None) -> dict | None:
    if state is None:
        return None
    return {
        "show_labels": state.show_labels,
        "node_display_positions": {
            node_id: {"x": position.x, "y": position.y}
            for node_id, position in sorted(
                state.node_display_positions.items()
            )
        },
    }


def _scenario_from_session(
    session: SimulationSession,
    result: RoutingResult,
    view_state: ScenarioViewState | None = None,
) -> dict:
    topology = session.topology
    visualization = None
    if view_state is not None:
        node_ids = {node.id for node in topology.nodes}
        unknown = sorted(set(view_state.node_display_positions) - node_ids)
        if unknown:
            raise HTTPException(
                status_code=422,
                detail=f"unknown node IDs in display positions: {', '.join(unknown)}",
            )
        visualization = VisualizationState(
            show_labels=view_state.show_labels,
            node_display_positions={
                node_id: Position(x=position.x, y=position.y)
                for node_id, position in view_state.node_display_positions.items()
            },
        )
    scenario = Scenario(
        format_version="1.0",
        scenario_id=str(uuid4()),
        name=topology.name or topology.topology_id,
        created_at=datetime.now(timezone.utc).isoformat(timespec="seconds"),
        topology=topology,
        routing=session.routing,
        failures=session.failures,
        visualization=visualization,
        metadata={"exported_by": "Failover Routing Visualizer"},
    )
    return scenario_to_dict(scenario, result)


def _topology_to_dict(topology: Topology) -> dict:
    return {
        "topology_id": topology.topology_id,
        "name": topology.name,
        "source": topology.source,
        "directed": topology.directed,
        "multigraph": topology.multigraph,
        "nodes": [
            {
                "id": node.id,
                "label": node.label,
                "position": (
                    {"x": node.position.x, "y": node.position.y}
                    if node.position is not None
                    else None
                ),
            }
            for node in topology.nodes
        ],
        "edges": [
            {
                "id": edge.id,
                "source": edge.source,
                "target": edge.target,
                "weight": edge.weight,
            }
            for edge in topology.edges
        ],
    }


def _session_response(
    session: SimulationSession, result: RoutingResult
) -> dict:
    reachable = sum(path is not None for path in result.current_paths.values())
    response = {
        "session_id": session.session_id,
        "topology": _topology_to_dict(session.topology),
        "routing": {
            "strategy": session.routing.strategy,
            "target_node_id": session.routing.target_node_id,
            "weight_mode": session.routing.weight_mode,
        },
        "failures": {
            "failed_edge_ids": sorted(session.failures.failed_edge_ids),
        },
        "result": {
            **_routing_snapshot_to_dict(result),
            "reachable_node_count": reachable,
            "node_count": len(session.topology.nodes),
        },
    }
    if result.strategy == "bonsai_greedy":
        response["result"]["bonsai"] = _bonsai_result_to_dict(result)
    return response


def _bonsai_result_to_dict(result: RoutingResult) -> dict:
    return {
        "edge_connectivity": result.edge_connectivity,
        "arborescences": [
            {
                "tree_id": tree.tree_id,
                "target_node_id": tree.target_node_id,
                "depth": tree.depth,
                "arcs": [
                    {
                        "edge_id": arc.edge_id,
                        "source": arc.source,
                        "target": arc.target,
                    }
                    for arc in tree.arcs
                ],
            }
            for tree in result.arborescences
        ],
        "route_status_by_node": dict(sorted(result.route_status_by_node.items())),
        "routing_failure_node_ids": list(result.routing_failure_node_ids),
        "physically_unreachable_node_ids": list(
            result.physically_unreachable_node_ids
        ),
        "loop_node_ids": list(result.loop_node_ids),
        "dead_end_node_ids": list(result.dead_end_node_ids),
        "routes": {
            node_id: {
                "status": route.status,
                "node_ids": list(route.node_ids),
                "edge_ids": list(route.edge_ids),
                "switch_count": route.switch_count,
                "physically_reachable": route.physically_reachable,
                "steps": [
                    {
                        "node_id": step.node_id,
                        "tree_id": step.tree_id,
                        "action": step.action,
                        "next_node_id": step.next_node_id,
                        "edge_id": step.edge_id,
                    }
                    for step in route.steps
                ],
            }
            for node_id, route in sorted(result.bonsai_routes.items())
        },
    }


def _search_response(search: SearchResult, max_k: int) -> dict:
    response = {
        "status": search.status,
        "max_k": max_k,
        "tested_combinations": search.tested_combinations,
        "found_at_k": search.found_at_k,
        "failed_edge_ids": (
            list(search.failed_edge_ids)
            if search.failed_edge_ids is not None
            else None
        ),
        "affected_node_ids": list(search.affected_node_ids),
        "result": None,
    }
    if search.failure_type is not None:
        response["failure_type"] = search.failure_type
    if search.routing_result is not None:
        reachable = sum(
            path is not None
            for path in search.routing_result.current_paths.values()
        )
        response["result"] = {
            **_routing_snapshot_to_dict(search.routing_result),
            "reachable_node_count": reachable,
            "node_count": len(search.routing_result.current_paths),
        }
        if search.routing_result.strategy == "bonsai_greedy":
            response["result"]["bonsai"] = _bonsai_result_to_dict(
                search.routing_result
            )
    return response


def _evaluate(session: SimulationSession) -> RoutingResult:
    node_ids = {node.id for node in session.topology.nodes}
    edge_ids = {edge.id for edge in session.topology.edges}
    if session.routing.target_node_id not in node_ids:
        raise HTTPException(status_code=422, detail="target node does not exist")
    if session.routing.weight_mode not in {"hop_count", "edge_weight"}:
        raise HTTPException(
            status_code=422,
            detail="weight_mode must be 'hop_count' or 'edge_weight'",
        )
    if session.routing.strategy not in {
        "deterministic_shortest_path",
        "bonsai_greedy",
    }:
        raise HTTPException(status_code=422, detail="unsupported routing strategy")
    unknown = sorted(session.failures.failed_edge_ids - edge_ids)
    if unknown:
        raise HTTPException(
            status_code=422,
            detail=f"unknown failed edge IDs: {', '.join(unknown)}",
        )
    try:
        if session.routing.strategy == "bonsai_greedy":
            return compute_bonsai_routing_result(
                session.topology,
                session.routing,
                session.failures.failed_edge_ids,
                decomposition=session.bonsai_decomposition,
            )
        return compute_routing_result(
            session.topology,
            session.routing,
            session.failures.failed_edge_ids,
        )
    except ValueError as error:
        raise HTTPException(status_code=422, detail=str(error)) from error


def _import_topology_payload(
    payload: bytes, filename: str, limits: ImportLimits
) -> Topology:
    suffix = Path(filename).suffix.lower()
    if suffix == ".json":
        try:
            topology = import_topohub_json_bytes(payload, source_name=filename)
        except TopologyImportError:
            if _looks_like_scenario(payload):
                raise HTTPException(status_code=422, detail=_SCENARIO_HINT) from None
            raise
    elif suffix == ".xml":
        topology = import_sndlib_xml_bytes(payload, source_name=filename)
    elif suffix == ".graphml":
        topology = import_graphml_bytes(payload, source_name=filename)
    else:
        raise HTTPException(
            status_code=415,
            detail=(
                "supported formats are TopoHub JSON (.json), SNDlib XML "
                "(.xml), and GraphML (.graphml)"
            ),
        )
    nodes = len(topology.nodes)
    edges = len(topology.edges)
    if (limits.max_nodes is not None and nodes > limits.max_nodes) or (
        limits.max_edges is not None and edges > limits.max_edges
    ):
        raise HTTPException(
            status_code=422,
            detail=_too_large_topology_detail(nodes, edges, limits),
        )
    return topology


def create_app(
    store: SessionStore | None = None,
    *,
    frontend_directory: Path | None = None,
    limits: ImportLimits | None = None,
    search_time_limit_seconds: float | None = None,
) -> FastAPI:
    # Without arguments, a public instance is configured through the
    # environment; otherwise nothing is limited beyond the file size.
    sessions = (
        store
        if store is not None
        else SessionStore(_environment_limit(os.environ, "FRV_MAX_SESSIONS"))
    )
    limits = limits if limits is not None else ImportLimits.from_environment()
    search_time_limit = (
        search_time_limit_seconds
        if search_time_limit_seconds is not None
        else _environment_limit(os.environ, "FRV_MAX_SEARCH_SECONDS")
    )
    hide_from_search_engines = bool(os.environ.get("FRV_NOINDEX", "").strip())
    app = FastAPI(
        title="Failover Routing Visualization API",
        version="0.1.0",
    )
    app.state.sessions = sessions
    app.state.import_limits = limits

    @app.exception_handler(RequestValidationError)
    async def request_validation_error_handler(
        _request: Request, error: RequestValidationError
    ) -> JSONResponse:
        # FastAPI's default answer repeats the rejected input. NaN and
        # Infinity cannot be written as JSON, so that answer failed with a
        # server error instead of a clear rejection.
        return JSONResponse(
            status_code=422,
            content={
                "detail": [
                    {
                        "loc": list(item["loc"]),
                        "msg": item["msg"],
                        "type": item["type"],
                    }
                    for item in error.errors()
                ]
            },
        )

    @app.exception_handler(PayloadTooLarge)
    async def payload_too_large_handler(
        _request: Request, _error: PayloadTooLarge
    ) -> JSONResponse:
        return JSONResponse(
            status_code=413,
            content={
                "detail": _too_large_file_detail(
                    "Die Datei", limits.max_file_bytes
                ),
                "code": "file_too_large",
            },
        )

    if hide_from_search_engines:

        @app.middleware("http")
        async def no_index(request: Request, call_next):
            response = await call_next(request)
            response.headers["X-Robots-Tag"] = "noindex, nofollow"
            return response

        @app.get("/robots.txt", include_in_schema=False)
        def robots() -> PlainTextResponse:
            return PlainTextResponse("User-agent: *\nDisallow: /\n")

    @app.exception_handler(TopologyImportError)
    async def topology_import_error_handler(
        _request: Request, error: TopologyImportError
    ) -> JSONResponse:
        return JSONResponse(status_code=422, content={"detail": str(error)})

    @app.exception_handler(ScenarioImportError)
    async def scenario_import_error_handler(
        _request: Request, error: ScenarioImportError
    ) -> JSONResponse:
        return JSONResponse(
            status_code=error.status_code,
            content={
                "detail": error.detail,
                "code": error.code,
                "errors": list(error.errors),
            },
        )

    @app.get("/api/health")
    def health() -> dict[str, str]:
        return {"status": "ok"}

    @app.post("/api/sessions/import")
    async def import_topology(
        request: Request,
        filename: str = Query(min_length=1, max_length=255),
    ) -> dict:
        payload = await _read_limited_body(request, limits.max_file_bytes)

        def create_session() -> dict:
            topology = _import_topology_payload(payload, filename, limits)
            session = sessions.create(topology)
            return _session_response(session, _evaluate(session))

        # Parsing and the first routing calculation can take long for large
        # topologies; they must not block other requests.
        return await run_in_threadpool(create_session)

    @app.post("/api/sessions/import-scenario")
    async def import_scenario(request: Request) -> dict:
        # Nothing is stored unless the whole file is valid and the routing
        # result has been recomputed by the domain core.
        try:
            payload = await _read_limited_body(request, limits.max_file_bytes)
        except PayloadTooLarge:
            raise ScenarioImportError(
                "file_too_large",
                _too_large_file_detail(
                    "Die Szenariodatei", limits.max_file_bytes
                ),
                status_code=413,
            ) from None
        # Validation and recomputation can take long for large topologies;
        # they must not block other requests such as the health check.
        imported = await run_in_threadpool(_load_scenario, payload, limits)
        scenario = imported.scenario
        session = SimulationSession(
            session_id=str(uuid4()),
            topology=scenario.topology,
            routing=scenario.routing,
            failures=scenario.failures,
        )
        response = _session_response(session, imported.routing_result)
        response["scenario"] = {
            "scenario_id": scenario.scenario_id,
            "name": scenario.name,
            "created_at": scenario.created_at,
            "format_version": scenario.format_version,
            "visualization": _visualization_to_dict(scenario.visualization),
            "snapshot": (
                "absent"
                if imported.snapshot_matches is None
                else "matches"
                if imported.snapshot_matches
                else "differs"
            ),
        }
        # Store the session only if the answer can actually be delivered.
        try:
            json.dumps(response, ensure_ascii=False, allow_nan=False).encode("utf-8")
        except ValueError as error:
            raise ScenarioImportError(
                "invalid_scenario",
                "Das Szenario ist ungültig und wurde nicht geladen: Es enthält "
                "nicht darstellbare Zeichen oder Zahlenwerte.",
            ) from error
        sessions.add(session)
        return response

    @app.get("/api/sessions/{session_id}/scenario")
    def export_scenario(session_id: str) -> dict:
        try:
            session = sessions.get(session_id)
        except KeyError as error:
            raise HTTPException(status_code=404, detail="session not found") from error
        return _scenario_from_session(session, _evaluate(session))

    @app.post("/api/sessions/{session_id}/scenario")
    def export_scenario_with_view_state(
        session_id: str, request: ScenarioExportRequest
    ) -> dict:
        try:
            session = sessions.get(session_id)
        except KeyError as error:
            raise HTTPException(status_code=404, detail="session not found") from error
        return _scenario_from_session(
            session, _evaluate(session), request.visualization
        )

    @app.patch("/api/sessions/{session_id}")
    def update_session(session_id: str, update: SessionUpdate) -> dict:
        try:
            session = sessions.update(
                session_id,
                target_node_id=update.target_node_id,
                strategy=update.strategy,
                weight_mode=update.weight_mode,
                failed_edge_ids=(
                    frozenset(update.failed_edge_ids)
                    if update.failed_edge_ids is not None
                    else None
                ),
            )
        except KeyError as error:
            raise HTTPException(status_code=404, detail="session not found") from error
        except ValueError as error:
            raise HTTPException(status_code=422, detail=str(error)) from error
        return _session_response(session, _evaluate(session))

    @app.post("/api/sessions/{session_id}/critical-failure-search")
    def search_critical_failures(
        session_id: str,
        request: CriticalFailureSearchRequest,
    ) -> dict:
        try:
            session = sessions.get(session_id)
        except KeyError as error:
            raise HTTPException(status_code=404, detail="session not found") from error

        try:
            search = find_first_minimal_failure(
                session.topology,
                session.routing,
                request.max_k,
                time_limit_seconds=search_time_limit,
            )
        except SearchTimeLimitExceeded as error:
            # An aborted search is an error and never a result: it neither
            # found a critical combination nor ruled one out.
            raise ScenarioImportError(
                "search_time_limit",
                _search_aborted_detail(error),
                status_code=422,
            ) from error
        except ValueError as error:
            raise HTTPException(status_code=422, detail=str(error)) from error
        return _search_response(search, request.max_k)

    static_directory = frontend_directory
    if static_directory is None:
        candidate = Path(__file__).resolve().parents[1] / "dist"
        static_directory = candidate if candidate.is_dir() else None
    if static_directory is not None:
        app.mount(
            "/",
            StaticFiles(directory=static_directory, html=True),
            name="frontend",
        )

    return app


app = create_app()
