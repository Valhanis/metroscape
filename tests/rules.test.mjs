// Signs in as each role and tries what it should and shouldn't be able to do.
import { readFileSync } from 'node:fs';
import { initializeTestEnvironment, assertFails, assertSucceeds } from '@firebase/rules-unit-testing';
import { doc, getDoc, setDoc, updateDoc, deleteDoc, getDocs, collection, query, where, writeBatch, setLogLevel } from 'firebase/firestore';

setLogLevel('silent');
const env = await initializeTestEnvironment({
  projectId: 'demo-metroscape',
  firestore: { rules: readFileSync(process.argv[2], 'utf8'), host: '127.0.0.1', port: 8080 },
});
await env.clearFirestore();
const art = (o = {}) => ({ paper: 'P', headline: 'H', byline: '', date: '', body: 'B', released: true, changed: 1, ...o });
const card = (by, who, o = {}) => ({ kind: 'card', title: 'T', text: 't', color: 'paper', x: 10, y: 20, by, who, ...o });
const PIC = 'data:image/webp;base64,AAAA';
const source = (o = {}) => ({ name: 'N', look: 'tabloid', color: '#112233', motto: '', price: '', logo: '', shown: true, at: 1, ...o });
const hero = (o = {}) => ({ owners: [], shown: true, name: 'H', f: { past: 'p' }, changed: 1, ...o });
const hcard = (o = {}) => ({ name: 'H', role: '', status: '', about: '', thumb: '', shown: true, ...o });
await env.withSecurityRulesDisabled(async c => {
  const d = c.firestore();
  await setDoc(doc(d, 'members/admin@x.test'), { role: 'admin' });
  await setDoc(doc(d, 'members/asst@x.test'), { role: 'assistant', name: 'Asst' });
  await setDoc(doc(d, 'members/play@x.test'), { role: 'player', name: 'Play' });
  await setDoc(doc(d, 'members/odd@x.test'), { role: 'owner', name: 'Odd' });
  await setDoc(doc(d, 'articles/out'), art());
  await setDoc(doc(d, 'articles/draft'), art({ released: false }));
  await setDoc(doc(d, 'articles/out/gm/notes'), { text: 'secret' });
  await setDoc(doc(d, 'maps/c'), { j: '{}' });
  for (const p of ['g0', 't0', 'g1', 't1']) await setDoc(doc(d, 'maps/c/parts/' + p), { j: '{}' });
  await setDoc(doc(d, 'public/map'), { v: 'a', n: 1 });
  await setDoc(doc(d, 'board/seed'), card('admin', ''));
  await setDoc(doc(d, 'sources/open'), source());
  await setDoc(doc(d, 'sources/secret'), source({ shown: false }));
  await setDoc(doc(d, 'pictures/seed'), { data: PIC, by: 'admin' });
  await setDoc(doc(d, 'campaign/n'), { kind: 'entry', title: 'N', body: 'secret' });
  await setDoc(doc(d, 'portraits/p'), { data: PIC });
  await setDoc(doc(d, 'members/two@x.test'), { role: 'player', name: 'Two' });
  await setDoc(doc(d, 'heroes/mine'), hero({ owners: ['play@x.test', 'gone@x.test'] }));
  await setDoc(doc(d, 'heroes/theirs'), hero({ owners: ['two@x.test'] }));
  await setDoc(doc(d, 'heroes/nobodys'), hero({ owners: [] }));
  for (const h of ['mine', 'theirs', 'nobodys']) { await setDoc(doc(d, 'heroes/' + h + '/pics/main'), { data: PIC }); await setDoc(doc(d, 'party/' + h), hcard({ shown: h === 'theirs' })); }
  await setDoc(doc(d, 'recaps/r'), { title: 'R', body: 'told' });
  await setDoc(doc(d, 'boards/b1'), { name: 'One', at: 1, by: 'admin' });
  await setDoc(doc(d, 'board/tie'), { kind: 'string', a: 'seed', b: 'x', by: 'admin', who: '' });
});
const as = (uid, email, more = {}) => env.authenticatedContext(uid, { email, email_verified: true, ...more }).firestore();
const db = {
  admin: as('admin', 'admin@x.test'), asst: as('asst', 'asst@x.test'), play: as('play', 'Play@X.test'),
  odd: as('odd', 'odd@x.test'), stranger: as('s', 'stranger@x.test'),
  two: as('two', 'two@x.test'), gone: as('gone', 'gone@x.test'),
  unverified: as('u', 'admin@x.test', { email_verified: false }), out: env.unauthenticatedContext().firestore(),
};
let n = 0, bad = 0;
async function t(name, allowed, run) {
  n++;
  try { await (allowed ? assertSucceeds : assertFails)(run()); }
  catch (e) { bad++; console.log('FAIL', name, '-', String(e.message).split('\n')[0]); }
}
const ALL = Object.keys(db), staff = ['admin', 'asst'], members = [...staff, 'play', 'two'];
for (const r of ALL) {
  const d = db[r], S = staff.includes(r), M = members.includes(r), A = r === 'admin', own = { admin: '', asst: 'Asst', play: 'Play', two: 'Two' }[r] ?? '';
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
  await t(r + ' opens the public map', true, () => getDoc(doc(d, 'public/map')));
  await t(r + ' lists public records', false, () => getDocs(collection(d, 'public')));
  await t(r + ' replaces the public map', A, () => setDoc(doc(d, 'public/map'), { v: 'b', n: 1 }));
  await t(r + ' reads a city', S, () => getDoc(doc(d, 'maps/c')));
  await t(r + ' lists cities', S, () => getDocs(collection(d, 'maps')));
  await t(r + ' changes city settings', A, () => setDoc(doc(d, 'maps/c'), { j: '{"a":1}' }));
  await t(r + ' loads the full map', S, () => getDocs(collection(d, 'maps/c/parts')));
  await t(r + ' edits shapes', A, () => setDoc(doc(d, 'maps/c/parts/g0'), { j: '{"a":1}' }));
  await t(r + ' edits text', S, () => setDoc(doc(d, 'maps/c/parts/t0'), { j: '{"a":1}' }));
  await t(r + ' deletes shapes', A, () => deleteDoc(doc(d, 'maps/c/parts/g1')));
  await t(r + ' deletes text', S, () => deleteDoc(doc(d, 'maps/c/parts/t1')));
  await t(r + ' writes a part under an odd name', false, () => setDoc(doc(d, 'maps/c/parts/t0x'), { j: '{}' }));
  await t(r + ' adds a stray field to a part', false, () => setDoc(doc(d, 'maps/c/parts/t0'), { j: '{}', x: 1 }));
  await t(r + ' deletes a city', false, () => A ? deleteDoc(doc(d, 'maps/c/nope/x')) : deleteDoc(doc(d, 'maps/c')));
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
  await t(r + ' lists boards', M, () => getDocs(collection(d, 'boards')));
  await t(r + ' adds a board', M, () => setDoc(doc(d, 'boards/n' + r), { name: 'New', at: 1, by: r }));
  await t(r + ' adds a board as someone else', false, () => setDoc(doc(d, 'boards/f' + r), { name: 'New', at: 1, by: 'other' }));
  await t(r + ' adds a board with no name', false, () => setDoc(doc(d, 'boards/e' + r), { name: '', at: 1, by: r }));
  await t(r + ' renames a board', M, () => updateDoc(doc(d, 'boards/b1'), { name: 'Two' }));
  await t(r + ' closes a board', M, () => updateDoc(doc(d, 'boards/b1'), { done: 5, doneBy: r }));
  await t(r + ' marks the first board as deleted', S, () => setDoc(doc(d, 'boards/main'), { name: 'Main', at: 0, by: r, done: -1 }));
  await deleteDoc(doc(db.asst, 'boards/main'));
  await t(r + ' closes a board with nonsense', false, () => updateDoc(doc(d, 'boards/b1'), { done: 'x' }));
  await t(r + ' opens it again', M, () => setDoc(doc(d, 'boards/b1'), { name: 'Two', at: 1, by: 'admin' }));
  await t(r + ' deletes own board', S, () => deleteDoc(doc(d, 'boards/n' + r)));
  await t(r + ' stacks, bundles and moves a card', M, () => updateDoc(doc(d, 'board/seed'), { z: -3, g: 'x', board: 'b1' }));
  await t(r + ' gives a card a depth that is not a number', false, () => updateDoc(doc(d, 'board/seed'), { z: 'top' }));
  await t(r + ' recolors string', M, () => updateDoc(doc(d, 'board/tie'), { c: 'blue' }));
  await t(r + ' adds linked photo card', M, () => setDoc(doc(d, 'board/p' + r), card(r, own, { pic: 'seed', links: ['a', 'b'] })));
  await t(r + ' pins a clipping', M, () => setDoc(doc(d, 'board/a' + r), card(r, own, { art: 'out' })));
  await t(r + ' adds too many links', false, () => setDoc(doc(d, 'board/q' + r), card(r, own, { links: Array(13).fill('a') })));
  await t(r + ' reads shown source', M, () => getDoc(doc(d, 'sources/open')));
  await t(r + ' reads hidden source', S, () => getDoc(doc(d, 'sources/secret')));
  await t(r + ' lists every source', S, () => getDocs(collection(d, 'sources')));
  await t(r + ' lists shown sources', M, () => getDocs(query(collection(d, 'sources'), where('shown', '==', true))));
  await t(r + ' writes source', S, () => setDoc(doc(d, 'sources/by-' + r), source({ logo: PIC })));
  await t(r + ' gives a source a web address for a logo', false, () => setDoc(doc(d, 'sources/w-' + r), source({ logo: 'https://x.test/a.png' })));
  await t(r + ' deletes source', S, () => deleteDoc(doc(d, 'sources/by-' + r)));
  await t(r + ' writes article with picture', S, () => setDoc(doc(d, 'articles/pic-' + r), art({ source: 'open', pic: 'seed', caption: 'c', at: 1 })));
  await t(r + ' opens picture', M, () => getDoc(doc(d, 'pictures/seed')));
  await t(r + ' lists pictures', false, () => getDocs(collection(d, 'pictures')));
  await t(r + ' adds picture', M, () => setDoc(doc(d, 'pictures/' + r), { data: PIC, by: r }));
  await t(r + ' adds picture as someone else', false, () => setDoc(doc(d, 'pictures/f' + r), { data: PIC, by: 'other' }));
  await t(r + ' adds something that is not a picture', false, () => setDoc(doc(d, 'pictures/n' + r), { data: 'data:text/html,x', by: r }));
  await t(r + ' adds a huge picture', false, () => setDoc(doc(d, 'pictures/h' + r), { data: PIC + 'A'.repeat(400000), by: r }));
  await t(r + ' replaces a picture', false, () => setDoc(doc(d, 'pictures/seed'), { data: PIC, by: r }));
  await t(r + ' deletes own picture', M, () => deleteDoc(doc(d, 'pictures/' + r)));
  await t(r + ' reads a campaign page', A, () => getDoc(doc(d, 'campaign/n')));
  await t(r + ' lists campaign pages', A, () => getDocs(collection(d, 'campaign')));
  await t(r + ' searches campaign pages', A, () => getDocs(query(collection(d, 'campaign'), where('kind', '==', 'entry'))));
  await t(r + ' writes a campaign page', A, () => setDoc(doc(d, 'campaign/by-' + r), { kind: 'session', title: 'S', no: 1, date: '2026-01-01', body: '', log: '', recap: '', at: 1, changed: 1 }));
  await t(r + ' edits a campaign page', A, () => updateDoc(doc(d, 'campaign/n'), { body: 'still secret' }));
  await t(r + ' adds a stray field to a campaign page', false, () => updateDoc(doc(d, 'campaign/n'), { shown: true }));
  await t(r + ' saves an oversized page', false, () => updateDoc(doc(d, 'campaign/n'), { body: 'x'.repeat(200001) }));
  await t(r + ' turns modules off', A, () => setDoc(doc(d, 'campaign/settings'), { kind: 'settings', off: ['plots'], changed: 1 }));
  await t(r + ' deletes a campaign page', A, () => deleteDoc(doc(d, 'campaign/by-' + r)));
  await t(r + ' opens a portrait', A, () => getDoc(doc(d, 'portraits/p')));
  await t(r + ' adds a portrait', A, () => setDoc(doc(d, 'portraits/by-' + r), { data: PIC }));
  await t(r + ' adds a portrait that is not a picture', false, () => setDoc(doc(d, 'portraits/n-' + r), { data: 'data:text/html,x' }));
  await t(r + ' writes a full entry', A, () => setDoc(doc(d, 'campaign/e-' + r), { kind: 'entry', cat: 'person', title: 'S', map: 'x', folder: '', body: '', f: { wants: 'w' }, pic: 'p', thumb: PIC, rel: [{ t: 'x', r: 'y' }], ranks: [{ i: 'a', up: '' }], kin: [], web: { x: [1, 2] }, at: 1, changed: 1 }));
  await t(r + ' saves a session plan', A, () => setDoc(doc(d, 'campaign/s' + r), { kind: 'session', title: 'S', scenes: [{ id: 'a', t: 'Fight', who: [{ id: 'b', n: 2 }] }], plots: ['p'] }));
  await t(r + ' saves a stat block', A, () => setDoc(doc(d, 'campaign/f' + r), { kind: 'foe', title: 'F', sb: { v: { pl: '6' }, more: [{ k: 'a', t: 'b' }] } }));
  await t(r + ' saves a loose note', A, () => setDoc(doc(d, 'campaign/i' + r), { kind: 'idea', title: '', body: 'b', pin: 1 }));
  await t(r + ' saves a clue', A, () => setDoc(doc(d, 'campaign/c' + r), { kind: 'clue', title: '', body: 'b', plot: 'p', found: { ses: 's', day: '' } }));
  // Characters: 'mine' is assigned to play, 'theirs' to two. 'gone' is assigned one but is no longer a member.
  for (const [h, who] of [['mine', 'play'], ['theirs', 'two'], ['nobodys', '']]) {
    const O = A || r === who, at = h_ => doc(d, 'heroes/' + h + (h_ || '')), n_ = r + ' and ' + h + ': ';
    await t(n_ + 'opens it', O, () => getDoc(at()));
    await t(n_ + 'edits it', O, () => updateDoc(at(), { name: 'New', f: { past: 'q', '@r': 'x' }, sb: { v: { pl: '8' }, more: [] }, changed: 2 }));
    await t(n_ + 'edits it with its card, in one go', O, () => writeBatch(d).update(at(), { name: 'Newer' }).update(doc(d, 'party/' + h), { name: 'Newer' }).commit());
    await t(n_ + 'changes who has it', A, () => updateDoc(at(), { owners: [...(who ? [who + '@x.test'] : []), 'gone@x.test', r + '-friend@x.test'] }));
    await t(n_ + 'takes it over', false, () => updateDoc(at(), { owners: r + '@x.test' }));
    await t(n_ + 'shows it to the others', A, () => updateDoc(at(), { shown: h !== 'mine', today: '2026-01-0' + (1 + ALL.indexOf(r)) }));
    await t(n_ + 'adds a stray field', false, () => updateDoc(at(), { role: 'admin' }));
    await t(n_ + 'empties its name', false, () => updateDoc(at(), { name: '' }));
    await t(n_ + 'opens its picture', O, () => getDoc(at('/pics/main')));
    await t(n_ + 'changes its picture', O, () => setDoc(at('/pics/main'), { data: PIC + 'A' }));
    await t(n_ + 'saves something else as its picture', false, () => setDoc(at('/pics/main'), { data: 'data:text/html,x' }));
    await t(n_ + 'adds a second picture', false, () => setDoc(at('/pics/other'), { data: PIC }));
    await t(n_ + 'edits its card', O, () => updateDoc(doc(d, 'party/' + h), { about: 'a' }));
    await t(n_ + 'flips its card', A, () => updateDoc(doc(d, 'party/' + h), { shown: h !== 'theirs' }));
    if (A) await updateDoc(doc(d, 'party/' + h), { shown: h === 'theirs' });
    await t(n_ + 'reads its card', O || (M && h === 'theirs'), () => getDoc(doc(d, 'party/' + h)));
  }
  await t(r + ' lists every character', A, () => getDocs(collection(d, 'heroes')));
  await t(r + ' lists their own characters', M, () => getDocs(query(collection(d, 'heroes'), where('owners', 'array-contains', r + '@x.test'))));
  await t(r + ' lists somebody else’s characters', A, () => getDocs(query(collection(d, 'heroes'), where('owners', 'array-contains', 'somebody@x.test'))));
  await t(r + ' lists the party', M, () => getDocs(query(collection(d, 'party'), where('shown', '==', true))));
  await t(r + ' lists hidden cards too', A, () => getDocs(collection(d, 'party')));
  await t(r + ' makes a character', A, () => setDoc(doc(d, 'heroes/by-' + r), hero({ owners: [r + '@x.test'] })));
  await t(r + ' makes a card', A, () => setDoc(doc(d, 'party/by-' + r), hcard()));
  await t(r + ' deletes a character', A, () => deleteDoc(doc(d, 'heroes/' + (A ? 'by-admin' : 'mine'))));
  await t(r + ' deletes a card', A, () => deleteDoc(doc(d, 'party/' + (A ? 'by-admin' : 'mine'))));
  await t(r + ' stars a favorite', A, () => setDoc(doc(d, 'campaign/favorites'), { kind: 'settings', title: '', f: { shape: { block: 1 } } }, { merge: true }));
  await t(r + ' reads the favorites', A, () => getDoc(doc(d, 'campaign/favorites')));
  await t(r + ' reads a clue', A, () => getDoc(doc(d, 'campaign/cadmin')));
  await t(r + ' reads a stat block', A, () => getDoc(doc(d, 'campaign/fadmin')));
  await t(r + ' reads recaps', M, () => getDocs(collection(d, 'recaps')));
  await t(r + ' shares a recap', A, () => setDoc(doc(d, 'recaps/by-' + r), { title: 'T', no: 1, date: '', body: 'b', at: 1 }));
  await t(r + ' puts a secret field in a recap', false, () => setDoc(doc(d, 'recaps/z' + r), { title: 'T', body: 'b', log: 'oops' }));
  await t(r + ' takes a recap back', A, () => deleteDoc(doc(d, 'recaps/by-' + r)));
  await t(r + ' lists members', S, () => getDocs(collection(d, 'members')));
  await t(r + ' reads another member', S, () => getDoc(doc(d, 'members/admin@x.test')));
  await t(r + ' adds member', A, () => setDoc(doc(d, 'members/new-' + r + '@x.test'), { role: 'player', name: 'N' }));
  await t(r + ' invents a role', false, () => setDoc(doc(d, 'members/n2@x.test'), { role: 'boss', name: 'N' }));
  await t(r + ' reads unlisted record', false, () => getDoc(doc(d, 'other/x')));
}
await t('player reads own entry', true, () => getDoc(doc(db.play, 'members/play@x.test')));
await t('stranger checks own entry', true, () => getDoc(doc(db.stranger, 'members/stranger@x.test')));
await t('player adds a full-size picture', true, () => setDoc(doc(db.play, 'pictures/full'), { data: PIC + 'A'.repeat(379000), by: 'play' }));
await t('player deletes a picture they did not add', false, () => deleteDoc(doc(db.play, 'pictures/seed')));
await t('assistant deletes any picture', true, () => deleteDoc(doc(db.asst, 'pictures/full')));
await t('player deletes a board they did not make', false, () => deleteDoc(doc(db.play, 'boards/b1')));
await t('assistant deletes any board', true, () => deleteDoc(doc(db.asst, 'boards/b1')));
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
