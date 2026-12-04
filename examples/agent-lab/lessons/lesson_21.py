models = [
    {"label": "compact", "tools": True, "region": "approved", "cost": 1},
    {"label": "reasoning", "tools": True, "region": "approved", "cost": 4},
    {"label": "external", "tools": True, "region": "blocked", "cost": 0},
]
def route(require_tools, allowed_region):
    eligible = [model for model in models if (not require_tools or model["tools"]) and model["region"] == allowed_region]
    if not eligible:
        raise RuntimeError("no_eligible_model")
    return min(eligible, key=lambda model: model["cost"])["label"]
print(route(True, "approved"))
try:
    route(True, "missing")
except RuntimeError as error:
    print(error)
