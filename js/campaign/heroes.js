/* Players' characters. Each is a person on the map whose sheet is kept apart from the GM's pages, so it can be shared.
     heroes/{id}            id is the person's id on the map. Only the admin and the players in owners can open it
       owners   the players' addresses        shown    1 if the rest of the party may see the card
       name, f, sb   as on an almanac page    today    the city's date, so a player sees the right age
       pic, thumb    pic changes with every new picture; the picture itself is heroes/{id}/pics/main
     party/{id}             the card the other players see, copied from the above each time it's saved
   What the GM keeps to themselves stays on the person's page in campaign, which no player can open. */
import { toast, problem } from '../ui.js?v=20261226195417';
import { shrink } from '../pictures.js?v=20261226195417';
import { HERO } from './templates.js?v=20261226195417';
import { deep, same, steady } from './pages.js?v=20261226195417';
import { linksIn } from './markdown.js?v=20261226195417';
import { aliasOf } from '../alias.js?v=20261226195417';

export const HERO_KEYS = new Set(HERO.flatMap(t => t[2] || []).map(f => f[0]));
/* what can be handed over when somebody already in the almanac becomes a player's character. Never secrets or plans. */
const HANDED = new Set(['alias', 'work', 'base', 'home', 'haunt', 'born', 'died', 'sex', 'roots', 'size', 'hair', 'eyes', 'marks', 'dress', 'looks', 'past']);
const LONG = new Set(HERO.flatMap(t => t[2] || []).filter(f => f[2] === 'long').map(f => f[0]));
/* The card has the real name on it, so nobody gets one while the map gives them an alter ego. */
export const mayShow = item => !item?.gm && !aliasOf(item);
const cardOf = h => ({ name: h.name, role: h.f?.['@r'] || '', status: h.f?.['@stt'] || '', about: h.f?.['@pn'] || '', thumb: h.thumb || '', shown: !!h.shown });
const tidy = f => Object.fromEntries(Object.entries(f).filter(q => q[1]));

export function makeHeroes(me) {
  const { fb, db } = me, col = fb.collection(db, 'heroes'), ref = id => fb.doc(db, 'heroes', id), card = id => fb.doc(db, 'party', id), pic = id => fb.doc(db, 'heroes', id, 'pics', 'main'), heard = new Set(), seen = new Map(), stops = [];
  let byId = new Map(), members = new Map();
  const tell = () => { for (const f of heard) f(); };
  const H = {
    ready: false,
    get: id => byId.get(id),
    all: () => [...byId.values()].sort((a, b) => a.name.localeCompare(b.name)),
    listen(f) { heard.add(f); return () => heard.delete(f); },
    /* the admin's list of who plays: [address, name, role] */
    members: () => [...members].filter(m => m[0] !== me.email).map(([id, m]) => [id, m.name || id, m.role]),
    owners: h => (h.owners || []).filter(o => !members.size || members.has(o)).map(o => o === me.email ? 'you' : members.get(o)?.name || o),
    /* Changes part of a character from what it holds right now. fn(character) returns the patch. */
    async change(id, fn) {
      const next = await fb.runTransaction(db, async tx => {
        const now = (await tx.get(ref(id))).data();
        if (!now) throw new Error('that character is gone');
        const patch = { ...fn(now), changed: Date.now() }, next = { ...now, ...patch };
        tx.update(ref(id), patch);
        if (JSON.stringify(cardOf(now)) !== JSON.stringify(cardOf(next))) { const { shown, ...c } = cardOf(next); tx.update(card(id), me.admin ? { ...c, shown } : c); }
        return next;
      });
      byId.set(id, { id, ...next }); tell();
    },
    /* was: what the field held when the typing began. If somebody else changed a long text since, both are kept. */
    put(id, k, v, was) {
      return H.change(id, now => {
        const there = now.f?.[k] || '';
        if (LONG.has(k) && was != null && there && there !== was && there !== v && v) { v = v + '\n\n---\n\n' + there; toast('Somebody else changed this too. Both versions were kept.'); }
        return { f: tidy({ ...now.f, [k]: v }) };
      });
    },
    /* A sheet. Only the lines that changed since was are written, so two people can fill in different parts. */
    sheet(id, sb, was) {
      return H.change(id, now => {
        const v = { ...now.sb?.v }, old = was?.v || {}, more = q => steady(q || []);
        for (const k of new Set([...Object.keys(sb.v), ...Object.keys(old)])) if ((sb.v[k] || '') !== (old[k] || '')) v[k] = sb.v[k] || '';
        return { sb: { v: tidy(v), more: more(sb.more) === more(was?.more) ? now.sb?.more || [] : sb.more } };
      });
    },
    picture(h) {
      const k = h.id + h.pic;
      if (!seen.has(k)) { const p = fb.getDoc(pic(h.id)).then(s => s.data()?.data || ''); seen.set(k, p); p.catch(() => seen.delete(k)); }
      return seen.get(k);
    },
    async setPicture(id, file) {
      if (!file) { await H.change(id, () => ({ pic: '', thumb: '' })); return fb.deleteDoc(pic(id)); }
      const [big, small] = await Promise.all([shrink(file, 700, 200000), shrink(file, 96, 12000)]), v = Date.now().toString(36);
      await fb.setDoc(pic(id), { data: big }); seen.set(id + v, Promise.resolve(big));
      await H.change(id, () => ({ pic: v, thumb: small }));
    },

    /* ---- the admin's part ---- */
    /* Makes the person { id, n, r, stt, pn, gm } on the map a character. page is what the GM has written about them, if anything;
       it only goes along if hand is true. */
    async create(item, owners, page, hand) {
      const f = tidy({ '@r': item.r, '@stt': item.stt, '@pn': item.pn }), now = Date.now(), b = fb.writeBatch(db), h = { owners, shown: owners.length > 0 && mayShow(item), name: item.n, f, at: now, changed: now };
      if (hand && page) {
        const left = {};
        for (const [k, v] of Object.entries(page.f || {})) if (HANDED.has(k)) f[k] = v; else left[k] = v;
        const patch = { f: left, changed: now };
        if (page.sb) { h.sb = page.sb; patch.sb = { v: {}, more: [] }; }
        if (page.pic) {
          const big = (await fb.getDoc(fb.doc(db, 'portraits', page.pic))).data()?.data;
          if (big) { b.set(pic(item.id), { data: big }); h.pic = now.toString(36); h.thumb = page.thumb || ''; b.delete(fb.doc(db, 'portraits', page.pic)); patch.pic = patch.thumb = ''; }
        }
        b.update(fb.doc(db, 'campaign', page.id), patch);
      }
      b.set(ref(item.id), h); b.set(card(item.id), cardOf(h));
      await b.commit();
      byId.set(item.id, { id: item.id, ...h }); tell();
    },
    share: (id, owners, shown) => H.change(id, () => ({ owners, shown: owners.length > 0 && shown })),
    /* Makes a character an ordinary person again. Everything on it goes back to the GM's page, and nobody else can open it.
       keep(patch) saves that page, text(p) turns a sheet into words. */
    async release(id, page, keep, text) {
      const h = byId.get(id), f = { ...page.f }, more = [], label = k => HERO.flatMap(t => t[2] || []).find(q => q[0] === k)?.[1] || k;
      for (const [k, v] of Object.entries(h.f || {})) {
        if (k === 'mine') more.push('## Player’s Notes\n' + v);
        else if (k[0] !== '@') { if (f[k] && f[k] !== v) more.push('## ' + label(k) + ', from before\n' + f[k]); f[k] = v; }
      }
      const patch = { f };
      if (h.sb) { const old = text(page); if (old && old !== text(h)) more.push('## Stat block, from before\n' + old); patch.sb = h.sb; }
      if (h.pic) { const big = await H.picture(h); if (big) { const r = fb.doc(fb.collection(db, 'portraits')); await fb.setDoc(r, { data: big }); patch.pic = r.id; patch.thumb = h.thumb; } }
      if (more.length) patch.body = [page.body, ...more].filter(Boolean).join('\n\n');
      await keep(patch);
      const b = fb.writeBatch(db); b.delete(pic(id)); b.delete(card(id)); b.delete(ref(id)); await b.commit();
      if (patch.pic && page.pic) await fb.deleteDoc(fb.doc(db, 'portraits', page.pic));
      byId.delete(id); tell();
    },
    /* a page got a new name, so links to it in here follow */
    async relink(old, re, to) {
      for (const h of byId.values()) {
        const fix = o => { let hit = false; const v = deep(o, t => linksIn(t).some(l => same(l, old)) ? (hit = true, t.replace(re, to)) : t); return hit && v; };
        if (fix(h.f) || fix(h.sb || {})) await H.change(h.id, now => ({ f: fix(now.f) || now.f, ...(now.sb ? { sb: fix(now.sb) || now.sb } : {}) }));
      }
    },
    stop() { stops.forEach(f => f()); },
  };
  stops.push(fb.onSnapshot(me.admin ? col : fb.query(col, fb.where('owners', 'array-contains', me.email)), s => { byId = new Map(s.docs.map(d => [d.id, { id: d.id, ...d.data() }])); H.ready = true; tell(); }, e => { H.ready = true; problem(e); tell(); }));
  if (me.admin) stops.push(fb.onSnapshot(fb.collection(db, 'members'), s => { members = new Map(s.docs.map(d => [d.id, d.data()])); if (H.ready) tell(); }, problem));
  return H;
}

/* The map holds a character's name, role, status and what players can read, because everyone's map shows them. A player can't
   write to the map, so the GM's own Campaign tab passes changes along, both ways. The page's hero field remembers what both sides
   last agreed on, which tells whose change is the new one. If both changed, the map's wins. */
const PAIRS = { n: ['name'], r: ['f', '@r'], stt: ['f', '@stt'], pn: ['f', '@pn'] }, tried = new Map();
let busy = false;
export async function mirror(ctx) {
  const app = ctx.app(), { pages, heroes, entries } = ctx;
  if (busy || !app || !pages.ready || !heroes.ready) return;
  busy = true;
  let moved = false;
  try {
    for (const h of heroes.all()) {
      const item = ctx.item(h.id), e = entries.get(h.id);
      if (!item || !e?.item) continue;
      const base = pages.forMap(h.id)?.hero, toMap = {}, toHero = {}, agreed = {};
      for (const [k, [a, b]] of Object.entries(PAIRS)) {
        const mine = (b ? h[a]?.[b] : h[a]) || '', maps = item[k] || '';
        agreed[k] = maps;
        if (mine === maps) continue;
        if (!base || maps === (base[k] || '')) agreed[k] = toMap[k] = mine; else toHero[k] = maps;
      }
      const shown = h.owners.length > 0 && mayShow(item), today = pages.today, note = JSON.stringify(toMap);
      if (note !== '{}') {
        if (tried.get(h.id) === note) continue; // the map wouldn't take it, so don't keep asking
        tried.set(h.id, note);
        if (!app.edit(h.id, Object.fromEntries(Object.entries(toMap).map(([k, v]) => [k, v || undefined])))) continue;
        moved = true;
      } else tried.delete(h.id);
      if (Object.keys(toHero).length || shown !== h.shown || today !== (h.today || '')) await heroes.change(h.id, now => ({ ...(toHero.n ? { name: toHero.n } : {}), f: tidy({ ...now.f, ...Object.fromEntries(Object.entries(toHero).filter(q => q[0] !== 'n').map(([k, v]) => ['@' + k, v])) }), shown, today }));
      if (!base || steady(base) !== steady(agreed)) {
        const id = await entries.page(e);
        if (toMap.n && pages.get(id)?.title !== toMap.n) await pages.rename(id, toMap.n);
        await pages.change(id, () => ({ hero: agreed }));
      }
    }
  } catch (x) { console.error(x); } finally { busy = false; }
  if (moved) await ctx.me.world.refresh();
}
