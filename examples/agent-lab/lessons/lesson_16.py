plan = [{"id": "read", "status": "pending"}, {"id": "answer", "status": "pending"}]
state = {"evidence": None, "answer": None}
events = []
for step in plan:
    step["status"] = "running"
    if step["id"] == "read":
        state["evidence"] = {"id": "doc", "text": "Tools require validation."}
        valid = bool(state["evidence"]["text"])
    else:
        if state["evidence"] is None:
            raise RuntimeError("dependency_missing")
        state["answer"] = state["evidence"]["text"] + " [doc]"
        valid = "[doc]" in state["answer"]
    if not valid:
        step["status"] = "failed"
        break
    step["status"] = "succeeded"
    events.append({"step": step["id"], "status": step["status"]})
print(events)
assert all(step["status"] == "succeeded" for step in plan)
