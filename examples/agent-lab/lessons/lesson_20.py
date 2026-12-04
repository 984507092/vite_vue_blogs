class TransientError(Exception):
    pass
attempts = 0
waits = []
def operation():
    global attempts
    attempts += 1
    if attempts < 3:
        raise TransientError("temporary")
    return "ok"
for attempt in range(3):
    try:
        result = operation()
        break
    except TransientError:
        if attempt == 2:
            raise
        waits.append(2 ** attempt)
print(result, attempts, waits)
try:
    raise PermissionError("denied")
except PermissionError:
    print("do_not_retry")
assert attempts == 3 and waits == [1, 2]
