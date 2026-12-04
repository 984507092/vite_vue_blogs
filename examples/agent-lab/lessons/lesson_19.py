from statistics import median
allowed = {"search", "read"}
proposal = {"tool": "shell"}
print("rule_violation", proposal["tool"] not in allowed)
baseline = [10, 11, 9, 10, 12, 10, 11]
center = median(baseline)
mad = median(abs(value - center) for value in baseline)
current = 40
threshold = center + 6 * max(mad, 1)
print("statistical_alert", current > threshold)
semantic_review = {"status": "not_run", "reason": "requires labeled evaluation"}
print(semantic_review["status"])
assert proposal["tool"] not in allowed and current > threshold
