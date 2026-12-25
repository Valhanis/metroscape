/* Game sessions: what you plan, what happened, and the recap players get. */
import { el, button, toast, problem } from '../ui.js?v=20261225085120';
import { dayOf } from '../casebook.js?v=20261225085120';
import { say } from './calendar.js?v=20261225085120';
import { writing } from './editor.js?v=20261225085120';
import { titleBox, field, remover, mentions, openRow } from './parts.js?v=20261225085120';

const PLAN = '## Opening\n\n\n## Scenes\n- [ ] \n\n## Loose ends\n- [ ] \n';
export const today = () => { const d = new Date(); return new Date(d - d.getTimezoneOffset() * 6e4).toISOString().slice(0, 10); };
let tab = 'plan';

/* The players' copy. Links to what is on their map stay links, and everything else becomes plain words. */
export function forPlayers(ctx, text) {
  const hidden = [];
  const out = text.replace(/%%[\s\S]*?%%/g, '').replace(/\[\[([^[\]|]+)(?:\|([^[\]]*))?\]\]/g, (m, name, words) => {
    const e = ctx.entries.find(name), w = e?.item ? ctx.me.world.get(e.key) : ctx.me.world.find(name), say_ = words || name.trim();
    if (w && !w.hidden) return '[[#' + w.id + '|' + say_ + ']]';
    if (!hidden.includes(say_)) hidden.push(say_);
    return say_;
  }).trim();
  return { text: out, hidden };
}

export const sessions = { id: 'sessions', name: 'Sessions', about: 'plan a game, log it as you play, and share a recap', make(ctx, rail, box) {
  const { pages, me } = ctx, { fb, db } = me;
  let id = null, parts = [], texts = [], shared = new Map();
  const list = el('div', { class: 'tree' });
  rail.append(el('div', { class: 'row' }, button('New Session', async () => {
    const no = Math.max(0, ...pages.all('session').map(p => p.no || 0)) + 1;
    try { tab = 'plan'; ctx.go('sessions', await pages.add({ kind: 'session', title: 'Session ' + no, no, date: today(), city: pages.today, body: PLAN, log: '', recap: '' }), true); } catch (e) { problem(e); }
  }, 'main')), list);
  const order = () => pages.all('session').sort((a, b) => (b.no || 0) - (a.no || 0) || b.at - a.at);
  const off = fb.onSnapshot(fb.collection(db, 'recaps'), s => { shared = new Map(s.docs.map(d => [d.id, d.data()])); drawList(); for (const p of parts) p.refresh?.(); }, problem);
  const drawList = () => { const L = order(); list.replaceChildren(...(L.length ? L.map(p => openRow((p.no ? p.no + '. ' : '') + p.title, [dayOf(p.date), shared.has(p.id) && 'recap shared'].filter(Boolean).join(', '), p.id === id, () => ctx.go('sessions', p.id))) : [el('p', { class: 'dim' }, 'No sessions yet.')])); };

  async function share() {
    try {
      const p = pages.get(id), { text } = forPlayers(ctx, p.recap || '');
      if (!text) return toast('Write the recap first.');
      await fb.setDoc(fb.doc(db, 'recaps', id), { title: p.title, no: p.no ?? null, date: p.date || '', city: say(p.city, true), body: text, at: shared.get(id)?.at || Date.now() });
      toast('Players can read this recap now.');
    } catch (e) { problem(e); }
  }
  function show(what, start) {
    texts.forEach(t => t.stop()); texts = []; parts = [];
    id = pages.get(what)?.kind === 'session' ? what : order()[0]?.id || null;
    drawList();
    if (!id) return box.replaceChildren(el('div', { class: 'leaf' }, el('h2', {}, 'Sessions'), el('p', { class: 'dim' }, 'Start one for each game. Plan it here, log it while you play, then share a recap with your players.')));
    const title = titleBox(ctx, id), tabs = el('div', { class: 'row tabs' }), under = el('div', {}), main = el('div', {});
    under.refresh = () => under.replaceChildren(...[mentions(ctx, [pages.get(id)?.title || ''], id)].filter(Boolean));
    const meta = [field(ctx, id, 'no', 'Number', { type: 'number', min: 0 }), field(ctx, id, 'date', 'Played On', { type: 'date' }), field(ctx, id, 'city', 'Date in the City', { type: 'date' })];
    parts = [title, ...meta, under];
    tabs.append(...[['plan', 'Plan'], ['table', 'At the Table'], ['recap', 'Recap']].map(([k, t]) => { const b = button(t, async () => { tab = k; await Promise.all(texts.map(q => q.set(false))); show(id); }); b.setAttribute('aria-pressed', String(tab === k)); return b; }));
    const plan = s => writing(ctx, id, { field: 'body', name: 'Plan', start: s, empty: 'Nothing planned yet.' });
    if (tab === 'plan') { texts = [plan(start)]; main.append(texts[0].node); }
    else if (tab === 'table') {
      const log = writing(ctx, id, { field: 'log', name: 'Log', empty: 'Nothing logged yet.' }), quick = el('input', { placeholder: 'What just happened? Press Enter to log it.', 'aria-label': 'Add to the log', maxlength: 1000 });
      const add = async () => { const t = quick.value.trim(); if (!t) return; quick.value = ''; try { await log.append('- **' + new Date().toLocaleTimeString(undefined, { hour: 'numeric', minute: '2-digit' }) + '** ' + t); } catch (e) { quick.value = t; problem(e); } };
      quick.onkeydown = ev => { if (ev.key === 'Enter' && !ev.isComposing) { ev.preventDefault(); add(); } };
      texts = [plan(false), log];
      main.className = 'two';
      main.append(el('div', {}, el('h3', {}, 'Plan'), texts[0].node), el('div', {}, el('h3', {}, 'Log'), el('div', { class: 'row nowrap' }, quick, button('Log It', add)), log.node));
    } else {
      const now = el('div', { class: 'sharing' });
      now.refresh = () => {
        const p = pages.get(id), { text, hidden } = forPlayers(ctx, p?.recap || ''), s = shared.get(id), same = s && s.body === text && s.title === p.title && (s.date || '') === (p.date || '') && (s.no ?? null) === (p.no ?? null) && (s.city || '') === say(p.city, true);
        now.replaceChildren(...[el('span', { class: 'dim' }, !s ? 'Only you can see this.' : same ? 'Players can read this.' : 'Players still have the older version.'), !same && button(s ? 'Update Players’ Copy' : 'Share with Players', async () => { await texts[0].set(false); share(); }, 'main'), s && button('Take It Back', () => fb.deleteDoc(fb.doc(db, 'recaps', id)).catch(problem)),
          hidden.length > 0 && el('p', { class: 'gm' }, 'Hidden from players on the map or kept in your notes, so they would read these as plain words: ' + hidden.join(', ') + '.')].filter(Boolean));
      };
      parts.push(now);
      texts = [writing(ctx, id, { field: 'recap', name: 'Recap', empty: 'Write what the players should remember.' })];
      main.append(now, texts[0].node); now.refresh();
    }
    box.replaceChildren(el('div', { class: 'leaf' }, title, el('div', { class: 'row meta' }, ...meta, el('span', { class: 'gap' }), remover(ctx, id, 'sessions')), tabs, main, under));
    under.refresh();
  }
  return { show, refresh(names) { if (!id || !pages.get(id)) return show(null); drawList(); for (const p of parts) p.refresh?.(); texts.forEach(t => t.refresh(names)); }, stop() { off(); texts.forEach(t => t.stop()); } };
} };
