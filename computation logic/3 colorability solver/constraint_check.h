#ifndef SEQUENTIAL_3_COL_CONSTRAINT_CHECK_H
#define SEQUENTIAL_3_COL_CONSTRAINT_CHECK_H

#include "solver_types.h"

namespace sequential_3_col {

// Preconditions: valid graph and partial coloring, vertex is active and
// undetermined, and candidate_color is in [1, 3]. No input validation is done.
bool HasConflict(const Graph& graph, const Coloring& coloring,
                 int vertex, int candidate_color);

}  // namespace sequential_3_col

#endif
