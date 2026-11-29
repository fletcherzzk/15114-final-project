/* Shared, browser-only graph model. No solver or backend dependencies. */
(function (root) {
  'use strict';

  const COLOR_NAMES = ['Undetermined', 'Color 1', 'Color 2', 'Color 3'];

  // A small literal parser, deliberately not a C++ parser or code evaluator.
  function parseArray(text, allowStar = false) {
    if (typeof text !== 'string' || text.length > 100000) throw new Error('Paste an array of at most 100,000 characters.');
    let source = text.replace(/\/\*[\s\S]*?\*\//g, '').replace(/\/\/[^\n\r]*/g, '').trim();
    if (!source) throw new Error('Paste a complete array first.');
    if (!/^[\[{]/.test(source)) {
      const equals = source.indexOf('=');
      const declaration = source.slice(0, equals).trim();
      if (equals < 0 || !/^[A-Za-z_][\w\s:<>,\[\]*&]*$/.test(declaration)) {
        throw new Error('Use an array literal or a static declaration followed by = and an array.');
      }
      source = source.slice(equals + 1).trim();
    }
    let cursor = 0;
    const skip = () => { while (/\s/.test(source[cursor] || '') && cursor < source.length) cursor++; };
    function list(depth) {
      skip();
      const open = source[cursor++];
      if (open !== '[' && open !== '{') throw new Error('Expected a bracketed array.');
      const close = open === '[' ? ']' : '}';
      const values = [];
      skip();
      if (source[cursor] === close) { cursor++; return values; }
      while (cursor < source.length) {
        if (values.length >= 32) throw new Error('Matrices support at most 32 rows and 32 columns.');
        if (/[\[{]/.test(source[cursor] || '')) {
          if (depth >= 1) throw new Error('Use a one- or two-dimensional array only.');
          values.push(list(depth + 1));
        }
        else {
          skip();
          const match = /^(?:-?\d+|\*)/.exec(source.slice(cursor));
          if (!match) throw new Error('Matrix entries must be integer literals (or * for don’t care).');
          if (match[0] === '*' && !allowStar) throw new Error('Coloring entries must be integer literals; * is not a color or membership value.');
          values.push(match[0] === '*' ? 2 : Number(match[0]));
          cursor += match[0].length;
        }
        skip();
        if (source[cursor] === close) { cursor++; return values; }
        if (source[cursor++] !== ',') throw new Error('Expected a comma or matching closing bracket.');
        skip();
        if (source[cursor] === close) { cursor++; return values; }
      }
      throw new Error('Matrix has an unclosed bracket.');
    }
    const matrix = list(0);
    if (!/^\s*;?\s*$/.test(source.slice(cursor))) throw new Error('Unexpected text after the matrix. Paste one static matrix only.');
    return matrix;
  }

  function parseMatrix(text) {
    const matrix = parseArray(text, true);
    if (!matrix.every(row => Array.isArray(row) && row.every(value => !Array.isArray(value)))) {
      throw new Error('Expected a two-dimensional matrix with bracketed rows.');
    }
    return matrix;
  }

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

    importMatrix(text, representation) {
      if (representation !== 'A' && representation !== 'B') throw new Error('Select Representation A or B.');
      const matrix = parseMatrix(text);
      if (matrix.length !== this.n || matrix.some(row => row.length !== this.n)) {
        throw new Error(`Expected ${this.n} × ${this.n} entries. Set Vertices to match the matrix before importing.`);
      }
      for (let i = 0; i < this.n; i++) {
        for (let j = 0; j < this.n; j++) {
          const value = matrix[i][j];
          const at = `Row ${i}, column ${j}`;
          if (!Number.isInteger(value)) throw new Error(`${at}: use integers only.`);
          if (i === j && value !== 0) throw new Error(`${at}: diagonal entries must be 0.`);
          if (representation === 'A') {
            if (value !== 0 && value !== 1) throw new Error(`${at}: adjacency entries must be 0 or 1.`);
            if (value !== matrix[j][i]) throw new Error(`${at}: adjacency matrix must be symmetric.`);
          } else if (i < j && value !== 2) throw new Error(`${at}: upper triangle must be 2 (don’t care).`);
          else if (i > j && value !== 1 && value !== 2) throw new Error(`${at}: lower triangle must be 1 or 2 (don’t care).`);
        }
      }
      // Commit only after the entire input has passed validation.
      const adjacency = representation === 'A' ? matrix : matrix.map((row, i) => row.map((_, j) =>
        i === j ? 0 : matrix[Math.max(i, j)][Math.min(i, j)] === 1 ? 1 : 0));
      this.adjacency = adjacency;
      this.colors = Array(this.n).fill(0);
    }

    importColoring(text, representation) {
      if (representation !== 'A' && representation !== 'B') throw new Error('Select Representation A or B.');
      let data = parseArray(text);
      if (representation === 'A') {
        // Only the explicit Coloring struct syntax permits an extra aggregate wrapper.
        const struct = /^\s*(?:const\s+)?Coloring\s+[A-Za-z_]\w*\s*=/.test(text.replace(/\/\*[\s\S]*?\*\//g, '').replace(/\/\/[^\n\r]*/g, ''));
        if (struct && data.length === 1 && Array.isArray(data[0])) data = data[0];
        if (data.some(Array.isArray)) throw new Error('Representation A expects one coloring array of n integers (0-3), not three subset arrays.');
        if (data.length !== this.n) throw new Error(`Representation A requires exactly ${this.n} coloring entries.`);
        if (!data.every(value => Number.isInteger(value) && value >= 0 && value <= 3)) throw new Error('Representation A colors must be integers from 0 to 3.');
      } else {
        if (data.length !== 3 || !data.every(row => Array.isArray(row) && row.length === this.n)) {
          throw new Error(`Representation B expects three subset arrays, each containing ${this.n} binary entries.`);
        }
        if (!data.every(row => row.every(value => value === 0 || value === 1))) throw new Error('Subset memberships must be binary integers (0 or 1).');
        const colors = Array(this.n).fill(0);
        for (let i = 0; i < this.n; i++) {
          for (let subset = 0; subset < 3; subset++) {
            if (data[subset][i]) {
              if (colors[i]) throw new Error(`Vertex ${i} belongs to more than one subset.`);
              colors[i] = subset + 1;
            }
          }
        }
        data = colors;
      }
      this.colors = [...data];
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
        return { n: this.n, orthogonal: this.orthogonal, subset1, subset2, subset3, subsets: this.subsets };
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

  const api = { GraphState, COLOR_NAMES, parseMatrix };
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  else root.GraphLab = api;
})(typeof globalThis === 'undefined' ? this : globalThis);
