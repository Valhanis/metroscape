import { el, button, form, problem } from './ui.js?v=20261224213200';

// A stand-in for the real map: two notes that follow the map's rules, to prove the roles before the city moves in.
export function map(box, me) {
  const { fb, db } = me, stops = [];
  box.className = 'plain';
  box.append(el('h2', {}, 'Map'), el('p', { class: 'dim' }, 'The city map will go here. For now these two notes follow its rules.'));
  const note = (title, part, about) => {
    const ref = fb.doc(db, 'maps', 'trial', part, 'note'), text = el('p', { class: 'read' });
    let now = '';
    box.append(el('div', { class: part === 'full' ? 'secret' : 'panel' }, el('b', { class: part === 'full' ? 'gm' : '' }, title), el('p', { class: 'dim' }, about), text,
      me.admin && button('Edit', () => form(title, [['text', 'Note', 'long', 4]], { text: now }, v => fb.setDoc(ref, v)))));
    stops.push(fb.onSnapshot(ref, s => { now = s.data()?.text || ''; text.textContent = now || 'Nothing here yet.'; }, problem));
  };
  note('Player Map', 'player', 'Everyone can see this. Only the admin can change it.');
  if (me.staff) note('Full Map', 'full', 'Players never receive this. Only the admin can change it.');
  return () => stops.forEach(s => s());
}
