/* Brainstorming: loose notes that don't belong to anything yet. Any of them can become an entry, a plot or a scene later. */
import { el, button, form, toast, problem } from '../ui.js?v=20261226042116';
import { writing } from './editor.js?v=20261226042116';
import { tagsIn } from './markdown.js?v=20261226042116';
import { CATS } from './templates.js?v=20261226042116';
import { cleanTitle, nameOf } from './pages.js?v=20261226042116';
import { makeId } from './fights.js?v=20261226042116';

export const ideas = { id: 'ideas', name: 'Brainstorm', about: 'loose notes that don’t tie into anything yet', make(ctx, rail, box) {
  const { pages } = ctx;
  let cards = new Map(), order = '';
  rail.hidden = true;
  const fresh = el('textarea', { rows: 3, placeholder: 'What if…', 'aria-label': 'A new note', maxlength: 20000 }), wall = el('div', { class: 'wall' }), search = el('input', { type: 'search', placeholder: 'Search, or #tag', 'aria-label': 'Search your notes' }), none = el('p', { class: 'dim' });
  try { fresh.value = localStorage.getItem('campaign-draft:idea') || ''; } catch { /* nothing kept */ }
  const hold = () => { try { fresh.value ? localStorage.setItem('campaign-draft:idea', fresh.value) : localStorage.removeItem('campaign-draft:idea'); } catch { /* not kept */ } };
  fresh.oninput = hold;
  const keep = async () => { const t = fresh.value.trim(); if (!t) return fresh.focus(); fresh.value = ''; try { await pages.add({ kind: 'idea', title: '', body: t }); hold(); } catch (e) { fresh.value = t; problem(e); } fresh.focus(); };
  fresh.onkeydown = ev => { if (ev.key === 'Enter' && (ev.ctrlKey || ev.metaKey)) { ev.preventDefault(); keep(); } };
  search.oninput = () => { order = ''; draw(); };
  const mine = Object.assign(Object.create(ctx), { tag: t => el('button', { type: 'button', class: 'hash', onclick: () => { search.value = '#' + t; order = ''; draw(); } }, '#' + t) });
  box.replaceChildren(el('div', { class: 'brain' }, el('div', { class: 'jot' }, fresh, el('div', { class: 'row' }, button('Keep It', keep, 'main'), el('span', { class: 'dim wideonly' }, 'Or press Ctrl+Enter.'), el('span', { class: 'gap' }), search)), none, wall));

  function turn(id) {
    const p = pages.get(id), next = pages.all('session').sort((a, b) => (b.no || 0) - (a.no || 0) || b.at - a.at);
    form('Turn Into Something', [['name', 'Name', 'text', 120], ['what', 'What It Becomes', 'pick', [...Object.entries(CATS).map(([k, c]) => [k, c.one]), ...(ctx.has('clues') ? [['clue', 'Clue']] : []), ...(ctx.has('plots') ? [['plot', 'Plot']] : []), ...(ctx.has('sessions') ? next.slice(0, 12).map(s => ['s:' + s.id, 'Scene in ' + s.title]) : [])]]], { name: nameOf(p), what: 'lore' }, async v => {
      await cards.get(id)?.w.set(false);
      const title = cleanTitle(v.name), body = pages.get(id).body || '';
      if (v.what === 'clue') { await pages.save(id, { kind: 'clue', plot: '' }); return ctx.open({ sort: 'clue', id }); }
      if (!title) { toast('Give it a name.'); return false; }
      if (v.what.startsWith('s:')) {
        const sid = v.what.slice(2);
        await pages.change(sid, s => ({ scenes: [...(s.scenes || []), { id: makeId(), t: title, b: body }] }));
        await pages.remove(id); return ctx.open({ sort: 'session', id: sid });
      }
      if (ctx.resolve(title)) { toast('Something already has that name.'); return false; }
      if (v.what === 'plot') { await pages.save(id, { kind: 'plot', title, status: 'idea', next: '', due: '' }); return ctx.open({ sort: 'plot', id }); }
      const d = { kind: 'entry', cat: v.what, title, f: {} };
      if (v.what === 'person' || v.what === 'faction') { d.map = ctx.app()?.make(v.what, { n: v.name }); if (!d.map) { toast('The map hasn’t loaded yet. Try again in a moment.'); return false; } }
      await pages.save(id, d);
      if (d.map) await ctx.me.world.refresh();
      ctx.entries.build(); ctx.open({ sort: 'entry', id: d.map || id });
    });
  }
  function card(id) {
    const w = writing(mine, id, { name: 'Note', empty: 'Empty.' }), pin = button('Pin', () => pages.save(id, { pin: pages.get(id).pin ? 0 : 1 }).catch(problem)), node = el('article', { class: 'idea' }, w.node, el('div', { class: 'row' }, pin, button('Turn Into…', () => turn(id)), el('span', { class: 'gap' }), button('Delete', async () => { try { await w.set(false); await pages.remove(id); } catch (e) { problem(e); } })));
    return { w, node, refresh(names) { const on = !!pages.get(id)?.pin; pin.setAttribute('aria-pressed', String(on)); pin.textContent = on ? 'Pinned' : 'Pin'; w.refresh(names); } };
  }
  function draw(names) {
    const q = search.value.trim().toLowerCase(), all = pages.all('idea'), L = all.filter(p => !q || (q[0] === '#' ? tagsIn(p.body).some(t => t.startsWith(q.slice(1))) : (p.body || '').toLowerCase().includes(q))).sort((a, b) => (b.pin || 0) - (a.pin || 0) || b.at - a.at), now = L.map(p => p.id).join();
    for (const [id, c] of cards) if (!pages.get(id) || pages.get(id).kind !== 'idea') { c.w.stop(); cards.delete(id); }
    for (const p of L) if (!cards.has(p.id)) cards.set(p.id, card(p.id));
    if (now !== order) { order = now; wall.replaceChildren(...L.map(p => cards.get(p.id).node)); }
    for (const c of cards.values()) c.refresh(names);
    none.textContent = L.length ? '' : q ? 'Nothing matches.' : 'Write down anything. It doesn’t need a home yet.'; none.hidden = !!L.length;
  }
  return { show(id) { draw(); if (id && cards.has(id)) { if (!cards.get(id).node.isConnected) { search.value = ''; order = ''; draw(); } const n = cards.get(id).node; requestAnimationFrame(() => { n.scrollIntoView({ block: 'center' }); n.classList.add('lit'); setTimeout(() => n.classList.remove('lit'), 1600); }); } }, refresh: draw, stop() { for (const c of cards.values()) c.w.stop(); } };
} };
