history = [
    {"role": "user", "text": "比较三个框架"},
    {"role": "assistant", "text": "准备比较"},
    {"role": "user", "text": "改为只解释工具权限"},
]
state = {"goal": "解释工具权限", "allowed_ids": ["tools"]}
evidence = {"tools": "权限由宿主校验。", "private": "另一个用户的资料"}
context = {"request": history[-1]["text"], "state": state, "evidence": {key: evidence[key] for key in state["allowed_ids"]}}
print(len(history), len(context["evidence"]))
print(context["request"])
assert "private" not in context["evidence"]
assert context["state"]["goal"] == "解释工具权限"
