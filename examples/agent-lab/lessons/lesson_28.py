from copy import deepcopy
state = {"revision": 1, "goal": "explain tools", "evidence": [], "pending": ["read"]}
def remember(current, expected_revision, evidence):
    if current["revision"] != expected_revision:
        raise ValueError("stale_memory")
    updated = deepcopy(current)
    updated["revision"] += 1
    updated["evidence"].append(evidence)
    updated["pending"] = ["verify"]
    return updated
next_state = remember(state, 1, {"id": "doc-1", "kind": "observation"})
print(state["evidence"], next_state["pending"])
assert state["evidence"] == [] and next_state["revision"] == 2
