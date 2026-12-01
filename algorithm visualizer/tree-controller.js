/* Connects basic solver input, computation provider, and presentation. */
(function () {
  'use strict';
  const $ = id => document.getElementById(id);
  const deployment = window.SearchTreeDeployment;
  const backendOnly = deployment?.backendOnly === true;
  const getExample = index => backendOnly
    ? JSON.parse(JSON.stringify(deployment.examples[index]))
    : window.LocalComputation.getExample(index);
  const view = new window.SearchTreeView($('search-tree'), $('tree-inspector'));
  let active;
  let displayedInput;
  let runInput;
  const fingerprint = input => JSON.stringify({ n: input.n, adjacency: input.adjacency, colors: input.colors });
  function updateStale() {
    let current;
    try { current = fingerprint(window.SolverInput.getInput()); }
    catch { current = null; } // An invalid draft also differs from the displayed tree.
    $('tree-stale').hidden = !displayedInput || current === displayedInput;
    $('tree-run-snapshot').hidden = !active || current === runInput;
  }
  function pending(value) {
    $('run-local-solver').disabled = value;
    $('cancel-local-solver').disabled = !value;
    $('run-solver-example').disabled = value;
    $('execution-mode').disabled = backendOnly || value;
    $('backend-url').disabled = value;
    $('search-tree-panel').setAttribute('aria-busy', String(value));
  }
  async function run() {
    let input;
    try { input = window.SolverInput.getInput(); }
    catch (error) {
      $('solver-status').textContent = error.message;
      if (error.field) {
        $(error.field).setAttribute('aria-invalid', 'true');
        $(error.field).focus();
      }
      return;
    }
    const signature = fingerprint(input);
    const backend = backendOnly || $('execution-mode').value === 'backend';
    const mode = backend ? 'Backend Mode' : 'Local Mode';
    const controller = new AbortController();
    active = controller;
    runInput = signature;
    pending(true);
    updateStale();
    $('solver-status').textContent = `Running C++ in ${mode}… You can cancel or keep editing the graph.`;
    try {
      const provider = backend ? window.BackendComputation : window.LocalComputation;
      const tree = await provider.solve(input, { signal: controller.signal, baseUrl: $('backend-url').value });
      view.show(tree, input);
      displayedInput = signature;
      $('tree-empty').hidden = true;
      $('tree-result').hidden = false;
      $('tree-result').textContent = `${tree.colorable ? 'Colorable' : 'No extension of this initial coloring'} · ${tree.nodes.length} explored states · ${tree.traceCount} transitions`;
      $('solver-status').textContent = tree.traceCount === 0
        ? (tree.colorable ? 'Immediate success: the root is the solution.' : 'Immediate failure: no child subproblem was entered.')
        : tree.colorable ? 'Search complete. The green path leads to the solution.' : 'Search exhausted. All explored branches are unsuccessful.';
      $('tree-source').textContent = `${mode}: computed from ${input.n} vertices and initial coloring [${input.colors.join(', ')}]. Root includes symmetry breaking when applicable.`;
    } catch (error) {
      $('solver-status').textContent = error.name === 'AbortError' ? 'Run cancelled. The last completed tree is preserved.' : error.message;
    } finally {
      if (active === controller) {
        active = null;
        pending(false);
        updateStale();
      }
    }
  }
  $('run-local-solver').addEventListener('click', run);
  $('cancel-local-solver').addEventListener('click', () => active?.abort());
  $('execution-mode').addEventListener('change', () => {
    const backend = backendOnly || $('execution-mode').value === 'backend';
    $('backend-url-field').hidden = !backend;
    $('execution-badge').textContent = backend ? 'BACKEND C++' : 'LOCAL C++';
    $('execution-help').textContent = backend
      ? 'Backend Mode sends inputs to this server. Cancel stops waiting; server computation ends within its time limit.'
      : 'Local Mode runs in your browser and needs no backend.';
  });
  $('run-solver-example').addEventListener('click', () => {
    const input = getExample(Number($('solver-example').value));
    window.SolverInput.loadInput(input);
    run();
  });
  $('tree-zoom-in').addEventListener('click', () => view.zoom(0.8));
  $('tree-zoom-out').addEventListener('click', () => view.zoom(1.25));
  $('tree-fit').addEventListener('click', () => view.fit());
  document.addEventListener('solver-input-change', updateStale);
  if (backendOnly) {
    $('execution-mode').value = 'backend';
    $('execution-mode').disabled = true;
    $('backend-url').value = deployment.backendUrl;
    $('execution-mode').dispatchEvent(new Event('change'));
  }
  window.SolverInput.loadInput(getExample(0));
})();
