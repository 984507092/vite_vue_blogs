policy = {"read": {"input/report.csv"}, "write": {"output/result.json"}, "network": set()}
def authorize(capability, resource):
    if resource not in policy.get(capability, set()):
        raise PermissionError("capability_denied")
    return True
print(authorize("read", "input/report.csv"))
for capability, resource in [("read", "home/secrets"), ("network", "example.com")]:
    try:
        authorize(capability, resource)
    except PermissionError as error:
        print(capability, error)
assert policy["network"] == set()
