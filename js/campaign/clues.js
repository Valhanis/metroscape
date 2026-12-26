/* Secrets and clues: facts the players could learn anywhere, so they aren't tied to a scene until somebody looks.
   A page of kind clue has body, plot: the plot it points to, and found: { ses, day } once the players have it.
   A session lists the ones worth having ready as clues: [ids]. */
import { sound } from '../sound.js?v=20261226041911';
import { el, button, form, toast, problem } from '../ui.js?v=20261226041911';
import { render } from './markdown.js?v=20261226041911';
import { linkHelp } from './editor.js?v=20261226041911';
import { say } from './calendar.js?v=20261226041911';
import { forPlayers } from './recap.js?v=20261226041911';

const inline = (ctx, t) => { const n = render(t, { link: ctx.link, tag: ctx.tag }); return n.length === 1 && n[0].tagName === 'P' ? [...n[0].childNodes] : n; };
const plotPick = ctx => [['', 'No plot'], ...ctx.pages.all('plot').sort((a, b) => a.title.localeCompare(b.title)).map(p => [p.id, p.title])];
const order = (a, b) => !!a.found - !!b.found || b.at - a.at;

function change(ctx, id) {
  const { pages } = ctx, p = pages.get(id);
  form('Clue', [['body', 'What They Could Learn', 'long', 5], ['plot', 'Points to a Plot', 'pick', plotPick(ctx)]], p, async v => { if (!v.body) { toast('Write the clue first.'); return false; } await pages.save(id, { body: v.body, plot: v.plot }); }, button('Delete', async () => { try { document.querySelector('#dlg').close(); await pages.remove(id); } catch (e) { problem(e); } }, 'line danger'));
}
/* A copy goes up for the players, after a look at exactly what they'll read. */
function pinUp(ctx, id) {
  const { fb, db, uid, name, boards } = ctx.me, { text, hidden } = forPlayers(ctx, ctx.pages.get(id).body), links = [...new Set([...text.matchAll(/\[\[#([^|\]]+)\|/g)].map(m => m[1]))].slice(0, 12);
  form('Pin to the Corkboard', [['title', 'Heading (Optional)', 'text', 100], ['text', 'What Players Will Read', 'long', 5], ['board', 'Board', 'pick', boards.list().map(b => [b, boards.name(b)])], ['fresh', 'Or Start a New Board Named', 'text', 60]], { board: boards.target, text: text.replace(/\[\[#[^|\]]+\|([^\]]*)\]\]/g, '$1').replace(/[*_`]/g, '') }, async v => {
    if (!v.text && !v.title) { toast('Write something first.'); return false; }
    let to = v.board;
    if (v.fresh) { const ref = boards.ref(); to = ref.id; await fb.setDoc(ref, { name: v.fresh, at: Date.now(), by: uid }); }
    sound('tack');
    await fb.addDoc(fb.collection(db, 'board'), { kind: 'card', title: v.title, text: v.text.slice(0, 4000), color: 'paper', links, x: 60 + Math.round(Math.random() * 500), y: 60 + Math.round(Math.random() * 300), by: uid, who: name || '', z: Math.floor(Date.now() / 1000), ...boards.on(to) });
    // After the form has closed, or the message would go with it.
    setTimeout(() => toast('Pinned to “' + (v.fresh || boards.name(to)) + '”.', 'Open Corkboard', () => { boards.open = to; ctx.me.go('corkboard'); }));
  });
  document.querySelector('#dlg h2').after(el('p', { class: hidden.length ? 'gm' : 'dim' }, hidden.length ? 'Everyone can read this. It names things players can’t see yet: ' + hidden.join(', ') + '.' : 'Everyone can read this.'));
}
/* one clue. sid: the session it's found in; more: buttons to put at the end */
function row(ctx, p, sid, ...more) {
  const { pages } = ctx, q = p.plot && pages.get(p.plot), s = p.found && pages.get(p.found.ses);
  const got = el('input', { type: 'checkbox', checked: !!p.found, 'aria-label': 'Found' });
  got.onchange = () => pages.save(p.id, { found: got.checked ? { ses: sid || '', day: pages.today } : null }).then(() => { if (got.checked) toast('Marked as found.', 'Pin to a Board', () => pinUp(ctx, p.id)); }).catch(e => { got.checked = !got.checked; problem(e); });
  return el('li', { class: p.found ? 'done' : '' }, el('label', { title: 'Found' }, got), el('div', {}, el('div', { class: 'cluetext' }, ...inline(ctx, p.body || '')), el('small', { class: 'dim' }, [q && 'Points to ' + q.title, p.found && ['Found', s && 'in ' + s.title, p.found.day && 'on ' + say(p.found.day)].filter(Boolean).join(' ')].filter(Boolean).join('. '))), el('div', { class: 'row nowrap' }, p.found && button('Pin Up', () => pinUp(ctx, p.id)), button('Edit', () => change(ctx, p.id)), ...more));
}
/* The box that adds one. made(id) runs after. */
function jot(ctx, label, made) {
  const i = el('input', { placeholder: 'A secret they could uncover', 'aria-label': label, maxlength: 2000 }), help = linkHelp(ctx, i);
  const add = async () => { const t = i.value.trim(); if (!t) return i.focus(); i.value = ''; try { const id = await ctx.pages.add({ kind: 'clue', title: '', body: t, plot: '' }); await made?.(id); } catch (e) { i.value = t; problem(e); } i.focus(); };
  i.oninput = help.look; i.onkeydown = ev => { if (help.key(ev)) return; if (ev.key === 'Enter' && !ev.isComposing) { ev.preventDefault(); add(); } };
  return el('div', {}, help.node, el('div', { class: 'row nowrap' }, i, button('Add Clue', add)));
}

/* the clues ready for a session */
export function cluePanel(ctx, sid) {
  const { pages } = ctx, save = fn => pages.change(sid, p => ({ clues: fn(p.clues || []) })), list = el('ul', { class: 'cluelist' }), foot = el('div', {}), node = el('section', { class: 'cluepanel' }, el('h3', {}, 'Clues Ready'), list, jot(ctx, 'A new clue for this session', id => save(L => [...L, id])), foot);
  let drawn = '';
  node.refresh = names => {
    const had = pages.get(sid)?.clues || [], on = pages.all('clue').filter(p => had.includes(p.id) || p.found?.ses === sid).sort(order), rest = pages.all('clue').filter(p => !p.found && !on.includes(p)).sort(order), sig = JSON.stringify([on.map(p => [p.id, p.body, p.found, p.plot]), rest.map(p => [p.id, p.body]), pages.all('plot').map(p => p.title)]);
    if (sig === drawn && !names) return; drawn = sig;
    list.replaceChildren(...(on.length ? on.map(p => row(ctx, p, sid, !p.found && button('Not Now', () => save(L => L.filter(q => q !== p.id)).catch(problem)))) : [el('p', { class: 'dim' }, 'Drop these in wherever the players look.')]));
    const pick = el('select', { 'aria-label': 'Take a clue from the pool' }, el('option', { value: '' }, 'Take One from the Pool'), ...rest.map(p => el('option', { value: p.id }, p.body.replace(/\[\[(?:[^\]|]*\|)?([^\]]*)\]\]/g, '$1').slice(0, 90))));
    pick.onchange = () => { if (pick.value) save(L => [...L, pick.value]).catch(problem); };
    foot.replaceChildren(...(rest.length ? [pick] : []));
  };
  node.refresh();
  return node;
}

export const clues = { id: 'clues', name: 'Clues', about: 'secrets to drop in wherever the players look, marked once they’re found', make(ctx, rail, box) {
  const { pages } = ctx;
  let which = 'open', drawn = '';
  rail.hidden = true;
  const tabs = el('div', { class: 'row tabs' }), list = el('ul', { class: 'cluelist' }), search = el('input', { type: 'search', placeholder: 'Search', 'aria-label': 'Search clues' });
  search.oninput = () => draw(true);
  box.replaceChildren(el('div', { class: 'leaf' }, el('h2', {}, 'Secrets and Clues'), el('p', { class: 'dim' }, 'Write down what the players could learn, without deciding where. Tick one when they find it.'), jot(ctx, 'A new clue'), tabs, list));
  function draw(names) {
    const all = pages.all('clue').sort(order), n = { open: all.filter(p => !p.found).length, found: all.filter(p => p.found).length }, q = search.value.trim().toLowerCase(), L = all.filter(p => (which === 'open') === !p.found && (!q || (p.body || '').toLowerCase().includes(q)));
    const sig = JSON.stringify([L, which, n, pages.all('plot').map(p => p.title)]); if (sig === drawn && names !== true) return; drawn = sig;
    if (!tabs.contains(search)) tabs.append(search);
    for (const b of tabs.querySelectorAll('button')) b.remove();
    search.before(...[['open', 'Not Found Yet'], ['found', 'Found']].map(([k, t]) => { const b = button(t + ' (' + n[k] + ')', () => { which = k; draw(true); }); b.setAttribute('aria-pressed', String(which === k)); return b; }));
    list.replaceChildren(...(L.length ? L.map(p => row(ctx, p)) : [el('p', { class: 'dim' }, q ? 'Nothing matches.' : which === 'open' ? 'No clues waiting to be found.' : 'Nothing found yet.')]));
  }
  return { show(id) { const p = id && pages.get(id); if (p?.kind === 'clue') which = p.found ? 'found' : 'open'; draw(true); }, refresh: draw, stop() {} };
} };
