from hashlib import sha256
from os import walk
from pathlib import Path, PurePosixPath
from zipfile import ZipFile


project_directory = Path(__file__).resolve().parent.parent
public_directory = project_directory / "docs" / "public" / "learning"
excluded_directories = {"node_modules", ".venv", "venv", "__pycache__", ".pytest_cache", ".ruff_cache", ".mypy_cache", ".git", "dist", "generated", "coverage", ".state", "checkpoints", "runs", ".next", ".turbo", ".nx", ".cache", ".data", ".validation"}
allowed_suffixes = {".py", ".mjs", ".cjs", ".js", ".ts", ".tsx", ".vue", ".json", ".jsonl", ".toml", ".md", ".txt", ".lock", ".yaml", ".yml", ".html", ".css", ".conf", ".sh", ".ps1", ".prisma", ".sql"}
allowed_names = {"Dockerfile", ".gitignore", ".dockerignore", ".env.example"}
failures = []

for archive_path in sorted(public_directory.glob("*.zip")):
    example_name = archive_path.stem
    source_directory = project_directory / "examples" / example_name
    imported = not source_directory.is_dir()
    if imported:
        source_directory = public_directory / example_name
    if not source_directory.is_dir():
        failures.append(f"{example_name}: source directory missing")
        continue
    expected = {}
    candidate_files = []
    for directory, directories, filenames in walk(source_directory):
        directories[:] = [name for name in directories if name not in excluded_directories and not name.startswith((".review-", ".venv"))]
        candidate_files.extend(Path(directory) / filename for filename in filenames)
    for source_file in candidate_files:
        relative = source_file.relative_to(source_directory)
        if not source_file.is_file() or any(part in excluded_directories or part.startswith((".review-", ".venv")) for part in relative.parts):
            continue
        if example_name == "operations-lab" and relative.parts[0] in {"data", "backups", "backups-container", "restore-check"}:
            continue
        if source_file.name.startswith(".env") and source_file.name != ".env.example":
            continue
        if source_file.suffix in {".db", ".sqlite", ".sqlite3", ".pyc", ".pyo", ".log"}:
            continue
        if not imported and source_file.suffix not in allowed_suffixes and source_file.name not in allowed_names:
            continue
        expected[(PurePosixPath(example_name) / relative.as_posix()).as_posix()] = sha256(source_file.read_bytes()).hexdigest()
    with ZipFile(archive_path) as archive:
        names = archive.namelist()
        if len(set(names)) != len(names):
            failures.append(f"{example_name}: duplicate archive entries")
        for name in names:
            entry = PurePosixPath(name)
            if entry.is_absolute() or ".." in entry.parts or not entry.parts or entry.parts[0] != example_name:
                failures.append(f"{example_name}: invalid archive path {name}")
            if name not in expected:
                failures.append(f"{example_name}: unexpected entry {name}")
            elif sha256(archive.read(name)).hexdigest() != expected[name]:
                failures.append(f"{example_name}: stale source {name}")
        for name in expected.keys() - set(names):
            failures.append(f"{example_name}: source omitted {name}")
        print(f"{example_name}: {len(names)} entries compared with current source")

if failures:
    raise SystemExit("\n".join(failures))
print("All archives match current source, with no runtime state or unsafe archive paths.")
