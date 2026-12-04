from math import sqrt
def cosine(first, second):
    if len(first) != len(second):
        raise ValueError("dimension_mismatch")
    denominator = sqrt(sum(value * value for value in first)) * sqrt(sum(value * value for value in second))
    return sum(left * right for left, right in zip(first, second)) / denominator if denominator else 0.0
query = [1.0, 0.0]
items = [{"id": "a", "allowed": True, "vector": [0.9, 0.1]}, {"id": "b", "allowed": False, "vector": [1.0, 0.0]}, {"id": "c", "allowed": True, "vector": [0.0, 1.0]}]
ranked = sorted((item for item in items if item["allowed"]), key=lambda item: cosine(query, item["vector"]), reverse=True)
print([item["id"] for item in ranked])
assert ranked[0]["id"] == "a"
