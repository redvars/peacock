// The bridge comes from Peacock's own bundle, so it shares the copy of ui-sdk the components
// register with. It must exist before the components render.
import { createAgent } from '/dist/agent.js';

window.agent = createAgent();
window.__saved = null;
window.__deleted = 0;

await import('/dist/loader.js');

const FIELDS = ['name', 'description', 'visibility', 'region', 'branch', 'labels', 'notifications', 'email'];

document.getElementById('settings').addEventListener('submit', event => {
  event.preventDefault();
  const saved = {};
  for (const id of FIELDS) saved[id] = document.getElementById(id).value;
  window.__saved = saved;
  document.getElementById('status').textContent = 'Settings saved.';
});

document.getElementById('delete').addEventListener('click', () => {
  window.__deleted += 1;
  document.getElementById('status').textContent = 'Delete requested.';
});
