/* Stat blocks. Every value is kept under its own key, apart from how it is laid out, so LAYOUT can change for a new edition
   without losing anything: a value whose key is no longer in the layout still shows, under Kept from Before.
   A block is { v: { key: text }, more: [[name, text]] } and is saved as sb on a person's page or a generic foe's. */
import { el, button, problem } from '../ui.js?v=20261226033633';
import { render } from './markdown.js?v=20261226033633';
import { linkHelp } from './editor.js?v=20261226033633';

/* [heading, short values shown as a grid: [key, name, short name]] or [heading, key, hint] for a longer piece of text */
export const LAYOUT = [
  ['', [['pl', 'Power Level', 'PL'], ['init', 'Initiative', 'Init'], ['speed', 'Speed', 'Speed']]],
  ['Abilities', [['str', 'Strength', 'STR'], ['sta', 'Stamina', 'STA'], ['agi', 'Agility', 'AGL'], ['dex', 'Dexterity', 'DEX'], ['fgt', 'Fighting', 'FGT'], ['int', 'Intellect', 'INT'], ['awe', 'Awareness', 'AWE'], ['pre', 'Presence', 'PRE']]],
  ['Defenses', [['dodge', 'Dodge', 'Dodge'], ['parry', 'Parry', 'Parry'], ['fort', 'Fortitude', 'Fort'], ['tough', 'Toughness', 'Tough'], ['will', 'Will', 'Will']]],
  ['Attacks', 'attacks', 'One per line: Pistol +4, Damage 3'], ['Skills', 'skills', 'Intimidation +5, Perception +2'], ['Advantages', 'adv'], ['Powers', 'powers'], ['Equipment', 'gear'], ['Tactics and Notes', 'notes', 'How they fight, and when they run'],
];
/* Names for keys that have left the layout. Add one here when removing it above. */
const RETIRED = {};
const KEYS = new Set(LAYOUT.flatMap(([, k]) => Array.isArray(k) ? k.map(q => q[0]) : [k]));

/* A person’s quick stats, typed before there was a block, show as its notes. */
export const blockOf = p => { const b = { v: { ...p?.sb?.v }, more: [...(p?.sb?.more || [])].map(q => [q.k, q.t]) }; if (!b.v.notes && p?.f?.stats) b.v.notes = p.f.stats; return b; };
export const hasBlock = p => { const b = blockOf(p); return Object.values(b.v).some(Boolean) || b.more.some(q => q[0] || q[1]); };
const lines = t => t.replace(/([^\n])\n(?!\n)/g, '$1  \n');
const left = b => Object.entries(b.v).filter(([k, t]) => t && !KEYS.has(k)).map(([k, t]) => [RETIRED[k] || k, t]);

/* the block as something to read, or null if it's empty */
export function statView(ctx, p) {
  const b = blockOf(p), out = [];
  if (!hasBlock(p)) return null;
  const text = (name, t) => el('div', { class: 'sbtext' }, el('b', {}, name), el('div', { class: 'prose' }, ...render(lines(t), { link: ctx.link, tag: ctx.tag })));
  for (const [name, k] of LAYOUT) {
    if (!Array.isArray(k)) { if (b.v[k]) out.push(text(name, b.v[k])); continue; }
    const got = k.filter(q => b.v[q[0]]);
    if (got.length) out.push(el('dl', { class: 'sbgrid', 'aria-label': name || 'Basics', style: '--n:' + Math.max(5, got.length) }, ...got.map(([key, full, short]) => el('div', {}, el('dt', { title: full }, short), el('dd', { class: b.v[key].length > 4 ? 'long' : null }, b.v[key])))));
  }
  for (const [name, t] of [...b.more.filter(q => q[0] || q[1]), ...left(b)]) out.push(text(name, t));
  return el('div', { class: 'sb' }, ...out);
}
/* the same as Markdown, for exporting */
export function statText(p) {
  const b = blockOf(p);
  if (!hasBlock(p)) return '';
  return [...LAYOUT.map(([name, k]) => Array.isArray(k) ? k.filter(q => b.v[q[0]]).map(q => '**' + q[1] + '** ' + b.v[q[0]]).join(', ') : b.v[k] && '**' + name + '**\n' + b.v[k]), ...[...b.more.filter(q => q[0] || q[1]), ...left(b)].map(([n, t]) => '**' + n + '** ' + t)].filter(Boolean).join('\n\n');
}

/* The block as boxes to fill in. save(sb) keeps it. Returns { node, flush }. */
export function statEdit(ctx, p, save) {
  const b = blockOf(p); let was = JSON.stringify(b), queue = Promise.resolve();
  const keep = () => {
    const now = JSON.stringify(b);
    if (now === was) return queue;
    const old = was; was = now;
    const sb = { v: Object.fromEntries(Object.entries(b.v).filter(q => q[1])), more: b.more.filter(q => q[0] || q[1]).map(([k, t]) => ({ k, t })) };
    return queue = queue.catch(() => {}).then(() => save(sb)).catch(e => { was = old; problem(e); });
  };
  const all = [], put = (i, set) => { all.push(() => set(i.value.trim())); i.addEventListener('change', () => { set(i.value.trim()); keep(); }); return i; };
  const area = (value, hint, set, label) => {
    const i = put(el('textarea', { rows: 2, value: value || '', placeholder: hint || '', maxlength: 10000, 'aria-label': label }), set), grow = () => { i.style.height = 'auto'; i.style.height = Math.max(58, i.scrollHeight + 3) + 'px'; }, help = linkHelp(ctx, i);
    i.addEventListener('input', () => { grow(); help.look(); }); i.addEventListener('keydown', ev => help.key(ev)); requestAnimationFrame(grow);
    return [help.node, i];
  };
  const more = el('div', {});
  const drawMore = () => more.replaceChildren(...b.more.map((q, n) => el('div', { class: 'row nowrap moreline' }, put(el('input', { value: q[0], placeholder: 'Name', maxlength: 60, 'aria-label': 'Name of your own line' }), v => { q[0] = v; }), put(el('input', { value: q[1], placeholder: 'Value', maxlength: 2000, 'aria-label': 'Value of your own line' }), v => { q[1] = v; }), button('Remove', () => { b.more.splice(b.more.indexOf(q), 1); drawMore(); keep(); }))),
    button('Add Your Own Line', () => { b.more.push(['', '']); drawMore(); more.querySelector('.moreline:last-of-type input')?.focus(); }));
  drawMore();
  const node = el('div', { class: 'sbedit' }, ...LAYOUT.map(([name, k]) => Array.isArray(k)
    ? el('fieldset', {}, name && el('legend', {}, name), ...k.map(([key, full]) => el('label', {}, el('span', {}, full), put(el('input', { value: b.v[key] || '', maxlength: 40 }), v => { b.v[key] = v; }))))
    : el('div', { class: 'ask' }, el('label', {}, name), ...area(b.v[k], '' + (LAYOUT.find(q => q[1] === k)[2] || ''), v => { b.v[k] = v; }, name))),
  ...left(b).map(([name, t]) => el('p', { class: 'dim' }, 'Kept from before: ' + name + ' ' + t)), more);
  return { node, flush: () => { all.forEach(f => f()); return keep(); } };
}
