/* The sounds of the desk: paper, tacks, thread and a stamp. They're made by code, so there are no recordings to load.
   sound(name) plays one. Only call it for something this person just did, never for a change that arrives from someone else.
   soundControl() gives the mute button and volume for the header. Both are remembered on this device. */
import { el } from './ui.js?v=20261226180619';

const RATE = 44100, TAU = Math.PI * 2;
const random = a => () => { a = a + 0x6D2B79F5 | 0; let t = Math.imul(a ^ a >>> 15, 1 | a); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; };
const n = s => Math.round(s * RATE);

/* ---- building blocks ---- */
function filter(x, type, f, q = .707) {
  const w = TAU * f / RATE, c = Math.cos(w), al = Math.sin(w) / (2 * q), a0 = 1 + al, y = new Float32Array(x.length);
  const [b0, b1, b2] = type === 'low' ? [(1 - c) / 2, 1 - c, (1 - c) / 2] : type === 'high' ? [(1 + c) / 2, -1 - c, (1 + c) / 2] : [al, 0, -al];
  let x1 = 0, x2 = 0, y1 = 0, y2 = 0;
  for (let i = 0; i < x.length; i++) { const v = (b0 * x[i] + b1 * x1 + b2 * x2 + 2 * c * y1 - (1 - al) * y2) / a0; x2 = x1; x1 = x[i]; y2 = y1; y1 = v; y[i] = v; }
  return y;
}
const mix = (out, x, t, g) => { const o = n(t); for (let i = Math.max(0, -o); i < x.length && i + o < out.length; i++) out[i + o] += x[i] * g; };
const noise = (r, dur) => Float32Array.from({ length: n(dur) }, () => r() * 2 - 1);
/* a hand's motion: up quickly to `peak` (0 to 1 of the way), then away */
const sweep = (peak, a = 1, b = 1.6) => u => u <= 0 || u >= 1 ? 0 : u < peak ? Math.sin(u / peak * Math.PI / 2) ** (2 * a) : Math.cos((u - peak) / (1 - peak) * Math.PI / 2) ** (2 * b);
/* slow unevenness, because no hand or sheet moves smoothly */
function wobble(r, len, hz, depth) {
  const step = RATE / hz, pts = Array.from({ length: Math.ceil(len / step) + 2 }, () => 1 - depth * r());
  return i => { const k = i / step, j = Math.floor(k), f = (1 - Math.cos((k - j) * Math.PI)) / 2; return pts[j] * (1 - f) + pts[j + 1] * f; };
}
/* something rubbing: noise in a band, shaped by the motion */
function rub(out, r, t, dur, lo, hi, g, env, hz = 28, depth = .7) {
  let x = filter(filter(noise(r, dur), 'high', lo), 'low', hi); const w = wobble(r, x.length, hz, depth);
  for (let i = 0; i < x.length; i++) x[i] *= env(i / x.length) * w(i);
  mix(out, x, t, g);
}
/* one struck part: a tone that dies away in `d` seconds, sliding from f to f2 */
function ping(out, r, t, f, d, g, f2 = f, soft = .0004) {
  let ph = 0; const o = n(t), len = n(d * 7);
  for (let i = 0; i < len && i + o < out.length; i++) { const s = i / RATE; ph += TAU * (f2 + (f - f2) * Math.exp(-s / (d * .5))) / RATE; out[i + o] += Math.sin(ph) * Math.exp(-s / d) * (1 - Math.exp(-s / soft)) * g; }
}
/* paper creasing: many tiny snaps, most of them faint, a few of them clear */
function crackle(out, r, t, dur, rate, lo, hi, g, env) {
  for (let s = 0; (s += -Math.log(1 - r()) / rate) < dur;) {
    const e = env(s / dur); if (r() > e) continue;
    const f = lo * (hi / lo) ** r(), d = .0003 + .0016 * r() * r(), a = g * (.12 + .88 * r() ** 4) * (.4 + .6 * e);
    ping(out, r, t + s, f, d, r() < .5 ? a : -a, f * .8, .00008);
    if (r() < .4) ping(out, r, t + s + .0005 * r(), f * (1.4 + r()), d * .6, a * .5, f, .00008);
  }
}
/* a dull knock of soft material */
function thump(out, r, t, dur, hi, g) { const x = filter(noise(r, dur), 'low', hi); for (let i = 0; i < x.length; i++) { const s = i / RATE; x[i] *= Math.exp(-s / (dur / 5)) * (1 - Math.exp(-s / .0008)); } mix(out, x, t, g); }
/* a little of the room it happens in */
function room(x, r, g, size = .055) {
  const dull = filter(x, 'low', 3200), out = Float32Array.from(x);
  for (let k = 0; k < 26; k++) { const d = .004 + size * r(); mix(out, dull, d, g * Math.exp(-d / (size * .45)) * (r() < .5 ? -1 : 1)); }
  return out;
}

/* ---- the sounds: [name] = [length in seconds, loudness, recipe] ---- */
const MAKE = {
  // a manila folder drawn past its neighbours, then dropping flat
  folder: [.46, -27, (o, r) => {
    const d = .2 + .05 * r();
    rub(o, r, .005, d, 900, 5200, .5, sweep(.6, 1, 1), 34, .75);
    crackle(o, r, .01, d, 420, 1100, 5200, .34, sweep(.6, .7, .8));
    const t = d - .012;
    thump(o, r, t, .07, 750, 1.5); ping(o, r, t, 235 + 30 * r(), .014, .16, 180);
    rub(o, r, t, .12, 700, 3600, .28, sweep(.05, 1, 2.4), 40, .6);
    crackle(o, r, t + .01, .1, 160, 1200, 4500, .16, sweep(.05, 1, 1.5));
  }, .05],
  // a tack pushed home: the point bites, the cork gives, the board answers
  tack: [.26, -30, (o, r) => {
    const t = .022, k = 1 + .06 * (r() - .5);
    crackle(o, r, 0, .022, 260, 1400, 4200, .05, () => .8);
    ping(o, r, t - .004, 2300 * k, .0012, .09); thump(o, r, t, .055, 620, 2.4);
    ping(o, r, t, 175 * k, .032, .75, 98, .0012); ping(o, r, t, 262 * k, .022, .34, 240, .001); ping(o, r, t, 415 * k, .013, .2, 400, .0008); ping(o, r, t, 690 * k, .006, .1);
  }, .05],
  // a stiff glossy print flexes, then the tack goes in
  photo: [.36, -31, (o, r) => {
    rub(o, r, 0, .09, 2200, 7000, .16, sweep(.6), 50, .8); crackle(o, r, 0, .09, 240, 1800, 5200, .2, sweep(.6));
    ping(o, r, .07, 820, .007, .12, 560);
    const t = .115, k = 1.06 + .06 * (r() - .5);
    ping(o, r, t - .004, 2500 * k, .0012, .1); thump(o, r, t, .05, 700, 2);
    ping(o, r, t, 178 * k, .03, .7, 104, .0012); ping(o, r, t, 280 * k, .02, .32, 255, .001); ping(o, r, t, 450 * k, .012, .2);
  }, .05],
  // short pieces of thread running off a spool, played one after another while a string is being pulled
  threadbit: [.1, -37, (o, r) => { rub(o, r, 0, .095, 2400, 6800, .3, sweep(.4), 60, .5); for (let t = .01; t < .08; t += .018 + .008 * r()) ping(o, r, t, 1500 + 900 * r(), .0011, .05 * r()); }, .03],
  snug: [.12, -35, (o, r) => snug(o, r, .004, .3), .05],
  // small scissors: the blades slide, meet, and the thread lets go
  snip: [.24, -31, (o, r) => {
    const t = .075, k = 1 + .08 * (r() - .5);
    rub(o, r, 0, t, 2800, 7500, .16, u => u * u, 70, .5);
    for (const [f, d, g] of [[1750, .004, .2], [2870, .008, .16], [4310, .01, .1], [6050, .007, .06]]) ping(o, r, t, f * k, d, g);
    thump(o, r, t, .02, 1800, .5); ping(o, r, t + .013, 1180 * k, .003, .09);
  }, .05],
  // the tack comes out and the paper slips free
  unpin: [.36, -31, (o, r) => {
    rub(o, r, 0, .05, 700, 2400, .3, u => u * u, 90, .8); ping(o, r, .05, 330, .008, .3, 520); thump(o, r, .05, .02, 1500, .6);
    rub(o, r, .085, .2, 1200, 5200, .22, sweep(.3), 30, .8); crackle(o, r, .085, .2, 300, 1300, 5500, .2, sweep(.3));
  }, .05],
  // one big newspaper page going over
  page: [.62, -29, (o, r) => {
    rub(o, r, 0, .24, 1300, 6000, .3, sweep(.55), 24, .8); crackle(o, r, 0, .24, 330, 1200, 6000, .3, sweep(.5));
    rub(o, r, .14, .26, 350, 1700, .5, sweep(.45), 20, .7); // the air it moves
    rub(o, r, .33, .19, 1000, 4600, .32, sweep(.2), 34, .75); crackle(o, r, .33, .17, 260, 1100, 5000, .22, sweep(.2)); thump(o, r, .37, .06, 500, .7);
  }, .05],
  // a single sheet lifted from a file
  sheet: [.3, -33, (o, r) => { const d = .17 + .05 * r(); rub(o, r, 0, d, 1600, 6200, .34, sweep(.4), 36, .8); crackle(o, r, 0, d, 260, 1500, 6000, .22, sweep(.4)); thump(o, r, d, .035, 900, .22); }, .04],
  // a rubber stamp: down on the desk, then peeling off the ink
  stamp: [.42, -29.5, (o, r) => {
    const t = .008, k = 1 + .05 * (r() - .5);
    thump(o, r, t, .06, 1300, 2); ping(o, r, t, 138 * k, .042, .7, 88, .001); ping(o, r, t, 246 * k, .028, .4, 232); ping(o, r, t, 470 * k, .014, .22); ping(o, r, t + .004, 1120 * k, .004, .1);
    rub(o, r, .15 + .02 * r(), .06, 900, 3600, .13, sweep(.7), 110, .9); ping(o, r, .215, 610, .004, .05, 760);
  }, .08],
  // a small wooden block set down on a paper map
  block: [.2, -30, (o, r) => {
    const t = .006, k = 1 + .14 * (r() - .5);
    thump(o, r, t, .03, 1100, 1); ping(o, r, t, 410 * k, .014, .4, 395); ping(o, r, t, 960 * k, .009, .22); ping(o, r, t, 1720 * k, .005, .1); ping(o, r, t, 190, .018, .3, 150);
    ping(o, r, t + .021 + .006 * r(), 1010 * k, .005, .05);
  }, .06],
};
function snug(o, r, t, g) { ping(o, r, t, 330, .009, g, 440); ping(o, r, t, 1350, .0025, g * .4); thump(o, r, t, .018, 1600, g * 1.2); }

/* how loud it seems: the loudest 50 milliseconds, with the lows that ears and small speakers miss turned down */
function loudness(x) {
  const y = filter(filter(x, 'high', 420, .5), 'low', 9000), w = n(.05); let s = 0, top = 0;
  for (let i = 0; i < y.length; i++) { s += y[i] ** 2; if (i >= w) s -= y[i - w] ** 2; if (s > top) top = s; }
  return Math.sqrt(top / w);
}
function make(name, seed = 1) {
  const [dur, db, recipe, air] = MAKE[name], r = random(seed * 7919 + name.length * 131 + name.charCodeAt(0));
  let x = new Float32Array(n(dur + .06)); recipe(x, r); x = filter(room(x, r, air * 2.2), 'high', 60);
  let g = 10 ** (db / 20) / loudness(x), top = 0; for (const v of x) top = Math.max(top, Math.abs(v)); g = Math.min(g, .85 / top);
  const fade = n(.03); for (let i = 0; i < x.length; i++) x[i] *= g * Math.min(1, (x.length - i) / fade);
  return x;
}

/* ---- playing ---- */
const TAKES = 5, KEY = 'metroscape-sound', kept = {}, last = {};
let ctx = null, main = null, volume = .5, muted = false, tabAt = -1e9;
try { const s = JSON.parse(localStorage.getItem(KEY)); if (s) { if (s.volume >= 0 && s.volume <= 1) volume = s.volume; muted = !!s.muted; } } catch {}
const save = () => { try { localStorage.setItem(KEY, JSON.stringify({ volume, muted })); } catch {} };
const take = (name, k) => kept[name + k] ||= make(name, k + 1);

/* gain: 1 is the usual strength. pan: -1 left to 1 right. A sound must never get in the way of the work, so a fault here is only logged. */
export function sound(name, { gain = 1, pan = 0 } = {}) {
  if (muted || !volume) return;
  // Changing tab often opens an entry or a page as well. One rustle is enough.
  const now = performance.now();
  if (name === 'folder') tabAt = now; else if ((name === 'sheet' || name === 'page') && now - tabAt < 900) return;
  try {
    if (!ctx) { ctx = new (window.AudioContext || window.webkitAudioContext)({ latencyHint: 'interactive' }); main = ctx.createGain(); main.connect(ctx.destination); }
    if (ctx.state !== 'running') ctx.resume().catch(() => {});
    main.gain.value = (volume * 1.4) ** 2;
    let k = Math.floor(Math.random() * TAKES); if (k === last[name]) k = (k + 1) % TAKES; last[name] = k; // never the same one twice running
    const x = take(name, k), b = ctx.createBuffer(1, x.length, RATE), s = ctx.createBufferSource(), g = ctx.createGain();
    b.copyToChannel(x, 0); s.buffer = b; s.playbackRate.value = .97 + Math.random() * .06; g.gain.value = gain;
    s.connect(g);
    if (ctx.createStereoPanner) { const p = ctx.createStereoPanner(); p.pan.value = pan; g.connect(p); p.connect(main); } else g.connect(main);
    s.start();
  } catch (e) { console.error(e); }
}
/* Works the sounds out while nothing else is going on, one at a time, so the first of each isn't late. */
export function warmSounds() {
  const L = Object.keys(MAKE).flatMap(n => Array.from({ length: TAKES }, (_, k) => [n, k])), idle = window.requestIdleCallback || (f => setTimeout(f, 60));
  const next = () => { const q = L.shift(); if (q) { take(...q); idle(next); } };
  idle(next);
}

/* ---- mute and volume ---- */
export function soundControl() {
  const NS = 'http://www.w3.org/2000/svg', icon = (...paths) => { const s = document.createElementNS(NS, 'svg'); s.setAttribute('viewBox', '0 0 20 20'); s.setAttribute('aria-hidden', 'true'); for (const d of paths) { const p = document.createElementNS(NS, 'path'); p.setAttribute('d', d); s.append(p); } return s; };
  const HORN = 'M3 7.500h3l4.500-4v13L6 12.500H3z', mute = el('button', { type: 'button', class: 'mute', onclick: () => { muted = !muted; if (!muted && !volume) volume = .5; save(); draw(); sound('tack'); } });
  const more = el('button', { type: 'button', class: 'more-volume', title: 'Volume', 'aria-label': 'Volume', 'aria-controls': 'volume', onclick: () => open(!box.classList.contains('open')) }, icon('M7 4l6 6-6 6'));
  const slide = el('input', { type: 'range', id: 'volume', min: 0, max: 100, 'aria-label': 'Volume', oninput: () => { volume = slide.value / 100; muted = !volume; save(); draw(); }, onchange: () => sound('tack') });
  const num = el('span', { class: 'dim' }), box = el('div', { class: 'sound', role: 'group', 'aria-label': 'Sound' }, mute, more, el('div', { class: 'slide' }, slide, num));
  function open(yes) { box.classList.toggle('open', yes); more.setAttribute('aria-expanded', String(yes)); if (yes) slide.focus(); }
  function draw() {
    const off = muted || !volume;
    mute.replaceChildren(icon(HORN, ...(off ? ['M13.500 7.500l5 5M18.500 7.500l-5 5'] : ['M13 7.500q2 2.500 0 5', ...(volume > .4 ? ['M15.500 5q4 5 0 10'] : [])])));
    mute.title = off ? 'Turn Sound On' : 'Mute'; mute.setAttribute('aria-label', 'Mute'); mute.setAttribute('aria-pressed', String(off));
    slide.value = off ? 0 : Math.round(volume * 100); num.textContent = slide.value + '%';
  }
  box.addEventListener('keydown', ev => { if (ev.key === 'Escape' && box.classList.contains('open')) { open(false); more.focus(); } });
  open(false); draw();
  return box;
}
