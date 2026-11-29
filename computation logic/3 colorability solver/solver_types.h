#ifndef SEQUENTIAL_3_COL_SOLVER_TYPES_H
#define SEQUENTIAL_3_COL_SOLVER_TYPES_H

namespace sequential_3_col {

constexpr int kMaxVertices = 32;

struct Graph {
    int n = 0;
    int adjacency[kMaxVertices][kMaxVertices] = {};
};

struct Coloring {
    int colors[kMaxVertices] = {};
};

// These structs own their arrays. Copying a coloring copies all 32 storage
// entries by value; only the first graph.n entries represent vertices.
struct StackFrame {
    Coloring coloring;
    int vertex = 0;
    int candidate_color = 0;
};

struct TraceEntry {
    StackFrame frame;
    int stack_depth = 0;
};

}  // namespace sequential_3_col

#endif
