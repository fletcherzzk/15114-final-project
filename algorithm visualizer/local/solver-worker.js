/* Appended to the generated single-file Emscripten runtime by build-local.cjs. */
self.onmessage = async event => {
  try {
    const runtime = await createLocalSolver();
    const { n, adjacency, colors } = event.data;
    const values = new Int32Array([n, ...adjacency.flat(), ...colors]);
    const pointer = runtime._malloc(values.byteLength);
    if (!pointer) throw new Error('Not enough local memory for this input.');
    let result;
    try {
      runtime.HEAP32.set(values, pointer / 4);
      result = JSON.parse(runtime.UTF8ToString(runtime._solve_graph(pointer, values.length)));
    } finally {
      runtime._free(pointer);
    }
    if (result.error) throw new Error(result.error);
    self.postMessage({ result });
  } catch (error) {
    self.postMessage({ error: error.message || 'Local C++ computation failed.' });
  }
};
