// Execute the exact shipped worker bundle in a browser-like VM. WebAssembly
// itself is real; only message delivery and WorkerGlobalScope are supplied.
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const directory = path.resolve(__dirname, '..');
const bundle = { window: {} };
vm.runInNewContext(fs.readFileSync(path.join(directory, 'local-solver-bundle.js'), 'utf8'), bundle);
const source = bundle.window.LocalSolverWorkerSource;
async function runLocal(input) {
  let response;
  const scope = {
    console, WebAssembly, TextDecoder, TextEncoder, Uint8Array, Int32Array,
    ArrayBuffer, atob, btoa, setTimeout, clearTimeout,
    WorkerGlobalScope: function () {},
    location: { href: 'blob:local-solver-test' },
    postMessage: message => { response = message; }
  };
  scope.self = scope;
  vm.createContext(scope);
  vm.runInContext(source, scope);
  await scope.onmessage({ data: input });
  if (!response) throw new Error('The compiled worker returned no message.');
  // Normalize across VM realms for strict equality checks.
  const value = JSON.parse(JSON.stringify(response));
  if (value.error) throw new Error(value.error);
  return value.result;
}
module.exports = { runLocal, source };
