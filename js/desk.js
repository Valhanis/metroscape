/* The news sources and articles, shared by the Newsstand and the Corkboard. */
import { problem } from './ui.js?v=20261226052828';

export function makeDesk(me) {
  const { fb, db } = me, heard = new Set(), stops = [];
  const desk = { sources: [], articles: [], source: null, article: null, asPlayer: false, ready: false,
    listen(f) { heard.add(f); start(); return () => heard.delete(f); },
    changed() { for (const f of heard) f(); },
    stop() { stops.forEach(f => f()); stops.length = 0; heard.clear(); },
    /* what this person sees right now: everything, or only what players get */
    get staff() { return me.staff && !desk.asPlayer; },
    find: id => desk.articles.find(a => a.id === id && (desk.staff || a.released)),
    /* An article belongs to its source, or to the paper named in it if it is older than sources are. */
    sourceOf: a => desk.sources.find(s => s.id === a.source) || desk.sources.find(s => same(s.name, a.paper)) || plain(a.paper),
    list() {
      const L = desk.sources.filter(s => desk.staff || s.shown), ids = new Set(L.map(s => s.id));
      for (const a of desk.articles) if (desk.staff || a.released) {
        let s = desk.sourceOf(a);
        if (!desk.staff && !s.shown) s = plain(a.paper);
        if (!ids.has(s.id)) { ids.add(s.id); L.push(s); }
      }
      return L;
    },
    from: s => desk.articles.filter(a => (desk.staff || a.released) && (desk.sourceOf(a).id === s.id || (s.plain && plain(a.paper).id === s.id))),
  };
  const same = (a, b) => (a || '').trim().toLowerCase() === (b || '').trim().toLowerCase();
  const plain = name => ({ id: '~' + (name || '').trim().toLowerCase(), name: name || 'Untitled Paper', look: 'broadsheet', color: '#5b1f1a', plain: true, shown: true });
  function start() {
    if (stops.length) return;
    const col = n => fb.collection(db, n), mine = (n, k) => me.staff ? col(n) : fb.query(col(n), fb.where(k, '==', true)), got = {};
    const watch = (n, k, sort) => stops.push(fb.onSnapshot(mine(n, k), s => {
      desk[n] = s.docs.map(d => ({ id: d.id, ...d.data() })).sort(sort);
      got[n] = 1; desk.ready = got.sources && got.articles;
      desk.changed();
    }, problem));
    watch('sources', 'shown', (a, b) => (a.at || 0) - (b.at || 0));
    watch('articles', 'released', (a, b) => (b.at || b.changed || 0) - (a.at || a.changed || 0));
  }
  return desk;
}
