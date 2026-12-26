/* How the news and its links look, wherever they appear. */
import { el } from './ui.js?v=20261226195417';
import { picture } from './pictures.js?v=20261226195417';

export const LOOKS = [['broadsheet', 'Broadsheet'], ['tabloid', 'Tabloid'], ['bulletin', 'TV or radio bulletin'], ['typed', 'Underground sheet']];
export const lookOf = s => 'look ' + (LOOKS.some(l => l[0] === s.look) ? s.look : 'broadsheet');
export const colorOf = s => /^#[0-9a-f]{6}$/i.test(s.color || '') ? s.color : '#5b1f1a';
export const masthead = s => s.logo ? el('img', { class: 'logo', src: s.logo, alt: s.name }) : el('span', { class: 'name' }, s.name || 'Untitled Paper');

/* A picture that fills in when it arrives. */
export function photo(me, id, alt = '') {
  const i = el('img', { alt, draggable: 'false' });
  picture(me, id).then(src => { if (src) i.src = src; }).catch(e => console.error(e));
  return i;
}

const NS = 'http://www.w3.org/2000/svg', SHAPES = {
  place: 'M7 13C3 8.500 2.500 6.500 2.500 5a4.500 4.500 0 0 1 9 0C11.500 6.500 11 8.500 7 13z',
  person: 'M7 1a3 3 0 1 1 0 6 3 3 0 0 1 0-6zM1 13.500c0-4 2-5.500 6-5.500s6 1.500 6 5.500z',
  faction: 'M2 1h1.500v12.500H2zM4.500 2H13l-2.500 3L13 8H4.500z',
};
export function mark(sort) {
  const s = document.createElementNS(NS, 'svg'), p = document.createElementNS(NS, 'path');
  s.setAttribute('viewBox', '0 0 14 14'); s.setAttribute('class', 'mark'); p.setAttribute('d', SHAPES[sort]); s.append(p);
  return s;
}
/* A link chip, or nothing if this person shouldn't know about it. */
export function chip(me, id) {
  const p = me.world.get(id);
  if (!p || p.hidden && !me.desk.staff) return null;
  return el('button', { type: 'button', class: 'chip' + (p.hidden ? ' unseen' : ''), title: p.hidden ? "Not on the players' map, so players don't see this link" : 'Show on the map', onclick: () => me.show(p.id) }, mark(p.sort), p.name + (p.hidden ? ' (hidden)' : ''));
}

const LINK = /\[\[([^\[\]|]+)(?:\|([^\[\]|]+))?\]\]/g;
export const unlinked = t => String(t || '').replace(LINK, (m, name, words) => words || name);
/* GMs type [[City Hall]] or [[City Hall|the mayor's office]]. It is stored as [[#id|words]], so
   the name of something hidden never travels with the story, and a link survives a new name. */
export function toStored(me, t) {
  const lost = [];
  const text = t.replace(LINK, (m, name, words) => {
    if (name[0] === '#') return m;
    const p = me.world.find(name), to = words ? me.world.forLink(p, name, words) : p;
    if (!p) { lost.push(name); return words || name; }
    return to ? '[[#' + to.link + '|' + (words || to.name) + ']]' : words;
  });
  return { text, lost };
}
export const toTyped = (me, t) => String(t || '').replace(LINK, (m, name, words) => {
  const p = name[0] === '#' && me.world.get(name.slice(1));
  return !p ? m : words === p.label ? '[[' + p.label + ']]' : '[[' + p.label + '|' + words + ']]';
});
/* The words of a story, with links to whatever this person's map has. */
export function linked(me, t) {
  const out = []; let at = 0;
  for (const m of t.matchAll(LINK)) {
    out.push(t.slice(at, m.index)); at = m.index + m[0].length;
    const p = m[1][0] === '#' && me.world.get(m[1].slice(1)), words = m[2] || m[1];
    if (!p || p.hidden && !me.desk.staff) out.push(words);
    else out.push(el('button', { type: 'button', class: 'go' + (p.hidden ? ' unseen' : ''), title: p.hidden ? "Not on the players' map, so players see plain text" : 'Show on the map', onclick: () => me.show(p.id) }, words));
  }
  out.push(t.slice(at));
  return out;
}
export const paragraphs = t => String(t || '').split(/\n\s*\n/).filter(p => p.trim());

/* GM or Player, for checking what players get. */
export function viewAs(me, done) {
  if (!me.staff) return [];
  const b = (label, on) => el('button', { type: 'button', class: 'line', 'aria-pressed': String(me.desk.asPlayer === on), onclick: () => { me.desk.asPlayer = on; done(); } }, label);
  return [el('span', { class: 'gap' }), el('span', { class: 'dim' }, 'View as'), b('GM', false), b('Player', true)];
}
