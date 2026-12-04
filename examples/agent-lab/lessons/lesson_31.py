documents = {
    "policy": {"version": 2, "text": "Tool permissions are checked by the host."},
    "memory": {"version": 1, "text": "Memory records need provenance."},
}
def search(query):
    return [key for key, value in documents.items() if query.lower() in value["text"].lower()]
hits = search("permissions")
if not hits:
    answer = {"status": "insufficient", "citations": []}
else:
    key = hits[0]
    source = documents[key]
    answer = {"status": "done", "text": source["text"], "citations": [key + ":v" + str(source["version"])]}
print(answer)
assert answer["citations"] == ["policy:v2"]
