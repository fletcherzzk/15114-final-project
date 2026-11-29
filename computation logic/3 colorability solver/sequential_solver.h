#ifndef SEQUENTIAL_3_COL_SOLVER_H
#define SEQUENTIAL_3_COL_SOLVER_H

#include <vector>

#include "solver_types.h"

namespace sequential_3_col {

struct SolveResult {
    bool colorable = false;
    // Meaningful on success; left zero-initialized on failure.
    Coloring coloring;
    std::vector<TraceEntry> trace;
};

// Return the smallest undetermined active index, or n if all are determined.
int SelectUndeterminedVertex(const Coloring& coloring, int n);

// Preconditions: 1 <= graph.n <= 32, a valid undirected graph, and a valid
// partial assignment. The core intentionally performs no input validation.
// Both inputs are immutable. Only enabled trace recording allocates memory.
SolveResult Solve_3_COL(const Graph& graph, const Coloring& initial_coloring,
                       bool record_trace);

}  // namespace sequential_3_col

#endif
