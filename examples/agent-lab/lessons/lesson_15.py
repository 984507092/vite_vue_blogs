from graphlib import TopologicalSorter, CycleError
graph = {"read_a": set(), "read_b": set(), "synthesize": {"read_a", "read_b"}, "verify": {"synthesize"}}
order = list(TopologicalSorter(graph).static_order())
print(order)
assert order.index("synthesize") > order.index("read_a")
assert order.index("verify") > order.index("synthesize")
try:
    list(TopologicalSorter({"a": {"b"}, "b": {"a"}}).static_order())
except CycleError:
    print("cycle_rejected")
