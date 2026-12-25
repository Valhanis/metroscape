import { $, el, button, form, deleter, problem } from './ui.js?v=20261225002648';

export function articles(box, me) {
  const { fb, db } = me, col = fb.collection(db, 'articles');
  let all = [], open = null, notes = '', stopNotes = null;
  const list = el('div', { class: 'list' }), page = el('div', { class: 'reader' });
  box.className = 'split';
  box.append(list, page);

  const q = me.staff ? col : fb.query(col, fb.where('released', '==', true));
  const stop = fb.onSnapshot(q, s => {
    all = s.docs.map(d => ({ id: d.id, ...d.data() })).sort((a, b) => (b.changed || 0) - (a.changed || 0));
    if (!all.some(a => a.id === open)) pick(all[0]?.id ?? null);
    draw();
  }, problem);

  function pick(id) {
    open = id; notes = '';
    stopNotes?.(); stopNotes = null;
    if (id && me.staff) stopNotes = fb.onSnapshot(fb.doc(db, 'articles', id, 'gm', 'notes'), s => { notes = s.data()?.text || ''; draw(); }, problem);
  }
  function draw() {
    list.replaceChildren(...[
      me.staff && button('New Article', () => edit(null), 'main'),
      ...all.map(a => el('button', { type: 'button', class: 'item', 'aria-pressed': String(a.id === open), onclick: () => { pick(a.id); draw(); } },
        el('b', {}, a.headline || 'Untitled'), el('small', {}, [a.paper, a.date].filter(Boolean).join(', ')),
        !a.released && el('small', { class: 'gm' }, 'Draft'))),
    ].filter(Boolean));
    const a = all.find(x => x.id === open);
    if (!a) return page.replaceChildren(el('p', { class: 'note' }, me.staff ? 'No articles yet. Write the first one.' : 'Nothing on the newsstand yet.'));
    page.replaceChildren(...[
      me.staff && el('div', { class: 'row' }, button('Edit', () => edit(a)),
        button(a.released ? 'Pull from Players' : 'Release to Players', () => fb.updateDoc(fb.doc(col, a.id), { released: !a.released }).catch(problem))),
      el('article', { class: 'news' },
        el('div', { class: 'mast' }, a.paper || 'Untitled Paper'), el('div', { class: 'dateline' }, a.date || ''),
        el('h2', {}, a.headline || 'Untitled'), a.byline && el('p', { class: 'byline' }, a.byline),
        ...String(a.body || '').split(/\n\s*\n/).map(p => el('p', {}, p))),
      me.staff && notes && el('div', { class: 'secret' }, el('b', { class: 'gm' }, 'GM Notes'), el('p', {}, notes)),
    ].filter(Boolean));
  }
  async function edit(a) {
    const ref = a ? fb.doc(col, a.id) : fb.doc(col);
    let secret = '';
    // Read the notes first, so saving can't blank ones that hadn't arrived yet.
    if (a) try { secret = (await fb.getDoc(fb.doc(ref, 'gm', 'notes'))).data()?.text || ''; } catch (e) { return problem(e); }
    form(a ? 'Edit Article' : 'New Article', [
      ['paper', 'Newspaper'], ['date', 'In-City Date'], ['headline', 'Headline'], ['byline', 'Byline'],
      ['body', 'Story', 'long', 10], ['secret', 'GM Notes (Never Sent to Players)', 'long', 3], ['released', 'Released to Players', 'check'],
    ], { ...a, secret }, async v => {
      const { secret: text, ...rest } = v, b = fb.writeBatch(db);
      b.set(ref, { ...rest, changed: Date.now() });
      b.set(fb.doc(ref, 'gm', 'notes'), { text });
      await b.commit();
      pick(ref.id); draw();
    }, a && deleter('Delete', async () => {
      const b = fb.writeBatch(db);
      b.delete(fb.doc(ref, 'gm', 'notes')); b.delete(ref);
      await b.commit(); $('#dlg').close();
    }));
  }
  return () => { stop(); stopNotes?.(); };
}
