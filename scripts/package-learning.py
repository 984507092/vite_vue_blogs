from pathlib import Path
from os import walk
from zipfile import ZIP_DEFLATED, ZipFile


project_directory = Path(__file__).resolve().parent.parent
output_directory = project_directory / "docs" / "public" / "learning"
excluded_directories = {"node_modules", ".venv", "venv", "__pycache__", ".pytest_cache", ".ruff_cache", ".mypy_cache", ".git", "dist", "generated", "coverage", ".state", "checkpoints", "runs", ".next", ".turbo", ".nx", ".cache", ".data", ".validation"}
allowed_suffixes = {".py", ".mjs", ".cjs", ".js", ".ts", ".tsx", ".vue", ".json", ".jsonl", ".toml", ".md", ".txt", ".lock", ".yaml", ".yml", ".html", ".css", ".conf", ".sh", ".ps1", ".prisma", ".sql"}
allowed_names = {"Dockerfile", ".gitignore", ".dockerignore", ".env.example"}


def package_example(example_name):
    source_directory = project_directory / "examples" / example_name
    if not source_directory.is_dir():
        raise FileNotFoundError(source_directory)
    target_path = output_directory / f"{example_name}.zip"
    included_files = []
    candidate_files = []
    for directory, directories, filenames in walk(source_directory):
        directories[:] = [name for name in directories if name not in excluded_directories and not name.startswith((".review-", ".venv"))]
        candidate_files.extend(Path(directory) / filename for filename in filenames)
    for source_file in sorted(candidate_files):
        relative_path = source_file.relative_to(source_directory)
        if not source_file.is_file() or any(part in excluded_directories for part in relative_path.parts):
            continue
        if any(part.startswith((".review-", ".venv")) for part in relative_path.parts):
            continue
        if example_name == "operations-lab" and relative_path.parts[0] in {"data", "backups", "backups-container", "restore-check"}:
            continue
        if source_file.name.startswith(".env") and source_file.name != ".env.example":
            continue
        if source_file.suffix not in allowed_suffixes and source_file.name not in allowed_names:
            continue
        included_files.append((source_file, Path(example_name) / relative_path))
    if not included_files:
        raise ValueError(f"No source files found: {source_directory}")
    output_directory.mkdir(parents=True, exist_ok=True)
    with ZipFile(target_path, "w", ZIP_DEFLATED) as archive:
        for source_file, archive_path in included_files:
            archive.write(source_file, archive_path.as_posix())
    print(f"{target_path.relative_to(project_directory)}: {len(included_files)} source files")


if __name__ == "__main__":
    for example_name in ("node-notes-api", "nest-knowledge-api", "ai-learning", "agent-lab", "node-ai-agent", "nest-ai-chat-agent", "redis-lab", "javascript-lab", "typescript-lab", "vue-workbench", "operations-lab", "node-foundations", "http-frameworks-lab", "promise-aplus-lab", "es6-lab", "build-tool-lab", "engineering-workspace", "nextjs-lab", "fullstack-lab", "fullstack-nest-lab", "fullstack-python-lab", "saas-orders-lab"):
        package_example(example_name)
