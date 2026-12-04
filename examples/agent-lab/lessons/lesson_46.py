runs = {
    "single": [{"ok": True, "cost": 2}, {"ok": False, "cost": 2}, {"ok": True, "cost": 2}],
    "multi": [{"ok": True, "cost": 4}, {"ok": True, "cost": 4}, {"ok": True, "cost": 4}],
}
for name, values in runs.items():
    success = sum(item["ok"] for item in values) / len(values)
    average_cost = sum(item["cost"] for item in values) / len(values)
    print(name, round(success, 2), average_cost)
assert len(runs["single"]) == len(runs["multi"])
