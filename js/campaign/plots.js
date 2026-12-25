/* Plots: every story in motion, from an idea to an ending. Each one can hold the steps it will take if nobody stops it,
     steps: [{ id, t: what happens, done, ses: the session it happened in, day: the date in the city }]
   and next, how it ends if they all happen. */
import { el, button, toast, problem } from '../ui.js?v=20261225150509';
import { writing } from './editor.js?v=20261225150509';
import { linksIn } from './markdown.js?v=20261225150509';
import { say, away } from './calendar.js?v=20261225150509';
import { titleBox, field, remover, mentions, chipFor } from './parts.js?v=20261225150509';
import { makeId } from './fights.js?v=20261225150509';

const STAGES = [['idea', 'Brewing'], ['active', 'In Play'], ['hold', 'On Hold'], ['done', 'Resolved']], soonest = p => (p.steps || []).find(q => !q.done);
export const stageOf = p => STAGES.some(s => s[0] === p.status) ? p.status : 'idea';

/* the sessions a plot is part of, oldest first */
export const sessionsWith = (pages, pid) => pages.all('session').filter(s => s.plots?.includes(pid) || s.scenes?.some(c => c.plot === pid) || pages.get(pid)?.steps?.some(q => q.ses === s.id)).sort((a, b) => (a.no || 0) - (b.no || 0) || a.at - b.at);
const pips = p => p.steps?.length > 0 && el('span', { class: 'pips', role: 'img', 'aria-label': p.steps.filter(q => q.done).length + ' of ' + p.steps.length + ' steps taken' }, ...p.steps.map(q => el('i', { class: q.done ? 'on' : '' })));

/* The plots in play in a session, each with the step it takes next. log(text) adds a line to the session's log. */
export function plotPanel(ctx, sid, log) {
  const { pages } = ctx, node = el('section', { class: 'plotpanel' }), save = fn => pages.change(sid, p => ({ plots: fn(p.plots || []) })).catch(problem);
  let drawn = '';
  node.refresh = () => {
    const s = pages.get(sid), on = [...new Set([...(s?.plots || []), ...(s?.scenes || []).map(c => c.plot)])].map(q => pages.get(q)).filter(p => p?.kind === 'plot'), rest = pages.all('plot').filter(p => !on.includes(p) && stageOf(p) !== 'done').sort((a, b) => a.title.localeCompare(b.title));
    const sig = JSON.stringify([on.map(p => [p.id, p.title, p.steps, p.due, p.next, p.status]), rest.map(p => p.id + p.title), pages.today, s?.plots]); if (sig === drawn) return; drawn = sig;
    const pick = el('select', { 'aria-label': 'Add a plot to this session' }, el('option', { value: '' }, 'Add a Plot'), ...rest.map(p => el('option', { value: p.id }, p.title)));
    pick.onchange = () => { const v = pick.value; if (v) save(L => [...new Set([...L, v])]); };
    node.replaceChildren(...[el('h3', {}, 'Plots in Play'), ...on.map(p => {
      const next = soonest(p), here = (p.steps || []).filter(q => q.done && q.ses === sid);
      const take = button('It Happened', async () => { take.disabled = true; try { await pages.change(p.id, q => ({ steps: q.steps.map(x => x.id === next.id ? { ...x, done: 1, ses: sid, day: pages.today } : x), ...(stageOf(q) === 'idea' ? { status: 'active' } : {}) })); await log('[[' + p.title + ']]: ' + next.t); toast('Marked on the plot and added to the log.'); } catch (e) { take.disabled = false; problem(e); } });
      return el('div', { class: 'inplay' }, el('div', { class: 'row' }, el('button', { type: 'button', class: 'chip', onclick: () => ctx.open({ sort: 'plot', id: p.id }) }, el('i', { class: 'dot plot' }), p.title), pips(p), p.due && stageOf(p) !== 'done' && el('small', { class: 'dim' }, 'Comes due ' + [say(p.due), away(p.due, pages.today)].filter(Boolean).join(', ')), el('span', { class: 'gap' }), s.plots?.includes(p.id) && button('Remove', () => save(L => L.filter(q => q !== p.id)))),
        ...here.map(q => el('p', { class: 'dim' }, 'Happened this session: ' + q.t)),
        next ? el('div', { class: 'row nowrap nextstep' }, el('p', {}, el('b', {}, 'Next: '), next.t), take) : p.next && stageOf(p) !== 'done' && el('p', {}, el('b', {}, p.steps?.length ? 'All that’s left: ' : 'If nobody steps in: '), p.next));
    }), on.length === 0 && el('p', { class: 'dim' }, 'Add the plots that could move in this session.'), rest.length > 0 && pick].filter(Boolean));
  };
  node.refresh();
  return node;
}

export const plots = { id: 'plots', name: 'Plots', about: 'the stories in motion, and what happens if nobody steps in', make(ctx, rail, box) {
  const { pages } = ctx;
  let id = null, parts = [], text = null;
  rail.hidden = true;
  const move = (pid, status) => pages.save(pid, { status }).catch(problem);
  function board() {
    const all = pages.all('plot').sort((a, b) => b.changed - a.changed);
    box.replaceChildren(el('div', { class: 'lanes' }, ...STAGES.map(([k, name], n) => {
      const mine = all.filter(p => stageOf(p) === k), lane = el('div', { class: 'lane' }, el('h3', {}, name, el('small', {}, mine.length)), ...mine.map(p => {
        const names = [...new Set(linksIn(p.body))].map(n => ctx.entries.find(n)).filter(Boolean).slice(0, 4);
        const c = el('div', { class: 'plotcard', draggable: 'true' }, el('button', { type: 'button', class: 'plotname', onclick: () => ctx.go('plots', p.id) }, p.title), pips(p), soonest(p) && k !== 'done' && el('p', {}, el('b', {}, 'Next: '), soonest(p).t), p.next && el('p', {}, p.steps?.length > 0 && el('b', {}, 'Ends with: '), p.next), p.due && k !== 'done' && el('p', { class: 'due' }, 'Comes due ' + [say(p.due), away(p.due, pages.today)].filter(Boolean).join(', ')), names.length > 0 && el('div', {}, ...names.map(t => chipFor(ctx, t))),
          el('div', { class: 'row' }, n > 0 && step('←', STAGES[n - 1], p), n < 3 && step('→', STAGES[n + 1], p)));
        c.ondragstart = ev => { ev.dataTransfer.setData('text/plain', p.id); ev.dataTransfer.effectAllowed = 'move'; };
        return c;
      }), k !== 'done' && button('Add Plot', async () => { try { ctx.go('plots', await pages.add({ kind: 'plot', title: 'New Plot', status: k, next: '', due: '' }), true); } catch (e) { problem(e); } }));
      lane.ondragover = ev => { ev.preventDefault(); lane.classList.add('over'); };
      lane.ondragleave = ev => { if (!lane.contains(ev.relatedTarget)) lane.classList.remove('over'); };
      lane.ondrop = ev => { ev.preventDefault(); lane.classList.remove('over'); const p = pages.get(ev.dataTransfer.getData('text/plain')); if (p && stageOf(p) !== k) move(p.id, k); };
      return lane;
    })));
  }
  /* the steps, in order */
  function ladder(pid) {
    const node = el('section', { class: 'steps' }), list = el('ol', {}), add = el('input', { placeholder: 'Add the next step and press Enter', 'aria-label': 'Add a step', maxlength: 400 }), edit = fn => pages.change(pid, p => ({ steps: fn(p.steps || []) })).catch(problem); let drawn = '';
    const put = async () => { const t = add.value.trim(); if (!t) return add.focus(); add.value = ''; await edit(L => [...L, { id: makeId(), t }]); add.focus(); };
    add.onkeydown = ev => { if (ev.key === 'Enter') { ev.preventDefault(); put(); } };
    node.append(el('h3', {}, 'Steps Along the Way'), el('p', { class: 'dim' }, 'What the players would see as it gets worse, in order. Tick a step when it happens, here or during a session.'), list, el('div', { class: 'row nowrap' }, add, button('Add Step', put)));
    node.refresh = () => {
      const p = pages.get(pid), L = p?.steps || [], sig = JSON.stringify([L, L.map(q => pages.get(q.ses)?.title)]); if (sig === drawn || list.contains(document.activeElement) && document.activeElement.type === 'text') return; drawn = sig;
      list.replaceChildren(...L.map((q, i) => {
        const done = el('input', { type: 'checkbox', checked: !!q.done, 'aria-label': 'Happened: ' + q.t }), t = el('input', { type: 'text', value: q.t, maxlength: 400, 'aria-label': 'Step ' + (i + 1) }), s = pages.get(q.ses), go = n => edit(L => { const a = L.findIndex(x => x.id === q.id), b = a + n; if (b < 0 || b >= L.length) return L; const M = [...L]; [M[a], M[b]] = [M[b], M[a]]; return M; }), up = button('↑', () => go(-1)), down = button('↓', () => go(1)), cut = button('Remove', () => edit(L => L.filter(x => x.id !== q.id)));
        up.setAttribute('aria-label', 'Move step ' + (i + 1) + ' up'); down.setAttribute('aria-label', 'Move step ' + (i + 1) + ' down'); cut.setAttribute('aria-label', 'Remove step ' + (i + 1));
        done.onchange = () => edit(L => L.map(x => { if (x.id !== q.id) return x; const { done: _, ses, day, ...y } = x; return done.checked ? { ...y, done: 1, day: pages.today } : y; }));
        t.onchange = () => { const v = t.value.trim(); if (v) edit(L => L.map(x => x.id === q.id ? { ...x, t: v } : x)); else t.value = q.t; }; t.onkeydown = ev => { if (ev.key === 'Enter') t.blur(); };
        return el('li', { class: q.done ? 'done' : '' }, done, el('div', {}, t, q.done && el('small', { class: 'dim' }, ['Happened', s && ctx.has('sessions') && 'in ' + s.title, q.day && 'on ' + say(q.day)].filter(Boolean).join(' '))), up, down, cut);
      }));
    };
    node.refresh(); return node;
  }
  /* which sessions it shows up in */
  function appears(pid) {
    const node = el('section', { class: 'ties' });
    node.refresh = () => {
      const L = sessionsWith(pages, pid), rest = pages.all('session').filter(s => !L.includes(s)).sort((a, b) => (b.no || 0) - (a.no || 0)), pick = el('select', { 'aria-label': 'Add this plot to a session' }, el('option', { value: '' }, 'Add to a Session'), ...rest.map(s => el('option', { value: s.id }, s.title)));
      pick.onchange = () => { if (pick.value) pages.change(pick.value, s => ({ plots: [...new Set([...(s.plots || []), pid])] })).catch(problem); };
      node.replaceChildren(...[el('h4', {}, 'Sessions'), ...L.map(s => el('button', { type: 'button', class: 'chip', onclick: () => ctx.open({ sort: 'session', id: s.id }) }, (s.no ? s.no + '. ' : '') + s.title)), rest.length > 0 && pick].filter(Boolean));
    };
    node.refresh(); return node;
  }
  const step = (arrow, [k, name], p) => { const b = button(arrow, () => move(p.id, k)); b.title = 'Move to ' + name; b.setAttribute('aria-label', 'Move to ' + name); return b; };
  function show(what, start) {
    text?.stop(); text = null; parts = [];
    id = pages.get(what)?.kind === 'plot' ? what : null;
    if (!id) return board();
    const title = titleBox(ctx, id), under = el('div', {}), meta = [field(ctx, id, 'status', 'Stage', { pick: STAGES }), field(ctx, id, 'due', 'Comes Due', { type: 'date' }), field(ctx, id, 'next', 'How It Ends If Nobody Steps In', { maxlength: 300 })];
    meta[2].classList.add('grow');
    text = writing(ctx, id, { start, name: 'Plot', empty: 'Who is behind it, what they want, and the clues that lead there.' });
    under.refresh = () => under.replaceChildren(...[mentions(ctx, [pages.get(id)?.title || ''], id)].filter(Boolean));
    const rungs = ladder(id), where = ctx.has('sessions') ? appears(id) : el('div', {});
    parts = [title, ...meta, rungs, where, under].filter(q => q.refresh);
    box.replaceChildren(el('div', { class: 'leaf' }, el('div', { class: 'row' }, button('All Plots', () => ctx.go('plots')), el('span', { class: 'gap' }), remover(ctx, id, 'plots')), title, el('div', { class: 'row meta' }, ...meta), text.node, rungs, where, under));
    under.refresh();
    if (start) requestAnimationFrame(() => { title.focus(); title.select(); });
  }
  return { show, refresh(names) { if (!id || !pages.get(id)) return show(null); for (const p of parts) p.refresh?.(); text.refresh(names); }, stop() { text?.stop(); } };
} };
