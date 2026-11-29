const { test } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const { JSDOM } = require('jsdom');
const directory = path.resolve(__dirname, '..');

function workspace(t) {
  const dom = new JSDOM(fs.readFileSync(path.join(directory, 'index.html'), 'utf8'), {
    url: 'http://localhost/', runScripts: 'outside-only', pretendToBeVisual: true
  });
  const { window } = dom;
  const document = window.document;
  const $ = id => document.getElementById(id);
  const copies = [];
  const downloads = [];
  const blobs = [];
  // jsdom has no native dialog/clipboard/download or SVG geometry implementation.
  $('export-dialog').showModal = function () { this.setAttribute('open', ''); };
  $('export-dialog').close = function () { this.removeAttribute('open'); };
  window.URL.createObjectURL = blob => { blobs.push(blob); return 'blob:graph-export'; };
  window.URL.revokeObjectURL = () => {};
  window.HTMLAnchorElement.prototype.click = function () { downloads.push({ href: this.href, filename: this.download }); };
  Object.defineProperty(window.navigator, 'clipboard', { configurable: true, value: { writeText: async text => { copies.push(text); } } });
  window.eval(fs.readFileSync(path.join(directory, 'graph-state.js'), 'utf8'));
  window.eval(fs.readFileSync(path.join(directory, 'app.js'), 'utf8'));
  t.after(() => window.close());
  const change = (element, value) => { element.value = value; element.dispatchEvent(new window.Event('change', { bubbles: true })); };
  const matrix = (kind, i, j) => document.querySelector(`.matrix-bit[data-kind="${kind}"][data-i="${i}"][data-j="${j}"]`);
  const color = i => document.querySelector(`#color-array input[data-vertex="${i}"]`);
  const bit = (subset, i) => document.querySelector(`.subset-bit[data-subset="${subset}"][data-vertex="${i}"]`);
  const node = i => document.querySelector(`.graph-node[data-vertex="${i}"]`);
  return { window, document, $, change, matrix, color, bit, node, copies, downloads, blobs };
}

test('initial page renders both matrices, vertex labels, unique edges, and all color controls', t => {
  const { document, $, node } = workspace(t);
  assert.equal($('vertex-count').value, '6');
  assert.equal($('edge-count').textContent, '7');
  assert.equal(document.querySelectorAll('.graph-edge').length, 7);
  assert.equal(document.querySelectorAll('.graph-node').length, 6);
  assert.equal(document.querySelectorAll('#adjacency-table tbody tr').length, 6);
  assert.equal(document.querySelectorAll('#adjacency-table .matrix-bit').length, 30);
  assert.equal(document.querySelectorAll('#orthogonal-table .matrix-bit').length, 15);
  assert.equal(document.querySelectorAll('#color-array input').length, 6);
  assert.equal(document.querySelectorAll('.subset-bit').length, 18);
  for (let i = 0; i < 6; i++) assert.equal(node(i).querySelector('text').textContent, String(i));
});

test('matrix edits synchronize in both directions with one undirected line per edge', t => {
  const { $, matrix, document, change } = workspace(t);
  assert.equal(matrix('A', 0, 2).value, '0');
  change(matrix('A', 0, 2), '1');
  assert.equal(matrix('A', 2, 0).value, '1');
  assert.equal(matrix('B', 2, 0).value, '1');
  assert.equal($('edge-count').textContent, '8');
  assert.equal(document.querySelectorAll('.graph-edge[data-i="0"][data-j="2"]').length, 1);
  change(matrix('B', 2, 0), '*');
  assert.equal(matrix('A', 0, 2).value, '0');
  assert.equal(matrix('A', 2, 0).value, '0');
  assert.equal(matrix('B', 2, 0).value, '*');
  assert.equal($('edge-count').textContent, '7');
  for (let i = 0; i < 6; i++) {
    assert.equal(matrix('A', i, i), null);
    for (let j = i; j < 6; j++) assert.equal(matrix('B', i, j), null);
  }
});

test('array colors and subset toggles update every color interface, allowing conflicts', t => {
  const { $, change, color, bit, node, document } = workspace(t);
  change(color(0), '3');
  assert.equal(node(0).dataset.color, '3');
  assert.deepEqual([1, 2, 3].map(c => bit(c, 0).textContent), ['0', '0', '1']);
  bit(2, 0).click();
  assert.equal(color(0).value, '2');
  assert.deepEqual([1, 2, 3].map(c => bit(c, 0).textContent), ['0', '1', '0']);
  assert.equal(node(0).dataset.color, '2');
  assert.ok($('color-status').classList.contains('has-conflicts'));
  assert.equal(document.querySelectorAll('.graph-edge.conflict').length, 2);
  bit(2, 0).click();
  assert.equal(color(0).value, '0');
  assert.equal(node(0).dataset.color, '0');
  assert.deepEqual([1, 2, 3].map(c => bit(c, 0).textContent), ['0', '0', '0']);
});

test('right-click palette suppresses the default menu, marks the current color, selects, and dismisses', t => {
  const { window, document, $, node, color, bit } = workspace(t);
  const event = new window.MouseEvent('contextmenu', { bubbles: true, cancelable: true });
  node(0).dispatchEvent(event);
  assert.equal(event.defaultPrevented, true);
  assert.equal($('color-palette').hidden, false);
  assert.equal($('palette-vertex').textContent, '0');
  assert.equal(document.querySelector('#color-palette [aria-pressed="true"]').dataset.color, '1');
  document.querySelector('#color-palette [data-color="3"]').click();
  assert.equal($('color-palette').hidden, true);
  assert.equal(color(0).value, '3');
  assert.equal(bit(3, 0).textContent, '1');
  assert.equal(node(0).dataset.color, '3');
  node(0).dispatchEvent(new window.MouseEvent('contextmenu', { bubbles: true, cancelable: true }));
  document.body.dispatchEvent(new window.Event('pointerdown', { bubbles: true }));
  assert.equal($('color-palette').hidden, true);
  node(0).dispatchEvent(new window.KeyboardEvent('keydown', { key: 'Enter', bubbles: true }));
  assert.equal($('color-palette').hidden, false);
  $('color-palette').dispatchEvent(new window.KeyboardEvent('keydown', { key: 'Escape', bubbles: true }));
  assert.equal($('color-palette').hidden, true);
  assert.equal(document.activeElement, node(0));
  for (const value of [0, 1, 2, 3]) {
    node(0).dispatchEvent(new window.MouseEvent('contextmenu', { bubbles: true, cancelable: true }));
    document.querySelector(`#color-palette [data-color="${value}"]`).click();
    assert.equal(color(0).value, String(value));
    assert.equal(node(0).dataset.color, String(value));
    assert.deepEqual([1, 2, 3].map(c => bit(c, 0).textContent), [1, 2, 3].map(c => String(Number(c === value))));
    assert.equal($('color-palette').hidden, true);
  }
});

test('resizing from 1 to 32 preserves remaining data and removes truncated vertices', t => {
  const { $, change, matrix, color, node, document } = workspace(t);
  change($('vertex-count'), '32');
  assert.equal(document.querySelectorAll('.graph-node').length, 32);
  assert.equal(document.querySelectorAll('#adjacency-table tbody tr').length, 32);
  assert.equal(document.querySelectorAll('#orthogonal-table .matrix-bit').length, 496);
  assert.equal($('graph-surface').classList.contains('large-graph'), true);
  assert.equal($('edge-count').textContent, '7');
  assert.equal(matrix('A', 0, 1).value, '1');
  assert.equal(color(0).value, '1');
  assert.equal(color(31).value, '0');
  assert.equal($('increase-n').disabled, true);
  change(matrix('A', 0, 31), '1');
  change(color(31), '3');
  change($('vertex-count'), '1');
  assert.equal($('decrease-n').disabled, true);
  assert.equal(document.querySelectorAll('.graph-node').length, 1);
  assert.equal($('edge-count').textContent, '0');
  assert.equal(color(0).value, '1');
  change($('vertex-count'), '32');
  assert.equal(matrix('A', 0, 31).value, '0');
  assert.equal(color(31).value, '0');
  assert.equal($('edge-count').textContent, '0');
  assert.equal(node(31).querySelector('text').textContent, '31');
  // At the largest size, every label is in bounds and all circles are separated.
  const coordinates = [...document.querySelectorAll('.graph-node')].map(element =>
    element.getAttribute('transform').match(/[-\d.]+/g).map(Number));
  for (let i = 0; i < coordinates.length; i++) {
    const [x, y] = coordinates[i];
    assert.ok(x >= 21 && x <= 879 && y >= 21 && y <= 549);
    for (let j = i + 1; j < coordinates.length; j++) {
      assert.ok(Math.hypot(x - coordinates[j][0], y - coordinates[j][1]) > 42);
    }
  }
});

test('invalid vertex counts leave the graph intact and report a useful error', t => {
  const { $, change } = workspace(t);
  for (const value of ['0', '33', '1.5', '']) {
    change($('vertex-count'), value);
    assert.equal($('canvas-size').textContent, '6 vertices');
    assert.equal($('edge-count').textContent, '7');
    assert.equal($('vertex-count').getAttribute('aria-invalid'), 'true');
    assert.match($('vertex-error').textContent, /1 to 32/);
  }
  change($('vertex-count'), '8');
  assert.equal($('vertex-error').textContent, '');
  assert.equal($('canvas-size').textContent, '8 vertices');
});

test('reset colors, clear edges, and example controls affect the intended state', t => {
  const { $, color, document } = workspace(t);
  $('reset-colors').click();
  assert.ok([...document.querySelectorAll('#color-array input')].every(select => select.value === '0'));
  assert.equal($('edge-count').textContent, '7');
  $('clear-edges').click();
  assert.equal($('edge-count').textContent, '0');
  $('load-example').click();
  assert.equal($('vertex-count').value, '6');
  assert.equal($('edge-count').textContent, '7');
  assert.equal(color(0).value, '1');
});

test('all six export previews, clipboard, and downloads use the selected representation without state changes', async t => {
  const { window, $, change, copies, downloads, blobs, document } = workspace(t);
  const before = document.querySelector('main').innerHTML;
  $('open-export').click();
  assert.equal($('export-dialog').open, true);
  for (const representation of ['A', 'B']) {
    change($('export-representation'), representation);
    for (const [format, extension] of [['json', 'json'], ['cpp', 'cpp'], ['python', 'py']]) {
      change($('export-format'), format);
      const text = $('export-preview').value;
      assert.match(text, representation === 'A' ? /adjacency/ : /orthogonal/);
      assert.match(text, representation === 'A' ? /colors/ : /subset3/);
      assert.ok(!text.includes('*'));
      if (format === 'json') assert.equal(JSON.parse(text).n, 6);
      $('copy-export').click();
      await new Promise(setImmediate);
      assert.equal(copies.at(-1), text);
      assert.equal($('export-message').textContent, 'Copied to clipboard');
      $('download-export').click();
      assert.equal(downloads.at(-1).filename, `graph-${representation.toLowerCase()}.${extension}`);
      assert.equal(blobs.at(-1).size, Buffer.byteLength(text, 'utf8'));
      const downloadedText = await new Promise((resolve, reject) => {
        const reader = new window.FileReader();
        reader.onload = () => resolve(reader.result);
        reader.onerror = () => reject(reader.error);
        reader.readAsText(blobs.at(-1));
      });
      assert.equal(downloadedText, text);
      assert.equal($('export-message').textContent, 'Download started');
    }
  }
  assert.equal(document.querySelector('main').innerHTML, before);
  $('close-export').click();
  assert.equal($('export-dialog').open, false);
});

test('clipboard refusal offers a usable selected-text fallback', async t => {
  const { window, $, document } = workspace(t);
  window.navigator.clipboard.writeText = async () => { throw new Error('denied'); };
  document.execCommand = () => false;
  $('open-export').click();
  $('copy-export').click();
  await new Promise(setImmediate);
  assert.match($('export-message').textContent, /Ctrl\+C/);
  assert.equal(document.activeElement, $('export-preview'));
  assert.equal($('export-preview').selectionStart, 0);
  assert.equal($('export-preview').selectionEnd, $('export-preview').value.length);
});

test('dragging updates node and edge positions, and Fit view restores the layout without changing data', t => {
  const { window, $, node } = workspace(t);
  const graph = $('graph');
  graph.createSVGPoint = () => ({ x: 0, y: 0, matrixTransform() { return { x: this.x, y: this.y }; } });
  graph.getScreenCTM = () => ({ inverse: () => ({}) });
  node(0).setPointerCapture = () => {};
  node(0).hasPointerCapture = () => true;
  node(0).releasePointerCapture = () => {};
  const before = node(0).getAttribute('transform');
  const pointer = (type, x, y) => {
    const event = new window.MouseEvent(type, { bubbles: true, button: 0, clientX: x, clientY: y });
    Object.defineProperty(event, 'pointerId', { value: 1 });
    return event;
  };
  node(0).dispatchEvent(pointer('pointerdown', 450, 80));
  node(0).dispatchEvent(pointer('pointermove', 510, 120));
  node(0).dispatchEvent(pointer('pointerup', 510, 120));
  assert.equal(node(0).getAttribute('transform'), 'translate(510 120)');
  assert.equal($('edge-layer').querySelector('[data-i="0"]').getAttribute('x1'), '510');
  assert.equal($('edge-count').textContent, '7');
  $('reset-layout').click();
  assert.equal(node(0).getAttribute('transform'), before);
  assert.equal($('edge-count').textContent, '7');
});


test('typed coloring and matrix values synchronize immediately; invalid drafts never modify state', t => {
  const { window, $, matrix, color, bit, node } = workspace(t);
  const type = (input, value) => { input.value = value; input.dispatchEvent(new window.Event('input', { bubbles: true })); };
  type(color(0), '3');
  assert.equal(bit(3, 0).textContent, '1');
  assert.equal(node(0).dataset.color, '3');
  for (const value of ['4', '-1', '1.5', 'abc', '', '01']) {
    type(color(0), value);
    assert.equal(color(0).getAttribute('aria-invalid'), 'true');
    assert.equal(node(0).dataset.color, '3');
  }
  color(0).dispatchEvent(new window.FocusEvent('focusout', { bubbles: true }));
  assert.equal(color(0).value, '3');
  type(matrix('A', 0, 2), '1');
  assert.equal(matrix('A', 2, 0).value, '1');
  assert.equal(matrix('B', 2, 0).value, '1');
  for (const value of ['2', '*', '-1', '0.5', '']) {
    type(matrix('A', 0, 2), value);
    assert.equal(matrix('A', 2, 0).value, '1');
    assert.equal($('edge-count').textContent, '8');
  }
  type(matrix('B', 2, 0), '2');
  assert.equal(matrix('B', 2, 0).value, '*');
  assert.equal(matrix('A', 0, 2).value, '0');
  for (const value of ['0', '3', '-1', '1.5', '']) {
    type(matrix('B', 2, 0), value);
    assert.equal(matrix('B', 2, 0).getAttribute('aria-invalid'), 'true');
    assert.equal(matrix('A', 0, 2).value, '0');
  }
  matrix('B', 2, 0).dispatchEvent(new window.KeyboardEvent('keydown', { key: 'Escape', bubbles: true }));
  assert.equal(matrix('B', 2, 0).value, '*');
});

test('Ctrl-click creates edges with selection feedback; normal clicks, loops, and duplicates are harmless', t => {
  const { window, $, node, matrix, change } = workspace(t);
  const click = (i, ctrlKey = false) => node(i).dispatchEvent(new window.MouseEvent('click', { bubbles: true, button: 0, ctrlKey }));
  click(0);
  assert.equal($('color-palette').hidden, true);
  assert.equal(node(0).dataset.color, '1');
  click(0, true);
  assert.ok(node(0).classList.contains('edge-selected'));
  click(0, true);
  assert.equal($('edge-count').textContent, '7');
  assert.ok(node(0).classList.contains('edge-selected'));
  click(2, true);
  assert.equal(matrix('A', 0, 2).value, '1');
  assert.equal(matrix('B', 2, 0).value, '1');
  assert.equal($('edge-count').textContent, '8');
  assert.equal(node(0).classList.contains('edge-selected'), false);
  click(0, true); click(2, true);
  assert.equal($('edge-count').textContent, '8');
  click(1, true);
  window.document.dispatchEvent(new window.KeyboardEvent('keydown', { key: 'Escape', bubbles: true }));
  assert.equal(node(1).classList.contains('edge-selected'), false);
  click(1, true); change($('vertex-count'), '2');
  assert.equal(window.document.querySelector('.edge-selected'), null);
});


test('matrix import updates all views, resets colors, and preserves interactive synchronization', t => {
  const { $, change, matrix, color, node, bit } = workspace(t);
  change($('vertex-count'), '3');
  $('import-source').value = 'int arbitrary[3][3] = {{0,1,1},{1,0,0},{1,0,0}};';
  $('import-matrix').click();
  assert.equal($('edge-count').textContent, '2');
  assert.equal(matrix('A',0,2).value, '1');
  assert.equal(matrix('B',2,0).value, '1');
  for (let i=0; i<3; i++) {
    assert.equal(color(i).value, '0');
    assert.equal(node(i).dataset.color, '0');
    for (let c=1;c<=3;c++) assert.equal(bit(c,i).textContent,'0');
  }
  change(matrix('B',2,0), '*');
  assert.equal(matrix('A',0,2).value, '0');
  change(color(1),'3');
  $('import-representation').value = 'B';
  $('import-source').value = '[[0,2,2],[2,0,2],[1,2,0]]';
  $('import-matrix').click();
  assert.equal($('edge-count').textContent,'1');
  assert.equal(matrix('A',0,2).value,'1');
  assert.equal(color(1).value,'0');
  assert.match($('import-message').textContent,/Imported/);
  change(matrix('A',0,1),'1');
  assert.equal(matrix('B',1,0).value,'1');
});

test('failed import reports errors and preserves graph, colors, selection and layout', t => {
  const { $, document, node } = workspace(t);
  const before = document.querySelector('.overview-grid').innerHTML;
  for (const source of ['', '[[0]]', '{{0,1},{0,0}}', '[[0,1],[1,0]]; run()']) {
    $('import-source').value = source;
    $('import-matrix').click();
    assert.ok($('import-message').textContent.length > 0);
    assert.equal($('import-message').className,'import-error');
    assert.equal(document.querySelector('.overview-grid').innerHTML,before);
    assert.equal(node(0).dataset.color,'1');
  }
});


test('color import uses the matrix selector, synchronizes colors and preserves graph and layout', t => {
  const { $, change, node, color, bit, document } = workspace(t);
  const matrices = ['adjacency-table','orthogonal-table'].map(id=>$(id).innerHTML);
  const position = node(0).getAttribute('transform');
  $('coloring-source').value = '[3,3,0,1,2,0]';
  $('import-coloring').click();
  assert.match($('coloring-import-message').textContent,/imported/);
  assert.equal(color(0).value,'3');
  assert.equal(bit(3,0).textContent,'1');
  assert.equal(node(0).dataset.color,'3');
  assert.equal(node(0).getAttribute('transform'),position);
  assert.deepEqual(['adjacency-table','orthogonal-table'].map(id=>$(id).innerHTML),matrices);
  assert.equal($('edge-count').textContent,'7');
  const before = document.querySelector('.overview-grid').innerHTML;
  $('coloring-source').value = '[[1,0,0,0,0,0],[0,1,0,0,0,0],[0,0,0,0,0,0]]';
  $('import-coloring').click();
  assert.match($('coloring-import-message').textContent,/Representation A/);
  assert.equal($('import-representation').value,'A');
  assert.equal(document.querySelector('.overview-grid').innerHTML,before);
  change($('import-representation'),'B');
  $('import-coloring').click();
  assert.equal(color(0).value,'1');
  assert.equal(color(1).value,'2');
  assert.equal(node(1).dataset.color,'2');
  change(color(0),'3');
  assert.equal(bit(3,0).textContent,'1');
  const valid = document.querySelector('.overview-grid').innerHTML;
  $('coloring-source').value = '[[1,0,0,0,0,0],[1,0,0,0,0,0],[0,0,0,0,0,0]]';
  $('import-coloring').click();
  assert.match($('coloring-import-message').textContent,/more than one subset/);
  assert.equal(document.querySelector('.overview-grid').innerHTML,valid);
});
