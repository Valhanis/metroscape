/* How separate pieces of the street plan meet: the roads along borders between
   areas, the streets that line up across them, and the roads that lead away
   from bridges and tunnels. All of it is suggestion: an item made here carries
   by:'~…', and loses it (and is then left alone) as soon as someone edits it.
     ~s|a|b   along the border between two areas     ~w|a    along a waterfront
     ~x|id|0  from one end of a crossing             ~c|a|b  a street carried over a border */
'use strict';

const JOINS = { avenue:'Main road along the border', street:'Ordinary street along the border', cross:'Streets run straight across', wall:'Truck road and a wall with gates', none:'Not joined' };
const SHORES = { none:'Leave it open', street:'A street along the water', avenue:'A main road along the water' };
const LANDINGS = { road:'A main road leads inland', near:'Short link to the nearest street', none:'Not linked' };
const isCrossing = it => isRoad(it.k) && ['bridge','causeway','tunnel'].includes(it.st);
const isMade = it => typeof it.by==='string' && it.by[0]==='~';

/* The areas that lay out their own streets, topmost last. */
class Areas {
  constructor(items){ const o=(a,b)=>(a.o||0)-(b.o||0)||(a.id<b.id?-1:1), l=[...items.values()];
    this.list=[...l.filter(i=>i.k==='district').sort(o),...l.filter(i=>i.k==='hood'&&i.pat&&i.pat!=='same').sort(o)]; }
  at(x,y){ for(let i=this.list.length-1;i>=0;i--) if(inItem(x,y,this.list[i])) return this.list[i]; return null; }
}
const pairKey=(a,b)=>a<b?a+'|'+b:b+'|'+a;
const joinOf=(a,b,all)=>(a.bj&&a.bj[b.id])||(b.bj&&b.bj[a.id])||all;

/* Walk every area's edge and note what lies on the other side.
   Returns [{a, b (null: water), p}] with each shared stretch listed once. */
function borders(areas, look, only){
  const out=[], done=new Map();
  for(const A of areas.list){ if(only&&!only.has(A)) continue; const P=path(A), n=P.length, sign=area(P)>0?1:-1, bits=[];
    for(let i=0;i<n;i++){ const a=P[i],b=P[(i+1)%n],L=dist(a,b); if(L<.01) continue; const m=Math.max(1,Math.ceil(L/25)), nx=(b[1]-a[1])/L*sign, ny=-(b[0]-a[0])/L*sign;
      for(let s=0;s<m;s++){ const p=[lerp(a[0],b[0],s/m),lerp(a[1],b[1],s/m)], q=[lerp(a[0],b[0],(s+1)/m),lerp(a[1],b[1],(s+1)/m)], x=(p[0]+q[0])/2, y=(p[1]+q[1])/2; let B=null, wet=false;
        if(areas.at(x-nx*6,y-ny*6)===A&&!look.wet(x-nx*6,y-ny*6)){ for(const d of [6,25,60]){ const h=areas.at(x+nx*d,y+ny*d); if(h&&h!==A){ B=h; break; } if(h===A) break; if(look.wet(x+nx*d,y+ny*d)){ wet=d<60; break; } } }
        if(B&&(done.get(pairKey(A.id,B.id))||[]).some(z=>segDist(x,y,z[0][0],z[0][1],z[1][0],z[1][1])<45)) B=null;
        bits.push({p,q,nx,ny,to:B?B.id:wet?'~w':'',B}); } }
    if(!bits.length) continue; let k=bits.findIndex((b,i)=>b.to!==bits[(i+bits.length-1)%bits.length].to); if(k<0) k=0;
    const fresh=[]; for(let c=0;c<bits.length;){ const f=bits[(k+c)%bits.length], run=[f]; c++; while(c<bits.length&&bits[(k+c)%bits.length].to===f.to) run.push(bits[(k+c++)%bits.length]); if(!f.to) continue;
      if(f.B){ const p=[run[0].p,...run.map(b=>b.q)]; if(pathLen(p)<40) continue; out.push({a:A,b:f.B,p:simplify(p,.5)}); fresh.push([pairKey(A.id,f.B.id),run.map(b=>[b.p,b.q])]); }
      else { const p=run.map(b=>[(b.p[0]+b.q[0])/2-b.nx*26,(b.p[1]+b.q[1])/2-b.ny*26]); out.push({a:A,b:null,p}); } }
    for(const [key,s] of fresh) done.set(key,(done.get(key)||[]).concat(s)); }
  return out;
}
/* Keep the parts of a line that pass a test, as separate lines. */
function pieces(p, ok, min){ const out=[]; let run=[]; const end=()=>{ if(run.length>1&&pathLen(run)>min) out.push(simplify(run,.6).map(q=>[r1(q[0]),r1(q[1])])); run=[]; };
  for(let i=1;i<p.length;i++){ const L=dist(p[i-1],p[i]), n=Math.max(1,Math.ceil(L/12)), ang=Math.atan2(p[i][1]-p[i-1][1],p[i][0]-p[i-1][0]); for(let s=run.length?1:0;s<=n;s++){ const x=lerp(p[i-1][0],p[i][0],s/n),y=lerp(p[i-1][1],p[i][1],s/n); ok(x,y,ang)?run.push([x,y]):end(); } }
  end(); return out; }
const offAngle=(a,b)=>{ let q=Math.abs(a-b)%Math.PI; return q>Math.PI/2?Math.PI-q:q; };
/* Where a point falls along a line: {d: how far off it, t: how far along} */
function along(p, x, y){ let best={d:1e9,t:0}, L=0; for(let i=1;i<p.length;i++){ const a=p[i-1],b=p[i],dx=b[0]-a[0],dy=b[1]-a[1],l=Math.hypot(dx,dy),f=l?clamp(((x-a[0])*dx+(y-a[1])*dy)/l/l,0,1):0,d=Math.hypot(x-a[0]-dx*f,y-a[1]-dy*f); if(d<best.d) best={d,t:L+l*f,x:a[0]+dx*f,y:a[1]+dy*f}; L+=l; } return best; }

/* The main road from one end of a bridge or tunnel into the area it lands in. */
function landingRoad(it, e, areas, look){
  const P=path(it), L=e?P[P.length-1]:P[0], B=e?P[P.length-2]:P[1], l=dist(L,B)||1, hx=(L[0]-B[0])/l, hy=(L[1]-B[1])/l; let A=null;
  for(let t=10;t<=200&&!A;t+=10){ const x=L[0]+hx*t,y=L[1]+hy*t; if(!look.wet(x,y)) A=areas.at(x,y); } if(!A) return null;
  const head=Math.atan2(hy,hx); let dir=head, bd=9; for(let k=0;k<4;k++){ const q=(A.ang||0)*Math.PI/180+k*Math.PI/2, d=Math.abs(Math.atan2(Math.sin(q-head),Math.cos(q-head))); if(d<bd){bd=d;dir=q;} }
  const out=[[L[0],L[1]]], turn=60; let x=L[0], y=L[1], stop=false, len=0;
  for(let t=8;t<4500&&!stop;t+=8){ const a=t<=turn?head:dir, nx=x+Math.cos(a)*8, ny=y+Math.sin(a)*8;
    if(t>turn&&(look.wet(nx,ny)||look.inPark(nx,ny))) break; let hit=null;
    if(t>24) look.near(nx,ny,45,(s,d)=>{ const q=s[4]; if(q.id===it.id||q.id[0]==='w'||q.st||!(q.k==='avenue'||q.k==='street'||q.k==='highway')) return true; const par=offAngle(a,Math.atan2(s[3]-s[1],s[2]-s[0]))<.45; if(d+q.hw<(par?34:9)){ hit=s; return false; } return true; });
    if(hit){ const l2=(hit[2]-hit[0])**2+(hit[3]-hit[1])**2, f=l2?clamp(((nx-hit[0])*(hit[2]-hit[0])+(ny-hit[1])*(hit[3]-hit[1]))/l2,0,1):0; out.push([lerp(hit[0],hit[2],f),lerp(hit[1],hit[3],f)]); stop=true; break; }
    if(t>turn&&!areas.at(nx,ny)) break; x=nx; y=ny; len=t; out.push([x,y]); if(t>turn&&areas.at(x,y)!==A&&len>1500) break; }
  if(!stop){ let back=0; while(out.length>2&&back<3){ out.pop(); back++; } }
  if(pathLen(out)<(stop?12:120)) return null; return simplify(out,.6).map(q=>[r1(q[0]),r1(q[1])]);
}
/* A short straight link to the best road close by. */
function nearLink(it, e, roads, look){ const P=path(it), L=e?P[P.length-1]:P[0]; let best=null, bs=700;
  for(const r of roads){ if(r.id===it.id||r.st||r.rp||r.by==='~x|'+it.id+'|'+e||!boxHit(box(r),[L[0],L[1],L[0],L[1]],700)) continue; const q=along(path(r),L[0],L[1]), sc=q.d*(r.k==='avenue'?.7:r.k==='highway'?.8:r.k==='alley'?2:1); if(sc>=bs) continue;
    let dry=true; for(let t=40;t<q.d-5&&dry;t+=15) if(look.wet(lerp(L[0],q.x,t/q.d),lerp(L[1],q.y,t/q.d))) dry=false; if(dry){bs=sc;best=q;} }
  return best&&best.d>1?[[r1(L[0]),r1(L[1])],[r1(best.x),r1(best.y)]]:null; }
const touching=(it,e,roads)=>{ const P=path(it), L=e?P[P.length-1]:P[0]; return roads.some(r=>r.id!==it.id&&!isCrossing(r)&&boxHit(box(r),[L[0],L[1],L[0],L[1]],20)&&along(path(r),L[0],L[1]).d<(r.w||KINDS[r.k].w)/2+4); };

/* Street ends that lie on a border: [{it, e, t, d}] */
const endsOn=(run,list)=>{ const b=boxOf(run), out=[]; for(const it of list){ if(!boxHit(box(it),b,20)) continue; for(const e of [0,1]){ const q=e?it.p[it.p.length-1]:it.p[0]; if(q[0]<b[0]-20||q[0]>b[2]+20||q[1]<b[1]-20||q[1]>b[3]+20) continue; const a=along(run,q[0],q[1]); if(a.d<18) out.push({it,e,t:a.t,q,x:a.x,y:a.y}); } } return out; };
/* Move a street's end sideways, easing over so it bends rather than kinks. */
function bendEnd(p, e, to){ const q=e?[...p].reverse():[...p], off=dist(q[0],to), back=clamp(off*3,45,150); let L=0,i=1; while(i<q.length&&L+dist(q[i-1],q[i])<back){ L+=dist(q[i-1],q[i]); i++; }
  let r; if(i>=q.length) r=[to,...q.slice(-1)]; else { const l=dist(q[i-1],q[i]), f=(back-L)/l, m=[r1(lerp(q[i-1][0],q[i][0],f)),r1(lerp(q[i-1][1],q[i][1],f))]; r=[to,m,...q.slice(i)]; } return e?r.reverse():r; }

/* The road along a border. With a wall, the wall stands on the working side: wl 1 is to the left of the line, -1 to the right */
const isWork=a=>['works','iron','ship','freight','power','nuclear','sewage','fuel'].includes(a.si)||['factory','shed'].includes(a.fab);
function edgeRoad(r,k,p){ if(k!=='wall') return {k,p}; const m=pointAt(p,pathLen(p)/2), on=a=>inItem(m.x-m.uy*12,m.y+m.ux*12,a), work=isWork(r.a)&&!isWork(r.b)?r.a:isWork(r.b)&&!isWork(r.a)?r.b:null; const h=r.a.k==='hood'?r.a:r.b, left=on(h); return {k:'street',p,w:14,wl:!work||(h===work)===left?1:-1}; }

/* Joins two or more areas up along their borders, whoever drew their streets: a road runs along the border (as the
   join between them says), streets that stop short of it are carried on or bent over to meet it, facing streets are
   brought into line, and stubs that still lead nowhere are cut back. Returns the edits as [[id, item or null]]. */
function easeEdges(items, ground, ids, join, makeIds){
  const work=new Map(items), areas=new Areas(work), mine=new Set(ids), near=160, first=new Lookup(items.values(),ground), runs=borders(areas,first,new Set(areas.list.filter(a=>mine.has(a.id)||ids.some(i=>items.has(i)&&boxHit(box(items.get(i)),box(a),130))))).filter(r=>r.b&&(mine.has(r.a.id)||mine.has(r.b.id))&&joinOf(r.a,r.b,join)!=='none');
  const keys=new Set(runs.map(r=>pairKey(r.a.id,r.b.id))), made=[], kept=new Set(), rim=new Set(); let n_=0;
  /* from here on these roads are the city's own: eg says which border one was laid for, and nothing but this lays it again */
  for(const it of items.values()){ const c=it.by&&it.by.startsWith('~c|')&&it.by.slice(3), e=it.eg||it.by&&it.by.startsWith('~s|')&&it.by.slice(3); if(c&&keys.has(c)) work.delete(it.id); else if(e&&keys.has(e)){ const r=runs.find(r=>pairKey(r.a.id,r.b.id)===e), k=joinOf(r.a,r.b,join); if((it.wl?'wall':it.k)!==k){ work.delete(it.id); continue; } kept.add(e); if(it.by){ const {by,...q}=it; work.set(it.id,{...q,eg:e}); } } else if(it.by&&(mine.has(it.by)||it.by.startsWith('~w|')&&mine.has(it.by.slice(3)))){ const {by,...q}=it; work.set(it.id,q); } }
  const base=new Lookup(work.values(),ground), free=(x,y,ang)=>!base.wet(x,y)&&!base.inPark(x,y)&&base.near(x,y,45,(s,e)=>{ const q=s[4]; if(q.k==='river'||q.k==='rail') return e>6||offAngle(ang,Math.atan2(s[3]-s[1],s[2]-s[0]))>.4; if(q.k==='metro'||q.st) return true; return e+q.hw>(q.k==='street'||q.k==='alley'?13:26)||offAngle(ang,Math.atan2(s[3]-s[1],s[2]-s[0]))>(q.k==='street'?.12:.4); });
  for(const r of runs){ const k=joinOf(r.a,r.b,join); if(k==='cross'||kept.has(pairKey(r.a.id,r.b.id))) continue; for(const p of pieces(r.p,free,40)){ const it={id:'+'+n_++,eg:pairKey(r.a.id,r.b.id),...edgeRoad(r,k,p)}; work.set(it.id,it); made.push(it.id); } }
  for(const it of work.values()) if(it.eg&&keys.has(it.eg)&&!made.includes(it.id)) made.push(it.id);
  /* where a street of its own runs along a border already, the wall goes up beside that one, or comes down again */
  for(const it of [...work.values()]){ if(it.eg||it.by||!isRoad(it.k)||it.st||it.rp||it.k==='highway') continue; const L=pathLen(path(it)), n=Math.max(4,Math.ceil(L/25)), hits=new Map(); if(L<60) continue; for(const r of runs){ if(!boxHit(boxOf(r.p),box(it),14)) continue; let c=0; for(let i=0;i<=n;i++){ const q=pointAt(path(it),L*i/n); if(along(r.p,q.x,q.y).d<14) c++; } if(c) hits.set(r,c/(n+1)); }
    let sum=0, best=null; for(const [r,f] of hits){ sum+=f; if(!best||f>hits.get(best)) best=r; } if(!best||sum<.6) continue; rim.add(it.id); const wall=joinOf(best.a,best.b,join)==='wall', wl=wall?edgeRoad(best,'wall',path(it)).wl:undefined; if(wl===it.wl) continue; const {wl:_,...q}=it; work.set(it.id,wl?{...q,wl}:q); }
  const runBox=runs.map(r=>[boxOf(r.p),r.p]), byLine=q=>runBox.some(([b,p])=>boxHit(b,[q[0],q[1],q[0],q[1]],near)&&along(p,q[0],q[1]).d<near);
  const open=it=>isRoad(it.k)&&!it.st&&!it.rp&&!it.gm&&it.k!=='highway', set=(it,p)=>work.set(it.id,{...it,p:p.map(q=>[r1(q[0]),r1(q[1])])}), dry=(L,a,b)=>{ const l=dist(a,b); for(let t=6;t<l;t+=8) if(L.wet(lerp(a[0],b[0],t/l),lerp(a[1],b[1],t/l))||L.inPark(lerp(a[0],b[0],t/l),lerp(a[1],b[1],t/l))) return false; return true; };
  /* a street that runs into the border road at a sliver of an angle gives way to it */
  for(const id of made){ const R=work.get(id), P=R.p, B=boxOf(P); for(const it of [...work.values()]){ if(made.includes(it.id)||!open(it)||it.k==='avenue'||!boxHit(box(it),B,34)) continue; const L=pathLen(it.p), n=Math.ceil(L/8), bad=[]; for(let i=0;i<=n;i++){ const q=pointAt(it.p,L*i/n), a=nearest(q.x,q.y,P); bad.push(a.d<34&&offAngle(Math.atan2(q.uy,q.ux),a.ang)<.5); } if(!bad.includes(true)) continue;
      const keep=[]; let from=-1; for(let i=0;i<=n+1;i++){ const ok=i<=n&&!bad[i]; if(ok&&from<0) from=i; if(!ok&&from>=0){ if((i-1-from)*L/n>30) keep.push([from*L/n,(i-1)*L/n]); from=-1; } } if(!keep.length){ work.delete(it.id); continue; } keep.forEach(([a,b],i)=>{ const q={...it,p:portion(it.p,a,b).map(c=>[r1(c[0]),r1(c[1])])}; if(i) q.id='+'+n_++; work.set(q.id,q); }); } }
  /* the first road straight on from a street's end, and the nearest one round about it */
  const ahead=(L,it,E,ux,uy,max)=>{ let best=null; const to=[E[0]+ux*max,E[1]+uy*max]; for(const g of L.around(E[0]+ux*max/2,E[1]+uy*max/2,max/2+15)){ const o=g[4]; if(o.id===it.id||o.st||o.rp||o.k==='highway'||!isRoad(o.k)||o.k==='alley'&&it.k!=='alley') continue; const c=crossAt(E,to,[g[0],g[1]],[g[2],g[3]]); if(c&&(!best||c[0]*max<best.d)) best={d:c[0]*max,id:o.id,x:E[0]+ux*max*c[0],y:E[1]+uy*max*c[0],sq:offAngle(Math.atan2(uy,ux),Math.atan2(g[3]-g[1],g[2]-g[0]))}; } return best; };
  const beside_=(L,it,E,ux,uy,max)=>{ let best=null; for(const g of L.around(E[0],E[1],max)){ const o=g[4]; if(o.id===it.id||o.st||o.rp||o.k==='highway'||!isRoad(o.k)||o.k==='alley'&&it.k!=='alley') continue; const l2=(g[2]-g[0])**2+(g[3]-g[1])**2, f=l2?clamp(((E[0]-g[0])*(g[2]-g[0])+(E[1]-g[1])*(g[3]-g[1]))/l2,0,1):0, x=lerp(g[0],g[2],f), y=lerp(g[1],g[3],f), d=Math.hypot(x-E[0],y-E[1]); if(d>max||d<1||((x-E[0])*ux+(y-E[1])*uy)/d<.25) continue; if(!best||d<best.d) best={d,id:o.id,x,y}; } return best; };
  for(let pass=0;pass<3;pass++){ const L=new Lookup(work.values(),ground), J=new Joints([...work.values()].filter(i=>!i.gm)); let done=0;
    for(const r of J.roads){ const it=work.get(r.it.id); if(!it||!open(it)||made.includes(it.id)) continue; let p=it.p, change=false;
      for(const e of [0,1]){ const E=e?p[p.length-1]:p[0], F=e?p[p.length-2]:p[1], l=dist(E,F)||1, ux=(E[0]-F[0])/l, uy=(E[1]-F[1])/l; if(!byLine(E)) continue;
        const T=(J.met.get(r)||[]).slice().sort((a,b)=>a-b), last=T.length?e?T[T.length-1]:T[0]:null, tail=last===null?null:e?r.L-last:last; if(tail!==null&&tail<3||change) continue;
        const hit=ahead(L,it,E,ux,uy,120), side=beside_(L,it,E,ux,uy,48); let to=null; if(hit&&hit.sq>.3&&dry(L,E,[hit.x,hit.y])) to=hit; else if(side&&dry(L,E,[side.x,side.y])) to=side;
        if(to&&!(tail!==null&&tail<26&&to.d>40)){ if(to===hit) p=e?[...p,[to.x,to.y]]:[[to.x,to.y],...p]; else p=bendEnd(p,e,[r1(to.x),r1(to.y)]); change=true; }
        else if(rim.has(it.id)) continue;
        else if(last===null){ if(r.L<220){ p=null; change=true; break; } }
        else { const a=e?0:last, b=e?last:r.L; if(b-a<12){ p=null; change=true; break; } p=portion(p,a,b); change=true; } }
      if(change){ done++; if(p) set(it,p); else work.delete(it.id); } }
    if(!done) break; }
  /* streets that meet the border road from either side a little apart are brought together */
  for(const id of made){ const R=work.get(id), P=R.p, E=[]; for(const it of work.values()){ if(it.id===id||!open(it)||!boxHit(box(it),boxOf(P),10)) continue; for(const e of [0,1]){ const q=e?it.p[it.p.length-1]:it.p[0], a=along(P,q[0],q[1]); if(a.d>4) continue; const f=e?it.p[it.p.length-2]:it.p[1], at=pointAt(P,a.t), s=(f[0]-a.x)*-at.uy+(f[1]-a.y)*at.ux; E.push({it:it.id,e,t:a.t,s:Math.sign(s),k:KINDS[it.k].rank}); } }
    const L=pathLen(P), pairs=[]; for(const a of E) if(a.s>0) for(const b of E) if(b.s<0&&a.it!==b.it){ const d=Math.abs(a.t-b.t); if(d>1&&d<46) pairs.push([d,a,b]); } pairs.sort((x,y)=>x[0]-y[0]); const used=new Set(); for(const [,a,b] of pairs){ if(used.has(a)||used.has(b)) continue; const t=a.k>b.k?a.t:b.k>a.k?b.t:(a.t+b.t)/2; if(E.some(c=>c!==a&&c!==b&&Math.abs(c.t-t)<16)) continue; used.add(a); used.add(b); const m=pointAt(P,clamp(t,0,L)); for(const z of [a,b]) if(Math.abs(z.t-t)>1){ const it=work.get(z.it); set(it,bendEnd(it.p,z.e,[r1(m.x),r1(m.y)])); } } }
  const out=[], fresh=[]; for(const [id,it] of items) if(!work.has(id)) out.push([id,null]); else if(work.get(id)!==it){ const v=work.get(id), P=it.p, Q=v.p; if(isRoad(it.k)&&v.by===it.by&&v.eg===it.eg&&v.wl===it.wl&&Math.abs(pathLen(P)-pathLen(Q))<4&&dist(P[0],Q[0])<4&&dist(P[P.length-1],Q[Q.length-1])<4&&Q.every(q=>nearest(q[0],q[1],P).d<1.5)) continue; out.push([id,v]); } for(const [id,it] of work) if(!items.has(id)) fresh.push(it); const ids_=makeIds(fresh); fresh.forEach((it,i)=>out.push([ids_[i],{...it,id:ids_[i]}])); return out; }

/* Lay out the streets of some areas again so that they fit their neighbours.
   redo: ids of areas to redo. Returns the edits as [[id, item or null]].
   zone: [box] around what has changed; only the areas there are looked at, and
   the outcome is the same as for the whole city. Without it, everything is.
   Nothing a person has drawn or touched is changed. */
function refitCity(items, ground, join, redo, makeIds, shore, zone){
  const work=new Map(items), again=new Set(redo), areas=new Areas(work), byId=new Map(areas.list.map(a=>[a.id,a])), on=join&&join!=='off', group=new Map(), add=[];
  const inZone=(b,m)=>!zone||zone.some(z=>boxHit(z,b,m)), scope=new Set(areas.list.filter(a=>again.has(a.id)||inZone(box(a),130))), mine_=by=>!zone||by.split('|').slice(1).some(id=>byId.has(id)?scope.has(byId.get(id)):!items.has(id));
  /* the areas in play and those beside them, and a look-up of just the ground they cover */
  const beside=set=>zone?new Set(areas.list.filter(a=>set.has(a)||[...set].some(b=>boxHit(box(a),box(b),130)))):null;
  const around=(list,set,m=700)=>{ const L=[...list]; if(!zone) return new Lookup(L,ground); const B=[...set].map(box); return new Lookup(L.filter(i=>i.k==='water'||i.k==='land'||isDist(i.k)||B.some(b=>boxHit(box(i),b,m))),ground); };
  /* a bridge or tunnel end belongs to the scope when it lands there, or the road it already has runs through it */
  const lands=(it,e)=>{ if(!zone) return true; const P=path(it), q=e?P[P.length-1]:P[0]; if(inZone([q[0],q[1],q[0],q[1]],900)) return true; for(const a of scope) if(boxHit(box(a),[q[0],q[1],q[0],q[1]],260)) return true; return (group.get('~x|'+it.id+'|'+e)||[]).some(o=>[...scope].some(a=>boxHit(box(o),box(a),60))); };
  for(const it of items.values()) if(it.by){ const l=group.get(it.by); l?l.push(it):group.set(it.by,[it]); }
  const crossed=by=>{ const [,id,e]=by.split('|'), it=items.get(id); return !zone||!it||lands(it,+e); };
  const live=id=>again.has(id)||group.has(id), sig=l=>JSON.stringify(l.map(i=>[i.k,i.p]));
  let n=0; const put=o=>{ const it={id:'+'+n++,...o}; work.set(it.id,it); add.push(it); return it; };
  const wipe=by=>{ for(const o of group.get(by)||[]) work.delete(o.id); };
  const replace=(by,l)=>{ if(sig(group.get(by)||[])===sig(l)) return false; wipe(by); l.forEach(q=>put({by,...q})); return true; };
  let runs=[];
  if(on){
    const own=[...items.values()].filter(i=>!i.by), ring=beside(scope), look=around(own,ring||[]), want=new Map(), touches=new Map(); runs=borders(areas,look,ring);
    const ask=(by,q,near)=>{ const l=want.get(by)||[]; l.push(...q); want.set(by,l); touches.set(by,near); };
    const free=(x,y,ang)=>!look.wet(x,y)&&look.near(x,y,45,(s,e)=>{ const q=s[4]; if(q.k==='river'||q.k==='rail') return e>6; if(q.k==='metro'||q.st) return true; return e+q.hw>32||offAngle(ang,Math.atan2(s[3]-s[1],s[2]-s[0]))>.4; });
    for(const r of runs){ if(!scope.has(r.a)&&!scope.has(r.b)) continue; if(r.b){ if(!live(r.a.id)&&!live(r.b.id)) continue; const k=joinOf(r.a,r.b,join); if(k==='avenue'||k==='street'||k==='wall') ask('~s|'+pairKey(r.a.id,r.b.id),pieces(r.p,free,40).map(p=>edgeRoad(r,k,p)),[r.a.id,r.b.id]); }
      else { const k=(r.a.bj||{})['~w']||shore; if(live(r.a.id)&&(k==='avenue'||k==='street')) ask('~w|'+r.a.id,pieces(r.p,(x,y,a)=>inItem(x,y,r.a)&&free(x,y,a),80).map(p=>({k,p})),[r.a.id]); } }
    const first=[...own]; for(const [by,l] of want) l.forEach((q,i)=>first.push({id:by[1]+i+hashStr(JSON.stringify(q.p)),...q})); const ends=own.filter(isCrossing).flatMap(it=>[0,1].filter(e=>((it.ln||[])[e]||'road')==='road'&&lands(it,e)).map(e=>[it,e])), ownRoads=own.filter(i=>isRoad(i.k)), look2=ends.length?new Lookup(first,ground):null;
    for(const [it,e] of ends){ if(touching(it,e,ownRoads)) continue; const p=landingRoad(it,e,areas,look2); if(!p) continue; const near=new Set(); for(const q of pieces(p,()=>true,0)[0]?p.flatMap((v,i)=>i?[0,.25,.5,.75,1].map(f=>[lerp(p[i-1][0],v[0],f),lerp(p[i-1][1],v[1],f)]):[]):[]){ const a=areas.at(q[0],q[1]); if(a) near.add(a.id); }
      if([...near].some(live)) ask('~x|'+it.id+'|'+e,[{k:'avenue',p}],[...near]); }
    for(const [by,l] of want) if(replace(by,l)) for(const a of touches.get(by)) if(group.has(a)) again.add(a);
    for(const [by,l] of group) if(/^~[sw]/.test(by)&&!want.has(by)&&mine_(by)){ wipe(by); for(const a of by.split('|').slice(1)) if(group.has(a)) again.add(a); }
    for(const [by,l] of group) if(/^~x/.test(by)&&!want.has(by)&&crossed(by)){ wipe(by); if(pathLen(l[0].p)>60) for(const A of areas.list) if(group.has(A.id)&&l[0].p.some(q=>inItem(q[0],q[1],A))) again.add(A.id); }
  }
  for(const id of again) wipe(id);
  const extra=[...again].map(id=>byId.get(id)).filter(a=>a&&!scope.has(a)); if(zone&&extra.length){ for(const a of extra) scope.add(a); if(on){ const ring=beside(scope); runs=borders(areas,around([...items.values()].filter(i=>!i.by),ring),ring); } }
  for(const A of areas.list){ if(!again.has(A.id)) continue; let s=suggestStreets(A,around(work.values(),[A]));
    if(on){ const P=PATTERNS[A.pat]||PATTERNS.grid, room=Math.min(P.a,P.b)*(A.sp||1)*.48, bends=new Map();
      for(const r of runs){ if(!r.b||(r.a!==A&&r.b!==A)) continue; const other=r.a===A?r.b:r.a; if(joinOf(r.a,r.b,join)==='none') continue;
        const mine=endsOn(r.p,s), theirs=endsOn(r.p,[...work.values()].filter(i=>i.by===other.id||(!i.by&&isRoad(i.k)&&!i.st))), pairs=[]; for(const a of mine) for(const b of theirs){ const d=Math.abs(a.t-b.t); if(d<room) pairs.push([d-(a.it.k===b.it.k&&a.it.k==='avenue'?room:0),a,b]); }
        pairs.sort((x,y)=>x[0]-y[0]); const got=[]; for(const [,a,b] of pairs){ if(got.some(([c,d])=>c===a||d===b||(c.t-a.t)*(d.t-b.t)<=0)) continue; got.push([a,b]); }
        for(const [a,b] of got){ const l=bends.get(a.it)||[]; l.push([a.e,joinOf(r.a,r.b,join)==='cross'?[r1(b.q[0]),r1(b.q[1])]:[r1(b.x),r1(b.y)]]); bends.set(a.it,l); } }
      s=s.map(q=>{ const b=bends.get(q); if(!b) return q; let p=q.p; for(const [e,to] of b) if(dist(e?p[p.length-1]:p[0],to)>.5) p=bendEnd(p,e,to); return {...q,p}; }); }
    s.forEach(q=>put({by:A.id,...q})); }
  if(on){ // streets carried across a border, and short links from crossings
    const after=new Map(), ask=(by,q)=>{ const l=after.get(by)||[]; l.push(q); after.set(by,l); };
    const cross=runs.filter(r=>r.b&&(scope.has(r.a)||scope.has(r.b))&&joinOf(r.a,r.b,join)==='cross');
    if(cross.length){ const look=around([...work.values()].filter(i=>!/^~c/.test(i.by||'')),beside(scope)||[]);
      for(const r of cross){ const roads=[...work.values()].filter(i=>isRoad(i.k)&&!i.st&&(i.by===r.a.id||i.by===r.b.id)), ends=endsOn(r.p,roads);
        for(const a of ends){ if(ends.some(b=>b!==a&&b.it!==a.it&&dist(a.q,b.q)<1)) continue; const p=a.it.p, f=a.e?p[p.length-2]:p[1], l=dist(f,a.q)||1, ux=(a.q[0]-f[0])/l, uy=(a.q[1]-f[1])/l; let to=null;
          for(let t=4;t<170&&!to;t+=3){ const x=a.q[0]+ux*t,y=a.q[1]+uy*t; if(look.wet(x,y)||look.inPark(x,y)) break; look.near(x,y,20,(s,e)=>{ if(s[4].id===a.it.id||s[4].st||!isRoad(s[4].k)||s[4].k==='highway') return true; if(e+s[4].hw<3){ to=[r1(x),r1(y)]; return false; } return true; }); }
          if(to) ask('~c|'+pairKey(r.a.id,r.b.id),{k:a.it.k,p:[a.q,to]}); } } }
    const roads=[...work.values()].filter(i=>isRoad(i.k)), look=new Lookup([...work.values()].filter(i=>i.k==='water'||i.k==='land'),ground);
    for(const it of [...work.values()]) if(isCrossing(it)&&!it.by) for(const e of [0,1]){ if(!lands(it,e)) continue; const m=(it.ln||[])[e]||'road', by='~x|'+it.id+'|'+e; if(m==='none'||touching(it,e,roads)) continue; const p=nearLink(it,e,roads,look); if(p) ask(by,{k:it.k==='street'||it.k==='alley'?it.k:'avenue',p}); }
    for(const by of group.keys()) if(/^~c/.test(by)&&!after.has(by)&&mine_(by)) wipe(by);
    for(const [by,l] of after) if(group.has(by)&&[...work.values()].some(i=>i.by===by)) replace(by,l); else l.forEach(q=>put({by,...q}));
  }
  // no stub left past the last corner, and no street that stops just short of the next
  const laid=new Set(add.filter(i=>again.has(i.by)&&work.has(i.id)).map(i=>i.id)); if(laid.size) for(let k=0;k<2;k++){ const B=[...again].map(id=>byId.get(id)).filter(Boolean).map(box), near=new Map([...work].filter(([,i])=>!isRoad(i.k)||B.some(b=>boxHit(box(i),b,150)))), l=looseEnds(near,ground,laid); if(!l.length) break; for(const [id,v] of l){ work.set(id,v); add[add.findIndex(i=>i.id===id)]=v; } }
  // hand back only what changed, reusing an old id where the item is the same
  const gone=[...items.keys()].filter(id=>!work.has(id)), old=new Map(gone.map(id=>[items.get(id).by+JSON.stringify([items.get(id).k,items.get(id).p,items.get(id).s||0]),id])), fresh=[], kept=new Set();
  for(const it of add){ if(!work.has(it.id)) continue; const id=old.get(it.by+JSON.stringify([it.k,it.p,it.s||0])); if(id&&!kept.has(id)) kept.add(id); else fresh.push(it); }
  const ids=makeIds(fresh); return [...gone.filter(id=>!kept.has(id)).map(id=>[id,null]),...fresh.map((it,i)=>[ids[i],{...it,id:ids[i]}])];
}
/* The areas next to this one, for the panel: [{id, n}], and whether it meets water */
function neighbours(d, items, ground){ const areas=new Areas(items), look=new Lookup([...items.values()].filter(i=>['water','land'].includes(i.k)),ground), seen=new Map(); let water=false;
  if(!areas.list.includes(d)) return {list:[],water}; for(const r of borders(areas,look,new Set(areas.list.filter(a=>a===d||boxHit(box(a),box(d),130))))){ if(!r.b){ if(r.a===d) water=true; continue; } const o=r.a===d?r.b:r.b===d?r.a:null; if(o) seen.set(o.id,o); } return {list:[...seen.values()],water}; }
