# Chromatic graph representation lab

Open `index.html` in a modern browser. No build, runtime installation, internet connection, or backend is needed. For a localhost preview, run this command **from this directory** and visit <http://127.0.0.1:5173>:

```powershell
py -3 -m http.server 5173 --bind 127.0.0.1
```

## Using the workspace

- Set **Vertices** to an integer from 1 to 32, then press Enter or leave the field. The +/− buttons also resize the graph. Increasing preserves data; decreasing permanently removes vertices outside the range.
- Click a matrix entry to toggle an edge. Adjacency entries toggle 0/1; editable orthogonal entries toggle `*`/1. Locked entries cannot be edited. `*` is displayed for integer 2.
- Change a vertex color with the coloring dropdowns, subset membership bits, or the graph’s right-click palette. A click/tap or keyboard activation of a graph vertex also opens the palette.
- Drag vertices to arrange them; **Fit view** restores a circular layout. Conflicting edges are dashed red, and conflicting assignments remain allowed.
- **Export graph** opens a preview with representation and format selectors. Copy the content or download a `.json`, `.cpp`, or `.py` file.

The example has six vertices, seven edges, and a partial manual coloring. **Load example** restores it; **Clear edges** preserves colors, and **Reset colors** preserves edges.

## Significant design decisions

- `graph-state.js` owns the symmetric adjacency matrix and the integer coloring array. Orthogonal entries and all three binary subsets are derived from that state. This avoids independently mutable copies drifting apart.
- Matrix entries are direct toggle buttons because the editable values are binary choices. Diagonals and the upper orthogonal triangle are displayed as locked cells.
- The graph uses SVG with labeled, draggable circles. For more than 16 vertices, a minimum-width canvas with scrolling keeps labels separated on narrow screens. Matrix and array regions scroll independently; the page stacks panels on smaller screens.
- Conflicts are detected only to display feedback. There is no coloring search, solver, backend request, or computation-library dependency.
- This is a buildless application with local styles, scripts, and no remote assets. `jsdom` is a development dependency used only for tests.
- JSON exports use `{ n, adjacency, colors }` or `{ n, orthogonal, subset1, subset2, subset3 }`. C++ exports use mutable `int` arrays with explicit literal dimensions and `const int n`; Python exports use ordinary integer lists with the same names. No solver-specific interface was assumed by the spec.
- Clipboard failure selects the preview and supplies a manual copy shortcut. Graph state lasts for the current page session; persistence and import were not specified.

## Verification

Install test dependencies and run the suite:

```powershell
npm.cmd ci
npm.cmd test
```

The automated suite checks the real graph model and executes `app.js` against the actual HTML in jsdom. Native browser facilities (dialog opening, clipboard, download navigation, and SVG coordinate conversion) are simulated in DOM tests.

| Spec requirements | Verification |
| --- | --- |
| Simple undirected graphs; integer n from 1–32; no self-loops or duplicate edges | Model tests at every size, seeded edits, rejection tests, unique edge counts |
| Increase preserves edges/colors and adds isolated, undetermined vertices | Model tests plus UI resizing from 6 to 32 |
| Decrease discards vertices and incident data | Model tests plus UI sequence 32 → 1 → 32 |
| Symmetric binary adjacency with zero diagonal | Invariant checks and editing through both triangles |
| Ternary orthogonal structure; integer 2 displayed as `*`; lower triangle only | Invariant checks, locked cell checks, UI edits in both directions |
| Row orthogonality if and only if adjacency | Independently tested across every row pair and column after seeded edits at all sizes |
| Integer colors and three exclusive binary membership arrays | Model invariants, all color values, subset assignment/removal UI tests |
| Node-link diagram with vertex labels and a single line per edge | DOM rendering/count checks, vertex labels, node colors, and drag/fit checks |
| Readability through 32 vertices | Geometry checks for non-overlapping circles/in-bounds labels; responsive scrolling implemented; real-browser visual review pending |
| Immediate synchronization from either matrix or any coloring interface | DOM interaction tests verify both matrices, colors, subsets, edge lines, and node fills together |
| Custom right-click palette with four options and current selection | Cancelled context-menu event, all four choices, current indicator, selection/outside/Escape dismissal, keyboard entry |
| Conflicting assignments remain allowed | Model tests and UI tests verify stored assignments and dashed conflicting edges |
| Both representations in JSON, C++, and Python | All six combinations round-trip against model data; Python executes directly; C++ dimensions/initializers checked structurally |
| Integer 2 in exports; readable output; no export mutation | Export tests at 1, 6, and 32 vertices; model and DOM snapshots |
| Clipboard copy and file download | Exact copied text and downloaded Blob contents/filenames checked for all six combinations; copy-refusal fallback tested |
| Frontend-only scope | No backend/solver/computation-library files added or modified; no network calls in application code |

### Deviations and unresolved verification

No intentional functional deviations from `graph_visualize_SPEC.md`.

Real-browser visual and native clipboard/download checks could not be completed in this session. Browser automation ended because the Windows tool could not determine the active Chrome URL with sufficient confidence; the browser access host was also unavailable. Consequently, layout appearance, native context-menu suppression, real clipboard permissions, and native file saving still need a manual browser smoke check. jsdom tests cover their application-side logic but do not replace that check. No C++ compiler was available, so C++ declarations were validated structurally rather than compiled.

Suggested manual smoke check: open the page at desktop and phone widths, edit both matrices, right-click a node and select each color, resize to 32, scroll all panels, and copy/download each export format. Reload restores the example.
