import hashlib
ledger = {}
created = []
def create(key, text):
    digest = hashlib.sha256(text.encode()).hexdigest()
    if key in ledger:
        if ledger[key]["digest"] != digest:
            raise ValueError("idempotency_conflict")
        return ledger[key]["result"]
    result = {"id": len(created) + 1, "text": text}
    created.append(result)
    ledger[key] = {"digest": digest, "result": result}
    return result
print(create("task:create:1", "report")["id"])
print(create("task:create:1", "report")["id"])
try:
    create("task:create:1", "changed")
except ValueError as error:
    print(error)
assert len(created) == 1
