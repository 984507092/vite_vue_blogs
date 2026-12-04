durations = {"queue": 20, "model": 180, "tools": 60, "validation": 10}
total = sum(durations.values())
largest = max(durations, key=durations.get)
print("bottleneck", largest)
print("share", round(durations[largest] / total, 2))
prices = [12, 8, 5]
quantities = [2, 3, 4]
subtotal = sum(price * quantity for price, quantity in zip(prices, quantities, strict=True))
print("deterministic_total", subtotal)
assert subtotal == 68
