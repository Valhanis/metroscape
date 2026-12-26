/* Taking somebody or something out of the campaign altogether. The map takes out its own part (drop and putBack in app/js/app.js) and tells
   the page around it, which calls this for the rest: the almanac page, and a player's character with its sheet and card.
   What was taken out is kept until the page is reloaded, so the map's Undo brings all of it back. */
const trash = new Map(), SURE = { includeMetadataChanges: true };
let line = Promise.resolve();

/* what the database itself says, not only what this browser happens to have */
export const ask = (me, ...by) => new Promise((yes, no) => {
  const stop = me.fb.onSnapshot(me.fb.query(me.fb.collection(me.db, 'campaign'), me.fb.where(...by)), SURE, s => { if (s.metadata.fromCache) return; yes(s.docs.map(d => ({ id: d.id, ...d.data() }))); setTimeout(() => stop()); }, no);
});
/* ids: of things on the map. back: true to bring them back. One at a time, so an Undo can't overtake what it undoes. */
export const lose = (me, ids, back) => line = line.catch(() => {}).then(() => (back ? restore : take)(me, ids));

async function take(me, ids) {
  const { fb, db } = me, at = path => fb.doc(db, ...path.split('/')), want = new Set(ids), few = ids.length === 1;
  const pages = (few ? await ask(me, 'map', '==', ids[0]) : await ask(me, 'kind', '==', 'entry')).filter(p => want.has(p.map));
  const paths = new Map(ids.map(id => [id, []]));
  for (const p of pages) paths.get(p.map).push('campaign/' + p.id, ...(p.pic ? ['portraits/' + p.pic] : []));
  if (few) paths.get(ids[0]).push('heroes/' + ids[0], 'heroes/' + ids[0] + '/pics/main', 'party/' + ids[0]); // people are only ever deleted one by one
  for (const [id, L] of paths) {
    if (!L.length) continue;
    const kept = (await Promise.all(L.map(async p => [p, (await fb.getDoc(at(p))).data()]))).filter(q => q[1]);
    if (!kept.length) continue;
    const b = fb.writeBatch(db);
    for (const [p] of kept) b.delete(at(p));
    trash.set(id, kept);
    await b.commit();
  }
}
async function restore(me, ids) {
  const { fb, db } = me;
  for (const id of ids) {
    const kept = trash.get(id);
    if (!kept) continue;
    const b = fb.writeBatch(db);
    for (const [p, d] of kept) b.set(fb.doc(db, ...p.split('/')), d);
    await b.commit(); trash.delete(id);
  }
}
