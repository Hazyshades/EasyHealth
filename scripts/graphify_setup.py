"""Configure user MCP clients with the Graphify tool environment."""
import argparse
import json
import os
from pathlib import Path
import shutil
import subprocess
import sys
import tempfile
import time

import tomlkit


def atomic_write(path, content):
    path.parent.mkdir(parents=True, exist_ok=True)
    if path.exists() and path.read_bytes() == content:
        return
    if path.exists():
        shutil.copy2(path, path.with_name(f"{path.name}.graphify-backup-{time.time_ns()}"))
    fd, temporary = tempfile.mkstemp(dir=path.parent, prefix=f".{path.name}.")
    try:
        with os.fdopen(fd, "wb") as stream:
            stream.write(content)
        os.replace(temporary, path)
    finally:
        Path(temporary).unlink(missing_ok=True)


def owned(entry, launcher, home):
    if not isinstance(entry, dict):
        return False
    args = entry.get("args")
    return (
        isinstance(args, list) and len(args) == 1 and isinstance(args[0], str)
        and Path(args[0]).resolve() in (launcher.resolve(), (home / ".local/bin/graphify-project.cjs").resolve())
        and Path(entry.get("command", "")).stem.lower() == "node"
    )


def configure(home, git, node, server, replace=False, codex_home=None):
    install = home / ".local/share/easyhealth-graphify"
    launcher = install / "graphify-project.cjs"
    registration = {"command": str(node), "args": [str(launcher)]}
    codex = (codex_home if codex_home is not None else home / ".codex") / "config.toml"
    omp = home / ".omp/agent/mcp.json"
    parsed_toml = tomlkit.parse(codex.read_text(encoding="utf-8")) if codex.exists() else tomlkit.document()
    parsed_json = json.loads(omp.read_text(encoding="utf-8")) if omp.exists() else {}
    if not isinstance(parsed_json, dict):
        raise ValueError(f"{omp}: expected a JSON object; no configs were changed")
    pending = []
    for path, document, key in [(codex, parsed_toml, "mcp_servers"), (omp, parsed_json, "mcpServers")]:
        servers = document.setdefault(key, {})
        if not isinstance(servers, dict):
            raise ValueError(f"{path}: {key} must be a table/object; no configs were changed")
        existing = servers.get("graphify")
        if existing is not None and not owned(existing, launcher, home) and not replace:
            raise ValueError(f"{path}: graphify already belongs to another configuration. Review it, then use --replace-graphify if intended; no configs were changed")
        if existing is not None and owned(existing, launcher, home):
            existing.update(registration)
        else:
            servers["graphify"] = registration
        content = tomlkit.dumps(document) if path == codex else json.dumps(document, indent=2, ensure_ascii=False) + "\n"
        pending.append((path, content.encode("utf-8")))
    runtime = json.dumps({"git": str(git), "server": str(server)}, indent=2).encode("utf-8") + b"\n"
    atomic_write(install / "runtime.json", runtime)
    atomic_write(launcher, Path(__file__).with_name("graphify-project.cjs").read_bytes())
    for path, content in pending:
        atomic_write(path, content)
        print(f"MCP configured: {path}")
    return launcher


def extract_graph(cli, root):
    subprocess.run(
        [str(cli), "extract", str(root), "--code-only", "--max-workers", "4"],
        cwd=root, check=True, env={**os.environ, "GRAPHIFY_OUT": "graphify-out"},
    )


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    for option in ("git", "node", "server", "cli"):
        parser.add_argument(f"--{option}", type=Path, required=True)
    parser.add_argument("--no-index", action="store_true")
    parser.add_argument("--replace-graphify", action="store_true")
    args = parser.parse_args()
    for executable in (args.git, args.node, args.server, args.cli):
        if not executable.is_file():
            parser.error(f"Executable not found: {executable}")
    home = Path.home()
    codex_home = Path(os.environ["CODEX_HOME"]).expanduser().resolve() if os.environ.get("CODEX_HOME") else None
    configure(home, args.git, args.node, args.server, args.replace_graphify, codex_home)
    if not args.no_index:
        root = Path(__file__).resolve().parent.parent
        extract_graph(args.cli, root)


if __name__ == "__main__":
    try:
        main()
    except (ValueError, OSError, subprocess.CalledProcessError) as error:
        print(f"Graphify configuration failed: {error}", file=sys.stderr)
        raise SystemExit(1)
