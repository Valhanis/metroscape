/* Runs before Metroscape on the shared site: checks who is here, connects the
   map to the database, then starts the app. */
import * as fb from '../../vendor/firebase.js?v=20261226193731';
import { config, local } from '../../js/config.js?v=20261226193731';
import { makeFavorites } from '../../js/favorites.js?v=20261226193731';
import { WORDS, joinPart, splitItem, applyChanges } from './words.js?v=20261226193731';

const say = t => { document.getElementById('opening').textContent = t; };
const app = fb.initializeApp(config), auth = fb.getAuth(app), db = fb.getFirestore(app);
if (local) {
  fb.connectAuthEmulator(auth, 'http://127.0.0.1:9099', { disableWarnings: true });
  fb.connectFirestoreEmulator(db, '127.0.0.1', 8080);
}
const at = (...p) => fb.doc(db, ...p), part = (id, k, p) => at('maps', id, 'parts', k + p);
const read = s => { try { return JSON.parse(s.data()?.j || '{}'); } catch (e) { console.error(e); return {}; } };
// store.js waits to hear that what it has came from the server, even when nothing else changed
const SURE = { includeMetadataChanges: true };
const LIMIT = 900000; // one record holds just under 1 MB
const pack = o => { const j = JSON.stringify(o); if (new Blob([j]).size > LIMIT) throw Object.assign(new Error('part too big'), { code: 'quota_exceeded' }); return { j }; };

/* The few calls store.js makes, over Firestore. */
function mapDb(admin) {
  const asCity = d => { const m = read(d); return { id: d.id, exists: d.exists(), data: () => (d.exists() ? m : undefined) }; };
  async function getPart(id, p) {
    const [g, t] = await Promise.all([fb.getDoc(part(id, 'g', p)), fb.getDoc(part(id, 't', p))]);
    return { exists: g.exists() || t.exists(), data: () => ({ items: joinPart(read(g), read(t)) }) };
  }
  return {
    doc(path) {
      const [, id, , p] = path.split('/');
      if (p) return { get: () => getPart(id, p), delete: async () => { const b = fb.writeBatch(db); b.delete(part(id, 'g', p)); b.delete(part(id, 't', p)); await b.commit(); } };
      const ref = at('maps', id);
      return { get: async () => asCity(await fb.getDoc(ref)), set: d => fb.setDoc(ref, pack(d)), delete: () => fb.deleteDoc(ref) };
    },
    collection(path) {
      const [, id] = path.split('/');
      if (!id) return { onSnapshot: (f, no) => fb.onSnapshot(fb.collection(db, 'maps'), SURE, s => f({ docs: s.docs.map(asCity), metadata: s.metadata }), no) };
      const seen = new Map(), made = new Map();
      return { onSnapshot: (f, no) => fb.onSnapshot(fb.collection(db, 'maps', id, 'parts'), SURE, s => {
        const now = new Map(s.docs.map(d => [d.id, d.data().j])), ps = new Set([...now.keys()].map(k => k.slice(1)));
        const docs = [...ps].map(p => {
          const g = now.get('g' + p) || '{}', t = now.get('t' + p) || '{}';
          // an unchanged part stays the same object, so the app can skip it
          if (!made.has(p) || seen.get('g' + p) !== g || seen.get('t' + p) !== t) {
            seen.set('g' + p, g); seen.set('t' + p, t);
            made.set(p, { items: joinPart(JSON.parse(g), JSON.parse(t)) });
          }
          return { id: p, data: () => made.get(p) };
        });
        f({ docs, metadata: s.metadata });
      }, no) };
    },
    /* save changes to one part without undoing what someone else just saved there */
    patch: (id, p, list) => fb.runTransaction(db, async tx => {
      const rg = part(id, 'g', p), rt = part(id, 't', p), G = read(await tx.get(rg)), T = read(await tx.get(rt));
      const w = applyChanges(G, T, list, admin);
      if (w.g) tx.set(rg, pack(G));
      if (w.t) tx.set(rt, pack(T));
      return joinPart(G, T);
    }),
    /* every part of a new city */
    async fill(id, parts) {
      let b = fb.writeBatch(db), size = 0;
      for (const p in parts) {
        const G = {}, T = {};
        for (const k in parts[p]) { const [g, t] = splitItem(parts[p][k]); if (g) G[k] = g; if (t) T[k] = t; }
        for (const [k, o] of [['g', G], ['t', T]]) {
          const d = pack(o);
          if (size + d.j.length > 4e6) { await b.commit(); b = fb.writeBatch(db); size = 0; }
          b.set(part(id, k, p), d); size += d.j.length;
        }
      }
      if (size) await b.commit();
    },
  };
}

/* The public map: one record that says which pieces to load, so visitors never see half of an update. */
async function publish(copy, view) {
  const text = (await window.squeeze(JSON.stringify({ meta: copy.meta, view, ...window.packItems(copy.items) }))).replace(/\n/g, '');
  const ref = at('public', 'map'), old = (await fb.getDoc(ref)).data(), v = Date.now().toString(36), n = Math.ceil(text.length / LIMIT);
  for (let i = 0; i < n; i++) await fb.setDoc(at('public', v + '-' + i), { d: text.slice(i * LIMIT, (i + 1) * LIMIT) });
  await fb.setDoc(ref, { v, n, name: copy.meta.name, at: Date.now() });
  if (old?.v) for (let i = 0; i < old.n; i++) await fb.deleteDoc(at('public', old.v + '-' + i)).catch(() => {});
}
async function unpublish() {
  const ref = at('public', 'map'), old = (await fb.getDoc(ref)).data();
  await fb.deleteDoc(ref);
  if (old?.v) for (let i = 0; i < old.n; i++) await fb.deleteDoc(at('public', old.v + '-' + i)).catch(() => {});
}

/* A portrait kept for the GM alone. An assistant can't open those, so for one there is none. */
const faces = new Map();
function picture(id) {
  if (!faces.has(id)) { const p = fb.getDoc(at('portraits', id)).then(s => s.data()?.data || ''); faces.set(id, p); p.catch(() => faces.delete(id)); }
  return faces.get(id);
}

let begun = false;
fb.onAuthStateChanged(auth, async user => {
  if (begun) { location.reload(); return; }
  if (!user) { say('Sign in on the main page to open the map.'); return; }
  try {
    const role = (await fb.getDoc(at('members', user.email.toLowerCase()))).data()?.role;
    if (role !== 'admin' && role !== 'assistant') { say("This page is for the GMs. The players' map is on the main page."); return; }
    begun = true;
    const favorites = role === 'admin' ? makeFavorites(fb, db, console.error) : null;
    window.METRO = { role, words: WORDS, db: mapDb(role === 'admin'), publish, unpublish, favorites, picture: role === 'admin' ? picture : async () => '' };
    await window.startApp();
    document.getElementById('opening').remove();
  } catch (e) { console.error(e); begun = false; say("Couldn't open the map. Reload the page to try again."); }
});
