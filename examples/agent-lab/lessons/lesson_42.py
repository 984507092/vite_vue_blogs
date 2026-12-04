def implement():
    return {"task_version": 2, "value": 2 + 3, "tests": [5 == 2 + 3]}
def review(delivery):
    return {"task_version": delivery["task_version"], "approved": delivery["value"] == 5 and all(delivery["tests"])}
delivery = implement()
review_result = review(delivery)
def integrate(delivery, review_result, expected_version):
    if delivery["task_version"] != expected_version or review_result["task_version"] != expected_version:
        raise ValueError("version_mismatch")
    if not review_result["approved"]:
        raise ValueError("review_failed")
    return delivery["value"]
print(integrate(delivery, review_result, 2))
assert review_result["approved"]
