import json
from pathlib import Path
from tempfile import TemporaryDirectory
def save(path, state):
    pending = path.with_suffix(".pending")
    pending.write_text(json.dumps(state), encoding="utf8")
    pending.replace(path)
with TemporaryDirectory() as directory:
    path = Path(directory) / "checkpoint.json"
    save(path, {"task": "research", "revision": 2, "next": "verify", "read_ids": ["doc-1"]})
    restored = json.loads(path.read_text(encoding="utf8"))
    print(restored["next"], restored["revision"])
    assert restored["read_ids"] == ["doc-1"]
