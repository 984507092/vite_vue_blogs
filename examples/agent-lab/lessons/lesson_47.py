import sys
from pathlib import Path
sys.path.insert(0, str(Path(__file__).resolve().parents[1]))
from agent_lab import run_agent
normal = run_agent("工具权限")
print(normal["status"], normal["read_ids"])
print(normal["answer"])
stopped = run_agent("工具权限", max_steps=0)
print(stopped["status"], len(stopped["events"]))
assert normal["status"] == "done"
assert stopped["status"] == "budget_exceeded"
