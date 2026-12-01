# Stage 4A: Search tree reconstruction

`BuildSearchTree(graph, initial_coloring, result)` reconstructs an existing
chronological solver trace. The caller runs `Solve_3_COL(..., true)` first.
The module includes the original solver headers and does not call or link
solver functions. It contains only computational tree reconstruction.

Node 0 is the initial coloring after the solver's symmetry breaking: vertex 0
is set to 1 only when all active vertices were undetermined. Existing partial
assignments and all inactive storage entries are preserved. Each trace entry
adds exactly one child by copying its recorded parent coloring and applying
its vertex assignment. Rejected candidates do not appear in the trace or tree.

Nodes and children are stored in chronological DFS exploration order. Parent,
child, and path entries are vector indices, which stay valid when node storage
expands. The required fixed path array maps each active depth to its node;
backtracking overwrites the next path entry and makes deeper entries inactive
without deleting any nodes. The root is its own parent and has vertex -1 and
candidate color 0 because it has no incoming assignment.

`solution_path` contains the active root-to-solution indices when the solver
succeeds. Nodes outside this path belong to unsuccessful explored branches.
On failure the path is empty. Empty traces produce one root; immediate success
selects that root, and immediate failure leaves the solution path empty.

Inputs follow the existing solver's preconditions and are immutable. A manual
trace must use the same parent snapshots and stack depths as a traced solve.
Malformed or incomplete traces are outside the interface contract; the solver
result has no flag that distinguishes disabled recording from a truly empty
trace. Reconstruction does not validate graphs or rerun constraint checks.

Only essential standard containers (`std::vector`) and explicit loops/arrays
are used. There are no third-party dependencies. The provided reconstruction
instructions from `algorithm visualizer/AGENTS.md` are copied here unchanged.

## Tests

From this directory, with a C++17 compiler:

```sh
mkdir -p build
g++ -std=c++17 -Wall -Wextra -Wpedantic -Werror search_tree.cpp tests/search_tree_tests.cpp -o build/search_tree_tests
./build/search_tree_tests
g++ -std=c++17 -Wall -Wextra -Wpedantic -Werror search_tree.cpp "../3 colorability solver/constraint_check.cpp" "../3 colorability solver/sequential_solver.cpp" tests/solver_integration_tests.cpp -o build/solver_integration_tests
./build/solver_integration_tests
```

On Windows, use a Visual Studio x64 Native Tools command prompt in this
directory:

```bat
mkdir build
cl /nologo /std:c++17 /EHsc /W4 /WX /Fobuild\ /Febuild\search_tree_tests.exe search_tree.cpp tests\search_tree_tests.cpp
build\search_tree_tests.exe
cl /nologo /std:c++17 /EHsc /W4 /WX /Fobuild\ /Febuild\solver_integration_tests.exe search_tree.cpp "..\3 colorability solver\constraint_check.cpp" "..\3 colorability solver\sequential_solver.cpp" tests\solver_integration_tests.cpp
build\solver_integration_tests.exe
```

The independent suite uses six manual fixtures without linking solver sources:
a maximum-depth chain, multi-level backtracking with success, an exhausted K4,
and three empty-trace cases. It checks full coloring storage, input immutability,
exact ancestry, retained branches, DFS child order, and successful paths. Two
integration tests reuse the existing solver's successful backtracking fixture
and its 147-entry failure fixture. Existing solver test helpers are included
without modifying any solver files. Both suites are added to the existing
GitHub Actions workflow, alongside all existing checks.
