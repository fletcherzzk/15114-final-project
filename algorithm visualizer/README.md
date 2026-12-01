# Search Tree Visualizer — Stages 4B and 4C

This is an independent frontend application in `algorithm visualizer`. It
reuses the Stage 4B C++ adapter, bundled WebAssembly worker, tree renderer,
and computation tests. Its only input controls are vertex count, an edge list,
and initial coloring. It has no dependency on the Graph Representation
Visualizer and contains no matrix visualization or node-link graph editor.
Stage 4C adds an optional Flask API in `../backend`. Local Mode remains the
default and works without that backend. Both modes use the same tree renderer.
See [backend/README.md](../backend/README.md) for native compilation, backend
startup, API details, resource limits, and the Stage 4C implementation report.

## Run locally

Open this directory's `index.html` in a modern browser. The compiled C++
bundle is included; running needs no compiler, npm install, internet, or backend.
JavaScript, WebAssembly, and Blob Web Workers must be enabled.

If your browser restricts local files, serve static files from the repository root:

```powershell
py -3 -m http.server 5174 --bind 127.0.0.1 --directory "algorithm visualizer"
```

Open <http://127.0.0.1:5174>. In **Local Mode**, computation runs inside the
browser, with no API calls. For **Backend Mode**, start the separately compiled
backend, select that mode, and enter its base URL (default
`http://127.0.0.1:5000`). The same input, example, inspection, and camera controls
work in both modes. The other visualizer is never required.

1. Enter a vertex count from 1 to 32. Vertex indices start at 0.
2. Enter one edge per line, such as `0 2`. Blank means no edges. Self-loops,
   repeated edges, and out-of-range vertices are rejected.
3. Enter one color per vertex using a JSON array, such as `[0,1,2,0]`, or
   comma/space-separated integers. Colors are 0–3; 0 means undetermined.
   Blank coloring means all vertices start undetermined.
4. Press **Run current graph**, or select a fixture and **Load and run example**.
5. Select a tree node to inspect its numerical coloring array and a read-only
   node-link diagram of the original graph. Undetermined vertices are gray;
   colors 1–3 are orange, teal, and purple, with vertex indices always visible.
   The circular layout stays fixed across nodes. The diagram uses the input
   captured for that run, even if you edit the input afterward.
   Green nodes and solid green edges mark the successful solution path;
   muted nodes and dashed edges mark unsuccessful explored branches.
6. Scroll to zoom, drag to pan, or use zoom buttons and **Fit tree**.
   Enter/Space inspects a focused node; arrow keys pan the view.
7. **Cancel run** terminates local computation or aborts the backend request,
   and preserves the last completed tree. Backend computation continues until
   completion or the server's 10-second timeout. Mode and backend URL controls
   are locked during a run; graph input stays editable.
   Editing input marks results that use an earlier input. Inspection does not
   change your initial coloring. Empty traces render one root.

Conflicting initial colors are rejected at the C++ boundary because the existing
solver requires a valid partial coloring. Failure means this partial coloring
has no extension; the graph may be colorable with other initial assignments.

## Retained examples and architecture

| Existing solver fixture | Expected result |
| --- | --- |
| `TestColorableGraphWithBacktracking` | 5 vertices, 6 edges; 9 transitions / 10 states; solution `[1,2,2,1,3]`; successful path `[0,6,7,8,9]` |
| `TestNonColorableClique` | K4; 4 transitions / 5 states; failure and no solution path |

Both examples initially use undetermined colors and execute the same compiled
C++ pipeline as custom input. No JavaScript solver or precomputed result is used.

- `solver-input.js` converts basic controls into solver inputs and validates
  syntax and graph structure. It has no search or visualization logic.
- `local-computation.js` retains fixture loading and `solve(input, {signal})`,
  worker messages, cancellation, and cleanup.
- `local/solver_bridge.cpp` retains its original includes and calls to
  `Solve_3_COL(..., true)` and `BuildSearchTree`, plus input validation and
  serialization. Existing computational modules and solver tests are unchanged.
- `local/solver-worker.js` retains memory transfer and message handling.
  `local-solver-bundle.js` embeds the generated WebAssembly runtime and worker
  as a string, enabling Blob-worker startup without fetching other files.
- `tree-controller.js` retains run state, outcome messages, and stale-result
  notices, now connected to the basic inputs instead of the graph editor.
- `tree-view.js` handles layout, SVG rendering, inspection, and the camera;
  ancestry and solution paths come from C++. Its read-only inspector reuses
  the run's adjacency data and the selected node's stored coloring. It does
  not modify input, calculate a coloring, or provide graph editing.

The version-1 result interface is unchanged: vertex count, `colorable`,
`traceCount`, reconstructed `nodes`, `solutionPath`, and `solution` or null.
Computation stays separate from visualization. `backend-computation.js` sends
JSON to the API and returns that same version-1 interface; `tree-controller.js`
selects a provider before passing its result to the unchanged `tree-view.js`.

## Static hosting on GitHub Pages

Publish the contents of this frontend directory as a static site, or copy these
runtime files to a Pages deployment artifact: `index.html`, `styles.css`,
`local-solver-bundle.js`, `local-computation.js`, `backend-computation.js`,
`solver-input.js`, `tree-view.js`, and `tree-controller.js`. All asset references
are relative, so a repository subpath works. No npm build or backend is needed
for deployment or Local Mode. Do not publish `node_modules`, `local/build`, or
the backend's virtual environment and native build directory.

For Backend Mode on Pages, host Flask separately behind a public HTTPS endpoint
and set its `ALLOWED_ORIGINS` to your Pages origin, for example
`https://your-name.github.io` (no repository path). Enter that backend's HTTPS
base URL in the frontend. Flask serves API endpoints only. Pages does not run
Python or native executables. Public hosting and HTTPS deployment were not
performed as part of this implementation.

## Independent tests and rebuilding

From `algorithm visualizer`:

```powershell
npm.cmd ci
npm.cmd test
```

With the native executable built and Flask installed, also run the complete
local frontend/API/native pipeline. From this directory in PowerShell:

```powershell
$env:BACKEND_PYTHON = (Resolve-Path '../backend/.venv/Scripts/python.exe').Path
npm.cmd run test:backend
```

On macOS/Linux use `BACKEND_PYTHON=../backend/.venv/bin/python npm run test:backend`.
This test starts its own temporary loopback backend, compares complete WASM and
native results for both examples and four custom inputs, drives both providers
through the actual controller and renderer in jsdom, and checks errors and
Local Mode after shutting down the backend. Normal `npm test` stays independent
of Python, the native build, and a running backend.

Use `npm` outside Windows. This application has its own package, lockfile, and
jsdom development dependency. Tests resolve dependencies from its own
`node_modules`; they never import the other frontend. The restored Graph
Representation Visualizer independently uses its original `npm ci` and
`npm test` commands in its own directory.

Only developers changing C++ sources, the adapter, or worker need Emscripten.
Install SDK **4.0.21** using the
[official instructions](https://emscripten.org/docs/getting_started/downloads.html).
In Windows Command Prompt:

```bat
cd C:\path\to\emsdk
emsdk install 4.0.21
emsdk activate 4.0.21
call emsdk_env.bat
cd "C:\path\to\15114-final-project\algorithm visualizer"
npm run build:local
```

On macOS/Linux, source `/path/to/emsdk/emsdk_env.sh`, change into this directory,
and run `npm run build:local`. Node.js is required; npm packages are not needed
to build. Sources come from `../computation logic`; generated assets and
intermediates stay here. Source fingerprints detect stale bundles in tests.

## Stage 4B refactor record

- **Search Tree Visualizer: 12 tests passed**, including actual shipped WASM,
  both fixtures, custom partial coloring at size 32, immediate outcomes,
  validation, cancellation/errors, stale input, node inspection, zoom/pan/fit,
  a supplied 2,001-node layout, read-only graph coloring inspection, fixed
  vertex positions, and run-snapshot preservation after input edits.
- **Graph Representation Visualizer: all 28 original tests passed** independently,
  including Python export. Existing tests were not modified.
- The standalone rebuild command passed with Emscripten 4.0.21, C++17, and
  `-Wall -Wextra -Wpedantic -Werror`; it writes the browser bundle here.
- The graph frontend's five Stage 4B edits were reversed from the recorded
  patches and checked against Git, retaining each working file's newline
  convention. Seven new Stage 4B application/test files were moved here.
- Stage 4B additions outside this directory were removed: root `.gitignore`,
  `.github/workflows/stage4b-tests.yml`, and temporary `.stage4-tools`.
  No new root workflow is installed under the strict modification scope.
- Pre-existing Stage 4A changes in `.github/workflows/core-tests.yml` and
  `computation logic/search tree reconstruction` were preserved.
- A byte-level audit covers 1,291 pre-existing files outside this directory,
  including ignored graph test dependencies and untracked Stage 4A sources.
  Its baseline and final audit are retained under ignored `local/build`.
  No Stage 4B/refactor changes remain outside `algorithm visualizer`.
- The Stage 4 SPEC in this directory now requires separate applications,
  basic solver input only, independent assets/tests, and the strict restore scope.

## Limitations and unresolved verification

There are no intentional deviations from the revised Stage 4B scope. The
unchanged solver retains its entire trace and can require exponential time
and memory. WASM linear memory is capped at 512 MiB; serialized results and
eager SVG rendering consume additional memory. Huge trees can pause rendering.

Native browser interaction and visual layout remain unverified for this
refactored page. Tests execute real embedded WASM in a VM and the actual page
and scripts in jsdom, supplying worker transport and SVG geometry. They do
not replace native checks of Blob-worker policy, visual layout, or mobile
behavior. The earlier integrated page loaded from disk in Chrome, but its
interactive check could not finish when the window became unavailable.

Suggested smoke check: open this `index.html`, run both examples, inspect a
failed branch and final solution, zoom/pan/fit, and edit/rerun input. Try one
undetermined vertex for immediate success; use star edges `0 1`, `0 2`, `0 3`
and colors `[0,1,2,3]` for immediate failure.
