import { $, el, button, form, deleter, toast, problem } from './ui.js?v=20261226193032';
import { shrink, picture, addPicture } from './pictures.js?v=20261226193032';
import { lookOf, colorOf, masthead, photo, chip, mark, unlinked, paragraphs, viewAs } from './paper.js?v=20261226193032';
import { sound } from './sound.js?v=20261226193032';
import { FIRST, GONE } from './boards.js?v=20261226193032';
import { makeStrings } from './string.js?v=20261226193032';
import { swaying } from './sway.js?v=20261226193032';
import { nameList } from './articles.js?v=20261226193032';

const COLORS = [['paper', 'Paper'], ['yellow', 'Yellow'], ['red', 'Red'], ['blue', 'Blue'], ['photo', 'Dark']];
const STRINGS = [['red', '#c4281f'], ['white', '#eee7d6'], ['yellow', '#e2b92f'], ['blue', '#2f78b5'], ['green', '#3d8f4e'], ['black', '#17191a'], ['purple', '#8a4fa3']];
const NS = 'http://www.w3.org/2000/svg', W = 2600, H = 1700, LINKS = 12;
const hexOf = s => (STRINGS.find(c => c[0] === s.c) || STRINGS[0])[1];
/* How a card hangs. It depends on where it was pinned, so it hangs a little differently each time, and the same for everyone. */
const tilt = c => { let h = 0; for (const k of `${c.id}/${c.x}/${c.y}`) h = h * 31 + k.charCodeAt(0) | 0; return (Math.abs(h) % 50 - 25) / 10; };
let ink = 'red';

export function board(box, me) {
  const { fb, db, desk } = me, col = fb.collection(db, 'board');
  const items = new Map(), els = new Map();
  let drag = null, pull = null, pop = null, menu = null, chosen = new Set();
  const boards = me.boards;
  let sought = null; // the card to bring into view, once it's there

  // Strings are drawn over the cards, but the part you click sits under them, so a string never blocks a card.
  const under = document.createElementNS(NS, 'svg'), over = document.createElementNS(NS, 'svg');
  over.setAttribute('class', 'over');
  const cards = el('div', { class: 'pile' }), cork = el('div', { class: 'cork' }, under, cards, over), wrap = el('div', { class: 'corkwrap' }, cork), bar = el('div', { class: 'row bar' }), tabs = el('div', { class: 'row boards', role: 'tablist', 'aria-label': 'Boards' });
  const file = el('input', { type: 'file', accept: 'image/*', hidden: true, onchange: addPhoto });
  for (const s of [under, over]) { s.setAttribute('width', W); s.setAttribute('height', H); }
  cork.style.width = W + 'px'; cork.style.height = H + 'px';
  const stamp = el('div', { class: 'stamp', 'aria-hidden': 'true' }, 'Case Closed');
  box.className = 'boardtab';
  box.append(tabs, bar, file, wrap, stamp);

  /* ---- boards ---- */
  const shut = () => boards.closed(boards.open);
  const here = c => c.kind === 'card' && boards.of(c) === boards.open;
  function openBoard(id) {
    if (id === boards.open) return;
    boards.open = id; chosen.clear(); closeAll(); sound('folder');
    drawTabs(); drawBar(); draw(); wrap.scrollTo(0, 0);
  }
  function drawTabs() {
    const now = boards.open, filed = boards.filed();
    tabs.replaceChildren(...[...boards.list(), ...(shut() ? [now] : [])].map(id => el('button', { type: 'button', role: 'tab', 'aria-selected': String(id === now), onclick: () => openBoard(id), ondblclick: () => nameBoard(id) }, boards.name(id))),
      button('New Board', () => nameBoard(null), 'plus'), el('span', { class: 'gap' }),
      ...[filed.length > 0 && button(`Closed Cases (${filed.length})`, ev => { const b = ev.currentTarget.getBoundingClientRect(); openMenu(b.left, b.bottom + 4, filed.map(id => [boards.name(id), () => openBoard(id)])); }, 'line filed'),
      button('Rename Board', () => nameBoard(boards.open)), !shut() && button('Close Case', closeCase), desk.staff && deleter('Delete Board', () => deleteBoard(boards.open))].filter(Boolean));
    box.classList.toggle('shut', shut());
  }
  /* Closing a board stamps it and files it away. Nothing on it changes, and anyone can open it again. */
  async function closeCase() {
    const id = boards.open, b = boards.get(id);
    if (boards.list().length < 2) return toast('This is the only open board. Start another first, so there’s somewhere to pin things.', 'New Board', () => nameBoard(null));
    chosen.clear(); closeAll();
    try { await fb.setDoc(boards.ref(id), { name: boards.name(id), at: b?.at || 0, by: b?.by || me.uid, done: Date.now(), doneBy: me.name || '' }); } catch (e) { return problem(e); }
    toast('Case closed. It’s kept under Closed Cases.', 'Undo', () => reopen(id));
  }
  async function reopen(id) {
    const { id: _, done, doneBy, ...b } = boards.get(id);
    try { await fb.setDoc(boards.ref(id), b); sound('folder'); openBoard(id); boards.open = id; } catch (e) { problem(e); }
  }
  /* The stamp comes down when the board in view is closed, whoever closed it. */
  let seen = null, wasShut = false;
  function stampIt() {
    const now = shut();
    if (now && !wasShut && seen === boards.open) { chosen.clear(); closeAll(); sound('stamp'); stamp.classList.remove('slam'); void stamp.offsetWidth; stamp.classList.add('slam'); }
    else if (seen !== boards.open || !now) stamp.classList.remove('slam');
    wasShut = now; seen = boards.open;
  }
  function nameBoard(id) {
    const b = id && boards.get(id), ref = boards.ref(id);
    form(id ? 'Rename Board' : 'New Board', [['name', 'Name', 'text', 60]], { name: id ? boards.name(id) : '' }, async v => {
      if (!v.name) { toast('Give the board a name.'); return false; }
      await fb.setDoc(ref, id && b ? { ...plain(b), name: v.name } : { name: v.name, at: id ? 0 : Date.now(), by: me.uid });
      if (!id) openBoard(ref.id);
    });
  }
  /* Only for GMs. Everything on the board goes with it, and Undo brings it all back. */
  async function deleteBoard(id) {
    if (!boards.closed(id) && boards.list().length < 2) return toast('This is the only open board. Start another first, so there’s somewhere to pin things.', 'New Board', () => nameBoard(null));
    const b = boards.get(id), ref = boards.ref(id), name = boards.name(id), was = boards.open;
    const gone = [...items.values()].filter(c => c.kind === 'card' && boards.of(c) === id), ids = new Set(gone.map(c => c.id)), all = [...gone, ...[...items.values()].filter(s => s.kind === 'string' && (ids.has(s.a) || ids.has(s.b)))];
    const w = fb.writeBatch(db);
    for (const g of all) w.delete(fb.doc(col, g.id));
    // The first board exists without a record of its own, so it needs one to say that it's gone.
    if (id === FIRST) w.set(ref, { name, at: 0, by: b?.by || me.uid, done: GONE }); else w.delete(ref);
    closeAll(); chosen.clear();
    await w.commit();
    if (was === id) openBoard(boards.list()[0]);
    // The photos stay stored, so Undo can bring everything back.
    toast('“' + name + '” deleted' + (gone.length ? ' with everything on it.' : '.'), 'Undo', async () => {
      try { await fb.setDoc(ref, { ...(b ? plain(b) : { name, at: 0 }), by: me.uid }); await restore(all); openBoard(id); } catch (e) { problem(e); }
    });
  }
  const plain = ({ id, ...b }) => b;

  const swatches = (now, pick) => el('span', { class: 'swatches', role: 'group', 'aria-label': 'String color' }, ...STRINGS.map(([k, hex]) => { const n = k[0].toUpperCase() + k.slice(1); return el('button', { type: 'button', style: '--s:' + hex, title: n, 'aria-label': n + ' string', 'aria-pressed': String(k === now), onclick: () => pick(k) }); }));
  function drawBar() {
    if (shut()) {
      const b = boards.get(boards.open);
      return bar.replaceChildren(button('Reopen Case', () => reopen(b.id)), el('span', { class: 'dim' }, 'Closed ' + new Date(b.done).toLocaleDateString(undefined, { month: 'long', day: 'numeric', year: 'numeric' }) + (b.doneBy ? ' by ' + b.doneBy : '') + '.'), el('span', { class: 'hint' }, 'Double-click a card to read it.'), ...viewAs(me, () => { drawTabs(); drawBar(); draw(); }));
    }
    bar.replaceChildren(button('Add Card', () => edit(null), 'main'), button('Add Photo', () => file.click()), el('span', { class: 'dim' }, 'String color'), swatches(ink, k => { ink = k; drawBar(); }),
      el('span', { class: 'hint' }, 'Drag a pin to another card to tie them. Right-click for more.'), ...viewAs(me, () => { drawTabs(); drawBar(); draw(); }));
  }

  let first = true;
  const landed = new Set();
  const sway = swaying(id => els.get(id), id => items.has(id) ? tilt(at(items.get(id))) : 0);
  const stop = [fb.onSnapshot(col, s => {
    for (const c of s.docChanges()) {
      if (c.type === 'removed') { items.delete(c.doc.id); if (drag?.id === c.doc.id) drag = null; if (pull && (pull.a === c.doc.id || pull.b === c.doc.id)) { pull = null; ropes.let(false); } chosen.delete(c.doc.id); if (pop?.id === c.doc.id) closePop(); }
      else {
        const had = items.get(c.doc.id), now = { id: c.doc.id, ...c.doc.data() };
        items.set(now.id, now);
        if (!first && now.kind === 'card') {
          if (!had) landed.add(now.id);
          else if ((had.x !== now.x || had.y !== now.y) && els.has(now.id)) sway.push(now.id, Math.max(-60, Math.min(60, had.x - now.x)) * 1.2);
        }
      }
    }
    first = false;
    draw();
    // Only what lands on the board in view. Your own already made its sound.
    if ([...landed].some(id => els.has(id) && items.get(id).by !== me.uid)) sound('tack');
    landed.clear();
  }, problem), desk.listen(() => draw()), me.world.listen(() => draw()), boards.listen(() => { drawTabs(); drawBar(); draw(); stampIt(); })];
  me.world.refresh();

  const at = c => drag?.to.get(c.id) || c;
  /* bottom to top */
  const byDepth = (a, b) => (a.z || 0) - (b.z || 0) || (a.id < b.id ? -1 : 1);
  const onBoard = () => [...items.values()].filter(here).sort(byDepth);
  /* everything pinned together with this card, itself included */
  const mates = c => c.g ? onBoard().filter(q => q.g === c.g) : [c];
  const withMates = ids => [...new Set([...ids].flatMap(id => items.has(id) ? mates(items.get(id)) : []).map(c => c.id))];
  function draw() {
    for (const [id, e] of els) if (!items.has(id) || !here(items.get(id))) { e.remove(); els.delete(id); }
    let depth = 0;
    for (const c of onBoard()) {
      let e = els.get(c.id);
      if (!e) { e = el('div', { tabindex: 0 }); wire(e, c.id); els.set(c.id, e); cards.append(e); sway.set(c.id); if (landed.has(c.id)) { e.classList.add('land'); sway.push(c.id, 50); e.addEventListener('animationend', () => e.classList.remove('land'), { once: true }); } }
      e.style.zIndex = ++depth;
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
          e.querySelector('img').addEventListener('load', () => { size(c.id); strings(); });
        } else {
          e.className = 'card ' + (COLORS.some(x => x[0] === c.color) ? c.color : 'paper');
          e.replaceChildren(pin, el('b', {}, c.title || ''), el('p', {}, c.text || ''), ...links, who);
        }
      }
      e.classList.toggle('picked', pull?.b === c.id); e.classList.toggle('chosen', chosen.has(c.id));
      place(c.id);
    }
    for (const id of els.keys()) size(id);
    strings();
    if (sought && els.has(sought)) { const e = els.get(sought); sought = null; requestAnimationFrame(() => { e.scrollIntoView({ block: 'center', inline: 'center' }); e.classList.remove('sought'); void e.offsetWidth; e.classList.add('sought'); setTimeout(() => e.classList.remove('sought'), 2600); }); }
  }
  const linksOf = c => Array.isArray(c.links) ? c.links.filter(l => typeof l === 'string').slice(0, LINKS) : [];
  function place(id) {
    const p = at(items.get(id)), e = els.get(id);
    e.style.left = p.x + 'px'; e.style.top = p.y + 'px';
  }
  /* The middle of a pin, which stays put however the card swings. Sizes are kept, because asking the page for them on every frame is slow. */
  const size = id => { const e = els.get(id); if (e) e.size = [e.offsetWidth, e.offsetHeight]; };
  const pinAt = id => {
    const c = items.get(id), e = els.get(id);
    if (!c || !e) return [0, 0];
    const p = at(c), [w] = e.size || [200, 100];
    return [p.x + w / 2, p.y + 11];
  };
  const ropes = makeStrings({ under, over, pinAt });
  const strings = () => ropes.set([...items.values()].filter(s => s.kind === 'string' && els.has(s.a) && els.has(s.b)).map(s => ({ id: s.id, a: s.a, b: s.b, hex: hexOf(s) })));

  function closePop() { pop?.remove(); pop = null; }
  function closeMenu() { menu?.remove(); menu = null; }
  const closeAll = () => { closePop(); closeMenu(); };
  function stringMenu(ev) {
    const id = ev.target.dataset?.id, s = id && items.get(id);
    closeAll();
    if (!s || shut()) return;
    const b = cork.getBoundingClientRect();
    pop = el('div', { class: 'pop' }, swatches(s.c || 'red', c => { closePop(); fb.updateDoc(fb.doc(col, id), { c }).catch(problem); }),
      button('Cut', () => { closePop(); sound('snip', { pan: panAt(ev.clientX) }); fb.deleteDoc(fb.doc(col, id)).then(() => toast('String cut.', 'Undo', () => restore([items.get(id) || s]))).catch(problem); }));
    pop.id = id;
    cork.append(pop);
    pop.style.left = Math.max(wrap.scrollLeft + 6, Math.min(wrap.scrollLeft + wrap.clientWidth - pop.offsetWidth - 6, ev.clientX - b.left - pop.offsetWidth / 2)) + 'px';
    pop.style.top = Math.min(H - 60, ev.clientY - b.top + 14) + 'px';
  }
  under.addEventListener('click', stringMenu);
  const away = ev => { if (pop && !pop.contains(ev.target)) closePop(); if (menu && !menu.contains(ev.target)) closeMenu(); };
  const keys = ev => { if (ev.key === 'Escape' && !$('#dlg').open && (menu || pop || chosen.size)) { if (menu || pop) closeAll(); else { chosen.clear(); draw(); } } };
  addEventListener('pointerdown', away); addEventListener('keydown', keys);
  // Clicking a card near the edge scrolls it into view, just after its menu has opened. That isn't a reason to close it.
  let opened = 0;
  wrap.addEventListener('scroll', () => { if (performance.now() - opened > 350) closeMenu(); });
  cork.addEventListener('pointerdown', ev => { if (chosen.size && !ev.button && !ev.target.closest('.card, .pop') && !ev.shiftKey) { chosen.clear(); draw(); } });

  /* ---- the right-click menu ---- */
  function openMenu(x, y, list) {
    closeAll();
    const from = document.activeElement;
    menu = el('div', { class: 'menu', role: 'menu' }, ...list.filter(Boolean).map(q => q === '-' ? el('hr', {}) : typeof q === 'string' ? el('small', {}, q) : el('button', { type: 'button', role: 'menuitem', class: q[2] || '', onclick: () => { closeMenu(); from?.focus?.({ preventScroll: true }); q[1](); } }, q[0])));
    menu.addEventListener('keydown', ev => {
      const L = [...menu.querySelectorAll('button')], i = L.indexOf(document.activeElement), k = { ArrowDown: i + 1, ArrowUp: i - 1, Home: 0, End: -1 }[ev.key];
      if (k != null) { ev.preventDefault(); L.at(k % L.length).focus(); }
      if (ev.key === 'Tab') closeMenu();
    });
    menu.oncontextmenu = ev => ev.preventDefault();
    box.append(menu); opened = performance.now();
    menu.style.left = Math.max(6, Math.min(innerWidth - menu.offsetWidth - 6, x)) + 'px';
    menu.style.top = Math.max(6, Math.min(innerHeight - menu.offsetHeight - 6, y)) + 'px';
    menu.querySelector('button').focus({ preventScroll: true });
  }
  cork.addEventListener('contextmenu', ev => {
    if (ev.target.closest('.pop')) return;
    ev.preventDefault();
    if (pull || drag?.moved) return;
    if (ev.target.classList.contains('grab')) return stringMenu(ev);
    const e = ev.target.closest('.card'), id = e && [...els].find(q => q[1] === e)?.[0], b = cork.getBoundingClientRect();
    if (id) { const q = e.getBoundingClientRect(); if (shut()) return openMenu(ev.clientX || q.left + 30, ev.clientY || q.top + 30, [['Read', () => edit(items.get(id))]]); return cardMenu(id, ev.clientX || q.left + 30, ev.clientY || q.top + 30); }
    if (shut()) return openMenu(ev.clientX, ev.clientY, [['Reopen Case', () => reopen(boards.open)]]);
    const p = { x: Math.round(Math.max(0, Math.min(W - 230, ev.clientX - b.left - 100))), y: Math.round(Math.max(0, Math.min(H - 120, ev.clientY - b.top - 11))) };
    openMenu(ev.clientX, ev.clientY, [['Add Card Here', () => edit(null, p)], ['Add Photo Here', () => { photoAt = p; file.click(); }]]);
  });
  function cardMenu(id, x, y) {
    drag = null;
    if (!chosen.has(id) && chosen.size) { chosen.clear(); draw(); }
    const c = items.get(id), a = c.art && desk.find(c.art), picked = chosen.size > 1 ? [...chosen] : [id], all = withMates(picked), many = picked.length > 1;
    const together = many && new Set(picked.map(q => items.get(q).g || q)).size > 1, below = !many && beneath(c), others = boards.list().filter(b => b !== boards.open);
    openMenu(x, y, [
      !many && [c.pic ? 'Edit Photo' : c.art ? 'Edit Clipping' : 'Edit Card', () => edit(items.get(id) || c)],
      a && !many && ['Open Article', () => { desk.article = a.id; desk.source = null; me.go('newsstand'); }],
      ['Bring to Front', () => stack(all, true)], ['Send to Back', () => stack(all, false)], '-',
      together && ['Pin These Together', () => join(picked)],
      below && ['Pin to ' + (below.pic ? 'Photo' : below.art ? 'Clipping' : 'Card') + ' Underneath', () => join([id, below.id])],
      !many && c.g && mates(c).length > 1 && ['Unpin from the Others', () => part([id])],
      many && picked.some(q => items.get(q).g) && ['Unpin These', () => part(picked)],
      !many && mates(c).length < 2 && !below && 'To pin things together, overlap them, or Shift-click each one first.',
      others.length > 0 && '-', others.length > 0 && 'Move to', ...others.map(b => [boards.name(b), () => move(all, b)]),
      '-', [many ? 'Take These Down' : 'Take Down', () => takeDown(picked).catch(problem), 'danger'],
    ]);
  }
  const change = (ids, f) => { const b = fb.writeBatch(db); for (const id of ids) b.update(fb.doc(col, id), f(items.get(id))); return b.commit().catch(problem); };
  /* Things pinned together keep their order among themselves. */
  function stack(ids, front) {
    const L = onBoard(), set = new Set(ids), rest = L.filter(c => !set.has(c.id)), mine_ = L.filter(c => set.has(c.id)).map(c => c.id);
    if (!rest.length) return;
    const z = front ? (rest.at(-1).z || 0) + 1 : (rest[0].z || 0) - mine_.length;
    sound('sheet');
    change(mine_, c => ({ z: z + mine_.indexOf(c.id) }));
  }
  /* the topmost thing this one lies on that it isn't already pinned to */
  function beneath(c) {
    const area = q => { const [w, h] = els.get(q.id)?.size || [0, 0]; return [q.x + 6, q.y + 6, q.x + w - 6, q.y + h - 6]; }, a = area(c);
    const L = onBoard().filter(q => q.id !== c.id && (!c.g || q.g !== c.g)).filter(q => { const b = area(q); return a[0] < b[2] && b[0] < a[2] && a[1] < b[3] && b[1] < a[3]; });
    return L.filter(q => byDepth(q, c) < 0).at(-1) || L[0];
  }
  function join(ids) {
    const all = withMates(ids), g = all.map(id => items.get(id).g).find(Boolean) || fb.doc(col).id;
    sound('tack', { pan: panOf(ids[0]) });
    chosen.clear();
    change(all, () => ({ g })).then(() => toast('Pinned together. They move as one now.'));
  }
  function part(ids) {
    const set = new Set(ids), lone = new Set(ids);
    // Whatever is left alone in its bundle isn't pinned to anything any more.
    for (const id of ids) { const left = mates(items.get(id)).filter(q => !set.has(q.id)); if (left.length === 1) lone.add(left[0].id); }
    sound('unpin', { pan: panOf(ids[0]) });
    change([...lone], () => ({ g: '' }));
  }
  function move(ids, to) {
    const from = boards.open;
    sound('unpin');
    chosen.clear();
    change(ids, () => ({ board: to })).then(() => toast('Moved to “' + boards.name(to) + '”.', 'Undo', () => change(ids.filter(id => items.has(id)), () => ({ board: from }))));
  }
  async function takeDown(ids) {
    const set = new Set(ids), gone = [];
    for (const id of ids) {
      const c = items.get(id), lost = c?.pic && await picture(me, c.pic).catch(() => ''); // a copy for Undo
      if (c) gone.push(lost ? { ...c, lost } : c);
    }
    if (!gone.length) return;
    const all = [...gone, ...[...items.values()].filter(s => s.kind === 'string' && (set.has(s.a) || set.has(s.b)))], b = fb.writeBatch(db);
    for (const g of all) b.delete(fb.doc(col, g.id));
    const pan = panOf(ids[0]), done = b.commit(); sound('unpin', { pan });
    await done;
    // Players may only delete pictures they added, so someone else's simply stays stored.
    for (const g of gone) if (g.lost) fb.deleteDoc(fb.doc(db, 'pictures', g.pic)).catch(() => {});
    const c = gone[0];
    toast(gone.length > 1 ? gone.length + ' things taken down.' : c.pic ? 'Photo taken down.' : c.art ? 'Clipping taken down.' : 'Card taken down.', 'Undo', () => restore(all));
  }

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
    ropes.pull(pull.a, pull.b, [pull.x, pull.y], hexOf({ c: ink }));
  }
  const tied = (a, b) => [...items.values()].find(q => q.kind === 'string' && ((q.a === a && q.b === b) || (q.a === b && q.b === a)));
  function tie(a, b) {
    const s = tied(a, b);
    if (!s || (s.c || 'red') !== ink) sound('snug', { pan: panOf(b) });
    if (!s) fb.addDoc(col, mine({ kind: 'string', a, b, c: ink })).catch(problem);
    else if ((s.c || 'red') !== ink) fb.updateDoc(fb.doc(col, s.id), { c: ink }).catch(problem);
  }

  function wire(e, id) {
    let press = 0;
    e.addEventListener('pointerdown', ev => {
      if (ev.button || ev.ctrlKey && !ev.shiftKey && /Mac/.test(navigator.platform) || ev.target.closest('button') || shut()) return;
      const c = items.get(id);
      if ((ev.shiftKey || ev.ctrlKey || ev.metaKey) && !ev.target.closest('.pin')) { chosen.has(id) ? chosen.delete(id) : chosen.add(id); return draw(); }
      e.setPointerCapture(ev.pointerId);
      if (ev.target.closest('.pin')) { pull = { a: id }; unwind(ev); return reach(ev); }
      if (!chosen.has(id) && chosen.size) { chosen.clear(); draw(); }
      const ids = withMates(chosen.size ? chosen : [id]), from = new Map(ids.map(q => [q, { x: items.get(q).x, y: items.get(q).y }]));
      drag = { id, from, to: new Map(from), sx: ev.clientX, sy: ev.clientY, lx: ev.clientX, moved: false };
      for (const q of ids) els.get(q)?.classList.add('lift');
      // Holding a finger still does what a right-click does.
      if (ev.pointerType !== 'mouse') press = setTimeout(() => { if (drag?.id === id && !drag.moved) cardMenu(id, ev.clientX, ev.clientY); }, 550);
    });
    e.addEventListener('pointermove', ev => {
      if (pull?.a === id) { unwind(ev); return reach(ev); }
      if (drag?.id !== id) return;
      let dx = ev.clientX - drag.sx, dy = ev.clientY - drag.sy;
      if (!drag.moved && Math.hypot(dx, dy) < 4) return;
      if (!drag.moved) sound('sheet', { gain: .35, pan: panOf(id) });
      drag.moved = true; clearTimeout(press);
      for (const q of drag.from.keys()) sway.push(q, (drag.lx - ev.clientX) * 2.6);
      drag.lx = ev.clientX;
      // The whole bundle stops when its first piece reaches the edge.
      for (const p of drag.from.values()) { dx = Math.min(W - 230 - p.x, Math.max(-p.x, dx)); dy = Math.min(H - 120 - p.y, Math.max(-p.y, dy)); }
      for (const [q, p] of drag.from) if (els.has(q)) { drag.to.set(q, { x: Math.round(p.x + dx), y: Math.round(p.y + dy) }); place(q); }
      strings();
    });
    const drop = cancel => {
      clearTimeout(press);
      for (const q of els.values()) q.classList.remove('lift');
      if (pull?.a === id) { const { a, b } = pull, ok = b && !cancel && items.has(b); pull = null; for (const q of els.values()) q.classList.remove('picked'); ropes.let(ok && !tied(a, b)); if (ok) tie(a, b); return; }
      if (drag?.id !== id) return;
      const d = drag;
      drag = null;
      if (!d.moved) return;
      if (cancel) return draw();
      for (const q of d.to.keys()) sway.push(q, 0);
      const b = fb.writeBatch(db);
      for (const [q, p] of d.to) if (items.has(q)) { items.set(q, { ...items.get(q), ...p }); b.update(fb.doc(col, q), p); }
      draw();
      sound('tack', { gain: .5, pan: panOf(id) });
      b.commit().catch(problem);
    };
    e.addEventListener('pointerup', () => drop(false));
    e.addEventListener('pointercancel', () => drop(true));
    e.addEventListener('pointerenter', () => { const m = mates(items.get(id) || {}); if (m.length > 1) for (const q of m) els.get(q.id)?.classList.add('bundled'); });
    e.addEventListener('pointerleave', () => { for (const q of els.values()) q.classList.remove('bundled'); });
    e.addEventListener('dblclick', ev => { if (!ev.target.closest('button, .pin')) edit(items.get(id)); });
    e.addEventListener('keydown', ev => { if (ev.key === 'Enter' && ev.target === e) edit(items.get(id)); });
  }

  /* New things go on top of the open board. */
  const fresh = () => ({ ...boards.on(boards.open), z: (onBoard().at(-1)?.z || 0) + 1 });
  let photoAt = null;
  function spot() {
    const n = items.size % 6;
    return { x: Math.min(W - 230, Math.round(wrap.scrollLeft + 60 + n * 28)), y: Math.min(H - 120, Math.round(wrap.scrollTop + 50 + n * 28)) };
  }
  async function addPhoto() {
    const f = file.files[0], p = photoAt || spot();
    photoAt = null;
    file.value = '';
    if (!f) return;
    try {
      const data = await shrink(f), b = fb.writeBatch(db), ref = fb.doc(col);
      b.set(ref, mine({ kind: 'card', title: '', text: '', color: 'paper', pic: addPicture(me, b, data), ...p, ...fresh() }));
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
      if (!L.includes(p.link)) L.push(p.link);
      i.value = ''; show();
    };
    i.onkeydown = ev => { if (ev.key === 'Enter') { ev.preventDefault(); add(true); } };
    show();
    return { node: el('div', {}, chips, el('div', { class: 'row nowrap' }, i, button('Add', () => add(true))), nameList(me)), get: () => { add(false); return L; } };
  }

  /* a card on a closed board, in full */
  function read(c) {
    const a = c.art && desk.find(c.art), dlg = $('#dlg');
    dlg.replaceChildren(el('h2', {}, c.title || (a ? a.headline || 'Untitled' : c.pic ? 'Photo' : 'Card')), c.pic ? photo(me, c.pic, c.title || 'Photo') : '', el('p', { class: 'whole' }, c.text || ''), ...linksOf(c).map(id => chip(me, id)).filter(Boolean), el('p', { class: 'dim' }, c.who || ''),
      el('div', { class: 'row' }, button('Close', () => dlg.close(), 'main'), ...(a ? [button('Open Article', () => { desk.article = a.id; desk.source = null; dlg.close(); me.go('newsstand'); })] : [])));
    dlg.showModal();
  }
  function edit(c, p) {
    if (shut()) return c && read(c);
    if (!c && !me.world.list().length) me.world.refresh();
    const a = c?.art && desk.find(c.art), links = ['links', 'Links to the Map', () => linkField(c ? linksOf(c) : [])];
    const fields = c?.art ? [['text', 'Your Note', 'long', 3], links] : c?.pic ? [['title', 'Caption'], ['text', 'Text', 'long', 3], links] : [['title', 'Title'], ['text', 'Text', 'long', 5], ['color', 'Color', 'pick', COLORS], links];
    form(!c ? 'New Card' : c.art ? 'Clipping' : c.pic ? 'Photo' : 'Edit Card', fields, c || {}, async v => {
      if (v.text.length > 4000) { toast('That card is too long. Keep it under 4,000 characters.'); return false; }
      if (c) return void await fb.updateDoc(fb.doc(col, c.id), v);
      const done = fb.addDoc(col, mine({ kind: 'card', ...v, ...(p || spot()), ...fresh() })); sound('tack');
      await done;
    }, c && el('span', { class: 'row' }, a && button('Open Article', () => { desk.article = a.id; desk.source = null; $('#dlg').close(); me.go('newsstand'); }), button('Take Down', async () => { try { $('#dlg').close(); await takeDown([c.id]); } catch (e) { problem(e); } }, 'line danger')));
  }
  /* the search window asks for { board, card } */
  me.aim = () => { const g = me.take('corkboard'); if (!g) return; sought = g.card; openBoard(g.board); draw(); };
  const g = me.take('corkboard');
  if (g) { boards.open = g.board; sought = g.card; }
  drawTabs(); drawBar(); draw(); if (boards.ready) stampIt();
  return () => { stop.forEach(f => f()); ropes.stop(); sway.stop(); removeEventListener('pointerdown', away); removeEventListener('keydown', keys); };
}
