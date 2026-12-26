/* Cards hang from their pins. Each one swings like a pendulum when it's moved, and comes to rest at its own small tilt. */
const STEP = 1 / 240, PULL = 130, DRAG = 7, MOST = 11;
const calm = matchMedia('(prefers-reduced-motion: reduce)');

/* elOf(id): the card. restOf(id): the angle it hangs at, in degrees. */
export function swaying(elOf, restOf) {
  const live = new Map(), now = new Map();
  let frame = 0, last = 0;
  const put = (id, a) => { now.set(id, a); elOf(id)?.style.setProperty('--r', a.toFixed(2) + 'deg'); };
  function tick(t) {
    const steps = Math.min(12, Math.max(1, Math.round((t - last) / 1000 / STEP)));
    last = t;
    for (const [id, s] of live) {
      if (!elOf(id)) { live.delete(id); now.delete(id); continue; }
      const rest = restOf(id);
      for (let i = 0; i < steps; i++) { s.v += ((rest - s.a) * PULL - s.v * DRAG) * STEP; s.a += s.v * STEP; }
      if (Math.abs(s.a) > MOST) { s.a = Math.sign(s.a) * MOST; s.v *= -.3; }
      if (Math.abs(s.v) < .3 && Math.abs(s.a - rest) < .05) { s.a = rest; live.delete(id); }
      put(id, s.a);
    }
    frame = live.size ? requestAnimationFrame(tick) : 0;
  }
  return {
    /* hang it still */
    set(id) { live.delete(id); put(id, restOf(id)); },
    /* a nudge, in degrees a second. A nudge of nothing lets it settle to where it hangs now. */
    push(id, v) {
      if (calm.matches) return put(id, restOf(id));
      const s = live.get(id) || { a: now.get(id) ?? restOf(id), v: 0 };
      s.v += v;
      live.set(id, s);
      if (!frame) { last = performance.now(); frame = requestAnimationFrame(tick); }
    },
    stop() { cancelAnimationFrame(frame); live.clear(); },
  };
}
