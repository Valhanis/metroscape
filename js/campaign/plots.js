/* Plots: every story in motion, from an idea to an ending. */
import { el, button, problem } from '../ui.js?v=20261225085120';
import { writing } from './editor.js?v=20261225085120';
import { linksIn } from './markdown.js?v=20261225085120';
import { say, away } from './calendar.js?v=20261225085120';
import { titleBox, field, remover, mentions, chipFor } from './parts.js?v=20261225085120';

const STAGES = [['idea', 'Brewing'], ['active', 'In Play'], ['hold', 'On Hold'], ['done', 'Resolved']], stageOf = p => STAGES.some(s => s[0] === p.status) ? p.status : 'idea';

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
        const c = el('div', { class: 'plotcard', draggable: 'true' }, el('button', { type: 'button', class: 'plotname', onclick: () => ctx.go('plots', p.id) }, p.title), p.next && el('p', {}, p.next), p.due && k !== 'done' && el('p', { class: 'due' }, 'Comes due ' + [say(p.due), away(p.due, pages.today)].filter(Boolean).join(', ')), names.length > 0 && el('div', {}, ...names.map(t => chipFor(ctx, t))),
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
  const step = (arrow, [k, name], p) => { const b = button(arrow, () => move(p.id, k)); b.title = 'Move to ' + name; b.setAttribute('aria-label', 'Move to ' + name); return b; };
  function show(what, start) {
    text?.stop(); text = null; parts = [];
    id = pages.get(what)?.kind === 'plot' ? what : null;
    if (!id) return board();
    const title = titleBox(ctx, id), under = el('div', {}), meta = [field(ctx, id, 'status', 'Stage', { pick: STAGES }), field(ctx, id, 'due', 'Comes Due', { type: 'date' }), field(ctx, id, 'next', 'If Nobody Steps In', { maxlength: 300, placeholder: 'What happens next' })];
    meta[2].classList.add('grow');
    text = writing(ctx, id, { start, name: 'Plot', empty: 'Who is behind it, what they want, and the clues that lead there.' });
    under.refresh = () => under.replaceChildren(...[mentions(ctx, [pages.get(id)?.title || ''], id)].filter(Boolean));
    parts = [title, ...meta, under];
    box.replaceChildren(el('div', { class: 'leaf' }, el('div', { class: 'row' }, button('All Plots', () => ctx.go('plots')), el('span', { class: 'gap' }), remover(ctx, id, 'plots')), title, el('div', { class: 'row meta' }, ...meta), text.node, under));
    under.refresh();
    if (start) requestAnimationFrame(() => { title.focus(); title.select(); });
  }
  return { show, refresh(names) { if (!id || !pages.get(id)) return show(null); for (const p of parts) p.refresh?.(); text.refresh(names); }, stop() { text?.stop(); } };
} };
