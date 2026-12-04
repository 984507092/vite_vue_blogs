from dataclasses import dataclass
@dataclass
class Budget:
    steps: int
    calls: int
    def reserve(self, steps=0, calls=0):
        if steps < 0 or calls < 0:
            raise ValueError("negative_cost")
        if steps > self.steps or calls > self.calls:
            raise RuntimeError("budget_exceeded")
        self.steps -= steps
        self.calls -= calls
budget = Budget(steps=2, calls=1)
budget.reserve(steps=1, calls=1)
try:
    budget.reserve(steps=1, calls=1)
except RuntimeError as error:
    print(error)
print(budget.steps, budget.calls)
assert (budget.steps, budget.calls) == (1, 0)
