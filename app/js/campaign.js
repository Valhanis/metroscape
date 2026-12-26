/* The campaign side of a city: people, factions, sessions and what happened in them.
   They are map items too, so saving, undo and backups need nothing extra.
     lk   links: [{t: the other item's id, r: role or tie, gm: 1 if players shouldn't know}]
     ses  the session an event belongs to       ix  its place in that session
     ae   an alter ego: {n: the only name players get, i: the id their copy uses, off: 1 if switched off, p: their portrait}. See js/alias.js
     no   a session's number                    un  has no spot on the map          */
'use strict';

const FACTIONS = { crime:'Crime', family:'Family or Dynasty', gov:'Government', law:'Police and Courts', biz:'Business', press:'Press', union:'Union', people:'Community', hero:'Heroes', villain:'Villains', other:'Other' };
const STATUS = { '':'Alive and around', missing:'Missing', jail:'In custody', away:'Out of town', dead:'Dead' };
const PLACES = ['pin','building','station','hood','district','turf','park','land'];
const aliasOf = i => i.ae&&!i.ae.off&&i.ae.n&&i.ae.i?i.ae:null;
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
