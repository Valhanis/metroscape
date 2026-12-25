/* Fights are run on the table, so all this does is put everyone's stat blocks on the screen at once.
   A fight is a scene of a session's plan with who: [{ id, t: the key of a person or generic foe, or '' for a bare name, name, n: how many }] */
import { el, button, problem } from '../ui.js?v=20261225093422';
import { statView, hasBlock } from './stats.js?v=20261225093422';
import { face } from './portrait.js?v=20261225093422';

export const makeId = () => Math.random().toString(36).slice(2, 9);
/* what a fighter points at: { name, page, e } */
export function fighter(ctx, w) {
  const e = w.t && ctx.entries.get(w.t), p = e ? e.page : w.t ? ctx.pages.get(w.t) : null;
  return { name: e ? e.name : p?.title || w.name, page: p, e };
}
export const sizeOf = who => (who || []).reduce((n, w) => n + (w.n || 1), 0);
const many = v => Math.min(99, Math.max(1, Math.round(+v) || 1));

/* The boxes that add somebody. change(fn) edits the list of fighters. */
let lists = 0;
export function adder(ctx, change) {
  const id = 'fighters' + ++lists, names = el('datalist', { id }), name = el('input', { list: id, placeholder: 'A foe or a person', 'aria-label': 'Who to add', maxlength: 120 }), n = el('input', { type: 'number', min: 1, max: 99, value: 1, 'aria-label': 'How many', class: 'howmany' });
  // Those with a stat block come first.
  name.onfocus = () => { const P = ctx.entries.all('person').sort((a, b) => hasBlock(b.page) - hasBlock(a.page)); names.replaceChildren(...ctx.pages.all('foe').map(p => el('option', { value: p.title }, 'Generic')), ...P.map(e => el('option', { value: e.name }, hasBlock(e.page) ? 'Person, has a stat block' : 'Person'))); };
  const add = async () => {
    const t = name.value.trim(); if (!t) return name.focus();
    const r = ctx.resolve(t), key = r && (r.sort === 'foe' || (r.sort === 'entry' && r.e.cat === 'person')) ? r.id : '', k = many(n.value);
    try {
      await change(who => { const had = key && who.find(w => w.t === key); return had ? who.map(w => w === had ? { ...w, n: many((w.n || 1) + k) } : w) : [...who, { id: makeId(), t: key, name: r?.name || t, n: k }]; });
      name.value = ''; n.value = 1; name.focus();
    } catch (e) { problem(e); }
  };
  for (const i of [name, n]) i.onkeydown = ev => { if (ev.key === 'Enter') { ev.preventDefault(); add(); } };
  return el('div', { class: 'row nowrap adder' }, n, name, names, button('Add', add));
}
/* Who is in it, for the plan. */
export function roster(ctx, who, change) {
  return el('div', { class: 'roster' }, ...(who || []).map(w => {
    const f = fighter(ctx, w), n = el('input', { type: 'number', min: 1, max: 99, value: w.n || 1, class: 'howmany', 'aria-label': 'How many of ' + f.name });
    n.onchange = () => change(L => L.map(q => q.id === w.id ? { ...q, n: many(n.value) } : q)).catch(problem);
    return el('div', { class: 'row nowrap' }, n, w.t && (f.page || f.e) ? el('button', { type: 'button', class: 'chip', onclick: () => f.e ? ctx.openStats(f.e.key) : ctx.open({ sort: 'foe', id: w.t }) }, f.e && face(f.e), f.name) : el('span', {}, f.name), el('small', { class: 'dim' }, hasBlock(f.page) ? '' : 'No stat block yet'), el('span', { class: 'gap' }), button('Remove', () => change(L => L.filter(q => q.id !== w.id)).catch(problem)));
  }), adder(ctx, change));
}

/* Everyone's stat blocks, over the whole window. o: { title, who(): the fighters as they are now, change(fn): edits them } */
export function fight(base, o) {
  base.closeFight?.();
  const grid = el('div', { class: 'cards' }), before = document.activeElement, ctx = Object.assign(Object.create(base), { open(t, s) { close(); base.open(t, s); } });
  ctx.link = (name, words) => { const r = base.resolve(name); return r ? el('button', { type: 'button', class: 'to ' + (r.e?.cat || r.sort), onclick: () => ctx.open(r) }, words || name) : words || name; };
  ctx.tag = t => '#' + t;
  let drawn = '', shut = false;
  function draw() {
    const who = o.who(); if (!who) return close();
    const L = who.map(w => [w, fighter(ctx, w)]), sig = JSON.stringify(L.map(([w, f]) => [w, f.name, f.page?.sb, f.page?.f?.stats, f.page?.thumb]));
    if (sig === drawn) return; drawn = sig;
    grid.replaceChildren(...L.map(([w, f]) => el('article', { class: 'foe' }, el('header', {}, f.e && face(f.e), el('h3', {}, f.name), w.n > 1 && el('b', { class: 'times' }, '×' + w.n)), statView(ctx, f.page) || el('p', { class: 'dim' }, 'No stat block yet.'))), ...(L.length ? [] : [el('p', { class: 'note' }, 'Nobody is in this fight yet. Add them below.')]));
  }
  const shutter = button('Close', () => close(), 'main'), node = el('div', { class: 'fight', role: 'dialog', 'aria-modal': 'true', 'aria-label': o.title }, el('div', { class: 'row bar' }, el('h2', {}, o.title), el('span', { class: 'gap' }), shutter), grid, el('div', { class: 'fightfoot' }, adder(ctx, o.change)));
  const keys = ev => {
    if (document.querySelector('#dlg').open) return;
    if (ev.key === 'Escape') { ev.preventDefault(); return close(); }
    if (ev.key !== 'Tab') return;
    const F = [...node.querySelectorAll('button, input')], a = document.activeElement; // keep the keyboard inside
    if (!node.contains(a) || a === F[ev.shiftKey ? 0 : F.length - 1]) { ev.preventDefault(); F[ev.shiftKey ? F.length - 1 : 0].focus(); }
  };
  const off = base.pages.listen(draw);
  function close() { if (shut) return; shut = true; off(); document.removeEventListener('keydown', keys); node.remove(); base.closeFight = null; before?.focus?.({ preventScroll: true }); }
  base.closeFight = close;
  document.addEventListener('keydown', keys); document.body.append(node); draw(); shutter.focus();
}
