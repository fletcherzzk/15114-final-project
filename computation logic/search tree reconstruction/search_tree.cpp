#include "search_tree.h"

namespace search_tree_reconstruction {

SearchTree BuildSearchTree(
    const sequential_3_col::Graph& graph,
    const sequential_3_col::Coloring& initial_coloring,
    const sequential_3_col::SolveResult& result) {
    SearchTree tree;
    SearchTreeNode root;
    root.coloring = initial_coloring;

    // Match the solver's initial symmetry breaking, including empty traces.
    // Inactive coloring entries do not affect this decision.
    bool all_undetermined = true;
    for (int vertex = 0; vertex < graph.n; ++vertex) {
        if (initial_coloring.colors[vertex] != 0) {
            all_undetermined = false;
        }
    }
    if (all_undetermined) {
        root.coloring.colors[0] = 1;
    }
    tree.nodes.push_back(root);

    // The path array is a mapping from depth to the corresponding
    // tree node on the current DFS path.
    std::size_t path[sequential_3_col::kMaxVertices + 1] = {};
    path[0] = 0;
    int path_length = 1;

    for (std::size_t entry_index = 0; entry_index < result.trace.size();
         ++entry_index) {
        const sequential_3_col::TraceEntry& entry = result.trace[entry_index];
        const int depth = entry.stack_depth;
        const std::size_t parent_index = path[depth];

        SearchTreeNode child;
        child.parent = parent_index;
        child.vertex = entry.frame.vertex;
        child.candidate_color = entry.frame.candidate_color;
        child.coloring = entry.frame.coloring;
        child.coloring.colors[child.vertex] = child.candidate_color;

        const std::size_t child_index = tree.nodes.size();
        tree.nodes.push_back(child);
        // Use indices after push_back: vector growth may move all nodes.
        tree.nodes[parent_index].children.push_back(child_index);
        path[depth + 1] = child_index;
        // Deeper path slots are inactive. Earlier tree branches stay intact.
        path_length = depth + 2;
    }

    // The solver stops at the first solution, so its final active DFS path
    // ends at the solution. An empty successful trace selects the root alone.
    if (result.colorable) {
        for (int depth = 0; depth < path_length; ++depth) {
            tree.solution_path.push_back(path[depth]);
        }
    }
    return tree;
}

}  // namespace search_tree_reconstruction



// AI written explanation, saved for future
// HOW THE RECONSTRUCTION ALGORITHM WORKS
//
// 1. What the trace records
// Each trace entry describes one transition that the solver actually entered.
// Its frame contains the PARENT coloring, the selected vertex, and the color
// accepted for that vertex. Its stack_depth is the number of parent frames
// already on the solver's stack BEFORE that transition is pushed. Consequently,
// a trace entry at depth d creates a child at tree depth d + 1. Rejected colors
// and POP operations do not produce entries, so reconstruction neither invents
// rejected children nor needs a separate record of every backtracking step.
//
// 2. Why the root sometimes differs from initial_coloring
// Before searching, the solver fixes vertex 0 to color 1 if all active vertices
// are undetermined. This symmetry-breaking assignment is not a trace entry.
// Reconstruction therefore applies that same initial rule to a copy of the
// input coloring. If any active vertex already has a color, no such assignment
// is made. Only indices below graph.n participate in this decision; inactive
// storage entries are preserved but do not affect symmetry breaking.
//
// 3. How the path array identifies a parent
// The complete tree stores every entered subproblem, while path describes only
// the current DFS branch. path[d] is the index of the node at depth d on that
// branch, so path[0] always identifies the root. Before processing a valid entry
// at depth d, path[d] identifies the state from which the solver entered its
// next child. There is no need to search earlier nodes for a matching coloring.
// The trace must be complete and chronological for this property to hold.
//
// 4. How one child is constructed
// Read the parent index from path[d]. Copy the entry's recorded parent coloring,
// then change only the selected vertex to the recorded candidate color. Store
// this new coloring in a new node, remember its parent and incoming assignment,
// and append its index to the parent's children. Because entries are processed
// chronologically and children are appended, their order matches DFS exploration.
// Finally, assign the child's index to path[d + 1]. Copies keep the parent node,
// earlier children, and all solver input data unchanged.
//
// 5. How backtracking preserves earlier branches
// A smaller recorded depth means the solver has returned to an ancestor before
// entering another child. That ancestor is still available in path at the
// smaller depth. Replacing path[d + 1] selects the new branch, and setting
// path_length to d + 2 makes every deeper slot inactive. These older slots do
// not have to be cleared: a later descent overwrites each slot before using it
// as a parent. No previously constructed node or child link is removed.
//
// For example, consider trace depths 0, 1, 2, 0, 1. Number nodes in creation
// order, with node 0 as the root:
//   depth 0: create node 1 under node 0; active path is [0, 1].
//   depth 1: create node 2 under node 1; active path is [0, 1, 2].
//   depth 2: create node 3 under node 2; active path is [0, 1, 2, 3].
//   depth 0: create node 4 under node 0; active path is [0, 4].
//   depth 1: create node 5 under node 4; active path is [0, 4, 5].
// Nodes 1, 2, and 3 still form the earlier branch. In particular, node 5 is
// attached to node 4, even though an inactive slot previously named node 2.
//
// 6. Why indices remain valid as the tree grows
// Appending to tree.nodes can move its elements to a larger memory allocation.
// A pointer or reference to an element could then become invalid. Integer
// indices continue to name the same logical nodes because appending does not
// change their order. The implementation saves parent_index before appending
// and accesses tree.nodes[parent_index] afterward, rather than retaining a
// reference to the parent across that append. Children and path use indices
// for the same reason. Tree size may exceed the solver's stack capacity: only
// the active branch is bounded by depth, while all explored branches are kept.
//
// 7. How the successful path is identified
// On success, the solver stops as soon as it enters a complete coloring. Thus
// the last recorded child is the solution, and the active prefix of path gives
// the entire root-to-solution route. Copying that prefix into solution_path
// identifies the successful branch without marking earlier failed branches.
// On failure, solution_path stays empty. The solver may have performed more
// POPs after its last entry, so the retained path prefix is not used as a
// solution path in that case. A leaf alone does not imply success: it can be
// an incomplete coloring for which every next candidate was rejected.
//
// 8. Empty traces and the caller's responsibility
// With no entries, the reconstructed tree contains only its initial root.
// Immediate success produces solution_path [0]; immediate failure produces an
// empty solution_path. The caller must supply a result recorded with tracing
// enabled, or an equivalent manually constructed trace. A result from a search
// with recording disabled cannot generally be reconstructed: its empty trace
// does not distinguish an unrecorded search from an immediate outcome. As
// documented in the header, malformed or incomplete traces are outside this
// function's contract. Reconstruction uses the supplied result and never runs
// the solver, changes its inputs, or repeats its constraint checking.
