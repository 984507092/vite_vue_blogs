import json
request = {"task": "说明工具权限", "evidence": [{"id": "doc-1", "text": "宿主验证工具权限。"}], "contract": {"status": ["done", "insufficient"], "citations": "evidence IDs only"}}
print(json.dumps(request, ensure_ascii=False))
def validate(result):
    if set(result) != {"status", "answer", "citations"}:
        raise ValueError("invalid_fields")
    allowed = {item["id"] for item in request["evidence"]}
    if not set(result["citations"]) <= allowed:
        raise ValueError("unknown_citation")
    return result
print(validate({"status": "done", "answer": "宿主执行校验。", "citations": ["doc-1"]})["status"])
try:
    validate({"status": "done", "answer": "猜测", "citations": ["invented"]})
except ValueError as error:
    print(error)
