/* When a neighborhood is removed or changes its outline, the ground it leaves goes to the ward around it, and ground it
   gains goes to it. This works out which streets there give way and what is laid instead. It changes nothing itself: the
   plan is shown first (see "handing ground over" in app.js). Works on named streets too, which refit in links.js leaves alone. */
'use strict';

const ownStreets = a => !!a && !!a.pat && !(PATTERNS[a.pat]||PATTERNS.grid).none;
const openRoad = i => isRoad(i.k)&&!i.st&&!i.rp&&!i.gm&&!i.un&&i.k!=='highway';
const atEnd = (p,e) => e?p[p.length-1]:p[0];
/* every so many metres along a line: [x, y, how far along] */
const stepsOf = (p,gap) => { const L=pathLen(p), n=Math.max(1,Math.ceil(L/gap)), out=[]; for(let i=0;i<=n;i++){ const q=pointAt(p,L*i/n); out.push([q.x,q.y,L*i/n]); } return out; };
/* the stretches where a test holds, as [from, to] along the line */
const stretches = (S,ok) => { const out=[]; let a=null, b=0; for(const q of S){ if(ok(q[0],q[1])){ if(a===null) a=q[2]; b=q[2]; } else if(a!==null){ out.push([a,b]); a=null; } } if(a!==null) out.push([a,b]); return out; };
const tenths = p => p.map(q=>[r1(q[0]),r1(q[1])]);
/* how much of a line lies on one of these streets */
function follows(p, streets, off=6){ const S=stepsOf(p,12), b=boxOf(p), L=streets.filter(q=>boxHit(box(q),b,off)); let n=0; for(const [x,y] of S) if(L.some(q=>boxHit(box(q),[x,y,x,y],off)&&nearest(x,y,path(q)).d<off)) n++; return n/S.length; }

/* changed: [{was, now}] for each neighborhood, now null when it is gone. items: the city with that change made.
   keep: ids of streets to leave where they are. Returns null when there is nothing to do, else
   {ops: [[id, item or null]], fresh: ids laid, unsure: streets on their way out that may have been drawn by hand,
    kept: those of them that stay, zone} */
function handOver(items, ground, changed, keep, makeIds){
  const a=layOver(items,ground,changed,keep,makeIds,false); if(!a||!a.rims||a.ends<=0) return a;
  /* the road round the outside was holding streets together that nothing else can: see whether leaving it does better */
  const b=layOver(items,ground,changed,keep,makeIds,true); return b?b.ends<a.ends?b:a:a.fresh.length?a:null; }
function layOver(items, ground, changed, keep, makeIds, rims){
  changed=changed.filter(c=>c.was&&(!c.now||String(c.was.p)!==String(c.now.p)||c.was.s!==c.now.s)); if(!changed.length) return null;
  const all=[...items.values()], zone=boxOf(changed.flatMap(c=>[c.was,c.now]).filter(Boolean).flatMap(a=>{ const b=box(a); return [[b[0],b[1]],[b[2],b[3]]]; })), outer=[zone[0]-60,zone[1]-60,zone[2]+60,zone[3]+60];
  const byOrder=(a,b)=>(b.o||0)-(a.o||0)||(a.id<b.id?1:-1), hoods=all.filter(i=>i.k==='hood'&&!i.un&&boxHit(box(i),zone,60)).sort(byOrder), wards=all.filter(i=>i.k==='district'&&!i.un&&boxHit(box(i),zone,60)).sort(byOrder), now=new Map(changed.filter(c=>c.now).map(c=>[c.now.id,c]));
  const topHood=(x,y)=>hoods.find(q=>inItem(x,y,q))||null, topWard=(x,y)=>wards.find(q=>inItem(x,y,q))||null;
  /* whose streets go here now, or null where nothing has changed hands */
  const goesTo=(x,y)=>{ const q=topHood(x,y); if(q){ const c=now.get(q.id); return c&&ownStreets(q)&&!inItem(x,y,c.was)?q:null; } return changed.some(c=>inItem(x,y,c.was))?topWard(x,y):null; };
  const rim=(x,y,l)=>Math.min(1e9,...l.map(a=>{ const b=box(a); return x<b[0]-60||y<b[1]-60||x>b[2]+60||y>b[3]+60?1e9:nearest(x,y,path(a),true).d; }));
  const olds=changed.map(c=>c.was), others=[...hoods.filter(q=>!now.has(q.id)),...wards];
  /* the road round the outside belonged to the old outline, unless something else has its edge there too */
  const onRim=(x,y)=>rim(x,y,olds)<14&&rim(x,y,others)>14&&!hoods.some(q=>inItem(x,y,q)), apart=(x,y)=>rim(x,y,others.filter(q=>q.k==='hood'))>14, inPlay=(x,y)=>rims?!!goesTo(x,y)&&rim(x,y,olds)>14&&apart(x,y):!!goesTo(x,y)&&apart(x,y)||onRim(x,y);
  const near=all.filter(i=>i.k==='water'||i.k==='land'||isDist(i.k)||boxHit(box(i),zone,700)), look0=new Lookup(near.filter(i=>!openRoad(i)),ground);
  const built=near.filter(i=>i.k==='building'&&!i.un&&!(FORMS[i.bf]||{}).boat&&boxHit(box(i),outer,20)), room=9;
  const plots=new Map(); for(const b of built){ const q=box(b); for(let i=Math.floor((q[0]-room)/60);i<=Math.floor((q[2]+room)/60);i++) for(let j=Math.floor((q[1]-room)/60);j<=Math.floor((q[3]+room)/60);j++){ const k=i*100003+j; plots.has(k)?plots.get(k).push(b):plots.set(k,[b]); } }
  const clear=(x,y)=>!(plots.get(Math.floor(x/60)*100003+Math.floor(y/60))||[]).some(b=>boxHit(box(b),[x,y,x,y],room)&&(inItem(x,y,b)||nearest(x,y,path(b),true).d<room));
  const fillers=[...new Set([...wards,...changed.map(c=>c.now)])].filter(ownStreets);
  if(!fillers.length) return null;
  const ideal=fillers.map(a=>[a,suggestStreets(a,look0,outer)]), roads=near.filter(i=>openRoad(i)&&boxHit(box(i),outer,0));

  /* what gives way. A street the new owner would lay in the same place stays, and so does one that follows a shore or
     a park, or that a ramp or a bridge comes down on. */
  const tips=near.filter(i=>isRoad(i.k)&&(i.rp||isCrossing(i))).flatMap(i=>[path(i)[0],path(i)[path(i).length-1]]).filter(q=>boxHit(outer,[q[0],q[1],q[0],q[1]],0));
  const beside=(x,y)=>{ for(let a=0;a<8;a++){ const c=Math.cos(a*Math.PI/4), s=Math.sin(a*Math.PI/4); if(look0.wet(x+c*42,y+s*42)||look0.inPark(x+c*28,y+s*28)||!clear(x+c*24,y+s*24)) return true; } return false; };
  const out=[], unsure=[], kept=[]; let edged=0; let layouts=null;
  /* the layouts the old streets may have come from, so that anything drawn by hand stands out */
  const known=it=>{ if(it.by||it.eg||follows(path(it),olds.map(a=>({id:'~rim',k:'street',p:[...path(a),path(a)[0]]})),14)>.6) return true;
    if(!layouts){ const inside=roads.filter(r=>stepsOf(path(r),25).some(([x,y])=>goesTo(x,y))); layouts=changed.flatMap(c=>{ const from=[]; let best=[], bn=-1; const tries=[...new Set([c.was.pat,...Object.keys(PATTERNS)])].filter(k=>k&&!PATTERNS[k]?.none&&PATTERNS[k]); for(const pat of tries){ const l=suggestStreets({...c.was,k:'hood',pat},look0), n=inside.filter(r=>follows(path(r),l)>.7).length; if(n>bn){ bn=n; best=l; } if(pat===c.was.pat&&n>inside.length*.35) break; } from.push(...best); return from; }); const bare=new Lookup(near.filter(i=>!openRoad(i)&&!changed.some(c=>c.was.id===i.id)),ground); for(const w of wards) layouts.push(...suggestStreets(w,bare,outer)); }
    return follows(path(it),layouts)>.7; };
  for(const it of roads){ const S=stepsOf(path(it),6), L=S[S.length-1][2], mine=S.filter(q=>inPlay(q[0],q[1])), share=mine.length/S.length; if(!share||share*L<Math.min(20,L*.5)) continue;
    if(mine.filter(q=>beside(q[0],q[1])).length>mine.length*.6||tips.some(t=>nearest(t[0],t[1],path(it)).d<wide(it)+4)) continue;
    const runs=stretches(S,(x,y)=>!inPlay(x,y)).filter(([a,b])=>b-a>12), bits=stretches(S,inPlay).map(([a,b])=>portion(path(it),a,b)).filter(p=>pathLen(p)>1);
    if(bits.length&&bits.every(p=>{ const c=pointAt(p,pathLen(p)/2), o=goesTo(c.x,c.y), l=(ideal.find(q=>q[0]===o)||[])[1]; return l&&follows(p,l.filter(q=>(q.k==='alley')===(it.k==='alley')),4)>.85; })) continue;
    /* a main road that runs on outside, or a street that does at both ends, was only passing through */
    if((share>.5||share*L>40)&&!known(it)){ if(it.k==='avenue'?runs.length:runs.length&&runs[0][0]<1&&runs[runs.length-1][1]>L-1&&runs.length>1) continue; if(keep.has(it.id)){ kept.push(it.id); continue; } unsure.push(it.id); }
    if(!rims&&mine.filter(q=>rim(q[0],q[1],olds)<14).length>mine.length*.6) edged++;
    out.push([it,share>.85?[]:runs]); }

  const work=new Map(near.map(i=>[i.id,i])), touched=new Map(); let n=0; const set=(id,v)=>{ v?work.set(id,v):work.delete(id); touched.set(id,v); };
  const redrawn=(it,p)=>{ const {s,cr,by,...o}=it; return {...o,p:tenths(p),...(it.s&&p.length>2?{s:1}:{})}; };
  for(const [it,runs] of out){ if(!runs.length){ set(it.id,null); continue; } const {by,...own}=it; runs.forEach(([a,b],i)=>{ const q=redrawn({...own,s:0},simplify(portion(path(it),a,b),.4)); if(i) q.id='+'+n++; set(q.id,q); }); }

  /* the new owner's streets, wherever the ground is free for them */
  const look=new Lookup(work.values(),ground), fresh=new Set();
  for(const [a] of ideal) for(const q of suggestStreets(a,look,outer,clear)){ const p=path(q), S=stepsOf(p,8), may=(x,y)=>{ const o=goesTo(x,y); return o?o===a:(topHood(x,y)||topWard(x,y))===a&&rim(x,y,[...olds,...changed.map(c=>c.now).filter(Boolean)])<40; };
    for(const [u,v] of stretches(S,may)){ if(v-u<35||S.filter(z=>z[2]>=u&&z[2]<=v&&goesTo(z[0],z[1])).length<4) continue; const whole=v-u>S[S.length-1][2]-1, id='+'+n++; const o=whole?{...q,id}:{id,k:q.k,p:tenths(simplify(portion(p,u,v),q.s?1.5:.4))}; work.set(id,o); touched.set(id,o); fresh.add(id); } }
  tieUp(work,touched,fresh,{look,clear,items,goesTo,zone,set:(id,v)=>{ set(id,v); if(!v) fresh.delete(id); },redrawn});

  const laid=[...touched].filter(([id,v])=>v&&id[0]==='+'), ids=makeIds(laid.map(q=>q[1])), to=new Map(laid.map(([id],i)=>[id,ids[i]])), ops=[];
  for(const [id,v] of touched){ if(!v&&!items.has(id)) continue; ops.push(v?[to.get(id)||id,{...v,id:to.get(id)||id}]:[id,null]); }
  return ops.length||kept.length?{ops,rims:edged,ends:hanging(work,zone)-hanging(items,zone),fresh:[...fresh].map(id=>to.get(id)),unsure,kept,zone,owner:id=>{ const o=ops.find(q=>q[0]===id), c=o&&o[1]&&pointAt(path(o[1]),pathLen(path(o[1]))/2); return c&&(topHood(c.x,c.y)||topWard(c.x,c.y)); }}:null;
}

/* how many street ends in a box meet nothing */
function hanging(items, zone){ const l=[...items.values()].filter(i=>isRoad(i.k)&&boxHit(box(i),zone,60)); let n=0; for(const it of l) if(openRoad(it)) for(const e of [0,1]){ const E=atEnd(path(it),e); if(boxHit(zone,[E[0],E[1],E[0],E[1]],40)&&!l.some(r=>r!==it&&boxHit(box(r),[E[0],E[1],E[0],E[1]],30)&&nearest(E[0],E[1],path(r)).d<=wide(r)+3.5)) n++; } return n; }

/* Street ends left hanging: carried on to the next road, bent over to one close by, or, for a new street, cut back to
   the last corner. Ends that were dead ends before are left as they are. */
function tieUp(work, touched, fresh, o){
  const {look,clear,items,zone}=o, inZone=(q,m)=>q[0]>zone[0]-m&&q[1]>zone[1]-m&&q[0]<zone[2]+m&&q[1]<zone[3]+m;
  let roads=null; const set=(id,v)=>{ roads=null; o.set(id,v); }, list=()=>roads||(roads=[...work.values()].filter(i=>isRoad(i.k)&&i.st!=='tunnel'&&boxHit(box(i),zone,300))), hit=(l,it,q,m)=>l.find(r=>r.id!==it.id&&boxHit(box(r),[q[0],q[1],q[0],q[1]],m+30)&&nearest(q[0],q[1],path(r)).d<=(m<0?-m:wide(r)+m)), before=[...items.values()].filter(i=>isRoad(i.k)&&boxHit(box(i),zone,300));
  const meets=(l,it,q,m=3)=>{ for(const r of l) if(r.id!==it.id&&r.k!=='highway'&&!r.st&&boxHit(box(r),[q[0],q[1],q[0],q[1]],m+1)){ const c=nearest(q[0],q[1],path(r)); if(c.d<m) return [c.x,c.y]; } return null; };
  const fits=(a,b)=>{ const L=dist(a,b); for(let t=4;t<L;t+=5){ const x=lerp(a[0],b[0],t/L), y=lerp(a[1],b[1],t/L); if(look.wet(x,y)||look.inPark(x,y)||!clear(x,y)) return false; } return true; };
  const wasDead=(it,E)=>{ const w=items.get(it.id); return !!w&&[0,1].some(e=>dist(atEnd(path(w),e),E)<1)&&!hit(before,it,E,3); };
  for(let pass=0;pass<4;pass++){ let more=false;
    for(const {id} of list()) for(const e of [0,1]){ const it=work.get(id); if(!it||!openRoad(it)) continue; const p=path(it), L=pathLen(p), E=atEnd(p,e); if(L<1||!inZone(E,60)) continue; const l=list(), mine=fresh.has(id)||touched.has(id); if(mine?meets(l,it,E,4.2)||hit(l,it,E,3)&&!meets(l,it,E,18):hit(l,it,E,3)) continue; if(wasDead(it,E)) continue;
      if(!mine&&!hit(before,it,E,3)) continue;
      const q=pointAt(p,e?L-1:1), s=e?1:-1, ux=q.ux*s, uy=q.uy*s; let to=null;
      for(let t=2;t<=(fresh.has(id)?170:260)&&!to;t+=2.5){ const x=E[0]+ux*t, y=E[1]+uy*t; if(look.wet(x,y)||look.inPark(x,y)||!clear(x,y)) break; to=meets(l,it,[x,y]); }
      if(!to){ let bd=fresh.has(id)?110:160; for(const r of l){ if(r.id===id||r.k==='highway'||r.st||r.rp||!boxHit(box(r),[E[0],E[1],E[0],E[1]],bd)) continue; const m=nearest(E[0],E[1],path(r)); if(m.d>=bd||m.d<1||((m.x-E[0])*ux+(m.y-E[1])*uy)/m.d<.2||!fits(E,[m.x,m.y])) continue; bd=m.d; to=[m.x,m.y]; } }
      if(to){ const pts=e?[...p,to]:[to,...p]; set(id,o.redrawn({...it,s:0},simplify(pts,.4))); more=true; continue; }
      if(!fresh.has(id)) continue;
      let back=null; for(let d=3;d<L-3;d+=3){ const z=pointAt(p,e?L-d:d); if(meets(l,it,[z.x,z.y])){ back=d; break; } }
      const other=hit(l,it,atEnd(p,1-e),3); if(back!==null){ if(back>150&&o.goesTo(...E)&&(it.s||p.length>3)) continue; set(id,o.redrawn({...it,s:0},portion(p,e?0:back,e?L-back:L))); more=true; } else if(!other||L<90){ set(id,null); more=true; } }
    if(!more) break; } }

/* Names for the streets just laid. One that carries on a named street takes its name; where it joins two, the longer one's, and
   the pair is listed so that somebody can choose. idea(ids, item, all) gives a name for one that carries on nothing.
   Returns {names: Map id → name, joins: [{names: [a, b], ids: the new pieces, runs: Map name → ids of that street}]} */
function nameOver(after, fresh, idea){
  const R=new Runs(after), names=new Map(), joins=[], left=new Set(fresh), work=new Map(after), groups=[];
  while(left.size){ const id=left.values().next().value, seen=new Set([id]), todo=[id], met=new Map(); while(todo.length) for(const j of R.next.get(todo.pop())||[]){ if(seen.has(j)) continue; const i=after.get(j); if(left.has(j)&&!i.n){ seen.add(j); todo.push(j); } else if(i.n&&!met.has(i.n)) met.set(i.n,R.of(j).filter(k=>after.get(k).n===i.n)); }
    for(const j of seen) left.delete(j); groups.push([[...seen],met]); }
  const long=l=>l.reduce((a,i)=>a+pathLen(path(after.get(i))),0), put=(ids,v)=>{ for(const i of ids){ names.set(i,v); work.set(i,{...work.get(i),n:v}); } };
  for(const [ids,met] of groups){ if(!met.size) continue; const l=[...met.keys()].sort((a,b)=>long(met.get(b))-long(met.get(a))); put(ids,l[0]); if(l.length>1) joins.push({names:l.slice(0,2),ids,runs:met}); }
  /* names only where the streets around have them */
  const near=[...after.values()].filter(i=>openRoad(i)&&!fresh.includes(i.id)), bare=near.filter(i=>!i.n).length; if(near.length&&bare<near.length*.5) for(const [ids,met] of groups) if(!met.size){ const v=idea(ids,work.get(ids[0]),work); if(v) put(ids,v); }
  return {names,joins}; }
