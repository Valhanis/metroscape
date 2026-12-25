/* The players' map. Anyone can open it, so it asks the database only for the
   public copy and never signs in. */
import { config, local } from '../../js/config.js?v=20261225042538';

const say = t => { document.getElementById('opening').textContent = t; };
const base = (local ? 'http://127.0.0.1:8080' : 'https://firestore.googleapis.com') + '/v1/projects/' + config.projectId + '/databases/(default)/documents/public/';
async function get(id) {
  const r = await fetch(base + id + '?key=' + config.apiKey, { cache: 'no-store' });
  if (r.status === 404) return null;
  if (!r.ok) throw Object.assign(new Error('status ' + r.status), { status: r.status });
  return (await r.json()).fields;
}
async function load() {
  for (let k = 0; k < 2; k++) { // once more, in case it was being replaced just then
    const m = await get('map');
    if (!m) return null;
    const parts = await Promise.all(Array.from({ length: +m.n.integerValue }, (_, i) => get(m.v.stringValue + '-' + i)));
    if (parts.every(Boolean)) return parts.map(p => p.d.stringValue).join('');
  }
  throw new Error('pieces missing');
}
try {
  const text = await load();
  if (!text) say('There is no map here yet.');
  else {
    const bytes = Uint8Array.from(atob(text), c => c.charCodeAt(0));
    window.PLAYERMAP = JSON.parse(await new Response(new Blob([bytes]).stream().pipeThrough(new DecompressionStream('gzip'))).text());
    document.title = window.PLAYERMAP.meta.name;
    document.body.classList.add('viewer');
    await window.startApp();
    document.getElementById('opening').remove();
  }
} catch (e) {
  console.error(e);
  say(e.status === 429 ? 'Too many visitors today. Try again tomorrow.' : "Couldn't open the map. Reload the page to try again.");
}
