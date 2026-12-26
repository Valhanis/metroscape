/* The ordinary streets: rowhouses, tenements, walk-ups, apartment blocks, and the shops and older buildings among them.
   Every one is worked out from its own number, so a street always looks the same, and drawn with a few cheap shapes,
   because thousands can be in view at once. Small details wait until they are big enough to see. */
'use strict';

/* walls: brick, brownstone and painted fronts; trims: stone and paint for ledges, sills and doors.
   looks: what a front can be, [look, share]. Rowhouses built at one go share a look. */
const STREET_LOOKS={
  row:      {walls:['#5a372c','#6a4030','#4b332b','#6b4a37','#59483a','#4a4f50','#6e5a42','#51302c'], trims:['#a39880','#8a7a62','#b5aa92','#5f6f68','#6d4a3c'], looks:[['brownstone',30],['bay',24],['mansard',18],['gable',14],['plain',14]]},
  tenement: {walls:['#5d3529','#6b4431','#74553a','#4e322a','#6a5f4a','#59402f','#4c4844'], trims:['#a39880','#8f7f64','#55685e','#6d4a3c','#b5aa92'], looks:[['cornice',50],['bands',28],['arched',22]]},
  walkup:   {walls:['#62432f','#725139','#565046','#6c3f30','#7a674c','#4b4643'], trims:['#b0a58c','#97896f','#586c66','#c0b69e'], looks:[['stepped',34],['bays',30],['bands',20],['mansard',16]]},
  flats:    {walls:['#6a563f','#6b4032','#5a554b','#7a6b52','#54423a','#5f5a52'], trims:['#b9ae96','#a09478','#c4baa2','#7f8a80'], looks:[['court',40],['crown',30],['piers',30]]},
  shops:    {walls:['#5f4030','#6b5540','#54362c','#50524e','#73604a'], trims:['#a39880','#5f6f68','#8a7a62','#6d4a3c'], looks:[['cornice',40],['stepped',34],['plain',26]]},
  chinatown:{walls:['#6b342a','#5e4334','#565040','#45564c','#74503a'], trims:['#a8823c','#4c7466','#8c3f34','#a39880'], looks:[['cornice',50],['bands',50]]},
  redlight: {walls:['#5a3230','#4f3a34','#443a40','#63423a','#3e3a3a'], trims:['#8a6a5a','#97896f','#6d4450','#5a5f62'], looks:[['cornice',34],['bands',26],['stepped',20],['plain',20]]},
  mixed:    {walls:['#59402f','#5d564a','#4f5452','#6a4233','#6e5f49'], trims:['#a39880','#8a7a62','#5f6f68'], looks:[['cornice',28],['stepped',24],['bands',24],['plain',24]]},
  old:      {walls:['#5b4c3b','#573d30','#4f4a42','#665540','#48403a'], trims:['#8a7a62','#97896f','#5f5548'], looks:[['gable',62],['plain',38]]},
};
const _streets=new WeakMap();
/* what this one looks like, settled once */
function lookOf(q){ let r=_streets.get(q); if(r) return r; const L=STREET_LOOKS[q.f], sd=q.sd%9973, h=n=>hash2(sd,n,91), run=q.f==='row'?q.w*7+3:sd, k=n=>hash2(run,n,92), H=Math.min(q.h,260); let t=k(1)*100, look='plain'; for(const [n,share] of L.looks){ t-=share; if(t<0){ look=n; break; } }
  if(look==='gable'&&H>24) look='plain'; if(look==='mansard'&&H<7.5) look='plain'; const W=dist(q.c[0],q.c[1]); if(look==='court'&&W<25) look='crown';
  let wall=L.walls[Math.floor((q.f==='row'&&h(2)<.72?k(2):h(3))*L.walls.length)%L.walls.length], trim=L.trims[Math.floor(k(4)*L.trims.length)%L.trims.length]; if(q.dk){ wall='#1d1c1b'; trim='#2b2b29'; }
  _streets.set(q,r={look,wall,trim,h,k,paint:q.dk?'#232322':['#6b3a30','#3f5a4c','#7a6334','#3e4e60','#5a4a42','#2f3436','#7a4a52'][Math.floor(h(5)*7)]}); return r; }

/* One building. o as for drawHouse */
function drawStreetHouse(g,q,o){ const {X,Y,s,lift}=o, D=DRESSED(q), c=q.c, W=dist(c[0],c[1]), dp=dist(c[1],c[2]), cw=area(c)>0, L=lookOf(q), {h,k,trim}=L, look=L.look, up=lift*s, H=Math.min(q.h,260), dead=q.dk, front=c[1][0]<c[0][0]===cw, fine=s>1.9, close=s>2.8;
  const neon=D.neon&&!dead?RED_NEON[Math.floor(h(50)*RED_NEON.length)]:null, litUp=neon&&h(51)<.6?neon:INK.lit; // on a red light street the shops and many of the rooms are lit in color
  const tones=(w)=>{ const K='~'+w; let r=o.shades.get(K); if(!r) o.shades.set(K,r=[mixed(w,'#0c0e10',.46),mixed(w,'#0c0e10',.22),mixed(w,'#c8bfa4',.2)]); return r; }, T=tones(L.wall), Q=tones(mixed(trim,'#14181a',.16));
  const at=(u,v)=>[lerp(lerp(c[0][0],c[1][0],u),lerp(c[3][0],c[2][0],u),v),lerp(lerp(c[0][1],c[1][1],u),lerp(c[3][1],c[2][1],u),v)], mu=1/W, mv=1/dp, rect=(a,b,p,r)=>[at(a,p),at(b,p),at(b,r),at(a,r)];
  const ring=(p,z,col)=>{ g.beginPath(); p.forEach((e,i)=>{ const x=X(e[0]), y=Y(e[1])-z*up; i?g.lineTo(x,y):g.moveTo(x,y); }); g.closePath(); if(col){ g.fillStyle=col; g.fill(); } };
  /* the sides of a box that face us, as [left, right, which side] */
  const sides=p=>{ const r=[]; for(let i=0;i<4;i++){ let a=p[i], b=p[(i+1)&3]; if(!cw)[a,b]=[b,a]; if(b[0]<a[0]-.01) r.push([b,a,i]); } return r; };
  const quad=(a,b,z0,z1,col)=>{ g.beginPath(); g.moveTo(X(a[0]),Y(a[1])-z0*up); g.lineTo(X(b[0]),Y(b[1])-z0*up); g.lineTo(X(b[0]),Y(b[1])-z1*up); g.lineTo(X(a[0]),Y(a[1])-z1*up); g.closePath(); g.fillStyle=col; g.fill(); };
  const box=(p,z0,z1,tone,top)=>{ for(const [a,b] of sides(p)) quad(a,b,z0,z1,tone[b[1]<a[1]?0:1]); ring(p,z1,top||tone[2]); };
  const mid=(a,b,t)=>[lerp(a[0],b[0],t),lerp(a[1],b[1],t)], strip=(a,b,t0,t1,z0,z1,col)=>quad(mid(a,b,t0),mid(a,b,t1),z0,z1,col);
  /* a wall with its windows. low: height its windows start at; arch: rounded tops on the highest row */
  const wall=(a,b,z0,z1,e,low=0)=>{ const tone=b[1]<a[1]?0:1, len=Math.hypot(X(b[0])-X(a[0]),Y(b[1])-Y(a[1])), m=dist(a,b); quad(a,b,z0,z1,T[tone]); if(len<4||(z1-z0)*up<4) return tone; if(s<=1.5) return tone;
    const cols=clamp(Math.round(m/(q.f==='row'?1.9:2.7)),1,18), floors=clamp(Math.round((z1-z0-low)/3.3),1,40), rows=Math.min(floors,Math.max(1,Math.floor((z1-z0-low)*up/3.2))), rh=(z1-z0-low)/rows, ax=X(a[0]), ay=Y(a[1]), ww=(X(b[0])-ax)/cols, sl=(Y(b[1])-ay)/cols, wide=e===0?.44:.34, lit=[], dark=[]; const blind=e!==0&&e!==2&&h(40)<.35;
    if(blind) return tone; for(let r=0;r<rows;r++) for(let n=0;n<cols;n++){ const z=z0+low+rh*(r+.28); (!dead&&hash2(n+e*31,r+z0*10|0,q.sd)<.2?lit:dark).push([ax+ww*(n+.5-wide/2),ay+sl*(n+.5-wide/2)-z*up]); }
    const hh=rh*.5*up, win=(l,col,al)=>{ if(!l.length) return; g.beginPath(); for(const [x,y] of l){ g.moveTo(x,y); g.lineTo(x+ww*wide,y+sl*wide); g.lineTo(x+ww*wide,y+sl*wide-hh); g.lineTo(x,y-hh); g.closePath(); } g.globalAlpha=al; g.fillStyle=col; g.fill(); g.globalAlpha=1; };
    if(close&&!dead&&rh*up>5){ const t=Math.max(.7,.3*s), all=[...lit,...dark]; g.beginPath(); for(const [x,y] of all){ g.moveTo(x-ww*.05,y+t*.4); g.lineTo(x+ww*(wide+.05),y+sl*wide+t*.4); if(e===0){ g.moveTo(x-ww*.05,y-hh-t*.3); g.lineTo(x+ww*(wide+.05),y+sl*wide-hh-t*.3); } } g.strokeStyle=Q[tone]; g.lineWidth=t; g.stroke(); }
    if(s>2.1&&rh*up>3.2) win(dark,'#0d1012',.6); win(lit,litUp,.85); return tone; };
  /* a fire escape: a landing at each floor and stairs between */
  const escape=(a,b,z1,t0,t1)=>{ const n=Math.min(7,Math.floor(z1/3.3)-1); if(n<1) return; const P=(t,z)=>{ const p=mid(a,b,t); return [X(p[0]),Y(p[1])-z*up+.45*s]; }, dz=z1/(n+1); g.beginPath(); for(let r=1;r<=n;r++){ const l=P(t0,dz*r), m=P(t1,dz*r); if(close){ const l2=P(t0,dz*r+1), m2=P(t1,dz*r+1); g.moveTo(...l2); g.lineTo(...m2); g.moveTo(...l); g.lineTo(...l2); g.moveTo(...m); g.lineTo(...m2); } g.moveTo(...l); g.lineTo(...m); if(r<n){ const A=P(r&1?t0+.02:t1-.02,dz*r), B=P(r&1?t1-.02:t0+.02,dz*(r+1)); g.moveTo(...A); g.lineTo(...B); } } g.strokeStyle=dead?'#0a0c0d':'#23292b'; g.lineWidth=Math.max(.7,.17*s); g.stroke(); };
  /* everything on the street front */
  const face=(a,b,z1,t)=>{ if(!fine) return; const m=dist(a,b), st=Q[t]; const shop=q.sh, base=q.f==='flats'?4:look==='brownstone'?1.4:q.f==='walkup'?3.2:0;
    if(base&&!shop) strip(a,b,0,1,0,base*.3,Q[0]); if(look==='bands'||look==='crown'||q.f==='flats') for(const z of look==='bands'?[3.4,z1*.5+1.7,z1-3.4]:[4,z1-3.6]) if(z<z1-1.4) strip(a,b,0,1,z,z+.42,st);
    if(look==='piers'||look==='stepped'&&m>9){ const n=Math.max(1,Math.round(m/6.5)), w=.5/m; for(let i=0;i<=n;i++){ const u=clamp(i/n,w,1-w); strip(a,b,u-w,u+w,0,z1,look==='piers'?st:T[2]); } }
    if(shop){ const z=3; strip(a,b,.05,.95,.35,z-.45,neon||INK.lit); if(close){ const n=Math.max(2,Math.round(m/2.4)); for(let i=1;i<n;i++) strip(a,b,.05+.9*i/n-.12/m,.05+.9*i/n+.12/m,.3,z-.4,T[0]); } strip(a,b,.02,.98,z-.4,z+.5,L.paint); if(close&&!dead&&m>5) strip(a,b,.2+h(31)*.1,.7+h(32)*.1,z-.1,z+.22,'#b9ad8c'); }
    else { const u=q.f==='row'?(k(8)<.8?.2:.8):.5, w=(q.f==='flats'?1.5:.62)/m, z=q.f==='flats'?3.4:2.7, lift0=look==='brownstone'?1.1:0; strip(a,b,u-w*1.6,u+w*1.6,lift0,lift0+z+.4,st); strip(a,b,u-w,u+w,lift0,lift0+z,dead?'#111313':q.f==='flats'?'#d9bd78':L.paint); if(close&&q.f==='row') strip(a,b,u-w,u+w,lift0+z-.6,lift0+z-.1,dead?'#111313':'#d9bd78'); if(q.f==='flats'&&front){ const n=out(.5-2.4*mu,.5+2.4*mu,1.7); ring(n,3.9,L.paint); quad(n[cw?1:0],n[cw?0:1],3.4,3.9,Q[1]); } }
    if(D.esc&&look!=='bays'&&h(33)<D.esc) { const w=Math.min(.36,3.8/m), u=m>11&&h(34)<.4?.12:.5-w/2+(h(35)-.5)*.2; if(z1>9) escape(a,b,z1,u,u+w); } };
  /* ground out in front of the street wall, in metres */
  const out=(a,b,m)=>[at(a,-m*mv),at(b,-m*mv),at(b,0),at(a,0)];
  /* bays run up the front like half-towers */
  const bays=(z0,z1,list,w,m)=>{ for(const u of list){ const p=[at(u-w*.3,-m*mv),at(u+w*.3,-m*mv),at(u+w*.5,0),at(u-w*.5,0)]; for(const [a,b,i] of sides(p)) if(i!==2) wall(a,b,z0,z1,0); if(fine) for(const [a,b,i] of sides(p)) if(i!==2) quad(a,b,z1-.5,z1+.2,Q[b[1]<a[1]?0:1]); ring(p,z1+.2,Q[2]); } };
  const roof=dead?o.top:(()=>{ const K='^'+o.top+(q.sd%4); let r=o.shades.get(K); if(!r) o.shades.set(K,r=mixed(o.top,['#1d2021','#6d6a60','#5a4a3e','#7d8583'][q.sd%4],[.3,.22,.25,.2][q.sd%4])); return r; })();
  /* a flat roof behind its parapet */
  const flat=(p,z,t=.42)=>{ ring(p,z,Q[2]); g.strokeStyle='rgba(8,10,12,.55)'; g.lineWidth=.7; g.stroke(); if(s<1.5) { ring(p,z,roof); return; } const cx=(p[0][0]+p[2][0])/2, cy=(p[0][1]+p[2][1])/2, a=1-2*t/dist(p[0],p[1]), b=1-2*t/dist(p[1],p[2]), U=[(p[1][0]-p[0][0])/2,(p[1][1]-p[0][1])/2], V=[(p[3][0]-p[0][0])/2,(p[3][1]-p[0][1])/2], n=(i,j)=>[cx+U[0]*i*a+V[0]*j*b,cy+U[1]*i*a+V[1]*j*b], In=[n(-1,-1),n(1,-1),n(1,1),n(-1,1)]; ring(In,z,roof); if(fine){ g.lineWidth=Math.max(.8,.35*s); g.strokeStyle='rgba(8,10,12,.5)'; g.stroke(); } if(close){ g.beginPath(); const l=Math.max(2,Math.round(dist(p[1],p[2])/5)); for(let i=1;i<l;i++){ const e=n(-1,i/l*2-1), f=n(1,i/l*2-1); g.moveTo(X(e[0]),Y(e[1])-z*up); g.lineTo(X(f[0]),Y(f[1])-z*up); } g.strokeStyle='rgba(8,10,12,.22)'; g.lineWidth=Math.max(.5,.14*s); g.stroke(); } };
  const awning=()=>{ if(!q.sh||s<=1.7) return; const p=out(.04,.96,1.6); g.beginPath(); p.forEach((v,i)=>{ const x=X(v[0]), y=Y(v[1])-(i<2?2.3:3.2)*up; i?g.lineTo(x,y):g.moveTo(x,y); }); g.closePath(); g.fillStyle=L.paint; g.fill(); if(close&&!dead&&h(36)<.6){ const n=Math.max(3,Math.round(W/1.2)); g.fillStyle='#b5aa8e'; g.beginPath(); for(let i=0;i<n;i+=2){ const a=.04+.92*i/n, b=a+.92/n, e=out(a,b,1.6); e.forEach((v,j)=>{ const x=X(v[0]), y=Y(v[1])-(j<2?2.3:3.2)*up; j?g.lineTo(x,y):g.moveTo(x,y); }); g.closePath(); } g.globalAlpha=.7; g.fill(); g.globalAlpha=1; } };

  const slab=look==='court', body=rect(0,1,0,1); let P=body, top=H, steep=false;
  if(!front) awning();
  const bayAt=look==='bay'?[k(8)<.8?.66:.34]:look==='bays'?(W>15?[.2,.8]:[.24,.76]):null, bayW=look==='bay'?Math.min(.6,2.9*mu):Math.min(.34,3.6*mu); if(bayAt&&!front) bays(q.sh?3.4:.3,H-.8,bayAt,bayW,1.1);

  if(slab){ /* two wings and a planted court between them, open to the street */
    const wing=.31, deep=.46, V=at(0,1)[1]-at(0,0)[1], U=at(1,0)[1]-at(0,0)[1], one=(p,e)=>{ for(const [a,b,i] of sides(p)){ if(e===1&&i===3||e===-1&&i===1){ if(fine) wall(a,b,0,H,2); else quad(a,b,0,H,T[0]); } else { const t=wall(a,b,0,H,i,i===0?3.6:0); if(i===0&&fine){ strip(a,b,0,1,0,.9,Q[0]); strip(a,b,0,1,3.6,4,Q[t]); strip(a,b,0,1,H-3.4,H-3,Q[t]); strip(a,b,0,1,H-.8,H,Q[t]); if(q.sh) strip(a,b,.08,.92,.4,2.9,INK.lit); } } } flat(p,H); };
    const wings=()=>{ const l=[[rect(0,wing,0,deep),-1],[rect(1-wing,1,0,deep),1]]; if(U<0) l.reverse(); l.forEach(z=>one(...z)); };
    const bar=()=>{ const p=rect(0,1,deep,1); for(const [a,b,i] of sides(p)){ const t=wall(a,b,0,H,i===0?0:i,0); if(i===0&&fine){ const m=dist(a,b); strip(a,b,.5-1.6/m,.5+1.6/m,0,3.8,Q[t]); strip(a,b,.5-.9/m,.5+.9/m,0,3.1,dead?'#111313':'#d9bd78'); strip(a,b,0,1,H-.8,H,Q[t]); } } flat(p,H); };
    const yard=()=>{ ring(rect(wing,1-wing,-.02,deep),0,dead?'#26282a':'#2c3a30'); ring(rect(.5-1.1*mu,.5+1.1*mu,-.06,deep),0,'#5a5850'); if(s>1.6&&!dead) for(const u of [.39,.61]) for(const v of [.1,.3]){ const p=at(u,v); g.beginPath(); g.arc(X(p[0]),Y(p[1])-1.6*up,1.5*s,0,7); g.fillStyle='#35543d'; g.fill(); } if(fine) for(const u of [wing+.6*mu,1-wing-.6*mu]) box(rect(u-.5*mu,u+.5*mu,0,1.2*mv),0,2.6,Q); };
    yard(); if(V>0){ wings(); bar(); } else { bar(); wings(); } P=rect(0,1,deep,1);
  } else { const steepTop=look==='mansard'?3:0; top=H-steepTop; const low=q.sh?3.4:q.f==='flats'?4:look==='brownstone'?1:0;
    for(const [a,b,i] of sides(body)){ const t=wall(a,b,0,top,i,i===0||i===2&&q.f==='flats'?low:0); if(i===0) face(a,b,top,t); else { if(fine&&q.f==='flats') strip(a,b,0,1,top-3.6,top-3.2,Q[t]); if(i===2&&fine&&D.esc&&h(37)<D.esc&&top>9){ const w=Math.min(.4,3.8/dist(a,b)); escape(a,b,top,.5-w/2,.5+w/2); } /* an old painted advertisement high on a side wall */
        if(i&1&&close&&!dead&&h(40)<.35&&h(41)<.5&&top>11){ const C=['#8a6a4a','#5f7480','#8a4a3c','#6d7a5a'][Math.floor(h(42)*4)]; g.globalAlpha=.55; strip(a,b,.2,.8,top*.45,top*.88,C); strip(a,b,.27,.73,top*.7,top*.79,'#d8cdb0'); strip(a,b,.34,.66,top*.54,top*.6,'#d8cdb0'); g.globalAlpha=1; } } }
    if(look==='mansard'){ steep=true; const In=rect(1.2*mu,1-1.2*mu,1.5*mv,1-1.5*mv), slate=tones(dead?'#1b1d1e':['#454d54','#4c4640','#3f4a45'][Math.floor(k(9)*3)]); if(fine) for(const [a,b,i] of sides(body)) quad(a,b,top-.6,top+.1,Q[b[1]<a[1]?0:1]); const E=[0,1,2,3].map(i=>({i,y:body[i][1]+body[(i+1)&3][1]})).sort((a,b)=>a.y-b.y); for(const {i} of E){ const a=body[i], b=body[(i+1)&3], d=In[(i+1)&3], e=In[i]; g.beginPath(); g.moveTo(X(a[0]),Y(a[1])-top*up); g.lineTo(X(b[0]),Y(b[1])-top*up); g.lineTo(X(d[0]),Y(d[1])-H*up); g.lineTo(X(e[0]),Y(e[1])-H*up); g.closePath(); g.fillStyle=slate[(cw?b[0]<a[0]:b[0]>a[0])?(b[1]-a[1])*(b[0]-a[0])>0?0:1:2]; g.fill(); }
      ring(In,H,Q[1]); flat(In,H,.3); P=In;
      if(fine) for(const [a,b,i] of sides(body)) if(i===0||i===2){ const m=dist(a,b), n=Math.max(1,Math.round(m/(q.f==='row'?2.6:3.6))), w=.62/m, ins=1.5*mv*.2, off=i?1-ins:ins; for(let j=0;j<n;j++){ const t=(j+.5)/n; const u=i?(cw?t:1-t):(cw?1-t:t); const p=rect(u-w*1.5,u+w*1.5,i?.99-2.4*mv:off,i?off:2.4*mv+.01); box(p,top+.2,top+2.3,Q,slate[2]); const f=sides(p).find(z=>z[2]===i); if(f) strip(f[0],f[1],.2,.8,top+.5,top+1.9,!dead&&hash2(q.sd,j+i*9,93)<.3?INK.lit:'#0f1315'); } } }
    else if(look==='gable'){ steep=true; /* two slopes, with the gable to the street on narrow old houses */
      const turn=q.f==='old'?W<dp:k(10)<.35, e=turn?[[.5,0],[.5,1]]:[[0,.5],[1,.5]], r0=at(...e[0]), r1_=at(...e[1]), rise=Math.min(turn?W:dp,11)*.36, tile=tones(dead?'#1d1f20':roof), A=turn?[c[1],c[2]]:[c[0],c[1]], B=turn?[c[0],c[3]]:[c[3],c[2]]; const ends=turn?[[c[0],c[1],r0],[c[3],c[2],r1_]]:[[c[0],c[3],r0],[c[1],c[2],r1_]];
      const plane=(Z,col)=>{ g.beginPath(); g.moveTo(X(Z[0][0]),Y(Z[0][1])-top*up); g.lineTo(X(Z[1][0]),Y(Z[1][1])-top*up); g.lineTo(X(r1_[0]),Y(r1_[1])-(top+rise)*up); g.lineTo(X(r0[0]),Y(r0[1])-(top+rise)*up); g.closePath(); g.fillStyle=col; g.fill(); g.strokeStyle='rgba(8,10,12,.45)'; g.lineWidth=.6; g.stroke(); }, north=A[0][1]+A[1][1]<B[0][1]+B[1][1]; plane(north?A:B,tile[1]); plane(north?B:A,tile[2]);
      for(const [a,b,t] of ends.sort((p,r)=>p[2][1]-r[2][1]).slice(1)){ g.beginPath(); g.moveTo(X(a[0]),Y(a[1])-top*up); g.lineTo(X(b[0]),Y(b[1])-top*up); g.lineTo(X(t[0]),Y(t[1])-(top+rise)*up); g.closePath(); const lo=a[0]<b[0]?[a,b]:[b,a]; g.fillStyle=T[lo[1][1]<lo[0][1]?0:1]; g.fill(); if(fine){ g.strokeStyle=Q[1]; g.lineWidth=Math.max(.8,.3*s); g.beginPath(); g.moveTo(X(a[0]),Y(a[1])-top*up); g.lineTo(X(t[0]),Y(t[1])-(top+rise)*up); g.lineTo(X(b[0]),Y(b[1])-top*up); g.stroke(); } } }
    else { flat(body,top); const deepCornice=look==='cornice'||look==='brownstone'||look==='arched'||look==='bay'||q.f==='flats';
      if(deepCornice&&s>1.5){ const p=out(-.2*mu,1+.2*mu,.7); p[2]=at(1+.2*mu,.5*mv); p[3]=at(-.2*mu,.5*mv); box(p,top-(fine?1:.6),top+.2,Q); if(close&&front){ const f=sides(p).find(z=>z[2]===0); if(f){ const n=Math.round(W/1.3); g.beginPath(); for(let i=0;i<n;i++){ const e=mid(f[0],f[1],(i+.5)/n); g.moveTo(X(e[0]),Y(e[1])-(top-.95)*up); g.lineTo(X(e[0]),Y(e[1])-(top-.35)*up); } g.strokeStyle='rgba(8,10,12,.5)'; g.lineWidth=.35*s; g.stroke(); } } }
      if(fine&&(look==='stepped'||look==='arched'||look==='crown'&&h(12)<.6)){ const w=Math.min(.2,2.6*mu), z=look==='crown'?2.4:1.5, p=rect(.5-w,.5+w,-.3*mv,.5*mv); box(p,top-.4,top+z*.6,look==='stepped'?T:Q); box(rect(.5-w*.6,.5+w*.6,-.3*mv,.5*mv),top+z*.6,top+z,look==='stepped'?T:Q); if(look==='stepped') for(const u of [0,1]) box(rect(u?1-1.1*mu:0,u?1:1.1*mu,-.1*mv,1.1*mv),top,top+.9,Q); } } }
  if(bayAt&&front) bays(q.sh?3.4:.3,top-.8,bayAt,bayW,1.1);
  if(look==='brownstone'&&fine&&!q.sh&&!q.co){ const u=k(8)<.8?.2:.8, w=.75*mu; for(let i=0;i<4;i++) box(rect(u-w,u+w,-(2.2-i*.55)*mv,-(1.65-i*.55)*mv),0,.3*(i+1),Q); }
  if(front) awning();
  if(q.sh&&D.signs&&fine&&q.sd%10<D.signs*10&&!dead){ const p=at(.82,-.9*mv), z=4*up, hh=Math.min(5.5,H-5)*up; if(hh>3){ const x=X(p[0])-.5*s, y=Y(p[1])-z-hh; g.fillStyle=neon?RED_NEON[q.sd%RED_NEON.length]:['#b0483c','#3f8a7a','#b08a3c','#a04a6a'][q.sd%4]; g.fillRect(x,y,s,hh); if(close){ g.fillStyle='#e6d3a0'; for(let i=0;i<4;i++) g.fillRect(x+.28*s,y+hh*(.08+i*.23),.44*s,hh*.13); } } }
  if(s<1.35) return; roofThings(g,q,o,P,H*up,roofOf(q).filter(r=>look!=='gable'||r[0]==='chim'),cw);
}

/* the looks that a building taken from a street brings with it */
const asOnStreet=k=>!!DRESS[k]||k==='shack';
/* A shack: walls of boards, tin and old signs under a roof of whatever sheets there were, held down with tires, and a stovepipe. o as for drawHouse; o.top: a color of its own */
const SHACK_WALLS=['#5a4a38','#4f4a40','#4a5552','#6a4a36','#57503c','#465058'], SHACK_TIN=['#7a5640','#6b6f6a','#5c6664','#80664a','#4f5a5c','#6e4a38'], SHACK_TARP=['#3f6478','#4a6b4e','#8a6a3a'];
function drawShack(g,q,o){ const {X,Y,s,lift}=o, c=q.c, sd=q.sd%9973, h=n=>hash2(sd,n,57), of=(l,n)=>l[Math.floor(h(n)*l.length)], dead=q.dk, up=lift*s*1.5, H=Math.min(q.h,7), W=dist(c[0],c[1]), D=dist(c[1],c[2]), cw=area(c)>0, tone=(k,e)=>mixed(k,dead?'#1a1b1a':'#0c0e10',dead?.35:e);
  const at=(u,v)=>[lerp(lerp(c[0][0],c[1][0],u),lerp(c[3][0],c[2][0],u),v),lerp(lerp(c[0][1],c[1][1],u),lerp(c[3][1],c[2][1],u),v)], shape=(l,col)=>{ g.beginPath(); l.forEach(([p,z],i)=>{ const x=X(p[0]), y=Y(p[1])-z*up; i?g.lineTo(x,y):g.moveTo(x,y); }); g.closePath(); if(col){ g.fillStyle=col; g.fill(); } };
  /* the roof: one slope, or two that meet along the longer way. top(u,v): how high it is there */
  const pitched=h(1)<.42, long=W>D, low=H*.72, tilt=h(2)<.5, top=(u,v)=>pitched?lerp(low,H,1-Math.abs((long?v:u)*2-1)):lerp(low,H,tilt?v:1-v), wall=of(SHACK_WALLS,3), tin=o.top||of(SHACK_TIN,4), mid=(a,b,t)=>[lerp(a[0],b[0],t),lerp(a[1],b[1],t)];
  const C=[[0,0],[1,0],[1,1],[0,1]]; for(let i=0;i<4;i++){ let a=C[i], b=C[(i+1)&3]; if(!cw)[a,b]=[b,a]; const p=at(...a), r=at(...b); if(r[0]>=p[0]-.01) continue; const m=mid(a,b,.5), t=(f,z)=>{ const e=mid(b,a,f); return [at(...e),z*top(...e)]; }, shade=p[1]<r[1]?.5:.26; /* a wall that faces the viewer, in odd lengths of whatever came to hand */
    shape([[r,0],[p,0],[p,top(...a)],[at(...m),top(...m)],[r,top(...b)]],tone(wall,shade)); const w=i%2?D:W, n=Math.max(2,Math.round(w/2)); if(s>1.5) for(let k=0;k<n;k++) if(h(20+i*7+k)<.38) shape([t(k/n,0),t((k+1)/n,0),t((k+1)/n,.94),t(k/n,.94)],tone(of(h(30+k)<.5?SHACK_TIN:SHACK_WALLS,40+i*5+k),shade));
    if(s>1.5&&(i===0||w>5)){ const d=.18+h(50+i)*.34, e=1/w; if(i===0) shape([t(d,0),t(d+e,0),t(d+e,.72),t(d,.72)],tone('#1a1d1c',.1)); const f=d+.3; shape([t(f,.34),t(f+e*1.1,.34),t(f+e*1.1,.74),t(f,.74)],!dead&&h(60+i)<.55?INK.lit:'#14181a'); } }
  const over=(u,v)=>[u<.5?u-.4/W*(1-u*2):u+.4/W*(u*2-1),v<.5?v-.4/D*(1-v*2):v+.4/D*(v*2-1)], R=(u0,v0,u1,v1,col,k=0)=>shape([[u0,v0],[u1,v0],[u1,v1],[u0,v1]].map(([u,v])=>[at(...over(u,v)),top(u,v)+k]),col), light=mixed(tin,'#14181a',.14), dark=mixed(tin,'#0c0e10',.34), north=(u0,v0,u1,v1)=>at(u0,v0)[1]<at(u1,v1)[1];
  const halves=!pitched?[[0,0,1,1]]:long?[[0,0,1,.5],[0,.5,1,1]]:[[0,0,.5,1],[.5,0,1,1]]; if(pitched&&!(long?north(.5,0,.5,1):north(0,.5,1,.5))) halves.reverse(); halves.forEach((q,i)=>{ R(...q,dead?tone(tin,.3):i||!pitched?light:dark); if(s>1.6){ g.strokeStyle='rgba(10,12,13,.5)'; g.lineWidth=.6; g.stroke(); } });
  if(s<=1.6) return;
  /* one sheet of another color, or a tarp */
  { const q=halves[halves.length-1], a=h(5)*.5, b=h(6)*.4, u0=lerp(q[0],q[2],a), v0=lerp(q[1],q[3],b); if(h(7)<.75) R(u0,v0,lerp(u0,q[2],.45+h(8)*.4),lerp(v0,q[3],.5+h(9)*.4),dead?tone(tin,.45):h(10)<.3?of(SHACK_TARP,11):mixed(of(SHACK_TIN,12),'#c8bfa4',.1),.05); }
  if(s>2.4){ g.beginPath(); const n=Math.round((long?W:D)/.9); for(const [u0,v0,u1,v1] of halves) for(let i=1;i<n;i++){ const f=i/n, a=long?[f,v0]:[u0,f], b=long?[f,v1]:[u1,f], p=at(...a), r=at(...b); g.moveTo(X(p[0]),Y(p[1])-top(...a)*up); g.lineTo(X(r[0]),Y(r[1])-top(...b)*up); } g.strokeStyle='rgba(12,14,15,.28)'; g.lineWidth=Math.max(.5,.12*s); g.stroke();
    g.strokeStyle='#17191a'; g.lineWidth=Math.max(.7,.26*s); for(let i=0;i<3;i++) if(h(70+i)<.4){ const u=.2+h(73+i)*.6, v=.2+h(76+i)*.6, p=at(u,v); g.beginPath(); g.ellipse(X(p[0]),Y(p[1])-(top(u,v)+.1)*up,.42*s,.34*s,0,0,7); g.stroke(); } }
  if(h(13)<.6){ const u=.25+h(14)*.5, v=.3+h(15)*.4, p=at(u,v), x=X(p[0]), y=Y(p[1])-top(u,v)*up; g.beginPath(); g.moveTo(x,y); g.lineTo(x,y-2.4*up); g.strokeStyle='#8b8f8a'; g.lineWidth=Math.max(.8,.34*s); g.stroke(); g.fillStyle='#4a4e4c'; g.fillRect(x-.36*s,y-2.4*up-.25*s,.72*s,.3*s); } }
