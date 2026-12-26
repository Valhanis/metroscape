/* Quick capture: a name and a line in the middle of a game, to fill in later. Also deals out random names. */
import { $, el, button, form, toast, problem } from '../ui.js?v=20261226054832';
import { CATS } from './templates.js?v=20261226054832';
import { cleanTitle } from './pages.js?v=20261226054832';

const version = new URL(import.meta.url).search;
let pool = null, lastKind = { sex: '', from: '' };
/* The list is long, so it's fetched the first time it's wanted. */
const names = () => pool ||= import('./pool.js' + version).then(m => { const P = {}; for (const k in m.POOL) { const q = m.POOL[k]; P[k] = { label: q.label, f: q.f.split(' '), m: q.m.split(' '), l: q.l.split(' '), lf: q.lf?.split(' ') }; } return P; }).catch(e => { pool = null; throw e; });
const any = L => L[Math.floor(Math.random() * L.length)];
/* Census lists run from common to rare. Leaning toward the front keeps most names believable. */
const lean = L => L[Math.floor(Math.random() ** 1.7 * L.length)];
export function makeName(P, sex, from) {
  const others = Object.keys(P).filter(k => k !== 'us'), k = from || (Math.random() < .55 ? 'us' : any(others)), g = sex || (Math.random() < .5 ? 'f' : 'm'), q = P[k], pick = k === 'us' ? lean : any;
  // Plenty of families keep their surname and choose an American first name.
  const first = !from && k !== 'us' && Math.random() < .3 ? lean(P.us[g]) : pick(q[g]);
  return first + ' ' + pick(g === 'f' && q.lf ? q.lf : q.l);
}

/* log(text): adds to the log of the session being played, if there is one */
export function capture(ctx, log) {
  const { pages, me } = ctx;
  const inputs = form('Quick Capture', [['name', 'Name', 'text', 120], ['cat', 'Kind', 'pick', Object.entries(CATS).map(([k, c]) => [k, c.one])], ['line', 'Anything to Remember (Optional)', 'text', 200], ...(log ? [['log', 'Note It in the Session’s Log', 'check']] : [])], { log: true }, async v => {
    const title = cleanTitle(v.name);
    if (!title) { toast('Give it a name.'); return false; }
    if (ctx.resolve(title)) { toast('Something already has that name.'); return false; }
    const d = { title, cat: v.cat, stub: 1, f: v.line && v.cat !== 'person' ? { line: v.line } : {} };
    let id;
    if (v.cat === 'person' || v.cat === 'faction') { d.map = id = ctx.app()?.make(v.cat, { n: v.name, ...(v.cat === 'person' && v.line ? { r: v.line } : {}) }); if (!id) { toast('The map hasn’t loaded yet. Try again in a moment.'); return false; } }
    const made = await pages.add(d);
    if (id) await me.world.refresh();
    if (v.log) await log('[[' + title + ']]' + (v.line ? ': ' + v.line : ''));
    setTimeout(() => toast(title + ' saved to fill in later.', 'Open', () => ctx.open({ sort: 'entry', id: id || made })));
  });
  const say = el('span', { class: 'dim', role: 'status' }), sex = el('select', { 'aria-label': 'Woman or man' }, ...[['', 'Any'], ['f', 'Woman'], ['m', 'Man']].map(([v, t]) => el('option', { value: v }, t))), from = el('select', { 'aria-label': 'Where the name comes from' }, el('option', { value: '' }, 'Any background')), roll = button('Random Name', async () => {
    try { const P = await names(); fill(P); let n; for (let i = 0; i < 20 && (!n || ctx.resolve(n)); i++) n = makeName(P, sex.value, from.value); inputs.name.value = n; if (inputs.cat.value !== 'person') inputs.cat.value = 'person'; } catch (e) { problem(e); }
  });
  const fill = P => { if (from.options.length < 2) { from.append(...Object.entries(P).sort((a, b) => a[1].label.localeCompare(b[1].label)).map(([k, q]) => el('option', { value: k }, q.label))); from.value = lastKind.from; } };
  sex.value = lastKind.sex; sex.onchange = from.onchange = () => { lastKind = { sex: sex.value, from: from.value }; roll.click(); };
  inputs.name.closest('label').after(el('div', { class: 'row randomname' }, roll, sex, from, say));
  names().then(fill).catch(() => { say.textContent = 'Random names couldn’t load.'; });
  inputs.name.focus();
}
