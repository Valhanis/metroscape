import { $, el, button, form, deleter, toast, problem } from './ui.js?v=20261226012155';
import { shrink, picture, addPicture } from './pictures.js?v=20261226012155';
import { lookOf, colorOf, masthead, photo, chip, mark, unlinked, paragraphs, viewAs } from './paper.js?v=20261226012155';
import { sound } from './sound.js?v=20261226012155';
import { nameList } from './articles.js?v=20261226012155';

const COLORS = [['paper', 'Paper'], ['yellow', 'Yellow'], ['red', 'Red'], ['blue', 'Blue'], ['photo', 'Dark']];
const STRINGS = [['red', '#c4281f'], ['white', '#eee7d6'], ['yellow', '#e2b92f'], ['blue', '#2f78b5'], ['green', '#3d8f4e'], ['black', '#17191a'], ['purple', '#8a4fa3']];
const NS = 'http://www.w3.org/2000/svg', W = 2600, H = 1700, LINKS = 12;
const hexOf = s => (STRINGS.find(c => c[0] === s.c) || STRINGS[0])[1];
const tilt = id => { let h = 0; for (const c of id) h = h * 31 + c.charCodeAt(0) | 0; return (Math.abs(h) % 50 - 25) / 10; };
let ink = 'red';

export function board(box, me) {
  const { fb, db, desk } = me, col = fb.collection(db, 'board');
  const items = new Map(), els = new Map();
  let drag = null, pull = null, pop = null;

  // Strings are drawn over the cards, but the part you click sits under them, so a string never blocks a card.
  const under = document.createElementNS(NS, 'svg'), over = document.createElementNS(NS, 'svg');
  over.setAttribute('class', 'over');
  const cork = el('div', { class: 'cork' }, under, over), wrap = el('div', { class: 'corkwrap' }, cork), bar = el('div', { class: 'row bar' });
  const file = el('input', { type: 'file', accept: 'image/*', hidden: true, onchange: addPhoto });
  for (const s of [under, over]) { s.setAttribute('width', W); s.setAttribute('height', H); }
  cork.style.width = W + 'px'; cork.style.height = H + 'px';
  box.className = 'boardtab';
  box.append(bar, file, wrap);

  const swatches = (now, pick) => el('span', { class: 'swatches', role: 'group', 'aria-label': 'String color' }, ...STRINGS.map(([k, hex]) => { const n = k[0].toUpperCase() + k.slice(1); return el('button', { type: 'button', style: '--s:' + hex, title: n, 'aria-label': n + ' string', 'aria-pressed': String(k === now), onclick: () => pick(k) }); }));
  function drawBar() {
    bar.replaceChildren(button('Add Card', () => edit(null), 'main'), button('Add Photo', () => file.click()), el('span', { class: 'dim' }, 'String color'), swatches(ink, k => { ink = k; drawBar(); }),
      el('span', { class: 'hint' }, 'Drag a pin to another card to tie them. Double-click a card to edit.'), ...viewAs(me, () => { drawBar(); draw(); }));
  }

  const stop = [fb.onSnapshot(col, s => {
    for (const c of s.docChanges()) {
      if (c.type === 'removed') { items.delete(c.doc.id); if (drag?.id === c.doc.id) drag = null; if (pull && (pull.a === c.doc.id || pull.b === c.doc.id)) pull = null; if (pop?.id === c.doc.id) closePop(); }
      else items.set(c.doc.id, { id: c.doc.id, ...c.doc.data() });
    }
    draw();
  }, problem), desk.listen(() => draw()), me.world.listen(() => draw())];
  me.world.refresh();

  const at = c => drag?.id === c.id ? drag : c;
  function draw() {
    for (const [id, e] of els) if (!items.has(id)) { e.remove(); els.delete(id); }
    for (const c of items.values()) {
      if (c.kind !== 'card') continue;
      let e = els.get(c.id);
      if (!e) { e = el('div', { tabindex: 0 }); e.style.setProperty('--r', tilt(c.id) + 'deg'); wire(e, c.id); els.set(c.id, e); cork.append(e); }
      const a = c.art && desk.find(c.art), s = a && desk.sourceOf(a), links = linksOf(c).map(id => chip(me, id)).filter(Boolean);
      // Only rebuild a card that changed, so pictures don't blink every time someone moves something.
      const sig = JSON.stringify([c.title, c.text, c.color, c.who, c.pic, c.art, desk.ready && a && [a.headline, a.body, s], links.map(l => l.textContent)]);
      if (e.sig !== sig) {
        e.sig = sig;
        const pin = el('i', { class: 'pin', title: 'Drag to another card to tie them' }), who = el('small', {}, c.who || '');
        if (c.art) {
          e.className = 'card clip ' + (s ? lookOf(s) : 'paper'); e.style.setProperty('--c', s ? colorOf(s) : '#5b1f1a');
          const first = a ? unlinked(paragraphs(a.body)[0] || '') : '';
          e.replaceChildren(pin, ...(a ? [masthead(s), el('b', {}, a.headline || 'Untitled'), el('p', {}, first.length > 160 ? first.slice(0, 160).replace(/\s\S*$/, '') + '…' : first)] : [el('p', {}, desk.ready ? 'This article was pulled.' : '')]), c.text && el('p', { class: 'scrawl' }, c.text), ...links, who);
        } else if (c.pic) {
          e.className = 'card snap';
          e.replaceChildren(pin, photo(me, c.pic, c.title || 'Photo'), el('b', {}, c.title || ''), el('p', {}, c.text || ''), ...links, who);
          e.querySelector('img').addEventListener('load', strings);
        } else {
          e.className = 'card ' + (COLORS.some(x => x[0] === c.color) ? c.color : 'paper');
          e.replaceChildren(pin, el('b', {}, c.title || ''), el('p', {}, c.text || ''), ...links, who);
        }
      }
      e.classList.toggle('picked', pull?.b === c.id);
      place(c.id);
    }
    strings();
  }
  const linksOf = c => Array.isArray(c.links) ? c.links.filter(l => typeof l === 'string').slice(0, LINKS) : [];
  function place(id) {
    const p = at(items.get(id)), e = els.get(id);
    e.style.left = p.x + 'px'; e.style.top = p.y + 'px';
  }
  const pinAt = id => { const p = at(items.get(id)); return [p.x + els.get(id).offsetWidth / 2, p.y + 11]; };
  function strings() {
    under.replaceChildren(); over.replaceChildren();
    const line = ([x1, y1], [x2, y2], hex, id) => {
      const d = `M${x1} ${y1}Q${(x1 + x2) / 2} ${(y1 + y2) / 2 + 12 + Math.hypot(x2 - x1, y2 - y1) * .06} ${x2} ${y2}`;
      for (const cls of id ? ['shade', 'string', 'grab'] : ['shade', 'string']) {
        const l = document.createElementNS(NS, 'path');
        l.setAttribute('d', d); l.setAttribute('class', cls); if (id) l.dataset.id = id;
        if (cls === 'string') l.style.stroke = hex;
        (cls === 'grab' ? under : over).append(l);
      }
    };
    for (const s of items.values()) if (s.kind === 'string' && els.has(s.a) && els.has(s.b)) line(pinAt(s.a), pinAt(s.b), hexOf(s), s.id);
    if (pull && els.has(pull.a)) line(pinAt(pull.a), pull.b ? pinAt(pull.b) : [pull.x, pull.y], hexOf({ c: ink }));
  }

  function closePop() { pop?.remove(); pop = null; }
  under.addEventListener('click', ev => {
    const id = ev.target.dataset?.id, s = id && items.get(id);
    closePop();
    if (!s) return;
    const b = cork.getBoundingClientRect();
    pop = el('div', { class: 'pop' }, swatches(s.c || 'red', c => { closePop(); fb.updateDoc(fb.doc(col, id), { c }).catch(problem); }),
      button('Cut', () => { closePop(); sound('snip', { pan: panAt(ev.clientX) }); fb.deleteDoc(fb.doc(col, id)).then(() => toast('String cut.', 'Undo', () => restore([items.get(id) || s]))).catch(problem); }));
    pop.id = id;
    cork.append(pop);
    pop.style.left = Math.max(wrap.scrollLeft + 6, Math.min(wrap.scrollLeft + wrap.clientWidth - pop.offsetWidth - 6, ev.clientX - b.left - pop.offsetWidth / 2)) + 'px';
    pop.style.top = Math.min(H - 60, ev.clientY - b.top + 14) + 'px';
  });
  box.addEventListener('pointerdown', ev => { if (pop && !pop.contains(ev.target)) closePop(); });

  const mine = o => ({ ...o, by: me.uid, who: me.name });
  // Anything put back is signed by whoever put it back, because the rules only let you sign as yourself.
  async function restore(list) {
    try {
      const b = fb.writeBatch(db);
      for (const { id, lost, ...d } of list) {
        if (lost) d.pic = addPicture(me, b, lost);
        b.set(fb.doc(col, id), mine(d));
      }
      await b.commit();
    } catch (e) { problem(e); }
  }

  /* A hint of left and right, to match where on the screen it happened. */
  const panAt = x => Math.max(-.3, Math.min(.3, (x / innerWidth - .5) * .6)), panOf = id => { const b = els.get(id)?.getBoundingClientRect(); return b ? panAt(b.left + b.width / 2) : 0; };
  /* Thread running out as the hand pulls it: a short piece for each stretch, louder for a quicker hand, silent when it stops. */
  function unwind(ev) {
    const now = performance.now();
    if (pull.sx != null) {
      pull.run += Math.hypot(ev.clientX - pull.sx, ev.clientY - pull.sy);
      if (pull.run > 14 && now - pull.t > 48) { sound('threadbit', { gain: Math.min(1, .35 + pull.run / (now - pull.t) * .55), pan: panAt(ev.clientX) }); pull.run = 0; pull.t = now; }
    } else { pull.run = 0; pull.t = now; }
    pull.sx = ev.clientX; pull.sy = ev.clientY;
  }

  /* The card under the pointer that a string could be tied to. */
  function reach(ev) {
    const b = cork.getBoundingClientRect(), over_ = document.elementFromPoint(ev.clientX, ev.clientY)?.closest('.card');
    pull.x = ev.clientX - b.left; pull.y = ev.clientY - b.top;
    pull.b = [...els].find(([id, e]) => e === over_ && id !== pull.a)?.[0] || null;
    for (const [id, e] of els) e.classList.toggle('picked', id === pull.b);
    strings();
  }
  function tie(a, b) {
    const s = [...items.values()].find(q => q.kind === 'string' && ((q.a === a && q.b === b) || (q.a === b && q.b === a)));
    if (!s || (s.c || 'red') !== ink) sound('snug', { pan: panOf(b) });
    if (!s) fb.addDoc(col, mine({ kind: 'string', a, b, c: ink })).catch(problem);
    else if ((s.c || 'red') !== ink) fb.updateDoc(fb.doc(col, s.id), { c: ink }).catch(problem);
  }

  function wire(e, id) {
    e.addEventListener('pointerdown', ev => {
      if (ev.button || ev.target.closest('button')) return;
      const c = items.get(id);
      e.setPointerCapture(ev.pointerId);
      if (ev.target.closest('.pin')) { pull = { a: id }; unwind(ev); return reach(ev); }
      drag = { id, x: c.x, y: c.y, sx: ev.clientX, sy: ev.clientY, ox: c.x, oy: c.y, moved: false };
    });
    e.addEventListener('pointermove', ev => {
      if (pull?.a === id) { unwind(ev); return reach(ev); }
      if (drag?.id !== id) return;
      const dx = ev.clientX - drag.sx, dy = ev.clientY - drag.sy;
      if (!drag.moved && Math.hypot(dx, dy) < 4) return;
      drag.moved = true;
      drag.x = Math.round(Math.min(W - 230, Math.max(0, drag.ox + dx)));
      drag.y = Math.round(Math.min(H - 120, Math.max(0, drag.oy + dy)));
      place(id); strings();
    });
    const drop = cancel => {
      if (pull?.a === id) { const { a, b } = pull; pull = null; draw(); if (b && !cancel && items.has(b)) tie(a, b); return; }
      if (drag?.id !== id) return;
      const d = drag, c = items.get(id);
      drag = null;
      if (!d.moved) return;
      if (cancel) return draw();
      items.set(id, { ...c, x: d.x, y: d.y }); draw();
      sound('tack', { gain: .5, pan: panOf(id) });
      fb.updateDoc(fb.doc(col, id), { x: d.x, y: d.y }).catch(problem);
    };
    e.addEventListener('pointerup', () => drop(false));
    e.addEventListener('pointercancel', () => drop(true));
    e.addEventListener('dblclick', ev => { if (!ev.target.closest('button, .pin')) edit(items.get(id)); });
    e.addEventListener('keydown', ev => { if (ev.key === 'Enter' && ev.target === e) edit(items.get(id)); });
  }

  function spot() {
    const n = items.size % 6;
    return { x: Math.min(W - 230, Math.round(wrap.scrollLeft + 60 + n * 28)), y: Math.min(H - 120, Math.round(wrap.scrollTop + 50 + n * 28)) };
  }
  async function addPhoto() {
    const f = file.files[0];
    file.value = '';
    if (!f) return;
    try {
      const data = await shrink(f), b = fb.writeBatch(db), ref = fb.doc(col);
      b.set(ref, mine({ kind: 'card', title: '', text: '', color: 'paper', pic: addPicture(me, b, data), ...spot() }));
      const done = b.commit(); sound('photo'); // the photo shows at once, before it has been saved
      await done;
      toast('Photo pinned. Double-click it to add a caption or links.');
    } catch (e) { problem(e); }
  }

  /* The links on a card: chips to take off, and a box to add more. */
  function linkField(now) {
    let L = [...now];
    const chips = el('div', {}), i = el('input', { list: 'names', placeholder: 'Type a place, person or faction', 'aria-label': 'Add a link' });
    const show = () => chips.replaceChildren(...L.map(id => { const p = me.world.get(id); return p && (!p.hidden || desk.staff) && el('button', { type: 'button', class: 'chip', title: 'Remove this link', onclick: () => { L = L.filter(q => q !== id); show(); } }, mark(p.sort), p.name + (p.hidden ? ' (hidden)' : '') + ' ×'); }).filter(Boolean));
    const add = strict => {
      const p = me.world.find(i.value);
      if (!p || p.hidden && !desk.staff) { if (strict && i.value.trim()) toast('Pick a name from the list.'); return; }
      if (L.length >= LINKS) return toast('A card can hold ' + LINKS + ' links.');
      if (!L.includes(p.id)) L.push(p.id);
      i.value = ''; show();
    };
    i.onkeydown = ev => { if (ev.key === 'Enter') { ev.preventDefault(); add(true); } };
    show();
    return { node: el('div', {}, chips, el('div', { class: 'row nowrap' }, i, button('Add', () => add(true))), nameList(me)), get: () => { add(false); return L; } };
  }

  function edit(c) {
    if (!c && !me.world.list().length) me.world.refresh();
    const a = c?.art && desk.find(c.art), links = ['links', 'Links to the Map', () => linkField(c ? linksOf(c) : [])];
    const fields = c?.art ? [['text', 'Your Note', 'long', 3], links] : c?.pic ? [['title', 'Caption'], ['text', 'Text', 'long', 3], links] : [['title', 'Title'], ['text', 'Text', 'long', 5], ['color', 'Color', 'pick', COLORS], links];
    form(!c ? 'New Card' : c.art ? 'Clipping' : c.pic ? 'Photo' : 'Edit Card', fields, c || {}, async v => {
      if (v.text.length > 4000) { toast('That card is too long. Keep it under 4,000 characters.'); return false; }
      if (c) return void await fb.updateDoc(fb.doc(col, c.id), v);
      const done = fb.addDoc(col, mine({ kind: 'card', ...v, ...spot() })); sound('tack');
      await done;
    }, c && el('span', { class: 'row' }, a && button('Open Article', () => { desk.article = a.id; desk.source = null; $('#dlg').close(); me.go('newsstand'); }), deleter('Take Down', async () => {
      const now = items.get(c.id) || c, gone = [now, ...[...items.values()].filter(s => s.kind === 'string' && (s.a === c.id || s.b === c.id))];
      const b = fb.writeBatch(db);
      for (const g of gone) b.delete(fb.doc(col, g.id));
      const lost = now.pic && await picture(me, now.pic).catch(() => ''); // a copy for Undo
      if (lost) gone[0] = { ...now, lost };
      const pan = panOf(c.id), done = b.commit(); sound('unpin', { pan });
      await done; $('#dlg').close();
      // Players may only delete pictures they added, so someone else's simply stays stored.
      if (lost) fb.deleteDoc(fb.doc(db, 'pictures', now.pic)).catch(() => {});
      toast(c.pic ? 'Photo taken down.' : c.art ? 'Clipping taken down.' : 'Card taken down.', 'Undo', () => restore(gone));
    })));
  }
  drawBar(); draw();
  return () => stop.forEach(f => f());
}
