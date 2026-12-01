const { test } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const { JSDOM } = require('jsdom');
const { runLocal, source } = require('./local-runtime.cjs');
const directory = path.resolve(__dirname, '..');

function workspace(t) {
  const dom = new JSDOM(fs.readFileSync(path.join(directory, 'index.html'), 'utf8'), {
    url: 'file:///local/index.html', runScripts: 'outside-only', pretendToBeVisual: true
  });
  const { window } = dom;
  const $ = id => window.document.getElementById(id);
  const workers = [];
  const revoked = [];
  const blobs = [];
  window.LocalSolverWorkerSource = source;
  window.URL.createObjectURL = blob => { blobs.push(blob); return 'blob:solver-' + blobs.length; };
  window.URL.revokeObjectURL = url => revoked.push(url);
  // jsdom lacks Workers; execute the shipped C++ WASM through the same messages.
  window.Worker = class {
    constructor(url) { this.url = url; workers.push(this); }
    postMessage(input) {
      this.input = JSON.parse(JSON.stringify(input));
      runLocal(this.input).then(result => {
        if (!this.terminated) this.onmessage({ data: { result } });
      }, error => {
        if (!this.terminated) this.onmessage({ data: { error: error.message } });
      });
    }
    terminate() { this.terminated = true; }
  };
  const svg = $('search-tree');
  svg.getBoundingClientRect = () => ({ left: 0, top: 0, width: 1000, height: 520 });
  let capture;
  svg.setPointerCapture = id => { capture = id; };
  svg.hasPointerCapture = id => capture === id;
  svg.releasePointerCapture = () => { capture = undefined; };
  for (const name of ['local-computation.js', 'solver-input.js', 'tree-view.js', 'tree-controller.js']) {
    window.eval(fs.readFileSync(path.join(directory, name), 'utf8'));
  }
  t.after(() => window.close());
  const change = (element, value) => { element.value = value; element.dispatchEvent(new window.Event('input', { bubbles: true })); };
  const pointer = (target, type, x, y) => {
    const event = new window.Event(type, { bubbles: true });
    Object.assign(event, { button: 0, pointerId: 1, clientX: x, clientY: y });
    target.dispatchEvent(event);
  };
  const done = async () => {
    const deadline = Date.now() + 3000;
    while ($('run-local-solver').disabled && Date.now() < deadline) await new Promise(resolve => setTimeout(resolve, 5));
    assert.equal($('run-local-solver').disabled, false, 'computation finished');
  };
  return { window, $, change, pointer, done, workers, blobs, revoked, svg, document: window.document };
}

test('both example choices run real C++, render DFS branches, and inspect coloring without mutating input', async t => {
  const w = workspace(t);
  const { $, document, window, done } = w;
  $('run-solver-example').click();
  assert.equal($('cancel-local-solver').disabled, false);
  await done();
  assert.equal($('vertex-count').value, '5');
  assert.equal($('graph-edges').value.split('\n').length, 6);
  assert.match($('tree-result').textContent, /Colorable.*10 explored states.*9 transitions/);
  assert.equal(document.querySelectorAll('.tree-node').length, 10);
  assert.equal(document.querySelectorAll('.tree-edge').length, 9);
  assert.equal(document.querySelectorAll('.tree-node.solution').length, 5);
  assert.equal(document.querySelectorAll('.tree-edge.solution').length, 4);
  assert.equal(document.querySelectorAll('.tree-edge.unsuccessful').length, 5);
  assert.equal(document.querySelector('[data-tree-node="5"] text').textContent, 'v3 = 2');
  const before = JSON.stringify(window.SolverInput.getInput());
  document.querySelector('[data-tree-node="5"]').dispatchEvent(new window.MouseEvent('click', { bubbles: true }));
  assert.equal($('tree-inspector').querySelector('code').textContent, '[1, 1, 3, 2, 0]');
  assert.match($('tree-inspector').textContent, /v4: 0 \(undetermined\)/);
  const last = document.querySelector('[data-tree-node="9"]');
  last.dispatchEvent(new window.KeyboardEvent('keydown', { key: 'Enter', bubbles: true }));
  assert.equal($('tree-inspector').querySelector('code').textContent, '[1, 2, 2, 1, 3]');
  assert.equal(last.getAttribute('aria-pressed'), 'true');
  assert.equal(JSON.stringify(window.SolverInput.getInput()), before);
  // A pointer captured on the SVG must still inspect the original node.
  w.pointer(document.querySelector('[data-tree-node="1"]'), 'pointerdown', 100, 100);
  w.pointer(w.svg, 'pointerup', 100, 100);
  assert.match($('tree-inspector').textContent, /Node 1/);
  assert.ok(w.workers[0].terminated);
  assert.equal(w.revoked.length, 1);
  assert.equal(w.blobs[0].type, 'text/javascript');
  $('solver-example').value = '1';
  $('run-solver-example').click();
  await done();
  assert.equal($('vertex-count').value, '4');
  assert.equal(document.querySelectorAll('.tree-node').length, 5);
  assert.equal(document.querySelectorAll('.tree-node.solution').length, 0);
  assert.match($('tree-result').textContent, /No extension.*5 explored states/);
  assert.match($('solver-status').textContent, /Search exhausted/);
});

test('basic custom input, immediate outcomes, stale snapshots, cancellation, and errors preserve prior results', async t => {
  const { $, window, document, done, change, workers, revoked } = workspace(t);
  // Enter custom data through the independent app's basic controls.
  change($('vertex-count'), '4');
  change($('graph-edges'), '0 1\n0 2\n0 3');
  change($('initial-colors'), '[0,1,2,3]');
  $('run-local-solver').click();
  await done();
  assert.match($('solver-status').textContent, /Immediate failure/);
  assert.equal(document.querySelectorAll('.tree-node').length, 1);
  assert.equal(document.querySelectorAll('.tree-edge').length, 0);
  change($('graph-edges'), '');
  assert.equal($('tree-stale').hidden, false);
  $('run-local-solver').click();
  await done();
  assert.equal($('tree-stale').hidden, true);
  assert.match($('tree-result').textContent, /Colorable/);
  // Editing during a run must not change its captured initial state.
  $('run-local-solver').click();
  change($('initial-colors'), '');
  assert.equal($('tree-run-snapshot').hidden, false);
  await done();
  assert.equal($('tree-stale').hidden, false);
  assert.match($('tree-source').textContent, /\[0, 1, 2, 3\]/);
  const previous = $('search-tree').innerHTML;
  $('run-local-solver').click();
  $('cancel-local-solver').click();
  await done();
  assert.match($('solver-status').textContent, /cancelled/);
  assert.equal($('search-tree').innerHTML, previous);
  assert.ok(workers.every(worker => worker.terminated));
  assert.equal(revoked.length, workers.length);
  window.SolverInput.loadInput({ n: 2, adjacency: [[0,1],[1,0]], colors: [1,1] });
  $('run-local-solver').click();
  await done();
  assert.match($('solver-status').textContent, /conflicting edge/);
  assert.equal($('search-tree').innerHTML, previous);
  assert.deepEqual(Array.from(window.SolverInput.getInput().colors), [1,1]);
  window.SolverInput.loadInput({ n: 2, adjacency: [[0,1],[1,0]], colors: [3,2] });
  $('run-local-solver').click();
  await done();
  assert.match($('solver-status').textContent, /Immediate success/);
  assert.equal(document.querySelectorAll('.tree-node.solution').length, 1);
  const snapshot = window.SolverInput.getInput();
  snapshot.colors[0] = 0;
  assert.equal(window.SolverInput.getInput().colors[0], 3);
  change($('vertex-count'), '33');
  const count = workers.length;
  $('run-local-solver').click();
  assert.match($('solver-status').textContent, /vertex count from 1 to 32/);
  assert.equal(workers.length, count);
});

test('zoom, pointer pan, keyboard pan, fit, and large tree layout remain interactive', async t => {
  const { $, window, document, done, svg, pointer } = workspace(t);
  $('run-solver-example').click();
  await done();
  const fitted = svg.getAttribute('viewBox');
  $('tree-zoom-in').click();
  const closer = svg.getAttribute('viewBox');
  assert.ok(Number(closer.split(' ')[2]) < Number(fitted.split(' ')[2]));
  $('tree-zoom-out').click();
  svg.getAttribute('viewBox').split(' ').map(Number).forEach((value, i) => {
    assert.ok(Math.abs(value - Number(fitted.split(' ')[i])) < 1e-8);
  });
  svg.dispatchEvent(new window.WheelEvent('wheel', { deltaY: -100, clientX: 100, clientY: 100, cancelable: true }));
  assert.notEqual(svg.getAttribute('viewBox'), fitted);
  const beforePan = svg.getAttribute('viewBox');
  pointer(svg, 'pointerdown', 100, 100);
  pointer(svg, 'pointermove', 200, 150);
  pointer(svg, 'pointerup', 200, 150);
  assert.notEqual(svg.getAttribute('viewBox'), beforePan);
  const afterPan = svg.getAttribute('viewBox');
  svg.dispatchEvent(new window.KeyboardEvent('keydown', { key: 'ArrowRight', bubbles: true }));
  assert.notEqual(svg.getAttribute('viewBox'), afterPan);
  $('tree-fit').click();
  assert.equal(svg.getAttribute('viewBox'), fitted);
  // A supplied wide tree is presentation data, not JS reconstruction.
  const view = new window.SearchTreeView(document.createElementNS('http://www.w3.org/2000/svg', 'svg'), document.createElement('div'));
  const tree = { n: 1, solutionPath: [], nodes: [
    { parent: 0, vertex: -1, color: 0, coloring: [0], children: Array.from({ length: 2000 }, (_, i) => i + 1) },
    ...Array.from({ length: 2000 }, () => ({ parent: 0, vertex: 0, color: 1, coloring: [1], children: [] }))
  ] };
  view.show(tree);
  assert.equal(view.svg.querySelectorAll('.tree-node').length, 2001);
  assert.equal(view.svg.querySelectorAll('.tree-edge').length, 2000);
  const coordinates = Array.from(view.svg.querySelectorAll('.tree-node'), node => node.getAttribute('transform'));
  assert.equal(new Set(coordinates).size, 2001);
  assert.ok(view.svg.getAttribute('viewBox').split(' ').every(value => Number.isFinite(Number(value))));
});

test('provider reports missing bundle, startup failure, worker failure, and pre-cancel without leaking workers', async t => {
  const { window, workers, revoked } = workspace(t);
  const provider = window.LocalComputation;
  const input = provider.getExample(0);
  const controller = new window.AbortController();
  controller.abort();
  await assert.rejects(provider.solve(input, { signal: controller.signal }), { name: 'AbortError' });
  assert.equal(workers.length, 0);
  const bundle = window.LocalSolverWorkerSource;
  window.LocalSolverWorkerSource = '';
  await assert.rejects(provider.solve(input), /bundle is missing/);
  window.LocalSolverWorkerSource = bundle;
  window.Worker = class { constructor() { throw new Error('Workers disabled'); } };
  await assert.rejects(provider.solve(input), /Could not start.*Workers disabled/);
  assert.equal(revoked.length, 1);
  let failed;
  window.Worker = class {
    constructor() { failed = this; }
    postMessage() { queueMicrotask(() => this.onerror({ preventDefault() {} })); }
    terminate() { this.terminated = true; }
  };
  await assert.rejects(provider.solve(input), /Local C\+\+ computation stopped/);
  assert.ok(failed.terminated);
  assert.equal(revoked.length, 2);
});

test('node inspector draws the original graph with fixed positions, stored colors, and no editing', async t => {
  const { $, window, document, done, pointer, workers } = workspace(t);
  $('run-solver-example').click();
  await done();
  const original = JSON.stringify(window.SolverInput.getInput());
  const vertex = index => document.querySelector(`[data-inspection-vertex="${index}"]`);
  const geometry = () => [...document.querySelectorAll('.inspection-vertex')].map(node => node.getAttribute('transform'));
  const positions = geometry();
  assert.equal(document.querySelectorAll('.inspection-vertex').length, 5);
  assert.equal(document.querySelectorAll('.inspection-edge').length, 6);
  assert.deepEqual([...document.querySelectorAll('.inspection-edge')].map(edge => [Number(edge.dataset.first), Number(edge.dataset.second)]),
    [[0,2], [0,4], [1,3], [2,3], [2,4], [3,4]]);
  assert.deepEqual([...document.querySelectorAll('.inspection-vertex text')].map(node => node.textContent), ['0','1','2','3','4']);
  assert.equal(vertex(0).querySelector('circle').getAttribute('fill'), '#f2b35a');
  assert.equal(vertex(1).querySelector('circle').getAttribute('fill'), '#d1d5db');
  assert.match(vertex(1).getAttribute('aria-label'), /undetermined \(0\)/);
  document.querySelector('[data-tree-node="5"]').dispatchEvent(new window.MouseEvent('click', { bubbles: true }));
  assert.deepEqual(geometry(), positions);
  assert.equal($('tree-inspector').querySelector('code').textContent, '[1, 1, 3, 2, 0]');
  assert.deepEqual([...document.querySelectorAll('.inspection-vertex')].map(node => Number(node.dataset.color)), [1,1,3,2,0]);
  assert.deepEqual([...document.querySelectorAll('.inspection-vertex circle')].map(node => node.getAttribute('fill')),
    ['#f2b35a', '#f2b35a', '#a28ae8', '#64c4bb', '#d1d5db']);
  // The graph itself offers no interaction that can alter a coloring/layout.
  const figure = document.querySelector('.inspection-graph-figure');
  assert.equal(figure.querySelector('button, input, textarea, select, [role="button"]'), null);
  pointer(vertex(4), 'pointerdown', 100, 100);
  pointer(vertex(4), 'pointermove', 200, 200);
  pointer(vertex(4), 'pointerup', 200, 200);
  vertex(4).dispatchEvent(new window.MouseEvent('click', { bubbles: true }));
  assert.deepEqual(geometry(), positions);
  assert.equal(vertex(4).dataset.color, '0');
  document.querySelector('[data-tree-node="9"]').dispatchEvent(new window.KeyboardEvent('keydown', { key: 'Enter', bubbles: true }));
  assert.deepEqual(geometry(), positions);
  assert.equal($('tree-inspector').querySelector('code').textContent, '[1, 2, 2, 1, 3]');
  assert.equal(document.querySelectorAll('.inspection-vertex[data-color="0"]').length, 0);
  assert.equal(JSON.stringify(window.SolverInput.getInput()), original);
  assert.equal(JSON.stringify(workers[0].input), original);
  // Re-inspecting the earlier state retains its stored, undetermined vertex.
  document.querySelector('[data-tree-node="5"]').dispatchEvent(new window.MouseEvent('click', { bubbles: true }));
  assert.equal(vertex(4).dataset.color, '0');
});

test('inspector uses the run snapshot after edits and fits labeled graphs at sizes 1 and 32', async t => {
  const { $, window, document, done, change } = workspace(t);
  $('run-solver-example').click();
  // Change the draft while the C++ worker is still computing the five-vertex example.
  change($('vertex-count'), '1');
  change($('graph-edges'), '');
  change($('initial-colors'), '');
  await done();
  assert.equal($('tree-stale').hidden, false);
  document.querySelector('[data-tree-node="5"]').dispatchEvent(new window.MouseEvent('click', { bubbles: true }));
  assert.equal(document.querySelectorAll('.inspection-vertex').length, 5);
  assert.equal(document.querySelectorAll('.inspection-edge').length, 6);
  assert.equal($('vertex-count').value, '1');
  assert.equal($('initial-colors').value, '');
  $('run-local-solver').click();
  await done();
  assert.equal(document.querySelectorAll('.inspection-vertex').length, 1);
  assert.equal(document.querySelectorAll('.inspection-edge').length, 0);
  assert.equal(document.querySelector('.inspection-vertex').getAttribute('transform'), 'translate(180,180)');
  // At the maximum input size, labels and circles must remain separated/in bounds.
  change($('vertex-count'), '32');
  change($('graph-edges'), '0 31');
  $('run-local-solver').click();
  await done();
  assert.equal(document.querySelectorAll('.inspection-vertex').length, 32);
  assert.equal(document.querySelectorAll('.inspection-edge').length, 1);
  assert.equal(document.querySelector('[data-inspection-vertex="31"] text').textContent, '31');
  const size = Number(document.querySelector('.inspection-graph').getAttribute('width'));
  const points = [...document.querySelectorAll('.inspection-vertex')].map(node => node.getAttribute('transform').match(/translate\(([^,]+),([^)]+)\)/).slice(1).map(Number));
  for (const [i, [x, y]] of points.entries()) {
    assert.ok(x >= 20 && x <= size - 20 && y >= 20 && y <= size - 20);
    for (const [otherX, otherY] of points.slice(i + 1)) assert.ok(Math.hypot(x - otherX, y - otherY) > 40);
  }
  assert.deepEqual(Array.from(window.SolverInput.getInput().colors), Array(32).fill(0));
});
