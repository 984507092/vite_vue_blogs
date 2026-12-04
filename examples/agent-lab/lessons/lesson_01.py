temperature = 19
target = 22
events = []
for step in range(5):
    observation = {"temperature": temperature}
    if observation["temperature"] >= target:
        status = "done"
        break
    temperature += 1
    events.append((step, "heat_once", temperature))
else:
    status = "budget_exceeded"
print(events)
print(status, temperature)
assert status == "done" and len(events) == 3
