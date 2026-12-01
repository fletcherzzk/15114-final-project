#include "test_support.h"

using namespace search_tree_tests;

void TestSolverSuccessAfterBacktracking() {
    Graph graph;
    graph.n = 5;
    AddEdge(graph, 0, 2);
    AddEdge(graph, 1, 3);
    AddEdge(graph, 2, 3);
    AddEdge(graph, 0, 4);
    AddEdge(graph, 2, 4);
    AddEdge(graph, 3, 4);
    const Coloring initial;
    // Solver execution belongs to the caller, never to reconstruction.
    const SolveResult result = Solve_3_COL(graph, initial, true);
    CHECK(result.colorable);
    const SearchTree tree = BuildAndCheckInputs(graph, initial, result);
    CheckTransitions(tree, result);
    CHECK(tree.nodes.size() == 10);
    CHECK(tree.nodes[0].children == std::vector<std::size_t>({1, 6}));
    CHECK(tree.nodes[1].children == std::vector<std::size_t>({2, 4}));
    CHECK(tree.solution_path == std::vector<std::size_t>({0, 6, 7, 8, 9}));
    CHECK(SameColoring(tree.nodes[9].coloring, Coloring{{1, 2, 2, 1, 3}}));
    CHECK(SameColoring(tree.nodes[9].coloring, result.coloring));
}

void TestSolverFailureBeyondPathCapacity() {
    // Reuse the existing solver's three isolates + K4 fixture. Its 147
    // transitions exercise repeated vector expansion and multi-level POPs.
    Graph graph;
    graph.n = 7;
    for (int first = 3; first < graph.n; ++first) {
        for (int second = first + 1; second < graph.n; ++second) {
            AddEdge(graph, first, second);
        }
    }
    const Coloring initial;
    const SolveResult result = Solve_3_COL(graph, initial, true);
    CHECK(!result.colorable);
    CHECK(result.trace.size() == 147);
    const SearchTree tree = BuildAndCheckInputs(graph, initial, result);
    CheckTransitions(tree, result);
    CHECK(tree.nodes.size() == 148);
    CHECK(tree.nodes[0].children == std::vector<std::size_t>({1, 50, 99}));
    CHECK(tree.solution_path.empty());

    // Independently check each parent's expected depth without a path array.
    // Every selected vertex follows the fixed solver ordering, starting at 1.
    for (std::size_t i = 1; i < tree.nodes.size(); ++i) {
        std::size_t ancestor = tree.nodes[i].parent;
        int parent_depth = 0;
        while (ancestor != 0) {
            ancestor = tree.nodes[ancestor].parent;
            ++parent_depth;
        }
        CHECK(parent_depth == tree.nodes[i].vertex - 1);
    }
}

int main() {
    TestSolverSuccessAfterBacktracking();
    TestSolverFailureBeyondPathCapacity();
    std::cout << "Reconstruction integration tests: 2 passed\n";
}
