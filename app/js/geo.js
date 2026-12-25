/* Geometry helpers and the list of things a map can hold.
   Everything on the map is an "item": {id, k: kind, p: [[x,y],...], ...}.
   Units are metres; x grows east, y grows south.
   Items are never changed in place: an edit makes a new object, so the
   WeakMap caches below stay correct by themselves. */
'use strict';

const KINDS = {
  // areas
  water:    {label:'Water', shape:'area', group:'terrain', smooth:1, z:[-1,2]},
  land:     {label:'Island or Land', shape:'area', group:'terrain', smooth:1, z:[-1,2]},
  park:     {label:'Park', shape:'area', group:'terrain', z:[1,3]},
  hill:     {label:'Hill', shape:'area', group:'terrain', smooth:1, z:[1,3]},
  district: {label:'District', shape:'area', group:'district', z:[0,2]},
  hood:     {label:'Neighborhood', shape:'area', group:'district', z:[1,3]},
  zone:     {label:'Zone', shape:'area', group:'zone', z:[-1,3]},
  turf:     {label:'Turf', shape:'area', group:'turf', z:[0,3]},
  building: {label:'Building', shape:'area', group:'building', z:[2,3]},
  // lines
  river:    {label:'River', shape:'line', group:'terrain', smooth:1, w:80, z:[0,3]},
  yard:     {label:'Rail Yard', shape:'area', group:'terrain', z:[1,3]},
  pier:     {label:'Pier', shape:'line', group:'terrain', w:24, z:[2,3]},
  highway:  {label:'Highway', shape:'line', group:'road', smooth:1, w:30, rank:4, z:[0,3]},
  avenue:   {label:'Avenue', shape:'line', group:'road', w:20, rank:3, z:[1,3]},
  street:   {label:'Street', shape:'line', group:'road', w:11, rank:2, z:[2,3]},
  alley:    {label:'Alley', shape:'line', group:'road', w:5, rank:1, z:[3,3]},
  rail:     {label:'Railway', shape:'line', group:'transit', smooth:1, w:10, z:[1,3]},
  metro:    {label:'Transit Line', shape:'line', group:'transit', smooth:1, w:8, z:[0,3]},
  ferry:    {label:'Ferry or ship route', shape:'line', group:'transit', smooth:1, w:6, z:[0,3]},
  cut:      {label:'Cut', shape:'line', group:'cut', z:[0,3]}, // only ever a tool
  // points
  station:  {label:'Station', shape:'point', group:'transit', z:[1,3]},
  label:    {label:'Label', shape:'point', group:'label', z:[-1,3]},
  pin:      {label:'Pin', shape:'point', group:'pin', z:[1,3]},
  event:    {label:'Event', shape:'point', group:'event', z:[0,3]},
  // the campaign: kept with the map, but never drawn on it
  person:   {label:'Person', shape:'point', group:'book', z:[0,3]},
  faction:  {label:'Faction', shape:'point', group:'book', z:[0,3]},
  session:  {label:'Session', shape:'point', group:'book', z:[0,3]},
};
const isRoad = k => KINDS[k].group === 'road';
const isBook = k => KINDS[k].group === 'book';
const isDist = k => k === 'district' || k === 'hood';
/* How a road or track runs: st on the item, nothing means on the ground. */
const RUNS = { '':'On the ground', bridge:'Bridge', causeway:'Causeway', raised:'Raised on pillars', tunnel:'Tunnel' };

const clamp = (v,a,b) => v < a ? a : v > b ? b : v;
const lerp = (a,b,t) => a + (b-a)*t;
/* a parking lot is kept as a park of its own type */
const isLot = it => it.k==='park'&&it.gt==='parking';
const r1 = v => Math.round(v*10)/10;
const dist = (a,b) => Math.hypot(a[0]-b[0], a[1]-b[1]);

/* Repeatable randomness: the same seed always gives the same city. */
function hashStr(s){ let h = 2166136261; for (let i=0;i<s.length;i++){ h ^= s.charCodeAt(i); h = Math.imul(h,16777619); } return h>>>0; }
function rng(seed){ let a = seed>>>0; return () => { a = a+0x6D2B79F5|0; let t = Math.imul(a^a>>>15,1|a); t = t+Math.imul(t^t>>>7,61|t)^t; return ((t^t>>>14)>>>0)/4294967296; }; }
function hash2(i,j,s){ let h = Math.imul(i|0,374761393) + Math.imul(j|0,668265263) + Math.imul(s|0,2246822519); h = Math.imul(h^h>>>13,1274126177); return ((h^h>>>16)>>>0)/4294967296; }
function noise(x,y,s){ const i=Math.floor(x), j=Math.floor(y), f=x-i, g=y-j, u=f*f*(3-2*f), v=g*g*(3-2*g);
  return lerp(lerp(hash2(i,j,s),hash2(i+1,j,s),u), lerp(hash2(i,j+1,s),hash2(i+1,j+1,s),u), v)*2-1; }

/* Curves: smooth items are drawn as a spline through their points. */
function spline(p, closed){
  const n = p.length; if (n < 3) return p;
  const out = [], last = closed ? n : n-1;
  const at = i => closed ? p[(i+n)%n] : p[clamp(i,0,n-1)];
  for (let i=0;i<last;i++){
    const a=at(i-1), b=at(i), c=at(i+1), d=at(i+2), steps = clamp(Math.ceil(dist(b,c)/25),2,14);
    for (let s=0;s<steps;s++){ const t=s/steps, t2=t*t, t3=t2*t;
      out.push([0,1].map(q => .5*(2*b[q]+(c[q]-a[q])*t+(2*a[q]-5*b[q]+4*c[q]-d[q])*t2+(3*b[q]-a[q]-3*c[q]+d[q])*t3))); }
  }
  if (!closed) out.push(p[n-1]);
  return out;
}
/* Turn sharp corners into curves of a given radius, as tracks do. */
function rounded(p, r){ if(p.length<3||!r) return p; const out=[p[0]];
  for(let i=1;i<p.length-1;i++){ const a=p[i-1],b=p[i],c=p[i+1],la=dist(a,b),lc=dist(b,c); if(la<.1||lc<.1) continue; const ux=(a[0]-b[0])/la,uy=(a[1]-b[1])/la,vx=(c[0]-b[0])/lc,vy=(c[1]-b[1])/lc, turn=Math.PI-Math.acos(clamp(ux*vx+uy*vy,-1,1)); if(turn<.05||turn>2.9){ out.push(b); continue; }
    const t=Math.min(r*Math.tan(turn/2),la*(i>1?.5:.92),lc*(i<p.length-2?.5:.92)), s=[b[0]+ux*t,b[1]+uy*t], e=[b[0]+vx*t,b[1]+vy*t], n=clamp(Math.ceil(turn/.16),2,16);
    for(let k=0;k<=n;k++){ const f=k/n, g=1-f, w=Math.cos(turn/2), z=g*g+2*w*f*g+f*f; out.push([(g*g*s[0]+2*w*f*g*b[0]+f*f*e[0])/z,(g*g*s[1]+2*w*f*g*b[1]+f*f*e[1])/z]); } } // an arc, drawn as a rational curve
  out.push(p[p.length-1]); return out; }
const _path = new WeakMap(), _box = new WeakMap();
function path(it){ let r=_path.get(it); if(!r){ r = it.s ? spline(it.p, KINDS[it.k].shape==='area') : it.cr ? rounded(it.p, it.cr) : it.p; _path.set(it,r); } return r; }
function boxOf(pts){ let a=1e9,b=1e9,c=-1e9,d=-1e9; for(const p of pts){ if(p[0]<a)a=p[0]; if(p[1]<b)b=p[1]; if(p[0]>c)c=p[0]; if(p[1]>d)d=p[1]; } return [a,b,c,d]; }
function box(it){ let r=_box.get(it); if(!r){ r=boxOf(path(it)); _box.set(it,r); } return r; }
const boxHit = (a,b,m=0) => a[0]-m<=b[2] && a[2]+m>=b[0] && a[1]-m<=b[3] && a[3]+m>=b[1];

function inPoly(x,y,p){ let c=false; for(let i=0,j=p.length-1;i<p.length;j=i++){ const a=p[i],b=p[j];
  if((a[1]>y)!==(b[1]>y) && x<(b[0]-a[0])*(y-a[1])/(b[1]-a[1])+a[0]) c=!c; } return c; }
function inItem(x,y,it){ const b=box(it); return x>=b[0]&&x<=b[2]&&y>=b[1]&&y<=b[3]&&inPoly(x,y,path(it)); }
function segDist(x,y,ax,ay,bx,by){ const dx=bx-ax, dy=by-ay, l=dx*dx+dy*dy; const t=l?clamp(((x-ax)*dx+(y-ay)*dy)/l,0,1):0; return Math.hypot(x-ax-dx*t,y-ay-dy*t); }
/* Nearest point on a path: {d, x, y, i (segment), ang} */
function nearest(x,y,p,closed){ let best={d:1e9}; const n=p.length;
  for(let i=0;i<(closed?n:n-1);i++){ const a=p[i],b=p[(i+1)%n],dx=b[0]-a[0],dy=b[1]-a[1],l=dx*dx+dy*dy,t=l?clamp(((x-a[0])*dx+(y-a[1])*dy)/l,0,1):0;
    const px=a[0]+dx*t,py=a[1]+dy*t,d=Math.hypot(x-px,y-py); if(d<best.d) best={d,x:px,y:py,i,ang:Math.atan2(dy,dx)}; }
  return best; }
function area(p){ let s=0; for(let i=0,j=p.length-1;i<p.length;j=i++) s+=p[j][0]*p[i][1]-p[i][0]*p[j][1]; return s/2; }
function centroid(p){ const A=area(p); if(Math.abs(A)<1){ const b=boxOf(p); return [(b[0]+b[2])/2,(b[1]+b[3])/2]; }
  let x=0,y=0; for(let i=0,j=p.length-1;i<p.length;j=i++){ const c=p[j][0]*p[i][1]-p[i][0]*p[j][1]; x+=(p[j][0]+p[i][0])*c; y+=(p[j][1]+p[i][1])*c; } return [x/6/A,y/6/A]; }
/* A spot well inside an area, for its name. */
const _mid = new WeakMap();
function middle(it){ let m=_mid.get(it); if(m) return m; const p=path(it), c=centroid(p); m=c;
  const score=(x,y)=>{ let d=1e9; for(let i=0,j=p.length-1;i<p.length;j=i++) d=Math.min(d,segDist(x,y,p[i][0],p[i][1],p[j][0],p[j][1])); return d; };
  const b=box(it), size=Math.max(b[2]-b[0],b[3]-b[1]); let best=inPoly(c[0],c[1],p)?score(c[0],c[1])*1.4:-1;
  for(let i=1;i<12;i++) for(let j=1;j<12;j++){ const x=lerp(b[0],b[2],i/12), y=lerp(b[1],b[3],j/12); if(!inPoly(x,y,p)) continue;
    const s=score(x,y)-.05*Math.hypot(x-c[0],y-c[1])*(size?1:0); if(s>best){best=s;m=[x,y];} }
  _mid.set(it,m); return m; }
function pathLen(p){ let l=0; for(let i=1;i<p.length;i++) l+=dist(p[i-1],p[i]); return l; }
/* Drop points that don't change the shape. */
function simplify(p,eps){ if(p.length<3) return p; const keep=new Uint8Array(p.length), st=[[0,p.length-1]]; keep[0]=keep[p.length-1]=1;
  while(st.length){ const [a,b]=st.pop(); let m=0,k=-1; for(let i=a+1;i<b;i++){ const d=segDist(p[i][0],p[i][1],p[a][0],p[a][1],p[b][0],p[b][1]); if(d>m){m=d;k=i;} }
    if(m>eps){ keep[k]=1; st.push([a,k],[k,b]); } }
  return p.filter((_,i)=>keep[i]); }

/* Cut an area in two along a drawn line. Returns [points, points] or null. */
function cutArea(it, line){
  const P=path(it), n=P.length, L=line.map(p=>[...p]); const push=(a,b)=>{ const l=dist(a,b)||1; return [b[0]+(b[0]-a[0])/l*8, b[1]+(b[1]-a[1])/l*8]; };
  L[L.length-1]=push(L[L.length-2],L[L.length-1]); L[0]=push(L[1],L[0]);
  const X=[]; for(let i=1;i<L.length;i++) for(let j=0;j<n;j++){ const a=L[i-1],b=L[i],c=P[j],d=P[(j+1)%n], rx=b[0]-a[0],ry=b[1]-a[1],sx=d[0]-c[0],sy=d[1]-c[1],q=rx*sy-ry*sx; if(!q) continue;
    const t=((c[0]-a[0])*sy-(c[1]-a[1])*sx)/q,u=((c[0]-a[0])*ry-(c[1]-a[1])*rx)/q; if(t>=0&&t<=1&&u>=0&&u<1) X.push({t:i-1+t,i,j,u,p:[a[0]+rx*t,a[1]+ry*t]}); }
  X.sort((a,b)=>a.t-b.t); const along=(A,B)=>[A.p,...L.slice(A.i,B.i),B.p];
  let best=null; for(let k=1;k<X.length;k++){ const A=X[k-1],B=X[k],w=along(A,B),len=pathLen(w); if(len<1) continue; const h=w.length>2?w[1]:[(A.p[0]+B.p[0])/2,(A.p[1]+B.p[1])/2]; if(inPoly(h[0],h[1],P)&&(!best||len>best.len)) best={A,B,w,len}; }
  if(!best) return null; const {A,B,w}=best, walk=(from,to)=>{ const out=[]; if(from.j===to.j&&to.u>from.u) return out; let j=(from.j+1)%n; for(let c=0;c<=n;c++){ out.push(P[j]); if(j===to.j) break; j=(j+1)%n; } return out; };
  const tidy=p=>p.filter((q,i)=>dist(q,p[(i+p.length-1)%p.length])>.3).map(q=>[r1(q[0]),r1(q[1])]);
  const one=tidy([...w,...walk(B,A)]), two=tidy([...w].reverse().concat(walk(A,B)));
  return one.length>2&&two.length>2&&Math.abs(area(one))>50&&Math.abs(area(two))>50?[one,two]:null; }

/* whether the line from a to b touches the box v */
function segRect(a,b,v){ let t0=0,t1=1; const d=[b[0]-a[0],b[1]-a[1]]; for(const k of [0,1]){ if(Math.abs(d[k])<1e-9){ if(a[k]<v[k]||a[k]>v[k+2]) return false; continue; } let p=(v[k]-a[k])/d[k], q=(v[k+2]-a[k])/d[k]; if(p>q)[p,q]=[q,p]; t0=Math.max(t0,p); t1=Math.min(t1,q); if(t0>t1) return false; } return true; }
