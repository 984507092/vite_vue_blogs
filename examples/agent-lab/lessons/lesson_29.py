records = [
    {"id": "m1", "user": "alice", "scope": "reports", "value": "long", "active": False, "source": "message-1"},
    {"id": "m2", "user": "alice", "scope": "reports", "value": "short", "active": True, "source": "message-9", "supersedes": "m1"},
    {"id": "m3", "user": "bob", "scope": "reports", "value": "long", "active": True, "source": "message-2"},
]
def recall(user, scope):
    return [record for record in records if record["user"] == user and record["scope"] == scope and record["active"]]
result = recall("alice", "reports")
print([(record["id"], record["value"]) for record in result])
assert len(result) == 1 and result[0]["id"] == "m2"
