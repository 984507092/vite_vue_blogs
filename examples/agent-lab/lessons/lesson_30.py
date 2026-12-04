memories = [
    {"id": "a", "user": "alice", "active": True, "text": "tools validation"},
    {"id": "b", "user": "bob", "active": True, "text": "tools tools tools"},
    {"id": "c", "user": "alice", "active": False, "text": "tools"},
]
def retrieve(user, query):
    allowed = [item for item in memories if item["user"] == user and item["active"]]
    ranked = sorted(allowed, key=lambda item: item["text"].count(query), reverse=True)
    return [item["id"] for item in ranked if query in item["text"]]
print(retrieve("alice", "tools"))
print(retrieve("alice", "missing"))
assert retrieve("alice", "tools") == ["a"]
