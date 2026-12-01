// Explicit opt-in: npm run test:backend. Requires Python/Flask and native build.
const test = require('node:test');
const assert = require('node:assert/strict');
const path = require('node:path');
const { spawn } = require('node:child_process');
const { once } = require('node:events');
const { workspace } = require('./backend-workspace.cjs');
const { runLocal } = require('./local-runtime.cjs');
const { build } = require('../build-pages.cjs');
const fs = require('node:fs');

test('live frontend → HTTP → Flask → native C++ matches shipped Local Mode for fixtures and custom inputs', async t => {
  const script = path.resolve(__dirname, '../../backend/tests/serve_for_tests.py');
  const server = spawn(process.env.BACKEND_PYTHON || 'python', [script], { stdio: ['ignore', 'pipe', 'pipe'] });
  let errors = '';
  server.stderr.on('data', chunk => { errors += chunk; });
  t.after(async () => {
    if (server.exitCode === null && server.signalCode === null) {
      const exited = once(server, 'exit');
      server.kill();
      await exited;
    }
  });
  const baseUrl = await new Promise((resolve, reject) => {
    const timer = setTimeout(() => reject(new Error('Backend did not start: ' + errors)), 10000);
    let output = '';
    server.stdout.on('data', chunk => {
      output += chunk;
      if (output.includes('\n')) { clearTimeout(timer); resolve(output.trim()); }
    });
    server.once('error', error => { clearTimeout(timer); reject(error); });
    server.once('exit', code => { clearTimeout(timer); reject(new Error(`Backend exited ${code}: ${errors}`)); });
  });
  const origin = 'http://127.0.0.1:5174';
  const preflight = await fetch(baseUrl + '/api/solve', { method: 'OPTIONS', headers: {
    Origin: origin, 'Access-Control-Request-Method': 'POST', 'Access-Control-Request-Headers': 'content-type'
  } });
  assert.equal(preflight.status, 204);
  assert.equal(preflight.headers.get('Access-Control-Allow-Origin'), origin);
  let calls = 0;
  const w = workspace(t, (url, options) => {
    calls++;
    return fetch(url, { ...options, headers: { ...options.headers, Origin: origin } });
  });
  const { $, window, done, mode } = w;
  $('backend-url').value = baseUrl;
  const inputs = [0, 1].map(index => window.LocalComputation.getExample(index));
  inputs.push(
    { n: 1, adjacency: [[0]], colors: [0] },
    { n: 2, adjacency: [[0, 1], [1, 0]], colors: [3, 2] },
    { n: 4, adjacency: [[0, 1, 1, 1], [1, 0, 0, 0], [1, 0, 0, 0], [1, 0, 0, 0]], colors: [0, 1, 2, 3] },
    { n: 32, adjacency: Array.from({ length: 32 }, (_, i) => Array.from({ length: 32 }, (_, j) => Number(Math.abs(i - j) === 1))), colors: [...Array(31).fill(0), 2] }
  );
  for (const input of inputs) {
    // Compare every coloring, node, edge, ordering, and solution path.
    const local = await runLocal(input);
    const backend = await window.BackendComputation.solve(input, { baseUrl });
    assert.deepEqual(JSON.parse(JSON.stringify(backend)), local);
    window.SolverInput.loadInput(input);
    mode('local');
    $('run-local-solver').click();
    await done();
    const localTree = $('search-tree').innerHTML;
    mode('backend');
    $('run-local-solver').click();
    await done();
    assert.match($('tree-source').textContent, /Backend Mode/);
    assert.equal($('search-tree').innerHTML, localTree);
    assert.equal(window.document.querySelectorAll('.tree-node').length, local.nodes.length);
  }
  assert.equal(calls, inputs.length * 2);
  const previous = $('search-tree').innerHTML;
  window.SolverInput.loadInput({ n: 2, adjacency: [[0, 1], [1, 0]], colors: [1, 1] });
  $('run-local-solver').click();
  await done();
  assert.match($('solver-status').textContent, /conflicting edge/);
  assert.equal($('search-tree').innerHTML, previous);
  const dist = build(baseUrl);
  const deployed = workspace(t, (url, options) => fetch(url, options), dist);
  assert.equal(deployed.window.LocalComputation, undefined);
  for (const index of [0, 1]) {
    deployed.$('solver-example').value = String(index);
    deployed.$('run-solver-example').click();
    await deployed.done();
    assert.match(deployed.$('tree-source').textContent, /Backend Mode/);
    assert.match(deployed.$('tree-result').textContent, index === 0 ? /10 explored states/ : /5 explored states/);
  }
  assert.equal(fs.lstatSync(dist).isSymbolicLink(), false);
  fs.rmSync(dist, { recursive: true });
  server.kill();
  await once(server, 'exit');
  window.SolverInput.loadInput(inputs[0]);
  mode('local');
  $('run-local-solver').click();
  await done();
  assert.match($('tree-source').textContent, /Local Mode/);
});
