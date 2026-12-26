/* Turns Markdown into page elements. Everything is built as text and elements, never as HTML, so nothing in a note can run as code.
   on.link(name, words) makes a [[link]]; on.tag(name) makes a #tag; on.tick(line) is called when a checkbox is clicked. */
import { el } from '../ui.js?v=20261226134706';

const TASK = /^\[([ xX])\]\s+/, BULLET = /^( *)([-*+]|\d{1,9}[.)])( +|$)/, HEAD = /^ {0,3}(#{1,6})\s+(.*?)(?:\s+#+)?\s*$/, FENCE = /^ {0,3}(`{3,}|~{3,})\s*(.*)$/;
const RULE = /^ {0,3}(?:(?:-\s*){3,}|(?:\*\s*){3,}|(?:_\s*){3,})$/, QUOTE = /^ {0,3}>\s?/, DASHES = /^\s*\|?\s*:?-+:?\s*(?:\|\s*:?-+:?\s*)*\|?\s*$/;
const starts = l => HEAD.test(l) || FENCE.test(l) || RULE.test(l) || QUOTE.test(l) || BULLET.test(l);

/* The settings block some notes open with: { rows: [[key, value]], end: the line after it }. */
export function frontmatter(text) {
  const L = String(text || '').split('\n');
  if (L[0]?.trim() !== '---') return { rows: [], end: 0 };
  const end = L.findIndex((l, i) => i && l.trim() === '---');
  if (end < 0) return { rows: [], end: 0 };
  const rows = [];
  for (const l of L.slice(1, end)) {
    const m = l.match(/^([\w -]+):\s*(.*)$/), more = l.match(/^\s*-\s+(.*)$/);
    if (m) rows.push([m[1], m[2].replace(/^\[(?!\[)(.*)\]$/, '$1').replace(/^["'](.*)["']$/, '$1')]);
    else if (more && rows.length) rows.at(-1)[1] += (rows.at(-1)[1] ? ', ' : '') + more[1].replace(/^["'](.*)["']$/, '$1');
  }
  return { rows, end: end + 1 };
}

export function render(text, on = {}) {
  const { rows, end } = frontmatter(text), all = String(text || '').replace(/\r/g, '').split('\n').map((t, n) => ({ t: t.replace(/^[\t ]+/, s => s.replace(/\t/g, '    ')), n })).slice(end);
  const out = blocks(all, on), shown = rows.filter(r => r[1]);
  if (shown.length) out.unshift(el('dl', { class: 'props' }, ...shown.flatMap(([k, v]) => [el('dt', {}, k), el('dd', {}, ...inline(v, on))])));
  return out;
}

function blocks(L, on, tight) {
  const out = [];
  let i = 0;
  while (i < L.length) {
    const l = L[i].t;
    let m;
    if (!l.trim()) { i++; continue; }
    if ((m = l.match(FENCE))) {
      const shut = new RegExp('^ {0,3}' + m[1][0] + '{' + m[1].length + ',}\\s*$'), code = [];
      for (i++; i < L.length && !shut.test(L[i].t); i++) code.push(L[i].t);
      i++;
      out.push(el('pre', {}, el('code', {}, code.join('\n'))));
    } else if ((m = l.match(HEAD))) { out.push(el('h' + m[1].length, {}, ...inline(m[2], on))); i++; }
    else if (RULE.test(l)) { out.push(el('hr')); i++; }
    else if (QUOTE.test(l)) {
      const q = [];
      // a line with no > still belongs to the quote if it carries on the sentence
      while (i < L.length && (QUOTE.test(L[i].t) || (L[i].t.trim() && q.at(-1).t.trim() && !starts(L[i].t)))) { q.push({ t: L[i].t.replace(QUOTE, ''), n: L[i].n }); i++; }
      const c = q[0].t.match(/^\[!([\w-]+)\][+-]?\s*(.*)$/);
      out.push(c ? el('div', { class: 'callout', 'data-kind': c[1].toLowerCase() }, el('b', {}, ...inline(c[2] || c[1][0].toUpperCase() + c[1].slice(1).toLowerCase(), on)), ...blocks(q.slice(1), on)) : el('blockquote', {}, ...blocks(q, on)));
    } else if (BULLET.test(l)) { const [node, next] = list(L, i, on); out.push(node); i = next; }
    else if (l.includes('|') && L[i + 1]?.t.includes('-') && L[i + 1].t.includes('|') && DASHES.test(L[i + 1].t)) {
      const cells = s => s.trim().replace(/^\||(?<!\\)\|$/g, '').split(/(?<!\\)\|(?![^[]*\]\])/).map(c => c.trim().replace(/\\\|/g, '|'));
      const side = cells(L[i + 1].t).map(c => /^:.*:$/.test(c) ? 'center' : /:$/.test(c) ? 'right' : null), row = (s, tag) => { const c = cells(s); return el('tr', {}, ...side.map((a, k) => el(tag, { style: a && 'text-align:' + a }, ...inline(c[k] || '', on)))); };
      const head = row(l, 'th'), body = [];
      for (i += 2; i < L.length && L[i].t.includes('|'); i++) body.push(row(L[i].t, 'td'));
      out.push(el('div', { class: 'wide' }, el('table', {}, el('thead', {}, head), el('tbody', {}, ...body))));
    } else {
      const p = [];
      while (i < L.length && L[i].t.trim() && (!p.length || !starts(L[i].t))) p.push(L[i++].t.trim());
      const kids = inline(p.join('\n'), on);
      out.push(...(tight ? kids : [el('p', {}, ...kids)]));
    }
  }
  return out;
}

function list(L, i, on) {
  const first = L[i].t.match(BULLET), base = first[1].length, ordered = /\d/.test(first[2]), items = [];
  let loose = false;
  while (i < L.length) {
    const m = L[i].t.match(BULLET);
    if (!m || m[1].length > base + 1 || m[1].length < base || /\d/.test(m[2]) !== ordered || RULE.test(L[i].t)) break;
    const pad = m[1].length + m[2].length + (m[3].length > 4 ? 1 : m[3].length || 1), item = [{ t: L[i].t.slice(pad), n: L[i].n }];
    for (i++; i < L.length; i++) {
      const t = L[i].t, deep = t.match(/^ */)[0].length;
      if (!t.trim()) {
        const next = L.slice(i).find(q => q.t.trim());
        if (!next || next.t.match(/^ */)[0].length <= base) break;
        item.push({ t: '', n: L[i].n });
      } else if (deep > base + 1) item.push({ t: t.slice(Math.min(deep, pad)), n: L[i].n });
      else if (!starts(t) && item.at(-1).t.trim()) item.push({ t: t.trim(), n: L[i].n });
      else break;
    }
    items.push(item);
    const next = L.slice(i).findIndex(q => q.t.trim()), after = next > 0 && L[i + next].t.match(BULLET);
    if (after && after[1].length >= base && after[1].length <= base + 1 && /\d/.test(after[2]) === ordered) { loose = true; i += next; }
  }
  return [el(ordered ? 'ol' : 'ul', { start: ordered && parseInt(first[2], 10) !== 1 && parseInt(first[2], 10) }, ...items.map(item => {
    const m = item[0].t.match(TASK);
    if (!m) return el('li', {}, ...blocks(item, on, !loose));
    const n = item[0].n, done = m[1] !== ' ';
    item[0] = { t: item[0].t.replace(TASK, ''), n };
    return el('li', { class: 'task' + (done ? ' done' : '') }, el('input', { type: 'checkbox', checked: done, disabled: !on.tick, 'aria-label': item[0].t, onchange: () => on.tick(n) }), el('div', {}, ...blocks(item, on, !loose)));
  })), i];
}
/* The text with one checkbox flipped. */
export const flip = (text, n) => text.split('\n').map((l, i) => i === n ? l.replace(/\[([ xX])\]/, (m, c) => c === ' ' ? '[x]' : '[ ]') : l).join('\n');

const SAFE = /^(https?:|mailto:|obsidian:)/i, away = (href, ...kids) => el('a', { href, target: '_blank', rel: 'noopener noreferrer' }, ...kids);
const TOKENS = [
  [/(`+)([\s\S]+?)\1(?!`)/, m => el('code', {}, m[2].trim())],
  [/\\([\\`*_{}[\]()#+\-.!~|>=%])/, m => m[1]],
  [/%%[\s\S]*?%%/, () => ''],
  [/!\[\[([^\]]+)\]\]/, m => el('span', { class: 'missing' }, 'Picture kept in Obsidian: ' + m[1].split('|')[0])],
  [/\[\[([^[\]]+)\]\]/, (m, on) => { const [name, ...words] = m[1].replace(/\\\|/g, '|').split('|'); return on.link ? on.link(name.trim(), words.join('|').trim()) : words.join('|') || name; }],
  [/!\[([^\]]*)\]\(([^)\s]+)[^)]*\)/, m => SAFE.test(m[2]) ? away(m[2], m[1] || 'Picture') : el('span', { class: 'missing' }, 'Picture kept in Obsidian: ' + m[2])],
  [/\[([^\]]+)\]\(([^)\s]+)[^)]*\)/, (m, on) => SAFE.test(m[2]) ? away(m[2], ...inline(m[1], on)) : m[1]],
  [/https?:\/\/[^\s<>]*[^\s<>.,;:!?'")\]*_]/, m => away(m[0], m[0])],
  [/(\*\*|__)(?=\S)([\s\S]*?\S)\1/, (m, on) => el('strong', {}, ...inline(m[2], on))],
  [/~~(?=\S)([\s\S]*?\S)~~/, (m, on) => el('del', {}, ...inline(m[1], on))],
  [/==(?=\S)([\s\S]*?\S)==/, (m, on) => el('mark', {}, ...inline(m[1], on))],
  [/\*(?=[^\s*])([\s\S]*?[^\s*])\*(?!\*)/, (m, on) => el('em', {}, ...inline(m[1], on))],
  [/(?<![\p{L}\p{N}_])_(?=[^\s_])([\s\S]*?[^\s_])_(?![\p{L}\p{N}_])/u, (m, on) => el('em', {}, ...inline(m[1], on))],
  [/(?<![\p{L}\p{N}/&#])#([\p{L}\p{N}_/-]*[\p{L}_][\p{L}\p{N}_/-]*)/u, (m, on) => on.tag ? on.tag(m[1]) : m[0]],
  [/ *\n/, () => el('br')],
];
function inline(text, on) {
  const out = [];
  while (text) {
    let best = null, make;
    for (const [re, f] of TOKENS) { const m = text.match(re); if (m && (!best || m.index < best.index)) { best = m; make = f; } }
    if (!best) { out.push(text); break; }
    if (best.index) out.push(text.slice(0, best.index));
    out.push(make(best, on));
    text = text.slice(best.index + best[0].length);
  }
  return out;
}
/* Every name a text links to. */
export const linksIn = text => [...String(text || '').matchAll(/\[\[([^[\]|#^\\]+)/g)].map(m => m[1].trim());
export const tagsIn = text => [...String(text || '').matchAll(/(?<![\p{L}\p{N}/&#[])#([\p{L}\p{N}_/-]*[\p{L}_][\p{L}\p{N}_/-]*)/gu)].map(m => m[1].toLowerCase());
