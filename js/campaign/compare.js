/* Old text and new text as one, with what goes crossed out and what comes in marked. */
import { el } from '../ui.js?v=20261226190955';

export const NAMES = { saved: 'Saved.', undone: 'Undone.', no: 'Declined.', old: 'Replaced by a newer suggestion.' };
const MOST = 4e6;
/* [[-1 | 0 | 1, text]]: gone, kept or new. null when so little is kept that the two are easier to read apart. */
export function compare(a, b) {
  const A = a.split(/(\s+)/).filter(Boolean), B = b.split(/(\s+)/).filter(Boolean);
  let s = 0, e = 0;
  while (s < A.length && s < B.length && A[s] === B[s]) s++;
  while (e < A.length - s && e < B.length - s && A[A.length - 1 - e] === B[B.length - 1 - e]) e++;
  const X = A.slice(s, A.length - e), Y = B.slice(s, B.length - e), n = X.length, m = Y.length, W = m + 1;
  if (n * m > MOST) return null;
  // the longest run of words both have, in order
  const T = new Uint16Array((n + 1) * W);
  for (let i = n - 1; i >= 0; i--) for (let j = m - 1; j >= 0; j--) T[i * W + j] = X[i] === Y[j] ? T[(i + 1) * W + j + 1] + 1 : Math.max(T[(i + 1) * W + j], T[i * W + j + 1]);
  const out = [], put = (k, t) => { const l = out.at(-1); if (l && l[0] === k) l[1] += t; else out.push([k, t]); };
  A.slice(0, s).forEach(t => put(0, t));
  let i = 0, j = 0, gone = '', come = '';
  const flush = () => { if (gone) put(-1, gone); if (come) put(1, come); gone = come = ''; };
  while (i < n || j < m) {
    if (i < n && j < m && X[i] === Y[j]) {
      // A space between two changed words is part of the change, or every other word would be marked by itself.
      if (/^\s+$/.test(X[i]) && (gone || come) && (i + 1 < n || j + 1 < m) && X[i + 1] !== Y[j + 1]) { gone += X[i]; come += Y[j]; } else { flush(); put(0, X[i]); }
      i++; j++;
    } else if (j >= m || i < n && T[(i + 1) * W + j] >= T[i * W + j + 1]) gone += X[i++]; else come += Y[j++];
  }
  flush();
  A.slice(A.length - e).forEach(t => put(0, t));
  const kept = out.reduce((k, [w, t]) => k + (w ? 0 : t.trim().length), 0);
  return kept < Math.min(a.length, b.length) * .35 ? null : out;
}
export function words(a, b) {
  const D = compare(a, b);
  if (D) return el('p', { class: 'text' }, ...D.map(([k, t]) => k ? el(k < 0 ? 'del' : 'ins', {}, t) : t));
  return el('div', {}, el('small', {}, 'Now'), el('p', { class: 'text was' }, a), el('small', {}, 'Suggested'), el('p', { class: 'text' }, b));
}
