// Signs in as each role and tries what it should and shouldn't be able to do.
import { readFileSync } from 'node:fs';
import { initializeTestEnvironment, assertFails, assertSucceeds } from '@firebase/rules-unit-testing';
import { doc, getDoc, setDoc, updateDoc, deleteDoc, getDocs, collection, query, where, setLogLevel } from 'firebase/firestore';

setLogLevel('silent');
const env = await initializeTestEnvironment({
  projectId: 'demo-metroscape',
  firestore: { rules: readFileSync(process.argv[2], 'utf8'), host: '127.0.0.1', port: 8080 },
});
await env.clearFirestore();
const art = (o = {}) => ({ paper: 'P', headline: 'H', byline: '', date: '', body: 'B', released: true, changed: 1, ...o });
const card = (by, who, o = {}) => ({ kind: 'card', title: 'T', text: 't', color: 'paper', x: 10, y: 20, by, who, ...o });
await env.withSecurityRulesDisabled(async c => {
  const d = c.firestore();
  await setDoc(doc(d, 'members/admin@x.test'), { role: 'admin' });
  await setDoc(doc(d, 'members/asst@x.test'), { role: 'assistant', name: 'Asst' });
  await setDoc(doc(d, 'members/play@x.test'), { role: 'player', name: 'Play' });
  await setDoc(doc(d, 'members/odd@x.test'), { role: 'owner', name: 'Odd' });
  await setDoc(doc(d, 'articles/out'), art());
  await setDoc(doc(d, 'articles/draft'), art({ released: false }));
  await setDoc(doc(d, 'articles/out/gm/notes'), { text: 'secret' });
  await setDoc(doc(d, 'maps/c/player/a'), { v: 1 });
  await setDoc(doc(d, 'maps/c/full/a'), { v: 1 });
  await setDoc(doc(d, 'board/seed'), card('admin', ''));
});
const as = (uid, email, more = {}) => env.authenticatedContext(uid, { email, email_verified: true, ...more }).firestore();
const db = {
  admin: as('admin', 'admin@x.test'), asst: as('asst', 'asst@x.test'), play: as('play', 'Play@X.test'),
  odd: as('odd', 'odd@x.test'), stranger: as('s', 'stranger@x.test'),
  unverified: as('u', 'admin@x.test', { email_verified: false }), out: env.unauthenticatedContext().firestore(),
};
let n = 0, bad = 0;
async function t(name, allowed, run) {
  n++;
  try { await (allowed ? assertSucceeds : assertFails)(run()); }
  catch (e) { bad++; console.log('FAIL', name, '-', String(e.message).split('\n')[0]); }
}
const ALL = Object.keys(db), staff = ['admin', 'asst'], members = [...staff, 'play'];
for (const r of ALL) {
  const d = db[r], S = staff.includes(r), M = members.includes(r), A = r === 'admin', own = { admin: '', asst: 'Asst', play: 'Play' }[r] ?? '';
  await t(r + ' reads released', M, () => getDoc(doc(d, 'articles/out')));
  await t(r + ' reads draft', S, () => getDoc(doc(d, 'articles/draft')));
  await t(r + ' lists every article', S, () => getDocs(collection(d, 'articles')));
  await t(r + ' lists released', M, () => getDocs(query(collection(d, 'articles'), where('released', '==', true))));
  await t(r + ' reads GM notes', S, () => getDoc(doc(d, 'articles/out/gm/notes')));
  await t(r + ' lists GM notes', S, () => getDocs(collection(d, 'articles/out/gm')));
  await t(r + ' writes GM notes', S, () => setDoc(doc(d, 'articles/out/gm/notes'), { text: 'x' }));
  await t(r + ' writes article', S, () => setDoc(doc(d, 'articles/by-' + r), art()));
  await t(r + ' edits article', S, () => updateDoc(doc(d, 'articles/out'), { body: 'new' }));
  await t(r + ' releases draft', S, () => updateDoc(doc(d, 'articles/draft'), { released: false, body: 'x' }));
  await t(r + ' puts secret field in article', false, () => setDoc(doc(d, 'articles/z' + r), art({ gm: 'oops' })));
  await t(r + ' reads player map', M, () => getDoc(doc(d, 'maps/c/player/a')));
  await t(r + ' reads full map', S, () => getDoc(doc(d, 'maps/c/full/a')));
  await t(r + ' edits player map', A, () => setDoc(doc(d, 'maps/c/player/a'), { v: 2 }));
  await t(r + ' edits full map', A, () => setDoc(doc(d, 'maps/c/full/a'), { v: 2 }));
  await t(r + ' lists board', M, () => getDocs(collection(d, 'board')));
  await t(r + ' adds card', M, () => setDoc(doc(d, 'board/c' + r), card(r, own)));
  await t(r + ' adds card as someone else', false, () => setDoc(doc(d, 'board/f' + r), card('other', own)));
  await t(r + ' adds card under a false name', false, () => setDoc(doc(d, 'board/g' + r), card(r, 'Nobody')));
  await t(r + ' adds oversized card', false, () => setDoc(doc(d, 'board/h' + r), card(r, own, { text: 'x'.repeat(4001) })));
  await t(r + ' moves card', M, () => updateDoc(doc(d, 'board/seed'), { x: 99 }));
  await t(r + ' throws card off board', false, () => updateDoc(doc(d, 'board/seed'), { x: -5 }));
  await t(r + ' changes who made a card', false, () => updateDoc(doc(d, 'board/seed'), { by: 'zz' }));
  await t(r + ' ties string', M, () => setDoc(doc(d, 'board/s' + r), { kind: 'string', a: 'seed', b: 'c' + r, by: r, who: own }));
  await t(r + ' removes string', M, () => deleteDoc(doc(d, 'board/s' + r)));
  await t(r + ' lists members', S, () => getDocs(collection(d, 'members')));
  await t(r + ' reads another member', S, () => getDoc(doc(d, 'members/admin@x.test')));
  await t(r + ' adds member', A, () => setDoc(doc(d, 'members/new-' + r + '@x.test'), { role: 'player', name: 'N' }));
  await t(r + ' invents a role', false, () => setDoc(doc(d, 'members/n2@x.test'), { role: 'boss', name: 'N' }));
  await t(r + ' reads unlisted record', false, () => getDoc(doc(d, 'other/x')));
}
await t('player reads own entry', true, () => getDoc(doc(db.play, 'members/play@x.test')));
await t('stranger checks own entry', true, () => getDoc(doc(db.stranger, 'members/stranger@x.test')));
await t('player promotes self', false, () => setDoc(doc(db.play, 'members/play@x.test'), { role: 'admin', name: 'Play' }));
await t('assistant promotes self', false, () => setDoc(doc(db.asst, 'members/asst@x.test'), { role: 'admin', name: 'Asst' }));
await t('stranger adds self', false, () => setDoc(doc(db.stranger, 'members/stranger@x.test'), { role: 'player', name: 'S' }));
await t('admin demotes self', false, () => setDoc(doc(db.admin, 'members/admin@x.test'), { role: 'player', name: '' }));
await t('admin removes self', false, () => deleteDoc(doc(db.admin, 'members/admin@x.test')));
await t('admin changes a role', true, () => setDoc(doc(db.admin, 'members/play@x.test'), { role: 'assistant', name: 'Play' }));
await t('new role works at once', true, () => getDoc(doc(db.play, 'articles/draft')));
await t('admin removes a member', true, () => deleteDoc(doc(db.admin, 'members/play@x.test')));
await t('removed member is out at once', false, () => getDoc(doc(db.play, 'articles/out')));
console.log(n - bad + ' of ' + n + ' passed');
await env.cleanup();
process.exit(bad ? 1 : 0);
