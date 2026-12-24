/* How a street ends. One that runs into another road is squared off there, so
   that nothing shows on the far side. One that leads nowhere ends in a way that
   suits what is around it: a cul-de-sac among houses, a railing at the water, a
   guardrail at a highway. en:[start, end] on a road holds what someone picked
   instead. Lengths are in metres. */
'use strict';

const ENDS={ round:'Round', square:'Square', bulb:'Cul-de-sac', railing:'Railing', posts:'Posts', guard:'Guardrail', fence:'Fence', open:'Open' };
const BULB=12, NECK=20; // a cul-de-sac's radius, and how far back its edges begin to widen
const canEnd=it=>isRoad(it.k)&&it.k!=='highway'&&!it.st&&!it.rp;
const workFab=k=>['shed','factory','loft'].includes(k);

/* The roads close to a street's end, itself left out. The end of a loop finds its own beginning. */
function endMeets(look,it,q,r){ return look.around(q.x,q.y,r).filter(g=>g[4].id!==it.id&&isRoad(g[4].k)); }

/* Where a street stops against the roads it meets: {back, cut} for each edge, or null where its round end shows nowhere it shouldn't. */
function flushEnd(it,q,near){
  const hw=wide(it), {ux,uy}=q, L=near.filter(g=>!g[4].st&&!g[4].rp); if(!L.length) return null;
  const over=(x,y,l)=>{ let m=1e9; for(const g of l) m=Math.min(m,segDist(x,y,g[0],g[1],g[2],g[3])-g[4].hw); return m; };
  let shows=false; for(let k=-5;k<=5&&!shows;k++){ const a=k*Math.PI/14, c=Math.cos(a), s=Math.sin(a); if(over(q.x+(ux*c-uy*s)*hw,q.y+(ux*s+uy*c)*hw,near)>.45) shows=true; } if(!shows) return null;
  const across=L.filter(g=>{ const l=Math.hypot(g[2]-g[0],g[3]-g[1]); return l>.2&&Math.abs(ux*(g[3]-g[1])-uy*(g[2]-g[0]))/l>.34; }); if(!across.length) return null;
  /* w to the left of the way in; the place nearest the middle of what it meets */
  const most=Math.max(...across.map(g=>g[4].hw))+hw+8, meet=(w,from)=>{ let best=null, bd=-.3; for(let b=from;b<=most;b+=.4){ const d=over(q.x-ux*b+uy*w,q.y-uy*b-ux*w,across); if(d<bd-.01){ bd=d; best=b; } else if(best!==null&&d>0) break; } return best; };
  const mid=meet(0,-1.5), a=meet(hw,-hw*1.6), b=meet(-hw,-hw*1.6); if(mid===null||a===null||b===null) return cornerEnd(it,q,across);
  let to=null; for(const g of across) if(!to||g[4].hw>to.hw) to=g[4]; return {kind:'flush',back:Math.max(0,mid),cut:[a-Math.max(0,mid),b-Math.max(0,mid)],to:to.k===it.k?null:to}; }

/* Two streets that turn into each other: this one stops at the far edge of the other, with the outside of the bend rounded off. */
function cornerEnd(it,q,across){ const hw=wide(it), {ux,uy}=q; let g=null, d=1e9; for(const s of across){ const n=segDist(q.x,q.y,s[0],s[1],s[2],s[3])-s[4].hw*.2; if(n<d){ d=n; g=s; } } if(d>g[4].hw+hw+2) return null;
  const l=Math.hypot(g[2]-g[0],g[3]-g[1]); let nx=-(g[3]-g[1])/l, ny=(g[2]-g[0])/l, f=nx*ux+ny*uy; if(f<0){ nx=-nx; ny=-ny; f=-f; } const at=w=>((q.x+uy*w-g[0])*nx+(q.y-ux*w-g[1])*ny-g[4].hw)/f, b=at(0), back=Math.max(0,b), cut=[at(hw)-back,at(-hw)-back]; if(b>hw*2.5+8||cut.some(c=>Math.abs(c)>hw*3+6)) return null;
  const far=dist([g[0],g[1]],[q.x,q.y])>dist([g[2],g[3]],[q.x,q.y])?[g[0],g[1]]:[g[2],g[3]], left=(far[0]-q.x)*uy-(far[1]-q.y)*ux>0; return {kind:'flush',back,cut,to:g[4].k===it.k?null:g[4],turn:left?1:0}; }

/* What a street that leads nowhere runs up against: metres to each kind of thing straight ahead. */
function endFaces(look,it,q){ const f={}, add=(k,t)=>{ if(f[k]===undefined) f[k]=t; };
  for(let t=1;t<=40;t+=3){ const x=q.x+q.ux*t, y=q.y+q.uy*t; if(look.wet(x,y)) add('water',t); if(look.inPark(x,y)) add('park',t);
    for(const g of look.around(x,y,2)){ const o=g[4]; if(o.id===it.id||segDist(x,y,g[0],g[1],g[2],g[3])>o.hw+1) continue; if(o.k==='river') add('water',t); else if(o.k==='rail'||o.k==='metro') add('rail',t); else if(o.k==='highway'||o.rp) add('highway',t); } } return f; }

/* How far to draw back so that a cul-de-sac has room, or -1 where it has none. */
function bulbRoom(look,it,P,L,e){ const r=BULB+1.5; for(let pull=0;pull<=24&&L-pull>NECK*2.2;pull+=3){ const c=pointAt(P,e?L-pull:pull); let ok=true;
    for(const g of look.around(c.x,c.y,r+2)) if(g[4].id!==it.id&&g[4].k!=='metro'&&segDist(c.x,c.y,g[0],g[1],g[2],g[3])-g[4].hw<r+(g[4].k==='rail'||g[4].k==='highway'?2:0)){ ok=false; break; }
    for(let a=0;a<12&&ok;a++){ const x=c.x+r*Math.cos(a*.5236), y=c.y+r*Math.sin(a*.5236); if(look.wet(x,y)||look.inPark(x,y)) ok=false; }
    if(ok){ const l=look.bcell.get(Math.floor(c.x/look.C)*100003+Math.floor(c.y/look.C)); if(l) for(const b of l) if(!b.void&&boxHit(box(b),[c.x,c.y,c.x,c.y],r)&&(inPoly(c.x,c.y,path(b))||nearest(c.x,c.y,path(b),true).d<r)){ ok=false; break; } }
    if(ok) return pull; } return -1; }

/* One end of a road: {kind, pull, to: what it meets}, or null for a plain end. e: 0 where the line starts, 1 where it stops. */
function endOf(look,it,e){ if(!canEnd(it)) return null; let r=look.ends.get(it.id); if(!r||r.it!==it) look.ends.set(it.id,r={it,q:[]}); if(r.q[e]!==undefined) return r.q[e]; return r.q[e]=workEnd(look,it,e); }
function workEnd(look,it,e){
  const P=path(it), L=pathLen(P), hw=wide(it); if(L<8) return null; const q=pointAt(P,e?L:0); if(!e){ q.ux=-q.ux; q.uy=-q.uy; }
  const near=endMeets(look,it,q,45), at=(x,y)=>[x,y,x,y];
  if(near.some(g=>{ const o=g[4], d=segDist(q.x,q.y,g[0],g[1],g[2],g[3]); return d<o.hw+(o.st||o.rp||o.k==='highway'?3:hw+2); })) { const f=flushEnd(it,q,near); if(f) return f; if(near.some(g=>segDist(q.x,q.y,g[0],g[1],g[2],g[3])<g[4].hw+3)) return null; }
  for(const t of look.tunnels){ const p=path(t); if(dist(p[0],[q.x,q.y])<14||dist(p[p.length-1],[q.x,q.y])<14) return null; }
  if(L>60&&nearest(q.x,q.y,portion(P,e?0:30,e?L-30:L)).d<hw+3) return null;
  // it leads nowhere
  const own=(it.en||[])[e], F=endFaces(look,it,q), d=look.districtAt(q.x,q.y)||look.districtAt(q.x-q.ux*20,q.y-q.uy*20), home=!!d&&!siteKind(d)&&['ranch','house','estate','mansion'].includes(d.fab), within=(k,m)=>F[k]!==undefined&&F[k]<=m;
  const bulb=()=>{ let back=L; for(let t=4;t<48;t+=4){ const c=pointAt(P,e?L-t:t); if(t<L&&look.around(c.x,c.y,1).some(g=>g[4].id!==it.id&&isRoad(g[4].k)&&!g[4].st&&segDist(c.x,c.y,g[0],g[1],g[2],g[3])<g[4].hw+1)){ back=t; break; } } return back<44||L<NECK*2.2?-1:bulbRoom(look,it,P,L,e); };
  let kind=own, pull=0;
  if(!kind){ if(it.k==='alley') kind='square'; else if(within('water',28)) kind=d&&(workFab(d.fab)||siteKind(d))?'open':'railing'; else if(within('park',28)) kind='posts'; else if(home){ pull=bulb(); kind=pull<0?within('highway',40)?'guard':within('rail',40)?'fence':'round':'bulb'; } else kind=within('highway',40)?'guard':within('rail',40)?'fence':'square'; }
  else if(kind==='bulb') pull=bulb();
  pull=Math.max(0,pull); if(kind==='bulb'&&L<NECK+pull+hw) kind='round';
  // an end that hangs over the water is drawn back to the shore
  if(kind!=='bulb') for(;pull<Math.min(30,L*.4);pull+=1){ const c=pointAt(P,e?L-pull:pull), s=e?1:-1, x=c.x+c.ux*s, y=c.y+c.uy*s; if(![-1,0,1].some(z=>look.wet(x-c.uy*hw*z,y+c.ux*hw*z))) break; }
  if(kind==='round'&&!pull) return {kind,pull,F}; const c=pointAt(P,e?L-pull:pull), s=e?1:-1; return {kind,pull,F,x:c.x,y:c.y,ux:c.ux*s,uy:c.uy*s}; }

/* The cul-de-sacs near a point, as pieces of road without length, for whatever keeps clear of roads. */
function bulbsNear(look,x,y,r){ const C=160; if(!look.tips){ look.tips=new Map(); for(const it of look.lines) if(isRoad(it.k)&&canEnd(it)&&it.k!=='alley'){ const p=path(it); [p[0],p[p.length-1]].forEach((q,e)=>look.put(look.tips,Math.floor(q[0]/C)*100003+Math.floor(q[1]/C),[it,e,q])); } }
  const out=[], z=r+BULB+26; for(let i=Math.floor((x-z)/C);i<=Math.floor((x+z)/C);i++) for(let j=Math.floor((y-z)/C);j<=Math.floor((y+z)/C);j++) for(const [it,e,q] of look.tips.get(i*100003+j)||[]){ if(Math.abs(q[0]-x)>z||Math.abs(q[1]-y)>z) continue; const n=endOf(look,it,e); if(!n||n.kind!=='bulb') continue; n.seg=n.seg||[n.x,n.y,n.x,n.y,{id:it.id+'~'+e,k:'street',hw:BULB,rank:0},0]; if(Math.hypot(n.x-x,n.y-y)<r+BULB) out.push(n.seg); } return out; }
/* every line piece near a point, cul-de-sacs included */
const roomAround=(look,x,y,r)=>{ const b=bulbsNear(look,x,y,r); return b.length?look.around(x,y,r).concat(b):look.around(x,y,r); };

/* The outline of a cul-de-sac as two halves, each from the far side of the circle back along the road's edge. */
function bulbSides(it,e,n){ const P=path(it), L=pathLen(P), hw=wide(it), at=(t,w)=>{ const c=pointAt(P,e?L-n.pull-t:n.pull+t), s=e?-1:1; return [c.x-c.uy*s*w,c.y+c.ux*s*w]; }, a0=1.02;
  return [1,-1].map(z=>{ const l=[]; for(let i=0;i<=14;i++){ const a=Math.PI-(Math.PI-a0)*i/14, t=Math.cos(a)*BULB, w=Math.sin(a)*BULB*z; l.push([n.x-n.ux*t+n.uy*w,n.y-n.uy*t-n.ux*w]); }
    const b=l[l.length-1], c=at(BULB*.98,hw*z), d=at(NECK,hw*z); for(let i=1;i<=5;i++){ const f=i/5; l.push([lerp(lerp(b[0],c[0],f),lerp(c[0],d[0],f),f),lerp(lerp(b[1],c[1],f),lerp(c[1],d[1],f),f)]); } return l; }); }

/* What stands across the end of a street. o: {X, Y, s} */
function drawBarrier(g,it,n,o){ const {X,Y,s}=o, hw=wide(it), at=(t,w)=>[X(n.x+n.ux*t-n.uy*w),Y(n.y+n.uy*t+n.ux*w)], bar=(t,w,c,lw)=>{ g.beginPath(); g.moveTo(...at(t,-w)); g.lineTo(...at(t,w)); g.strokeStyle=c; g.lineWidth=Math.max(1,lw*s); g.stroke(); }, dots=(t,w,gap,r,c)=>{ const m=Math.max(1,Math.round(w*2/gap)); g.fillStyle=c; g.beginPath(); for(let i=0;i<=m;i++){ const p=at(t,-w+w*2*i/m), k=Math.max(.7,r*s); g.moveTo(p[0]+k,p[1]); g.arc(p[0],p[1],k,0,6.3); } g.fill(); };
  g.save(); g.lineCap='butt'; g.setLineDash([]); g.globalAlpha=clamp((s-.45)/.3,0,1);
  if(n.kind==='railing'){ bar(1.3,hw+.6,'#8d9a98',.35); dots(1.3,hw+.6,2.6,.42,'#a9b5b2'); }
  else if(n.kind==='posts') dots(1.1,hw-.4,2.4,.5,'#b5ad94');
  else if(n.kind==='guard'){ bar(1.5,hw+1.2,'#c9c2ab',1.1); g.setLineDash([1.8*s,1.8*s]); bar(1.5,hw+1.2,'#8e3b32',1.1); }
  else if(n.kind==='fence'){ bar(1.6,hw+2.5,'#7c8482',.3); dots(1.6,hw+2.5,3.2,.36,'#98a09d'); }
  g.restore(); }

/* which way an end lies, for its name in the panel */
const endSide=(it,e)=>{ const q=path(it), a=e?q[q.length-1]:q[0], b=e?q[0]:q[q.length-1]; return Math.abs(a[1]-b[1])>Math.abs(a[0]-b[0])?(a[1]<b[1]?'North':'South'):(a[0]<b[0]?'West':'East'); };
