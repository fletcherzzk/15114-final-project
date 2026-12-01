/* API transport only. Both computation providers return the Stage 4B result. */
(function () {
  'use strict';
  async function solve(input, { signal, baseUrl } = {}) {
    let url;
    try {
      url = new URL(baseUrl.trim());
      if (!['http:', 'https:'].includes(url.protocol) || url.username || url.password || url.search || url.hash) throw new Error();
    } catch {
      throw new Error('Enter a backend HTTP or HTTPS base URL, such as http://127.0.0.1:5000.');
    }
    url.pathname = url.pathname.replace(/\/$/, '') + '/api/solve';
    let response;
    try {
      response = await fetch(url, {
        method: 'POST', headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(input), signal, credentials: 'omit'
      });
    } catch (error) {
      if (error.name === 'AbortError') throw error;
      throw new Error('Could not reach the backend. Check its URL, server, allowed frontend origin, and HTTPS settings.');
    }
    let result;
    try { result = await response.json(); }
    catch (error) {
      if (error.name === 'AbortError') throw error;
      throw new Error(`Backend returned invalid JSON (HTTP ${response.status}).`);
    }
    if (!response.ok || result?.error) throw new Error(result?.error || `Backend request failed (HTTP ${response.status}).`);
    if (result?.version !== 1 || result.n !== input.n || typeof result.colorable !== 'boolean' ||
        !Array.isArray(result.nodes) || !result.nodes.length || !Array.isArray(result.solutionPath) ||
        !Number.isInteger(result.traceCount) || !Object.hasOwn(result, 'solution')) {
      throw new Error('Backend returned an incompatible search tree.');
    }
    return result;
  }
  window.BackendComputation = Object.freeze({ solve });
})();
