/* The names on the map, for links in articles and on the corkboard. They come from
   the map this person has open, so a player only ever gets what is on the players' map. */
import { published, namedIn } from './published.js?v=20261226193731';
import { aliasOf, tells } from './alias.js?v=20261226193731';

const SKIP = new Set(['label', 'event', 'session', 'zone', 'turf', 'cut']), LINES = new Set(['street', 'avenue', 'alley', 'highway', 'rail', 'metro', 'ferry', 'river']);
// When several things share a name, plain typing means the first of these.
const FIRST = ['building', 'pin', 'person', 'district', 'hood', 'park', 'station', 'faction'], WORD = { hood: 'neighborhood', pin: 'place', metro: 'transit line', rail: 'railway', yard: 'rail yard', land: 'island' };
const rank = i => (FIRST.indexOf(i.k) + 1 || 99);
export const sortOf = k => k === 'person' || k === 'faction' ? k : 'place';

export function makeWorld(staff, openFrame) {
  let byId = new Map(), byName = new Map(), shown = null, busy = null;
  const heard = new Set();

  async function load() {
    const [app, known] = await Promise.all([openFrame(), staff ? published().then(p => p ? namedIn(p) : new Set()).catch(e => { console.error(e); return shown; }) : null]);
    shown = known;
    byId = new Map(); byName = new Map();
    const unseen = i => staff && !shown?.has(i.id);
    const list = [...(app?.M.items.values() || [])].filter(i => i.n && !SKIP.has(i.k)).sort((a, b) => a.n.localeCompare(b.n) || unseen(a) - unseen(b) || rank(a) - rank(b));
    for (const i of list) {
      // one road is many pieces with the same name
      if (LINES.has(i.k) && byName.has(i.n.toLowerCase())) { byId.set(i.id, byName.get(i.n.toLowerCase())); continue; }
      let label = i.n;
      if (byName.has(label.toLowerCase())) label = i.ad ? i.n + ', ' + i.ad : i.n + ' (' + (WORD[i.k] || i.k) + ')';
      for (let n = 2; byName.has(label.toLowerCase()); n++) label = i.n + ' (' + n + ')';
      // Not on the players' map means hidden. If that couldn't be checked, say hidden to be safe.
      // link: the id to write into anything players may read
      const p = { id: i.id, link: i.id, name: i.n, label, sort: sortOf(i.k), hidden: unseen(i) };
      byId.set(i.id, p); byName.set(label.toLowerCase(), p);
    }
    // Alter egos are names of their own here. Only the GMs' map has them: to a player's, that is simply what somebody is called.
    for (const i of list) {
      const p = byId.get(i.id), { n, i: link } = i.ae || {};
      if (!n || !link) continue;
      if (!aliasOf(i)) { byId.set(link, { ...p, name: n, hidden: true }); continue; } // so what was written while it was on still leads the GM there
      let label = n;
      for (let k = 1; byName.has(label.toLowerCase()); k++) label = n + ' (alter ego' + (k > 1 ? ' ' + k : '') + ')';
      p.face = { id: i.id, link, name: n, label, sort: p.sort, hidden: staff && !shown?.has(link), alias: true, real: p };
      byId.set(link, p.face); byName.set(label.toLowerCase(), p.face);
    }
    for (const f of heard) f();
  }
  return {
    refresh: () => busy ||= load().catch(e => console.error(e)).finally(() => { busy = null; }),
    get: id => byId.get(id),
    find: name => byName.get(name.trim().toLowerCase()),
    /* What a link should point at in something players may read. A link that goes by the alter ego's name goes to the alter ego.
       null if its words would give the real name away. */
    forLink(p, ...words) {
      const face = p?.alias ? p : p?.face, q = face && words.some(w => w?.trim().toLowerCase() === face.name.toLowerCase()) ? face : p;
      return q?.alias && words.length > 1 && tells(q.real.name, q.name, words.at(-1)) ? null : q;
    },
    list: () => [...byName.values()],
    listen(f) { heard.add(f); return () => heard.delete(f); },
  };
}
