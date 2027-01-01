"""Install the pinned user tools, configure agents, and index this checkout."""
import argparse
import importlib.util
import os
from pathlib import Path
import shutil
import subprocess
import sys

GRAPHIFY_VERSION = "0.9.139"
UV_VERSION = "0.14.0"
TOMLKIT_VERSION = "0.13.3"


def run(*args, capture=False, **kwargs):
    return subprocess.run(
        [str(arg) for arg in args], check=True, text=True, encoding="utf-8",
        stdout=subprocess.PIPE if capture else None, **kwargs,
    )


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--no-index", action="store_true", help="Configure tools without scanning source code")
    parser.add_argument("--replace-graphify", action="store_true", help="Replace an unrelated existing Graphify MCP entry (backed up first)")
    args = parser.parse_args()
    if sys.version_info < (3, 11):
        parser.error("Python 3.11+ is required")
    git, node = shutil.which("git"), shutil.which("node")
    if not git or not node:
        parser.error("Install Git and Node.js and add them to PATH first")
    root = Path(__file__).resolve().parent.parent
    checkout = Path(run(git, "rev-parse", "--show-toplevel", cwd=root, capture=True).stdout.strip()).resolve()
    if checkout != root or not (root / ".graphifyignore").is_file():
        parser.error("Run this script from an EasyHealth checkout with reviewed .graphifyignore rules")
    run(git, "check-ignore", "-q", "graphify-out/graph.json", cwd=root)

    uv = shutil.which("uv")
    uv_command = [uv] if uv else [sys.executable, "-m", "uv"]
    if not uv and importlib.util.find_spec("uv") is None:
        run(sys.executable, "-m", "pip", "install", "--user", f"uv=={UV_VERSION}")
    run(*uv_command, "tool", "install", "--python", "3.13", "--with",
        f"tomlkit=={TOMLKIT_VERSION}", f"graphifyy[mcp]=={GRAPHIFY_VERSION}")
    tools = Path(run(*uv_command, "tool", "dir", capture=True).stdout.strip())
    bins = Path(run(*uv_command, "tool", "dir", "--bin", capture=True).stdout.strip())
    python = tools / "graphifyy" / ("Scripts/python.exe" if os.name == "nt" else "bin/python")
    suffix = ".exe" if os.name == "nt" else ""
    command = [python, root / "scripts/graphify_setup.py", "--git", git, "--node", node,
               "--server", bins / f"graphify-mcp{suffix}", "--cli", bins / f"graphify{suffix}"]
    if args.no_index:
        command.append("--no-index")
    if args.replace_graphify:
        command.append("--replace-graphify")
    run(*command)
    print("Setup complete. Start a new OMP/Codex session. Graph updates remain manual.")
    print(f"CLI directory: {bins} (add to PATH for graphify commands in new terminals)")


if __name__ == "__main__":
    try:
        main()
    except (subprocess.CalledProcessError, OSError) as error:
        print(f"Graphify setup failed: {error}", file=sys.stderr)
        sys.exit(1)
