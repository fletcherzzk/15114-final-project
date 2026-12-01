const fs = require('node:fs');
const path = require('node:path');
const { JSDOM } = require('jsdom');
const { runLocal } = require('./local-runtime.cjs');

function workspace(t, fetchImplementation, directory = path.resolve(__dirname, '..')) {
  const dom = new JSDOM(fs.readFileSync(path.join(directory, 'index.html'), 'utf8'), {
    url: 'http://127.0.0.1:5174/', runScripts: 'outside-only', pretendToBeVisual: true
  });
  t.after(() => dom.window.close());
  const { window } = dom;
  window.fetch = fetchImplementation;
  const $ = id => window.document.getElementById(id);
  for (const name of ['local-computation.js', 'deployment-config.js', 'backend-computation.js', 'solver-input.js', 'tree-view.js']) {
    if (!fs.existsSync(path.join(directory, name))) continue;
    window.eval(fs.readFileSync(path.join(directory, name), 'utf8'));
  }
  // jsdom cannot run Web Workers. Local Mode still executes the shipped WASM.
  let localCalls = 0;
  if (window.LocalComputation) window.LocalComputation = {
    ...window.LocalComputation,
    solve(input) { localCalls++; return runLocal(input); }
  };
  window.eval(fs.readFileSync(path.join(directory, 'tree-controller.js'), 'utf8'));
  function mode(value) {
    $('execution-mode').value = value;
    $('execution-mode').dispatchEvent(new window.Event('change'));
  }
  async function done() {
    const deadline = Date.now() + 5000;
    while ($('run-local-solver').disabled && Date.now() < deadline) {
      await new Promise(resolve => setTimeout(resolve, 5));
    }
    if ($('run-local-solver').disabled) throw new Error('Run did not finish.');
  }
  return { window, $, mode, done, localCalls: () => localCalls };
}
module.exports = { workspace };
