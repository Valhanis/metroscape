/* Game sessions: a plan made of scenes and fights, a log for the table, and the recap players get.
   A page of kind session holds its scenes: [{ id, t: title, b: text, done, plot, moved, who if it's a fight (see fights.js) }],
   plots: the ids of the plots in play, and clues: the ids of the clues to have ready. body is the overview. */
import { sound } from '../sound.js?v=20261226033633';
import { $, el, button, form, toast, problem } from '../ui.js?v=20261226033633';
import { dayOf } from '../casebook.js?v=20261226033633';
import { say } from './calendar.js?v=20261226033633';
import { writing } from './editor.js?v=20261226033633';
import { titleBox, field, remover, mentions, openRow } from './parts.js?v=20261226033633';
import { fight, roster, sizeOf, makeId } from './fights.js?v=20261226033633';
import { plotPanel, stageOf } from './plots.js?v=20261226033633';
import { cluePanel } from './clues.js?v=20261226033633';
import { peek } from './peek.js?v=20261226033633';
import { face } from './portrait.js?v=20261226033633';
import { forPlayers } from './recap.js?v=20261226033633';
import { linksIn } from './markdown.js?v=20261226033633';
import { drafts, wordsOf } from './pages.js?v=20261226033633';

export const today = () => { const d = new Date(); return new Date(d - d.getTimezoneOffset() * 6e4).toISOString().slice(0, 10); };
export const clock = () => new Date().toLocaleTimeString(undefined, { hour: 'numeric', minute: '2-digit' });
let tab = 'plan', looking = null;

export const sessions = { id: 'sessions', name: 'Sessions', about: 'plan a game, log it as you play, and share a recap', make(ctx, rail, box) {
  const { pages, me } = ctx, { fb, db } = me;
  let id = null, parts = [], texts = [], shared = new Map();
  const list = el('div', { class: 'tree' });
  rail.append(el('div', { class: 'row' }, button('New Session', async () => {
    const no = Math.max(0, ...pages.all('session').map(p => p.no || 0)) + 1;
    try { tab = 'plan'; ctx.go('sessions', await pages.add({ kind: 'session', title: 'Session ' + no, no, date: today(), city: pages.today, body: '', scenes: [{ id: makeId(), t: 'Opening', b: '' }], plots: pages.all('plot').filter(p => p.status === 'active').map(p => p.id), clues: (order()[0]?.clues || []).filter(q => pages.get(q) && !pages.get(q).found), log: '', recap: '' })); } catch (e) { problem(e); }
  }, 'main')), list);
  const order = () => pages.all('session').sort((a, b) => (b.no || 0) - (a.no || 0) || b.at - a.at);
  const off = fb.onSnapshot(fb.collection(db, 'recaps'), s => { shared = new Map(s.docs.map(d => [d.id, d.data()])); drawList(); for (const p of parts) p.refresh?.(); }, problem);
  const drawList = () => { const L = order(); list.replaceChildren(...(L.length ? L.map(p => openRow((p.no ? p.no + '. ' : '') + p.title, [dayOf(p.date), shared.has(p.id) && 'recap shared'].filter(Boolean).join(', '), p.id === id, () => ctx.go('sessions', p.id))) : [el('p', { class: 'dim' }, 'No sessions yet.')])); };

  async function share() {
    try {
      const p = pages.get(id), { text } = forPlayers(ctx, p.recap || '');
      if (!text) return toast('Write the recap first.');
      sound('stamp');
      await fb.setDoc(fb.doc(db, 'recaps', id), { title: p.title, no: p.no ?? null, date: p.date || '', city: say(p.city, true), body: text, at: shared.get(id)?.at || Date.now() });
      toast('Players can read this recap now.');
    } catch (e) { problem(e); }
  }
  /* ---- the plan ---- */
  const edit = (sid, fn) => pages.change(sid, p => ({ scenes: fn(p.scenes || []) })), log = (sid, t) => { const w = texts.find(q => q.field === 'log'); return sid === id && w ? w.append('- **' + clock() + '** ' + t) : pages.change(sid, p => ({ log: (p.log ? p.log.replace(/\n?$/, '\n') : '') + '- **' + clock() + '** ' + t })); };
  /* One scene's text, edited with the same box as everything else. */
  function sceneText(sid, cid) {
    const get = () => pages.get(sid)?.scenes?.find(c => c.id === cid);
    return writing(Object.assign(Object.create(ctx), { pages: { get: () => ({ b: get()?.b || '' }), save: (_, d) => edit(sid, L => L.map(c => c.id === cid ? { ...c, ...d } : c)) } }), sid + '/' + cid, { field: 'b', name: 'Scene', empty: 'Nothing written yet.' });
  }
  function planBox(sid) {
    const node = el('div', { class: 'plan' }), over = writing(ctx, sid, { field: 'body', name: 'Overview', empty: 'Anything to keep in mind for the whole session.' }), list = el('div', { class: 'scenes' }), foot = el('div', {}), cards = new Map(), P = () => pages.get(sid), at = cid => P()?.scenes?.find(c => c.id === cid);
    const one = (cid, fn) => edit(sid, L => L.map(c => c.id === cid ? { ...c, ...fn(c) } : c));
    const run = cid => fight(ctx, { title: at(cid)?.t || 'Fight', who: () => at(cid)?.who, change: fn => one(cid, c => ({ who: fn(c.who || []) })) });
    function settings(cid) {
      const c = at(cid), others = order().filter(p => p.id !== sid);
      const more = form(c.t || 'Scene', [['plot', 'Part of a Plot', 'pick', [['', 'None'], ...pages.all('plot').filter(p => p.id === c.plot || stageOf(p) !== 'done').map(p => [p.id, p.title])]], ['to', 'Session', 'pick', [['', 'Stays in this one'], ...others.map(p => ['' + p.id, 'Move to ' + p.title])]]], { plot: c.plot }, async v => {
        await one(cid, () => ({ plot: v.plot }));
        if (v.plot && !P().plots?.includes(v.plot)) await pages.change(sid, p => ({ plots: [...new Set([...(p.plots || []), v.plot])] }));
        if (v.to) { await cards.get(cid)?.text.set(false); const { moved, ...it } = at(cid); await edit(v.to, L => [...L, it]); await edit(sid, L => L.filter(q => q.id !== cid)); toast('Moved to ' + pages.get(v.to).title + '.'); }
      }, button('Delete', async () => { const L = P().scenes, i = L.findIndex(q => q.id === cid), gone = L[i]; try { await edit(sid, L => L.filter(q => q.id !== cid)); drafts.set(sid + '/' + cid, 'b', null); $('#dlg').close(); toast('Scene deleted.', 'Undo', () => edit(sid, L => [...L.slice(0, i), gone, ...L.slice(i)]).catch(problem)); } catch (e) { problem(e); } }, 'line danger'));
      return more;
    }
    function make(cid) {
      const text = sceneText(sid, cid), done = el('input', { type: 'checkbox', 'aria-label': 'Done' }), name = el('input', { class: 'scenename', maxlength: 150, 'aria-label': 'Scene title', placeholder: 'What happens here' }), tags = el('div', { class: 'scenetags' }), who = el('div', {});
      done.onchange = () => one(cid, () => ({ done: done.checked ? 1 : 0 })).catch(problem);
      name.onchange = () => one(cid, () => ({ t: name.value.trim() })).catch(problem); name.onkeydown = ev => { if (ev.key === 'Enter') name.blur(); };
      const move = n => edit(sid, L => { const i = L.findIndex(c => c.id === cid), j = i + n; if (j < 0 || j >= L.length) return L; const M = [...L]; [M[i], M[j]] = [M[j], M[i]]; return M; }).catch(problem), up = button('↑', () => move(-1)), down = button('↓', () => move(1)), opts = button('Options', () => settings(cid));
      up.setAttribute('aria-label', 'Move this scene up'); down.setAttribute('aria-label', 'Move this scene down');
      const node = el('section', { class: 'scene' }, el('header', {}, done, name, el('div', { class: 'row nowrap' }, up, down, opts)), tags, who, text.node); let drawn = '';
      return { node, text, name, refresh(names) {
        const c = at(cid), p = c.plot && pages.get(c.plot); if (!c) return;
        done.checked = !!c.done; node.classList.toggle('done', !!c.done); if (document.activeElement !== name) name.value = c.t || '';
        tags.replaceChildren(...[p && ctx.has('plots') && el('button', { type: 'button', class: 'chip', onclick: () => ctx.open({ sort: 'plot', id: p.id }) }, el('i', { class: 'dot plot' }), p.title)].filter(Boolean)); tags.hidden = !tags.children.length;
        const sig = JSON.stringify([c.who?.map(w => [w.id, w.t, w.n, w.name]), ctx.pages.all('foe').map(p => [p.title, !!p.sb])]);
        if (c.who && (sig !== drawn || names)) { const typing = who.contains(document.activeElement); drawn = sig; who.className = 'fightbox'; who.replaceChildren(el('div', { class: 'row' }, el('b', {}, sizeOf(c.who) === 1 ? '1 fighter' : sizeOf(c.who) + ' fighters'), el('span', { class: 'gap' }), button('Show Stat Blocks', () => run(cid), 'main')), roster(ctx, c.who, fn => one(cid, c => ({ who: fn(c.who || []) })))); if (typing) who.querySelector('.adder input')?.focus(); }
        text.refresh(names);
      } };
    }
    const add = async more => { const c = { id: makeId(), t: '', b: '', ...more }; try { await edit(sid, L => [...L, c]); node.refresh(); cards.get(c.id)?.name.focus(); } catch (e) { problem(e); } };
    node.append(over.node, el('h3', {}, 'Scenes'), list, foot);
    node.refresh = names => {
      const L = P()?.scenes || [], ids = L.map(c => c.id);
      for (const [cid, c] of cards) if (!ids.includes(cid)) { c.text.stop(); cards.delete(cid); }
      for (const cid of ids) if (!cards.has(cid)) cards.set(cid, make(cid));
      const nodes = ids.map(cid => cards.get(cid).node);
      if (nodes.length !== list.children.length || nodes.some((n, i) => list.children[i] !== n)) list.replaceChildren(...nodes);
      for (const c of cards.values()) c.refresh(names);
      over.refresh(names);
      // What the last session planned and never got to.
      const all = order(), prev = all[all.findIndex(p => p.id === sid) + 1], left = (prev?.scenes || []).filter(c => !c.done && !c.moved && (c.t || c.b || c.who?.length));
      foot.replaceChildren(el('div', { class: 'row' }, button('Add Scene', () => add({})), button('Add Fight', () => add({ t: 'Fight', who: [] })), left.length > 0 && button('Bring Over ' + left.length + ' Unfinished from ' + prev.title, async () => {
        try { await edit(sid, L => [...L, ...left.map(({ moved, ...c }) => ({ ...c, id: makeId() }))]); await edit(prev.id, L => L.map(c => left.some(q => q.id === c.id) ? { ...c, moved: 1 } : c)); } catch (e) { problem(e); }
      })));
    };
    node.refresh();
    texts.push({ set: on => on ? null : Promise.all([over, ...[...cards.values()].map(c => c.text)].map(t => t.set(false))), refresh: names => node.refresh(names), stop() { over.stop(); for (const c of cards.values()) c.text.stop(); } });
    return node;
  }

  /* Who and what tonight's plan mentions, and a search box. Clicking a name shows the short version right here. */
  function castBox(sid) {
    const search = el('input', { type: 'search', placeholder: 'Look up anyone or anything', 'aria-label': 'Look something up' }), hits = el('div', { class: 'found' }), view = el('div', {}), names = el('div', { class: 'cast' }), node = el('section', { class: 'castbox' }, search, hits, view, el('h3', {}, 'In Tonight’s Plan'), names);
    let drawn = '';
    const look = t => { if (t.sort !== 'entry' && t.sort !== 'foe') return ctx.open(t); looking = t.id; search.value = ''; hits.replaceChildren(); node.refresh(); view.scrollIntoView({ block: 'nearest' }); };
    search.oninput = () => { const q = search.value.trim(); hits.replaceChildren(...(q ? ctx.names(q).slice(0, 8) : []).map(t => el('button', { type: 'button', onclick: () => look(t) }, el('span', {}, t.name), el('small', {}, t.what)))); if (q && !hits.children.length) hits.append(el('p', { class: 'dim' }, 'Nothing by that name. Quick Capture can add it.')); };
    search.onkeydown = ev => { if (ev.key === 'Enter') hits.querySelector('button')?.click(); };
    node.refresh = again => {
      const p = pages.get(sid), on = [...(p?.plots || []), ...(p?.scenes || []).map(c => c.plot)].map(q => pages.get(q)).filter(Boolean), text = [...wordsOf({ ...p, log: '', recap: '' }), p?.log || '', ...on.flatMap(wordsOf), ...(p?.clues || []).flatMap(q => pages.get(q) ? wordsOf(pages.get(q)) : [])];
      const T = [], had = new Set(), put = t => { if (t && !had.has(t.id) && (t.sort === 'entry' || t.sort === 'foe')) { had.add(t.id); T.push(t); } };
      for (const c of p?.scenes || []) for (const w of c.who || []) { const e = w.t && ctx.entries.get(w.t), f = w.t && pages.get(w.t); put(e ? { sort: 'entry', id: e.key, name: e.name, e } : f && { sort: 'foe', id: f.id, name: f.title }); }
      for (const t of text) for (const n of linksIn(t)) put(ctx.resolve(n));
      const sig = JSON.stringify([T.map(t => [t.id, t.name]), looking, looking && [ctx.entries.get(looking)?.page?.changed, pages.get(looking)?.changed]]); if (sig === drawn && !again) return; drawn = sig;
      const groups = [['person', 'People'], ['faction', 'Factions'], ['place', 'Places'], ['thing', 'Things'], ['lore', 'Lore'], ['foe', 'Stat Blocks']].map(([k, name]) => [name, T.filter(t => (t.e?.cat || t.sort) === k)]).filter(g => g[1].length);
      names.replaceChildren(...(groups.length ? groups.map(([name, L]) => el('div', {}, el('h4', {}, name), ...L.map(t => { const b = el('button', { type: 'button', class: 'chip', 'aria-pressed': String(t.id === looking), onclick: () => look(t) }, t.e && face(t.e), t.name); return b; }))) : [el('p', { class: 'dim' }, 'Names linked with [[ in your scenes, plots and clues show up here.')]));
      view.replaceChildren(...[looking && peek(ctx, looking, () => { looking = null; node.refresh(); })].filter(Boolean));
    };
    node.refresh();
    return node;
  }

  function show(what) {
    ctx.closeFight?.();
    texts.forEach(t => t.stop()); texts = []; parts = [];
    id = pages.get(what)?.kind === 'session' ? what : order()[0]?.id || null;
    drawList();
    if (!id) return box.replaceChildren(el('div', { class: 'leaf' }, el('h2', {}, 'Sessions'), el('p', { class: 'dim' }, 'Start one for each game. Plan it here, log it while you play, then share a recap with your players.')));
    const title = titleBox(ctx, id), tabs = el('div', { class: 'row tabs' }), under = el('div', {}), main = el('div', {});
    under.refresh = () => under.replaceChildren(...[mentions(ctx, [pages.get(id)?.title || ''], id)].filter(Boolean));
    const meta = [field(ctx, id, 'no', 'Number', { type: 'number', min: 0 }), field(ctx, id, 'date', 'Played On', { type: 'date' }), field(ctx, id, 'city', 'Date in the City', { type: 'date' })];
    parts = [title, ...meta, under];
    tabs.append(...[['plan', 'Plan'], ['table', 'At the Table'], ['recap', 'Recap']].map(([k, t]) => { const b = button(t, async () => { tab = k; await Promise.all(texts.map(q => q.set(false))); show(id); }); b.setAttribute('aria-pressed', String(tab === k)); return b; }));
    const inPlay = () => { if (!ctx.has('plots')) return ''; const p = plotPanel(ctx, id, t => log(id, t)); parts.push(p); return p; };
    const ready = () => { if (!ctx.has('clues')) return ''; const c = cluePanel(ctx, id); parts.push(c); return c; };
    if (tab === 'plan') main.append(inPlay(), planBox(id), ready());
    else if (tab === 'table') {
      const book = writing(ctx, id, { field: 'log', name: 'Log', empty: 'Nothing logged yet.' }), quick = el('input', { placeholder: 'What just happened? Press Enter to log it.', 'aria-label': 'Add to the log', maxlength: 1000 });
      const add = async () => { const t = quick.value.trim(); if (!t) return; quick.value = ''; try { await log(id, t); } catch (e) { quick.value = t; problem(e); } };
      quick.onkeydown = ev => { if (ev.key === 'Enter' && !ev.isComposing) { ev.preventDefault(); add(); } };
      book.field = 'log'; texts = [book];
      const logbox = el('div', { class: 'logbox' }, book.node), cast = castBox(id); parts.push(cast);
      main.className = 'table';
      main.append(el('div', { class: 'tcol' }, planBox(id)), el('div', { class: 'tcol' }, cast), el('div', { class: 'tcol' }, el('section', {}, el('h3', {}, 'Log'), el('div', { class: 'row nowrap' }, quick, button('Log It', add)), logbox), ready(), inPlay()));
      const newest = () => { logbox.scrollTop = logbox.scrollHeight; }; let lines = pages.get(id).log; requestAnimationFrame(newest);
      parts.push({ refresh() { const now = pages.get(id)?.log; if (now !== lines) { lines = now; requestAnimationFrame(newest); } } });
    } else {
      const now = el('div', { class: 'sharing' });
      now.refresh = () => {
        const p = pages.get(id), { text, hidden } = forPlayers(ctx, p?.recap || ''), s = shared.get(id), same = s && s.body === text && s.title === p.title && (s.date || '') === (p.date || '') && (s.no ?? null) === (p.no ?? null) && (s.city || '') === say(p.city, true);
        now.replaceChildren(...[el('span', { class: 'dim' }, !s ? 'Only you can see this.' : same ? 'Players can read this.' : 'Players still have the older version.'), !same && button(s ? 'Update Players’ Copy' : 'Share with Players', async () => { await texts[0].set(false); share(); }, 'main'), s && button('Take It Back', () => fb.deleteDoc(fb.doc(db, 'recaps', id)).catch(problem)),
          hidden.length > 0 && el('p', { class: 'gm' }, 'Hidden from players on the map or kept in your notes, so they would read these as plain words: ' + hidden.join(', ') + '.')].filter(Boolean));
      };
      parts.push(now);
      texts = [writing(ctx, id, { field: 'recap', name: 'Recap', empty: 'Write what the players should remember.' })];
      main.append(now, texts[0].node, inPlay()); now.refresh();
    }
    rail.hidden = tab === 'table'; ctx.log = t => log(id, t);
    box.replaceChildren(el('div', { class: 'leaf' + (tab === 'table' ? ' fullwidth' : '') }, title, tab !== 'table' && el('div', { class: 'row meta' }, ...meta, el('span', { class: 'gap' }), remover(ctx, id, 'sessions')), tabs, main, under));
    under.refresh();
  }
  return { show, refresh(names) { if (!id || !pages.get(id)) return show(null); drawList(); for (const p of parts) p.refresh?.(names); texts.forEach(t => t.refresh(names)); }, stop() { off(); ctx.closeFight?.(); ctx.log = null; texts.forEach(t => t.stop()); } };
} };
