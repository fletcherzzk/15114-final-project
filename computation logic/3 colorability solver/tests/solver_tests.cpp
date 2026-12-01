#include <cstddef>

#include "../sequential_solver.h"
#include "test_support.h"

using namespace sequential_3_col_tests;

//Verifier for NP problems, cool!
// This is general and Do not depend on implementation!
void CheckCompleteColoring(const Graph& graph, const Coloring& initial,
                           const Coloring& complete) {
    for (int vertex = 0; vertex < graph.n; ++vertex) {
        CHECK(complete.colors[vertex] >= 1);
        CHECK(complete.colors[vertex] <= 3);
        if (initial.colors[vertex] != 0) {
            CHECK(complete.colors[vertex] == initial.colors[vertex]);
        }
        for (int neighbor = 0; neighbor < graph.n; ++neighbor) {
            if (graph.adjacency[vertex][neighbor] == 1) {
                CHECK(complete.colors[vertex] != complete.colors[neighbor]);
            }
        }
    }
}

// The rest parts requires specific implementation
// The test logics are really really intact and good 
// But the implementation detail constraints are there

// AI written
// These tests are logically sound and provide strong coverage
// of the current solver design.
//
// However, beyond general solution verification, many tests
// rely on specific algorithmic behaviors, including vertex
// ordering, candidate color ordering, symmetry breaking,
// and exact trace history.
//
// Therefore, they are intentionally strict and may require
// updates if the search algorithm changes in the future.


// Every fixture runs with tracing both enabled and disabled. Validate inputs
// after EACH execution, so the second run cannot hide mutation from the first.
// This function checks data structure use
// Make sure that we have immutable data structure with correct trace
SolveResult SolveAndCheckBothModes(const Graph& graph, const Coloring& initial,
                                  bool expected_colorable) {
    const Graph original_graph = graph;
    const Coloring original_coloring = initial;
    const SolveResult traced = Solve_3_COL(graph, initial, true);
    CHECK(traced.colorable == expected_colorable);
    CHECK(SameGraph(graph, original_graph));
    CHECK(SameColoring(initial, original_coloring));

    const SolveResult untraced = Solve_3_COL(graph, initial, false);
    CHECK(untraced.colorable == expected_colorable);
    CHECK(untraced.trace.empty());
    CHECK(SameGraph(graph, original_graph));
    CHECK(SameColoring(initial, original_coloring));
    CHECK(SameColoring(traced.coloring, untraced.coloring));

    if (expected_colorable) {
        CheckCompleteColoring(graph, initial, traced.coloring);
        CheckCompleteColoring(graph, initial, untraced.coloring);
    }
    return traced;
}

//Checks whether trace is correct
void CheckTraceEntry(const TraceEntry& entry, const Coloring& parent,
                     int vertex, int candidate_color, int stack_depth) {
    CHECK(SameColoring(entry.frame.coloring, parent));
    CHECK(entry.frame.vertex == vertex);
    CHECK(entry.frame.candidate_color == candidate_color);
    CHECK(entry.stack_depth == stack_depth);
}

//This make sure that everything is correct even when we skip a vertex
//This is a bit too strict, but works
void TestVertexSelection() {
    Coloring coloring;
    coloring.colors[0] = 3;
    coloring.colors[2] = 1;
    CHECK(SelectUndeterminedVertex(coloring, 4) == 1);

    coloring.colors[1] = 2;
    coloring.colors[3] = 3;
    // Inactive zero entries must not be selected.
    CHECK(SelectUndeterminedVertex(coloring, 4) == 4);
}

// Very very good test cases
// This requires: deep backtracking, symmetry breaking
// And the graph is simple
void TestColorableGraphWithBacktracking() {
    /*
    Complete active adjacency matrix (n = 5):
    int adjacency[5][5] = {
        {0, 0, 1, 0, 1},
        {0, 0, 0, 1, 0},
        {1, 0, 0, 1, 1},
        {0, 1, 1, 0, 1},
        {1, 0, 1, 1, 0}
    };

    Expected final coloring from Solve_3_COL (n = 5):
    int colors[5] = {
        1, 2, 2, 1, 3
    };
    */
    Graph graph;
    graph.n = 5;
    AddEdge(graph, 0, 2);
    AddEdge(graph, 1, 3);
    AddEdge(graph, 2, 3);
    AddEdge(graph, 0, 4);
    AddEdge(graph, 2, 4);
    AddEdge(graph, 3, 4);
    const Coloring initial;
    const SolveResult result = SolveAndCheckBothModes(graph, initial, true);
    const Coloring expected = {{1, 2, 2, 1, 3}};
    CHECK(SameColoring(result.coloring, expected));

    // Both branches at vertex 2 under vertex 1 = 1 fail. Restoring the
    // original parent lets vertex 1 = 2 succeed. Each row is a parent PUSH,
    // not a child snapshot. Exact rows check chronology, depth, and retention
    // of older snapshots after normal stack slots have been reused.
    CHECK(result.trace.size() == 9);
    CheckTraceEntry(result.trace[0], Coloring{{1, 0, 0, 0, 0}}, 1, 1, 0);
    CheckTraceEntry(result.trace[1], Coloring{{1, 1, 0, 0, 0}}, 2, 2, 1);
    CheckTraceEntry(result.trace[2], Coloring{{1, 1, 2, 0, 0}}, 3, 3, 2);
    CheckTraceEntry(result.trace[3], Coloring{{1, 1, 0, 0, 0}}, 2, 3, 1);
    CheckTraceEntry(result.trace[4], Coloring{{1, 1, 3, 0, 0}}, 3, 2, 2);
    CheckTraceEntry(result.trace[5], Coloring{{1, 0, 0, 0, 0}}, 1, 2, 0);
    CheckTraceEntry(result.trace[6], Coloring{{1, 2, 0, 0, 0}}, 2, 2, 1);
    CheckTraceEntry(result.trace[7], Coloring{{1, 2, 2, 0, 0}}, 3, 1, 2);
    CheckTraceEntry(result.trace[8], Coloring{{1, 2, 2, 1, 0}}, 4, 3, 3);
}

// Really good counterexample, wonderful
void TestNonColorableClique() {
    /*
    Complete active adjacency matrix (n = 4):
    int adjacency[4][4] = {
        {0, 1, 1, 1},
        {1, 0, 1, 1},
        {1, 1, 0, 1},
        {1, 1, 1, 0}
    };

    No valid complete coloring exists.
    */
    Graph graph;
    graph.n = 4;
    for (int first = 0; first < graph.n; ++first) {
        for (int second = first + 1; second < graph.n; ++second) {
            AddEdge(graph, first, second);
        }
    }
    const Coloring initial;
    const SolveResult result = SolveAndCheckBothModes(graph, initial, false);
    CHECK(result.trace.size() == 4);
    CheckTraceEntry(result.trace[0], Coloring{{1, 0, 0, 0}}, 1, 2, 0);
    CheckTraceEntry(result.trace[1], Coloring{{1, 2, 0, 0}}, 2, 3, 1);
    CheckTraceEntry(result.trace[2], Coloring{{1, 0, 0, 0}}, 1, 3, 0);
    CheckTraceEntry(result.trace[3], Coloring{{1, 3, 0, 0}}, 2, 2, 1);
}

//Checks subprobelm (Not changing color when symmetry breaking is not needed)
void TestExtendablePartialColoring() {
    /*
    Complete active adjacency matrix (n = 3):
    int adjacency[3][3] = {
        {0, 1, 0},
        {1, 0, 1},
        {0, 1, 0}
    };

    Expected final coloring from Solve_3_COL (n = 3):
    int colors[3] = {
        1, 3, 2
    };
    */
    Graph graph;
    graph.n = 3;
    AddEdge(graph, 0, 1);
    AddEdge(graph, 1, 2);
    const Coloring initial = {{0, 0, 2}};
    const SolveResult result = SolveAndCheckBothModes(graph, initial, true);
    const Coloring expected = {{1, 3, 2}};
    CHECK(SameColoring(result.coloring, expected));

    // An existing color at vertex 2 prevents symmetry breaking at vertex 0.
    // Vertex 0 must be assigned through a recorded PUSH from an uncolored 0.
    CHECK(result.trace.size() == 2);
    CheckTraceEntry(result.trace[0], initial, 0, 1, 0);
    CheckTraceEntry(result.trace[1], Coloring{{1, 0, 2}}, 1, 3, 1);
}

//A graph that is itself coloring, but a bad initial coloring is given
void TestNonExtendablePartialColoring() {
    /*
    Complete active adjacency matrix (n = 4):
    int adjacency[4][4] = {
        {0, 1, 1, 1},
        {1, 0, 0, 0},
        {1, 0, 0, 0},
        {1, 0, 0, 0}
    };

    No valid complete coloring exists.
    */
    Graph graph;
    graph.n = 4;
    AddEdge(graph, 0, 1);
    AddEdge(graph, 0, 2);
    AddEdge(graph, 0, 3);
    // The leaves are not adjacent, so this is a valid partial coloring, but
    // their three different colors leave no available color for the center.
    const Coloring initial = {{0, 1, 2, 3}};
    const SolveResult result = SolveAndCheckBothModes(graph, initial, false);
    CHECK(result.trace.empty());  // All candidates conflict; no PUSH occurs.
}

void TestSingleVertexAndInactiveStorage() {
    /*
    Complete active adjacency matrix (n = 1):
    int adjacency[1][1] = {
        {0}
    };

    Expected final coloring from Solve_3_COL (n = 1):
    int colors[1] = {
        1
    };
    */
    Graph graph;
    graph.n = 1;
    Coloring initial;
    // These are outside the logical graph and coloring. They must not block
    // symmetry breaking, count as an edge, or be selected as active vertices.
    graph.adjacency[0][31] = 1;
    initial.colors[31] = 3;
    const SolveResult result = SolveAndCheckBothModes(graph, initial, true);
    Coloring expected = initial;
    expected.colors[0] = 1;
    CHECK(SameColoring(result.coloring, expected));
    CHECK(result.trace.empty());
}

void TestAlreadyCompleteColoring() {
    /*
    Complete active adjacency matrix (n = 3):
    int adjacency[3][3] = {
        {0, 1, 1},
        {1, 0, 1},
        {1, 1, 0}
    };

    Expected final coloring from Solve_3_COL (n = 3):
    int colors[3] = {
        2, 3, 1
    };
    */
    Graph graph;
    graph.n = 3;
    AddEdge(graph, 0, 1);
    AddEdge(graph, 0, 2);
    AddEdge(graph, 1, 2);
    const Coloring initial = {{2, 3, 1}};
    const SolveResult result = SolveAndCheckBothModes(graph, initial, true);
    CHECK(SameColoring(result.coloring, initial));
    CHECK(result.trace.empty());
}

void TestMaximumVertexCount() {
    /*
    Complete active adjacency matrix (n = 32):
    int adjacency[32][32] = {
        {0, 1, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0},
        {1, 0, 1, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0},
        {0, 1, 0, 1, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0},
        {0, 0, 1, 0, 1, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0},
        {0, 0, 0, 1, 0, 1, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0},
        {0, 0, 0, 0, 1, 0, 1, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0},
        {0, 0, 0, 0, 0, 1, 0, 1, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0},
        {0, 0, 0, 0, 0, 0, 1, 0, 1, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0},
        {0, 0, 0, 0, 0, 0, 0, 1, 0, 1, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0},
        {0, 0, 0, 0, 0, 0, 0, 0, 1, 0, 1, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0},
        {0, 0, 0, 0, 0, 0, 0, 0, 0, 1, 0, 1, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0},
        {0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 1, 0, 1, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0},
        {0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 1, 0, 1, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0},
        {0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 1, 0, 1, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0},
        {0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 1, 0, 1, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0},
        {0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 1, 0, 1, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0},
        {0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 1, 0, 1, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0},
        {0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 1, 0, 1, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0},
        {0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 1, 0, 1, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0},
        {0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 1, 0, 1, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0},
        {0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 1, 0, 1, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0},
        {0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 1, 0, 1, 0, 0, 0, 0, 0, 0, 0, 0, 0},
        {0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 1, 0, 1, 0, 0, 0, 0, 0, 0, 0, 0},
        {0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 1, 0, 1, 0, 0, 0, 0, 0, 0, 0},
        {0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 1, 0, 1, 0, 0, 0, 0, 0, 0},
        {0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 1, 0, 1, 0, 0, 0, 0, 0},
        {0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 1, 0, 1, 0, 0, 0, 0},
        {0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 1, 0, 1, 0, 0, 0},
        {0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 1, 0, 1, 0, 0},
        {0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 1, 0, 1, 0},
        {0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 1, 0, 1},
        {0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 1, 0}
    };

    Expected final coloring from Solve_3_COL (n = 32):
    int colors[32] = {
        1, 2, 1, 2, 1, 2, 1, 2, 1, 2, 1, 2, 1, 2, 1, 2,
        1, 2, 1, 2, 1, 2, 1, 2, 1, 2, 1, 2, 1, 2, 1, 2
    };
    */
    Graph graph;
    graph.n = kMaxVertices;
    // A path exercises checks against active vertex 31 as well as the full
    // stack depth. Only its last vertex is initially determined.
    for (int vertex = 0; vertex < graph.n - 1; ++vertex) {
        AddEdge(graph, vertex, vertex + 1);
    }
    Coloring initial;
    initial.colors[31] = 2;
    const SolveResult result = SolveAndCheckBothModes(graph, initial, true);
    CHECK(result.trace.size() == 31);
    Coloring expected_parent = initial;
    for (int vertex = 0; vertex < 31; ++vertex) {
        const int expected_color = (vertex % 2 == 0) ? 1 : 2;
        CheckTraceEntry(result.trace[vertex], expected_parent, vertex,
                        expected_color, vertex);
        expected_parent.colors[vertex] = expected_color;
    }
    CHECK(SameColoring(result.coloring, expected_parent));
}

//Testing on a deep stack, thoroughly testing call stack
void TestTraceBeyondCallStackCapacity() {
    /*
    Complete active adjacency matrix (n = 7):
    int adjacency[7][7] = {
        {0, 0, 0, 0, 0, 0, 0},
        {0, 0, 0, 0, 0, 0, 0},
        {0, 0, 0, 0, 0, 0, 0},
        {0, 0, 0, 0, 1, 1, 1},
        {0, 0, 0, 1, 0, 1, 1},
        {0, 0, 0, 1, 1, 0, 1},
        {0, 0, 0, 1, 1, 1, 0}
    };

    No valid complete coloring exists.
    */
    Graph graph;
    graph.n = 7;
    // Three isolated vertices precede a noncolorable K4. Fixed ordering must
    // explore the isolates' choices rather than skipping or reordering them.
    for (int first = 3; first < graph.n; ++first) {
        for (int second = first + 1; second < graph.n; ++second) {
            AddEdge(graph, first, second);
        }
    }
    const Coloring initial;
    const SolveResult result = SolveAndCheckBothModes(graph, initial, false);
    CHECK(result.trace.size() == 147);

    // Enumerate the known PUSH history of this fixture using explicit loops.
    // This checks EVERY retained snapshot and depth after many POPs and
    // vector growth, independently of the solver's call stack implementation.
    std::size_t entry_index = 0;
    Coloring parent;
    parent.colors[0] = 1;
    for (int first_isolate_color = 1; first_isolate_color <= 3;
         ++first_isolate_color) {
        CheckTraceEntry(result.trace[entry_index++], parent, 1,
                        first_isolate_color, 0);
        parent.colors[1] = first_isolate_color;
        for (int second_isolate_color = 1; second_isolate_color <= 3;
             ++second_isolate_color) {
            CheckTraceEntry(result.trace[entry_index++], parent, 2,
                            second_isolate_color, 1);
            parent.colors[2] = second_isolate_color;
            for (int first_clique_color = 1; first_clique_color <= 3;
                 ++first_clique_color) {
                CheckTraceEntry(result.trace[entry_index++], parent, 3,
                                first_clique_color, 2);
                parent.colors[3] = first_clique_color;
                for (int second_clique_color = 1; second_clique_color <= 3;
                     ++second_clique_color) {
                    if (second_clique_color == first_clique_color) {
                        continue;
                    }
                    CheckTraceEntry(result.trace[entry_index++], parent, 4,
                                    second_clique_color, 3);
                    parent.colors[4] = second_clique_color;
                    // Colors 1 + 2 + 3 sum to 6, leaving exactly one unused
                    // color for the third vertex of this clique.
                    const int third_clique_color =
                        6 - first_clique_color - second_clique_color;
                    CheckTraceEntry(result.trace[entry_index++], parent, 5,
                                    third_clique_color, 4);
                    parent.colors[4] = 0;
                }
                parent.colors[3] = 0;
            }
            parent.colors[2] = 0;
        }
        parent.colors[1] = 0;
    }
    CHECK(entry_index == result.trace.size());
}

int main() {
    TestVertexSelection();
    TestColorableGraphWithBacktracking();
    TestNonColorableClique();
    TestExtendablePartialColoring();
    TestNonExtendablePartialColoring();
    TestSingleVertexAndInactiveStorage();
    TestAlreadyCompleteColoring();
    TestMaximumVertexCount();
    TestTraceBeyondCallStackCapacity();
    std::cout << "Solver tests: 9 passed (8 graph fixtures in both trace modes)\n";
}
