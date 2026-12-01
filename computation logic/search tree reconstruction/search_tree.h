#ifndef SEARCH_TREE_RECONSTRUCTION_H
#define SEARCH_TREE_RECONSTRUCTION_H

#include <cstddef>
#include <vector>

#include "../3 colorability solver/sequential_solver.h"

namespace search_tree_reconstruction {

struct SearchTreeNode {
    sequential_3_col::Coloring coloring;
    // All links are indices into SearchTree::nodes. The root is its own parent.
    std::size_t parent = 0;
    std::vector<std::size_t> children;
    // Assignment on the incoming edge; the root has no assignment.
    int vertex = -1;
    int candidate_color = 0;
};

struct SearchTree {
    // Node 0 is the root. Other nodes follow chronological trace order.
    std::vector<SearchTreeNode> nodes;
    // Root-to-solution indices on success (including immediate success).
    // Empty on failure, so all explored branches are unsuccessful.
    std::vector<std::size_t> solution_path;
};

// Preconditions: valid solver inputs and the complete chronological trace from
// Solve_3_COL(graph, initial_coloring, true). Manual traces use the same format.
// As in the solver, inputs are trusted rather than validated. In particular,
// an empty trace must describe immediate success or immediate failure, not a
// search that ran with trace recording disabled. All inputs remain unchanged.
// This function uses solver types only; it never executes the solver.
SearchTree BuildSearchTree(
    const sequential_3_col::Graph& graph,
    const sequential_3_col::Coloring& initial_coloring,
    const sequential_3_col::SolveResult& result);

}  // namespace search_tree_reconstruction

#endif
