import os
import subprocess
import sys
from pathlib import Path
from tempfile import TemporaryDirectory
assert sys.version_info >= (3, 11)
with TemporaryDirectory() as directory:
    workspace = Path(directory).resolve()
    environment = {"PYTHONUTF8": "1"}
    for key in ("SYSTEMROOT", "WINDIR"):
        if key in os.environ:
            environment[key] = os.environ[key]
    result = subprocess.run([sys.executable, "-I", "-c", "import os; print(os.getcwd()); print(os.getenv('MODEL_SECRET') is None)"], cwd=workspace, env=environment, capture_output=True, text=True, timeout=3, check=True)
    print(result.stdout.strip().splitlines()[-1])
    print(workspace.is_dir())
