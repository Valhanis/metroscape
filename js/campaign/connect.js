/* Where Oracle's services are set up and tested. */
import { $, el, button, toast, deleter } from '../ui.js?v=20261226195417';
import { services, KINDS, kindOf, cleanUrl, models, ask, wordsIn, tryTools, Refused } from './services.js?v=20261226195417';

const STATE = { all: 'Ready for everything', read: 'Chat and reading', chat: 'Chat only' };
let running = null;
const halt = () => { running?.abort(); running = null; };

/* done() runs once the window is closed */
export function connect(done) {
  const dlg = $('#dlg');
  dlg.addEventListener('close', () => { halt(); done?.(); }, { once: true });
  list();
  dlg.showModal();
}
function list() {
  halt();
  const L = services.all();
  $('#dlg').replaceChildren(el('h2', {}, 'Oracle’s Services'),
    el('p', {}, 'These are the language models Oracle can use. You choose between them in her panel.'),
    ...(L.length ? L.map(s => el('button', { type: 'button', class: 'service', onclick: () => edit(s) }, el('b', {}, s.name), el('small', {}, [s.model || 'No model chosen', STATE[s.tested] || 'Not tested'].join(', ')))) : [el('p', { class: 'dim' }, 'No services yet.')]),
    el('div', { class: 'row' }, button('Add a Service', () => edit(null), 'main'), button('Close', () => $('#dlg').close())));
}
function edit(was) {
  halt();
  const id = was?.id || crypto.randomUUID(), start = was ? kindOf(was.url) : 'hapuppy';
  const pick = el('select', {}, ...Object.entries(KINDS).map(([k, [n]]) => el('option', { value: k }, n))), hint = el('p', { class: 'dim' });
  const box = (value, more) => el('input', { value, autocomplete: 'off', spellcheck: 'false', autocapitalize: 'none', ...more });
  const name = box(was?.name ?? KINDS[start][0], { maxlength: 60 }), url = box(was?.url ?? KINDS[start][1], { inputmode: 'url', maxlength: 300 }), key = box(was?.key ?? '', { type: 'password', autocomplete: 'new-password', maxlength: 500 }), model = box(was?.model ?? '', { list: 'oraclemodels', maxlength: 200 });
  const offered = el('datalist', { id: 'oraclemodels' }), out = el('div', { class: 'testing', role: 'status' });
  const row = (label, node) => el('label', {}, el('span', {}, label), node);
  pick.value = start;
  const say = () => { hint.textContent = KINDS[pick.value][2]; };
  pick.onchange = () => {
    // Only what the last choice filled in is replaced, never something typed by hand.
    if (Object.values(KINDS).some(k => k[0] === name.value) || !name.value) name.value = KINDS[pick.value][0];
    url.value = KINDS[pick.value][1]; offered.replaceChildren(); say();
  };
  say();

  /* What has been typed, saved. A test that passed only counts for the same address, model and key. */
  function keep() {
    const s = { id, name: name.value.trim() || 'Service', url: cleanUrl(url.value), model: model.value.trim(), key: key.value.trim() }, old = services.get(id);
    if (old?.shy) s.shy = 1;
    if (old?.tested && ['url', 'model', 'key'].every(k => old[k] === s[k])) s.tested = old.tested;
    try { services.put(s); } catch { throw new Refused('This browser won’t keep anything for this site, so the service can’t be saved here.'); }
    url.value = s.url;
    return s;
  }
  const line = (mark, text) => { const p = el('p', { class: mark }, text); out.append(p); return p; };
  const turn = (p, mark, text) => { p.className = mark; p.textContent = text; };
  const buttons = [];
  /* Runs one check at a time, with a way to stop it. */
  async function run(work) {
    halt();
    const mine = running = new AbortController(), stop = button('Stop', halt);
    out.replaceChildren(); buttons.forEach(b => { b.disabled = true; });
    out.after(stop);
    try { await work(mine.signal); }
    catch (e) {
      const p = out.querySelector('.wait') || line('wait', '');
      if (mine.signal.aborted) turn(p, 'dim', 'Stopped.');
      else if (e instanceof Refused) turn(p, 'bad', e.message);
      else { turn(p, 'bad', 'Something went wrong in Metroscape itself. Reload the page and try again.'); console.error(e); }
    }
    stop.remove(); buttons.forEach(b => { b.disabled = false; });
    if (running === mine) running = null;
  }
  const test = () => run(async signal => {
    const s = keep();
    if (!s.model) throw new Refused('Choose a model first. Find Models lists what the service offers.');
    const done = tested => { const now = services.get(id); if (now) services.put({ ...now, tested }); };
    const first = line('wait', 'Saying hello. A local model can take a while to load.'), from = Date.now();
    const said = wordsIn(await ask(s, [{ role: 'user', content: 'Say hello in one short sentence.' }], null, signal));
    if (!said) { done(''); throw new Refused('The model answered, but with no words in it. Try another model.'); }
    turn(first, 'good', 'Chat works. It took ' + Math.max(1, Math.round((Date.now() - from) / 1000)) + ' s to say: “' + said.slice(0, 200) + '”');
    done('chat');
    const next = line('wait', 'Asking it to open a made-up entry and suggest a change.');
    let t;
    try { t = await tryTools(s, signal); }
    catch (e) { if (signal.aborted || !(e instanceof Refused)) throw e; return turn(next, 'bad', 'Oracle can chat with this model, but the check for reading and editing entries failed. ' + e.message); }
    if (t.suggested) { done('all'); return turn(next, 'good', 'It can open entries and suggest changes. Oracle can use this model for everything.'); }
    if (t.opened) done('read');
    turn(next, 'bad', t.opened ? 'It opened the entry but got the suggested change wrong. Oracle can chat and read with this model, but it won’t do for editing later on.' : 'It didn’t open the entry. Oracle can chat with this model, but not look things up. Another model on the same service may do better.');
  });
  const find = () => run(async signal => {
    const p = line('wait', 'Asking which models it has.'), s = { url: cleanUrl(url.value), key: key.value.trim() }, L = await models(s, signal);
    offered.replaceChildren(...L.map(m => el('option', { value: m })));
    if (!L.length) return turn(p, 'dim', 'It didn’t list any. Type the model’s name yourself.');
    const all = el('select', { 'aria-label': 'Models this service offers' }, el('option', { value: '' }, 'Choose from ' + L.length + (L.length === 1 ? ' model' : ' models')), ...L.map(m => el('option', { value: m }, m)));
    all.onchange = () => { if (all.value) model.value = all.value; };
    p.replaceWith(all);
  });
  const save = () => { try { keep(); list(); toast('Saved in this browser.'); } catch (e) { out.replaceChildren(); line('bad', e.message); } };
  buttons.push(button('Test Connection', test, 'main'), button('Save', save), button('Find Models', find));
  $('#dlg').replaceChildren(el('h2', {}, was ? was.name : 'Add a Service'), row('Service', pick), hint, row('Name', name), row('Address', url), row('Key (Leave Empty if It Doesn’t Need One)', key), row('Model', model), offered, el('div', { class: 'row' }, buttons[2]),
    el('p', { class: 'dim' }, 'The key is kept in this browser and sent only to this address. Test Connection saves what you’ve typed, then sends a few short made-up messages. Nothing from your campaign goes with them.'),
    out, el('div', { class: 'row' }, buttons[0], buttons[1], button('Back', list), el('span', { class: 'gap' }), was && deleter('Delete', () => { services.drop(id); list(); })));
}
