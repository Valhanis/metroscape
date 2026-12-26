/* Stat blocks for people who don't need an almanac entry: gangsters, guards, robots by the dozen. */
import { el, button, problem } from '../ui.js?v=20261226040520';
import { titleBox, field, remover, mentions, openRow, star, starRow, starKeys, isFav } from './parts.js?v=20261226040520';
import { hasBlock, statView, statEdit } from './stats.js?v=20261226040520';
import { cleanFolder } from './almanac.js?v=20261226040520';
import { face } from './portrait.js?v=20261226040520';

export const foes = { id: 'foes', name: 'Stat Blocks', about: 'generic foes to use in as many fights as you like', make(ctx, rail, box) {
  const { pages, entries } = ctx;
  let id = null, editing = false, edit = null, parts = [], body = null, drawn = '';
  const search = el('input', { type: 'search', placeholder: 'Search', 'aria-label': 'Search stat blocks' }), list = el('div', { class: 'tree' });
  search.oninput = drawList;
  rail.append(el('div', { class: 'row nowrap' }, search, button('New', () => add({ title: 'New Foe' }), 'main')), list);
  async function add(d) { try { const n = await pages.add({ kind: 'foe', folder: '', sb: { v: {}, more: [] }, ...d }); editing = true; ctx.go('foes', n, true); } catch (e) { problem(e); } }
  const lineOf = p => [p.sb?.v?.pl && 'PL ' + p.sb.v.pl, p.sb?.v?.tough && 'Toughness ' + p.sb.v.tough].filter(Boolean).join(', ');
  function drawList() {
    const q = search.value.trim().toLowerCase(), fits = t => t.toLowerCase().includes(q), all = pages.all('foe').filter(p => fits(p.title + ' ' + (p.folder || ''))).sort((a, b) => (a.folder || '').localeCompare(b.folder || '') || a.title.localeCompare(b.title, undefined, { numeric: true })), known = entries.all('person').filter(e => hasBlock(e.own) && fits(e.name)).sort((a, b) => a.name.localeCompare(b.name));
    const foeRow = p => starRow(ctx, [p.id], p.title, openRow(p.title, lineOf(p), p.id === id, () => ctx.go('foes', p.id))), manRow = e => starRow(ctx, starKeys(e), e.name, openRow(e.name, lineOf(e.own), false, () => ctx.openStats(e.key), face(e)));
    const favFoe = p => isFav(ctx, [p.id]), favMan = e => isFav(ctx, starKeys(e)), fav = [...all.filter(favFoe).sort((a, b) => a.title.localeCompare(b.title, undefined, { numeric: true })).map(foeRow), ...known.filter(favMan).map(manRow)], others = known.filter(e => !favMan(e));
    const groups = new Map(); for (const p of all.filter(p => !favFoe(p))) { const f = p.folder || ''; groups.has(f) ? groups.get(f).push(p) : groups.set(f, [p]); }
    list.replaceChildren(...(fav.length ? [el('h4', {}, 'Favorites'), el('div', { class: 'favs' }, ...fav)] : []), ...[...groups].flatMap(([f, L]) => [f && el('h4', {}, f), ...L.map(foeRow)].filter(Boolean)), ...(others.length ? [el('h4', {}, 'People with Stat Blocks'), ...others.map(manRow)] : []), ...(all.length || known.length ? [] : [el('p', { class: 'dim' }, q ? 'Nothing matches.' : 'Nothing here yet.')]));
  }
  function show(what, start) {
    leave(); parts = [];
    const next = pages.get(what)?.kind === 'foe' ? what : null;
    if (next !== id && !start) editing = false;
    id = next; drawList();
    if (!id) return box.replaceChildren(el('div', { class: 'leaf' }, el('h2', {}, 'Stat Blocks'), el('p', { class: 'dim' }, 'Keep one block for each kind of foe, then add as many of them as you like to a fight on a session’s plan. People from the Almanac keep their own block on their Statblock tab.')));
    const title = titleBox(ctx, id), folder = field(ctx, id, 'folder', 'Group (Optional)', { maxlength: 100, placeholder: 'Mob, Police, Robots', tidy: cleanFolder }), under = el('div', {});
    under.refresh = () => under.replaceChildren(...[mentions(ctx, [pages.get(id)?.title || ''], id)].filter(Boolean));
    parts = [title, folder, under]; body = el('div', {});
    box.replaceChildren(el('div', { class: 'leaf' }, el('div', { class: 'starrow' }, title, star(ctx, [id], pages.get(id).title)), el('div', { class: 'row meta' }, folder, el('span', { class: 'gap' }), button('Duplicate', async () => { await edit?.flush(); const p = pages.get(id); add({ title: p.title, folder: p.folder || '', sb: p.sb || { v: {}, more: [] } }); }), remover(ctx, id, 'foes')), body, under));
    draw(); under.refresh();
    if (start) requestAnimationFrame(() => { title.focus(); title.select(); });
  }
  function draw() {
    const mine = id, p = pages.get(id), done = button(editing ? 'Done' : 'Edit', async () => { await edit?.flush(); editing = !editing; draw(); }, editing ? 'main' : 'line'), bar = el('div', { class: 'row inkbar' }, done, editing && el('span', { class: 'dim saved' }, 'Saves as you go.'));
    drawn = JSON.stringify(p.sb); edit = editing ? statEdit(ctx, p, sb => pages.save(mine, { sb })) : null;
    body.replaceChildren(bar, edit ? edit.node : statView(ctx, p) || el('p', { class: 'dim' }, 'Nothing here yet. Edit to fill it in.'));
  }
  const leave = () => { edit?.flush(); edit = null; };
  return { show, refresh() { drawList(); if (!id) return; if (!pages.get(id)) return show(null); for (const p of parts) p.refresh?.(); if (!editing && drawn !== JSON.stringify(pages.get(id).sb)) draw(); }, stop: leave };
} };
