import hashlib
def digest(text):
    return hashlib.sha256(text.encode()).hexdigest()
state = {"status": "waiting_approval", "user": "alice", "preview": digest("report-v1")}
def resume(user, content, approved):
    if state["status"] != "waiting_approval":
        raise ValueError("not_waiting")
    if user != state["user"] or digest(content) != state["preview"]:
        raise PermissionError("approval_mismatch")
    state["status"] = "approved" if approved else "rejected"
try:
    resume("alice", "report-v2", True)
except PermissionError as error:
    print(error)
resume("alice", "report-v1", False)
print(state["status"])
assert state["status"] == "rejected"
