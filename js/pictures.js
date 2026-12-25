/* Pictures are shrunk here and kept as text in the database, because the free plan has no file storage. */
const MOST = 380000, seen = new Map();

const load = file => new Promise((yes, no) => {
  const i = new Image(), url = URL.createObjectURL(file);
  i.onload = () => { URL.revokeObjectURL(url); yes(i); };
  i.onerror = () => { URL.revokeObjectURL(url); no(Object.assign(new Error('not a picture'), { code: 'not-a-picture' })); };
  i.src = url;
});
/* side: longest side in pixels. clear: keep see-through parts, for logos. */
export async function shrink(file, side = 1000, most = MOST, clear = false) {
  const img = await load(file), big = Math.max(img.naturalWidth, img.naturalHeight) || side;
  for (let s = Math.min(side, big); s > 60; s *= .8) {
    const c = document.createElement('canvas'), k = s / big;
    c.width = Math.max(1, Math.round((img.naturalWidth || side) * k)); c.height = Math.max(1, Math.round((img.naturalHeight || side) * k));
    const g = c.getContext('2d');
    if (!clear) { g.fillStyle = '#fff'; g.fillRect(0, 0, c.width, c.height); }
    g.drawImage(img, 0, 0, c.width, c.height);
    let t = c.toDataURL('image/webp', .75);
    // Some browsers can't write webp and hand back a png instead.
    if (!t.startsWith('data:image/webp') && !clear) t = c.toDataURL('image/jpeg', .75);
    if (t.length <= most) return t;
  }
  throw new Error('too big');
}
export function picture(me, id) {
  if (!seen.has(id)) {
    const p = me.fb.getDoc(me.fb.doc(me.db, 'pictures', id)).then(s => s.data()?.data || '');
    seen.set(id, p);
    p.catch(() => seen.delete(id));
  }
  return seen.get(id);
}
/* Adds a picture to a batch and returns its id. */
export function addPicture(me, batch, data) {
  const ref = me.fb.doc(me.fb.collection(me.db, 'pictures'));
  batch.set(ref, { data, by: me.uid });
  seen.set(ref.id, Promise.resolve(data));
  return ref.id;
}
export const dropPicture = (me, batch, id) => batch.delete(me.fb.doc(me.db, 'pictures', id));
