"""Run with the Graphify tool's Python interpreter (tomlkit and MCP installed)."""
import importlib.util
import json
import os
from pathlib import Path
import queue
import shutil
import subprocess
import sys
import tempfile
import threading
import unittest

import tomlkit
from graphify_setup import configure, extract_graph

NODE = shutil.which("node")
GIT = shutil.which("git")
SERVER = Path(sys.executable).parent / ("graphify-mcp.exe" if sys.platform == "win32" else "graphify-mcp")


def git(root, *args):
    return subprocess.run([GIT, "-C", str(root), *args], check=True, capture_output=True, text=True, encoding="utf-8")


def graph(root, count=1, marker=None):
    out = root / "graphify-out"
    out.mkdir(exist_ok=True)
    (out / ".graphify_root").write_text(str(marker or root), encoding="utf-8")
    (out / "graph.json").write_text(json.dumps({
        "directed": False, "multigraph": False, "graph": {},
        "nodes": [{"id": f"node{i}", "label": f"sample{i}", "community": 0,
                   "type": "function", "source_file": "sample.py"} for i in range(count)],
        "links": [],
    }), encoding="utf-8")


class Client:
    def __init__(self, launcher, cwd):
        self.process = subprocess.Popen([NODE, str(launcher)], cwd=cwd,
            stdin=subprocess.PIPE, stdout=subprocess.PIPE, stderr=subprocess.PIPE,
            text=True, encoding="utf-8")
        self.messages = queue.Queue()
        self.id = 0
        def read():
            for line in self.process.stdout:
                self.messages.put(json.loads(line))
        self.reader = threading.Thread(target=read, daemon=True)
        self.reader.start()
        self.call("initialize", {"protocolVersion": "2025-03-26", "capabilities": {},
            "clientInfo": {"name": "graphify-regression", "version": "1"}})
        self.process.stdin.write(json.dumps({"jsonrpc": "2.0", "method": "notifications/initialized"}) + "\n")
        self.process.stdin.flush()

    def call(self, method, params=None):
        self.id += 1
        self.process.stdin.write(json.dumps({"jsonrpc": "2.0", "id": self.id, "method": method, "params": params or {}}) + "\n")
        self.process.stdin.flush()
        while True:
            reply = self.messages.get(timeout=12)
            if reply.get("id") == self.id:
                return reply

    def close(self):
        self.process.stdin.close()
        try:
            self.process.wait(timeout=5)
        except subprocess.TimeoutExpired:
            self.process.kill()
            self.process.wait()
        self.reader.join(timeout=2)
        self.process.stdout.close()
        self.process.stderr.close()


class SetupTests(unittest.TestCase):
    def setUp(self):
        self.temp = tempfile.TemporaryDirectory(prefix="graphify setup ")
        self.addCleanup(self.temp.cleanup)
        self.home = Path(self.temp.name) / "user space"
        self.home.mkdir()
        self.codex = self.home / ".codex/config.toml"
        self.omp = self.home / ".omp/agent/mcp.json"

    def setup(self, **kwargs):
        return configure(self.home, Path(GIT), Path(NODE), SERVER, **kwargs)

    def seed(self, codex, omp):
        self.codex.parent.mkdir(parents=True)
        self.codex.write_text(codex, encoding="utf-8")
        self.omp.parent.mkdir(parents=True)
        self.omp.write_text(json.dumps(omp), encoding="utf-8")

    def test_existing_settings_and_repeat_install(self):
        self.seed('# keep comment\nmodel = "existing"\n[mcp_servers.other]\ncommand = "existing-server"\n',
                  {"custom": True, "mcpServers": {"other": {"url": "https://example.invalid"}}})
        self.setup()
        first = {p: p.read_bytes() for p in (self.codex, self.omp)}
        self.setup()
        for path, content in first.items():
            self.assertEqual(path.read_bytes(), content)
            self.assertEqual(len(list(path.parent.glob(path.name + ".graphify-backup-*"))), 1)
        parsed = tomlkit.parse(self.codex.read_text(encoding="utf-8"))
        self.assertEqual(parsed["model"], "existing")
        self.assertIn("# keep comment", self.codex.read_text(encoding="utf-8"))
        self.assertEqual(parsed["mcp_servers"]["other"]["command"], "existing-server")
        self.assertTrue(json.loads(self.omp.read_text())["custom"])
        self.assertEqual(parsed["mcp_servers"]["graphify"]["command"], NODE)

    def test_owned_client_options_survive_refresh(self):
        launcher = self.setup()
        doc = tomlkit.parse(self.codex.read_text(encoding="utf-8"))
        options = {"enabled": False, "enabled_tools": ["graph_stats"], "startup_timeout_sec": 120}
        doc["mcp_servers"]["graphify"].update(options)
        self.codex.write_text(tomlkit.dumps(doc), encoding="utf-8")
        omp = json.loads(self.omp.read_text(encoding="utf-8"))
        omp["mcpServers"]["graphify"]["enabled"] = False
        self.omp.write_text(json.dumps(omp), encoding="utf-8")
        self.setup()
        after = tomlkit.parse(self.codex.read_text(encoding="utf-8"))["mcp_servers"]["graphify"]
        for key, value in options.items():
            self.assertEqual(after[key], value)
        self.assertEqual(after["args"], [str(launcher)])
        self.assertFalse(json.loads(self.omp.read_text(encoding="utf-8"))["mcpServers"]["graphify"]["enabled"])

    def test_unicode_checkout_path(self):
        root = Path(self.temp.name) / "Проект с пробелами"
        root.mkdir()
        git(root, "init", "-q")
        spec = importlib.util.spec_from_file_location("graphify_bootstrap", Path(__file__).with_name("setup-graphify.py"))
        bootstrap = importlib.util.module_from_spec(spec)
        spec.loader.exec_module(bootstrap)
        actual = bootstrap.run(GIT, "rev-parse", "--show-toplevel", cwd=root, capture=True).stdout.strip()
        self.assertEqual(Path(actual).resolve(), root.resolve())

    def test_output_override_cannot_redirect_index(self):
        root = Path(self.temp.name) / "source repo"
        root.mkdir()
        git(root, "init", "-q")
        (root / "sample.py").write_text("def calculate_score(value):\n    return value * 2\n", encoding="utf-8")
        foreign = Path(self.temp.name) / "foreign graph"
        foreign.mkdir()
        sentinel = foreign / "graph.json"
        sentinel.write_text("unchanged", encoding="utf-8")
        previous = os.environ.get("GRAPHIFY_OUT")
        os.environ["GRAPHIFY_OUT"] = str(foreign)
        try:
            extract_graph(SERVER.with_name("graphify.exe" if sys.platform == "win32" else "graphify"), root)
        finally:
            if previous is None:
                os.environ.pop("GRAPHIFY_OUT", None)
            else:
                os.environ["GRAPHIFY_OUT"] = previous
        self.assertEqual(sentinel.read_text(encoding="utf-8"), "unchanged")
        extracted = json.loads((root / "graphify-out/graph.json").read_text(encoding="utf-8"))
        self.assertTrue(any("calculate_score" in n["label"] for n in extracted["nodes"]))

    def test_conflict_leaves_both_configs_unchanged(self):
        self.seed('model="keep"\n', {"mcpServers": {"graphify": {"url": "https://example.invalid"}}})
        before = [p.read_bytes() for p in (self.codex, self.omp)]
        with self.assertRaisesRegex(ValueError, "another configuration"):
            self.setup()
        self.assertEqual(before, [p.read_bytes() for p in (self.codex, self.omp)])
        self.assertFalse((self.home / ".local").exists())
        self.setup(replace=True)
        self.assertIn("command", json.loads(self.omp.read_text())["mcpServers"]["graphify"])

    def test_invalid_config_is_not_overwritten(self):
        self.seed('model="keep"\n', {"mcpServers": []})
        before = [p.read_bytes() for p in (self.codex, self.omp)]
        with self.assertRaises(ValueError):
            self.setup()
        self.assertEqual(before, [p.read_bytes() for p in (self.codex, self.omp)])

    def test_legacy_registration_migrates(self):
        legacy = self.home / ".local/bin/graphify-project.cjs"
        self.seed('', {"mcpServers": {"graphify": {"command": NODE, "args": [str(legacy)]}}})
        launcher = self.setup()
        self.assertEqual(json.loads(self.omp.read_text())["mcpServers"]["graphify"]["args"], [str(launcher)])

    def test_codex_home_override(self):
        alternate = self.home / "codex profile"
        self.setup(codex_home=alternate)
        self.assertTrue((alternate / "config.toml").is_file())
        self.assertFalse(self.codex.exists())

    def client(self, launcher, root):
        c = Client(launcher, root)
        self.addCleanup(c.close)
        return c

    def test_worktree_selection_and_isolation(self):
        launcher = self.setup()
        root = Path(self.temp.name) / "repo space"
        root.mkdir()
        git(root, "init", "-q")
        git(root, "-c", "user.name=Test", "-c", "user.email=test@example.invalid", "commit", "-q", "--allow-empty", "-m", "test")
        other = Path(self.temp.name) / "linked worktree"
        git(root, "worktree", "add", "--detach", str(other))
        self.addCleanup(lambda: git(root, "worktree", "remove", "--force", str(other)))
        graph(root, 1)
        graph(other, 2)
        sub = root / "nested"
        sub.mkdir()
        a, b = self.client(launcher, sub), self.client(launcher, other)
        for client, count in [(a, 1), (b, 2)]:
            tools = client.call("tools/list")["result"]["tools"]
            self.assertTrue(tools)
            self.assertTrue(all("project_path" not in t["inputSchema"].get("properties", {}) for t in tools))
            reply = client.call("tools/call", {"name": "graph_stats", "arguments": {}})
            self.assertIn(f"Nodes: {count}", reply["result"]["content"][0]["text"])
        rejected = a.call("tools/call", {"name": "graph_stats", "arguments": {"project_path": str(other)}})
        self.assertEqual(rejected["error"]["code"], -32602)

    def test_missing_and_foreign_graphs_never_index(self):
        launcher = self.setup()
        root = Path(self.temp.name) / "empty repo"
        root.mkdir()
        git(root, "init", "-q")
        self.assertEqual(self.client(launcher, root).call("tools/list")["result"]["tools"], [])
        self.assertFalse((root / "graphify-out").exists())
        graph(root, marker=self.home)
        self.assertEqual(self.client(launcher, root).call("tools/list")["result"]["tools"], [])
        self.assertEqual(self.client(launcher, self.home).call("tools/list")["result"]["tools"], [])


if __name__ == "__main__":
    if not NODE or not GIT or not SERVER.is_file():
        raise SystemExit("Run setup-graphify.py --no-index first; Node.js, Git and the Graphify tool environment are required")
    unittest.main()
