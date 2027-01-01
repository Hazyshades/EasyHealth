const fs = require('node:fs');
const path = require('node:path');
const { spawn, spawnSync } = require('node:child_process');
const { createInterface } = require('node:readline');

const runtime = JSON.parse(fs.readFileSync(path.join(__dirname, 'runtime.json'), 'utf8'));
function projectGraph() {
  const git = spawnSync(runtime.git, ['rev-parse', '--show-toplevel'], {
    encoding: 'utf8', windowsHide: true,
  });
  if (git.status !== 0) return;
  const root = fs.realpathSync.native(git.stdout.trimEnd());
  const relative = path.relative(root, process.cwd());
  if (relative === '..' || relative.startsWith(`..${path.sep}`) || path.isAbsolute(relative)) return;
  const dir = path.join(root, 'graphify-out');
  const graph = path.join(dir, 'graph.json');
  const marker = path.join(dir, '.graphify_root');
  for (const file of [graph, marker]) {
    if (!fs.statSync(file, { throwIfNoEntry: false })?.isFile()) return;
    if (path.relative(file, fs.realpathSync.native(file))) return;
  }
  if (path.relative(root, fs.readFileSync(marker, 'utf8').trim())) return;
  return { root, graph };
}

const project = projectGraph();
const send = message => process.stdout.write(JSON.stringify(message) + '\n');
const lines = stream => createInterface({ input: stream, crlfDelay: Infinity });
if (!project) {
  lines(process.stdin).on('line', line => {
    const { id, method, params } = JSON.parse(line);
    if (id === undefined) return;
    const reply = { jsonrpc: '2.0', id };
    if (method === 'initialize') reply.result = {
      protocolVersion: params.protocolVersion, capabilities: { tools: {} },
      serverInfo: { name: 'graphify-unindexed', version: '1.0.0' },
    };
    else if (method === 'tools/list') reply.result = { tools: [] };
    else if (method === 'ping') reply.result = {};
    else reply.error = { code: -32601, message: 'No local Graphify graph for this worktree' };
    send(reply);
  });
} else {
  const child = spawn(runtime.server, [project.graph], {
    cwd: project.root, windowsHide: true, stdio: ['pipe', 'pipe', 'inherit'],
    env: { ...process.env, PYTHONUTF8: '1', PYTHONSAFEPATH: '1', GRAPHIFY_OUT: 'graphify-out' },
  });
  const input = lines(process.stdin);
  input.on('line', line => {
    const msg = JSON.parse(line);
    if (msg.method === 'tools/call' && Object.hasOwn(msg.params.arguments ?? {}, 'project_path')) {
      send({ jsonrpc: '2.0', id: msg.id, error: { code: -32602, message: 'Graphify is bound to this worktree' } });
      return;
    }
    child.stdin.write(line + '\n');
  });
  input.on('close', () => child.stdin.end());
  lines(child.stdout).on('line', line => {
    const msg = JSON.parse(line);
    for (const tool of msg.result?.tools ?? []) delete tool.inputSchema.properties?.project_path;
    send(msg);
  });
  child.on('error', error => { console.error(error.message); process.exit(1); });
  child.stdin.on('error', error => { if (error.code !== 'EPIPE') throw error; });
  child.on('close', code => process.exit(code ?? 1));
  for (const signal of ['SIGINT', 'SIGTERM']) process.on(signal, () => { child.kill(); process.exit(0); });
}
