#ifndef SEARCH_TREE_TEST_SUPPORT_H
#define SEARCH_TREE_TEST_SUPPORT_H

#include "../search_tree.h"
#include "../../3 colorability solver/tests/test_support.h"

namespace search_tree_tests {

using namespace sequential_3_col_tests;
using namespace search_tree_reconstruction;

inline void AddTraceEntry(SolveResult& result, const Coloring& parent,
                          int vertex, int color, int depth) {
    TraceEntry entry;
    entry.frame.coloring = parent;
    entry.frame.vertex = vertex;
    entry.frame.candidate_color = color;
    entry.stack_depth = depth;
    result.trace.push_back(entry);
}

inline void CheckSameResult(const SolveResult& first, const SolveResult& second) {
    CHECK(first.colorable == second.colorable);
    CHECK(SameColoring(first.coloring, second.coloring));
    CHECK(first.trace.size() == second.trace.size());
    for (std::size_t i = 0; i < first.trace.size(); ++i) {
        CHECK(SameColoring(first.trace[i].frame.coloring,
                           second.trace[i].frame.coloring));
        CHECK(first.trace[i].frame.vertex == second.trace[i].frame.vertex);
        CHECK(first.trace[i].frame.candidate_color ==
              second.trace[i].frame.candidate_color);
        CHECK(first.trace[i].stack_depth == second.trace[i].stack_depth);
    }
}

inline SearchTree BuildAndCheckInputs(const Graph& graph,
                                     const Coloring& initial,
                                     const SolveResult& result) {
    const Graph graph_before = graph;
    const Coloring initial_before = initial;
    const SolveResult result_before = result;
    SearchTree tree = BuildSearchTree(graph, initial, result);
    CHECK(SameGraph(graph, graph_before));
    CHECK(SameColoring(initial, initial_before));
    CheckSameResult(result, result_before);
    return tree;
}

// Verify every recorded transition and every edge, including retained branches.
// Exact fixture expectations below additionally test how depths select parents.
inline void CheckTransitions(const SearchTree& tree, const SolveResult& result) {
    CHECK(tree.nodes.size() == result.trace.size() + 1);
    CHECK(tree.nodes[0].parent == 0);
    CHECK(tree.nodes[0].vertex == -1);
    CHECK(tree.nodes[0].candidate_color == 0);
    std::vector<int> incoming_edges(tree.nodes.size(), 0);
    for (std::size_t parent = 0; parent < tree.nodes.size(); ++parent) {
        const std::vector<std::size_t>& children = tree.nodes[parent].children;
        for (std::size_t i = 0; i < children.size(); ++i) {
            const std::size_t child = children[i];
            CHECK(child > parent);
            CHECK(child < tree.nodes.size());
            if (i > 0) {
                CHECK(children[i - 1] < child);
            }
            CHECK(tree.nodes[child].parent == parent);
            ++incoming_edges[child];
        }
    }
    CHECK(incoming_edges[0] == 0);
    for (std::size_t i = 1; i < tree.nodes.size(); ++i) {
        CHECK(incoming_edges[i] == 1);
        const TraceEntry& entry = result.trace[i - 1];
        const SearchTreeNode& child = tree.nodes[i];
        CHECK(child.parent < i);
        CHECK(SameColoring(tree.nodes[child.parent].coloring,
                           entry.frame.coloring));
        CHECK(child.vertex == entry.frame.vertex);
        CHECK(child.candidate_color == entry.frame.candidate_color);
        for (int vertex = 0; vertex < kMaxVertices; ++vertex) {
            const int expected = vertex == entry.frame.vertex
                ? entry.frame.candidate_color : entry.frame.coloring.colors[vertex];
            CHECK(child.coloring.colors[vertex] == expected);
        }
    }
}

}  // namespace search_tree_tests

#endif
