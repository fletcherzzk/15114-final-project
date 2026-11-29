#include "../constraint_check.h"
#include "test_support.h"

using namespace sequential_3_col_tests;

void TestConflictsAtEitherEndOfActiveStorage() {
    Graph graph;
    graph.n = kMaxVertices;
    AddEdge(graph, 1, 0);
    AddEdge(graph, 1, 31);
    Coloring coloring;
    coloring.colors[0] = 1;
    coloring.colors[31] = 3;
    const Graph original_graph = graph;
    const Coloring original_coloring = coloring;

    CHECK(HasConflict(graph, coloring, 1, 1));
    CHECK(HasConflict(graph, coloring, 1, 3));
    CHECK(!HasConflict(graph, coloring, 1, 2));
    CHECK(SameGraph(graph, original_graph));
    CHECK(SameColoring(coloring, original_coloring));
}

void TestNonNeighborsUndeterminedAndInactiveEntries() {
    Graph graph;
    graph.n = 4;
    AddEdge(graph, 1, 0);
    AddEdge(graph, 1, 2);
    Coloring coloring;
    coloring.colors[0] = 1;
    coloring.colors[3] = 2;  // Same color is allowed on a non-neighbor.

    // Inactive storage is deliberately nonzero and must be ignored.
    graph.adjacency[1][31] = 1;
    coloring.colors[31] = 2;
    CHECK(HasConflict(graph, coloring, 1, 1));
    CHECK(!HasConflict(graph, coloring, 1, 2));
    CHECK(!HasConflict(graph, coloring, 1, 3));
}

int main() {
    TestConflictsAtEitherEndOfActiveStorage();
    TestNonNeighborsUndeterminedAndInactiveEntries();
    std::cout << "Constraint tests: 2 passed\n";
}
