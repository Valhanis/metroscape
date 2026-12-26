/* Notes in from Obsidian, and everything back out as plain Markdown files. */
import { $, el, button, toast, problem } from '../ui.js?v=20261226193032';
import { cleanTitle, LONGEST } from './pages.js?v=20261226193032';
import { cleanFolder } from './almanac.js?v=20261226193032';
import { frontmatter } from './markdown.js?v=20261226193032';
import { CATS, fieldsOf, leftOver, catFrom } from './templates.js?v=20261226193032';
import { outline } from './tree.js?v=20261226193032';
import { statText } from './stats.js?v=20261226193032';
import { sayBorn } from './born.js?v=20261226193032';
import { fighter } from './fights.js?v=20261226193032';
import { saveFile } from './save.js?v=20261226193032';

/* What would come in: { add: [{ title, folder, body, map }], had, big, other } */
export async function plan(ctx, files) {
  const { pages, me } = ctx, add = [], out = { add, had: 0, big: [], other: 0 }, taken = new Map(pages.all().map(p => [p.title.toLowerCase(), p]));
  for (const f of files) {
    const path = (f.webkitRelativePath || f.name).split('/'), name = path.pop();
    if (path.some(q => q[0] === '.') || name[0] === '.') continue; // Obsidian's own settings
    if (!/\.(md|markdown)$/i.test(name)) { out.other++; continue; }
    const body = (await f.text()).replace(/^\uFEFF/, '').replace(/\r\n?/g, '\n'), folder = cleanFolder(path.slice(1).join('/'));
    let title = cleanTitle(name.replace(/\.\w+$/, '')) || 'Untitled';
    if (body.length > LONGEST) { out.big.push(title); continue; }
    const there = taken.get(title.toLowerCase());
    if (there && there.body === body) { out.had++; continue; }
    if (there) { const base = title; for (let n = 2; taken.has(title.toLowerCase()); n++) title = base + ' ' + n; }
    const said = frontmatter(body).rows.find(r => r[0].toLowerCase() === 'map')?.[1].replace(/^\[\[|\]\]$/g, ''), w = me.world.find(said || title), cat = w ? w.sort : catFrom(folder), d = { title, cat, folder, body, f: {} };
    if (w && !pages.forMap(w.id) && !add.some(q => q.map === w.id)) d.map = w.id;
    taken.set(title.toLowerCase(), d); add.push(d);
  }
  return out;
}
export function bringIn(ctx) {
  const dlg = $('#dlg'), out = el('div', {}), one = el('input', { type: 'file', multiple: true, accept: '.md,.markdown,text/markdown' }), many = el('input', { type: 'file', webkitdirectory: true });
  const look = async ev => {
    out.replaceChildren(el('p', { class: 'dim' }, 'Reading.'));
    try {
      const p = await plan(ctx, [...ev.target.files]), n = p.add.length, folders = new Set(p.add.map(d => d.folder).filter(Boolean)).size, tied = p.add.filter(d => d.map).length, sorts = Object.entries(CATS).map(([k, c]) => [p.add.filter(d => d.cat === k).length, c]).filter(x => x[0]).map(([k, c]) => k + ' in ' + c.many).join(', '), say = (k, a, b) => k + (k === 1 ? a : b);
      const go = button('Import ' + say(n, ' Note', ' Notes'), async () => {
        go.disabled = true;
        try { await ctx.pages.addMany(p.add); dlg.close(); toast(say(n, ' note', ' notes') + ' imported.'); } catch (e) { problem(e); go.disabled = false; }
      }, 'main');
      out.replaceChildren(el('p', {}, n ? say(n, ' note', ' notes') + ' to import' + (folders ? ', in ' + say(folders, ' folder', ' folders') : '') + '. ' + (tied ? say(tied, ' matches a name on your map and gets', ' match names on your map and get') + ' joined to it.' : '') : 'Nothing new to import.'),
        ...[n && 'Sorted by folder name: ' + sorts + '. You can move any of them later.', p.had && say(p.had, ' is', ' are') + ' already here and unchanged.', p.other && say(p.other, ' file isn’t a note, so it stays', ' files aren’t notes, so they stay') + ' in Obsidian.', p.big.length && 'Too long to import: ' + p.big.join(', ') + '.'].filter(Boolean).map(t => el('p', { class: 'dim' }, t)), ...(n ? [go] : []));
    } catch (e) { out.replaceChildren(); problem(e); }
  };
  one.onchange = many.onchange = look;
  dlg.replaceChildren(el('h2', {}, 'Import Notes'), el('p', { class: 'dim' }, 'Your Obsidian files are only read, never changed. Folders and [[links]] carry over.'), el('label', {}, el('span', {}, 'A Whole Vault or Folder'), many), el('label', {}, el('span', {}, 'Single Notes'), one), out, el('div', { class: 'row' }, button('Close', () => dlg.close())));
  dlg.showModal();
}

const link = n => '[[' + (cleanTitle(n) === n ? n : cleanTitle(n) + '|' + n) + ']]', part = (name, t) => t && '## ' + name + '\n' + t;
const quote = t => '"' + String(t).replace(/["\\]/g, '\\$&').replace(/\n/g, ' ') + '"';
/* Adds settings to the block at the top of a note, or starts one. */
function withProps(body, props) {
  const L = Object.entries(props).filter(([, v]) => v !== '' && v != null).map(([k, v]) => k + ': ' + (typeof v === 'number' ? v : quote(v)));
  if (!L.length) return body;
  const { rows, end } = frontmatter(body), had = new Set(rows.map(r => r[0].toLowerCase())), lines = body.split('\n');
  const add = L.filter(l => !had.has(l.split(':')[0]));
  return end ? [...lines.slice(0, end - 1), ...add, ...lines.slice(end - 1)].join('\n') : ['---', ...add, '---', ''].join('\n') + body;
}
/* Everything written about one entry. open: leaves out what is marked as secret, for a reader who shouldn't get it (see lookups.js). */
export function entryText(ctx, e, open = false) {
  const { entries } = ctx, p = e.page, T = entries.ties(e.key, !open).filter(t => !open || t.e.cat !== 'place' || !(t.e.item?.gm || t.e.item?.gp)), F = fieldsOf(e).filter(f => !open || f[0] !== 'secret').map(f => [f, entries.value(e, f[0])]).filter(x => x[1]), props = { map: e.item ? e.label : '' };
  for (const [[, label, kind, opts], v] of F) if (kind !== 'long') props[label] = kind === 'date' ? sayBorn(v) : kind === 'pick' ? opts.find(o => o[0] === v)?.[1] : v;
  return withProps([p?.body, !open && entries.alias(e) && part('Alter Ego', 'Players know ' + (e.cat === 'person' ? 'them' : 'it') + ' only as “' + entries.alias(e).n + '”.'), part('Players See', e.item?.pn), part('Map Notes', e.item?.notes), ...F.filter(x => x[0][2] === 'long').map(([f, v]) => part(f[1], v)), ...(open ? [] : leftOver(e)).map(([f, v]) => part(f[1] + ' (GM Only)', v)), part(e.hero ? 'Character Sheet' : 'Statblock', e.cat === 'person' && statText(e.own)), part('Ranks', outline(ctx, p?.ranks, link)), part('Family', outline(ctx, p?.kin, link)), part('Ties', T.map(t => '- ' + link(t.e.name) + (t.how ? ': ' + t.how : '') + (t.gm ? ' (secret)' : '')).join('\n'))].filter(Boolean).join('\n\n') + '\n', props);
}
/* The same for a session, a plot, an event or a stat block. */
export function pageText(ctx, p) {
  const { pages } = ctx;
  if (p.kind === 'session') return withProps([p.body, ...(p.scenes || []).map(c => '## ' + (c.done ? '✓ ' : '') + (c.t || 'Scene') + '\n' + [c.who?.map(w => '- ' + (w.n > 1 ? w.n + ' × ' : '') + (w.t ? link(fighter(ctx, w).name) : w.name)).join('\n'), c.b].filter(Boolean).join('\n\n')), p.plots?.length && part('Plots in Play', p.plots.map(q => pages.get(q)).filter(Boolean).map(q => '- ' + link(q.title)).join('\n')), p.log && '# Log\n\n' + p.log, p.recap && '# Recap\n\n' + p.recap].filter(Boolean).join('\n\n'), { number: p.no, played: p.date, 'city date': p.city });
  if (p.kind === 'plot') return withProps([p.body, p.steps?.length && part('Steps Along the Way', p.steps.map(q => '- [' + (q.done ? 'x' : ' ') + '] ' + q.t).join('\n'))].filter(Boolean).join('\n\n'), { stage: p.status, next: p.next, due: p.due });
  if (p.kind === 'event') return withProps(p.body || '', { date: p.date, 'last day': p.end });
  return statText(p) + '\n';
}
/* [path, text] for every page, and for everything on the map that somebody wrote about. */
export function everything(ctx) {
  const { pages, entries } = ctx, out = [], used = new Set();
  const put = (folder, title, text) => { const base = folder + '/' + (cleanTitle(title) || 'Untitled').replace(/[. ]+$/, ''); let p = base; for (let n = 2; used.has(p.toLowerCase()); n++) p = base + ' ' + n; used.add(p.toLowerCase()); out.push([p + '.md', text]); };
  for (const e of entries.all()) {
    if (!e.page && !e.item?.pn && !e.item?.notes && e.cat === 'place') continue; // a bare name on the map isn't worth a file
    put(CATS[e.cat].many + (e.page?.folder ? '/' + e.page.folder : ''), e.name, entryText(ctx, e));
  }
  for (const [kind, folder] of [['session', 'Sessions'], ['plot', 'Plots'], ['event', 'Calendar'], ['foe', 'Stat Blocks']]) for (const p of pages.all(kind)) put(folder + (kind === 'foe' && p.folder ? '/' + p.folder : ''), p.title, pageText(ctx, p));
  const C = pages.all('clue').sort((a, b) => a.at - b.at);
  if (C.length) out.push(['Secrets and Clues.md', C.map(p => '- [' + (p.found ? 'x' : ' ') + '] ' + (p.body || '').replace(/\n+/g, ' ') + (pages.get(p.plot) ? ' (' + link(pages.get(p.plot).title) + ')' : '')).join('\n') + '\n']);
  const loose = pages.all('idea').sort((a, b) => b.at - a.at).map(p => p.body).filter(Boolean);
  if (loose.length) out.push(['Brainstorm.md', loose.join('\n\n---\n\n') + '\n']);
  return out;
}
const CRC = Uint32Array.from({ length: 256 }, (_, n) => { for (let k = 0; k < 8; k++) n = n & 1 ? 0xedb88320 ^ (n >>> 1) : n >>> 1; return n >>> 0; });
/* A plain zip with nothing squeezed. */
export function zip(files) {
  const enc = new TextEncoder(), parts = [], dir = [], d = new Date(), time = d.getHours() << 11 | d.getMinutes() << 5 | d.getSeconds() >> 1, day = d.getFullYear() - 1980 << 9 | d.getMonth() + 1 << 5 | d.getDate();
  let at = 0, size = 0;
  for (const [name, text] of files) {
    const n = enc.encode(name), b = enc.encode(text);
    let c = ~0; for (const x of b) c = CRC[(c ^ x) & 255] ^ (c >>> 8); c = ~c >>> 0;
    const head = (sig, more) => { const h = new DataView(new ArrayBuffer(more ? 46 : 30)); let o = 0; const w = v => { h.setUint16(o, v, true); o += 2; }, l = v => { h.setUint32(o, v, true); o += 4; }; l(sig); if (more) w(20); w(20); w(0x800); w(0); w(time); w(day); l(c); l(b.length); l(b.length); w(n.length); w(0); if (more) { w(0); w(0); w(0); l(0); l(at); } return h.buffer; };
    parts.push(head(0x04034b50), n, b); dir.push(head(0x02014b50, true), n); size += 46 + n.length; at += 30 + n.length + b.length;
  }
  const e = new DataView(new ArrayBuffer(22)); e.setUint32(0, 0x06054b50, true); e.setUint16(8, files.length, true); e.setUint16(10, files.length, true); e.setUint32(12, size, true); e.setUint32(16, at, true);
  return new Blob([...parts, ...dir, e.buffer], { type: 'application/zip' });
}
export async function takeOut(ctx) {
  try { const f = everything(ctx); await saveFile('Metroscape Campaign.zip', zip(f)); toast(f.length + ' files exported. Unzip them into an Obsidian vault.'); } catch (e) { problem(e); }
}
