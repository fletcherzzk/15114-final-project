# Stage 4C backend

Run all commands below from the repository root unless a command explicitly
changes directory. Requirements: a C++17 compiler, Python 3.10+ and Flask.
Node.js and the frontend's npm dependencies are needed only for frontend tests.
The server never serves frontend files.

## Compile the native executable

Windows: open an **x64 Native Tools Command Prompt for Visual Studio**, change
to the repository root, then run:

```bat
if not exist backend\build mkdir backend\build
cl /nologo /std:c++17 /EHsc /W4 /WX /utf-8 /Fobackend\build\ /Febackend\build\solver.exe ^
  backend\native_main.cpp ^
  "algorithm visualizer\local\solver_bridge.cpp" ^
  "computation logic\3 colorability solver\constraint_check.cpp" ^
  "computation logic\3 colorability solver\sequential_solver.cpp" ^
  "computation logic\search tree reconstruction\search_tree.cpp"
```

Linux (GCC or substitute `clang++`):

```sh
mkdir -p backend/build
g++ -std=c++17 -Wall -Wextra -Wpedantic -Werror \
  backend/native_main.cpp \
  "algorithm visualizer/local/solver_bridge.cpp" \
  "computation logic/3 colorability solver/constraint_check.cpp" \
  "computation logic/3 colorability solver/sequential_solver.cpp" \
  "computation logic/search tree reconstruction/search_tree.cpp" \
  -o backend/build/solver
```

No Emscripten or npm packages are needed for this build. Both builds link the
existing adapter as a separate translation unit. No computational files change.

The executable also works without Flask. It reads one request from standard
input: `n`, then `n*n` row-major adjacency entries, then `n` initial colors,
separated by whitespace. End the input with EOF. It writes the existing JSON
result to stdout; errors go to stderr (adapter validation errors also return
JSON). Exit codes are 0 success, 1 execution/limit setup failure, 2 invalid
input, and 3 memory/result limit exceeded. For one undetermined vertex:

```powershell
'1 0 0' | .\backend\build\solver.exe
```

```sh
printf '1 0 0\n' | backend/build/solver
```

Expected: `colorable: true`, one root with coloring `[1]`, zero transitions,
and `solutionPath: [0]`.

## Start the backend and frontend

Windows PowerShell:

```powershell
py -3 -m venv backend/.venv
.\backend\.venv\Scripts\python.exe -m pip install -r backend/requirements.txt
.\backend\.venv\Scripts\python.exe -m flask --app backend.app:create_app run --host 127.0.0.1 --port 5000
```

Linux:

```sh
python3 -m venv backend/.venv
backend/.venv/bin/python -m pip install -r backend/requirements.txt
backend/.venv/bin/python -m flask --app backend.app:create_app run --host 127.0.0.1 --port 5000
```

In a second terminal, serve **only the frontend**:

```powershell
py -3 -m http.server 5174 --bind 127.0.0.1 --directory "algorithm visualizer"
```

On Linux replace `py -3` with `python3`. Open <http://127.0.0.1:5174>.

- **Local Mode** (default): runs the included C++ WebAssembly bundle in a
  browser worker. No backend, network access, compiler, or npm install needed.
  You can also open `algorithm visualizer/index.html` directly from disk.
- **Backend Mode**: enter `http://127.0.0.1:5000` as the backend base URL. The
  frontend POSTs inputs to Flask, which starts the native executable with
  `subprocess.run`. No C++ executes in the browser in this mode.
- In either mode, edit vertex count, edge list, and initial coloring; press
  **Run current graph**, or select either fixture and **Load and run example**.
  Click nodes to inspect coloring, zoom/pan, and fit the tree as before.
- Cancel preserves the last completed tree. It kills a local worker; in Backend
  Mode it aborts the HTTP request. Server computation may continue until it
  finishes or hits the server's deadline. Graph edits during a run use the
  captured input and retain the existing stale-result notices.

The modes share the unchanged `tree-view.js`, including layout, node inspection,
success-path styling, zoom, and pan. The version-1 result interface is unchanged.

## API and limits

`POST /api/solve`, `Content-Type: application/json`:

```json
{"n":2,"adjacency":[[0,1],[1,0]],"colors":[0,0]}
```

The backend independently checks dimensions, integer types (including rejecting
JSON booleans as integers), ranges, simple undirected edges, and conflicts in
the initial partial coloring. It does not search or reconstruct trees in Python.
The unchanged adapter validates again and calls `Solve_3_COL(..., true)` then
`BuildSearchTree()`, serializing the same result as Local Mode.

Responses contain `version`, `n`, `colorable`, `traceCount`, `nodes`,
`solutionPath`, and `solution`. Noncolorability is a successful HTTP 200 result,
not an API error. Errors use `{"error":"message"}`:

| Status | Meaning |
| --- | --- |
| 400 | Malformed JSON, graph, or initial coloring |
| 403 | Frontend origin not allowed |
| 413 | Request exceeds 32 KiB |
| 415 | Request is not JSON |
| 422 | Native memory or serialized-result limit exceeded |
| 502 | Native failure, invalid/incompatible output, or oversized response |
| 503 | Executable unavailable or both computation slots occupied |
| 504 | Native computation exceeded 10 seconds; child killed and reaped |

Every native process installs a **256 MiB hard memory limit** before invoking
the adapter: Windows uses a Job Object committed-memory cap, Linux uses
`setrlimit(RLIMIT_AS)` for address space. It refuses to compute if this cannot
be installed. This bounds trace, tree, and serialization allocations without
changing solver internals. These OS memory metrics differ; near the cap the
same input may succeed on one OS and exceed the limit on another.

The native wrapper limits serialized output to 8 MiB. Flask also checks output
size and accepts at most two simultaneous computations per Flask worker
process; excess requests fail immediately. The native binary is trusted and
fixed by server configuration, never selected by request input. It receives
no command shell or user-built command strings.

`SOLVER_EXECUTABLE` can override the binary path. `ALLOWED_ORIGINS` is a
comma-separated list of exact frontend origins; defaults allow
`http://127.0.0.1:5174`, `http://localhost:5174`, and the `null` origin for disk
pages. CORS headers are present on allowed-origin errors as well as success,
and `OPTIONS /api/solve` handles preflight. These are server environment
variables, set **before starting Flask**. For example:

```powershell
$env:ALLOWED_ORIGINS = 'https://your-name.github.io,http://127.0.0.1:5174'
```

```sh
export ALLOWED_ORIGINS='https://your-name.github.io,http://127.0.0.1:5174'
```

For GitHub Pages, publish the frontend's static runtime files separately and
host Flask behind an HTTPS endpoint using a production WSGI host. Configure the
Pages **origin**, with no repository path, and enter the backend's HTTPS base
URL in the frontend. The supplied Flask command is for local development.
See the [frontend README](../algorithm%20visualizer/README.md) for the asset list.

## Tests

Build the executable first. Windows PowerShell, from the repository root:

```powershell
.\backend\.venv\Scripts\python.exe -m unittest discover -s backend/tests -v
$env:BACKEND_PYTHON = (Resolve-Path 'backend/.venv/Scripts/python.exe').Path
Set-Location 'algorithm visualizer'
npm.cmd ci
npm.cmd test
npm.cmd run test:backend
```

Linux:

```sh
backend/.venv/bin/python -m unittest discover -s backend/tests -v
cd "algorithm visualizer"
npm ci
npm test
BACKEND_PYTHON=../backend/.venv/bin/python npm run test:backend
```

The live test starts a loopback Flask server on an available port, executes
the shipped WASM for Local Mode, and uses real HTTP and native subprocesses
for Backend Mode. It compares every node, coloring, relationship, DFS order,
solution, and path for both solver fixtures plus single-vertex, complete
partial-coloring, immediate-failure, and 32-vertex custom graphs. It also drives
the actual frontend controller and shared renderer in jsdom, comparing SVGs,
checks CORS preflight and invalid coloring, and verifies Local Mode after the
backend shuts down. No running external service is required for these tests.

## Implementation report

Significant choices:

- Reuse `algorithm visualizer/local/solver_bridge.cpp` unchanged, compiled into
  a thin native stdin/stdout wrapper. This avoids a second C++ adapter, JSON
  parser dependency, or any duplication of solver/reconstruction algorithms.
- Use a small API-only Flask application with standard-library `subprocess`,
  explicit Python validation, CORS, timeouts, and concurrency limits. Native
  memory limits keep resource handling outside the computational modules.
- Add one frontend provider and mode/URL controls. Preserve the existing local
  integration, generated bundle, version-1 result, renderer, and solver tests.
- Keep normal frontend tests independent of Flask and native builds; provide
  a separate explicit `test:backend` command for the live integration test.

Added files:

- `backend/.gitignore`, `requirements.txt`, `native_main.cpp`, `app.py`, and
  this `README.md`.
- `backend/tests/test_backend.py`, `backend/tests/serve_for_tests.py`.
- `algorithm visualizer/backend-computation.js`.
- `algorithm visualizer/tests/backend-workspace.cjs`,
  `backend-computation.test.cjs`, `backend-integration.cjs`.

Modified files:

- `algorithm visualizer/index.html`, `styles.css`, `tree-controller.js`,
  `package.json`, and `README.md`.

Git confirms no changes to `computation logic`, the Graph Representation
Visualizer, existing tests, local integration/bundle, or shared renderer. The
Stage 4 SPEC and `development trace.md` already had user changes at the start;
those edits were preserved. No workflow or other project files were changed.

Validation on Windows with MSVC 2019 C++17 `/W4 /WX`, Python 3.13, and Flask 3.1.3:

- Backend/native boundary suite: **10 tests passed**, including real memory,
  response-size, and timeout limits, invalid inputs, CORS, failures, and busy slots.
- Native standalone requests: both fixtures, custom graphs, malformed wire
  inputs, conflicting partial assignments, and real memory exhaustion passed.
- Backend: **9 tests passed**, covering both examples, custom inputs, independent
  validation, malformed requests, CORS, unavailable/crashing executables, invalid
  and oversized output, concurrency, actual timeout, and actual memory limit.
- Frontend: **14 tests passed**, including all 12 existing tests and new provider,
  shared-renderer, mode-switch, failure, and cancellation coverage.
- Live frontend/HTTP/Flask/native pipeline: **1 test passed** over six inputs,
  with exact result and rendered SVG equivalence between modes.
- Graph Representation Visualizer: **28 original tests passed** independently.
- Existing C++ suites: constraint **2**, solver **9**, reconstruction **4**
  (six manual fixtures), and solver/reconstruction integration **2** passed.

Initial test runs encountered sandbox restrictions on child-process creation
and package installation; reruns with the required execution access passed.
Two new test-harness bugs (a non-bubbling synthetic click and waiting twice for
the test server's exit) were fixed; all final automated checks pass.

Unresolved verification and limitations:

- Native interactive browser smoke testing was attempted but unavailable:
  browser access host was offline and native control could not attach to the
  minimized Chrome window after recovery. The full live workflow is verified
  using the actual frontend scripts in jsdom, with real HTTP and C++ processes;
  native browser layout and Blob-worker policies remain unverified here.
- Linux memory-limit code and the GCC command are supplied but were not executed
  in this Windows session. No GitHub Pages publication or public HTTPS backend
  deployment was performed.
- The unchanged solver retains an exponential trace. Backend limits may reject
  valid large inputs; Local Mode retains its existing 512 MiB WASM cap and
  rendering limitations. Backend cancellation stops waiting on the client and
  relies on the server's deadline to bound remaining computation.
- The native browser smoke test could not run: the browser access host was
  unavailable, and the native Chrome window stayed minimized after recovery.
  The complete local HTTP/native workflow passed in jsdom, but native browser
  interaction, visual layout, and public Pages/HTTPS behavior remain unverified.

There are no intentional deviations from Stage 4C. The Linux build and memory
limit branch are provided but were not executed on this Windows machine.

There are no intentional deviations from Stage 4C. The Graph Representation
Visualizer, computational modules, adapter, generated WASM, renderer, existing
tests, and workflows are unchanged. The Stage 4 SPEC and `development trace.md`
already contained user changes before this task; those changes were preserved.
