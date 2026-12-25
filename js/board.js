import { $, el, button, form, deleter, toast, problem } from './ui.js?v=20261225072648';

const COLORS = [['paper', 'Paper'], ['yellow', 'Yellow'], ['red', 'Red'], ['blue', 'Blue'], ['photo', 'Dark']];
const NS = 'http://www.w3.org/2000/svg', W = 2600, H = 1700;

export function board(box, me) {
  const { fb, db } = me, col = fb.collection(db, 'board');
  const items = new Map(), els = new Map();
  let tie = null, tying = false, drag = null;

  const tieBtn = button('Tie String', () => setTying(!tying));
  const hint = el('span', { class: 'hint' });
  // Strings are drawn over the cards, but the part you click sits under them, so a string never blocks a card.
  const under = document.createElementNS(NS, 'svg'), over = document.createElementNS(NS, 'svg');
  over.setAttribute('class', 'over');
  const cork = el('div', { class: 'cork' }, under, over), wrap = el('div', { class: 'corkwrap' }, cork);
  for (const s of [under, over]) { s.setAttribute('width', W); s.setAttribute('height', H); }
  cork.style.width = W + 'px'; cork.style.height = H + 'px';
  box.className = 'boardtab';
  box.append(el('div', { class: 'row bar' }, button('Add Card', () => edit(null), 'main'), tieBtn, hint), wrap);
  setTying(false);

  function setTying(on) {
    tying = on; tie = null;
    tieBtn.setAttribute('aria-pressed', String(on));
    cork.classList.toggle('tying', on);
    hint.textContent = on ? 'Click two cards to tie them together.' : 'Drag a card to move it. Double-click to edit. Click a string to cut it.';
    for (const e of els.values()) e.classList.remove('picked');
  }

  const stop = fb.onSnapshot(col, s => {
    for (const c of s.docChanges()) {
      if (c.type === 'removed') { items.delete(c.doc.id); if (drag?.id === c.doc.id) drag = null; if (tie === c.doc.id) tie = null; }
      else items.set(c.doc.id, { id: c.doc.id, ...c.doc.data() });
    }
    draw();
  }, problem);

  const at = c => drag?.id === c.id ? drag : c;
  function draw() {
    for (const [id, e] of els) if (!items.has(id)) { e.remove(); els.delete(id); }
    for (const c of items.values()) {
      if (c.kind !== 'card') continue;
      let e = els.get(c.id);
      if (!e) { e = el('div', { class: 'card', tabindex: 0 }); wire(e, c.id); els.set(c.id, e); cork.append(e); }
      const color = COLORS.some(x => x[0] === c.color) ? c.color : 'paper';
      e.className = 'card ' + color + (tie === c.id ? ' picked' : '');
      e.replaceChildren(el('i', { class: 'pin' }), el('b', {}, c.title || ''), el('p', {}, c.text || ''), el('small', {}, c.who || ''));
      place(c.id);
    }
    strings();
  }
  function place(id) {
    const p = at(items.get(id)), e = els.get(id);
    e.style.left = p.x + 'px'; e.style.top = p.y + 'px';
  }
  function strings() {
    under.replaceChildren(); over.replaceChildren();
    for (const s of items.values()) {
      if (s.kind !== 'string') continue;
      const a = items.get(s.a), b = items.get(s.b);
      if (!a || !b) continue;
      const p = at(a), q = at(b), x1 = p.x + 90, y1 = p.y + 8, x2 = q.x + 90, y2 = q.y + 8;
      const sag = 12 + Math.hypot(x2 - x1, y2 - y1) * .06;
      const d = `M${x1} ${y1}Q${(x1 + x2) / 2} ${(y1 + y2) / 2 + sag} ${x2} ${y2}`;
      for (const cls of ['shade', 'string', 'grab']) {
        const l = document.createElementNS(NS, 'path');
        l.setAttribute('d', d); l.setAttribute('class', cls); l.dataset.id = s.id;
        (cls === 'grab' ? under : over).append(l);
      }
    }
  }
  under.addEventListener('click', ev => {
    const id = ev.target.dataset?.id, s = id && items.get(id);
    if (!s) return;
    fb.deleteDoc(fb.doc(col, id)).then(() => toast('String cut.', 'Undo', () => restore([s]))).catch(problem);
  });

  const mine = o => ({ ...o, by: me.uid, who: me.name });
  // Anything put back is signed by whoever put it back, because the rules only let you sign as yourself.
  function restore(list) {
    const b = fb.writeBatch(db);
    for (const { id, ...d } of list) b.set(fb.doc(col, id), mine(d));
    b.commit().catch(problem);
  }

  function wire(e, id) {
    e.addEventListener('pointerdown', ev => {
      if (tying || ev.button) return;
      const c = items.get(id);
      e.setPointerCapture(ev.pointerId);
      drag = { id, x: c.x, y: c.y, sx: ev.clientX, sy: ev.clientY, ox: c.x, oy: c.y, moved: false };
    });
    e.addEventListener('pointermove', ev => {
      if (drag?.id !== id) return;
      const dx = ev.clientX - drag.sx, dy = ev.clientY - drag.sy;
      if (!drag.moved && Math.hypot(dx, dy) < 4) return;
      drag.moved = true;
      drag.x = Math.round(Math.min(W - 190, Math.max(0, drag.ox + dx)));
      drag.y = Math.round(Math.min(H - 120, Math.max(0, drag.oy + dy)));
      place(id); strings();
    });
    const drop = cancel => {
      if (drag?.id !== id) return;
      const d = drag, c = items.get(id);
      drag = null;
      if (!d.moved) return;
      if (cancel) return draw();
      items.set(id, { ...c, x: d.x, y: d.y }); draw();
      fb.updateDoc(fb.doc(col, id), { x: d.x, y: d.y }).catch(problem);
    };
    e.addEventListener('pointerup', () => drop(false));
    e.addEventListener('pointercancel', () => drop(true));
    e.addEventListener('click', () => {
      if (!tying) return;
      if (!tie) { tie = id; e.classList.add('picked'); return; }
      if (tie !== id) {
        const a = tie, dup = [...items.values()].some(s => s.kind === 'string' && ((s.a === a && s.b === id) || (s.a === id && s.b === a)));
        if (!dup) fb.addDoc(col, mine({ kind: 'string', a, b: id })).catch(problem);
      }
      setTying(false);
    });
    e.addEventListener('dblclick', () => { if (!tying) edit(items.get(id)); });
    e.addEventListener('keydown', ev => { if (ev.key === 'Enter' && ev.target === e) tying ? e.click() : edit(items.get(id)); });
  }

  function edit(c) {
    form(c ? 'Edit Card' : 'New Card', [['title', 'Title'], ['text', 'Text', 'long', 5], ['color', 'Color', 'pick', COLORS]], c || {}, async v => {
      if (v.text.length > 4000) { toast('That card is too long. Keep it under 4,000 characters.'); return false; }
      if (c) return void await fb.updateDoc(fb.doc(col, c.id), v);
      const n = items.size % 6;
      const x = Math.min(W - 190, Math.round(wrap.scrollLeft + 60 + n * 28)), y = Math.min(H - 120, Math.round(wrap.scrollTop + 50 + n * 28));
      await fb.addDoc(col, mine({ kind: 'card', ...v, x, y }));
    }, c && deleter('Take Down', async () => {
      const gone = [items.get(c.id) || c, ...[...items.values()].filter(s => s.kind === 'string' && (s.a === c.id || s.b === c.id))];
      const b = fb.writeBatch(db);
      for (const g of gone) b.delete(fb.doc(col, g.id));
      await b.commit(); $('#dlg').close();
      toast('Card taken down.', 'Undo', () => restore(gone));
    }));
  }
  return stop;
}
