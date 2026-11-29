/* Shared, browser-only graph model. No solver or backend dependencies. */
(function (root) {
  'use strict';

  const COLOR_NAMES = ['Undetermined', 'Color 1', 'Color 2', 'Color 3'];

  class GraphState {
    constructor(n = 6) {
      this.n = 0;
      this.adjacency = [];
      this.colors = [];
      this.resize(n);
    }

    resize(n) {
      if (!Number.isInteger(n) || n < 1 || n > 32) {
        throw new RangeError('Enter a whole number from 1 to 32.');
      }
      this.adjacency = Array.from({ length: n }, (_, i) =>
        Array.from({ length: n }, (_, j) => this.adjacency[i]?.[j] ?? 0));
      this.colors = Array.from({ length: n }, (_, i) => this.colors[i] ?? 0);
      this.n = n;
    }

    checkVertex(i) {
      if (!Number.isInteger(i) || i < 0 || i >= this.n) {
        throw new RangeError('Vertex index is outside the graph.');
      }
    }

    setEdge(i, j, value) {
      this.checkVertex(i);
      this.checkVertex(j);
      if (value !== 0 && value !== 1) throw new RangeError('Edges must be 0 or 1.');
      if (i === j) {
        if (value !== 0) throw new RangeError('Self-loops are not allowed.');
        return;
      }
      this.adjacency[i][j] = value;
      this.adjacency[j][i] = value;
    }

    setOrthogonal(i, j, value) {
      this.checkVertex(i);
      this.checkVertex(j);
      if (i <= j) throw new RangeError('Only entries below the diagonal are editable.');
      if (value !== 1 && value !== 2) throw new RangeError('Use 1 for an edge or 2 for don’t care.');
      this.setEdge(i, j, value === 1 ? 1 : 0);
    }

    setColor(i, color) {
      this.checkVertex(i);
      if (!Number.isInteger(color) || color < 0 || color > 3) {
        throw new RangeError('Color must be an integer from 0 to 3.');
      }
      this.colors[i] = color;
    }

    setMembership(subset, i, value) {
      if (!Number.isInteger(subset) || subset < 1 || subset > 3) {
        throw new RangeError('Subset must be 1, 2, or 3.');
      }
      this.checkVertex(i);
      if (value !== 0 && value !== 1) throw new RangeError('Membership must be 0 or 1.');
      if (value === 1) this.setColor(i, subset);
      else if (this.colors[i] === subset) this.setColor(i, 0);
    }

    get orthogonal() {
      return this.adjacency.map((row, i) => row.map((edge, j) =>
        i === j ? 0 : i > j && edge === 1 ? 1 : 2));
    }

    get subsets() {
      return [1, 2, 3].map(color => this.colors.map(value => Number(value === color)));
    }

    get edges() {
      const edges = [];
      for (let i = 0; i < this.n; i++) {
        for (let j = i + 1; j < this.n; j++) {
          if (this.adjacency[i][j]) edges.push([i, j]);
        }
      }
      return edges;
    }

    get conflicts() {
      return this.edges.filter(([i, j]) => this.colors[i] !== 0 && this.colors[i] === this.colors[j]);
    }

    exportData(representation) {
      if (representation === 'A') {
        return { n: this.n, adjacency: this.adjacency.map(row => [...row]), colors: [...this.colors] };
      }
      if (representation === 'B') {
        const [subset1, subset2, subset3] = this.subsets;
        return { n: this.n, orthogonal: this.orthogonal, subset1, subset2, subset3 };
      }
      throw new RangeError('Unknown representation.');
    }

    exportText(representation, format) {
      const data = this.exportData(representation);
      if (format === 'json') return JSON.stringify(data, null, 2) + '\n';
      if (format !== 'cpp' && format !== 'python') throw new RangeError('Unknown export format.');
      const cpp = format === 'cpp';
      const lines = [cpp ? `const int n = ${this.n};` : `n = ${this.n}`];
      for (const [name, value] of Object.entries(data)) {
        if (name === 'n') continue;
        const matrix = Array.isArray(value[0]);
        const open = cpp ? '{' : '[';
        const close = cpp ? '}' : ']';
        const declaration = cpp ? `int ${name}[${this.n}]${matrix ? `[${this.n}]` : ''}` : name;
        if (matrix) {
          const rows = value.map(row => `    ${open}${row.join(', ')}${close}`).join(',\n');
          lines.push(`${declaration} = ${open}\n${rows}\n${close}${cpp ? ';' : ''}`);
        } else {
          lines.push(`${declaration} = ${open}${value.join(', ')}${close}${cpp ? ';' : ''}`);
        }
      }
      return lines.join('\n\n') + '\n';
    }
  }

  const api = { GraphState, COLOR_NAMES };
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  else root.GraphLab = api;
})(typeof globalThis === 'undefined' ? this : globalThis);
