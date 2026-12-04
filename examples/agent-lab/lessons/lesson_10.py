def decide(observations):
    if not observations:
        return {"tool": "add", "args": {"left": 2, "right": 3}}
    return {"final": str(observations[-1]["value"])}
observations = []
events = []
for step in range(3):
    decision = decide(observations)
    if "final" in decision:
        print("answer", decision["final"])
        break
    if decision["tool"] != "add":
        raise PermissionError("unknown_tool")
    args = decision["args"]
    if set(args) != {"left", "right"} or any(type(value) is not int for value in args.values()):
        raise ValueError("invalid_arguments")
    value = args["left"] + args["right"]
    observations.append({"tool": "add", "value": value})
    events.append({"step": step, "tool": "add", "value": value})
else:
    raise RuntimeError("step_budget_exceeded")
print(events)
assert len(events) == 1
