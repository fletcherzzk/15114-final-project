// Stage 4B integration only: input validation, public calls, and serialization.
// The computational modules are included and compiled without modification.
#include <sstream>
#include <string>

#include "../../computation logic/3 colorability solver/sequential_solver.h"
#include "../../computation logic/search tree reconstruction/search_tree.h"

namespace {
std::string output;

void WriteColors(std::ostringstream& json,
                 const sequential_3_col::Coloring& coloring, int n) {
    json << '[';
    for (int i = 0; i < n; ++i) {
        if (i != 0) json << ',';
        json << coloring.colors[i];
    }
    json << ']';
}
}

// Wire input: n, n*n row-major adjacency entries, then n initial colors.
// The returned string remains owned here until the next call.
extern "C" const char* solve_graph(const int* values, int length) {
    using namespace sequential_3_col;
    if (values == nullptr || length < 1 || values[0] < 1 ||
        values[0] > kMaxVertices) return "{\"error\":\"Invalid vertex count.\"}";
    Graph graph;
    graph.n = values[0];
    if (length != 1 + graph.n * graph.n + graph.n)
        return "{\"error\":\"Invalid input dimensions.\"}";
    Coloring initial;
    for (int i = 0; i < graph.n; ++i) {
        initial.colors[i] = values[1 + graph.n * graph.n + i];
        if (initial.colors[i] < 0 || initial.colors[i] > 3)
            return "{\"error\":\"Colors must be integers from 0 to 3.\"}";
        for (int j = 0; j < graph.n; ++j) {
            const int edge = values[1 + i * graph.n + j];
            if ((edge != 0 && edge != 1) || (i == j && edge != 0) ||
                edge != values[1 + j * graph.n + i])
                return "{\"error\":\"Expected a simple undirected graph.\"}";
            graph.adjacency[i][j] = edge;
        }
    }
    // Enforce the public solver's valid-partial-assignment precondition.
    // This is boundary validation, not a coloring search.
    for (int i = 0; i < graph.n; ++i) {
        for (int j = i + 1; j < graph.n; ++j) {
            if (graph.adjacency[i][j] == 1 && initial.colors[i] != 0 &&
                initial.colors[i] == initial.colors[j])
                return "{\"error\":\"Initial coloring has a conflicting edge. Reset or change its colors before solving.\"}";
        }
    }
    const SolveResult result = Solve_3_COL(graph, initial, true);
    const auto tree = search_tree_reconstruction::BuildSearchTree(graph, initial, result);
    std::ostringstream json;
    json << "{\"version\":1,\"n\":" << graph.n
         << ",\"colorable\":" << (result.colorable ? "true" : "false")
         << ",\"traceCount\":" << result.trace.size() << ",\"nodes\":[";
    for (std::size_t i = 0; i < tree.nodes.size(); ++i) {
        if (i != 0) json << ',';
        const auto& node = tree.nodes[i];
        json << "{\"parent\":" << node.parent << ",\"vertex\":" << node.vertex
             << ",\"color\":" << node.candidate_color << ",\"children\":[";
        for (std::size_t j = 0; j < node.children.size(); ++j) {
            if (j != 0) json << ',';
            json << node.children[j];
        }
        json << "],\"coloring\":";
        WriteColors(json, node.coloring, graph.n);
        json << '}';
    }
    json << "],\"solutionPath\":[";
    for (std::size_t i = 0; i < tree.solution_path.size(); ++i) {
        if (i != 0) json << ',';
        json << tree.solution_path[i];
    }
    json << "],\"solution\":";
    if (result.colorable) WriteColors(json, result.coloring, graph.n);
    else json << "null";
    json << '}';
    output = json.str();
    return output.c_str();
}
