/* Giving players their characters. */
import { $, el, button, form, toast, problem } from '../ui.js?v=20261225144341';

const HAND = 'Share what I’ve already written: profile, looks, backstory, picture and stat block. Secrets, table notes and my own notes always stay with me';
const reach = (app, id) => app?.M.items.get(id);
/* what the GM has on somebody, from the page or from the database if no pages are open here */
async function pageOf(me, id) {
  const { fb, db } = me;
  return new Promise((yes, no) => { const stop = fb.onSnapshot(fb.query(fb.collection(db, 'campaign'), fb.where('map', '==', id)), s => { const d = s.docs[0]; yes(d && { id: d.id, ...d.data() }); setTimeout(() => stop()); }, no); });
}
/* A new character for one player: a name nobody has yet, or a person who is already in the almanac. */
export function addFor(me, heroes, [email, name]) {
  const spot = t => me.world.list().find(w => w.sort === 'person' && w.label.toLowerCase() === t.trim().toLowerCase());
  const i = form('Character for ' + name, [['name', 'Name', 'text', 120], ['r', 'In a Few Words (Optional)', 'text', 200], ['hand', HAND, 'check'], ['shown', 'The other players can see a card for this character', 'check']], { shown: true }, async v => {
    if (!v.name) { toast('Give the character a name.'); return false; }
    const app = await me.city(), old = spot(v.name);
    if (old && heroes.get(old.id)) { const h = heroes.get(old.id); if (!h.owners.includes(email)) await heroes.share(h.id, [...h.owners, email], h.shown || v.shown); return; }
    let id = old?.id;
    if (!id) { id = app?.make('person', { n: v.name, ...(v.r ? { r: v.r } : {}), gm: v.shown ? undefined : 1 }); if (!id) { toast('The map hasn’t loaded yet. Try again in a moment.'); return false; } }
    await heroes.create({ ...reach(app, id) }, [email], old && await pageOf(me, id), old && v.hand);
    await me.world.refresh();
    toast(v.name + ' is ready for ' + name + '.');
  }), row = k => i[k].closest('label'), hint = el('p', { class: 'dim' });
  const names = el('datalist', { id: 'cast' });
  const look = () => { const old = spot(i.name.value), had = old && heroes.get(old.id); row('hand').hidden = !old || !!had; row('r').hidden = row('shown').hidden = !!old; hint.textContent = had ? 'Already a player’s character. ' + name + ' will share it.' : old ? 'This person is already in your Almanac. They get a character sheet, and ' + name + ' can open them and edit them.' : 'Type a new name, or pick somebody who is already in your Almanac.'; };
  i.name.setAttribute('list', 'cast'); i.name.addEventListener('input', look); row('name').after(names, hint); look(); i.name.focus();
  me.world.refresh().then(() => { names.replaceChildren(...me.world.list().filter(w => w.sort === 'person').map(w => el('option', { value: w.label }))); look(); });
}
/* Who plays somebody. o: { item: the person on the map, hero: if already a character, page, release(): makes them ordinary again } */
export function shareWith(me, heroes, { item, hero, page, release }) {
  const M = heroes.members(), F = M.map(([id, name, role]) => ['m:' + id, name + (role === 'player' ? '' : ' (' + me.ROLES[role] + ')'), 'check']);
  if (!M.length) return toast('Add a player on the People tab first.');
  if (!hero) F.push(['hand', HAND, 'check']);
  const back = release && button('Make an Ordinary Person', async () => { if (!back.dataset.sure) { back.dataset.sure = 1; back.textContent = 'Click Again to Confirm'; return; } try { await release(); $('#dlg').close(); } catch (e) { problem(e); } }, 'line danger');
  const i = form('Who Plays ' + (hero?.name || item.n) + '?', F, Object.fromEntries((hero?.owners || []).map(o => ['m:' + o, true])), async v => {
    const kept = (hero?.owners || []).filter(o => !M.some(m => m[0] === o)), owners = [...kept, ...M.filter(m => v['m:' + m[0]]).map(m => m[0])];
    if (hero) return void await heroes.share(hero.id, owners, !item?.gm);
    if (!owners.length) { toast('Pick at least one player.'); return false; }
    await heroes.create({ ...item }, owners, page, v.hand);
  }, back);
  $('#dlg h2').after(el('p', { class: 'dim' }, hero ? 'Everyone ticked can open and edit this character. With nobody ticked, only you can, and nothing is lost.' : 'Everyone ticked can open this person and edit them, on a character sheet of their own.'));
  return i;
}
