#include "test_support.h"

using namespace search_tree_tests;

void TestManualChainAtMaximumDepth() {
    Graph graph;
    graph.n = kMaxVertices;
    for (int vertex = 0; vertex < graph.n - 1; ++vertex) {
        AddEdge(graph, vertex, vertex + 1);
    }
    Coloring initial;
    initial.colors[31] = 2;
    SolveResult result;
    result.colorable = true;
    Coloring parent = initial;
    for (int vertex = 0; vertex < 31; ++vertex) {
        const int color = vertex % 2 + 1;
        AddTraceEntry(result, parent, vertex, color, vertex);
        parent.colors[vertex] = color;
    }
    result.coloring = parent;
    const SearchTree tree = BuildAndCheckInputs(graph, initial, result);
    CheckTransitions(tree, result);
    CHECK(tree.nodes.size() == 32);
    CHECK(SameColoring(tree.nodes[0].coloring, initial));
    CHECK(SameColoring(tree.nodes[31].coloring, result.coloring));
    CHECK(tree.solution_path.size() == 32);
    for (std::size_t i = 0; i < 32; ++i) {
        CHECK(tree.solution_path[i] == i);
        if (i > 0) {
            CHECK(tree.nodes[i].parent == i - 1);
        }
        if (i < 31) {
            CHECK(tree.nodes[i].children == std::vector<std::size_t>({i + 1}));
        } else {
            CHECK(tree.nodes[i].children.empty());
        }
    }
}

void TestManualMultiLevelBacktracking() {
    // Same five-vertex fixture as the existing solver tests. Depths 2 -> 1
    // and 2 -> 0 retain failed branches while replacing the active DFS path.
    Graph graph;
    graph.n = 5;
    AddEdge(graph, 0, 2);
    AddEdge(graph, 1, 3);
    AddEdge(graph, 2, 3);
    AddEdge(graph, 0, 4);
    AddEdge(graph, 2, 4);
    AddEdge(graph, 3, 4);
    Coloring initial;
    initial.colors[31] = 3;  // Inactive storage must survive every copy.
    const Coloring expected_states[] = {
        {{1, 0, 0, 0, 0}}, {{1, 1, 0, 0, 0}},
        {{1, 1, 2, 0, 0}}, {{1, 1, 2, 3, 0}},
        {{1, 1, 3, 0, 0}}, {{1, 1, 3, 2, 0}},
        {{1, 2, 0, 0, 0}}, {{1, 2, 2, 0, 0}},
        {{1, 2, 2, 1, 0}}, {{1, 2, 2, 1, 3}}
    };
    const std::size_t parents[] = {0, 0, 1, 2, 1, 4, 0, 6, 7, 8};
    const int vertices[] = {1, 2, 3, 2, 3, 1, 2, 3, 4};
    const int colors[] = {1, 2, 3, 3, 2, 2, 2, 1, 3};
    const int depths[] = {0, 1, 2, 1, 2, 0, 1, 2, 3};
    SolveResult result;
    result.colorable = true;
    for (std::size_t i = 0; i < 9; ++i) {
        Coloring parent = expected_states[parents[i + 1]];
        parent.colors[31] = 3;
        AddTraceEntry(result, parent, vertices[i], colors[i], depths[i]);
    }
    result.coloring = expected_states[9];
    result.coloring.colors[31] = 3;
    const SearchTree tree = BuildAndCheckInputs(graph, initial, result);
    CheckTransitions(tree, result);
    for (std::size_t i = 0; i < 10; ++i) {
        CHECK(tree.nodes[i].parent == parents[i]);
        Coloring expected = expected_states[i];
        expected.colors[31] = 3;
        CHECK(SameColoring(tree.nodes[i].coloring, expected));
    }
    CHECK(tree.nodes[0].children == std::vector<std::size_t>({1, 6}));
    CHECK(tree.nodes[1].children == std::vector<std::size_t>({2, 4}));
    CHECK(tree.nodes[2].children == std::vector<std::size_t>({3}));
    CHECK(tree.nodes[4].children == std::vector<std::size_t>({5}));
    CHECK(tree.solution_path == std::vector<std::size_t>({0, 6, 7, 8, 9}));
}

void TestManualFailureWithExploredBranches() {
    Graph graph;
    graph.n = 4;
    for (int first = 0; first < 4; ++first) {
        for (int second = first + 1; second < 4; ++second) {
            AddEdge(graph, first, second);
        }
    }
    const Coloring initial;
    SolveResult result;
    AddTraceEntry(result, Coloring{{1, 0, 0, 0}}, 1, 2, 0);
    AddTraceEntry(result, Coloring{{1, 2, 0, 0}}, 2, 3, 1);
    AddTraceEntry(result, Coloring{{1, 0, 0, 0}}, 1, 3, 0);
    AddTraceEntry(result, Coloring{{1, 3, 0, 0}}, 2, 2, 1);
    const SearchTree tree = BuildAndCheckInputs(graph, initial, result);
    CheckTransitions(tree, result);
    CHECK(tree.nodes.size() == 5);  // Rejected candidates never become nodes.
    CHECK(tree.nodes[0].children == std::vector<std::size_t>({1, 3}));
    CHECK(tree.nodes[1].children == std::vector<std::size_t>({2}));
    CHECK(tree.nodes[3].children == std::vector<std::size_t>({4}));
    CHECK(tree.solution_path.empty());
}

void CheckEmptyTrace(const Graph& graph, const Coloring& initial,
                     bool success, const Coloring& expected_root) {
    SolveResult result;
    result.colorable = success;
    if (success) {
        result.coloring = expected_root;
    }
    const SearchTree tree = BuildAndCheckInputs(graph, initial, result);
    CheckTransitions(tree, result);
    CHECK(tree.nodes.size() == 1);
    CHECK(tree.nodes[0].children.empty());
    CHECK(SameColoring(tree.nodes[0].coloring, expected_root));
    if (success) {
        CHECK(tree.solution_path == std::vector<std::size_t>({0}));
    } else {
        CHECK(tree.solution_path.empty());
    }
}

void TestEmptyTraces() {
    Graph single;
    single.n = 1;
    Coloring initial;
    initial.colors[31] = 3;
    Coloring expected = initial;
    expected.colors[0] = 1;
    CheckEmptyTrace(single, initial, true, expected);

    Graph triangle;
    triangle.n = 3;
    AddEdge(triangle, 0, 1);
    AddEdge(triangle, 0, 2);
    AddEdge(triangle, 1, 2);
    const Coloring complete = {{2, 3, 1}};
    CheckEmptyTrace(triangle, complete, true, complete);

    Graph star;
    star.n = 4;
    AddEdge(star, 0, 1);
    AddEdge(star, 0, 2);
    AddEdge(star, 0, 3);
    const Coloring blocked = {{0, 1, 2, 3}};
    CheckEmptyTrace(star, blocked, false, blocked);
}

int main() {
    TestManualChainAtMaximumDepth();
    TestManualMultiLevelBacktracking();
    TestManualFailureWithExploredBranches();
    TestEmptyTraces();
    std::cout << "Reconstruction tests: 4 passed (6 manual fixtures)\n";
}
