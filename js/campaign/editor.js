/* Offers names to finish a [[link]] with, for any text box. */
export function linkHelp(ctx, area, type = (t, from, to) => { area.focus(); area.setSelectionRange(from, to); if (!document.execCommand('insertText', false, t)) area.setRangeText(t, from, to, 'end'); }) {
  let picks = [], at = 0;
  const node = el('div', { class: 'hints', hidden: true });
  const open = () => { const m = area.value.slice(0, area.selectionStart).match(/\[\[([^[\]|\n]*)$/); return m && area.selectionStart === area.selectionEnd ? m[1] : null; };
  const draw = () => { node.hidden = !picks.length; node.replaceChildren(...picks.map((p, i) => el('button', { type: 'button', 'aria-pressed': String(i === at), onpointerdown: ev => { ev.preventDefault(); take(p); } }, el('span', {}, p.name), el('small', {}, p.what)))); };
  const clear = () => { picks = []; draw(); };
  function take(p) {
    const q = open(), end = area.selectionStart, shut = area.value.slice(end).startsWith(']]');
    if (q != null) { type(p.name + (shut ? '' : ']]'), end - q.length, end); if (shut) area.setSelectionRange(area.selectionStart + 2, area.selectionStart + 2); }
    clear();
  }
  area.addEventListener('blur', () => setTimeout(clear, 150));
  return { node,
    look() { const q = open(); picks = q == null ? [] : ctx.names(q).slice(0, 7); at = 0; draw(); },
    key(ev) {
      if (!picks.length) return false;
      if (ev.key === 'ArrowDown' || ev.key === 'ArrowUp') at = (at + (ev.key === 'ArrowDown' ? 1 : picks.length - 1)) % picks.length;
      else if ((ev.key === 'Enter' || ev.key === 'Tab') && !ev.isComposing) { ev.preventDefault(); take(picks[at]); return true; }
      else if (ev.key === 'Escape') picks = [];
      else return false;
      ev.preventDefault(); draw(); return true;
    } };
}

/* One piece of writing: read it, or edit it as Markdown. It saves by itself. */
import { el, button, problem } from '../ui.js?v=20261226185726';
import { render, flip } from './markdown.js?v=20261226185726';
import { drafts, LONGEST } from './pages.js?v=20261226185726';

/* o: { field, empty: what to say when there is nothing, name, start: open for editing } */
export function writing(ctx, id, o = {}) {
  const { pages } = ctx, field = o.field || 'body', saved = () => pages.get(id)?.[field] || '';
  const kept = drafts.get(id, field);
  let base = saved(), editing = !!o.start || (kept != null && kept !== base), dirty = kept != null && kept !== base, timer = 0, busy = null, gone = false, last = null;
  const say = el('span', { class: 'dim saved', role: 'status' }), bar = el('div', { class: 'row inkbar' }), body = el('div', { class: 'inkbody' }), node = el('div', { class: 'ink' }, bar, body);
  const area = el('textarea', { class: 'inkarea', 'aria-label': o.name || 'Page text', spellcheck: 'true', maxlength: LONGEST, value: kept ?? base });
  body.addEventListener('dblclick', ev => { if (!editing && !ev.target.closest('a, button, input')) set(true); });

  async function save() {
    clearTimeout(timer);
    if (busy) { await busy; return dirty ? save() : undefined; }
    if (!dirty) return;
    const text = area.value;
    say.textContent = 'Saving';
    busy = pages.save(id, { [field]: text }, { [field]: base }).then(() => {
      base = text; dirty = area.value !== text;
      if (!dirty) { drafts.set(id, field, null); say.textContent = 'Saved'; } else if (!gone) timer = setTimeout(save, 900);
    }, e => {
      console.error(e);
      if (e.code === 'permission-denied') problem(e);
      say.textContent = 'Not saved yet. Your words are kept in this browser.';
      if (!gone) timer = setTimeout(save, 10000);
    }).finally(() => { busy = null; });
    return busy;
  }
  const touched = () => { dirty = true; drafts.set(id, field, area.value); say.textContent = ''; clearTimeout(timer); timer = setTimeout(save, 900); grow(); help.look(); };
  const grow = () => { const top = node.closest('.pagebox')?.scrollTop; area.style.height = 'auto'; area.style.height = Math.max(260, area.scrollHeight + 4) + 'px'; if (top != null) node.closest('.pagebox').scrollTop = top; };
  area.addEventListener('input', touched);

  /* Puts text in as if it was typed, so Ctrl+Z still works. */
  function type(text, from, to) {
    area.focus(); area.setSelectionRange(from, to);
    if (!document.execCommand('insertText', false, text)) { area.setRangeText(text, from, to, 'end'); touched(); }
  }
  function around(a, b = a) {
    const s = area.selectionStart, e = area.selectionEnd, t = area.value.slice(s, e);
    type(a + t + b, s, e);
    if (!t) area.setSelectionRange(s + a.length, s + a.length); else area.setSelectionRange(s + a.length, e + a.length);
    help.look();
  }
  function lines(mark) {
    const v = area.value, s = v.lastIndexOf('\n', area.selectionStart - 1) + 1, end = v.indexOf('\n', area.selectionEnd), e = end < 0 ? v.length : end, L = v.slice(s, e).split('\n');
    const all = L.every(l => l.startsWith(mark));
    type(L.map(l => all ? l.slice(mark.length) : mark + l.replace(/^(#{1,6} |- \[[ x]\] |- )/, '')).join('\n'), s, e);
  }

  const help = linkHelp(ctx, area, type);
  area.addEventListener('keydown', ev => {
    if (help.key(ev)) return;
    const k = ev.key.toLowerCase(), cmd = ev.ctrlKey || ev.metaKey;
    if (cmd && k === 'b') { ev.preventDefault(); around('**'); }
    else if (cmd && k === 'i') { ev.preventDefault(); around('*'); }
    else if (cmd && k === 's') { ev.preventDefault(); save(); }
    else if (cmd && k === 'e' || ev.key === 'Escape') { ev.preventDefault(); set(false); }
    else if (ev.key === 'Enter' && !ev.shiftKey && !cmd && !ev.isComposing && area.selectionStart === area.selectionEnd) {
      // Carry a list on to the next line, or end it on an empty one.
      const s = area.selectionStart, from = area.value.lastIndexOf('\n', s - 1) + 1, line = area.value.slice(from, s), m = line.match(/^(\s*)([-*+]|(\d+)([.)]))( \[[ xX]\])? /);
      if (!m) return;
      ev.preventDefault();
      if (line.length === m[0].length) type('', from, s);
      else type('\n' + m[1] + (m[3] ? +m[3] + 1 + m[4] : m[2]) + (m[5] ? ' [ ]' : '') + ' ', s, s);
    }
  });

  function draw() {
    const text = saved();
    if (!editing) {
      if (last === text && body.firstChild && !o.redraw) return;
      last = text;
      bar.replaceChildren(...[button('Edit', () => set(true)), ...(o.tools?.(text) || [])].filter(Boolean));
      const inside = render(text, { link: ctx.link, tag: ctx.tag, tick: n => { const next = flip(saved(), n); pages.save(id, { [field]: next }, { [field]: saved() }).catch(problem); } });
      body.className = 'inkbody prose';
      body.replaceChildren(...(inside.length ? inside : [el('p', { class: 'dim' }, o.empty || 'Nothing here yet.')]));
    } else if (!area.isConnected) {
      bar.replaceChildren(button('Done', () => set(false), 'main'), ...[['Bold', () => around('**')], ['Italic', () => around('*')], ['Heading', () => lines('## ')], ['List', () => lines('- ')], ['Checklist', () => lines('- [ ] ')], ['Link', () => around('[[', ']]')], ["Quote", () => lines("> ")]].map(([t, f]) => { const b = button(t, f); b.onpointerdown = ev => ev.preventDefault(); return b; }), say);
      body.className = 'inkbody';
      body.replaceChildren(help.node, area);
      requestAnimationFrame(grow);
    } else if (!dirty && !busy && text !== base) { base = text; area.value = text; grow(); }
  }
  async function set(on) {
    if (on === editing) return;
    if (!on) { await save(); if (dirty) return; }
    editing = on;
    if (on) { base = saved(); area.value = base; dirty = false; say.textContent = ''; }
    last = null; draw();
    if (on) area.focus({ preventScroll: true });
  }
  draw();
  if (dirty) { say.textContent = 'Brought back words that hadn’t saved.'; timer = setTimeout(save, 1500); }
  if (o.start) requestAnimationFrame(() => area.focus({ preventScroll: true }));
  return {
    node, set, save, get editing() { return editing; },
    refresh(names) { if (names && !editing) last = null; draw(); },
    /* adds a line without opening the editor */
    async append(line) { if (editing) { type((area.value && !area.value.endsWith('\n') ? '\n' : '') + line, area.value.length, area.value.length); return save(); } const now = saved(); return pages.save(id, { [field]: now + (now && !now.endsWith('\n') ? '\n' : '') + line }, { [field]: now }); },
    stop() { gone = true; if (dirty) save(); clearTimeout(timer); },
  };
}
