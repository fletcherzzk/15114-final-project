# sequential algorithm design

## Problem Definition: 3-Colorability with Partial Assignment (this is the minimum subproblem)
The function header should be Solve_3_COL(G,C)

### Graph Representation G

- Use an n × n two-dimensional array to represent an undirected graph with n vertices.
- An entry of 1 indicates the existence of an edge between two vertices.
- An entry of 0 indicates the absence of an edge.
- The adjacency matrix must be symmetric.
- All diagonal entries must be 0.

### Coloring Representation C

- Use a one-dimensional array of length n to represent the current coloring state.
- Each array index corresponds to a vertex.
- 0 represents an undetermined color.
- 1, 2, and 3 represent the three available colors.


## Higher level implementation Idea
-Design the algorithm with inherent parallelism and future FPGA implementation in mind from the beginning, but implement it using sequential execution at this stage.

-Do not introduce actual multithreading yet. Operations that are inherently parallelizable should be executed sequentially while preserving their underlying computational structure and data independence.

-The goal is to reuse the same algorithmic logic in future parallel software and FPGA implementations without fundamentally redesigning the algorithm.

## Implementation details:


### Constraint Check : whether choosing this color works

bool conflict = false;

for (int i = 0; i < n; i++) {
    bool local_conflict =
        (A[u][i] == 1) && (C[i] == color);

    conflict = conflict | local_conflict;
}

return conflict;

(map + reduce structure, easy to translate to hardware.)



###  Search and Backtracking

- Select an undetermined vertex u.
- Attempt to assign each of the three available colors to vertex u.
- For each candidate color, perform a constraint check.
- If the constraint check detects a conflict, skip the candidate color.
- Otherwise, assign the candidate color to vertex u and recursively solve the resulting subproblem.
- If the recursive call succeeds, return the solution immediately.
- If the recursive call fails, discard the child coloring array and attempt the next candidate color using the original coloring array.
- If all three candidate colors fail, return failure.

#### Immutable data
- Treat both the input graph G and the input coloring array C as immutable within each solver call.
- Share the original graph G across recursive calls without copying or modifying it.
- When generating a recursive subproblem, create a complete copy of the current coloring array C.

In the case that we are using hardware, we need to implement a call stack using memory. 
The call stack should be a memory component with an address for empty stack location stored as "Stackposition variable"
For each recursive call store: 
1. Current Coloring: the coloring array
2. Current vertex : the vertex that we are looking at.
3. Candidate color attempted: the color that we have already tried (searched)
These should be stored in array, which is well-paritioned.
When we make a new recursive call, push the previous information(one array) into the call stack, increment call stack memory address variable by 1.

IMPORTANT!!!! 
- IF we look at the states pushed into the call stack in order, we get a search tree, which can visualize the search process.
- By recording the PUSH and POP operations in order, we can reconstruct the explored search tree and visualize the search process. Recording failed constraint checks additionally allows us to visualize pruned branches.


FSM states:
SELECT -> Finding next uncolored vertex
Check -> Check candidate color
Push -> save the current subproblem (push to call stack) 
Pop -> return to the last subproblem (pop the call stack)
Next_color -> try the next color
Success -> solution found
Failure -> no solution
