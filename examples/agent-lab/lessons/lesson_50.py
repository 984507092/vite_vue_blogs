import sys
from pathlib import Path
from tempfile import TemporaryDirectory
sys.path.insert(0, str(Path(__file__).resolve().parents[1]))
from agent_lab import Store, ConflictError
with TemporaryDirectory() as directory:
    store = Store(Path(directory) / "state.db")
    first = store.save("task", 0, {"next": "read", "budget": 3})
    second = store.save("task", first, {"next": "verify", "budget": 2})
    try:
        store.save("task", first, {"next": "overwrite"})
    except ConflictError as error:
        print(error)
    print(store.load("task"))
    assert second == 2
