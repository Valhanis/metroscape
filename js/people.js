import { $, el, button, form, deleter, toast, problem } from './ui.js?v=20261225065449';

export function people(box, me) {
  const { fb, db } = me, col = fb.collection(db, 'members'), rows = el('div', { class: 'people' });
  box.className = 'plain';
  box.append(...[el('h2', {}, 'People'), el('p', { class: 'dim' }, me.admin ? "Add each person's Google address and pick a role. They can sign in right away." : 'Only the admin can change this list.'),
    me.admin && button('Add Person', () => edit(null), 'main'), rows].filter(Boolean));
  let known = new Set();
  const pick = Object.entries(me.ROLES).reverse();
  function edit(p) {
    const fields = [['name', 'Name', 'text', 60], ['role', 'Role', 'pick', pick]];
    if (!p) fields.unshift(['email', 'Google Address', 'email']);
    form(p ? p.id : 'Add Person', fields, p || {}, async v => {
      const id = p ? p.id : v.email.toLowerCase();
      if (!p && (!id.includes('@') || id.includes('/'))) { toast('Enter a full email address.'); return false; }
      if (!p && known.has(id)) { toast('That address is already on the list.'); return false; }
      await fb.setDoc(fb.doc(col, id), { name: v.name, role: v.role });
    }, p && deleter('Remove', async () => { await fb.deleteDoc(fb.doc(col, p.id)); $('#dlg').close(); }));
  }
  return fb.onSnapshot(col, s => {
    known = new Set(s.docs.map(d => d.id));
    rows.replaceChildren(...s.docs.map(d => ({ id: d.id, ...d.data() })).map(p => el('div', { class: 'person' },
      el('b', {}, p.name || p.id), el('span', { class: 'dim' }, p.id), el('span', {}, me.ROLES[p.role] || 'No role'),
      p.id === me.email ? el('span', { class: 'dim' }, 'You') : me.admin && button('Edit', () => edit(p)))));
  }, problem);
}
