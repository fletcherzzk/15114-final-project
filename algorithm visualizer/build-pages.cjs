/* Generate static Pages assets without writing to any frontend source file. */
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');

function build(backendUrl = process.env.BACKEND_URL) {
  const sourceHtml = fs.readFileSync(path.join(__dirname, 'index.html'), 'utf8');
  const defaultUrl = sourceHtml.match(/id="backend-url"[^>]*value="([^"]+)"/)[1];
  const url = new URL(backendUrl || defaultUrl);
  if (!['http:', 'https:'].includes(url.protocol) || url.username || url.password || url.search || url.hash) {
    throw new Error('BACKEND_URL must be an HTTP(S) base URL without credentials, query, or fragment.');
  }
  const directory = __dirname;
  const output = path.join(directory, 'dist');
  let html = sourceHtml;
  // Read the existing fixtures without starting a worker or running a solver.
  const context = { window: {} };
  vm.runInNewContext(fs.readFileSync(path.join(directory, 'local-computation.js'), 'utf8'), context);
  const examples = [...html.matchAll(/<option value="(\d+)">Test/g)]
    .map(match => context.window.LocalComputation.getExample(Number(match[1])));
  if (!examples.length) throw new Error('No solver examples found.');
  html = html.replace(/  <script src="(?:local-solver-bundle|local-computation)\.js" defer><\/script>\r?\n/g, '');
  html = html.replace('  <script src="tree-controller.js"', '  <script src="deployment-config.js" defer></script>\n  <script src="tree-controller.js"');
  html = html.replace('<label for="execution-mode">', '<label for="execution-mode" hidden>');
  html = html.replace('<select id="execution-mode"', '<select hidden disabled id="execution-mode"');
  html = html.replace('<option value="local">Local Mode</option>', '');
  html = html.replace('value="backend">', 'value="backend" selected>');
  html = html.replace('LOCAL C++', 'BACKEND C++');
  html = html.replace('Local Mode runs in your browser and needs no backend.', 'Backend Mode sends inputs to the configured API.');
  html = html.replace(/<footer>.*?<\/footer>/, '<footer>Computation runs on the configured backend server.</footer>');
  html = html.replace('run the local solver', 'run the backend solver');
  // The only deletion target is this script's fixed dist directory. Refuse a
  // symlink so a generated build cannot follow it into another directory.
  if (fs.existsSync(output) && fs.lstatSync(output).isSymbolicLink()) throw new Error('dist must not be a symlink.');
  fs.rmSync(output, { recursive: true, force: true });
  fs.mkdirSync(output);
  const assets = ['styles.css', 'backend-computation.js', 'solver-input.js', 'tree-view.js', 'tree-controller.js'];
  for (const asset of assets) fs.copyFileSync(path.join(directory, asset), path.join(output, asset));
  fs.writeFileSync(path.join(output, 'index.html'), html);
  fs.writeFileSync(path.join(output, 'deployment-config.js'),
    'window.SearchTreeDeployment = Object.freeze(' + JSON.stringify({ backendOnly: true, backendUrl: url.href.replace(/\/$/, ''), examples }) + ');\n');
  fs.writeFileSync(path.join(output, '.nojekyll'), '');
  return output;
}

if (require.main === module) {
  try { console.log('Generated ' + build()); }
  catch (error) { console.error('Build failed: ' + error.message); process.exitCode = 1; }
}
module.exports = { build };
