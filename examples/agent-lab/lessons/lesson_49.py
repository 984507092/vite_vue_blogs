import sys
from pathlib import Path
sys.path.insert(0, str(Path(__file__).resolve().parents[1]))
from agent_lab import run_agent
result = run_agent("工具权限")
kinds = [event["kind"] for event in result["events"]]
assert kinds == ["tool", "tool", "final"]
assert [event.get("name") for event in result["events"][:2]] == ["search", "read"]
blocked = run_agent("工具权限", max_steps=0)
assert blocked["events"] == []
print({"status": result["status"], "events": kinds, "read_count": len(result["read_ids"])})
print({"status": blocked["status"], "tool_events": len(blocked["events"])})
