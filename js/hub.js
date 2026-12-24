import * as fb from '../vendor/firebase.js?v=20261224213200';
import { config } from './config.js?v=20261224213200';
import { $, el, button, problem } from './ui.js?v=20261224213200';
import { articles } from './articles.js?v=20261224213200';
import { board } from './board.js?v=20261224213200';
import { people } from './people.js?v=20261224213200';
import { map } from './map.js?v=20261224213200';

const ROLES = { admin: 'Admin', assistant: 'Assistant GM', player: 'Player' };
const local = ['localhost', '127.0.0.1'].includes(location.hostname);
// A copy running on your own computer uses the practice emulator, never the real data.
const cfg = local ? { apiKey: 'demo', projectId: 'demo-metroscape', authDomain: 'localhost' } : config;

if (!cfg) message('Under construction.');
else start();

function message(...lines) {
  $('#view').replaceChildren(el('div', { class: 'note' }, ...lines.map(l => typeof l === 'string' ? el('p', {}, l) : l)));
}

function start() {
  const app = fb.initializeApp(cfg), auth = fb.getAuth(app), db = fb.getFirestore(app);
  if (local) {
    fb.connectAuthEmulator(auth, 'http://127.0.0.1:9099', { disableWarnings: true });
    fb.connectFirestoreEmulator(db, '127.0.0.1', 8080);
    window.hubTest = { fb, auth, db };
  }
  let stopMe = null, stopTab = null, shown = '';

  const close = () => { stopTab?.(); stopTab = null; if ($('#dlg').open) $('#dlg').close(); };
  $('#signout').onclick = () => fb.signOut(auth).catch(problem);

  fb.onAuthStateChanged(auth, user => {
    stopMe?.(); stopMe = null; close(); shown = '';
    $('#tabs').hidden = true;
    $('#signout').hidden = !user;
    $('#whoami').textContent = user ? user.email : '';
    if (!user) return signInPage();
    message('Checking your role.');
    stopMe = fb.onSnapshot(fb.doc(db, 'members', user.email.toLowerCase()), snap => {
      if (snap.metadata.hasPendingWrites) return; // Only trust a role the server has confirmed.
      const d = snap.data();
      const role = d && ROLES[d.role] ? d.role : '';
      const key = role + '|' + (d?.name || '');
      if (key === shown) return;
      shown = key; close();
      if (!role) {
        $('#tabs').hidden = true;
        $('#whoami').textContent = user.email;
        return message("You're signed in as " + user.email + ", but you haven't been added yet.", 'Ask your GM to add that address. This page will open by itself once they do.');
      }
      $('#whoami').textContent = (d.name || user.email) + ', ' + ROLES[role];
      const staff = role !== 'player';
      openHub({ fb, db, uid: user.uid, email: user.email.toLowerCase(), name: d.name || '', role, staff, admin: role === 'admin', ROLES });
    }, e => { close(); shown = ''; $('#tabs').hidden = true; message("Couldn't check your role. Reload the page to try again."); problem(e); });
  });

  function signInPage() {
    const go = button('Sign In with Google', async () => {
      go.disabled = true;
      try { await fb.signInWithPopup(auth, new fb.GoogleAuthProvider()); }
      catch (e) { if (!/popup-closed|cancelled-popup/.test(e.code)) problem(e); }
      go.disabled = false;
    }, 'main');
    message('Sign in to open the city.', go);
  }

  function openHub(me) {
    const tabs = [['Newsstand', articles], ['Corkboard', board], ['Map', map]];
    if (me.staff) tabs.push(['People', people]);
    const nav = $('#tabs');
    const open = i => {
      close();
      [...nav.children].forEach((b, k) => b.setAttribute('aria-pressed', k === i));
      const box = el('section', {});
      $('#view').replaceChildren(box);
      stopTab = tabs[i][1](box, me);
    };
    nav.replaceChildren(...tabs.map(([t], i) => button(t, () => open(i))));
    nav.hidden = false;
    open(0);
  }
}
