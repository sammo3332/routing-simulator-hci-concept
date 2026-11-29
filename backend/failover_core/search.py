from __future__ import annotations

from itertools import combinations
from time import monotonic

from .models import RoutingConfig, SearchResult, Topology
from .routing import compute_routing_result


class SearchTimeLimitExceeded(Exception):
    """The search was stopped by its time limit and has no result.

    It is deliberately not a ``SearchResult``: neither was a critical
    combination found nor is it ruled out that one exists.
    """

    def __init__(self, tested_combinations: int, limit_seconds: float) -> None:
        super().__init__(
            f"search stopped after {limit_seconds:g} s and "
            f"{tested_combinations} combinations"
        )
        self.tested_combinations = tested_combinations
        self.limit_seconds = limit_seconds


def find_first_minimal_failure(
    topology: Topology,
    routing_config: RoutingConfig,
    max_k: int,
    *,
    time_limit_seconds: float | None = None,
) -> SearchResult:
    """Find the first critical combination of failed edges.

    Without ``time_limit_seconds`` the search runs to the end, as before. With
    it, a search that exceeds the limit raises ``SearchTimeLimitExceeded``;
    searches that finish in time return exactly the same result as without a
    limit, because order and tests of the combinations do not change.
    """
    if max_k < 1:
        raise ValueError("max_k must be at least 1")
    if max_k > len(topology.edges):
        raise ValueError("max_k must not exceed the number of edges")

    deadline = (
        None if time_limit_seconds is None else monotonic() + time_limit_seconds
    )
    edge_ids = tuple(sorted(edge.id for edge in topology.edges))
    tested = 0
    decomposition = None
    if routing_config.strategy == "bonsai_greedy":
        from .bonsai import build_greedy_arborescences

        decomposition = build_greedy_arborescences(
            topology, routing_config.target_node_id
        )
    for k in range(1, max_k + 1):
        for candidate in combinations(edge_ids, k):
            if deadline is not None and monotonic() >= deadline:
                raise SearchTimeLimitExceeded(tested, time_limit_seconds)
            tested += 1
            if decomposition is None:
                routing_result = compute_routing_result(
                    topology,
                    routing_config,
                    frozenset(candidate),
                )
                critical_node_ids = routing_result.affected_node_ids
                failure_type = "physical_disconnection"
            else:
                from .bonsai import compute_bonsai_routing_result

                routing_result = compute_bonsai_routing_result(
                    topology,
                    routing_config,
                    frozenset(candidate),
                    decomposition=decomposition,
                )
                critical_node_ids = routing_result.routing_failure_node_ids
                failure_type = "routing_failure"
            if critical_node_ids:
                return SearchResult(
                    status="found",
                    failed_edge_ids=candidate,
                    affected_node_ids=critical_node_ids,
                    tested_combinations=tested,
                    found_at_k=k,
                    routing_result=routing_result,
                    failure_type=failure_type,
                )

    return SearchResult(
        status="not_found",
        failed_edge_ids=None,
        affected_node_ids=(),
        tested_combinations=tested,
        found_at_k=None,
        routing_result=None,
    )
