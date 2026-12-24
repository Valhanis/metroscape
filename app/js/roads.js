/* How roads meet: rounded corners and tapers where widths change (drawing
   only), exits and interchanges for highways, and tidying of loose ends.
   A ramp is a narrow road with rp:1 (rp:2 passes over the highway). Ramps made
   here carry by:'~r|highway id' until someone edits them. */
'use strict';

const EXITS = { none:'No exits', main:'At main roads' };
const wide = it => (it.w||KINDS[it.k].w)/2;
/* The point and heading a given way along a line. */
function pointAt(p, t){ let L=0; for(let i=1;i<p.length;i++){ const d=dist(p[i-1],p[i]); if(d<.01) continue; if(L+d>=t||i===p.length-1){ const f=clamp((t-L)/d,0,1); return {x:lerp(p[i-1][0],p[i][0],f),y:lerp(p[i-1][1],p[i][1],f),ux:(p[i][0]-p[i-1][0])/d,uy:(p[i][1]-p[i-1][1])/d}; } L+=d; } return {x:p[0][0],y:p[0][1],ux:1,uy:0}; }
function crossAt(a,b,c,d){ const rx=b[0]-a[0],ry=b[1]-a[1],sx=d[0]-c[0],sy=d[1]-c[1],z=rx*sy-ry*sx; if(Math.abs(z)<1e-9) return null; const t=((c[0]-a[0])*sy-(c[1]-a[1])*sx)/z,w=((c[0]-a[0])*ry-(c[1]-a[1])*rx)/z; return t>=0&&t<=1&&w>=0&&w<=1?[t,w]:null; }

/* ---- exits ---- */
function exitsFor(h, items, ground){
  const P=path(h), L=pathLen(P), hw=wide(h), out=[], up=h.st==='raised'?{st:'raised'}:{}, taken=[]; if(L<200) return out;
  const near=[...items.values()].filter(i=>i.id!==h.id&&isRoad(i.k)&&!i.rp&&!i.gm&&boxHit(box(i),box(h),900)), look=new Lookup([...items.values()].filter(i=>['water','land'].includes(i.k)),ground);
  const off=(t,o)=>{ const q=pointAt(P,t); return [q.x-q.uy*o,q.y+q.ux*o]; };
  const ramp=(pts,w,over)=>{ if(pts.some(q=>look.wet(q[0],q[1]))) return false; out.push({k:'street',rp:over?2:1,w,s:1,nb:1,...(over==='deck'?{}:{ow:1}),...up,p:(over==='deck'?pts:driven(pts)).map(q=>[r1(q[0]),r1(q[1])])}); return true; };
  const ends=[P[0],P[P.length-1]], dry=l=>!l.some(p=>p.some(q=>look.wet(q[0],q[1])));
  /* Traffic keeps right. Every ramp leaves and joins on the right of the lanes it serves, which settles which way it runs:
     its points are stored in the order it is driven. */
  const driven=p=>{ const a=along(P,...p[0]), b=along(P,...p[p.length-1]), out=a.d>b.d, l=out?[...p].reverse():p, m=along(P,...l[0]), n=along(P,...l[1]), q=pointAt(P,m.t), right=(l[0][0]-q.x)*-q.uy+(l[0][1]-q.y)*q.ux>0; return right===n.t>m.t?l:[...l].reverse(); };
  // another highway that crosses: a cloverleaf, with this one carried over the top. Only one of the two makes it.
  for(const o of near){ if(o.k!=='highway'||isCrossing(o)&&isCrossing(h)) continue; const Q=path(o), QL=pathLen(Q), ow=wide(o); let l=0;
    for(let i=1;i<P.length;i++){ const d=dist(P[i-1],P[i]); let m=0; for(let j=1;j<Q.length;j++){ const e=dist(Q[j-1],Q[j]), c=crossAt(P[i-1],P[i],Q[j-1],Q[j]); if(c){ const t=l+c[0]*d, u=m+c[1]*e; if(t<200||t>L-200||u<200||u>QL-200||taken.some(q=>q[2]&&Math.abs(q[0]-t)<300)) continue; taken.push([t,560,1]); if(o.ex&&!isCrossing(o)&&o.id<h.id) continue;
        const A=pointAt(P,t), B=pointAt(Q,u), sin=Math.abs(A.ux*B.uy-A.uy*B.ux), flip=(A.ux*B.uy-A.uy*B.ux)>0?1:-1, room=[Math.min(t,L-t),Math.min(u,QL-u)]; if(sin<.5) continue; const k=Math.min(1,Math.min(...room)/400), before=out.length;
        const onP=(x,y,s1,s2)=>{ const q=pointAt(P,t+s1*x); return [q.x-q.uy*y*s2*flip,q.y+q.ux*y*s2*flip]; }, onQ=(x,y,s1,s2)=>{ const q=pointAt(Q,u+s2*y); return [q.x+q.uy*x*s1*flip,q.y-q.ux*x*s1*flip]; }, mid=(x,y,s1,s2)=>[A.x+A.ux*s1*x+B.ux*s2*y,A.y+A.uy*s1*x+B.uy*s2*y];
        for(const s1 of [1,-1]) for(const s2 of [1,-1]){ const cos=(A.ux*B.ux+A.uy*B.uy)*s1*s2, D=128*k*(1+Math.max(0,-cos)*.2);
          ramp([onP(370*k,hw-5,s1,s2),onP(255*k,hw+9,s1,s2),mid(D,D,s1,s2),onQ(ow+9,255*k,s1,s2),onQ(ow-5,370*k,s1,s2)],10);
          const r=46*k, z=r+hw+3, ring=[]; for(let a=0;a<=9;a++){ const f=-Math.PI/2+a/9*Math.PI*1.5; ring.push(mid(z+Math.cos(f)*r,z+Math.sin(f)*r,s1,s2)); } ramp([onP(10*k,hw-4,s1,s2),onP(z*.62,hw+1,s1,s2),...ring,onQ(ow+1,z*.62,s1,s2),onQ(ow-4,10*k,s1,s2)],8); }
        const span=[]; for(let x=-ow-34;x<=ow+34.1;x+=(ow*2+68)/6) span.push([r1(pointAt(P,t+x).x),r1(pointAt(P,t+x).y)]); if(!h.st&&out.length>before) out.push({k:'highway',rp:2,w:hw*2,nb:1,p:span}); } m+=e; } l+=d; } }
  // another highway that stops just short of this one: a directional T. The right turns stay low and the left turns fly over.
  for(const o of near){ if(o.k!=='highway') continue; const Q=path(o), QL=pathLen(Q);
    for(const e of [0,1]){ const E=e?Q[Q.length-1]:Q[0], a=along(P,E[0],E[1]); if(a.d>420||a.t<330||a.t>L-330||QL<120) continue; const c=pointAt(P,a.t), side=(E[0]-c.x)*-c.uy+(E[1]-c.y)*c.ux>0?1:-1, back=d=>pointAt(Q,e?QL-d:d), B=back(0), dir=e?1:-1, fx=B.ux*dir, fy=B.uy*dir, ow=wide(o);
      for(const s of [1,-1]){ const lean=(c.ux*s*-fy+c.uy*s*fx)>0?1:-1, st=(d,k)=>{ const q=back(d); return [q.x-q.uy*dir*lean*k,q.y+q.ux*dir*lean*k]; }, g=Math.max(60,a.d);
        ramp([st(110,ow-4),st(10,ow-1),off(a.t+s*(70+g*.2),side*(hw+g*.42)),off(a.t+s*(165+g*.3),side*(hw+g*.1+8)),off(a.t+s*(290+g*.4),side*(hw-4))],10);
        // a left turn uses the other half of the road that ends here, so nobody meets oncoming traffic
        ramp([st(90,-ow*.45),st(0,-ow*.45),off(a.t-s*6,side*(hw+g*.36)),off(a.t+s*16,0),off(a.t+s*68,-side*(hw+30)),off(a.t+s*160,-side*(hw+31)),off(a.t+s*255,-side*(hw+10)),off(a.t+s*360,-side*(hw-4))],9,true); }
      taken.push([a.t,650]); } }
  // where the highway itself runs out: it splits and comes down to the nearest main road
  ends.forEach((E,e)=>{ if(near.some(o=>(o.k==='highway'||isCrossing(o))&&along(path(o),E[0],E[1]).d<60)){ taken.push([e?L:0,320]); return; } if(near.some(o=>o.k==='highway'&&along(path(o),E[0],E[1]).d<420)){ taken.push([e?L:0,200]); return; }
    const q=pointAt(P,e?L:0), fx=e?q.ux:-q.ux, fy=e?q.uy:-q.uy; let hit=null; for(const k of ['avenue','street']){ const far=k==='avenue'?750:300; for(const o of near){ if(o.k!==k||o.st) continue; const O=path(o); for(let i=1;i<O.length;i++){ const c=crossAt([E[0]+fx*60,E[1]+fy*60],[E[0]+fx*far,E[1]+fy*far],O[i-1],O[i]); if(c){ const d=60+c[0]*(far-60), l=dist(O[i-1],O[i])||1; if(!hit||d<hit.d) hit={d,vx:(O[i][0]-O[i-1][0])/l,vy:(O[i][1]-O[i-1][1])/l,w:wide(o)}; } } } if(hit) break; }
    if(hit&&Math.abs(fx*hit.vy-fy*hit.vx)>.5){ const X=[E[0]+fx*hit.d,E[1]+fy*hit.d]; for(const s of [1,-1]){ const n=(hit.vx*-fy+hit.vy*fx)>0?s:-s, side=[-fy*s,fx*s], at=(f,o)=>[E[0]+fx*f+side[0]*o,E[1]+fy*f+side[1]*o], z=Math.min(150,hit.d*.55); ramp([at(-70,hw-6),at(0,hw-6),at(hit.d*.4,hw+4),at(hit.d*.72,hw+z*.45),[X[0]+hit.vx*n*(z+hw)-fx*(hit.w-2),X[1]+hit.vy*n*(z+hw)-fy*(hit.w-2)]],11); } }
    taken.push([e?L:0,420]); });
  // main roads it crosses on the way
  const at=[]; for(const o of near){ if(o.k!=='avenue'||o.st) continue; const O=path(o); let l=0; for(let i=1;i<P.length;i++){ const d=dist(P[i-1],P[i]); if(boxHit(box(o),boxOf([P[i-1],P[i]]),1)) for(let j=1;j<O.length;j++){ const c=crossAt(P[i-1],P[i],O[j-1],O[j]); if(!c) continue; const m=dist(O[j-1],O[j])||1; at.push({t:l+c[0]*d,o,vx:(O[j][0]-O[j-1][0])/m,vy:(O[j][1]-O[j-1][1])/m,l:pathLen(O)}); } l+=d; } }
  // of those, the ones that stop here instead of passing through, whether they end on it, a few steps past it or just short
  for(const c of at){ const O=path(c.o), OL=pathLen(O), u=along(O,...(q=>[q.x,q.y])(pointAt(P,c.t))).t; if(Math.min(u,OL-u)<hw+75&&OL>Math.min(u,OL-u)*2+60) c.end=u>OL/2?1:0; }
  for(const o of near){ if(o.k!=='avenue'||o.st||at.some(c=>c.o===o&&c.end!==undefined)) continue; const O=path(o), OL=pathLen(O); if(OL<120) continue; for(const e of [0,1]){ const E=e?O[O.length-1]:O[0], a=along(P,E[0],E[1]); if(a.d>hw+75||a.t<5||a.t>L-5||at.some(c=>c.o===o&&Math.abs(c.t-a.t)<200)) continue; const b=pointAt(O,e?OL-1:1), s=e?1:-1, f=pointAt(P,a.t), x=Math.abs(b.ux*f.uy-b.uy*f.ux), run=a.d<1||x<.3?0:a.d*(b.ux*f.ux+b.uy*f.uy)*s/x; if(((E[0]-f.x)*b.ux+(E[1]-f.y)*b.uy)*s>1) continue; at.push({t:clamp(a.t+run,0,L),vx:b.ux*s,vy:b.uy*s,o,l:OL,end:e}); } }
  // two that end at the same spot from opposite sides are one road passing underneath
  const from=c=>{ const O=path(c.o), OL=pathLen(O), b=pointAt(O,c.end?Math.max(0,OL-hw-140):Math.min(OL,hw+140)), q=pointAt(P,c.t); return (b.x-q.x)*-q.uy+(b.y-q.y)*q.ux>0?1:-1; }, slant=c=>{ const q=pointAt(P,c.t); return Math.abs(q.ux*c.vy-q.uy*c.vx); };
  for(const c of at) if(c.end!==undefined&&!c.pair&&slant(c)>=.6){ const d=at.find(d=>d!==c&&d.o!==c.o&&d.end!==undefined&&!d.pair&&Math.abs(d.t-c.t)<70&&slant(d)>=.6&&from(d)!==from(c)); if(d){ c.pair={[from(c)]:c,[from(d)]:d}; d.pair=c.pair; } }
  at.sort((a,b)=>b.l*(b.o.n?1.5:1)-a.l*(a.o.n?1.5:1));
  for(const c of at){ if(taken.some(([t,d])=>Math.abs(t-c.t)<d+(d>=700?0:260))) continue; const q=pointAt(P,c.t), sin=Math.abs(q.ux*c.vy-q.uy*c.vx); if(sin<(c.pair?.6:c.end===undefined?.7:.42)) continue; const aw=wide(c.o); let any=0;
    if(c.end!==undefined&&!c.pair){ if(c.t<330||c.t>L-330) continue; // it ends here: a trumpet. One bridge, a loop on one side of it, and a wide turn wrapped round the loop.
      const O=path(c.o), OL=pathLen(O), back=pointAt(O,c.end?Math.max(0,OL-hw-140):Math.min(OL,hw+140)), side=(back.x-q.x)*-q.uy+(back.y-q.y)*q.ux>0?1:-1, E=c.end?O[O.length-1]:O[0], gap=along(P,E[0],E[1]).d, own=((E[0]-q.x)*-q.uy+(E[1]-q.y)*q.ux)*side>0?gap:-gap;
      // a point on the road itself, y out from the middle of the highway, and x across it towards s
      const on=(y,x)=>{ const w=c.end?OL-(y/sin-own/sin):y/sin-own/sin, r=pointAt(O,clamp(w,0,OL)), n=(-r.uy*q.ux+r.ux*q.uy)>0?1:-1, k=w<0?w:w>OL?w-OL:0; return [r.x+r.ux*k-r.uy*n*x,r.y+r.uy*k+r.ux*n*x]; }, lean=((on(hw+90,0)[0]-q.x)*q.ux+(on(hw+90,0)[1]-q.y)*q.uy)/(hw+90), m=clamp(lean,-.6,.6), straight=clamp(-m,-.5,.5);
      const lay=(v,R)=>{ // v: the side of the bridge the loop goes on, along the highway. (x,y): from the far end of the bridge towards v, and beyond the highway
        const x0=-m*hw+straight*hw*.8, far=(x,y)=>off(c.t+x0+v*x,-side*y), cx=R+aw-3, cy=hw+R+5, out=cx+R+24, wx=(out+aw-4)/2, wc=(out-aw+4)/2, wy=R+25, ring=a=>[cx+Math.cos(a)*R,cy+Math.sin(a)*R], wrap=a=>[wc+Math.cos(a)*wx,cy+Math.sin(a)*wy], A=Math.PI, l=[];
        l.push([[on(hw+74,0),on(hw+30,0),on(4,0),far(0,hw+12),far(0,cy-6)],aw*2-2,'deck']);
        l.push([[far(aw-4,cy-12),...[1,.8,.6,.4,.2,0,-.2,-.36].map(a=>far(...ring(a*A))),far(cx*.62,hw+3),far(-12,hw-2.5),far(-95,hw-4.5)],9]);
        l.push([[far(4-aw,cy-12),...[.92,.76,.6,.45,.31,.18].map(a=>far(...wrap(a*A))),far(out+18,cy-4),far(out+62,hw+23),far(out+128,hw+7),far(out+225,hw-4.5)],9]);
        for(const s of [1,-1]){ const z=s*m>0?s*m*90:0; l.push([[off(c.t+s*(310+z),side*(hw-4.5)),off(c.t+s*(220+z),side*(hw+8)),off(c.t+s*(125+z),side*(hw+34)),off(c.t+s*(66+z),side*(hw+70)),on(hw+128,s*(aw-1)),on(hw+185,s*(aw-3.5))],9]); }
        return l; };
      // the side with fewer streets in the way, and a tighter loop if a wide one won't fit
      let best=null; for(const R of [52,40]) for(const v of [side,-side]){ if(c.t+v*(R*2+340)>L||c.t+v*(R*2+340)<0) continue; const l=lay(v,R); if(!dry(l.map(q=>q[0]))) continue; const cost=(R<50?6:0)+l.slice(1,3).reduce((n,q)=>n+q[0].filter(z=>near.some(o=>o!==c.o&&o.st!=='tunnel'&&boxHit(box(o),[...z,...z],20)&&nearest(z[0],z[1],path(o)).d<wide(o)+8)).length,0); if(!best||cost<best.cost) best={cost,l}; }
      if(best) for(const [p,w,over] of best.l) if(ramp(p,w,over)) any=1;
      if(any) taken.push([c.t,800]); continue; }
    for(const s of [1,-1]) for(const side of [1,-1]){ if(c.t+s*310<0||c.t+s*310>L) continue; const u=c.pair?c.pair[side]:c, b=pointAt(P,u.t), reach=(hw+44)/slant(u), n=(u.vx*-q.uy+u.vy*q.ux)>0?side:-side, end=[b.x+u.vx*n*reach+q.ux*s*(wide(u.o)-2),b.y+u.vy*n*reach+q.uy*s*(wide(u.o)-2)];
      if(ramp([off(c.t+s*300,side*(hw-4.5)),off(c.t+s*210,side*(hw+8)),off(c.t+s*110,side*(hw+36)),[end[0]+q.ux*s*28,end[1]+q.uy*s*28],end],9)) any=1; }
    if(any) taken.push([c.t,800]); }
  return out.map(o=>({...o,by:'~r|'+h.id}));
}

/* ---- route signs ---- */
const SIGNS={ '':'From its name', none:'Name only', inter:'Interstate shield', us:'US highway shield', state:'State route circle' };
/* What sign a road wears: {k, n, only}. A name such as I-76, US 30 or Route 55
   is enough; sg picks one by hand and rn is the number on it. */
const _sign=new WeakMap();
function signOf(it){ if(it.sg==='none'||isCrossing(it)&&!it.sg) return null; if(_sign.has(it)) return _sign.get(it); const n=it.n||''; let k='', num='', m;
  if(m=/\b(?:I|Interstate)[- ]?(\d{1,3}[A-Z]?)\b/.exec(n)) k='inter'; else if(m=/\bU\.?S\.?(?: (?:Highway|Hwy|Route|Rte))?[-. ]*(\d{1,3}[A-Z]?)\b/i.exec(n)) k='us'; else if(m=/\b(?:State (?:Route|Highway)|Highway|Hwy|Route|Rte|SR|NJ)\.?[- ]*(\d{1,3}[A-Z]?)\b/i.exec(n)) k='state';
  if(m) num=m[1]; const rest=m?n.replace(m[0],'').replace(/[()\s,/–-]+/g,''):n; if(it.sg) k=it.sg; if(it.rn) num=String(it.rn).trim().slice(0,4); if(!k&&it.rn) k='state'; const r=k&&num?{k,n:num.toUpperCase(),only:!rest}:null; _sign.set(it,r); return r; }
const signWide=(q,h)=>h*(q.k==='state'?Math.max(1,.62+q.n.length*.2):q.n.length>2?1.22:1.02);
/* Drawn upright, muted to suit the dark map */
function drawSign(g,q,x,y,h){ const w=signWide(q,h)/2, t=h/2, shield=e=>{ const a=w+e,b=t+e; g.beginPath(); g.moveTo(x-a*.72,y-b); g.quadraticCurveTo(x-a*.36,y-b*.78,x,y-b*.98); g.quadraticCurveTo(x+a*.36,y-b*.78,x+a*.72,y-b); g.quadraticCurveTo(x+a*.8,y-b*.72,x+a*.98,y-b*.55); g.bezierCurveTo(x+a*.78,y-b*.1,x+a*1.16,y+b*.12,x+a*.86,y+b*.5); g.quadraticCurveTo(x+a*.6,y+b*.82,x,y+b*1.04); g.quadraticCurveTo(x-a*.6,y+b*.82,x-a*.86,y+b*.5); g.bezierCurveTo(x-a*1.16,y+b*.12,x-a*.78,y-b*.1,x-a*.98,y-b*.55); g.quadraticCurveTo(x-a*.8,y-b*.72,x-a*.72,y-b); g.closePath(); };
  g.save(); let ink='#14181a', dy=0, px=h*.56; if(q.k==='state'){ const o=e=>{ g.beginPath(); g.ellipse(x,y,w+e,t+e,0,0,7); }; g.fillStyle='#0d1112'; o(1.6); g.fill(); g.fillStyle='#ddd6c0'; o(-.8); g.fill(); px=h*.6; }
  else { g.fillStyle=q.k==='us'?'#0d1112':'#e2dcc8'; shield(1.5); if(q.k==='inter'){ g.shadowColor='#000'; g.shadowBlur=4; } g.fill(); g.shadowBlur=0; g.shadowColor='transparent'; g.fillStyle=q.k==='us'?'#ddd6c0':'#2d4a6d'; shield(-.4); g.fill(); if(q.k==='inter'){ g.save(); shield(-.4); g.clip(); g.fillStyle='#96382f'; g.fillRect(x-w*1.2,y-t*1.1,w*2.4,h*.3); g.fillStyle='#e2dcc8'; g.fillRect(x-w*1.2,y-t*1.1+h*.3,w*2.4,Math.max(.8,h*.045)); g.restore(); ink='#f2eddc'; dy=h*.13; } else dy=h*.02; }
  g.fillStyle=ink; g.textAlign='center'; g.textBaseline='middle'; g.letterSpacing='0px'; g.font=`700 ${px*(q.n.length>3?.8:1)}px ${FONTS.street}`; g.fillText(q.n,x,y+dy+.5); g.restore(); }

/* ---- corners ---- */
/* Every place where ground-level roads meet, and the arms that leave it. */
/* the part of a line between two distances along it, either way round */
function portion(p,a,b){ const back=a>b; if(back) [a,b]=[b,a]; const s=pointAt(p,a), e=pointAt(p,b), q=[[s.x,s.y]]; let l=0; for(let i=1;i<p.length-1;i++){ l+=dist(p[i-1],p[i]); if(l>a+.3&&l<b-.3) q.push(p[i]); } if(b-a>.3) q.push([e.x,e.y]); return back?q.reverse():q; }
/* a line running alongside another, d to its left; d may change along the way: d(i) */
function beside(p,d){ return p.map((c,i)=>{ const a=p[Math.max(0,i-1)],b=p[Math.min(p.length-1,i+1)], u=dist(a,c)||1, v=dist(c,b)||1; let x=(i?(c[0]-a[0])/u:0)+(i<p.length-1?(b[0]-c[0])/v:0), y=(i?(c[1]-a[1])/u:0)+(i<p.length-1?(b[1]-c[1])/v:0); const l=Math.hypot(x,y)||1, k=(typeof d==='function'?d(i):d)*(i&&i<p.length-1?Math.min(1.4,2/l):1); return [c[0]-y/l*k,c[1]+x/l*k]; }); }

/* How bridges, raised roads and ramps run into the roads they meet. For each
   end: the road it joins, how far the two overlap, and over what length the
   colour (and the width, where one road carries straight on as another) should
   change. For each side: the stretches of kerb left once the openings are cut. */
class Merges {
  constructor(items){ this.items=items; this.e=new Map(); this.k=new Map(); this.list=null; }
  drop(boxes){ this.list=null; for(const [c,m] of [[this.e,40],[this.k,120]]) for(const [id,q] of c) if(this.items.get(id)!==q.it||boxes.some(b=>boxHit(box(q.it),b,m))) c.delete(id); }
  roads(){ return this.list||(this.list=[...this.items.values()].filter(i=>isRoad(i.k)&&!i.un&&i.st!=='tunnel')); }
  ends(it){ let r=this.e.get(it.id); if(r&&r.it===it) return r; const p=path(it), L=pathLen(p), hw=wide(it); r={it,L,hw,a:null,b:null}; this.e.set(it.id,r); if(L<6) return r; const near=this.roads().filter(o=>o!==it&&(o.gm?it.gm:true)&&boxHit(box(o),box(it),26));
    for(const e of [0,1]){ const E=pointAt(p,e?L:0), s=e?1:-1, ux=E.ux*s, uy=E.uy*s; let best=null;
      for(const o of near){ if(o.k==='alley'||!boxHit(box(o),[E.x,E.y,E.x,E.y],26)) continue; const q=path(o), hh=wide(o), n=nearest(E.x,E.y,q); if(n.d>hh+(it.rp&&o.k==='avenue'?7:3)) continue; const z=q.length-1, t0=dist(q[0],[E.x,E.y])<14, t1=dist(q[z],[E.x,E.y])<14, al=Math.abs(Math.cos(n.ang)*ux+Math.sin(n.ang)*uy);
        const u=t0?pointAt(q,3):t1?pointAt(q,Math.max(0,pathLen(q)-3)):null, on=u?(t0?1:-1)*(u.ux*ux+u.uy*uy):0, tip=!!u&&on>.7; const sq=!tip&&al<.55; if(!it.rp&&!tip&&(!sq||o.rp||it.k==='highway')) continue;
        const score=(tip?3:0)+KINDS[o.k].rank+(o.rp===1?-3:0)+(it.rp&&o.st&&!o.rp?.5:0)+al-(it.rp&&o.k==='street'?2:0); if(!best||score>best.score) best={o,hh,tip,sq,u,score,al,d:n.d,q}; }
      if(!best) continue; const {o,hh,tip,q,u,sq}=best; let over=sq?Math.min(L*.3,Math.max(0,hh-best.d)):0; if(!tip&&best.al>=.55) for(const top=Math.min(L*.5,240);over<top;over+=4){ const c=pointAt(p,e?L-over:over); if(nearest(c.x,c.y,q).d>hh+hw-.5) break; }
      const len=Math.min(L*.48,tip?70:over+(o.k==='highway'?55:45)), w=tip&&!o.rp&&!it.rp&&Math.abs(hh-hw)>.7?hh:null; r[e?'b':'a']={o,hh,tip,ext:it.rp&&!tip&&o.k!=='highway'&&!o.rp&&best.d>hh-3?Math.min(16,(best.d-hh+4)/Math.max(.3,Math.sqrt(1-Math.min(1,best.al**2)))):0,flare:it.rp&&!tip&&o.k!=='highway'&&!o.rp&&(sq||best.d>hh-3)?1:0,slim:!sq&&!tip&&best.d+hw-hh>.2?Math.min(hw*.9,best.d+hw-hh+.3):0,over,len,w,u,keep:tip?0:Math.min(.7,over*.65/len),at:[E.x,E.y],q}; }
    return r; }
  /* a highway that splits into ramps where it ends: the pointed bit of road between them */
  noses(it){ const r=this.ends(it); if(r.n) return r.n; r.n=[]; const p=path(it); for(const e of [0,1]){ const E=pointAt(p,e?r.L:0), s=e?1:-1, x=E.ux*s, y=E.uy*s, z=e?r.b:r.a; if(z&&z.tip) continue; const l=this.roads().filter(o=>o.ow&&boxHit(box(o),[E.x,E.y,E.x,E.y],40)&&nearest(E.x,E.y,path(o)).d<r.hw+2&&[path(o)[0],path(o)[path(o).length-1]].some(q=>{ const d=(q[0]-E.x)*x+(q[1]-E.y)*y; return d<8&&d>-140&&dist(q,[E.x,E.y])<150; })); if(l.length<2) continue;
      const at=(d,w)=>[E.x+x*d-y*w,E.y+y*d+x*w]; r.n.push([at(-2,r.hw*.8),at(0,r.hw*.8),at(46,.4),at(46,-.4),at(0,-r.hw*.8),at(-2,-r.hw*.8)]); } return r.n; }
  kerbs(it){ let r=this.k.get(it.id); if(r&&r.it===it) return r; const me=this.ends(it), {L,hw}=me, p=path(it), cuts=[], n=Math.max(2,Math.ceil(L/(me.a&&me.a.flare||me.b&&me.b.flare?2:6))), P=[]; for(let i=0;i<=n;i++){ const q=pointAt(p,L*i/n); P.push([q.x,q.y]); }
    for(const [z,e] of [[me.a,0],[me.b,1]]) if(z&&!z.tip&&z.o.k!=='street') cuts.push({q:z.q,w:z.hh+1.3,from:e?L-z.over-24:0,to:e?L:z.over+24});
    for(const o of this.roads()){ if(o===it||!(o.rp||o.st)||!boxHit(box(o),box(it),20)) continue; const u=this.ends(o); for(const [z,e] of [[u.a,0],[u.b,1]]) if(z){ const mine=z.o===it, part=()=>portion(path(o),e?u.L:0,e?Math.max(u.L*.5,u.L-z.over-30):Math.min(u.L*.5,z.over+30)); if(mine){ if(o.rp) cuts.push({q:part(),w:u.hw,from:0,to:L}); } else if(it.rp&&o.rp) for(const [y,f] of [[me.a,0],[me.b,1]]) if(y&&dist(y.at,z.at)<32) cuts.push({q:part(),w:u.hw,from:f?L-y.over-60:0,to:f?L:y.over+60}); } }
    r={it,l:[]}; const half=this.half(me); for(const s of [1,-1]){ const side=beside(P,i=>s*half(L*i/n)); let run=[]; const end=()=>{ if(run.length>1) r.l.push(run); run=[]; }; const hid=(c,t)=>cuts.some(k=>t>=k.from&&t<=k.to&&nearest(c[0],c[1],k.q).d<k.w-.2);
      for(let i=0;i<=n;i++){ const t=L*i/n, h=hid(side[i],t); if(i&&h!==this._h){ let a=0,b=1; for(let j=0;j<5;j++){ const m=(a+b)/2, c=[lerp(side[i-1][0],side[i][0],m),lerp(side[i-1][1],side[i][1],m)]; hid(c,L*(i-1+m)/n)===this._h?a=m:b=m; } const c=[lerp(side[i-1][0],side[i][0],a),lerp(side[i-1][1],side[i][1],a)]; if(h){ run.push(c); end(); } else run=[c]; } if(!h) run.push(side[i]); this._h=h; } end(); }
    this.k.set(it.id,r); return r; }
  /* half the width, a distance along */
  half({L,hw,a,b}){ return t=>{ for(const [z,d] of [[a,t],[b,L-t]]) if(z&&z.flare){ const f=1-(d-z.over)/13; if(f>0) return hw+7*Math.min(1,f)**2.4; } else if(z&&z.slim){ const f=1-d/Math.min(70,z.len); if(f>0) return hw-z.slim*f*f*(3-2*f); } else if(z&&z.w!==null){ const T=Math.min(z.len,Math.abs(z.w-hw)*7+12); if(d<T){ const f=d/T; return lerp(z.w,hw,f*f*(3-2*f)); } } return hw; }; }
}

class Joints {
  /* inside: only the junctions within this box */
  constructor(items, inside){ this.cells=new Map(); this.C=160; const segs=new Map(), C=90, roads=[]; for(const it of items) if((!inside||boxHit(box(it),inside,30))&&isRoad(it.k)&&!it.rp&&(!it.st||it.st==='bridge'||it.st==='causeway')){ const p=path(it); let l=0; const at=[0]; for(let i=1;i<p.length;i++) at.push(l+=dist(p[i-1],p[i])); roads.push({it,p,at,L:l,hw:wide(it),b:box(it)}); }
    roads.forEach((r,i)=>{ for(let j=1;j<r.p.length;j++){ const a=r.p[j-1],b=r.p[j]; if(inside&&!boxHit([Math.min(a[0],b[0]),Math.min(a[1],b[1]),Math.max(a[0],b[0]),Math.max(a[1],b[1])],inside,30)) continue; const n=Math.max(1,Math.ceil(dist(a,b)/C)), q=new Set(); for(let z=0;z<=n*2;z++){ const x=lerp(a[0],b[0],z/n/2),y=lerp(a[1],b[1],z/n/2); for(const dx of [-9,9]) for(const dy of [-9,9]) q.add(Math.floor((x+dx)/C)*100003+Math.floor((y+dy)/C)); } for(const k of q){ const m=segs.get(k); m?m.push([i,j]):segs.set(k,[[i,j]]); } } });
    const nodes=new Map(), done=new Set(), node=(x,y)=>{ const i=Math.round(x/8),j=Math.round(y/8); for(let a=-1;a<=1;a++) for(let b=-1;b<=1;b++){ const n=nodes.get((i+a)*1000003+j+b); if(n&&Math.hypot(n.x-x,n.y-y)<7) return n; } const n={x,y,r:new Map()}; nodes.set(i*1000003+j,n); return n; };
    const join=(A,ta,B,tb,x,y)=>{ const n=node(x,y); if(!n.r.has(A)) n.r.set(A,ta); if(!n.r.has(B)) n.r.set(B,tb); };
    for(const l of segs.values()) for(let u=0;u<l.length;u++) for(let v=u+1;v<l.length;v++){ const [i,j]=l[u],[m,n]=l[v]; if(i===m) continue; const id=i<m?i+','+j+','+m+','+n:m+','+n+','+i+','+j; if(done.has(id)) continue; done.add(id); const A=roads[i],B=roads[m],a=A.p[j-1],b=A.p[j],c=B.p[n-1],d=B.p[n], x=crossAt(a,b,c,d);
      if(x){ const p=[lerp(a[0],b[0],x[0]),lerp(a[1],b[1],x[0])]; join(A,A.at[j-1]+x[0]*(A.at[j]-A.at[j-1]),B,B.at[n-1]+x[1]*(B.at[n]-B.at[n-1]),p[0],p[1]); continue; }
      for(const [R,S,r0,r1_,s0,s1,jr,js] of [[A,B,a,b,c,d,j,n],[B,A,c,d,a,b,n,j]]) for(const [q,t,on] of [[r0,R.at[jr-1],jr===1],[r1_,R.at[jr],jr===R.p.length-1]]){ if(!on) continue; const l2=(s1[0]-s0[0])**2+(s1[1]-s0[1])**2, f=l2?clamp(((q[0]-s0[0])*(s1[0]-s0[0])+(q[1]-s0[1])*(s1[1]-s0[1]))/l2,0,1):0, x=lerp(s0[0],s1[0],f), y=lerp(s0[1],s1[1],f); if(Math.hypot(x-q[0],y-q[1])<S.hw*.6+2) join(R,t,S,S.at[js-1]+f*(S.at[js]-S.at[js-1]),x,y); } }
    /* a road that runs only a little way on past the one it meets counts as ending there */
    const past_=(n,r,t,s,room)=>{ let w=0; for(const o of n.r.keys()) if(o!==r) w=Math.max(w,o.hw); return room<w+r.hw+2&&!met.get(r).some(u=>(u-t)*s>1); };
    this.loose=[]; const met=new Map(); for(const n of nodes.values()) for(const [r,t] of n.r){ const l=met.get(r); l?l.push(t):met.set(r,[t]); } this.met=met; this.roads=roads;
    for(const n of nodes.values()){ if(inside&&(n.x<inside[0]||n.x>=inside[2]||n.y<inside[1]||n.y>=inside[3])) continue; const arms=[]; for(const [r,t] of n.r) for(const s of [1,-1]){ const room=s>0?r.L-t:t; if(room<8||room<18&&n.r.size>1&&past_(n,r,t,s,room)) continue; const q=pointAt(r.p,t+s*Math.min(14,room)), o=pointAt(r.p,t), l=Math.hypot(q.x-o.x,q.y-o.y); if(l<3) continue; arms.push({x:(q.x-o.x)/l,y:(q.y-o.y)/l,ox:o.x-n.x,oy:o.y-n.y,hw:r.hw,k:r.it.k,r,room,a:Math.atan2(q.y-o.y,q.x-o.x)}); }
      if(arms.length<2) continue; arms.sort((a,b)=>a.a-b.a); const shapes=[];
      /* the junction takes the colour of the busiest road that runs through it; every other road fades into that */
      const flat=arms.filter(q=>q.k!=='highway'&&!q.r.it.st), top=l=>l.reduce((b,q)=>!b||KINDS[q.k].rank>KINDS[b.k].rank?q:b,null), thru=top(flat.filter(q=>flat.some(o=>o!==q&&o.r===q.r))), to=thru||top(flat), fades=to?(k=>k===to.k||k==='highway'?null:{x:n.x,y:n.y,r0:to.hw,r1:to.hw+(k==='avenue'?34:24),to:to.k,k}):()=>null;
      const cross=A=>thru?flat.filter(q=>q.r===thru.r).reduce((z,q,i,l)=>z+Math.abs(q.x*A.y-q.y*A.x)/l.length,0):1, slant=A=>[1,-1].map(e=>{ const q=thru&&flat.filter(o=>o.r===thru.r).find(o=>(A.x*o.y-A.y*o.x)*e>.15); return q?clamp(A.hw*(q.x*A.x+q.y*A.y)/Math.abs(A.x*q.y-A.y*q.x),-A.hw*1.2,Math.min(A.hw*2.5,A.room*.4)):0; }), past=A=>{ const e=A.r.L-n.r.get(A.r)>n.r.get(A.r)?A.r.p[0]:A.r.p[A.r.p.length-1], q=nearest(e[0],e[1],thru.r.p); return Math.max(0,((q.x-e[0])*A.x+(q.y-e[1])*A.y)/Math.max(.3,cross(A))); };
      for(const A of flat){ const f=fades(A.k), last=A.r.L-A.room; if(!f){ if(thru&&A.r!==thru.r&&last<A.hw+4&&(past(A)>.8||A.hw>thru.hw+.4)&&A.room>A.hw*2.4+8&&!flat.some(q=>q!==A&&q.r===A.r)) shapes.push({k:A.k,end:A.r.it.id,e:A.r.L-n.r.get(A.r)>n.r.get(A.r)?0:1,back:past(A),cut:slant(A),len:A.hw*1.6+3}); continue; } const t=n.r.get(A.r), s=A.x*pointAt(A.r.p,t).ux+A.y*pointAt(A.r.p,t).uy>0?1:-1;
        if(KINDS[A.k].rank<KINDS[to.k].rank){ const q=portion(A.r.p,t,t+s*Math.min(f.r1+2,A.room)); if(q.length>1) shapes.push({k:A.k,f,mouth:q,w:A.hw*2}); }
        else if(A.r.L-A.room<A.hw+2&&A.room>A.hw*1.2+6)shapes.push({k:A.k,f,end:A.r.it.id,e:s>0?0:1,back:thru?past(A):last,cut:slant(A),len:Math.min(f.r1,A.room*.48)}); } for(let i=0;i<arms.length;i++){ const A=arms[i],B=arms[(i+1)%arms.length]; if(A===B) continue; let g=B.a-A.a; if(g<=0) g+=Math.PI*2; const low=KINDS[A.k].rank<KINDS[B.k].rank?A.k:B.k;
          if(g>.35&&g<2.7){ /* each road's edge as it really runs, however far apart the two middles meet */
            const sin=Math.sin(g), cos=Math.cos(g), off=(P,Q)=>(P.ox*(Q.x-P.x*cos)+P.oy*(Q.y-P.y*cos))/sin, u=(B.hw+off(B,A))/sin, v=(A.hw+off(A,B))/sin, big=Math.min(A.hw,B.hw), R=big>8?9:big>4?5:2.5, T=Math.min(R/Math.tan(g/2),30,A.room-u,B.room-v); if(T<.8) continue; const c=[n.x+A.x*u+B.x*v,n.y+A.y*u+B.y*v]; shapes.push({k:low,f:fades(A.k)||fades(B.k),c,a:[c[0]+A.x*T,c[1]+A.y*T],b:[c[0]+B.x*T,c[1]+B.y*T]}); } }
      for(const A of arms) for(const B of arms){ if(A.r===B.r||B.hw-A.hw<2.5) continue; const g=Math.abs(Math.atan2(Math.sin(A.a-B.a),Math.cos(A.a-B.a))); if(g<2.75||arms.some(q=>q.r===B.r&&q!==B||q.r===A.r&&q!==A)) continue; const T=Math.min(70,(B.hw-A.hw)*7+12,A.room); shapes.push({k:A.k,f:fades(A.k),taper:[[n.x-A.y*B.hw,n.y+A.x*B.hw],[n.x+A.x*T-A.y*A.hw,n.y+A.y*T+A.x*A.hw],[n.x+A.x*T+A.y*A.hw,n.y+A.y*T-A.x*A.hw],[n.x+A.y*B.hw,n.y-A.x*B.hw]]}); }
      if(shapes.length){ const k=Math.floor(n.x/this.C)*100003+Math.floor(n.y/this.C), l=this.cells.get(k), o={shapes}; l?l.push(o):this.cells.set(k,[o]); } } }
  all(){ return [...this.cells.values()].flatMap(l=>l.flatMap(o=>o.shapes)); }
  /* shapes inside a view, as {k, c, a, b} corners or {k, taper} */
  inView(v){ const out=[]; for(let i=Math.floor(v[0]/this.C)-1;i<=Math.floor(v[2]/this.C)+1;i++) for(let j=Math.floor(v[1]/this.C)-1;j<=Math.floor(v[3]/this.C)+1;j++) for(const o of this.cells.get(i*100003+j)||[]) out.push(...o.shapes); return out; }
}

/* Streets that stop on either side of a railway, facing each other, are carried across the tracks. Returns [[id, item]]. */
function levelCrossings(items, ground){ const J=new Joints([...items.values()].filter(i=>!i.gm)), look=new Lookup(items.values(),ground), E=[], pairs=[], ops=new Map(), rails=[...items.values()].filter(i=>i.k==='rail'&&!i.st);
  for(const r of J.roads){ const it=r.it; if(it.st||it.s||it.k==='highway') continue; const T=(J.met.get(r)||[]).slice().sort((a,b)=>a-b); for(const e of [0,1]){ if(T.length&&(e?r.L-T[T.length-1]:T[0])<12) continue; const q=pointAt(r.p,e?r.L:0), s=e?1:-1; if(rails.some(t=>boxHit(box(t),[q.x,q.y,q.x,q.y],70)&&nearest(q.x,q.y,path(t)).d<70)) E.push({it,e,x:q.x,y:q.y,ux:q.ux*s,uy:q.uy*s}); } }
  for(let i=0;i<E.length;i++) for(let j=i+1;j<E.length;j++){ const a=E[i], b=E[j], d=Math.hypot(b.x-a.x,b.y-a.y); if(a.it===b.it||d<4||d>120) continue; const x=(b.x-a.x)/d, y=(b.y-a.y)/d; if(a.ux*x+a.uy*y<.7||-(b.ux*x+b.uy*y)<.7) continue; const A=[a.x,a.y], B=[b.x,b.y], over=rails.filter(t=>path(t).some((q,k,p)=>k&&crossAt(A,B,p[k-1],q))); if(!over.length||over.some(t=>offAngle(nearest((a.x+b.x)/2,(a.y+b.y)/2,path(t)).ang,Math.atan2(y,x))<.6)) continue;
    let clear=true; for(let t=0;t<=d&&clear;t+=4) if(look.wet(a.x+x*t,a.y+y*t)||look.inPark(a.x+x*t,a.y+y*t)) clear=false; if(clear&&look.blds.some(q=>!q.void&&boxHit(box(q),boxOf([A,B]),6)&&(path(q).some((c,k,p)=>crossAt(A,B,p[(k+p.length-1)%p.length],c))||inItem(a.x+x*d/2,a.y+y*d/2,q)))) clear=false; if(clear) pairs.push([d-(a.it.n&&a.it.n===b.it.n?40:0),a,b]); }
  const used=new Set(); for(const [,a,b] of pairs.sort((p,q)=>p[0]-q[0])){ if(used.has(a)||used.has(b)) continue; used.add(a); used.add(b); const it=ops.get(a.it.id)||a.it, to=[r1(b.x),r1(b.y)]; ops.set(it.id,{...it,p:a.e?[...it.p,to]:[to,...it.p]}); } return [...ops]; }

/* Trim short stubs that run on past the last junction, and carry an end that
   stops just short of a road through to it. A stub that leads down to the water
   stays. only: the ids to look at, else every road nobody has named.
   Returns [[id, item]]. */
function looseEnds(items, ground, only){
  const J=new Joints([...items.values()].filter(i=>!i.gm&&!i.un)), look=new Lookup(items.values(),ground), ops=[], all=J.roads;
  for(const r of all){ const it=r.it; if(it.st||it.k==='highway'||(only?!only.has(it.id):it.n&&!it.by)) continue; const T=(J.met.get(r)||[]).slice().sort((a,b)=>a-b); if(!T.length) continue; let p=r.p, from=0, to=r.L; const grow=[null,null];
    for(const e of [0,1]){ const t=e?T[T.length-1]:T[0], stub=e?r.L-t:t; if(stub<2) continue; const E=pointAt(p,e?r.L:0), fx=e?E.ux:-E.ux, fy=e?E.uy:-E.uy, reach=[E.x+fx*70,E.y+fy*70]; let best=null;
      for(const g of look.around(E.x+fx*35,E.y+fy*35,40)){ const o=g[4]; if(o.id===it.id||o.k==='metro'||o.st&&o.k!=='rail') continue; const c=crossAt([E.x,E.y],reach,[g[0],g[1]],[g[2],g[3]]); if(c&&(!best||c[0]<best.f)) best={f:c[0],o,sq:offAngle(Math.atan2(fy,fx),Math.atan2(g[3]-g[1],g[2]-g[0]))}; }
      if(best&&isRoad(best.o.k)&&best.o.k!=='highway'&&!best.o.rp&&best.sq>.35){ const m=best.f*70, x=E.x+fx*m, y=E.y+fy*m; let dry=true; for(let d=8;d<m&&dry;d+=8) if(look.wet(E.x+fx*d,E.y+fy*d)||look.inPark(E.x+fx*d,E.y+fy*d)) dry=false;
        if(dry&&look.blds.some(b=>!b.void&&boxHit(box(b),boxOf([[E.x,E.y],[x,y]]),6)&&(inItem((E.x+x)/2,(E.y+y)/2,b)||path(b).some((c,k,q)=>crossAt([E.x,E.y],[x,y],q[(k+q.length-1)%q.length],c))))) dry=false;
        if(dry){ if(m>=1.5) grow[e]=[r1(x),r1(y)]; continue; } }
      if(stub>=20){ let shore=false; for(let d=2;d<=28&&!shore;d+=4) shore=look.wet(E.x+fx*d,E.y+fy*d); if(shore) continue; }
      if(stub<(it.k==='avenue'?120:38)&&r.L-stub>(only?12:50)) e?to=t:from=t; }
    if(!grow[0]&&!grow[1]&&!from&&to===r.L||to-from<8) continue; let q=portion(p,from,to).map(c=>[r1(c[0]),r1(c[1])]); if(it.s) q=simplify(q,.6); if(grow[0]) q.splice(0,it.s?1:0,grow[0]); if(grow[1]) q.splice(it.s?-1:q.length,it.s?1:0,grow[1]); ops.push([it.id,{...it,p:q}]); } // a curve is stretched: one more point close to its last would make it swing
  return ops;
}
