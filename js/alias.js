/* Alter egos. Somebody can have a second name, the only one players ever get. The map keeps it on the person or faction:
     ae: { n: the name players see, i: the id players' data uses in place of the real one, off: 1 if it's switched off,
           p: the portrait players see, an id in portraits. Only the admin can open those, so it goes into the players' map as a copy,
           r, s, ft: the role, status and type players see. Left out, players are told nothing, never the real one,
           show: the ids of what they may know the alter ego is tied to. Every other tie stays with the GM }
   The second id matters as much as the name. An old article may link [[#real id|Lizzy Holland]], and if the players' map had that id
   under another name, the link itself would tell them who she is. */
export const aliasOf = i => i?.ae && !i.ae.off && i.ae.n && i.ae.i ? i.ae : null;
/* It has to be random, because anything worked out from the real id could be worked out again by somebody else. */
export const newFace = () => 'v' + [...crypto.getRandomValues(new Uint8Array(9))].map(b => b.toString(16).padStart(2, '0')).join('');

const wordsIn = t => String(t || '').toLowerCase().split(/[^\p{L}\p{N}]+/u).filter(w => w.length > 2 && !['the', 'and', 'von', 'van', 'del', 'des', 'der', 'mrs', 'for'].includes(w));
/* true if the text has the real name in it, or a part of it that isn't in the alter ego too */
export function tells(real, alias, text) {
  const known = new Set(wordsIn(alias)), said = new Set(wordsIn(text));
  return wordsIn(real).some(w => !known.has(w) && said.has(w));
}
