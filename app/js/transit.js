/* Public transit: which stations a line serves, suggested lines and stations,
   and how long a trip takes. A line is an ordinary map item (kind metro, or a
   ferry); a station belongs to every line that passes right by it, so moving
   either one is all it takes to change the network.
     tm  service type    ev  minutes between services    kph  average speed   */
'use strict';

const SERVICES = { // speeds include normal running, not stops
  metro:    {label:'Metro or El', kph:42, ev:6, gap:1400, stop:.6},
  commuter: {label:'Commuter rail', kph:65, ev:20, gap:3500, stop:1},
  tram:     {label:'Streetcar', kph:22, ev:8, gap:500, stop:.5},
  bus:      {label:'Bus', kph:20, ev:12, gap:450, stop:.4},
};
const FERRY = {label:'Ferry', kph:24, ev:30, stop:3};
const isLine = i => i.k==='metro' || i.k==='ferry'&&!i.lane;
const serviceOf = i => i.k==='ferry' ? FERRY : SERVICES[i.tm]||SERVICES.metro;
const speedOf = i => i.kph||serviceOf(i).kph, everyOf = i => i.ev||serviceOf(i).ev;
const REACH = 30, WALK = 4.6*1000/60; // metres from track to platform; metres walked in a minute

const isLoop = l => { const p=path(l); return p.length>3&&dist(p[0],p[p.length-1])<60; };
/* bs: a stop for buses and streetcars only */
const small = l => l.tm==='bus'||l.tm==='tram', serves = (l,s) => !s.bs||small(l);
/* Stations along a line in order: [{it, t}] */
function stopsOn(line, items){ const p=path(line), b=box(line), out=[]; for(const s of items.values()) if(s.k==='station'&&!s.un&&serves(line,s)&&boxHit(box(s),b,REACH)){ const a=along(p,s.p[0][0],s.p[0][1]); if(a.d<=REACH) out.push({it:s,t:a.t}); } return out.sort((a,b)=>a.t-b.t); }
const linesAt = (st, items) => [...items.values()].filter(l=>isLine(l)&&serves(l,st)&&along(path(l),st.p[0][0],st.p[0][1]).d<=REACH);

/* ---- names for new stations ---- */
function stationNamer(items){ const used=new Set(), places=[], areas=[]; for(const i of items.values()){ if(i.k==='station'&&i.n) used.add(i.n); if(!i.n||i.un||i.gm||i.gp) continue; const q=i.k==='park'&&!i.pl?null:pinOf(i); if(q&&!['town','crime','lair','hideout'].includes(q.pt)||!q&&i.k==='building') places.push([i.n,centroid(i.p.length>2?path(i):[i.p[0],i.p[0],i.p[0]])]); else if(isDist(i.k)) areas.push(i); }
  const roads=[...items.values()].filter(i=>isRoad(i.k)&&i.n&&!i.st&&!i.gm); areas.sort((a,b)=>(a.k==='hood')-(b.k==='hood')||(a.o||0)-(b.o||0));
  return (x,y)=>{ const take=n=>{ if(!n||used.has(n)) return null; used.add(n); return n; }; let best=null,bd=450; for(const [n,c] of places){ const d=Math.hypot(c[0]-x,c[1]-y); if(d<bd&&!used.has(n)){bd=d;best=n;} } if(best) return take(best);
    const near=roads.map(r=>[along(path(r),x,y).d,r.n]).filter(q=>q[0]<60).sort((a,b)=>a[0]-b[0]); const street=near[0]&&take(near[0][1]); if(street) return street;
    let A=null; for(const a of areas) if(inItem(x,y,a)) A=a; if(!A) return take('Riverside')||null; const c=middle(A), b=box(A), dx=(x-c[0])/((b[2]-b[0])||1), dy=(y-c[1])/((b[3]-b[1])||1), side=Math.abs(dx)>Math.abs(dy)?(dx>0?'East':'West'):(dy>0?'South':'North'), mid=Math.hypot(dx,dy)<.16;
    const tries=mid?[A.n,A.n+' Center']:[]; tries.push(`${side} ${A.n}`,`${A.n} ${side==='East'||side==='West'?(dy>0?'South':'North'):(dx>0?'East':'West')}`,A.n+' Junction',A.n+' Square',A.n+' Cross',A.n+' Gate',A.n+' Yards'); for(const t of tries){ const n=take(t); if(n) return n; } for(let i=2;i<200;i++){ const n=take(`${A.n} ${i}`); if(n) return n; } return null; }; }

/* Stations for one line: both ends, wherever it crosses another line, and
   evenly between. Stations already there are kept and spaced around. */
function suggestStations(line, items, gap, namer, ground){ const p=path(line), L=pathLen(p), out=[], at=t=>{ let l=0; for(let i=1;i<p.length;i++){ const d=dist(p[i-1],p[i]); if(l+d>=t&&d){ const f=(t-l)/d; return [lerp(p[i-1][0],p[i][0],f),lerp(p[i-1][1],p[i][1],f)]; } l+=d; } return p[p.length-1]; };
  const wet=new Lookup([...items.values()].filter(i=>i.k==='water'||i.k==='land'),ground), fixed=stopsOn(line,items).map(s=>s.t), marks=[...fixed], loop=isLoop(line), far=(t,d)=>marks.every(m=>Math.abs(m-t)>d&&(!loop||L-Math.abs(m-t)>d)); const put=t=>{ marks.push(t); out.push(t); };
  if(line.k==='ferry'){ if(far(0,100)) put(0); if(far(L,100)) put(L); }
  else { const inset=Math.min(60,L*.05); for(const o of items.values()) if(o.id!==line.id&&isLine(o)&&small(o)===small(line)&&boxHit(box(o),box(line))){ const q=path(o); let l=0; for(let i=1;i<p.length;i++){ const a=p[i-1],b=p[i],d=dist(a,b); for(let j=1;j<q.length;j++){ const c=q[j-1],e=q[j],rx=b[0]-a[0],ry=b[1]-a[1],sx=e[0]-c[0],sy=e[1]-c[1],z=rx*sy-ry*sx; if(!z) continue; const t=((c[0]-a[0])*sy-(c[1]-a[1])*sx)/z,u=((c[0]-a[0])*ry-(c[1]-a[1])*rx)/z; if(t>=0&&t<=1&&u>=0&&u<=1){ const x=l+t*d, w=at(x); if(!wet.wet(w[0],w[1])&&far(x,gap*.4)) put(x); } } l+=d; } }
    if(!loop){ if(far(inset,gap*.45)) put(inset); if(far(L-inset,gap*.45)) put(L-inset); } else if(!marks.length) put(0);
    marks.sort((a,b)=>a-b); const m=[...marks]; if(loop) m.push(m[0]+L); for(let i=1;i<m.length;i++){ const n=Math.round((m[i]-m[i-1])/gap); for(let k=1;k<n;k++){ const t=(m[i-1]+(m[i]-m[i-1])*k/n)%L, w=at(t); if(!wet.wet(w[0],w[1])) out.push(t); } } }
  return out.sort((a,b)=>a-b).map(t=>{ const q=at(t), n=namer(q[0],q[1]); return {k:'station',p:[[r1(q[0]),r1(q[1])]],by:line.id,...(n?{n}:{}),...(line.tm==='bus'||line.tm==='tram'?{z0:2,bs:1}:{})}; }); }

/* ---- suggested lines ---- */
/* A coarse grid of the city: cheap along main roads, dear across water. */
class Ways {
  constructor(items, ground){ const areas=[...items.values()].filter(i=>i.k==='district'&&!i.sb); let b=boxOf(areas.flatMap(a=>path(a))); this.x=b[0]-600; this.y=b[1]-600; const w=b[2]-b[0]+1200, h=b[3]-b[1]+1200; this.c=Math.max(45,Math.sqrt(w*h/160000)); this.w=Math.ceil(w/this.c); this.h=Math.ceil(h/this.c); const N=this.w*this.h, g=this.g=new Float32Array(N);
    const look=new Lookup([...items.values()].filter(i=>['water','land','park','yard'].includes(i.k)),ground); for(let j=0;j<this.h;j++) for(let i=0;i<this.w;i++){ const [x,y]=this.pt(j*this.w+i); g[j*this.w+i]=look.wet(x,y)?7:look.inPark(x,y)?4:2.6; }
    const mark=(it,v)=>{ const p=path(it); for(let i=1;i<p.length;i++){ const n=Math.max(1,Math.ceil(dist(p[i-1],p[i])/this.c*2)); for(let s=0;s<=n;s++){ const k=this.cell(lerp(p[i-1][0],p[i][0],s/n),lerp(p[i-1][1],p[i][1],s/n)); if(k>=0) g[k]=Math.min(g[k],v); } } };
    for(const it of items.values()){ if(it.k==='street'&&!it.st) mark(it,1.7); else if(it.k==='avenue'&&!it.st) mark(it,1); } for(const it of items.values()) if(it.k==='metro'&&it.by!=='~net') mark(it,.7); else if(isRoad(it.k)&&(it.st==='bridge'||it.st==='tunnel'||it.st==='causeway')) mark(it,1.6); }
  pt(k){ return [this.x+(k%this.w+.5)*this.c,this.y+(Math.floor(k/this.w)+.5)*this.c]; }
  cell(x,y){ const i=Math.floor((x-this.x)/this.c),j=Math.floor((y-this.y)/this.c); return i<0||j<0||i>=this.w||j>=this.h?-1:j*this.w+i; }
  /* cheapest way from a to b: heap-based search over the grid, charging for turns */
  route(a,b){ const W=this.w,H=this.h,s=this.cell(...a),t=this.cell(...b),N=W*H,best=new Float32Array(N).fill(1e9),from=new Int32Array(N).fill(-1),dirOf=new Int8Array(N).fill(-1),heap=[],tx=t%W,ty=Math.floor(t/W); const D=[[1,0],[1,1],[0,1],[-1,1],[-1,0],[-1,-1],[0,-1],[1,-1]];
    const push=(f,k)=>{ let i=heap.length; heap.push([f,k]); while(i){ const p=(i-1)>>1; if(heap[p][0]<=heap[i][0]) break; [heap[p],heap[i]]=[heap[i],heap[p]]; i=p; } }, pop=()=>{ const r=heap[0],l=heap.pop(); if(heap.length){ heap[0]=l; let i=0; for(;;){ let c=2*i+1; if(c>=heap.length) break; if(c+1<heap.length&&heap[c+1][0]<heap[c][0]) c++; if(heap[i][0]<=heap[c][0]) break; [heap[c],heap[i]]=[heap[i],heap[c]]; i=c; } } return r; };
    if(s<0||t<0) return null; best[s]=0; push(0,s); const shut=new Uint8Array(N); while(heap.length){ const [,k]=pop(); if(shut[k]) continue; shut[k]=1; if(k===t) break; const x=k%W,y=(k-x)/W; for(let d=0;d<8;d++){ const nx=x+D[d][0],ny=y+D[d][1]; if(nx<0||ny<0||nx>=W||ny>=H) continue; const q=ny*W+nx, turn=dirOf[k]<0?0:Math.min((d-dirOf[k]+8)%8,(dirOf[k]-d+8)%8), c=best[k]+(d%2?1.414:1)*(this.g[k]+this.g[q])/2+turn*.9; if(c<best[q]){ best[q]=c; from[q]=k; dirOf[q]=d; push(c+Math.hypot(nx-tx,ny-ty)*.7,q); } } }
    if(from[t]<0&&s!==t) return null; const out=[]; for(let k=t;k>=0;k=from[k]) out.push(k); return out.reverse(); }
}
const DRIVE = {highway:88, ramp:45, avenue:34, street:24, alley:12}; // km/h on an ordinary day, lights and all
/* The street plan as a graph, so a line can follow real avenues round real corners. */
class Streets {
  /* car: every road counts, costs go by speed, and highways can only be joined at a ramp or an end */
  constructor(items,car){ this.pts=[]; this.out=[]; this.edges=[]; this.cell=new Map(); const C=120, key=(x,y)=>Math.floor(x/C)*100003+Math.floor(y/C), cost={highway:1.5,avenue:1,street:1.9};
    const roads=[]; if(car){ const all=[...items.values()].filter(i=>isRoad(i.k)), exits=new Set(all.filter(i=>i.rp&&i.by).map(i=>i.by.split('|')[1])); for(const it of all) roads.push({p:path(it),c:DRIVE.highway/DRIVE[it.rp?'ramp':it.k],ramp:it.rp,wide:(it.w||KINDS[it.k].w)/2,over:!!it.st&&it.st!=='causeway'||it.k==='highway'&&exits.has(it.id)||!!it.rp,cut:[]}); }
    else for(const it of items.values()) if((it.k in cost)&&!it.rp||(it.k==='metro'&&it.by!=='~net'&&it.tm!=='bus'&&it.tm!=='tram')) roads.push({p:path(it),c:it.k==='metro'?.7:it.st?1.2:cost[it.k],over:it.st&&it.st!=='causeway',cut:[]});
    const segs=new Map(); roads.forEach((r,i)=>{ let l=0; r.at=[0]; for(let j=1;j<r.p.length;j++){ const a=r.p[j-1],b=r.p[j],d=dist(a,b),n=Math.max(1,Math.ceil(d/C)); r.at.push(l+=d); r.cut.push([r.at[j],b]); const q=new Set(); for(let z=0;z<=n*2;z++){ const x=lerp(a[0],b[0],z/n/2),y=lerp(a[1],b[1],z/n/2); for(const dx of [-12,12]) for(const dy of [-12,12]) q.add(key(x+dx,y+dy)); } for(const k of q){ const m=segs.get(k); m?m.push([i,j]):segs.set(k,[[i,j]]); } } r.cut.push([0,r.p[0]]); });
    const done=new Set(); for(const l of segs.values()) for(let u=0;u<l.length;u++) for(let v=u+1;v<l.length;v++){ const [i,j]=l[u],[m,n]=l[v]; if(i===m) continue; const id=i+','+j+','+m+','+n; if(done.has(id)) continue; done.add(id); const A=roads[i],B=roads[m],a=A.p[j-1],b=A.p[j],c=B.p[n-1],d=B.p[n],rx=b[0]-a[0],ry=b[1]-a[1],sx=d[0]-c[0],sy=d[1]-c[1],z=rx*sy-ry*sx, La=Math.hypot(rx,ry),Lb=Math.hypot(sx,sy); if(!La||!Lb) continue;
      const add=(t,w)=>{ const p=[a[0]+rx*t,a[1]+ry*t]; A.cut.push([A.at[j-1]+La*t,p]); B.cut.push([B.at[n-1]+Lb*w,p]); }; let hit=false; if(Math.abs(z)>1e-6*La*Lb){ const t=((c[0]-a[0])*sy-(c[1]-a[1])*sx)/z,w=((c[0]-a[0])*ry-(c[1]-a[1])*rx)/z, ea=12/La, eb=12/Lb; if(t>=-ea&&t<=1+ea&&w>=-eb&&w<=1+eb){ const mid=(R,l)=>l>15&&R.at[R.at.length-1]-l>15, end=car?(A.over&&mid(A,A.at[j-1]+La*t)||B.over&&mid(B,B.at[n-1]+Lb*w)):(A.over&&t*La>15&&(1-t)*La>15)||(B.over&&w*Lb>15&&(1-w)*Lb>15); if(!end) add(clamp(t,0,1),clamp(w,0,1)); hit=true; } }
      if(!hit) for(const [p,t] of [[a,0],[b,1]]) for(const [q,w] of [[c,0],[d,1]]) if(dist(p,q)<12) add(t,w); }
    if(car) for(const r of roads) if(r.ramp) for(const [e,at] of [[r.p[0],0],[r.p[r.p.length-1],r.at[r.at.length-1]]]){ let b=null, bd=1e9; for(const q of roads) if(!q.ramp){ const a=along(q.p,e[0],e[1]); if(a.d<q.wide+16&&a.d-q.wide<bd){ bd=a.d-q.wide; b=[q,a]; } } if(b){ const p=stretch(b[0].p,b[1].t,b[1].t+.01)[0]||e; b[0].cut.push([b[1].t,p]); r.cut.push([at+(at?.01:-.01),p]); } }
    for(const r of roads){ r.cut.sort((a,b)=>a[0]-b[0]); let last=-1; for(const [,p] of r.cut){ const k=this.node(p); if(last>=0&&k!==last){ const L=dist(this.pts[last],this.pts[k]); this.out[last].push(this.edges.length); this.edges.push([last,k,L*r.c,L]); this.out[k].push(this.edges.length); this.edges.push([k,last,L*r.c,L]); } last=k; } }
    // bridges and tracks that stop short of the street plan are taken to reach it
    for(const r of roads) if((r.over||r.c<1)&&!r.ramp) for(const p of [r.p[0],r.p[r.p.length-1]]){ const k=this.node(p); if(this.out[k].length!==1) continue; const m=this.close(p,500,k); if(m<0) continue; const L=dist(this.pts[k],this.pts[m]); this.out[k].push(this.edges.length); this.edges.push([k,m,L*2,L]); this.out[m].push(this.edges.length); this.edges.push([m,k,L*2,L]); }
    this.used=new Float32Array(this.edges.length).fill(1); }
  node(p){ const i=Math.floor(p[0]/14),j=Math.floor(p[1]/14); for(let a=-1;a<=1;a++) for(let b=-1;b<=1;b++) for(const k of this.cell.get((i+a)*1000003+j+b)||[]) if(dist(this.pts[k],p)<12) return k; const k=this.pts.length; this.pts.push(p); this.out.push([]); const q=i*1000003+j, l=this.cell.get(q); l?l.push(k):this.cell.set(q,[k]); return k; }
  close(p,max,not){ let b=-1,bd=max; for(let i=0;i<this.pts.length;i++) if(i!==not&&this.out[i].length>2){ const d=dist(this.pts[i],p); if(d<bd){bd=d;b=i;} } return b; }
  /* best way between two nodes, charging for each turn: search over directed edges */
  route(s,t){ const E=this.edges, best=new Float32Array(E.length).fill(1e9), from=new Int32Array(E.length).fill(-1), shut=new Uint8Array(E.length), heap=[], P=this.pts, T=P[t];
    const push=(f,k)=>{ let i=heap.length; heap.push([f,k]); while(i){ const p=(i-1)>>1; if(heap[p][0]<=heap[i][0]) break; [heap[p],heap[i]]=[heap[i],heap[p]]; i=p; } }, pop=()=>{ const r=heap[0],l=heap.pop(); if(heap.length){ heap[0]=l; let i=0; for(;;){ let c=2*i+1; if(c>=heap.length) break; if(c+1<heap.length&&heap[c+1][0]<heap[c][0]) c++; if(heap[i][0]<=heap[c][0]) break; [heap[c],heap[i]]=[heap[i],heap[c]]; i=c; } } return r; };
    const reach=(e,c,f)=>{ if(c<best[e]){ best[e]=c; from[e]=f; push(c+dist(P[E[e][1]],T)*.7,e); } }; for(const e of this.out[s]) reach(e,E[e][2]*this.used[e],-1);
    while(heap.length){ const [,e]=pop(); if(shut[e]) continue; shut[e]=1; const [a,b]=E[e]; if(b===t){ const out=[b]; const es=[]; for(let q=e;q>=0;q=from[q]){ out.push(E[q][0]); es.push(q); } return {nodes:out.reverse(),edges:es}; }
      const h=Math.atan2(P[b][1]-P[a][1],P[b][0]-P[a][0]); for(const n of this.out[b]){ if(n===(e^1)||shut[n]) continue; const c=P[E[n][1]], d=Math.abs(Math.atan2(Math.sin(Math.atan2(c[1]-P[b][1],c[0]-P[b][0])-h),Math.cos(Math.atan2(c[1]-P[b][1],c[0]-P[b][0])-h))); reach(n,best[e]+E[n][2]*this.used[n]+(d>.35?d*170:d*40),e); } } return null; }
}
/* n lines through a hub, reaching every main area, then crosstown lines.
   Returns [{k:'metro', n, c, tm, st, p}] */
function suggestNetwork(items, ground, o){
  const areas=[...items.values()].filter(i=>i.k==='district'&&!i.sb); if(areas.length<2) return []; const R=rng((o.seed||1)*7+(o.tm||'metro').length), ways=new Ways(items,ground), web=new Streets(items), hub=areas.find(a=>a.id===o.hub)||defaultHub(areas), spot=new Map();
  for(const a of areas){ let m=middle(a), best=1e9, bp=m; const r=Math.sqrt(Math.abs(area(path(a))))*.16; for(let i=0;i<40;i++){ const x=m[0]+(R()-.5)*2*r,y=m[1]+(R()-.5)*2*r,k=ways.cell(x,y); if(k<0||!inItem(x,y,a)) continue; const c=ways.g[k]+R()*.4; if(c<best){best=c;bp=[x,y];} } spot.set(a.id,bp); }
  const H=spot.get(hub.id), left=new Set(areas.filter(a=>a!==hub)), ang=a=>{ const p=spot.get(a.id); return Math.atan2(p[1]-H[1],p[0]-H[0]); }, far=a=>dist(spot.get(a.id),H), apart=(a,b)=>Math.abs(Math.atan2(Math.sin(ang(a)-ang(b)),Math.cos(ang(a)-ang(b)))), used=new Set(), out=[], ends=[];
  // track someone has already drawn, such as a rail bridge, gets a line of its own
  const bySize=(p)=>areas.map(a=>[inItem(p[0],p[1],a)?0:nearest(p[0],p[1],path(a),true).d,a]).sort((x,y)=>x[0]-y[0])[0][1], tracks=o.tm==='bus'||o.tm==='tram'?[]:[...items.values()].filter(i=>i.k==='metro'&&i.by!=='~net'&&!i.tm&&!stopsOn(i,items).length).map(i=>{ const p=path(i), e=[bySize(p[0]),bySize(p[p.length-1])]; return far(e[0])<far(e[1])?e.reverse():e; }).filter(e=>e[0]!==e[1]);
  // buses keep off the streets that already have a line
  if(o.tm==='bus'||o.tm==='tram') for(const l of items.values()) if(l.k==='metro'&&!small(l)){ const b=box(l), p=path(l); web.edges.forEach((e,i)=>{ const u=web.pts[e[0]],v=web.pts[e[1]],m=[(u[0]+v[0])/2,(u[1]+v[1])/2]; if(boxHit(b,[...m,...m],20)&&nearest(m[0],m[1],p).d<15) web.used[i]=2; }); }
  /* one leg: the grid finds where to cross water, the street plan does the rest */
  const leg=(a,b,mine)=>{ const cells=ways.route(a,b); if(!cells) return null; const runs=[]; for(const c of cells){ const wet=ways.g[c]>5, l=runs[runs.length-1]; l&&l.wet===wet?l.c.push(c):runs.push({wet,c:[c]}); } const out=[];
    for(const q of runs){ const pts=q.c.map(c=>ways.pt(c)); if(q.wet){ if(q.c.length<3) out.push(...pts); continue; } const s=web.close(pts[0],420), t=web.close(pts[pts.length-1],420), r=s>=0&&t>=0&&s!==t?web.route(s,t):null, p=r&&r.nodes.map(n=>web.pts[n]);
      if(p&&pathLen(p)<pathLen(pts)*1.7+300){ out.push(...p); mine.push(...r.edges); } else if(q.c.length>4||runs.length===1) out.push(...simplify(pts,ways.c*.95)); else out.push(pts[q.c.length>>1]); }
    return out; };
  const lay=(stops)=>{ const mine=[]; let p=[]; for(let i=1;i<stops.length;i++){ const l=leg(spot.get(stops[i-1].id),spot.get(stops[i].id),mine); if(!l) return null; p=p.concat(l); }
    // drop the spur where a line doubles back on itself
    const seen=new Map(), clean=[], id=q=>Math.round(q[0])+','+Math.round(q[1]); for(const q of p){ const k=id(q); if(seen.has(k)){ while(clean.length&&id(clean[clean.length-1])!==k) seen.delete(id(clean.pop())); } else { seen.set(k,1); clean.push(q); } } if(clean.length<2||pathLen(clean)<800) return null;
    for(const e of mine){ web.used[e]=2.6; web.used[e^1]=2.6; } const dots=[]; for(let i=1;i<clean.length;i++){ const n=Math.max(1,Math.round(dist(clean[i-1],clean[i])/60)); for(let z=0;z<n;z++) dots.push([lerp(clean[i-1][0],clean[i][0],z/n),lerp(clean[i-1][1],clean[i][1],z/n)]); } for(const a of areas) if(dots.filter(q=>inItem(q[0],q[1],a)).length*60>500) left.delete(a);
    return simplify(clean,2).map(q=>[r1(q[0]),r1(q[1])]); };
  for(let i=0;i<o.n;i++){ let p=null, tries=0; while(!p&&tries++<6){ let stops; const outer=areas.filter(a=>a!==hub);
      if(tries===1&&tracks[i]) stops=[...tracks[i],...(tracks[i].includes(hub)?[]:[hub])];
      else if(left.size||i<2){ const pool=left.size?[...left]:outer.filter(a=>!used.has(a.id)).concat(outer).slice(0,outer.length), a=pool.sort((x,y)=>far(y)-far(x)+(R()-.5)*1500)[0], rest=outer.filter(b=>b!==a), b=rest.map(b=>[apart(a,b)*1.1+(left.has(b)?1.6:0)-(used.has(b.id)?.5:0)+R()*.5,b]).sort((x,y)=>y[0]-x[0])[0]; stops=b&&(apart(a,b[1])>.9||left.has(b[1]))?[a,hub,b[1]]:[a,hub]; }
      else { const pairs=[]; for(const a of outer) for(const b of outer) if(a.id<b.id&&!ends.some(e=>e.includes(a.id)&&e.includes(b.id))) pairs.push([dist(spot.get(a.id),spot.get(b.id))*(.5+R()*.5)-ends.flat().filter(e=>e===a.id||e===b.id).length*900,a,b]); if(!pairs.length) return out; const q=pairs.sort((x,y)=>y[0]-x[0])[0]; stops=[q[1],q[2]]; }
      p=lay(stops); ends.push(stops.map(s=>s.id)); stops.forEach(s=>used.add(s.id)); if(p){ const c=o.colors[i%o.colors.length]; out.push({k:'metro',n:(o.names&&o.names[i%o.colors.length]||'Line '+(i+1))+(i>=o.colors.length?' '+(Math.floor(i/o.colors.length)+1):''),c,s:0,p,by:'~net',...(o.tm&&o.tm!=='metro'?{tm:o.tm}:{}),...(o.st?{st:o.st}:{})}); } } }
  return out;
}
/* the hub, unless someone picks: the most central of the tallest parts of town */
function defaultHub(areas){ const c=areas.map(a=>middle(a)), m=[c.reduce((s,q)=>s+q[0],0)/c.length,c.reduce((s,q)=>s+q[1],0)/c.length], tall={towers:0,deco:1500,loft:3000}; return areas.map((a,i)=>[dist(c[i],m)+(tall[a.fab]??6000),a]).sort((x,y)=>x[0]-y[0])[0][1]; }

/* ---- trips ---- */
class Network {
  constructor(items, seen){ this.lines=[...items.values()].filter(i=>isLine(i)&&(!seen||seen(i))).map(l=>({l,loop:isLoop(l),L:pathLen(path(l)),stops:stopsOn(l,items).filter(s=>!seen||seen(s.it))})).filter(q=>q.stops.length>1); this.st=new Map(); for(const q of this.lines) q.stops.forEach((s,i)=>{ const a=this.st.get(s.it.id)||{it:s.it,on:[]}; a.on.push([q,i]); this.st.set(s.it.id,a); }); }
  /* quickest way between two points: {min, legs} */
  trip(A,B){ const S=[...this.st.values()], walk=(p,q)=>dist(p,q)*1.25/WALK, straight=walk(A,B), best=new Map(), prev=new Map(), open=new Map(), relax=(k,c,p)=>{ if(c<(best.get(k)??1e9)-1e-9){ best.set(k,c); prev.set(k,p); open.set(k,c); } };
    const nearest=p=>S.map(s=>[walk(p,s.it.p[0]),s]).sort((a,b)=>a[0]-b[0]).filter((q,i)=>i<8||q[0]<15), last=new Map(nearest(B).map(([m,s])=>[s.it.id,m]));
    relax('end',straight,{walk:straight,from:null}); for(const [m,s] of nearest(A)) relax('s|'+s.it.id,m,{walk:m,from:null});
    while(open.size){ let k=null,c=1e9; for(const [q,v] of open) if(v<c){c=v;k=q;} open.delete(k); if(k==='end') break; const [t,id,li]=k.split('|');
      if(t==='s'){ const s=this.st.get(id); if(last.has(id)) relax('end',c+last.get(id),{walk:last.get(id),from:k}); for(const [q,i] of s.on) relax('r|'+this.lines.indexOf(q)+'|'+i,c+everyOf(q.l)/2+(prev.get(k).from?1:0),{board:q,from:k}); for(const o of S) if(o!==s){ const m=walk(s.it.p[0],o.it.p[0]); if(m<8) relax('s|'+o.it.id,c+m+.5,{walk:m,from:k}); } }
      else { const q=this.lines[+id], i=+li, v=speedOf(q.l)*1000/60, sv=serviceOf(q.l); for(const d of [1,-1]){ let j=i+d; if(q.loop) j=(j+q.stops.length)%q.stops.length; if(j<0||j>=q.stops.length||j===i) continue; let g=Math.abs(q.stops[j].t-q.stops[i].t); if(q.loop) g=Math.min(g,q.L-g); relax(`r|${id}|${j}`,c+g/v+sv.stop,{ride:q,from:k,j}); } relax('s|'+q.stops[i].it.id,c+.3,{off:q,from:k}); } }
    const steps=[]; for(let k='end';k;k=prev.get(k).from) steps.unshift([k,prev.get(k),best.get(k)]); const legs=[]; let ride=null;
    for(const [k,p,c] of steps){ const id=k.split('|')[1]; if(p.walk!=null){ if(p.walk>.4) legs.push({walk:p.walk,to:k==='end'?null:this.st.get(id).it}); } else if(p.board){ const i=+k.split('|')[2]; ride={line:p.board.l,from:p.board.stops[i].it,n:0,ids:[p.board.stops[i].t],wait:everyOf(p.board.l)/2,c0:c}; legs.push(ride); } else if(p.ride){ ride.n++; ride.min=c-ride.c0; ride.to=p.ride.stops[p.j].it; ride.ids.push(p.ride.stops[p.j].t); } }
    return {min:best.get('end'),legs:legs.filter(l=>l.walk!=null||l.n),walkAll:straight}; }
}
/* the stretch of a line between two distances along it */
function stretch(p, a, b){ if(a>b) [a,b]=[b,a]; const out=[]; let l=0; for(let i=1;i<p.length;i++){ const d=dist(p[i-1],p[i]), f=(a-l)/d, g=(b-l)/d; if(d&&g>=0&&f<=1){ if(!out.length) out.push([lerp(p[i-1][0],p[i][0],clamp(f,0,1)),lerp(p[i-1][1],p[i][1],clamp(f,0,1))]); out.push([lerp(p[i-1][0],p[i][0],clamp(g,0,1)),lerp(p[i-1][1],p[i][1],clamp(g,0,1))]); } l+=d; if(l>=b) break; } return out; }
