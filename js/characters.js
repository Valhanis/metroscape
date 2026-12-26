/* A player's own characters, and the cards of everyone else's. It reads only what the player has been given: their characters,
   the party's cards and the names on the players' map. */
import { el, button, form, toast, problem, calm } from './ui.js?v=20261226193731';
import { makeHeroes } from './campaign/heroes.js?v=20261226193731';
import { HERO, STATUS } from './campaign/templates.js?v=20261226193731';
import { readFields, askFields, inlineOf } from './campaign/fields.js?v=20261226193731';
import { statView, statEdit, blockOf } from './campaign/stats.js?v=20261226193731';
import { portraitBox } from './campaign/portrait.js?v=20261226193731';
import { cleanTitle, steady } from './campaign/pages.js?v=20261226193731';
import { ageOf } from './campaign/born.js?v=20261226193731';
import { render } from './campaign/markdown.js?v=20261226193731';

const mem = { id: null, tab: 'profile' };
export function characters(box, me) {
  const { fb, db } = me, heroes = makeHeroes(me), who = el('div', { class: 'row bar campbar', hidden: true }), page = el('div', { class: 'pagebox' });
  let party = null, editing = false, keeps = [], drawn = '';
  box.className = 'camp reading'; box.append(who, page);
  const PARTY = 'the party', value = h => k => h.f?.[k] || '';

  const ctx = { me, heroes,
    /* only names on the players' map, and the party's */
    link(name, words) {
      const p = name[0] === '#' ? me.world.get(name.slice(1)) : me.world.find(name), h = !p && heroes.all().find(q => q.name.toLowerCase() === name.toLowerCase());
      if (h) return el('button', { type: 'button', class: 'to person', onclick: () => go(h.id) }, words || h.name);
      return p && !p.hidden ? el('button', { type: 'button', class: 'to ' + p.sort, title: 'Show on the map', onclick: () => me.show(p.id) }, words || p.name) : words || (name[0] === '#' ? '' : name);
    },
    names(q) {
      const t = q.trim().toLowerCase(), had = new Set(), rank = n => n.startsWith(t) ? 0 : n.includes(' ' + t) ? 1 : n.includes(t) ? 2 : 9;
      return [...[...heroes.all(), ...(party || [])].map(h => ({ name: h.name, what: 'The Party' })), ...me.world.list().filter(w => !w.hidden).map(w => ({ name: w.label, what: w.sort === 'place' ? 'On the map' : w.sort === 'person' ? 'Person' : 'Faction' }))].map(n => ({ ...n, r: rank(n.name.toLowerCase()) })).filter(n => n.r < 9 && !had.has(n.name.toLowerCase()) && had.add(n.name.toLowerCase())).sort((a, b) => a.r - b.r || a.name.localeCompare(b.name));
    },
  };
  const leave = () => { const all = Promise.all(keeps.map(f => f())); keeps = []; return all; };
  async function go(id, tab) { await leave(); mem.id = id; if (tab) mem.tab = tab; else editing = false; draw(); page.scrollTop = 0; }

  function sheet(h) {
    const tab = HERO.find(t => t[0] === mem.tab) || HERO[0], v = value(h), body = el('div', { class: 'tabbody' }), others = heroes.owners(h).filter(o => o !== 'you').length, st = STATUS.find(s => s[0] && s[0] === v('@stt'))?.[1], age = ageOf(v('born'), v('died'), h.today, v('@stt'));
    const strip = el('div', { class: 'tabs strip', role: 'group', 'aria-label': 'Parts of this character' }, ...HERO.map(([k, t]) => { const b = button(t, () => go(h.id, k)); b.setAttribute('aria-pressed', String(k === tab[0])); return b; }));
    const rename = () => form('Name', [['name', 'Name', 'text', 120]], { name: h.name }, async d => { const name = cleanTitle(d.name); if (!name) { toast('Give them a name.'); return false; } await heroes.change(h.id, () => ({ name })); });
    page.replaceChildren(el('div', { class: 'leaf entry' }, el('div', { class: 'top' }, portraitBox(ctx, { key: h.id, name: h.name, cat: 'person', hero: h, own: h }, () => {}), el('div', { class: 'names' }, el('small', { class: 'dim' }, 'Your character' + (age ? ', ' + age : '')), el('h2', {}, h.name), v('@r') && el('p', {}, ...inlineOf(ctx, v('@r'))), st && el('p', { class: 'gm' }, st),
      el('div', { class: 'row' }, me.world.get(h.id) && !me.world.get(h.id).hidden && button('Find on Map', () => me.show(h.id)), button('Rename', rename)), el('p', { class: 'lent' }, 'You and your GM can read and edit this' + (others ? ', and so can anyone else who plays them' : '') + '. Other players see only a short card.'))), strip, body));
    const bar = el('div', { class: 'row inkbar' }, button(editing ? 'Done' : 'Edit', async () => { await leave(); editing = !editing; draw(); }, editing ? 'main' : 'line'), editing && el('span', { class: 'dim saved' }, 'Saves as you go.' + (tab[2] ? ' Type [[ to link a name.' : '')));
    body.append(bar);
    if (!tab[2]) {
      if (!editing) return body.append(statView(ctx, h) || el('p', { class: 'dim' }, 'Nothing here yet. This is a simple sheet for now. The full one comes once your GM picks an edition.'));
      const b = blockOf(h); let was = { v: b.v, more: b.more.map(([k, t]) => ({ k, t })) };
      const e = statEdit(ctx, h, async sb => { await heroes.sheet(h.id, sb, was); was = sb; }); keeps.push(e.flush); return body.append(e.node);
    }
    if (editing) {
      const ask = askFields(ctx, tab[2], v, (k, t, was) => heroes.put(h.id, k, t, was), { today: h.today, note: k => ({ '@r': 'The party sees this', '@stt': 'The party sees this', '@pn': 'The party sees this' })[k] });
      keeps.push(...ask.keeps); return body.append(...ask.nodes);
    }
    const all = readFields(ctx, tab[2], v, h.today);
    body.append(...(all.length ? all : [el('p', { class: 'dim' }, 'Nothing here yet. Press Edit to fill it in.')]));
  }
  function cards() {
    const L = (party || []).filter(c => !heroes.get(c.id));
    page.replaceChildren(el('div', { class: 'leaf' }, !heroes.all().length && el('p', { class: 'dim' }, 'You don’t have a character yet. Yours will open here once your GM assigns one to you.'), el('h2', {}, 'The Party'), L.length ? el('div', { class: 'mates' }, ...L.map(c => el('article', { class: 'mate' }, c.thumb ? el('img', { src: c.thumb, alt: '' }) : el('span', { class: 'nopic', 'aria-hidden': 'true' }, c.name[0]), el('div', {}, el('h3', {}, c.name), c.role && el('p', {}, ...inlineOf(ctx, c.role)), c.status && el('p', { class: 'gm' }, STATUS.find(s => s[0] === c.status)?.[1]), c.about && el('div', { class: 'prose' }, ...render(c.about, { link: ctx.link })))))) : el('p', { class: 'dim' }, 'Nobody else has a character yet.')));
  }
  function draw() {
    if (!heroes.ready || !party) return page.replaceChildren(el('p', { class: 'note' }, 'Loading.'));
    const L = heroes.all(), h = mem.id === PARTY ? null : heroes.get(mem.id) || L[0], tabs = [...L.map(q => [q.id, q.name]), [PARTY, 'The Party']];
    keeps = []; drawn = sig();
    who.hidden = !L.length;
    who.replaceChildren(...tabs.map(([id, name]) => { const b = button(name, () => go(id)); b.setAttribute('aria-pressed', String(id === (h?.id || PARTY))); return b; }));
    h ? sheet(h) : cards();
  }
  const sig = () => steady([heroes.all(), party]);
  let gone = false;
  const heard = calm(() => { if (!gone) take(); });
  function take() {
    // Nothing is redrawn under the cursor of somebody typing.
    if (editing && page.querySelector('.ask, .sbedit') && heroes.get(mem.id || heroes.all()[0]?.id)) return;
    if (drawn !== sig()) { const top = page.scrollTop; draw(); page.scrollTop = top; }
  }
  const stop = [heroes.listen(heard), me.world.listen(() => { drawn = ''; heard(); }), fb.onSnapshot(fb.query(fb.collection(db, 'party'), fb.where('shown', '==', true)), s => { party = s.docs.map(d => ({ id: d.id, ...d.data() })).sort((a, b) => a.name.localeCompare(b.name)); heard(); }, e => { party = []; problem(e); heard(); })];
  me.aim = () => { const id = me.take('characters'); if (id) go(id); };
  mem.id = me.take('characters') || mem.id;
  me.world.refresh(); draw();
  return () => { gone = true; leave(); stop.forEach(f => f()); heroes.stop(); };
}
