/* The World Almanac: People, Places, Things, Factions and Lore. Whatever is on the map is already in it. */
import { $, el, button, form, toast, problem } from '../ui.js?v=20261226195417';
import { unlinked } from '../paper.js?v=20261226195417';
import { writing } from './editor.js?v=20261226195417';
import { render, tagsIn } from './markdown.js?v=20261226195417';
import { excerpt, chipFor, mentions, openRow, star, starRow, starKeys, isFav, favFirst } from './parts.js?v=20261226195417';
import { CATS, COMMON, STATUS, TYPES, tabsOf, leftOver } from './templates.js?v=20261226195417';
import { PLACE_KINDS, NOTES, SEEN } from './entries.js?v=20261226195417';
import { portraitBox, faceBox, face } from './portrait.js?v=20261226195417';
import { web, colorOf } from './web.js?v=20261226195417';
import { tree } from './tree.js?v=20261226195417';
import { bringIn, takeOut } from './files.js?v=20261226195417';
import { cleanTitle, steady } from './pages.js?v=20261226195417';
import { HERO_KEYS } from './heroes.js?v=20261226195417';
import { ageOf } from './born.js?v=20261226195417';
import { readFields, askFields, inlineOf } from './fields.js?v=20261226195417';
import { linkHelp } from './editor.js?v=20261226195417';
import { shareWith } from './assign.js?v=20261226195417';
import { statView, statEdit, statText, hasBlock, blockOf } from './stats.js?v=20261226195417';
import { aliasOf, newFace, tells } from '../alias.js?v=20261226195417';
import { Changed } from './history.js?v=20261226195417';

export const cleanFolder = t => t.split('/').map(q => q.replace(/[\\:*?"<>|#^[\]]/g, ' ').replace(/\s+/g, ' ').trim().replace(/^\.+/, '')).filter(Boolean).slice(0, 6).join('/').slice(0, 300);
/* the tab the next entry opens on */
export const startOn = t => { last.tab = t; };
const opened = new Set(), last = { cat: 'person', tab: 'profile' };
const sorter = t => t.replace(/^[^\p{L}\p{N}]+/u, '').replace(/^the /i, '');

export const almanac = { id: 'almanac', name: 'Almanac', about: 'people, places, things, factions and lore, joined to your map', make(ctx, rail, box) {
  const { pages, entries, heroes, me } = ctx;
  let key = null, editing = false, live = [], waiting = null, drawn = '';
  const search = el('input', { type: 'search', placeholder: 'Search, or #tag', 'aria-label': 'Search the almanac' }), cats = el('div', { class: 'cats', role: 'group', 'aria-label': 'Category' }), list = el('div', { class: 'tree' }), fresh = button('New', () => add(last.cat), 'main');
  search.oninput = drawList;
  rail.append(cats, el('div', { class: 'row nowrap' }, search, fresh), list, el('div', { class: 'row railfoot' }, button('Import', () => bringIn(ctx)), button('Export', () => takeOut(ctx))));

  /* ---- the list ---- */
  const row = (e, sub) => openRow(e.name, sub ?? (e.cat === 'person' ? [entries.line(e), STATUS.find(s => s[0] && s[0] === entries.value(e, '@stt'))?.[1]].filter(Boolean).join(', ') : entries.line(e)), e.key === key, () => ctx.go('almanac', e.key), face(e) || el('i', { class: 'dot', style: 'background:' + colorOf(e) }));
  const listed = (e, sub) => starRow(ctx, starKeys(e), e.name, row(e, sub));
  const textOf = entries.text;
  function drawList() {
    cats.replaceChildren(...Object.entries(CATS).map(([k, c]) => { const b = button(c.many, () => { last.cat = k; search.value = ''; drawList(); list.scrollTop = 0; }); b.setAttribute('aria-pressed', String(last.cat === k)); return b; }));
    const q = search.value.trim().toLowerCase();
    if (q) {
      const all = favFirst(ctx, entries.all().sort((a, b) => (b.cat === last.cat) - (a.cat === last.cat) || a.name.localeCompare(b.name)), starKeys), hits = q[0] === '#' ? all.filter(e => tagsIn(textOf(e)).some(t => t === q.slice(1) || t.startsWith(q.slice(1) + '/'))).map(e => listed(e))
        : [...all.filter(e => e.name.toLowerCase().includes(q)).map(e => listed(e)), ...all.filter(e => !e.name.toLowerCase().includes(q)).map(e => [e, excerpt(textOf(e), q)]).filter(x => x[1]).map(x => listed(...x))];
      return list.replaceChildren(...(hits.length ? hits.slice(0, 150) : [el('p', { class: 'dim' }, 'Nothing matches.')]));
    }
    const L = entries.all(last.cat).sort((a, b) => sorter(a.name).localeCompare(sorter(b.name), undefined, { numeric: true }));
    if (!L.length) return list.replaceChildren(el('p', { class: 'dim' }, 'Nothing here yet. Press New to add the first.'));
    // Favorites stand above everything. They stay in their folders too, but aren't listed twice outside of one.
    const fav = L.filter(e => isFav(ctx, starKeys(e)));
    // Folders first. Places on the map are sorted by what they are, unless they've been put in a folder.
    const root = { sub: new Map(), own: [], n: 0 }, order = Object.values(PLACE_KINDS);
    for (const e of L) { let at = root; for (const f of (e.page?.folder || (e.cat === 'place' && e.item ? PLACE_KINDS[e.item.k] || 'Streets and Lines' : '')).split('/').filter(Boolean)) { if (!at.sub.has(f)) at.sub.set(f, { sub: new Map(), own: [], n: 0 }); at = at.sub.get(f); at.n++; } at.own.push(e); }
    const build = (f, path) => [...[...f.sub].sort((a, b) => (order.indexOf(a[0]) + 1 || 99) - (order.indexOf(b[0]) + 1 || 99) || a[0].localeCompare(b[0], undefined, { numeric: true })).map(([name, g]) => {
      const k = path + name, has = q_ => q_.own.some(e => e.key === key) || [...q_.sub.values()].some(has), body = el('div', { class: 'inside' }), d = el('details', { open: opened.has(k) || has(g) }, el('summary', {}, el('span', {}, name), el('small', {}, g.n)), body);
      const fill = () => { if (!body.firstChild) body.append(...build(g, k + '/')); };
      if (d.open) fill();
      d.ontoggle = () => { if (d.open) { opened.add(k); fill(); } else opened.delete(k); };
      return d;
    }), ...f.own.filter(e => f !== root || !fav.includes(e)).map(e => listed(e))];
    list.replaceChildren(...(fav.length ? [el('h4', {}, 'Favorites'), el('div', { class: 'favs' }, ...fav.map(e => listed(e)))] : []), ...build(root, last.cat + '/'));
  }

  /* ---- adding, renaming and removing ---- */
  function add(cat, name = '') {
    cat ||= last.cat;
    const inputs = form('New ' + CATS[cat].one, [['name', 'Name', 'text', 120], ['cat', 'Category', 'pick', Object.entries(CATS).map(([k, c]) => [k, c.one])], ['line', 'In a Few Words', 'text', 200]], { name, cat }, async v => {
      const title = cleanTitle(v.name);
      if (!title) { toast('Give it a name.'); return false; }
      const there = entries.find(title);
      if (there) { toast('There is already an entry by that name.'); return false; }
      last.cat = v.cat;
      if (v.cat === 'person' || v.cat === 'faction') { // these live on the map, so there is one list of them
        if (!ctx.app()) { toast('The map hasn’t loaded yet. Try again in a moment.'); return false; }
        const id = await entries.create(v.cat, v.name, v.cat === 'person' ? { at: v.line ? { r: v.line } : {} } : { f: v.line ? { line: v.line } : {} });
        waiting = { id, edit: true }; land();
      } else { const id = await pages.add({ title, cat: v.cat, f: v.line ? { line: v.line } : {} }); waiting = { id, edit: true }; land(); }
    });
    inputs.name.focus();
  }
  /* open something new once both the map and the pages know about it */
  function land() { if (waiting && entries.get(waiting.id)) { const w = waiting; waiting = null; last.tab = 'profile'; ctx.go('almanac', w.id, w.edit); } }
  function settings(e) {
    const folders = [...new Set(pages.all('entry').filter(p => p.cat === e.cat).map(p => p.folder).filter(Boolean))].sort(), spot = !e.item;
    const f = [['name', 'Name', 'text', 120], ['folder', 'Folder (Optional)', 'text', 300]];
    if (spot) f.push(['cat', 'Category', 'pick', Object.entries(CATS).map(([k, c]) => [k, c.one])], ['map', 'Same As This Name on the Map (Optional)', 'text', 200]);
    const inputs = form('Name and Folder', f, { name: e.item ? e.item.n : e.name, folder: e.page?.folder, cat: e.cat }, async v => {
      const title = cleanTitle(v.name), there = title && entries.find(title);
      if (!title) { toast('Give it a name.'); return false; }
      if (there && there !== e) { toast('Something else already has that name.'); return false; }
      const w = spot && v.map ? me.world.find(v.map) : null;
      if (spot && v.map && !w) { toast('Pick a name from the map’s list.'); return false; }
      if (w && pages.forMap(w.id)) { toast(w.name + ' already has an entry with notes of its own.'); return false; }
      const id = await entries.page(e);
      if (e.item && v.name !== e.item.n) ctx.app()?.edit(e.key, { n: v.name });
      if (title !== e.name) await pages.rename(id, title);
      const d = { folder: cleanFolder(v.folder) }; if (spot) d.cat = v.cat; if (w) { d.map = w.id; d.cat = w.sort; }
      await pages.save(id, d);
      if (e.item && v.name !== e.item.n) await me.world.refresh();
      if (w) ctx.go('almanac', w.id);
    }, e.page && e.item && !plan(e).clears && button(e.hero ? 'Clear My Own Notes' : 'Clear Everything Written Here', async ev => {
      const b = ev.currentTarget; if (!b.dataset.sure) { b.dataset.sure = 1; b.textContent = 'Click Again to Confirm'; return; }
      try { await pages.remove(e.page.id); $('#dlg').close(); } catch (x) { problem(x); }
    }, 'line danger'));
    if (folders.length) { inputs.folder.setAttribute('list', 'folders'); inputs.folder.after(el('datalist', { id: 'folders' }, ...folders.map(q => el('option', { value: q })))); }
    if (spot) { inputs.map.setAttribute('list', 'onmap'); inputs.map.after(el('datalist', { id: 'onmap' }, ...me.world.list().map(w => el('option', { value: w.label })))); }
  }

  /* What deleting an entry does. Whatever is in Dossiers goes from there too, and so does a pin. A building goes back to being an ordinary one.
     The ground itself (districts, parks, streets) is only ever taken away on the map, so there it clears what was written. */
  function plan(e) {
    const who = e.hero && heroes.owners(e.hero).join(' and ');
    if (!e.item) return { says: 'This deletes the entry and everything written in it.' };
    if (e.cat !== 'place') return { drops: true, says: 'This deletes everything about ' + e.name + ': the Almanac entry, and their place in Dossiers with its ties.' + (e.hero ? (who ? ' ' + who + ' will lose this character, sheet and all.' : ' The character sheet goes too.') : '') };
    if (e.item.k === 'pin') return { drops: true, says: 'This deletes the entry and takes its pin off the map.' };
    if (e.item.k === 'building') return { drops: true, says: 'This deletes the entry and takes the name, pin and notes off the map. The building stays, as an ordinary one.' };
    return { clears: true, says: 'This clears everything written here. The place stays on the map, and in this list, until you delete it on the map.' };
  }
  function erase(e) {
    const p = plan(e), dlg = $('#dlg'), go = button(p.clears ? 'Clear It' : 'Delete It', async () => {
      go.disabled = true;
      try {
        await leave(); if (parts.notes?.editing) await parts.notes.set(false);
        if (p.drops) {
          const app = ctx.app(), was = app?.drop(e.key);
          if (!was) { toast('The map didn’t take that change. Try again in a moment.'); go.disabled = false; return; }
          await me.losing; dlg.close(); toast('“' + e.name + '” deleted.', 'Undo', () => { app.putBack(was); });
        } else if (e.page) { await pages.remove(e.page.id); dlg.close(); }
        else { dlg.close(); toast('Nothing is written here yet.'); }
        if (!p.clears) { editing = false; if (key === e.key) ctx.go('almanac'); }
      } catch (x) { problem(x); go.disabled = false; }
    }, 'main');
    dlg.replaceChildren(el('h2', {}, (p.clears ? 'Clear ' : 'Delete ') + e.name + '?'), el('p', {}, p.says), el('p', { class: 'dim' }, 'You can undo it right afterward.'), el('div', { class: 'row' }, go, button('Cancel', () => dlg.close())));
    dlg.showModal();
  }

  /* ---- one entry ---- */
  const now = () => entries.get(key);
  function show(what, start) {
    live.forEach(f => f()); live = [];
    if (what?.tag) { search.value = '#' + what.tag; what = key; }
    if (what?.cat) { last.cat = what.cat; what = null; }
    const e = entries.get(what);
    if (e?.key !== key) editing = false;
    key = e?.key || null;
    if (e) last.cat = e.cat;
    if (start) editing = true;
    drawList();
    if (!e) return front();
    draw(start);
  }
  function front() {
    drawn = '';
    const stubs = entries.all().filter(e => e.page?.stub).sort((a, b) => b.page.at - a.page.at), recent = entries.all().filter(e => e.page).sort((a, b) => b.page.changed - a.page.changed).slice(0, 8);
    box.replaceChildren(el('div', { class: 'leaf' }, el('h2', {}, 'World Almanac'), el('div', { class: 'shelf' }, ...Object.entries(CATS).map(([k, c]) => el('button', { type: 'button', style: '--c:' + colorOf({ cat: k }), onclick: () => { last.cat = k; drawList(); document.querySelector('.camp')?.classList.remove('reading'); } }, el('b', {}, entries.all(k).length), c.many))),
      el('p', { class: 'dim' }, 'Everyone and everywhere on your map is already here. Type [[ in any text to link to another entry.'), ...(stubs.length ? [el('h4', {}, 'To Fill In'), ...stubs.map(e => el('div', { class: 'row nowrap' }, row(e), button('Done', () => pages.save(e.page.id, { stub: 0 }).catch(problem))))] : []), recent.length > 0 && el('h4', {}, 'Changed Lately'), ...recent.map(e => row(e))));
  }
  function draw(focus) {
    live.forEach(f => f()); live = [];
    const e = now(), C = CATS[e.cat], tabs = [...tabsOf(e), ...COMMON.filter(t => t[0] !== 'players' || e.item).map(t => e.hero && t[0] === 'notes' ? ['notes', 'GM Notes'] : t)], p = e.page;
    if (last.tab === 'stats' && e.hero) last.tab = 'sheet'; else if (last.tab === 'sheet' && !e.hero) last.tab = 'stats';
    if (!tabs.some(t => t[0] === last.tab)) last.tab = 'profile';
    drawn = sigOf(e);
    const tab = tabs.find(t => t[0] === last.tab), body = el('div', { class: 'tabbody' });
    const line = entries.line(e), st = entries.value(e, '@stt'), spot = e.cat === 'place' ? (e.item && e.key) : entries.ties(e.key).find(t => t.e.cat === 'place' && t.e.item)?.e.key;
    const strip = el('div', { class: 'tabs strip', role: 'group', 'aria-label': 'Parts of this entry' }, ...tabs.map(([k, t]) => { const b = button(t, async () => { await leave(); last.tab = k; draw(); }); b.setAttribute('aria-pressed', String(k === last.tab)); return b; }));
    box.replaceChildren(el('div', { class: 'leaf entry' + (['ties', 'ranks', 'kin'].includes(last.tab) ? ' broad' : '') },
      el('div', { class: 'top' }, ['person', 'thing', 'faction', 'place'].includes(e.cat) && portraitBox(ctx, e, newPicture), el('div', { class: 'names' }, el('small', { class: 'dim' }, C.one + (age(e) ? ', ' + age(e) : '') + (p?.folder ? ', ' + p.folder : '')), el('div', { class: 'starrow' }, el('h2', {}, e.item && e.cat !== 'place' ? e.item.n : e.name), star(ctx, starKeys(e), e.name)), line && el('p', {}, ...inlineOf(ctx, line)), st && el('p', { class: 'gm' }, STATUS.find(s => s[0] === st)?.[1]), entries.alias(e) && el('p', { class: 'dim' }, 'Players see “' + entries.alias(e).n + '”'),
        el('div', { class: 'row' }, spot && button(e.cat === 'place' ? 'Show on Map' : 'Find on Map', () => ctx.zoom(spot)), ctx.has('web') && button('Connections', () => ctx.go('web', e.key)), button('Name and Folder', () => settings(now())), e.cat === 'person' && e.item && button(e.hero ? 'Players' : 'Assign to a Player', () => share(now())), button(plan(e).clears ? 'Clear Entry' : 'Delete', () => erase(now()), 'line danger')), e.hero && el('p', { class: 'lent' }, whose(e.hero)), !e.item && p?.map && ['person', 'faction'].includes(e.cat) && el('p', { class: 'lent' }, 'No longer on the map or in Dossiers.'))),
      strip, body));
    live.push(() => leave(true));
    if (tab[2]) fields(e, tab, body, focus);
    else if (tab[0] === 'notes') {
      const only = e.hero ? 'Your own notes on this character. The player can’t open them, and neither can anyone else.' : 'Anything that doesn’t fit the template. Only you can read this.';
      const put = () => { const w = writing(noted(now()), now().page.id, { name: 'Notes', empty: only }); live.push(() => w.stop()); parts.notes = w; body.replaceChildren(w.node); return w; };
      if (p) put(); else body.replaceChildren(el('p', { class: 'dim' }, only), button('Write Notes', async () => { try { await entries.page(now()); drawn = ''; parts.startNotes = true; refresh(true); } catch (x) { problem(x); } }));
      if (parts.startNotes && p) { parts.startNotes = false; parts.notes.set(true); }
      if (e.hero) body.append(...[e.item?.notes && el('div', { class: 'fromMap' }, el('h4', {}, 'GM Notes from the Map'), el('p', {}, e.item.notes)), ...leftOver(e).map(([[k, label], t]) => el('section', { class: 'part private' }, el('h3', {}, label), el('div', { class: 'prose' }, ...render(t, { link: ctx.link, tag: ctx.tag })), HERO_KEYS.has(k) && button('Move to the Shared Entry', () => hand(e, k, t)))), hasBlock({ sb: p?.sb }) && el('section', { class: 'part private' }, el('h3', {}, 'Your Stat Block from Before'), statView(ctx, p))].filter(Boolean));
      const m = mentions(ctx, [e.name, e.label, entries.alias(e)?.n].filter(Boolean), p?.id); if (m) body.append(m);
    } else if (tab[0] === 'ties') tiesTab(e, body);
    else if (tab[0] === 'players') playersTab(e, body);
    else if (tab[0] === 'stats' || tab[0] === 'sheet') statsTab(e, body);
    else { const t = tree(ctx, e.key, tab[0]); parts.tree = t; body.append(t.node); }
  }
  /* the same notes box, but what is written in it can be undone */
  const noted = e => Object.assign(Object.create(ctx), { pages: { get: pages.get, save: async (id, d, was) => { const old = pages.get(id)?.body || ''; await pages.save(id, d, was); if (d.body != null) ctx.history.note({ key: e.key, name: e.name, k: NOTES, label: 'Notes', was: old, now: d.body, typed: true }); } } });
  /* ---- players' characters ---- */
  const whose = h => { const L = heroes.owners(h); return L.length ? 'Shared with ' + L.join(' and ') + '. Ties, GM Notes and Players See stay with you.' : 'A player character nobody plays right now. Only you can open it.'; };
  const share = e => shareWith(me, heroes, { item: e.item, hero: e.hero, page: e.page, release: e.hero && (async () => { const id = await entries.page(e); await heroes.release(e.key, pages.get(id), d => pages.save(id, d), statText); entries.build(); draw(); }) });
  async function hand(e, k, t) { try { await heroes.put(e.key, k, [entries.value(e, k), t].filter(Boolean).join('\n\n')); await pages.change(e.page.id, p => ({ f: Object.fromEntries(Object.entries(p.f).filter(q => q[0] !== k)) })); entries.build(); draw(); } catch (x) { problem(x); } }
  /* only the picture is drawn again, so notes being written beside it are left alone */
  const newPicture = () => { entries.build(); const e = now(); if (e) box.querySelector('.picbox')?.replaceWith(portraitBox(ctx, e, newPicture)); };
  const parts = {}, age = e => ageOf(entries.value(e, 'born'), entries.value(e, 'died'), pages.today, entries.value(e, '@stt'));
  const sigOf = e => steady([e.key, e.cat, e.name, e.item && [e.item.n, e.item.r, e.item.stt, e.item.ft, e.item.notes, e.item.pn, e.item.gm, e.item.ae], e.page && [e.page.id, e.page.f, e.page.pic, e.page.shape, e.page.folder, e.page.sb], e.hero && [e.hero, whose(e.hero)], pages.today, last.tab, last.tab === 'ties' && entries.ties(e.key).map(t => [t.e.key, t.e.name, t.how, t.gm])]);
  /* save whatever is still being typed */
  let boxes = [];
  const leave = quiet => { const all = Promise.all(boxes.map(b => b())); if (quiet) { boxes = []; } return all; };

  function fields(e, tab, body, focus) {
    boxes = [];
    const F = tab[2], fromMap = tab[0] === 'profile' && !e.hero && [e.item?.notes].filter(Boolean);
    const bar = el('div', { class: 'row inkbar' }, button(editing ? 'Done' : 'Edit', async () => { await leave(); editing = !editing; draw(editing); }, editing ? 'main' : 'line'), editing && el('span', { class: 'dim saved' }, 'Saves as you go. Type [[ to link a name.' + (e.hero ? ' The player reads this too.' : '')));
    body.replaceChildren(bar);
    if (!editing) {
      if (fromMap?.length) body.append(el('div', { class: 'fromMap' }, el('h4', {}, 'GM Notes from the Map'), ...fromMap.map(t => el('p', {}, t))));
      const all = readFields(ctx, F, k => entries.value(e, k), pages.today); body.append(...all);
      if (!all.length && !fromMap?.length) body.append(el('p', { class: 'dim' }, 'Nothing here yet. Edit to fill in ' + F.filter(f => f[0] !== 'line').slice(0, 3).map(f => f[1].toLowerCase()).join(', ') + ' and more.'));
      return;
    }
    const onMap = 'Kept on the map, so players see it if ' + (e.cat === 'person' ? 'this person isn’t' : 'this faction isn’t') + ' hidden';
    const ask = askFields(ctx, F, k => entries.value(e, k), (k, v, was) => entries.put(entries.get(e.key) || e, k, v, was), { today: pages.today, note: k => k[0] === '@' && e.item && (entries.alias(e) && k !== SEEN ? 'Only you see this. Players see the alter ego’s, set under Players See' : onMap) });
    boxes.push(...ask.keeps); body.append(...ask.nodes);
    if (focus) requestAnimationFrame(() => body.querySelector('.ask input, .ask textarea')?.focus({ preventScroll: true }));
  }

  const blockNow = p => { const b = blockOf(p); return { v: b.v, more: b.more.map(([k, t]) => ({ k, t })) }; };
  /* The same kind of block a generic foe has, so either can be dropped into a fight. */
  function statsTab(e, body) {
    boxes = [];
    let was = blockNow(e.own); const save = async sb => { if (e.hero) { await heroes.sheet(e.key, sb, was); was = sb; return; } const id = await entries.page(entries.get(e.key) || e); await pages.save(id, { sb, f: (({ stats, ...f }) => f)(pages.get(id)?.f || {}) }); }, box_ = editing && statEdit(ctx, e.own, save);
    if (box_) boxes.push(box_.flush);
    const from = [...pages.all('foe').map(p => [p.id, p.title, p]), ...entries.all('person').filter(q => q !== e && hasBlock(q.own)).map(q => [q.key, q.name, q.own])], copy = el('select', { 'aria-label': 'Start from another stat block' }, el('option', { value: '' }, 'Copy From…'), ...from.map(q => el('option', { value: q[0] }, q[1])));
    copy.onchange = async () => { const q = from.find(q => q[0] === copy.value); if (!q) return; const b = blockOf(q[2]); try { await save({ v: b.v, more: b.more.map(([k, t]) => ({ k, t })) }); boxes = []; entries.build(); draw(); } catch (x) { problem(x); } };
    body.append(el('div', { class: 'row inkbar' }, button(editing ? 'Done' : 'Edit', async () => { await leave(); editing = !editing; entries.build(); draw(); }, editing ? 'main' : 'line'), !hasBlock(e.own) && from.length > 0 && copy, editing && el('span', { class: 'dim saved' }, 'Saves as you go.')), box_ ? box_.node : statView(ctx, e.own) || el('p', { class: 'dim' }, e.hero ? 'Nothing here yet. This is a simple sheet for now. The full one comes once you pick an edition.' : 'No stat block yet. Edit to fill it in, or copy one to start from.'));
  }

  /* The fields the map already shows players. They are changed here and there alike, because there is only one copy. */
  function playersTab(e, body) {
    boxes = []; parts.alias = parts.also = null;
    const i = e.item, put = async d => { if (!ctx.app()?.edit(e.key, d)) return toast('The map didn’t take that change. Try again in a moment.'); await me.world.refresh(); };
    const hide = el('input', { type: 'checkbox', checked: !!i.gm, onchange: ev => put({ gm: ev.target.checked ? 1 : undefined }) }), text = el('textarea', { rows: 6, value: i.pn || '', 'aria-label': 'What players can read', placeholder: 'What anyone in the city might know' });
    let was = text.value;
    const keep = async () => { const v = text.value.trim(); if (v !== was) { const old = was; was = v; await put({ pn: v || undefined }); if (ctx.item(e.key)?.pn === (v || undefined)) ctx.history.note({ key: e.key, name: e.name, k: SEEN, label: 'Players See', was: old, now: v }); parts.alias?.(); } };
    text.onchange = keep; boxes.push(keep);
    const also = el('div', {});
    parts.also = () => {
      const i = ctx.item(e.key) || e.item, a = aliasOf(i), app = ctx.app(), v = a ? { r: a.r, stt: a.s, ft: a.ft } : i;
      const ties = (app?.tiedTo(e.key) || []).filter(t => !t.gm && t.open && (!a || a.show?.includes(t.id)) && !t.alias).map(t => app.title(app.M.items.get(t.id), true) + (t.how ? ' (' + t.how + ')' : ''));
      const seen = [e.cat === 'person' && ['Role', v.r], e.cat === 'person' && (v.stt || !a) && ['Status', STATUS.find(s => s[0] === (v.stt || ''))?.[1]], e.cat === 'faction' && v.ft && ['Type', TYPES.find(t => t[0] === v.ft)?.[1]], ['Ties', ties.join(', ')]].filter(q => q && q[1]);
      also.replaceChildren(...(seen.length ? [el('p', { class: 'dim' }, i.gm ? 'Once shown, they will also see:' : 'They can also see:'), el('dl', { class: 'facts' }, ...seen.flatMap(([k, t]) => [el('dt', {}, k), el('dd', {}, unlinked(t))]))] : []));
    };
    body.append(el('div', { class: 'seen' }, el('label', { class: 'tick' }, el('span', {}, 'Hidden from players'), hide), ...(['person', 'faction'].includes(e.cat) ? alterEgo(e, put) : []), el('div', { class: 'ask' }, el('label', {}, 'Players Can See'), text),
      also,
      el('p', { class: 'dim' }, 'These are the map’s own fields. Players get changes when you update the players’ map. ' + (e.hero ? 'The rest of the party sees the name, picture, role, status and this text on the Characters tab right away, unless this character is hidden or has an alter ego.' : 'Everything else in this entry is only yours.'))));
    parts.also();
  }
  /* What players get in place of the real thing: a name, portrait, role and status of their own, and only the ties picked here. It is all kept
     when it's switched off, so it can be switched on again. */
  function alterEgo(e, put) {
    const item = () => ctx.item(e.key) || e.item, had = item().ae || {}, one = e.cat === 'person', pick = (id, opts, v) => { const s = el('select', { id }, ...opts.map(([k, t]) => el('option', { value: k }, t))); s.value = v || ''; return s; };
    const on = el('input', { type: 'checkbox', checked: !!aliasOf(item()) }), name = el('input', { id: 'f-alias', maxlength: 120, autocomplete: 'off', placeholder: 'The name players know', value: had.n || '' });
    const role = el('input', { id: 'f-aliasrole', maxlength: 400, autocomplete: 'off', placeholder: 'What the city thinks they do', value: had.r || '' }), help = linkHelp(ctx, role);
    role.addEventListener('input', help.look); role.addEventListener('keydown', ev => { help.key(ev); });
    const kind = one ? pick('f-aliaskind', [['', 'Tell players nothing'], ...STATUS.filter(s => s[0])], had.s) : pick('f-aliaskind', [['', 'Tell players nothing'], ...TYPES.filter(t => t[0] !== 'other')], had.ft);
    const pic = faceBox(ctx, () => item().ae?.p, id => save({ p: id })), hint = el('p', { class: 'dim' }), adder = el('select', { id: 'f-aliasties' }), picked = el('div', {}), about = el('div', {});
    const more = el('div', { class: 'ask' }, el('label', { for: 'f-alias' }, 'Name Players See'), name, el('label', {}, 'Portrait Players See'), el('div', { class: 'facerow' }, pic.node, hint),
      ...(one ? [el('label', { for: 'f-aliasrole' }, 'Role Players See'), help.node, role] : []), el('label', { for: 'f-aliaskind' }, one ? 'Status Players See' : 'Type Players See'), kind,
      el('label', { for: 'f-aliasties' }, 'Ties Players See'), el('div', { class: 'pickties' }, adder, picked), about);
    const GROUPS = [['Places', k => !['person', 'faction', 'event', 'session'].includes(k)], ['People', k => k === 'person'], ['Factions', k => k === 'faction'], ['Sessions and Events', k => k === 'event' || k === 'session']];
    const drawTies = () => {
      const show = item().ae?.show || [], all = (ctx.app()?.tiedTo(e.key) || []).sort((a, b) => a.name.localeCompare(b.name)), free = all.filter(t => !t.gm && !show.includes(t.id)), secret = all.filter(t => t.gm).length;
      const words = t => t.name + (t.how ? ' (' + t.how + ')' : '') + (t.open ? '' : ', hidden from players');
      adder.replaceChildren(el('option', { value: '' }, free.length ? 'Choose one to show…' : all.length ? 'Nothing more to show' : 'No ties yet'), ...GROUPS.map(([g, is]) => [g, free.filter(t => is(t.k))]).filter(g => g[1].length).map(([g, L]) => el('optgroup', { label: g }, ...L.map(t => el('option', { value: t.id }, words(t))))));
      adder.disabled = !free.length;
      const L = all.filter(t => show.includes(t.id));
      picked.replaceChildren(...[L.length > 0 && el('ul', {}, ...L.map(t => el('li', {}, el('span', {}, t.name, t.how && el('small', {}, ' ' + t.how), t.gm ? el('small', { class: 'gm' }, ' Secret, so players still don’t see it') : !t.open ? el('small', {}, ' Hidden, so players still don’t see it') : t.alias && el('small', {}, ' Has an alter ego too, so pick this tie there as well')), button('Hide', () => save({ show: (item().ae?.show || []).filter(q => q !== t.id) }).catch(problem))))),
        el('p', { class: 'dim' }, (L.length ? 'Every other tie stays with you.' : 'Players see none of these until you choose them.') + (secret ? ' Ties marked Secret aren’t offered.' : ''))].filter(Boolean));
    };
    adder.onchange = () => { const id = adder.value; if (id) save({ show: [...(item().ae?.show || []), id] }).catch(problem); };
    const look = () => {
      const i = item(), a = aliasOf(i), says = [], other = a && entries.all().find(q => q.key !== e.key && [q.name, q.label].some(n => n.toLowerCase() === a.n.toLowerCase()));
      more.hidden = !on.checked;
      if (!a) says.push(['warn', 'Until you type a name, players see “' + i.n + '”.']);
      else {
        says.push(['dim', 'Players only get “' + a.n + '”. In news and recaps, link [[' + a.n + ']] for what players know. A link to [[' + i.n + ']] is plain text to them.']);
        if (me.world.get(e.key)?.hidden === false) says.push(['warn', 'The players’ map still shows “' + i.n + '” until you update it.']);
        if (other) says.push(['warn', 'There is another entry called “' + a.n + '”. If it’s the same ' + (one ? 'person' : 'group') + ', delete or hide it, or players will see both.']);
        const open = [['Players Can See', i.pn], ['Role Players See', a.r], ['Ties Players See', (ctx.app()?.tiedTo(e.key) || []).filter(t => !t.gm && a.show?.includes(t.id)).map(t => t.how).join('\n')]].filter(q => tells(i.n, a.n, q[1])).map(q => q[0]);
        if (open.length) says.push(['warn', 'The real name is in: ' + open.join(', ') + '. Players can read that.']);
      }
      pic.look(); drawTies(); parts.also?.();
      hint.textContent = i.ae?.p ? 'Players see this one on the map, under Dossiers. The picture at the top of this page stays with you.' : 'Optional. Players see it on the map, under Dossiers. Without one they get no picture, and the one at the top of this page always stays with you.';
      about.replaceChildren(...says.map(([c, t]) => el('p', { class: c }, t)));
    };
    const same = (a, b) => steady(a || null) === steady(b || null);
    /* d: what changes besides the boxes. Anything empty is left out. */
    const save = async (d = {}) => {
      const was = item().ae, all = { p: was?.p, show: was?.show, n: name.value.replace(/\s+/g, ' ').trim(), r: role.value.trim(), [one ? 's' : 'ft']: kind.value, ...d }, kept = Object.fromEntries(Object.entries(all).filter(([, v]) => v?.length));
      const next = Object.keys(kept).length ? { ...kept, i: was?.i || newFace(), ...(on.checked ? {} : { off: 1 }) } : undefined;
      if (!same(was, next)) {
        await put({ ae: next });
        if (same(item().ae, next)) ctx.history.note({ key: e.key, name: e.name, label: 'the alter ego of ' + e.name, back: async () => {
          if (!same(ctx.item(e.key)?.ae, next)) throw new Changed('The alter ego of ' + e.name + ' has changed again since, so it was left alone.');
          if (!ctx.app()?.edit(e.key, { ae: was })) throw new Error('the map refused the change');
          await me.world.refresh();
        } });
        entries.build();
      }
      on.checked = on.checked && (!!aliasOf(item()) || !name.value.trim()); look();
    };
    on.onchange = async () => { try { await save(); if (on.checked && !name.value) name.focus(); } catch (x) { problem(x); } };
    name.onchange = role.onchange = kind.onchange = () => save().catch(problem); boxes.push(() => save());
    parts.alias = look; look();
    return [el('label', { class: 'tick' }, el('span', {}, 'Alter Ego'), on), more];
  }
  function tiesTab(e, body) {
    const T = entries.ties(e.key), who = el('input', { list: 'everyone', placeholder: 'Who or what', 'aria-label': 'Tie to' }), how = el('input', { placeholder: 'Sister, rival, owes them money', 'aria-label': 'How they’re tied', maxlength: 80 }), gm = el('input', { type: 'checkbox' });
    const tie = async () => { const o = entries.find(who.value); if (!o || o.key === e.key) return toast('Pick a name from the list.'); try { await entries.tie(now(), o, how.value.trim(), gm.checked); await settle(); } catch (x) { problem(x); } };
    how.onkeydown = ev => { if (ev.key === 'Enter') tie(); };
    const edit = t => form(e.name + ' and ' + t.e.name, [['how', 'How They’re Tied', 'text', 80], ['gm', 'Secret from Players', 'check']], t, async v => { await entries.tie(now(), entries.get(t.e.key), v.how, v.gm); await settle(); }, button('Cut Tie', async () => { try { await entries.tie(now(), entries.get(t.e.key), null); $('#dlg').close(); await settle(); } catch (x) { problem(x); } }, 'line danger'));
    const settle = async () => { await new Promise(r => setTimeout(r, 30)); entries.build(); drawn = ''; refresh(true); };
    const w = T.length > 0 && web(ctx, e.key, { pick: k => ctx.go('almanac', k) });
    body.append(...[w && w.node, el('div', { class: 'row addtie' }, el('label', { class: 'mini grow' }, el('span', {}, 'Tie To'), who), el('label', { class: 'mini grow' }, el('span', {}, 'How'), how), el('label', { class: 'tick small' }, el('span', {}, 'Secret'), gm), button('Add Tie', tie, 'main')), el('datalist', { id: 'everyone' }, ...entries.all().filter(q => q !== e).map(q => el('option', { value: q.name }, CATS[q.cat].one))),
      ...Object.entries(CATS).map(([k, c]) => { const L = T.filter(t => t.e.cat === k); return L.length > 0 && el('div', { class: 'ties' }, el('h4', {}, c.many), ...L.map(t => el('div', { class: 'tierow' }, chipFor(ctx, t.e), el('span', {}, t.how, t.gm && el('small', { class: 'gm' }, ' Secret')), button('Edit', () => edit(t))))); })].filter(Boolean));
  }

  function refresh() {
    land();
    if (key && !entries.get(key)) return show(null);
    drawList();
    if (!key) return front();
    const e = now();
    // While something is being edited it isn't redrawn, so nothing jumps under the cursor.
    if (editing && box.querySelector('.ask')) return;
    if (last.tab === 'players' && box.querySelector('.seen')?.contains(document.activeElement)) return;
    if (last.tab === 'notes' && drawn && e.page && parts.notes?.node.isConnected) return parts.notes.refresh(true);
    if (drawn !== sigOf(e)) { const top = box.scrollTop; draw(); box.scrollTop = top; }
    else if (last.tab === 'ranks' || last.tab === 'kin') parts.tree?.refresh();
  }
  return { show, refresh, add,
    settle: async () => { await leave(); if (parts.notes?.editing && parts.notes.node.isConnected) await parts.notes.save(); },
    redo(e) { if (key && now() && (!e || e.key === key) && !(parts.notes?.editing && parts.notes.node.isConnected)) { boxes = []; const top = box.scrollTop; draw(); box.scrollTop = top; } },
    stop() { live.forEach(f => f()); } };
} };
