# Stage 3: Sequential Algorithm Design

## 1. Problem Definition: 3-Colorability with Partial Assignment

The solver should determine whether a valid complete 3-coloring exists given a graph and a partial coloring assignment.

This problem definition also serves as the fundamental recursive subproblem, although recursion will be implemented using an explicit call stack rather than native recursive function calls.

The main solver interface should be:

Solve_3_COL(G, C, record_trace)

### 1.1 Graph Representation G

- Use fixed-capacity 32 × 32 adjacency matrix storage and an active vertex count `n` to represent an undirected graph with n vertices.
- The logical adjacency matrix is n × n: only rows and columns with indices in `[0, n)` participate in algorithmic operations. Inactive storage must not affect the search.
- Support graphs containing 1 to 32 vertices.
- An entry of 1 indicates the existence of an edge between two vertices.
- An entry of 0 indicates the absence of an edge.
- The logical n × n adjacency matrix must be symmetric.
- All n active diagonal entries must be 0.
- The graph structure remains immutable throughout the search process.

### 1.2 Coloring Representation C

- Use a fixed-capacity one-dimensional array of length 32 to store the current coloring state.
- Its logical length is n: only entries with indices in `[0, n)` represent vertices and participate in algorithmic operations.
- Each active array index corresponds to a vertex.
- 0 represents an undetermined color.
- 1, 2, and 3 represent the three available colors.
- All previously determined colors in the original input must be preserved.
- An array whose n active entries contain only zeros represents the original 3-colorability problem without any partial assignment. Inactive entries do not affect symmetry breaking.

### 1.3 Input Preconditions

- Assume that the input graph satisfies all structural constraints.
- Assume that the input coloring array is a valid partial coloring without existing coloring conflicts.
- Do not implement initial input validation in the core solver.
(Because FPGA input should be an entirely uncolored valid graph)

### 1.4 Output and Trace Recording

The main solver interface should be:

`Solve_3_COL(G, C, record_trace)`

- `G` represents the input graph.
- `C` represents the initial coloring state.
- `record_trace` is a Boolean parameter indicating whether search trace recording is enabled.
- Return whether a valid complete coloring exists under the given partial assignment.
- If a solution exists, also return one valid complete coloring.
- Finding all possible solutions is NOT required.
- If trace recording is enabled, return the Trace Stack regardless of whether a solution is found.
- If trace recording is disabled, return an empty Trace Stack and do not record any search history in the search process.

## 2. Higher-Level Implementation Idea

- Design the algorithm with inherent parallelism and future FPGA implementation in mind from the beginning, but implement it using sequential execution at this stage.
- Do not introduce actual multithreading yet. Operations that are inherently parallelizable should be executed sequentially while preserving their underlying computational structure and data independence.
- The goal is to reuse the same algorithmic logic in future parallel software and FPGA implementations without fundamentally redesigning the algorithm.
- The code structure should facilitate translation into hardware components.
- Use sequential depth-first search (DFS) with backtracking and parallel-oriented constraint checking, which is nevertheless executed sequentially at this stage.
- Keep the search logic and constraint-checking logic separate.

## 3. Search Algorithm

### 3.1 Symmetry Breaking

- If all n active entries of the original input coloring array contain only zeros, assign Color 1 to vertex 0 before starting the search.
- Do not apply this symmetry-breaking rule when the original input already contains determined colors.

### 3.2 Vertex Selection

- Select the undetermined vertex with the smallest index.
- Follow a fixed vertex ordering throughout the search process.
- Do not introduce heuristic-based vertex ordering at this stage.

### 3.3 Search and Backtracking

- Select an undetermined vertex u.
- Attempt to assign each of the three available colors to vertex u in numerical order.
- For each candidate color, perform a constraint check.
- If the constraint check detects a conflict, skip the candidate color.
- Otherwise, generate a new coloring state by assigning the candidate color to vertex u and enter the resulting subproblem.
- If the subproblem has no solution, backtrack to the parent subproblem and attempt the next candidate color.
- Implement recursive descent and backtracking using the explicit call stack described below.

### 3.4 Termination Conditions

- If all vertices have been assigned a color without violating any coloring constraints, terminate the entire search and return success together with the complete coloring.
- If all three candidate colors for the current vertex fail, backtrack to the parent subproblem.
- If all possible assignments have been exhausted and no parent subproblem remains (call stack empty), terminate the entire search and return failure.

## 4. Constraint Checking

Given a graph G, the current coloring array C, an undetermined vertex u, and a candidate color, determine whether assigning the candidate color to vertex u introduces a coloring conflict.

The constraint check consists of two computational operations:

- Independently determine whether each vertex is adjacent to vertex u and has the same color as the candidate color.
- Perform an OR reduction over all comparison results to determine whether any conflict exists.

The sequential implementation should follow the computational logic below:

    bool conflict = false;

    for (int i = 0; i < n; i++) {
        bool local_conflict =
            (G[u][i] == 1) && (C[i] == color);

        conflict = conflict | local_conflict;
    }

    return conflict;

- Return true if a conflict exists and false otherwise.
- Do not use early termination within the constraint-checking loop.
- Preserve the underlying map-reduce computational structure.
- Do not construct intermediate neighbor lists or use filtering operations, as they are unnecessary for determining whether a conflict exists.
- Each local conflict check must be independent of the other local conflict checks, allowing future parallel execution.

## 5. Explicit Call Stack and State Management

### 5.1 Call Stack Representation

- Implement DFS and backtracking using an explicit call stack instead of native recursive function calls.
- Use a fixed-size array of exactly 32 frames to implement the normal call stack.
- Do not use an existing stack library to manage the search stack.
- Each stack frame must contain:
  - The current coloring array.
  - The current vertex index.
  - The candidate color being attempted.
- Maintain an explicit stack pointer that indicates the next available stack memory address.
- The call stack must support graphs containing up to 32 vertices.

### 5.2 State Management

#### Immutable data !!!
- Treat the original input graph G and coloring array C as immutable.
- Share the original graph G across all subproblems without copying or modifying it.
- Each subproblem must have an independent coloring state to facilitate future parallel execution.
- When generating a child subproblem, create a complete copy of the current coloring array.
- Copying a fixed-capacity coloring value copies its storage independently; inactive entries remain storage only and must not influence algorithmic decisions.
- Modify only the selected vertex's color in the new coloring array.
- Never modify the original input coloring array or the saved coloring states in active stack frames.

### 5.3 PUSH Operation

When entering a child subproblem:

- Store the current coloring array, current vertex index, and current candidate color in a stack frame.
- Write the stack frame to the memory location indicated by the stack pointer.
- Increment the stack pointer by 1.
- Generate the new coloring state and continue searching within the child subproblem.

### 5.4 POP Operation

When the current subproblem has no solution:

- If the call stack is empty, terminate the search and return failure.
- Otherwise, decrement the stack pointer by 1.
- Retrieve the parent stack frame from the corresponding memory location.
- Restore the parent's coloring state, current vertex index, and candidate color.
- Resume the parent subproblem by attempting the next candidate color.
- If no candidate colors remain, continue backtracking.

### 5.5 Hardware Compatibility and Future Visualization

- Keep PUSH and POP operations explicit and understandable to facilitate future FPGA implementation.
- Keep stack memory, stack pointer, and current search state clearly distinguishable.
- Design the stack operations so that the search process can be recorded and visualized in the future.
- An explicit finite state machine is not required for the software implementation.


### 5.6 Append-Only Trace Stack and Search History

- Maintain a separate data structure called the Trace Stack to record the search history for future algorithm visualization.
- Use `std::vector` for this append-only Trace Stack, since its size depends on the total number of explored subproblems.
- Trace recording must be controlled by the Boolean parameter `record_trace`.
- If trace recording is enabled, whenever a stack frame is pushed onto the normal call stack, create an independent copy of that stack frame and append it to the Trace Stack.
- Each trace entry must contain:
  - The coloring array.
  - The current vertex index.
  - The candidate color being attempted.
  - The current stack depth before the PUSH operation, which is the value of the stack pointer before it is incremented.
- Preserve all trace entries in chronological order.
- Never pop, overwrite, or modify previously recorded entries in the Trace Stack.
- POP operations on the normal call stack must not remove entries from the Trace Stack.
- Unlike the normal call stack, the Trace Stack must not be limited to 32 entries, since the total number of explored subproblems may be much larger than the maximum recursion depth.
- The Trace Stack must not affect the search decisions, search order, or correctness of the solver.
- Return the Trace Stack when the search terminates, regardless of whether a solution is found.
- When trace recording is disabled, do not copy or append stack frames to the Trace Stack, avoiding unnecessary tracing overhead during performance benchmarking.
- The recorded information should be sufficient to reconstruct the explored search tree for future visualization.
- Recording candidate colors rejected by constraint checking is not required at this stage.

## 6. Implementation Constraints

- Use C++ for the entire solver.
- Keep the core search state independent of dynamic memory allocation: the graph, coloring states, and normal call stack use fixed-capacity storage. Only enabled Trace Stack recording may grow dynamically.
- Follow the instructions specified in AGENTS.md in the computation logic directory.
- The solver must be independently compilable, executable, and testable locally.
- Do not introduce frontend or backend functionality at this stage.
- Do not introduce actual parallel execution at this stage.
- Do not replace the specified search algorithm or introduce additional algorithmic optimizations without explicit approval.



## 7. Testing

Include a small and readable test suite covering:

- A graph that is 3-colorable.
- A graph that is not 3-colorable.
- A valid partial coloring that can be extended into a valid complete coloring.
- A valid partial coloring that cannot be extended into a valid complete coloring.
- Constraint-checking correctness.

Verify that:

- Graphs at the supported boundaries n = 1 and n = 32 work correctly.
- Inactive adjacency and coloring storage does not affect algorithmic decisions.
- Every successful result satisfies all graph coloring constraints.
- Every successful result preserves the original partial assignment.
- The original input graph and coloring array remain unchanged after execution.
- The call stack correctly supports recursive descent and backtracking.
- The Trace Stack correctly records PUSH operations in chronological order when trace recording is enabled.
- Each trace entry contains the correct stack depth.
- POP operations do not modify previously recorded trace entries.
- The Trace Stack remains empty when trace recording is disabled.
- Enabling or disabling trace recording does not change the search order or the solver's result.

Reuse existing test cases to verify trace recording whenever possible rather than introducing unnecessary additional test cases.
