def dispatch(request):
    method = request["method"]
    if method == "tools/list":
        result = {"tools": [{"name": "read_policy", "inputSchema": {"type": "object", "properties": {}, "additionalProperties": False}}]}
    elif method == "tools/call":
        params = request["params"]
        if params["name"] != "read_policy" or params.get("arguments") != {}:
            return {"id": request["id"], "error": {"code": -32602}}
        result = {"content": [{"type": "text", "text": "Approved local documents only."}]}
    else:
        return {"id": request["id"], "error": {"code": -32601}}
    return {"jsonrpc": "2.0", "id": request["id"], "result": result}
print(dispatch({"id": 1, "method": "tools/list"})["result"]["tools"][0]["name"])
print(dispatch({"id": 2, "method": "tools/call", "params": {"name": "read_policy", "arguments": {}}})["result"]["content"][0]["text"])
assert "error" in dispatch({"id": 3, "method": "tools/call", "params": {"name": "shell", "arguments": {}}})
