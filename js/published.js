/* The players' map, as last published. Anyone can read it, so this needs no sign-in. */
import { config, local } from './config.js?v=20261226042116';

const base = (local ? 'http://127.0.0.1:8080' : 'https://firestore.googleapis.com') + '/v1/projects/' + config.projectId + '/databases/(default)/documents/public/';
async function get(id) {
  const r = await fetch(base + id + '?key=' + config.apiKey, { cache: 'no-store' });
  if (r.status === 404) return null;
  if (!r.ok) throw Object.assign(new Error('status ' + r.status), { status: r.status });
  return (await r.json()).fields;
}
async function text() {
  for (let k = 0; k < 2; k++) { // once more, in case it was being replaced just then
    const m = await get('map');
    if (!m) return null;
    const parts = await Promise.all(Array.from({ length: +m.n.integerValue }, (_, i) => get(m.v.stringValue + '-' + i)));
    if (parts.every(Boolean)) return parts.map(p => p.d.stringValue).join('');
  }
  throw new Error('pieces missing');
}
/* null when nothing has been published yet */
export async function published() {
  const t = await text();
  if (!t) return null;
  const bytes = Uint8Array.from(atob(t), c => c.charCodeAt(0));
  return JSON.parse(await new Response(new Blob([bytes]).stream().pipeThrough(new DecompressionStream('gzip'))).text());
}
/* The ids in it that have a name. Each column holds which rows it covers, as steps, and their values (see packItems in app/js/share.js). */
export function namedIn({ cols }) {
  const read = ([rows, vals]) => { let at = 0; return new Map(vals.map((v, j) => [at = rows ? at + rows[j] : j, v])); };
  const ids = read(cols.id), out = new Set();
  if (cols.n) for (const [row, name] of read(cols.n)) if (name) out.add(ids.get(row));
  return out;
}
