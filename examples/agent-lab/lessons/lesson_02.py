def workflow(text):
    words = text.strip().split()
    return {"count": len(words), "status": "done"}

def next_action(state):
    if not state["evidence"]:
        return "search"
    if not state["verified"]:
        return "read"
    return "answer"

print(workflow("  tools need validation  "))
print([next_action(state) for state in [
    {"evidence": [], "verified": False},
    {"evidence": ["doc"], "verified": False},
    {"evidence": ["doc"], "verified": True},
]])
assert next_action({"evidence": [], "verified": True}) == "search"
