/* The almanac's entries: what is on the map and what is written here, as one list.
   An entry's key is its map id if it is on the map, and its page id if it isn't. */
import { same, wordsOf, cleanTitle } from './pages.js?v=20261226193731';
import { CATS, fieldsOf } from './templates.js?v=20261226193731';
import { HERO_KEYS } from './heroes.js?v=20261226193731';
import { aliasOf } from '../alias.js?v=20261226193731';

const SPOTS = new Set(['building', 'pin', 'district', 'hood', 'park', 'land']);
export const PLACE_KINDS = { district: 'Districts', hood: 'Neighborhoods', land: 'Islands and Land', building: 'Buildings', pin: 'Pins', park: 'Parks', station: 'Stations' };
/* what on the map has an entry before anything is written about it here */
export const inAlmanac = (i, page) => !!(page || i.k === 'person' || i.k === 'faction' || SPOTS.has(i.k) || i.notes || i.pn);
/* An entry's Notes and what players see count as boxes too, though neither is a field of its template. */
export const NOTES = '#notes', SEEN = '@pn', MORE = [[NOTES, 'Notes', 'long'], [SEEN, 'Players See', 'long']];
const labelOf = (e, k) => [...fieldsOf(e), ...MORE].find(f => f[0] === k)?.[1] || 'A box';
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
        if (w.alias) continue; // the same person again, under the name players know
        const item = ctx.item(w.id), page = mapped.get(w.id);
        if (!item || !inAlmanac(item, page)) continue;
        if (page) done.add(page.id);
        put({ key: w.id, cat: catOf(item), name: page?.title || w.label, label: w.label, item, page, hidden: w.hidden });
      }
      for (const p of pages.all('entry')) if (!done.has(p.id)) put({ key: p.id, cat: CATS[p.cat] ? p.cat : 'lore', name: p.title, label: p.title, item: null, page: p, hidden: true });
      for (const e of list) { const a = E.alias(e)?.n.toLowerCase(); if (a && !byName.has(a)) byName.set(a, e); }
    },
    /* the alter ego players know somebody by, if it's switched on */
    alias: e => aliasOf(e.item && (ctx.item(e.key) || e.item)),
    all: cat => list.filter(e => !cat || e.cat === cat),
    get: key => byKey.get(key),
    find: name => { const n = name.trim().toLowerCase(); return byName.get(n) || list.find(e => same(e.label, n)); },
    line: e => E.value(e, e.cat === 'person' ? '@r' : 'line'),
    text: e => [E.line(e), E.alias(e)?.n, e.item?.pn, e.item?.notes, ...(e.page ? wordsOf(e.page) : []), ...(e.hero ? wordsOf(e.hero) : [])].filter(Boolean).join('\n'),
    /* one template field, from wherever it lives */
    value(e, k) {
      const p = e.page && (pages.get(e.page.id) || e.page);
      return (k === NOTES ? p?.body : k[0] === '@' && e.item ? (ctx.item(e.key) || e.item)[k.slice(1)] : e.hero && HERO_KEYS.has(k) ? e.hero.f?.[k] : p?.f?.[k]) || '';
    },
    /* the page behind an entry, made the first time something is written on it */
    async page(e) {
      if (e.page) return e.page.id;
      const old = pages.forMap(e.key);
      if (old) return old.id;
      return pages.add({ title: e.label, cat: e.cat, map: e.key, f: {}, folder: e.hero ? 'Player Characters' : '' });
    },
    /* undoing: true when this puts back what was there before, which isn't a change to remember */
    async put(e, k, v, was, undoing) {
      const before = E.value(E.get(e.key) || e, k), step = { key: e.key, name: e.name, k, label: labelOf(e, k), was: before, now: v || '' };
      await write(e, k, v, was);
      return undoing ? null : ctx.history?.note(step);
    },
    /* A new entry. People and factions live on the map, so there is one list of them. at: what the map itself keeps about them */
    async create(cat, name, { f = {}, at = {}, body = '' } = {}) {
      const title = cleanTitle(name), d = { title, cat, f, body };
      if (cat === 'person' || cat === 'faction') { d.map = ctx.app()?.make(cat, { n: name, ...at }); if (!d.map) throw new Error('the map refused the change'); }
      const id = await pages.add(d);
      if (d.map) await me.world.refresh();
      E.build(); return d.map || id;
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
  async function write(e, k, v, was) {
    if (k === NOTES) { const id = await E.page(e); return pages.save(id, pages.get(id)?.stub ? { body: v, stub: 0 } : { body: v }, { body: was ?? (pages.get(id)?.body || '') }); }
    if (k[0] === '@' && e.item) { if (!ctx.app()?.edit(e.key, { [k.slice(1)]: v || undefined })) throw new Error('the map refused the change'); return; }
    if (e.hero && HERO_KEYS.has(k)) return heroes.put(e.hero.id, k, v, was);
    const id = await E.page(e), f = { ...pages.get(id)?.f, [k]: v };
    if (!v) delete f[k];
    await pages.save(id, pages.get(id)?.stub ? { f, stub: 0 } : { f });
  }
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
