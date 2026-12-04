import re
pages = {"tools": "工具需要宿主校验。参见 [[harness]]。", "harness": "执行外壳管理 [[tools]]。", "memory": "长期记录需要来源。"}
links = {name: set(re.findall(r"\[\[([a-z]+)\]\]", text)) for name, text in pages.items()}
broken = [(source, target) for source, targets in links.items() for target in targets if target not in pages]
incoming = {name: 0 for name in pages}
for targets in links.values():
    for target in targets:
        if target in incoming:
            incoming[target] += 1
print("broken", broken)
print("unlinked", [name for name, count in incoming.items() if count == 0])
assert not broken
