/* Data and invocation boundary. No layout, solver, or reconstruction algorithms. */
(function () {
  'use strict';
  const examples = [
    {
      name: 'TestColorableGraphWithBacktracking', n: 5,
      adjacency: [[0, 0, 1, 0, 1], [0, 0, 0, 1, 0], [1, 0, 0, 1, 1], [0, 1, 1, 0, 1], [1, 0, 1, 1, 0]],
      colors: [0, 0, 0, 0, 0]
    },
    {
      name: 'TestNonColorableClique', n: 4,
      adjacency: [[0, 1, 1, 1], [1, 0, 1, 1], [1, 1, 0, 1], [1, 1, 1, 0]],
      colors: [0, 0, 0, 0]
    }
  ];
  function getExample(index) {
    const example = examples[index];
    if (!example) throw new Error('Select a solver example.');
    return JSON.parse(JSON.stringify(example));
  }
  function solve(input, { signal } = {}) {
    return new Promise((resolve, reject) => {
      if (signal?.aborted) return reject(new DOMException('Run cancelled.', 'AbortError'));
      if (!window.LocalSolverWorkerSource) return reject(new Error('Local solver bundle is missing. Follow the rebuild instructions in algorithm visualizer/README.md.'));
      let worker;
      let url;
      const cleanup = () => {
        worker?.terminate();
        if (url) URL.revokeObjectURL(url);
        signal?.removeEventListener('abort', abort);
      };
      const abort = () => { cleanup(); reject(new DOMException('Run cancelled.', 'AbortError')); };
      try {
        url = URL.createObjectURL(new Blob([window.LocalSolverWorkerSource], { type: 'text/javascript' }));
        worker = new Worker(url);
        signal?.addEventListener('abort', abort, { once: true });
        worker.onmessage = ({ data }) => {
          cleanup();
          if (data.error) reject(new Error(data.error));
          else resolve(data.result);
        };
        worker.onerror = event => {
          event.preventDefault();
          cleanup();
          reject(new Error('Local C++ computation stopped. Browser memory may be exhausted. Try a smaller graph or fewer undetermined vertices.'));
        };
        worker.postMessage(input);
      } catch (error) {
        cleanup();
        reject(new Error('Could not start local computation: ' + error.message));
      }
    });
  }
  window.LocalComputation = Object.freeze({ solve, getExample });
})();
