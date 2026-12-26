/* An entry's fields, to read or to fill in. The almanac and a player's own Characters tab both use these. */
import { el, problem } from '../ui.js?v=20261226193731';
import { render } from './markdown.js?v=20261226193731';
import { linkHelp } from './editor.js?v=20261226193731';
import { ageOf, sayBorn, dateBox } from './born.js?v=20261226193731';

export const inlineOf = (ctx, t) => { const n = render(t, { link: ctx.link, tag: ctx.tag })[0]; return n?.tagName === 'P' ? [...n.childNodes] : [t]; };
/* F: fields as in templates.js. value(key) gives what each holds. today: the date in the city, for ages. */
export function readFields(ctx, F, value, today) {
  const filled = F.filter(f => value(f[0])), facts = filled.filter(f => f[2] !== 'long' && !(f[0] === '@r' || f[0] === 'line')), age = ageOf(value('born'), value('died'), today, value('@stt'));
  return [facts.length > 0 && el('dl', { class: 'facts' }, ...facts.flatMap(([k, label, kind, opts]) => [el('dt', {}, label), el('dd', {}, ...(kind === 'date' ? [sayBorn(value(k)) + (k === 'born' && age ? ' (' + age + ')' : '')] : kind === 'pick' ? [opts.find(o => o[0] === value(k))?.[1] || ''] : inlineOf(ctx, value(k))))])),
    ...filled.filter(f => f[2] === 'long').map(([k, label]) => el('section', { class: 'part' + (k === 'secret' ? ' private' : '') }, el('h3', {}, label), el('div', { class: 'prose' }, ...render(value(k), { link: ctx.link, tag: ctx.tag }))))].filter(Boolean);
}
/* save(key, value, was) may return a promise. note(key): words beside the label, if any. keeps save whatever is still being typed, and wait for what is already on its way. */
export function askFields(ctx, F, value, save, { today, note } = {}) {
  let queue = Promise.resolve();
  const keeps = [], nodes = [];
  for (const [k, label, kind, hint] of F) {
    let was = value(k), i, help = null;
    const put = async v => { if (v === was) return; const old = was; was = v; try { queue = queue.catch(() => {}).then(() => save(k, v, old)); await queue; } catch (x) { was = old; problem(x); } };
    if (kind === 'date') { const d = dateBox('f-' + k, was, put, today, k === 'born'); let start = true; keeps.push(() => start && !d.node.contains(document.activeElement) ? null : d.keep()); d.node.addEventListener('input', () => { start = false; }); nodes.push(el('div', { class: 'ask' }, el('label', { for: 'f-' + k }, label), d.node)); continue; }
    if (kind === 'pick') { i = el('select', {}, ...hint.map(([v, t]) => el('option', { value: v }, t))); i.value = was || hint[0][0]; if (k === '@ft' && !was) i.value = 'other'; }
    else if (kind === 'long') { i = el('textarea', { rows: 3, placeholder: hint || '', maxlength: 20000, value: was }); const grow = () => { i.style.height = 'auto'; i.style.height = Math.max(84, i.scrollHeight + 3) + 'px'; }; i.addEventListener('input', grow); requestAnimationFrame(grow); }
    else i = el('input', { placeholder: hint || '', maxlength: 400, value: was });
    if (kind !== 'pick') { help = linkHelp(ctx, i); i.addEventListener('input', help.look); i.addEventListener('keydown', ev => { help.key(ev); }); }
    const keep = () => put(i.value.trim());
    i.addEventListener('change', keep); keeps.push(keep);
    const id = 'f-' + k.replace('@', 'm-'), says = note?.(k); i.id = id;
    nodes.push(el('div', { class: 'ask' }, el('div', { class: 'row' }, el('label', { for: id }, label), says && el('small', { class: 'dim' }, says)), help?.node, i));
  }
  keeps.push(() => queue.catch(() => {}));
  return { nodes, keeps };
}
