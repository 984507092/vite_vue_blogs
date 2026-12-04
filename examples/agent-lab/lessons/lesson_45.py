from concurrent.futures import ThreadPoolExecutor, as_completed
def work(task):
    return {"id": task["id"], "value": task["number"] ** 2}
tasks = [{"id": "a", "number": 2}, {"id": "b", "number": 3}, {"id": "c", "number": 4}]
results = {}
with ThreadPoolExecutor(max_workers=2) as pool:
    futures = {pool.submit(work, task): task["id"] for task in tasks}
    for future in as_completed(futures):
        result = future.result()
        results[result["id"]] = result["value"]
print(dict(sorted(results.items())))
assert results == {"a": 4, "b": 9, "c": 16}
