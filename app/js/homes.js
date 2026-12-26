/* Houses that stand in gardens of their own: how each one is put together, what
   lies on its lot, and the schools and parks found among them. Which kinds these
   are is marked in dress.js (home). */
'use strict';

const isHome=k=>!!(DRESS[k]&&DRESS[k].home);
const GARAGE_WALL='#4a4a44';

/* ---- one house ----
   In metres from its front left corner: x along the street, y back from it.
   parts: {r:[x0,y0,x1,y1], z: height of the walls, roof: gx or gy (ridge along x or y), hip or flat, rise, on: y or x range its roof runs back over the main one, kind} */
const _plan=new WeakMap();
function homePlan(q){ let P=_plan.get(q); if(P) return P; const D=DRESS[q.f], c=q.c, W=dist(c[0],c[1]), d=dist(c[1],c[2]), h=n=>hash2(q.sd%9973,n,81), flip=h(0)<.5; P={parts:[],chim:[],W,d};
  const mx=(a,b)=>flip?[W-b,W-a]:[a,b], add=(x0,y0,x1,y1,z,roof,k,o)=>{ const [a,b]=mx(x0,x1), sp=roof==='gx'?y1-y0:roof==='gy'?x1-x0:Math.min(x1-x0,y1-y0), p={r:[a,y0,b,y1],z,roof,rise:roof==='flat'?0:Math.min(sp*k,6),...o}; if(p.over) p.roofR=(v=>{ const [e,f]=mx(v[0],v[2]); return [e,v[1],f,v[3]]; })(p.over); P.parts.push(p); return p; };
  const door=x=>P.door=flip?W-x:x, stack=(x,y,z)=>P.chim.push([flip?W-x:x,y,z]);
  switch(D.home){
    case 'ranch': { const gw=W>15&&h(1)<.78?5.9:0, z=q.h*.62, y0=.9, mid=(y0+d)/2; add(gw?gw-.2:0,y0,W,d,z,h(2)<.62?'gx':'hip',.19); if(gw){ const f=h(3)<.45?-.6:.3; add(0,f,gw,Math.min(d,f+6.8),z*.92,h(4)<.5?'gy':'gx',.2,{kind:'garage'}); P.gar=[...mx(.5,gw-.5),f]; }
      if(h(5)<.55&&W-gw>10){ const a=W-6.4,b=W-.9; add(a,-.9,b,y0+.2,z,'gy',.24,{over:[a,-.9,b,mid]}); } if(h(6)<.35) add(W-5,d-.2,W-1,d+2.6,z*.9,'flat',0,{low:1}); door(gw+(W-gw)*(W-gw>10?.32:.5)); if(h(7)<.6) stack(gw+(W-gw)*(.5+h(8)*.4),mid+.8,2); break; }
    case 'house': { const t=h(1), gw=W>13.2&&h(2)<.62?4.8:0, z=q.h*.74; let L=gw?gw-.2:0;
      if(gw){ add(0,2.4,gw,Math.min(d,9),2.9,h(3)<.5?'gx':'gy',.24,{kind:'garage',low:1}); P.gar=[...mx(.8,gw-.8),2.4]; }
      if(t<.4){ add(L,1.2,W,d*.84,z,'gx',.36); door(L+(W-L)*.5); add(L+(W-L)*.5-1.3,-.1,L+(W-L)*.5+1.3,1.3,2.8,'gy',.3,{low:1}); if(h(4)<.5) add(L+1.4,d*.84-.2,L+(W-L)*.6,d,2.9,'flat',0,{low:1}); }
      else if(t<.64){ add(L,1.9,W,d,z,'gy',.42); add(L,0,W,2,2.8,'flat',0,{low:1,kind:'porch'}); door(L+(W-L)*.35); }
      else if(t<.82){ add(L,1.7,W,d*.92,z,'hip',.34); add(L+.4,0,W-.4,1.8,2.8,'flat',0,{low:1,kind:'porch'}); door(L+(W-L)*.5); }
      else { const m=(1.8+d)/2, a=W-(W-L)*.46; add(L,2,W,d,z,'gx',.34); add(a,0,W-.3,2.2,z,'gy',.42,{over:[a,0,W-.3,m]}); add(L+.3,.6,a,2.1,2.7,'flat',0,{low:1,kind:'porch'}); door(L+(a-L)*.6); }
      stack(h(5)<.5?W-.9:L+.9,d*(.4+h(6)*.25),2.4); break; }
    case 'twins': { const t=h(1), z=q.h*.8; add(0,1.9,W,d*.8,z,t<.42?'gy':t<.74?'hip':t<.86?'gx':'flat',.34); add(.2,.1,W-.2,2,2.8,'flat',0,{low:1,kind:'porch'}); add(W*.12,d*.8-.2,W*.72,d,z*.7,'flat',0,{low:1}); door(W*.3); stack(W-.7,d*.5,2.2); break; }
    default: { const t=h(1), z=q.h*.74, e=D.home==='estate'?1:0; // great houses
      if(t<.36){ const a=W*.2,b=W*.8, m=d*.5; add(a,d*.18,b,d*.82,z,'hip',.34); for(const [x0,x1] of [[0,a+.2],[b-.2,W]]) add(x0,d*.28,x1,d*.72,z*.74,'hip',.32,{low:1}); const w=W*.08; add(W/2-w,d*.18-3.4,W/2+w,d*.18+.2,z*.92,'gy',.3,{over:[W/2-w,d*.18-3.4,W/2+w,m],kind:'portico'}); door(W/2); for(const x of [a+2,b-2]) stack(x,m-1.5,3); if(e) for(const x of [2.2,W-2.2]) stack(x,m,2.4); }
      else if(t<.72){ const a=W*.32, y0=d*.24, m=(y0+d*.84)/2; add(a-.2,y0,W,d*.84,z*.92,'gx',.38); add(0,0,a,d,z,'gy',.46); const g=W*.74, w=Math.min(7,W*.2); add(g,y0-2.6,g+w,y0+.2,z*.92,'gy',.5,{over:[g,y0-2.6,g+w,m]}); add(a-.4,y0-4.4,a+4.2,y0+.4,z*1.42,'hip',.95,{kind:'tower'}); door(W*.6); stack(a+(W-a)*.35,m+1.2,3.4); stack(W-1.6,m,3.4); stack(a*.5+1.4,d*.7,3.2); }
      else { const w=W*.24, y0=d*.44, m=(y0+d)/2; add(0,y0,W,d,z,'hip',.36); for(const x of [0,W-w]) add(x,0,x+w,y0+.2,z,'gy',.42,{over:[x,0,x+w,m]}); add(W/2-3,y0-2.4,W/2+3,y0+.2,z*.6,'flat',0,{low:1,kind:'porch'}); door(W/2); for(const x of [w+2,W-w-2]) stack(x,m+1,3.2); if(e) stack(W/2,m+1.5,3.2); } } }
  _plan.set(q,P); return P; }

/* how a slope facing (nx,ny) looks: lighter towards the light, darker away from it */
const _sun=new Map();
function sunOn(c,nx,ny){ const v=Math.round(clamp(-nx*.6-ny*.8,-1,1)*4), k=c+v; let r=_sun.get(k); if(!r) _sun.set(k,r=v>0?mixed(c,'#b9b09a',v*.055):mixed(c,'#000000',-v*.085)); return r; }

/* o as for drawHouse */
function drawHome(g,q,o){ const {X,Y,s,lift}=o, D=DRESS[q.f], P=homePlan(q), c=q.c, up=lift*s, u=[(c[1][0]-c[0][0])/P.W,(c[1][1]-c[0][1])/P.W], v=[(c[2][0]-c[1][0])/P.d,(c[2][1]-c[1][1])/P.d], fine=s>1.9, base=o.top, wall=q.dk?'#1c1c1b':D.walls[q.w%D.walls.length];
  const x=(a,b)=>X(c[0][0]+u[0]*a+v[0]*b), y=(a,b)=>Y(c[0][1]+u[1]*a+v[1]*b), poly=(l,col)=>{ g.beginPath(); for(let i=0;i<l.length;i++){ const p=l[i], sx=x(p[0],p[1]), sy=y(p[0],p[1])-p[2]*up; i?g.lineTo(sx,sy):g.moveTo(sx,sy); } g.closePath(); g.fillStyle=col; g.fill(); };
  const N={front:[-v[0],-v[1]],back:v,left:[-u[0],-u[1]],right:u}, side=(r,k)=>k==='front'?[[r[0],r[1]],[r[2],r[1]]]:k==='back'?[[r[2],r[3]],[r[0],r[3]]]:k==='left'?[[r[0],r[3]],[r[0],r[1]]]:[[r[2],r[1]],[r[2],r[3]]];
  const walls=(p,col)=>{ const r=p.r, posts=p.kind==='porch'||p.kind==='portico'; for(const k in N){ const n=N[k]; if(n[1]<.02) continue; const [a,b]=side(r,k), len=Math.hypot(b[0]-a[0],b[1]-a[1]); poly([[...a,0],[...b,0],[...b,p.z],[...a,p.z]],posts?mixed(col,'#000000',.55):mixed(col,'#0c0e10',n[0]>.3?.5:.28));
      if(p.roof==='gx'&&(k==='left'||k==='right')||p.roof==='gy'&&(k==='front'||k==='back')) poly([[...a,p.z],[...b,p.z],[(a[0]+b[0])/2,(a[1]+b[1])/2,p.z+p.rise]],mixed(col,'#0c0e10',n[0]>.3?.44:.22));
      if(!fine) continue; const at=(f,z)=>[lerp(a[0],b[0],f),lerp(a[1],b[1],f),z], box4=(f,w,z0,z1,cl)=>poly([at(f,z0),at(f+w/len,z0),at(f+w/len,z1),at(f,z1)],cl);
      if(posts){ const m=Math.max(2,Math.round(len/2.4)); for(let i=0;i<=m;i++) box4(i/m*(1-.28/len),.28,0,p.z,'#8b8674'); continue; }
      if(p.kind==='garage'){ if(k==='front'){ const two=len>5; for(let i=0;i<(two?2:1);i++) box4((two?.08+.45*i:.16),two?len*.39:len*.68,0,2.2,q.dk?'#2b2c2a':'#77756a'); } continue; }
      const cols=clamp(Math.round(len/2.8),1,12), fl=p.z>4.3?p.z>8.5?3:2:1; for(let f=0;f<fl;f++) for(let i=0;i<cols;i++){ const e=(i+.5)/cols-.5/len, lit=!q.dk&&hash2(q.sd%997+i*7,f*3+(k.length),82)<.24; box4(e,1,p.z/fl*f+1,p.z/fl*f+2.1,lit?INK.lit:'#0f1214'); } } };
  const roof=(p,col)=>{ const [a,b,e,f]=p.roofR||p.r, w=.35, r=[a-w,b-w,e+w,f+w], z=p.z-.05, t=z+p.rise, sh=(n,l)=>poly(l,sunOn(col,n[0],n[1])), A=[r[0],r[1],z],B=[r[2],r[1],z],C=[r[2],r[3],z],E=[r[0],r[3],z]; // front left, front right, back right, back left
    if(p.over){ if(p.over&&p.roof==='gy'){ C[1]=p.r[3]; E[1]=p.r[3]; } }
    if(p.roof==='flat'){ poly([A,B,C,E],p.kind==='porch'||p.low?mixed(col,'#8b8674',.1):col); if(fine){ g.strokeStyle='rgba(200,190,160,.22)'; g.lineWidth=.7; g.stroke(); } return; }
    let R0,R1; const mx=(r[0]+r[2])/2, my=(r[1]+r[3])/2, wd=r[2]-r[0], dp=r[3]-r[1], alongX=p.roof==='gx'||p.roof==='hip'&&wd>=dp, i=p.roof==='hip'?Math.min(wd,dp)/2:0;
    if(alongX){ R0=[r[0]+i,my,t]; R1=[r[2]-i,my,t]; sh(N.back,[C,E,R0,R1]); if(i){ sh(N.left,[E,A,R0]); sh(N.right,[B,C,R1]); } sh(N.front,[A,B,R1,R0]); }
    else { R0=[mx,r[1]+i,t]; R1=[mx,r[3]-i,t]; sh(N.left,[E,A,R0,R1]); if(i){ sh(N.back,[C,E,R1]); sh(N.front,[A,B,R0]); } sh(N.right,[B,C,R1,R0]); }
    if(s>1.5){ g.beginPath(); g.moveTo(x(R0[0],R0[1]),y(R0[0],R0[1])-t*up); g.lineTo(x(R1[0],R1[1]),y(R1[0],R1[1])-t*up); g.strokeStyle='rgba(205,196,170,.2)'; g.lineWidth=Math.max(.6,.22*s); g.stroke(); } };
  const mid=p=>u[1]*(p.r[0]+p.r[2])/2+v[1]*(p.r[1]+p.r[3])/2, M=P.parts[0], m0=mid(M), xt=q.xt||[], small=p=>s<1.05?(p.r[2]-p.r[0])*(p.r[3]-p.r[1])<60:s<1.5&&p.low&&p.kind!=='garage', first=[], last=[];
  for(const p of P.parts) if(p!==M&&!small(p)) (mid(p)<m0-1?first:last).push(p); for(const p of xt) (mid(p)<m0?first:last).push(p); const by=(a,b)=>mid(a)-mid(b); first.sort(by); last.sort(by);
  const hue=p=>p.kind==='garage'&&xt.includes(p)?GARAGE_WALL:wall;
  for(const p of first){ walls(p,hue(p)); if(!p.over) roof(p,base); } walls(M,wall); roof(M,base); for(const p of first) if(p.over) roof(p,base); for(const p of last){ walls(p,hue(p)); roof(p,base); }
  if(s>1.5) for(const [a,b,t] of P.chim){ const e=.55, z0=M.z+M.rise*.45, z1=M.z+M.rise+t*.6, f=[a-e,b-e,a+e,b+e]; for(const k in N) if(N[k][1]>.02){ const [i,j]=side(f,k); poly([[...i,z0],[...j,z0],[...j,z1],[...i,z1]],'#38241e'); } poly([[f[0],f[1],z1],[f[2],f[1],z1],[f[2],f[3],z1],[f[0],f[3],z1]],'#6b4a3c'); } }

/* ---- one lot ----
   L: {q, W, dp, set, at(x,y), left(y), right(y): the lot's edges, back: how far back it runs, h, corner, path(name), poly(path,points), fill(colour,points), tree(x,y,r,shade)} */
const LAWNS=['#27352a','#2a372b','#25322a','#2c3529'];
function homeYard(L){ const {q,W,dp,set,at,left,right,back,h,path,poly,fill,tree}=L, D=DRESS[q.f], big=D.home==='mansion'||D.home==='estate', P=homePlan(q), dead=q.dk, taken=[[-.6,-1,W+.6,dp+.6]]; q.xt=[];
  const rect=(x0,y0,x1,y1)=>[at(x0,y0),at(x1,y0),at(x1,y1),at(x0,y1)], room=(x0,y0,x1,y1,m=.6)=>x0>Math.max(left(y0),left(y1))+m&&x1<Math.min(right(y0),right(y1))-m&&y1<back-m&&y0>-set+m&&!taken.some(t=>x0<t[2]&&x1>t[0]&&y0<t[3]&&y1>t[1]), take=(...r)=>{ taken.push(r); return r; };
  const strip=(k,a,b,w)=>{ const l=dist(a,b)||1, x=-(b[1]-a[1])/l*w/2, y=(b[0]-a[0])/l*w/2; poly(path(k),[[a[0]+x,a[1]+y],[b[0]+x,b[1]+y],[b[0]-x,b[1]-y],[a[0]-x,a[1]-y]]); }, disc=(k,x,y,r)=>{ const p=at(x,y), C=path(k); C.moveTo(p[0]+r,p[1]); C.arc(p[0],p[1],r,0,6.3); }, plant=(x,y,r,k)=>{ const p=at(x,y); tree(p[0],p[1],r,k); }, bush=(x,y,r)=>disc('bush',x,y,r);
  const car=(x,y)=>{ if(!dead) poly(path('car'+Math.floor(h(40)*7)),rect(x-.95,y,x+.95,y+4.3)); }, f=-set+.3, B=back;
  fill(dead?'#2b2c25':LAWNS[Math.floor(h(1)*4)],[at(left(f),f),at(right(f),f),at(right(B),B),at(left(B),B)]);
  const pool=(x,y,w,d)=>{ poly(path('rim'),rect(x-1.4,y-1.4,x+w+1.4,y+d+1.4)); poly(path(dead?'bed':'pool'),rect(x,y,x+w,y+d)); take(x-1.6,y-1.6,x+w+1.6,y+d+1.6); };
  if(!big){ const tight=D.home==='twins';
    // the drive: to the garage in the house, or past it to one in the back yard
    let dx=null; if(P.gar){ const [a,b,y]=P.gar; poly(path('drive'),rect(a,-set-.7,b,y)); dx=(a+b)/2; take(a-.3,-set,b+.3,y); if(h(2)<.55) car(b-a>3.4&&h(3)<.5?a+1.2:b-1.2,-set+.8+h(4)*Math.max(0,set-5.4)); }
    else for(const sd of h(5)<.5?[0,1]:[1,0]){ const a=sd?W+.5:-3.2, b=a+2.7; if(sd?right(-set+1)<b||right(dp+2)<b:left(-set+1)>a||left(dp+2)>a) continue; const wide=h(6)<.5?5.8:3.6, g0=sd?b-wide+.2:a-.2, y=dp+2.6+h(7)*2.5, has=room(g0,y,g0+wide,y+6,.1); poly(path('drive'),rect(a,-set-.7,b,has?y+.2:dp*.55)); take(a-.2,-set,b+.2,has?y:dp*.55); if(has){ q.xt.push({r:[g0,y,g0+wide,y+6],z:2.7,roof:h(8)<.6?'gy':'gx',rise:wide*.22,kind:'garage'}); take(g0-.4,y-.4,g0+wide+.4,y+6.4); } dx=(a+b)/2; if(h(2)<.5) car(dx,-set+1+h(4)*(set+dp*.3)); break; }
    { const w=.55, x=P.door; if(dx!==null&&!tight&&h(9)<.45){ poly(path('way'),rect(Math.min(x,dx)-w,-1.9,Math.max(x,dx)+w,-.9)); poly(path('way'),rect(x-w,-1,x+w,.8)); } else poly(path('way'),rect(x-w,-set-.3,x+w,.8)); }
    for(let x=.8;x<W-.4;x+=1.5) if(Math.abs(x-P.door)>1.2&&!(P.gar&&x>P.gar[0]-.6&&x<P.gar[1]+.6)&&hash2(q.sd%997,Math.round(x*2),83)<.6) bush(x,-.7,.45+hash2(q.sd%997,Math.round(x*2),84)*.4);
    if(!tight&&h(10)<.6*L.trees){ const x=lerp(left(-set/2)+2,right(-set/2)-2,h(11)); if(!taken.some(t=>x>t[0]-1&&x<t[2]+1&&-set*.55<t[3]&&-set*.55>t[1])) plant(x,-set*.55,1.6+h(12)*1.8,h(13)<.5?0:1); }
    if(!tight&&h(14)<.16) for(const e of [left,right]) strip('hedge',at(e(f)+(e===left?.7:-.7),f),at(e(0)+(e===left?.7:-.7),0),1);
    const deep=B-dp; if(deep<3) return;
    if(!tight||h(15)<.7){ const F=path('fence'), y=dp*.7; if(h(15)<.78){ F.moveTo(...at(left(y),y)); F.lineTo(...at(left(B),B)); F.lineTo(...at(right(B),B)); F.lineTo(...at(right(y),y)); } else strip('hedge',at(left(B)+.5,B-.7),at(right(B)-.5,B-.7),1.1); }
    if(deep>5){ const w=Math.min(W*.5,4+h(16)*3), x=h(17)<.5?W*.1:W*.9-w; if(room(x,dp+.7,x+w,dp+3.6,.2)||1){ poly(path(h(18)<.5?'deck':'rim'),rect(x,dp-.3,x+w,dp+2+h(19)*1.6)); take(x,dp,x+w,dp+3.8); } }
    const wet=D.pool||0, xs=[W*.5,W*.25,W*.75,0,W]; if(h(20)<wet&&deep>10) for(const m of xs){ const w=h(21)<.5?8:4.2, d=w>5?4:7.4, y=dp+5.2; if(room(m-w/2-1.3,y,m+w/2+1.3,y+d+1.3,.4)){ if(h(21)>.86){ disc('rim',m,y+3,3.1); disc('pool',m,y+3,2.5); take(m-3.4,y-.4,m+3.4,y+6.4); } else pool(m-w/2,y,w,d); break; } }
    if(h(22)<.3){ const x=h(23)<.5?left(B-1)+.8:right(B-1)-3.8; if(room(x,B-3.6,x+3,B-.9,.3)){ q.xt.push({r:[x,B-3.6,x+3,B-.9],z:1.9,roof:'gx',rise:.8}); take(x-.3,B-4,x+3.3,B); } }
    if(h(24)<.15) for(const m of xs) if(room(m-2.5,B-7.5,m+2.5,B-3.5)){ poly(path('bed'),rect(m-2.5,B-7.5,m+2.5,B-3.5)); for(let i=0;i<3;i++) strip('hedge',at(m-2.1,B-6.8+i*1.3),at(m+2.1,B-6.8+i*1.3),.45); take(m-3,B-8,m+3,B-3); break; }
    if(h(25)<.1) for(const m of xs) if(room(m-1.9,dp+5,m+1.9,dp+8.8)){ disc('tramp',m,dp+6.9,1.8); take(m-2,dp+5,m+2,dp+9); break; }
    if(deep>7&&h(26)<.13){ path('line').moveTo(...at(left(dp+4)+.6,dp+4.4)); path('line').lineTo(...at(W*.6,dp+4.4)); }
    const n=Math.round((right(B)-left(B))*deep/110*(.5+h(27)*1.2)*L.trees); for(let i=0;i<n;i++){ const y=dp+3+Math.sqrt(hash2(q.sd%997,i,85))*(deep-4), x=lerp(left(y)+1.4,right(y)-1.4,hash2(q.sd%997,i,86)), r=1.4+hash2(q.sd%997,i,87)*2; if(!taken.some(t=>x>t[0]-r*.7&&x<t[2]+r*.7&&y>t[1]-r*.7&&y<t[3]+r*.7)) plant(x,y,r,i+Math.floor(h(28)*2)&1); }
    return; }
  // great houses: a drive that sweeps up to the door, hedges all round, and grounds to walk in
  const m=P.door, est=D.home==='estate', lane=path('lane'), go=(...l)=>{ lane.moveTo(...at(...l[0])); for(let i=1;i<l.length;i+=3) l.length>2?lane.bezierCurveTo(...at(...l[i]),...at(...l[i+1]),...at(...l[i+2])):lane.lineTo(...at(...l[i])); }, near=(e,k)=>e===left?left(k)+.9:right(k)-.9;
  let gates; if(est){ const r=7.6, y=-13; go([m,-set-.8],[m,y-r]); const C=path('lane'), p=at(m,y); C.moveTo(p[0]+r,p[1]); C.arc(p[0],p[1],r,0,6.3); poly(path('drive'),rect(m-7,-6.5,m+7,-1.5)); disc('rim',m,y,2.5); disc('pool',m,y,1.8); take(m-10.5,y-r-2,m+10.5,-1); take(m-3,-set,m+3,y-r); for(let v=-set+4;v<y-r-3;v+=7.5) for(const e of [-6,6]) if(room(m+e-1,v-1,m+e+1,v+1,0)) plant(m+e,v,2.5,0); gates=[[m,3.4]]; }
  else { const a=Math.min(15,Math.min(m-left(-set),right(-set)-m)-4); if(a>8){ go([m-a,-set-.8],[m-a,-5],[m-a*.6,-4],[m,-4],[m+a*.6,-4],[m+a,-5],[m+a,-set-.8]); gates=[[m-a,2.8],[m+a,2.8]]; take(m-a-2.4,-set,m-a+2.6,-7); take(m+a-2.6,-set,m+a+2.4,-7); take(m-a-1,-9,m+a+1,-1); disc('bed',m,-11,2.2); bush(m,-11,1.5); } else { go([m,-set-.8],[m,-1]); gates=[[m,2.8]]; take(m-2.5,-set,m+2.5,0); } }
  // the coach house, off to one side
  for(const sd of h(5)<.5?[0,1]:[1,0]){ const w=est?13:9.5, x=sd?W+7:-7-w, y=dp*.45; if(!room(x,y,x+w,y+7.5)) continue; q.xt.push({r:[x,y,x+w,y+7.5],z:3.8,roof:'hip',rise:2.4,kind:'garage'}); take(x-1,y-6,x+w+1,y+8.5); poly(path('drive'),rect(x,y-5,x+w,y)); go([x+w/2,y-3],[x+w/2,-6],[lerp(x+w/2,m,.3),-4.4],[m,-4.4]); if(h(2)<.7) car(x+2.5,y-4.8); break; }
  { const y=-set+.9, S=[left(y)+.5]; for(const [x,w] of gates) S.push(x-w,x+w); S.push(right(y)-.5); for(let i=0;i<S.length;i+=2) if(S[i+1]>S[i]) strip('hedge',at(S[i],y),at(S[i+1],y),1.5); for(const e of [left,right]) strip('hedge',at(near(e,y),y),at(near(e,B-1),B-1),1.5); strip('hedge',at(near(left,B-1),B-1),at(near(right,B-1),B-1),1.5); for(const [x,w] of gates) for(const e of [-w,w]) poly(path('rim'),rect(x+e-.6,y-.6,x+e+.6,y+.6)); }
  if(B-dp>7){ poly(path('rim'),rect(W*.16,dp-.4,W*.84,dp+4.6)); take(W*.1,dp,W*.9,dp+5.6); for(let x=W*.2;x<W*.82;x+=4) bush(x,dp+5.2,.7); }
  const spots=(w,d)=>{ for(const y of [dp+8,dp+14,B-d-3,dp*.3]) for(const x of [W/2-w/2,left(y)+3,right(y)-w-3,W*.05,W*.95-w]) if(room(x,y,x+w,y+d,1.8)) return [x,y]; return null; };
  if(h(20)<(est?.8:.6)){ const w=est?14:11, d=est?6.5:5.4, z=spots(w+3,d+3); if(z){ pool(z[0]+1.5,z[1]+1.5,w,d); const y=z[1]+d+4; if(room(W/2-4,y,W/2+4,y+4.4)&&h(21)<.6){ q.xt.push({r:[W/2-4,y,W/2+4,y+4.4],z:3,roof:'hip',rise:1.4}); take(W/2-4.6,y-.6,W/2+4.6,y+5); } } }
  if(h(30)<(est?.62:.34)){ const turn=h(31)<.5, w=turn?33:17, d=turn?17:33, z=spots(w,d)||spots(d,w); if(z){ const s2=room(z[0],z[1],z[0]+w,z[1]+d,1)?[w,d]:[d,w], [a,b]=s2, [x,y]=z; poly(path('court'),rect(x,y,x+a,y+b)); take(x-.5,y-.5,x+a+.5,y+b+.5); const M=path('mark'), ln=(p,r,t,k)=>{ M.moveTo(...at(p,r)); M.lineTo(...at(t,k)); }, i=a>b, X=i?5:3, Yy=i?3:5; ln(x+X,y+Yy,x+a-X,y+Yy); ln(x+a-X,y+Yy,x+a-X,y+b-Yy); ln(x+a-X,y+b-Yy,x+X,y+b-Yy); ln(x+X,y+b-Yy,x+X,y+Yy); i?ln(x+a/2,y+2,x+a/2,y+b-2):ln(x+2,y+b/2,x+a-2,y+b/2); } }
  if(h(32)<(est?.85:.5)){ const w=est?17:12, z=spots(w,w); if(z){ const [x,y]=z, k=w/2-.9; for(const i of [0,1]) for(const j of [0,1]){ const a=x+i*(k+1.8), b=y+j*(k+1.8); poly(path('bed'),rect(a,b,a+k,b+k)); strip('hedge',at(a,b),at(a+k,b),.6); strip('hedge',at(a+k,b),at(a+k,b+k),.6); strip('hedge',at(a+k,b+k),at(a,b+k),.6); strip('hedge',at(a,b+k),at(a,b),.6); bush(a+k/2,b+k/2,.9); } disc('rim',x+w/2,y+w/2,1.5); disc('pool',x+w/2,y+w/2,1); take(x-1,y-1,x+w+1,y+w+1); } }
  const A=(right(B/2)-left(B/2))*(B+set), n=Math.min(90,Math.round(A/95*L.trees)); for(let i=0;i<n;i++){ const y=lerp(-set+3,B-3,hash2(q.sd%997,i,85)), e=hash2(q.sd%997,i,86), x=lerp(left(y)+2.5,right(y)-2.5,i%3?(e<.5?2*e*e:1-2*(1-e)*(1-e)):e), r=2+hash2(q.sd%997,i,87)*2.7; if(!taken.some(t=>x>t[0]-r*.8&&x<t[2]+r*.8&&y>t[1]-r*.8&&y<t[3]+r*.8)) plant(x,y,r,i&1); } }

/* ---- among the houses ----
   Suburbs have room for whole grounds: [street front, depth]. */
const SUBURB_LOTS={church:[48,44],school:[108,58],green:[54,46],market:[46,33],pump:[32,24],swim:[50,42]};
/* t: {w, D, ground(colour,points), put(shape,x,y,w,d,h,colour,colour), box4(x,y,w,d), tree(x,y,r), row(x0,y,x1,gap), cars(x,y,w,d), pick(list), line(a,b), R} */
function furnishHome(kind,t){ const {w,D,ground,put,box4,tree,row,cars,pick,line,R}=t, pave=(x,y,a,b)=>ground('#282c2d',box4(x,y,a,b)); if(kind!=='market'&&kind!=='pump') ground('#28362b');
  const edge=(gap=7)=>{ row(3,D-2,w-3,gap); for(let y=7;y<D-6;y+=gap){ tree(2,y); tree(w-2,y); } };
  switch(kind){
    case 'church': { /* white boards, red brick, fieldstone or the sixties, with its own parking beside it */
      const bf=pick(['whitechurch','whitechurch','brickchurch','brickchurch','brickchurch','fieldchurch','fieldchurch','modchurch','modchurch','modchurch']), f=FORMS[bf], k=Math.min(1,(D-6)/f.size[1]), a=f.size[0]*k, b=f.size[1]*k, x=4+a; put(bf,3,2.5,a,b,f.size[2]*k,bf==='brickchurch'?pick([f.c,'#6b4a3e','#7a5a48']):f.c,f.c2);
      pave(x+3,5,w-x-7,D-12); cars(x+4,6,w-x-9,D-14); if(D-b>12) put('block',4,D-9,Math.min(a,13),6,4.5,'#6a6458','#4d5355'); edge(); return true; }
    case 'school': { const a=Math.min(54,w*.5); pave(4,2,a+4,7); cars(6,2.4,a,5); put(R()<.6?'ell':'block',5,11,a,Math.min(24,D-16),6.5+R()*3,pick(['#6b4a3e','#75604a','#7a6a58']),'#4d5355'); if(D>38) put('field',w-42,8,37,D-13,.4,'#2f4a38','#a9ab9a'); else put('courts',w-34,5,26,D-10,.4,'#35474a','#a9ab9a'); if(D>50) put('courts',8,D-17,24,13,.4,'#4a3b35','#a9ab9a'); row(4,D-2,w-3,8); return true; }
    case 'green': line([2,2],[w-2,D-2]); line([w-2,2],[2,D-2]); ground('#4a4a40',box4(w/2-5,D/2-4,10,8)); ground('#5a4f3a',box4(6,D/2-5,11,10)); put('courts',w-19,D/2-9,14,18,.4,'#4a3b35','#a9ab9a'); for(let i=0;i<26;i++){ const x=2+R()*(w-4), y=2+R()*(D-4); if((y<D/2-10||y>D/2+10)&&Math.abs(Math.abs(x-w/2)/w-Math.abs(y-D/2)/D)>.06) tree(x,y,2+R()*2.2); } return true;
    case 'swim': pave(3,3,15,D-8); cars(4,4,13,D-10); ground('#5a5b52',box4(20,7,w-24,D-13)); ground('#47808a',box4(24,11,w-32,12)); ground('#47808a',box4(24,26,7,5)); put('block',20.5,D-11,w-25,5,3.6,'#75695a','#4d5355'); edge(6); return true;
    case 'market': ground('#282c2d'); put('store',1.5,D-15,w-3,14,6,pick(['#6a6458','#75695a','#5e5448']),'#565b59'); cars(3,3,w-6,D-20); row(3,1.6,w-3,9); return true; }
  return false; }

/* ---- along the main roads ----
   Gas stations, strip malls, movie theaters and the like, on the avenues that run through suburbs. They gather
   where two avenues meet and thin out between. An area with rs: share of its main roads they take, percent. */
const SHOPS_SHARE={ranch:46,house:40,twins:40,mansion:10,estate:7};
const shopShare=d=>(d.rs??SHOPS_SHARE[d.fab]??0)/100;
/* The places people drive across town for. They get first pick of the frontage. */
const SHOP_BIG=['depart','cinema','drivein','grocer','bowl','motel','dealer','strip'];
/* Some are few and far between: [share of neighborhoods that have one, metres between two on one road] */
const SHOP_RARE={firehouse:[.3,1500],funeral:[.35,1200],bank:[.7,600],depart:[.6,1200],cinema:[.6,1100],drivein:[.35,3000],bowl:[.5,1500],lockers:[.4,1200],nursery:[.5,900],motel:[.6,700],clinic:[.7,600],grocer:[1,450],dealer:[.8,350],strip:[1,160]};
/* [street front, depth, how common, how common among mansions] */
const SHOP_LOTS={ pump:[42,36,8,4], burger:[38,40,8,1], diner:[38,34,6,3], strip:[98,52,11,3], office:[50,40,8,8], autoshop:[38,32,6,0], bank:[38,36,5,6], grocer:[80,84,5,2], dealer:[74,52,4.5,0], motel:[76,58,4,0], cinema:[72,88,3,1.5], bowl:[62,66,2.5,0],
  depart:[126,112,3,1], lockers:[66,64,2,0], funeral:[46,44,2.5,2.5], nursery:[56,50,3,4], firehouse:[44,38,2,2], drivein:[128,116,1.2,0], clinic:[56,46,3,3] };
function shopsAlong(road,look,at,L,held,settle,spots){ const step=26, n=Math.floor(L/step); if(n<2) return; const P=Array.from({length:n+1},(_,i)=>at(Math.min(L,i*step))), meet=P.map(()=>0); let any=0;
  P.forEach((p,i)=>{ const d=look.districtAt(p[0],p[1]); if(!d||!isHome(d.fab)||siteKind(d)||!shopShare(d)) return; any=1; const q=P[Math.min(n,i+1)], r=P[Math.max(0,i-1)], ux=q[0]-r[0], uy=q[1]-r[1], l=Math.hypot(ux,uy)||1;
    for(const g of look.around(p[0],p[1],step)){ const o=g[4]; if(o.k!=='avenue'||o.id===road.id||o.st||segDist(p[0],p[1],g[0],g[1],g[2],g[3])>step) continue; const vx=g[2]-g[0], vy=g[3]-g[1]; if(Math.abs(ux*vy-uy*vx)/l/(Math.hypot(vx,vy)||1)>.45) meet[i]=1; } });
  if(!any) return; const last=spots.map(z=>z.kind).filter(k=>SHOP_LOTS[k]);
  /* how strongly this stretch draws trade, 0 to 1; where avenues cross every block, no one corner is special */
  const near=i=>{ let m=0, runs=0; for(let k=-9;k<=9;k++) if(meet[i+k]){ m=Math.max(m,1-Math.abs(k)/10); if(!meet[i+k-1]||k===-9) runs++; } return [m,Math.max(1,runs)]; };
  const wants=(p,t,d)=>{ const share=d&&isHome(d.fab)&&!siteKind(d)?shopShare(d):0; if(!share) return false; const [m,runs]=near(clamp(Math.round(t/step),0,n)), ease=1/(1+.45*(runs-1)); return .5+.62*noise(p[0]/330,p[1]/330,17)+.6*m*ease>=1-share*.98*(.45+.55*ease); };
  const placed=[], open=(k,p,t)=>{ const q=SHOP_RARE[k]; if(!q) return true; return hash2(Math.floor(p[0]/1100),Math.floor(p[1]/1100),61+Object.keys(SHOP_RARE).indexOf(k))<q[0]&&!placed.some(z=>z[0]===k&&Math.abs(z[1]-t)<q[1]); };
  const draw=(L,i,u)=>{ let v=u*L.reduce((a,k)=>a+SHOP_LOTS[k][i],0); for(const k of L){ v-=SHOP_LOTS[k][i]; if(v<0) return k; } return L[0]; };
  const tryLot=(k,p,d,side,t)=>{ const F=FABRICS[d.fab], room=d.mx?mixOf(d).room:F.d[1]+F.set, [w,D]=SHOP_LOTS[k], shallow=Math.min(D,Math.max(room,20)); if(t+w>L-4) return null;
    const put=settle({x:p[0],y:p[1],kind:k,shop:1,u:hash2(Math.round(p[0]*3),Math.round(p[1]*3),44),d},side,t+w/2,w,D>shallow+4?[D,D*.88]:[shallow],shallow,room,1,[0,9]); if(put){ last.push(k); placed.push([k,t]); } return put; };
  for(const big of [1,0]) for(const side of [1,-1]){ let t=8; while(t<L-30){ const p=at(t), d=look.districtAt(p[0],p[1]), u=hash2(Math.round(p[0]),Math.round(p[1]),side+43+big*7); if(!wants(p,t,d)){ t+=22; continue; }
      const i=['mansion','estate'].includes(d.fab)?3:2, far=last.slice(big?-2:-4); let pool=Object.keys(SHOP_LOTS).filter(k=>SHOP_BIG.includes(k)===!!big&&SHOP_LOTS[k][i]&&!far.includes(k)&&open(k,p,t)), put=null;
      for(let n=big?3:2;n&&pool.length&&!put;n--){ const k=draw(pool,i,(u*(97**n))%1); put=tryLot(k,p,d,side,t); pool=pool.filter(q=>q!==k&&SHOP_LOTS[q][0]<=SHOP_LOTS[k][0]); }
      t=put?put[1]+3+u*5+(big?70+u*160:0):t+(big?31:17); } } }
/* a shop with its car park; y runs back from the street */
function furnishShop(kind,t){ const {w,D,ground,put,box4,tree,row,cars,pick,line,R}=t, wall=['#75695a','#6a6458','#7a5a4a','#8b7f6a','#6f6a62','#7f7c70'], hue=['#a0483a','#3f6a7a','#a08a45','#4b7a5f','#7a5568'], c=pick(wall), c2=pick(hue), sign=(x=4,h=9+R()*4)=>put('totem',x,1.8,5,1.6,h,'#6d6f6b',c2), rear=(gap=8)=>row(3,D-1.8,w-3,gap); ground('#292d2e');
  const verge=()=>{ ground('#28362b',box4(0,0,w,1.4)); for(let x=9;x<w-6;x+=13) if(R()<.6) tree(x,1.5,1.5); };
  switch(kind){
    case 'pump': put('pump',5,5,24,14,5.5,'#6a6458',c2); put('store',8,D-12,w-16,10,4.6,c,'#565b59'); cars(w-9,8,6,12); sign(w-7); rear(); break;
    case 'burger': verge(); if(t.cup) put('cafe',w/2-8,D-23,16,16,8,FORMS.cafe.c,t.cup); else if(t.roadside){ const f=FORMS[t.roadside], [a,b]=f.size, k=Math.min(1,(D-19)/b); put(t.roadside,(w-a*k)/2,D-7.5-b*k,a*k,b*k,f.size[2]*k,f.c,f.c2); } else put('burger',w/2-9,D-22,18,14,6,c,pick(['#a0483a','#a08a45','#8a4a3a'])); cars(3,4,w-14,5); cars(3,D-6,w-6,4.8); sign(w-8); break;
    case 'diner': put('diner',5,8,24,8,5,'#9aa0a0',c2); put('block',9,16,16,6,4,'#77756a','#565b59'); cars(3,D-10,w-6,8); cars(31,6,6,12); sign(w-7,12); break;
    case 'strip': verge(); put('strip',3,D-21,w-6,17,6.5,c,'#565b59'); cars(4,4,w-8,D-28); sign(w/2-2); break;
    case 'office': verge(); put(R()<.5?'ell':'block',5,D-24,w-10,18,7+Math.floor(R()*3)*3.4,pick(['#6b4a3c','#75705f','#5f676a']),'#4d5355'); cars(4,4,w-8,D-30); rear(); break;
    case 'clinic': verge(); put('block',4,D-22,w*.56,18,8,'#85806f','#5c6361'); put('block',w*.6,D-17,w*.34,13,5,'#7f7c70','#4d5355'); cars(4,4,w-8,D-28); sign(4,6); break;
    case 'autoshop': put('autoshop',4,D-16,26,13,6,c,'#4d5355'); cars(3,3,w-10,D-21); put('heap',w-7,D-9,5,5,1.5,'#1d1e1f','#26282a'); sign(w-7,8); break;
    case 'bank': verge(); ground('#28362b',box4(2,2,w-4,8)); put('bank',5,10,17,21,13,'#a39a80',FORMS.bank.c2); cars(26,10,9,D-14); rear(6); break;
    case 'grocer': verge(); put('grocer',12,D-44,56,38,10,c,'#6f7a7a'); cars(4,4,w-8,D-50); sign(4,12); break;
    case 'depart': verge(); put('depart',22,D-60,82,52,17,pick(['#8d7d64','#7f7c70','#7a5a4a']),'#4d5a60'); cars(5,4,w-10,D-68); cars(4,D-56,14,48); cars(w-19,D-56,14,48); for(let y=14;y<D-70;y+=16) for(let x=16;x<w-8;x+=27) tree(x,y,1.7); sign(4,14); rear(9); break;
    case 'cinema': put('cinema',18,D-58,36,50,17,pick(['#7a5a4a','#8d7d64','#5f5a60']),pick(['#a0483a','#3f6a7a','#a08a45'])); cars(4,4,w-8,D-68); cars(3,D-54,11,46); sign(4,13); break;
    case 'drivein': ground('#33322d'); put('drivein',w/2-20,D-12,40,7,21,'#cfcab8','#5b5550'); put('block',w/2-7,30,14,8,3.6,c,'#565b59'); for(let y=12;y<D-26;y+=10.5){ if(y>25&&y<38){ cars(8,y,w/2-20,4.8); cars(w/2+12,y,w/2-20,4.8); } else cars(8,y,w-16,4.8); } for(let y=6;y<D-3;y+=6){ tree(2,y,2.4); tree(w-2,y,2.4); } put('hall',w/2+14,2,7,5,3.4,c2,'#565b59'); sign(5,12); rear(6); break;
    case 'bowl': put('bowl',8,D-44,46,38,11,c,c2); cars(4,4,w-8,D-51); rear(); break;
    case 'motel': put('motel',5,D-46,64,40,7,pick(['#8b7f6a','#7f8482','#8a6a5a']),c2); ground('#28362b',box4(26,D-30,36,14)); ground('#5a5b52',box4(33,D-29,22,11)); ground('#47808a',box4(36,D-27,16,7)); cars(18,4,w-22,5); cars(18,D-42,w-24,5); sign(6,13); break;
    case 'dealer': put('dealer',18,D-26,38,21,7,'#7f8482','#b9b4a4'); for(let y=3;y<D-30;y+=6.4) cars(4,y,w-8,4.6); cars(3,D-25,12,20); cars(w-15,D-25,12,20); line([2,1.5],[w-2,1.5]); sign(w-7,12); break;
    case 'lockers': for(let y=8;y<D-9;y+=16) put('lockers',5,y,w-10,8,3.4,'#77756a',c2); put('block',4,1.5,9,5,3.6,c,'#565b59'); break;
    case 'funeral': ground('#28362b'); ground('#292d2e',box4(4,D-18,w-8,16)); put('manor',7,8,30,16,10,'#8b8674','#3b4246'); cars(6,D-16,w-12,12); line([w/2,0],[w/2,8]); for(const x of [4,12,w-12,w-4]) tree(x,4,2.4); rear(6); break;
    case 'nursery': ground('#2c3029'); put('green',3,D-33,33,31,9,FORMS.green.c,FORMS.green.c2); put('hall',38,D-20,14,12,6,c,'#4b6a60'); cars(4,3,w-8,5); for(let y=11;y<D-32;y+=3) row(5,y,w-5,2.6); break;
    case 'firehouse': ground('#33373a',box4(4,0,30,12)); put('firehouse',6,10,26,22,15,'#7a4236','#a39a80'); cars(w-9,8,6,D-14); tree(w-4,3); break;
  } }
