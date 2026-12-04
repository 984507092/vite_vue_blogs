import json
import subprocess
import sys
program = "import json,sys; values=json.load(sys.stdin); print(json.dumps({'sum':sum(values)}))"
values = [2, 3, 5]
if not all(type(value) is int for value in values):
    raise ValueError("integer_required")
result = subprocess.run([sys.executable, "-I", "-c", program], input=json.dumps(values), text=True, capture_output=True, timeout=3, check=True)
output = json.loads(result.stdout)
if set(output) != {"sum"} or type(output["sum"]) is not int:
    raise ValueError("invalid_output")
print(output)
assert output["sum"] == 10
