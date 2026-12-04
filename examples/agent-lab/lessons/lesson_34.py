from collections import deque
edges = [
    {"from": "agent", "to": "harness", "type": "depends_on", "source": "doc-1"},
    {"from": "harness", "to": "policy", "type": "depends_on", "source": "doc-2"},
    {"from": "agent", "to": "memory", "type": "related", "source": "doc-3"},
]
queue = deque([("agent", [])])
visited = {"agent"}
paths = []
while queue:
    node, path = queue.popleft()
    if len(path) >= 2:
        continue
    for edge in edges:
        if edge["from"] == node and edge["type"] == "depends_on" and edge["to"] not in visited:
            visited.add(edge["to"])
            new_path = path + [edge["source"]]
            paths.append((edge["to"], new_path))
            queue.append((edge["to"], new_path))
print(paths)
assert ("policy", ["doc-1", "doc-2"]) in paths
