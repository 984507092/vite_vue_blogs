class Harness:
    def __init__(self):
        self.remaining = 1
        self.events = []
    def call(self, name, args):
        if name != "uppercase":
            raise PermissionError("tool_denied")
        if set(args) != {"text"} or not isinstance(args["text"], str):
            raise ValueError("invalid_arguments")
        if self.remaining <= 0:
            raise RuntimeError("budget_exceeded")
        self.remaining -= 1
        result = args["text"].upper()
        self.events.append({"tool": name, "result": result})
        return result
harness = Harness()
print(harness.call("uppercase", {"text": "agent"}))
try:
    harness.call("uppercase", {"text": "again"})
except RuntimeError as error:
    print(error)
assert len(harness.events) == 1
