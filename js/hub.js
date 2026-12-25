import * as fb from '../vendor/firebase.js?v=20261225070041';
import { config, local } from './config.js?v=20261225070041';
import { $, el, button, problem } from './ui.js?v=20261225070041';
import { articles } from './articles.js?v=20261225070041';
import { board } from './board.js?v=20261225070041';
import { people } from './people.js?v=20261225070041';

const ROLES = { admin: 'Admin', assistant: 'Assistant GM', player: 'Player' };
const version = new URL(import.meta.url).search;
const app = fb.initializeApp(config), auth = fb.getAuth(app), db = fb.getFirestore(app);
if (local) {
  fb.connectAuthEmulator(auth, 'http://127.0.0.1:9099', { disableWarnings: true });
  fb.connectFirestoreEmulator(db, '127.0.0.1', 8080);
  window.hubTest = { fb, auth, db };
}

let stopMe = null, stopTab = null, shown = null, tabs = [], frame = null;
const nav = $('#tabs'), view = $('#view'), here = () => location.hash.slice(1);

function message(...lines) {
  view.replaceChildren(el('div', { class: 'note' }, ...lines.map(l => typeof l === 'string' ? el('p', {}, l) : l)));
}

/* The map stays open behind the other tabs, so coming back to it is instant and nothing half-typed is lost. */
function openMap(page) {
  if (frame?.dataset.page !== page) {
    frame?.remove();
    frame = el('iframe', { title: 'City map', src: page + version, 'data-page': page, allow: 'clipboard-write' });
    $('#mapbox').append(frame);
  }
  $('#mapbox').hidden = false;
  view.hidden = true;
  frame.focus();
}
function closeTab() {
  stopTab?.(); stopTab = null;
  if ($('#dlg').open) $('#dlg').close();
  $('#mapbox').hidden = true;
  view.hidden = false;
}
function open(name) {
  const t = tabs.find(q => q[0].toLowerCase() === name) || tabs[0];
  closeTab();
  [...nav.children].forEach((b, k) => b.setAttribute('aria-pressed', tabs[k] === t));
  if (typeof t[1] === 'string') return openMap(t[1]);
  const box = el('section', {});
  view.replaceChildren(box);
  stopTab = t[1](box, t[2]);
}
addEventListener('hashchange', () => tabs.length && open(here()));

function setTabs(list) {
  tabs = list;
  if (!list.some(t => t[1] === frame?.dataset.page)) { frame?.remove(); frame = null; }
  nav.replaceChildren(...list.map(([t]) => button(t, () => { if (here() === t.toLowerCase()) open(here()); else location.hash = t.toLowerCase(); })));
  nav.hidden = false;
  open(here());
}
const PUBLIC = ['Map', 'app/player.html'];

const signIn = $('#signin');
signIn.onclick = async () => {
  signIn.disabled = true;
  try { await fb.signInWithPopup(auth, new fb.GoogleAuthProvider()); }
  catch (e) { if (!/popup-closed|cancelled-popup/.test(e.code)) problem(e); }
  signIn.disabled = false;
};
$('#signout').onclick = () => fb.signOut(auth).catch(problem);

fb.onAuthStateChanged(auth, user => {
  stopMe?.(); stopMe = null; shown = null;
  $('#signout').hidden = !user;
  signIn.hidden = !!user;
  $('#whoami').textContent = user ? user.email : '';
  if (!user) return setTabs([PUBLIC]);
  const email = user.email.toLowerCase();
  stopMe = fb.onSnapshot(fb.doc(db, 'members', email), snap => {
    if (snap.metadata.hasPendingWrites) return; // Only trust a role the server has confirmed.
    const d = snap.data(), role = d && ROLES[d.role] ? d.role : '', key = role + '|' + (d?.name || '');
    if (key === shown) return;
    shown = key;
    if (!role) {
      $('#whoami').textContent = user.email;
      return setTabs([PUBLIC, ['Campaign', box => {
        box.append(el('div', { class: 'note' }, el('p', {}, "You're signed in as " + user.email + ", but you haven't been added yet."),
          el('p', {}, 'Ask your GM to add that address. This page will open by itself once they do.')));
      }]]);
    }
    $('#whoami').textContent = (d.name || user.email) + ', ' + ROLES[role];
    const staff = role !== 'player', me = { fb, db, uid: user.uid, email, name: d.name || '', role, staff, admin: role === 'admin', ROLES };
    setTabs([staff ? ['Map', 'app/edit.html'] : PUBLIC, ['Newsstand', articles, me], ['Corkboard', board, me], ...(staff ? [['People', people, me]] : [])]);
  }, e => { closeTab(); shown = null; nav.hidden = true; message("Couldn't check your role. Reload the page to try again."); problem(e); });
});
