#ifndef SEQUENTIAL_3_COL_TEST_SUPPORT_H
#define SEQUENTIAL_3_COL_TEST_SUPPORT_H

#include <cstdlib>
#include <iostream>

#include "../solver_types.h"

// Unlike assert(), these checks also run when NDEBUG is defined.
#define CHECK(condition)                                                     \
    do {                                                                     \
        if (!(condition)) {                                                  \
            std::cerr << __FILE__ << ':' << __LINE__                          \
                      << ": check failed: " << #condition << '\n';            \
            std::exit(EXIT_FAILURE);                                         \
        }                                                                    \
    } while (false)

namespace sequential_3_col_tests {

using namespace sequential_3_col;

inline void AddEdge(Graph& graph, int first, int second) {
    graph.adjacency[first][second] = 1;
    graph.adjacency[second][first] = 1;
}

// Compare physical storage as well as active entries to catch input mutation.
inline bool SameColoring(const Coloring& first, const Coloring& second) {
    for (int i = 0; i < kMaxVertices; ++i) {
        if (first.colors[i] != second.colors[i]) {
            return false;
        }
    }
    return true;
}

inline bool SameGraph(const Graph& first, const Graph& second) {
    if (first.n != second.n) {
        return false;
    }
    for (int i = 0; i < kMaxVertices; ++i) {
        for (int j = 0; j < kMaxVertices; ++j) {
            if (first.adjacency[i][j] != second.adjacency[i][j]) {
                return false;
            }
        }
    }
    return true;
}

}  // namespace sequential_3_col_tests

#endif
