/* Session plans Oracle drafts: an overview, scenes, plots in play and clues. A draft opens over the whole page, where the GM keeps, changes or
   leaves out each part. Nothing is written until Save Plan is pressed, and a plan only ever adds: what a session already holds stays as it is. */
import { el, button } from '../ui.js?v=20261226193032';
import { render } from './markdown.js?v=20261226193032';
import { cleanTitle, same, steady } from './pages.js?v=20261226193032';
import { fighter, makeId } from './fights.js?v=20261226193032';
import { today } from './sessions.js?v=20261226193032';
import { Changed } from './history.js?v=20261226193032';

const text = d => ({ type: 'string', description: d }), list = (d, properties, required) => ({ type: 'array', description: d, items: { type: 'object', properties, required } });
export const PLAN = { type: 'function', function: { name: 'suggest_plan', description: 'Drafts a plan for a game session. The GM sees it on a full page and keeps, edits or leaves out each part. It can start a new session or add to an existing one, and never changes what is already planned. To revise a draft that isn’t saved yet, send the whole draft again.', parameters: { type: 'object', properties: {
  session: text('The exact title of an existing session to add to, or “new” for a new one'), title: text('For a new session: its title. Leave out for the usual “Session” and number'), overview: text('What to keep in mind for the whole session'),
  scenes: list('The scenes, in order', { title: text('A short title'), text: text('What the GM needs to run it: where, who is there, what they want, what the players can find or do, and how it can turn out'), plot: text('Optional. The plot it belongs to'), fighters: list('Only for a fight', { name: text('Exact name of a person or stat block, or a plain description'), count: { type: 'integer' } }, ['name']) }, ['title', 'text']),
  plots: list('Plots in play this session. An existing plot needs only its exact title.', { title: text('The plot’s title'), about: text('New plots only: what it is'), steps: { type: 'array', items: { type: 'string' }, description: 'New plots only: what happens, in order, if nobody steps in' }, ending: text('New plots only: how it ends if nobody steps in') }, ['title']),
  clues: list('Facts the players could learn anywhere', { text: text('The clue, in one or two sentences'), plot: text('Optional. The plot it points to') }, ['text']) }, required: ['session', 'scenes'] } } };

const LONG = 8000, MOST = { scene: 12, plot: 6, clue: 15 }, t = (v, n = LONG) => String(v ?? '').replace(/\r\n?/g, '\n').trim().slice(0, n), rows = v => (Array.isArray(v) ? v : []).filter(q => q && typeof q === 'object');
const unlink = n => n.replace(/^\[\[|(\|.*)?\]\]$/g, '').trim();

/* { said, card } from what she sent */
export function suggestPlan(ctx, a) {
  const { pages } = ctx, all = pages.all('session'), want = unlink(t(a.session, 200)), old = !want || same(want, 'new') ? null : all.find(p => same(p.title, want));
  if (want && !same(want, 'new') && !old) return { said: 'No session is called “' + want + '”. ' + (all.length ? 'There are: ' + all.map(p => p.title).join(', ') + '. ' : '') + 'Use “new” for a new one.' };
  const parts = [], wrong = [], plots = new Map(pages.all('plot').map(p => [p.title.toLowerCase(), p])), fresh = new Set();
  const over = t(a.overview); if (over) parts.push({ type: 'over', text: over, on: true });
  if (ctx.has('plots')) for (const q of rows(a.plots)) {
    const title = cleanTitle(unlink(t(q.title, 150))), p = plots.get(title.toLowerCase());
    if (!title || fresh.has(title.toLowerCase())) continue;
    if (!p && ctx.resolve(title)) { wrong.push('“' + title + '” is the name of something that isn’t a plot.'); continue; }
    if (!p && !t(q.about)) { wrong.push('There is no plot called “' + title + '”. Use an exact title, or say what the new plot is about.'); continue; }
    fresh.add(title.toLowerCase());
    parts.push({ type: 'plot', id: p?.id || '', title: p?.title || title, on: true, text: p ? '' : t(q.about), steps: p ? [] : (Array.isArray(q.steps) ? q.steps : []).map(s => t(s, 400)).filter(Boolean).slice(0, 12), next: p ? '' : t(q.ending, 300) });
  }
  const plotOf = (name, where) => { const n = cleanTitle(unlink(t(name, 150))); if (!n || !ctx.has('plots')) return ''; if (!plots.has(n.toLowerCase()) && !fresh.has(n.toLowerCase())) { wrong.push(where + ' names a plot called “' + n + '”, which doesn’t exist and isn’t in this draft’s plots.'); return ''; } return plots.get(n.toLowerCase())?.title || n; };
  for (const q of rows(a.scenes)) {
    const title = t(q.title, 150), body = t(q.text); if (!title && !body) continue;
    const who = rows(q.fighters).map(w => { const name = unlink(t(w.name, 120)), r = name && ctx.resolve(name), key = r && (r.sort === 'foe' || r.sort === 'entry' && r.e.cat === 'person') ? r.id : ''; return name && { t: key, name: r && key ? r.name : name, n: Math.min(99, Math.max(1, Math.round(+w.count) || 1)) }; }).filter(Boolean).slice(0, 20);
    parts.push({ type: 'scene', title: title || 'Scene', text: body, plot: plotOf(q.plot, 'The scene “' + title + '”'), who, on: true });
  }
  if (ctx.has('clues')) for (const q of rows(a.clues)) { const body = t(q.text, 2000); if (body) parts.push({ type: 'clue', text: body, plot: plotOf(q.plot, 'A clue'), on: true }); }
  for (const [k, n] of Object.entries(MOST)) if (parts.filter(p => p.type === k).length > n) wrong.push('At most ' + n + ' ' + k + 's fit in one plan.');
  if (!parts.some(p => p.type !== 'over')) wrong.push('It needs at least one scene.');
  if (wrong.length) return { said: 'Not drafted yet. ' + wrong.join(' ') + ' Fix that and send the whole plan again.' };
  const no = Math.max(0, ...all.map(p => p.no || 0)) + 1;
  return { card: { kind: 'plan', sid: old?.id || '', name: old?.title || cleanTitle(t(a.title, 150)) || 'Session ' + no, parts, state: '' }, said: 'Drafted. The GM can open it from a card and decide on each part. It isn’t saved yet.' };
}

/* ---- saving ---- */
const bare = p => { const { id, changed, at, ...d } = p || {}; return steady(d); };
/* Writes the parts that are ticked, and remembers how to take them out again. */
export async function savePlan(ctx, c, Not) {
  const { pages } = ctx, on = c.parts.filter(p => p.on), had = c.sid && pages.get(c.sid), made = [], plotId = new Map(pages.all('plot').map(p => [p.title.toLowerCase(), p.id]));
  if (c.sid && !had) throw new Not('That session isn’t there any more.');
  if (!on.length) throw new Not('Every part is unticked. Tick what you want to keep.');
  let sid = c.sid, scenes, put;
  try {
    for (const p of on) if (p.type === 'plot' && !p.id && !plotId.has(p.title.toLowerCase())) { const id = await pages.add({ kind: 'plot', title: p.title, status: 'idea', body: p.text, next: p.next, due: '', steps: p.steps.map(t => ({ id: makeId(), t })) }); made.push(id); plotId.set(p.title.toLowerCase(), id); }
    // a part can point to a plot the GM left out of this plan; then it points nowhere
    const out = new Set(c.parts.filter(p => p.type === 'plot' && !p.on).map(p => p.title.toLowerCase())), to = n => !out.has((n || '').toLowerCase()) && plotId.get((n || '').toLowerCase()) || '', clues = [];
    for (const p of on) if (p.type === 'clue') { const id = await pages.add({ kind: 'clue', title: '', body: p.text, plot: to(p.plot) }); made.push(id); clues.push(id); }
    scenes = on.filter(p => p.type === 'scene').map(p => ({ id: makeId(), t: p.title, b: p.text, ...(to(p.plot) && { plot: to(p.plot) }), ...(p.who.length && { who: p.who.map(w => ({ id: makeId(), ...w })) }) }));
    const plots = [...new Set([...on.filter(p => p.type === 'plot').map(p => p.id || to(p.title)), ...scenes.map(s => s.plot)].filter(Boolean))], over = on.find(p => p.type === 'over')?.text || '';
    if (had) await pages.change(sid, p => {
      put = { was: p.body || '', body: over ? [p.body, over].filter(Boolean).join('\n\n') : p.body || '', plots: plots.filter(q => !(p.plots || []).includes(q)), clues };
      return { body: put.body, scenes: [...(p.scenes || []), ...scenes], plots: [...(p.plots || []), ...put.plots], clues: [...(p.clues || []), ...clues] };
    });
    else {
      const last = pages.all('session').sort((a, b) => (b.no || 0) - (a.no || 0) || b.at - a.at), no = Math.max(0, ...last.map(p => p.no || 0)) + 1;
      sid = await pages.add({ kind: 'session', title: c.name, no, date: today(), city: pages.today, body: over, scenes, plots, clues: [...(last[0]?.clues || []).filter(q => pages.get(q) && !pages.get(q).found), ...clues], log: '', recap: '' });
      made.push(sid);
    }
  } catch (e) { if (made.length) await pages.take(made).catch(console.error); throw e; }
  c.key = sid; c.name = pages.get(sid).title;
  const kept = new Map(made.map(id => [id, bare(pages.get(id))])), pieces = new Map(scenes.map(s => [s.id, steady(s)]));
  c.step = ctx.history.note({ key: sid, name: c.name, label: 'the plan for ' + c.name, back: async () => {
    const now = pages.get(sid), grown = () => new Changed('Something in the plan for ' + c.name + ' has changed since, so it was left alone.');
    if (!now || [...kept].some(([id, was]) => bare(pages.get(id)) !== was)) throw grown();
    if (had) {
      if (scenes.some(s => { const q = now.scenes?.find(x => x.id === s.id); return !q || steady(q) !== pieces.get(s.id); }) || put.body !== put.was && now.body !== put.body) throw grown();
      await pages.change(sid, p => ({ scenes: p.scenes.filter(s => !pieces.has(s.id)), plots: (p.plots || []).filter(q => !put.plots.includes(q)), clues: (p.clues || []).filter(q => !put.clues.includes(q)), ...(put.body !== put.was && { body: put.was }) }));
    }
    await pages.take(made);
  } });
}

/* ---- what the GM sees ---- */
const NAME = { over: 'Overview', plot: 'Plots in Play', scene: 'Scenes', clue: 'Clues' };
export const partsLine = c => ['scene', 'plot', 'clue'].map(k => [c.parts.filter(p => p.type === k && (c.state !== 'saved' || p.on)).length, k]).filter(q => q[0]).map(([n, k]) => n + ' ' + k + (n === 1 ? '' : 's')).join(', ');
/* The draft over the whole page. save() writes it and resolves to true once that worked. */
export function openPlan(ctx, c, { save, no }) {
  const dlg = el('dialog', { class: 'draft', 'aria-label': 'Session Plan Draft' }), link = (name, words) => el('span', { class: ctx.resolve(name) ? 'known' : '' }, words || name);
  let busy = false;
  const count = el('span', { class: 'dim' }), counted = () => { count.textContent = c.parts.filter(p => p.on).length + ' of ' + c.parts.length + ' parts kept'; };
  const part = p => {
    const box = el('div', { class: 'dpart' }), draw = editing => {
      const tick = el('input', { type: 'checkbox', checked: p.on, 'aria-label': 'Keep this', onchange: () => { p.on = tick.checked; box.classList.toggle('off', !p.on); counted(); } }), named = p.type === 'scene' || p.type === 'plot' && !p.id, fixed = p.type === 'plot' && p.id;
      const name = editing && named ? el('input', { value: p.title, maxlength: 150, 'aria-label': 'Title', oninput: ev => { p.title = p.type === 'scene' ? ev.target.value.trim() || 'Scene' : p.title; } }) : el('b', {}, p.type === 'over' ? 'For the Whole Session' : p.type === 'clue' ? 'Clue' : p.title);
      if (editing && p.type === 'plot') name.disabled = true;
      const about = [p.type === 'plot' && (p.id ? 'Already in your plots' : 'New plot'), p.plot && 'Part of ' + p.plot, p.who?.length && 'Fight: ' + p.who.map(w => (w.n > 1 ? w.n + ' × ' : '') + (w.t ? fighter(ctx, w).name : w.name)).join(', ')].filter(Boolean).join('. ');
      box.classList.toggle('off', !p.on);
      box.replaceChildren(...[el('div', { class: 'row nowrap dhead' }, tick, name, el('span', { class: 'gap' }), !fixed && button(editing ? 'Done' : 'Edit', () => draw(!editing))), about && el('small', { class: 'dim' }, about),
        editing ? el('textarea', { rows: Math.min(18, 3 + Math.ceil(p.text.length / 80) + p.text.split('\n').length), value: p.text, maxlength: LONG, 'aria-label': 'Text', oninput: ev => { p.text = ev.target.value.trim(); } }) : p.text && el('div', { class: 'prose' }, ...render(p.text, { link })),
        p.steps?.length > 0 && el('ol', {}, ...p.steps.map(s => el('li', {}, s))), p.next && el('p', { class: 'dim' }, 'If nobody steps in: ' + p.next)].filter(Boolean));
    };
    draw(false); return box;
  };
  const why = el('p', { class: 'gm', role: 'status' }), go = button('Save Plan', async () => { if (busy) return; busy = go.disabled = true; why.textContent = ''; const r = await save(); busy = go.disabled = false; if (r === true) dlg.close(); else why.textContent = r || ''; }, 'main');
  dlg.append(el('header', { class: 'row' }, el('div', {}, el('h2', {}, c.name), el('small', { class: 'dim' }, c.sid ? 'Adds to this session. What’s already planned stays.' : 'A new session')), el('span', { class: 'gap' }), button('Close', () => dlg.close())),
    el('div', { class: 'dbody' }, ...['over', 'plot', 'scene', 'clue'].flatMap(k => { const L = c.parts.filter(p => p.type === k); return L.length ? [k !== 'over' && el('h3', {}, NAME[k]), ...L.map(part)].filter(Boolean) : []; })),
    el('footer', { class: 'row' }, go, button('Decline', () => { no(); dlg.close(); }), count, why));
  counted();
  dlg.addEventListener('close', () => dlg.remove()); document.body.append(dlg); dlg.showModal();
}
export function planCard(ctx, c, on) {
  const open = !c.state && !c.busy, there = c.state === 'saved' && ctx.pages.get(c.key), NAMES = { saved: 'Saved.', undone: 'Undone.', no: 'Declined.', old: 'Replaced by a newer draft.' };
  return el('article', { class: 'sugg ' + (c.state || 'open') }, el('small', {}, c.sid ? 'Additions to a Session' : 'Session Plan'), el('h3', {}, there ? el('button', { type: 'button', class: 'to', onclick: () => ctx.open({ sort: 'session', id: c.key }) }, c.name) : c.name), el('p', { class: 'text' }, partsLine(c)), c.why && el('p', { class: 'warn' }, c.why),
    open ? el('div', { class: 'row' }, button('Open Draft', () => openPlan(ctx, c, { save: () => on.save(c), no: () => on.no(c) }), 'main'), button('Decline', () => on.no(c))) : el('div', { class: 'row' }, el('span', { class: 'dim' }, c.busy ? 'Saving…' : NAMES[c.state]), c.state === 'saved' && c.step && ctx.history.has(c.step) && button('Undo', () => on.undo(c))));
}
