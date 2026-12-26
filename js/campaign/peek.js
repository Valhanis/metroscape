/* A short version of an entry for the table: how to play them, what they hide and their stat block, without leaving the session. */
import { el, button } from '../ui.js?v=20261226063428';
import { render } from './markdown.js?v=20261226063428';
import { statView } from './stats.js?v=20261226063428';
import { fieldsOf, leftOver, STATUS } from './templates.js?v=20261226063428';
import { ageOf } from './born.js?v=20261226063428';
import { face } from './portrait.js?v=20261226063428';

const FIRST = ['looks', 'face', 'voice', 'wants', 'fears', 'now', 'secret'];
export function peek(ctx, key, close) {
  const { entries, pages } = ctx, e = entries.get(key), p = !e && pages.get(key);
  if (!e && p?.kind !== 'foe') return null;
  const text = (name, t, cls = '') => t && el('div', { class: 'sbtext' + cls }, el('b', {}, name), el('div', { class: 'prose' }, ...render(t, { link: ctx.link, tag: ctx.tag })));
  const head = (name, line, open) => el('header', { class: 'row' }, e && face(e), el('div', {}, el('h3', {}, name), line && el('small', { class: 'dim' }, line)), el('span', { class: 'gap' }), e?.cat === 'place' && e.item && ctx.pin(e.key), button('Open', open), button('Close', close));
  if (!e) return el('article', { class: 'peek' }, head(p.title, 'Stat block', () => ctx.open({ sort: 'foe', id: key })), statView(ctx, p) || el('p', { class: 'dim' }, 'Nothing here yet.'));
  const v = k => entries.value(e, k), F = fieldsOf(e).filter(f => f[2] === 'long' && v(f[0])), rank = f => { const i = FIRST.indexOf(f[0]); return i < 0 ? 5.5 : i; }, st = STATUS.find(s => s[0] && s[0] === v('@stt'))?.[1];
  const body = [text('From the Map', e.item?.notes), ...F.sort((a, b) => rank(a) - rank(b)).map(f => text(f[1], v(f[0]), f[0] === 'secret' ? ' private' : '')), ...leftOver(e).map(([f, t]) => text(f[1], t, ' private')), e.cat === 'person' && statView(ctx, e.own), text('Notes', e.page?.body)].filter(Boolean);
  return el('article', { class: 'peek' }, head(e.name, [entries.line(e), ageOf(v('born'), v('died'), pages.today, v('@stt')), st].filter(Boolean).join(', '), () => ctx.open({ sort: 'entry', id: e.key })), ...(body.length ? body : [el('p', { class: 'dim' }, 'Nothing written yet.')]));
}
