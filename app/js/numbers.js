/* City-wide street numbers. Each road's number comes from where it lies, so the
   same number turns up at the same height in every ward, across water and all. */
'use strict';

const NUM_WORDS = {ew:['Street','Terrace','Place','Court'], ns:['Avenue','Court','Lane','Way']};
const NUM_START = {ew:{n:'The north, counting south',s:'The south, counting north',mid:'A dividing line, counting both ways'}, ns:{w:'The west, counting east',e:'The east, counting west',mid:'A dividing line, counting both ways'}};
const NUM_BASE = {ew:1, ns:0, ewFrom:'n', nsFrom:'w', ewAt:null, nsAt:null, per:8, words:1, main:0, redo:1};
const NUMBERED = new RegExp('^(?:(?:north|south|east|west)\\s+)?(?:'+ORD.join('|')+'|\\d+(?:st|nd|rd|th))\\s+(?:'+[...NUM_WORDS.ew,...NUM_WORDS.ns,'Road','Drive','Boulevard'].join('|')+')$','i');
const isNumbered = n => NUMBERED.test((n||'').trim());

class Numbering {
  constructor(items, o){
    this.o = o = {...NUM_BASE,...o}; this.items=items; this.gap = 1609.34/o.per;
    this.wards = [...items.values()].filter(i=>i.k==='district').map(d=>({d,b:box(d),c:middle(d),a:(d.ang||0)*Math.PI/180})).sort((a,b)=>(b.d.o||0)-(a.d.o||0));
    const runs = new Runs(items), seen = new Set(); this.roads=[];
    for (const it of items.values()){ if (seen.has(it.id)||!isRoad(it.k)||it.rp||isCrossing(it)||it.k==='alley'||it.k==='highway') continue; const ids=runs.of(it.id).filter(i=>!seen.has(i)); ids.forEach(i=>seen.add(i)); const r=this.lay(ids); if (r) this.roads.push(r); }
    this.start = {}; for (const ax of ['ew','ns']){ const T=this.roads.filter(r=>r.ax===ax&&this.takes(r)).map(r=>r.t); if (!T.length){ const all=this.roads.filter(r=>r.ax===ax).map(r=>r.t); T.push(...(all.length?all:[0])); } T.sort((a,b)=>a-b); const lo=T[0], hi=T[T.length-1]; this.start[ax] = {lo,hi,mid:o[ax+'At']??(lo+hi)/2}; }
  }
  wardAt(p){ return this.wards.find(w=>boxHit(w.b,[...p,...p])&&inItem(p[0],p[1],w.d))||null; }
  /* how far down (or across) the city a point is, measured square to its ward's own streets */
  along(p,w,ax){ if (!w) return ax==='ew'?p[1]:p[0]; const c=Math.cos(w.a), s=Math.sin(w.a), x=p[0]-w.c[0], y=p[1]-w.c[1]; return ax==='ew'?w.c[1]-x*s+y*c:w.c[0]+x*c+y*s; }
  lay(ids){ const L=ids.map(i=>this.items.get(i)), by=new Map(); let len=0, big=null, bl=-1;
    for (const it of L){ const p=path(it), l=pathLen(p), w=this.wardAt(p[Math.floor(p.length/2)]); len+=l; by.set(w,(by.get(w)||0)+l); if (l>bl){ bl=l; big=it; } }
    if (len<60) return null; const w=[...by].sort((a,b)=>b[1]-a[1])[0][0], a=w?w.a:0; let q=0,mx=0,my=0,S=0;
    for (const it of L){ if (by.size>1&&this.wardAt(path(it)[Math.floor(path(it).length/2)])!==w) continue; const p=path(it); for (let i=1;i<p.length;i++){ const l=dist(p[i-1],p[i]), t=Math.atan2(p[i][1]-p[i-1][1],p[i][0]-p[i-1][0]); q+=l*Math.cos(2*(t-a)); mx+=l*(p[i][0]+p[i-1][0])/2; my+=l*(p[i][1]+p[i-1][1])/2; S+=l; } }
    if (!S) return null; const ax=q>0?'ew':'ns', m=[mx/S,my/S], bp=path(big), n=(L.find(i=>i.n)||{}).n||''; return {ids,w,ax,t:this.along(m,w,ax),len,firm:Math.abs(q)/S,main:L.some(i=>i.k!=='street'),n,at:bp[Math.floor(bp.length/2)],big}; }
  takes(r){ return !!this.o[r.ax] && !(r.w&&(r.w.d.nx||r.w.d.sb)) && (r.w||r.main) && r.firm>.5 && (!this.o.main||r.main) && (!r.n||this.o.redo&&isNumbered(r.n)); }
  /* {n, side}: the number at a place, 1 or more */
  at(t,ax){ const S=this.start[ax], f=this.o[ax+'From']; if (f==='mid'){ const v=(t-S.mid)/this.gap; return {n:Math.max(1,Math.round(Math.abs(v))),v:Math.abs(v),side:ax==='ew'?(v<0?'North':'South'):(v<0?'West':'East')}; }
    const v=f==='n'||f==='w'?(t-S.lo)/this.gap:(S.hi-t)/this.gap; return {n:Math.round(v)+1,v:v+1,side:''}; }
  say(q,word){ const o=this.o; return (q.side?q.side+' ':'')+(o.words?ordinal(q.n):ordinalFig(q.n))+' '+word; }
  /* [{ids, n, was, at}], and how it went */
  plan(){ const out=[], left=[], clash=[], groups=new Map(); let lo=1e9,hi=0,extra=0; const taken=new Map(); // a name given by hand keeps its place
    for (const r of this.roads) if (r.n&&!this.takes(r)) taken.set(r.n.trim().toLowerCase(),r);
    for (const r of this.roads){ if (!this.takes(r)) continue; const q=this.at(r.t,r.ax), k=[r.ax,r.w?r.w.d.id:'',q.side,q.n].join('|'); if (q.n<1) continue; groups.has(k)?groups.get(k).push([r,q]):groups.set(k,[[r,q]]); }
    for (const g of groups.values()){ g.sort((a,b)=>a[1].v-b[1].v); const W=NUM_WORDS[g[0][0].ax]; let i=-1, last=-1e9; // pieces of one broken-up street share its name
      const lines=[]; for (const [r,q] of g){ if (Math.abs(r.t-last)>Math.min(28,this.gap*.3)) lines.push([]); lines[lines.length-1].push([r,q]); last=r.t; }
      const main=lines.findIndex(l=>l.some(([r])=>r.main)); if (main>0) lines.unshift(...lines.splice(main,1)); // the main road is the Street
      for (const l of lines){ i++; for (const [r,q] of l){ if (i>=W.length){ left.push(r); continue; } const n=this.say(q,W[i]); if (taken.has(n.toLowerCase())){ left.push(r); clash.push({n}); continue; } if (i) extra++; lo=Math.min(lo,q.n); hi=Math.max(hi,q.n); out.push({ids:r.ids,n,was:r.n,at:r.at,ax:r.ax,big:r.big,num:q.n,main:r.main}); } } }
    return {list:out,left,clash,lo,hi,extra}; }
  /* the number one road would get */
  one(ids){ const r=this.lay(ids); if (!r||!this.takes({...r,n:''})) return null; const q=this.at(r.t,r.ax); return q.n<1?null:NUM_WORDS[r.ax].map(w=>this.say(q,w)); }
  /* A house number: which hundred block, odd on the south and east sides. */
  address(p){ let b=null,bd=160; for (const r of this.roads){ if (!r.n) continue; for (const id of r.ids){ const it=this.items.get(id); if (!boxHit(box(it),[...p,...p],bd)) continue; const n=nearest(p[0],p[1],path(it)); if (n.d<bd){ bd=n.d; b={r,n}; } } } if (!b) return null;
    const ax=b.r.ax==='ew'?'ns':'ew', w=b.r.w, t=this.along([b.n.x,b.n.y],w,ax); let q=this.at(t,ax); if (!this.o[ax]&&ax==='ns'){ const v=(t-(this.start.ns.lo+this.start.ns.hi)/2)/this.gap; q={v:Math.abs(v),side:v<0?'West':'East'}; }
    const off=this.along(p,w,b.r.ax)-this.along([b.n.x,b.n.y],w,b.r.ax), odd=off>0; let h=Math.max(1,Math.round(q.v*100)); if (h%2!==(odd?1:0)) h++; return h+' '+(q.side&&!/^(north|south|east|west)\b/i.test(b.r.n)?q.side+' ':'')+b.r.n; }
}
const ordinalFig = n => n+(n%100>10&&n%100<14?'th':['th','st','nd','rd'][n%10]||'th');
