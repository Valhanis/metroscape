/* What an assistant GM may write. Everything else about a thing on the map is
   the admin's. firestore.rules keeps the two in separate records:
     g<part>  shapes, places, colors, what is hidden: only the admin writes these
     t<part>  text, and the whole of people, factions, sessions and events
   and joinItem drops anything in the text records that isn't text, so a
   tampered one can't move or restyle the map. */
const WORDS = new Set(['n', 'notes', 'pn', 'sh', 'lk', 'ad']);
const CAST = new Set(['person', 'faction', 'session', 'event']);

/* one item as [map half, text half]; either can be null */
function splitItem(i) {
  if (CAST.has(i.k)) return [null, i];
  const g = {}, t = {};
  for (const k in i) (WORDS.has(k) ? t : g)[k] = i[k];
  return [g, Object.keys(t).length ? t : null];
}
/* back into one, or null if there is nothing real to show */
function joinItem(id, g, t) {
  if (!g) return t && CAST.has(t.k) && t.id === id ? t : null;
  const o = { ...g };
  if (t) for (const k of WORDS) if (t[k] !== undefined) o[k] = t[k];
  // own: an assistant changed a suggested street, so it is kept when suggestions are made again
  if (t && t.own) delete o.by;
  return o;
}
const joinPart = (G, T) => {
  const out = {};
  for (const id in G) { const o = joinItem(id, G[id], T[id]); if (o) out[id] = o; }
  for (const id in T) if (!(id in G)) { const o = joinItem(id, null, T[id]); if (o) out[id] = o; }
  return out;
};
const same = (a, b) => {
  if (a === b) return true;
  if (!a || !b) return false;
  const k = Object.keys(a);
  return k.length === Object.keys(b).length && k.every(q => JSON.stringify(a[q]) === JSON.stringify(b[q]));
};
/* Changes [[id, new or null, what it was]] put into the records as they stand now.
   Only the half that was changed is touched, so two people can work on the same
   thing at once. Returns which records need writing. */
function applyChanges(G, T, list, admin) {
  let g = false, t = false;
  for (const [id, now, was] of list) {
    const [g0, t0] = was ? splitItem(was) : [null, null], [g1, t1] = now ? splitItem(now) : [null, null];
    if (admin && (!was || !same(g0, g1))) {
      if (g1) { if (!same(G[id], g1)) { G[id] = g1; g = true; } } else if (G[id]) { delete G[id]; g = true; }
    }
    if (!was || !now || !same(t0, t1)) {
      let next = t1;
      if (next && G[id] && (T[id]?.own || !admin) && !now.by && G[id].by) next = { ...next, own: 1 };
      if (next) { if (!same(T[id], next)) { T[id] = next; t = true; } } else if (T[id]) { delete T[id]; t = true; }
    }
  }
  return { g, t };
}
export { WORDS, CAST, splitItem, joinItem, joinPart, applyChanges };
