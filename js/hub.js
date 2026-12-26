import * as fb from '../vendor/firebase.js?v=20261226143658';
import { config, local, extras } from './config.js?v=20261226143658';
import { $, el, button, toast, problem } from './ui.js?v=20261226143658';
import { articles } from './articles.js?v=20261226143658';
import { board } from './board.js?v=20261226143658';
import { people } from './people.js?v=20261226143658';
import { makeBoards } from './boards.js?v=20261226143658';
import { makeDesk } from './desk.js?v=20261226143658';
import { sound, soundControl, warmSounds } from './sound.js?v=20261226143658';
import { makeWorld } from './world.js?v=20261226143658';

const ROLES = { admin: 'Admin', assistant: 'Assistant GM', player: 'Player' };
const version = new URL(import.meta.url).search;
const app = fb.initializeApp(config), auth = fb.getAuth(app), db = fb.getFirestore(app);
if (local) {
  fb.connectAuthEmulator(auth, 'http://127.0.0.1:9099', { disableWarnings: true });
  fb.connectFirestoreEmulator(db, '127.0.0.1', 8080);
  window.hubTest = { fb, auth, db };
}

let stopMe = null, stopTab = null, shown = null, tabs = [], frame = null, me = null;
const nav = $('#tabs'), view = $('#view'), here = () => location.hash.slice(1);

function message(...lines) {
  view.replaceChildren(el('div', { class: 'note' }, ...lines.map(l => typeof l === 'string' ? el('p', {}, l) : l)));
}

/* The map stays open behind the other tabs, so coming back to it is instant and nothing half-typed is lost. */
function loadMap(page) {
  if (frame?.dataset.page === page) return;
  frame?.remove();
  frame = el('iframe', { title: 'City map', src: page + version, 'data-page': page, allow: 'clipboard-write' });
  $('#mapbox').append(frame);
}
function openMap(page) {
  loadMap(page);
  $('#mapbox').hidden = false;
  $('#mapbox').classList.remove('behind');
  view.hidden = true;
  frame.focus();
}
/* The running map, once it has a city. Links need its names, so it can load out of sight behind another tab. */
async function mapApp(page) {
  if (!frame) { $('#mapbox').classList.add('behind'); $('#mapbox').hidden = false; }
  loadMap(page);
  const f = frame;
  for (let i = 0; i < 300 && frame === f; i++) {
    const a = f.contentWindow?.__app;
    if (a?.store.ready && a.M.items.size) break;
    await new Promise(r => setTimeout(r, 100));
  }
  if ($('#mapbox').classList.contains('behind')) { $('#mapbox').classList.remove('behind'); $('#mapbox').hidden = true; }
  return frame === f ? f.contentWindow?.__app : null;
}
/* The map next to the page, for tabs that ask for it. */
async function dock(on, page) {
  document.body.classList.toggle('split', on);
  if (!on) { if (!$('#mapbox').classList.contains('behind')) $('#mapbox').hidden = !view.hidden; return; }
  loadMap(page);
  $('#mapbox').hidden = false; $('#mapbox').classList.remove('behind');
  await mapApp(page);
}
/* A part that can be turned off loads only when it's opened, so a fault in it can't stop the rest of the site. */
const later = (file, name) => (box, who) => {
  let stop = null, left = false;
  box.append(el('p', { class: 'note' }, 'Loading.'));
  import(file + version).then(m => { if (left) return; box.replaceChildren(); stop = m[name](box, who); }).catch(e => { box.replaceChildren(el('p', { class: 'note' }, "This part couldn't load. Reload the page to try again.")); console.error(e); });
  return () => { left = true; stop?.(); };
};
function closeTab() {
  if (me) me.aim = null;
  document.body.classList.remove('split');
  stopTab?.(); stopTab = null;
  if ($('#dlg').open) $('#dlg').close();
  if (!$('#mapbox').classList.contains('behind')) $('#mapbox').hidden = true;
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
addEventListener('hashchange', () => {
  if (!tabs.length) return;
  const at = () => [...nav.children].findIndex(b => b.getAttribute('aria-pressed') === 'true'), was = at();
  open(here());
  if (at() !== was) sound('folder');
});
// The map runs in its own frame and asks for its sounds here.
window.mapSound = name => sound(name);

function setTabs(list) {
  tabs = list;
  finder?.then(f => f?.stop()); finder = null; looker.hidden = false; ready();
  if (!list.some(t => t[1] === frame?.dataset.page)) { frame?.remove(); frame = null; }
  nav.replaceChildren(...list.map(([t]) => button(t, () => { if (here() === t.toLowerCase()) open(here()); else location.hash = t.toLowerCase(); })));
  nav.hidden = false;
  volume.hidden = list.length < 2; // the public map on its own makes no sound
  if (!volume.hidden && !warm) { warm = true; warmSounds(); }
  open(here());
}
const PUBLIC = ['Map', 'app/player.html'];
/* Shows something on the map, whatever tab is open. */
const shower = page => async id => {
  if (here() !== 'map') location.hash = 'map';
  const a = await mapApp(page);
  await new Promise(r => setTimeout(r, 120)); // let it take its full size again first
  const i = a?.M.items.get(id);
  if (i) a.goTo(i); else toast("That isn't on this map any more.");
};
/* somebody who isn't signed in, or hasn't been added: they have the players' map and nothing else */
const visitor = { city: () => mapApp(PUBLIC[1]), show: shower(PUBLIC[1]) };

/* Search Everything. Its file is fetched ahead of time, so the window can open the moment it's asked for. */
let finder = null;
const looker = button('Search', () => window.searchAll()), ready = () => finder ||= import('./search.js' + version).then(m => m.makeSearch(me || visitor)).catch(e => { console.error(e); finder = null; });
looker.title = 'Search everything (\\)'; looker.hidden = true;
$('#whoami').before(looker);
window.searchAll = () => ready().then(f => { if (!f) toast('Search couldn’t load. Reload the page to try again.'); else if (!$('dialog[open]')) f.open(); });
addEventListener('keydown', ev => {
  const typing = ev.target.isContentEditable || /TEXTAREA|SELECT/.test(ev.target.tagName) || ev.target.tagName === 'INPUT' && !/range|checkbox|radio|color|file/.test(ev.target.type), cmd = ev.ctrlKey || ev.metaKey;
  if (nav.hidden || $('dialog[open]') || !(cmd ? ev.key.toLowerCase() === 'k' : ev.key === '\\' && !typing)) return;
  ev.preventDefault(); window.searchAll();
});

const volume = soundControl();
let warm = false;
volume.hidden = true;
$('#whoami').before(volume);

const signIn = $('#signin');
signIn.onclick = async () => {
  signIn.disabled = true;
  try { await fb.signInWithPopup(auth, new fb.GoogleAuthProvider()); }
  catch (e) { if (!/popup-closed|cancelled-popup/.test(e.code)) problem(e); }
  signIn.disabled = false;
};
$('#signout').onclick = () => fb.signOut(auth).catch(problem);

fb.onAuthStateChanged(auth, user => {
  stopMe?.(); stopMe = null; shown = null; me?.desk.stop(); me?.boards.stop(); me = null;
  $('#signout').hidden = !user;
  signIn.hidden = !!user;
  $('#whoami').textContent = user ? user.email : '';
  if (!user) return setTabs([PUBLIC]);
  const email = user.email.toLowerCase();
  stopMe = fb.onSnapshot(fb.doc(db, 'members', email), snap => {
    if (snap.metadata.hasPendingWrites) return; // Only trust a role the server has confirmed.
    const d = snap.data(), role = d && ROLES[d.role] ? d.role : '', key = role + '|' + (d?.name || '');
    if (key === shown) return;
    shown = key; me?.desk.stop(); me?.boards.stop(); me = null;
    if (!role) {
      $('#whoami').textContent = user.email;
      return setTabs([PUBLIC, ['Campaign', box => {
        box.append(el('div', { class: 'note' }, el('p', {}, "You're signed in as " + user.email + ", but you haven't been added yet."),
          el('p', {}, 'Ask your GM to add that address. This page will open by itself once they do.')));
      }]]);
    }
    $('#whoami').textContent = (d.name || user.email) + ', ' + ROLES[role];
    const staff = role !== 'player', page = staff ? 'app/edit.html' : PUBLIC[1];
    me = { fb, db, uid: user.uid, email, name: d.name || '', role, staff, admin: role === 'admin', ROLES };
    me.desk = makeDesk(me);
    me.boards = makeBoards(me);
    me.world = makeWorld(staff, () => mapApp(page));
    me.go = tab => { location.hash = tab; };
    me.city = () => mapApp(page);
    me.dock = on => dock(on, page);
    me.show = shower(page);
    /* Opens a tab at one thing in it. Each tab says what it can be asked for, takes it with me.take when it opens, and sets me.aim to be told while it's open. */
    me.visit = (tab, goal) => { me.goal = { tab, goal }; if (here() === tab && me.aim) me.aim(); else me.go(tab); };
    me.take = tab => { if (me.goal?.tab !== tab) return null; const g = me.goal.goal; me.goal = null; return g; };
    me.tab = here;
    // The map's Lore buttons look for this. Without it they don't show.
    const manager = extras.campaign && role === 'admin';
    window.openLore = manager ? id => me.visit('campaign', { sort: 'entry', id }) : null;
    // The map calls this when somebody is deleted there, or brought back, so the rest of what is kept about them goes the same way.
    window.loreGone = manager ? (ids, back) => { const who = me; return who.losing = import('./campaign/remove.js' + version).then(m => m.lose(who, ids, back)).then(() => who.world.refresh()).catch(e => { problem(e); throw e; }); } : null;
    setTabs([staff ? ['Map', 'app/edit.html'] : PUBLIC, ['Newsstand', articles, me], ['Corkboard', board, me], ...(extras.campaign ? [['Casebook', later('./casebook.js', 'casebook'), me], ...(role !== 'admin' ? [['Characters', later('./characters.js', 'characters'), me]] : [])] : []), ...(manager ? [['Campaign', later('./campaign/index.js', 'campaign'), me]] : []), ...(staff ? [['People', people, me]] : [])]);
  }, e => { closeTab(); shown = null; nav.hidden = true; message("Couldn't check your role. Reload the page to try again."); problem(e); });
});
