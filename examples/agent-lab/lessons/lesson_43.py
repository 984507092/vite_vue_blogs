seen = set()
def accept(message, current_version):
    required = {"message_id", "task_id", "version", "kind", "goal", "allowed_tools"}
    if set(message) != required or message["kind"] != "assign":
        raise ValueError("invalid_message")
    if message["version"] != current_version:
        raise ValueError("stale_task")
    if message["message_id"] in seen:
        return "duplicate"
    seen.add(message["message_id"])
    return "accepted"
message = {"message_id": "m1", "task_id": "t1", "version": 2, "kind": "assign", "goal": "read tools policy", "allowed_tools": ["read"]}
print(accept(message, 2))
print(accept(message, 2))
assert len(seen) == 1
