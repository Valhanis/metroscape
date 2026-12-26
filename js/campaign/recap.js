/* The players' copy. Links to what is on their map stay links, and everything else becomes plain words. */
export function forPlayers(ctx, text) {
  const hidden = [];
  const out = text.replace(/%%[\s\S]*?%%/g, '').replace(/\[\[([^[\]|]+)(?:\|([^[\]]*))?\]\]/g, (m, name, words) => {
    const e = ctx.entries.find(name), say_ = words || name.trim(), w = ctx.me.world.forLink(e?.item ? ctx.me.world.get(e.key) : ctx.me.world.find(name), name, say_);
    if (w && !w.hidden) return '[[#' + w.link + '|' + say_ + ']]';
    if (!hidden.includes(say_)) hidden.push(say_);
    return say_;
  }).trim();
  return { text: out, hidden };
}
