import sys
from pathlib import Path
sys.path.insert(0, str(Path(__file__).resolve().parents[1]))
from agent_lab import Harness
harness = Harness()
hits = harness.call("search", {"query": "工具权限"})
document = harness.call("read", {"document_id": hits[0]["id"]})
answer = document["text"] + " [" + document["id"] + "]"
harness.validate_answer(answer)
print(hits)
print(sorted(harness.read_ids))
try:
    harness.call("shell", {"command": "anything"})
except ValueError as error:
    print(error)
