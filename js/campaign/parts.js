/* Pieces the modules share. */
import { el, deleter, toast, problem } from '../ui.js?v=20261226023920';
import { face } from './portrait.js?v=20261226023920';
import { mark } from '../paper.js?v=20261226023920';
import { cleanTitle, same, nameOf } from './pages.js?v=20261226023920';

/* The big name at the top of a page. Changing it brings every link along. */
export function titleBox(ctx, id) {
  const { pages } = ctx, i = el('input', { class: 'title', 'aria-label': 'Title', maxlength: 150, value: pages.get(id)?.title || '' });
  i.onkeydown = ev => { if (ev.key === 'Enter') i.blur(); };
  i.onchange = async () => {
    const t = cleanTitle(i.value);
    if (!t) { i.value = pages.get(id).title; return; }
    try { const got = await pages.rename(id, t); if (!same(got, t)) toast('That name was taken, so this one is “' + got + '”.'); i.value = got; } catch (e) { problem(e); }
  };
  i.refresh = () => { if (document.activeElement !== i) i.value = pages.get(id)?.title || ''; };
  return i;
}
/* A field that saves when you leave it. */
export function field(ctx, id, key, label, props = {}) {
  const now = () => ctx.pages.get(id)?.[key] ?? '', i = el(props.pick ? 'select' : 'input', { ...props, pick: null, 'aria-label': label }, ...(props.pick || []).map(([v, t]) => el('option', { value: v }, t)));
  i.value = now();
  i.onchange = () => ctx.pages.save(id, { [key]: props.type === 'number' ? (i.value === '' ? null : +i.value) : props.tidy ? (i.value = props.tidy(i.value)) : i.value.trim() }).catch(problem);
  const node = el('label', { class: 'mini' }, el('span', {}, label), i);
  node.refresh = () => { if (document.activeElement !== i) i.value = now(); };
  return node;
}
export const remover = (ctx, id, then) => deleter('Delete', async () => { const mod = then || 'almanac'; await ctx.pages.remove(id); ctx.go(mod); });

/* A chip for an almanac entry, with its place on the map one click away. */
export const chipFor = (ctx, e) => el('span', { class: 'pair' }, el('button', { type: 'button', class: 'chip', title: 'Open', onclick: () => ctx.open({ sort: 'entry', id: e.key }) }, face(e) || (['place', 'person', 'faction'].includes(e.cat) ? mark(e.cat) : null), e.name), e.cat === 'place' && e.item && ctx.pin(e.key));
/* The words around the first match, or '' if there is none. */
export function excerpt(text, q) {
  const t = String(text || '').replace(/\[\[(?:[^\]|]*\|)?([^\]]*)\]\]/g, '$1').replace(/[*_#>`=]+/g, '').replace(/([^\s.!?:;,])\s*\n+/g, '$1. ').replace(/\s+/g, ' '), i = t.toLowerCase().indexOf(q);
  return i < 0 ? '' : (i > 40 ? '…' : '') + t.slice(Math.max(0, i - 40), i + 80).trim() + '…';
}
/* The pages that mention this. */
export function mentions(ctx, names, but) {
  const L = ctx.pages.linking(names, but).filter(p => ctx.has(ctx.HOME[p.kind]));
  return L.length > 0 && el('div', { class: 'ties' }, el('h4', {}, 'Mentioned On'), ...L.sort((a, b) => a.title.localeCompare(b.title)).map(p => el('button', { type: 'button', class: 'chip', onclick: () => ctx.open({ sort: p.kind, id: p.id }) }, p.title || nameOf(p), p.kind !== 'entry' && el('small', {}, ctx.WHAT[p.kind]))));
}
export const openRow = (label, sub, on, run, extra) => el('button', { type: 'button', class: 'item', 'aria-pressed': String(!!on), onclick: run }, extra, el('span', {}, label, sub && el('small', {}, sub)));

/* ---- favorites ---- keys: a page's id, or an entry's key and its page's id, since either may have been starred */
export const starKeys = e => [...new Set([e.key, e.page?.id])].filter(Boolean);
export const isFav = (ctx, keys) => keys.some(k => ctx.favs.has('item', k));
export function star(ctx, keys, name) {
  const b = el('button', { type: 'button', class: 'star', 'data-star': keys[0], 'aria-label': 'Favorite: ' + name, onclick: () => { const on = isFav(ctx, keys); ctx.favs.set('item', on ? keys : keys.slice(0, 1), !on); } });
  b.look = () => { const on = isFav(ctx, keys); b.textContent = on ? '★' : '☆'; b.title = on ? 'Remove from Favorites' : 'Add to Favorites'; b.setAttribute('aria-pressed', String(on)); };
  b.look();
  return b;
}
export const starRow = (ctx, keys, name, row) => el('div', { class: 'starrow' }, row, star(ctx, keys, name));
/* what is starred first, both halves in the order they came */
export const favFirst = (ctx, list, keysOf) => { const on = q => isFav(ctx, keysOf(q)); return [...list.filter(on), ...list.filter(q => !on(q))]; };
