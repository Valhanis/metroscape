/* The GM's favorites: starred shapes, and starred people, places, factions, entries and stat blocks.
   One record, campaign/favorites, so only the admin can read it and it follows them to any device.
     kind settings   so firestore.rules takes it       title   empty, as every page has one
     f   { shape: { shape key: 1 or 0 }, item: { map id or page id: 1 or 0 } }, 0 once the star is taken off
   The map and the campaign manager each open their own copy, and each hears what the other changes. */
export const FAVORITES = 'favorites';
const PLAIN = '_plain', keyOf = id => id || PLAIN; // the plain block's key is empty, which a record can't hold

export function makeFavorites(fb, db, problem) {
  const ref = fb.doc(db, 'campaign', FAVORITES), heard = new Set();
  let on = { shape: new Set(), item: new Set() };
  const stop = fb.onSnapshot(ref, s => {
    const f = s.data()?.f || {}, ids = m => new Set(Object.keys(m || {}).filter(k => m[k]).map(k => k === PLAIN ? '' : k));
    on = { shape: ids(f.shape), item: ids(f.item) };
    for (const fn of heard) fn();
  }, problem);
  return {
    has: (kind, id) => on[kind].has(id),
    all: kind => [...on[kind]],
    /* Adds or takes out just these ids, so two devices can't undo each other. The change shows at once, before it is saved. */
    set: (kind, ids, yes) => fb.setDoc(ref, { kind: 'settings', title: '', f: { [kind]: Object.fromEntries(ids.map(id => [keyOf(id), yes ? 1 : 0])) } }, { merge: true }).catch(problem),
    listen(fn) { heard.add(fn); return () => heard.delete(fn); },
    stop() { stop(); heard.clear(); },
  };
}
