/* Track, trains and rail yards.
   A railway:  tk  tracks side by side (1)   tv  the train standing on it, tl its cars, tp how far along (percent)
   A yard is an area; its tracks are worked out from its outline:
     tn  how many tracks (as many as fit; 0 is only ground)    tf  how full they are, percent (55)    cg  what stands on them
     ye  '' leads at both ends, 'a' or 'b' at one only    ya  which way they run, degrees (along the longest side) */
'use strict';

const TRAINS={freight:'Mixed freight', box:'Containers', tank:'Tank cars', coal:'Coal hoppers', pass:'Passenger train'};
const CARGO={mixed:'Mixed freight', box:'Containers', pass:'Passenger cars', old:'Rusting old cars', none:'Nothing'};
const YARD_ENDS={'':'Both ends', a:'One end', b:'The other end'};
const CAR_TONES={ box:['#6b3f34','#5a4a3c','#4b5a55','#6d5a3a','#4d5560','#7a4a38'], hopper:['#3b3c3b','#4a453e','#55504a'], tank:['#2b2e30','#8b887c','#3a3f42'], flat:['#7c4a3c','#3f5563','#6b6a55','#8a5a35','#4d6058','#8b8674','#5a3b3b'],
  gondola:['#4a3f38','#3f4a4e','#5c4436'], pass:['#8d9498','#7f878b'], loco:['#8a5a2c'], old:['#5a3a2a','#4d3528','#63422f','#46392f'] };
const CAR_LEN={box:16.5,hopper:15.5,tank:15,flat:18,gondola:16,pass:25,loco:20,old:15.5}, CAR_W=3;
const YARD_GAP=5;

/* which cars make up a string: mostly long runs of one kind, as they come from one place */
function stringOf(cg,n,sd,i){ const r=hash2(i,11,sd), out=[], run=cg==='box'?'flat':cg==='pass'?'pass':cg==='old'?'old':cg==='tank'?'tank':cg==='coal'?'hopper':r<.2?'hopper':r<.36?'tank':r<.52?'flat':null;
  for(let k=0;k<n;k++) out.push(run||['box','box','gondola','hopper','box','tank','flat'][Math.floor(hash2(i*37+k,3,sd)*7)]); return out; }
/* one car as {a, b: the middle of each end, t: kind, c: colour} */
const carAt=(a,b,t,r)=>({a,b,t,c:CAR_TONES[t][Math.floor(r*CAR_TONES[t].length)],half:r*97%1<.25});

/* ---------- a yard worked out from its outline ---------- */
const _yard=new WeakMap();
function yardAngle(p){ let best=0,ba=1e18; const H=p; for(let i=0;i<H.length;i++){ const q=H[(i+1)%H.length], l=dist(H[i],q); if(l<1) continue; const c=(q[0]-H[i][0])/l,s=(q[1]-H[i][1])/l; let x0=1e9,x1=-1e9,y0=1e9,y1=-1e9; for(const z of H){ const x=z[0]*c+z[1]*s,y=z[1]*c-z[0]*s; x0=Math.min(x0,x);x1=Math.max(x1,x);y0=Math.min(y0,y);y1=Math.max(y1,y); } const a=(x1-x0)*(y1-y0); if(a<ba-1){ ba=a; best=Math.atan2(s,c)+(y1-y0>x1-x0?Math.PI/2:0); } } return best; }
function yardOf(it){ let Y=_yard.get(it); if(Y) return Y; const p=path(it), o=centroid(p), sd=hashStr(it.id||'y'), ang=it.ya!=null?it.ya*Math.PI/180:yardAngle(p), c=Math.cos(ang), s=Math.sin(ang), at=(u,v)=>[o[0]+u*c-v*s,o[1]+u*s+v*c], L=p.map(q=>{ const x=q[0]-o[0],y=q[1]-o[1]; return [x*c+y*s,y*c-x*s]; });
  const vs=L.map(q=>q[1]), v0=Math.min(...vs)+6, v1=Math.max(...vs)-6;
  // the longest run inside the outline at this distance across
  const span=v=>{ const X=[]; for(let i=0,j=L.length-1;i<L.length;j=i++){ const a=L[j],b=L[i]; if(a[1]>v!==b[1]>v) X.push(a[0]+(v-a[1])/(b[1]-a[1])*(b[0]-a[0])); } X.sort((a,b)=>a-b); let r=null; for(let i=0;i+1<X.length;i+=2) if(!r||X[i+1]-X[i]>r[1]-r[0]) r=[X[i],X[i+1]]; return r; };
  // tracks lie in groups of six with a service road between
  const step=i=>YARD_GAP+(i%6===5?4.5:0), room=Math.max(0,v1-v0); let fit=1,used=0; while(used+step(fit-1)<=room&&fit<80){ used+=step(fit-1); fit++; }
  const n=clamp(it.tn??fit,0,fit), V=n?[0]:[]; for(let i=1;i<n;i++) V.push(V[i-1]+step(i-1)); const mid=(v0+v1)/2-V[n-1]/2, tracks=[], leads=[], roads=[]; Y={at,ang,fit,tracks,leads,roads,strings:[],stops:[]};
  const T=V.map(v=>{ const q=span(v+mid); return q&&{v:v+mid,q}; }), k=Math.max(0,Math.floor((n-1)/2)), ends=it.ye||'', L0=ends!=='b', L1=ends!=='a'; if(!T[k]){ _yard.set(it,Y); return Y; }
  const long=T[k].q[1]-T[k].q[0], half=Math.max(V[k],V[n-1]-V[k]), slope=clamp(half/(long*(L0&&L1?.3:.45)),1/7.5,.7);
  T[k].s=T[k].q[0]+(L0?0:9); T[k].e=T[k].q[1]-(L1?0:9);
  for(const d of [-1,1]) for(let i=k+d;i>=0&&i<n;i+=d){ const w=T[i-d], t=T[i]; if(!t) break; const run=Math.abs(t.v-w.v)/slope; t.s=Math.max(t.q[0]+7,L0?w.s+run+(i===k+d?14:0):-1e9); t.e=Math.min(t.q[1]-7,L1?w.e-run-(i===k+d?14:0):1e9); if(t.e-t.s<30){ T[i]=null; break; } t.from=w; t.run=run; }
  if(L0) leads.push(at(T[k].s,T[k].v)); if(L1) leads.push(at(T[k].e,T[k].v));
  T.forEach((t,i)=>{ if(!t||t.s===undefined) return; const l=[], bend=Math.min(9,(t.run||0)*.45); if(t.from&&L0){ const m=t.run; l.push([t.s-m,t.from.v],[t.s-bend,lerp(t.from.v,t.v,1-bend/m)],[t.s-bend*.4,lerp(t.from.v,t.v,1-bend*.16/m)]); } l.push([t.s+(t.from&&L0?bend*.4:0),t.v],[t.e-(t.from&&L1?bend*.4:0),t.v]); if(t.from&&L1){ const m=t.run; l.push([t.e+bend*.4,lerp(t.from.v,t.v,1-bend*.16/m)],[t.e+bend,lerp(t.from.v,t.v,1-bend/m)],[t.e+m,t.from.v]); }
    tracks.push(l.map(q=>at(q[0],q[1]))); if(!L0) Y.stops.push([at(t.s,t.v-1.700),at(t.s,t.v+1.700)]); if(!L1) Y.stops.push([at(t.e,t.v-1.700),at(t.e,t.v+1.700)]);
    if(i%6===5&&T[i+1]&&T[i+1].s!==undefined){ const v=(t.v+T[i+1].v)/2; roads.push([at(Math.max(t.s,T[i+1].s)+10,v),at(Math.min(t.e,T[i+1].e)-10,v)]); }
    if(it.cg==='none') return; const full=(it.tf??55)/100, own=full<=0?0:full>=1?1:clamp(full+(hash2(i,1,sd)-.5)*.5,0,1); let x=t.s+12+hash2(i,2,sd)*20, z=0; const stop=t.e-12;
    while(x<stop){ const m=3+Math.floor(hash2(i,z+20,sd)*13), kinds=stringOf(it.cg||'mixed',m,sd,i*101+z); if(hash2(i,z+60,sd)<own){ const cars=[]; for(const [j,kind] of kinds.entries()){ const len=CAR_LEN[kind]; if(x+len>stop) break; cars.push(carAt(at(x+len,t.v),at(x,t.v),kind,hash2(i*53+j,z,sd))); x+=len+1.1; } if(cars.length) Y.strings.push(cars); x+=4+hash2(i,z+80,sd)*22; } else x+=m*9; z++; } });
  _yard.set(it,Y); return Y; }

/* the train on a railway, its engine toward the far end of the line */
const _train=new WeakMap();
function trainOf(it,l){ const p=l||path(it); let r=_train.get(p); if(r&&r.it===it) return r; r=[]; r.it=it; if(it.tv&&it.st!=='tunnel'){ const L=pathLen(p), sd=hashStr(it.id||'t'), n=it.tl||24, kinds=stringOf(it.tv==='freight'?'mixed':it.tv,n,sd,1); if(it.tv==='freight') kinds.forEach((k,i)=>{ kinds[i]=['box','hopper','tank','flat','box','gondola'][Math.floor(hash2(Math.floor(i/4),8,sd)*6)]; }); kinds.unshift(...(it.tv==='pass'||n<10?['loco']:['loco','loco'])); const total=kinds.reduce((a,k)=>a+CAR_LEN[k]+1.1,0); let x=lerp(Math.min(total,L),L,(it.tp??50)/100);
    kinds.forEach((k,i)=>{ const l=CAR_LEN[k]; if(x-l<0) return; const a=pointAt(p,x), b=pointAt(p,x-l); r.push(carAt([a.x,a.y],[b.x,b.y],k,hash2(i,5,sd))); x-=l+1.1; }); }
  _train.set(p,r); return r; }

/* ---------- drawing ---------- */
const _side=new WeakMap(), railSides=l=>{ let r=_side.get(l); if(!r) _side.set(l,r=[beside(l,.75),beside(l,-.75)]); return r; };
const _lay=new WeakMap(), laid=it=>{ let r=_lay.get(it); if(!r){ const n=it.tk||1, p=path(it); _lay.set(it,r=n<2?[p]:Array.from({length:n},(_,i)=>beside(p,(i-(n-1)/2)*4.5))); } return r; };
/* lines: the middle of each track. a: how much of the close-up look has faded in */
function drawTrack(g,lines,o,rust){ const {s,line,a}=o; if(!lines.length||a<=0) return; g.save(); g.lineCap='butt'; g.lineJoin='round'; g.globalAlpha=a; const all=(ls,c,w)=>{ g.beginPath(); for(const l of ls) line(l); g.strokeStyle=c; g.lineWidth=w; g.stroke(); };
  all(lines,'#33302a',Math.max(1.6,4.2*s)); if(s<.8){ if(o.mid&&s>.45) o.mid(); all(lines,rust?'#6e5644':'#8d8b82',Math.max(.7,1.1*s)); g.restore(); return; }
  const gap=.62*Math.max(1,Math.ceil(3.2/(.62*s))); g.setLineDash([gap*s*.42,gap*s*.58]); all(o.ties||lines,rust?'#5a4634':'#5e5140',2.6*s); g.setLineDash([]); if(o.mid) o.mid();
  if(1.500*s<3){ all(lines,rust?'#7a5a44':'#a5a399',Math.max(.8,.5*s)); } else for(const e of [0,1]) all(lines.map(l=>railSides(l)[e]),rust?'#85604a':'#b4b2a8',clamp(.17*s,.7,2)); g.restore(); }
/* strings: lists of coupled cars */
function drawCars(g,strings,o){ const {X,Y,s,up,view}=o, seen=c=>c.a[0]>view[0]-30&&c.a[0]<view[2]+30&&c.a[1]>view[1]-30&&c.a[1]<view[3]+30; if(s<.12) return;
  if(s<.34){ g.lineCap='butt'; g.lineWidth=Math.max(1,CAR_W*s); const by={}; for(const l of strings) for(let i=0;i<l.length;i+=4){ if(!seen(l[i])) continue; const e=l[Math.min(i+3,l.length-1)]; (by[l[i].c]=by[l[i].c]||[]).push([l[i].a,e.b]); } for(const c in by){ g.beginPath(); for(const [a,b] of by[c]){ g.moveTo(X(a[0]),Y(a[1])); g.lineTo(X(b[0]),Y(b[1])); } g.strokeStyle=c; g.stroke(); } g.lineCap='round'; return; }
  const k=.55*(up||0)*s, H={box:4.2,hopper:3.8,tank:4,flat:4,gondola:2.4,pass:4.2,loco:4.6,old:4}, cars=strings.flat().filter(seen);
  /* a quad on a car: from t0 to t1 along it, q0 to q1 across it, z up */
  const quad=(c,t0,t1,q0,q1,z)=>{ const ux=c.b[0]-c.a[0],uy=c.b[1]-c.a[1],l=Math.hypot(ux,uy)||1,nx=-uy/l,ny=ux/l, P=(t,q)=>[X(c.a[0]+ux*t+nx*q),Y(c.a[1]+uy*t+ny*q)-z*k]; return [P(t0,q0),P(t1,q0),P(t1,q1),P(t0,q1)]; }, W=CAR_W/2;
  const poly=(l,c)=>{ if(!l.length) return; g.beginPath(); for(const q of l){ q.forEach((p,i)=>i?g.lineTo(p[0],p[1]):g.moveTo(p[0],p[1])); g.closePath(); } g.fillStyle=c; g.fill('nonzero'); };
  // the ground's shadow and the near side, then the roofs
  const sides=[]; for(const c of cars){ const h=c.t==='flat'?1.2:H[c.t], B=quad(c,0,1,-W,W,.2), T=quad(c,0,1,-W,W,h); sides.push(B); if(k*h>1) for(let i=0;i<4;i++){ const j=(i+1)%4; sides.push([B[i],B[j],T[j],T[i]]); } } for(const q of sides){ let a=0; for(let i=0,j=3;i<4;j=i++) a+=q[j][0]*q[i][1]-q[i][0]*q[j][1]; if(a<0) q.reverse(); } poly(sides,'#141514');
  const by={}, put=(c,q)=>(by[c]=by[c]||[]).push(q), dark=[], pale=[], bed=[]; for(const c of cars){ const h=H[c.t];
    if(c.t==='flat'){ bed.push(quad(c,0,1,-W*.95,W*.95,1.2)); put(c.c,quad(c,.04,c.half?.5:.96,-W*.86,W*.86,h)); }
    else put(c.c,quad(c,0,1,-W,W,h));
    if(s<1) continue; if(c.t==='box'||c.t==='old') dark.push(quad(c,.02,.98,-.12,.12,h)); else if(c.t==='hopper') dark.push(quad(c,.06,.34,-W*.72,W*.72,h),quad(c,.37,.64,-W*.72,W*.72,h),quad(c,.67,.94,-W*.72,W*.72,h)); else if(c.t==='gondola') dark.push(quad(c,.03,.97,-W*.8,W*.8,h)); else if(c.t==='tank'){ pale.push(quad(c,.02,.98,-W*.35,-W*.05,h)); dark.push(quad(c,.46,.54,-.5,.5,h+.4)); } else if(c.t==='pass') pale.push(quad(c,.03,.97,-W*.3,W*.3,h)); else if(c.t==='loco'){ dark.push(quad(c,0,.09,-W*.7,W*.7,h),quad(c,.4,.5,-W*.6,W*.6,h),quad(c,.6,.7,-W*.6,W*.6,h),quad(c,.8,.9,-W*.6,W*.6,h)); pale.push(quad(c,.13,.26,-W*.9,W*.9,h+.3)); } }
  poly(bed,'#3a3a36'); for(const c in by) poly(by[c],c); poly(dark,'rgba(14,14,13,.55)'); poly(pale,'rgba(226,220,200,.28)'); }
/* the ground, then the tracks and what stands on them */
function drawYard(g,it,o){ const {X,Y,s,line,view,F}=o, Q=yardOf(it), sd=hashStr(it.id||'y'), old=it.cg==='old'; g.save(); g.beginPath(); line(path(it)); g.closePath(); g.fillStyle=it.c||(old?'#2a2622':'#2b2a27'); g.globalAlpha=F?.6:1; g.fill(); g.clip(); g.globalAlpha=1;
  // cinders and old oil
  if(s>.45){ const b=box(it), C=38, x0=Math.floor(Math.max(b[0],view[0])/C), x1=Math.ceil(Math.min(b[2],view[2])/C), y0=Math.floor(Math.max(b[1],view[1])/C), y1=Math.ceil(Math.min(b[3],view[3])/C); for(const [k,c] of [[0,'rgba(12,12,11,.2)'],[1,'rgba(120,106,84,.07)']]){ g.beginPath(); for(let i=x0;i<=x1;i++) for(let j=y0;j<=y1;j++){ if(hash2(i,j*2+k,sd)<.45) continue; const x=X((i+hash2(i,j,sd+k))*C), y=Y((j+hash2(j,i,sd+k))*C), r=(3+13*hash2(i+7,j,sd+k)**2)*s; g.moveTo(x+r,y); g.ellipse(x,y,r,r*.6,Q.ang,0,7); } g.fillStyle=c; g.fill(); } }
  g.lineCap='butt'; const all=(ls,c,w)=>{ g.beginPath(); for(const l of ls) line(l); g.strokeStyle=c; g.lineWidth=w; g.stroke(); };
  if(s>.18) all(Q.roads,'#3a3833',3.6*s);
  if(s<.3){ const every=Math.max(1,Math.ceil(2.4/(YARD_GAP*s))); const l=Q.tracks.filter((_,i)=>i%every===0||i===Q.tracks.length-1); g.globalAlpha=clamp(s/.12,.35,1); all(l,old?'#6e5644':'#85837a',clamp(1.3*s,.6,1)); g.globalAlpha=1; } else drawTrack(g,Q.tracks,{...o,a:1},old);
  if(s>.5) all(Q.stops,'#a0483a',Math.max(1.2,1*s)); g.restore(); drawCars(g,Q.strings,o); }

/* where an engine or a string of cars set down near a track stands: on it. A container crane stands over it. */
function onTrack(items,c,w,d,far=30){ let b=null,bd=far; for(const i of items){ if(i.un||i.st==='tunnel'||i.k!=='rail'&&i.k!=='yard'||!boxHit(box(i),[c[0],c[1],c[0],c[1]],far)) continue; for(const l of i.k==='yard'?yardOf(i).tracks:laid(i)){ const n=nearest(c[0],c[1],l); if(n.d<bd){ bd=n.d; b=n; } } } return b?boxAt([b.x,b.y],w,d,b.ang+Math.PI/2):null; }
