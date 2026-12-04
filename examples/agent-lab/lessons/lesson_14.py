transitions = {
    "created": {"start": "running"},
    "running": {"request_approval": "waiting_approval"},
    "waiting_approval": {"approve": "done"},
    "done": {},
}
def transition(state, event):
    if event not in transitions[state]:
        raise ValueError("illegal_transition")
    return transitions[state][event]
try:
    transition("created", "approve")
except ValueError as error:
    print(error)
state = "created"
for event in ("start", "request_approval", "approve"):
    state = transition(state, event)
print(state)
assert state == "done"
