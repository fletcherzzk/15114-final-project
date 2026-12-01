const { test } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const { JSDOM } = require('jsdom');
const directory = path.resolve(__dirname, '..');

function inputForm(t) {
  const dom = new JSDOM(fs.readFileSync(path.join(directory, 'index.html'), 'utf8'), { runScripts: 'outside-only' });
  t.after(() => dom.window.close());
  dom.window.eval(fs.readFileSync(path.join(directory, 'solver-input.js'), 'utf8'));
  const $ = id => dom.window.document.getElementById(id);
  const parse = () => JSON.parse(JSON.stringify(dom.window.SolverInput.getInput()));
  return { dom, $, parse };
}

test('basic input accepts empty graphs, user edges, and partial coloring through size 32', t => {
  const { $, dom, parse } = inputForm(t);
  $('vertex-count').value = 3;
  $('graph-edges').value = '0 2\n\n 1, 2 ';
  $('initial-colors').value = '[0, 3, 1]';
  const input = parse();
  assert.deepEqual(input, { n: 3, adjacency: [[0,0,1],[0,0,1],[1,1,0]], colors: [0,3,1] });
  input.adjacency[0][2] = 0;
  input.colors[1] = 0;
  assert.equal(parse().adjacency[0][2], 1);
  assert.equal(parse().colors[1], 3);
  $('initial-colors').value = '0, 3 1';
  assert.deepEqual(parse().colors, [0,3,1]);
  $('vertex-count').value = 32;
  $('graph-edges').value = '0 31';
  $('initial-colors').value = '';
  assert.equal(parse().adjacency[31][0], 1);
  assert.equal(parse().colors.length, 32);
  assert.ok(parse().colors.every(color => color === 0));
  dom.window.SolverInput.loadInput({ n: 1, adjacency: [[0]], colors: [2] });
  assert.equal($('graph-edges').value, '');
  assert.deepEqual(parse(), { n: 1, adjacency: [[0]], colors: [2] });
});

test('invalid drafts fail explicitly without changing input or executing arbitrary text', t => {
  const { $, parse } = inputForm(t);
  $('vertex-count').value = 2;
  $('initial-colors').value = '';
  for (const [edges, message] of [
    ['0 2', /between 0 and 1/], ['0 0', /self-loops/],
    ['0 1\n1 0', /already listed/], ['0', /two vertex indices/],
    ['0 1 2', /two vertex indices/], ['-1 0', /two vertex indices/]
  ]) {
    $('graph-edges').value = edges;
    assert.throws(parse, message);
    assert.equal($('graph-edges').value, edges);
  }
  $('graph-edges').value = '';
  for (const colors of ['[0]', '[0,4]', '[0,1.5]', '[0,"1"]', '[0,null]', '[0,', 'alert(1)', '0,1,2']) {
    $('initial-colors').value = colors;
    assert.throws(parse, /color|integer/i);
    assert.equal($('initial-colors').value, colors);
  }
  $('initial-colors').value = '';
  for (const n of ['', '0', '33', '1.5']) {
    $('vertex-count').value = n;
    assert.throws(parse, /vertex count/);
  }
});

test('the standalone app owns its assets and test dependencies without a graph-visualizer import', () => {
  const dom = new JSDOM(fs.readFileSync(path.join(directory, 'index.html'), 'utf8'));
  const assets = [...dom.window.document.querySelectorAll('script[src], link[href]')];
  for (const asset of assets) {
    const file = asset.getAttribute('src') || asset.getAttribute('href');
    assert.equal(path.dirname(file), '.');
    assert.ok(fs.statSync(path.join(directory, file)).isFile());
  }
  assert.ok(require.resolve('jsdom').startsWith(path.join(directory, 'node_modules') + path.sep));
  assert.equal(dom.window.document.querySelector('#graph, #adjacency-table, #orthogonal-table, #subset-table, #color-palette'), null);
  for (const file of ['solver-input.js', 'tree-controller.js', 'tree-view.js', 'local-computation.js', 'local/build-local.cjs']) {
    assert.doesNotMatch(fs.readFileSync(path.join(directory, file), 'utf8'), /GraphWorkspace|GraphLab|graph representation visualization|graph-state\.js/);
  }
  dom.window.close();
});
