/* String on the corkboard. Each piece hangs between two pins, is wound round both of them, and swings when an end moves.
   It is a row of beads: each is pulled back to where it hangs at rest and tugged by its neighbours, so a jerk at one end runs along it. */
const NS = 'http://www.w3.org/2000/svg', BEADS = 11, STEP = 1 / 240, PULL = 95, TUG = 1500, DRAG = 5.2;
const make = (tag, cls, to) => { const e = document.createElementNS(NS, tag); if (cls) e.setAttribute('class', cls); to?.append(e); return e; };
const calm = matchMedia('(prefers-reduced-motion: reduce)');

/* pinAt(id): the middle of a card's pin. under and over: the layers below and above the cards. */
export function makeStrings({ under, over, pinAt }) {
  const defs = make('defs', '', over), shine = make('radialGradient', '', defs), ropes = new Map(), heads = new Map();
  shine.id = 'pinhead'; shine.setAttribute('cx', '35%'); shine.setAttribute('cy', '30%');
  for (const [at, c] of [['0', '#ffa198'], ['.62', '#b3201a'], ['1', '#8f1712']]) { const s = make('stop', '', shine); s.setAttribute('offset', at); s.setAttribute('stop-color', c); }
  const lines = make('g', '', over), tops = make('g', '', over);
  let frame = 0, last = 0, hand = null, handoff = null;

  /* where a bead hangs when nothing moves */
  function hang(r, i) {
    const t = (i + 1) / (BEADS + 1), [x1, y1] = r.A, [x2, y2] = r.B, sag = 12 + Math.hypot(x2 - x1, y2 - y1) * .06;
    return [x1 + (x2 - x1) * t, y1 + (y2 - y1) * t + 2 * t * (1 - t) * sag];
  }
  function rope(id, a, b, B) {
    const g = make('g', '', lines), r = { id, a, b, A: pinAt(a), B: B || pinAt(b), ra: 8.6, rb: 8.6, awake: false, g };
    r.shade = make('path', 'shade', g); r.line = make('path', 'string', g); r.twist = make('path', 'twist', g);
    if (id) { r.grab = make('path', 'grab', under); r.grab.dataset.id = id; }
    r.beads = Array.from({ length: BEADS }, (_, i) => [...hang(r, i), 0, 0]);
    return r;
  }
  const drop = r => { r.g.remove(); r.grab?.remove(); };
  const wake = r => { r.awake = true; if (!frame) { last = performance.now(); frame = requestAnimationFrame(tick); } };

  /* The line leaves the pin at a tangent, after a full turn round it. */
  function wound([x, y], r, [tx, ty], side) {
    const far = Math.atan2(ty - y, tx - x) + side * 1.45, p = [x + r * Math.cos(far), y + r * Math.sin(far)], q = [2 * x - p[0], 2 * y - p[1]];
    return { p, turn: `A${r} ${r} 0 0 1 ${q[0].toFixed(1)} ${q[1].toFixed(1)}A${r} ${r} 0 0 1 ${p[0].toFixed(1)} ${p[1].toFixed(1)}` };
  }
  function show(r) {
    const s = wound(r.A, r.ra, r.beads[1], -1), e = r.loose ? { p: r.B, turn: '' } : wound(r.B, r.rb, r.beads[BEADS - 2], 1), away = (b, c, d) => Math.hypot(b[0] - c[0], b[1] - c[1]) > d, P = [s.p, ...r.beads.filter(b => away(b, r.A, r.ra * 2.2) && away(b, r.B, r.loose ? 4 : r.rb * 2.2)), e.p], f = v => v.toFixed(1);
    let d = `M${f(s.p[0])} ${f(s.p[1])}${s.turn}`;
    for (let i = 0; i < P.length - 1; i++) {
      const a = P[Math.max(0, i - 1)], b = P[i], c = P[i + 1], z = P[Math.min(P.length - 1, i + 2)];
      d += `C${f(b[0] + (c[0] - a[0]) / 6)} ${f(b[1] + (c[1] - a[1]) / 6)} ${f(c[0] - (z[0] - b[0]) / 6)} ${f(c[1] - (z[1] - b[1]) / 6)} ${f(c[0])} ${f(c[1])}`;
    }
    d += e.turn;
    for (const l of [r.shade, r.line, r.twist, r.grab]) l?.setAttribute('d', d);
    r.line.style.stroke = r.hex;
  }
  /* one slice of time for one string. True while it still moves. */
  function swing(r, dt) {
    const was = r.B, before = r.beads.map((_, i) => hang(r, i));
    r.A = pinAt(r.a);
    if (r.want) {
      const k = 1 - Math.exp(-dt * (r.fast || 45));
      r.B = [was[0] + (r.want[0] - was[0]) * k, was[1] + (r.want[1] - was[1]) * k];
    } else r.B = pinAt(r.b);
    const most = 40 + .35 * Math.hypot(r.B[0] - r.A[0], r.B[1] - r.A[1]), rest = r.beads.map((_, i) => hang(r, i)), len = Math.hypot(r.B[0] - r.A[0], r.B[1] - r.A[1]) || 1, ux = (r.B[0] - r.A[0]) / len, uy = (r.B[1] - r.A[1]) / len;
    // String follows along its own length at once, and lags behind sideways. Without this it would crumple in front of the hand.
    r.beads.forEach((b, i) => {
      const x = rest[i][0] - before[i][0], y = rest[i][1] - before[i][1], along = (x * ux + y * uy) * .55;
      b[0] += x * .45 + along * ux; b[1] += y * .45 + along * uy;
    });
    const off = r.beads.map((b, i) => {
      let x = b[0] - rest[i][0], y = b[1] - rest[i][1]; const l = Math.hypot(x, y);
      if (l > most) { x *= most / l; y *= most / l; }
      return [x, y];
    });
    let stir = 0;
    for (let n = Math.max(1, Math.round(dt / STEP)); n--;) {
      for (let i = 0; i < BEADS; i++) {
        const b = r.beads[i];
        for (const k of [0, 1]) b[k + 2] += (-PULL * off[i][k] + TUG * ((off[i - 1]?.[k] || 0) + (off[i + 1]?.[k] || 0) - 2 * off[i][k]) - DRAG * b[k + 2]) * STEP;
      }
      for (let i = 0; i < BEADS; i++) for (const k of [0, 1]) off[i][k] += r.beads[i][k + 2] * STEP;
    }
    r.beads.forEach((b, i) => { for (const k of [0, 1]) { b[k] = rest[i][k] + off[i][k]; stir = Math.max(stir, Math.abs(off[i][k]) * 8, Math.abs(b[k + 2])); } });
    return stir > 3 || (r.want && Math.hypot(r.want[0] - r.B[0], r.want[1] - r.B[1]) > .3);
  }
  function settle(r) { r.A = pinAt(r.a); r.B = r.want || pinAt(r.b); r.beads.forEach((b, i) => { [b[0], b[1]] = hang(r, i); b[2] = b[3] = 0; }); }
  function tick(now) {
    const dt = Math.min(.04, Math.max(.004, (now - last) / 1000)); last = now; frame = 0;
    let more = false;
    for (const r of [...ropes.values(), hand, ...gone]) if (r?.awake) {
      if (calm.matches) { settle(r); r.awake = false; } else r.awake = swing(r, dt);
      if (gone.has(r) && (calm.matches || Math.hypot(r.B[0] - r.A[0], r.B[1] - r.A[1]) < 9)) { gone.delete(r); drop(r); pins(); continue; }
      show(r); more ||= r.awake;
    }
    if (more && !frame) frame = requestAnimationFrame(tick);
  }
  const gone = new Set();

  /* Winds strings that share a pin side by side, and puts the head of each used pin back on top. */
  function pins() {
    const turns = new Map(), wind = id => { const n = turns.get(id) || 0; turns.set(id, n + 1); return 8.6 + Math.min(n, 4) * 2.3; };
    for (const r of [...ropes.values(), hand, ...gone]) if (r) { r.ra = wind(r.a); if (r.b && !r.loose) r.rb = wind(r.b); }
    for (const [id, h] of heads) if (!turns.has(id)) { h.remove(); heads.delete(id); }
    for (const id of turns.keys()) {
      let h = heads.get(id);
      if (!h) { h = make('circle', 'head', tops); h.setAttribute('r', 7.4); h.setAttribute('fill', 'url(#pinhead)'); heads.set(id, h); }
      const [x, y] = pinAt(id); h.setAttribute('cx', x); h.setAttribute('cy', y);
    }
  }
  return {
    /* list: every string there is, as { id, a, b, hex }. Call it again after anything moved. */
    set(list) {
      const keep = new Set(list.map(s => s.id));
      for (const [id, r] of ropes) if (!keep.has(id)) { drop(r); ropes.delete(id); }
      for (const s of list) {
        let r = ropes.get(s.id);
        if (!r) {
          ropes.set(s.id, r = rope(s.id, s.a, s.b)); r.hex = s.hex;
          // The piece just pulled across by hand carries on moving as the real one.
          if (handoff && ((handoff.a === s.a && handoff.b === s.b) || (handoff.a === s.b && handoff.b === s.a))) {
            const p = handoff.a === s.a ? handoff.beads : [...handoff.beads].reverse();
            r.beads = p.map((b, i) => [b[0], b[1], b[2], b[3] + 260 * Math.sin(Math.PI * (i + 1) / (BEADS + 1))]);
            drop(handoff); handoff = null; r.awake = true;
          }
        }
        const A = pinAt(r.a), B = pinAt(r.b), moved = Math.abs(A[0] - r.A[0]) + Math.abs(A[1] - r.A[1]) + Math.abs(B[0] - r.B[0]) + Math.abs(B[1] - r.B[1]) > .2;
        r.hex = s.hex;
        if (moved || r.awake) wake(r);
      }
      pins();
      for (const r of ropes.values()) if (!r.awake) show(r);
    },
    /* The string in the hand: from pin a to a point, or to pin b when over a card. */
    pull(a, b, point, hex) {
      if (!hand) { hand = rope(null, a, null, pinAt(a)); hand.beads.forEach(q => { q[0] = hand.A[0]; q[1] = hand.A[1]; }); }
      hand.b = b; hand.loose = !b; hand.want = b ? pinAt(b) : point; hand.fast = b ? 26 : 60; hand.hex = hex;
      pins(); wake(hand);
    },
    /* Let go. tied: it stays up until the real string arrives. Otherwise it springs back to its pin. */
    let(tied) {
      if (!hand) return;
      const r = hand; hand = null;
      if (tied) { if (handoff) drop(handoff); handoff = r; setTimeout(() => { if (handoff === r) { drop(r); handoff = null; } }, 4000); return; }
      r.loose = true; r.b = null; r.want = r.A; r.fast = 13; gone.add(r); pins(); wake(r);
    },
    stop() { cancelAnimationFrame(frame); },
  };
}
