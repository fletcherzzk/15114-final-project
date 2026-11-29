# Sequential 3-colorability solver

This standalone C++17 implementation follows `sequential_SPEC.md` and the parent
`AGENTS.md`. It has no frontend, backend, third-party library, or threading
dependencies.

## Interface and storage

Include `sequential_solver.h` and use namespace `sequential_3_col`:

```cpp
Graph graph;
graph.n = 3;
graph.adjacency[0][1] = graph.adjacency[1][0] = 1;
Coloring initial;
initial.colors[2] = 2;
SolveResult result = Solve_3_COL(graph, initial, true);
```

`Graph` owns a 32 by 32 adjacency matrix and the active vertex count `n`.
`Coloring` owns 32 color entries. Only indices below `n` represent vertices.
Provide a structurally valid graph with `1 <= n <= 32` and a conflict-free
partial coloring; the core does not validate inputs.

`result.colorable` reports whether a complete coloring exists. On success,
`result.coloring` contains that coloring. On failure, its zero-initialized
contents have no solution meaning. `result.trace` contains chronological PUSH
records if requested, including on failure; it is empty when tracing is off.
Only active entries are part of the answer. Inactive coloring storage is copied
unchanged and does not affect any decisions.

## Implementation

- `solver_types.h`: fixed-layout graph, coloring, call-frame, and trace-entry
  types. Array-containing structs copy their storage by value.
- `constraint_check.h/.cpp`: independent per-vertex conflict comparisons and
  an OR reduction over all `n` active vertices, without early termination.
- `sequential_solver.h/.cpp`: smallest-index vertex selection, numerical color
  order, symmetry breaking only for an all-undetermined active input, and DFS
  with explicit PUSH/POP operations on a 32-frame array.
- `example.cpp`: standalone triangle example using the public interface.
- `tests/`: independently linked constraint tests and integrated solver tests,
  using a small check helper instead of a testing library.

The current coloring, saved parent frames, and child coloring are independent
values. The graph is shared by const reference. Each accepted candidate saves
the unmodified parent before creating a child coloring copy. After POP, search
resumes at the parent's next candidate. Trace depth is the stack pointer before
PUSH, with root pushes at depth zero. Symmetry breaking is not a PUSH.

The only growing storage is the approved `std::vector<TraceEntry>`. Entries own
copies of their parent frames, so reusing a normal stack slot cannot change
history. Trace entry construction and appending happen only inside the tracing branch;
the search does not consult trace contents. With tracing disabled, the solver
uses fixed-capacity search storage and does not allocate dynamic memory.

## Build and run

Run these commands from this directory. No web application is needed.

With GCC or Clang (substitute `clang++` for `g++`):

```sh
mkdir -p build
g++ -std=c++17 -Wall -Wextra -Wpedantic -Werror constraint_check.cpp tests/constraint_tests.cpp -o build/constraint_tests
./build/constraint_tests
g++ -std=c++17 -Wall -Wextra -Wpedantic -Werror constraint_check.cpp sequential_solver.cpp tests/solver_tests.cpp -o build/solver_tests
./build/solver_tests
g++ -std=c++17 -Wall -Wextra -Wpedantic -Werror constraint_check.cpp sequential_solver.cpp example.cpp -o build/sequential_example
./build/sequential_example
```

With MSVC, open an **x64 Native Tools Command Prompt**, change to this directory,
and run (create `build` only if it does not already exist):

```bat
mkdir build
cl /nologo /std:c++17 /EHsc /W4 /WX /utf-8 /Fo:build\ /Fe:build\constraint_tests.exe constraint_check.cpp tests\constraint_tests.cpp
build\constraint_tests.exe
cl /nologo /std:c++17 /EHsc /W4 /WX /utf-8 /Fo:build\ /Fe:build\solver_tests.exe constraint_check.cpp sequential_solver.cpp tests\solver_tests.cpp
build\solver_tests.exe
cl /nologo /std:c++17 /EHsc /W4 /WX /utf-8 /Fo:build\ /Fe:build\sequential_example.exe constraint_check.cpp sequential_solver.cpp example.cpp
build\sequential_example.exe
```

The core test workflow in `.github/workflows/core-tests.yml` runs the GCC commands
on every push and pull request, testing constraint checking before the solver.

## Test coverage

The two constraint tests cover conflicts at indices 0 and 31, allowed candidates,
non-neighbors, undetermined neighbors, inactive storage, and input immutability.

The solver tests cover vertex selection and eight graph fixtures: success after
backtracking, noncolorable K4, extendable and nonextendable partial colorings,
one active vertex with nonzero inactive storage, an already complete coloring,
a 32-vertex path, and isolates followed by K4 to produce a 147-entry trace.
Every graph fixture runs in both trace modes. Successful results are checked
for all edges, color ranges, and preservation of the original partial assignment.
Inputs are checked for mutation after each run. Exact expected histories check
parent snapshots, candidate order, depth, and retention across POPs. Both modes
must return the same coloring; source structure keeps trace recording separate
from all search decisions.

There are no algorithmic deviations or added optimizations. The specification
includes the approved fixed-capacity layout and dynamically growing trace.
