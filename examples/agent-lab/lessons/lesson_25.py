def search(state):
    return {"evidence": ["doc-1"], "steps": state["steps"] + 1}
def answer(state):
    if not state["evidence"]:
        raise ValueError("missing_evidence")
    return {"answer": "Tools need validation. [doc-1]", "steps": state["steps"] + 1}
nodes = {"search": search, "answer": answer}
state = {"evidence": [], "answer": None, "steps": 0}
node = "search"
while node != "END":
    state.update(nodes[node](dict(state)))
    node = "answer" if node == "search" and state["evidence"] else "END"
print(state["answer"], state["steps"])
assert state["steps"] == 2
