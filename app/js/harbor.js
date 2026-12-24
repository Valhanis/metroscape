/* Piers. A pier is a line that starts on the shore and runs out over the water;
   pr says what kind it is, nothing means the plain strip. Everything on it is
   worked out from the line and its width, so it follows when either changes. */
'use strict';

/* w: usual width. far: the two ends differ, so it can be turned round */
const PIERS = {
  '':     {label:'Plain', w:24, deck:'#4d4a42'},
  shed:   {label:'Cargo pier with a shed', w:36, deck:'#55534b', far:1},
  wharf:  {label:'Open concrete wharf', w:40, deck:'#5d5c55'},
  timber: {label:'Old timber pier', w:16, deck:'#54442f'},
  ruin:   {label:'Ruined, only pilings left', w:16, deck:'#3a3227', far:1},
  fish:   {label:'Fishing pier', w:7, deck:'#66553c', far:1},
  marina: {label:'Marina with small boats', w:44, deck:'#6a5c45'},
};
const pierOf=it=>PIERS[it.pr]||PIERS[''], pierW=it=>it.w||pierOf(it).w;
const PIER_ROOFS=['#4e4843','#5a4a3f','#474e4f','#5b5347','#3f4648'], HULLS=['#aca99d','#9d9a8e','#6b777c','#7a4238','#384d59','#8b836c','#b8b4a7'];

/* o: {X, Y, s, up: 0 to 1} */
function drawPier(g,it,o){ const {X,Y,s}=o, P=PIERS[it.pr]?it.pr:'', K=PIERS[P], w=pierW(it), line=path(it), sd=hashStr(it.id||'x'), px=w*s;
  const run=[0]; for(let i=1;i<line.length;i++) run.push(run[i-1]+dist(line[i-1],line[i])); const L=run[run.length-1]; if(!(L>.5)) return;
  /* t metres out from the shore, q metres to the side, z metres up */
  const at=(t,q,z=0)=>{ let i=1; while(i<line.length-1&&run[i]<t) i++; const a=line[i-1],b=line[i],l=run[i]-run[i-1]||1,ux=(b[0]-a[0])/l,uy=(b[1]-a[1])/l,d=t-run[i-1]; return [X(a[0]+ux*d-uy*q),Y(a[1]+uy*d+ux*q)-z*.55*o.up*s]; };
  const poly=(l,c)=>{ g.beginPath(); l.forEach((p,i)=>i?g.lineTo(p[0],p[1]):g.moveTo(p[0],p[1])); g.closePath(); g.fillStyle=c; g.fill(); };
  const slab=(t0,t1,q0,q1,c,z=0)=>poly([at(t0,q0,z),at(t1,q0,z),at(t1,q1,z),at(t0,q1,z)],c);
  const strip=(q,wd,c)=>{ g.beginPath(); (line.length>2?run:[0,L]).forEach((t,i)=>{ const p=at(t,q); i?g.lineTo(p[0],p[1]):g.moveTo(p[0],p[1]); }); g.strokeStyle=c; g.lineWidth=wd; g.stroke(); };
  const dots=(l,r,c)=>{ g.beginPath(); for(const p of l){ g.moveTo(p[0]+r,p[1]); g.arc(p[0],p[1],r,0,7); } g.fillStyle=c; g.fill(); };
  /* a block standing on the deck: the walls we can see, then the roof, pitched along the pier when rz is above z */
  const block=(t0,t1,q0,q1,z,rz,wall,roof)=>{ const c=[[t0,q0],[t1,q0],[t1,q1],[t0,q1]], B=c.map(p=>at(p[0],p[1])), T=c.map(p=>at(p[0],p[1],z)), m=(q0+q1)/2, a=at(t0,m,rz), b=at(t1,m,rz);
    for(let i=0;i<4;i++){ const j=(i+1)%4; if((B[i][1]+B[j][1])/2>(B[0][1]+B[2][1])/2) poly([B[i],B[j],T[j],T[i]],wall); }
    if(rz<=z){ poly(T,roof); return; } const up=T[0][1]+T[1][1]<T[2][1]+T[3][1]; // the slope facing the viewer is darker
    poly([T[0],T[1],b,a],tint(roof,up?1.14:.8)); poly([T[3],T[2],b,a],tint(roof,up?.8:1.14)); for(const [p,q,r] of [[T[0],T[3],a],[T[1],T[2],b]]) if((p[1]+q[1])/2>(T[0][1]+T[2][1])/2) poly([p,q,r],wall); };
  g.setLineDash([]); g.lineCap='butt'; const base=()=>{ strip(0,Math.max(1.4,px)+2,INK.casing); strip(0,Math.max(1.2,px),K.deck); };
  const piles=(gap,q,keep)=>{ const l=[]; for(let t=gap/2;t<L;t+=gap) for(const e of [-q,q]) if(!keep||keep(t,e)) l.push(at(t,e)); return l; };

  if(!P){ base(); }
  else if(P==='ruin'){
    if(px<3){ g.setLineDash([2,3]); strip(0,Math.max(1,px*.7),K.deck); g.setLineDash([]); g.lineCap='round'; return; }
    const cut=L*(.1+.12*hash2(1,2,sd)); slab(0,cut,-w/2,w*.1,K.deck); slab(0,cut*.7,w*.1,w/2,K.deck); if(L>120){ const t=L*(.45+.25*hash2(3,1,sd)); slab(t,t+w*.9,-w*.5,w*.2,'#332c23'); }
    const gap=clamp(5,5,20)*(s<.5?2:1), n=Math.max(2,Math.round(w/(s<.5?9:5))), l=[]; for(let t=gap/2,i=0;t<L;t+=gap,i++) for(let j=0;j<=n;j++){ const lost=hash2(i,j,sd)<.22+.42*(t/L)||noise(t/38,j*.3,sd)>.42; if(!lost) l.push(at(t+(hash2(j,i,sd)-.5)*1.6,-w/2+w*j/n+(hash2(i,j+9,sd)-.5)*1.2)); }
    dots(l,Math.max(.7,.62*s),'#75664c');
  }
  else if(P==='timber'){
    base(); if(px>=5){
      if(s>.35){ g.beginPath(); const step=s>1.6?2.4:s>.8?4.8:9; for(let t=step;t<L;t+=step){ const a=at(t,-w/2),b=at(t,w/2); g.moveTo(a[0],a[1]); g.lineTo(b[0],b[1]); } g.strokeStyle='rgba(18,14,9,.42)'; g.lineWidth=clamp(s*.4,.5,1.4); g.stroke(); }
      // boards that have gone, and newer ones put in their place
      for(let t=6,i=0;t<L-6;t+=8,i++){ const r=hash2(i,5,sd), q=(hash2(i,6,sd)-.5)*w*.6; if(r<.07) slab(t,t+2.6,q-w*.13,q+w*.13,'#0f1516'); else if(r<.16) slab(t,t+3.5,-w/2,w/2,'#665439'); }
      dots(piles(s>.8?7:14,w/2),Math.max(.8,.6*s),'#7d6c50');
      if(s>.6&&L>70) for(let n=Math.floor(L/90),i=0;i<=n;i++){ const t=L*(.2+.7*hash2(i,8,sd)), q=(hash2(i,9,sd)<.5?-1:1)*w*.26; block(t,t+3+4*hash2(i,3,sd),q-1.6,q+1.6,2.2,2.2,'#3a2f22','#6b5a40'); }
    } }
  else if(P==='wharf'){
    base(); if(px>=6){ strip(w/2-.8,Math.max(.7,1.1*s),'#38372f'); strip(-w/2+.8,Math.max(.7,1.1*s),'#38372f');
      if(s>.35){ g.beginPath(); for(let t=30;t<L;t+=30){ const a=at(t,-w/2),b=at(t,w/2); g.moveTo(a[0],a[1]); g.lineTo(b[0],b[1]); } g.strokeStyle='rgba(20,20,17,.3)'; g.lineWidth=1; g.stroke(); }
      for(const e of [-1,1]){ if(w>14) strip(e*(w/2-3.4),clamp(.5*s,.5,1.4),'#8f8a78'); if(w>34) strip(e*(w/2-Math.min(19,w*.4)),clamp(.5*s,.5,1.4),'#8f8a78'); }
      if(w>20&&s>.35){ g.setLineDash([9*s,7*s]); strip(0,clamp(.5*s,.6,1.600),'#a08a45'); g.setLineDash([]); }
      if(s>.5) dots(piles(22,w/2-1),Math.max(.8,.7*s),'#1d1e1b'); } }
  else if(P==='shed'){
    base(); if(px>=4){ const roof=PIER_ROOFS[sd%PIER_ROOFS.length], wall='#6a5145', e=Math.max(2.5,w*.13), hd=Math.min(15,L*.12);
      if(s>.5) dots(piles(18,w/2-.8),Math.max(.7,.6*s),'#1d1e1b');
      const span=L-hd-Math.min(16,L*.08), n=Math.max(1,Math.round(span/150)), order=[...Array(n).keys()]; if(at(L,0)[1]<at(0,0)[1]) order.reverse();
      const head=()=>{ block(0,hd,-w/2,w/2,13,13,'#7b5f50','#5f594d'); if(px>9&&s>.4){ const a=at(1.5,-w*.36,13),b=at(1.5,w*.36,13); g.beginPath(); g.moveTo(a[0],a[1]); g.lineTo(b[0],b[1]); g.strokeStyle='#a39a80'; g.lineWidth=Math.max(1,1.2*s); g.stroke(); } };
      const body=()=>{ for(const i of order){ const a=hd+span*i/n+(i?1:0), b=hd+span*(i+1)/n-1; block(a,b,-w/2+e,w/2-e,8,11.5,wall,roof);
        if(px>9){ for(let t=a+9;t<b-6;t+=22) slab(t,t+7,-w*.07,w*.07,hash2(Math.round(t),4,sd)<.12?'#d9c88e':'#7a8683',12);
          if(s>.7) for(const q of [-w/2+e,w/2-e]) if(at(a,q)[1]>at(a,0)[1]+.5) for(let t=a+6;t<b-6;t+=14){ const A=at(t,q,.3),B=at(t+6,q,.3),C=at(t+6,q,5),D=at(t,q,5); poly([A,B,C,D],hash2(Math.round(t),7,sd)<.1?'#cdb878':'#2b2724'); } } } };
      if(at(0,0)[1]<at(L,0)[1]){ head(); body(); } else { body(); head(); } } }
  else if(P==='fish'){
    const T=Math.min(26,L*.18), h=w*1.9; if(px<2){ base(); g.lineCap='round'; return; } const flat=(t0,t1,q)=>slab(t0,t1,-q,q,INK.casing), k=1/s; dots([...piles(12,w/2+.4),at(L-1,-h),at(L-1,h),at(L-T*.5,-h),at(L-T*.5,h)],Math.max(.8,.7*s),'#7d6c50'); flat(L-T*.6-k,L+k,h+k); base(); slab(L-T*.6,L,-h,h,K.deck);
    if(s>.6){ g.beginPath(); const step=s>1.6?2.4:4.8; for(let t=step;t<L;t+=step){ const q=t>L-T*.6?h:w/2,a=at(t,-q),b=at(t,q); g.moveTo(a[0],a[1]); g.lineTo(b[0],b[1]); } g.strokeStyle='rgba(18,14,9,.35)'; g.lineWidth=clamp(s*.35,.5,1.2); g.stroke(); }
    if(s>.45){ strip(w/2-.2,clamp(.35*s,.6,1.3),'#a8987a'); strip(-w/2+.2,clamp(.35*s,.6,1.3),'#a8987a'); block(L-T*.45,L-T*.15,-h*.42,h*.42,3.4,5.4,'#4d4130','#4b6a60'); const l=[]; for(let t=15,i=0;t<L-T*.6;t+=30,i++) l.push(at(t,(i%2?1:-1)*(w/2-.4),s>.6?4:0)); dots(l,Math.max(1,.55*s),'#e9d9a0'); } }
  else if(P==='marina'){
    const walk=Math.min(3.4,w*.25), deck=K.deck; if(px<7){ strip(0,Math.max(1,walk*s),deck); if(px>3){ const l=[]; for(let t=5,i=0;t<L;t+=9,i++) for(const e of [-1,1]) if(hash2(i,e+3,sd)<.75) l.push(at(t,e*w*.28)); dots(l,Math.max(.6,1.500*s),'#a9a79c'); } g.lineCap='round'; return; }
    const B=(w-walk)/2, slip=clamp(B*.36,3.6,8), n=Math.max(1,Math.floor((L-2)/slip)), a0=L-n*slip;
    for(const e of [-1,1]) for(let i=0;i<=n;i++) if(i%2===0||i===n) slab(a0+i*slip-.5,a0+i*slip+.5,e*walk/2,e*(walk/2+B*.86),deck);
    strip(0,walk*s+1.5,INK.casing); strip(0,walk*s,deck);
    // a boat in most of the slips, bow toward the walk or away from it
    for(const e of [-1,1]) for(let i=0;i<n;i++){ const r=hash2(i,e+20,sd); if(r<.2) continue; const t=a0+(i+.5)*slip, l=B*(.52+.32*hash2(i,e+30,sd)), b=Math.min(slip*.68,l*.34), q0=e*(walk/2+.9), dir=hash2(i,e+40,sd)<.6?0:1, f=(x,y)=>{ const u=dir?1-y:y; return at(t+x*b/2,q0+e*u*l); };
      const hull=HULLS[Math.floor(hash2(i,e+50,sd)*HULLS.length)]; poly([f(-.92,0),f(.92,0),f(1,.55),f(.62,.84),f(0,1),f(-.62,.84),f(-1,.55)],hull);
      if(s>.55){ if(hash2(i,e+60,sd)<.42){ poly([f(-.5,.12),f(.5,.12),f(.5,.4),f(-.5,.4)],'#5a4a36'); const m=f(0,.58),u=f(0,.1); g.beginPath(); g.moveTo(u[0],u[1]); g.lineTo(m[0],m[1]); g.strokeStyle='#ddd8c8'; g.lineWidth=Math.max(.7,.35*s); g.stroke(); if(o.up>.3){ g.beginPath(); g.moveTo(m[0],m[1]); g.lineTo(m[0],m[1]-l*.75*.55*s*o.up); g.lineWidth=Math.max(.6,.22*s); g.stroke(); } }
        else { poly([f(-.62,.2),f(.62,.2),f(.6,.56),f(.3,.68),f(-.3,.68),f(-.6,.56)],tint(hull,1.18)); poly([f(-.5,.5),f(.5,.5),f(.26,.63),f(-.26,.63)],'#28343a'); } } }
    if(s>.6){ const l=[]; for(let i=0;i<=n;i+=4) l.push(at(a0+i*slip,0)); dots(l,Math.max(.9,.4*s),'#e9d9a0'); } }
  g.lineCap='round'; }
const tint=(c,k)=>'#'+[1,3,5].map(i=>clamp(Math.round(parseInt(c.slice(i,i+2),16)*k),0,255).toString(16).padStart(2,'0')).join('');

/* where a ship set down near a pier ties up: alongside, bow out to sea */
function berth(items,c,w,d){ let b=null,bd=1e9; for(const i of items){ if(i.k!=='pier'||i.un) continue; const n=nearest(c[0],c[1],path(i)), far=n.d-pierW(i)/2; if(far<w/2+30&&far<bd){ bd=far; b=[i,n]; } }
  if(!b) return boxAt(c,w,d,Math.PI/2); const [it,n]=b, l=path(it), a=l[0], e=l[l.length-1], ang=n.ang, u=[Math.cos(ang),Math.sin(ang)], k=(e[0]-a[0])*u[0]+(e[1]-a[1])*u[1]<0?-1:1, o=[u[0]*k,u[1]*k], side=[-o[1],o[0]], q=(c[0]-n.x)*side[0]+(c[1]-n.y)*side[1]<0?-1:1, off=pierW(it)/2+w/2+2;
  const t0=(n.x-a[0])*o[0]+(n.y-a[1])*o[1], L=(e[0]-a[0])*o[0]+(e[1]-a[1])*o[1], t=L>d+10?clamp(t0,d/2+5,L-d/2):t0; // keep the whole ship beside the pier when it fits
  return boxAt([0,1].map(i=>[n.x,n.y][i]+o[i]*(t-t0)+side[i]*q*off),w,d,Math.atan2(o[1],o[0])+Math.PI/2); }
