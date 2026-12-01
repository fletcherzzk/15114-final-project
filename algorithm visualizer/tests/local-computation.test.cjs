const { test } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const { createHash } = require('node:crypto');
const { runLocal } = require('./local-runtime.cjs');
const providers = { window: {} };
vm.runInNewContext(fs.readFileSync(path.join(__dirname, '../local-computation.js'), 'utf8'), providers);
const example = index => providers.window.LocalComputation.getExample(index);

test('the shipped bundle records hashes of the current unmodified computational sources', () => {
  const context = { window: {} };
  vm.runInNewContext(fs.readFileSync(path.join(__dirname, '../local-solver-bundle.js'), 'utf8'), context);
  for (const [file, hash] of Object.entries(context.window.LocalSolverSourceHashes)) {
    const actual = createHash('sha256').update(fs.readFileSync(path.resolve(__dirname, '../..', file), 'utf8').replaceAll('\r\n', '\n')).digest('hex');
    assert.equal(actual, hash, 'Rebuild local bundle after changing ' + file);
  }
});

test('shipped C++ WASM executes both existing test fixtures with exact DFS history', async () => {
  const input = example(0);
  const before = JSON.stringify(input);
  const tree = await runLocal(input);
  assert.equal(JSON.stringify(input), before);
  assert.equal(tree.version, 1);
  assert.equal(tree.colorable, true);
  assert.equal(tree.traceCount, 9);
  assert.equal(tree.nodes.length, 10);
  assert.deepEqual(tree.solution, [1, 2, 2, 1, 3]);
  assert.deepEqual(tree.solutionPath, [0, 6, 7, 8, 9]);
  assert.deepEqual(tree.nodes[0].children, [1, 6]);
  assert.deepEqual(tree.nodes[1].children, [2, 4]);
  assert.deepEqual(tree.nodes.map(n => [n.parent, n.vertex, n.color]), [
    [0, -1, 0], [0, 1, 1], [1, 2, 2], [2, 3, 3], [1, 2, 3],
    [4, 3, 2], [0, 1, 2], [6, 2, 2], [7, 3, 1], [8, 4, 3]
  ]);
  assert.deepEqual(tree.nodes[5].coloring, [1, 1, 3, 2, 0]);
  const failure = await runLocal(example(1));
  assert.equal(failure.colorable, false);
  assert.equal(failure.traceCount, 4);
  assert.equal(failure.nodes.length, 5);
  assert.deepEqual(failure.nodes.map(n => [n.parent, n.vertex, n.color]), [
    [0, -1, 0], [0, 1, 2], [1, 2, 3], [0, 1, 3], [3, 2, 2]
  ]);
  assert.deepEqual(failure.solutionPath, []);
  assert.equal(failure.solution, null);
  // Fixture access returns independent data, safe for editor changes.
  input.colors[0] = 3;
  assert.equal(example(0).colors[0], 0);
});

test('local C++ handles arbitrary partial inputs, immediate outcomes, size 32, and validation', async () => {
  const complete = await runLocal({ n: 2, adjacency: [[0, 1], [1, 0]], colors: [3, 2] });
  assert.equal(complete.colorable, true);
  assert.equal(complete.traceCount, 0);
  assert.deepEqual(complete.nodes[0].coloring, [3, 2]);
  assert.deepEqual(complete.solutionPath, [0]);
  const single = await runLocal({ n: 1, adjacency: [[0]], colors: [0] });
  assert.deepEqual(single.nodes[0].coloring, [1]);
  assert.equal(single.traceCount, 0);
  const failure = await runLocal({ n: 4, adjacency: [[0, 1, 1, 1], [1, 0, 0, 0], [1, 0, 0, 0], [1, 0, 0, 0]], colors: [0, 1, 2, 3] });
  assert.equal(failure.colorable, false);
  assert.equal(failure.nodes.length, 1);
  assert.deepEqual(failure.solutionPath, []);
  const input = { n: 32, adjacency: Array.from({ length: 32 }, (_, i) => Array.from({ length: 32 }, (_, j) => Number(Math.abs(i - j) === 1))), colors: Array(32).fill(0) };
  input.colors[31] = 2;
  const maximum = await runLocal(input);
  assert.equal(maximum.traceCount, 31);
  assert.equal(maximum.nodes.length, 32);
  assert.deepEqual(maximum.nodes[0].coloring, input.colors);
  assert.deepEqual(maximum.solution, Array.from({ length: 32 }, (_, i) => i % 2 + 1));
  await assert.rejects(runLocal({ n: 2, adjacency: [[0, 1], [1, 0]], colors: [1, 1] }), /conflicting edge/);
  await assert.rejects(runLocal({ n: 2, adjacency: [[0, 1], [0, 0]], colors: [0, 0] }), /undirected/);
  await assert.rejects(runLocal({ n: 1, adjacency: [[0]], colors: [4] }), /Colors must/);
  await assert.rejects(runLocal({ n: 33, adjacency: [], colors: [] }), /vertex count/);
});
