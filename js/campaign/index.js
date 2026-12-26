/* The campaign manager, for the admin only. Each module can be turned off by itself, and the whole thing
   goes away by setting campaign to false in js/config.js. Nothing else on the site depends on it.
   A module is { id, name, about, make(ctx, rail, box) }, where make returns { show(id), refresh(names), stop() }. */
import { $, el, button, form, toast, problem, calm } from '../ui.js?v=20261226195417';
import { sound } from '../sound.js?v=20261226195417';
import { mark } from '../paper.js?v=20261226195417';
import { makePages, HOME, WHAT } from './pages.js?v=20261226195417';
import { makeHeroes, mirror } from './heroes.js?v=20261226195417';
import { makeFavorites } from '../favorites.js?v=20261226195417';
import { makeEntries } from './entries.js?v=20261226195417';
import { CATS } from './templates.js?v=20261226195417';
import { almanac, startOn } from './almanac.js?v=20261226195417';
import { connections } from './web.js?v=20261226195417';
import { calendar, say } from './calendar.js?v=20261226195417';
import { sessions } from './sessions.js?v=20261226195417';
import { plots } from './plots.js?v=20261226195417';
import { foes } from './foes.js?v=20261226195417';
import { clues } from './clues.js?v=20261226195417';
import { capture } from './capture.js?v=20261226195417';
import { ideas } from './ideas.js?v=20261226195417';
import { makeHistory, Changed } from './history.js?v=20261226195417';
import { oracle } from './oracle.js?v=20261226195417';

const MODULES = [almanac, connections, calendar, sessions, plots, clues, foes, ideas], WIDE = 1000, ROOMY = 1300; // from ROOMY up, the map and Oracle can both sit beside the page
const mem = { mod: 'almanac', id: null, back: [], beside: false };

export function campaign(box, me) {
  const pages = makePages(me), heroes = makeHeroes(me), favs = makeFavorites(me.fb, me.db, problem), bar = el('div', { class: 'row bar campbar' }), rail = el('div', { class: 'rail' }), page = el('div', { class: 'pagebox' }), main = el('div', { class: 'campmain' }, rail, page);
  let live = null, app = null, sig = null, asked = null;
  box.className = 'camp';
  box.append(bar, main);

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
      if (innerWidth < (her.open ? ROOMY : WIDE)) return me.show(id);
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
      for (const e of ctx.entries.all()) { const a = ctx.entries.alias(e); if (a && ctx.entries.find(a.n) === e) put(a.n, { sort: 'entry', id: e.key, what: 'Alter ego of ' + e.name }, .05); }
      for (const p of pages.all()) if (p.title && p.kind !== 'entry' && ctx.has(HOME[p.kind])) put(p.title, { sort: p.kind, id: p.id, what: WHAT[p.kind] }, .1);
      if (t) for (const w of me.world.list()) if (w.sort === 'place') put(w.label, { sort: 'spot', id: w.id, what: 'On the map' }, .5);
      return out.sort((a, b) => a.r - b.r || a.name.localeCompare(b.name));
    },
  };
  ctx.entries = makeEntries(ctx);
  ctx.history = makeHistory(ctx);
  /* Finishes whatever is being typed on the page, so that a change made from outside it starts from the newest words. */
  ctx.settle = async () => { const a = document.activeElement; if (a && page.contains(a)) a.blur(); await live?.settle?.(); ctx.entries.build(); };
  /* An entry was changed from outside its page. If it's open, its boxes are filled in again. */
  ctx.redrawn = key => { const e = ctx.entries.get(key); if (live?.id === 'almanac') { if (mem.id && !ctx.entries.get(mem.id)) go('almanac'); else live.redo?.(e); } };

  /* Oracle's panel, and the page she takes a question to be about */
  const her = oracle(ctx, () => {
    if (!mem.id) return null;
    const e = ctx.entries.get(mem.id), p = !e && pages.get(mem.id), name = e?.name || p?.title;
    return name ? { sort: e ? 'entry' : p.kind, id: mem.id, name } : null;
  }, on => { if (on && mem.beside && innerWidth < ROOMY) { mem.beside = false; me.dock(false); } drawBar(); });
  main.append(her.node);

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
    const undo = button('Undo', undoIt), h = ctx.history.last; undo.disabled = !h; undo.title = h ? 'Undo ' + (h.fresh ? 'adding ' + h.name : h.back ? h.label : h.label + ' on ' + h.name) : 'Nothing to undo in the Almanac';
    const list = button('List', () => box.classList.remove('reading')); list.classList.add('phoneonly'); list.hidden = rail.hidden;
    const beside = button('Map Beside', async () => { mem.beside = !mem.beside; if (mem.beside && her.open && innerWidth < ROOMY) her.show(false); drawBar(); await me.dock(mem.beside); }); beside.setAttribute('aria-pressed', String(mem.beside)); beside.classList.add('wideonly');
    const oracled = button('Oracle', () => her.show(!her.open)); oracled.setAttribute('aria-pressed', String(her.open));
    her.look();
    bar.replaceChildren(goBack, undo, list, ...MODULES.filter(m => ctx.has(m.id)).map(m => { const b = button(m.name, () => go(m.id)); b.setAttribute('aria-pressed', String(live?.id === m.id)); return b; }),
      el('span', { class: 'gap' }), pages.today && ctx.has('calendar') ? el('span', { class: 'dim cityline', title: 'Today in the city' }, say(pages.today)) : '', button('Quick Capture', () => capture(ctx, ctx.log)), button('Search', () => window.searchAll()), oracled, beside, button('Modules', switches));
  }
  let undoing = false;
  async function undoIt() {
    if (undoing) return;
    undoing = true;
    try { await ctx.settle(); const s = await ctx.history.undo(); if (s) { ctx.redrawn(s.key); toast(s.back ? 'Undid ' + s.label + '.' : s.fresh ? s.name + ' was taken out again.' : s.label + ' on ' + s.name + ' is back to what it was.'); } }
    catch (e) { if (e instanceof Changed) toast(e.message); else problem(e); }
    undoing = false; her.undone();
  }
  ctx.history.heard = drawBar;
  function switches() {
    form('Modules', MODULES.map(m => [m.id, m.name + ': ' + m.about, 'check']), Object.fromEntries(MODULES.map(m => [m.id, ctx.has(m.id)])), v => pages.set({ off: MODULES.filter(m => !v[m.id]).map(m => m.id) }));
    $('#dlg h2').after(el('p', { class: 'dim' }, 'Turning one off hides it. Nothing in it is deleted, and it all comes back when you turn it on.'));
  }

  let gone = false;
  const heard = calm(() => { if (!gone) take(); }), restar = calm(() => { if (!gone) starred(); });
  function take() {
    if (!pages.ready || !heroes.ready) return;
    ctx.entries.build();
    // Names decide what is a link, so everything is drawn again only when one of them changed.
    const now = [pages.off, pages.today, ctx.entries.all().map(e => e.key + e.name + (ctx.entries.alias(e)?.n || '')), pages.all().map(p => p.id + p.title)].join('|'), names = now !== sig;
    sig = now;
    if (!live || pages.off.includes(live.id)) show(mem.mod, mem.id);
    else { if (names) drawBar(); live.refresh(names); }
    if (names) her.names();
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
  /* What the map's Lore buttons and the search window ask for: { sort, id }. It may have to wait for the names to load. */
  me.aim = () => { asked = me.take('campaign'); me.world.refresh().then(heard); };
  function answer() {
    if (!asked) return;
    if (asked.sort !== 'entry') { const t = asked; asked = null; return pages.get(t.id) ? ctx.open(t) : toast('That page isn’t there any more.'); }
    if (!app || !me.world.list().length) return;
    const w = me.world.get(asked.id), e = ctx.entries.get(asked.id); asked = null;
    if (e) ctx.open({ sort: 'entry', id: e.key });
    else if (w) ctx.entries.page({ key: w.id, label: w.label, cat: 'place' }).then(() => { ctx.entries.build(); go('almanac', w.id); }).catch(problem);
    else toast('Give it a name first.');
  }
  asked = me.take('campaign');

  pages.renamed.add(heroes.relink);
  const stop = [pages.listen(heard), heroes.listen(heard), me.world.listen(heard), favs.listen(restar)];
  page.append(el('p', { class: 'note' }, 'Loading.'));
  drawBar();
  me.city().then(a => { app = a; return me.world.refresh(); }).then(heard);
  if (mem.beside && innerWidth >= WIDE) me.dock(true);
  return () => { gone = true; stop.forEach(f => f()); live?.stop(); her.stop(); pages.stop(); heroes.stop(); favs.stop(); me.dock(false); };
}
