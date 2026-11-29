# Stage 2: Graph Representation and Visualization

## Objective

Develop a frontend-only interactive website that allows users to visualize and compare two different representations of the 3-colorability problem.

The primary functionality of the website is to accept two different matrix representations as input and visualize the corresponding graph using a traditional node-link diagram.

Both representations and the graph visualization must remain synchronized and interactive.


## Scope

- Implement this stage entirely on the frontend using JavaScript, HTML, and CSS.
- No backend communication is required.
- Do not implement automatic 3-colorability solvers at this stage.
- IMPORTANT: The AGENTS.md file located in the computation logic directory applies exclusively to the 3-colorability solvers and the  parallel computing library. Its instructions and implementation constraints do not apply to frontend development in this stage.

## Graph Constraints

- The graph must be a simple undirected graph.
- Allow the user to specify any integer number of vertices from 1 to 32.
- Vertices are indexed from 0 to n − 1.
- Self-loops are not allowed.
- Multi-edges are not allowed. At most one edge may exist between any pair of distinct vertices.
- When increasing the number of vertices, preserve
  all existing edges and color assignments.
  Newly added vertices must be isolated and
  undetermined.
- When decreasing the number of vertices, remove
  vertices whose indices are outside the new range,
  along with their incident edges and color assignments.

## Representation A: Colored Adjacency Matrix

### Graph Representation

- Use an n × n two-dimensional array to represent an undirected graph with n vertices.
- An entry of 1 indicates the existence of an edge between two vertices.
- An entry of 0 indicates the absence of an edge.
- The adjacency matrix must be symmetric.
- All diagonal entries must be 0.

### Coloring Representation

- Use a one-dimensional array of length n to represent the current coloring state.
- Each array index corresponds to a vertex.
- 0 represents an undetermined color.
- 1, 2, and 3 represent the three available colors.

## Representation B: Orthogonal Matrix

### Background information 
- In this project, two ternary row vectors are mutually orthogonal if and only if there exists
  at least one column in which one row contains 0 and the other row contains 1. Don't-care values do not introduce conflicts.

### Graph Representation

- Use an n × n two-dimensional ternary matrix.
- Use a lower triangular representation.
- All diagonal entries must be 0.
- For entries below the diagonal, use 1 if an edge exists between the corresponding vertices.
- All remaining entries must be 2, representing don't care.
- Internally represent don't-care values using the integer 2, but display them as * in the user interface.
- Two distinct row vectors must be mutually orthogonal if and only if an edge exists between their corresponding vertices.

### Coloring Representation

- Use three binary membership arrays, each of length n, to represent the three subsets. Each entry must be stored as the integer 0 or 1.
- Each array index corresponds to a vertex.
- A value of 1 indicates that the vertex belongs to the corresponding subset.
- A value of 0 indicates that the vertex does not belong to the corresponding subset.
- Each vertex may belong to at most one subset.
- A vertex that does not belong to any subset is undetermined.

## Graph Input and Editing

- Allow users to specify the number of vertices, with a maximum of 32.
- Allow users to input and modify either the adjacency matrix or the orthogonal matrix directly.
- When an off-diagonal entry in the adjacency matrix is modified, automatically update its symmetric entry.
- Only entries below the diagonal in the orthogonal matrix may be modified.
- Ensure that both matrices always satisfy their structural constraints.
- Adding an existing edge must not create a duplicate edge.

## Graph Visualization

- Visualize the graph using a traditional node-link diagram.
- Represent each vertex as a circle labeled with its vertex index.
- Represent each undirected edge as a single line connecting the corresponding vertices.
- Display the current coloring state using three visually distinct colors.
- Display undetermined vertices using a neutral color.
- Ensure that the visualization remains readable for graph sizes up to 32 vertices.
- Update the graph visualization immediately when either matrix or the coloring state is modified.

## Interactive Color Editing

Allow users to modify the color of any vertex through three different interfaces:

1. Right-clicking the corresponding vertex directly in the graph visualization.
2. Modifying the corresponding entry in the coloring array of Representation A.
3. Modifying the corresponding membership entries in the subset arrays of Representation B.

When a vertex is right-clicked:

- Display a custom color palette near the selected vertex instead of the browser's default context menu.
- Provide four options: Color 1, Color 2, Color 3, and Undetermined.
- Visually indicate the current color of the selected vertex.
- Allow the user to select a color directly from the palette.
- Immediately update the vertex color, the coloring array, and all three subset arrays after a selection.
- Close the color palette after a selection is made or when the user clicks outside the palette.

When a vertex is assigned to a subset in Representation B, automatically remove it from the other two subsets.

Allow users to create coloring states containing conflicts. Do not automatically reject a color assignment merely because adjacent vertices have the same color.

## Bidirectional Synchronization

- Both representations must always describe the same graph and coloring state.
- Changes to the adjacency matrix must immediately update the orthogonal matrix and the graph visualization.
- Changes to the orthogonal matrix must immediately update the adjacency matrix and the graph visualization.
- Changes to the coloring array must immediately update the subset arrays and vertex colors in the graph visualization.
- Changes to the subset arrays must immediately update the coloring array and vertex colors in the graph visualization.
- Changes to vertex colors through the graph visualization must immediately update both case representations.
- Maintain a single source of truth for the underlying graph structure and coloring state.



## Export Functionality

- Allow users to export the current graph and coloring state.
- Allow users to select which representation to export:
  - Representation A: Adjacency matrix and coloring array.
  - Representation B: Orthogonal matrix and three subset membership arrays.
- Support three export formats:
  - JSON: Structured JSON data.
  - C++: Valid C++ array declarations and initializations.
  - Python: Valid Python list declarations and initializations.
- Ensure that the exported C++ and Python data can be directly used in solver implementations and test cases without manual modification.
- Export don't-care values as the integer 2 rather than the visual symbol *.
- Keep the exported data readable and properly formatted.
- Allow users to copy the exported content to the clipboard or download it as a file.
- Exporting data must not modify the current graph or coloring state.

## Keyboard Editing and Graph Interaction (updated requirements)

The following requirements define the keyboard editing and graph interaction behavior.

- Display both matrices as two-dimensional list-like arrays, with outer brackets, bracketed rows, comma-separated entries, and visible row/column indices.
- Entries must be directly editable by keyboard. Adjacency off-diagonal entries accept only integer 0 or 1; valid edits immediately update the symmetric entry, the orthogonal matrix, and the graph.
- Only lower-triangle orthogonal entries are editable. Accept 1 for an edge and integer 2 or the display symbol * for don't care. Normalize 2 to * for display. Zero is permitted only on the locked diagonal. All upper-triangle entries remain locked at *.
- Reject invalid matrix input without modifying the shared graph state. Mark invalid drafts; restore the last valid value on leaving the field. Escape restores the last valid value.
- The coloring array in Representation A uses keyboard-editable numerical fields accepting only integers 0?3. Valid changes immediately update all three membership arrays and vertex colors. Invalid drafts never alter the coloring state.
- Right-click opens the vertex color palette. Ordinary left-click must neither open the palette nor change a color. Keyboard palette activation remains available for accessibility.
- Ctrl + left-click selects the first endpoint of an edge and visibly highlights that vertex. Ctrl + left-click on a second, distinct vertex adds the edge and immediately synchronizes both matrices. Clicking the same endpoint cannot create a self-loop; adding an existing edge cannot create duplicates. Complete the selection after a valid second endpoint, including an existing edge. Escape cancels selection; resizing or loading the example also clears selection.
- Preserve dragging, manual coloring, conflict acceptance, exports, and all other unaffected functionality.
- Increase font sizes and use darker text throughout the interface, including matrix entries, coloring fields, help text, and labels. Preserve responsive scrolling through 32 vertices.
