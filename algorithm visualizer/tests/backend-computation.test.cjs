const test = require('node:test');
const assert = require('node:assert/strict');
const { workspace } = require('./backend-workspace.cjs');
const { runLocal } = require('./local-runtime.cjs');

test('mode selection uses one renderer and preserves local independence, inspection, and snapshots', async t => {
  let requests = 0;
  const w = workspace(t, async (url, options) => {
    requests++;
    assert.equal(String(url), 'http://127.0.0.1:5000/api/solve');
    assert.equal(options.method, 'POST');
    assert.equal(options.headers['Content-Type'], 'application/json');
    return { ok: true, json: async () => runLocal(JSON.parse(options.body)) };
  });
  const { $, window, done, mode } = w;
  $('backend-url').value = 'http://127.0.0.1:5000';
  assert.equal($('execution-mode').value, 'local');
  assert.equal($('backend-url-field').hidden, true);
  $('run-local-solver').click();
  await done();
  assert.equal(requests, 0);
  assert.equal(w.localCalls(), 1);
  const localTree = $('search-tree').innerHTML;
  mode('backend');
  assert.equal($('backend-url-field').hidden, false);
  $('run-local-solver').click();
  assert.equal($('execution-mode').disabled, true);
  assert.equal($('backend-url').disabled, true);
  await done();
  assert.equal(requests, 1);
  assert.equal(w.localCalls(), 1);
  assert.equal($('search-tree').innerHTML, localTree);
  assert.match($('tree-source').textContent, /Backend Mode/);
  window.document.querySelector('[data-tree-node="5"]').dispatchEvent(new window.MouseEvent('click', { bubbles: true }));
  assert.equal($('tree-inspector').querySelector('code').textContent, '[1, 1, 3, 2, 0]');
  $('vertex-count').value = '4';
  $('vertex-count').dispatchEvent(new window.Event('input', { bubbles: true }));
  assert.equal($('tree-stale').hidden, false);
  // Returning to Local Mode must not use fetch, even with an invalid backend URL.
  mode('local');
  $('backend-url').value = 'invalid';
  $('solver-example').value = '1';
  $('run-solver-example').click();
  await done();
  assert.equal(requests, 1);
  assert.equal(w.localCalls(), 2);
  assert.match($('tree-result').textContent, /5 explored states/);
});

test('backend validation, HTTP errors, unreachable servers, and cancellation retain the completed tree', async t => {
  const w = workspace(t, async () => { throw new Error('offline'); });
  const { $, window, done, mode } = w;
  $('run-local-solver').click();
  await done();
  const previous = $('search-tree').innerHTML;
  mode('backend');
  $('run-local-solver').click();
  await done();
  assert.match($('solver-status').textContent, /Could not reach/);
  const input = window.LocalComputation.getExample(0);
  const solve = baseUrl => window.BackendComputation.solve(input, { baseUrl });
  for (const url of ['', 'file:///solver', 'https://user:pass@example.com', 'http://example.com/?x=1']) {
    await assert.rejects(solve(url), /base URL/);
  }
  for (const status of [400, 413, 422, 502, 503, 504]) {
    window.fetch = async () => ({ ok: false, status, json: async () => ({ error: `Failure ${status}` }) });
    $('run-local-solver').click();
    await done();
    assert.equal($('solver-status').textContent, `Failure ${status}`);
    assert.equal($('search-tree').innerHTML, previous);
  }
  window.fetch = async () => ({ ok: true, status: 200, json: async () => { throw new Error(); } });
  await assert.rejects(solve('http://localhost:5000'), /invalid JSON/);
  window.fetch = async () => ({ ok: true, status: 200, json: async () => {
    throw new window.DOMException('Cancelled while reading the response', 'AbortError');
  } });
  await assert.rejects(solve('http://localhost:5000'), { name: 'AbortError' });
  window.fetch = async () => ({ ok: true, json: async () => ({}) });
  await assert.rejects(solve('http://localhost:5000'), /incompatible/);
  let signal;
  window.fetch = async (url, options) => new Promise((resolve, reject) => {
    signal = options.signal;
    signal.addEventListener('abort', () => reject(new window.DOMException('Cancelled', 'AbortError')));
  });
  $('run-local-solver').click();
  $('cancel-local-solver').click();
  await done();
  assert.equal(signal.aborted, true);
  assert.match($('solver-status').textContent, /cancelled/);
  assert.equal($('search-tree').innerHTML, previous);
  assert.equal($('execution-mode').disabled, false);
});
