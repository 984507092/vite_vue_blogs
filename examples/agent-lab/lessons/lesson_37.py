screen = {"revision": 1, "button": "Save", "saved": False}
def observe():
    return dict(screen)
def click_save(snapshot):
    if snapshot["revision"] != screen["revision"] or snapshot["button"] != "Save":
        return "observe_again"
    screen.update(revision=screen["revision"] + 1, saved=True)
    return "clicked"
old = observe()
screen["revision"] += 1
print(click_save(old))
print(click_save(observe()))
print(observe()["saved"])
assert screen["saved"] is True
