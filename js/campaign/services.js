/* The language models Oracle can use. Anything that speaks OpenAI's Chat Completions works.
   They are kept in this browser only, keys and all: never in the database, never in an export.
   A service is { id, name, url, model, key, tested: 'all', 'read' or 'chat' once a test has passed, shy: 1 if it may not be sent secrets }. */
const KEY = 'metroscape-oracle';

const LMS = 'In LM Studio, open the Developer tab, start the server, and turn on Enable CORS in Server Settings. Load the model with a context length of at least 16,000, or Oracle loses the thread. This works on the computer LM Studio runs on.';
const OLLAMA = 'Ollama has to be told to accept this site. Set the environment variable OLLAMA_ORIGINS to ' + location.origin + ' and OLLAMA_CONTEXT_LENGTH to 16000 or more, then restart Ollama. This works on the computer Ollama runs on.';
/* id: [name, address, what to know] */
export const KINDS = {
  hapuppy: ['Hapuppy', 'https://api.hapuppy.com/v1', 'Your key is on the Hapuppy dashboard. Hapuppy only accepts it once your account is linked to Discord and has credits.'],
  gemini: ['Google Gemini', 'https://generativelanguage.googleapis.com/v1beta/openai', 'Use a Gemini API key from Google AI Studio. On the free tier, Google may use what you send to improve its products.'],
  lmstudio: ['LM Studio', 'http://localhost:1234/v1', LMS],
  ollama: ['Ollama', 'http://localhost:11434/v1', OLLAMA],
  other: ['Another Service', '', 'Use the address its instructions give for OpenAI-compatible apps. It often ends in /v1.'],
};
export const kindOf = url => Object.keys(KINDS).find(k => KINDS[k][1] && KINDS[k][1] === url) || (/:1234\b/.test(url) ? 'lmstudio' : /:11434\b/.test(url) ? 'ollama' : 'other');

/* A model on the GM's own computer usually has far less room to think in. */
export const isLocal = s => atHome(new URL(s.url).hostname);

export const services = {
  all() { try { const L = JSON.parse(localStorage.getItem(KEY)); return Array.isArray(L) ? L : []; } catch { return []; } },
  get: id => services.all().find(s => s.id === id),
  /* These throw if the browser won't keep anything. */
  put(s) { const L = services.all(), i = L.findIndex(q => q.id === s.id); if (i < 0) L.push(s); else L[i] = s; localStorage.setItem(KEY, JSON.stringify(L)); },
  drop(id) { localStorage.setItem(KEY, JSON.stringify(services.all().filter(s => s.id !== id))); },
};

/* A computer at home, which may use plain http. Anywhere else a key would cross the internet in the open, and browsers refuse it anyway. */
const atHome = host => /^(localhost|127\.[\d.]+|\[::1\]|10\.[\d.]+|192\.168\.[\d.]+|172\.(1[6-9]|2\d|3[01])\.[\d.]+|.+\.local)$/.test(host);
/* The address as it's kept, or a Refused that says what is wrong with it. */
export function cleanUrl(t) {
  let u;
  try { u = new URL(t.trim()); } catch { throw new Refused('That address isn’t complete. It should start with https://, or http:// for a model on your own computer.'); }
  if (u.protocol !== 'https:' && !(u.protocol === 'http:' && atHome(u.hostname))) throw new Refused('The address has to start with https:// unless the model runs on your own computer.');
  if (u.username || u.password || u.search || u.hash) throw new Refused('Use only the plain address, and put the key in its own box.');
  return (u.origin + u.pathname).replace(/\/+$/, '').replace(/\/chat\/completions$/, '');
}

/* What went wrong, in words the GM can act on. */
export class Refused extends Error {}
const SLOW = 180000; // a local model may have to load first
async function call(s, path, body, signal) {
  const stop = AbortSignal.any([signal, AbortSignal.timeout(SLOW)]);
  const calm = t => String(t).replaceAll(s.key || '\0', '(your key)').replace(/\s+/g, ' ').trim().slice(0, 300);
  let r, text;
  try {
    r = await fetch(s.url + path, { method: body ? 'POST' : 'GET', headers: { ...(body && { 'Content-Type': 'application/json' }), ...(s.key && { Authorization: 'Bearer ' + s.key }) }, body: body && JSON.stringify(body), signal: stop, credentials: 'omit', referrerPolicy: 'no-referrer', cache: 'no-store' });
    text = await r.text();
  } catch (e) {
    if (signal.aborted) throw e;
    if (stop.aborted) throw new Refused('No answer after three minutes. The model may be too large for this computer, or the service may be down.');
    throw new Refused(await unreached(s, signal));
  }
  let d = null;
  try { d = JSON.parse(text); } catch { /* not what was hoped for; dealt with below */ }
  if (Array.isArray(d)) d = d[0]; // Gemini wraps its errors in a list
  const wrong = d?.error && calm(d.error.message || (typeof d.error === 'string' ? d.error : '') || 'no reason given'), said = wrong ? ' It said: “' + wrong + '”' : '';
  if (r.ok && d && !d.error) return d;
  if (r.ok && !d) throw new Refused('Something answered, but not the way a language model does. Check the address. It may need /v1 on the end.');
  throw new Refused((r.status === 401 || /api key|invalid token/i.test(wrong || '') ? 'The service didn’t accept the key.'
    : r.status === 403 ? 'The service won’t let this account or key do that.'
    : r.status === 402 ? 'The account has no credit left.'
    : r.status === 404 ? 'The address or the model’s name isn’t right.'
    : r.status === 429 ? 'You’ve reached the service’s limit, or the credits have run out.'
    : r.status >= 500 ? 'The service is having trouble. Try again in a while.'
    : 'The service refused the request.') + said);
}
/* The browser never says why a request failed. Asking again without wanting to read the answer tells a service that is
   off from one that is there but turns web pages away. No key goes with it. */
async function unreached(s, signal) {
  const kind = kindOf(s.url), local = atHome(new URL(s.url).hostname);
  let there = true;
  try { await fetch(s.url + '/models', { mode: 'no-cors', signal: AbortSignal.any([signal, AbortSignal.timeout(10000)]), credentials: 'omit', referrerPolicy: 'no-referrer', cache: 'no-store' }); } catch { there = false; }
  if (there) return 'It’s running, but it turned this site away. ' + (kind === 'lmstudio' || kind === 'ollama' ? KINDS[kind][2] : 'The service may not allow web pages to use it directly.');
  return local ? 'Nothing answered. Make sure ' + (kind === 'other' ? 'the model’s server' : KINDS[kind][0]) + ' is running on this computer. If your browser asked to reach devices on your local network, allow it, then try again.' : 'Nothing answered at that address. Check it for typos, and check your connection.';
}

/* The names of the models a service offers. */
export async function models(s, signal) {
  const d = await call(s, '/models', null, signal);
  return (Array.isArray(d.data) ? d.data : []).map(m => String(m?.id || '').replace(/^models\//, '')).filter(Boolean).sort((a, b) => a.localeCompare(b));
}
/* One turn of a conversation. Returns the model's message exactly as it came, because some models need it handed back that way. */
export async function ask(s, messages, tools, signal) {
  const d = await call(s, '/chat/completions', { model: s.model, messages, ...(tools && { tools }) }, signal), m = d.choices?.[0]?.message;
  if (!m) throw new Refused('The service answered without a message in it.');
  return m;
}
export const wordsIn = m => (typeof m.content === 'string' ? m.content : Array.isArray(m.content) ? m.content.map(p => p?.text || '').join('') : '').replace(/^[\s\S]*<\/think>/, '').trim();

const tool = (name, description, fields) => ({ type: 'function', function: { name, description, parameters: { type: 'object', properties: Object.fromEntries(fields.map(([k, d]) => [k, { type: 'string', description: d }])), required: fields.map(f => f[0]) } } });
/* Can it open an entry and suggest a change to it? Tried on a made-up entry, so nothing from the campaign is sent.
   Returns { opened, suggested }. */
export async function tryTools(s, signal) {
  const tools = [tool('open_entry', 'Opens an entry and returns what is written in it.', [['name', 'The entry’s name']]), tool('suggest_change', 'Suggests new text for one box of an entry.', [['entry', 'The entry’s name'], ['box', 'The box’s name'], ['text', 'The new text']])];
  const talk = [{ role: 'system', content: 'You help with a set of written entries. Use the tools to read and change them.' }, { role: 'user', content: 'Open the entry called Test Entry. It contains a password. Then suggest that password as the new text for its Wants box.' }];
  const out = { opened: false, suggested: false };
  for (let turn = 0; turn < 4; turn++) {
    const m = await ask(s, talk, tools, signal), calls = Array.isArray(m.tool_calls) ? m.tool_calls : [];
    if (!calls.length) break;
    talk.push(m);
    for (const c of calls) {
      let a = {};
      try { a = JSON.parse(c.function.arguments) || {}; } catch { /* garbled, which is a fail */ }
      let answer = 'That didn’t work.';
      if (c.function?.name === 'open_entry' && /test entry/i.test(a.name)) { out.opened = true; answer = 'Test Entry. Wants: nothing yet. Notes: the password is marigold.'; }
      else if (c.function?.name === 'suggest_change' && out.opened && /wants/i.test(a.box) && /marigold/i.test(a.text)) { out.suggested = true; answer = 'Suggested.'; }
      talk.push({ role: 'tool', tool_call_id: c.id, content: answer });
    }
    if (out.suggested) break;
  }
  return out;
}
