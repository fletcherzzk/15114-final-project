const { test } = require('node:test');
const assert = require('node:assert/strict');
const vm = require('node:vm');
const { spawnSync } = require('node:child_process');
const { GraphState } = require('../graph-state.js');

function verify(state) {
  const { n, adjacency, colors, orthogonal, subsets } = state;
  assert.equal(adjacency.length, n);
  assert.equal(colors.length, n);
  for (let i = 0; i < n; i++) {
    assert.equal(adjacency[i].length, n);
    assert.equal(orthogonal[i].length, n);
    assert.equal(adjacency[i][i], 0);
    assert.equal(orthogonal[i][i], 0);
    assert.ok(Number.isInteger(colors[i]) && colors[i] >= 0 && colors[i] <= 3);
    assert.equal(subsets.reduce((total, row) => total + row[i], 0), Number(colors[i] !== 0));
    for (let subset = 0; subset < 3; subset++) {
      assert.equal(subsets[subset][i], Number(colors[i] === subset + 1));
      assert.ok(Number.isInteger(subsets[subset][i]));
    }
    for (let j = 0; j < n; j++) {
      assert.ok(adjacency[i][j] === 0 || adjacency[i][j] === 1);
      assert.equal(adjacency[i][j], adjacency[j][i]);
      assert.equal(orthogonal[i][j], i === j ? 0 : i > j && adjacency[i][j] ? 1 : 2);
      if (i !== j) {
        // Check the definition independently, across every column, for every row pair.
        const mutuallyOrthogonal = orthogonal[i].some((value, k) =>
          (value === 0 && orthogonal[j][k] === 1) || (value === 1 && orthogonal[j][k] === 0));
        assert.equal(mutuallyOrthogonal, adjacency[i][j] === 1);
      }
    }
  }
  assert.equal(new Set(state.edges.map(edge => edge.join(','))).size, state.edges.length);
  assert.ok(state.edges.every(([i, j]) => i < j));
}

test('all sizes 1–32 satisfy matrix, orthogonality, and subset constraints after edits', () => {
  let seed = 114;
  const random = limit => { seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0; return seed % limit; };
  for (let n = 1; n <= 32; n++) {
    const state = new GraphState(n);
    verify(state);
    for (let step = 0; step < 60; step++) {
      const i = random(n);
      const j = random(n);
      if (i !== j) {
        if (step % 2) state.setEdge(i, j, random(2));
        else state.setOrthogonal(Math.max(i, j), Math.min(i, j), random(2) + 1);
      }
      state.setColor(i, random(4));
      state.setMembership(random(3) + 1, j, random(2));
      verify(state);
    }
  }
});

test('increasing preserves edges and colors; decreasing removes out-of-range data permanently', () => {
  const state = new GraphState(3);
  state.setEdge(0, 1, 1);
  state.setEdge(1, 2, 1);
  state.setColor(0, 3);
  state.setColor(2, 2);
  state.resize(32);
  assert.deepEqual(state.edges, [[0, 1], [1, 2]]);
  assert.deepEqual(state.colors.slice(0, 3), [3, 0, 2]);
  assert.ok(state.colors.slice(3).every(value => value === 0));
  assert.ok(state.adjacency.slice(3).every(row => row.every(value => value === 0)));
  state.setEdge(0, 31, 1);
  state.setColor(31, 1);
  state.resize(2);
  assert.deepEqual(state.edges, [[0, 1]]);
  assert.deepEqual(state.colors, [3, 0]);
  state.resize(32);
  assert.deepEqual(state.edges, [[0, 1]]);
  assert.equal(state.colors[2], 0);
  assert.equal(state.colors[31], 0);
  verify(state);
});

test('invalid sizes, values, self-loops, and locked orthogonal entries cannot mutate state', () => {
  const state = new GraphState(3);
  const before = JSON.stringify(state);
  for (const invalid of [0, 33, -1, 1.5, NaN, Infinity, '3', null]) assert.throws(() => state.resize(invalid), RangeError);
  assert.throws(() => state.setEdge(1, 1, 1), RangeError);
  assert.throws(() => state.setEdge(0, 1, 2), RangeError);
  assert.throws(() => state.setEdge(-1, 1, 1), RangeError);
  assert.throws(() => state.setEdge(0, 3, 1), RangeError);
  assert.throws(() => state.setOrthogonal(0, 1, 1), RangeError);
  assert.throws(() => state.setOrthogonal(1, 1, 2), RangeError);
  assert.throws(() => state.setOrthogonal(2, 1, 0), RangeError);
  assert.throws(() => state.setColor(0, 4), RangeError);
  assert.throws(() => state.setColor(0, 1.1), RangeError);
  assert.throws(() => state.setMembership(4, 0, 1), RangeError);
  assert.throws(() => state.setMembership(1, 0, 2), RangeError);
  assert.equal(JSON.stringify(state), before);
});

test('edges are idempotent and membership assignment is exclusive; conflicts remain allowed', () => {
  const state = new GraphState(2);
  state.setEdge(0, 1, 1);
  state.setEdge(1, 0, 1);
  assert.equal(state.edges.length, 1);
  state.setColor(0, 1);
  state.setColor(1, 1);
  assert.deepEqual(state.conflicts, [[0, 1]]);
  state.setMembership(3, 0, 1);
  assert.deepEqual(state.subsets, [[0, 1], [0, 0], [1, 0]]);
  state.setMembership(1, 0, 0); // Removing a different membership preserves the assigned color.
  assert.equal(state.colors[0], 3);
  state.setMembership(3, 0, 0);
  assert.equal(state.colors[0], 0);
  assert.equal(state.conflicts.length, 0);
  verify(state);
});

test('all six export combinations round-trip integer data and never mutate graph state', () => {
  for (const n of [1, 6, 32]) {
    const state = new GraphState(n);
    for (let i = 0; i < n; i++) {
      state.setColor(i, i % 4);
      if (i) state.setEdge(i - 1, i, 1);
    }
    const before = JSON.stringify(state);
    for (const representation of ['A', 'B']) {
      const expected = state.exportData(representation);
      assert.deepEqual(JSON.parse(state.exportText(representation, 'json')), expected);
      const python = state.exportText(representation, 'python');
      // Integer list literals are also valid JS; decode them independently of the exporter.
      const decodedPython = vm.runInNewContext(`${python}\nJSON.stringify({${Object.keys(expected).join(',')}})`);
      assert.deepEqual(JSON.parse(decodedPython), expected);
      const cpp = state.exportText(representation, 'cpp');
      assert.match(cpp, new RegExp(`^const int n = ${n};`));
      const declarations = [...cpp.matchAll(/int (\w+)\[(\d+)\](\[\d+\])? = ([\s\S]*?);/g)];
      assert.equal(declarations.length, Object.keys(expected).length - 1);
      for (const [, name, size, secondDimension, literal] of declarations) {
        assert.equal(Number(size), n);
        if (secondDimension) assert.equal(secondDimension, `[${n}]`);
        const decoded = JSON.parse(literal.replaceAll('{', '[').replaceAll('}', ']'));
        assert.deepEqual(decoded, expected[name]);
      }
      for (const format of ['json', 'cpp', 'python']) assert.ok(!state.exportText(representation, format).includes('*'));
    }
    assert.equal(JSON.stringify(state), before);
  }
});

test('Python exports execute directly when Python is available', t => {
  const executable = process.env.PYTHON || (process.platform === 'win32' ? 'py' : 'python3');
  const probe = spawnSync(executable, ['--version'], { encoding: 'utf8' });
  if (probe.error || probe.status !== 0) { t.skip('Python is unavailable'); return; }
  const state = new GraphState(32);
  state.setEdge(0, 31, 1);
  state.setMembership(2, 31, 1);
  for (const representation of ['A', 'B']) {
    const expected = state.exportData(representation);
    const source = state.exportText(representation, 'python') + `\nimport json\nprint(json.dumps({${Object.keys(expected).map(key => `'${key}': ${key}`).join(',')}}))`;
    const execution = spawnSync(executable, ['-c', source], { encoding: 'utf8' });
    assert.equal(execution.status, 0, execution.stderr);
    assert.deepEqual(JSON.parse(execution.stdout), expected);
  }
});
