/* The campaign side of a city: people, factions, sessions and what happened in them.
   They are map items too, so saving, undo and backups need nothing extra.
     lk   links: [{t: the other item's id, r: role or tie, gm: 1 if players shouldn't know}]
     ses  the session an event belongs to       ix  its place in that session
     ae   an alter ego: {n: the only name players get, i: the id their copy uses, off: 1 if switched off, p: their portrait,
          r, s, ft: their role, status and type, show: [ids of the ties players may know of]}. See js/alias.js
     no   a session's number                    un  has no spot on the map          */
'use strict';

const FACTIONS = { crime:'Crime', family:'Family or Dynasty', gov:'Government', law:'Police and Courts', biz:'Business', press:'Press', union:'Union', people:'Community', hero:'Heroes', villain:'Villains', other:'Other' };
const STATUS = { '':'Alive and around', missing:'Missing', jail:'In custody', away:'Out of town', dead:'Dead' };
const PLACES = ['pin','building','station','hood','district','turf','park','land'];
const aliasOf = i => i.ae&&!i.ae.off&&i.ae.n&&i.ae.i?i.ae:null;
/* Whether players may know two things are tied. Somebody with an alter ego is tied to nothing until the GM picks it. */
const tieOpen_ = (a,b) => [[a,b],[b,a]].every(([x,y])=>{ const e=aliasOf(x); return !e||(e.show||[]).includes(y.id); });
/* what players get of somebody: the alter ego's own role, status and type, and nothing at all where it has none */
function faceOf(i){ const e=aliasOf(i); if(!e) return i; const o={...i,n:e.n,r:e.r,stt:e.s,ft:e.ft}; for(const k of ['r','stt','ft']) if(!o[k]) delete o[k]; return o; }

/* ---- [[links]] in what is written ---- */
/* [[Name]], [[Name|words]] or, in what players get, [[#id|words]]; [words](address); **bold**; *italic* */
const MARKED = () => /\[\[([^\[\]|]+)(?:\|([^\[\]]*))?\]\]|\[([^\[\]]+)\]\((https?:\/\/[^)\s]+)\)|\*\*(\S(?:[^*]*\S)?)\*\*|\*(\S(?:[^*\n]*\S)?)\*/g;
const linkWords = (name,words) => (words||'').trim()||(name[0]==='#'?'':name.trim());
/* the same text without any marks, for lists and files */
const plainOf = t => String(t||'').replace(MARKED(),(m,name,words,label,url,bold,it)=>name?linkWords(name,words):label||plainOf(bold||it));
/* What a name in a link means, going by the names on the map. */
class Names {
  constructor(items){ this.items=items; this.at=new Map(); const skip=new Set(['label','event','session','zone','turf','cut']), first=['building','pin','person','district','hood','park','station','faction'], kind={hood:'neighborhood',pin:'place',metro:'transit line',rail:'railway',yard:'rail yard',land:'island'};
    const put=(n,it,rank,face)=>{ for(const k of new Set([Names.key(n),Names.bare(n)])){ const q=this.at.get(k), v={it,rank,face}; q?q.push(v):this.at.set(k,[v]); } };
    for(const i of items.values()) if(i.n&&!skip.has(i.k)){ const r=first.indexOf(i.k)+1||99; put(i.n,i,r); if(r<99){ if(i.ad) put(i.n+', '+i.ad,i,r+100); put(i.n+' ('+(kind[i.k]||i.k)+')',i,r+100); } const a=aliasOf(i); if(a) put(a.n,i,r,true); } }
  static key(n){ return n.trim().toLowerCase(); }
  /* as the almanac writes a name that has marks in it a link can't hold */
  static bare(n){ return n.replace(/[\\/:*?"<>|#^[\]]/g,' ').replace(/\s+/g,' ').trim().toLowerCase(); }
  /* open: a test for what players may know of, when the link is for them. Then a real name never leads to the alter ego, nor do words that give it away. */
  find(name,words,open){ if(name[0]==='#'){ const i=this.items.get(name.slice(1)); return i&&(!open||open(i))?i:null; }
    const n=name.split(/[#^]/)[0]||name, L=[...(this.at.get(Names.key(n))||this.at.get(Names.bare(n))||[])].sort((a,b)=>a.rank-b.rank), said=linkWords(name,words);
    const may=q=>{ if(!open) return true; if(!open(q.it)) return false; const a=aliasOf(q.it); return !a||(q.face||Names.key(said)===Names.key(a.n))&&!Names.tells(q.it.n,a.n,said); };
    const hit=L.find(may); return hit?hit.it:null; }
  static tells(real,alias,text){ const w=t=>String(t||'').toLowerCase().split(/[^\p{L}\p{N}]+/u).filter(q=>q.length>2&&!['the','and','von','van','del','des','der','mrs','for'].includes(q)), known=new Set(w(alias)), said=new Set(w(text)); return w(real).some(q=>!known.has(q)&&said.has(q)); }
}

/* A link is kept on whichever of the two comes first here. */
const LINK_RANK = k => ({session:0,event:0,person:1,faction:2})[k] ?? 3;

class Links {
  constructor(items){ this.items=items; this.back=new Map(); for(const i of items.values()) if(i.lk) for(const l of i.lk){ const q=this.back.get(l.t); q?q.push([i,l]):this.back.set(l.t,[[i,l]]); } }
  /* everything tied to an item: [{it, l: the link, src: who holds it}] */
  of(id){ const me=this.items.get(id), out=[], had=new Set([id]); if(!me) return out;
    for(const l of me.lk||[]){ const it=this.items.get(l.t); if(it&&!had.has(it.id)){ had.add(it.id); out.push({it,l,src:me}); } }
    for(const [it,l] of this.back.get(id)||[]) if(!had.has(it.id)){ had.add(it.id); out.push({it,l,src:it}); }
    return out; }
}
/* new copies of the two items with a link added, changed (x) or cut (null): [[id,item]] */
function linkOps(items,a,b,x){ const A=items.get(a), B=items.get(b); if(!A||!B||a===b) return [];
  const held=[A,B].find(i=>(i.lk||[]).some(l=>l.t===(i===A?b:a))), src=held||(LINK_RANK(A.k)<=LINK_RANK(B.k)?A:B), t=src===A?b:a, rest=(src.lk||[]).filter(l=>l.t!==t), was=(src.lk||[]).find(l=>l.t===t);
  const lk=x?(was?src.lk.map(l=>l===was?tidyLink({...was,...x}):l):[...rest,tidyLink({t,...x})]):rest, o={...src,lk}; if(!lk.length) delete o.lk; return [[src.id,o]]; }
const tidyLink = l => { const o={...l}; for(const k in o) if(!o[k]) delete o[k]; return o; };
const eventsOf = (items,ses) => [...items.values()].filter(i=>i.k==='event'&&i.ses===ses).sort((a,b)=>(a.ix||0)-(b.ix||0));
const sessionsOf = items => [...items.values()].filter(i=>i.k==='session').sort((a,b)=>(b.no||0)-(a.no||0));

/* ---- getting around ---- */
/* Ground speed by Speed or Flight rank, in miles per hour. */
const RANK_MPH = [2,4,8,16,30,60,120,250,500,1000,2000];
class Drive {
  constructor(items){ this.web=new Streets(items,true); }
  /* the quickest drive: {p: path, min, m: metres}, or null if no road goes there */
  route(A,B){ const w=this.web, near=p=>{ let b=-1,bd=2500; for(let i=0;i<w.pts.length;i++) if(w.out[i].length){ const d=dist(w.pts[i],p)+(w.out[i].length>2?0:40); if(d<bd){ bd=d; b=i; } } return b; }, s=near(A), t=near(B); if(s<0||t<0) return null;
    if(s===t) return {p:[A,B],m:dist(A,B),min:dist(A,B)/1000/DRIVE.street*60}; const r=w.route(s,t); if(!r) return null;
    const p=[A,...r.nodes.map(n=>w.pts[n]),B]; let min=0, m=0; for(const e of r.edges){ m+=w.edges[e][3]; min+=w.edges[e][2]; } const ends=dist(A,p[1])+dist(B,p[p.length-2]); m+=ends; min=min/1000/DRIVE.highway*60+ends/1000/DRIVE.alley*60;
    for(let i=2;i<p.length-2;i++){ const a=Math.atan2(p[i][1]-p[i-1][1],p[i][0]-p[i-1][0]), b=Math.atan2(p[i+1][1]-p[i][1],p[i+1][0]-p[i][0]); if(dist(p[i],p[i-1])>8&&dist(p[i],p[i+1])>8&&Math.abs(Math.atan2(Math.sin(b-a),Math.cos(b-a)))>.7) min+=.13; }
    return {p,m,min}; }
}
