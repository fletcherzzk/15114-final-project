(function () {
  'use strict';
  const { GraphState, COLOR_NAMES } = window.GraphLab;
  const state = new GraphState(6);
  const $ = id => document.getElementById(id);
  const svgNS = 'http://www.w3.org/2000/svg';
  const palette = $('color-palette');
  const graph = $('graph');
  const dialog = $('export-dialog');
  let positions = [];
  let paletteVertex = null;
  let edgeStart = null;
  let paletteTrigger = null;
  let drag = null;
  let suppressClick = false;
  let toastTimer;

  function svgElement(name, attributes) {
    const element = document.createElementNS(svgNS, name);
    for (const [key, value] of Object.entries(attributes)) element.setAttribute(key, value);
    return element;
  }

  function toast(message) {
    clearTimeout(toastTimer);
    $('toast').textContent = message;
    $('toast').hidden = false;
    toastTimer = setTimeout(() => { $('toast').hidden = true; }, 2800);
  }

  function resetPositions() {
    const radiusX = state.n > 16 ? 365 : 300;
    const radiusY = state.n > 16 ? 220 : 205;
    positions = Array.from({ length: state.n }, (_, i) => {
      const angle = -Math.PI / 2 + (2 * Math.PI * i) / state.n;
      return state.n === 1 ? { x: 450, y: 285 } :
        { x: 450 + radiusX * Math.cos(angle), y: 285 + radiusY * Math.sin(angle) };
    });
  }

  function buildMatrices() {
    for (const [id, kind] of [['adjacency-table', 'A'], ['orthogonal-table', 'B']]) {
      const table = $(id);
      const head = document.createElement('thead');
      const headerRow = document.createElement('tr');
      const corner = document.createElement('th');
      corner.textContent = 'i / j';
      headerRow.append(corner);
      for (let j = 0; j < state.n; j++) {
        const th = document.createElement('th');
        th.scope = 'col';
        th.textContent = j;
        headerRow.append(th);
      }
      head.append(headerRow);
      const body = document.createElement('tbody');
      for (let i = 0; i < state.n; i++) {
        const row = document.createElement('tr');
        const th = document.createElement('th');
        th.scope = 'row';
        th.textContent = `${i}: [`;
        row.append(th);
        for (let j = 0; j < state.n; j++) {
          const td = document.createElement('td');
          if (i === j || (kind === 'B' && i < j)) {
            const locked = document.createElement('span');
            locked.className = `matrix-locked${i < j ? ' star' : ''}`;
            locked.textContent = i === j ? '0' : '*';
            locked.title = i === j ? 'Diagonal: always 0 (no self-loops)' : 'Upper triangle: always don’t care (2)';
            locked.setAttribute('aria-label', `Row ${i}, column ${j}: ${i === j ? '0, locked diagonal' : 'don’t care, locked upper triangle'}`);
            td.append(locked);
          } else {
            const button = document.createElement('input');
            button.type = 'text';
            button.inputMode = 'numeric';
            button.autocomplete = 'off';
            button.spellcheck = false;
            button.className = 'matrix-bit';
            button.dataset.kind = kind;
            button.dataset.i = i;
            button.dataset.j = j;
            td.append(button);
          }
          row.append(td);
        }
        body.append(row);
      }
      for (const [i, row] of [...body.rows].entries()) {
        const end = document.createElement('td');
        end.className = 'array-end';
        end.textContent = i === state.n - 1 ? ']' : '],';
        row.append(end);
      }
      table.replaceChildren(head, body);
    }
  }

  function buildColorInputs() {
    const array = $('color-array');
    array.replaceChildren();
    for (let i = 0; i < state.n; i++) {
      const label = document.createElement('label');
      label.className = 'color-entry';
      const index = document.createElement('span');
      index.textContent = `v${i}`;
      const select = document.createElement('input');
      select.type = 'text';
      select.inputMode = 'numeric';
      select.autocomplete = 'off';
      select.dataset.vertex = i;
      select.setAttribute('aria-label', `Color of vertex ${i}, integer 0 to 3`);
      label.append(index, select);
      array.append(label);
    }
    const table = $('subset-table');
    const head = document.createElement('thead');
    const row = document.createElement('tr');
    const corner = document.createElement('th');
    corner.textContent = 'vertex';
    row.append(corner);
    for (let i = 0; i < state.n; i++) {
      const th = document.createElement('th');
      th.scope = 'col';
      th.textContent = i;
      row.append(th);
    }
    head.append(row);
    const body = document.createElement('tbody');
    for (let subset = 1; subset <= 3; subset++) {
      const row = document.createElement('tr');
      const th = document.createElement('th');
      th.scope = 'row';
      const dot = document.createElement('i');
      dot.className = `swatch c${subset}`;
      th.append(dot, `S${subset}`);
      row.append(th);
      for (let i = 0; i < state.n; i++) {
        const td = document.createElement('td');
        const button = document.createElement('button');
        button.className = 'subset-bit';
        button.type = 'button';
        button.dataset.subset = subset;
        button.dataset.vertex = i;
        td.append(button);
        row.append(td);
      }
      body.append(row);
    }
    table.replaceChildren(head, body);
  }

  function buildNodes() {
    const layer = $('node-layer');
    layer.replaceChildren();
    const radius = state.n > 16 ? 21 : 28;
    for (let i = 0; i < state.n; i++) {
      const node = svgElement('g', { class: 'graph-node', 'data-vertex': i, tabindex: 0, role: 'button', 'aria-haspopup': 'dialog' });
      node.append(svgElement('circle', { class: 'node-halo', r: radius + 5 }), svgElement('circle', { class: 'node-circle', r: radius }));
      const text = svgElement('text', { y: 0 });
      text.textContent = i;
      node.append(text);
      layer.append(node);
    }
    $('graph-surface').classList.toggle('large-graph', state.n > 16);
  }

  function renderPositions() {
    for (const node of $('node-layer').children) {
      const position = positions[Number(node.dataset.vertex)];
      node.setAttribute('transform', `translate(${position.x} ${position.y})`);
    }
    for (const line of $('edge-layer').children) {
      const a = positions[Number(line.dataset.i)];
      const b = positions[Number(line.dataset.j)];
      line.setAttribute('x1', a.x);
      line.setAttribute('y1', a.y);
      line.setAttribute('x2', b.x);
      line.setAttribute('y2', b.y);
    }
  }

  function render() {
    const orthogonal = state.orthogonal;
    const subsets = state.subsets;
    for (const button of document.querySelectorAll('.matrix-bit')) {
      const { kind, i, j } = button.dataset;
      const value = kind === 'A' ? state.adjacency[i][j] : orthogonal[i][j];
      button.value = value === 2 ? '*' : value;
      button.setCustomValidity('');
      button.setAttribute('aria-invalid', 'false');
      button.setAttribute('aria-pressed', String(value === 1));
      button.setAttribute('aria-label', `${kind === 'A' ? 'Adjacency' : 'Orthogonal'} row ${i}, column ${j}: ${value === 2 ? 'don’t care' : value}. Click to ${value === 1 ? 'remove' : 'add'} edge ${i}–${j}.`);
      button.title = `(${i}, ${j}) · ${value === 1 ? 'Remove edge' : 'Add edge'}`;
    }
    for (const select of $('color-array').querySelectorAll('input')) {
      const color = state.colors[Number(select.dataset.vertex)];
      select.value = color;
      select.setCustomValidity('');
      select.setAttribute('aria-invalid', 'false');
      select.dataset.color = color;
      select.title = `Vertex ${select.dataset.vertex}: ${COLOR_NAMES[color]}`;
    }
    for (const button of document.querySelectorAll('.subset-bit')) {
      const subset = Number(button.dataset.subset);
      const i = Number(button.dataset.vertex);
      const value = subsets[subset - 1][i];
      button.textContent = value;
      button.setAttribute('aria-pressed', String(value === 1));
      button.setAttribute('aria-label', `Subset ${subset}, vertex ${i}: ${value}. Click to ${value ? 'remove from' : 'assign to'} subset ${subset}.`);
    }
    const edges = state.edges;
    const conflicts = state.conflicts;
    $('edge-layer').replaceChildren(...edges.map(([i, j]) => svgElement('line', {
      class: `graph-edge${state.colors[i] !== 0 && state.colors[i] === state.colors[j] ? ' conflict' : ''}`,
      'data-i': i, 'data-j': j
    })));
    for (const node of $('node-layer').children) {
      const i = Number(node.dataset.vertex);
      node.dataset.color = state.colors[i];
      node.setAttribute('aria-label', `Vertex ${i}, ${COLOR_NAMES[state.colors[i]]}. Open color palette.`);
    }
    renderPositions();
    $('edge-count').textContent = edges.length;
    $('canvas-size').textContent = `${state.n} ${state.n === 1 ? 'vertex' : 'vertices'}`;
    $('adjacency-size').textContent = `${state.n} × ${state.n}`;
    $('orthogonal-size').textContent = `${state.n} × ${state.n}`;
    $('vertex-count').value = state.n;
    $('decrease-n').disabled = state.n === 1;
    $('increase-n').disabled = state.n === 32;
    const undetermined = state.colors.filter(c => c === 0).length;
    const status = $('color-status');
    status.classList.toggle('has-conflicts', conflicts.length > 0);
    status.classList.toggle('complete', conflicts.length === 0 && undetermined === 0);
    status.textContent = conflicts.length
      ? `${conflicts.length} conflicting ${conflicts.length === 1 ? 'edge' : 'edges'} · ${undetermined} undetermined. Conflicts are shown dashed.`
      : undetermined ? `No color conflicts · ${undetermined} of ${state.n} vertices undetermined`
        : 'All vertices colored · No color conflicts';
    if (dialog.open) updateExport();
  }

  function rebuild() {
    closePalette(false);
    clearEdgeSelection();
    buildMatrices();
    buildColorInputs();
    buildNodes();
    resetPositions();
    render();
  }

  function setCount(value) {
    try {
      state.resize(value);
      $('vertex-error').textContent = '';
      $('vertex-count').setAttribute('aria-invalid', 'false');
      if (positions.length !== value) rebuild();
      else render();
    } catch (error) {
      $('vertex-error').textContent = error.message;
      $('vertex-count').setAttribute('aria-invalid', 'true');
    }
  }

  function closePalette(restoreFocus = true) {
    const wasOpen = !palette.hidden;
    palette.hidden = true;
    document.querySelector('.graph-node.palette-open')?.classList.remove('palette-open');
    if (wasOpen && restoreFocus && paletteTrigger?.isConnected) paletteTrigger.focus({ preventScroll: true });
    paletteVertex = null;
    paletteTrigger = null;
  }

  function openPalette(node) {
    closePalette(false);
    paletteVertex = Number(node.dataset.vertex);
    paletteTrigger = node;
    $('palette-vertex').textContent = paletteVertex;
    for (const button of palette.querySelectorAll('[data-color]')) {
      button.setAttribute('aria-pressed', String(Number(button.dataset.color) === state.colors[paletteVertex]));
    }
    node.classList.add('palette-open');
    palette.hidden = false;
    const bounds = node.getBoundingClientRect();
    const paletteBounds = palette.getBoundingClientRect();
    let left = bounds.right + 10;
    if (left + paletteBounds.width > window.innerWidth - 10) left = bounds.left - paletteBounds.width - 10;
    palette.style.left = `${Math.max(10, Math.min(left, window.innerWidth - paletteBounds.width - 10))}px`;
    palette.style.top = `${Math.max(10, Math.min(bounds.top - 10, window.innerHeight - paletteBounds.height - 10))}px`;
    palette.querySelector('[aria-pressed="true"]').focus({ preventScroll: true });
  }

  function graphPoint(event) {
    const point = graph.createSVGPoint();
    point.x = event.clientX;
    point.y = event.clientY;
    return point.matrixTransform(graph.getScreenCTM().inverse());
  }

  function loadExample() {
    state.resize(6);
    state.adjacency = Array.from({ length: 6 }, () => Array(6).fill(0));
    for (const [i, j] of [[0, 1], [1, 2], [2, 3], [3, 4], [4, 5], [5, 0], [0, 3]]) state.setEdge(i, j, 1);
    [1, 2, 3, 2, 0, 0].forEach((color, i) => state.setColor(i, color));
    $('vertex-error').textContent = '';
    $('vertex-count').setAttribute('aria-invalid', 'false');
    rebuild();
  }

  function exportFilename() {
    const extension = { json: 'json', cpp: 'cpp', python: 'py' }[$('export-format').value];
    return `graph-${$('export-representation').value.toLowerCase()}.${extension}`;
  }

  function updateExport() {
    $('export-preview').value = state.exportText($('export-representation').value, $('export-format').value);
    $('export-filename').textContent = exportFilename();
    $('export-message').textContent = '';
  }

  function editValue(input) {
    const raw = input.value.trim();
    const matrix = input.classList.contains('matrix-bit');
    const valid = matrix ? (input.dataset.kind === 'A' ? /^[01]$/.test(raw) : /^[12*]$/.test(raw)) : /^[0-3]$/.test(raw);
    if (!valid) {
      input.setAttribute('aria-invalid', 'true');
      input.setCustomValidity(matrix ? 'Use 0 or 1 for adjacency; use 1, 2, or * for orthogonal entries.' : 'Use an integer from 0 to 3.');
      return; // A draft never enters the shared graph state.
    }
    input.setAttribute('aria-invalid', 'false');
    input.setCustomValidity('');
    if (!matrix) state.setColor(Number(input.dataset.vertex), Number(raw));
    else if (input.dataset.kind === 'A') state.setEdge(Number(input.dataset.i), Number(input.dataset.j), Number(raw));
    else state.setOrthogonal(Number(input.dataset.i), Number(input.dataset.j), raw === '*' ? 2 : Number(raw));
    render();
  }
  for (const region of [$('adjacency-table'), $('orthogonal-table'), $('color-array')]) {
    region.addEventListener('input', event => { if (event.target.matches('input')) editValue(event.target); });
    region.addEventListener('change', event => { if (event.target.matches('input')) editValue(event.target); });
    region.addEventListener('focusin', event => { if (event.target.matches('input')) event.target.select(); });
    region.addEventListener('focusout', event => {
      if (event.target.matches('input') && event.target.getAttribute('aria-invalid') === 'true') {
        event.target.setCustomValidity('');
        event.target.setAttribute('aria-invalid', 'false');
        render();
        toast('Invalid value rejected; previous value restored.');
      }
    });
    region.addEventListener('keydown', event => {
      if (!event.target.matches('input')) return;
      if (event.key === 'Enter') { editValue(event.target); event.target.blur(); }
      if (event.key === 'Escape') { event.target.setCustomValidity(''); event.target.setAttribute('aria-invalid', 'false'); render(); }
    });
  }

  function clearEdgeSelection() {
    edgeStart = null;
    document.querySelector('.edge-selected')?.classList.remove('edge-selected');
    $('edge-instruction').textContent = 'Ctrl + click two vertices to add an edge';
  }

  $('subset-table').addEventListener('click', event => {
    const button = event.target.closest('.subset-bit');
    if (!button) return;
    const subset = Number(button.dataset.subset);
    const i = Number(button.dataset.vertex);
    state.setMembership(subset, i, Number(state.colors[i] !== subset));
    render();
  });

  $('vertex-count').addEventListener('change', event => setCount(event.target.value.trim() === '' ? NaN : Number(event.target.value)));
  $('vertex-count').addEventListener('keydown', event => {
    if (event.key === 'Enter') {
      event.preventDefault();
      setCount(event.target.value.trim() === '' ? NaN : Number(event.target.value));
    }
    if (event.key === 'Escape') {
      event.target.value = state.n;
      $('vertex-error').textContent = '';
      event.target.setAttribute('aria-invalid', 'false');
    }
  });
  $('increase-n').addEventListener('click', () => setCount(state.n + 1));
  $('decrease-n').addEventListener('click', () => setCount(state.n - 1));
  $('reset-layout').addEventListener('click', () => { resetPositions(); renderPositions(); toast('Circular layout restored'); });
  $('reset-colors').addEventListener('click', () => {
    for (let i = 0; i < state.n; i++) state.setColor(i, 0);
    render();
    toast('All vertices are undetermined');
  });
  $('clear-edges').addEventListener('click', () => {
    for (const [i, j] of state.edges) state.setEdge(i, j, 0);
    render();
    toast('All edges cleared');
  });
  $('load-example').addEventListener('click', () => { loadExample(); toast('Example graph loaded'); });

  graph.addEventListener('contextmenu', event => {
    const node = event.target.closest('.graph-node');
    if (!node) return;
    event.preventDefault();
    openPalette(node);
  });
  graph.addEventListener('click', event => {
    if (suppressClick) { suppressClick = false; return; }
    const node = event.target.closest('.graph-node');
    if (!node || !event.ctrlKey || event.button !== 0) return;
    const vertex = Number(node.dataset.vertex);
    if (edgeStart === null) {
      edgeStart = vertex;
      node.classList.add('edge-selected');
      $('edge-instruction').textContent = `Vertex ${vertex} selected. Ctrl + click another vertex (Esc to cancel).`;
    } else if (edgeStart === vertex) {
      toast('Choose a different vertex; self-loops are not allowed.');
    } else {
      const exists = state.adjacency[edgeStart][vertex] === 1;
      state.setEdge(edgeStart, vertex, 1);
      clearEdgeSelection();
      render();
      toast(exists ? 'That edge already exists.' : 'Edge added.');
    }
  });
  document.addEventListener('keydown', event => { if (event.key === 'Escape') clearEdgeSelection(); });
  graph.addEventListener('keydown', event => {
    const node = event.target.closest('.graph-node');
    if (node && (event.key === 'Enter' || event.key === ' ' || (event.shiftKey && event.key === 'F10'))) {
      event.preventDefault();
      openPalette(node);
    }
  });
  graph.addEventListener('pointerdown', event => {
    const node = event.target.closest('.graph-node');
    if (!node || event.button !== 0) return;
    if (event.ctrlKey) { suppressClick = false; return; }
    closePalette(false);
    suppressClick = false;
    const point = graphPoint(event);
    const vertex = Number(node.dataset.vertex);
    drag = { vertex, id: event.pointerId, node, startX: event.clientX, startY: event.clientY,
      offsetX: positions[vertex].x - point.x, offsetY: positions[vertex].y - point.y, moved: false };
    node.setPointerCapture(event.pointerId);
  });
  graph.addEventListener('pointermove', event => {
    if (!drag || event.pointerId !== drag.id) return;
    if (Math.hypot(event.clientX - drag.startX, event.clientY - drag.startY) > 4) drag.moved = true;
    if (!drag.moved) return;
    const point = graphPoint(event);
    positions[drag.vertex] = { x: Math.max(40, Math.min(860, point.x + drag.offsetX)), y: Math.max(40, Math.min(530, point.y + drag.offsetY)) };
    renderPositions();
  });
  function finishDrag(event) {
    if (!drag || drag.id !== event.pointerId) return;
    suppressClick = drag.moved;
    if (drag.node.hasPointerCapture(drag.id)) drag.node.releasePointerCapture(drag.id);
    drag = null;
  }
  graph.addEventListener('pointerup', finishDrag);
  graph.addEventListener('pointercancel', finishDrag);

  palette.addEventListener('click', event => {
    const button = event.target.closest('[data-color]');
    if (!button || paletteVertex === null) return;
    state.setColor(paletteVertex, Number(button.dataset.color));
    render();
    closePalette();
  });
  document.addEventListener('pointerdown', event => {
    if (!palette.hidden && !palette.contains(event.target)) closePalette(false);
  });
  palette.addEventListener('keydown', event => {
    if (event.key === 'Escape') { event.preventDefault(); closePalette(); }
    const buttons = [...palette.querySelectorAll('[data-color]')];
    const index = buttons.indexOf(document.activeElement);
    if (event.key === 'ArrowDown' || event.key === 'ArrowUp') {
      event.preventDefault();
      buttons[(index + (event.key === 'ArrowDown' ? 1 : 3)) % 4].focus();
    }
    if (event.key === 'Tab') closePalette(false);
  });
  window.addEventListener('resize', () => closePalette(false));
  window.addEventListener('scroll', event => { if (!palette.contains(event.target)) closePalette(false); }, true);

  $('open-export').addEventListener('click', () => { closePalette(false); updateExport(); dialog.showModal(); });
  $('close-export').addEventListener('click', () => dialog.close());
  dialog.addEventListener('click', event => {
    if (event.target !== dialog) return;
    const rect = dialog.getBoundingClientRect();
    if (event.clientX < rect.left || event.clientX > rect.right || event.clientY < rect.top || event.clientY > rect.bottom) dialog.close();
  });
  $('export-representation').addEventListener('change', updateExport);
  $('export-format').addEventListener('change', updateExport);
  $('copy-export').addEventListener('click', async () => {
    const text = $('export-preview').value;
    try {
      if (!navigator.clipboard?.writeText) throw new Error('Clipboard API unavailable');
      await navigator.clipboard.writeText(text);
      $('export-message').textContent = 'Copied to clipboard';
    } catch {
      const preview = $('export-preview');
      preview.focus();
      preview.select();
      let copied = false;
      try { copied = document.execCommand('copy'); } catch { /* Offer manual copy below. */ }
      $('export-message').textContent = copied ? 'Copied to clipboard' : 'Press Ctrl+C (⌘C on Mac) to copy the selected text.';
    }
  });
  $('download-export').addEventListener('click', () => {
    const text = $('export-preview').value;
    const mime = $('export-format').value === 'json' ? 'application/json' : 'text/plain';
    const url = URL.createObjectURL(new Blob([text], { type: `${mime};charset=utf-8` }));
    const link = document.createElement('a');
    link.href = url;
    link.download = exportFilename();
    document.body.append(link);
    link.click();
    link.remove();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
    $('export-message').textContent = 'Download started';
  });

  $('import-matrix').addEventListener('click', () => {
    const message = $('import-message');
    // Do not silently use an old graph size while the vertex field is invalid.
    const count = $('vertex-count').value.trim();
    if (!count || Number(count) !== state.n || $('vertex-count').getAttribute('aria-invalid') === 'true') {
      message.textContent = 'Set a valid vertex count (1-32) before importing.';
      message.className = 'import-error';
      return;
    }
    try {
      state.importMatrix($('import-source').value, $('import-representation').value);
      rebuild();
      message.textContent = `Imported ${state.n} x ${state.n} matrix. All colors reset to undetermined.`;
      message.className = 'import-success';
      $('import-source').setAttribute('aria-invalid', 'false');
    } catch (error) {
      message.textContent = error.message;
      message.className = 'import-error';
      $('import-source').setAttribute('aria-invalid', 'true');
    }
  });

  $('import-coloring').addEventListener('click', () => {
    const message = $('coloring-import-message');
    const input = $('coloring-source');
    const count = $('vertex-count').value.trim();
    if (!count || Number(count) !== state.n || $('vertex-count').getAttribute('aria-invalid') === 'true') {
      message.textContent = 'Set a valid vertex count (1-32) before importing.';
      message.className = 'import-error';
      return;
    }
    try {
      state.importColoring(input.value, $('import-representation').value);
      closePalette(false);
      render();
      message.textContent = 'Coloring imported. Graph edges and vertex count preserved.';
      message.className = 'import-success';
      input.setAttribute('aria-invalid', 'false');
    } catch (error) {
      message.textContent = error.message;
      message.className = 'import-error';
      input.setAttribute('aria-invalid', 'true');
    }
  });

  loadExample();
})();
