/* Birth dates. Kept as 1978-03-03, or as 1978 when only the year is known, so an age can always be worked out from the city's date. */
import { el } from '../ui.js?v=20261226005244';
import { isDate } from './calendar.js?v=20261226005244';

const MONTHS = Array.from({ length: 12 }, (_, i) => new Date(Date.UTC(2000, i, 1)).toLocaleDateString(undefined, { timeZone: 'UTC', month: 'long' }));
const real = t => isDate(t) && new Date(t + 'T00:00Z').toISOString().slice(0, 10) === t;
/* { y, md } or null. md is '' when only the year is known. */
export const readBorn = t => /^\d{4}$/.test(t || '') ? { y: +t, md: '' } : real(t) ? { y: +t.slice(0, 4), md: t.slice(5) } : null;
export const sayBorn = t => { const b = readBorn(t); return !b ? t || '' : b.md ? MONTHS[b.md.slice(0, 2) - 1] + ' ' + +b.md.slice(3) + ', ' + b.y : String(b.y); };
/* whole years from one date to another: { n, about: true if either is only a year } */
export function yearsBetween(from, to) {
  const a = readBorn(from), b = readBorn(to);
  if (!a || !b) return null;
  return a.md && b.md ? { n: b.y - a.y - (b.md < a.md ? 1 : 0) } : { n: b.y - a.y, about: true };
}
/* "48", "about 48", "died at 52" or '' */
export function ageOf(born, died, today, status) {
  const end = readBorn(died) ? died : today, q = yearsBetween(born, end);
  if (!q) return '';
  if (q.n < 0) return end === died ? '' : 'not born yet';
  const n = (q.about ? 'about ' : '') + q.n;
  return end === died ? 'died at ' + n : status === 'dead' ? 'would be ' + n : n;
}

/* Month, day and year, with the age beside them. keep(text) is called with a whole date, a year, or ''. */
export function dateBox(id, value, keep, today, age) {
  const b = readBorn(value), month = el('select', { id, 'aria-label': 'Month' }, el('option', { value: '' }, 'Month'), ...MONTHS.map((m, i) => el('option', { value: String(i + 1).padStart(2, '0') }, m))),
    num = (label, props) => el('input', { inputmode: 'numeric', placeholder: label, 'aria-label': label, ...props }), day = num('Day', { maxlength: 2 }), year = num('Year', { maxlength: 4 }), years = age ? num('Age', { maxlength: 3 }) : null, say = el('small', { class: 'dim', role: 'status' });
  if (b) { year.value = b.y; month.value = b.md.slice(0, 2); day.value = b.md ? +b.md.slice(3) : ''; }
  const read = () => {
    const y = year.value.trim(), m = month.value, d = day.value.trim();
    if (!y && !m && !d) return { t: '' };
    if (!/^\d{4}$/.test(y)) return { bad: 'Add a four-digit year.' };
    if (!m && !d) return { t: y };
    if (!m || !d) return { bad: 'Add both the month and the day, or leave both out.' };
    const t = y + '-' + m + '-' + d.padStart(2, '0');
    return real(t) ? { t } : { bad: 'That day isn’t on the calendar.' };
  };
  const show = q => {
    const n = q.t && yearsBetween(q.t, today);
    if (years && document.activeElement !== years) years.value = n && n.n >= 0 ? n.n : '';
    say.textContent = q.bad || (value && !b && !q.t ? 'It said “' + value + '” before.' : age && q.t && !today ? 'Set the city’s date in the Calendar to see an age.' : age && n?.about ? 'Only the year is set, so the age is approximate.' : '');
  };
  const changed = () => { const q = read(); show(q); if (q.t != null) keep(q.t); };
  for (const i of [month, day, year]) i.addEventListener('change', changed);
  // Typing an age fills in the year.
  years?.addEventListener('change', () => {
    const n = years.value.trim(), t = readBorn(today);
    if (!/^\d{1,3}$/.test(n) || !t) { say.textContent = t ? 'Type the age as a number.' : 'Set the city’s date in the Calendar first.'; return; }
    const md = month.value && day.value ? month.value + '-' + day.value.trim().padStart(2, '0') : '';
    year.value = t.y - n - (md && md > t.md ? 1 : 0); changed();
  });
  show(read());
  return { node: el('div', { class: 'born' }, month, day, year, years && el('span', { class: 'dim' }, 'or age'), years, say), keep: async () => { const q = read(); if (q.t != null) await keep(q.t); } };
}
