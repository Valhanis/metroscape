/* Tunnels: the line of the tube underground, and the way down into it at each end.
   A road or railway sinks between concrete walls to a portal. The way down starts past
   any street that crosses at the mouth and stops short of water, streets and your own
   buildings, so it fits whatever is there. Where the tunnel dives straight under the
   shore it is dug into the road that leads there instead. */
'use strict';
const TUBE={concrete:'#aca692', wall:'#6f6c61', dark:'#07090a', edge:'#8f8c7d'};
/* half the width of the way down */
const tubeHalf=it=>isRoad(it.k)?wide(it):((it.tk||1)-1)*2.25+3.4;
const tubeMost=it=>({highway:64,avenue:48,rail:52,metro:44})[it.k]||36;
/* a subway only has a portal where it comes up and runs on in the open */
const comesUp=(it,c,lines)=>it.k!=='metro'||it.tm!=='bus'&&lines.some(o=>o!==it&&o.k==='metro'&&o.st!=='tunnel'&&(p=>dist(p[0],c)<14||dist(p[p.length-1],c)<14)(path(o)));

/* The two ends of a tunnel: {t0, t1} is how far along the way down starts and where the portal stands. */
function mouthsOf(look,it,metro){ const P=path(it), L=pathLen(P); if(L<30) return []; return [0,1].map(e=>{ const p=e?[...P].reverse():P; if(!comesUp(it,p[0],metro)) return null; return {it,p,back:0,...(wayDown(look,it,p,L)||leadIn(look,it,p,L)||{t0:0,t1:0})}; }); }
function wayDown(look,it,p,L){ const hw=tubeHalf(it), most=Math.min(tubeMost(it),L*.35), far=Math.min(most+34,L*.45), a=pointAt(p,0);
  const runsOn=g=>(g[4].k===it.k||isRoad(g[4].k)&&isRoad(it.k))&&Math.abs(((g[2]-g[0])*a.ux+(g[3]-g[1])*a.uy)/(dist([g[0],g[1]],[g[2],g[3]])||1))>.8&&Math.min(dist([g[0],g[1]],p[0]),dist([g[2],g[3]],p[0]))<look.C+14;
  const free=t=>{ const q=pointAt(p,t); for(const w of [0,hw+3,-hw-3]) if(look.wet(q.x-q.uy*w,q.y+q.ux*w)) return false;
    if(look.around(q.x,q.y,hw+4).some(g=>g[4].id!==it.id&&!(t<hw+30&&runsOn(g))&&segDist(q.x,q.y,g[0],g[1],g[2],g[3])<g[4].hw+hw+3)) return false;
    return !look.blds.some(b=>!b.void&&boxHit(box(b),[q.x,q.y,q.x,q.y],hw+3)&&(inItem(q.x,q.y,b)||nearest(q.x,q.y,path(b),true).d<hw+3)); };
  let t0=0; while(t0<34&&t0<far&&!free(t0)) t0+=2; let t1=t0; while(t1+2<=Math.min(far,t0+most)&&free(t1+2)) t1+=2; t1-=3;
  return t1-t0<12?null:{t0,t1}; }
/* Down along the road or track that joins the mouth. back: how much of the line is that road's. */
function leadIn(look,it,p,L){ const c=p[0], hw=tubeHalf(it); for(const o of look.lines){ if(o.st||o.rp||!(isRoad(o.k)&&isRoad(it.k)||o.k===it.k)) continue; const q=path(o), e=dist(q[0],c)<12?0:dist(q[q.length-1],c)<12?1:-1; if(e<0) continue;
    const l=pathLen(q), back=Math.min(tubeMost(it)*.8,l-4); if(back<12) continue; const a=e?portion(q,l-back,l):portion(q,back,0), w=(t,z=pointAt(a,t))=>look.around(z.x,z.y,2).some(g=>g[4].id!==o.id&&g[4].id!==it.id&&segDist(z.x,z.y,g[0],g[1],g[2],g[3])<g[4].hw+hw*.6+2); let t0=0; for(let t=0;t<back-4;t+=2) if(w(t)) t0=t+2;
    if(back-t0<12) continue; return {p:[...a.slice(0,-1),...p],back,t0,t1:back}; } return null; }
/* ground kept clear of buildings */
const mouthRoom=(it,m)=>{ const q=portion(m.p,m.back?m.t0:0,Math.max(m.t1,4)+5), w=tubeHalf(it)+4.5; return [...beside(q,w),...beside(q,-w).reverse()]; };

/* The tube: a see-through band with a fine line down each side, so it can't be taken for a road or a border.
   o: {X,Y,s,trace}, c: colour, hp: half its width on screen, a: how strongly it shows. */
function drawTube(g,p,o,c,hp,a,view){ const {s,trace}=o; g.save(); g.setLineDash([]); g.lineCap='butt'; g.lineJoin='round';
  g.beginPath(); trace(p); g.strokeStyle=c; g.globalAlpha=a*.36; g.lineWidth=hp*2; g.stroke();
  g.globalAlpha=a; g.lineWidth=clamp(hp*.22,.8,1.8); g.beginPath(); for(const e of [1,-1]) trace(beside(p,e*hp/s)); g.stroke(); g.restore(); }

/* A portal from far off: a short bar across the line, its tips turned out, as on a printed map. */
function drawPortalMark(g,m,o,hp){ const {X,Y}=o, q=pointAt(m.p,0), x=X(q.x), y=Y(q.y), w=hp+2.2, k=2.6, at=(t,n)=>[x+q.ux*t-q.uy*n,y+q.uy*t+q.ux*n]; g.save(); g.lineCap='round'; g.lineJoin='round'; g.setLineDash([]);
  for(const [c,l] of [[INK.casing,3.6],['#d8d3c2',1.6]]){ g.beginPath(); [at(-k,-w-k),at(0,-w),at(0,w),at(-k,w+k)].forEach((c,i)=>i?g.lineTo(...c):g.moveTo(...c)); g.strokeStyle=c; g.lineWidth=l; g.stroke(); } g.restore(); }

/* The way down and its portal, close up. tone: colour of the road above. */
function drawMouth(g,it,m,o,tone,kerb,meets){ const {X,Y,s}=o, hw=tubeHalf(it), rail=!isRoad(it.k), poly=(l,c)=>{ g.beginPath(); l.forEach((q,i)=>i?g.lineTo(X(q[0]),Y(q[1])):g.moveTo(X(q[0]),Y(q[1]))); g.closePath(); if(c){ g.fillStyle=c; g.fill(); } }, line=(l,c,w)=>{ g.beginPath(); l.forEach((q,i)=>i?g.lineTo(X(q[0]),Y(q[1])):g.moveTo(X(q[0]),Y(q[1]))); g.strokeStyle=c; g.lineWidth=w; g.stroke(); };
  g.save(); g.setLineDash([]); g.lineCap='butt'; g.lineJoin='round'; g.globalAlpha=1;
  // level ground first, then down
  if(m.t0>0&&!rail&&!m.back){ const q=portion(m.p,0,m.t0+1); line(q,kerb,hw*2*s+Math.min(5,1.2+s*1.6)); const a=q[0], b=q[q.length-1], f=g.createLinearGradient(X(a[0]),Y(a[1]),X(b[0]),Y(b[1])); f.addColorStop(0,meets); f.addColorStop(.35,meets); f.addColorStop(1,tone); line(q,f,hw*2*s); }
  if(m.t1<=m.t0){ const q=pointAt(m.p,0), r=Math.min(16,hw*1.4), z=[q.x-q.ux*r,q.y-q.uy*r], f=g.createLinearGradient(X(q.x),Y(q.y),X(z[0]),Y(z[1])); f.addColorStop(0,'rgba(7,9,10,1)'); f.addColorStop(.2,'rgba(7,9,10,.9)'); f.addColorStop(1,'rgba(7,9,10,0)'); line([[q.x,q.y],z],f,hw*2*s); }
  const n=Math.max(4,Math.ceil((m.t1-m.t0)/6)), T=Array.from({length:n+1},(_,i)=>lerp(m.t0,m.t1,i/n)), Q=T.map(t=>{ const q=pointAt(m.p,t); return [q.x,q.y]; });
  if(m.t1>m.t0){ const l=beside(Q,hw), r=beside(Q,-hw), low=z=>z.map((c,i)=>[c[0],c[1]+2.6*i/n]), A=Q[0], B=Q[n];
    g.save(); poly([...l,...r.slice().reverse()]); g.clip(); const fall=(a,b)=>{ const f=g.createLinearGradient(X(A[0]),Y(A[1]),X(B[0]),Y(B[1])); f.addColorStop(0,a); f.addColorStop(.1,a); f.addColorStop(.5,mixed(b,a,.62)); f.addColorStop(.93,b); f.addColorStop(1,b); return f; };
    poly([...l,...r.slice().reverse()],fall(TUBE.wall,'#23241f')); const L=low(l), R=low(r); poly([...L,...R.slice().reverse()],fall(rail?'#2b2d2a':tone,TUBE.dark));
    if(rail) for(const t of laid(it)){ const w=nearest(A[0],A[1],t), off=(w.x-A[0])*-pointAt(m.p,m.t0).uy+(w.y-A[1])*pointAt(m.p,m.t0).ux; for(const k of [-.75,.75]) line(low(beside(Q,off+k)),fall('#8d9490','#1a1d1c'),Math.max(.6,.22*s)); }
    else if(hw>8) line(low(Q),fall(it.k==='highway'?'#26292a':'#a9a592',TUBE.dark),Math.max(.7,.4*s));
    g.restore(); for(const e of [l,r].map((_,i)=>beside(Q,(i?-1:1)*(hw+.7)))){ line(e,INK.casing,Math.max(2.2,2.4*s)); line(e,TUBE.concrete,Math.max(1,1.3*s)); } }
  // the portal: a concrete beam over the road between two blocks
  const q=pointAt(m.p,Math.max(0,m.t1-(m.back?1.5:0))), k=Math.max(3.4,2.4/s), at=(t,w)=>[q.x+q.ux*t-q.uy*w,q.y+q.uy*t+q.ux*w], slab=(a,b,c,d)=>[at(a,c),at(b,c),at(b,d),at(a,d)], w=hw+2.6, all=[[0,k,-w,w],[-1,k+.8,w-1.2,w+1.6],[-1,k+.8,-w-1.6,-w+1.2]];
  g.globalAlpha=.5; g.save(); g.translate(1.5*s,2.5*s); for(const z of all) poly(slab(...z),'#000'); g.restore(); g.globalAlpha=1;
  g.strokeStyle=INK.casing; g.lineWidth=Math.max(1.4,.9*s); for(const z of all){ poly(slab(...z)); g.stroke(); } all.forEach((z,i)=>poly(slab(...z),i?'#c4bda6':TUBE.concrete));
  if(s>.8) line([at(k*.28,-w+1.2),at(k*.28,w-1.2)],'#7f7b6c',Math.max(.7,.45*s));
  g.restore(); }
