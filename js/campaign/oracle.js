/* Oracle, the GM's assistant: a panel beside the campaign, opened only when the GM asks for it.
   She reads, talks and suggests changes to the almanac and drafts session plans. Nothing is written unless the GM accepts a suggestion (see edits.js and
   plans.js) or presses Save to Brainstorm on a reply. She can't touch the map. A conversation is gone when the page is reloaded. */
import { el, button, toast, problem } from '../ui.js?v=20261226193731';
import { render } from './markdown.js?v=20261226193731';
import { services, ask, wordsIn, isLocal, Refused } from './services.js?v=20261226193731';
import { connect } from './connect.js?v=20261226193731';
import { TOOLS, DOING, lookUp, contents, restMap } from './lookups.js?v=20261226193731';
import { offers, suggest, note, accept, cardOf, replaces, boxList, Not } from './edits.js?v=20261226193731';
import { Changed } from './history.js?v=20261226193731';
import { voice } from './voice.js?v=20261226193731';
import { say } from './calendar.js?v=20261226193731';

const PICK = 'metroscape-oracle-now', ROUNDS = 12, CARDS = 12;
/* How many characters each part may take. A model at home has little room, and forgets the start when it runs out. */
const ROOM = { big: { contents: 40000, page: 14000, talk: 240000 }, small: { contents: 9000, page: 5000, talk: 22000 } };
/* The conversation. shown: what is on the screen. log: what the service is sent, which starts afresh when the service or the
   Secrets switch changes, so that nothing read under one goes out under another. */
/* read: what she has seen of each box. news: what the GM did with her suggestions since she last heard. */
const fresh = who => ({ who, shown: [], log: [], read: new Map(), news: [], draft: '', doing: '', run: null });
let talk = fresh(''), isOpen = false, paint = null;

const current = () => { const L = services.all().filter(s => s.model); let id = ''; try { id = localStorage.getItem(PICK); } catch { /* the first will do */ } return L.find(s => s.id === id) || L[0]; };
/* Where a conversation is going and what it may hold. If this changes, by whatever route, it starts afresh. */
const going = s => [s.id, s.url, !!s.shy].join(' ');
const canRead = s => s.tested !== 'chat', canEdit = s => canRead(s) && s.tested !== 'read';

/* One question and everything she looks up to answer it. Whatever goes wrong, the log is put back as it was. */
async function answer(ctx, t, item) {
  const s = current(), run = t.run = new AbortController(), signal = run.signal, start = t.log.length, open = !!s.shy, room = ROOM[isLocal(s) ? 'small' : 'big'], edits = canEdit(s) ? offers(ctx) : [], can = n => edits.some(t => t.function.name === n), tools = canRead(s) ? [...TOOLS, ...edits] : null;
  let cards = 0;
  const doing = w => { t.doing = w; paint?.(); };
  item.state = 'wait'; doing('Thinking');
  try {
    const list = await contents(ctx, open, room.contents, signal), system = { role: 'system', content: voice({ today: ctx.pages.today && say(ctx.pages.today), contents: list, tools: !!tools, open, boxes: can('suggest_edit') && boxList(), plans: can('suggest_plan') }) };
    let words = item.text;
    if (item.about) words = '(I have “' + item.about.name + '” open.)\n\n' + words;
    if (item.about && !tools) words = await lookUp(ctx, 'open', { name: item.about.name }, { open, room: room.page, signal }) + '\n\n---\n\n' + words;
    const news = t.news.splice(0); item.news = news;
    if (news.length) words = '(Since your last message: ' + news.join(' ') + ')\n\n' + words;
    t.log.push({ role: 'user', content: words });
    for (let round = 0; ; round++) {
      if (round > ROUNDS) throw new Refused('She kept looking things up and never got to an answer. Ask about something narrower, or try another model.');
      trim(t.log, room.talk, start);
      const m = await ask(s, [system, ...t.log], tools, signal), calls = Array.isArray(m.tool_calls) ? m.tool_calls : [];
      signal.throwIfAborted();
      t.log.push({ role: 'assistant', ...m });
      if (!calls.length) {
        const said = wordsIn(m);
        if (!said) throw new Refused('The model came back with nothing to say. Try again, or try another model.');
        item.state = ''; t.shown.push({ her: true, text: said }); break;
      }
      for (const c of calls) {
        c.id ||= crypto.randomUUID();
        let a = null, said;
        try { a = JSON.parse(c.function?.arguments || '{}'); } catch { /* garbled; she's told so below */ }
        if (!a || typeof a !== 'object') said = 'Those arguments weren’t readable. Send them as JSON.';
        else if (round >= ROUNDS - 2) said = 'That’s enough looking things up. Answer now with what you have.';
        else {
          const name = c.function?.name || '';
          if (can(name)) {
            doing(name === 'suggest_plan' ? 'Drafting the plan' : 'Writing a suggestion');
            const r = cards >= CARDS ? { said: 'That’s enough suggestions for one answer. Wait for the GM.' } : suggest(ctx, name, a, { open, read: t.read });
            if (r.card) { cards++; for (const q of t.shown) if (q.card && replaces(r.card, q.card)) { q.card.state = 'old'; touch(q); } t.shown.push({ card: r.card, v: 0 }); paint?.(); }
            t.log.push({ role: 'tool', tool_call_id: c.id, content: r.said }); continue;
          }
          a = Object.fromEntries(Object.entries(a).filter(([, v]) => v != null).map(([k, v]) => [k, String(v).slice(0, 300)]));
          doing(DOING[name]?.(a) || 'Thinking');
          try { said = await lookUp(ctx, name, a, { open, room: room.page, signal }); } catch (e) { console.error(e); said = 'That couldn’t be looked up.'; }
          signal.throwIfAborted();
          if (name === 'open' && a.name) note(ctx, a.name, said, open, t.read);
        }
        t.log.push({ role: 'tool', tool_call_id: c.id, content: said || 'Nothing.' });
      }
      doing('Thinking');
    }
  } catch (e) {
    t.log.length = Math.min(start, t.log.length); t.news.unshift(...(item.news || []));
    item.state = 'bad';
    item.why = signal.aborted ? 'Stopped.' : e instanceof Refused ? e.message : 'Something went wrong in Metroscape itself. Reload the page and try again.';
    if (!signal.aborted && !(e instanceof Refused)) console.error(e);
  }
  if (t.run === run) t.run = null;
  t.doing = ''; paint?.(true);
}
/* Makes room for the newest: first by dropping what older look-ups found, then the oldest questions. now: where this question starts. */
function trim(log, room, now) {
  const size = () => log.reduce((n, m) => n + (typeof m.content === 'string' ? m.content.length : 0) + (m.tool_calls ? JSON.stringify(m.tool_calls).length : 0), 0), GONE = '(Cleared to make room. Look it up again if you need it.)';
  for (let i = 0; i < log.length - 1 && size() > room; i++) if (log[i].role === 'tool' && log[i].content.length > GONE.length) log[i].content = GONE;
  for (let i = 0; i < now && size() > room; i++) if (log[i].content !== '…' && log[i].role !== 'tool' && !log[i].tool_calls) log[i].content = '…';
}

const touch = q => { q.v++; };

/* The panel. seeing() says which page is open: { sort, id, name } or null. turned(open) is told when it opens or closes. */
export function oracle(ctx, seeing, turned) {
  if (talk.who !== ctx.me.uid) { talk.run?.abort(); talk = fresh(ctx.me.uid); }
  let away = ''; // the page the GM took off the message
  const node = el('aside', { class: 'oracle', 'aria-label': 'Oracle' }), said = el('div', { class: 'said', role: 'log', 'aria-live': 'polite' }), busy = el('p', { class: 'busy', role: 'status' }), about = el('div', { class: 'about' }), foot = el('div', { class: 'row orafoot' });
  const box = el('textarea', { rows: 3, placeholder: 'Ask, or think out loud', 'aria-label': 'Message to Oracle', maxlength: 20000, value: talk.draft }), send = el('button', { type: 'button', class: 'main' }, 'Send');
  const again = button('New Chat', () => { talk.run?.abort(); talk = fresh(ctx.me.uid); box.value = ''; away = ''; draw(true); box.focus(); });
  const words = el('div', { class: 'orawrite' }, about, box, el('div', { class: 'row' }, send, busy));
  node.append(el('header', { class: 'row' }, el('h2', {}, 'Oracle'), el('span', { class: 'gap' }), again, button('Close', () => show(false))), said, words, foot);

  const link = (name, words) => { const t = ctx.resolve(name.split(/[#^]/)[0].trim() || name); return t ? ctx.link(name, words) : el('span', {}, words || name); };
  const page = () => { const p = seeing(); return p && p.id !== away ? p : null; };
  function put(text) {
    if (talk.run || !text.trim() || !current()) return;
    if (talk.log.length && talk.going !== going(current())) restart('Her settings changed.');
    talk.going = going(current());
    const item = { text: text.trim(), about: page() };
    // The page only needs saying when it's a different one from last time.
    if (item.about && [...talk.shown].reverse().find(q => q.about && !q.state)?.about.id === item.about.id && talk.log.length) item.same = true;
    talk.shown.push(item); talk.draft = box.value = '';
    answer(ctx, talk, item); draw(true);
  }
  function retry(item) {
    if (talk.log.length && talk.going !== going(current())) restart('Her settings changed.');
    talk.going = going(current());
    talk.shown.splice(talk.shown.indexOf(item), 1); item.state = item.why = ''; talk.shown.push(item); answer(ctx, talk, item); draw(true); }
  send.onclick = () => { if (talk.run) talk.run.abort(); else { put(box.value); box.focus(); } };
  box.oninput = () => { talk.draft = box.value; };
  box.onkeydown = ev => { if (ev.key === 'Enter' && !ev.shiftKey && !ev.isComposing) { ev.preventDefault(); put(box.value); } };

  const drawn = new Map(); let lines = 0;
  /* What the buttons on a suggestion do. */
  const cardActs = q => {
    const c = q.card, redraw = () => { touch(q); paint?.(); }, tell = w => talk.shown.includes(q) && talk.news.push(w), what = c.kind === 'plan' ? 'the plan for ' + c.name : c.kind === 'new' ? 'the new entry ' + c.name : c.label + ' on ' + c.name;
    return { redraw,
      async save() {
        if (c.busy) return;
        if (c.state) return 'This draft was replaced by a newer one. Close it and open that.';
        c.busy = true; c.why = ''; redraw();
        try {
          // whatever is still being typed on the page goes in first, so that it can't be lost under hers
          await ctx.settle();
          await accept(ctx, c); c.state = 'saved'; ctx.redrawn(c.key); if (c.kind === 'edit') talk.read.set(c.key + ' ' + c.k, c.now);
          tell('the GM accepted ' + what + (c.kind === 'plan' ? ', with ' + c.parts.filter(p => p.on).length + ' of its ' + c.parts.length + ' parts' : '') + '.');
          if (c.kind === 'plan') ctx.open({ sort: 'session', id: c.key });
        } catch (e) { if (e instanceof Not) c.why = e.message; else { problem(e); c.why = 'That didn’t save. Check your connection and try again.'; } }
        c.busy = false; redraw();
        return c.state === 'saved' || c.why;
      },
      no() { if (c.state || c.busy) return; c.state = 'no'; c.editing = false; tell('the GM declined ' + what + '.'); redraw(); },
      async undo() {
        try { await ctx.settle(); await ctx.history.undo(c.step); c.state = 'undone'; ctx.redrawn(c.key); tell('the GM undid ' + what + '.'); } catch (e) { if (e instanceof Changed) c.why = e.message; else problem(e); }
        redraw();
      } };
  };
  function bubble(q) {
    if (q.card) return cardOf(ctx, q.card, cardActs(q));
    if (q.line) return el('p', { class: 'newline' }, q.line);
    if (!q.her) return el('div', { class: 'mine' }, q.about && !q.same && el('small', {}, 'About ' + q.about.name), el('p', {}, q.text), q.state === 'bad' && el('div', { class: 'why' }, el('span', {}, q.why), !talk.run && q === talk.shown.findLast(x => x.text && !x.her) && button('Try Again', () => retry(q))));
    const save = button(q.saved ? 'Saved' : 'Save to Brainstorm', async () => { save.disabled = true; try { await ctx.pages.add({ kind: 'idea', title: '', body: q.text }); q.saved = true; drawn.delete(q); draw(); } catch (e) { save.disabled = false; problem(e); } }, 'small');
    save.disabled = !!q.saved;
    return el('div', { class: 'hers' }, el('div', { class: 'prose' }, ...render(q.text, { link, tag: ctx.tag })), el('div', { class: 'row' }, button('Copy', () => navigator.clipboard.writeText(q.text).then(() => toast('Copied.'), () => toast('This browser didn’t allow copying.')), 'small'), ctx.has('ideas') && save));
  }
  function drawFoot() {
    const L = services.all().filter(s => s.model), s = current();
    if (!s) return foot.replaceChildren(button('Connect a Service', () => connect(() => draw())));
    const pick = L.length > 1 ? el('select', { 'aria-label': 'Which service she uses' }, ...L.map(q => el('option', { value: q.id }, q.name))) : el('span', { class: 'dim' }, s.name), secrets = el('input', { type: 'checkbox' });
    if (L.length > 1) { pick.value = s.id; pick.onchange = () => { try { localStorage.setItem(PICK, pick.value); } catch { /* lasts until the page is left */ } restart('Now using ' + current().name + '.'); }; }
    secrets.checked = !s.shy;
    secrets.onchange = () => { try { services.put({ ...s, shy: secrets.checked ? 0 : 1 }); restart(secrets.checked ? 'Secrets are on.' : 'Secrets are off.'); } catch { toast('This browser won’t keep that setting, so it stays as it was.'); draw(); } };
    pick.disabled = secrets.disabled = !!talk.run;
    foot.replaceChildren(pick, el('label', { class: 'tick', title: 'When this is off, she isn’t sent Secrets boxes, The Truth, secret ties, or places and facts hidden on the map. Secrets written in ordinary notes, plots and clues are still sent.' }, secrets, el('span', {}, 'Can Read Secrets')), el('span', { class: 'gap' }), button('Services', () => connect(() => draw())));
  }
  /* She keeps nothing from before, so what one service was shown never reaches another. */
  function restart(why) { talk.log = []; talk.read.clear(); talk.news = []; if (talk.shown.length) talk.shown.push({ line: why + ' She starts fresh from here.' }); draw(true); }
  /* What the GM is reading stays where it is on the screen. The chat only moves by itself for something new, and only if they were at the end of it. */
  function draw(down) {
    const s = current(), last = talk.shown.at(-1), end = said.scrollHeight - said.scrollTop - said.clientHeight < 60, grew = talk.shown.length > lines, view = said.getBoundingClientRect().top, was = [...said.children], at = was.findIndex(n => n.getBoundingClientRect().bottom > view), off = at < 0 ? 0 : was[at].getBoundingClientRect().top - view, left = at < 0 ? 0 : Math.min(60, was[at].offsetHeight + off);
    lines = talk.shown.length;
    const start = s ? [el('p', {}, canEdit(s) ? 'She can read your Almanac, your plans and the map, suggest changes to the Almanac, and draft session plans. Nothing is saved until you accept it.' : canRead(s) ? 'She can read your Almanac, your plans and the map, and talk them through with you. This model can’t suggest changes or plans.' : 'This model can chat but can’t look things up. She only sees the page you have open.'), el('p', {}, 'What she reads to answer you is sent to ' + s.name + '. The chat is gone when you reload the page.')] : [el('p', {}, 'Connect a language model first. Then she can talk.')];
    const now = talk.shown.length ? talk.shown.map(q => { const key = q.card ? q.v : [q.state, q.saved, q === talk.shown.findLast(x => x.text && !x.her), !!talk.run].join(); let d = drawn.get(q); if (!d || (!q.her && d.key !== key)) drawn.set(q, d = { key, n: bubble(q) }); return d.n; }) : [el('div', { class: 'dim start' }, ...start)];
    // Only what's different is touched, so a box being typed in keeps its cursor.
    now.forEach((n, i) => { const old = said.children[i]; if (old !== n) old ? old.replaceWith(n) : said.append(n); });
    while (said.children.length > now.length) said.lastChild.remove();
    busy.textContent = talk.doing ? talk.doing + '…' : '';
    send.textContent = talk.run ? 'Stop' : 'Send'; send.className = talk.run ? 'line' : 'main'; send.disabled = !s;
    again.disabled = !talk.shown.length;
    drawFoot(); look();
    if (down || (grew && end)) said.scrollTop = said.scrollHeight;
    // a card that got shorter is kept in sight
    else if (now[at]) said.scrollTop += now[at].getBoundingClientRect().top - view - Math.max(off, Math.min(0, left - now[at].offsetHeight));
    // A reply is read from its top, not its end.
    if (down && last?.her) { const n = drawn.get(last).n; if (n.offsetHeight > said.clientHeight - 40) said.scrollTop = n.offsetTop - said.offsetTop - 8; }
  }
  /* The page that goes with the next message. */
  function look() {
    if (away && seeing()?.id !== away) away = '';
    const p = page();
    about.hidden = !p || !current();
    if (p) about.replaceChildren(el('span', {}, 'About ' + p.name), el('button', { type: 'button', title: 'Leave this page out', 'aria-label': 'Leave this page out', onclick: () => { away = p.id; look(); box.focus(); } }, '×'));
  }
  function show(on) {
    isOpen = on; node.hidden = !on; turned(on);
    if (on) { draw(true); box.focus(); }
  }
  const mine = paint = done => { if (!node.hidden) draw(done && said.scrollHeight - said.scrollTop - said.clientHeight < 60); };
  node.hidden = !isOpen;
  if (isOpen) requestAnimationFrame(() => draw(true)); // once it's on the page, so that it can scroll to the end
  return { node, show, look, get open() { return !node.hidden; },
    names() { drawn.clear(); if (!node.hidden) draw(); },
    /* an Undo somewhere else took one of her changes back */
    undone() { for (const q of talk.shown) if (q.card?.state === 'saved' && q.card.step && !ctx.history.has(q.card.step)) { if (q.card.step.undone) q.card.state = 'undone'; touch(q); } if (!node.hidden) draw(); },
    stop() { if (paint === mine) paint = null; if (!talk.run) restMap(); } };
}
