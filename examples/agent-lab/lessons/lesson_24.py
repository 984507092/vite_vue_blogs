requests = [{"id": "a", "text": "tools"}, {"id": "b", "text": "memory"}, {"id": "c", "text": "graph"}]
results = [{"id": "c", "ok": True, "value": "GRAPH"}, {"id": "a", "ok": True, "value": "TOOLS"}, {"id": "b", "ok": False, "error": "temporary"}]
by_id = {result["id"]: result for result in results}
success = {request["id"]: by_id[request["id"]]["value"] for request in requests if by_id.get(request["id"], {}).get("ok")}
retry = [request["id"] for request in requests if not by_id.get(request["id"], {}).get("ok")]
print(success)
print(retry)
assert retry == ["b"] and success["a"] == "TOOLS"
