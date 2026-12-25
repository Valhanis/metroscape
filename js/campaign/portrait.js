/* Portraits. The full picture is kept where only the admin can open it. A tiny one stays on the page itself for lists and
   relationship maps. */
import { el, problem } from '../ui.js?v=20261225085120';
import { shrink } from '../pictures.js?v=20261225085120';

const seen = new Map();
export function portrait(ctx, id) {
  if (!seen.has(id)) { const p = ctx.me.fb.getDoc(ctx.me.fb.doc(ctx.me.db, 'portraits', id)).then(s => s.data()?.data || ''); seen.set(id, p); p.catch(() => seen.delete(id)); }
  return seen.get(id);
}
export async function setPortrait(ctx, e, file) {
  const { me, pages, entries } = ctx, { fb, db } = me;
  const [big, small] = file ? await Promise.all([shrink(file, 700, 200000), shrink(file, 96, 12000)]) : [];
  const id = await entries.page(e), p = pages.get(id), b = fb.writeBatch(db), next = { pic: '', thumb: '' };
  if (file) { const r = fb.doc(fb.collection(db, 'portraits')); b.set(r, { data: big }); seen.set(r.id, Promise.resolve(big)); next.pic = r.id; next.thumb = small; }
  if (p.pic) b.delete(fb.doc(db, 'portraits', p.pic));
  await b.commit();
  await pages.save(id, next);
}
/* The picture box on an entry: shows it, and takes a new one by click or drop. */
export function portraitBox(ctx, e, done) {
  const file = el('input', { type: 'file', accept: 'image/*', hidden: true }), p = e.page, box = el('button', { type: 'button', class: 'portrait' + (p?.pic ? '' : ' none'), title: p?.pic ? 'Change the picture' : 'Add a picture', onclick: () => file.click() });
  const use = async f => { if (!f) return; box.classList.add('busy'); try { await setPortrait(ctx, e, f); done(); } catch (x) { problem(x); } box.classList.remove('busy'); };
  file.onchange = () => { use(file.files[0]); file.value = ''; };
  box.ondragover = ev => ev.preventDefault();
  box.ondrop = ev => { ev.preventDefault(); use([...ev.dataTransfer.files].find(f => f.type.startsWith('image/'))); };
  if (p?.pic) { const i = el('img', { alt: 'Picture of ' + e.name, src: p.thumb || null }); portrait(ctx, p.pic).then(s => { if (s) i.src = s; }).catch(x => console.error(x)); box.append(i); }
  else box.append(el('span', {}, 'Add Picture'));
  return el('div', {}, box, file);
}
export const face = (e, cls = 'face') => e.page?.thumb ? el('img', { class: cls, src: e.page.thumb, alt: '' }) : null;
