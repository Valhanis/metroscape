export const $ = s => document.querySelector(s);

// Text always goes in as text, never as HTML, so nothing anyone types can run as code.
export function el(tag, props = {}, ...kids) {
  const e = document.createElement(tag);
  for (const [k, v] of Object.entries(props)) {
    if (v === false || v == null) continue;
    if (k.startsWith('on')) e.addEventListener(k.slice(2), v);
    else if (k === 'value') e.value = v;
    else e.setAttribute(k, v === true ? '' : v);
  }
  e.append(...kids.filter(k => k != null && k !== false));
  return e;
}
export const button = (text, onclick, cls = 'line') => el('button', { type: 'button', class: cls, onclick }, text);

/* Lets a click finish. If something is redrawn while the mouse button or a finger is down, the click lands on nothing, so a redraw
   that comes from elsewhere waits for it. calm(fn) gives a function that runs fn now, or once the press is over. */
let pressed = false;
const waits = new Set(), over = () => { if (!pressed) return; pressed = false; setTimeout(() => { for (const f of [...waits]) { waits.delete(f); f(); } }, 30); };
addEventListener('pointerdown', () => { pressed = true; }, true);
for (const t of ['pointerup', 'pointercancel', 'blur']) addEventListener(t, ev => { if (t !== 'blur' || ev.target === window) over(); }, true);
addEventListener('pointermove', ev => { if (!ev.buttons) over(); }, true); // it was let go somewhere this page couldn't see
export const calm = fn => () => { if (pressed) waits.add(fn); else fn(); };

// A form covers the whole page, so while one is open the message has to sit inside it.
const bar = $('#toast');
let timer;
export function toast(text, action, run) {
  const t = bar;
  ($('#dlg').open ? $('#dlg') : document.body).append(t);
  t.replaceChildren(text);
  if (action) t.append(button(action, () => { t.hidden = true; run(); }));
  t.hidden = false;
  clearTimeout(timer);
  timer = setTimeout(() => { t.hidden = true; }, action ? 9000 : 5000);
}
export function problem(e) {
  console.error(e);
  const c = e?.code || '';
  toast(c.includes('permission-denied') ? "Your role doesn't allow that."
    : c.includes('resource-exhausted') ? "Today's free limit is used up. It resets overnight."
    : c.includes('not-a-picture') ? "That file isn't a picture this browser can read."
    : c.includes('popup-blocked') ? 'Your browser blocked the sign-in window. Allow pop-ups for this site and try again.'
    : c.includes('unauthorized-domain') ? "This site's address isn't on Firebase's list of authorized domains."
    : "That didn't work. Check your connection and try again.");
}

// fields: [key, label, kind, options]. A kind can also be a function that makes its own control: value => ({ node, get }).
// save(values) may return a promise; the form stays open if it fails.
export function form(title, fields, values, save, extra) {
  const dlg = $('#dlg'), inputs = {};
  const rows = fields.map(([k, label, kind = 'text', opts]) => {
    const v = values[k] ?? '';
    if (typeof kind === 'function') { const c = kind(v); inputs[k] = c; return el('div', { class: 'field' }, el('span', {}, label), c.node); }
    let i;
    if (kind === 'long') i = el('textarea', { rows: opts || 6, value: v });
    else if (kind === 'pick') { i = el('select', {}, ...opts.map(([o, t]) => el('option', { value: o }, t))); i.value = v || opts[0][0]; }
    else if (kind === 'check') { i = el('input', { type: 'checkbox' }); i.checked = !!v; }
    else i = el('input', { type: kind, value: v, maxlength: opts || 200 });
    inputs[k] = i;
    return el('label', { class: kind === 'check' ? 'tick' : '' }, el('span', {}, label), i);
  });
  const ok = el('button', { class: 'main' }, 'Save');
  const f = el('form', {}, el('h2', {}, title), ...rows,
    el('div', { class: 'row' }, ok, button('Cancel', () => dlg.close()), el('span', { class: 'gap' }), extra));
  f.onsubmit = async ev => {
    ev.preventDefault();
    const out = {};
    for (const [k, , kind] of fields) out[k] = typeof kind === 'function' ? inputs[k].get() : kind === 'check' ? inputs[k].checked : inputs[k].value.trim();
    ok.disabled = true;
    try { if (await save(out) !== false) dlg.close(); } catch (e) { problem(e); }
    ok.disabled = false;
  };
  dlg.replaceChildren(f);
  dlg.showModal();
  return inputs;
}

// A delete button that asks for a second click.
export function deleter(label, run) {
  const b = button(label, async () => {
    if (!b.dataset.sure) { b.dataset.sure = 1; b.textContent = 'Click Again to Delete'; setTimeout(() => { delete b.dataset.sure; b.textContent = label; }, 4000); return; }
    try { await run(); } catch (e) { problem(e); }
  }, 'line danger');
  return b;
}

// A picture field: choose, preview, remove. get() gives what is there now.
export function pictureField(shrink, note) {
  return start => {
    let now = start || '';
    const show = el('div', { class: 'preview' }), pick = el('input', { type: 'file', accept: 'image/*', 'aria-label': note });
    const draw = () => {
      show.replaceChildren(...(now ? [typeof now === 'string' ? el('img', { src: now, alt: '' }) : now.node, button('Remove', () => { now = ''; pick.value = ''; draw(); })] : []));
      show.dispatchEvent(new Event('input', { bubbles: true }));
    };
    pick.onchange = async () => { if (pick.files[0]) try { now = await shrink(pick.files[0]); draw(); } catch (e) { problem(e); pick.value = ''; } };
    draw();
    return { node: el('div', {}, show, pick), get: () => now };
  };
}
