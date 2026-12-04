def invoke(name, arguments):
    if name != "add":
        raise ValueError("tool_not_allowed")
    if not isinstance(arguments, dict) or set(arguments) != {"left", "right"}:
        raise ValueError("invalid_fields")
    if any(type(arguments[key]) is not int for key in arguments):
        raise ValueError("integer_required")
    return {"ok": True, "data": arguments["left"] + arguments["right"]}
print(invoke("add", {"left": 2, "right": 3}))
for name, args in [("shell", {}), ("add", {"left": True, "right": 2})]:
    try:
        invoke(name, args)
    except ValueError as error:
        print(error)
