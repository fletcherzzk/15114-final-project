/* Basic solver input only. No graph visualization, coloring search, or tree logic. */
(function () {
  'use strict';
  const $ = id => document.getElementById(id);
  function invalid(message, field) {
    const error = new Error(message);
    error.field = field;
    throw error;
  }
  function getInput() {
    const rawCount = $('vertex-count').value.trim();
    const n = Number(rawCount);
    if (!rawCount || !Number.isInteger(n) || n < 1 || n > 32) {
      invalid('Enter a vertex count from 1 to 32.', 'vertex-count');
    }
    const adjacency = Array.from({ length: n }, () => Array(n).fill(0));
    for (const [line, source] of $('graph-edges').value.split(/\r?\n/).entries()) {
      if (!source.trim()) continue;
      const pair = source.trim().split(/[\s,]+/);
      if (pair.length !== 2 || !pair.every(value => /^\d+$/.test(value))) {
        invalid(`Edge line ${line + 1}: enter two vertex indices, such as 0 2.`, 'graph-edges');
      }
      const [first, second] = pair.map(Number);
      if (first >= n || second >= n) invalid(`Edge line ${line + 1}: vertex indices must be between 0 and ${n - 1}.`, 'graph-edges');
      if (first === second) invalid(`Edge line ${line + 1}: self-loops are not allowed.`, 'graph-edges');
      if (adjacency[first][second]) invalid(`Edge line ${line + 1}: this edge was already listed.`, 'graph-edges');
      adjacency[first][second] = adjacency[second][first] = 1;
    }
    const source = $('initial-colors').value.trim();
    let colors;
    if (!source) colors = Array(n).fill(0);
    else if (source.startsWith('[')) {
      try { colors = JSON.parse(source); }
      catch { invalid('Initial coloring must be a valid integer array.', 'initial-colors'); }
    } else {
      const values = source.split(/[\s,]+/);
      if (!values.every(value => /^[0-3]$/.test(value))) invalid('Use only integer colors from 0 to 3.', 'initial-colors');
      colors = values.map(Number);
    }
    if (!Array.isArray(colors) || colors.length !== n || !colors.every(value => Number.isInteger(value) && value >= 0 && value <= 3)) {
      invalid(`Initial coloring must contain exactly ${n} integer colors from 0 to 3.`, 'initial-colors');
    }
    return { n, adjacency, colors };
  }
  function loadInput(input) {
    $('vertex-count').value = input.n;
    const edges = [];
    for (let i = 0; i < input.n; i++) {
      for (let j = i + 1; j < input.n; j++) if (input.adjacency[i][j]) edges.push(`${i} ${j}`);
    }
    $('graph-edges').value = edges.join('\n');
    $('initial-colors').value = JSON.stringify(input.colors);
    for (const field of $('solver-input').querySelectorAll('input, textarea')) field.removeAttribute('aria-invalid');
    document.dispatchEvent(new CustomEvent('solver-input-change'));
  }
  $('solver-input').addEventListener('input', event => {
    event.target.removeAttribute('aria-invalid');
    document.dispatchEvent(new CustomEvent('solver-input-change'));
  });
  window.SolverInput = Object.freeze({ getInput, loadInput });
})();
