import sys
from pathlib import Path
sys.path.insert(0, str(Path(__file__).resolve().parents[1]))
from agent_lab import run_agent
cases = [("normal", "工具权限", 6), ("missing", "不存在的主题", 6), ("budget", "工具权限", 0)]
report = {}
for name, question, steps in cases:
    result = run_agent(question, max_steps=steps)
    report[name] = {"status": result["status"], "tool_events": sum(event["kind"] == "tool" for event in result["events"])}
print(report)
assert report["normal"]["status"] == "done"
assert report["missing"]["status"] == "no_evidence"
assert report["budget"]["status"] == "budget_exceeded"
