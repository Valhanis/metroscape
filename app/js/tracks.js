/* How railways on the ground fit together: where one runs into another it becomes a switch, an end that leads nowhere gets
   a buffer stop, and where a road passes there is a level crossing. Worked out from the lines alone, whoever drew them. */
'use strict';


const TRACK_GAP=4.5, SWITCH_R=42, onGround=it=>it.k==='rail'&&!it.st;
/* the nearest place on a line, with the way it runs there */
const footOn=(p,x,y)=>{ const n=along(p,x,y), q=pointAt(p,n.t); return {d:n.d,t:n.t,ux:q.ux,uy:q.uy}; };
const headOf=(l,t,e)=>{ const q=pointAt(l,t); return e?[-q.ux,-q.uy]:[q.ux,q.uy]; };

/* One track led smoothly out of another. l: the track, from the end that joins; T: the track it leaves. Returns [points, how far the two are still as good as one] or null. */
function switchOff(l,T){ const L=pathLen(l), LT=pathLen(T); let best=null;
  for(let t=2;t<Math.min(L-1,260);t+=2){ const q=pointAt(l,t), n=footOn(T,q.x,q.y), c=n.ux*q.ux+n.uy*q.uy, way=c<0?-1:1, turn=Math.acos(clamp(Math.abs(c),0,1)), need=Math.max(4.2,SWITCH_R*(1-Math.cos(turn))); if(n.d<need-.2||n.t<1&&!best&&t>120) continue; if(turn<.012) continue;
    const run=clamp(n.d/Math.tan(turn/2),12,95), from=n.t-way*run, ok=from>=0&&from<=LT; if(!ok&&(best||t<160)){ best=best||{t,q,n,way,run,from:clamp(from,0,LT)}; continue; } if(ok) best={t,q,n,way,run,from}; break; }
  if(!best) return null; const {t,q,way,from}=best, a=pointAt(T,from), d=Math.hypot(q.x-a.x,q.y-a.y); if(d<3) return null; if(dist([a.x,a.y],l[0])>75) return null; const out=[], N=Math.max(6,Math.ceil(d/4)); let same=0, last=[a.x,a.y];
  for(let i=0;i<=N;i++){ const u=i/N, v=1-u, k=d/3, x=v*v*v*a.x+3*v*v*u*(a.x+a.ux*way*k)+3*v*u*u*(q.x-q.ux*k)+u*u*u*q.x, y=v*v*v*a.y+3*v*v*u*(a.y+a.uy*way*k)+3*v*u*u*(q.y-q.uy*k)+u*u*u*q.y; if(nearest(x,y,T).d<1.7) same+=dist(last,[x,y]); last=[x,y]; out.push(last); }
  return [[...out,...portion(l,t,L).slice(1)],same]; }

/* {lines: the tracks, ties: the same without what lies on another track's ties, stops, slabs, signs} */
function railNet(look,it){ const N=look.nets||(look.nets=new Map()); let R=N.get(it.id); if(R&&R.it===it) return R; const p=path(it), L=pathLen(p), rails=look.rails.filter(q=>q!==it&&boxHit(box(q),box(it),14)), tk=it.tk||1;
  R={it,lines:laid(it).map(l=>l),ties:null,stops:[],slabs:[],signs:[]}; N.set(it.id,R); const cut=R.lines.map(()=>[0,0]); if(L<8){ R.ties=R.lines; return R; }
  for(const e of [0,1]){ const E=p[e?p.length-1:0], reach=q=>3+2.25*((q.tk||1)-1)+2.25*(tk-1), met=rails.filter(q=>nearest(E[0],E[1],path(q)).d<reach(q)); let M=null;
    for(const q of met){ if(!onGround(q)) continue; const P=path(q), n=footOn(P,E[0],E[1]), LP=pathLen(P), end=n.t<9||n.t>LP-9, h=headOf(p,e?L:0,e), back=n.t<9?1:-1, beside_=end?(h[0]*n.ux+h[1]*n.uy)*back>.2:true; if(!beside_) continue; const w=(q.tk||1)*1e6+LP, own=tk*1e6+L; if(end&&(w<own||w===own&&q.id>it.id)) continue; if(!M||w>M.w) M={w,q,P,n}; }
    if(M){ const T=laid(M.q); R.lines=R.lines.map((l,i)=>{ let f=e?[...l].reverse():l; const far=pointAt(f,Math.min(60,pathLen(f)*.8)); let b=null; for(const c of T){ const d=nearest(far.x,far.y,c).d; if(!b||d<b[0]) b=[d,c]; } const r=switchOff(f,b[1]); if(!r) return l; cut[i][e]=r[1]; return e?r[0].reverse():r[0]; }); }
    else if(met.length){ const q=met.filter(q=>(q.tk||1)>tk)[0]; if(q) R.lines=R.lines.map((l,i)=>{ const f=e?[...l].reverse():l, h=headOf(f,0,0), C=laid(q).map(c=>dist(c[0],f[0])<dist(c[c.length-1],f[0])?c[0]:c[c.length-1]), far=pointAt(f,Math.min(80,pathLen(f)*.8)), side=(far.x-f[0][0])*-h[1]+(far.y-f[0][1])*h[0]; let b=null; for(const c of C){ const s=(c[0]-f[0][0])*-h[1]+(c[1]-f[0][1])*h[0], v=side>=0?s:-s; if(dist(c,f[0])<9&&(!b||v>b[0])) b=[v,c]; } if(!b) return l;
        const dx=b[1][0]-f[0][0], dy=b[1][1]-f[0][1], F=pathLen(f), K=Math.min(45,F*.8), o=[]; for(let t=0;t<K;t+=4){ const q=pointAt(f,t), w=.5+.5*Math.cos(Math.PI*t/K); o.push([q.x+dx*w,q.y+dy*w]); } o.push(...portion(f,K,F)); return e?o.reverse():o; }); }
    else if(!look.wet(E[0],E[1])&&!look.parks.some(q=>q.k==='yard'&&boxHit(box(q),[...E,...E],14)&&(inItem(E[0],E[1],q)||nearest(E[0],E[1],path(q),true).d<12))){ const h=headOf(p,e?L:0,e); let sea=false; for(let d=4;d<=20;d+=4) if(look.wet(E[0]-h[0]*d,E[1]-h[1]*d)) sea=true; if(!sea&&!look.blds.some(b=>!b.void&&boxHit(box(b),[...E,...E],5)&&nearest(E[0],E[1],path(b),true).d<5)) for(const l of R.lines){ const c=l[e?l.length-1:0]; R.stops.push([c,h]); } } }
  R.ties=R.lines.map((l,i)=>{ const F=pathLen(l), [a,b]=cut[i]; return a||b?portion(l,Math.min(a,F*.45),F-Math.min(b,F*.45)):l; });
  // where roads pass
  const road=(x,y,m)=>{ let b=null; for(const g of look.around(x,y,m)){ const q=g[4]; if(!isRoad(q.k)||q.st||q.rp) continue; const e=segDist(x,y,g[0],g[1],g[2],g[3])-q.hw; if(e<m&&(!b||e<b.e)) b={e,g}; } return b; }, half=(tk-1)*TRACK_GAP/2;
  R.lines.forEach((l,i)=>{ const F=pathLen(l), hits=[]; let on=null; for(let t=0;t<=F;){ const q=pointAt(l,t), r=road(q.x,q.y,34); if(!r||r.e>12){ if(on!==null){ hits.push([on,t]); on=null; } t+=r?Math.max(1.2,r.e-8):32; continue; } if(r.e<=.2){ if(on===null) on=t; } else if(on!==null){ hits.push([on,t]); on=null; } t+=1.2; } if(on!==null) hits.push([on,F]);
    for(const [a,b] of hits) if(b-a>1.5) R.slabs.push(portion(l,a,b)); if(i) return;
    for(const [a,b] of hits){ const m=pointAt(p,clamp(along(p,...Object.values(pointAt(l,(a+b)/2)).slice(0,2)).t,0,L)), r=road(m.x,m.y,6); if(!r) continue; const g=r.g, l2=Math.hypot(g[2]-g[0],g[3]-g[1])||1, ux=(g[2]-g[0])/l2, uy=(g[3]-g[1])/l2, hw=g[4].hw, sin=Math.abs(m.ux*uy-m.uy*ux), cos=m.ux*ux+m.uy*uy; if(sin<.45) continue; const k=(m.x-g[0])*ux+(m.y-g[1])*uy, c=[g[0]+ux*k,g[1]+uy*k], turn=(m.ux*uy-m.uy*ux)<0?-1:1;
      for(const s of [1,-1]){ const o=(z,w)=>[c[0]+ux*s*z-uy*s*w,c[1]+uy*s*z+ux*s*w], side=-1, reachAt=w=>(half+3.4)/sin+Math.max(0,w*side*s*cos/sin*turn*s), z=Math.max(reachAt(0),reachAt(hw)), P=o(z,side*(hw+1)), S=[o(z,side*.5),o(z,side*(hw-.5))], mid=o(z,side*hw/2);
        const busy=look.around(P[0],P[1],3).some(q=>q[4].id!==g[4].id&&q[4].st!=='tunnel'&&q[4].k!=='metro'&&segDist(P[0],P[1],q[0],q[1],q[2],q[3])<q[4].hw+.6)||look.around(mid[0],mid[1],3).some(q=>q[4].k==='rail'&&q[4].st!=='tunnel'&&segDist(mid[0],mid[1],q[0],q[1],q[2],q[3])<2.5); if(!busy) R.signs.push({p:P,line:g[4].k==='alley'||hw<3?null:S,d:[ux*s,uy*s]}); } } });
  return R; }

/* every railway on the ground at once, so that beds, ties and rails each lie in one layer. o as in drawTrack, with more: slabs of other crossings */
function drawNets(g,nets,o,more){ const {X,Y,s,line,a,view}=o, up=.5*(o.up||0)*s, tone=mix('#343b3c','#262b2c',clamp((s-.75)/.9,0,1)), S=[...nets.flatMap(n=>n.slabs),...(more||[])];
  drawTrack(g,nets.flatMap(n=>n.lines),{...o,ties:nets.flatMap(n=>n.ties),mid:()=>{ if(S.length){ g.beginPath(); for(const l of S) line(l); g.strokeStyle=tone; g.lineWidth=5*s; g.stroke(); if(s>1.4){ g.strokeStyle='rgba(150,142,122,.2)'; g.lineWidth=2.3*s; g.stroke(); } } }});
  if(a<=0||s<.55) return; const seen=q=>q[0]>view[0]-12&&q[0]<view[2]+12&&q[1]>view[1]-12&&q[1]<view[3]+12; g.save(); g.globalAlpha=a*clamp((s-.55)/.3,0,1); g.lineCap='butt';
  const bar=(l,c,w)=>{ g.beginPath(); for(const [p,q] of l){ g.moveTo(p[0],p[1]); g.lineTo(q[0],q[1]); } g.strokeStyle=c; g.lineWidth=w; g.stroke(); }, at=(q,z=0)=>[X(q[0]),Y(q[1])-z*up], signs=nets.flatMap(n=>n.signs).filter(q=>seen(q.p));
  bar(signs.filter(q=>q.line).map(q=>q.line.map(c=>at(c))),'rgba(216,211,194,.55)',Math.max(.8,.5*s));
  if(s>1){ bar(signs.map(q=>[at(q.p),at(q.p,up?6:0)]),'#8f8d84',Math.max(1,.3*s)); for(const q of signs){ const [x,y]=at(q.p,up?6:0), r=.95*s; bar([[[x-r,y-r*.6],[x+r,y+r*.6]],[[x-r,y+r*.6],[x+r,y-r*.6]]],'#d8d3c2',Math.max(1,.36*s)); g.beginPath(); g.arc(x,y+(up?1.5*up:0),Math.max(1,.42*s),0,7); g.fillStyle='#c4473a'; g.fill(); } }
  for(const n of nets) for(const [c,h] of n.stops){ if(!seen(c)) continue; const w=1.7, d=1.1, P=(i,j)=>[c[0]+h[0]*i-h[1]*j,c[1]+h[1]*i+h[0]*j], A=P(.4,-w), B=P(.4,w), z=up?1.7:0; bar([[at(P(.4+d*2,-.75)),at(P(.4,-.75),z)],[at(P(.4+d*2,.75)),at(P(.4,.75),z)]],'#6b6a63',Math.max(1,.4*s)); bar([[at(A),at(A,z)],[at(B),at(B,z)]],'#4a3a34',Math.max(1,.4*s)); bar([[at(A,z),at(B,z)]],'#b04a3c',Math.max(1.6,.95*s)); bar([[at(P(.4,-.55),z),at(P(.4,.55),z)]],'#d8d3c2',Math.max(1.6,.95*s)); }
  g.restore(); }

/* where the drives of works, yards and parks of buildings pass over the tracks */
function driveSlabs(S,nets){ if(S.over&&S.over.n.length===nets.length&&S.over.n.every((q,i)=>q===nets[i])) return S.over.l; const l=[]; for(const K of S.blocks){ const c=Math.cos(K.ang), s=Math.sin(K.ang), out=(u,v)=>[K.o[0]+u*c-v*s,K.o[1]+u*s+v*c]; for(const d of K.drives){ const A=out(d[0],d[1]), B=out(d[2],d[3]), b=boxOf([A,B]); for(const n of nets) if(boxHit(box(n.it),b,8)) for(const t of n.lines) for(let i=1;i<t.length;i++){ if(!boxHit(boxOf([t[i-1],t[i]]),b,1)) continue; const h=crossAt(A,B,t[i-1],t[i]); if(!h) continue; const x=[lerp(A[0],B[0],h[0]),lerp(A[1],B[1],h[0])], q=along(t,...x), D=dist(A,B)||1, sin=Math.abs((B[0]-A[0])/D*q.uy-(B[1]-A[1])/D*q.ux), w=(K.lane||3.75)/Math.max(.4,sin); l.push(portion(t,Math.max(0,q.t-w),Math.min(pathLen(t),q.t+w))); } } } S.over={n:nets,l}; return l; }
