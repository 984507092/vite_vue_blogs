state = {"revision": 1, "value": "original"}
def commit(expected_revision, value):
    if state["revision"] != expected_revision:
        raise RuntimeError("conflict")
    state.update(revision=expected_revision + 1, value=value)
first_revision = state["revision"]
second_revision = state["revision"]
commit(first_revision, "worker-a")
try:
    commit(second_revision, "worker-b")
except RuntimeError as error:
    print(error)
print(state)
assert state["value"] == "worker-a" and state["revision"] == 2
