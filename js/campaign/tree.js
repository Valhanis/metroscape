/* Ranks and family trees. Both are a list of boxes: { i, who: entry key, name: if there's no entry, t: title, up: the box above, w: a partner's key, wn: their name }.
   In the ranks a box can also be k: 'post' (a position nobody holds yet) or 'unit' (w is who leads it), with n: how many, and note. */
import { $, el, button, form as ask, toast, problem } from '../ui.js?v=20261226045107';
import { face } from './portrait.js?v=20261226045107';

const NS = 'http://www.w3.org/2000/svg', W = 176, GAP = 22, ROW = 64;
const uid = () => Math.random().toString(36).slice(2, 9);
const TOP = /\b(boss|head|leader|chair\w*|president|ceo|commissioner|mayor|matriarch|patriarch|commander|founder|editor-in-chief|captain|owner|director)\b/i, UNDER = /\b(advis\w+|deput\w+|lieutenant|vice|second|consigliere|underboss|heir|assistant|former|ex|retired)\b/i, HIGH = /\b(capo|sergeant|manager|enforcer|director|partner|council)\b/i;
const tier = how => UNDER.test(how) ? 1 : TOP.test(how) ? 0 : HIGH.test(how) ? 1 : 2;

/* A first draft of the ranks, from how each person is tied to the faction. */
export function draftRanks(ctx, key) {
  const P = ctx.entries.ties(key).filter(t => t.e.cat === 'person').map(t => ({ i: uid(), who: t.e.key, t: t.how, n: tier(t.how) })).sort((a, b) => a.n - b.n), top = P.find(p => p.n === 0), mid = P.find(p => p.n === 1);
  return P.map(({ n, ...p }) => ({ ...p, up: !top || p === top || p.i === top.i || n === 0 ? '' : n === 2 && mid && P.length > 8 ? mid.i : top.i }));
}
/* A first draft of the family, from ties like Father, Mother, Husband and Daughter. */
export function draftKin(ctx, key) {
  const { entries } = ctx, near = new Set(entries.ties(key).filter(t => t.e.cat === 'person').map(t => t.e.key));
  for (const k of [...near]) for (const t of entries.ties(k)) if (t.e.cat === 'person' && /\b(father|mother|son|daughter|husband|wife|brother|sister|child|parent)\b/i.test(t.how)) near.add(t.e.key);
  const parent = new Map(), mate = new Map(), add = (kid, par) => { const l = parent.get(kid) || []; if (!l.includes(par)) l.push(par); parent.set(kid, l); };
  for (const k of near) for (const l of entries.get(k)?.item?.lk || []) {
    if (!near.has(l.t)) continue;
    const r = l.r || '';
    if (/\b(in-law|boss|friend)\b/i.test(r)) continue;
    if (/\b(father|mother|parent)\b/i.test(r)) add(k, l.t);
    else if (/\b(son|daughter|child)\b/i.test(r)) add(l.t, k);
    else if (/\b(husband|wife|spouse)\b/i.test(r)) { mate.set(k, l.t); mate.set(l.t, k); }
  }
  for (const [, ps] of parent) if (ps.length > 1 && !mate.has(ps[0]) && !mate.has(ps[1])) { mate.set(ps[0], ps[1]); mate.set(ps[1], ps[0]); }
  const out = [], box = new Map(), put = (k, up) => {
    if (box.has(k)) return;
    const m = mate.get(k), b = { i: uid(), kin: 1, who: k, t: '', up };
    if (m && !box.has(m)) b.w = m;
    box.set(k, b); if (b.w) box.set(m, b); out.push(b);
    for (const [kid, ps] of parent) if (ps.includes(k) || (b.w && ps.includes(m))) put(kid, b.i);
  };
  const kin = [...near].filter(k => parent.has(k) || mate.has(k) || [...parent.values()].some(p => p.includes(k)));
  // Start from people with no parents here, but let a partner who has them bring the family along.
  for (const k of kin) if (!parent.has(k) && !(mate.has(k) && parent.has(mate.get(k)))) put(k, '');
  for (const k of kin) put(k, '');
  return out;
}

/* The boxes as an indented list, two spaces for each step down.
   Family:  Anna Reed + Tom Reed, a note
   Ranks:   Title: Name (note)    Title: vacant    [Unit] (led by Name; note)    9 x Title: vacant */
export function outline(ctx, L, say = n => n, dash = '- ') {
  if (!L?.length) return '';
  const ids = new Set(L.map(b => b.i)), seen = new Set(), out = [], kin = L.some(b => b.kin), name = (k, n) => k ? say(ctx.entries.get(k)?.name || n || 'Unnamed') : n || 'Unnamed';
  const line = b => {
    if (kin) return name(b.who, b.name) + (b.w || b.wn ? ' + ' + name(b.w, b.wn) : '') + (b.t ? ', ' + b.t : '');
    const lead = b.k === 'unit' && (b.w || b.wn) ? 'led by ' + (b.t ? b.t + ' ' : '') + name(b.w, b.wn) : '', more = [lead, b.note].filter(Boolean).join('; ');
    return (b.n > 1 ? b.n + ' x ' : '') + (b.k === 'unit' ? '[' + name(b.who, b.name) + ']' : b.k === 'post' ? (b.t || 'Position') + ': vacant' : (b.t ? b.t + ': ' : '') + name(b.who, b.name)) + (more ? ' (' + more + ')' : '');
  };
  const go = (b, d) => { if (seen.has(b.i)) return; seen.add(b.i); out.push('  '.repeat(d) + dash + line(b)); for (const q of L) if (q.up === b.i) go(q, d + 1); };
  for (const b of L) if (!ids.has(b.up)) go(b, 0);
  for (const b of L) go(b, 0);
  return out.join('\n');
}
const NUM = { two: 2, three: 3, four: 4, five: 5, six: 6, seven: 7, eight: 8, nine: 9, ten: 10, eleven: 11, twelve: 12 };
const JOB = /\b(mayor|commissioner|deputy|chief|colonel|majors?|captains?|lieutenants?|sergeants?|detectives?|inspector|director|superintendent|officers?|manager|chair\w*|president|secretary|treasurer|boss|capos?|leader|head)\b/i;
/* The same list, read back. It also takes a chart typed the way people write one, such as "Commissioner Theodore Ainsworth" or
   "Homicide, Vice, Narcotics". A box keeps its id if its name is still there, so nothing folded springs open. */
export function readOutline(ctx, text, was, kin) {
  const out = [], path = [], old = [...was], { entries } = ctx, folk = entries.all('person').sort((a, b) => b.name.length - a.name.length);
  const read = t => { const e = t && entries.find(t); return e ? { who: e.key, name: '' } : { who: '', name: t }; };
  const inside = t => folk.find(e => { const at = t.toLowerCase().indexOf(e.name.toLowerCase()); return at >= 0 && !/[\p{L}\p{N}]/u.test((t[at - 1] || ' ') + (t[at + e.name.length] || ' ')); });
  const without = (t, n) => { const at = t.toLowerCase().indexOf(n.toLowerCase()); return (t.slice(0, at) + ' ' + t.slice(at + n.length)).replace(/\s+/g, ' ').replace(/^[\s,:;-]+|[\s,:;-]+$/g, ''); };
  const split = t => { const L = []; let d = 0, s = ''; for (const c of t) { if (c === '(' || c === '[') d++; if (c === ')' || c === ']') d--; if (c === ',' && !d) { L.push(s.trim()); s = ''; } else s += c; } return [...L, s.trim()].filter(Boolean); };
  function family(t) {
    let title = '';
    if (!entries.find(t)) { const L = split(t); if (L.length > 1) { t = L[0]; title = L.slice(1).join(', '); } }
    const [a, m] = t.split(/\s+\+\s+/), w = m ? read(m.trim()) : { who: '', name: '' };
    return { kin: 1, ...read(a.trim()), t: title, w: w.who, wn: w.name };
  }
  function rank(t, unit) {
    const b = { who: '', name: '', t: '' }, count = t.match(/^(?:(\d+)\s*[x×]?|([a-z]+))\s+(?=\S)/i), many = count && (+count[1] || NUM[count[2]?.toLowerCase()]);
    if (many > 1 && many < 1000) { b.n = many; t = t.slice(count[0].length); }
    const more = t.match(/^(.*\S)\s*\(([^()]*)\)$/);
    if (more && !entries.find(t)) {
      t = more[1];
      const rest = [];
      for (const q of more[2].split(/\s*;\s*/)) { const by = q.match(/^led by (.+)$/i), e = inside(q); if (e || by) { const w = e ? { who: e.key, name: '' } : read(by[1]); b.w = w.who; b.wn = w.name; b.k = 'unit'; if (e) b.t = without(by ? by[1] : q, e.name); } else if (q) rest.push(q); }
      if (rest.length) b.note = rest.join('; ');
    }
    const box = t.match(/^\[(.*)\]$/), whole = entries.find(t);
    if (box || unit || b.k === 'unit') return { ...b, ...read(box ? box[1].trim() : t), k: 'unit' };
    if (whole) return { ...b, ...read(t), ...(whole.cat === 'person' ? {} : { k: 'unit' }) };
    const pair = t.match(/^(.+?):\s*(.*)$/);
    if (pair) return /^(vacant|open|empty|)$/i.test(pair[2]) ? { ...b, k: 'post', t: pair[1] } : { ...b, ...read(pair[2]), t: pair[1] };
    const e = inside(t);
    if (e) return { ...b, who: e.key, t: without(t, e.name) };
    const L = split(t);
    if (L.length === 2) return { ...b, name: L[0], t: L[1] };
    return JOB.test(t) ? { ...b, k: 'post', t: b.n ? t.replace(/s$/, '') : t } : { ...b, name: t };
  }
  for (const raw of text.replace(/\t/g, '  ').split('\n')) {
    if (!raw.trim()) continue;
    const deep = raw.match(/^ */)[0].length, t = raw.trim().replace(/^[-*•]\s+/, ''), L = kin ? [] : split(t);
    while (path.length && path.at(-1)[0] >= deep) path.pop();
    const up = path.at(-1)?.[1] || '', list = L.length > 2 && !entries.find(t) && !inside(L[0]) && !L[0].includes(':');
    const boxes = list ? L.map(q => rank(q, !JOB.test(q))) : [kin ? family(t) : rank(t)];
    for (const b of boxes) {
      const at = old.findIndex(q => (b.who || q.who ? q.who === b.who : q.name === b.name) && (b.who || b.name || q.t === b.t)), kept = at >= 0 ? old.splice(at, 1)[0] : null, box = { i: kept?.i || uid(), ...b, up };
      if (kept?.shut) box.shut = 1;
      out.push(box);
    }
    path.push([deep, out.at(-1).i]);
  }
  return out;
}

/* A chart that stays orderly however big it gets: branches fold, people with nobody under them stack in columns,
   and the whole thing can be read or typed as an indented list. field: 'ranks' or 'kin' */
export function tree(ctx, key, field) {
  const { entries, pages } = ctx, kin = field === 'kin', node = el('div', { class: 'treebox' }), names = el('datalist', { id: 'folk' });
  let sel = null, busy = false, asList = innerWidth < 700, size = 0;
  const list = () => (entries.get(key)?.page?.[field] || []).filter(b => b?.i);
  async function save(next) {
    if (busy) return; busy = true;
    try { await pages.save(await entries.page(entries.get(key)), { [field]: next }); } catch (e) { problem(e); }
    busy = false; draw();
  }
  const nameOf = (k, n) => entries.get(k)?.name || n || 'Unnamed', change = (i, d) => save(list().map(b => b.i === i ? { ...b, ...d } : b));
  const under = (L, i) => { const got = new Set([i]); for (let n = -1; n !== got.size;) { n = got.size; for (const b of L) if (got.has(b.up)) got.add(b.i); } return got; };
  /* a typed name: someone in the almanac, or just words */
  const read = t => { const e = entries.find(t); return e ? { who: e.key, name: '' } : { who: '', name: t.trim() }; };
  function form(b, L) {
    const text = (v, label, more) => el('input', { value: v || '', maxlength: 120, 'aria-label': label, ...more }), folk = { list: 'folk' };
    const who = text(b.who ? nameOf(b.who) : b.name, 'Name', folk), t = text(b.t, kin ? 'Note' : 'Title'), w = text(b.w ? nameOf(b.w) : b.wn, kin ? 'Partner' : 'Led by', folk), many = text(b.n > 1 ? b.n : '', 'How many', { type: 'number', min: 1, max: 999, placeholder: 1 }), note = text(b.note, 'Note');
    const kind = el('select', { 'aria-label': 'Kind' }, el('option', { value: '' }, 'Person'), el('option', { value: 'post' }, 'Open position'), el('option', { value: 'unit' }, 'Unit or group')); kind.value = b.k || '';
    const up = el('select', { 'aria-label': kin ? 'Child of' : 'Reports to' }, el('option', { value: '' }, kin ? 'Nobody shown' : 'Nobody'), ...L.filter(q => !under(L, b.i).has(q.i)).map(q => el('option', { value: q.i }, label(q)))); up.value = b.up || '';
    const lab = (n, i) => el('label', { class: 'mini' }, el('span', {}, n), i);
    const keep = () => {
      const d = { ...read(who.value), t: t.value.trim(), up: up.value };
      if (kin) { const m = read(w.value); d.w = m.who; d.wn = m.name; return change(b.i, d); }
      d.k = kind.value; d.n = Math.max(1, Math.floor(+many.value || 1)); d.note = note.value.trim();
      if (d.k === 'post' && !b.k && (d.who || d.name)) { d.who = ''; d.name = ''; } // the holder left
      else if (d.k === 'post' && (d.who || d.name)) d.k = ''; // somebody took the post
      const m = d.k === 'unit' ? read(w.value) : { who: '', name: '' }; d.w = m.who; d.wn = m.name;
      return change(b.i, d);
    };
    for (const i of [who, t, w, up, kind, many, note]) i.onchange = keep;
    const e = b.who && entries.get(b.who), sibs = L.filter(q => (q.up || '') === (b.up || '')).length > 1;
    return el('div', { class: 'nodeform' }, !kin && lab('Kind', kind), lab(b.k === 'unit' ? 'Unit' : b.k === 'post' ? 'Who Holds It' : 'Name', who), b.k !== 'unit' && lab(kin ? 'Note' : 'Title', t), (kin || b.k === 'unit') && lab(kin ? 'Partner' : 'Led By', w), !kin && lab('How Many', many), !kin && lab('Note', note), lab(kin ? 'Child of' : 'Reports to', up),
      el('div', { class: 'row' }, button(kin ? 'Add a Child' : 'Add Below', () => add(b.i), 'main'), L.some(q => q.up === b.i) && button(b.shut ? 'Unfold' : 'Fold', () => change(b.i, { shut: b.shut ? 0 : 1 })), sibs && button('Move Earlier', () => shift(b, -1)), sibs && button('Move Later', () => shift(b, 1)),
        e ? button('Open Entry', () => ctx.open({ sort: 'entry', id: e.key })) : b.name && button('Make an Entry', () => ctx.write(b.name, b.k === 'unit' ? 'faction' : 'person')),
        button('Take Out', () => { sel = null; const L_ = list(); save(L_.filter(q => q.i !== b.i).map(q => q.up === b.i ? { ...q, up: b.up || '' } : q)); toast(label(b) + ' taken out of the chart.', 'Undo', () => save(L_)); }, 'line danger')));
  }
  const label = b => b.k === 'post' ? b.t || 'Open position' : nameOf(b.who, b.name);
  /* what a box says: a name, the line under it, and a third for notes */
  const words = b => b.k === 'post' ? [(b.n > 1 ? b.n + ' × ' : '') + (b.t || 'Position'), b.n > 1 ? 'Not named yet' : 'Vacant', b.note] : b.k === 'unit' ? [(b.n > 1 ? b.n + ' × ' : '') + nameOf(b.who, b.name), b.w || b.wn ? 'Led by ' + (b.t ? b.t + ' ' : '') + nameOf(b.w, b.wn) : '', b.note] : [(b.n > 1 ? b.n + ' × ' : '') + nameOf(b.who, b.name), b.t, b.note];
  function shift(b, by) { const L = [...list()], S = L.filter(q => (q.up || '') === (b.up || '')), o = S[S.findIndex(q => q.i === b.i) + by]; if (!o) return; const x = L.findIndex(q => q.i === b.i), y = L.findIndex(q => q.i === o.i); [L[x], L[y]] = [L[y], L[x]]; save(L); }
  function typeList() {
    const i = ask(kin ? 'Family as a List' : 'Ranks as a List', [['t', kin ? 'One Person or Couple per Line' : 'One Person or Unit per Line', 'long', 18]], { t: outline(ctx, list(), n => n, '') }, async v => { await save(readOutline(ctx, v.t, list(), kin)); });
    $('#dlg h2').after(el('p', { class: 'dim' }, 'Indent with two spaces to put someone under the line above. ' + (kin ? 'Write a couple as Anna Reed + Tom Reed. ' : 'Write Title: Name, or Title: vacant, and put units in [brackets]. A note goes in (parentheses) at the end. ') + 'Names that match an entry are linked to it.'));
    i.t.classList.add('listing'); i.t.spellcheck = false;
    i.t.onkeydown = ev => { if (ev.key !== 'Tab') return; ev.preventDefault(); const a = i.t, from = a.value.lastIndexOf('\n', a.selectionStart - 1) + 1, to = Math.max(a.selectionEnd, from), t = a.value.slice(from, to), n = t.split('\n').map(l => ev.shiftKey ? l.replace(/^ {1,2}/, '') : '  ' + l).join('\n'); a.setRangeText(n, from, to, 'end'); };
  }
  function add(up) { const b = { i: uid(), ...(kin ? { kin: 1 } : {}), who: '', name: '', t: '', up }; sel = b.i; save([...list(), b]).then(() => { const i = node.querySelector('.nodeform input'); i?.focus(); i?.select(); }); }
  /* Drawn again after every change, without taking the cursor or half-typed words away. */
  function draw() {
    const f = document.activeElement, was = node.contains(f) && f.closest('.nodeform') && f.tagName === 'INPUT' ? [f.getAttribute('aria-label'), f.value, f.defaultValue] : null;
    paint();
    const again = was && node.querySelector(`.nodeform input[aria-label="${was[0]}"]`);
    if (again) { again.focus({ preventScroll: true }); if (was[1] !== again.value) again.value = was[1]; else again.select(); }
  }
  function paint() {
    const L = list(), ids = new Set(L.map(b => b.i)), kids = new Map();
    names.replaceChildren(...entries.all('person').map(e => el('option', { value: e.name })));
    if (!L.length) {
      const d = (kin ? draftKin : draftRanks)(ctx, key);
      return node.replaceChildren(el('p', { class: 'dim' }, kin ? 'No family tree yet.' : 'No ranks yet.'), el('div', { class: 'row' }, d.length > 0 && button('Start from Their Ties (' + d.length + ')', () => save(d), 'main'), button('Type It as a List', typeList), button('Start Empty', () => add(''))));
    }
    const bar = el('div', { class: 'row' }, button(kin ? 'Add Person' : 'Add at the Top', () => add('')), button('Edit as a List', typeList), button(asList ? 'Show as Chart' : 'Show as Outline', () => { asList = !asList; draw(); }), L.some(b => b.shut) && button('Unfold All', () => save(L.map(b => ({ ...b, shut: 0 })))), el('span', { class: 'gap' }), !asList && button('−', () => { size = Math.max(.3, size / 1.25); fit(); }), !asList && button('+', () => { size = Math.min(1.5, size * 1.25); fit(); }), !asList && button('Fit', () => { const w = node.querySelector('.treewrap'); size = Math.max(.25, Math.min(1, w.clientWidth / right)); fit(); })), pick = L.find(b => b.i === sel);
    const below = i => under(L, i).size - 1;
    // A box whose boss is gone, or that would loop back on itself, stands at the top.
    const seen = new Set(), roots = [];
    for (const b of L) if (b.up && ids.has(b.up)) kids.set(b.up, [...(kids.get(b.up) || []), b]); else roots.push(b);
    const at = new Map(); let right = 0, deep = 0;
    if (asList) {
      const done = new Set(), branch = b => { if (done.has(b.i)) return null; done.add(b.i); const K = b.shut ? [] : kids.get(b.i) || [], e = entries.get(b.who), n = below(b.i); return el('li', {}, el('div', { class: 'row nowrap' }, kids.get(b.i) ? el('button', { type: 'button', class: 'fold', 'aria-label': b.shut ? 'Unfold' : 'Fold', 'aria-expanded': String(!b.shut), onclick: () => change(b.i, { shut: b.shut ? 0 : 1 }) }) : el('i', { class: 'nofold' }), el('button', { type: 'button', class: 'item', 'aria-pressed': String(sel === b.i), onclick: () => { sel = sel === b.i ? null : b.i; draw(); } }, e && face(e), kin ? el('span', {}, nameOf(b.who, b.name) + (b.w || b.wn ? ' and ' + nameOf(b.w, b.wn) : ''), b.t && el('small', {}, b.t)) : el('span', {}, words(b)[0], (words(b)[1] || b.note) && el('small', {}, words(b).slice(1).filter(Boolean).join(', '))), !!b.shut && n > 0 && el('small', { class: 'more_' }, '+' + n))), sel === b.i && form(b, L), K.length > 0 && el('ul', {}, ...K.map(branch))); };
      return node.replaceChildren(bar, names, el('ul', { class: 'outline' }, ...[...roots, ...L].map(branch).filter(Boolean)));
    }
    const H = kin ? 70 : 78, wide = b => kin && (b.w || b.wn) ? W * 2 + 10 : W;
    const place = (b, x, d) => { // returns the width used
      seen.add(b.i); deep = Math.max(deep, d);
      const K = b.shut ? [] : (kids.get(b.i) || []).filter(k => !seen.has(k.i)), many = !kin && K.length > 2 && K.every(k => k.shut || !kids.get(k.i)?.length);
      if (many) { // people with nobody under them hang in columns instead of one long row
        const cols = K.length > 18 ? 3 : K.length > 7 ? 2 : 1, down = Math.ceil(K.length / cols), all = cols * (W + GAP), w = Math.max(W, all); deep = Math.max(deep, d + 1);
        K.forEach((k, n) => { seen.add(k.i); at.set(k.i, [x + GAP + Math.floor(n / down) * (W + GAP), d + 1, n % down, k, true]); });
        at.set(b.i, [x + (w - W) / 2, d, 0, b]); return w;
      }
      let w = 0; for (const k of K) { if (w) w += GAP; w += place(k, x + w, d + 1); }
      if (K.length && w < wide(b)) { const s = (wide(b) - w) / 2, move = k => { const a = at.get(k.i); if (a) { a[0] += s; (kids.get(k.i) || []).forEach(move); } }; K.forEach(move); }
      w = Math.max(w, wide(b)); at.set(b.i, [x + w / 2 - wide(b) / 2, d, 0, b]); return w;
    };
    const folded = new Set(); for (const b of L) if (b.shut) for (const i of under(L, b.i)) if (i !== b.i) folded.add(i);
    for (const r of [...roots, ...L]) if (!seen.has(r.i) && !folded.has(r.i)) right += place(r, right, 0) + GAP;
    const yOf = a => a[1] * (H + ROW) + a[2] * (H + 12), high = Math.max(...[...at.values()].map(yOf)) + H + 6;
    const svg = document.createElementNS(NS, 'svg'), plane = el('div', { class: 'plane', style: `width:${right}px;height:${high}px` });
    svg.setAttribute('width', right); svg.setAttribute('height', high); plane.append(svg);
    const line = d => { const p = document.createElementNS(NS, 'path'); p.setAttribute('d', d); svg.append(p); };
    for (const [i, a] of at) {
      const [x, d, , b, hung] = a, y = yOf(a), P = b.up && at.get(b.up);
      if (P) { const px = P[0] + wide(P[3]) / 2, py = yOf(P) + H, cx = x + (kin && wide(b) > W ? W / 2 : wide(b) / 2), my = d * (H + ROW) - ROW / 2; line(hung ? `M${px} ${py}V${my}H${x - GAP / 2}V${y + H / 2}H${x}` : `M${px} ${py}V${my}H${cx}V${y}`); }
      const card = (k, [n, t, note], off, mate) => { const e = entries.get(k); return el('button', { type: 'button', class: 'rank ' + (b.k || '') + (mate ? ' mate' : '') + (e?.item?.stt === 'dead' || e?.page?.f?.['@stt'] === 'dead' ? ' dead' : ''), style: `left:${x + off}px;top:${y}px;width:${W}px;height:${H}px`, 'aria-pressed': String(sel === i), draggable: mate ? null : 'true', onclick: () => { sel = sel === i ? null : i; draw(); } }, e && face(e), el('span', {}, el('b', {}, n), t && el('small', {}, t), note && el('small', {}, note)), !mate && !!b.shut && below(i) > 0 && el('small', { class: 'more_' }, '+' + below(i))); };
      const c = card(b.who, kin ? [nameOf(b.who, b.name), b.t] : words(b), 0);
      c.ondragstart = ev => { ev.dataTransfer.setData('text/plain', i); };
      c.ondragover = ev => { ev.preventDefault(); c.classList.add('over'); }; c.ondragleave = () => c.classList.remove('over');
      c.ondrop = ev => { ev.preventDefault(); c.classList.remove('over'); const m = ev.dataTransfer.getData('text/plain'); if (m !== i && ids.has(m)) { if (under(L, m).has(i)) toast('That would put someone under themselves.'); else change(m, { up: i }); } };
      plane.append(c);
      if (wide(b) > W) { plane.append(card(b.w, [nameOf(b.w, b.wn)], W + 10, true)); line(`M${x + W} ${y + H / 2}h10`); }
    }
    const wrap = el('div', { class: 'treewrap' }, plane), keep = node.querySelector('.treewrap'), x = keep?.scrollLeft, y = keep?.scrollTop;
    node.replaceChildren(bar, names, pick ? form(pick, L) : el('p', { class: 'dim hint' }, kin ? 'Click a box to change it. Drag one onto a parent to move it.' : 'Click a box to change it. Drag one onto another to put it underneath.'), wrap);
    // The first time, show as much as can still be read, with the top of the chart in the middle.
    const first = !size; if (first) size = Math.max(.62, Math.min(1, (wrap.clientWidth - 30) / right));
    fit(); if (keep) { wrap.scrollLeft = x; wrap.scrollTop = y; } else { const a = at.get(roots[0]?.i); if (a) wrap.scrollLeft = (a[0] + W / 2) * size - wrap.clientWidth / 2; }
    function fit() { plane.style.zoom = size; }
  }
  requestAnimationFrame(draw); // once it's on the page and has a width
  return { node, refresh() { if (!busy && !node.contains(document.activeElement?.closest?.('.nodeform'))) draw(); } };
}
