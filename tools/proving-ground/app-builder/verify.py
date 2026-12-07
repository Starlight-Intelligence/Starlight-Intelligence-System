"""Check the kit's frozen prompt and recorded evidence using the standard library."""
import hashlib
import json
from pathlib import Path

ROOT = Path(__file__).resolve().parent
PROMPT_HASH = "84a646ebe379f5fecb81000ec1796bf142f7b3d18efbfcb9075b7e913b5ab5d0"


def digest(path):
    return hashlib.sha256(path.read_bytes()).hexdigest()


def verify():
    if digest(ROOT / "prompt.txt") != PROMPT_HASH:
        raise ValueError("Prompt differs from Field Notes v1")
    records = sorted((ROOT / "runs").glob("*/result.json"))
    if not records:
        raise ValueError("No published run records")
    for path in records:
        run = json.loads(path.read_text())
        if run["promptSha256"] != PROMPT_HASH or run["id"] != path.parent.name:
            raise ValueError(f"Invalid run identity: {path}")
        files = set()
        for asset in run["evidence"]:
            source = (path.parent / asset["path"]).resolve()
            if not source.is_relative_to(path.parent) or source in files:
                raise ValueError(f"Invalid evidence path: {source}")
            if source.stat().st_size != asset["bytes"] or digest(source) != asset["sha256"]:
                raise ValueError(f"Evidence changed: {source.name}")
            files.add(source)
        expected = {p.resolve() for p in path.parent.rglob("*") if p.is_file() and p != path}
        if files != expected:
            raise ValueError(f"Evidence inventory incomplete: {path}")
        checks = json.loads((path.parent / "browser/checks.json").read_text())
        passed = sum(c["status"] == "pass" for c in checks["checks"])
        if (passed, len(checks["checks"])) != (run["quality"]["testGroupsPassed"], run["quality"]["testGroupsRun"]):
            raise ValueError("Score differs from browser evidence")
        print(f"{run['id']}: {len(files)} evidence files verified, {passed}/{len(checks['checks'])} checks")


if __name__ == "__main__":
    verify()
