document = {"version": 1, "text": "draft"}
def observe():
    return dict(document)
def replace_text(expected_version, text):
    if document["version"] != expected_version:
        return "stale_observation"
    document.update(version=expected_version + 1, text=text)
    return "updated"
snapshot = observe()
document.update(version=2, text="changed elsewhere")
print(replace_text(snapshot["version"], "approved"))
fresh = observe()
print(replace_text(fresh["version"], "approved"))
verification = observe()
print(verification)
assert verification == {"version": 3, "text": "approved"}
