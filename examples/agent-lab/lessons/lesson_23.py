import hashlib
import json
cache = {}
def key(user, question, evidence_version):
    payload = {"user": user, "question": question, "evidence_version": evidence_version, "prompt_version": 1}
    return hashlib.sha256(json.dumps(payload, sort_keys=True).encode()).hexdigest()
cache[key("alice", "tools", "v1")] = {"answer": "validate", "source": "doc:v1"}
print(cache.get(key("alice", "tools", "v1"))["source"])
print(cache.get(key("bob", "tools", "v1")) is None)
print(cache.get(key("alice", "tools", "v2")) is None)
assert len(cache) == 1
