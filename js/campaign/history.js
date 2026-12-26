/* What has been changed in the almanac, and which of Oracle's plans were saved, since the page was opened, so that it can be undone. It's kept in memory only.
   A step is { key, name, label, back(): takes it out again, or throws a Changed }, or { key: the entry's, name, k: the box, label, was, now }, or { key, name, fresh: what it was made with } for a new entry.
   Nothing is ever put back over newer words: if the box has changed again since, it is left alone. */
import { steady } from './pages.js?v=20261226193032';

const MOST = 200, SAME = 60000;
export class Changed extends Error {}
const what = p => steady([p?.f || {}, p?.body || '', p?.rel || [], p?.ranks || [], p?.kin || [], p?.sb || null, p?.pic || '']);

export function makeHistory(ctx) {
  const steps = [];
  const H = {
    get last() { return steps.at(-1); },
    has: s => steps.includes(s),
    /* Words typed into one box a few at a time count as one change. */
    note(s) {
      if (!s.fresh && !s.back && s.was === s.now) return null;
      const p = steps.at(-1), now = Date.now();
      if (s.typed && p?.typed && p.key === s.key && p.k === s.k && p.now === s.was && now - p.at < SAME) { p.now = s.now; p.at = now; return p; }
      s.at = now; steps.push(s); steps.splice(0, steps.length - MOST);
      H.heard?.(); return s;
    },
    made(key) { const e = ctx.entries.get(key); return H.note({ key, name: e.name, fresh: what(e.page) }); },
    async undo(s = steps.at(-1)) {
      const { entries, pages, me } = ctx, e = s && entries.get(s.key), drop = () => { const i = steps.indexOf(s); if (i >= 0) steps.splice(i, 1); H.heard?.(); };
      if (!s || !steps.includes(s)) return null;
      if (s.back) { try { await s.back(); s.undone = true; drop(); return s; } catch (x) { if (x instanceof Changed) drop(); throw x; } }
      if (!e) { drop(); throw new Changed(s.name + ' isn’t in the Almanac any more, so there was nothing to undo.'); }
      if (s.fresh) {
        if (what(e.page) !== s.fresh || entries.ties(e.key).length || e.hero) { drop(); throw new Changed(e.name + ' has been added to since, so it was left alone. You can delete it from its own page.'); }
        if (e.item) { if (!ctx.app()?.drop(e.key)) throw new Error('the map refused the change'); await me.losing; await me.world.refresh(); } else await pages.remove(e.page.id);
        entries.build(); s.undone = true; drop(); return s;
      }
      if (entries.value(e, s.k) !== s.was && entries.value(e, s.k) !== s.now) { drop(); throw new Changed(s.label + ' on ' + e.name + ' has changed again since, so it was left alone.'); }
      if (entries.value(e, s.k) !== s.was) { await entries.put(e, s.k, s.was, s.now, true); if (s.k[0] === '@') await me.world.refresh(); entries.build(); }
      s.undone = true; drop(); return s;
    },
  };
  return H;
}
