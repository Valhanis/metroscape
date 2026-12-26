/* Portraits. The full picture is kept where only the admin can open it. A tiny one stays on the page itself for lists and
   relationship maps. */
import { el, button, problem } from '../ui.js?v=20261226195417';
import { shrink } from '../pictures.js?v=20261226195417';

const seen = new Map();
export function portrait(ctx, id) {
  if (!seen.has(id)) { const p = ctx.me.fb.getDoc(ctx.me.fb.doc(ctx.me.db, 'portraits', id)).then(s => s.data()?.data || ''); seen.set(id, p); p.catch(() => seen.delete(id)); }
  return seen.get(id);
}
export async function setPortrait(ctx, e, file) {
  const { me, pages, entries } = ctx, { fb, db } = me;
  const [big, small] = file ? await Promise.all([shrink(file, 700, 200000), shrink(file, 96, 12000)]) : [];
  const id = await entries.page(e), p = pages.get(id), b = fb.writeBatch(db), next = { pic: '', thumb: '', shape: '' };
  if (file) { const r = fb.doc(fb.collection(db, 'portraits')); b.set(r, { data: big }); seen.set(r.id, Promise.resolve(big)); next.pic = r.id; next.thumb = small; }
  if (p.pic) b.delete(fb.doc(db, 'portraits', p.pic));
  await b.commit();
  await pages.save(id, next);
}
/* The portrait players see of an alter ego. It's smaller, because it travels with their map. An old one isn't deleted when it's replaced, so Undo can bring it back. */
export async function addFace(ctx, file) {
  const { fb, db } = ctx.me, data = await shrink(file, 480, 60000), r = fb.doc(fb.collection(db, 'portraits'));
  await fb.setDoc(r, { data }); seen.set(r.id, Promise.resolve(data));
  return r.id;
}
/* now(): the id of the one there is. put(id or ''): saves a change. look(): call when it may have changed */
export function faceBox(ctx, now, put) {
  const file = el('input', { type: 'file', accept: 'image/*', hidden: true, 'aria-label': 'Portrait players see' }), box = el('button', { type: 'button', class: 'portrait', onclick: () => file.click() }), tools = el('div', { class: 'pictools' });
  let drawn = null;
  const look = () => {
    const id = now() || '';
    if (id === drawn) return;
    drawn = id; box.classList.toggle('none', !id); box.title = id ? 'Change the portrait players see' : 'Add a portrait for players';
    tools.replaceChildren(...(id ? [button('Remove', () => change(null))] : []));
    if (!id) return box.replaceChildren(el('span', {}, 'Add Picture'));
    const i = el('img', { alt: 'The portrait players see' }); box.replaceChildren(i);
    portrait(ctx, id).then(s => { if (s) i.src = s; }).catch(x => console.error(x));
  };
  const change = async f => { box.classList.add('busy'); try { await put(f ? await addFace(ctx, f) : ''); } catch (x) { problem(x); } box.classList.remove('busy'); look(); };
  file.onchange = () => { if (file.files[0]) change(file.files[0]); file.value = ''; };
  box.ondragover = ev => ev.preventDefault();
  box.ondrop = ev => { ev.preventDefault(); const f = [...ev.dataTransfer.files].find(f => f.type.startsWith('image/')); if (f) change(f); };
  look();
  return { node: el('div', { class: 'picbox' }, box, file, tools), look };
}
/* A place can use its own shape from the map instead. It's drawn fresh each time, so it always matches the building;
   shape remembers what it looked like, so the tiny copy is only saved again after a change. */
const looks = i => JSON.stringify([i.k, i.bf, i.p, i.h, i.c, i.c2]).split('').reduce((n, c) => (n * 31 + c.charCodeAt(0)) >>> 0, 7).toString(36);
const tiny = big => { const c = document.createElement('canvas'), k = Math.min(big.width, big.height); c.width = c.height = 96; c.getContext('2d').drawImage(big, (big.width - k) / 2, (big.height - k) / 2, k, k, 0, 0, 96, 96); let t = c.toDataURL('image/webp', .8); if (!t.startsWith('data:image/webp')) t = c.toDataURL('image/png'); return t; };
async function useShape(ctx, e, cv = ctx.app()?.snap(e.key)) {
  if (!cv) throw new Error('the map has no shape for this');
  const id = await ctx.entries.page(e), old = ctx.pages.get(id)?.pic;
  await ctx.pages.save(id, { shape: looks(e.item), thumb: tiny(cv), pic: '' });
  if (old) await ctx.me.fb.deleteDoc(ctx.me.fb.doc(ctx.me.db, 'portraits', old));
}
/* The picture box on an entry: shows it, and takes a new one by click or drop. */
export function portraitBox(ctx, e, done) {
  const file = el('input', { type: 'file', accept: 'image/*', hidden: true }), p = e.own, box = el('button', { type: 'button', class: 'portrait' + (p?.pic ? '' : ' none'), title: p?.pic ? 'Change the picture' : 'Add a picture', onclick: () => file.click() });
  const change = f => e.hero ? ctx.heroes.setPicture(e.hero.id, f) : setPortrait(ctx, e, f);
  const use = async f => { if (!f) return; box.classList.add('busy'); try { await change(f); done(); } catch (x) { problem(x); } box.classList.remove('busy'); };
  file.onchange = () => { use(file.files[0]); file.value = ''; };
  box.ondragover = ev => ev.preventDefault();
  box.ondrop = ev => { ev.preventDefault(); use([...ev.dataTransfer.files].find(f => f.type.startsWith('image/'))); };
  const onMap = e.cat === 'place' && e.item, tools = el('div', { class: 'pictools' }), act = (t, f) => button(t, async () => { box.classList.add('busy'); try { await f(); done(); } catch (x) { problem(x); } box.classList.remove('busy'); });
  if (onMap && !p?.shape) tools.append(act(e.item.k === 'building' ? 'Use Its Shape' : 'Use Map View', () => useShape(ctx, e)));
  if (p?.pic || p?.shape) tools.append(act('Remove', () => change(null)));
  if (onMap && p?.shape) {
    box.classList.remove('none'); box.classList.add('drawn'); box.title = 'Use a photo instead'; if (p.thumb) box.append(el('img', { src: p.thumb, alt: '' }));
    // Let the page appear first, because a whole district takes a moment to draw.
    setTimeout(() => { if (!box.isConnected) return; const cv = ctx.app()?.snap(e.key); if (!cv) return; cv.setAttribute('role', 'img'); cv.setAttribute('aria-label', e.name + ' as drawn on the map'); box.replaceChildren(cv); if (looks(e.item) !== p.shape) useShape(ctx, e, cv).catch(problem); }, 30);
  } else if (p?.pic) { const i = el('img', { alt: 'Picture of ' + e.name, src: p.thumb || null }); (e.hero ? ctx.heroes.picture(p) : portrait(ctx, p.pic)).then(s => { if (s) i.src = s; }).catch(x => console.error(x)); box.append(i); }
  else box.append(el('span', {}, 'Add Picture'));
  return el('div', { class: 'picbox' }, box, file, tools);
}
export const face = (e, cls = 'face') => e.own?.thumb ? el('img', { class: cls, src: e.own.thumb, alt: '' }) : null;
