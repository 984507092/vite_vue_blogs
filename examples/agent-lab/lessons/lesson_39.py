import hashlib
import json
def fingerprint(operation):
    return hashlib.sha256(json.dumps(operation, sort_keys=True).encode()).hexdigest()
operation = {"kind": "export", "target": "local/report.md", "content": "verified report", "revision": 1}
approval = {"user": "alice", "task": "t1", "digest": fingerprint(operation)}
def allowed(user, task, proposed):
    return user == approval["user"] and task == approval["task"] and fingerprint(proposed) == approval["digest"]
print(allowed("alice", "t1", operation))
changed = {**operation, "target": "external/mail"}
print(allowed("alice", "t1", changed))
assert not allowed("bob", "t1", operation)
