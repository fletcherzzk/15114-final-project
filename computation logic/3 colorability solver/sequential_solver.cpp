#include "sequential_solver.h"

#include "constraint_check.h"

namespace sequential_3_col {

int SelectUndeterminedVertex(const Coloring& coloring, int n) {
    for (int vertex = 0; vertex < n; ++vertex) {
        if (coloring.colors[vertex] == 0) {
            return vertex;
        }
    }
    return n;
}

SolveResult Solve_3_COL(const Graph& graph, const Coloring& initial_coloring,
                       bool record_trace) {
    SolveResult result; // This is a struct containing all information that we need 
                        // Including true or false/ coloring and trace record
    Coloring current_coloring = initial_coloring;

    //check that if the graph is entirely uncolored
    //break symmetry by give the first vertex a color
    // Actually, we don't really need this part
    // because we can input set first vertex to 1 in initial_coloring when we start searching 
    bool all_undetermined = true;
    for (int vertex = 0; vertex < graph.n; ++vertex) {
        if (initial_coloring.colors[vertex] != 0) {
            all_undetermined = false;
        }
    }
    if (all_undetermined) {
        current_coloring.colors[0] = 1;
    }

    // The pointer always names the next free slot.
    // Search state is separate
    // from saved parents; no active frame's coloring is changed in place. (immutable)
    // At least one vertex is already determined (input or symmetry breaking),
    // so at most n - 1 parent frames can be active in this 32-frame memory.
    // this is an important trait, which allows us to know how big the frame should be 
    StackFrame call_stack[kMaxVertices];
    int stack_pointer = 0;
    int current_vertex = SelectUndeterminedVertex(current_coloring, graph.n);
    int candidate_color = 1;

    while (true) {

        // Success state
        if (current_vertex == graph.n) {
            result.colorable = true;
            result.coloring = current_coloring;
            return result;
        }
        
        // POP state
        if (candidate_color > 3) {
            if (stack_pointer == 0) {
                return result;
            }

            // POP: restore the parent by value, then advance its candidate.
            // The saved frame and all earlier trace entries stay unchanged.
            --stack_pointer;
            const StackFrame& parent = call_stack[stack_pointer];
            current_coloring = parent.coloring;
            current_vertex = parent.vertex;
            candidate_color = parent.candidate_color + 1;
            continue;
        }

        //Check state for checking candidate color
        if (HasConflict(graph, current_coloring, current_vertex,
                        candidate_color)) {
            ++candidate_color;
            continue;
        }

        // PUSH: save the unmodified parent before entering the child.
        call_stack[stack_pointer].coloring = current_coloring;
        call_stack[stack_pointer].vertex = current_vertex;
        call_stack[stack_pointer].candidate_color = candidate_color;

        if (record_trace) {
            // Trace storage alone grows dynamically. This value copy owns its
            // coloring even after the normal stack slot is reused on POP.
            TraceEntry entry;
            entry.frame = call_stack[stack_pointer];
            entry.stack_depth = stack_pointer;
            result.trace.push_back(entry);
        }
        ++stack_pointer;

        // A child owns a complete coloring copy; only its selected entry
        // changes. The graph remains shared through its const reference.
        Coloring child_coloring = current_coloring;
        child_coloring.colors[current_vertex] = candidate_color;
        current_coloring = child_coloring;
        current_vertex = SelectUndeterminedVertex(current_coloring, graph.n);
        candidate_color = 1;
    }
}

}  // namespace sequential_3_col
