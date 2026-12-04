def worker(topic):
    sources = {"tools": "doc-tools", "memory": "doc-memory"}
    return {"topic": topic, "status": "done", "source": sources[topic]}
assignments = ["tools", "memory"]
results = [worker(topic) for topic in assignments]
if {result["topic"] for result in results} != set(assignments):
    raise ValueError("incomplete_delivery")
if any(result["status"] != "done" or not result["source"] for result in results):
    raise ValueError("invalid_delivery")
print([result["source"] for result in results])
assert len(results) == 2
