#include <iostream>

#include "sequential_solver.h"

int main() {
    using namespace sequential_3_col;

    Graph graph;
    graph.n = 3;
    graph.adjacency[0][1] = graph.adjacency[1][0] = 1;
    graph.adjacency[0][2] = graph.adjacency[2][0] = 1;
    graph.adjacency[1][2] = graph.adjacency[2][1] = 1;
    Coloring initial_coloring;

    const SolveResult result = Solve_3_COL(graph, initial_coloring, true);
    if (!result.colorable) {
        std::cout << "No complete 3-coloring exists.\n";
        return 1;
    }

    std::cout << "Complete coloring:";
    for (int vertex = 0; vertex < graph.n; ++vertex) {
        std::cout << ' ' << result.coloring.colors[vertex];
    }
    std::cout << "\nRecorded PUSH operations: " << result.trace.size() << '\n';
}
