/* A relationship map, drawn from the ties. Click someone to put them in the middle, or drag them where you want them. */
import { el, button, problem } from '../ui.js?v=20261225093422';

const NS = 'http://www.w3.org/2000/svg', COLOR = { person: '#e0a96d', place: '#7fbdb7', thing: '#c9b6dd', faction: '#d5695f', lore: '#a9b7c0' };
const s = (tag, at = {}, ...kids) => { const n = document.createElementNS(NS, tag); for (const k in at) if (at[k] != null) n.setAttribute(k, at[k]); n.append(...kids); return n; };
export const colorOf = e => e.cat === 'faction' && /^#[0-9a-f]{6}$/i.test(e.item?.c || '') ? e.item.c : COLOR[e.cat];

/* o: { pick(key): when someone is clicked, tall } */
export function web(ctx, start, o = {}) {
  const { entries } = ctx, off = new Set(o.off || []);
  let mid = start, far = !!o.far, secrets = true, view = null, drag = null, spin = 0;
  const svg = s('svg', { class: 'web', role: 'img', 'aria-label': 'Relationship map' }), all = s('g'), bar = el('div', { class: 'row webbar' }), node = el('div', { class: 'webbox' + (o.tall ? ' tall' : '') }, bar, svg);
  svg.append(all);
  function graph() {
    const N = new Map(), L = [], add = (e, d) => { if (!N.has(e.key)) N.set(e.key, { e, d, x: 0, y: 0 }); return N.get(e.key); }, me = entries.get(mid);
    if (!me) return { N, L };
    add(me, 0);
    const near = k => entries.ties(k, secrets).filter(t => !off.has(t.e.cat));
    for (const t of near(mid)) { add(t.e, 1); L.push([mid, t.e.key, t]); }
    if (far) for (const n of [...N.values()].filter(q => q.d === 1)) for (const t of near(n.e.key)) { if (N.size > 90 && !N.has(t.e.key)) continue; add(t.e, 2); if (!L.some(l => (l[0] === n.e.key && l[1] === t.e.key) || (l[1] === n.e.key && l[0] === t.e.key))) L.push([n.e.key, t.e.key, t]); }
    else for (const n of [...N.values()].filter(q => q.d === 1)) for (const t of near(n.e.key)) if (N.has(t.e.key) && t.e.key !== mid && !L.some(l => (l[0] === n.e.key && l[1] === t.e.key) || (l[1] === n.e.key && l[0] === t.e.key))) L.push([n.e.key, t.e.key, t, true]);
    return { N, L };
  }
  /* Everyone starts on rings around the middle, then pushes apart until nobody overlaps. */
  function lay({ N, L }) {
    const V = [...N.values()], one = V.filter(n => n.d === 1), two = V.filter(n => n.d === 2), R = Math.max(190, one.length * 25), reach = Math.max(200, R * 1.12);
    one.sort((a, b) => a.e.cat.localeCompare(b.e.cat) || a.e.name.localeCompare(b.e.name)).forEach((n, i) => { const a = i / one.length * Math.PI * 2 - Math.PI / 2; n.x = Math.cos(a) * R * 1.25; n.y = Math.sin(a) * R; });
    const kids = new Map();
    for (const n of two) { const l = L.find(q => (q[1] === n.e.key && N.get(q[0]).d === 1) || (q[0] === n.e.key && N.get(q[1]).d === 1)), up = l && N.get(l[1] === n.e.key ? l[0] : l[1]); if (!up) continue; const k = kids.get(up) || 0; kids.set(up, k + 1); const a = Math.atan2(up.y, up.x / 1.25) + (k % 2 ? 1 : -1) * Math.ceil(k / 2) * .24, r = R * 1.75 + k % 3 * 50; n.x = Math.cos(a) * r * 1.25; n.y = Math.sin(a) * r; }
    for (let step = 0; step < 220; step++) {
      const heat = 1 - step / 220;
      for (const [a, b, , side] of L) { const A = N.get(a), B = N.get(b), dx = B.x - A.x, dy = B.y - A.y, d = Math.hypot(dx, dy) || 1, f = (d - (side ? reach * 1.2 : A.d + B.d === 1 ? reach : 170)) / d * (side ? .012 : .05) * heat; if (A.d) { A.x += dx * f; A.y += dy * f; } if (B.d) { B.x -= dx * f; B.y -= dy * f; } }
      for (let i = 0; i < V.length; i++) for (let j = i + 1; j < V.length; j++) {
        const A = V[i], B = V[j]; let dx = B.x - A.x, dy = (B.y - A.y) * 1.9; if (!dx && !dy) { dx = i - j; dy = .5; }
        const d = Math.hypot(dx, dy), want = 165; if (d >= want) continue;
        const p = (want - d) / d * .5; if (A.d) { A.x -= dx * p; A.y -= dy * p / 1.9; } if (B.d) { B.x += dx * p; B.y += dy * p / 1.9; }
      }
    }
  }
  const put = () => entries.get(mid)?.page?.web || {};
  async function stay(k, x, y) { try { const id = await entries.page(entries.get(mid)); await ctx.pages.save(id, { web: { ...ctx.pages.get(id)?.web, [k]: [Math.round(x), Math.round(y)] } }); entries.build(); draw(true); } catch (e) { problem(e); } }
  async function tidy() { try { await ctx.pages.save(entries.get(mid).page.id, { web: {} }); entries.build(); view = null; draw(); } catch (e) { problem(e); } }
  function draw(keep) {
    const g = graph(), moved = put(); lay(g);
    for (const n of g.N.values()) if (moved[n.e.key]) [n.x, n.y] = moved[n.e.key];
    const lines = s('g'), words = s('g'), dots = s('g');
    for (const [a, b, t, side] of g.L) {
      const A = g.N.get(a), B = g.N.get(b);
      const ln = s('line', { x1: A.x, y1: A.y, x2: B.x, y2: B.y, class: 'tie' + (t.gm ? ' secret' : '') + (side ? ' side' : '') }); lines.append(ln); (A.ends ||= []).push([ln, 1]); (B.ends ||= []).push([ln, 2]);
      if (t.how && !side && !(far && (A.d === 2 || B.d === 2))) { const c = s('text', { x: A.x + (B.x - A.x) * .56, y: A.y + (B.y - A.y) * .56 + 4, class: 'how' }); c.textContent = t.how.length > 30 ? t.how.slice(0, 29).trim() + '…' : t.how; words.append(c); ln.word = c; }
    }
    for (const n of g.N.values()) {
      const r = n.d === 0 ? 32 : n.d === 1 ? 22 : 13, G = s('g', { transform: `translate(${n.x} ${n.y})`, class: 'who' + (n.d ? '' : ' mid'), tabindex: 0, role: 'button', 'aria-label': n.e.name }), c = colorOf(n.e), id = 'clip' + (++spin), name = s('text', { y: r + 17 });
      name.textContent = n.e.name.length > 28 ? n.e.name.slice(0, 27).trim() + '…' : n.e.name;
      if (n.e.page?.thumb) { const cl = s('clipPath', { id }, s('circle', { r })), im = s('image', { x: -r, y: -r, width: r * 2, height: r * 2, preserveAspectRatio: 'xMidYMid slice', 'clip-path': `url(#${id})` }); im.setAttribute('href', n.e.page.thumb); G.append(cl, im, s('circle', { r, fill: 'none', stroke: c, 'stroke-width': 3 })); }
      else { const l = s('text', { class: 'letter', y: r * .35, 'font-size': r * .95 }); l.textContent = (n.e.name.match(/[\p{L}\p{N}]/u) || ['?'])[0]; G.append(n.e.cat === 'place' ? s('rect', { x: -r * .85, y: -r * .85, width: r * 1.7, height: r * 1.7, rx: 3, fill: c }) : n.e.cat === 'faction' ? s('path', { d: `M0 ${-r}L${r * .92} ${-r * .5}V${r * .5}L0 ${r}L${-r * .92} ${r * .5}V${-r * .5}Z`, fill: c }) : s('circle', { r, fill: c }), l); }
      G.append(name);
      const act = () => { if (n.d === 0) return ctx.open({ sort: 'entry', id: n.e.key }); o.pick ? o.pick(n.e.key) : recenter(n.e.key); };
      let hold = null;
      G.addEventListener('pointerdown', ev => { if (!n.d || ev.button) return; ev.stopPropagation(); hold = { x: ev.clientX, y: ev.clientY, nx: n.x, ny: n.y, z: scale() }; G.setPointerCapture(ev.pointerId); });
      G.addEventListener('pointermove', ev => {
        if (!hold || (!hold.moved && Math.hypot(ev.clientX - hold.x, ev.clientY - hold.y) < 5)) return;
        hold.moved = true; n.x = hold.nx + (ev.clientX - hold.x) * hold.z; n.y = hold.ny + (ev.clientY - hold.y) * hold.z;
        G.setAttribute('transform', `translate(${n.x} ${n.y})`);
        for (const [l, end] of n.ends || []) { l.setAttribute('x' + end, n.x); l.setAttribute('y' + end, n.y); if (l.word) { const v = q => +l.getAttribute(q); l.word.setAttribute('x', v('x1') + (v('x2') - v('x1')) * .52); l.word.setAttribute('y', v('y1') + (v('y2') - v('y1')) * .52 + 4); } }
      });
      G.addEventListener('pointerup', () => { if (hold?.moved) stay(n.e.key, n.x, n.y); setTimeout(() => { hold = null; }); });
      G.addEventListener('click', () => { if (!drag?.moved && !hold?.moved) act(); });
      G.addEventListener('keydown', ev => { if (ev.key === 'Enter') act(); });
      dots.append(G);
    }
    all.replaceChildren(lines, words, dots);
    if (!keep || !view) {
      const X = [...g.N.values()].map(n => n.x), Y = [...g.N.values()].map(n => n.y), x0 = Math.min(0, ...X) - 110, y0 = Math.min(0, ...Y) - 50, w = Math.max(420, Math.max(0, ...X) + 110 - x0), h = Math.max(300, Math.max(0, ...Y) + 60 - y0);
      view = [x0, y0, w, h];
      // On a small screen start closer in, on whoever is in the middle, so the names can be read.
      const cw = svg.clientWidth, ch = svg.clientHeight, z = cw ? Math.max(w / cw, h / ch) : 1; if (cw < 700 && z > 1.45) view = [-cw * .7, -ch * .7, cw * 1.4, ch * 1.4];
    }
    svg.setAttribute('viewBox', view.join(' '));
    const tog = (t, on, f) => { const b = button(t, f); b.setAttribute('aria-pressed', String(on)); return b; };
    bar.replaceChildren(...[['person', 'People'], ['faction', 'Factions'], ['place', 'Places'], ['thing', 'Things'], ['lore', 'Lore']].map(([c, t]) => { const b = tog(t, !off.has(c), () => { off.has(c) ? off.delete(c) : off.add(c); draw(); }); b.prepend(el('i', { class: 'dot', style: 'background:' + COLOR[c] })); return b; }), el('span', { class: 'gap' }), Object.keys(moved).length ? button('Tidy Up', tidy) : '', tog('Two Steps Out', far, () => { far = !far; draw(); }), tog('Secret Ties', secrets, () => { secrets = !secrets; draw(); }));
    if (g.N.size < 2) { const t = s('text', { y: 90, class: 'how' }); t.textContent = 'Nothing is tied to this yet.'; all.append(t); }
  }
  const recenter = k => { mid = k; draw(); o.moved?.(k); };
  /* drag to move, wheel or pinch to zoom */
  const fingers = new Map(), scale = () => view[2] / svg.clientWidth > view[3] / svg.clientHeight ? view[2] / svg.clientWidth : view[3] / svg.clientHeight;
  const zoom = (k, cx, cy) => { const b = svg.getBoundingClientRect(), z = scale(), px = view[0] + view[2] / 2 + (cx - b.left - b.width / 2) * z, py = view[1] + view[3] / 2 + (cy - b.top - b.height / 2) * z; if (view[2] * k < 200 || view[2] * k > 9000) return; view = [px + (view[0] - px) * k, py + (view[1] - py) * k, view[2] * k, view[3] * k]; svg.setAttribute('viewBox', view.join(' ')); };
  svg.addEventListener('wheel', ev => { ev.preventDefault(); zoom(Math.exp(ev.deltaY * .0012), ev.clientX, ev.clientY); }, { passive: false });
  svg.addEventListener('pointerdown', ev => { fingers.set(ev.pointerId, [ev.clientX, ev.clientY]); drag = { x: ev.clientX, y: ev.clientY, moved: false }; });
  svg.addEventListener('pointermove', ev => {
    const was = fingers.get(ev.pointerId); if (!was || !view) return;
    if (fingers.size === 2) { const o_ = [...fingers].find(f => f[0] !== ev.pointerId)[1], d0 = Math.hypot(was[0] - o_[0], was[1] - o_[1]), d1 = Math.hypot(ev.clientX - o_[0], ev.clientY - o_[1]); if (d1 > 5) zoom(d0 / d1, (ev.clientX + o_[0]) / 2, (ev.clientY + o_[1]) / 2); drag.moved = true; }
    else { if (!drag.moved && Math.hypot(ev.clientX - drag.x, ev.clientY - drag.y) < 5) return; if (!drag.moved) svg.setPointerCapture(ev.pointerId); drag.moved = true; const z = scale(); view[0] -= (ev.clientX - was[0]) * z; view[1] -= (ev.clientY - was[1]) * z; svg.setAttribute('viewBox', view.join(' ')); }
    fingers.set(ev.pointerId, [ev.clientX, ev.clientY]);
  });
  const up = ev => { fingers.delete(ev.pointerId); if (!fingers.size) setTimeout(() => { drag = null; }); };
  for (const t of ['pointerup', 'pointercancel']) svg.addEventListener(t, up);
  draw(); requestAnimationFrame(() => { view = null; draw(); }); // again once its size is known
  return { node, center: recenter, refresh: () => draw(true) };
}

export const connections = { id: 'web', name: 'Connections', about: 'a relationship map drawn from everyone’s ties', make(ctx, rail, box) {
  const { entries } = ctx;
  let w = null, now = null;
  rail.hidden = true;
  const name = el('input', { list: 'everyone', 'aria-label': 'Who to put in the middle', placeholder: 'Put someone in the middle' }), names = el('datalist', { id: 'everyone' }), open = button('Open Entry', () => now && ctx.open({ sort: 'entry', id: now }));
  name.onchange = () => { const e = entries.find(name.value); if (e) ctx.go('web', e.key); };
  const busiest = () => entries.all('faction').concat(entries.all('person')).map(e => [entries.ties(e.key).length, e]).sort((a, b) => b[0] - a[0])[0]?.[1];
  function show(key) {
    const e = entries.get(key) || busiest();
    names.replaceChildren(...entries.all().map(q => el('option', { value: q.name })));
    if (!e) return box.replaceChildren(el('p', { class: 'note' }, 'Loading the map.'));
    now = e.key; name.value = e.name;
    w = web(ctx, now, { tall: true, off: ['thing', 'lore', 'place'].filter(c => c === 'place'), pick: k => ctx.go('web', k) });
    box.replaceChildren(el('div', { class: 'webpage' }, el('div', { class: 'row' }, el('label', { class: 'mini grow' }, name), names, open, el('span', { class: 'dim hint' }, 'Click anyone to put them in the middle. Drag them to rearrange.')), w.node));
  }
  return { show, refresh(changed) { if (!now || !w) return show(now); if (changed) w.refresh(); }, stop() {} };
} };
