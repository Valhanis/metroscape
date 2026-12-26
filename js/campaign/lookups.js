/* What Oracle can look up: the almanac, the plans and the map. Every one of these only reads.
   open: true when secrets are switched off for the service she's using, so nothing marked as secret may leave this page. */
import { CATS } from './templates.js?v=20261226193032';
import { HOME, WHAT, nameOf, same } from './pages.js?v=20261226193032';
import { entryText, pageText } from './files.js?v=20261226193032';

const version = new URL(import.meta.url).search;
const tool = (name, description, fields, must = 1) => ({ type: 'function', function: { name, description, parameters: { type: 'object', properties: Object.fromEntries(fields.map(([k, d]) => [k, { type: 'string', description: d }])), required: fields.slice(0, must).map(f => f[0]) } } });
export const TOOLS = [
  tool('search', 'Finds words anywhere in the Almanac, session notes, plots, clues, events, stat blocks and brainstorming, and names on the map. Returns names and matching lines.', [['words', 'One or more words. Everything returned holds all of them.']]),
  tool('open', 'Opens an Almanac entry, session, plot, event or stat block and returns everything written in it.', [['name', 'Its exact name'], ['part', 'For a long page: which part to read, starting from 1']]),
  tool('map_place', 'Looks up where a place, neighborhood, district, park, street, station or transit line is: what area it is in, nearest streets and stations, who controls the area, and what an area contains and borders.', [['name', 'Its name on the map, or two crossing streets such as “First Street and Main Avenue”']]),
  tool('map_near', 'Lists what is near a place on the map, nearest first, with distances and directions.', [['name', 'The place to look around'], ['want', 'Optional. One kind of thing to look for across the whole city, such as hospital, park, bank or pier']]),
  tool('map_route', 'Works out how to get from one place to another by car, on foot, by transit and in a straight line, with street names, distances and times.', [['from', 'Where it starts'], ['to', 'Where it ends']], 2),
];
/* What the panel says while each one runs. */
export const DOING = { search: a => 'Searching for ' + (a.words || 'something'), open: a => 'Reading ' + (a.name || 'a page'), map_place: a => 'Finding ' + (a.name || 'a place') + ' on the map', map_near: a => 'Looking around ' + (a.name || 'a place'), map_route: () => 'Working out the way. The first one takes about ten seconds' };

/* ---- the map ---- */
let worker = null, waiting = new Map(), count = 0, sent = new Map(), told = null, city = null;
const MAP = 60000;
function stopMap(why) { worker?.terminate(); worker = null; sent = new Map(); told = city = null; for (const w of waiting.values()) w({ text: why }); waiting.clear(); }
export const restMap = () => stopMap('The map was closed.');
/* Tells the map's helper what the city holds, or only what changed since it last heard. People and factions stay out of it. */
function tell(app) {
  if (city !== app) { sent = new Map(); told = null; }
  const M = app.M, now = new Map(), items = [], rest = JSON.stringify([M.ground, M.units, M.filters]);
  for (const [id, i] of M.items) if (i.k !== 'person' && i.k !== 'faction') { now.set(id, i); if (sent.get(id) !== i) items.push(i); }
  const gone = [...sent.keys()].filter(id => !now.has(id)), all = city !== app;
  if (all || items.length || gone.length || rest !== told) worker.postMessage({ set: { all, items, gone, ground: M.ground, units: M.units, filters: M.filters } });
  sent = now; told = rest; city = app;
}
function askMap(ctx, q, signal) {
  const app = ctx.app();
  if (!app) return Promise.resolve({ text: 'The map hasn’t loaded yet.' });
  if (!worker) {
    worker = new Worker(new URL('../../app/js/atlas.js' + version, import.meta.url));
    worker.onmessage = ({ data }) => { waiting.get(data.n)?.(data); waiting.delete(data.n); };
    worker.onerror = e => { console.error(e.message || e); stopMap('The map couldn’t be read.'); };
  }
  tell(app);
  const n = ++count;
  return new Promise(done => {
    // If it never comes back it is started afresh next time.
    const late = setTimeout(() => stopMap('The map took too long to answer.'), MAP), end = r => { clearTimeout(late); signal?.removeEventListener('abort', off); done(r); }, off = () => { waiting.delete(n); end({ text: 'Stopped.' }); };
    waiting.set(n, end); signal?.addEventListener('abort', off);
    worker.postMessage({ n, ...q });
  });
}

/* ---- the almanac and the plans ---- */
const unseen = (e, open) => open && e.cat === 'place' && !!(e.item?.gm || e.item?.gp);
const sheetOf = k => ['district', 'hood'].includes(k) ? k : 'place';
function textOf(ctx, x, open) {
  if (!x.key) return x.kind === 'clue' ? (x.found ? 'Found: ' : 'Not found yet: ') + (x.body || '') : x.kind === 'idea' ? x.body || '' : pageText(ctx, x);
  const i = x.item, own = i?.sh ? (ctx.app()?.M.sheets?.[sheetOf(i.k)] || []).filter(f => i.sh[f.id]).map(f => '## ' + f.n + '\n' + i.sh[f.id]).join('\n\n') : '';
  return entryText(ctx, x, open).trim() + (own ? '\n\n' + own : '');
}
const labelOf = x => x.key ? (x.hero ? 'Player Character' : CATS[x.cat].one) : WHAT[x.kind], titleOf = x => x.key ? x.name : x.title || nameOf(x);
const everythingIn = (ctx, open) => [...ctx.entries.all().filter(e => !unseen(e, open)), ...ctx.pages.all().filter(p => p.kind !== 'entry' && HOME[p.kind] && ctx.has(HOME[p.kind]))];

function search(ctx, { words = '' }, open) {
  const W = words.toLowerCase().split(/[\s,]+/).filter(Boolean), hits = [], names = new Set();
  if (!W.length) return 'No words were given.';
  for (const x of everythingIn(ctx, open)) {
    const t = titleOf(x), text = textOf(ctx, x, open), low = (t + '\n' + text).toLowerCase();
    names.add(t.toLowerCase());
    if (!W.every(w => low.includes(w))) continue;
    const line = text.split('\n').map(l => l.trim()).filter(l => l && l !== '---').map(l => [W.filter(w => l.toLowerCase().includes(w)).length, l]).sort((a, b) => b[0] - a[0])[0];
    hits.push([W.every(w => t.toLowerCase().includes(w)) ? 0 : 1, x, x.kind === 'clue' || x.kind === 'idea' ? text.slice(0, 700) : line?.[0] ? around(line[1], W) : '']);
  }
  hits.sort((a, b) => a[0] - b[0]);
  const spots = ctx.me.world.list().filter(w => w.sort === 'place' && !names.has(w.label.toLowerCase()) && W.every(q => w.label.toLowerCase().includes(q))).filter(w => { const i = ctx.item(w.id); return !(open && (i?.gm || i?.gp)); });
  const out = hits.slice(0, 20).map(([, x, line]) => '- ' + titleOf(x) + ' (' + labelOf(x) + ')' + (line ? ': ' + line : ''));
  if (hits.length > 20) out.push('And ' + (hits.length - 20) + ' more. Add a word to narrow it down.');
  if (spots.length) out.push('Only on the map: ' + spots.slice(0, 15).map(w => w.label).join(', ') + '.');
  return out.join('\n') || 'Nothing holds all of those words. Try fewer, or another way of putting it.';
}
/* the part of a long line that holds the words */
function around(l, W) { const at = Math.min(...W.map(w => l.toLowerCase().indexOf(w)).filter(i => i >= 0)), from = Math.max(0, at - 90); return (from ? '…' : '') + l.slice(from, from + 240) + (l.length > from + 240 ? '…' : ''); }

const bareName = name => name.replace(/^\[\[|(\|.*)?\]\]$/g, '').trim();
/* the entry or page she means by a name */
export function entryNamed(ctx, name, open) {
  const bare = bareName(name), e = ctx.entries.find(bare);
  // Whose alter ego somebody is counts as a secret.
  if (e && !unseen(e, open) && !(open && ctx.entries.alias(e) && !same(e.name, bare) && !same(e.label, bare))) return e;
  const L = everythingIn(ctx, open);
  return L.find(q => same(titleOf(q), bare)) || L.find(q => bare.length > 3 && titleOf(q).toLowerCase().startsWith(bare.toLowerCase()));
}
function openPage(ctx, { name = '', part }, open, room) {
  const bare = bareName(name), x = entryNamed(ctx, name, open);
  if (!x) return 'Nothing is called “' + bare + '”.' + (bare ? ' ' + search(ctx, { words: bare }, open) : '');
  const text = textOf(ctx, x, open), n = Math.max(1, Math.ceil(text.length / room)), k = Math.min(n, Math.max(1, parseInt(part, 10) || 1));
  const about = [labelOf(x), x.key && x.cat === 'place' && x.item && 'on the map', x.key && x.item && (x.item.gm || x.item.gp) && 'hidden from players', !open && x.key && ctx.entries.alias(x) && 'players know them only as “' + ctx.entries.alias(x).n + '”, so the real name must stay out of anything players can read', x.hero && 'belongs to a player and can’t be changed by you', n > 1 && 'part ' + k + ' of ' + n].filter(Boolean).join(', ');
  return '# ' + titleOf(x) + ' (' + about + ')\n' + (text.slice((k - 1) * room, k * room).trim() || 'Nothing is written here yet.');
}

/* A name the map can use. An entry can be called something else there, and people aren't on it at all. */
function spotFor(ctx, name = '', open) {
  const e = ctx.entries.find(name.replace(/^\[\[|(\|.*)?\]\]$/g, ''));
  if (!e || unseen(e, open)) return { at: { name } };
  if (e.cat === 'place' && e.item) return { at: { id: e.key, name: e.label } };
  return e.cat === 'place' ? { at: { name } } : { no: e.name + ' is a ' + CATS[e.cat].one.toLowerCase() + ', not a place on the map. Open the entry to see which places it names, then look those up.' };
}
async function onMap(ctx, ask, names, more, open, signal) {
  const q = {};
  for (const [k, name] of Object.entries(names)) { const s = spotFor(ctx, name, open); if (s.no) return s.no; q[k] = s.at; }
  return (await askMap(ctx, { ask, ...q, ...more, hide: open }, signal)).text;
}
/* Runs one. Always answers with words, because whatever went wrong is for her to work around. */
export async function lookUp(ctx, name, a, { open, room, signal }) {
  switch (name) {
    case 'search': return search(ctx, a, open);
    case 'open': return openPage(ctx, a, open, room);
    case 'map_place': return onMap(ctx, 'place', { at: a.name }, {}, open, signal);
    case 'map_near': return onMap(ctx, 'near', { at: a.name }, { want: a.want }, open, signal);
    case 'map_route': return onMap(ctx, 'route', { from: a.from, to: a.to }, {}, open, signal);
    default: return 'There is no tool called ' + name + '.';
  }
}

/* What there is to look up, so she knows what to ask for. room: how many characters it may take. */
export async function contents(ctx, open, room, signal) {
  const { entries, pages } = ctx, out = [], title = (t, L) => L.length && out.push('## ' + t + '\n' + L.join('\n')), say = (n, l) => '- ' + n + (l ? ': ' + l.replace(/\s+/g, ' ').slice(0, 110) : '');
  const has = k => ctx.has(HOME[k]), all = k => has(k) ? pages.all(k) : [];
  title('Player Characters', entries.all('person').filter(e => e.hero).map(e => say(e.name, entries.line(e))));
  title('Sessions, Newest First', all('session').sort((a, b) => (b.no || 0) - (a.no || 0) || b.at - a.at).slice(0, 12).map(p => say(p.title, p.date && 'played ' + p.date)));
  title('Plots', all('plot').map(p => say(p.title, [p.status, p.next && 'next: ' + p.next].filter(Boolean).join(', '))));
  for (const [k, c] of Object.entries(CATS)) title(c.many, entries.all(k).filter(e => !e.hero && !unseen(e, open) && (k !== 'place' || e.page || e.item?.notes || e.item?.sh)).map(e => say(e.name, entries.line(e))));
  title('Calendar', all('event').sort((a, b) => (a.date || '').localeCompare(b.date || '')).map(p => say(p.title, p.date)));
  title('Stat Blocks', all('foe').map(p => say(p.title)));
  const map = (await askMap(ctx, { ask: 'city', hide: open }, signal)).text;
  let text = out.join('\n\n');
  // With little room, the names matter more than what is said about them.
  if (text.length + map.length > room) text = out.map(t => t.replace(/^(- [^:\n]+):.*$/gm, '$1')).join('\n\n');
  const cut = (t, n) => t.length <= n ? t : t.slice(0, t.lastIndexOf('\n', n)) + '\n- And more. Use search to find the rest.';
  return cut(text, Math.max(room - map.length, room * .6)) + '\n\n## The City, From the Map\n' + cut(map, room * .4);
}
