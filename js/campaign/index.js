/* The campaign manager, for the admin only. Each module can be turned off by itself, and the whole thing
   goes away by setting campaign to false in js/config.js. Nothing else on the site depends on it.
   A module is { id, name, about, make(ctx, rail, box) }, where make returns { show(id), refresh(names), stop() }. */
import { $, el, button, form, toast, problem, calm } from '../ui.js?v=20261226020107';
import { sound } from '../sound.js?v=20261226020107';
import { mark } from '../paper.js?v=20261226020107';
import { makePages, wordsOf, nameOf } from './pages.js?v=20261226020107';
import { makeHeroes, mirror } from './heroes.js?v=20261226020107';
import { makeFavorites } from '../favorites.js?v=20261226020107';
import { makeEntries } from './entries.js?v=20261226020107';
import { CATS } from './templates.js?v=20261226020107';
import { excerpt } from './parts.js?v=20261226020107';
import { almanac, startOn } from './almanac.js?v=20261226020107';
import { connections } from './web.js?v=20261226020107';
import { calendar, say } from './calendar.js?v=20261226020107';
import { sessions } from './sessions.js?v=20261226020107';
import { plots } from './plots.js?v=20261226020107';
import { foes } from './foes.js?v=20261226020107';
import { clues } from './clues.js?v=20261226020107';
import { capture } from './capture.js?v=20261226020107';
import { ideas } from './ideas.js?v=20261226020107';

const MODULES = [almanac, connections, calendar, sessions, plots, clues, foes, ideas], WIDE = 1000;
const HOME = { entry: 'almanac', session: 'sessions', plot: 'plots', event: 'calendar', foe: 'foes', idea: 'ideas', clue: 'clues' }, WHAT = { entry: 'Entry', session: 'Session', plot: 'Plot', event: 'Event', foe: 'Stat Block', idea: 'Brainstorm', clue: 'Clue' };
const mem = { mod: 'almanac', id: null, back: [], beside: false };

export function campaign(box, me) {
  const pages = makePages(me), heroes = makeHeroes(me), favs = makeFavorites(me.fb, me.db, problem), bar = el('div', { class: 'row bar campbar' }), rail = el('div', { class: 'rail' }), page = el('div', { class: 'pagebox' });
  let live = null, app = null, sig = null, asked = null;
  box.className = 'camp';
  box.append(bar, el('div', { class: 'campmain' }, rail, page));

  const ctx = { me, pages, heroes, favs, HOME, WHAT, go,
    app: () => app,
    has: id => !pages.off.includes(id),
    item: id => app?.M.items.get(id),
    items: () => [...(app?.M.items.values() || [])],
    /* what a [[name]] means: something in the almanac first, then any other page, then any name on the map */
    resolve(name) {
      const e = ctx.entries.find(name);
      if (e) return { sort: 'entry', id: e.key, name: e.name, e };
      const p = pages.find(name);
      if (p) return ctx.has(HOME[p.kind]) ? { sort: p.kind, id: p.id, name: p.title } : null;
      const w = me.world.find(name);
      return w ? { sort: 'spot', id: w.id, name: w.name } : null;
    },
    /* go there: { sort, id } */
    open(t, start) {
      if (t.sort === 'spot') return ctx.zoom(t.id);
      if (!ctx.has(HOME[t.sort])) { const e = ctx.entries.get(t.id); return e?.item ? me.show(e.key) : toast('Turn on the ' + MODULES.find(m => m.id === HOME[t.sort]).name + ' module to open that.'); }
      go(HOME[t.sort], t.id, start);
    },
    openStats(key) { startOn('stats'); ctx.open({ sort: 'entry', id: key }); },
    async zoom(id) {
      if (innerWidth < WIDE) return me.show(id);
      if (!mem.beside) { mem.beside = true; drawBar(); }
      await me.dock(true);
      const a = await me.city(), i = a?.M.items.get(id);
      if (!i) return toast("That isn't on this map any more.");
      await new Promise(r => setTimeout(r, 120)); // let it take its size first
      const w = document.querySelector('#mapbox iframe').contentWindow, panel = w.document.getElementById('panel');
      // In half the window the map's panel would cover the very thing being shown.
      if (w.innerWidth <= 860 && panel && !panel.classList.contains('shut')) w.document.getElementById('panelbtn').click();
      a.goTo(i);
    },
    link(name, words) {
      const at = name.split(/[#^]/)[0].trim() || name, t = ctx.resolve(at);
      if (!t) return el('button', { type: 'button', class: 'to new', title: 'Nothing by that name yet. Click to add it.', onclick: () => ctx.write(at) }, words || name);
      const go_ = el('button', { type: 'button', class: 'to ' + (t.e?.cat || t.sort), title: t.sort === 'spot' ? 'Show on the map' : 'Open ' + t.name, onclick: () => ctx.open(t) }, t.sort === 'spot' && mark('place'), words || name);
      return t.e?.cat === 'place' && t.e.item ? el('span', {}, go_, ctx.pin(t.id)) : go_;
    },
    tag: t => el('button', { type: 'button', class: 'hash', title: 'Everything tagged #' + t, onclick: () => { if (ctx.has('almanac')) go('almanac', { tag: t }); } }, '#' + t),
    pin: id => el('button', { type: 'button', class: 'topin', title: 'Show on the map', 'aria-label': 'Show on the map', onclick: () => ctx.zoom(id) }, mark('place')),
    write(name, cat) {
      if (!ctx.has('almanac')) return toast('Turn on the Almanac module to add entries.');
      if (mem.mod !== 'almanac') go('almanac');
      live.add(cat, name);
    },
    /* names that fit what has been typed, best first */
    names(q) {
      const t = q.trim().toLowerCase(), out = [], had = new Set(), re = new RegExp('(^|[^\\p{L}])' + t.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), 'u');
      const rank = n => { const s = n.toLowerCase(); return s === t ? 0 : s.startsWith(t) ? 1 : re.test(s) ? 2 : s.includes(t) ? 3 : 9; };
      const put = (name, o, extra) => { const r = t ? rank(name) : 1; if (r < 9 && !had.has(name.toLowerCase())) { had.add(name.toLowerCase()); out.push({ name, r: r + extra, ...o }); } };
      for (const e of ctx.entries.all()) put(e.name, { sort: 'entry', id: e.key, what: CATS[e.cat].one }, e.cat === 'place' ? .3 : 0);
      for (const p of pages.all()) if (p.title && p.kind !== 'entry' && ctx.has(HOME[p.kind])) put(p.title, { sort: p.kind, id: p.id, what: WHAT[p.kind] }, .1);
      if (t) for (const w of me.world.list()) if (w.sort === 'place') put(w.label, { sort: 'spot', id: w.id, what: 'On the map' }, .5);
      return out.sort((a, b) => a.r - b.r || a.name.localeCompare(b.name));
    },
  };
  ctx.entries = makeEntries(ctx);

  function go(mod, id = null, start = false) {
    if (!(typeof id === 'object' && id) && (mem.mod !== mod || mem.id !== id)) { mem.back.push([mem.mod, mem.id]); mem.back.splice(0, mem.back.length - 40); if (typeof id === 'string' && mod !== 'web') sound('sheet'); }
    show(mod, id, start);
  }
  function show(mod, id, start) {
    const m = MODULES.find(q => q.id === mod && ctx.has(q.id)) || MODULES.find(q => ctx.has(q.id));
    if (!m) { live?.stop(); live = null; rail.replaceChildren(); page.replaceChildren(el('p', { class: 'note' }, 'Every module is off. Turn some on with the Modules button.')); return drawBar(); }
    if (live?.id !== m.id) {
      live?.stop();
      rail.replaceChildren(); page.replaceChildren(); rail.hidden = false;
      live = { id: m.id, ...m.make(ctx, rail, page) };
    }
    mem.mod = m.id; mem.id = typeof id === 'string' ? id : null;
    live.show(id, start);
    page.scrollTop = 0;
    // On a phone the list and the page take turns.
    box.classList.toggle('reading', !!mem.id || rail.hidden || m.id === 'calendar');
    drawBar();
  }
  function back() {
    let b;
    while ((b = mem.back.pop())) if (ctx.has(b[0]) && (!b[1] || pages.get(b[1]) || ctx.entries.get(b[1]))) return show(b[0], b[1]);
    drawBar();
  }
  function drawBar() {
    const goBack = button('Back', back); goBack.disabled = !mem.back.length;
    const list = button('List', () => box.classList.remove('reading')); list.classList.add('phoneonly'); list.hidden = rail.hidden;
    const beside = button('Map Beside', async () => { mem.beside = !mem.beside; drawBar(); await me.dock(mem.beside); }); beside.setAttribute('aria-pressed', String(mem.beside)); beside.classList.add('wideonly');
    bar.replaceChildren(goBack, list, ...MODULES.filter(m => ctx.has(m.id)).map(m => { const b = button(m.name, () => go(m.id)); b.setAttribute('aria-pressed', String(live?.id === m.id)); return b; }),
      el('span', { class: 'gap' }), pages.today && ctx.has('calendar') ? el('span', { class: 'dim cityline', title: 'Today in the city' }, say(pages.today)) : '', button('Quick Capture', () => capture(ctx, ctx.log)), button('Find', find), beside, button('Modules', switches));
  }
  function switches() {
    form('Modules', MODULES.map(m => [m.id, m.name + ': ' + m.about, 'check']), Object.fromEntries(MODULES.map(m => [m.id, ctx.has(m.id)])), v => pages.set({ off: MODULES.filter(m => !v[m.id]).map(m => m.id) }));
    $('#dlg h2').after(el('p', { class: 'dim' }, 'Turning one off hides it. Nothing in it is deleted, and it all comes back when you turn it on.'));
  }

  /* Find anything: names first, then words inside pages. */
  function find() {
    const dlg = $('#dlg'), i = el('input', { type: 'search', placeholder: 'A name, or words from a page', 'aria-label': 'Find anything' }), out = el('div', { class: 'found' });
    let L = [], at = 0;
    const take = t => { dlg.close(); ctx.open(t); };
    const draw = () => out.replaceChildren(...(L.length ? L.map((t, n) => el('button', { type: 'button', 'aria-pressed': String(n === at), onclick: () => take(t) }, el('span', {}, t.name, t.bit && el('small', {}, t.bit)), el('small', {}, t.what))) : [el('p', { class: 'dim' }, i.value.trim() ? 'Nothing matches.' : 'Type to search every page and every name on the map.')]));
    i.oninput = () => {
      const q = i.value.trim().toLowerCase(); at = 0;
      L = q ? ctx.names(q).slice(0, 30) : [];
      if (q.length > 1) {
        const had = new Set(L.map(t => t.id)), look = (text, t) => { const bit = !had.has(t.id) && excerpt(text, q); if (bit) L.push({ ...t, bit }); };
        for (const e of ctx.entries.all()) look(ctx.entries.text(e), { sort: 'entry', id: e.key, name: e.name, what: CATS[e.cat].one });
        for (const p of pages.all()) if (p.kind !== 'entry' && ctx.has(HOME[p.kind])) look(wordsOf(p).join('\n'), { sort: p.kind, id: p.id, name: p.title || nameOf(p), what: WHAT[p.kind] });
      }
      L = L.slice(0, 50); draw();
    };
    i.onkeydown = ev => {
      if (ev.key === 'ArrowDown' || ev.key === 'ArrowUp') { ev.preventDefault(); if (L.length) at = (at + (ev.key === 'ArrowDown' ? 1 : L.length - 1)) % L.length; draw(); out.children[at]?.scrollIntoView({ block: 'nearest' }); }
      else if (ev.key === 'Escape') { ev.preventDefault(); dlg.close(); }
      else if (ev.key === 'Enter' && L[at]) { ev.preventDefault(); take(L[at]); }
    };
    dlg.replaceChildren(el('h2', {}, 'Find Anything'), i, out); draw(); dlg.showModal(); i.focus();
  }
  const keys = ev => { if ((ev.ctrlKey || ev.metaKey) && ev.key.toLowerCase() === 'k' && !$('#dlg').open) { ev.preventDefault(); find(); } };
  document.addEventListener('keydown', keys);

  let gone = false;
  const heard = calm(() => { if (!gone) take(); }), restar = calm(() => { if (!gone) starred(); });
  function take() {
    if (!pages.ready || !heroes.ready) return;
    ctx.entries.build();
    // Names decide what is a link, so everything is drawn again only when one of them changed.
    const now = [pages.off, pages.today, ctx.entries.all().map(e => e.key + e.name), pages.all().map(p => p.id + p.title)].join('|'), names = now !== sig;
    sig = now;
    if (!live || pages.off.includes(live.id)) show(mem.mod, mem.id);
    else { if (names) drawBar(); live.refresh(names); }
    answer();
    mirror(ctx);
  }
  /* A star was put on or taken off, here or on the map. */
  function starred() {
    if (!live || !pages.ready || !heroes.ready) return;
    const held = document.activeElement?.dataset?.star;
    live.refresh(false);
    for (const b of box.querySelectorAll('.star')) b.look();
    if (held && !document.activeElement.dataset.star) [...box.querySelectorAll('.star')].find(b => b.dataset.star === held)?.focus({ preventScroll: true });
  }
  /* The Lore button on the map's panel. It may have to wait for the names to load. */
  me.openLore = id => { asked = id; me.world.refresh().then(heard); };
  function answer() {
    if (!asked || !app || !me.world.list().length) return;
    const w = me.world.get(asked), e = ctx.entries.get(asked); asked = null;
    if (e) ctx.open({ sort: 'entry', id: e.key });
    else if (w) ctx.entries.page({ key: w.id, label: w.label, cat: 'place' }).then(() => { ctx.entries.build(); go('almanac', w.id); }).catch(problem);
    else toast('Give it a name first.');
  }
  if (me.lore) { asked = me.lore; me.lore = null; }

  pages.renamed.add(heroes.relink);
  const stop = [pages.listen(heard), heroes.listen(heard), me.world.listen(heard), favs.listen(restar)];
  page.append(el('p', { class: 'note' }, 'Loading.'));
  drawBar();
  me.city().then(a => { app = a; return me.world.refresh(); }).then(heard);
  if (mem.beside && innerWidth >= WIDE) me.dock(true);
  return () => { gone = true; stop.forEach(f => f()); live?.stop(); pages.stop(); heroes.stop(); favs.stop(); document.removeEventListener('keydown', keys); me.openLore = null; me.dock(false); };
}
