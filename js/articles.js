import { $, el, button, form, deleter, toast, problem, pictureField } from './ui.js?v=20261226195417';
import { shrink, addPicture, dropPicture } from './pictures.js?v=20261226195417';
import { LOOKS, lookOf, colorOf, masthead, photo, linked, unlinked, toStored, toTyped, paragraphs, viewAs } from './paper.js?v=20261226195417';

import { sound } from './sound.js?v=20261226195417';

export function articles(box, me) {
  const { fb, db, desk } = me, col = fb.collection(db, 'articles');
  let notes = { id: null, text: '' }, stopNotes = null;
  const bar = el('div', { class: 'row bar' }), rack = el('div', { class: 'rack' }), page = el('div', { class: 'reader' });
  box.className = 'newstab';
  box.append(bar, rack, page);

  function watchNotes(id) {
    if (notes.id === id) return;
    stopNotes?.(); stopNotes = null; notes = { id, text: '' };
    if (id && me.staff) stopNotes = fb.onSnapshot(fb.doc(col, id, 'gm', 'notes'), s => { notes.text = s.data()?.text || ''; draw(); }, problem);
  }
  function draw() {
    const staff = desk.staff, list = desk.list();
    // An article opened from somewhere else brings its source with it.
    const wanted = desk.article && desk.find(desk.article);
    if (wanted && !list.some(s => s.id === desk.source && desk.from(s).includes(wanted))) desk.source = list.find(s => desk.from(s).includes(wanted))?.id;
    const s = list.find(q => q.id === desk.source) || list.find(q => desk.from(q).length) || list[0], here = s ? desk.from(s) : [], a = here.find(q => q.id === desk.article) || here[0];
    watchNotes(a && staff ? a.id : null);
    bar.hidden = !me.staff;
    bar.replaceChildren(...[staff && s && button('New Article', () => edit(null, s), 'main'), staff && s && button(s.plain ? 'Style This Source' : 'Edit This Source', () => editSource(s)), ...viewAs(me, draw)].filter(Boolean));
    rack.replaceChildren(...list.map(q => el('button', { type: 'button', class: lookOf(q), style: '--c:' + colorOf(q), 'aria-pressed': String(q === s), title: q.name, onclick: () => { if (q !== s) sound('page'); desk.source = q.id; desk.article = null; draw(); } }, masthead(q), !q.shown && el('small', {}, 'Hidden'))),
      ...(staff ? [button('Add News Source', () => editSource(null), 'add')] : []));
    if (!s) return page.replaceChildren(el('p', { class: 'note' }, !desk.ready ? 'Loading.' : staff ? 'No news sources yet. Add the first one, then write for it.' : 'Nothing on the newsstand yet.'));
    const pic = a?.pic && el('figure', {}, photo(me, a.pic, a.caption || ''), a.caption && el('figcaption', {}, a.caption));
    page.replaceChildren(...[
      a && staff && el('div', { class: 'row tools' }, button('Edit Article', () => edit(a, s)), button(a.released ? 'Pull from Players' : 'Release to Players', () => { if (!a.released) sound('stamp'); fb.updateDoc(fb.doc(col, a.id), { released: !a.released }).catch(problem); }), !a.released && el('span', { class: 'gm' }, 'Draft. Players can’t see it.')),
      el('article', { class: 'news ' + lookOf(s), style: '--c:' + colorOf(s) },
        el('div', { class: 'mast' }, masthead(s)),
        el('div', { class: 'ears' }, el('span', {}, s.motto || ''), el('span', {}, a?.date || ''), el('span', {}, s.price || '')),
        ...(a ? [el('h2', {}, a.headline || 'Untitled'), a.byline && el('p', { class: 'byline' }, a.byline),
          el('div', { class: pic ? 'lead' : '' }, pic, el('div', {}, ...paragraphs(a.body).map(p => el('p', {}, ...linked(me, p))), a.released && el('div', { class: 'row' }, button('Pin to Corkboard', () => pin(a)))))]
          : [el('p', { class: 'empty' }, 'Nothing printed yet.')]),
        here.length > 1 && el('div', { class: 'more' }, ...here.filter(q => q !== a).map(q => {
          const first = unlinked(paragraphs(q.body)[0] || '');
          return el('button', { type: 'button', onclick: () => { sound('page'); desk.source = s.id; desk.article = q.id; draw(); page.scrollTop = 0; } }, el('b', {}, q.headline || 'Untitled'), q.date && el('small', {}, q.date), el('span', {}, first.length > 150 ? first.slice(0, 150).replace(/\s\S*$/, '') + '…' : first), !q.released && el('small', { class: 'draft' }, 'Draft'));
        }))),
      staff && notes.text && el('div', { class: 'secret' }, el('b', { class: 'gm' }, 'GM Notes'), el('p', {}, notes.text)),
    ].filter(Boolean));
  }

  function pin(a) {
    const n = Math.floor(Math.random() * 1e6), to = me.boards.target;
    sound('tack');
    fb.addDoc(fb.collection(db, 'board'), { kind: 'card', title: '', text: '', color: 'paper', art: a.id, x: 120 + n % 700, y: 80 + n % 350, by: me.uid, who: me.name, z: Math.floor(Date.now() / 1000), ...me.boards.on(to) })
      .then(() => toast('Pinned to “' + me.boards.name(to) + '”.', 'Open Corkboard', () => { me.boards.open = to; me.go('corkboard'); })).catch(problem);
  }

  /* s: the source to change, or one that only exists as a name on older articles, or null for a new one */
  function editSource(s) {
    const real = s && !s.plain, ref = real ? fb.doc(db, 'sources', s.id) : fb.doc(fb.collection(db, 'sources')), show = el('div', { class: 'try' });
    const inputs = form(real ? 'Edit News Source' : 'Add News Source', [
      ['name', 'Name', 'text', 80], ['look', 'Look', 'pick', LOOKS], ['color', 'Color', 'color'], ['motto', 'Motto', 'text', 120], ['price', 'Price or Channel', 'text', 80],
      ['logo', 'Your Own Logo in Place of the Name (Optional)', pictureField(f => shrink(f, 700, 150000, true), 'Logo')], ['shown', 'Shown to Players', 'check'],
    ], { look: 'tabloid', color: '#2f6f5f', shown: true, ...s }, async v => {
      if (!v.name) { toast('Give the source a name.'); return false; }
      const b = fb.writeBatch(db);
      // Older articles find their paper by name, so tie them to it before the name can change.
      if (s) for (const a of desk.articles) if (a.source !== ref.id && desk.sourceOf(a).id === s.id) b.update(fb.doc(col, a.id), { source: ref.id });
      b.set(ref, { ...v, at: (real && s.at) || Date.now() });
      await b.commit();
      desk.source = ref.id; desk.article = null; draw();
    }, real && deleter('Delete', async () => {
      if (desk.articles.some(a => desk.sourceOf(a).id === s.id)) return toast('This source still has articles. Move or delete them first.');
      await fb.deleteDoc(ref); $('#dlg').close();
    }));
    const f = $('#dlg form'), draw_ = () => { const v = { name: inputs.name.value || 'Your paper here', look: inputs.look.value, color: inputs.color.value, logo: inputs.logo.get() }; show.className = 'try ' + lookOf(v); show.style.setProperty('--c', colorOf(v)); show.replaceChildren(masthead(v)); };
    f.querySelector('h2').after(show);
    f.addEventListener('input', draw_); draw_();
  }

  async function edit(a, s) {
    const ref = a ? fb.doc(col, a.id) : fb.doc(col);
    let secret = '';
    // Read the notes first, so saving can't blank ones that hadn't arrived yet.
    if (a) try { secret = (await fb.getDoc(fb.doc(ref, 'gm', 'notes'))).data()?.text || ''; } catch (e) { return problem(e); }
    if (!me.world.list().length) await me.world.refresh();
    const papers = desk.list(), old = a?.pic && { node: photo(me, a.pic) };
    const inputs = form(a ? 'Edit Article' : 'New Article', [
      ['source', 'News Source', 'pick', papers.map(p => [p.id, p.name])], ['date', 'In-City Date'], ['headline', 'Headline'], ['byline', 'Byline'],
      ['body', 'Story', 'long', 10], ['pic', 'Picture (Optional)', pictureField(f => shrink(f), 'Picture')], ['caption', 'Caption'], ['secret', 'GM Notes (Never Sent to Players)', 'long', 3], ['released', 'Released to Players', 'check'],
    ], { date: desk.articles[0]?.date, ...a, body: toTyped(me, a?.body), source: s.id, pic: old, secret }, async v => {
      const { secret: text, pic, source, ...rest } = v, p = papers.find(q => q.id === source), b = fb.writeBatch(db), story = toStored(me, rest.body), d = { ...rest, body: story.text, paper: p.name, changed: Date.now(), at: a?.at || a?.changed || Date.now() };
      if (!p.plain) d.source = p.id;
      if (pic) d.pic = pic === old ? a.pic : addPicture(me, b, pic);
      if (a?.pic && a.pic !== d.pic) dropPicture(me, b, a.pic);
      b.set(ref, d);
      b.set(fb.doc(ref, 'gm', 'notes'), { text });
      const done = b.commit(); if (d.released && !a?.released) sound('stamp');
      await done;
      desk.source = p.id; desk.article = ref.id; draw();
      if (story.lost.length) setTimeout(() => toast("Not on the map, so not linked: " + story.lost.join(', '))); // once the form has closed
    }, a && deleter('Delete', async () => {
      const b = fb.writeBatch(db);
      if (a.pic) dropPicture(me, b, a.pic);
      b.delete(fb.doc(ref, 'gm', 'notes')); b.delete(ref);
      await b.commit(); $('#dlg').close();
    }));
    inputs.body.parentNode.after(linkAdder(inputs.body));
  }
  /* Picks a name from the map and drops it into the story where the cursor is. */
  function linkAdder(body) {
    const names = new Map(me.world.list().map(p => [p.label.toLowerCase(), p]));
    const i = el('input', { list: 'names', placeholder: 'Type a place, person or faction', 'aria-label': 'Link a name to the map' });
    const add = () => {
      const p = names.get(i.value.trim().toLowerCase());
      if (!p) return toast('Pick a name from the list.');
      const at = body.selectionStart, end = body.selectionEnd, words = body.value.slice(at, end), t = '[[' + p.label + (words && words !== p.label ? '|' + words : p.label !== p.name ? '|' + p.name : '') + ']]';
      body.setRangeText(t, at, end, 'end'); body.focus(); i.value = '';
      if (p.hidden) toast('Players will see that name as plain text, because it’s hidden from them on the map.');
    };
    i.onkeydown = ev => { if (ev.key === 'Enter') { ev.preventDefault(); add(); } };
    return el('div', { class: 'field' }, el('span', {}, 'Link a Name to the Map'), el('div', { class: 'row nowrap' }, i, button('Insert', add)), nameList(me));
  }
  const stop = [desk.listen(draw), me.world.listen(draw)];
  /* the search window asks for { source } or { article } */
  const aim = () => { const g = me.take('newsstand'); if (g) { desk.article = g.article || null; if (g.source) desk.source = g.source; page.scrollTop = 0; } };
  me.aim = () => { aim(); draw(); };
  me.world.refresh();
  aim(); draw();
  return () => { stop.forEach(f => f()); stopNotes?.(); };
}
export const nameList = me => el('datalist', { id: 'names' }, ...me.world.list().map(p => el('option', { value: p.label }, { place: 'Place', person: 'Person', faction: 'Faction' }[p.sort] + (p.alias ? ', alter ego' : '') + (p.hidden ? ', hidden from players' : ''))));
