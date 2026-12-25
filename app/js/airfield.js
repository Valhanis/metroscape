/* Airfields. Runways, taxiways, aprons and the buildings and planes on them are
   separate things on the map, but an airport is one place: taxiways curve into
   what they meet, runways are numbered by the way they point, grass fills the
   space between, and planes stand at gates. All of that is worked out here from
   whatever pieces lie together, and drawn beneath everything that stands. */
'use strict';

const AIR_FLAT={runway:1,taxi:1,apron:1}, AIR_STAND={jet:1,concourse:1,terminal:1,atc:1,hangar:1}, isAir=it=>!!it&&it.k==='building'&&!!(AIR_FLAT[it.bf]||AIR_STAND[it.bf]);
const AIR_REACH=260, AIR_GRASS=110, PAINT_YELLOW='#b3964a', PAINT_WHITE='#c4c1b2';

/* ---- where planes can stand ---- */
/* the piers and round ends of a terminal, in its own metres; shapes.js builds them from the same numbers */
function piersOf(w,d){ const n=Math.max(2,Math.round(w/150)), r=Math.min(21,d*.14,w/n*.2), y0=-d*.12, y1=d/2-r; return {n,r,half:Math.min(11,r*.56),y0,y1,x:Array.from({length:n},(_,i)=>-w*.38+w*.76*i/(n-1))}; }
/* the outer walls that a jet can pull up to, as outlines on the map */
function gateWalls(it){ const f=frameOf(it.p), at=([x,y])=>[f.c[0]+f.u[0]*x+f.v[0]*y,f.c[1]+f.u[1]*x+f.v[1]*y], box=(x,y,a,b)=>[[x-a/2,y-b/2],[x+a/2,y-b/2],[x+a/2,y+b/2],[x-a/2,y+b/2]].map(at);
  if(it.bf==='concourse') return [box(0,0,f.w,f.d*.72)]; if(it.bf!=='terminal') return [];
  const P=piersOf(f.w,f.d); return P.x.flatMap(x=>[box(x,(P.y0+P.y1)/2,P.half*2,P.y1-P.y0),Array.from({length:16},(_,i)=>at([x+Math.cos((i+.5)*Math.PI/8)*P.r,P.y1+Math.sin((i+.5)*Math.PI/8)*P.r]))]); }
function nearestWall(walls,x,y,most){ let best=null; for(const p of walls) for(let i=0,j=p.length-1;i<p.length;j=i++){ const a=p[j], b=p[i], X=b[0]-a[0], Y=b[1]-a[1], t=clamp(((x-a[0])*X+(y-a[1])*Y)/(X*X+Y*Y||1),0,1), q=[a[0]+X*t,a[1]+Y*t], d=Math.hypot(q[0]-x,q[1]-y); if(d<most&&(!best||d<best.d)) best={d,q}; } return best; }
/* a jet put down beside a terminal noses up to its wall */
function atGate(items,c,w,d){ const walls=[]; for(const it of items) if(it.k==='building'&&!it.un&&(it.bf==='concourse'||it.bf==='terminal')&&boxHit(box(it),[c[0],c[1],c[0],c[1]],80)) walls.push(...gateWalls(it));
  if(walls.some(p=>inPoly(c[0],c[1],p))) return null; const n=nearestWall(walls,c[0],c[1],60); if(!n||n.d<.5) return null; const t=[(n.q[0]-c[0])/n.d,(n.q[1]-c[1])/n.d], off=d/2+6; return boxAt([n.q[0]-t[0]*off,n.q[1]-t[1]*off],w,d,Math.atan2(t[0],-t[1])); }

/* ---- the plan ---- */
const BEND=[.08,.17,.27,.38,.5,.62,.73,.83,.92];
const stripOf=it=>{ const f=frameOf(it.p), long=f.w>=f.d, u=long?f.u:f.v, L=long?f.w:f.d, hw=(long?f.d:f.w)/2, c=f.c; return {it,u,n:[-u[1],u[0]],L,hw,c,a:[c[0]-u[0]*L/2,c[1]-u[1]*L/2],b:[c[0]+u[0]*L/2,c[1]+u[1]*L/2],p:it.p,meets:[]}; };
const stripRect=(S,side,end)=>{ const x=S.L/2+end, y=S.hw+side; return [[-x,-y],[x,-y],[x,y],[-x,y]].map(([i,j])=>[S.c[0]+S.u[0]*i+S.n[0]*j,S.c[1]+S.u[1]*i+S.n[1]*j]); };
/* the first side of an outline met on the way from o along d: how far, where, and which way that side runs */
function rayHit(p,o,d,most){ let best=null; for(let i=0,j=p.length-1;i<p.length;j=i++){ const a=p[j], b=p[i], X=b[0]-a[0], Y=b[1]-a[1], l=Math.hypot(X,Y)||1, z=d[0]*Y-d[1]*X; if(Math.abs(z)<l*.2) continue; const t=((a[0]-o[0])*Y-(a[1]-o[1])*X)/z, k=((a[0]-o[0])*d[1]-(a[1]-o[1])*d[0])/z; if(t<0||t>most||k<0||k>1) continue; if(!best||t<best.t) best={t,q:[o[0]+d[0]*t,o[1]+d[1]*t],e:[X/l,Y/l],back:k*l,on:l-k*l,i:j}; } return best; }
function hullOf(P){ const p=[...P].sort((a,b)=>a[0]-b[0]||a[1]-b[1]), half=l=>{ const h=[]; for(const q of l){ while(h.length>1&&(h[h.length-1][0]-h[h.length-2][0])*(q[1]-h[h.length-2][1])-(h[h.length-1][1]-h[h.length-2][1])*(q[0]-h[h.length-2][0])<=0) h.pop(); h.push(q); } h.pop(); return h; }; return [...half(p),...half([...p].reverse())]; }

function planField(L,areas){
  const at=(o,d,t,n,k=0)=>[o[0]+d[0]*t+(n?n[0]*k:0),o[1]+d[1]*t+(n?n[1]*k:0)], of=k=>L.filter(i=>i.bf===k), by=(a,b)=>a.id<b.id?-1:1;
  const R=of('runway').sort(by).map(stripOf), T=of('taxi').sort(by).map(stripOf), A=of('apron').sort(by).map(it=>({it,p:it.p,f:frameOf(it.p),lanes:[]})), jets=of('jet').sort(by), b=boxOf(L.flatMap(i=>i.p));
  /* the ground that terminals and concourses stand on is laid like an apron */ const decks=[...of('terminal'),...of('concourse').filter(i=>!A.some(a=>i.p.every(q=>inPoly(q[0],q[1],a.p))))].sort(by).map(it=>{ const f=frameOf(it.p), y=it.bf==='terminal'?-f.d*.32:-f.d/2, q=(i,j)=>[f.c[0]+f.u[0]*i+f.v[0]*j,f.c[1]+f.u[1]*i+f.v[1]*j]; return {it:{id:it.id,bf:'apron'},f,p:[q(-f.w/2,y),q(f.w/2,y),q(f.w/2,f.d/2),q(-f.w/2,f.d/2)]}; });
  const K={R,T,A,jets,fil:[],yellow:[],bars:[],guard:[],blue:[],glow:[],bridges:[],stands:[],trucks:[],b}, O=K.o=[Math.round((b[0]+b[2])/2),Math.round((b[1]+b[3])/2)];
  // where each taxiway ends against something, its corners open out and its line curves away along what it met
  const curve=(q,d,t,r)=>{ if(d[0]*t[0]+d[1]*t[1]<-.4) return; /* too sharp a turn for a plane */ const a=at(q,d,-r), c=at(q,t,r); K.yellow.push([a,...BEND.map(z=>[0,1].map(i=>(1-z)*(1-z)*a[i]+2*z*(1-z)*q[i]+z*z*c[i])),c]); };
  for(const S of T) for(const e of [0,1]){ const E=e?S.b:S.a, d=e?S.u:[-S.u[0],-S.u[1]], back=Math.min(70,S.L*.45), o=at(E,d,-back); let best=null;
    for(const B of [...R,...T,...A]) if(B!==S&&!inPoly(o[0],o[1],B.p)&&boxHit(boxOf(B.p),[E[0],E[1],E[0],E[1]],back+40)){ const h=rayHit(B.p,o,d,back+32); if(h&&(!best||h.t<best.h.t)) best={B,h}; }
    if(!best){ S.meets[e]=null; continue; } const {B,h}=best, kind=B.it.bf; S.meets[e]={q:h.q,kind};
    if(h.t>back) K.fil.push({it:S.it,p:[at(E,d,-1,S.n,-S.hw),at(E,d,-1,S.n,S.hw),at(h.q,d,1,S.n,S.hw),at(h.q,d,1,S.n,-S.hw)]});
    for(const j of [-1,1]){ const c=rayHit(B.p,at(o,S.n,S.hw*j),d,back+60); if(!c) continue; const s=(c.e[0]*S.n[0]+c.e[1]*S.n[1])*j>0?1:-1, r=Math.min(kind==='runway'?44:30,(s>0?c.on:c.back)-1,back); if(r<4) continue; const t=[c.e[0]*s,c.e[1]*s], a=at(c.q,d,-r), z=at(c.q,t,r); K.fil.push({it:S.it,p:[at(c.q,d,1.5),a,...BEND.map(k=>[0,1].map(i=>(1-k)*(1-k)*a[i]+2*k*(1-k)*c.q[i]+k*k*z[i])),z,at(z,d,1.5)]}); }
    if(B.f){ B.lanes.push({h,d,S}); continue; }
    const q=at(h.q,d,B.hw/Math.max(.2,Math.abs(d[0]*B.n[0]+d[1]*B.n[1]))), z=(q[0]-B.a[0])*B.u[0]+(q[1]-B.a[1])*B.u[1]; S.meets[e].to=kind==='taxi'?q:h.q; for(const j of [-1,1]){ const r=Math.min(46,(j>0?B.L-z:z)-4,S.L*.4+B.hw); if(r>12&&(kind==='taxi'||(j>0?B.L-z:z)>130)) curve(q,d,[B.u[0]*j,B.u[1]*j],r); }
    if(kind==='runway'&&S.L>70) K.bars.push({q:at(h.q,d,-Math.min(46,S.L*.45)),d,n:S.n,hw:S.hw}); }
  // on an apron, one lane runs along the side the taxiways come in by
  for(const a of A){ const sides=new Map(); for(const l of a.lanes){ const s=sides.get(l.h.i)||[]; s.push(l); sides.set(l.h.i,s); }
    for(const [i,l] of sides){ const p=a.p[i], e=l[0].h.e, len=l[0].h.back+l[0].h.on; let n=[-e[1],e[0]]; if(!inPoly(p[0]+e[0]*len/2+n[0]*5,p[1]+e[1]*len/2+n[1]*5,a.p)) n=[e[1],-e[0]]; const m=at(p,e,len/2), far=rayHit(a.p,at(m,n,2),n,1e5), deep=Math.min(48,(far?far.t:0)*.4); if(deep<14) continue;
      const lo=Math.min(44,len*.1); K.yellow.push([at(p,e,lo,n,deep),at(p,e,len-lo,n,deep)]); for(const q of l){ const c=Math.abs(q.d[0]*n[0]+q.d[1]*n[1])||1, m=at(q.h.q,q.d,deep/c), z=(m[0]-p[0])*e[0]+(m[1]-p[1])*e[1]; K.yellow.push([q.h.q,at(m,q.d,-Math.min(30,deep))]); for(const j of [-1,1]){ const r=Math.min(Math.min(30,deep),(j>0?len-lo-z:z-lo)); if(r>5) curve(m,q.d,[e[0]*j,e[1]*j],r); } } } }
  for(const S of T){ const [p,q]=S.meets, a=p?p.to||p.q:at(S.a,S.u,5), z=q?q.to||q.q:at(S.b,S.u,-5); K.yellow.push([a,z]); }
  // blue lights along the taxiways, wherever the edge is really an edge
  const paved=[...T.map(S=>S.p),...R.map(S=>S.p),...A.map(a=>a.p),...K.fil.map(f=>f.p)]; for(const S of T){ const n=Math.max(1,Math.round(S.L/32)); for(let i=0;i<=n;i++) for(const j of [-1,1]){ const q=at(S.a,S.u,S.L*i/n,S.n,(S.hw+2)*j); if(!paved.some(p=>inPoly(q[0],q[1],p))) K.blue.push(q); } }
  // runway numbers: the way you are heading, in tens of degrees. Runways side by side are told apart as left and right.
  const turn=d=>((Math.round(Math.atan2(d[0],-d[1])*18/Math.PI)%36)+36)%36||36; for(const S of R){ S.no=[turn(S.u),turn([-S.u[0],-S.u[1]])]; const like=R.filter(q=>turn(q.u)===S.no[0]||turn(q.u)===S.no[1]), k=q=>q.c[0]*-S.u[1]+q.c[1]*S.u[0]; like.sort((p,q)=>k(p)-k(q)||by(p.it,q.it)); const i=like.indexOf(S), m=like.length; S.side=m<2||m>3?['','']:m===2?[['L','R'][i],['R','L'][i]]:[['L','C','R'][i],['R','C','L'][i]]; }
  // grass fills the space between, but never leaves the areas that the runways lie in
  if(R.length){ K.grass=hullOf([...R.flatMap(S=>stripRect(S,AIR_GRASS,AIR_GRASS+50)),...T.flatMap(S=>stripRect(S,60,20)),...A.flatMap(a=>{ const c=a.f.c; return a.p.map(q=>{ const l=dist(q,c)||1; return [q[0]+(q[0]-c[0])/l*24,q[1]+(q[1]-c[1])/l*24]; }); }),...L.filter(i=>AIR_STAND[i.bf]).flatMap(i=>{ const b=box(i), e=45; return [[b[0]-e,b[1]-e],[b[2]+e,b[1]-e],[b[2]+e,b[3]+e],[b[0]-e,b[3]+e]]; })]); const main=R.reduce((a,b)=>b.L>a.L?b:a); K.mow=main.u; K.inside=areas.filter(d=>R.some(S=>inPoly(S.c[0],S.c[1],path(d)))).map(d=>path(d)); /* an area drawn around the airport is grass from edge to edge */ if(K.inside.length&&K.inside.reduce((n,p)=>n+Math.abs(area(p)),0)<Math.abs(area(K.grass))*4) K.grass=hullOf(K.inside.flat()); }
  // planes: a painted stand, a bridge if it noses up to a gate, and the carts and trucks that come to meet it
  const walls=L.filter(i=>i.bf==='concourse'||i.bf==='terminal').flatMap(gateWalls); for(const it of jets){ const f=frameOf(it.p), k=f.w/36, l=f.d/40, P=(x,y)=>[f.c[0]+f.u[0]*x+f.v[0]*y,f.c[1]+f.u[1]*x+f.v[1]*y], on=A.some(a=>inPoly(f.c[0],f.c[1],a.p)), sd=hashStr(it.id), door=P(-2*k,-12.6*l), w=nearestWall(walls,...P(-11*k,-14*l),40), nose=w&&((w.q[0]-f.c[0])*-f.v[0]+(w.q[1]-f.c[1])*-f.v[1])>f.d*.38;
    K.stands.push({f,k,l,on,gate:!!nose}); if(nose) K.bridges.push([w.q,P(-8*k,-13*l),door]); const free=L.filter(i=>i!==it&&AIR_STAND[i.bf]&&i.bf!=='terminal').map(i=>i.p).concat(walls);
    if(on){ const put=(x,y,a,kind)=>{ const q=P(x*k,y*l); if(!free.some(p=>inPoly(q[0],q[1],p)||p.some((c,i)=>dist(c,q)<3))) K.trucks.push({q,a:f.ang+a,kind}); }; const r=n=>hash2(n,7,sd); if(r(1)<.8) put(7,-9,.1,'cart'); if(r(2)<.6) put(12,10.5,1.5,'fuel'); if(r(3)<.5) put(5.4,12,-.3,'belt'); if(r(4)<.5) put(-9,3+9,1.7,'van'); if(r(5)<.35) put(16,-11,.9,'cart'); } }
  // pools of light along the walls that planes stand at
  for(const p of walls) for(let i=0,j=p.length-1;i<p.length;j=i++){ const a=p[j], z=p[i], len=dist(a,z); if(len<30) continue; const u=[(z[0]-a[0])/len,(z[1]-a[1])/len], n=Math.max(1,Math.round(len/62)); let o=[u[1],-u[0]]; const m=at(a,u,len/2); if(inPoly(m[0]+o[0]*2,m[1]+o[1]*2,p)) o=[-o[0],-o[1]]; for(let q=0;q<n;q++){ const c=at(a,u,len*(q+.5)/n,o,13); if(A.some(x=>inPoly(c[0],c[1],x.p))||L.some(x=>x.bf==='terminal'&&inPoly(c[0],c[1],x.p))) K.glow.push(c); } }
  // paths, in metres from the middle of the field
  const line=(q,close)=>{ if(close&&area(q)<0) q=[...q].reverse(); /* all wound one way, so that pieces that overlap add up */ q.forEach((c,i)=>i?this_.lineTo(c[0]-O[0],c[1]-O[1]):this_.moveTo(c[0]-O[0],c[1]-O[1])); if(close) this_.closePath(); }; let this_=null; const P2=f=>{ this_=new Path2D(); f(); const r=this_; this_=null; return r; }, each=(l,f)=>{ const m=new Map(); for(const x of l){ const c=x.it.c||FORMS[x.it.bf].c; (m.get(c)||m.set(c,[]).get(c)).push(x); } return [...m].map(([c,x])=>[c,P2(()=>x.forEach(f))]); };
  K.shoulder=P2(()=>{ for(const S of T) line(stripRect(S,6,0),1); for(const S of R) line(stripRect(S,9,62),1); }); K.taxis=each([...T,...K.fil],x=>line(x.p,1)); K.aprons=each([...decks,...A],x=>line(x.p,1)); K.runways=each(R,x=>line(x.p,1)); K.lines=P2(()=>K.yellow.forEach(q=>line(q))); if(K.grass){ K.lawn=P2(()=>line(K.grass,1)); K.within=K.inside.length?P2(()=>K.inside.forEach(q=>line(q,1))):null; }
  K.pads=P2(()=>{ for(const S of R) for(const e of [-1,1]) for(let i=0;i<3;i++){ const x=e*(S.L/2+8+i*17), c=S.hw*.86; line([at(S.c,S.u,x+e*13,S.n,-c),at(S.c,S.u,x,S.n,0),at(S.c,S.u,x+e*13,S.n,c)]); } });
  const bar=(S,x,y,a,h)=>line([at(S.c,S.u,x-a/2,S.n,y-h/2),at(S.c,S.u,x+a/2,S.n,y-h/2),at(S.c,S.u,x+a/2,S.n,y+h/2),at(S.c,S.u,x-a/2,S.n,y+h/2)],1);
  K.white=P2(()=>{ for(const S of R){ const T_=S.hw*2, big=S.L>900; for(const i of [-1,1]){ bar(S,0,i*S.hw*.93,S.L-8,.9); bar(S,i*(S.L/2-5),0,2.4,T_*.92); for(const j of [-1,1]){ for(let n=0;n<4;n++) bar(S,i*(S.L/2-26),j*T_*(.09+n*.1),30,T_*.045); if(big){ bar(S,i*(S.L/2-330),j*T_*.2,46,T_*.13); for(const [x,m] of [[190,3],[480,2],[630,1]]) for(let n=0;n<m;n++) if(S.L/2>x+90) bar(S,i*(S.L/2-x),j*T_*(.15+n*.075),23,T_*.04); } } } } });
  K.dash=P2(()=>{ for(const S of R){ const n=Math.floor((S.L-250)/60); for(let i=0;i<n;i++) bar(S,(i-(n-1)/2)*60,0,32,1.1); } });
  // where the tyres land
  K.skids=[]; for(const S of R) for(const e of [0,1]){ const l=Math.min(520,S.L*.3), sd=hashStr(S.it.id)+e; for(let i=0;i<16;i++){ const y=(hash2(i,1,sd)-.5)*S.hw*.34+(i&1?1:-1)*S.hw*.17, x=60+hash2(i,2,sd)*l*.6, z=l*(.2+hash2(i,3,sd)*.3), d=e?-1:1, o=e?S.b:S.a; K.skids.push([at(o,S.u,x*d,S.n,y),at(o,S.u,(x+z)*d,S.n,y+(hash2(i,4,sd)-.5)*1.5)]); } } K.skid=P2(()=>K.skids.forEach(q=>line(q)));
  K.nums=P2(()=>{ for(const S of R) for(const e of [0,1]){ const d=e?[-S.u[0],-S.u[1]]:S.u, r=[-d[1],d[0]], o=e?S.b:S.a, h=Math.min(24,S.hw*.8), w=h*.42, no=String(S.no[e]), put=(t,x,y)=>{ for(const q of GLYPH[t]) line(q.map(([i,j])=>at(o,d,y+(1-j)*h,r,x+(i-.5)*w))); }; let y=52; if(S.side[e]){ put(S.side[e],0,y); y+=h*1.45; } if(no[1]){ put(no[0],-w*.8,y); put(no[1],w*.8,y); } else put(no[0],0,y); } });
  // joints between the slabs of an apron, and slabs that have been laid again
  K.joints=[]; for(const a of [...A,...decks]){ const f=a.f, g=15, m=Math.min(300,Math.round(f.w/g)), n=Math.min(300,Math.round(f.d/g)), q=(x,y)=>[f.c[0]+f.u[0]*x+f.v[0]*y,f.c[1]+f.u[1]*x+f.v[1]*y], sd=hashStr(a.it.id); K.joints.push({clip:P2(()=>line(a.p,1)),grid:P2(()=>{ for(let i=1;i<m;i++) line([q(-f.w/2+f.w*i/m,-f.d/2),q(-f.w/2+f.w*i/m,f.d/2)]); for(let i=1;i<n;i++) line([q(-f.w/2,-f.d/2+f.d*i/n),q(f.w/2,-f.d/2+f.d*i/n)]); }),
      dark:P2(()=>{ const c=Math.min(420,m*n*.07); for(let i=0;i<c;i++){ const x=Math.floor(hash2(i,1,sd)*m), y=Math.floor(hash2(i,2,sd)*n), W=1+Math.floor(hash2(i,3,sd)*3); const X=-f.w/2+f.w*x/m, Y=-f.d/2+f.d*y/n; line([q(X,Y),q(Math.min(f.w/2,X+f.w/m*W),Y),q(Math.min(f.w/2,X+f.w/m*W),Y+f.d/n),q(X,Y+f.d/n)],1); } }),edge:P2(()=>line(a.p,1))}); }
  return K; }
/* digits and letters as they are painted on a runway: strokes in a square, y down */
const GLYPH={0:[[[0,0],[1,0],[1,1],[0,1],[0,0]]],1:[[[.5,0],[.5,1]],[[.2,.2],[.5,0]]],2:[[[0,0],[1,0],[1,.48],[0,.52],[0,1],[1,1]]],3:[[[0,0],[1,0],[1,1],[0,1]],[[.25,.5],[1,.5]]],4:[[[0,0],[0,.55],[1,.55]],[[.8,0],[.8,1]]],5:[[[1,0],[0,0],[0,.46],[1,.46],[1,1],[0,1]]],6:[[[1,0],[0,0],[0,1],[1,1],[1,.48],[0,.48]]],7:[[[0,0],[1,0],[.4,1]]],8:[[[0,0],[1,0],[1,1],[0,1],[0,0]],[[0,.5],[1,.5]]],9:[[[1,.52],[0,.52],[0,0],[1,0],[1,1],[0,1]]],L:[[[0,0],[0,1],[1,1]]],R:[[[0,1],[0,0],[1,0],[1,.5],[0,.5]],[[.45,.5],[1,1]]],C:[[[1,0],[0,0],[0,1],[1,1]]]};

/* every airfield on the map; worked out again only when one of its pieces is another one than before */
function airfields(items,v,held){ const L=[], D=[], lift=v.lift; for(const it of items.values()){ if(it.k==='district') D.push(it); else if(!isAir(it)) continue; else if(!it.un&&!(it.gm&&v.player)&&!(lift&&lift.has(it.id))) L.push(it); }
  if(held&&held.L.length===L.length&&held.D.length===D.length&&held.L.every((q,i)=>q===L[i])&&held.D.every((q,i)=>q===D[i])) return held;
  const left=new Set(L), F=[]; while(left.size){ const [q]=left, G=[q]; left.delete(q); for(let i=0;i<G.length;i++){ const b=box(G[i]); for(const o of left) if(boxHit(b,box(o),AIR_REACH)){ G.push(o); left.delete(o); } } F.push(G); }
  return {L,D,fields:F.map(G=>{ const same=held&&held.fields.find(k=>k.of.length===G.length&&k.of.every(i=>G.includes(i))); if(same&&held.D.length===D.length&&held.D.every((q,i)=>q===D[i])) return same; const K=planField(G,D); K.of=G; K.reach=K.grass?boxOf([...K.grass,...G.flatMap(i=>i.p)]):K.b; return K; })}; }

/* the ground that a change to one of these pieces can alter */
function airStir(L,held,items){ const out=[], pad=(b,e)=>out.push({id:'~air',k:'park',p:[[b[0]-e,b[1]-e],[b[2]+e,b[1]-e],[b[2]+e,b[3]+e],[b[0]-e,b[3]+e]]}); if(L.some(i=>AIR_FLAT[i.bf])){ const now=airfields(items,{},null); for(const h of [held,now]) if(h) for(const K of h.fields) if(L.some(i=>boxHit(K.reach,box(i),AIR_REACH))) pad(K.reach,0); } else for(const i of L) pad(box(i),60); return out; }

/* ---- drawing ---- */
const airSpace=(g,K,o,f)=>{ g.save(); g.translate(o.X(K.o[0]),o.Y(K.o[1])); g.scale(o.s,o.s); g.lineJoin='round'; g.lineCap='butt'; f(g); g.restore(); };
/* the grass, on dry land only: clip is an outline to stay within, if there is one */
function drawAirGrass(g,F,o,clip){ for(const K of F.fields) if(K.lawn&&boxHit(K.reach,o.view,0)){ g.save(); if(clip){ g.beginPath(); clip(); g.clip(); } airSpace(g,K,o,g=>{ if(K.within) g.clip(K.within); g.clip(K.lawn); const b=K.reach, s=o.s; g.fillStyle='#27332a'; g.fillRect(b[0]-K.o[0],b[1]-K.o[1],b[2]-b[0],b[3]-b[1]);
      const V=o.view, c=[(V[0]+V[2])/2-K.o[0],(V[1]+V[3])/2-K.o[1]], r=Math.hypot(V[2]-V[0],V[3]-V[1])/2+40, u=K.mow, n=[-u[1],u[0]], a=c[0]*u[0]+c[1]*u[1], h=c[0]*n[0]+c[1]*n[1], w=26;
      if(s>.12){ g.fillStyle='#2f3d32'; g.globalAlpha=clamp((s-.12)/.2,0,1)*.8; g.beginPath(); for(let i=Math.floor((h-r)/w/2)*2;i*w<h+r;i+=2){ const q=(x,y)=>[u[0]*x+n[0]*y,u[1]*x+n[1]*y], P=[q(a-r,i*w),q(a+r,i*w),q(a+r,i*w+w),q(a-r,i*w+w)]; P.forEach((p,j)=>j?g.lineTo(...p):g.moveTo(...p)); g.closePath(); } g.fill(); }
      if(s>.5){ const z=70; g.globalAlpha=clamp((s-.5)/.4,0,1)*.32; for(let x=Math.floor((V[0]-30)/z);x*z<V[2]+30;x++) for(let y=Math.floor((V[1]-30)/z);y*z<V[3]+30;y++){ const t=hash2(x,y,5); if(t>.55) continue; g.fillStyle=t<.28?'#222d25':'#36432f'; g.beginPath(); g.ellipse((x+hash2(x,y,6))*z-K.o[0],(y+hash2(x,y,7))*z-K.o[1],8+hash2(x,y,8)*20,4+hash2(x,y,9)*8,Math.atan2(u[1],u[0]),0,7); g.fill(); } } g.globalAlpha=1; }); g.restore(); } }

function drawAirfield(g,F,o){ const {s,view}=o, fade=(a,b)=>clamp((s-a)/(b-a),0,1), see=(q,e=40)=>q[0]>view[0]-e&&q[0]<view[2]+e&&q[1]>view[1]-e&&q[1]<view[3]+e; for(const K of F.fields) if(boxHit(K.reach,view,40)) airSpace(g,K,o,g=>{ const px=pxPerMetre(g,s), thin=(w,min=.6)=>Math.max(w,min/px), O=K.o, big=s>.09;
    g.fillStyle='#1f2425'; if(s>.06) g.fill(K.shoulder);
    for(const [c,p] of K.taxis){ g.fillStyle=c; g.fill(p); g.strokeStyle=c; g.lineWidth=.6; g.stroke(p); }
    // concrete goes over the ends of the taxiways that run onto it
    for(const [c,p] of K.aprons){ g.fillStyle=c; g.fill(p); }
    // slabs
    const a1=fade(.35,.8); if(a1>0) for(const q of K.joints){ g.save(); g.clip(q.clip); g.globalAlpha=a1*.13; g.fillStyle='#14181b'; g.fill(q.dark); g.globalAlpha=a1*.38; g.strokeStyle='#2c3132'; g.lineWidth=thin(.35,.7); g.stroke(q.grid); g.restore(); }
    for(const [c,p] of K.runways){ g.fillStyle=c; g.fill(p); }
    // oil and shade under the planes, and the stands they pull up to
    if(s>.3) for(const q of K.stands) if(see(q.f.c,60)){ const {f,k,l}=q; g.save(); g.transform(f.u[0],f.u[1],f.v[0],f.v[1],f.c[0]-O[0],f.c[1]-O[1]); g.scale(k,l); if(q.on){ g.globalAlpha=fade(.3,.6)*.2; g.fillStyle='#0d1112'; for(const [x,y,a,b] of [[0,-2,6,17],[-6.4,4,3,7],[6.4,3,3,8],[1,12,4,8]]){ g.beginPath(); g.ellipse(x,y,a,b,0,0,7); g.fill(); }
          g.globalAlpha=fade(.3,.6)*.75; g.strokeStyle=PAINT_YELLOW; g.lineWidth=thin(.45,.7); g.beginPath(); g.moveTo(0,-19); g.lineTo(0,q.gate?46:28); g.moveTo(-3,-19); g.lineTo(3,-19); g.stroke(); if(s>.7){ g.globalAlpha=fade(.7,1.1)*.55; g.strokeStyle='#a8553f'; g.lineWidth=thin(.35,.6); g.setLineDash([3,2]); g.strokeRect(-21,-22,42,44); g.setLineDash([]); } }
        g.restore(); const e=2.4; g.globalAlpha=.42; g.fillStyle='#070a0b'; g.beginPath(); for(const p of JET_SHADE){ p.forEach(([x,y],i)=>{ const X=x*k,Y=y*l,c=[f.c[0]-O[0]+f.u[0]*X+f.v[0]*Y+e,f.c[1]-O[1]+f.u[1]*X+f.v[1]*Y+e]; i?g.lineTo(...c):g.moveTo(...c); }); g.closePath(); } g.fill('nonzero'); g.globalAlpha=1; }
    // paint
    if(big){ const a=fade(.09,.3); g.globalAlpha=a*.8; g.strokeStyle='#0a0d0e'; g.lineWidth=1; if(s>.3){ g.globalAlpha=fade(.3,.7)*.42; g.stroke(K.skid); } g.globalAlpha=a*.85; g.strokeStyle=PAINT_YELLOW; g.lineWidth=thin(.7,.75); g.stroke(K.lines); g.lineWidth=thin(1.6,.6); g.globalAlpha=a*.6; g.stroke(K.pads);
      g.globalAlpha=lerp(.55,.92,a); g.fillStyle=PAINT_WHITE; g.fill(K.white); g.fill(K.dash); if(s>.16){ g.strokeStyle=PAINT_WHITE; g.lineJoin='miter'; g.lineWidth=2.1; g.globalAlpha=fade(.16,.35)*.95; g.stroke(K.nums); g.lineJoin='round'; }
      if(s>.4) for(const q of K.bars) if(see(q.q)){ const L=(t)=>{ const c=[q.q[0]-O[0]+q.d[0]*t,q.q[1]-O[1]+q.d[1]*t]; g.beginPath(); g.moveTo(c[0]-q.n[0]*q.hw*.92,c[1]-q.n[1]*q.hw*.92); g.lineTo(c[0]+q.n[0]*q.hw*.92,c[1]+q.n[1]*q.hw*.92); g.stroke(); }; g.globalAlpha=fade(.4,.7); g.strokeStyle='#c9a54a'; g.lineWidth=thin(.45,.6); L(-1.6); L(-.4); g.setLineDash([1.4,1.2]); L(.8); L(2); g.setLineDash([]); } }
    else { g.globalAlpha=.6; g.strokeStyle=PAINT_WHITE; g.lineWidth=1.1/px; for(const S of K.R){ g.beginPath(); g.moveTo(S.a[0]-O[0]+S.u[0]*60,S.a[1]-O[1]+S.u[1]*60); g.lineTo(S.b[0]-O[0]-S.u[0]*60,S.b[1]-O[1]-S.u[1]*60); g.stroke(); } }
    // lights
    if(s>.22){ const a=fade(.22,.5), dot=(q,c,r,halo)=>{ if(!see(q,12)) return; const x=q[0]-O[0], y=q[1]-O[1], R_=Math.max(r,.75/px); if(halo&&s>.6){ g.globalAlpha=a*.2; g.fillStyle=c; g.beginPath(); g.arc(x,y,R_*3.4,0,7); g.fill(); } g.globalAlpha=a; g.fillStyle=c; g.beginPath(); g.arc(x,y,R_,0,7); g.fill(); };
      if(s>.45) for(const q of K.blue) dot(q,'#6f9fe0',.55,1); for(const q of K.bars) for(const j of [-1,1]) dot([q.q[0]+q.n[0]*(q.hw+3)*j,q.q[1]+q.n[1]*(q.hw+3)*j],'#e0603f',.8,1);
      for(const S of K.R){ const P=(x,y)=>[S.c[0]+S.u[0]*x+S.n[0]*y,S.c[1]+S.u[1]*x+S.n[1]*y], n=Math.round(S.L/60); for(let i=0;i<=n;i++) for(const j of [-1,1]) dot(P(-S.L/2+S.L*i/n,(S.hw+2.5)*j),'#efdcaa',.7,1); for(const e of [-1,1]){ for(let i=0;i<9;i++) dot(P(e*(S.L/2+2),(i-4)*S.hw*.22),i%2?'#d8513f':'#62b586',.7,1); if(S.L>900){ for(let i=0;i<4;i++) dot(P(e*(S.L/2-300),-e*(S.hw+16+i*6)),i<2?'#efe6cf':'#d8513f',.8,1); for(let i=0;i<4;i++) for(let t=0;t<(i===2?9:5);t++) dot(P(e*(S.L/2+62+i*24),(t-(i===2?4:2))*3.6),'#f3ead0',.6,1); } } } }
    if(s>.25){ const a=fade(.25,.6); for(const q of K.glow) if(see(q,60)){ const G=g.createRadialGradient(q[0]-O[0],q[1]-O[1],2,q[0]-O[0],q[1]-O[1],44); G.addColorStop(0,'rgba(236,205,140,.2)'); G.addColorStop(.5,'rgba(236,205,140,.07)'); G.addColorStop(1,'rgba(236,205,140,0)'); g.globalAlpha=a; g.fillStyle=G; g.fillRect(q[0]-O[0]-44,q[1]-O[1]-44,88,88); } }
    // carts, trucks and bridges
    if(s>.8){ g.globalAlpha=fade(.8,1.2); for(const t of K.trucks) if(see(t.q)){ g.save(); g.translate(t.q[0]-O[0],t.q[1]-O[1]); g.rotate(t.a); const r=(x,y,w,h,c)=>{ g.fillStyle=c; g.fillRect(x-w/2,y-h/2,w,h); }; g.fillStyle='rgba(6,9,10,.45)'; const l=t.kind==='cart'?12:t.kind==='fuel'?9.5:6; g.fillRect(-l/2+.5,-.8,l,2.8);
        if(t.kind==='cart'){ r(-4.8,0,2.4,1.5,'#b08a3c'); for(let i=0;i<3;i++) r(-1.6+i*3,0,2.4,1.7,['#5d6b75','#7a5a4a','#5d6b75'][i]); } else if(t.kind==='fuel'){ r(-3.6,0,2,2.3,'#8b8674'); r(1,0,7,2.3,'#a39a80'); r(1,0,6.4,.6,'#6d3a33'); } else if(t.kind==='belt'){ r(0,0,6,1.9,'#8b8674'); r(.4,0,6.6,.9,'#262b2c'); } else { r(0,0,5,2.1,'#b9b4a4'); r(-1.7,0,1,1.8,'#262b2c'); } g.restore(); } g.globalAlpha=1; }
    if(s>.4){ const z=-2.3*(o.up||0), path_=(q,dx,dy)=>{ g.beginPath(); q.forEach((c,i)=>i?g.lineTo(c[0]-O[0]+dx,c[1]-O[1]+dy):g.moveTo(c[0]-O[0]+dx,c[1]-O[1]+dy)); g.stroke(); }; for(const q of K.bridges) if(see(q[1],60)){ g.globalAlpha=fade(.4,.7); g.strokeStyle='rgba(6,9,10,.5)'; g.lineWidth=3.4; path_(q,1.2,1.4); g.strokeStyle='#23292b'; g.lineWidth=4; path_(q,0,z+.7); g.strokeStyle='#8b8f8a'; g.lineWidth=3.3; path_(q,0,z); g.strokeStyle='#676d6c'; g.lineWidth=.5; path_(q,0,z); g.fillStyle='#74797a'; g.strokeStyle='#23292b'; g.lineWidth=.5; g.beginPath(); g.arc(q[1][0]-O[0],q[1][1]-O[1]+z,2.5,0,7); g.fill(); g.stroke(); } }
    g.globalAlpha=1; }); }
/* a plane from above, in the metres of the usual size: body, wings, tail */
const JET_SHADE=[[[0,-20],[2,-16],[2,10],[.7,19.6],[-.7,19.6],[-2,10],[-2,-16]],[[1.6,-5.6],[18,6.4],[18,8.6],[8.6,5.6],[1.6,5.2]],[[-1.6,5.2],[-8.6,5.6],[-18,8.6],[-18,6.4],[-1.6,-5.6]],[[.6,14.6],[6.8,18.6],[6.8,20],[.6,18.8]],[[-.6,18.8],[-6.8,20],[-6.8,18.6],[-.6,14.6]]];

/* a curved roof is drawn in strips; each takes the light by the way it leans. v: where across the curve, from -1 to 1 */
const roofShade=(F,c,v)=>{ const e=F.u[0]*v*.62+F.u[1]*v*.3, k=1-e*.42-Math.max(0,e)*.12; return '#'+rgbOf(c).map(q=>Math.round(clamp(q*k,0,255)).toString(16).padStart(2,'0')).join(''); };

/* ---- the buildings and planes themselves; called from shapes.js ---- */
function jetForm({S,R,O,group,w,d,it}){ const x={dull:1,plain:1}, k=w/36, l=d/40, P=q=>q.map(([a,b])=>[a*k,b*l]), both=[-1,1], [body,wa,wb,ta,tb]=JET_SHADE, wing='#8f9391', dead=!!it.dk;
  for(const i of both){ S(P(O(i*6.6,-3.4,2.5,5.4,8)),.1,.24,'#4d5355',undefined,x); S(P(R(i*6.6,-5.7,2.2,.9)),.24,.25,'#b9bab2',undefined,x); }
  for(const q of [wa,wb]) S(P(q),.25,.29,wing,undefined,x); for(const i of both){ S(P([[i*2,4],[i*8.4,4.6],[i*8.4,5.5],[i*2,5.1]]),.29,.295,'#6b7071',undefined,x); S(P([[i*9.6,5],[i*16.4,7.2],[i*16.4,8],[i*9.6,5.9]]),.29,.295,'#6b7071',undefined,x); S(P(R(i*17.9,7.6,.5,2.2)),.29,.42,1,undefined,x); }
  for(const q of [ta,tb]) S(P(q),.44,.48,wing,undefined,x);
  S(P(body),.2,.4,0,P(body),x); S(P([[0,-18.6],[1.15,-15],[1.15,9],[.4,17.6],[-.4,17.6],[-1.15,9],[-1.15,-15]]),.4,.46,'#d2d1c6',undefined,x); S(P([[-1,-17],[0,-17.9],[1,-17],[.9,-16.2],[-.9,-16.2]]),.46,.465,dead?'#23282a':'#39484f',undefined,x);
  group(); S(P(R(0,16.4,.8,5)),.46,1,1,P(R(0,18,.6,2.6)),x); }

function hangarForm({F,S,R,O,group,w,d,H,art,it}){ const x={dull:1,plain:1}, dead=!!it.dk, N=12, e=.36, arc=t=>e+(1-e)*Math.sin(Math.acos(clamp(t,-1,1)))**.9, X=i=>-w/2+w*i/N, D=d*.96, y=d*.02, glow=dead?'#23282a':'#dcc68c';
  S(R(0,0,w,d),0,.01,'#3f4546',undefined,x); S(R(0,y,w*.985,D*.99),0,e,0,undefined,{plain:1,dull:1});
  // the vault, in strips from side to side, with the ribs that carry it showing
  for(let i=0;i<N;i++){ const a=X(i), b=X(i+1), za=arc(a/w*2), zb=arc(b/w*2); S([[a,y-D/2],[b,y-D/2],[b,y+D/2],[a,y+D/2]],0,[za,zb,zb,za],roofShade(F,it.c2||FORMS.hangar.c2,(a+b)/w),undefined,{...x,sheet:1}); }
  for(let j=0;j<=5;j++) for(let i=0;i<N;i++){ const a=X(i), b=X(i+1), za=arc(a/w*2)+.012, zb=arc(b/w*2)+.012, v=y-D/2+(D-1.1)*j/5; S([[a,v],[b,v],[b,v+1.1],[a,v+1.1]],0,[za,zb,zb,za],roofShade(F,'#585e5d',(a+b)/w),undefined,{...x,sheet:1}); }
  for(let j=0;j<5;j++) for(const i of [4,7]){ const a=X(i)+w*.012, b=X(i+1)-w*.012, za=arc(a/w*2)+.008, zb=arc(b/w*2)+.008, v=y-D/2+D*(j+.26)/5; S([[a,v],[b,v],[b,v+D*.1],[a,v+D*.1]],0,[za,zb,zb,za],hash2(i,j,hashStr(it.id||'x')%997)<.45?glow:'#59676b',undefined,{...x,sheet:1}); }
  for(const s of [0,2]){ group(); const at=s?y+D/2:D/2-y, m=s?-1:1, face=[...Array(N+1)].map((_,i)=>[X(i)*m,arc(X(i)/w*2)]); art(s,at,[[-w/2*m,0],...face,[w/2*m,0]],{c:'#4a5154'}); art(s,at,[[-w*.41,0],[w*.41,0],[w*.41,.47],[-w*.41,.47]],{c:'#33393b'}); for(let i=0;i<6;i++){ const u=(i-2.5)*w*.135; art(s,at,[[u-w*.062,.01],[u+w*.062,.01],[u+w*.062,.45],[u-w*.062,.45]],{c:i===2&&!s&&!dead?'#d9c07a':'#6b7374'}); art(s,at,[[u-w*.05,.3],[u+w*.05,.3],[u+w*.05,.37],[u-w*.05,.37]],{c:dead?'#23282a':'#cdb87e'}); } art(s,at,[[-w*.2,.56],[w*.2,.56],[w*.2,.68],[-w*.2,.68]],{c:glow}); } }

function towerForm({S,R,O,group,w,d,H,art,it}){ const x={dull:1,plain:1}, dead=!!it.dk, lit=dead?'#2b3437':2, r=Math.min(w,d), pale='#b5ac92', win=dead?'#22282a':'#dcc68c', N=16;
  S(R(0,0,w,d),0,.075,0,undefined,x); S(R(0,0,w*1.03,d*1.03),.075,.09,pale,undefined,x); S(R(0,0,w*.94,d*.94),.09,.092,'#5e6361',undefined,x); for(const s of [0,1,2,3]) for(let i=0;i<5;i++){ const u=(i-2)*(s%2?d:w)*.18; art(s,(s%2?w:d)/2,[[u-1.1,.03],[u+1.1,.03],[u+1.1,.056],[u-1.1,.056]],{c:hash2(i,s,3)<.7?win:'#22282a'}); }
  // the shaft tapers as it climbs, with a lit stair on two sides
  group(); S(O(0,0,r*.56,undefined,8),.09,.16,1,O(0,0,r*.54,undefined,8),x); S(O(0,0,r*.46,undefined,8),.16,.74,0,O(0,0,r*.34,undefined,8),x); for(const s of [0,2]) for(let i=0;i<11;i++){ const z=.19+i*.048, D=r*lerp(.2125,.157,(z-.16)/.58); art(s,D,[[-r*.045,z],[r*.045,z],[r*.045,z+.03],[-r*.045,z+.03]],{c:win}); }
  // the head: a flared cup, a walkway, then the glass room leaning back under its roof
  group(); S(O(0,0,r*.36,undefined,N),.72,.79,0,O(0,0,r*.86,undefined,N),x); S(O(0,0,r*1.02,undefined,N),.79,.805,pale,undefined,x); S(O(0,0,r*.95,undefined,N),.805,.807,'#4a5152',undefined,x); S(O(0,0,r*.84,undefined,N),.805,.835,1,undefined,x); S(O(0,0,r*.84,undefined,N),.835,.925,lit,O(0,0,r*.66,undefined,N),x);
  for(let i=0;i<N;i++){ const a=(i+.5)*2*Math.PI/N, at=k=>O(Math.cos(a)*r*k,Math.sin(a)*r*k,.42,undefined,4); S(at(.42),.835,.925,'#2b3234',at(.33),x); } S(O(0,0,r*.74,undefined,N),.925,.945,1,undefined,x); S(O(0,0,r*.6,undefined,N),.945,.96,pale,undefined,x);
  for(const [i,j,z] of [[-.2,.1,1.06],[.22,-.08,1.03]]) S(R(r*i,r*j,.4,.4),.96,z,'#8f9490',undefined,x); S(R(0,r*.02,r*.34,r*.08),.97,.99,'#8f9490',undefined,x); S(O(0,0,.7,undefined,6),.96,1.12,'#8f9490',undefined,x); S(O(0,0,1.8,undefined,6),1.12,1.145,dead?'#5b3a34':'#ff5a45',undefined,x); }

/* a long low building with a rounded glass roof, lit from inside: for piers and concourses. (x, y) its middle, along: the axis it runs on */
function gateHall({S,R,art,it},x,y,a,b,along,z){ const p=(u,v,l,t)=>along==='x'?R(x+u,y+v,l,t):R(x+v,y+u,t,l), o={dull:1,plain:1}, L=along==='x'?a:b, W=along==='x'?b:a, dead=!!it.dk, n=Math.max(2,Math.round(L/9)), sd=hashStr(it.id||'x')%997, k=z/.62;
  S(p(0,0,L,W*.86),0,.2*k,'#2a3032',undefined,o); S(p(0,0,L,W),.2*k,.5*k,0,undefined,o); S(p(0,0,L+1,W+1.6),.5*k,.56*k,'#8f8d80',undefined,o); S(p(0,0,L-.8,W-.2),.56*k,.562*k,'#646a68',undefined,o);
  for(const s of along==='x'?[0,2]:[1,3]){ const D=s===0?W/2-y:s===2?W/2+y:s===1?W/2+x:W/2-x, m=(s===0?x:s===2?-x:s===1?y:-y); for(let i=0;i<n;i++){ const u=m+(i-(n-1)/2)*L/n, h=L/n*.4; art(s,D,[[u-h,.27*k],[u+h,.27*k],[u+h,.45*k],[u-h,.45*k]],{c:!dead&&hash2(i,s,sd)<.72?'#dcc68c':'#2b3437'}); } }
  // a ridge of glass between ribs
  const g_=dead?'#2b3437':'#6f8288', w=W*.27; for(const [v0,v1,z0,z1,c] of [[-w,-w*.45,.56,.74,g_],[-w*.45,w*.45,.74,.78,dead?'#30393b':'#93a3a2'],[w*.45,w,.74,.56,g_]]) S(p(0,(v0+v1)/2,L*.96,v1-v0),z0*k,along==='x'?[z0*k+.02,z0*k+.02,z1*k+.02,z1*k+.02]:[z0*k+.02,z1*k+.02,z1*k+.02,z0*k+.02],c,undefined,{...o,sheet:1});
  const m=Math.max(2,Math.round(L/16)); for(let i=0;i<=m;i++) S(p((i/m-.5)*L*.96,0,1,w*2),.74*k,.81*k,1,undefined,{...o,sheet:1}); for(let i=0;i<m;i++) if(hash2(i,9,sd)<.5) S(p((i+.5-m/2)*L*.96/m,(i&1?1:-1)*W*.39,4.4,W*.12),.56*k,.68*k,'#7f8581',undefined,o); }

function concourseForm(T){ const {w,d}=T; if(w>=d) gateHall(T,0,0,w,d*.72,'x',.62); else gateHall(T,0,0,w*.72,d,'y',.62); }

function terminalForm(T){ const {F,S,R,O,group,mass,w,d,H,art,it}=T, x={dull:1,plain:1}, both=[-1,1], dead=!!it.dk, P=piersOf(w,d), f=-d*.27, t=d*.28, Y=f-t/2, sd=hashStr(it.id||'x')%997, pale='#a8a28d', glass=dead?'#2b3437':'#dcc68c';
  // the ground: a slab on the airfield side, the set-down road in front
  mass().low=1; S(R(0,(Y-d/2)/2,w,Y+d/2),0,.01,'#24292a',undefined,x); S(R(0,Y-d*.018,w*.96,d*.036),.01,.02,'#6d6f69',undefined,x); for(let i=0;i<Math.floor(w/9);i++) S(R(-w/2+6+i*9,-d*.462,4,.35),.01,.012,'#8f8b7b',undefined,x);
  // piers, from the back
  for(const X of P.x){ group(); const Y1=P.y1-P.r*.95; gateHall(T,X,(P.y0+Y1)/2,P.half*2,Y1-P.y0,'y',.42); mass().nudge=-d*.2; group(); const r=P.r, N=16; S(O(X,P.y1,r*1.8,undefined,N),0,.14,'#2a3032',undefined,x); S(O(X,P.y1,r*2,undefined,N),.14,.22,0,undefined,x); S(O(X,P.y1,r*2,undefined,N),.22,.36,dead?'#2b3437':'#cbb67d',undefined,x); for(let i=0;i<N;i++){ const a=(i+.5)*2*Math.PI/N; S(O(X+Math.cos(a)*r,P.y1+Math.sin(a)*r,.9,undefined,4),.14,.36,0,undefined,x); }
    S(O(X,P.y1,r*2.14,undefined,N),.36,.42,pale,undefined,x); S(O(X,P.y1,r*1.9,undefined,N),.42,.6,1,O(X,P.y1,r*.62,undefined,N),x); for(let i=0;i<8;i++){ const a=(i+.5)*Math.PI/4, c=Math.cos(a), s=Math.sin(a), q=(k,h)=>[X+c*r*k-s*h,P.y1+s*r*k+c*h]; S([q(.32,-.4),q(.93,-.4),q(.93,.4),q(.32,.4)],.42,[.61,.43,.43,.61],pale,undefined,{...x,sheet:1}); } S(O(X,P.y1,r*.6,undefined,N),.6,.68,dead?'#2b3437':2,undefined,x); S(O(X,P.y1,r*.72,undefined,N),.68,.72,1,undefined,x); }
  // the two wings, with glass along the front and a lantern down the middle
  for(const i of both){ group(); const W=w*.31, X=i*w*.335; S(R(X,f,W,t),0,.5,0,undefined,x); S(R(X,f,W+1.6,t+2),.5,.55,pale,undefined,x); S(R(X,f,W-1.2,t-.8),.55,.552,'#5e6361',undefined,x); S(R(X,f+t*.08,W*.9,t*.2),.55,.68,dead?'#2b3437':'#8fa09f',undefined,x); const n=Math.round(W/15); for(let j=0;j<=n;j++) S(R(X-W*.45+W*.9*j/n,f+t*.08,1,t*.22),.55,.7,1,undefined,x); for(let j=0;j<n;j++) if(hash2(j,i+4,sd)<.55) S(R(X-W*.42+W*.84*(j+.5)/n,f+(j&1?.34:-.26)*t,5.5,t*.12),.55,.66,'#7f8581',undefined,x);
    const m=Math.round(W/7.5); for(const s of [0,2]) for(let j=0;j<m;j++){ const u=(s?-X:X)+(j-(m-1)/2)*W/m, D=s?f+t/2:t/2-f; art(s,D,[[u-2.9,.06],[u+2.9,.06],[u+2.9,.2],[u-2.9,.2]],{c:dead?'#23282a':s?'#4a5557':'#c4ae76'}); art(s,D,[[u-2.9,.29],[u+2.9,.29],[u+2.9,.43],[u-2.9,.43]],{c:hash2(j,s+i*3,sd)<.6?glass:'#2b3437'}); } for(const j of [0]) art(i>0?1:3,W/2+w*.335,[[f*(i>0?1:-1)-t*.38,.29],[f*(i>0?1:-1)+t*.38,.29],[f*(i>0?1:-1)+t*.38,.43],[f*(i>0?1:-1)-t*.38,.43]],{c:glass}); }
  // the great hall: three shells side by side, each with an arch of glass to the street
  group(); const W=w*.37, n=3, B=W/n, e=.5, D=t*1.34, y=f-t*.03, F0=D/2-y, N=10, arch=v=>e+.44*Math.sqrt(Math.max(0,1-v*v)); S(R(0,y,W,D),0,e,0,undefined,x);
  for(let k=0;k<n;k++){ const X=(k-1)*B, u=i=>-1+2*i/N, ends=[[-D/2,D/2]]; for(let i=0;i<N;i++){ const a=X+u(i)*B/2, b=X+u(i+1)*B/2, za=arch(u(i)), zb=arch(u(i+1)); S([[a,y-D/2-2.4],[b+(i<N-1?.5:0),y-D/2-2.4],[b+(i<N-1?.5:0),y+D/2+1],[a,y+D/2+1]],e,[za,zb,zb,za],roofShade(F,it.c2||FORMS.terminal.c2,(u(i)+u(i+1))/2),undefined,{...x,sheet:1}); }
    for(const v of [-.46,-.23,0,.23,.46]) for(let i=0;i<N;i++){ const a=X+u(i)*B/2, b=X+u(i+1)*B/2, za=arch(u(i))+.012, zb=arch(u(i+1))+.012; S([[a,y+v*D-.6],[b,y+v*D-.6],[b,y+v*D+.6],[a,y+v*D+.6]],e,[za,zb,zb,za],roofShade(F,pale,(u(i)+u(i+1))/2),undefined,{...x,sheet:1}); } for(let i=0;i<4;i++){ const v=y+(-.345+.23*i)*D; S(R(X,v,B*.34,D*.085),e,arch(.1)+.015,dead?'#2b3437':'#d6c388',undefined,{...x,sheet:1}); } }
  for(const s of [0,2]) for(let k=0;k<n;k++){ if(!k) group(); const X=(k-1)*B*(s?-1:1), at=s?y+D/2:F0, shape=q=>Array.from({length:N+1},(_,i)=>{ const v=-1+2*i/N; return [X+v*B/2*q,arch(v)-(1-q)*.5]; }); art(s,at,[[X-B/2,0],...shape(1),[X+B/2,0]],{c:pale}); art(s,at,[[X-B*.44,.05],...shape(.88),[X+B*.44,.05]],{c:glass}); for(let i=1;i<8;i++){ const v=-1+i/4; art(s,at,[[X+v*B*.44-.35,.05],[X+v*B*.44+.35,.05],[X+v*B*.44+.35,arch(v)-.05],[X+v*B*.44-.35,arch(v)-.05]],{c:'#4b5354'}); } for(const z of [.26,.5]) art(s,at,[[X-B*.44,z],[X+B*.44,z],[X+B*.44,z+.025],[X-B*.44,z+.025]],{c:'#4b5354'}); }
  // a canopy over the kerb, and cars and cabs beneath it
  group(); mass().nudge=-1; const cy=Y-d*.045; for(let i=0;i<Math.floor(w/8);i++) if(hash2(i,1,sd)<.55) S(R(-w/2+7+i*8,-d*.44+(hash2(i,2,sd)<.4?-d*.035:d*.012),4.5,1.9),.01,.07,['#b08a3c','#5d6b75','#8b8674','#6b3a35','#b08a3c','#3a4042'][Math.floor(hash2(i,3,sd)*6)],undefined,x);
  group(); mass().nudge=-2; for(let i=0;i<Math.round(w/22);i++) S(R(-w*.46+w*.92*(i+.5)/Math.round(w/22),cy,1.1,1.1),0,.15,pale,undefined,x); S(R(0,cy,w*.95,d*.05),.15,.185,1,undefined,x); S(R(0,cy-d*.0255,w*.94,.5),.155,.18,dead?'#2b3437':2,undefined,x); }
