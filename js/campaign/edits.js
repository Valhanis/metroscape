/* What Oracle may suggest for the almanac, and the way in for her session plans (see plans.js). A suggestion is only a card in her panel. Nothing is written until the GM presses Accept on it,
   and accept() below is the only thing that writes. A player's character is refused both when she suggests and again when it would be saved. */
import { el, button } from '../ui.js?v=20261226195417';
import { CATS, fieldsOf } from './templates.js?v=20261226195417';
import { MORE, NOTES, SEEN } from './entries.js?v=20261226195417';
import { cleanTitle, same } from './pages.js?v=20261226195417';
import { readBorn, sayBorn } from './born.js?v=20261226195417';
import { entryNamed } from './lookups.js?v=20261226195417';
import { PLAN, suggestPlan, savePlan, planCard } from './plans.js?v=20261226195417';
import { NAMES, words } from './compare.js?v=20261226195417';
import { tells } from '../alias.js?v=20261226195417';

const text = d => ({ type: 'string', description: d });
export const EDITS = [
  { type: 'function', function: { name: 'suggest_edit', description: 'Suggests new text for one box of an existing Almanac entry. The GM sees it on a card beside the old text and decides. Open the entry first. Send the complete new text of the box, with everything that should stay.', parameters: { type: 'object', properties: { entry: text('The entry’s exact name'), box: text('The box’s name, such as Role, Backstory, Secrets or Notes'), text: text('The complete new text of the box') }, required: ['entry', 'box', 'text'] } } },
  { type: 'function', function: { name: 'suggest_entry', description: 'Suggests a new Almanac entry. The GM sees it on a card and decides. Search first, to be sure there isn’t one already.', parameters: { type: 'object', properties: { name: text('The new entry’s name'), category: { type: 'string', enum: Object.keys(CATS), description: 'What kind of entry it is' }, boxes: { type: 'array', description: 'What to write in it. Leave out any box you have nothing for.', items: { type: 'object', properties: { box: text('The box’s name'), text: text('What to write in it') }, required: ['box', 'text'] } } }, required: ['name', 'category', 'boxes'] } } },
];
/* the suggestions there are, with the modules that are on */
export const offers = ctx => [...(ctx.has('almanac') ? EDITS : []), ...(ctx.has('sessions') ? [PLAN] : [])];

/* ---- boxes ---- */
const LINE = 200, LONG = 20000, plain = t => String(t).toLowerCase().replace(/[’‘]/g, "'").replace(/[^a-z' ]/g, '').trim();
const boxesOf = e => [...fieldsOf(e), ...MORE.filter(b => b[0] !== SEEN || e.item || ['person', 'faction'].includes(e.cat))];
const boxNamed = (e, name) => boxesOf(e).find(b => plain(b[1]) === plain(name)) || boxesOf(e).find(b => b[0].replace(/^[@#]/, '') === plain(name));
/* What each category has, for her instructions. */
export const boxList = () => Object.entries(CATS).map(([k, c]) => '- ' + c.one + ' (' + k + '): ' + boxesOf({ cat: k }).map(b => b[1] + (b[2] === 'pick' ? ' (one of: ' + b[3].map(o => o[1]).join(', ') + ')' : b[2] === 'date' ? ' (YYYY-MM-DD, or only the year)' : b[2] === 'line' ? ' (one short line)' : '')).join(', ')).join('\n');
/* The text as that box would keep it: { v } or { no: why it can't be } */
function fit([, label, kind, opts], t) {
  t = String(t ?? '').replace(/\r\n?/g, '\n').trim();
  if (!t) return { no: label + ' would be empty. You can’t clear a box, only suggest new text for it.' };
  if (kind === 'pick') { const o = opts.find(o => plain(o[1]) === plain(t) || o[0] && plain(o[0]) === plain(t)); return !o ? { no: label + ' has to be one of: ' + opts.map(o => o[1]).join(', ') + '.' } : { v: o[0] }; }
  if (kind === 'date') return readBorn(t) ? { v: t } : { no: label + ' has to be a date like 1994-03-21, or only a year.' };
  if (kind === 'line') { t = t.replace(/\s*\n+\s*/g, ' '); return t.length > LINE ? { no: label + ' is one short line of at most ' + LINE + ' characters. That was ' + t.length + '.' } : { v: t }; }
  return t.length > LONG ? { no: label + ' would be too long. Keep it under ' + LONG + ' characters.' } : { v: t };
}
const shown = ([, , kind, opts], v) => kind === 'pick' ? opts.find(o => o[0] === v)?.[1] || '' : kind === 'date' ? sayBorn(v) : v;

/* ---- suggesting ---- */
/* read: a Map of what she has been shown of each box this conversation. Returns { said, card }: said goes back to her. */
export function suggest(ctx, name, a, { open, read }) {
  if (name === 'suggest_plan') return suggestPlan(ctx, a);
  return name === 'suggest_entry' ? newEntry(ctx, a, open) : oneBox(ctx, a, open, read);
}
const SHUT = 'Secrets are switched off for you, so you can’t suggest anything for that box.';
function oneBox(ctx, a, open, read) {
  const e = entryNamed(ctx, String(a.entry || ''), open);
  if (!e?.key) return { said: 'No Almanac entry is called “' + a.entry + '”. Search for it, or use suggest_entry for a new one.' };
  if (e.hero) return { said: e.name + ' is a player’s character. Nobody but the player and the GM may change it, so don’t suggest edits to it.' };
  const box = boxNamed(e, a.box);
  if (!box) return { said: e.name + ' has no box called “' + a.box + '”. It has: ' + boxesOf(e).map(b => b[1]).join(', ') + '.' };
  if (open && box[0] === 'secret') return { said: SHUT };
  const f = fit(box, a.text), was = ctx.entries.value(e, box[0]);
  if (f.no) return { said: f.no };
  if (f.v === was) return { said: 'That is what ' + box[1] + ' says already.' };
  // She may only replace words she has read, so nothing is lost because she didn't know it was there.
  const id = e.key + ' ' + box[0];
  if (was && read.get(id) !== was) { read.set(id, was); return { said: 'Not suggested yet, because ' + box[1] + ' already holds text you haven’t read in full. It says:\n\n' + shown(box, was) + '\n\nIf the change still makes sense, send it again with the complete new text, keeping whatever should stay.' }; }
  return { card: { kind: 'edit', key: e.key, name: e.name, k: box[0], label: box[1], was, now: f.v, state: '' }, said: 'Suggested. It is on a card for the GM to accept or decline, and isn’t saved yet.' };
}
function newEntry(ctx, a, open) {
  const name = String(a.name || '').trim().slice(0, 120), title = cleanTitle(name), cat = Object.keys(CATS).find(k => k === plain(a.category || '') || CATS[k].one.toLowerCase() === plain(a.category || ''));
  if (!title) return { said: 'It needs a name.' };
  if (!cat) return { said: 'The category has to be one of: ' + Object.keys(CATS).join(', ') + '.' };
  if (ctx.resolve(title) || ctx.resolve(name)) return { said: 'Something is already called ' + name + '. If it’s an Almanac entry, use suggest_edit instead.' };
  const e = { cat }, L = [], wrong = [];
  for (const q of Array.isArray(a.boxes) ? a.boxes : Object.entries(a.boxes || {}).map(([box, text]) => ({ box, text }))) {
    const box = boxNamed(e, q?.box || ''), f = box && fit(box, q.text);
    if (!box) wrong.push('There is no box called “' + q?.box + '” on a ' + CATS[cat].one.toLowerCase() + '.'); else if (open && box[0] === 'secret') wrong.push(SHUT); else if (f.no) wrong.push(f.no);
    else if (!L.some(b => b.k === box[0])) L.push({ k: box[0], label: box[1], now: f.v, on: true });
  }
  if (wrong.length) return { said: 'Not suggested yet. ' + wrong.join(' ') + ' Fix that and send the whole entry again. The boxes are: ' + boxesOf(e).map(b => b[1]).join(', ') + '.' };
  return { card: { kind: 'new', name, cat, boxes: L, state: '' }, said: 'Suggested. It is on a card for the GM to accept or decline, and isn’t saved yet.' };
}
/* Remembers which boxes were in something she opened. A box counts only if all of it was there. */
export function note(ctx, name, said, open, read) {
  const e = entryNamed(ctx, name, open);
  if (e?.key) for (const [k, , kind] of boxesOf(e)) { const v = ctx.entries.value(e, k); if (v && (kind !== 'long' || said.includes(v.trim()))) read.set(e.key + ' ' + k, v); }
}

/* ---- saving ---- */
export class Not extends Error {}
/* Saves what the card says. Throws a Not, with words for the GM, if it can't or shouldn't be. */
export async function accept(ctx, c) {
  const { entries, history } = ctx;
  if (c.kind === 'plan') return savePlan(ctx, c, Not);
  if (c.kind === 'new') {
    if (ctx.resolve(cleanTitle(c.name))) throw new Not('Something called ' + c.name + ' was added since, so this one wasn’t.');
    if (['person', 'faction'].includes(c.cat) && !ctx.app()) throw new Not('The map hasn’t loaded yet. Try again in a moment.');
    const d = { f: {}, at: {}, body: '' };
    for (const b of c.boxes) if (b.on) { if (b.k === NOTES) d.body = b.now; else if (b.k[0] === '@') { if (b.now) d.at[b.k.slice(1)] = b.now; } else d.f[b.k] = b.now; }
    c.key = await entries.create(c.cat, c.name, d);
    c.step = history.made(c.key);
    return;
  }
  const e = entries.get(c.key);
  if (!e) throw new Not(c.name + ' isn’t in the Almanac any more.');
  if (e.hero) throw new Not(e.name + ' is a player’s character now, so Oracle can’t change it.');
  const was = entries.value(e, c.k);
  if (was !== c.was) { c.was = was; throw new Not('This box has changed since she suggested it. The card now shows your newest text. Accept again if you still want hers.'); }
  c.step = await entries.put(e, c.k, c.now, was);
  if (c.k[0] === '@') await ctx.me.world.refresh();
  entries.build();
}

/* ---- the card ---- */
/* on: { save, undo, no, look(card) }, and redraw() after something on the card itself changes */
export function cardOf(ctx, c, on) {
  if (c.kind === 'plan') return planCard(ctx, c, on);
  const e = c.key && ctx.entries.get(c.key), open = c.state === '' && !c.busy, name = e ? el('button', { type: 'button', class: 'to ' + e.cat, onclick: () => ctx.open({ sort: 'entry', id: e.key }) }, e.name) : el('b', {}, c.name);
  const kindOf = k => boxesOf(e || { cat: c.cat, item: c.kind === 'edit' }).find(b => b[0] === k) || [k, '', 'long'], out = [el('small', {}, c.kind === 'new' ? 'New ' + CATS[c.cat].one : 'Suggested Change'), el('h3', {}, name, c.kind === 'edit' && ': ' + c.label)];
  /* one box to type in, for the GM's own version */
  const typing = b => { const [, , kind, opts] = kindOf(b.k), put = ev => { b.draft = ev.target.value; }, v = b.draft ?? b.now, i = kind === 'pick' ? el('select', { onchange: put, 'aria-label': b.label }, ...opts.map(o => el('option', { value: o[0] }, o[1]))) : kind === 'long' ? el('textarea', { rows: Math.min(14, 3 + Math.ceil(v.length / 45)), oninput: put, 'aria-label': b.label, maxlength: LONG }) : el('input', { oninput: put, 'aria-label': b.label, maxlength: LINE }); i.value = v; return i; };
  if (c.kind === 'edit') {
    out.push(c.editing ? typing(c) : c.was && open ? words(shown(kindOf(c.k), c.was), shown(kindOf(c.k), c.now)) : el('p', { class: 'text' }, shown(kindOf(c.k), c.now)));
    if (open && c.k[0] === '@' && e?.item) out.push(el('p', { class: 'warn' }, ['@r', '@stt', '@ft'].includes(c.k) && ctx.entries.alias(e) ? 'Only you see this while the alter ego is on. Players see the one set under Players See.' : e.item.gm ? 'Kept on the map. Players could read this once ' + e.name + ' is no longer hidden.' : 'Players can read this once you update the players’ map.'));
    const a = open && c.k === SEEN && e?.item && ctx.entries.alias(e);
    if (a && tells(e.item.n, a.n, shown(kindOf(c.k), c.now))) out.push(el('p', { class: 'warn' }, 'This has the real name in it. Players only know “' + a.n + '”, so it would give them away.'));
  } else {
    for (const b of c.boxes) {
      const tick = el('input', { type: 'checkbox', checked: b.on, onchange: ev => { b.on = ev.target.checked; } });
      if (open || b.on) out.push(el('div', { class: 'box' }, open ? el('label', { class: 'tick' }, el('span', {}, b.label), tick) : el('b', {}, b.label), c.editing ? typing(b) : el('p', { class: 'text' }, shown(kindOf(b.k), b.now))));
    }
    if (open) out.push(el('p', { class: 'dim' }, (c.boxes.length ? 'Untick anything you don’t want. ' : '') + (['person', 'faction'].includes(c.cat) ? 'It starts hidden from players.' : 'Only you can read it.')));
  }
  if (c.why) out.push(el('p', { class: 'warn' }, c.why));
  const settle = () => { // the GM's own words, checked the same way as hers
    if (!c.editing) return true;
    for (const b of c.kind === 'edit' ? [c] : c.boxes) if (b.draft != null && b.on !== false) { const f = fit(kindOf(b.k), b.draft); if (f.no) { c.why = f.no.replace(' You can’t clear a box, only suggest new text for it.', ' Write something, or press Decline.'); on.redraw(); return false; } b.now = f.v; delete b.draft; }
    c.editing = false; c.why = ''; return true;
  };
  if (open) out.push(el('div', { class: 'row' }, button('Accept', () => { if (settle()) on.save(c); }, 'main'), button(c.editing ? 'Done' : 'Edit', () => { if (c.editing) { if (settle()) on.redraw(); } else { c.editing = true; on.redraw(); } }), button('Decline', () => on.no(c))));
  else out.push(el('div', { class: 'row' }, el('span', { class: 'dim' }, c.busy ? 'Saving…' : NAMES[c.state]), c.state === 'saved' && c.step && ctx.history.has(c.step) && button('Undo', () => on.undo(c))));
  return el('article', { class: 'sugg ' + (c.state || 'open') }, ...out);
}
/* A newer suggestion for the same box takes the older one's place. */
export const replaces = (a, b) => !b.state && !b.busy && a.kind === b.kind && (a.kind === 'plan' ? a.sid === b.sid : a.kind === 'edit' ? a.key === b.key && a.k === b.k : same(a.name, b.name));
