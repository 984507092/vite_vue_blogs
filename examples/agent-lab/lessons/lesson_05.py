from pathlib import Path
from tempfile import TemporaryDirectory
def load_resource(root, relative):
    base = root.resolve()
    target = (base / relative).resolve()
    if not target.is_relative_to(base):
        raise PermissionError("outside_skill_package")
    return target.read_text(encoding="utf8")
with TemporaryDirectory() as directory:
    root = Path(directory)
    (root / "SKILL.md").write_text("# Report\nRead, draft, verify.", encoding="utf8")
    print(load_resource(root, "SKILL.md").splitlines()[0])
    try:
        load_resource(root, "../secret.txt")
    except PermissionError as error:
        print(error)
