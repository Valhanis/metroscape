/* The date in the city, and everything that falls on a day: events, sessions and plot deadlines. */
import { el, button, problem } from '../ui.js?v=20261226193731';
import { writing } from './editor.js?v=20261226193731';
import { titleBox, field, remover, mentions, openRow } from './parts.js?v=20261226193731';

const DAY = 864e5, at = t => Date.parse(t + 'T00:00Z');
export const isDate = t => /^\d{4}-\d\d-\d\d$/.test(t || '') && !isNaN(at(t));
export const iso = n => new Date(n).toISOString().slice(0, 10), plus = (t, n) => iso(at(t) + n * DAY);
export const say = (t, long) => isDate(t) ? new Date(at(t)).toLocaleDateString(undefined, { timeZone: 'UTC', weekday: long ? 'long' : 'short', month: long ? 'long' : 'short', day: 'numeric', year: 'numeric' }) : '';
/* how far off it is, from the city's today */
export function away(t, today) { if (!isDate(t) || !isDate(today)) return ''; const n = Math.round((at(t) - at(today)) / DAY); return n === 0 ? 'today' : n === 1 ? 'tomorrow' : n === -1 ? 'yesterday' : n > 0 ? 'in ' + n + ' days' : -n + ' days ago'; }
/* everything with a date: { d, to, p, what } */
export const dated = ctx => ctx.pages.all().flatMap(p => p.kind === 'event' && isDate(p.date) ? [{ d: p.date, to: isDate(p.end) && p.end > p.date ? p.end : p.date, p, what: 'event' }]
  : p.kind === 'session' && isDate(p.city) && ctx.has('sessions') ? [{ d: p.city, to: p.city, p, what: 'session' }] : p.kind === 'plot' && isDate(p.due) && p.status !== 'done' && ctx.has('plots') ? [{ d: p.due, to: p.due, p, what: 'plot' }] : []).sort((a, b) => a.d.localeCompare(b.d) || a.p.title.localeCompare(b.p.title));

export const calendar = { id: 'calendar', name: 'Calendar', about: 'the date in the city, what has happened, and what is coming', make(ctx, rail, box) {
  const { pages } = ctx;
  let id = null, month = null, parts = [], text = null;
  const now = el('div', { class: 'cityday' }), soon = el('div', { class: 'tree' });
  rail.append(now, soon);
  const set = t => { month = t.slice(0, 7); return pages.set({ today: t }).catch(problem); };
  const add = async d => { try { ctx.go('calendar', await pages.add({ kind: 'event', title: 'New Event', date: d, end: '' }), true); } catch (e) { problem(e); } };
  const row = q => openRow(q.p.title, [say(q.d), away(q.d, pages.today)].filter(Boolean).join(', '), q.p.id === id, () => ctx.open({ sort: q.p.kind, id: q.p.id }), el('i', { class: 'dot ' + q.what }));
  function side() {
    const t = pages.today, i = el('input', { type: 'date', value: t, 'aria-label': 'The date in the city' });
    i.onchange = () => { if (isDate(i.value)) set(i.value); };
    if (!now.contains(document.activeElement)) now.replaceChildren(...[el('h4', {}, 'Today in the City'), t && el('b', {}, say(t, true)), i, t && el('div', { class: 'row' }, button('Next Day', () => set(plus(t, 1)), 'main'), button('+ Week', () => set(plus(t, 7))), button('Back a Day', () => set(plus(t, -1))))].filter(Boolean));
    else { const b = now.querySelector('b'); if (b) b.textContent = say(t, true); if (document.activeElement !== i) now.querySelector('input').value = t; }
    const L = dated(ctx), next = L.filter(q => !t || q.to >= t).slice(0, 25), past = t ? L.filter(q => q.to < t).reverse().slice(0, 25) : [];
    soon.replaceChildren(...[el('h4', {}, 'Coming Up'), ...(next.length ? next.map(row) : [el('p', { class: 'dim' }, 'Nothing dated yet.')]), past.length > 0 && el('h4', {}, 'Already Happened'), ...past.map(row)].filter(Boolean));
  }
  function grid() {
    const t = pages.today; month ||= (t || new Date().toISOString()).slice(0, 7);
    const first = at(month + '-01'), lead = new Date(first).getUTCDay(), shift = n => { const d = new Date(first); d.setUTCMonth(d.getUTCMonth() + n); month = d.toISOString().slice(0, 7); grid(); }, start = iso(first - lead * DAY), L = dated(ctx);
    const next = new Date(first); next.setUTCMonth(next.getUTCMonth() + 1); const weeks = Math.ceil((lead + (next - first) / DAY) / 7);
    const cells = Array.from({ length: weeks * 7 }, (_, n) => {
      const d = plus(start, n), mine = L.filter(q => q.d <= d && q.to >= d);
      return el('div', { class: 'day' + (d.slice(0, 7) !== month ? ' other' : '') + (d === t ? ' now' : ''), ondblclick: ev => { if (!ev.target.closest('button')) add(d); } }, el('button', { type: 'button', class: 'num', title: 'Add an event on ' + say(d), 'aria-label': say(d) + ', add an event', onclick: () => add(d) }, +d.slice(8)), ...mine.map(q => el('button', { type: 'button', class: 'mark_ ' + q.what, title: q.p.title, onclick: () => ctx.open({ sort: q.p.kind, id: q.p.id }) }, q.p.title)));
    });
    box.replaceChildren(el('div', { class: 'month' }, el('div', { class: 'row' }, button('‹', () => shift(-1)), el('h2', {}, new Date(first).toLocaleDateString(undefined, { timeZone: 'UTC', month: 'long', year: 'numeric' })), button('›', () => shift(1)), t && month !== t.slice(0, 7) && button('Go to Today', () => { month = t.slice(0, 7); grid(); }), el('span', { class: 'gap' }), button('Add Event', () => add(t || month + '-01'), 'main')),
      el('div', { class: 'days heads' }, ...['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'].map(d => el('b', {}, d))), el('div', { class: 'days' }, ...cells),
      el('p', { class: 'dim keyrow' }, el('i', { class: 'dot event' }), 'Event ', el('i', { class: 'dot session' }), 'Session ', el('i', { class: 'dot plot' }), 'Plot comes due. Click a day’s number to add something.')));
  }
  function show(what, start) {
    text?.stop(); text = null; parts = [];
    id = pages.get(what)?.kind === 'event' ? what : null;
    side();
    if (!id) return grid();
    const title = titleBox(ctx, id), under = el('div', {}), meta = [field(ctx, id, 'date', 'Date', { type: 'date' }), field(ctx, id, 'end', 'Last Day (Optional)', { type: 'date' })];
    under.refresh = () => under.replaceChildren(...[mentions(ctx, [pages.get(id)?.title || ''], id)].filter(Boolean));
    text = writing(ctx, id, { start, name: 'Event', empty: 'What happens, who is there and what changes.' });
    parts = [title, ...meta, under];
    box.replaceChildren(el('div', { class: 'leaf' }, el('div', { class: 'row' }, button('Whole Month', () => { month = pages.get(id).date?.slice(0, 7) || month; ctx.go('calendar'); }), el('span', { class: 'gap' }), remover(ctx, id, 'calendar')), title, el('div', { class: 'row meta' }, ...meta), text.node, under));
    under.refresh();
    if (start) requestAnimationFrame(() => { title.focus(); title.select(); });
  }
  return { show, refresh(names) { side(); if (!id) return grid(); if (!pages.get(id)) return show(null); for (const p of parts) p.refresh?.(); text.refresh(names); }, stop() { text?.stop(); } };
} };
