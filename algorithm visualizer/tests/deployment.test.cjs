const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const { build } = require('../build-pages.cjs');
const { workspace } = require('./backend-workspace.cjs');
const { runLocal } = require('./local-runtime.cjs');
const root = path.resolve(__dirname, '..');

test('generated backend-only site excludes local execution and deleting it preserves both original modes', async t => {
  const files = ['index.html', 'tree-controller.js', 'tree-view.js', 'local-computation.js', 'local-solver-bundle.js'];
  const before = files.map(name => fs.readFileSync(path.join(root, name)));
  assert.throws(() => build('file:///solver'));
  const dist = build('https://backend.example/api-prefix');
  assert.deepEqual(fs.readdirSync(dist).sort(), ['.nojekyll', 'index.html', 'deployment-config.js',
    'backend-computation.js', 'solver-input.js', 'styles.css', 'tree-controller.js', 'tree-view.js'].sort());
  for (const name of ['tree-controller.js', 'tree-view.js']) {
    assert.deepEqual(fs.readFileSync(path.join(dist, name)), fs.readFileSync(path.join(root, name)));
  }
  const w = workspace(t, async (url, options) => {
    assert.equal(String(url), 'https://backend.example/api-prefix/api/solve');
    return { ok: true, json: async () => runLocal(JSON.parse(options.body)) };
  }, dist);
  assert.equal(w.window.LocalComputation, undefined);
  assert.equal(w.$('execution-mode').hidden, true);
  assert.equal(w.$('execution-mode').querySelector('[value="local"]'), null);
  for (const index of [0, 1]) {
    w.$('solver-example').value = String(index);
    w.$('run-solver-example').click();
    await w.done();
    assert.match(w.$('tree-source').textContent, /Backend Mode/);
    assert.match(w.$('tree-result').textContent, index === 0 ? /10 explored states/ : /5 explored states/);
  }
  w.$('execution-mode').value = 'local';
  w.$('run-local-solver').click();
  await w.done();
  assert.match(w.$('tree-source').textContent, /Backend Mode/);
  assert.equal(fs.lstatSync(dist).isSymbolicLink(), false);
  fs.rmSync(dist, { recursive: true });
  files.forEach((name, i) => assert.deepEqual(fs.readFileSync(path.join(root, name)), before[i]));
  let calls = 0;
  const original = workspace(t, async (url, options) => {
    calls++;
    return { ok: true, json: async () => runLocal(JSON.parse(options.body)) };
  });
  original.$('run-local-solver').click();
  await original.done();
  assert.equal(calls, 0);
  assert.equal(original.localCalls(), 1);
  original.mode('backend');
  original.$('run-local-solver').click();
  await original.done();
  assert.equal(calls, 1);
  assert.match(original.$('tree-source').textContent, /Backend Mode/);
  assert.equal(fs.existsSync(dist), false);
});
