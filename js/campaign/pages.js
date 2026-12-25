/* Every page of the campaign. One collection holds them all, so any page can link to any other.
   Only the admin can read it (see firestore.rules).
     kind    entry (in the almanac), session, plot or event
     cat     an entry's category                 folder  like "Crime/Old cases"
     map     the id of its place, person or faction on the map
     f       the template's fields               web     where faces were dragged to on its relationship map
     rel     ties kept here, not on the map: [{ t: key, r: words, gm: 1 if secret }]
     ranks, kin   a faction's ladder and its family tree (see tree.js) */
import { toast, problem } from '../ui.js?v=20261225085120';
import { linksIn } from './markdown.js?v=20261225085120';

export const same = (a, b) => (a || '').trim().toLowerCase() === (b || '').trim().toLowerCase();
export const TEXTS = ['body', 'log', 'recap'], LONGEST = 200000;
const wordsOf = p => [...TEXTS.map(f => p[f]), ...Object.values(p.f || {})];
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
      const r = fb.doc(col), now = Date.now(), p = { kind: 'entry', cat: 'lore', folder: '', body: '', ...d, title: pages.free(d.title), at: now, changed: now };
      byId.set(r.id, { id: r.id, ...p });
      await fb.setDoc(r, p);
      return r.id;
    },
    /* was: what each changed field held when the editing began. If another device changed it since, that version is kept as a copy. */
    async save(id, patch, was = {}) {
      const [kept, next] = await fb.runTransaction(db, async tx => {
        const s = await tx.get(ref(id)), now = s.data(), next = { ...(now || clean(byId.get(id))), ...patch, changed: Date.now() };
        const lost = now && Object.keys(was).find(f => (now[f] || '') !== (was[f] || '') && (now[f] || '') !== (patch[f] || ''));
        if (lost) tx.set(fb.doc(col), { kind: 'entry', cat: 'lore', folder: now.folder || '', title: pages.free(now.title + ' (other version)'), body: now[lost] || '', at: Date.now(), changed: Date.now() });
        tx.set(ref(id), next);
        return [lost, next];
      });
      byId.set(id, { id, ...next }); // the database's own word on it arrives a moment later
      if (kept) toast('This page was also changed somewhere else. Both versions were kept.');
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
        const f = { ...q.f };
        for (const k in f) if (linksIn(f[k]).some(l => same(l, old))) { f[k] = f[k].replace(re, () => '[[' + next); d.f = f; }
        if (q.id !== id && Object.keys(d).length) { n++; b.update(ref(q.id), { ...d, changed: Date.now() }); }
        if (q.id === id) b.update(ref(id), { ...d, title: next, changed: Date.now() });
      }
      await b.commit();
      if (n) toast('Links updated on ' + n + (n === 1 ? ' page.' : ' pages.'));
      return next;
    },
    async remove(id) {
      const gone = clean(byId.get(id));
      await fb.deleteDoc(ref(id));
      for (const f of TEXTS) drafts.set(id, f, null);
      toast('“' + gone.title + '” deleted.', 'Undo', () => fb.setDoc(ref(id), gone).catch(problem));
    },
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
    for (const d of s.docs) { const v = d.data(); if (d.id === 'settings') settings = v; else byId.set(d.id, { id: d.id, ...v }); }
    pages.ready = true;
    for (const f of heard) f();
  }, problem);
  return pages;
}
