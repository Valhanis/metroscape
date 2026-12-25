/* Parking lots. A lot is kept as a park whose gt is 'parking': like a park it
   clears the ground it lies on. Its rows, driveways and cars are worked out from
   its outline and the streets beside it, so nothing of them needs to be stored.
     gs  its style       fu  how full it is, out of 100       rt  1: rows turned a quarter */
'use strict';

const LOT_STYLES={ plain:'Plain asphalt', islands:'Planted islands', booth:'Attended, with a booth', worn:'Cracked and weedy' };
const STALL=2.7, DEEP=5.2, AISLE=6.8, CAR_PAINT=['#7f7b6b','#56656f','#5e3b34','#3a4244','#6b6a61','#45534c','#8a887d','#272b2d','#202528','#4b2e2c'];
const lotSize=it=>Math.abs(area(path(it))), lotStyle=it=>LOT_STYLES[it.gs]?it.gs:lotSize(it)>6500?'islands':lotSize(it)<2600?'booth':'plain', lotFull=it=>it.fu??(lotStyle(it)==='worn'?10:65), lotTrees=it=>it.tr??(lotStyle(it)==='islands'?60:0);

/* does a street tree stand in the way of a driveway? */
const inDrive=(g,x,y)=>{ const u=x-g.e[0], v=y-g.e[1], t=u*g.d[0]+v*g.d[1]; return t>-3&&t<g.k+3&&Math.abs(u*g.d[1]-v*g.d[0])<7.5; };

class LotPlan {
  constructor(it,look,around){ const p=this.p=path(it), b=this.box=box(it), size=this.size=lotSize(it), style=this.style=lotStyle(it), trees=lotTrees(it)/100; this.it=it; this.ground=look; this.around=around; const sd=this.sd=(hashStr(it.id)^Math.imul(it.seed||0,2654435761))>>>0; this.k=sd%9973;
    this.stalls=[]; this.cars=[]; this.islands=[]; this.trees=[]; this.lights=[]; this.gates=[]; this.arrows=[]; this.stains=[]; this.cracks=[]; this.weeds=[]; this.lines=[];
    if(size<60) return; let l=0; this.ang=0; const q=simplify([...p,p[0]],2); for(let i=1;i<q.length;i++){ const d=dist(q[i-1],q[i]); if(d>l){ l=d; this.ang=Math.atan2(q[i][1]-q[i-1][1],q[i][0]-q[i-1][0]); } } if(it.rt) this.ang+=Math.PI/2;
    const a=this.ang, C=Math.cos(a), S=Math.sin(a), at=(u,v)=>[u*C-v*S,u*S+v*C], to=(x,y)=>[x*C+y*S,-x*S+y*C], B=boxOf(p.map(c=>to(...c))), W=B[3]-B[1], L=B[2]-B[0], rim=trees>0&&style!=='worn'?2.9:1; this.rim=rim;
    const R=(n,k=0)=>hash2(n,k,this.k);
    // rows across the lot: stalls, a lane, stalls back to back, a lane, and so on
    const room=W-rim*2, n=Math.floor((room+1.2)/(DEEP*2+AISLE)), rows=[], lanes=[]; if(n>=1){ const lane=clamp((room-DEEP*2*n)/n,AISLE-1.2,9.5), used=n*(DEEP*2+lane), v0=B[1]+rim+(room-used)/2; for(let i=0;i<n;i++){ const v=v0+i*(DEEP*2+lane); rows.push([v,1,i>0],[v+DEEP+lane,-1,i<n-1]); lanes.push([v+DEEP+lane/2,lane]); } } else if(room>=DEEP+5){ rows.push([B[1]+rim,1,false]); lanes.push([B[1]+rim+DEEP+(room-DEEP)/2,room-DEEP]); } else if(room>=2.6) lanes.push([(B[1]+B[3])/2,room]);
    const long=L>34, turn=long?6.2:0, mids=[]; if(L>120) for(let i=1,m=Math.round(L/85);i<m;i++) mids.push(B[0]+L*i/m); this.lanes=lanes.map(([v,w])=>[at(B[0]+rim+2,v),at(B[2]-rim-2,v),w]);
    // where it meets the streets: the ends of lanes and the lanes that run across, those with a street close by
    const ends=[]; const probe=(u,v,du,dv)=>{ let t=0; const c=(k)=>at(u+du*k,v+dv*k); if(!this.inside(...c(0))) return; while(t<400&&this.inside(...c(t+1))) t++; const e=c(t+.5), d=at(du,dv); let best=null; for(let k=1;k<24&&!best;k+=1){ const z=[e[0]+d[0]*k,e[1]+d[1]*k]; if(this.around.solid.some(o=>inPoly(z[0],z[1],o.p))) break; look.near(z[0],z[1],3,(s,f)=>{ if(f<1&&isRoad(s[4].k)&&s[4].k!=='highway'&&!s[4].st&&!s[4].rp){ best=[k,s[4].k]; return false; } }); } if(best) ends.push({e,d,k:best[0],r:best[0]+({avenue:0,street:-2,alley:7})[best[1]]+R(e[0]|0,e[1]|0)}); };
    for(const [v] of lanes){ const m=(B[0]+B[2])/2; probe(m,v,1,0); probe(m,v,-1,0); } if(long) for(const u of [B[0]+rim+turn/2+.4,B[2]-rim-turn/2-.4,...mids]){ probe(u,(B[1]+B[3])/2,0,1); probe(u,(B[1]+B[3])/2,0,-1); }
    ends.sort((a,b)=>a.r-b.r); const most=size<2600?1:size<9000?2:4, gap=Math.max(28,Math.sqrt(size)*.55); for(const e of ends){ if(this.gates.length>=most) break; if(!this.gates.some(g=>dist(g.e,e.e)<gap)) this.gates.push(e); }
    const clear=(x,y,m)=>!this.gates.some(g=>{ const dx=x-g.e[0], dy=y-g.e[1], t=-(dx*g.d[0]+dy*g.d[1]), w=Math.abs(dx*g.d[1]-dy*g.d[0]); return t>-2&&t<DEEP+rim+2&&w<3.5+m; });
    this.solid=around.solid.length||around.lines.length||around.water.length; const free=(u,v,w,d,m)=>{ for(const [x,y] of [[u,v],[u+w,v],[u+w,v+d],[u,v+d],[u+w/2,v+d/2]]){ const c=at(x,y); if(!this.inside(...c)||this.edge(...c)<m||this.solid&&this.taken(c[0],c[1],.8)||!clear(c[0],c[1],0)) return false; } return true; };
    const full=lotFull(it)/100, big=style==='islands'&&size>1800; rows.forEach(([v,f,back],ri)=>{ const u0=B[0]+rim+(long?turn:0), u1=B[2]-rim-(long?turn:0), N=Math.floor((u1-u0)/STALL), s0=u0+(u1-u0-N*STALL)/2; let run=[]; const close=()=>{ if(!run.length) return; const a=run[0], z=run[run.length-1]; this.lines.push([at(a,f>0?v:v+DEEP),at(z+STALL,f>0?v:v+DEEP)]); run=[]; };
      for(let i=0;i<N;i++){ const u=s0+i*STALL, isle=big&&(i===0||i===N-1||N>26&&i%14===7), cross=mids.some(m=>u+STALL>m-3.4&&u<m+3.4); if(cross||!free(u,v,STALL,DEEP,rim*.8)){ close(); continue; } if(isle){ close(); this.islands.push([at(u+.25,v+(f>0&&back||f<0?0:.2)),at(u+STALL-.25,v),at(u+STALL-.25,v+DEEP),at(u+.25,v+DEEP)]); const c=at(u+STALL/2,v+DEEP/2); if(R(ri*991+i,1)<trees*1.4) this.trees.push([c[0],c[1],1.7+R(ri*991+i,2)*.7,3]); continue; }
        run.push(u); const c=at(u+STALL/2,v+DEEP/2); this.stalls.push([at(u,v),at(u,v+DEEP)],[at(u+STALL,v),at(u+STALL,v+DEEP)]); const w=noise(u/16,v/9,this.k)*.35, h=R(ri*991+i,3); if(h<full+(full>.04&&full<.96?w:0)){ const j=R(ri*991+i,4), out=R(ri*991+i,5)<.75?f:-f; this.cars.push([c[0]+(R(ri*991+i,6)-.5)*.3*C,c[1]+(R(ri*991+i,6)-.5)*.3*S,a+out*Math.PI/2+(R(ri*991+i,7)-.5)*.05,Math.floor(j*CAR_PAINT.length),R(ri*991+i,8)<.08?1:0]); } else if(R(ri*991+i,9)<.35) this.stains.push([c[0],c[1],.5+R(ri*991+i,10)*.7]); } close(); });
    if(!rows.length&&lanes.length){ const v=(B[1]+B[3])/2, r=v+room/2-2.3; for(let u=B[0]+rim+2;u+5.4<B[2]-rim;u+=6) if(free(u,r,5.4,2,.3)&&R(u|0,11)<full){ const c=at(u+2.7,r+1); this.cars.push([c[0],c[1],a,Math.floor(R(u|0,12)*CAR_PAINT.length),0]); } }
    for(const [v,w] of lanes) if(w>5) for(let u=B[0]+rim+14,i=0;u<B[2]-rim-10;u+=30,i++){ const e=i%2?1:-1, c=at(u,v+e*w*.2); if(free(u-1,v+e*w*.2-1,2,2,2)) this.arrows.push([c[0],c[1],a+(e>0?0:Math.PI)]); }
    // tall lamps where rows stand back to back, or along the edges of a small lot
    if(!it.nl){ const spots=[]; rows.forEach(([v,f,back],i)=>{ if(back&&f<0||rows.length<=2) for(let u=B[0]+rim+(L>50?16:L/2);u<B[2]-rim-4;u+=33) spots.push(at(u,f<0?v+DEEP:v)); }); if(!rows.length) spots.push(middle(it)); for(const c of spots) if(this.inside(...c)&&!(this.solid&&this.taken(c[0],c[1],1))&&clear(c[0],c[1],1)&&(style!=='worn'||R(c[0]|0,13)<.45)) this.lights.push(c); }
    // trees around the edge
    const e=[...p,p[0]], P=pathLen(e), sg=area(p)>0?1:-1; if(trees>0) for(let t=4;t<P;t+=8.5){ const z=pointAt(e,t), x=z.x-z.uy*1.6*sg, y=z.y+z.ux*1.6*sg; if(R(t|0,14)<trees*1.1&&this.inside(x,y)&&clear(x,y,2)&&!(this.solid&&this.taken(x,y,1.4))) this.trees.push([x,y,1.6+R(t|0,15)*.8,0]); }
    this.trees.sort(byDepth); const m=this.gates[0]; if(m){ const w=[-m.d[1],m.d[0]], s=R(1,16)<.5?1:-1, put=(o,i)=>[m.e[0]-m.d[0]*i+w[0]*o*s,m.e[1]-m.d[1]*i+w[1]*o*s]; this.sign=put(4.6,1.6); if(style==='booth'){ this.booth=put(4.6,5); this.arm=[put(3,4.8),put(-2.6,4.8)]; this.cars=this.cars.filter(c=>dist(c,this.booth)>3.6); } }
    if(size>900&&full>.1&&this.cars.length>6){ const c=this.cars[Math.floor(R(1,17)*this.cars.length)]; if(R(2,17)<.6) this.awake=c; } // somebody is waiting in one of them
    const wear=style==='worn'?1:.22; for(let i=0;i<size/160*wear;i++){ const x=lerp(b[0],b[2],R(i,20)), y=lerp(b[1],b[3],R(i,21)); if(!this.inside(x,y)) continue; let c=[x,y], d=R(i,22)*6.3; const o=[c]; for(let k=0;k<5;k++){ d+=(R(i*7+k,23)-.5)*1.7; c=[c[0]+Math.cos(d)*2.3,c[1]+Math.sin(d)*2.3]; if(!this.inside(...c)) break; o.push(c); if(style==='worn'&&R(i*7+k,24)<.4) this.weeds.push([c[0],c[1],.3+R(i*7+k,25)*.55]); } this.cracks.push(o); }
    this.pools=[]; for(let i=0;i<clamp(size/700,1,40);i++){ const x=lerp(b[0],b[2],R(i,26)), y=lerp(b[1],b[3],R(i,27)); if(this.inside(x,y)&&this.edge(x,y)>3) this.pools.push([x,y,1+R(i,28)*2.4,R(i,29)*3]); }
    if(style==='worn'||style==='booth'){ const G=[]; let run=[]; for(let t=0;t<=P;t+=.8){ const z=pointAt(e,t); if(clear(z.x,z.y,0)&&!(style==='worn'&&R(t/9|0,30)<.12)) run.push([z.x,z.y]); else { if(run.length>1) G.push(run); run=[]; } } if(run.length>1) G.push(run); this.fence=G; } }
}
for(const k of ['inside','edge','taken','wet']) LotPlan.prototype[k]=ParkPlan.prototype[k];

/* a car seen from above, nose to the right, in metres; van: taller and longer behind */
function carPicture(g,c,van){ const R=(x,y,w,h,r,f)=>{ g.beginPath(); g.roundRect(x,y,w,h,r); g.fillStyle=f; g.fill(); }; R(-2.35,-.93,4.7,1.86,.42,toneOf(c,.62)); R(-2.28,-.86,4.56,1.72,.38,c); if(van){ R(-2.2,-.8,3.1,1.6,.18,toneOf(c,1.16)); R(.98,-.76,.62,1.52,.16,'#11181b'); } else { R(-1.62,-.78,2.72,1.56,.34,'#11181b'); R(-1.12,-.7,1.5,1.4,.24,toneOf(c,1.17)); g.fillStyle=toneOf(c,.78); g.fillRect(1.2,-.62,.9,.07); g.fillRect(1.2,.55,.9,.07); } g.fillStyle='#d9cfa6'; g.fillRect(2.13,-.74,.16,.34); g.fillRect(2.13,.4,.16,.34); g.fillStyle='#7c2a22'; g.fillRect(-2.3,-.74,.14,.36); g.fillRect(-2.3,.38,.14,.36); }

/* The parts shared by every lot, whether drawn by hand or laid out by a neighborhood. K holds what is there, in metres:
   stalls and lines [from, to], arrows [x, y, direction], cars [x, y, direction, paint, 1 for a van], islands (outlines),
   lights, stains, pools, cracks and weeds. n: how far it has faded in, from 0 to 1 */
const newBays=()=>({stalls:[],lines:[],arrows:[],cars:[],islands:[],lights:[],stains:[],pools:[],cracks:[],weeds:[]});
function lotFloor(g,K,s,seen,n=1){ const worn=K.style==='worn'; g.save();
  if(s>.7){ if(K.pools){ g.globalAlpha=.55; g.fillStyle='#1c2a30'; g.beginPath(); for(const [x,y,r,a] of K.pools) if(seen(x,y,4)){ g.moveTo(x+Math.cos(a)*r,y+Math.sin(a)*r); g.ellipse(x,y,r,r*.55,a,0,7); } g.fill(); } g.globalAlpha=.5; g.fillStyle='#1b1e1f'; g.beginPath(); for(const [x,y,r] of K.stains) if(seen(x,y,2)){ g.moveTo(x+r,y); g.arc(x,y,r,0,7); } g.fill(); g.globalAlpha=1;
    g.strokeStyle='#1a1d1e'; g.lineWidth=.16; g.beginPath(); for(const l of K.cracks) if(seen(...l[0],14)) l.forEach((c,i)=>i?g.lineTo(c[0],c[1]):g.moveTo(c[0],c[1])); g.stroke(); }
  if(s>.55){ if(!K.paint){ K.paint=new Path2D(); K.stalls.forEach(([a,b])=>{ K.paint.moveTo(a[0],a[1]); K.paint.lineTo(b[0],b[1]); }); for(const [a,b] of K.lines){ K.paint.moveTo(a[0],a[1]); K.paint.lineTo(b[0],b[1]); } } g.globalAlpha=n*(worn?.2:.46)*clamp((s-.55)/.4,0,1); g.strokeStyle='#cfc9b4'; g.lineWidth=Math.max(.13,.55/s); g.stroke(K.paint); if(s>1.4){ g.fillStyle='#cfc9b4'; for(const [x,y,a] of K.arrows) if(seen(x,y,4)){ g.save(); g.translate(x,y); g.rotate(a); g.beginPath(); g.moveTo(1.9,0); g.lineTo(.5,-.62); g.lineTo(.5,-.16); g.lineTo(-1.7,-.16); g.lineTo(-1.7,.16); g.lineTo(.5,.16); g.lineTo(.5,.62); g.fill(); g.restore(); } } g.globalAlpha=1; }
  if(s>.45&&K.islands.length){ g.beginPath(); for(const c of K.islands) c.forEach((z,i)=>i?g.lineTo(z[0],z[1]):g.moveTo(z[0],z[1])); g.fillStyle='#2b3f31'; g.beginPath(); for(const c of K.islands){ c.forEach((z,i)=>i?g.lineTo(z[0],z[1]):g.moveTo(z[0],z[1])); g.closePath(); } g.fill(); if(s>.9){ g.strokeStyle='#6f736c'; g.lineWidth=.22; g.stroke(); } }
  g.restore(); }
function lotGlow(g,K,s,seen,near=1){ const q=()=>pxPerMetre(g,s);
  if(s>.35&&K.lights.length){ const G=sprite('flood',q()*14<40?3:8,28,28,14,14,g=>{ const l=g.createRadialGradient(0,0,0,0,0,14); l.addColorStop(0,'rgba(233,217,160,.30)'); l.addColorStop(.45,'rgba(233,217,160,.12)'); l.addColorStop(1,'rgba(233,217,160,0)'); g.fillStyle=l; g.fillRect(-14,-14,28,28); }); g.save(); if(K.out) g.clip(K.out); g.globalAlpha=near; for(const t of K.lights) if(seen(t[0],t[1],15)) g.drawImage(G,t[0]-14,t[1]-14,28,28); g.restore(); }
  if(K.awake&&s>.8&&seen(K.awake[0],K.awake[1],16)){ const [x,y,a]=K.awake; g.save(); if(K.out) g.clip(K.out); g.translate(x,y); g.rotate(a); for(const e of [-.57,.57]){ const l=g.createLinearGradient(2.3,0,13,0); l.addColorStop(0,'rgba(240,226,176,.5)'); l.addColorStop(1,'rgba(240,226,176,0)'); g.fillStyle=l; g.beginPath(); g.moveTo(2.3,e-.2); g.lineTo(13,e*1.6-2.3); g.lineTo(13,e*1.6+2.3); g.lineTo(2.3,e+.2); g.fill(); } g.restore(); } }
function lotCars(g,K,s,seen,near=1){ const q=()=>pxPerMetre(g,s);
  if(s>.3){ const L=K.cars, far=s<1.5; if(far){ if(!K.dots){ K.dots=new Map(); for(const [x,y,a,c] of L){ let P=K.dots.get(c); if(!P) K.dots.set(c,P=new Path2D()); const u=Math.cos(a)*2.25, v=Math.sin(a)*2.25, m=-Math.sin(a)*.92, n=Math.cos(a)*.92; P.moveTo(x+u+m,y+v+n); P.lineTo(x+u-m,y+v-n); P.lineTo(x-u-m,y-v-n); P.lineTo(x-u+m,y-v+n); P.closePath(); } } g.globalAlpha=near*.95; for(const [c,P] of K.dots){ g.fillStyle=CAR_PAINT[c]; g.fill(P); } if(s>.8){ if(!K.tops){ K.tops=new Path2D(); for(const [x,y,a] of L){ const C=Math.cos(a), S=Math.sin(a), f=(u,v)=>[x+u*C-v*S,y+u*S+v*C]; for(const u of [-1.5,.55]) { K.tops.moveTo(...f(u,-.7)); K.tops.lineTo(...f(u+.5,-.7)); K.tops.lineTo(...f(u+.5,.7)); K.tops.lineTo(...f(u,.7)); K.tops.closePath(); } } } g.globalAlpha=clamp((s-.8)/.3,0,.8); g.fillStyle='#14191b'; g.fill(K.tops); } g.globalAlpha=1; }
    else { const V=L.filter(c=>seen(c[0],c[1],4)); g.fillStyle='rgba(0,0,0,.4)'; g.beginPath(); for(const [x,y,a,,t] of V){ const u=Math.cos(a)*2.25, v=Math.sin(a)*2.25, m=-Math.sin(a)*.9, n=Math.cos(a)*.9, h=t?1.1:.75, ox=x+h*.55, oy=y+h; g.moveTo(ox+u+m,oy+v+n); g.lineTo(ox+u-m,oy+v-n); g.lineTo(ox-u-m,oy-v-n); g.lineTo(ox-u+m,oy-v+n); g.closePath(); } g.fill('nonzero'); const z=q(), px=z<4?6:z<9?12:z<20?24:48; for(const [x,y,a,c,t] of V){ const P=sprite('car'+c+'v'+t,px,5,2.2,2.5,1.1,g=>carPicture(g,CAR_PAINT[c],t)); g.save(); g.translate(x,y); g.rotate(a); g.drawImage(P,-2.5,-1.1,5,2.2); g.restore(); } } }
  if(s>1&&K.weeds.length){ g.fillStyle='#3a4f36'; g.beginPath(); for(const [x,y,r] of K.weeds) if(seen(x,y,2)){ g.moveTo(x+r,y); g.arc(x,y,r,0,7); } g.fill(); } }
function lotLamps(g,K,s,seen){
  if(s>.8) for(const t of K.lights) if(seen(t[0],t[1],9)){ const h=9*.5; if(s>1.4){ g.strokeStyle='rgba(0,0,0,.3)'; g.lineWidth=.22; g.beginPath(); g.moveTo(t[0],t[1]); g.lineTo(t[0]+2.8,t[1]+4.9); g.stroke(); g.strokeStyle='#5b6060'; g.lineWidth=.22; g.beginPath(); g.moveTo(t[0],t[1]); g.lineTo(t[0],t[1]-h); g.moveTo(t[0]-.9,t[1]-h); g.lineTo(t[0]+.9,t[1]-h); g.stroke(); } g.fillStyle='#f0e2b0'; const y=s>1.4?t[1]-h:t[1]; for(const e of s>1.4?[-.9,.9]:[0]){ g.beginPath(); g.ellipse(t[0]+e,y+.1,.5,.32,0,0,7); g.fill(); } } }

function drawLot(g,K,o){ const {X,Y,s,view}=o, seen=(x,y,r)=>x>view[0]-r&&x<view[2]+r&&y>view[1]-r&&y<view[3]+r, q=()=>pxPerMetre(g,s), worn=K.style==='worn'; g.save(); g.translate(X(0),Y(0)); g.scale(s,s); g.lineJoin='round';
  if(!K.out){ K.out=lineOf(K.p); K.out.closePath(); } const near=clamp((s-.25)/.2,0,1);
  // driveways
  if(s>.2) for(const e of K.gates){ const w=[-e.d[1],e.d[0]], at=(u,v)=>[e.e[0]+e.d[0]*u+w[0]*v,e.e[1]+e.d[1]*u+w[1]*v]; g.beginPath(); [[-1.2,-3.1],[e.k+1,-4.6],[e.k+1,4.6],[-1.2,3.1]].forEach((c,i)=>i?g.lineTo(...at(...c)):g.moveTo(...at(...c))); g.closePath(); g.fillStyle='#363b3c'; g.fill(); }
  g.save(); g.clip(K.out); if(K.rim>2&&s>.3){ g.globalAlpha=near; g.strokeStyle='#28382d'; g.lineWidth=K.rim*1.7; g.stroke(K.out); g.strokeStyle='#5c6361'; g.lineWidth=.3; g.globalAlpha=1; } 
  if(s>.3) for(const e of K.gates){ const w=[-e.d[1],e.d[0]], at=(u,v)=>[e.e[0]+e.d[0]*u+w[0]*v,e.e[1]+e.d[1]*u+w[1]*v]; g.beginPath(); [[2,-3.1],[-4,-3.1],[-4,3.1],[2,3.1]].forEach((c,i)=>i?g.lineTo(...at(...c)):g.moveTo(...at(...c))); g.fillStyle='#2a2e2f'; g.fill(); }
  lotFloor(g,K,s,seen);
  g.restore();
  // pools of lamplight, under the cars
  lotGlow(g,K,s,seen,near);
  lotCars(g,K,s,seen,near);
  if(K.fence&&s>.6){ g.strokeStyle='rgba(168,164,148,.55)'; g.lineWidth=Math.max(.14,.8/s); g.beginPath(); for(const l of K.fence) l.forEach((c,i)=>i?g.lineTo(c[0],c[1]-.9):g.moveTo(c[0],c[1]-.9)); g.stroke(); if(s>1.6){ g.lineWidth=.16; g.beginPath(); for(const l of K.fence) for(let i=0;i<l.length;i+=4){ g.moveTo(l[i][0],l[i][1]); g.lineTo(l[i][0],l[i][1]-1.1); } g.stroke(); } }
  if(s>.24){ g.globalAlpha=clamp((s-.24)/.14,0,1); drawTrees(g,K.trees.filter(t=>seen(t[0],t[1],9)),q(),0); g.globalAlpha=1; }
  // booth, gate, sign and lamp posts
  if(s>.8&&K.booth&&seen(...K.booth,8)){ const [x,y]=K.booth; if(s>1.2){ const [a,b]=K.arm; g.lineCap='butt'; g.strokeStyle='rgba(0,0,0,.35)'; g.lineWidth=.25; g.beginPath(); g.moveTo(a[0]+.5,a[1]+.8); g.lineTo(b[0]+.5,b[1]+.8); g.stroke(); g.strokeStyle='#e0dbc8'; g.lineWidth=.3; g.beginPath(); g.moveTo(a[0],a[1]-.5); g.lineTo(b[0],b[1]-.5); g.stroke(); g.strokeStyle='#a03a2c'; g.setLineDash([.7,.7]); g.stroke(); g.setLineDash([]); } block(g,x-1.3,y-1.2,2.6,2.4,2.8,'#5f5a4c','#3f5a55'); g.fillStyle='#e9d9a0'; g.fillRect(x-.95,y+.05,1.9,.65); }
  if(s>1.1&&K.sign&&seen(...K.sign,8)){ const [x,y]=K.sign, z=5.2*.55; g.strokeStyle='rgba(0,0,0,.35)'; g.lineWidth=.3; g.beginPath(); g.moveTo(x,y); g.lineTo(x+1.9,y+3.3); g.stroke(); g.strokeStyle='#4d5355'; g.lineWidth=.24; g.beginPath(); g.moveTo(x,y); g.lineTo(x,y-z); g.stroke(); g.fillStyle=worn?'#4a4f4d':'#d9a441'; g.beginPath(); g.roundRect(x-1.05,y-z-2.1,2.1,2.1,.3); g.fill(); g.strokeStyle='#15181a'; g.lineWidth=.14; g.stroke(); g.fillStyle='#15181a'; g.fillRect(x-.45,y-z-1.75,.32,1.4); g.beginPath(); g.arc(x-.05,y-z-1.32,.3,0,7); g.strokeStyle='#15181a'; g.lineWidth=.26; g.stroke(); }
  lotLamps(g,K,s,seen);
  g.restore(); }

/* ---- lots laid out by the neighborhoods ---- */
const carOf=(x,y,a,k,h)=>[x,y,a+(h<.7?0:Math.PI),(k+(h*97%1<.35?4:0))%CAR_PAINT.length,h*53%1<.07?1:0];
/* the lots of one block of a big site, turned the way the map is */
function siteBays(K){ if(K.bay) return K.bay; const B=K.bay=newBays(), c=Math.cos(K.ang), d=Math.sin(K.ang), at=(x,y)=>[K.o[0]+x*c-y*d,K.o[1]+x*d+y*c]; if(K.lots.some(l=>l.poor)) B.style='worn';
  for(const l of K.lots){ for(const [x,y,up,k,e] of l.rows){ const P=(u,v)=>up?at(x+u,y+v):at(x+v,y+u), h=hash2(Math.round(x*3),Math.round(y*3),17); if(k===-2){ B.islands.push([P(-1.2,-2.6),P(1.2,-2.6),P(1.2,2.6),P(-1.2,2.6)]); continue; }
      if(e) B.stalls.push([P(-1.4,-2.6),P(-1.4,2.6)],[P(1.4,-2.6),P(1.4,2.6)]); if(e) B.lines.push([P(-1.4,2.6*e),P(1.4,2.6*e)]); const m=at(x,y); if(k>=0) B.cars.push(carOf(m[0],m[1],K.ang+(up?e?Math.PI/2:-Math.PI/2:0),k,e?h:h*.69)); else if(h<.3) B.stains.push([m[0],m[1],.5+h*2]); }
    for(const [x,y] of l.lamps||[]) B.lights.push(at(x,y)); for(const [x,y,a] of l.arrows||[]) B.arrows.push([...at(x,y),K.ang+a]);
    if(l.w) for(let i=0;i<l.w*l.d/900;i++){ const h=k=>hash2(Math.round(l.u*3)+i*7,Math.round(l.v*3)+k,23), x=l.u+4+h(1)*(l.w-8), y=l.v+4+h(2)*(l.d-8); B.pools.push([...at(x,y),1+h(3)*2,h(4)*3]); let z=[x,y], t=h(5)*6.3; const o=[at(...z)]; for(let n=0;n<5;n++){ t+=(h(6+n)-.5)*1.7; z=[z[0]+Math.cos(t)*2.2,z[1]+Math.sin(t)*2.2]; if(z[0]<l.u||z[1]<l.v||z[0]>l.u+l.w||z[1]>l.v+l.d) break; o.push(at(...z)); if(l.poor&&h(12+n)<.5) B.weeds.push([...at(...z),.3+h(17+n)*.5]); } B.cracks.push(o); } }
  return B; }
/* a stretch of rows along a street: q is one car's place, its corners starting at the front */
const streetCar=(q,k,still)=>{ const h=hash2(Math.round(q[0][0]*3),Math.round(q[0][1]*3),29)*(still?.69:1); return carOf((q[0][0]+q[2][0])/2,(q[0][1]+q[2][1])/2,Math.atan2(q[3][1]-q[0][1],q[3][0]-q[0][0]),k,h); };

/* the open top deck of a parking garage. t: its corners; W by H metres */
const _decks=new WeakMap();
function drawDeck(g,it,D,o,z){ const {w,d,at}=D, s=o.s; if(s<.5||Math.min(w,d)<16) return; let K=_decks.get(it);
  if(!K){ _decks.set(it,K=newBays()); const wide=w>=d, L=wide?w:d, H=wide?d:w, P=(u,v)=>at(wide?[u,v]:[v,u]), dir=(a,b)=>Math.atan2(b[1]-a[1],b[0]-a[0]), n=Math.max(1,Math.floor((H-1.6)/16.4)), m=(H-1.6)/n, sd=hashStr(it.id||'x')%9973, hut=wide?[w*.38,d*.3]:[d*.3,w*.38]; let deep=m>15.4?DEEP:(m-5.4)/2; const two=deep>=4.4; if(!two) deep=5; if(it.dk) K.style='worn';
    for(let r=0;r<n;r++) for(const e of two?[-1,1]:[-1]){ const y0=-H/2+.8+m*(r+.5)+e*(m/2-deep), y1=y0+e*deep; for(let i=0,c=Math.floor((L-13)/STALL);i<c;i++){ const x=-c*STALL/2+i*STALL, h=hash2(i+r*50,e+2,sd); if(Math.abs(x+STALL/2-hut[0])<7&&Math.abs((y0+y1)/2-hut[1])<8) continue; K.stalls.push([P(x,y0),P(x,y1)],[P(x+STALL,y0),P(x+STALL,y1)]); K.lines.push([P(x,y1),P(x+STALL,y1)]); if(h<(it.dk?.05:.48)){ const c=P(x+STALL/2,(y0+y1)/2); K.cars.push(carOf(c[0],c[1],dir(P(x,y0),P(x,y1)),Math.floor(h*991)%7,h*41%1)); } }
      if(!it.dk&&e<0) for(let x=-L/2+14;x<L/2-8;x+=30) if(Math.hypot(x-hut[0],y1-hut[1])>9) K.lights.push(P(x,y1)); }
    K.out=new Path2D(); [[-w/2,-d/2],[w/2,-d/2],[w/2,d/2],[-w/2,d/2]].forEach((q,i)=>{ const c=at(q); i?K.out.lineTo(...c):K.out.moveTo(...c); }); K.out.closePath(); }
  const seen=()=>true, n=clamp((s-.5)/.3,0,1); g.save(); g.translate(o.X(0),o.Y(0)-z); g.scale(s,s); g.clip(K.out); g.globalAlpha=n*.9; g.fillStyle='#34383a'; g.fill(K.out); g.strokeStyle=toneOf('#6d6f69',1); g.lineWidth=1.1; g.stroke(K.out); g.globalAlpha=1; lotFloor(g,K,s,seen,n); lotGlow(g,K,s,seen,n); lotCars(g,K,s,seen,n); lotLamps(g,K,s,seen); g.restore(); }
