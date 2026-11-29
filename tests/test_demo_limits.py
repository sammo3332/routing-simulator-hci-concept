"""Protection measures for a public instance.

Without configuration the application behaves as before. The limits below are
switched on through ``create_app(limits=...)``, ``SessionStore(max_sessions=...)``
or the environment variables the Docker image sets for the public demo.
"""

from __future__ import annotations

import json
from pathlib import Path

import pytest
from fastapi.testclient import TestClient

from backend.api import ImportLimits, SessionStore, create_app
from backend.failover_core.serialization import import_scenario_json
from backend.failover_core.validation import ScenarioTooLargeError

FIXTURES = Path(__file__).parent / "fixtures"


def make_client(
    *, max_sessions: int | None = None, limits: ImportLimits | None = None
) -> TestClient:
    return TestClient(
        create_app(SessionStore(max_sessions), limits=limits or ImportLimits())
    )


def upload(client: TestClient, filename: str = "topohub_mini.json", payload=None):
    content = (FIXTURES / filename).read_bytes() if payload is None else payload
    return client.post(
        f"/api/sessions/import?filename={filename}",
        content=content,
        headers={"Content-Type": "application/octet-stream"},
    )


# ---------------------------------------------------------------- sessions


def test_store_without_limit_keeps_every_session():
    client = make_client()
    ids = [upload(client).json()["session_id"] for _ in range(5)]
    assert len(client.app.state.sessions) == 5
    for session_id in ids:
        assert client.get(f"/api/sessions/{session_id}/scenario").status_code == 200


def test_store_drops_the_least_recently_used_session():
    client = make_client(max_sessions=2)
    first = upload(client).json()["session_id"]
    second = upload(client).json()["session_id"]
    # Using the first session makes the second one the oldest.
    assert client.get(f"/api/sessions/{first}/scenario").status_code == 200
    third = upload(client).json()["session_id"]

    assert len(client.app.state.sessions) == 2
    assert client.get(f"/api/sessions/{first}/scenario").status_code == 200
    assert client.get(f"/api/sessions/{third}/scenario").status_code == 200
    gone = client.get(f"/api/sessions/{second}/scenario")
    assert gone.status_code == 404
    assert gone.json() == {"detail": "session not found"}


def test_loaded_scenarios_count_towards_the_session_limit():
    client = make_client(max_sessions=1)
    session_id = upload(client).json()["session_id"]
    scenario = client.get(f"/api/sessions/{session_id}/scenario").json()
    response = client.post(
        "/api/sessions/import-scenario", content=json.dumps(scenario).encode()
    )
    assert response.status_code == 200
    assert len(client.app.state.sessions) == 1
    assert client.get(f"/api/sessions/{session_id}/scenario").status_code == 404


def test_session_limit_must_be_positive():
    with pytest.raises(ValueError):
        SessionStore(0)


# ------------------------------------------------------------ import limits


def test_topology_over_the_byte_limit_is_rejected_with_413():
    client = make_client(limits=ImportLimits(max_file_bytes=1024))
    response = upload(client, payload=b" " * 2048)
    assert response.status_code == 413
    assert "1 KiB" in response.json()["detail"]
    assert len(client.app.state.sessions) == 0


def test_topology_over_the_byte_limit_is_rejected_without_content_length():
    client = make_client(limits=ImportLimits(max_file_bytes=1024))

    def chunks():
        for _ in range(4):
            yield b" " * 512

    response = client.post(
        "/api/sessions/import?filename=x.json",
        content=chunks(),
        headers={"Content-Type": "application/octet-stream"},
    )
    assert response.status_code == 413


def test_scenario_over_the_byte_limit_is_rejected_with_413():
    client = make_client(limits=ImportLimits(max_file_bytes=1024))
    response = client.post("/api/sessions/import-scenario", content=b" " * 2048)
    assert response.status_code == 413
    body = response.json()
    assert body["code"] == "file_too_large"
    assert "1 KiB" in body["detail"]


def test_default_byte_limit_is_unchanged():
    assert ImportLimits().max_file_bytes == 10 * 1024 * 1024
    assert ImportLimits().max_nodes is None
    assert ImportLimits().max_edges is None


def test_topology_over_the_node_limit_is_rejected_and_not_stored():
    client = make_client(limits=ImportLimits(max_nodes=10))
    response = upload(client, "synthetic_50_nodes.json")
    assert response.status_code == 422
    detail = response.json()["detail"]
    assert "50 Knoten" in detail
    assert "höchstens 10 Knoten" in detail
    assert len(client.app.state.sessions) == 0


def test_topology_over_the_edge_limit_is_rejected():
    client = make_client(limits=ImportLimits(max_edges=5))
    response = upload(client, "synthetic_50_nodes.json")
    assert response.status_code == 422
    assert "höchstens 5 Kanten" in response.json()["detail"]


def test_topology_within_the_limits_is_accepted():
    client = make_client(limits=ImportLimits(max_nodes=50, max_edges=500))
    assert upload(client, "synthetic_50_nodes.json").status_code == 200


@pytest.mark.parametrize("filename", ["graphml_mini.graphml", "sndlib_mini.xml"])
def test_limits_apply_to_every_topology_format(filename):
    client = make_client(limits=ImportLimits(max_nodes=1))
    assert upload(client, filename).status_code == 422


def test_scenario_over_the_node_limit_is_rejected_before_recomputation():
    unlimited = make_client()
    session_id = upload(unlimited, "synthetic_50_nodes.json").json()["session_id"]
    scenario = unlimited.get(f"/api/sessions/{session_id}/scenario").json()

    limited = make_client(limits=ImportLimits(max_nodes=10, max_edges=1000))
    response = limited.post(
        "/api/sessions/import-scenario", content=json.dumps(scenario).encode()
    )
    assert response.status_code == 422
    body = response.json()
    assert body["code"] == "topology_too_large"
    assert "höchstens 10 Knoten" in body["detail"]
    assert len(limited.app.state.sessions) == 0


def test_core_checks_the_size_before_computing():
    unlimited = make_client()
    session_id = upload(unlimited, "synthetic_50_nodes.json").json()["session_id"]
    text = json.dumps(unlimited.get(f"/api/sessions/{session_id}/scenario").json())
    with pytest.raises(ScenarioTooLargeError) as caught:
        import_scenario_json(text, max_edges=3)
    assert caught.value.nodes == 50
    assert caught.value.edges > 3
    # Without limits the same file loads.
    assert import_scenario_json(text).scenario.topology.nodes


def test_limits_come_from_the_environment():
    limits = ImportLimits.from_environment(
        {
            "FRV_MAX_UPLOAD_BYTES": "2048",
            "FRV_MAX_NODES": "30",
            "FRV_MAX_EDGES": "90",
        }
    )
    assert limits == ImportLimits(max_file_bytes=2048, max_nodes=30, max_edges=90)
    assert ImportLimits.from_environment({}) == ImportLimits()
    assert ImportLimits.from_environment({"FRV_MAX_NODES": " "}) == ImportLimits()


@pytest.mark.parametrize("value", ["abc", "0", "-5", "1.5"])
def test_invalid_limit_values_fail_at_startup(value):
    with pytest.raises(ValueError, match="FRV_MAX_NODES"):
        ImportLimits.from_environment({"FRV_MAX_NODES": value})


def test_app_reads_limits_and_session_cap_from_the_environment(monkeypatch):
    monkeypatch.setenv("FRV_MAX_NODES", "10")
    monkeypatch.setenv("FRV_MAX_SESSIONS", "3")
    client = TestClient(create_app())
    assert upload(client, "synthetic_50_nodes.json").status_code == 422
    for _ in range(5):
        assert upload(client).status_code == 200
    assert len(client.app.state.sessions) == 3


# ------------------------------------------------- invalid numbers (A6)

NAN_BODIES = {
    "nan_position": (
        '{"visualization": {"show_labels": false, "node_display_positions": '
        '{"A": {"x": NaN, "y": 0}}}}'
    ),
    "infinity_position": (
        '{"visualization": {"show_labels": false, "node_display_positions": '
        '{"A": {"x": 0, "y": -Infinity}}}}'
    ),
    "position_out_of_range": (
        '{"visualization": {"show_labels": false, "node_display_positions": '
        '{"A": {"x": 1e300, "y": 0}}}}'
    ),
}


@pytest.mark.parametrize("name", sorted(NAN_BODIES))
def test_invalid_numbers_in_display_positions_give_422_not_500(name):
    client = make_client()
    session_id = upload(client).json()["session_id"]
    response = client.post(
        f"/api/sessions/{session_id}/scenario",
        content=NAN_BODIES[name],
        headers={"Content-Type": "application/json"},
    )
    assert response.status_code == 422
    detail = response.json()["detail"]
    assert isinstance(detail, list) and detail
    assert all({"loc", "msg", "type"} <= set(item) for item in detail)
    # The rejected value is not echoed back.
    assert "input" not in detail[0]


@pytest.mark.parametrize("literal", ["NaN", "Infinity", "-Infinity"])
def test_invalid_numbers_in_the_search_limit_give_422_not_500(literal):
    client = make_client()
    session_id = upload(client).json()["session_id"]
    response = client.post(
        f"/api/sessions/{session_id}/critical-failure-search",
        content=f'{{"max_k": {literal}}}',
        headers={"Content-Type": "application/json"},
    )
    assert response.status_code == 422


def test_ordinary_validation_errors_keep_their_422_status():
    client = make_client()
    session_id = upload(client).json()["session_id"]
    response = client.patch(f"/api/sessions/{session_id}", json={"unknown": 1})
    assert response.status_code == 422


# ------------------------------------------------------ search engines


def test_search_engines_are_not_told_anything_by_default():
    client = make_client()
    response = client.get("/api/health")
    assert "x-robots-tag" not in response.headers
    assert client.get("/robots.txt").status_code == 404


def test_demo_hides_itself_from_search_engines(monkeypatch):
    monkeypatch.setenv("FRV_NOINDEX", "1")
    client = TestClient(create_app())
    assert client.get("/api/health").headers["x-robots-tag"] == "noindex, nofollow"
    robots = client.get("/robots.txt")
    assert robots.status_code == 200
    assert "Disallow: /" in robots.text
