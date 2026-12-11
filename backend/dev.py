"""Start the backend with one command: `python dev.py` (from backend/), like `npm run dev`.

Each step is skipped when it's already done, so it's also the everyday start command:
  1. Postgres: `docker compose up -d --wait` in the repo root.
  2. .venv: created and `pip install -e ".[dev]"` run when missing or when pyproject.toml changed.
  3. Data: `python -m app.importer --demo --if-empty` (imports only into an empty database).
  4. API: uvicorn with --reload on http://localhost:8000.

  python dev.py --reset   re-import the CSVs and the demo case (wipes flags and sessions)
  python dev.py --clean   re-import without the demo flag

Standard library only: it runs before the virtualenv exists.
"""

import argparse
import contextlib
import shutil
import subprocess
import sys
import venv
from pathlib import Path

BACKEND = Path(__file__).resolve().parent
ROOT = BACKEND.parent
VENV = BACKEND / ".venv"
PYTHON = VENV / ("Scripts/python.exe" if sys.platform == "win32" else "bin/python")
STAMP = VENV / ".installed-from"
PYPROJECT = BACKEND / "pyproject.toml"


def step(text: str) -> None:
    print(f"\n==> {text}", flush=True)


def run(*cmd: str | Path, cwd: Path = BACKEND) -> None:
    if subprocess.run([str(c) for c in cmd], cwd=cwd).returncode != 0:
        sys.exit(f"\nFailed: {' '.join(str(c) for c in cmd)}")


def start_postgres() -> None:
    step("Postgres (docker compose up -d --wait)")
    if not shutil.which("docker"):
        sys.exit("Docker isn't installed or not on PATH. Install Docker Desktop, then run this again.")
    if subprocess.run(["docker", "info"], capture_output=True).returncode != 0:
        sys.exit("Docker isn't running. Start Docker Desktop, wait until it says it's running, then run this again.")
    run("docker", "compose", "up", "-d", "--wait", cwd=ROOT)


def ensure_venv() -> None:
    wanted = str(PYPROJECT.stat().st_mtime_ns)
    if PYTHON.exists() and STAMP.exists() and STAMP.read_text() == wanted:
        step("Virtualenv: up to date")
        return
    if not PYTHON.exists():
        step(f"Virtualenv: creating backend/.venv with Python {sys.version.split()[0]}")
        venv.create(VENV, with_pip=True)
    step('Virtualenv: pip install -e ".[dev]"')
    run(PYTHON, "-m", "pip", "install", "--quiet", "--disable-pip-version-check", "-e", ".[dev]")
    STAMP.write_text(wanted)


def main() -> None:
    if sys.version_info < (3, 11):  # noqa: UP036  (runs on any Python to say which one is needed)
        sys.exit(f"Python 3.11 or newer is needed; this is {sys.version.split()[0]}.")
    parser = argparse.ArgumentParser(prog="python dev.py", description=__doc__.splitlines()[0])
    group = parser.add_mutually_exclusive_group()
    group.add_argument("--reset", action="store_true", help="re-import the CSVs and the demo case")
    group.add_argument("--clean", action="store_true", help="re-import the CSVs without the demo case")
    parser.add_argument("--port", default="8000")
    args = parser.parse_args()

    start_postgres()
    ensure_venv()

    if args.reset or args.clean:
        step("Data: re-importing" + ("" if args.clean else " with the demo case"))
        run(PYTHON, "-m", "app.importer", *([] if args.clean else ["--demo"]))
    else:
        step("Data: importing the CSVs and the demo case if the database is empty")
        run(PYTHON, "-m", "app.importer", "--demo", "--if-empty")

    step(f"API on http://localhost:{args.port} (docs at /docs). Ctrl+C stops it; Postgres keeps running.")
    with contextlib.suppress(KeyboardInterrupt):
        subprocess.run([str(PYTHON), "-m", "uvicorn", "app.main:app", "--reload", "--port", args.port], cwd=BACKEND)


if __name__ == "__main__":
    main()
