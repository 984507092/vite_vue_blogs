coins = [1, 3, 4]
amount = 6
best = [0] + [float("inf")] * amount
for total in range(1, amount + 1):
    best[total] = min((best[total - coin] + 1 for coin in coins if coin <= total), default=float("inf"))
print("dp_min_coins", best[amount])
assert best[amount] == 2
plan = ["read_primary", "verify"]
primary_available = False
if not primary_available:
    plan = ["read_archive", "check_version", "verify"]
print("replanned", plan)
