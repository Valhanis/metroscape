/* What a station looks like. Nothing here is stored: each stop is worked out from the lines that call there and
   from what stands around it, so it follows when either changes.
     sy  a style of your own choosing; without it the stop picks one
   A stop on a raised line gets platforms along the track; one in a tunnel gets its ways down from the street. */
'use strict';

const EL_STYLES={old:'Old wooden El', iron:'Brick and iron El', depot:'Suburban depot', works:'Steel shed', deco:'Art Deco', modern:'Modern concrete', grand:'Grand train shed'};
const SUB_STYLES={kiosk:'Iron and glass kiosks', hall:'Art Deco hall', dome:'Domed pavilion', plain:'Plain concrete'};
/* the kind of buildings around a stop: which style belongs with them */
const EL_FOR={row:'old',old:'old',tenement:'iron',walkup:'iron',chinatown:'iron',redlight:'iron',mixed:'iron',stalls:'old',shack:'old', house:'depot',ranch:'depot',twins:'depot',mansion:'depot',estate:'depot', loft:'works',shed:'works',factory:'works', deco:'deco',towers:'deco', shops:'deco',stores:'modern',flats:'modern',slab:'modern',campus:'modern'};
const SUB_FOR={row:'kiosk',old:'kiosk',tenement:'kiosk',walkup:'kiosk',chinatown:'kiosk',redlight:'kiosk',mixed:'kiosk',stalls:'kiosk',shops:'kiosk',shack:'plain', house:'kiosk',ranch:'plain',twins:'kiosk',mansion:'dome',estate:'dome',campus:'dome', loft:'plain',shed:'plain',factory:'plain',stores:'plain',slab:'plain', deco:'hall',towers:'hall',flats:'hall'};
/* the paint, the same all over one ward: [canopy, walls, trim] */
const EL_PAINT={ old:[['#4d7a68','#5e4438','#8a7a5a'],['#7a4034','#5a4a3c','#8a7a5a'],['#4a565c','#6b4a3c','#93866a']], iron:[['#3f5a50','#6e4236','#a39a80'],['#474f54','#75503c','#a39a80'],['#5c4038','#5e4a42','#a39a80']], depot:[['#5b4a42','#7a6a58','#b0a78c'],['#46555a','#6e4a3d','#b0a78c'],['#4c6152','#75705f','#b0a78c']], works:[['#74503e','#4b4f4e','#8a8d84'],['#5a6468','#4b4f4e','#8a8d84']], deco:[['#8d8265','#7d7460','#b99a4a'],['#6f7a72','#75705f','#c2a35a']], modern:[['#a5a89e','#7d807a','#5f8088'],['#8f979a','#74787a','#4f7f8c']], grand:[['#7d979d','#6f6553','#b99a4a'],['#7d9a8c','#75604d','#c2a35a']] };
const PLANK={old:'#5c4b3b',iron:'#66635a',depot:'#6d6a60',works:'#55575a',deco:'#77736a',modern:'#868983',grand:'#6f6c63'};
const EL_REACH=42, EL_DEEP=4.7, EL_IN=4.9; // half a platform's length, its depth, and how far from the track it begins

const isTrain=l=>l.k==='metro'&&l.tm!=='bus'&&l.tm!=='tram'&&!l.un;
/* every stop in the city, for one look-up: Map of station id to what stands there. was: the look-up before; a stop with nothing changed near it is taken over from that */
function stopsIn(look,stations,lines,was){ const out=new Map(); let same=null; if(was&&was.stops){ const A=new Set(was.facts), B=new Set(look.facts), d=[...look.facts.filter(i=>!A.has(i)),...was.facts.filter(i=>!B.has(i))]; if(d.length<200){ const b=d.map(i=>box(i)); same=(x,y)=>!b.some(q=>boxHit(q,[x,y,x,y],290)); } }
  for(const st of stations){ if(st.un) continue; const [x,y]=st.p[0]; if(same&&same(x,y)){ const o=was.stops.get(st.id); if(o) out.set(st.id,o); continue; } const near=lines.filter(l=>serves(l,st)&&boxHit(box(l),[x,y,x,y],REACH)).map(l=>({l,...along(path(l),x,y)})).filter(q=>q.d<=REACH); if(!near.length) continue;
    const el=near.filter(q=>q.l.st!=='tunnel'), sub=near.filter(q=>q.l.st==='tunnel'), A={st,x,y,room:[],blds:[],decks:[]}; if(el.length) raisedStop(A,look,el,lines); if(A.hub) A.colors=[...near].sort((a,b)=>a.l.id<b.l.id?-1:1).map(q=>q.l.c||'#b99a4a'); if(sub.length) sunkStop(A,look,el.length>0); if(A.room.length||A.decks.length||A.blds.length) out.set(st.id,A); }
  return out; }

/* what is built around here: the commonest kind of building, with the ward it stands in */
function townAround(look,x,y){ const n={}; let ward=null, air=false; for(const [r,k] of [[0,1],[45,8],[95,8]]) for(let i=0;i<k;i++){ const u=x+Math.cos(i*Math.PI/4)*r, v=y+Math.sin(i*Math.PI/4)*r, d=look.districtAt(u,v), f=d&&d.fab; if(!r) ward=look.wardAt(u,v)||d; if(d&&d.ch==='airport') air=true; if(f&&f!=='same'&&!(FABRICS[f]||{}).none) n[f]=(n[f]||0)+(r?r<50?1.2:.8:3); }
  if(look.blds.some(b=>['concourse','runway','jet'].includes(b.bf)&&boxHit(box(b),[x,y,x,y],260))) air=true; const L=Object.entries(n).sort((a,b)=>b[1]-a[1]); const grand=look.blds.some(b=>['dome','temple','museum','obelisk','capitol'].includes(b.bf)&&boxHit(box(b),[x,y,x,y],170)); return {fab:L.length?L[0][0]:null,ward,air,grand,park:look.inPark(x,y)}; }

const elStyle=(st,T,lines)=>EL_STYLES[st.sy]?st.sy:lines>=4?'grand':T.air?'modern':T.fab==='shops'&&T.ward&&T.ward.sb?'depot':EL_FOR[T.fab]||'modern';
const subStyle=(st,T)=>SUB_STYLES[st.sy]?st.sy:T.park||T.ward&&/civic/.test(T.ward.ch||'')||T.grand||/\b(city hall|capitol|museum|library|courthouse)\b/i.test(st.n||'')||!T.fab?'dome':SUB_FOR[T.fab]||'kiosk';

/* ground that is free for a station building: no street, track, water, or building of yours */
const freeGround=(look,P,room,m=1)=>{ const b=boxOf(P), c=centroid(P), pts=[...P,c,...P.map((q,i)=>[(q[0]+P[(i+1)%P.length][0])/2,(q[1]+P[(i+1)%P.length][1])/2])]; for(const q of pts){ if(look.wet(q[0],q[1])) return false; if(!look.near(q[0],q[1],m,(g,e)=>g[4].k==='metro'?e>=1:g[4].rp||g[4].st&&g[4].st!=='bridge'?true:e>=m)) return false; }
  return !look.blds.some(o=>!o.void&&!(FORMS[o.bf]||{}).flat&&boxHit(box(o),b,1)&&polysMeet(P,path(o)))&&!room.some(o=>boxHit(boxOf(o),b,1)&&polysMeet(P,o)); };

function raisedStop(A,look,near,lines){ const {x,y,st}=A, T=townAround(look,x,y), seen=new Set(near.map(q=>q.l.id)); A.T=T; A.kind=elStyle(st,T,seen.size); const V=EL_PAINT[A.kind]; A.paint=V[hashStr((T.ward||st).id+'el')%V.length]; A.sd=hashStr(st.id); A.lines=seen.size;
  /* tracks that run side by side share their platforms */
  const at=near.map(q=>({...q,...(({ux,uy})=>({ux,uy}))(pointAt(path(q.l),clamp(q.t,.5,pathLen(path(q.l))-.5)))})), sets=[]; at.sort((a,b)=>pathLen(path(b.l))-pathLen(path(a.l))||(a.l.id<b.l.id?-1:1));
  for(const q of at){ const S=sets.find(S=>{ const o=S[0], off=(q.x-o.x)*-o.uy+(q.y-o.y)*o.ux; return Math.abs(q.ux*o.uy-q.uy*o.ux)<.42&&Math.abs(off)<16; }); S?S.push(q):sets.push([q]); }
  sets.sort((a,b)=>b.length-a.length); if(at.length===1){ A.x=at[0].x; A.y=at[0].y; } /* x, y: where the marker belongs */ const half=A.kind==='depot'?32:A.kind==='grand'?52:EL_REACH, sag=(p,t,len)=>{ let w=0, a=null; for(let i=-5;i<=5;i++){ const q=pointAt(p,t+len*i/5); if(a) w+=Math.abs(Math.asin(clamp(a.ux*q.uy-a.uy*q.ux,-1,1))); a=q; } return w*57.3; };
  sets.slice(0,2).forEach((S,n)=>{ const o=S[0], p=path(o.l), L=pathLen(p); let len=n?half*.7:half;
    /* on a curve, the platforms settle on the straightest track close by; if it all bends, they are shorter */
    if(L>len*2.2){ const t0=clamp(o.t,len,L-len); let best=sag(p,t0,len); if(best>9){ let to=t0; for(let d=5;d<=85;d+=5) for(const e of [1,-1]){ const t=t0+d*e; if(t<len||t>L-len) continue; const c=pointAt(p,t), w=sag(p,t,len)+d*.3+(look.wet(c.x,c.y)?45:0); if(w<best-1){ best=w; to=t; } } o.t=to; const c=pointAt(p,to); if(!n){ A.x=c.x; A.y=c.y; } o.x=c.x; o.y=c.y; o.ux=c.ux; o.uy=c.uy; if(sag(p,to,len)>24) len*=.72; } }
    let a=o.t-len, b=o.t+len; if(L<len*2.2){ a=0; b=L; } else if(a<0){ b-=a; a=0; } else if(b>L){ a-=b-L; b=L; } const chunk=portion(p,a,b), l=pathLen(chunk), N=Math.max(4,Math.round(l/(sag(chunk,l/2,l/2-1)>8?3.5:6))), P=[]; if(l<20) return;
    for(let i=0;i<=N;i++){ const q=pointAt(chunk,clamp(l*i/N,.01,l-.01)); P.push([q.x,q.y,-q.uy,q.ux]); } for(let i=1;i<N;i++){ const c=[P[i-1][2]+P[i][2]+P[i+1][2],P[i-1][3]+P[i][3]+P[i+1][3]], k=Math.hypot(...c)||1; P[i][2]=c[0]/k; P[i][3]=c[1]/k; } if(N>l/5) for(let r=0;r<3;r++){ const M_=P.map(q=>[...q]); for(let i=1;i<N;i++){ const c=[M_[i-1][2]+M_[i][2]*2+M_[i+1][2],M_[i-1][3]+M_[i][3]*2+M_[i+1][3]], k=Math.hypot(...c)||1; P[i][2]=c[0]/k; P[i][3]=c[1]/k; } }
    let lo=0, hi=0; for(const q of S){ const z=q===o?o:along(path(q.l),o.x,o.y), off=(z.x-o.x)*-o.uy+(z.y-o.y)*o.ux; if(q!==o&&Math.abs(off)>17) continue; lo=Math.min(lo,off); hi=Math.max(hi,off); }
    /* where another raised track crosses, the roof is left open */
    const others=lines.filter(z=>z.st!=='tunnel'&&!S.some(q=>q.l===z)&&boxHit(box(z),[x,y,x,y],140)), open=e=>P.map(q=>{ const off=e>0?hi+EL_IN+EL_DEEP/2:lo-EL_IN-EL_DEEP/2, c=[q[0]+q[2]*off,q[1]+q[3]*off]; return others.some(z=>along(path(z),c[0],c[1]).d<8)||[...S].some(z=>z.l!==o.l&&along(path(z.l),c[0],c[1]).d<5.5); });
    const D={P,l,lo,hi,on:n===0,open:[open(-1),open(1)],raised:o.l.st==='raised'}; A.decks.push(D); const f=EL_IN+EL_DEEP+1; A.room.push([...P.map(q=>[q[0]+q[2]*(hi+f),q[1]+q[3]*(hi+f)]),...P.map(q=>[q[0]+q[2]*(lo-f),q[1]+q[3]*(lo-f)]).reverse()]); });
  /* a landmark of yours that the tracks run through is the station's own building, and stands over them */
  A.over=look.blds.find(b=>!b.void&&FORMS[b.bf]&&!FORMS[b.bf].flat&&!FORMS[b.bf].boat&&(b.h||20)>=16&&inItem(x,y,b)); if(A.over){ A.hub=!!FORMS[A.over.bf].hub; A.over=A.over.id; return; }
  const D=A.decks[0]; if(!D) return; const mid=D.P[Math.floor(D.P.length/2)], ang=Math.atan2(-mid[2],mid[3]);
  /* the building beside the platforms, on whichever side has the room */
  const H={deco:[24,12,15,elHall],grand:[34,15,19,elHall],depot:[15,9,7.5,elDepot],modern:[13,8,9,elGlass]}[A.kind]; if(H) for(const f of [1,.8]) for(const k of [0,.4,-.4]){ if(A.head) break; for(const e of A.sd%2?[1,-1]:[-1,1]){ const q=D.P[clamp(Math.round(D.P.length*(.5+k*.8)),1,D.P.length-2)], w=H[0]*f, d=H[1]*f, off=e>0?D.hi+EL_IN+EL_DEEP+d/2:D.lo-EL_IN-EL_DEEP-d/2, c=[q[0]+q[2]*off,q[1]+q[3]*off], an=Math.atan2(-q[2],q[3])+(e>0?Math.PI:0), box_=boxAt(c,w,d,an); if(!freeGround(look,box_,[])) continue; A.room.push(boxAt(c,w+1.5,d+1.5,an)); A.head=stopPiece(A,'head',box_,H[2],H[3],A.paint[1],A.kind==='grand'||A.kind==='deco'?'#85724a':A.paint[0]); A.blds.push(A.head); break; } } }

const stopPiece=(A,n,p,h,make,c,c2)=>({id:A.st.id+n,k:'building',bf:'',p,h,make,c,c2});

/* the ways down to an underground stop */
function sunkStop(A,look,small){ const {x,y,st}=A, T=A.T||townAround(look,x,y), kind=small&&!SUB_STYLES[st.sy]?'kiosk':subStyle(st,T); A.sub=kind;
  const segs=look.around(x,y,95).filter(g=>isRoad(g[4].k)&&!g[4].st&&!g[4].rp&&g[4].k!=='highway'), C={kiosk:[[7.5,3.2,4,subKiosk],3],hall:[[17,12,12,subHall],1],dome:[[13,13,10,subDome],1],plain:[[12,8,5.5,subPlain],1]}, paint={kiosk:['#3f5f50','#6f9a8c'],hall:['#7d7460','#85724a'],dome:['#85806f','#5f8a76'],plain:['#6b6a62','#4d5355']};
  const stand=(key,most)=>{ const [[w,d,h,make]]=C[key], L=[]; for(const g of segs){ const l=Math.hypot(g[2]-g[0],g[3]-g[1]); if(l<1) continue; const ux=(g[2]-g[0])/l, uy=(g[3]-g[1])/l, gap=key==='kiosk'?1.3:2.4; for(let t=0;t<=l;t+=5) for(const e of [1,-1]){ const off=(g[4].hw+gap+d/2)*e, c=[g[0]+ux*t-uy*off,g[1]+uy*t+ux*off], m=Math.hypot(c[0]-x,c[1]-y); if(m<85) L.push([m,c,Math.atan2(uy,ux)+(e<0?Math.PI:0)]); } }
    if(key==='dome'&&(look.inPark(x,y)||!L.length)) L.unshift([0,[x,y],0],[0,[x+16,y],0]); L.sort((a,b)=>a[0]-b[0]); let n=0; for(const [,c,a] of L){ if(n>=most) break; if(A.blds.some(o=>dist(centroid(o.p),c)<(key==='kiosk'?20:14))) continue; const p=boxAt(c,w,d,a); if(!freeGround(look,p,A.room,.8)) continue; A.room.push(boxAt(c,w+1.4,d+1.4,a)); A.blds.push(stopPiece(A,key+n,p,h,make,...paint[key])); n++; } return n; };
  const main=kind==='kiosk'?0:stand(kind,1); stand('kiosk',main?2:small?2:3); }

/* ---- the buildings, as solids (see shapes.js). q holds the tools, w and d their size ---- */
const subKiosk=({S,R,O,w,d})=>{ S(R(0,0,w,d),0,.26); S(R(w*.04,0,w*.86,d*.62),.26,.27,'#0a0d0e',undefined,{dull:1,plain:1}); for(let i=0;i<4;i++) S(R(-w*.3+i*w*.19,0,w*.05,d*.62),.27,.28,'#5d6361',undefined,{dull:1,plain:1}); S(R(w*.12,0,w*.76,d*1.04),.62,.78,1,R(w*.12,0,w*.7,d*.2),{sheen:1}); for(const j of [-1,1]) S(O(-w*.47,j*d*.42,.95,.95,8),.3,.72,2,undefined,{dull:1,plain:1}); };
const subHall=({S,R,group,w,d})=>{ S(R(0,0,w,d),0,.46); S(R(0,0,w*1.02,d*1.02),.46,.5,1); S(R(0,d*.04,w*.76,d*.8),.5,.62); for(const i of [-1,1]) S(R(i*w*.4,-d*.02,w*.05,d*1.06),0,.58,1); group(); S(R(0,-d*.18,w*.34,d*.6),0,.86,0,undefined,{face:1}); S(R(0,-d*.18,w*.37,d*.64),.86,.9,1); S(R(0,-d*.18,w*.18,d*.3),.9,1,1); S(R(0,-d/2-.8,w*.62,1.7),.2,.27,2); };
const subDome=({S,R,O,dome,group,w,d})=>{ S(O(0,0,w,d,16),0,.07,1); S(O(0,0,w*.7,d*.7,16),.07,.5); for(let i=0;i<10;i++){ const a=(i+.5)*Math.PI/5; S(O(Math.cos(a)*w*.42,Math.sin(a)*d*.42,.9,.9,6),.07,.5,'#a39c86',undefined,{dull:1}); } group(); S(O(0,0,w*.94,d*.94,16),.5,.58); dome(0,0,w*.76,.58,.92,1,d*.76); S(O(0,0,1.3,1.3,8),.92,1.04,2); };
const subPlain=({S,R,group,w,d})=>{ S(R(0,0,w,d),0,.7); S(R(0,0,w*1.05,d*1.08),.7,.8,1); for(const i of [-1,0,1]) S(R(i*w*.28,d*.1,w*.16,d*.4),.8,[.8,.8,1,1],'#5c6468'); S(R(0,-d/2-.2,w*.42,.5),.08,.5,2); };
const elHall=({S,R,O,group,columns,w,d})=>{ for(const i of [-1,1]){ S(R(i*w*.32,0,w*.36,d),0,.5); S(R(i*w*.32,0,w*.37,d*1.03),.5,.53,1); S(R(i*w*.32,0,w*.26,d*.66),.53,.62); } group(); S(R(0,0,w*.36,d*1.06),0,.72,0,undefined,{face:1}); for(const i of [-1,1]) S(R(i*w*.17,-d*.5,w*.03,1.4),0,.84,1); S(R(0,0,w*.38,d*1.1),.72,.76,1); S(R(0,0,w*.24,d*.72),.76,.88); S(R(0,0,w*.12,d*.4),.88,1,1); S(R(0,-d/2-1.2,w*.5,2.2),.2,.26,2); };
const elHut=({S,R,hip,w,d})=>{ S(R(0,0,w,d),0,.5); hip(0,0,w*1.12,d*1.18,.5,.95,1,.45); S(R(w*.2,0,.9,.9),.7,1.08); };
const elBrick=({S,R,group,w,d})=>{ S(R(0,0,w,d),0,.62); S(R(0,0,w*1.05,d*1.06),.62,.7,'#a39a80',undefined,{dull:1}); S(R(0,0,w*.96,d*.94),.7,.72,1); group(); S(R(0,0,w*.36,d*1.08),0,.84); S(R(0,0,w*.38,d*1.12),.84,.9,'#a39a80',undefined,{dull:1}); S(R(0,0,w*.3,d*.8),.9,1,1,R(0,0,w*.12,.4)); };
const elDepot=({S,R,hip,group,w,d})=>{ S(R(0,0,w,d),0,.42); hip(0,0,w*1.12,d*1.2,.42,.9,1,.5); group(); S(R(w*.28,d*.1,1.3,1.3),.5,1.05); S(R(0,-d*.52,w*.24,.5),.05,.32,2); };
const elGlass=({S,R,group,w,d})=>{ S(R(0,0,w,d),0,.12); S(R(0,0,w*.94,d*.9),.12,.78,'#5f8088',undefined,{sheen:1}); S(R(0,0,w*1.12,d*1.16),.78,.86,1); S(R(w*.36,0,w*.2,d*.7),0,1); };

/* ---- platforms ----
   roof: the canopy's cross-section, [metres out from the track side, metres up]; from, to: how much of the platform it covers */
const ROOFS={ old:{roof:[[-.3,3.6],[2.35,5.6],[5,3.6]],from:.2,to:.8,rib:1}, iron:{roof:[[-.4,3.8],[1.1,5],[3.6,5],[5.1,3.8]],from:.12,to:.88,rib:1}, depot:{roof:[[-.2,3.4],[2.35,5],[4.9,3.4]],from:.28,to:.72,rib:1}, works:{roof:[[-.6,5.8],[5,3.6]],from:.04,to:.96,rib:3}, deco:{roof:[[-.5,4.2],[1.2,4.9],[3.5,4.9],[5.2,4.2]],from:.1,to:.9,rib:.5}, modern:{roof:[[-.6,5.6],[2.7,4.2],[5.2,5.4]],from:.12,to:.88,rib:1} };
const stopAt=(D,u,off)=>{ const n=D.P.length-1, f=clamp(u,0,1)*n, i=Math.min(n-1,Math.floor(f)), t=f-i, a=D.P[i], b=D.P[i+1]; return [lerp(a[0],b[0],t)+lerp(a[2],b[2],t)*off,lerp(a[1],b[1],t)+lerp(a[3],b[3],t)*off]; };

/* o: {X, Y, s, up}. low: what lies under the rails (platforms and stairs); without it, what stands above them */
function drawStop(g,A,o,low){ const {s}=o, k=.5*(o.up??1)*s, a=clamp((s-.38)/.16,0,1); if(!A.decks.length||a<=0) return; g.save(); g.globalAlpha=a; g.lineJoin='round'; g.lineCap='butt';
  const at=(c,z=0)=>[o.X(c[0]),o.Y(c[1])-z*k], shape=(l,z=0)=>{ g.beginPath(); l.forEach((c,i)=>{ const q=at(c,Array.isArray(z)?z[i]:z); i?g.lineTo(...q):g.moveTo(...q); }); g.closePath(); }, line=(l,z=0)=>{ g.beginPath(); l.forEach((c,i)=>{ const q=at(c,z); i?g.lineTo(...q):g.moveTo(...q); }); g.stroke(); };
  const strip=(D,off,u0=0,u1=1)=>{ const n=D.P.length-1, l=[stopAt(D,u0,off)]; for(let i=1;i<n;i++) if(i/n>u0+.001&&i/n<u1-.001) l.push(stopAt(D,i/n,off)); l.push(stopAt(D,u1,off)); return l; }, band=(D,a,b,u0,u1)=>[...strip(D,a,u0,u1),...strip(D,b,u0,u1).reverse()];
  const tone=(c,b)=>{ const q=rgbOf(c); return `rgb(${q.map((v,i)=>Math.round(clamp([10,12,13][i]+(v-10)*b,0,255))).join()})`; };
  for(const D of [...A.decks].reverse()){ const L=D.lo-EL_IN-EL_DEEP, H=D.hi+EL_IN+EL_DEEP, plank=PLANK[A.kind];
    if(low){ if(D.raised){ g.save(); g.translate(5*s,9*s); g.globalAlpha=a*.42; g.fillStyle='#000'; shape(band(D,L-.6,H+.6)); g.fill(); g.restore(); g.globalAlpha=a;
        // stairs down to the street, at the ends
        for(const e of [-1,1]) for(const u of [[.03,.16],[.84,.97]]){ const x0=e>0?H:L, x1=x0+2.7*e; g.fillStyle='#3a3f3f'; shape(band(D,x0,x1,...u)); g.fill(); g.strokeStyle='#14191a'; g.lineWidth=Math.max(.6,.25*s); g.stroke(); if(s>1.2){ g.strokeStyle='#8a8d84'; g.lineWidth=Math.max(.5,.16*s); const n=9; for(let i=1;i<n;i++){ const v=lerp(u[0],u[1],i/n); g.globalAlpha=a*(.25+.6*(u[0]<.5?i:n-i)/n); line([stopAt(D,v,x0),stopAt(D,v,x1)]); } g.globalAlpha=a; } } }
      g.fillStyle='#22282a'; shape(band(D,L,H)); g.fill(); g.strokeStyle='#0f1415'; g.lineWidth=Math.max(1,.9*s); g.stroke();
      for(const e of [-1,1]){ const i=e>0?D.hi+EL_IN:D.lo-EL_IN, x=e>0?H:L; g.fillStyle=plank; shape(band(D,i,x)); g.fill();
        if(s>1.5&&(A.kind==='old'||A.kind==='depot')){ g.strokeStyle='rgba(12,10,8,.32)'; g.lineWidth=Math.max(.4,.12*s); const n=Math.round(D.l/2); for(let q=1;q<n;q++) line([stopAt(D,q/n,i),stopAt(D,q/n,x)]); }
        g.strokeStyle='#c9a23f'; g.lineWidth=Math.max(.7,.32*s); if(s>.8) line(strip(D,i+e*.35)); g.strokeStyle='#14191a'; g.lineWidth=Math.max(.7,.3*s); line(strip(D,x)); } continue; }
    if(A.hub) continue; // the building over it has its own roof
    // lamps along the open ends
    if(s>1) for(const e of [-1,1]) for(const u of [.02,.09,.91,.98]){ const c=at(stopAt(D,u,e>0?H-.8:L+.8),1.6), r=Math.max(1,.55*s); g.fillStyle='#e9d9a0'; g.globalAlpha=a*.16; g.beginPath(); g.arc(c[0],c[1],r*3.4,0,7); g.fill(); g.globalAlpha=a; g.beginPath(); g.arc(c[0],c[1],r*.8,0,7); g.fill(); }
    if(A.kind==='grand'&&D.on){ trainShed(g,A,D,L,H,{...o,at,shape,line,strip,band,tone,a,k}); continue; }
    const kind=A.kind==='grand'?'deco':A.kind, F=ROOFS[kind], n=D.P.length-1, sides=[-1,1].sort((p,q)=>stopAt(D,.5,p>0?H:L)[1]-stopAt(D,.5,q>0?H:L)[1]); // the far side first
    for(const e of sides){ const base=e>0?D.hi+EL_IN:D.lo-EL_IN, no=D.open[e>0?1:0], runs=[]; let r=null; for(let i=0;i<=n*2;i++){ const u=clamp(i/(n*2),F.from,F.to), shut=no[Math.round(i/2)]||i/(n*2)<F.from-.5/n||i/(n*2)>F.to+.5/n; if(shut){ r=null; continue; } if(!r) runs.push(r=[u,u]); r[1]=u; }
      for(const [u0,u1] of runs){ if((u1-u0)*D.l<7) continue; const Q=F.roof.map(([x,z])=>[base+e*x,z]);
        // its shadow, and the edge that faces the viewer
        g.globalAlpha=a*.35; g.fillStyle='#000'; shape(band(D,Q[0][0]+.8,Q[Q.length-1][0]+.8,u0,u1)); g.fill(); g.globalAlpha=a;
        const mid=stopAt(D,(u0+u1)/2,Q[0][0]), out=stopAt(D,(u0+u1)/2,Q[Q.length-1][0]), near=out[1]>mid[1]?Q[Q.length-1]:Q[0], l=strip(D,near[0],u0,u1); g.fillStyle=tone(A.paint[1],.55); shape([...l,...[...l].reverse()],[...l.map(()=>near[1]),...l.map(()=>near[1]-1.3)]); g.fill();
        for(let i=1;i<Q.length;i++){ const [xa,za]=Q[i-1], [xb,zb]=Q[i], c=stopAt(D,.5,xa), d=stopAt(D,.5,xb), w=dist(c,d)||1, nz=w, hx=-(d[0]-c[0])/w*(zb-za), hy=-(d[1]-c[1])/w*(zb-za), len=Math.hypot(hx,hy,nz), light=(hx*-.62+hy*-.2+nz*.75)/len; const A_=strip(D,xa,u0,u1), B_=strip(D,xb,u0,u1); g.fillStyle=tone(A.paint[0],.34+.78*Math.max(0,light)); shape([...A_,...[...B_].reverse()],[...A_.map(()=>za),...B_.map(()=>zb)]); g.fill(); g.strokeStyle='rgba(8,10,11,.5)'; g.lineWidth=.7; g.stroke(); }
        // seams across the roof
        if(s>1.1){ const m=Math.max(2,Math.round((u1-u0)*D.l/6*F.rib)); g.strokeStyle='rgba(8,10,11,.34)'; g.lineWidth=Math.max(.5,.16*s); for(let i=1;i<m;i++){ const u=lerp(u0,u1,i/m); g.beginPath(); Q.forEach(([x,z],j)=>{ const c=at(stopAt(D,u,x),z); j?g.lineTo(...c):g.moveTo(...c); }); g.stroke(); } }
        if(kind==='deco'){ g.strokeStyle=INK.lit; g.lineWidth=Math.max(.8,.35*s); g.globalAlpha=a*.8; line(strip(D,near[0],u0,u1),near[1]-.5); g.strokeStyle=A.paint[2]; g.lineWidth=Math.max(.7,.4*s); g.globalAlpha=a*.8; line(strip(D,base+e*2.35,u0,u1),4.95); g.globalAlpha=a; }
        if(kind==='modern'){ g.fillStyle=A.paint[2]; g.globalAlpha=a*.75; const m=Math.round((u1-u0)*D.l/12); for(let i=0;i<m;i++){ const p=(i+.25)/m, q=(i+.75)/m, z=(Q[0][1]+Q[1][1])/2, w=[lerp(Q[0][0],Q[1][0],.25),lerp(Q[0][0],Q[1][0],.75)]; shape(band(D,w[0],w[1],lerp(u0,u1,p),lerp(u0,u1,q)),z); g.fill(); } g.globalAlpha=a; }
        if(kind==='iron'){ g.fillStyle='#c9b98a'; g.globalAlpha=a*.42; const m=Math.round((u1-u0)*D.l/6); for(let i=0;i<m;i++){ shape(band(D,base+e*1.7,base+e*3,lerp(u0,u1,(i+.2)/m),lerp(u0,u1,(i+.8)/m)),5); g.fill(); } g.globalAlpha=a; }
        if(kind==='old'||kind==='depot'){ g.strokeStyle=A.paint[2]; g.globalAlpha=a*.7; g.lineWidth=Math.max(.6,.22*s); line(strip(D,Q[1][0],u0,u1),Q[1][1]); g.globalAlpha=a; }
      } }
    // the ticket house of an old El stop straddles one platform, with a taller hipped roof
    if((kind==='old'||kind==='iron')&&D.on){ if(!A.house){ const e=A.sd%3?1:-1, off=e>0?D.hi+EL_IN+2.5:D.lo-EL_IN-2.5, u=[.5,.34,.66][A.sd%3], c=stopAt(D,u,off), d=stopAt(D,u+.02,off); A.house=[stopPiece(A,'house',boxAt(c,11,5.8,Math.atan2(d[1]-c[1],d[0]-c[0])),8,kind==='iron'?elBrick:elHut,A.paint[1],A.paint[0])]; if(A.lines>1){ const c2=stopAt(D,1-u,-off+D.hi+D.lo), d2=stopAt(D,1-u+.02,-off+D.hi+D.lo); A.house.push(stopPiece(A,'house2',boxAt(c2,8,5.8,Math.atan2(d2[1]-c2[1],d2[0]-c2[0])),7.4,A.house[0].make,A.paint[1],A.paint[0])); } } for(const h of A.house) drawForm(g,h,o); } }
  g.restore(); }

/* the glass vault of a great junction */
function trainShed(g,A,D,L,H,o){ const {at,shape,strip,tone,a,s}=o, w=H-L, top=Math.min(15,w*.42), n=8, q=i=>{ const t=Math.PI*(1-i/n); return [L+w/2+Math.cos(t)*w/2,Math.max(.4,Math.sin(t)*top)+1.6]; }, u0=.05, u1=.95, ends=stopAt(D,u0,0)[1]<stopAt(D,u1,0)[1]?[u0,u1]:[u1,u0], arch=u=>{ g.beginPath(); for(let i=0;i<=n;i++){ const [x,z]=q(i), c=at(stopAt(D,u,x),z); i?g.lineTo(...c):g.moveTo(...c); } };
  const cells=[...Array(n).keys()].sort((i,j)=>stopAt(D,.5,q(i)[0])[1]-stopAt(D,.5,q(j)[0])[1]); for(const i of cells){ const [xa,za]=q(i), [xb,zb]=q(i+1), c=stopAt(D,.5,xa), d=stopAt(D,.5,xb), r=dist(c,d)||1, hx=-(d[0]-c[0])/r*(zb-za), hy=-(d[1]-c[1])/r*(zb-za), light=(hx*-.62+hy*-.2+r*.75)/Math.hypot(hx,hy,r), A_=strip(D,xa,u0,u1), B_=strip(D,xb,u0,u1); g.globalAlpha=a*(i===0||i===n-1?.92:.6); g.fillStyle=tone(i===0||i===n-1?A.paint[1]:A.paint[0],.36+.8*Math.max(0,light)); shape([...A_,...[...B_].reverse()],[...A_.map(()=>za),...B_.map(()=>zb)]); g.fill(); g.globalAlpha=a*.55; g.strokeStyle='#15191a'; g.lineWidth=Math.max(.5,.2*s); g.stroke(); }
  const m=Math.round((u1-u0)*D.l/6.5); for(let i=0;i<=m;i++){ const e=i===0||i===m; arch(lerp(u0,u1,i/m)); g.globalAlpha=a*(e?1:.75); g.strokeStyle=e?A.paint[2]:'#262d2f'; g.lineWidth=Math.max(.7,(e?.9:.4)*s); g.stroke(); }
  g.globalAlpha=a*.9; g.strokeStyle=A.paint[2]; g.lineWidth=Math.max(1,.9*s); o.line(strip(D,L+w/2,u0,u1),top+1.8); g.globalAlpha=a*.2; g.fillStyle='#e9d9a0'; arch(ends[1]); g.closePath(); g.fill(); g.globalAlpha=a; }
