/* The corkboards and which one is open. Anything on the board without a board of its own is on the
   first one, so cards from before there were several stay where they were.
   A closed board has done: when, and doneBy: who. It's put away with everything on it, to read but not to change. */
export const FIRST = 'main', GONE = -1; // what done says once the first board has been deleted
const KEY = 'metroscape-board';

export function makeBoards(me) {
  const { fb, db } = me, col = fb.collection(db, 'boards'), heard = new Set();
  let all = new Map(), ready = false, open = FIRST;
  try { open = localStorage.getItem(KEY) || FIRST; } catch {}
  const tell = () => {
    // Coming back to a board that has been closed since opens one that's still going.
    if (!ready) { ready = true; if (boards.closed(boards.open)) open = boards.list()[0]; }
    for (const f of heard) f();
  };
  const stop = fb.onSnapshot(col, s => { all = new Map(s.docs.map(d => [d.id, { id: d.id, ...d.data() }])); tell(); }, e => { console.error(e); tell(); });
  const first = () => all.get(FIRST)?.done !== GONE || ![...all.values()].some(b => b.id !== FIRST && !b.done), every = () => [...(first() ? [FIRST] : []), ...[...all.values()].filter(b => b.id !== FIRST).sort((a, b) => (a.at || 0) - (b.at || 0)).map(b => b.id)];
  const has = id => id === FIRST ? first() : all.has(id), home = () => first() ? FIRST : boards.list()[0];
  const boards = {
    listen(f) { heard.add(f); return () => heard.delete(f); },
    stop() { stop(); heard.clear(); },
    get ready() { return ready; },
    get open() { return has(open) ? open : home(); },
    set open(id) { open = id; if (!boards.closed(id)) try { localStorage.setItem(KEY, id); } catch {} },
    get: id => all.get(id),
    name: id => all.get(id)?.name || (id === FIRST ? 'Main Board' : 'Board'),
    /* If nothing is left open the first board counts as open, so there is always somewhere to pin things. */
    closed: id => !!all.get(id)?.done && (id !== FIRST || [...all.values()].some(b => b.id !== FIRST && !b.done)),
    list: () => every().filter(id => !boards.closed(id)),
    filed: () => every().filter(boards.closed).sort((a, b) => all.get(b).done - all.get(a).done),
    /* where something pinned from another page goes */
    get target() { return boards.closed(boards.open) ? boards.list()[0] : boards.open; },
    /* the board a card or photo is on. Nothing is lost if its board is gone: it turns up on the first one. */
    of: c => has(c.board || FIRST) ? c.board || FIRST : ready ? home() : null,
    /* what to save on something that goes on that board */
    on: id => id === FIRST ? {} : { board: id },
    ref: id => id ? fb.doc(col, id) : fb.doc(col),
  };
  return boards;
}
