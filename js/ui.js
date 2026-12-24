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
    : c.includes('popup-blocked') ? 'Your browser blocked the sign-in window. Allow pop-ups for this site and try again.'
    : c.includes('unauthorized-domain') ? "This site's address isn't on Firebase's list of authorized domains."
    : "That didn't work. Check your connection and try again.");
}

// fields: [key, label, kind, options]. save(values) may return a promise; the form stays open if it fails.
export function form(title, fields, values, save, extra) {
  const dlg = $('#dlg'), inputs = {};
  const rows = fields.map(([k, label, kind = 'text', opts]) => {
    const v = values[k] ?? '';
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
    for (const [k, , kind] of fields) out[k] = kind === 'check' ? inputs[k].checked : inputs[k].value.trim();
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
