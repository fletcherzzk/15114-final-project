/* Presentation only. Receives already reconstructed nodes and solutionPath. */
(function () {
  'use strict';
  const ns = 'http://www.w3.org/2000/svg';
  const graphColors = ['#d1d5db', '#f2b35a', '#64c4bb', '#a28ae8'];
  function element(tag, attributes, text) {
    const node = document.createElementNS(ns, tag);
    for (const [key, value] of Object.entries(attributes)) node.setAttribute(key, value);
    if (text !== undefined) node.textContent = text;
    return node;
  }
  class SearchTreeView {
    constructor(svg, inspector) {
      this.svg = svg;
      this.inspector = inspector;
      this.layer = element('g', {});
      svg.append(this.layer);
      this.camera = { x: 0, y: 0, width: 1000, height: 520 };
      this.drag = null;
      svg.addEventListener('click', event => {
        if (this.moved) { this.moved = false; return; }
        const node = event.target.closest('[data-tree-node]');
        if (node) this.select(Number(node.dataset.treeNode));
      });
      svg.addEventListener('keydown', event => {
        const node = event.target.closest('[data-tree-node]');
        if (node && ['Enter', ' '].includes(event.key)) {
          event.preventDefault(); this.select(Number(node.dataset.treeNode));
        } else if (['ArrowLeft', 'ArrowRight', 'ArrowUp', 'ArrowDown'].includes(event.key)) {
          event.preventDefault();
          const c = this.camera;
          c.x += (event.key === 'ArrowLeft' ? -1 : event.key === 'ArrowRight' ? 1 : 0) * c.width / 8;
          c.y += (event.key === 'ArrowUp' ? -1 : event.key === 'ArrowDown' ? 1 : 0) * c.height / 8;
          this.updateCamera();
        }
      });
      svg.addEventListener('wheel', event => {
        event.preventDefault();
        const rect = svg.getBoundingClientRect();
        this.zoom(event.deltaY < 0 ? 0.8 : 1.25,
          (event.clientX - rect.left) / rect.width, (event.clientY - rect.top) / rect.height);
      }, { passive: false });
      svg.addEventListener('pointerdown', event => {
        if (event.button !== 0) return;
        this.moved = false;
        const node = event.target.closest('[data-tree-node]');
        this.drag = { id: event.pointerId, x: event.clientX, y: event.clientY, camera: { ...this.camera }, node: node ? Number(node.dataset.treeNode) : null };
        svg.setPointerCapture(event.pointerId);
      });
      svg.addEventListener('pointermove', event => {
        if (!this.drag || event.pointerId !== this.drag.id) return;
        const dx = event.clientX - this.drag.x, dy = event.clientY - this.drag.y;
        if (Math.hypot(dx, dy) < 4 && !this.moved) return;
        this.moved = true;
        const rect = svg.getBoundingClientRect();
        this.camera.x = this.drag.camera.x - dx * this.camera.width / rect.width;
        this.camera.y = this.drag.camera.y - dy * this.camera.height / rect.height;
        this.updateCamera();
      });
      const finish = event => {
        if (this.drag?.id !== event.pointerId) return;
        // Pointer capture retargets the browser's click to the SVG surface.
        // Remember the original node so an ordinary tap still inspects it.
        if (event.type === 'pointerup' && !this.moved && this.drag.node !== null) this.select(this.drag.node);
        if (svg.hasPointerCapture(event.pointerId)) svg.releasePointerCapture(event.pointerId);
        this.drag = null;
      };
      svg.addEventListener('pointerup', finish);
      svg.addEventListener('pointercancel', finish);
      // Keep viewBox and pointer coordinates aligned at every viewport aspect ratio.
      svg.setAttribute('preserveAspectRatio', 'none');
      window.addEventListener('resize', () => this.fit());
    }
    show(tree, input) {
      this.tree = tree;
      // Keep the graph from this run, independent of later input edits.
      this.graph = input ? { n: input.n, adjacency: input.adjacency.map(row => row.slice()) } : null;
      if (this.graph) {
        const radius = Math.max(100, this.graph.n * 52 / (2 * Math.PI));
        this.graphSize = Math.max(360, Math.ceil(radius * 2 + 96));
        const center = this.graphSize / 2;
        // Positions depend only on vertex indices, never on a node's coloring.
        this.graphPositions = Array.from({ length: this.graph.n }, (_, vertex) => {
          const angle = -Math.PI / 2 + vertex * 2 * Math.PI / this.graph.n;
          return this.graph.n === 1 ? { x: center, y: center }
            : { x: center + radius * Math.cos(angle), y: center + radius * Math.sin(angle) };
        });
      }
      this.solution = new Set(tree.solutionPath);
      this.layer.replaceChildren();
      // These widths describe drawing space only. All ancestry and colorings
      // come directly from C++; children retain their recorded DFS order.
      const widths = Array(tree.nodes.length).fill(1);
      for (let i = tree.nodes.length - 1; i >= 0; i--) {
        if (tree.nodes[i].children.length) widths[i] = tree.nodes[i].children.reduce((sum, child) => sum + widths[child], 0);
      }
      const positions = Array(tree.nodes.length);
      const lefts = Array(tree.nodes.length).fill(0);
      positions[0] = { x: widths[0] * 80, y: 55 };
      for (let i = 0; i < tree.nodes.length; i++) {
        let left = lefts[i];
        for (const child of tree.nodes[i].children) {
          lefts[child] = left;
          positions[child] = { x: left + widths[child] * 80, y: positions[i].y + 95 };
          left += widths[child] * 160;
        }
      }
      const edges = element('g', { class: 'tree-edges' });
      const nodes = element('g', { class: 'tree-nodes' });
      this.nodeElements = [];
      tree.nodes.forEach((node, i) => {
        const p = positions[i];
        if (i > 0) {
          const parent = positions[node.parent];
          edges.append(element('path', {
            d: `M${parent.x},${parent.y + 20} V${(parent.y + p.y) / 2} H${p.x} V${p.y - 20}`,
            class: this.solution.has(i) ? 'tree-edge solution' : 'tree-edge unsuccessful'
          }));
        }
        const label = i === 0 ? 'Initial state' : `v${node.vertex} = ${node.color}`;
        const group = element('g', {
          transform: `translate(${p.x},${p.y})`, 'data-tree-node': i,
          class: `tree-node ${this.solution.has(i) ? 'solution' : 'unsuccessful'}`,
          role: 'button', tabindex: '0', 'aria-label': `Node ${i}: ${label}. ${this.solution.has(i) ? 'Solution path' : 'Unsuccessful explored branch'}. Inspect coloring.`,
          'aria-pressed': 'false'
        });
        group.append(element('rect', { x: -63, y: -21, width: 126, height: 42, rx: 10 }),
          element('text', { 'text-anchor': 'middle', 'dominant-baseline': 'middle' }, label));
        nodes.append(group);
        this.nodeElements.push(group);
      });
      this.layer.append(edges, nodes);
      this.bounds = { width: Math.max(180, widths[0] * 160), height: positions.reduce((max, p) => Math.max(max, p.y), 0) + 55 };
      this.fit();
      this.select(0);
    }
    select(index) {
      const node = this.tree?.nodes[index];
      if (!node) return;
      if (this.selected !== undefined && this.nodeElements[this.selected]) {
        this.nodeElements[this.selected].classList.remove('selected');
        this.nodeElements[this.selected].setAttribute('aria-pressed', 'false');
      }
      this.selected = index;
      this.nodeElements[index].classList.add('selected');
      this.nodeElements[index].setAttribute('aria-pressed', 'true');
      this.inspector.replaceChildren();
      const title = document.createElement('h3');
      title.textContent = `Node ${index} · ${index === 0 ? 'Initial state' : `v${node.vertex} = ${node.color}`}`;
      const status = document.createElement('p');
      status.textContent = this.solution.has(index) ? 'On the successful solution path.' : 'Unsuccessful explored branch.';
      const colors = document.createElement('div');
      colors.className = 'tree-coloring';
      node.coloring.forEach((color, vertex) => {
        const entry = document.createElement('span');
        entry.className = `tree-color c${color}`;
        entry.textContent = `v${vertex}: ${color === 0 ? '0 (undetermined)' : color}`;
        colors.append(entry);
      });
      const array = document.createElement('code');
      array.textContent = `[${node.coloring.join(', ')}]`;
      this.inspector.append(title, status, array, colors);
      if (this.graph) this.inspector.append(this.coloredGraph(node.coloring, index));
    }
    coloredGraph(coloring, index) {
      const figure = document.createElement('figure');
      figure.className = 'inspection-graph-figure';
      const caption = document.createElement('figcaption');
      caption.textContent = 'Original graph · Node coloring · Read-only';
      const scroll = document.createElement('div');
      scroll.className = 'inspection-graph-scroll';
      scroll.tabIndex = 0;
      scroll.setAttribute('role', 'region');
      scroll.setAttribute('aria-label', 'Node coloring graph, scroll horizontally if needed');
      const svg = element('svg', {
        class: 'inspection-graph', viewBox: `0 0 ${this.graphSize} ${this.graphSize}`,
        width: this.graphSize, height: this.graphSize, role: 'img',
        'aria-label': `Original graph at search tree node ${index}. Gray vertices are undetermined.`
      });
      for (let first = 0; first < this.graph.n; first++) {
        for (let second = first + 1; second < this.graph.n; second++) {
          if (!this.graph.adjacency[first][second]) continue;
          const a = this.graphPositions[first], b = this.graphPositions[second];
          svg.append(element('line', {
            class: 'inspection-edge', 'data-first': first, 'data-second': second,
            x1: a.x, y1: a.y, x2: b.x, y2: b.y
          }));
        }
      }
      this.graphPositions.forEach((point, vertex) => {
        const color = coloring[vertex];
        const label = `Vertex ${vertex}: ${color === 0 ? 'undetermined (0)' : `color ${color}`}`;
        const group = element('g', {
          class: 'inspection-vertex', 'data-inspection-vertex': vertex, 'data-color': color,
          transform: `translate(${point.x},${point.y})`, role: 'img', 'aria-label': label
        });
        group.append(element('title', {}, label),
          element('circle', { r: 20, fill: graphColors[color] }),
          element('text', { 'text-anchor': 'middle', 'dominant-baseline': 'middle' }, vertex));
        svg.append(group);
      });
      scroll.append(svg);
      const legend = document.createElement('div');
      legend.className = 'inspection-graph-legend';
      graphColors.forEach((fill, color) => {
        const entry = document.createElement('span');
        const swatch = document.createElement('i');
        swatch.style.backgroundColor = fill;
        swatch.setAttribute('aria-hidden', 'true');
        entry.append(swatch, color === 0 ? 'Undetermined (0)' : `Color ${color}`);
        legend.append(entry);
      });
      figure.append(caption, scroll, legend);
      return figure;
    }
    fit() {
      if (!this.bounds) return;
      const rect = this.svg.getBoundingClientRect();
      const aspect = rect.width && rect.height ? rect.width / rect.height : 1000 / 520;
      const width = Math.max(this.bounds.width, this.bounds.height * aspect);
      const height = width / aspect;
      this.camera = { x: (this.bounds.width - width) / 2, y: (this.bounds.height - height) / 2, width, height };
      this.updateCamera();
    }
    zoom(factor, x = 0.5, y = 0.5) {
      const c = this.camera;
      const width = Math.max(160, Math.min(1e9, c.width * factor));
      const ratio = width / c.width;
      c.x += c.width * x * (1 - ratio);
      c.y += c.height * y * (1 - ratio);
      c.width = width;
      c.height *= ratio;
      this.updateCamera();
    }
    updateCamera() {
      const c = this.camera;
      this.svg.setAttribute('viewBox', `${c.x} ${c.y} ${c.width} ${c.height}`);
    }
  }
  window.SearchTreeView = SearchTreeView;
})();
