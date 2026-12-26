/* Every page of the campaign. One collection holds them all, so any page can link to any other.
   Only the admin can read it (see firestore.rules).
     kind    entry (in the almanac), session, plot, event, foe (a generic stat block), idea (a loose note) or clue (see clues.js). The last two have no title
     stub    1 on something captured in a hurry, until it's filled in
     cat     an entry's category                 folder  like "Crime/Old cases"
     map     the id of its place, person or faction on the map
     f       the template's fields               web     where faces were dragged to on its relationship map
     rel     ties kept here, not on the map: [{ t: key, r: words, gm: 1 if secret }]
     ranks, kin   a faction's ladder and its family tree (see tree.js)
     sb      a stat block (see stats.js)          shape   set when its picture is drawn from the map (see portrait.js)
     hero    set on a player's character: what the map and the character last agreed on (see heroes.js)
     scenes, plots   a session's plan (see sessions.js)      steps   what a plot does next (see plots.js) */
import { toast, problem } from '../ui.js?v=20261226193032';
import { FAVORITES } from '../favorites.js?v=20261226193032';
import { linksIn } from './markdown.js?v=20261226193032';

/* the part of the campaign manager each kind of page opens in, and what one is called */
export const HOME = { entry: 'almanac', session: 'sessions', plot: 'plots', event: 'calendar', foe: 'foes', idea: 'ideas', clue: 'clues' }, WHAT = { entry: 'Entry', session: 'Session', plot: 'Plot', event: 'Event', foe: 'Stat Block', idea: 'Brainstorm', clue: 'Clue' };
export const same = (a, b) => (a || '').trim().toLowerCase() === (b || '').trim().toLowerCase();
export const TEXTS = ['body', 'log', 'recap'], LONGEST = 200000;
/* fields that hold text further in */
const DEEP = ['f', 'sb', 'scenes', 'steps'];
const IDS = new Set(['id', 'who', 'plot', 'ses', 'day']);
export const deep = (v, fn) => typeof v === 'string' ? fn(v) : Array.isArray(v) ? v.map(q => deep(q, fn)) : v && typeof v === 'object' ? Object.fromEntries(Object.entries(v).map(([k, q]) => [k, IDS.has(k) ? q : deep(q, fn)])) : v;
/* The same text for the same contents. The database gives fields back in an order of its own, so two copies can't be compared as they come. */
export const steady = v => JSON.stringify(v, (k, q) => q && typeof q === 'object' && !Array.isArray(q) ? Object.fromEntries(Object.entries(q).sort((a, b) => (a[0] < b[0] ? -1 : 1))) : q);
/* every piece of text on a page */
export const wordsOf = p => { const out = [...TEXTS.map(f => p[f]), p.next]; for (const f of DEEP) deep(p[f], t => { out.push(t); return t; }); return out.filter(Boolean); };
/* what to call a page with no title: its first words */
export const nameOf = p => (p.body || '').split('\n').map(l => l.replace(/\[\[(?:[^\]|]*\|)?([^\]]*)\]\]/g, '$1').replace(/^[\s#>*+-]*(\[[ xX]\])?\s*/, '').replace(/[*_`=]/g, '').trim()).find(Boolean)?.slice(0, 60) || 'Empty Note';
/* The same characters Obsidian refuses in a note's name, so every page can become a file. */
export const cleanTitle = t => t.replace(/[\\/:*?"<>|#^[\]]/g, ' ').replace(/\s+/g, ' ').trim().replace(/^\.+/, '').slice(0, 150);
const draftKey = (id, f) => 'campaign-draft:' + id + ':' + f;
export const drafts = {
  get(id, f) { try { return localStorage.getItem(draftKey(id, f)); } catch { return null; } },
  set(id, f, t) { try { if (t == null) localStorage.removeItem(draftKey(id, f)); else localStorage.setItem(draftKey(id, f), t); } catch { /* no room, or not allowed: saving still works */ } },
};

export function makePages(me) {
  const { fb, db } = me, col = fb.collection(db, 'campaign'), ref = id => fb.doc(col, id), heard = new Set();
  let byId = new Map(), settings = {};
  const pages = {
    ready: false,
    renamed: new Set(), // told when a title changes
    get off() { return settings.off || []; },
    get today() { return settings.today || ''; },
    set: d => fb.setDoc(ref('settings'), { off: [], today: '', ...settings, ...d, kind: 'settings', changed: Date.now() }),
    get: id => byId.get(id),
    find: name => { for (const p of byId.values()) if (same(p.title, name)) return p; },
    forMap: id => { for (const p of byId.values()) if (p.map === id) return p; },
    all: kind => [...byId.values()].filter(p => !kind || p.kind === kind),
    listen(f) { heard.add(f); return () => heard.delete(f); },
    /* a title nothing else has */
    free(title, but) {
      const base = cleanTitle(title) || 'Untitled';
      let t = base;
      for (let n = 2, q; (q = pages.find(t)) && q.id !== but; n++) t = base + ' ' + n;
      return t;
    },
    async add(d) {
      const r = fb.doc(col), now = Date.now(), p = { kind: 'entry', cat: 'lore', folder: '', body: '', ...d, title: d.kind === 'idea' || d.kind === 'clue' ? '' : pages.free(d.title), at: now, changed: now };
      byId.set(r.id, { id: r.id, ...p });
      await fb.setDoc(r, p);
      return r.id;
    },
    /* was: what each changed field held when the editing began. If another device changed it since, that version is kept as a copy. */
    async save(id, patch, was = {}) {
      const [kept, next] = await fb.runTransaction(db, async tx => {
        const s = await tx.get(ref(id)), now = s.data();
        if (!now && !byId.has(id)) throw new Error('that page is gone');
        const next = { ...(now || clean(byId.get(id))), ...patch, changed: Date.now() };
        const lost = now && Object.keys(was).find(f => (now[f] || '') !== (was[f] || '') && (now[f] || '') !== (patch[f] || ''));
        if (lost) tx.set(fb.doc(col), { kind: 'entry', cat: 'lore', folder: now.folder || '', title: pages.free(now.title + ' (other version)'), body: now[lost] || '', at: Date.now(), changed: Date.now() });
        tx.set(ref(id), next);
        return [lost, next];
      });
      byId.set(id, { id, ...next }); // the database's own word on it arrives a moment later
      if (kept) toast('This page was also changed somewhere else. Both versions were kept.');
    },
    /* Changes part of a page from what it holds right now, so two quick changes to the same list can't undo each other. fn(page) returns the patch. */
    async change(id, fn) {
      const next = await fb.runTransaction(db, async tx => {
        const s = await tx.get(ref(id)), now = s.data();
        if (!now) throw new Error('that page is gone');
        const next = { ...now, ...fn(now), changed: Date.now() };
        tx.set(ref(id), next);
        return next;
      });
      byId.set(id, { id, ...next });
      for (const f of heard) f();
    },
    /* A new title, with every link to the old one brought along. */
    async rename(id, title) {
      const p = byId.get(id), next = pages.free(title, id), old = p.title;
      if (next === old) return next;
      const b = fb.writeBatch(db), esc = old.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), re = new RegExp('\\[\\[\\s*' + esc + '\\s*(?=[\\]|#^\\\\])', 'gi');
      let n = 0;
      for (const q of byId.values()) {
        const d = {};
        for (const f of TEXTS) if (linksIn(q[f]).some(l => same(l, old))) d[f] = q[f].replace(re, () => '[[' + next);
        for (const f of DEEP) if (q[f]) { let hit = false; const v = deep(q[f], t => linksIn(t).some(l => same(l, old)) ? (hit = true, t.replace(re, () => '[[' + next)) : t); if (hit) d[f] = v; }
        if (q.id !== id && Object.keys(d).length) { n++; b.update(ref(q.id), { ...d, changed: Date.now() }); }
        if (q.id === id) b.update(ref(id), { ...d, title: next, changed: Date.now() });
      }
      await b.commit();
      for (const f of pages.renamed) await f(old, re, () => '[[' + next);
      if (n) toast('Links updated on ' + n + (n === 1 ? ' page.' : ' pages.'));
      return next;
    },
    async remove(id) {
      const gone = clean(byId.get(id));
      await fb.deleteDoc(ref(id));
      for (const f of TEXTS) drafts.set(id, f, null);
      toast(gone.title ? '“' + gone.title + '” deleted.' : gone.kind === 'clue' ? 'Clue deleted.' : 'Note deleted.', 'Undo', () => fb.setDoc(ref(id), gone).catch(problem));
    },
    /* Takes pages out without a word, for undoing something that made them. */
    async take(ids) { const b = fb.writeBatch(db); for (const id of ids) b.delete(ref(id)); await b.commit(); },
    /* Many at once, for bringing in a vault. */
    async addMany(list) {
      let b = fb.writeBatch(db), n = 0, size = 0;
      for (const d of list) {
        const weight = d.body.length * 3;
        if (n && (n >= 300 || size + weight > 6e6)) { await b.commit(); b = fb.writeBatch(db); n = size = 0; }
        b.set(fb.doc(col), { kind: 'entry', cat: 'lore', at: Date.now(), changed: Date.now(), ...d }); n++; size += weight;
      }
      if (n) await b.commit();
    },
    /* The pages that link to any of these names. */
    linking: (names, but) => [...byId.values()].filter(p => p.id !== but && wordsOf(p).some(t => linksIn(t).some(l => names.some(n => same(n, l))))),
  };
  const clean = ({ id, ...d }) => d;
  pages.stop = fb.onSnapshot(col, s => {
    byId = new Map(); settings = {};
    for (const d of s.docs) { const v = d.data(); if (d.id === 'settings') settings = v; else if (d.id !== FAVORITES) byId.set(d.id, { id: d.id, ...v }); }
    pages.ready = true;
    for (const f of heard) f();
  }, problem);
  return pages;
}
