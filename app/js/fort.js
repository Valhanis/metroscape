/* A brick star fort of the 1860s that a company now runs as a prison: ramparts, arched gun rooms, a moat and an outwork
   at the gate, with concrete cell blocks, wire and watchtowers put in much later. Drawn at one size in metres and
   stretched to fit, with the way in at the front. */
'use strict';

const FORT_SIZE=[430,405,25];

function fortForm(T0){ const T=drawnAt(FORT_SIZE,T0), {S,R,O,w,d,it,floor,F}=T, {x,p1,both,dead,sd,m,G,near,trees}=gothicKit(T);
  const C=c=>dead?mixed(c,'#43443c',.5):c, lit=(c,off='#1c2022')=>dead?off:c, glow=dead?x:{dull:1,plain:1,glow:1}, rnd=(i,j=0)=>hash2(i,j,sd);
  const brick=0, stone=C('#9c927c'), sod=C('#4d5f41'), walk=C('#7d7564'), conc=C('#a3a59d'), conc2=C('#868a85'), roof=C('#b4b7af'), steel='#5d6668', dark='#15191b', gun='#191d1f', wire=C('#a9b0ae'), asphalt='#3b4041', yard=C('#5b5a4c'), bulb=lit('#ffe2a0');
  const depth=(X,Y)=>F.u[1]*X+F.v[1]*Y, parts=[], /* over: how far ahead of its place in line it is painted, to stand on what is next to it */ put=(X,Y,f,over=0)=>parts.push([depth(X,Y)+over,f]);
  const poly=(P,z0,z1,c,t,o=x)=>S(P,m(z0),m(z1),c,t,o), Bx=(X,Y,a,b,z0,z1,c,o=x)=>poly(R(X,Y,a,b),z0,z1,c,undefined,o), disk=(X,Y,a,z0,z1,c,a2=a,n=12,o=x)=>poly(O(X,Y,a,undefined,n),z0,z1,c,O(X,Y,a2,undefined,n),o), flat=(P,z,c)=>poly(P,z-.05,z,c);
  /* a box turned by q */
  const turn=(X,Y,a,b,q)=>{ const u=Math.cos(q), v=Math.sin(q); return R(0,0,a,b).map(([i,j])=>[X+i*u-j*v,Y+i*v+j*u]); };
  const mix=(a,b,t)=>[lerp(a[0],b[0],t),lerp(a[1],b[1],t)], len=(a,b)=>Math.hypot(b[0]-a[0],b[1]-a[1]);
  /* a picture on the wall from a to b, whose outer side is n: from t0 to t1 along it; k draws the top in, for an arch */
  const mark=(a,b,n,t0,t1,z0,z1,c,k=0,o=x)=>{ if(!near(...n)) return; const e=(t,i)=>{ const p=mix(a,b,t); return [p[0]+n[0]*i,p[1]+n[1]*i]; }, h=(t1-t0)*k/2, Q=(s,u)=>[e(s,-.3),e(u,-.3),e(u,.12),e(s,.12)]; poly(Q(t0,t1),z0,z1,c,Q(t0+h,t1-h),{...o,open:1}); };
  const arch=(a,b,n,t,wide,z0,z1,c)=>{ const h=wide/len(a,b)/2, z=lerp(z0,z1,.62), y=lerp(z0,z1,.87); mark(a,b,n,t-h,t+h,z0,z,c); mark(a,b,n,t-h,t+h,z,y,c,.34); mark(a,b,n,t-h*.66,t+h*.66,y,z1,c,.6); };
  const out=(a,b,c)=>{ const l=len(a,b), n=[(b[1]-a[1])/l,-(b[0]-a[0])/l], q=mix(a,b,.5); return (q[0]-c[0])*n[0]+(q[1]-c[1])*n[1]<0?[-n[0],-n[1]]:n; };

  /* the plan: five corners, the third pointing straight back, and the gate in the side that faces front */
  const cy=1, A=110, TH=22, WALL=15, corner=i=>Math.PI/2+(i-2)*2*Math.PI/5, at=(i,r,t)=>{ const q=corner(i), u=Math.cos(q), v=Math.sin(q); return [r*u-t*v,cy+r*v+t*u]; };
  const tip=181, sh=[136,34.6], fl=[119.4,22.6], inR=(A-TH)/Math.cos(Math.PI/5), I=[0,1,2,3,4], middle=[0,cy];
  const bast=(i,g=0)=>[at(i,fl[0]-g*.2,-fl[1]-g*1.1),at(i,sh[0]+g*.1,-sh[1]-g*1.15),at(i,tip+g*1.15,0),at(i,sh[0]+g*.1,sh[1]+g*1.15),at(i,fl[0]-g*.2,fl[1]+g*1.1)];

  // the moat, with a stone edge, round the walls and round the outwork before the gate
  G(0,0,w,d); const moat=k=>I.flatMap(i=>{ const P=bast(i,17+k); return i===4?[...P.slice(0,3),[-54-k*.4,-148-k],[-28-k*.6,-187-k],[28+k*.6,-187-k],[54+k*.4,-148-k]]:i?P:P.slice(2); });
  flat(moat(5),.1,C('#4a5542')); flat(moat(2),.14,stone); flat(moat(0),.18,'#1f343c'); flat(moat(-5),.22,'#25404a');
  flat(R(0,-195,58,14),.2,asphalt); for(const e of both) flat(R(e*27,-195,2,13),.26,C('#8b8676'));
  // the parade ground
  flat(I.map(i=>at(i,inR+6,0)),.3,yard); flat(I.map(i=>at(i,inR-12,0)),.36,C('#666452')); for(let i=0;i<22;i++){ const q=rnd(i,1)*6.28, r=20+rnd(i,2)*58; flat(O(Math.cos(q)*r,cy+Math.sin(q)*r,5+rnd(i,3)*9,undefined,7),.4,C(i%2?'#5a6048':'#6f6b59')); }
  flat(R(0,-60,14,62),.42,asphalt); flat(R(0,-33,106,11),.42,asphalt);

  /* a length of rampart from a to b on the outer side, c to e on the inner: earth bank along the outside, a walk behind it */
  const ramp=(a,b,c,e,n,pic)=>{ const X=(a[0]+b[0]+c[0]+e[0])/4, Y=(a[1]+b[1]+c[1]+e[1])/4; put(X,Y,()=>{ mark(a,b,n,0,1,0,WALL,brick,0,p1); mark(c,e,[-n[0],-n[1]],0,1,0,WALL,brick,0,p1); flat([a,b,e,c],WALL+.1,walk); pic&&pic(); const s=[mix(a,c,.07),mix(b,e,.07),mix(b,e,.42),mix(a,c,.42)]; poly([a,b,mix(b,e,.07),mix(a,c,.07)],WALL,WALL+1.6,stone); poly(s,WALL,WALL+2.2,sod,[s[0],s[1],mix(b,e,.34),mix(a,c,.34)]); poly([mix(c,a,.06),mix(e,b,.06),e,c],WALL,WALL+.6,stone); }); };
  for(const i of I){ const j=(i+1)%5, a=at(i,fl[0],fl[1]), b=at(j,fl[0],-fl[1]), c=at(i,inR,0), e=at(j,inR,0), n=out(a,b,middle), nn=[-n[0],-n[1]], gate=i===4, N=5;
    /* the ends lap under the corner bastions */
    for(let k=0;k<N;k++){ const s=k/N, t=(k+1)/N, a1=mix(a,b,s), b1=mix(a,b,t), c1=mix(c,e,s), e1=mix(c,e,t); if(gate&&k===2) continue;
      ramp(a1,b1,c1,e1,n,()=>{ mark(a1,b1,n,0,1,3.4,4.2,stone); for(const u of [.27,.73]){ mark(a1,b1,n,u-.12,u+.12,6.4,11,stone); mark(a1,b1,n,u-.07,u+.07,7.2,10.2,gun); }
        for(const u of [.25,.75]){ arch(c1,e1,nn,u,9.8,.4,11.4,stone); arch(c1,e1,nn,u,7.6,.4,10.2,rnd(i*9+k,u*8)<.35?lit('#d9b56a'):dark); mark(c1,e1,nn,u-.012,u+.012,.4,9.6,steel); mark(c1,e1,nn,u-.13,u+.13,5.2,5.6,steel); }
        /* where a shell came through in the war: filled with concrete, and never matched */
        if(i===1&&k===3){ mark(a1,b1,n,.08,.86,0,WALL,conc2,.24); mark(a1,b1,n,.2,.24,1,13.6,'#5c605d'); mark(a1,b1,n,.62,.66,1,13.6,'#5c605d'); }
        if(i===1&&k!==3) for(let h=0;h<3;h++){ const u=.1+rnd(k,h)*.75; mark(a1,b1,n,u,u+.07,2+rnd(h,k)*9,4+rnd(h,k)*9,'#43302a',.4); } });
      if(i===1&&k===3) put((a1[0]+b1[0]+c1[0]+e1[0])/4,(a1[1]+b1[1]+c1[1]+e1[1])/4,()=>poly([mix(a1,b1,.12),mix(a1,b1,.84),mix(c1,e1,.8),mix(c1,e1,.2)],WALL,WALL+2.4,conc2),14); } }

  // the bastions, each with its old guns still looking out to sea
  for(const i of I){ const P=bast(i), Q=[...P,at(i,inR-1,0)], c=at(i,148,0), ins=k=>P.map((q,h)=>h===0||h===4?mix(q,at(i,fl[0],0),k*.55):mix(q,at(i,138,0),k)), a1=ins(.05), a2=ins(.26);
    put(...at(i,140,0),()=>{ poly(Q,0,WALL,brick,undefined,p1); flat(Q,WALL+.1,walk);
      for(let h=0;h<4;h++){ const a=P[h], b=P[h+1], n=out(a,b,c), l=len(a,b), K=l>40?4:2; mark(a,b,n,0,1,3.4,4.2,stone); for(let g=0;g<K;g++){ const u=(g+.5)/K; mark(a,b,n,u-4/l,u+4/l,6.4,11,stone); mark(a,b,n,u-2.4/l,u+2.4/l,7.2,10.2,gun); } if(h===1||h===2){ const e=h===1?1:0; mark(a,b,n,e?.965:0,e?1:.035,0,WALL,stone); } }
      for(const h of [0,1,2,3]){ poly([P[h],P[h+1],a1[h+1],a1[h]],WALL,WALL+1.6,stone); poly([a1[h],a1[h+1],a2[h+1],a2[h]],WALL,WALL+2.2,sod); }
      if(i===2){ /* a landing pad where the biggest gun stood */ const [X,Y]=at(i,139,0); disk(X,Y,31,WALL,WALL+1,conc2,31,20); disk(X,Y,28,WALL+1,WALL+1.05,'#474c4d',28,20); disk(X,Y,24,WALL+1.05,WALL+1.1,C('#d2b04e'),24,20); disk(X,Y,21.5,WALL+1.1,WALL+1.15,'#474c4d',21.5,20); for(const e of both) flat(R(X+e*4.6,Y,2.6,14),WALL+1.25,C('#d8d2be')); flat(R(X,Y,8,2.6),WALL+1.25,C('#d8d2be')); for(let h=0;h<8;h++) disk(X+Math.cos(h*Math.PI/4+.4)*15,Y+Math.sin(h*Math.PI/4+.4)*15,1.4,WALL+1,WALL+1.8,lit('#ff8a5a'),1.4,6,glow); }
      else { const L=[]; for(const e of both) for(const r of [146,161]){ const t=e*(r===146?16:6.6); L.push([r,t,e]); } L.map(([r,t,e])=>[...at(i,r-6,t),corner(i)+e*.72]).sort((p,q)=>depth(p[0],p[1])-depth(q[0],q[1])).forEach(([X,Y,q])=>{ disk(X,Y,8.4,WALL,WALL+.5,stone,8.4,12); poly(turn(X-Math.cos(q)*.8,Y-Math.sin(q)*.8,4.4,3,q),WALL+.5,WALL+1.6,'#4d3b2d'); poly(turn(X+Math.cos(q)*1.4,Y+Math.sin(q)*1.4,8.4,1.7,q),WALL+1.6,WALL+3,gun); }); } });
    /* a watchtower at the neck of each, all but the one with the pad */
    if(i!==2){ const [X,Y]=at(i,122,0); put(X,Y,()=>{ disk(X,Y,13,WALL,WALL+1,conc2,13,8); disk(X,Y,7,WALL+1,30,conc,6,8,p1); disk(X,Y,13,30,31,conc2,13,8); disk(X,Y,11.4,31,34.6,lit('#f2d38a'),12.4,8,glow); disk(X,Y,15,34.6,35.8,'#353c3e',14,8); disk(X,Y,3,35.8,38,steel,2.4,6); disk(X+4,Y,2.6,35.8,37.6,bulb,2.6,8,glow); },26); } }

  // the gate: an old brick gatehouse, with a steel sally port behind it
  put(0,-A+TH/2+cy,()=>{ const Y=-A+TH/2+cy; Bx(0,Y,31,TH+4,0,19,brick,p1); Bx(0,Y,32.4,TH+5.4,19,20.2,stone); Bx(0,Y,28,TH,20.2,20.3,C('#474c4d')); for(const e of both) for(const f of [-1,1].sort((p,q)=>(p-q)*F.v[1])){ const X=e*14, y=Y+f*(TH/2+.5); disk(X,y,8.4,14,24,brick,8.4,8,p1); disk(X,y,9.6,24,25.4,stone,9.6,8); disk(X,y,9,25.4,31,C('#3d474c'),.5,8); }
    for(const [y,n] of [[Y-TH/2-2,[0,-1]],[Y+TH/2+2,[0,1]]]){ const a=[-15.5,y], b=[15.5,y]; arch(a,b,n,.5,15,.4,14,stone); arch(a,b,n,.5,11,.4,12,dark); for(const u of [.1,.9]) mark(a,b,n,u-.05,u+.05,0,19,stone); mark(a,b,n,.42,.58,14.8,17.4,lit('#e6c983')); } },23);
  // the bridge to it, and the outwork, now a checkpoint with a parking lot
  const deck=(y0,y1)=>{ const Y=(y0+y1)/2, b=Math.abs(y1-y0); put(0,Y,()=>{ Bx(0,Y,15,b,.3,2.4,stone); flat(R(0,Y,12.4,b),2.5,asphalt); for(const e of both) Bx(e*7,Y,.9,b,2.4,3.8,C('#8b8676')); },y1>-130?23:0); };
  deck(-A+cy-2,-127); deck(-176,-191);
  { const P=[[-14,-177],[14,-177],[37,-141],[34,-126],[-34,-126],[-37,-141]], c=[0,-146], k=P.map(q=>mix(q,c,.13)); put(0,-150,()=>{ poly(P,0,6,brick,undefined,p1); for(let h=0;h<6;h++) mark(P[h],P[(h+1)%6],out(P[h],P[(h+1)%6],c),0,1,2.2,2.9,stone); flat(P,6.1,stone); flat(k,6.2,asphalt); flat(R(0,-151.5,12.4,51),6.25,'#4a5051'); for(const h of [0,1,2,3,4,5]) if(h!==0&&h!==3) poly([P[h],P[(h+1)%6],k[(h+1)%6],k[h]],6,8,sod);
      const L=[]; for(const e of both) for(let r=0;r<2;r++) for(let n=0;n<(r?6:5);n++) L.push([e*(11.5+n*3.3),-147+r*12,r*20+n+(e>0?50:0)]); for(const [X,Y] of L) flat(R(X-1.6,Y,.35,5.4),6.3,'#8b8f86'); if(!dead) for(const [X,Y,n] of L) if(rnd(n,8)<.68){ Bx(X,Y,2.1,4.6,6.5,7.3,['#6c7a80','#8a4038','#b5b3a4','#3f5563','#77795f'][Math.floor(rnd(n,9)*5)]); Bx(X,Y+.2,1.9,2.4,7.3,7.9,'#20282b'); }
      /* the booths and the canopy over the lanes */ for(const e of both){ Bx(e*8.4,-165,3,6,6.2,9.6,conc); Bx(e*8.4,-165,3.1,4.6,7.4,9,lit('#f2d38a'),glow); } Bx(0,-165,25,9.5,11,12.2,roof); Bx(0,-160.1,25,.4,11,12.2,C('#a8443a')); }); }

  // two old barracks inside the gate, kept as the offices
  for(const e of both) put(e*37,-60,()=>{ const X=e*37, Y=-61, a=46, b=16; Bx(X,Y,a,b,0,11,brick,p1); for(const [y,n] of [[Y-b/2,[0,-1]],[Y+b/2,[0,1]]]) for(let i=0;i<9;i++) for(const z of [1.4,6.4]) mark([X-a/2,y],[X+a/2,y],n,(i+.5)/9-.025,(i+.5)/9+.025,z,z+3.2,rnd(i+z*3,e+5)<.5?lit('#e6c983'):'#22292b'); Bx(X,Y,a+1.4,b+1.4,11,11.8,stone); poly(R(X,Y,a+1,b+1),11.8,18,'#3d474c',[[X-a/2+5,Y],[X+a/2-5,Y],[X+a/2-5,Y],[X-a/2+5,Y]]); for(const v of [-.3,.3]) Bx(X+v*a,Y,2.4,2.4,15,20.4,brick); });
  // the new part: four wings of cells about a control room, in pale concrete under white roofs
  { const X0=0, Y0=22, wing=q=>{ const u=Math.cos(q), v=Math.sin(q), M=33, L=46, W=19, c=[X0+u*M,Y0+v*M]; put(c[0],c[1],()=>{ const P=turn(...c,L,W,q); poly(P,0,16,conc,undefined,p1);
        for(let h=0;h<4;h++){ const a=P[h], b=P[(h+1)%4], n=out(a,b,c), k=h%2?5:12; for(const z of [2,6.6,11.2]) for(let i=0;i<k;i++) mark(a,b,n,(i+.32)/k,(i+.68)/k,z,z+2.6,rnd(i+h*13+(q*10|0),z)<.42?lit('#e6c983'):'#262d2f'); }
        poly(turn(...c,L+1.4,W+1.4,q),16,17,conc2); flat(turn(...c,L-.8,W-.8,q),17.1,roof); poly(turn(...c,L-6,3.4,q),17.1,18.4,lit('#cfd8c4','#4a5254')); for(const [i,j] of [[-.28,.3],[.02,-.3],[.3,.3]]) poly(turn(c[0]+u*i*L-v*j*W,c[1]+v*i*L+u*j*W,5,3.8,q),17.1,19.4,'#7c8486'); }); };
    for(const q of [.68,Math.PI-.68,Math.PI+.68,-.68]) wing(q);
    put(X0,Y0+.01,()=>{ disk(X0,Y0,31,0,18,conc,31,8,p1); disk(X0,Y0,32.6,18,19.2,conc2,32.6,8); disk(X0,Y0,29.6,19.2,19.3,roof,29.6,8); disk(X0,Y0,15,19.3,23.4,lit('#f2d38a'),16,8,glow); disk(X0,Y0,19,23.4,24.6,'#353c3e',18,8); Bx(X0,Y0,.8,.8,24.6,34,steel); disk(X0,Y0,1.6,33,34.4,lit('#ff5a45'),1.6,6,glow); }); }
  // a cell block built right on top of one wall, after the yard ran out of room
  { const i=2, j=3, a=at(i,fl[0],fl[1]), b=at(j,fl[0],-fl[1]), n=out(a,b,middle), q=Math.atan2(b[1]-a[1],b[0]-a[0]), M=mix(a,b,.5), c=[M[0]-n[0]*11.5,M[1]-n[1]*11.5], L=88, P=turn(...c,L,17,q);
    put(c[0],c[1],()=>{ poly(P,WALL,33,conc,undefined,p1); for(let h=0;h<4;h++){ const a1=P[h], b1=P[(h+1)%4], n1=out(a1,b1,c), k=h%2?3:18; for(const z of [18,22.6,27.2]){ for(let g=0;g<k;g++) mark(a1,b1,n1,(g+.3)/k,(g+.7)/k,z,z+2.6,rnd(g+h*19,z)<.45?lit('#e6c983'):'#262d2f'); mark(a1,b1,n1,0,1,z+3.4,z+4,conc2); } }
      poly(turn(...c,L+1.4,18.4,q),33,34.2,conc2); flat(turn(...c,L-1,16,q),34.3,roof); for(const k of [-.36,-.12,.12,.36]) poly(turn(c[0]+Math.cos(q)*k*L,c[1]+Math.sin(q)*k*L,8,5,q),34.3,37,'#7c8486'); },42); }

  /* chain link with wire along the top */
  const link=(a,b,z=5)=>put(...mix(a,b,.5),()=>{ if(dead&&rnd(a[0]|0,b[1]|0)<.4) return; const l=len(a,b), n=[(b[1]-a[1])/l*.35,-(b[0]-a[0])/l*.35], Q=[[a[0]+n[0],a[1]+n[1]],[b[0]+n[0],b[1]+n[1]],[b[0]-n[0],b[1]-n[1]],[a[0]-n[0],a[1]-n[1]]]; poly(Q,.3,z,wire,undefined,{dull:1,plain:1,open:1,glass:.22}); poly(Q,z,z+.6,wire); });
  const ring=(r,z)=>{ for(const i of I){ const a=at(i,r,0), b=at((i+1)%5,r,0); for(let k=0;k<6;k++) if(!(i===4&&(k===2||k===3))) link(mix(a,b,k/6),mix(a,b,(k+1)/6),z); if(i===4) for(const e of both) link([e*8,a[1]],[e*len(a,b)/6,a[1]],z); } };
  ring(inR-6,5); ring(inR-12,5);
  // the ball court on one side, the workshop on the other
  { const X=-62, Y=11; flat(R(X,Y,25,42),.45,C('#7a4a3c')); flat(R(X,Y,20,36),.5,'#3d5a66'); for(const e of both){ flat(R(X+e*10,Y,.8,36),.55,C('#d8d2be')); flat(R(X,Y+e*18,20.8,.8),.55,C('#d8d2be')); flat(O(X,Y+e*13,9,undefined,12),.55,C('#7a4a3c')); put(X,Y+e*17,()=>{ Bx(X,Y+e*17,.5,.5,0,5,steel); Bx(X,Y+e*16.6,3,.4,4,6,C('#d8d2be')); }); } flat(R(X,Y,20,.8),.55,C('#d8d2be')); flat(O(X,Y,7,undefined,14),.56,C('#d8d2be')); flat(O(X,Y,5.6,undefined,14),.57,'#3d5a66'); const q=R(X,Y,28,46); for(let i=0;i<4;i++) link(q[i],q[(i+1)%4],6); }
  put(63,11,()=>{ const X=63, Y=11; Bx(X,Y,25,44,0,9,C('#6f7c7e'),p1); const n=6; for(let i=0;i<n;i++){ const y=Y+((F.v[1]>=0?i:n-1-i)-(n-1)/2)*44/n; S(R(X,y,26,44/n),m(9),[9.4,9.4,13,13].map(m),C('#8a9698'),undefined,x); } });
  // the yards for men let out one at a time, cut like a pie
  { const X=0, Y=77, r=15; flat(O(X,Y,r*2+2,undefined,16),.5,conc2); for(let i=0;i<8;i++){ const q=i*Math.PI/4, p=[X+Math.cos(q)*r,Y+Math.sin(q)*r], p2=[X+Math.cos(q+Math.PI/4)*r,Y+Math.sin(q+Math.PI/4)*r]; link([X+Math.cos(q)*4,Y+Math.sin(q)*4],p,5); link(p,p2,5); } put(X,Y,()=>{ disk(X,Y,8,0,9,conc,8,8); disk(X,Y,9.4,9,10,'#353c3e',9.4,8); }); }
  // floodlights
  for(const [X,Y] of [[-52,-22],[52,-22],[-49,58],[49,58]]) put(X,Y,()=>{ Bx(X,Y,.9,.9,0,23,steel); Bx(X,Y,5,1.6,23,25,bulb,glow); });
  parts.sort((a,b)=>a[0]-b[0]).forEach(q=>q[1]());
  // brush in the corners the moat leaves
  const T1=[]; for(let i=0;i<400&&T1.length<110;i++){ const X=(rnd(i,21)-.5)*(w-16), Y=(rnd(i,22)-.5)*(d-16); if(Math.abs(X)<40&&Y<-170) continue; if(!inPoly(X,Y,moat(11))) T1.push([X,Y,1.7+rnd(i,23)*1.8]); }
  trees(T1.sort((a,b)=>depth(a[0],a[1])-depth(b[0],b[1])));
}
