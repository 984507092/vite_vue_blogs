def size(text):
    return len(text.encode("utf8"))
required = "Goal: answer with evidence. Never send external messages."
candidates = [("a", "tools need permission"), ("b", "memory needs provenance"), ("c", "long " * 80)]
budget = 130
used = size(required)
if used > budget:
    raise ValueError("required_context_exceeds_budget")
selected, omitted = [], []
for name, text in candidates:
    if used + size(text) <= budget:
        selected.append(name)
        used += size(text)
    else:
        omitted.append(name)
print(selected, omitted, used <= budget)
assert "c" in omitted and used <= budget
