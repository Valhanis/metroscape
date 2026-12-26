/* Search Everything: one window over every tab, opened with \ or Ctrl+K.
   It only ever looks through what this person's own page has been given. Players have the players' map, released articles, the
   corkboards, the recaps, their own characters and the party's cards, so nothing hidden can turn up here, not even as a number.
   While a GM is looking as a player would, on the map or at the news, it keeps to the same things. */
import { extras } from './config.js?v=20261226195417';
import { el, button, problem, calm } from './ui.js?v=20261226195417';
import { unlinked } from './paper.js?v=20261226195417';
import { makeFavorites } from './favorites.js?v=20261226195417';
import { makePages, wordsOf, nameOf, HOME } from './campaign/pages.js?v=20261226195417';
import { makeHeroes } from './campaign/heroes.js?v=20261226195417';
import { inAlmanac } from './campaign/entries.js?v=20261226195417';
import { CATS } from './campaign/templates.js?v=20261226195417';

const GROUPS = [
  ['The City', [['place', 'Places'], ['street', 'Streets and Lines'], ['person', 'People'], ['faction', 'Factions']]],
  ['The Story', [['session', 'Sessions'], ['plot', 'Plots'], ['event', 'Events'], ['clue', 'Clues'], ['thing', 'Things'], ['lore', 'Lore'], ['foe', 'Stat Blocks'], ['idea', 'Brainstorm']]],
  ['News and Boards', [['news', 'News'], ['board', 'Corkboard']]],
];
const ORDER = GROUPS.flatMap(g => g[1]), NAME = Object.fromEntries(ORDER), ONE = { session: 'Session', plot: 'Plot', event: 'Event', clue: 'Clue', foe: 'Stat Block', idea: 'Brainstorm' };
const LINES = new Set(['street', 'avenue', 'alley', 'highway', 'rail', 'metro', 'ferry', 'river']), SKIP = new Set(['zone', 'cut']), PARTY = 'the party', PAGE = 100;

/* Small letters without accents. It stays as long as it was, so a match can be marked in the original. */
const fold = t => { const low = t.toLowerCase(), bare = low.normalize('NFD').replace(/\p{M}/gu, ''); return bare.length === t.length ? bare : low.length === t.length ? low : t; };
const plain = t => unlinked(t).replace(/(^|\n)#+\s+/g, '$1').replace(/[*_>`=]+/g, '').replace(/([^\s.!?:;,])\s*\n+/g, '$1. ').replace(/\s+/g, ' ').trim();
const starts = (t, q) => { for (let i = t.indexOf(q); i >= 0; i = t.indexOf(q, i + 1)) if (!i || !/[\p{L}\p{N}]/u.test(t[i - 1])) return true; return false; };
/* How well something fits, lower is better: its name first, then what is written about it. -1 if it doesn't. */
function fit(r, q, words) {
  if (r.n === q) return 0;
  // There are thousands of streets, many named after somebody, so they come after everything else with the name.
  const last = r.cat === 'street' ? .5 : 0;
  if (r.n.startsWith(q)) return last ? 4 + last : 1;
  if (starts(r.n, q)) return last ? 4 + last : 2;
  if (words.every(w => starts(r.n, w))) return 3 + last;
  if (words.every(w => r.n.includes(w))) return 4 + last;
  if (r.t.includes(q)) return 5;
  return words.every(w => r.n.includes(w) || r.t.includes(w)) ? 6 : -1;
}
/* The text with the words that matched marked in it. */
function lit(text, words) {
  const f = fold(text), out = []; let at = 0;
  while (words.length) {
    let i = -1, w = '';
    for (const q of words) { const k = f.indexOf(q, at); if (k >= 0 && (i < 0 || k < i || k === i && q.length > w.length)) { i = k; w = q; } }
    if (i < 0) break;
    out.push(text.slice(at, i), el('mark', {}, text.slice(i, i + w.length))); at = i + w.length;
  }
  return [...out, text.slice(at)];
}
function around(r, q, words) {
  let i = r.t.indexOf(q);
  if (i < 0) i = Math.min(...words.map(w => r.t.indexOf(w)).filter(k => k >= 0));
  if (!Number.isFinite(i)) return r.sub;
  const from = i > 45 ? r.text.indexOf(' ', i - 45) + 1 || i - 45 : 0;
  return (from ? '…' : '') + r.text.slice(from, i + 110) + (r.text.length > i + 110 ? '…' : '');
}

export function makeSearch(me) {
  const { fb, db, desk, boards } = me, KEY = 'metroscape-found:' + (me.uid || ''), stops = [];
  let app = null, asked = false, begun = false, pages = null, heroes = null, favs = null, cards = null, party = null, recaps = null;
  let rows = [], stale = true, cat = '', at = 0, most = PAGE, L = [], had = '';

  const find = el('input', { type: 'search', placeholder: 'A name, or any words', 'aria-label': 'Search everything', autocomplete: 'off', spellcheck: 'false', role: 'combobox', 'aria-expanded': 'true', 'aria-controls': 'allfound' });
  const nav = el('nav', { 'aria-label': 'Categories' }), list = el('div', { class: 'hits', id: 'allfound', role: 'listbox', 'aria-label': 'Results' }), note = el('span', { role: 'status' });
  const dlg = el('dialog', { id: 'everything', 'aria-label': 'Search Everything' }, el('div', { class: 'searchhead' }, el('h2', {}, 'Search Everything'), find, button('Close', () => dlg.close())), nav, list,
    el('div', { class: 'searchfoot' }, note, el('span', { class: 'gap' }), ...[['↑ ↓', 'choose'], ['Enter', 'open'], ['Tab', 'next category'], ['Esc', 'close']].map(([k, t]) => el('span', { class: 'keyhint' }, el('kbd', {}, k), ' ' + t))));
  document.body.append(dlg);

  const changed = calm(() => { stale = true; if (dlg.open) draw(true); });
  /* Nothing is asked of the database until the first search. After that it stays in step. */
  function begin() {
    begun = true;
    if (!me.role) return;
    const watch = (from, put) => stops.push(fb.onSnapshot(from, s => { put(s.docs.map(d => ({ id: d.id, ...d.data() }))); changed(); }, e => { put([]); problem(e); changed(); }));
    stops.push(desk.listen(changed), boards.listen(changed), me.world.listen(changed));
    watch(fb.collection(db, 'board'), v => { cards = v.filter(c => c.kind === 'card'); });
    if (!extras.campaign) return;
    watch(fb.collection(db, 'recaps'), v => { recaps = v; });
    heroes = makeHeroes(me); stops.push(heroes.listen(changed), heroes.stop);
    if (me.admin) {
      pages = makePages(me); favs = makeFavorites(fb, db, problem);
      stops.push(pages.listen(changed), pages.stop, favs.listen(changed), favs.stop);
    } else watch(fb.query(fb.collection(db, 'party'), fb.where('shown', '==', true)), v => { party = v; });
  }
  const loading = () => !asked || me.role && (!desk.ready || !cards || extras.campaign && (!heroes.ready || !recaps || (me.admin ? !pages.ready : !party)));
  const asPlayer = () => !me.staff || desk.asPlayer || !!app?.player;

  /* Everything this person may find: [{ key, cat, name, sub: a line about it, what: what it is, text, flag, star: its favorite keys, open(), alt: [another place it can open, open()] }] */
  function gather() {
    const open = asPlayer(), manage = pages && !open, on = kind => !pages.off.includes(HOME[kind]), out = [];
    const put = (key, c, name, r, text) => { const t = plain(text.filter(Boolean).join('\n')); out.push({ key: c + ':' + key, cat: c, name, n: fold(name), text: t, t: fold(t), ...r }); };
    const lore = (sort, id) => () => me.visit('campaign', { sort, id });
    const mapped = new Map(manage ? pages.all('entry').filter(p => p.map).map(p => [p.map, p]) : []), done = new Set(), lines = new Set();
    // An admin has everybody's characters. A player has their own, which open in a tab of their own.
    const sheets = new Map(manage || heroes && !me.admin ? heroes.all().map(h => [h.id, h]) : []), mates = new Map((party || []).map(p => [p.id, p]));
    for (const i of app?.M.items.values() || []) {
      if (SKIP.has(i.k) || open && !app.isOpen(i)) continue;
      const page = mapped.get(i.id), hero = sheets.get(i.id), mate = !hero && mates.get(i.id), book = i.k === 'session' || i.k === 'event';
      if (page) done.add(page.id);
      if (!book && !page && !i.n && !i.pn && (open || !i.notes)) continue;
      const line = LINES.has(i.k), name = page?.title || app.title(i, open);
      if (line) { if (lines.has(i.k + fold(name))) continue; lines.add(i.k + fold(name)); } // one road is many pieces with the same name
      const show = () => me.show(i.id), write = manage && !book && on('entry') && inAlmanac(i, page) && (i.n || page) && lore('entry', i.id), sheet = !me.admin && (hero || mate) && (() => me.visit('characters', hero ? i.id : PARTY));
      // On the Campaign tab a name opens its page there. Anywhere else it shows on the map.
      const first = write && me.tab() === 'campaign';
      put(i.id, book ? i.k : line ? 'street' : i.k === 'person' || i.k === 'faction' ? i.k : 'place', name, {
        sub: unlinked(app.seenAs(i, open).r || '') || page?.f?.line || i.ad || '', what: app.kindOf(i), flag: me.staff && !open && !app.isOpen(i) ? (i.un && !i.gm ? 'Not placed yet' : 'GM only') : '', star: [i.id, page?.id],
        open: first ? write : show, alt: first ? ['Map', show] : write ? ['Campaign', write] : sheet ? [hero ? 'Character' : 'Party', sheet] : null,
      }, [!open && i.n !== name && i.n, ...app.wordsOn(i, open), ...(page ? wordsOf(page) : []), ...(hero ? wordsOf(hero) : []), mate?.about]);
    }
    if (manage) for (const p of pages.all()) {
      if (done.has(p.id) || !HOME[p.kind] || !on(p.kind)) continue;
      const c = p.kind === 'entry' ? (CATS[p.cat] ? p.cat : 'lore') : p.kind;
      put(p.id, c, p.title || nameOf(p), { sub: p.f?.line || p.folder || (p.kind === 'session' && p.no ? 'Session ' + p.no : ''), what: p.kind === 'entry' ? CATS[c].one : ONE[p.kind], star: [p.id], open: lore(p.kind, p.id) }, wordsOf(p));
    }
    // Players' own characters, and the party, when they aren't on the map
    if (!me.admin && app) {
      for (const h of sheets.values()) if (!app.M.items.has(h.id)) put(h.id, 'person', h.name, { sub: h.f?.['@r'] || '', what: 'Your Character', open: () => me.visit('characters', h.id) }, wordsOf(h));
      for (const p of mates.values()) if (!sheets.has(p.id) && !app.M.items.has(p.id)) put(p.id, 'person', p.name, { sub: p.role || '', what: 'The Party', open: () => me.visit('characters', PARTY) }, [p.role, p.about]);
    }
    // The GM has the sessions themselves. Everyone else has the recaps.
    if (!manage) for (const r of recaps || []) put(r.id, 'session', (r.no ? r.no + '. ' : '') + r.title, { sub: r.city || '', what: 'Recap', open: () => me.visit('casebook', r.id) }, [r.body]);
    if (!me.role) return out;
    const seen = a => !open || a.released;
    for (const s of desk.list()) if (!open || s.shown) put('from ' + s.id, 'news', s.name, { sub: s.motto || '', what: 'News Source', flag: s.shown ? '' : 'Hidden', open: () => me.visit('newsstand', { source: s.id }) }, [s.motto]);
    for (const a of desk.articles) if (seen(a)) put(a.id, 'news', a.headline || 'Untitled', { sub: [a.paper, a.date].filter(Boolean).join(', '), what: 'Article', flag: a.released ? '' : 'Draft', open: () => me.visit('newsstand', { article: a.id }) }, [a.paper, a.byline, a.date, a.body, a.caption]);
    for (const c of cards || []) {
      const b = boards.of(c), a = c.art && desk.articles.find(q => q.id === c.art && seen(q)), name = c.title || a?.headline || plain(c.text || '').slice(0, 60) || (c.pic ? 'Photo' : '');
      if (b && name) put(c.id, 'board', name, { sub: boards.name(b) + (boards.closed(b) ? ' (closed case)' : ''), what: c.art ? 'Clipping' : c.pic ? 'Photo' : 'Card', open: () => me.visit('corkboard', { board: b, card: c.id }) }, [c.text, c.who]);
    }
    for (const id of [...boards.list(), ...boards.filed()]) put('board ' + id, 'board', boards.name(id), { sub: boards.closed(id) ? 'Closed case' : '', what: 'Board', open: () => me.visit('corkboard', { board: id }) }, []);
    return out;
  }

  const recent = () => { try { return JSON.parse(localStorage.getItem(KEY)) || []; } catch { return []; } };
  const starred = r => !!favs && !!r.star?.some(k => k && favs.has('item', k));
  const byName = (a, b) => a.name.localeCompare(b.name, undefined, { numeric: true });
  function take(r, other) {
    if (!r) return;
    try { localStorage.setItem(KEY, JSON.stringify([r.key, ...recent().filter(k => k !== r.key)].slice(0, 8))); } catch { /* no room, or not allowed: only the recent list goes without it */ }
    dlg.close();
    (other && r.alt ? r.alt[1] : r.open)();
  }
  /* keep: the same thing stays chosen, for when something changed while the window is open */
  function draw(keep) {
    if (stale) { rows = gather(); stale = false; }
    const was = keep && L[at]?.key, top = list.scrollTop, q = fold(find.value.trim().replace(/\s+/g, ' ')), words = [...new Set(q.split(' '))].filter(Boolean), counts = {}, all = {};
    if (!keep) { at = 0; most = PAGE; }
    const hits = [];
    for (const r of rows) {
      all[r.cat] = (all[r.cat] || 0) + 1;
      const f = q ? fit(r, q, words) : 0;
      if (f < 0) continue;
      counts[r.cat] = (counts[r.cat] || 0) + 1; hits.push([r, f, starred(r)]);
    }
    if (cat && !all[cat] && !loading()) cat = '';
    const link = (k, name, n) => { const b = el('button', { type: 'button', 'aria-pressed': String(cat === k), class: n ? '' : 'none', tabindex: -1, 'data-cat': k, onclick: () => { cat = k; draw(); find.focus(); } }, el('span', {}, name), el('small', {}, String(n))); return b; };
    nav.replaceChildren(link('', 'Everything', hits.length), ...GROUPS.flatMap(([title, L]) => { const there = L.filter(([k]) => all[k]); return there.length ? [el('h3', {}, title), ...there.map(([k, t]) => link(k, t, counts[k] || 0))] : []; }));
    const pressed = nav.querySelector('[aria-pressed=true]'), one = pressed && `${cat}|${q}`;
    if (one !== had) { had = one; pressed?.scrollIntoView({ block: 'nearest', inline: 'nearest' }); }

    let parts;
    if (!q && !cat) {
      const byKey = new Map(rows.map(r => [r.key, r])), late = recent().map(k => byKey.get(k)).filter(Boolean), stars = hits.filter(h => h[2] && !late.includes(h[0])).map(h => h[0]).sort(byName);
      parts = [['Recently Opened', late], ['Favorites', stars]].filter(p => p[1].length);
    } else {
      const found = hits.filter(h => !cat || h[0].cat === cat).sort((a, b) => a[1] - b[1] || b[2] - a[2] || byName(a[0], b[0])).map(h => h[0]);
      parts = found.length ? [['', found]] : [];
    }
    const full = parts.flatMap(p => p[1]);
    L = full.slice(0, most);
    if (was) at = Math.max(0, L.findIndex(r => r.key === was));
    let n = 0;
    const row = r => {
      const k = n++, sub = q && fit(r, q, words) >= 5 ? around(r, q, words) : r.sub;
      return el('div', { class: 'hit', role: 'option', id: 'hit' + k, onclick: () => take(r) }, el('span', { class: 'about' }, el('b', {}, starred(r) && el('i', { title: 'Favorite' }, '★ '), ...lit(r.name, words)), sub && el('small', {}, ...lit(sub, words))),
        r.flag && el('small', { class: 'gm' }, r.flag), el('small', { class: 'what' }, r.what), r.alt && el('button', { type: 'button', class: 'line', tabindex: -1, title: (r.alt[0] === 'Map' ? 'Show on the map' : 'Open in ' + (r.alt[0] === 'Campaign' ? 'the campaign manager' : 'Characters')) + ' (Shift+Enter)', onclick: ev => { ev.stopPropagation(); take(r, true); } }, r.alt[0]));
    };
    list.replaceChildren(...parts.flatMap(([title, l]) => [title && el('h3', {}, title), ...l.slice(0, Math.max(0, most - n)).map(row)].filter(Boolean)));
    if (full.length > L.length) list.append(button(`Show More (${full.length - L.length} left)`, () => { most += PAGE * 3; draw(true); find.focus(); }));
    if (!full.length) list.append(el('p', { class: 'dim' }, loading() ? 'Still loading.' : !q ? 'Start typing a name, or any words you remember. You can also pick a category to look through.' : cat && hits.length ? `Nothing in ${NAME[cat]} matches. ` : 'Nothing matches.', cat && q && hits.length > 0 && button('Search Everything', () => { cat = ''; draw(); find.focus(); })));
    note.textContent = loading() ? 'Still loading. More may turn up.' : me.staff && asPlayer() ? 'You’re viewing as a player, so this finds only what players can see.' : '';
    choose(at, true);
    list.scrollTop = keep ? top : 0;
  }
  function choose(n, still) {
    at = L.length ? Math.max(0, Math.min(L.length - 1, n)) : 0;
    for (const h of list.querySelectorAll('.hit')) h.setAttribute('aria-selected', String(h.id === 'hit' + at));
    const h = L.length && list.querySelector('#hit' + at);
    if (h) find.setAttribute('aria-activedescendant', h.id); else find.removeAttribute('aria-activedescendant');
    if (h && !still) h.scrollIntoView({ block: 'nearest' });
  }

  find.oninput = () => draw();
  dlg.addEventListener('keydown', ev => {
    if (ev.isComposing) return;
    const k = ev.key, step = { ArrowDown: 1, ArrowUp: -1, PageDown: 8, PageUp: -8 }[k];
    if (step) { ev.preventDefault(); choose(Math.abs(step) === 1 && L.length ? (at + step + L.length) % L.length : at + step); }
    else if (k === 'Tab') {
      ev.preventDefault();
      const b = [...nav.querySelectorAll('button:not(.none)')], i = b.findIndex(q => q.dataset.cat === cat);
      if (b.length) { cat = b.at((Math.max(i, 0) + (ev.shiftKey ? -1 : 1)) % b.length).dataset.cat; draw(); }
      find.focus();
    }
    else if (k === 'Enter' && ev.target === find) { ev.preventDefault(); take(L[at], ev.shiftKey); }
    else if (k === 'Escape') { ev.preventDefault(); dlg.close(); }
    else if ((ev.ctrlKey || ev.metaKey) && k.toLowerCase() === 'k') ev.preventDefault();
  });
  dlg.addEventListener('pointerdown', ev => { if (ev.target !== dlg) return; const b = dlg.getBoundingClientRect(); if (ev.clientX < b.left || ev.clientX > b.right || ev.clientY < b.top || ev.clientY > b.bottom) dlg.close(); });

  return {
    open() {
      find.value = ''; cat = ''; stale = true;
      dlg.showModal();
      if (!begun) begin();
      draw(); find.focus();
      me.city().then(a => { app = a || app; asked = true; changed(); }).catch(e => { console.error(e); asked = true; changed(); });
    },
    stop() { stops.forEach(f => f()); dlg.remove(); },
  };
}
