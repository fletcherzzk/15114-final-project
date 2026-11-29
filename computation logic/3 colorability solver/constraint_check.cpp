#include "constraint_check.h"

namespace sequential_3_col {

bool HasConflict(const Graph& graph, const Coloring& coloring,
                 int vertex, int candidate_color) {
    bool conflict = false;

    // Independent per-vertex comparisons followed by an OR reduction.
    // Examine every active vertex even after a conflict has been found.
    for (int i = 0; i < graph.n; ++i) {
        const bool local_conflict =
            (graph.adjacency[vertex][i] == 1) &&
            (coloring.colors[i] == candidate_color);
        conflict = conflict | local_conflict;
    }

    return conflict;
}

}  // namespace sequential_3_col
