/* The almanac's entries: what is on the map and what is written here, as one list.
   An entry's key is its map id if it is on the map, and its page id if it isn't. */
import { same, wordsOf } from './pages.js?v=20261226173236';
import { CATS } from './templates.js?v=20261226173236';
import { HERO_KEYS } from './heroes.js?v=20261226173236';

const SPOTS = new Set(['building', 'pin', 'district', 'hood', 'park', 'land']);
export const PLACE_KINDS = { district: 'Districts', hood: 'Neighborhoods', land: 'Islands and Land', building: 'Buildings', pin: 'Pins', park: 'Parks', station: 'Stations' };
/* what on the map has an entry before anything is written about it here */
export const inAlmanac = (i, page) => !!(page || i.k === 'person' || i.k === 'faction' || SPOTS.has(i.k) || i.notes || i.pn);
const catOf = i => i.k === 'person' || i.k === 'faction' ? i.k : 'place';

export function makeEntries(ctx) {
  const { pages, heroes, me } = ctx;
  let list = [], byKey = new Map(), byName = new Map();
  const E = {
    /* call when the map or the pages have changed */
    build() {
      list = []; byKey = new Map(); byName = new Map();
      const mapped = new Map(pages.all('entry').filter(p => p.map).map(p => [p.map, p])), done = new Set();
      const put = e => { e.hero = heroes.get(e.item ? e.key : e.page?.map); e.own = e.hero || e.page; /* whichever holds its stat block and picture */ list.push(e); byKey.set(e.key, e); if (!byName.has(e.name.toLowerCase())) byName.set(e.name.toLowerCase(), e); if (e.page) byKey.set(e.page.id, e); };
      for (const w of me.world.list()) {
        const item = ctx.item(w.id), page = mapped.get(w.id);
        if (!item || !inAlmanac(item, page)) continue;
        if (page) done.add(page.id);
        put({ key: w.id, cat: catOf(item), name: page?.title || w.label, label: w.label, item, page, hidden: w.hidden });
      }
      for (const p of pages.all('entry')) if (!done.has(p.id)) put({ key: p.id, cat: CATS[p.cat] ? p.cat : 'lore', name: p.title, label: p.title, item: null, page: p, hidden: true });
    },
    all: cat => list.filter(e => !cat || e.cat === cat),
    get: key => byKey.get(key),
    find: name => { const n = name.trim().toLowerCase(); return byName.get(n) || list.find(e => same(e.label, n)); },
    line: e => E.value(e, e.cat === 'person' ? '@r' : 'line'),
    text: e => [E.line(e), e.item?.pn, e.item?.notes, ...(e.page ? wordsOf(e.page) : []), ...(e.hero ? wordsOf(e.hero) : [])].filter(Boolean).join('\n'),
    /* one template field, from wherever it lives */
    value: (e, k) => (k[0] === '@' && e.item ? e.item[k.slice(1)] : e.hero && HERO_KEYS.has(k) ? e.hero.f?.[k] : e.page?.f?.[k]) || '',
    /* the page behind an entry, made the first time something is written on it */
    async page(e) {
      if (e.page) return e.page.id;
      const old = pages.forMap(e.key);
      if (old) return old.id;
      return pages.add({ title: e.label, cat: e.cat, map: e.key, f: {}, folder: e.hero ? 'Player Characters' : '' });
    },
    async put(e, k, v, was) {
      if (k[0] === '@' && e.item) { if (!ctx.app()?.edit(e.key, { [k.slice(1)]: v || undefined })) throw new Error('the map refused the change'); return; }
      if (e.hero && HERO_KEYS.has(k)) return heroes.put(e.hero.id, k, v, was);
      const id = await E.page(e), f = { ...pages.get(id)?.f, [k]: v };
      if (!v) delete f[k];
      await pages.save(id, pages.get(id)?.stub ? { f, stub: 0 } : { f });
    },
    /* Everything tied to an entry: [{ e, how, gm, map: true if the map holds it }] */
    ties(key, all = true) {
      const me_ = byKey.get(key), out = [], had = new Set([me_?.key]);
      if (!me_) return out;
      const put = (k, l, map) => { const e = byKey.get(k); if (e && !had.has(e.key) && (all || !l.gm)) { had.add(e.key); out.push({ e, how: l.r || '', gm: !!l.gm, map }); } };
      for (const l of me_.item?.lk || []) put(l.t, l, true);
      for (const [k, l] of back().get(me_.key) || []) put(k, l, true);
      for (const l of me_.page?.rel || []) put(l.t, l);
      for (const p of pages.all('entry')) for (const l of p.rel || []) if (byKey.get(l.t) === me_) put(p.id, l);
      return out;
    },
    /* r: words, or null to cut the tie */
    async tie(a, b, r, gm) {
      if (a.item && b.item && [a, b].some(e => e.cat !== 'place')) { if (ctx.app()?.link(a.key, b.key, r == null ? null : { r, gm: gm ? 1 : undefined }) === false) throw new Error('the map refused the change'); return; }
      const holds = (x, y) => (x.page?.rel || []).some(l => byKey.get(l.t) === y), [x, y] = holds(b, a) ? [b, a] : [a, b];
      const id = await E.page(x), rel = (pages.get(id)?.rel || []).filter(l => byKey.get(l.t) !== y);
      if (r != null) rel.push(gm ? { t: y.key, r, gm: 1 } : { t: y.key, r });
      await pages.save(id, { rel });
    },
  };
  let backFor = null, backMap = null;
  /* who on the map points at whom; worked out once per redraw */
  function back() {
    if (backFor === list) return backMap;
    backFor = list; backMap = new Map();
    for (const i of ctx.items()) for (const l of i.lk || []) { const q = backMap.get(l.t); if (q) q.push([i.id, l]); else backMap.set(l.t, [[i.id, l]]); }
    return backMap;
  }
  return E;
}
