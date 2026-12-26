/* The story so far, as the GM has shared it. Players find people and places on the map itself. */
import { el, problem } from './ui.js?v=20261226193731';
import { render } from './campaign/markdown.js?v=20261226193731';

export const dayOf = t => { const d = /^\d{4}-\d\d-\d\d$/.test(t || '') && new Date(t + 'T12:00'); return d ? d.toLocaleDateString(undefined, { month: 'short', day: 'numeric', year: 'numeric' }) : ''; };

export function casebook(box, me) {
  const { fb, db } = me, page = el('div', { class: 'leaf' });
  let list = null, wanted = me.take('casebook');
  box.className = 'casebook'; box.append(page);
  const link = (name, words) => {
    const p = name[0] === '#' && me.world.get(name.slice(1));
    return p && !p.hidden ? el('button', { type: 'button', class: 'to ' + p.sort, title: 'Show on the map', onclick: () => me.show(p.id) }, words || p.name) : words || (name[0] === '#' ? '' : name);
  };
  const draw = () => { page.replaceChildren(...(!list ? [el('p', { class: 'note' }, 'Loading.')] : !list.length ? [el('p', { class: 'note' }, me.admin ? 'No recaps shared yet. Share one from a session in Campaign.' : 'No recaps yet.')] : list.map(r => el('article', { class: 'prose', 'data-id': r.id }, el('h2', {}, (r.no ? r.no + '. ' : '') + r.title), (r.city || r.date) && el('p', { class: 'dim' }, [r.city, r.date && 'played ' + dayOf(r.date)].filter(Boolean).join('; ')), ...render(r.body, { link }))))); const at = wanted && [...page.children].find(n => n.dataset.id === wanted); if (at) { wanted = null; at.scrollIntoView(); } };
  me.aim = () => { wanted = me.take('casebook'); draw(); };
  const stop = [fb.onSnapshot(fb.collection(db, 'recaps'), s => { list = s.docs.map(d => ({ id: d.id, ...d.data() })).sort((a, b) => (b.no || 0) - (a.no || 0) || b.at - a.at); draw(); }, problem), me.world.listen(draw)];
  me.world.refresh(); draw();
  return () => stop.forEach(f => f());
}
