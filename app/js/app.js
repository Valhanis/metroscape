/* Editing and the interface around the map. */
'use strict';
{
const $=i=>document.getElementById(i);
/* make an element: h('button',{class:'main',onclick(){}} ,'Text',child) */
const h=(tag,a={},...kids)=>{ const e=document.createElement(tag); for(const k in a){ if(k.startsWith('on')) e.addEventListener(k.slice(2),a[k]); else if(k in e&&k!=='list'&&k!=='width') e[k]=a[k]; else e.setAttribute(k,a[k]); if(k==='class') e.className=a[k]; } e.append(...kids.flat().filter(k=>k!=null&&k!==false)); return e; };
const COLORS=['#7d8793','#8f5148','#94714a','#a08a55','#5d7f6b','#54788a','#7b6a86','#6b6f64'], BRIGHT=['#c8372d','#b99a4a','#5f9c98','#5b82b4','#7f9a4e','#a9689a','#c77a3c','#d9d4c5'];

/* the page made for players: the same map, with nothing to edit and nowhere to save */
const viewer=window.PLAYERMAP||null;
/* On the shared site: who is here. An assistant GM edits what is written, not what is drawn. */
const site=window.METRO||null, helper=!!site&&site.role!=='admin';
const NO_MAP='Assistant GMs can edit text, not the map.', noMap=()=>helper&&(toast(NO_MAP),true);
const mayWrite=(was,v)=>{ if(!helper) return true; if(isBook((v||was||{}).k)||(v||was||{}).k==='event') return true; if(!was||!v) return false; for(const k of new Set([...Object.keys(was),...Object.keys(v)])) if(was[k]!==v[k]&&!(k==='by'&&!v.by)&&!site.words.has(k)) return false; return true; };
const canvas=$('map'), g=canvas.getContext('2d'), R=typeof GlassRenderer==='undefined'?new Renderer():new GlassRenderer(canvas,()=>redraw());
const M={items:new Map(),name:'',ground:'land',units:'mi',sketch:null,sketchImg:null,filters:[],filter:null,sheets:null,words:{}};
/* What a new city starts with. All of it can be changed per city. gm: only the GM sees it. */
const SHEETS={ district:[['pitch','Pitch'],['look','Look and Sound'],['hist','History'],['ppl','People'],['who','Who Holds It',1],['faces','Faces'],['inst','Institutions'],['land','Landmarks'],['fun','Leisure'],['vill','Villain Presence',1],['goss','Gossip',1],['seed','Scene Seed',1]],
  hood:[['look','Look and Sound'],['ppl','People'],['who','Who Holds It',1],['seed','Scene Seed',1]], place:[['look','What You See'],['ppl','Who Is Here'],['hook','Hook',1]] };
/* older cities hold these names as they used to be written; a name someone chose is left alone */
const RENAMED={'Pitch in one sentence':'Pitch','Look and sound':'Look and Sound','The people':'People','Who really holds it':'Who Holds It','Who holds it':'Who Holds It','Landmarks and hooks':'Landmarks and Hooks','Villain presence':'Villain Presence','Scene seed':'Scene Seed','What you see':'What You See','Who is here':'Who Is Here'};
const freshSheets=()=>Object.fromEntries(Object.entries(SHEETS).map(([k,l])=>[k,l.map(([id,n,gm])=>gm?{id,n,gm:1}:{id,n})]));
const sheetKind=k=>k==='district'||k==='hood'?k:['building','pin','station','land','park'].includes(k)?'place':null;
const word=k=>M.words[k]||KINDS[k].label;
const uid=()=>Math.random().toString(36).slice(2,8);
let cam={x:0,y:0,s:.09}, W=800, H=600, dpr=1, tool='select', toolKey='select', preset={}, cutId=null, placeId=null, naming=null, stamp='', pierKind='', clip=null, mouse=null, book=null, listing=null, board=false, trip=null, ends=['',''], draft=null, sel=new Set(), ghost=null, hover=null, drag=null, mode=null, corner=null, player=false, demo=true, lastClick=null;
/* what players may not know about; pinSpot: where the Pin tool is about to put something {p, pin: a marker that gets a building} */
const secret=i=>player&&!!(i.gm||i.gp||ordinary(i)); let pinSpot=null;
const show={districts:true,roads:true,buildings:true,height:true,transit:true,turf:true,labels:true,pins:true,events:true,sketch:true,...local.get('show')};
const sx=x=>(x-cam.x)*cam.s+W/2, sy=y=>(y-cam.y)*cam.s+H/2, wx=x=>(x-W/2)/cam.s+cam.x, wy=y=>(y-H/2)/cam.s+cam.y;

/* ---------- drawing the screen ---------- */
let queued=false; const redraw=()=>{ if(!queued){ queued=true; requestAnimationFrame(frame); } };
function frame(){ queued=false; g.setTransform(dpr,0,0,dpr,0,0);
  const view={W,H,x:cam.x,y:cam.y,s:cam.s,lit:M.filter?lit||(listing?listing.id:null):null,show:book&&book.id&&!sel.size?{...show,events:false}:show,player,board,trip:board&&!sel.size&&trip?trip.res.draw:null,frozen:!!(drag&&drag.edit),lift:drag&&drag.edit&&drag.before?new Set([...drag.before.keys()].filter(id=>(M.items.get(id)||{}).k==='building')):null}; R.live(g,M,view,dpr); if(book) drawLit(); if(numbering()) drawNumbers(); overlay(); drawRuler(); furniture(); nameBoxAt(); clearTimeout(settle); if(R.waiting) settle=setTimeout(redraw,30); else if(R.missing||R.busy) redraw(); else if(R.later) settle=setTimeout(redraw,R.later); else if(!drag) settle=setTimeout(()=>idle(t=>{ if(!queued) lookAhead(view,t); }),160); }
let settle; const idle=f=>window.requestIdleCallback?requestIdleCallback(f,{timeout:1500}):setTimeout(f,60);
/* while nothing moves, get the blocks around the view ready */
function lookAhead(view,t){ if(queued||drag||document.hidden) return; if(R.ahead(M,view,Math.min(10,t&&t.timeRemaining?Math.max(3,t.timeRemaining()):8))) settle=setTimeout(()=>idle(q=>lookAhead(view,q)),20); }
function outline(it,color,w){ const p=path(it); g.beginPath(); if(KINDS[it.k].shape==='point'){ const y=it.k==='pin'?-22:it.k==='event'?-14:0; g.arc(sx(p[0][0]),sy(p[0][1])+y,it.k==='pin'?19:14,0,7); } else p.forEach((q,i)=>i?g.lineTo(sx(q[0]),sy(q[1])):g.moveTo(sx(q[0]),sy(q[1]))); if(KINDS[it.k].shape==='area') g.closePath(); g.strokeStyle=color; g.lineWidth=w; g.stroke(); }
const knob=(x,y,r,f)=>{ g.beginPath(); g.arc(x,y,r,0,7); g.fillStyle=f; g.fill(); g.strokeStyle='#0c0f10'; g.lineWidth=1.5; g.stroke(); };
function overlay(){
  g.setLineDash([]); g.lineJoin='round';
  for(const id of sel){ const it=M.items.get(id); if(it&&it.k!=='label') outline(it,'#fff',2); else if(it){ const l=R.lab.find(q=>q[0]===id); if(l){ g.strokeStyle='#fff'; g.lineWidth=1.5; g.strokeRect(l[1]-5,l[2]-4,l[3]-l[1]+10,l[4]-l[2]+8); } } }
  if(drag&&drag.kind==='box'&&drag.to){ const [a,b]=drag.to; g.fillStyle='rgba(255,255,255,.07)'; g.fillRect(drag.px,drag.py,a-drag.px,b-drag.py); g.strokeStyle='#fff'; g.lineWidth=1.5; g.setLineDash([6,4]); g.strokeRect(drag.px,drag.py,a-drag.px,b-drag.py); g.setLineDash([]); }
  const it=one(); if(it&&tool==='select'&&KINDS[it.k].shape!=='point'&&!mode&&!player){ const p=it.p,n=p.length,closed=KINDS[it.k].shape==='area';
    if(it.k==='building'&&!player&&!demo){ const [a,b]=turnKnob(it); g.beginPath(); g.moveTo(...a); g.lineTo(...b); g.strokeStyle='#fff'; g.lineWidth=1.5; g.stroke(); knob(b[0],b[1],7,'#fff'); }
    if(boxy(it)); else if(!it.s) for(let i=0;i<(closed?n:n-1);i++){ const a=p[i],b=p[(i+1)%n]; if(dist(a,b)*cam.s>40) knob(sx((a[0]+b[0])/2),sy((a[1]+b[1])/2),3.5,'#8b918f'); } else for(let i=0;i<(closed?n:n-1);i++){ const m=halfway(it,i); if(dist(p[i],p[(i+1)%n])*cam.s>40) knob(sx(m[0]),sy(m[1]),3.5,'#8b918f'); }
    p.forEach((q,i)=>knob(sx(q[0]),sy(q[1]),corner&&corner.id===it.id&&corner.i===i?8:5.5,INK.red)); }
  if(swap) drawSwap();
  if(mode==='scale'&&it&&scaling){ const c=scaling.c||centroid(it.p); knob(sx(c[0]),sy(c[1]),4,'#fff'); for(const q of it.p) knob(sx(q[0]),sy(q[1]),5.5,INK.red); }
  if(tool==='pin'&&!drag){ const ring=c=>{ g.beginPath(); c.forEach((q,i)=>i?g.lineTo(sx(q[0]),sy(q[1])):g.moveTo(sx(q[0]),sy(q[1]))); g.closePath(); g.strokeStyle='#fff'; g.lineWidth=2; g.stroke(); }, t=mouse&&placeAt(sx(mouse[0]),sy(mouse[1])); if(t) t.c&&!t.k?ring(t.c):t.k==='building'&&ring(t.p); }
  if(pinSpot){ const x=sx(pinSpot.p[0]), y=sy(pinSpot.p[1]); g.beginPath(); g.arc(x,y,9,0,7); g.setLineDash([3,3]); g.strokeStyle='#fff'; g.lineWidth=1.6; g.stroke(); g.setLineDash([]); knob(x,y,3.5,PIN_RED); }
  if(R.held.size) for(const [id,o] of R.held){ const n=M.items.get(id); if(!n||n===o) continue; const p=path(n); g.beginPath(); p.forEach((q,i)=>i?g.lineTo(sx(q[0]),sy(q[1])):g.moveTo(sx(q[0]),sy(q[1]))); g.closePath(); g.globalAlpha=.16; g.fillStyle=n.k==='water'?'#6f9096':n.k==='park'&&!isLot(n)?'#5d8a6b':n.c||'#e6e2d6'; g.fill(); g.globalAlpha=1; if(!sel.has(id)) outline(n,'rgba(255,255,255,.55)',1.4); }
  if(ghost){ g.beginPath(); ghost.c.forEach((q,i)=>i?g.lineTo(sx(q[0]),sy(q[1])):g.moveTo(sx(q[0]),sy(q[1]))); g.closePath(); g.strokeStyle='#fff'; g.lineWidth=2; g.stroke(); }
  if(draft){ const K=KINDS[draft.k], pts=draft.rect?draft.rect:[...draft.p,...(hover&&!draft.free?[[hover.x,hover.y]]:[])]; if(pts.length){ const t={k:draft.k,p:pts,s:draft.free||!draft.rect&&K.smooth?1:0}; outline(K.shape==='area'&&pts.length<3?{...t,k:'street'}:t,INK.red,2.5); if(!draft.free&&!draft.rect) draft.p.forEach((q,i)=>knob(sx(q[0]),sy(q[1]),i?4:6,'#fff')); } }
  if(hover&&hover.snap&&tool!=='select'){ g.beginPath(); g.arc(sx(hover.x),sy(hover.y),9,0,7); g.strokeStyle='#fff'; g.lineWidth=1.6; g.stroke(); }
}
function halfway(it,i){ const a=it.p[i],b=it.p[(i+1)%it.p.length]; if(!it.s) return [(a[0]+b[0])/2,(a[1]+b[1])/2]; const n=nearest((a[0]+b[0])/2,(a[1]+b[1])/2,path(it),KINDS[it.k].shape==='area'); return [n.x,n.y]; }
function furniture(){ const lv=levelOf(cam.s)+1; [...$('levels').children].forEach((b,i)=>b.setAttribute('aria-pressed',i===lv));
  const mi=M.units!=='km', u=mi?1609.34:1000, target=110/cam.s; let L,txt; if(target>u*.22){ const o=[.25,.5,1,2,5,10,20]; let k=o[0]; for(const q of o) if(q*u<=target*1.25) k=q; L=k*u; txt=(k===.25&&mi?'¼':k===.5&&mi?'½':k)+(mi?(k>1?' miles':' mile'):' km'); } else { const f=mi?.3048:1,o=[10,20,50,100,200,500]; let k=10; for(const q of o) if(q*f<=target*1.25) k=q; L=k*f; txt=k+(mi?' feet':' m'); }
  $('scale').firstChild.style.width=L*cam.s+'px'; $('scale').lastChild.textContent=txt; }
function size(){ const r=$('stage').getBoundingClientRect(); W=Math.max(50,r.width); H=Math.max(50,r.height); dpr=Math.min(2,devicePixelRatio||1); canvas.width=W*dpr; canvas.height=H*dpr; redraw(); }
const sizer=new ResizeObserver(size); sizer.observe($('stage'));
let camT; function moved(){ redraw(); timeMove(); clearTimeout(camT); camT=setTimeout(()=>{ if(store.id) local.set('cam:'+store.id,cam); },300); }
function zoomAt(px,py,f){ const s=clamp(cam.s*f,.006,9), x=wx(px),y=wy(py); cam={s,x:x-(px-W/2)/s,y:y-(py-H/2)/s}; moved(); }
let fly; function flyTo(to){ glide=null; cancelAnimationFrame(fly); const a={...cam},t0=performance.now(),still=matchMedia('(prefers-reduced-motion:reduce)').matches; const step=()=>{ const t=still?1:clamp((performance.now()-t0)/420,0,1),e=t*t*(3-2*t),s=Math.exp(lerp(Math.log(a.s),Math.log(to.s),e)); const k=Math.abs(to.s-a.s)<1e-6?e:(1/s-1/a.s)/(1/to.s-1/a.s); cam={s,x:lerp(a.x,to.x,k),y:lerp(a.y,to.y,k)}; moved(); if(t<1) fly=requestAnimationFrame(step); }; step(); }
function bounds(items){ let b=null; for(const it of items){ const q=box(it); b=b?[Math.min(b[0],q[0]),Math.min(b[1],q[1]),Math.max(b[2],q[2]),Math.max(b[3],q[3])]:[...q]; } return b; }
function fit(items,w=W,hh=H){ const b=bounds(items)||[-4000,-3000,4000,3000]; return {x:(b[0]+b[2])/2,y:(b[1]+b[3])/2,s:clamp(Math.min(w/(b[2]-b[0]+1),hh/(b[3]-b[1]+1))*.92,.006,3)}; }
const city=()=>{ const c=fit(cityItems()); return {...c,s:Math.min(c.s,.1)}; };
const cityItems=()=>{ const all=[...M.items.values()].filter(i=>i.k==='district'), in_=all.filter(i=>!i.sb), d=in_.length?in_:all; return d.length?d:[...M.items.values()].filter(i=>!i.un); };

/* ---------- changes, undo ---------- */
let past=[], future=[];
const locked=()=>{ if(viewer) return true; if(swapping()) return true; if(player){ toast('Turn off Player View to make changes.'); return true; } if(demo){ toast('Start your own city, or open the sample, before drawing.'); return true; } if(!store.ready&&store.db){ toast('Still loading your city.'); return true; } return false; };
/* a new name, colour or note moves nothing, so the buildings around can stay */
const PLAIN=new Set(['an','bt','bk','dk','n','c','c2','notes','pn','tg','lk','sh','by','z0','z1','lx','ly','lsz','f','fo','bj','ln','ch','o','lp','ex','sg','rn','pl','pk','pc','gp','ad','pt']), INNER=new Set(['gs','fu','rt','pf','gt','pd','nl','tr','seed']), onlyLooks=(a,b)=>{ if(!a||!b||a.o!==b.o) return false; for(const k of new Set([...Object.keys(a),...Object.keys(b)])) if(!PLAIN.has(k)&&a[k]!==b[k]&&!(a.k==='park'&&INNER.has(k))) return false; return true; };
let rev=0;
function apply(list){ rev++; const boxes=[], spots=new Set(list.filter(([id,v])=>clearedOnly(M.items.get(id),v)).map(q=>q[0])); for(const [id,v] of list){ const was=M.items.get(id); v?M.items.set(id,v):M.items.delete(id); if(!R.held.has(id)&&!onlyLooks(was,v)) for(const q of clearedOnly(was,v)||[was,v]) if(q&&(['terrain','district','building'].includes(KINDS[q.k].group)||isRoad(q.k)||q.k==='rail')) boxes.push(box(q)); else if(q&&!spots.has(id)&&(q.k==='station'||q.k==='metro'&&isTrain(q))) for(const z of q.k==='station'?[q]:M.items.values()) if(z.k==='station'&&!z.un&&(z===q||boxHit(box(z),box(q),REACH)&&along(path(q),...z.p[0]).d<=REACH)){ const [x,y]=z.p[0]; boxes.push([x-60,y-60,x+60,y+60]); } if(!v) sel.delete(id); if(drive&&[was,v].some(q=>q&&isRoad(q.k))) drive=null; }
  /* a soft edge follows what lies across it, so the areas beside a changed one are done again along that side */
  const areas=list.flatMap(([id,v])=>v&&isDist(v.k)&&!R.held.has(id)&&!spots.has(id)?[v]:[]); if(boxes.length&&areas.length&&areas.length<9) for(const o of M.items.values()) if(o.ez&&isDist(o.k)) for(const a of areas) if(a.id!==o.id&&boxHit(box(o),box(a),0)){ const b=box(a), q=box(o), m=190*o.ez/100; boxes.push([Math.max(b[0]-m,q[0]),Math.max(b[1]-m,q[1]),Math.min(b[2]+m,q[2]),Math.min(b[3]+m,q[3])]); }
  if(boxes.length) R.touch(boxes,M.items); redraw(); }
/* list: [[id, newItemOrNull]]. Edits with the same key within a moment undo together. */
function commit(list,key,auto){ if(!list.length||locked()) return false; if(helper&&!list.every(([id,v])=>mayWrite(M.items.get(id),v))){ toast(NO_MAP); return false; } if(shape&&!shape.on&&list.some(([id,v])=>R.held.has(id)&&!onlyLooks(M.items.get(id),v))) list.some(([id,v])=>!v&&R.held.has(id))?takeShape():catchUp(); if(!auto&&!helper) list=vacate(takeOver(list)); const ops=list.map(([id,v])=>[id,M.items.get(id)||null,v]); const last=past[past.length-1], now=Date.now();
  if(key&&last&&last.key===key&&now-last.t<4000&&!future.length){ for(const o of ops){ const e=last.ops.find(q=>q[0]===o[0]); if(e) e[2]=o[2]; else last.ops.push(o); } last.t=now; } else { past.push({ops,key,t:now}); if(past.length>300) past.shift(); }
  future=[]; apply(list); store.changed(list.map(q=>q[0])); buttons(); if(!auto&&list.some(([id,v],i)=>v&&(v.k==='station'||v.k==='metro')&&!v.un&&(!ops[i][1]||ops[i][1].p!==v.p||ops[i][1].st!==v.st||ops[i][1].cr!==v.cr||ops[i][1].s!==v.s))){ const e=past[past.length-1]; if(!e.key) e.key='set'+now; settleStations(list,e.key); } return true; }
/* What the campaign manager holds about somebody goes when they do, and comes back with Undo. Areas and lines keep theirs, because those come and go as the map is drawn. */
const LORE=new Set(['person','faction','pin','building']), lore=(ids,back)=>{ if(!ids.length||!site||helper) return; try{ const f=window.parent!==window&&window.parent.loreGone; const p=f&&f(ids,back); if(p) p.catch(()=>{}); }catch(e){} };
const storied=ids=>ids.filter(id=>{ const i=M.items.get(id); return i&&i.n&&LORE.has(i.k); });
/* for the almanac: takes somebody off the map for good, or makes a named building an ordinary one again. Gives back what was there, for putBack. */
const dropped=new Set();
function dropItem(id){ const it=M.items.get(id); if(!it||!commit([[id,it.k==='building'?patched(it,{n:undefined,pl:undefined,notes:undefined,pn:undefined,sh:undefined,lk:undefined,ad:undefined,tg:undefined,fo:undefined,gm:undefined,gp:undefined,pk:undefined,pc:undefined}):null]])) return null; if(book&&book.id===id) book.id=null; dropped.add(id); lore([id]); panel(); redraw(); return it; }
function putBack(it){ if(!commit([[it.id,it]])) return false; lore([it.id],true); panel(); redraw(); return true; }
function step(from,to,i){ if(swap){ endSwap('cancel'); return; } const e=from.pop(); if(!e) return; if(demo||player){ from.push(e); locked(); return; } cancelDraft(); if(naming){ naming=null; sel.clear(); nameBox(); } to.push(e); e.key=null; const l=e.ops.map(o=>[o[0],o[i]]), out=storied(l.filter(([id,v])=>!v||!v.n&&dropped.has(id)).map(q=>q[0])), in_=l.filter(([id,v])=>v&&v.n&&LORE.has(v.k)&&!(M.items.get(id)||{}).n).map(q=>q[0]); apply(l); lore(out); lore(in_,true); store.changed(l.map(q=>q[0])); buttons(); panel(); if(mode==='scale') startScale(); }
const undo=()=>{ if(draft&&draft.p.length) backPoint(); else { step(past,future,1); if(shape&&[...R.held].every(([id,o])=>M.items.get(id)===o)){ takeShape(); hint(); } } }, redo=()=>step(future,past,2);
/* ---- reshaping an area ----
   While its corners are being moved, the ground is left as it was and only the
   outline follows. Streets, buildings and borders are worked out once, when you
   are done: on Done or Enter, or by going on to anything else. Until then undo
   takes back one move at a time; afterwards it takes back the whole reshaping. */
let shape=null, shapes=0; // {id, n: which reshaping, on: a move is being saved}
const WAITS=['district','hood','land','water','park'], hold=o=>{ if(KINDS[o.k].shape==='area'&&o.k!=='building'&&!R.held.has(o.id)) R.held.set(o.id,o); };
/* let the ground catch up: which areas to lay out again, and where something changed */
function takeShape(){ const s=shape, ids=[], boxes=[]; let re=false; shape=null; for(const [id,was] of R.held){ const now=M.items.get(id); if(now===was) continue; boxes.push(box(was)); if(now) boxes.push(box(now)); if(now&&isDist(was.k)&&streetsOf(id).length) ids.push(id); if(joined()&&was.k!=='park'&&WAITS.includes(was.k)) re=true; } R.held.clear(); if(boxes.length) R.touch(boxes,M.items);
  let e=past[past.length-1]; if(s&&e&&e.shape===s.n){ while(past.length>1&&past[past.length-2].shape===s.n){ const b=past[past.length-2]; for(const o of e.ops){ const q=b.ops.find(q=>q[0]===o[0]); if(q) q[2]=o[2]; else b.ops.push(o); } past.pop(); e=b; } e.key='shape'+s.n; e.t=Date.now(); } return {ids,boxes,go:ids.length>0||re,key:s?'shape'+s.n:undefined}; }
function catchUp(){ if(!shape) return; const n=shape.n, old=[...R.held.values()].filter(o=>o.k==='hood'), q=takeShape(); if(q.go) refit(q.ids,q.key,q.boxes); hint(); redraw(); handGround(old.map(was=>({was,now:M.items.get(was.id)||null})),q.key||'shape'+n); }

/* ---- handing ground over ----
   When a neighborhood goes or changes its outline, the area around it lays its own streets on the ground left behind
   (takeover.js works out which). They are shown on the map first, and nothing is saved until you choose. */
let swap=null; // {changed, key, keep: old streets to leave, picks: names chosen where two met, was: how each item stood before, plan, ops, joins, old: showing the old streets}
const swapping=()=>{ if(swap) toast('Choose what to do with the new streets first.'); return !!swap; };
function handGround(changed,key){ changed=changed.filter(c=>!c.now||String(c.now.p)!==String(c.was.p)); if(!changed.length||swap||helper||player||demo){ store.release(); return false; }
  for(const c of changed) if(c.now){ const d=[c.now.p[0][0]-c.was.p[0][0],c.now.p[0][1]-c.was.p[0][1]], slid=c.now.p.length===c.was.p.length&&c.now.p.every((q,i)=>Math.abs(q[0]-c.was.p[i][0]-d[0])<.3&&Math.abs(q[1]-c.was.p[i][1]-d[1])<.3);
    // its own pattern stays where it was, so that the streets it keeps and the ones it gains line up
    if(ownStreets(c.now)&&!streetsOf(c.now.id).length&&(!slid||c.was.an)) c.pin={...c.now,an:slid?[r1(c.was.an[0]+d[0]),r1(c.was.an[1]+d[1])]:c.was.an||centroid(path(c.was)).map(r1)}; }
  swap={changed,key,entry:past[past.length-1],keep:new Set(),picks:new Map(),was:new Map(),plan:null,ops:[],joins:[],old:false}; store.hold=true; mode='swap'; sel.clear(); ghost=null; hint(); panel(); redraw(); setTimeout(laySwap,40); return true; }
/* put the map back as it was before the new streets, or show them again */
const swapShow=on=>{ if(!swap||swap.old===!on) return; swap.old=!on; apply(on?swap.ops:[...swap.was]); redraw(); };
function laySwap(){ const S=swap; if(!S) return; if(S.ops.length&&!S.old) apply([...S.was]); S.old=false; S.ops=[]; S.was=new Map();
  const base=new Map(M.items), changed=S.changed.map(c=>({was:c.was,now:c.pin||c.now})); for(const c of S.changed) if(c.pin) base.set(c.pin.id,c.pin);
  const plan=S.plan=handOver(base,M.ground,changed,S.keep,l=>store.newIds(l)); if(!plan){ endSwap('none'); return; }
  const after=new Map(base), list=new Map(S.changed.filter(c=>c.pin).map(c=>[c.pin.id,c.pin])), put=(id,v)=>{ v?after.set(id,v):after.delete(id); list.set(id,v); }; for(const [id,v] of plan.ops) put(id,v);
  let num=null; const namers=new Map(), idea=(ids,it,all)=>{ let d=plan.owner(ids[0]); if(d&&d.k==='hood') d=wardAt(middle(d))||d; const id=d?d.id:'', N=namers.get(id)||namers.set(id,new Namer(all,styleOf(d),id,(d||looseStyle).nl||'')).get(id); if(M.num){ num=num||new Numbering(all,M.num); const v=(num.one(ids)||[]).find(q=>!N.full.has(q.toLowerCase())); if(v){ N.take(v); return v; } } return N.next(it.k,upright(path(it))); };
  const {names,joins}=nameOver(after,plan.fresh,idea); for(const [id,n] of names) put(id,{...after.get(id),n}); S.joins=[]; const seen=new Map();
  for(const j of joins){ const key=[...j.names].sort().join('|'), had=seen.get(key); if(had){ had.ids.push(...j.ids); for(const [n,l] of j.runs) had.runs.set(n,[...(had.runs.get(n)||[]),...l]); } else { const q={key,names:j.names,ids:[...j.ids],runs:new Map(j.runs)}; seen.set(key,q); S.joins.push(q); } }
  for(const j of S.joins){ const n=S.picks.get(j.key); if(n) for(const id of new Set([...j.ids,...j.names.flatMap(q=>j.runs.get(q)||[])])){ const i=after.get(id); if(i&&i.n!==n) put(id,patched(i,{n})); } }
  // a street nobody has named is still only a suggestion
  for(const id of plan.fresh){ const i=after.get(id), o=plan.owner(id); if(i&&!i.n&&o) put(id,{...i,by:o.id}); }
  S.ops=[...list]; S.was=new Map(S.ops.map(([id])=>[id,M.items.get(id)||null])); apply(S.ops); hint(); panel(); redraw(); }
/* how: keep the new streets, leave the old ones, cancel the whole change, or none when there was nothing to lay */
function endSwap(how){ const S=swap; if(!S||!S.plan&&how!=='none'&&how!=='cancel') return; if(S.ops.length&&!S.old&&how!=='keep') apply([...S.was]); if(S.old&&how==='keep') apply(S.ops); swap=null; mode=null;
  const ops=how==='keep'?S.ops:how==='cancel'?[]:S.changed.filter(c=>c.pin).map(c=>[c.pin.id,c.pin]); if(how!=='keep') for(const [id] of ops) S.was.set(id,M.items.get(id)); if(how==='leave'||how==='none') apply(ops);
  if(ops.length){ let e=past[past.length-1]; if(!e||e!==S.entry) past.push(e={ops:[],key:null}); for(const [id,v] of ops){ const o=e.ops.find(q=>q[0]===id); if(o) o[2]=v; else e.ops.push([id,S.was.get(id)||null,v]); } e.key=S.key; e.t=Date.now(); future=[]; store.changed(ops.map(q=>q[0])); }
  if(how==='keep'){ const gone=[...S.was].filter(([id,i])=>i&&i.k==='avenue'&&!M.items.has(id)).map(q=>q[1]); if(gone.length) rampsBy(gone,S.key); } if(how==='cancel'){ undo(); future=[]; } store.release(); const left=S.changed.filter(c=>M.items.has(c.was.id)); if(left.length) sel=new Set([left[0].was.id]); buttons(); hint(); panel(); redraw();
  const all=S.changed.every(c=>!c.now); toast(how==='keep'?'New streets laid. Undo puts it all back.':how==='cancel'?(all?'Nothing was deleted.':'Put back as it was.'):all?'Deleted. Undo brings it back.':how==='leave'?'The streets stay as they were.':'Done.'); }
const swapToggle=id=>{ swap.keep.has(id)?swap.keep.delete(id):swap.keep.add(id); laySwap(); };
function swapTap(px,py){ if(!swap||!swap.plan||swap.old) return; let b=null, bd=14; for(const id of [...swap.plan.unsure,...swap.plan.kept]){ const i=swap.was.get(id)||M.items.get(id); if(!i) continue; const d=nearest(wx(px),wy(py),path(i)).d*cam.s; if(d<bd){ bd=d; b=id; } } if(b) swapToggle(b); }
function drawSwap(){ const ring=(o,c)=>{ g.setLineDash([7,5]); outline(o,c,1.6); g.setLineDash([]); }; for(const c of swap.changed) ring(c.was,'rgba(255,255,255,.55)'); if(!swap.plan||swap.old) return; for(const id of swap.plan.unsure){ const i=swap.was.get(id); if(i){ g.setLineDash([5,5]); outline(i,SWAP_INK,3); } } g.setLineDash([]); for(const id of swap.plan.kept){ const i=M.items.get(id); if(i) outline(i,SWAP_INK,4); } }
const SWAP_INK='#f0a63c', swapButtons=()=>[h('button',{class:'line',onclick:()=>endSwap('cancel')},'Cancel'),h('button',{class:'line',onclick:()=>endSwap('leave')},'Leave Streets as They Are'),h('button',{class:'main',onclick:()=>endSwap('keep')},'Keep')];
function swapPanel(){ const S=swap, plan=S.plan; if(!plan) return [h('h1',{},'New Streets'),h('p',{},'Working out the new streets…')];
  const gone=[...S.was].filter(([id,i])=>i&&isRoad(i.k)&&!(S.ops.find(q=>q[0]===id)||[])[1]).length, n=plan.fresh.length, owners=[...new Set(plan.fresh.map(id=>(plan.owner(id)||{}).n).filter(Boolean))], yours=[...plan.unsure,...plan.kept].map(id=>S.was.get(id)||M.items.get(id)).filter(Boolean).sort((a,b)=>(a.n||'~').localeCompare(b.n||'~',undefined,{numeric:true}));
  return [h('h1',{},'New Streets'),h('p',{},`${owners.length?owners.join(' and '):'The area around it'} ${owners.length>1?'take':'takes'} over this ground. ${gone} old street${gone===1?' goes':'s go'} and ${n} new one${n===1?' takes':'s take'} their place.`),h('p',{},'Nothing is saved until you choose, at the top of the map.'),h('div',{class:'row'},h('button',{class:'line',id:'swap-old','aria-pressed':S.old,onclick(){ swapShow(S.old); panel(); }},S.old?'Show New Streets':'Show Old Streets')),
    ...(yours.length?[h('h2',{},'These May Be Yours'),h('p',{},'They don’t match the layout the app makes, so you may have drawn them. Tick any you want to keep, or click them on the map, where they’re orange.'),h('div',{class:'row'},h('button',{class:'line',onclick(){ const all=yours.every(i=>S.keep.has(i.id)); S.keep=new Set(all?[]:yours.map(i=>i.id)); laySwap(); }},yours.every(i=>S.keep.has(i.id))?'Keep None of Them':'Keep All of Them')),...yours.map(i=>h('label',{class:'tick'},h('input',{type:'checkbox',id:'keep-'+i.id,checked:S.keep.has(i.id),onchange:()=>swapToggle(i.id)}),i.n||'Unnamed '+KINDS[i.k].label.toLowerCase()))]:[]),
    ...(S.joins.length?[h('h2',{},'Names That Meet'),h('p',{},'Each of these is now one street with two names. Pick one for the whole street, or leave both.'),...S.joins.map((j,i)=>fPick('meet'+i,j.names.join(' and '),[['','Leave both names'],...j.names.map(q=>[q,q])],S.picks.get(j.key)||'',v=>{ v?S.picks.set(j.key,v):S.picks.delete(j.key); laySwap(); }))]:[])]; }
/* while the choice is open, only the map, the panel and the ways to look around work */
document.addEventListener('click',e=>{ if(!swap) return; const b=e.target.closest&&e.target.closest('button,select,a'); if(b&&!b.closest('#hint,#panel,#levels,#toast')&&!['undo','panelbtn','zin','zout'].includes(b.id)){ e.preventDefault(); e.stopPropagation(); swapping(); } },true);
addEventListener('visibilitychange',()=>{ if(document.hidden) catchUp(); },true);
function buttons(){ $('undo').disabled=!past.length; $('redo').disabled=!future.length; }
/* Touching a road along a border makes that whole border yours: the rest of it
   stops being a suggestion, and nothing new is suggested there. */
function takeOver(list){ const done=new Map(list), mark=new Map(); for(const [id,v] of list){ const was=M.items.get(id); if(!was||!was.by||!/^~[swx]/.test(was.by)||(v&&v.by)) continue; const [,a,b]=was.by.split('|');
    if(was.by[1]==='x'){ const c=done.get(a)||M.items.get(a); if(c&&!v){ const ln=[...(c.ln||['road','road'])]; ln[+b]='none'; mark.set(a,{...(mark.get(a)||c),ln}); } continue; }
    const c=done.has(a)?done.get(a):M.items.get(a); if(!c) continue; mark.set(a,{...(mark.get(a)||c),bj:{...((mark.get(a)||c).bj||{}),[was.by[1]==='w'?'~w':b]:'none'}}); for(const q of M.items.values()) if(q.by===was.by&&!done.has(q.id)) mark.set(q.id,patched(q,{})); }
  return mark.size?[...list.filter(q=>!mark.has(q[0])),...mark]:list; }
/* When a building from the middle of a filled block is moved or deleted, the spot it leaves stays empty: nothing is made up to take its place.
   One that remembers its lot (gl) keeps that empty by itself for as long as it stands.
   That goes for the first move only (fx marks what has moved, and what you added yourself); after that the ground it leaves is as it was before. */
const fills=(x,y,all)=>{ let best=null; for(const a of M.items.values()) if(isDist(a.k)&&!a.un&&(all||siteKind(a))&&inItem(x,y,a)&&(!best||(a.k==='hood')-(best.k==='hood')>0||a.k===best.k&&(a.o||0)>(best.o||0))) best=a; return best; };
const areaToClear=c=>fills(...centroid(c))||fills(...centroid(c),true), cleared=(a,p)=>patched(a,{cl:[...(a.cl||[]),p].slice(-300)});
function vacate(list){ const ids=new Set(list.map(q=>q[0])), mark=new Map(); if(!list.some(([id,v])=>(v||M.items.get(id)||{}).k==='building')) return list;
  const out=list.map(([id,v])=>{ const was=M.items.get(id); if(!was) return [id,v&&v.k==='building'&&!v.kp&&!v.fx?{...v,fx:1}:v]; if(was.gl){ const p=was.gl.p, a=!v&&fills(...centroid(p),true); if(a&&!ids.has(a.id)) mark.set(a.id,cleared(mark.get(a.id)||a,p)); return [id,v]; } if(was.k!=='building'||was.fx||(FORMS[was.bf]||{}).boat||v&&String(v.p)===String(was.p)) return [id,v];
    const p=path(was), a=Math.abs(area(p))<4000&&fills(...centroid(p),was.kp); if(a&&!ids.has(a.id)) mark.set(a.id,cleared(mark.get(a.id)||a,p.map(q=>[r1(q[0]),r1(q[1])]))); return [id,v&&{...v,fx:1}]; });
  return [...out,...mark]; }
/* take away an ordinary building, or a piece that fills a block, and keep its spot empty */
function clearSpot(q){ const a=areaToClear(q.c); if(!a) return; ghost=null; if(commit([[a.id,cleared(a,q.c.map(v=>[r1(v[0]),r1(v[1])]))]])) toast('Cleared. It stays empty. Undo brings it back.'); panel(); redraw(); }
/* the same for an ordinary building that was given another shape */
function clearShaped(id){ const it=M.items.get(id), p=it.gl?it.gl.p:it.p.map(v=>[r1(v[0]),r1(v[1])]), a=areaToClear(p); if(!a) return; if(commit([[id,null],[a.id,cleared(a,p)]])) toast('Cleared. It stays empty. Undo brings it back.'); panel(); redraw(); }
/* change fields of an item. A suggested street that is touched becomes yours, so a reroll leaves it alone. */
const patched=(it,x)=>{ const o={...it,...x}; delete o.by; for(const k in o) if(o[k]===undefined) delete o[k]; return o; };
const edit=(id,x,key)=>{ const it=M.items.get(id); return it&&commit([[id,patched(it,x)]],key&&id+key); };
const one=()=>sel.size===1?M.items.get([...sel][0]):null;
function select(ids){ if(shape&&!(ids.length===1&&ids[0]===shape.id)) catchUp(); if(swap) return; listing=null; sel=new Set(ids); ghost=null; if(mode==='box'){ setTool('select'); return; } mode=null; corner=null; if(viewer&&ids.length&&$('panel').classList.contains('shut')) $('panelbtn').click(); hint(); panel(); redraw(); }
function removeSel(){ if(swap||locked()) return; const hoods=[...sel].map(i=>R.held.get(i)||M.items.get(i)).filter(i=>i&&i.k==='hood'); if(hoods.length&&!helper) store.hold=true; const key='del'+Date.now(), lost=storied([...sel]), gone=[...sel].map(i=>M.items.get(i)).filter(i=>i&&!i.rp&&['avenue','highway'].includes(i.k)), back=[...sel].map(i=>M.items.get(i)).some(i=>i&&(isCrossing(i)||isDist(i.k))); if(sel.size&&commit([...sel].map(i=>[i,null]),key)){ lore(lost); if(back) tidy(key); const ramps=[...M.items.values()].filter(q=>q.by&&q.by.startsWith('~r|')&&!M.items.has(q.by.slice(3))); if(ramps.length) commit(ramps.map(q=>[q.id,null]),key,true); if(gone.length) rampsBy(gone,key); const lines=[...M.items.values()].filter(q=>q.k==='station'&&q.by&&!M.items.has(q.by)&&!linesAt(q,M.items).length); if(lines.length) commit(lines.map(q=>[q.id,null]),key); sel.clear(); if(!handGround(hoods.map(was=>({was,now:null})),key)){ panel(); toast('Deleted. Undo brings it back.'); } } else store.release(); }

const store=new Store({
  status(s){ const T={loading:'Loading…',saved:store.where==='browser'?'Saved in this browser':'Saved',saving:'Saving…',retry:'Not saved yet, trying again',slow:'Can’t reach your saved city yet',lost:'Can’t save. Export a backup.',full:'Storage is full. Export a backup.',spent:'Today’s free limit is used up. Saving starts again tomorrow.'}; $('status').textContent=T[s]||''; $('status').className=['retry','slow','lost','full','spent'].includes(s)?'bad':''; },
  maps(list,first){ if(first){ const id=local.get('last'), m=list.find(q=>q.id===id)||list[0]; if(m) openCity(m.id); else startSheet(); }
    else if(helper&&list.length&&!list.some(q=>q.id===store.id)) openCity(list[0].id); else { const m=list.find(q=>q.id===store.id); if(m&&!store.metaDirty&&!store.saving&&(m.updated||0)>(store.mine||0)&&$('sheet').hidden) meta(m); if($('sheet').dataset.what==='cities') citiesSheet(); } },
  open(id){ demo=false; M.items=store.items; R.reset(); const c=local.get('cam:'+id); cam=c&&c.s?c:fit(cityItems()); past=[]; future=[]; buttons(); panel(); redraw(); },
  /* what is being dragged right now stays under the pointer; the saved version is only where it came from */
  remote(list){ if(drag&&drag.before) list=list.filter(([id,v])=>!v||!drag.before.has(id)||(drag.before.set(id,v),false)); apply(list); if(!$('panel').contains(document.activeElement)) panel(); },
});
const text=(v,n=80)=>String(v??'').slice(0,n), colour=c=>/^#[0-9a-f]{6}$/i.test(c||'')?c:'#888888';
/* city settings, checked, so an odd or older file can't break the page */
function meta(m){ M.name=m.name||'Untitled city'; if(M.ground!==(m.ground||'land')) R.reset(); M.ground=m.ground||'land'; M.units=m.units||'mi'; M.num=m.num||null; const was=M.sketch&&M.sketch.src; M.sketch=m.sketch||null; if(M.sketch&&M.sketch.src!==was) loadSketch();
  M.filters=(Array.isArray(m.filters)?m.filters:[]).map(f=>({id:text(f.id),n:text(f.n),...(f.gm?{gm:1}:{}),opts:(f.opts||[]).map(o=>({id:text(o.id),n:text(o.n),c:colour(o.c),...(o.gm?{gm:1}:{})}))}));
  const d=freshSheets(); M.join=JOINS[m.join]?m.join:null; M.shore=SHORES[m.shore]?m.shore:null; M.sheets={}; for(const k in d) M.sheets[k]=m.sheets&&Array.isArray(m.sheets[k])?m.sheets[k].map(f=>({id:text(f.id),n:RENAMED[f.n]||text(f.n),...(f.gm?{gm:1}:{})})):d[k];
  M.words={...(m.words||{})}; const on=M.filter?M.filter.id:local.get('filter:'+store.id); M.filter=M.filters.find(f=>f.id===on)||null; words(); filterBar(); redraw(); }
const metaOut=()=>JSON.parse(JSON.stringify({name:M.name,ground:M.ground,units:M.units,...(M.join?{join:M.join}:{}),...(M.shore?{shore:M.shore}:{}),...(M.num?{num:M.num}:{}),filters:M.filters,sheets:M.sheets,words:M.words,...(M.sketch?{sketch:M.sketch}:{})}));
const saveMeta=()=>{ if(helper){ toast(NO_MAP); return; } store.meta(metaOut()); words(); redraw(); };
function words(){ $('cityname').textContent=M.name; for(const k of ['district','hood']) $('t-'+k).lastChild.textContent=word(k); $('levels').children[2].textContent=word('district'); }
function openCity(id){ const m=store.maps.find(q=>q.id===id); if(!m) return; catchUp(); if(swap) return; ruler=[]; road=null; drive=null; if(book) closeBook(); if(store.dirty.size||store.metaDirty){ store.save().then(()=>store.dirty.size?toast('Saving first. Try again in a moment.'):openCity(id)); return; } sel.clear(); ghost=null; cancelDraft(); M.items=new Map(); M.sketch=null; M.sketchImg=null; M.filter=null; listing=null; trip=null; finding=''; sorting=null; ends=['','']; store.id=id; R.reset(); local.set('last',id); store.metaNow=null; demo=true; sheet(null); store.open(id); meta(m); store.metaNow=metaOut(); panel(); }
async function makeCity(m,items){ if(noMap()) return; catchUp(); if(swap) return; ruler=[]; road=null; drive=null; if(!store.db){ demo=false; store.id=null; store.ready=true; store.items=new Map(items.map(i=>[i.id,i])); M.items=store.items; meta(m); R.reset(); cam=fit(cityItems()); sheet(null); past=[]; future=[]; buttons(); panel(); $('status').textContent='Not saving here. Export a backup.'; $('status').className='bad'; return; }
  sheet(h('div',{class:'box'},h('h1',{},'Setting Up Your City'),h('p',{},'This takes a few seconds.')));
  try{ const id=await store.create(m,items); if(!store.maps.some(q=>q.id===id)) store.maps.unshift({id,...m}); openCity(id); }catch(e){ console.error(e); startSheet('That didn’t save. Check your connection and try again.'); } }

/* ---------- tools ---------- */
const ico=(p,x='')=>{ const s=document.createElementNS('http://www.w3.org/2000/svg','svg'); s.setAttribute('viewBox','0 0 20 16'); const q=document.createElementNS(s.namespaceURI,'path'); q.setAttribute('d',p); s.append(q); if(x) for(const [k,v] of Object.entries(x)) q.setAttribute(k,v); return s; };
const blob='M3 5c3-5 11-4 14 0s0 9-6 9S0 11 3 5z', sq='M3 3l13-1 1 10-11 2z', way='M1 13C7 13 11 4 19 3';
const TOOLS=[['select','Select','M6 1v13l3.500-3.500L12 15l2-1-2.500-4.500H16z',{},'V'],['many','Select Many','M3 2h14v12H3z',{'stroke-dasharray':'3 2'},'X'],['measure','Measure','M2 11L13 2l5 4L7 15zM5 9l1.500 1.500M8 6.500L10 8.500M11 4l1.500 1.500',{},'Q'],
 'Areas',['district','District',sq,{fill:'#54788a',stroke:'#8fb3c4'},'D'],['hood','Neighborhood',sq,{stroke:'#a7aaa3','stroke-dasharray':'2 2'},'N'],['turf','Turf',sq,{stroke:INK.red,'stroke-dasharray':'3 2'},'T'],
 'Places',['building','Building','M4 15V4h6V1h6v14z',{fill:INK.placeRoof},'B'],['label','Label','M3 4V2h14v2M10 2v12M7.500 14h5',{},'L'],['pin','Pin','M10 15L6 8.500a4.700 4.700 0 1 1 8 0z',{fill:INK.red,stroke:INK.red},'P'],['event','Event','M4 2h12v9h-3.500L10 15l-2.500-4H4z',{fill:INK.event,stroke:INK.event},'E'],
 'Terrain',['water','Water',blob,{fill:'#0b1113',stroke:'#6f9096'}],['river','River',way,{stroke:'#6f9096','stroke-width':3}],['land','Island',blob,{fill:'#3a3f40',stroke:'#6f9096'}],['park','Park',sq,{fill:'#29402f',stroke:'#5d8a6b'}],['parking','Parking Lot','M3 2h14v12H3zM8 12V4.500h2.500a2.200 2.200 0 0 1 0 4.500H8',{fill:'#2a2e2f',stroke:'#a7aaa3'},'',{kind:'park',x:{gt:'parking'}}],['hill','Hill','M1 13C5 13 6 4 10 4s5 9 9 9M6 13c2 0 2-4 4-4s2 4 4 4',{stroke:'#b8ab88'}],['pier','Pier','M10 1v14M6 4h8M6 8h8M6 12h8',{stroke:'#a08a65'}],
 'Roads',['highway','Highway',way,{stroke:INK.highway,'stroke-width':5}],['avenue','Avenue',way,{stroke:'#8f938c','stroke-width':3.4},'A'],['street','Street',way,{stroke:'#8f938c','stroke-width':1.8},'S'],['alley','Alley',way,{stroke:'#8f938c','stroke-width':1}],['bridge','Bridge','M1 11h18M3 11V5M17 11V5M3 5c4 5 10 5 14 0',{stroke:'#d8d3c2'},'',{kind:'avenue',x:{st:'bridge'}}],['tunnel','Tunnel',way,{stroke:'#a9a592','stroke-width':2.4,'stroke-dasharray':'4 3'},'',{kind:'avenue',x:{st:'tunnel'}}],
 ['naming','Name Roads','M2 12h16M5 9l3-7 3 7M6 6.500h4M13 9V5.500a1.500 1.500 0 0 1 3 0V9M13 7.500h3',{},'R'],
 'Transit',['metro','Transit Line',way,{stroke:'#b99a4a','stroke-width':3}],['rail','Railway',way,{stroke:'#a7aaa3','stroke-width':3,'stroke-dasharray':'2 2'}],['yard','Rail Yard','M1 8h3l4-5h11M4 8h15M4 8l4 5h11',{stroke:'#a7aaa3','stroke-width':1.8}],['el','Elevated Line',way,{stroke:'#e9d9a0','stroke-width':4,'stroke-dasharray':'4 1.5'},'',{kind:'metro',x:{st:'raised'}}],['ferry','Ferry',way,{stroke:'#8fa9ad','stroke-width':2,'stroke-dasharray':'1 3'}],['station','Station','M10 4a4 4 0 1 1 0 8 4 4 0 0 1 0-8z',{fill:'#e6e2d6'}]];
for(const t of TOOLS){ if(typeof t==='string'){ $('tools').append(h('h2',{},t)); continue; } const b=h('button',{id:'t-'+t[0],title:t[1]+(t[4]?` (${t[4]})`:''),onclick:()=>setTool(t[0])},ico(t[2],t[3]),h('span',{},t[1])); $('tools').append(b); }
/* modes that work like a tool in the toolbar but don't draw anything */
const HELPER_TOOLS=new Set(['select','measure','event']); if(helper) for(const e of [...$('tools').children]) if(!HELPER_TOOLS.has(e.id.slice(2))) e.hidden=true;
const MODES={many:'box',naming:'name',measure:'measure'}, toolMode=()=>Object.values(MODES).includes(mode);
function setTool(t){ catchUp(); if(swap) return; closeName(); placeBack=null; if(t!=='select'&&t!=='measure'&&locked()) t='select'; if(helper&&!HELPER_TOOLS.has(t)){ toast(NO_MAP); t='select'; } const md=MODES[t], t0=t; if(md) t='select'; if(t==='zone'&&!M.filter) t='select'; cancelDraft(); pinSpot=null; const def=TOOLS.find(q=>q[0]===t&&typeof q!=='string'); toolKey=t; preset=def&&def[5]?def[5].x:{}; tool=def&&def[5]?def[5].kind:t; mode=null; naming=null; numOpen=false; ghost=null; listing=null; if(t!=='select'||md&&md!=='box') sel.clear(); if(md){ mode=md; toolKey=t0; if(md!=='box'&&board){ board=false; $('board').setAttribute('aria-pressed',false); } } for(const q of TOOLS) typeof q!=='string'&&$('t-'+q[0]).setAttribute('aria-pressed',q[0]===toolKey); hint(); panel(); canvas.style.cursor=t==='select'&&!mode?'default':'crosshair'; redraw(); }
function hint(){ const K=KINDS[tool], e=$('hint'); e.classList.toggle('wrap',!!swap); if(swap){ e.hidden=false; const n=swap.plan?swap.plan.fresh.length:0; e.replaceChildren(...(swap.plan?[h('span',{},`${n} new street${n===1?'':'s'}.`+(swap.plan.unsure.length+swap.plan.kept.length?' Click an orange one to keep it.':'')),...swapButtons()]:[h('span',{style:'padding-right:8px'},'Working out the new streets…')])); return; }
  if(mode==='scale'&&scaling){ e.hidden=false; e.replaceChildren(h('span',{},'Drag out to grow, in to shrink. ',h('b',{id:'scaled'},scaleText())),h('button',{onclick:()=>endScale(false)},'Cancel'),h('button',{class:'main',onclick:()=>endScale(true)},'Done')); return; }
  if(mode){ const over=()=>{ catchUp(); if(toolMode()) setTool('select'); else { const b=placeBack; placeBack=null; mode=null; placeId=null; hint(); if(b&&M.items.has(b)) openBook(b); else redraw(); } }; e.hidden=false; e.replaceChildren(h('span',{},mode==='sketch'?'Drag the sketch into place.':mode==='place'?M.items.get(placeId).k==='pin'?`Click a building or a spot for ${M.items.get(placeId).n||'it'}.`:M.items.get(placeId).k==='event'?'Click where it happened. Done if it has no spot.':`Click where ${M.items.get(placeId).n||'it'} goes.`:mode==='box'?'Drag a box around the things you want.':mode==='name'?'Click a road to name it.':mode==='measure'?(ruler.length?'Click to add a point.':'Click where to measure from.'):mode==='link'?'Click each place to link it.':sel.size>1?'Drag to move everything selected.':'Drag to move the whole shape.'),h('button',{onclick:over},'Done')); return; }
  if(!K&&shape){ e.hidden=false; e.replaceChildren(h('span',{},'Move the corners until it’s right. The ground catches up when you’re done.'),h('button',{class:'main',onclick:catchUp},'Done')); return; }
  if(!K){ e.hidden=true; return; } e.hidden=false; const n=draft?draft.p.length:0, min=K.shape==='area'?3:2;
  if(K.shape==='point'){ e.replaceChildren(h('span',{style:'padding-right:8px'},tool==='pin'?pinSpot?'Choose what goes here, or click another spot.':'Click a building to make it a place, or click open ground.':`Click where the ${K.label.toLowerCase()} goes.`)); return; }
  if(!n){ e.replaceChildren(h('span',{style:'padding-right:8px'},tool==='cut'?'Draw a line right across it, edge to edge.':tool==='building'?stamp?'Click to place it, or drag out its size.':'Drag out a rectangle, or click corner by corner.':toolKey==='parking'?'Drag out a rectangle, or click corner by corner.':'Click point by point, or hold and draw freehand.')); return; }
  e.replaceChildren(h('span',{},n<min?'Keep clicking to add points.':'Double-click or press Enter to finish.'),h('button',{onclick:backPoint},'Undo Point'),h('button',{class:'main',disabled:n<min,onclick:finish},'Finish')); }
function cancelDraft(){ draft=null; hint(); redraw(); }
function backPoint(){ if(!draft) return; draft.p.pop(); if(!draft.p.length) draft=null; hint(); redraw(); }
function finish(){ if(!draft) return; const {k}=draft,K=KINDS[k]; let p=draft.rect||draft.p; const free=draft.wasFree; draft=null; p=p.filter((q,i)=>!i||dist(q,p[i-1])>.3); if(K.shape==='area'&&p.length>3&&dist(p[0],p[p.length-1])<.5) p.pop();
  if(k==='cut'){ doCut(p); return; }
  if(p.length<(K.shape==='area'?3:2)){ hint(); redraw(); return; } add(k,p,free&&k!=='building'?{s:1}:{}); hint(); }
function doCut(line){ const it=M.items.get(cutId); setTool('select'); if(!it||line.length<2) return; let r=cutArea(it,line); if(!r){ select([it.id]); toast('The line has to go right across, from one edge to the other.'); return; }
  if(Math.abs(area(r[0]))<Math.abs(area(r[1]))) r=r.reverse(); const id=store.newId(store.room()), other=patched({...it,id},{p:r[1],s:0,n:undefined,sh:undefined,notes:undefined,pn:undefined,ad:undefined,pl:undefined,pk:undefined,pc:undefined,lk:undefined,lx:undefined,ly:undefined}); if(it.k==='district') other.c=COLORS[(COLORS.indexOf(it.c)+3)%COLORS.length];
  const moved=streetsOf(it.id).filter(q=>{ const m=q.p[Math.floor(q.p.length/2)]; return inPoly(m[0],m[1],r[1]); }).map(q=>[q.id,{...q,by:id}]);
  const key='cut'+id; if(commit([[it.id,patched(it,{p:r[0],s:0,lx:undefined,ly:undefined})],[id,other],...moved],key)){ if(joined()&&streetsOf(it.id).length) refit([it.id,id],key); select([id]); toast('Cut in two. The smaller piece is selected.'); const f=$('f-n'); f&&f.focus(); } }
/* the site around the map plays its sounds; a map open on its own is silent */
const setDown=()=>{ try{ if(window.parent!==window&&window.parent.mapSound) window.parent.mapSound('block'); }catch(e){} };
function add(k,p,x={}){ if(k==='event'){ const key='event'+Date.now(), at=[r1(p[0][0]),r1(p[0][1])], n=placeNear(at), id=makeEvent({p:[at],...(n?{lk:[{t:n.id}]}:{})},key); setTool('select'); if(id){ select([id]); const f=$('f-n'); f&&f.focus(); } return; }
  if(tool===k) x={...preset,...x}; const K=KINDS[k], id=store.newId(store.room()), it={id,k,p:p.map(q=>[r1(q[0]),r1(q[1])])}; if(K.smooth) it.s=1;
  if(K.shape==='area'&&k!=='building') it.o=Math.max(0,...[...M.items.values()].filter(q=>KINDS[q.k].shape==='area').map(q=>q.o||0))+1;
  const nth=c=>[...M.items.values()].filter(q=>q.k===k).length%c.length;
  if(k==='district'){ let L=0,a=0; for(let i=0;i<p.length;i++){ const q=p[(i+1)%p.length],l=dist(p[i],q); if(l>L){L=l;a=Math.atan2(q[1]-p[i][1],q[0]-p[i][0])*180/Math.PI;} } a=((a%90)+90)%90; if(a>45)a-=90; Object.assign(it,{ch:'mixed',pat:'grid',fab:'mixed',ez:100,sp:1,ht:1,tr:15,seed:1+Math.floor(Math.random()*9999),ang:Math.round(a),c:COLORS[nth(COLORS)]}); }
  if(k==='hood') Object.assign(it,{ch:'same',pat:'same',fab:'same',ez:100,sp:1,ht:1,ang:0,seed:1+Math.floor(Math.random()*9999)}); if(k==='zone') Object.assign(it,{fl:M.filter.id,c:BRIGHT[nth(BRIGHT)]});
  if(k==='turf') Object.assign(it,{c:BRIGHT[nth(BRIGHT)],gm:1}); if(k==='metro'){ it.c=BRIGHT[nth(BRIGHT)]; it.s=0; it.cr=80; } if(k==='pin') Object.assign(it,{pt:'landmark',c:BRIGHT[0]}); if(k==='label') Object.assign(it,{n:'New label',fs:20,f:'deco'}); if(k==='pier'&&pierKind) it.pr=pierKind; if(k==='building'){ it.h=25; if(tool===k&&stamp){ const F=FORMS[stamp]; Object.assign(it,{bf:stamp,h:F.size[2],p:F.boat||F.rail?squared(it.p):faceRoad(F.free&&it.p.length!==4?it.p:squared(it.p))}); } }
  Object.assign(it,x); const key='add'+id; if(!commit([[id,it]],key)) return; if(k==='building'||k==='pin') setDown(); if(isCrossing(it)) tidy(key); if(['avenue','highway'].includes(k)) rampsBy([it],key); if(!K.w){ setTool('select'); } select([id]); if(!K.w||k==='highway'){ const f=$('f-n'); if(f&&matchMedia('(hover:hover)').matches){ f.focus(); f.select(); } } }

/* Snap to existing corners, then to lines. */
function snap(x,y,skip){ const r=10/cam.s; let best=null,bd=r; const K=KINDS[tool]||{}; const near=[x-r,y-r,x+r,y+r];
  if(draft&&draft.p.length>2&&K.shape==='area'&&dist([x,y],draft.p[0])<r*1.3) return {x:draft.p[0][0],y:draft.p[0][1],snap:1,close:1};
  const cand=[]; for(const it of M.items.values()){ const q=KINDS[it.k]; if(q.shape==='point'||it.id===skip||skip&&drag&&drag.linked&&drag.linked.some(l=>l[0].id===it.id)||it.k==='building'&&tool!=='building'||!boxHit(box(it),near)) continue; if(cam.s<.04&&it.k==='street') continue; cand.push(it); }
  if(tool==='rail') for(const it of cand) if(it.k==='yard') for(const p of yardOf(it).leads){ const d=dist(p,[x,y]); if(d<bd*1.6){ bd=d; best={x:p[0],y:p[1],snap:1}; } } if(best) return best;
  for(const it of cand) for(const p of it.p){ const d=dist(p,[x,y]); if(d<bd){bd=d;best={x:p[0],y:p[1],snap:1};} } if(best) return best;
  if(K.shape==='point'&&tool!=='station') return {x,y};
  for(const it of cand){ if(tool==='station'&&KINDS[it.k].group!=='transit') continue; const n=nearest(x,y,path(it),KINDS[it.k].shape==='area'); if(n.d<bd){bd=n.d;best={x:n.x,y:n.y,snap:1};} } return best||{x,y}; }

/* What is under the pointer, topmost first. */
function hits(px,py){ const x=wx(px),y=wy(py),out=[],push=i=>{ if(!out.includes(i)) out.push(i); }; for(let i=R.lab.length-1;i>=0;i--){ const l=R.lab[i]; if(px>=l[1]&&px<=l[3]&&py>=l[2]&&py<=l[4]) push(l[0]); }
  const on={road:show.roads,transit:show.transit,turf:show.turf,district:show.districts||!!M.filter,zone:true,building:show.buildings,terrain:true}, vis=it=>on[KINDS[it.k].group]&&(it.k!=='zone'||M.filter&&it.fl===M.filter.id&&!(player&&M.filter.gm))&&!secret(it), all=[...M.items.values()].filter(it=>vis(it)&&boxHit(box(it),[x,y,x,y],70+8/cam.s));
  const tall=cranesOver([...M.items.values()].filter(it=>it.k==='building'&&(FORMS[it.bf]||isEveryday(it))&&show.buildings&&!it.un&&!secret(it)&&onForm(x,y,it)).sort((a,b)=>layerOf(a)-layerOf(b)||centroid(a.p)[1]-centroid(b.p)[1])).reverse();
  for(const it of [...tall,...all]) if(it.k==='building'&&(tall.includes(it)||inItem(x,y,it))) push(it.id);
  const lines=[]; for(const it of all) if(KINDS[it.k].shape==='line'){ if(it.k==='street'&&cam.s<.12||it.k==='alley'&&cam.s<.25) continue; const d=nearest(x,y,path(it)).d-(it.k==='pier'?pierW(it):it.w||KINDS[it.k].w)/2; if(d<(isRoad(it.k)&&cam.s<.3?4:6)/cam.s) lines.push([d-KINDS[it.k].z[0]*-1,it.id]); } lines.sort((a,b)=>a[0]-b[0]).forEach(l=>push(l[1]));
  if(cam.s>.9&&show.buildings){ const lift=R.lift*cam.s; const near=R.hits; for(let i=near.length-1;i>=0;i--){ const b=near[i]; if(b.it) continue; if(inPoly(x,y,b.c)||inPoly(x,y+Math.min(b.h,260)*lift/cam.s,b.c)){ out.push(b); break; } } }
  const areas=all.filter(it=>['zone','turf','hood','park','yard','hill','district','land','water'].includes(it.k)&&inItem(x,y,it)), rank={zone:5,turf:4,hood:3.5,yard:3.6,park:3,district:2,hill:1.5,land:1,water:1}; areas.sort((a,b)=>rank[b.k]-rank[a.k]||(b.o||0)-(a.o||0)).forEach(a=>push(a.id)); return out; }

/* the building, real or ordinary, or the place already pinned, at this spot: an item, an ordinary building {c,h}, or null */
function placeAt(px,py){ const l=hits(px,py), on=l.filter(q=>typeof q==='string').map(q=>M.items.get(q)), lab=R.lab.filter(l=>px>=l[1]&&px<=l[3]&&py>=l[2]&&py<=l[4]).map(l=>M.items.get(l[0])).filter(i=>i&&(i.k==='pin'||canHold(i))).pop(); if(lab) return lab;
  const b=on.find(i=>i.k==='building'); if(b) return b; if(show.buildings){ const x=wx(px), y=wy(py), near=R.hits; for(let i=near.length-1;i>=0;i--){ const q=near[i]; if(!q.it&&(inPoly(x,y,q.c)||inPoly(x,y+Math.min(q.h,260)*R.lift,q.c))) return q; } } return null; }
/* the shape and colours of a piece that fills a block */
const looksOf=q=>{ const o={}; if(q.as) for(const k of ['bf','c','c2','dk','us']) if(q.as[k]) o[k]=q.as[k]; if(q.f) o.rf=q.f; if(q.dk) o.dk=1; return o; };
/* an ordinary building from the street, kept as a real one: the same outline, height and looks (rl), so nothing on the map changes but its pin */
const keepBuilding=(q,key)=>{ const id=store.newId(store.room()), as=!!q.f&&!q.as, near=v=>as?Math.round(v*100)/100:r1(v), it={id,k:'building',p:q.lot?q.as.p.map(v=>[...v]):q.c.map(v=>v.map(near)),h:as||q.lot?Math.round(q.h*100)/100:Math.round(q.h),pl:1,kp:1}; Object.assign(it,looksOf(q)); if(as) it.rl=looksAsBuilt(q,M.items.values(),R.lookup(M)); else if(q.lot) it.rl={as:q.as.id,at:hashStr(String(it.p)),...(q.as.tar?{tar:1}:{})}; return commit([[id,it]],key)?it:null; };
/* put a plain marker, and all it holds, onto a building or park */
const absorb=(pin,to,key)=>commit(mergePlace(M.items,pin,to),key);
const freeFor=(t,n)=>t&&(!t.k||canHold(t)&&(!isPlace(t)||t.n&&sameName(t.n,n)));
function pinTap(px,py){ const t=placeAt(px,py), key='pin'+Date.now(); if(pinSpot&&pinSpot.pin&&M.items.has(pinSpot.pin)&&freeFor(t,M.items.get(pinSpot.pin).n)){ const from=pinSpot.pin, b=t.k?t:keepBuilding(t,key); if(b&&absorb(from,b.id,key)){ setDown(); setTool('select'); select([b.id]); } return; }
  if(!t){ pinSpot={...pinSpot,p:[r1(wx(px)),r1(wy(py))]}; if($('panel').classList.contains('shut')) $('panelbtn').click(); hint(); panel(); redraw(); return; }
  if(t.k&&isPlace(t)){ setTool('select'); select([t.id]); toast((t.n||'That')+' is already a place.'); return; }
  if(t.k?!edit(t.id,{pl:1},key):!(t.id=(keepBuilding(t,key)||{}).id)) return; setDown(); const id=t.id; setTool('select'); select([id]); const f=$('f-n'); if(f&&matchMedia('(hover:hover)').matches) f.focus(); }
/* the panel while the Pin tool is on */
function pinPanel(){ if(!pinSpot) return [h('h1',{},'New Place'),h('p',{},'Click any building to make it a place. It gets a pin, and its name, notes and people stay with it.'),h('p',{},'Click open ground to choose a landmark to put there, or a plain marker for something like a crime scene.')];
  const at=pinSpot.p, was=pinSpot.pin&&M.items.get(pinSpot.pin), park=!was&&[...M.items.values()].filter(i=>i.k==='park'&&!isPlace(i)&&inItem(at[0],at[1],i)).sort((a,b)=>(b.o||0)-(a.o||0))[0];
  const build=k=>{ const F=FORMS[k], S=F?F.size:[18,16,14], key='add'+Date.now(), id=store.newId(store.room()); if(!commit([[id,{id,k:'building',p:standing(F,at,S),h:S[2],pl:1,...(F?{bf:k}:{})}]],key)) return; setDown(); if(was) absorb(was.id,id,key); setTool('select'); select([id]); const f=$('f-n'); if(f&&!was&&matchMedia('(hover:hover)').matches) f.focus(); };
  const mark=k=>{ const c=h('canvas',{width:52,height:64,class:'pinpic','aria-hidden':'true'}), q=c.getContext('2d'); q.scale(2,2); q.fillStyle=k==='town'?'#a7aaa3':PIN_RED; q.beginPath(); if(k==='town') q.arc(13,16,5,0,7); else { q.moveTo(13,31); q.lineTo(7.500,22); q.arc(13,12.500,11.500,Math.PI*.72,Math.PI*2.28); q.closePath(); } q.fill(); if(k!=='town'){ q.translate(6,5.500); q.scale(.58,.58); q.fillStyle='#fff'; q.fill(pinPath(k),'evenodd'); } return h('button',{class:'shape',onclick(){ add('pin',[at],{pt:k,...(k==='town'?{c:'#a7aaa3',z0:-1,z1:1}:{})}); }},c,h('span',{},PINS[k][0].replace(/ \(.*/,''))); };
  return [h('h1',{},was?`A Building for ${was.n||'This Marker'}`:'What Goes Here?'),was&&h('p',{},'Click a building on the map, or pick a new one.'),park&&h('div',{class:'row'},h('button',{class:'line',onclick(){ const id=park.id; edit(id,{pl:1}); setTool('select'); select([id]); }},'Use the Whole Park')),
    ...(was?[]:[h('h2',{},'Plain Marker'),h('div',{class:'shapes'},['crime','contact','note','hideout','lair','hq','landmark','bar','town'].map(mark))]),h('h2',{},'Landmark'),...shapePicker(null,build,{title:'New Place'})].filter(Boolean); }

/* ---------- pointer ---------- */
const ptr=new Map(); let pinch=null, space=false;
const pos=e=>{ const r=canvas.getBoundingClientRect(); return [e.clientX-r.left,e.clientY-r.top]; };
canvas.addEventListener('pointerdown',e=>{ if(document.activeElement&&document.activeElement!==canvas) document.activeElement.blur(); canvas.focus({preventScroll:true}); cancelAnimationFrame(fly); glide=null; canvas.setPointerCapture(e.pointerId); const [px,py]=pos(e); ptr.set(e.pointerId,[px,py]);
  if(ptr.size===2){ clearTimeout(press); const [a,b]=[...ptr.values()]; if(drag&&drag.edit) drop(true); if(draft&&draft.free) cancelDraft(); drag=null; pinch={d:dist(a,b),m:[(a[0]+b[0])/2,(a[1]+b[1])/2]}; return; }
  const x=wx(px),y=wy(py); drag={px,py,x,y,cx:cam.x,cy:cam.y,moved:false,shift:e.shiftKey,alt:e.altKey};
  if(e.button===1||e.button===2||space||e.ctrlKey&&MAC){ drag.kind='pan'; drag.menu=e.button===2||e.ctrlKey&&MAC; return; }
  clearTimeout(press); if(e.pointerType==='touch') press=setTimeout(()=>{ if(!drag||drag.moved||pinch) return; if(drag.before) drop(true); drag=null; openMenu(px,py); },520); if(e.button) { drag=null; return; }
  if(swap){ drag.kind='pan'; return; }
  if(mode==='sketch'){ drag.kind='sketch'; drag.o={...M.sketch}; return; }
  const it=one(); if(mode==='place'){ drag.kind='place'; return; } if(mode==='move'&&it){ drag.kind='move'; drag.it=it; return; } if(mode==='move'&&sel.size>1){ drag.kind='group'; return; } if(mode==='scale'&&it){ drag.kind='scale'; drag.it=it; drag.alt=e.altKey; return; } if(mode==='name'||mode==='measure'||mode==='link'){ drag.kind='pan'; return; }
  if(tool==='select'&&(mode==='box'||e.shiftKey)){ drag.kind='box'; return; }
  if(tool==='select'&&sel.size>1){ const top=hits(px,py)[0]; if(typeof top==='string'&&sel.has(top)){ drag.kind='group'; return; } }
  if(tool!=='select'){ drag.kind='draw'; hover=snap(x,y); drag.at=hover; return; }
  if(it&&it.k==='building'){ const b=turnKnob(it)[1]; if(Math.hypot(b[0]-px,b[1]-py)<(e.pointerType==='touch'?22:12)){ drag.kind='turn'; drag.it=it; return; } }
  if(it&&KINDS[it.k].shape!=='point'){ const reach=e.pointerType==='touch'?20:10; let b=-1,bd=reach; it.p.forEach((q,i)=>{ const d=Math.hypot(sx(q[0])-px,sy(q[1])-py); if(d<bd){bd=d;b=i;} });
    if(b>=0){ const q=it.p[b]; drag.kind='vertex'; drag.i=b; drag.it=it; drag.linked=e.altKey||boxy(it)?[]:mates(it,q); return; }
    const closed=KINDS[it.k].shape==='area',n=it.p.length; for(let i=0;i<(boxy(it)?0:closed?n:n-1);i++){ if(dist(it.p[i],it.p[(i+1)%n])*cam.s<=40) continue; const m=halfway(it,i); if(Math.hypot(sx(m[0])-px,sy(m[1])-py)<reach-1){ drag.kind='vertex'; const p=[...it.p]; p.splice(i+1,0,m); drag.i=i+1; drag.it={...it,p}; const a=it.p[i],b=it.p[(i+1)%n]; drag.linked=e.altKey||it.s?[]:mates(it,a).filter(([o])=>!o.s&&KINDS[o.k].shape==='area').map(([o,j])=>{ const l=o.p.length, at=dist(o.p[(j+1)%l],b)<.15?j+1:dist(o.p[(j+l-1)%l],b)<.15?j:-1; if(at<0) return null; const p=[...o.p]; p.splice(at,0,m); return [{...o,p},at]; }).filter(Boolean); drag.isNew=true; return; } } }
  const h0=R.lab.filter(l=>px>=l[1]&&px<=l[3]&&py>=l[2]&&py<=l[4]).pop(), t=h0&&M.items.get(h0[0]);
  if(t&&KINDS[t.k].shape==='point'){ drag.kind='move'; drag.it=t; return; } if(t&&it&&t.id===it.id&&h0[5]&&it.k==='building'){ drag.kind='move'; drag.it=it; return; } if(t&&it&&t.id===it.id&&KINDS[t.k].shape==='area'){ drag.kind='name'; drag.it=t; const m=t.lx!=null?[t.lx,t.ly]:middle(t); drag.n0=m; return; }
  if(it&&it.k==='building'&&inItem(x,y,it)){ drag.kind='move'; drag.it=it; return; }
  drag.kind='pan'; });
canvas.addEventListener('pointermove',e=>{ const [px,py]=pos(e); if(ptr.has(e.pointerId)) ptr.set(e.pointerId,[px,py]);
  if(pinch&&ptr.size>=2){ const [a,b]=[...ptr.values()], d=dist(a,b),m=[(a[0]+b[0])/2,(a[1]+b[1])/2]; cam.x-=(m[0]-pinch.m[0])/cam.s; cam.y-=(m[1]-pinch.m[1])/cam.s; zoomAt(m[0],m[1],d/pinch.d); pinch={d,m}; return; }
  const x=wx(px),y=wy(py); mouse=[x,y]; if(mode==='measure'&&ruler.length) redraw(); if(tool!=='select'&&!(drag&&drag.kind==='pan')){ hover=draft&&draft.free?{x,y}:snap(x,y); redraw(); }
  if(!drag) return; if(!drag.moved&&Math.hypot(px-drag.px,py-drag.py)<5) return; drag.moved=true; if(helper&&(['vertex','turn','group','name','sketch','scale'].includes(drag.kind)||drag.kind==='move'&&drag.it.k!=='event')) drag.kind='pan'; const dx=x-drag.x,dy=y-drag.y;
  switch(drag.kind){
    case 'place': case 'pan': cam.x=drag.cx-(px-drag.px)/cam.s; cam.y=drag.cy-(py-drag.py)/cam.s; canvas.style.cursor='grabbing'; moved(); break;
    case 'draw': if(KINDS[tool].shape==='point') break;
      if((tool==='building'||toolKey==='parking')&&(!draft||draft.rect)){ if(!draft){ let a=0,bd=90; for(const it of M.items.values()) if(isRoad(it.k)&&boxHit(box(it),[drag.x,drag.y,drag.x,drag.y],90)){ const n=nearest(drag.x,drag.y,path(it)); if(n.d<bd){bd=n.d;a=n.ang;} } draft={k:tool,p:[],a}; } const c=Math.cos(draft.a),s=Math.sin(draft.a),u=dx*c+dy*s,v=-dx*s+dy*c,o=[drag.x,drag.y],q=(m,n)=>[o[0]+m*c-n*s,o[1]+m*s+n*c]; draft.rect=[q(0,0),q(u,0),q(u,v),q(0,v)]; redraw(); break; }
      if(!draft) draft={k:tool,p:[[drag.at.x,drag.at.y]],fresh:true}; if(!draft.free){ draft.free=true; draft.from=draft.p.length; if(!draft.fresh) draft.p.push([drag.at.x,drag.at.y]); draft.fresh=draft.fresh&&draft.p.length===1; } if(dist(draft.p[draft.p.length-1],[x,y])*cam.s>4) draft.p.push([x,y]); redraw(); break;
    case 'vertex': { if(locked()){drag=null;break;} drag.edit=true; const t=KINDS[drag.it.k].shape; let q=[x,y]; if(t!=='point'){ const tl=tool; tool=drag.it.k; const s=snap(x,y,drag.it.id); tool=tl; q=[r1(s.x),r1(s.y)]; } if(boxy(drag.it)){ const o=drag.it, f=frameOf(o.p), z=o.p[(drag.i+2)%4], c=[(q[0]+z[0])/2,(q[1]+z[1])/2], along=v=>Math.max(3,Math.abs((q[0]-z[0])*v[0]+(q[1]-z[1])*v[1])); live([[o,()=>({p:boxAt(c,along(f.u),along(f.v),f.ang,f.cw)})]]); break; } live([[drag.it,o=>{ const p=[...o.p]; p[drag.i]=q; return {p}; }],...drag.linked.map(([o,i])=>[o,o2=>{ const p=[...o2.p]; p[i]=q; return {p}; }])]); break; }
    case 'turn': { if(locked()){drag=null;break;} drag.edit=true; const f=frameOf(drag.it.p); let d=Math.atan2(x-f.c[0],-(y-f.c[1]))*180/Math.PI; if(!e.altKey) d=besideRoad(f.c,d)??d; live([[drag.it,o=>({p:turnTo(o.p,Math.round(d))})]]); break; }
    case 'move': if(locked()){drag=null;break;} drag.edit=true; if(!sel.has(drag.it.id)) sel=new Set([drag.it.id]); live([[drag.it,o=>({p:o.k==='station'&&!e.altKey?[onTrack(o,[r1(o.p[0][0]+dx),r1(o.p[0][1]+dy)])]:o.p.map(q=>[r1(q[0]+dx),r1(q[1]+dy)]),...(o.lx!=null?{lx:o.lx+dx,ly:o.ly+dy}:{})})]]); break;
    case 'scale': if(locked()){drag=null;break;} drag.edit=true; scaleTo(x,y); break;
    case 'box': drag.to=[px,py]; redraw(); break;
    case 'group': if(locked()){drag=null;break;} drag.edit=true; drag.set=drag.set||groupItems(); if(!drag.before) drag.before=new Map(drag.set.map(o=>[o.id,o])); for(const o of drag.set) M.items.set(o.id,shifted(o,dx,dy,drag.keep||(drag.keep=new Set(drag.set.map(q=>q.id))))); redraw(); break;
    case 'name': if(locked()){drag=null;break;} drag.edit=true; live([[drag.it,()=>({lx:r1(drag.n0[0]+dx),ly:r1(drag.n0[1]+dy)})]]); break;
    case 'sketch': M.sketch={...drag.o,x:drag.o.x+dx,y:drag.o.y+dy}; redraw(); break;
  } });
/* ---- scaling an area ----
   Chosen from the right-click menu or the panel. A drag away from the middle grows it and a drag towards the middle shrinks it,
   as many times as it takes. Every drag is saved, but always worked out from the shape it had at first, and all of them undo as one. */
let scaling=null; // {id, base: [item, corners that follow] by id, c: its middle, k: the size now, from: the size when base was taken, last: what the last drag left, mark: the change before the first drag}
function startScale(){ const it=one(); if(!it||KINDS[it.k].shape!=='area'||locked()) return; mode='scale'; corner=null; scaling={id:it.id,from:1,k:1,mark:past[past.length-1]}; canvas.focus({preventScroll:true}); hint(); redraw(); }
/* neighbours that share a corner follow it, as they do when one node moves; Alt leaves them be */
function scaleBase(it){ const S=scaling, base=new Map([[it.id,[it,new Map(it.p.map((q,i)=>[i,q]))]]]); if(!drag.alt&&!boxy(it)) for(const q of it.p) for(const [o,i] of mates(it,q)){ if(!base.has(o.id)) base.set(o.id,[o,new Map()]); base.get(o.id)[1].set(i,q); }
  const f=frameOf(it.p), b=boxOf(it.p), thin=boxy(it)?Math.min(f.w,f.d):Math.min(b[2]-b[0],b[3]-b[1]); Object.assign(S,{base,c:centroid(it.p),from:S.k,alt:drag.alt,last:null,far:0,least:Math.min(1,(it.k==='building'?3:6)/(thin||1))}); S.far=Math.max(...it.p.map(q=>dist(q,S.c))); }
function scaleTo(x,y){ const S=scaling; if(!drag.now){ const same=S.base&&S.last&&S.alt===drag.alt&&[...S.last].every(([id,o])=>M.items.get(id)===o); if(!same) scaleBase(drag.it); drag.k0=S.k/S.from; drag.now=new Map([...S.base.keys()].map(id=>[id,M.items.get(id)])); }
  const near=S.far*drag.k0*.25, d0=Math.max(near,dist([drag.x,drag.y],S.c)), k=Math.max(S.least,drag.k0*Math.max(0,1+(dist([x,y],S.c)-dist([drag.x,drag.y],S.c))/d0)), to=q=>[r1(S.c[0]+(q[0]-S.c[0])*k),r1(S.c[1]+(q[1]-S.c[1])*k)]; S.k=S.from*k;
  live([...S.base].map(([id,[o,at]])=>[drag.now.get(id),()=>{ const l=id===S.id&&o.lx!=null&&to([o.lx,o.ly]); return {p:o.p.map((q,i)=>at.has(i)?to(at.get(i)):q),...(l?{lx:l[0],ly:l[1]}:{})}; }])); const e=$('scaled'); if(e) e.textContent=scaleText(); }
const scaleText=()=>Math.round(scaling.k*100)+'%';
/* after a drag: fold it into the one before, so Undo takes back the scaling as a whole */
function scaled(){ const S=scaling; let e=past[past.length-1]; S.last=new Map([...S.base.keys()].map(id=>[id,M.items.get(id)])); while(S.entry&&e!==S.entry&&past.includes(S.entry)&&past.length>1){ const b=past[past.length-2]; for(const o of e.ops){ const q=b.ops.find(q=>q[0]===o[0]); if(q) q[2]=o[2]; else b.ops.push(o); } if(e.shape) b.shape=e.shape; past.pop(); e=b; } S.entry=e===S.mark?null:e; if(e) e.key=null; hint(); }
function endScale(keep){ if(!scaling||drag&&drag.before) return; const S=scaling; if(!keep&&S.entry&&S.entry===past[past.length-1]){ undo(); future=[]; buttons(); } scaling=null; mode=null; catchUp(); hint(); panel(); redraw(); }
/* ---- nodes on a line or outline: double-click puts one in, alt-click carries the line on ---- */
const nodal=it=>it&&KINDS[it.k].shape!=='point'&&!boxy(it);
/* where a screen point falls on it: {i: the node it follows, at, d: pixels away} */
function onLine(it,px,py){ const closed=KINDS[it.k].shape==='area', P=path(it), Q=closed?[...P,P[0]]:P, a=along(Q,wx(px),wy(py)); let i=0; if(!it.s){ let L=0; for(let j=1;j<Q.length;j++){ L+=dist(Q[j-1],Q[j]); if(a.t<=L+1e-6){ i=j-1; break; } i=j-1; } } else { let from=0,L=0,j=0; const T=[0]; for(let n=1;n<it.p.length;n++){ let b=1e9,bt=0,bj=j,l=L; for(let k=j;k<P.length;k++){ if(k>j) l+=dist(P[k-1],P[k]); const d=dist(P[k],it.p[n]); if(d<b-1e-6){ b=d; bt=l; bj=k; if(d<.02) break; } } T.push(bt); L=bt; j=bj; } for(let n=0;n<T.length;n++) if(a.t>=T[n]-1e-6) i=n; }
  if(!closed) i=Math.min(i,it.p.length-2); return {i,at:[r1(a.x),r1(a.y)],d:a.d*cam.s}; }
/* outlines that share this edge get the same new corner, so they stay joined */
function sharers(it,i,m){ if(it.s||KINDS[it.k].shape!=='area') return []; const b=it.p[(i+1)%it.p.length]; return mates(it,it.p[i]).filter(([o])=>!o.s&&KINDS[o.k].shape==='area').map(([o,j])=>{ const l=o.p.length, at=dist(o.p[(j+1)%l],b)<.15?j+1:dist(o.p[(j+l-1)%l],b)<.15?j:-1; if(at<0) return null; const p=[...o.p]; p.splice(at,0,m); return [o,p]; }).filter(Boolean); }
/* commit new outlines the way a finished drag does, so stations, ramps and streets follow */
function reshape(list){ const was=drag; drag={kind:'vertex',before:new Map(list.map(([o])=>[o.id,o]))}; for(const [o,p] of list){ hold(M.items.get(o.id)); M.items.set(o.id,patched(o,{p})); } drop(); drag=was; }
function putNode(it,px,py){ if(locked()) return; const q=onLine(it,px,py); if(it.p.some(v=>dist(v,q.at)*cam.s<4)){ toast('There’s already a node there.'); return; } const p=[...it.p]; p.splice(q.i+1,0,q.at); reshape([[it,p],...sharers(it,q.i,q.at)]); select([it.id]); toast('Node added. Drag it where you want it.'); redraw(); }
function addNode(it,px,py){ if(locked()) return; const q=onLine(it,px,py), tl=tool; if(q.d<8){ putNode(it,px,py); return; } tool=it.k; const s=snap(wx(px),wy(py),it.id); tool=tl; const at=[r1(s.x),r1(s.y)], p=[...it.p]; let more=[]; if(KINDS[it.k].shape==='area'){ p.splice(q.i+1,0,at); more=sharers(it,q.i,at); } else { const n=p.length-1; if(dist(p[0],p[n])>.2&&dist(at,p[0])<dist(at,p[n])) p.unshift(at); else p.push(at); } reshape([[it,p],...more]); select([it.id]); redraw(); }

/* show an edit while dragging; it is committed on release */
function live(list){ if(!drag.before) drag.before=new Map(); for(const [o,f] of list){ if(!drag.before.has(o.id)){ drag.before.set(o.id,M.items.get(o.id)); if(drag.kind!=='name') hold(M.items.get(o.id)); } M.items.set(o.id,patched(o,f(o))); } redraw(); }
function drop(cancel){ const b=drag.before; if(!b) return; const now=[...b.keys()].map(id=>[id,M.items.get(id)]); for(const [id,v] of b) M.items.set(id,v); drag.before=null; drag.edit=false; if(cancel){ if(drag.kind==='scale'&&scaling){ scaling.k=scaling.from*drag.k0; hint(); } for(const [id,o] of R.held) if(M.items.get(id)===o) R.held.delete(id); return; } const key='drag'+Date.now();
  const wait=now.filter(q=>q[1]&&R.held.has(q[0])&&WAITS.includes(q[1].k)); if(wait.length){ shape=shape||{id:drag.it?drag.it.id:now[0][0],n:++shapes}; shape.on=true; const ok=commit(now,key); shape.on=false; if(ok) past[past.length-1].shape=shape.n; hint(); return; } for(const q of now) R.held.delete(q[0]);
  const moved=now.filter(q=>q[1]&&isLine(q[1])).map(([id,v])=>[b.get(id),v]); commit(now,key); if(drag.kind==='name') return; if(moved.length) carryStations(moved,key); const ds=now.filter(q=>q[1]&&isDist(q[1].k)), re=ds.map(q=>q[0]).filter(id=>streetsOf(id).length); for(const q of M.items.values()) if(q.k==='highway'&&q.ex&&now.some(o=>o[0]===q.id||o[1]&&!o[1].rp&&['avenue','highway'].includes(o[1].k)&&boxHit(box(o[1]),box(q),400))) layExits(q.id,key); if(re.length||joined()&&(ds.length||now.some(q=>q[1]&&(isCrossing(q[1])||['land','water'].includes(q[1].k))))) refit(re,key); }
const up=e=>{ clearTimeout(press); ptr.delete(e.pointerId); if(pinch){ if(!ptr.size) pinch=null; drag=null; return; } if(!drag) return; const [px,py]=pos(e), d=drag; canvas.style.cursor=tool==='select'&&!mode?'default':'crosshair';
  if(d.menu&&!d.moved&&e.type==='pointerup'){ drag=null; openMenu(px,py); return; }
  if(e.type==='pointercancel'){ if(d.before) drop(true); drag=null; redraw(); return; }
  if(d.before){ drop(); drag=null; if(d.kind==='scale') scaled(); if(mode==='move'&&d.kind==='group'){ mode=null; hint(); } panel(); redraw(); return; } drag=null;
  if(d.kind==='box'&&d.moved){ boxed([wx(Math.min(d.px,px)),wy(Math.min(d.py,py)),wx(Math.max(d.px,px)),wy(Math.max(d.py,py))],d.shift); return; }
  if(swap){ if(!d.moved) swapTap(px,py); return; }
  if(mode==='name'&&!d.moved){ nameAt(px,py); return; } if(mode==='measure'&&!d.moved){ rulerPut([wx(px),wy(py)]); hint(); return; } if(mode==='link'&&!d.moved){ linkAt(px,py); return; }
  if(d.kind==='place'){ if(d.moved) return; const id=placeId, at=[r1(wx(px)),r1(wy(py))], back=placeBack, ev=(M.items.get(id)||{}).k==='event', key='place'+Date.now(), me=M.items.get(id), on=me&&me.k==='pin'&&me.pt!=='town'&&placeAt(px,py); mode=null; placeId=null; placeBack=null; hint(); if(freeFor(on,me&&me.n)){ const b=on.k?on:keepBuilding(on,key); if(b&&absorb(id,b.id,key)) select([b.id]); return; } if(commit([[id,patched(M.items.get(id),{p:[at],un:undefined})]],key)){ const n=ev&&placeNear(at); if(n) link(id,n.id,{},key); if(back&&M.items.has(back)){ const c={...cam}; openBook(back); cancelAnimationFrame(fly); cam=c; redraw(); const f=$('new-event'); if(f) f.focus(); } else select([id]); } return; }
  if(d.kind==='sketch'&&d.moved){ saveMeta(); return; }
  if(d.kind==='draw'){ if(draft&&draft.rect){ const r=draft.rect; if(dist(r[0],r[1])>2&&dist(r[1],r[2])>2) finish(); else cancelDraft(); return; }
    if(d.moved&&draft&&draft.free){ const eps=2.2/cam.s, s=snap(wx(px),wy(py)); draft.p.push([s.x,s.y]); draft.p=draft.p.slice(0,draft.from).concat(simplify(draft.p.slice(draft.from),eps)); draft.free=false; draft.wasFree=true; if(draft.fresh) finish(); else { hint(); redraw(); } return; }
    const s=d.at; if(tool==='pin'){ pinTap(px,py); return; } if(tool==='building'&&stamp&&!draft){ const F=FORMS[stamp].size, c=[wx(px),wy(py)]; add('building',standing(FORMS[stamp],c,F)); return; } if(KINDS[tool].shape==='point'){ add(tool,[[s.x,s.y]]); return; } if(s.close){ finish(); return; } if(!draft) draft={k:tool,p:[]}; const last=draft.p[draft.p.length-1]; if(last&&dist(last,[s.x,s.y])*cam.s<6){ if(e.timeStamp-(draft.t||0)<450) finish(); return; } draft.p.push([s.x,s.y]); draft.t=e.timeStamp; hint(); redraw(); return; }
  if(d.moved) return; clearTimeout(pickLater);
  if(tool==='select'&&!mode&&!player&&!d.shift){ const now=e.timeStamp, k=node&&M.items.get(node.id), cur=one(); if(k&&now-node.t<420&&Math.hypot(px-node.px,py-node.py)<7){ node=null; lastClick=null; putNode(k,px,py); return; } node=null;
    if(nodal(cur)&&d.alt&&(d.kind!=='vertex'||d.isNew)){ lastClick=null; addNode(cur,px,py); return; } if(nodal(cur)&&(d.kind!=='vertex'||d.isNew)&&onLine(cur,px,py).d<8) node={id:cur.id,t:now,px,py}; }
  if(d.kind==='vertex'&&!d.isNew){ const it=one(); if(it){ corner={id:it.id,i:d.i}; vertexHint(); redraw(); } return; }
  if(tool!=='select'||mode&&mode!=='box') return; const l=hits(px,py); let pick=l[0]; const cur=ghost||[...sel][0]; if(lastClick&&Math.hypot(px-lastClick[0],py-lastClick[1])<5&&!d.shift){ const same=l.findIndex(q=>q===cur||(ghost&&q&&q.c&&q.sd===ghost.sd)); if(same>=0) pick=l[(same+1)%l.length]; } lastClick=[px,py];
  // over the selected line, wait a moment before moving on to what lies under it: this may be a double-click
  if(node&&pick!==node.id){ const id=node.id; pickLater=setTimeout(()=>{ if(!sel.has(id)||sel.size!==1||drag) return; node=null; pickOne(pick,false); },430); return; }
  pickOne(pick,d.shift); };
let node=null, pickLater=0;
function pickOne(pick,more){
  if(!pick){ select([]); return; } if(typeof pick!=='string'){ select([]); ghost=pick; panel(); redraw(); return; }
  if(more){ sel.has(pick)?sel.delete(pick):sel.add(pick); select([...sel]); } else select([pick]); }
canvas.addEventListener('pointerup',up); canvas.addEventListener('pointercancel',up); canvas.addEventListener('pointerleave',()=>{ mouse=null; }); canvas.addEventListener('contextmenu',e=>e.preventDefault());
/* ---------- right click ----------
   A short menu for whatever is under the pointer. Dragging with the right button still moves the map; on a touch screen, press and hold. */
let press=0; const MAC=/Mac/.test(navigator.platform||'')&&!('ontouchend' in document), MENU=h('div',{id:'menu',role:'menu',tabIndex:-1,hidden:true}); document.body.append(MENU);
function closeMenu(){ if(MENU.hidden) return; MENU.hidden=true; MENU.replaceChildren(); canvas.focus({preventScroll:true}); }
/* rows: [text, what it does, {key, c: a colour, on: ticked, more: stays open, danger}], a string for a heading, or null for a line */
function showMenu(rows,px,py){ const r=canvas.getBoundingClientRect(), clean=rows.filter((q,i,l)=>q!==false&&q!==undefined).filter((q,i,l)=>q!==null||i>0&&i<l.length-1&&l[i-1]!==null&&typeof l[i-1]!=='string');
  MENU.replaceChildren(...clean.map(q=>q===null?h('hr',{}):typeof q==='string'?h('div',{class:'mhead'},q):h('button',{role:q[2]&&'on' in q[2]?'menuitemradio':'menuitem',...(q[2]&&'on' in q[2]?{'aria-checked':!!q[2].on}:{}),class:q[2]&&q[2].danger?'danger':'',onclick(){ if(q[2]&&q[2].more){ q[1](); return; } closeMenu(); q[1](); }},q[2]&&'c' in q[2]&&h('i',{style:'background:'+(q[2].c||'none')}),h('span',{},q[0]),q[2]&&q[2].on&&h('small',{},'✓'),q[2]&&q[2].key&&h('kbd',{},q[2].key),q[2]&&q[2].more&&h('i',{class:'arrow'}))));
  MENU.hidden=false; MENU.scrollTop=0; const w=MENU.offsetWidth, t=MENU.offsetHeight; MENU.style.left=clamp(r.left+px+2,6,Math.max(6,innerWidth-w-6))+'px'; MENU.style.top=clamp(r.top+py+2,6,Math.max(6,innerHeight-t-6))+'px'; MENU.focus({preventScroll:true}); }
MENU.addEventListener('contextmenu',e=>e.preventDefault());
MENU.addEventListener('keydown',e=>{ const L=[...MENU.querySelectorAll('button')], i=L.indexOf(document.activeElement), go={ArrowDown:i+1,ArrowUp:i<0?-1:i-1,Home:0,End:-1}[e.key]; if(e.key!=='Enter'&&e.key!==' ') e.preventDefault(); e.stopPropagation(); if(e.key==='Escape'||e.key==='Tab') closeMenu(); else if(go!==undefined) L[(go+L.length)%L.length].focus(); });
document.addEventListener('pointerdown',e=>{ if(MENU.hidden||MENU.contains(e.target)) return; closeMenu(); if(e.target===canvas&&e.button===0){ e.stopPropagation(); e.preventDefault(); } },true);
addEventListener('blur',closeMenu); addEventListener('resize',closeMenu); addEventListener('wheel',e=>{ if(!MENU.contains(e.target)) closeMenu(); },{passive:true});

const CAN_TAG=['district','hood','building','pin','station','turf','land','park','zone'];
/* which of the things here the open filter should speak about: one it already covers, else the thing itself, else the ward around it */
function tagTarget(L,it){ const F=M.filter; if(!F||player&&F.gm) return null; const can=L.filter(i=>CAN_TAG.includes(i.k)&&(i.k!=='zone'||i.fl===F.id)), has=i=>i.k==='zone'||(i.tg||{})[F.id]; if(it&&can.includes(it)&&(has(it)||!isDist(it.k)&&(isPlace(it)||it.k==='station'))) return it; return can.find(i=>['zone','hood','district','land'].includes(i.k)&&has(i))||can.find(i=>i.k==='district')||can.find(i=>['hood','land'].includes(i.k))||null; }
function tagRows(t,px,py,all){ const F=M.filter, now=(t.k==='zone'?t:(t.tg||{})[F.id]||{}).v||'', name=t.n||kindName(t.k,t).toLowerCase(), pick=v=>()=>{ setTag(t.id,F,{v}); panel(); };
  if(F.opts.length>10&&!all) return [[`${F.n}: ${(F.opts.find(o=>o.id===now)||{n:'Not set'}).n}`,()=>showMenu(tagRows(t,px,py,true),px,py),{more:1}]];
  return [`${F.n} for ${name}`,...F.opts.map(o=>[o.n||'Untitled',pick(o.id),{c:o.c,on:o.id===now}]),['Not Set',pick(undefined),{c:'',on:!now}]]; }

const makePlace=id=>{ if(edit(id,{pl:1})){ select([id]); goField('','f-n'); } };
function openMenu(px,py){ if(demo||helper||swap) return; const at=[r1(wx(px)),r1(wy(py))], measure=()=>{ setTool('measure'); ruler=[]; rulerPut(at); hint(); }, center=()=>flyTo({x:at[0],y:at[1],s:cam.s});
  if(draft){ const min=KINDS[draft.k].shape==='area'?3:2; showMenu([draft.p.length>=min&&['Finish',finish,{key:'Enter'}],['Undo Last Point',backPoint,{key:'Del'}],['Cancel',cancelDraft,{key:'Esc'}]],px,py); return; }
  if(mode==='measure'){ showMenu([ruler.length>0&&['Remove Last Point',()=>{ ruler=ruler.slice(0,-1); rulerRun(); hint(); },{key:'Del'}],ruler.length>0&&['Start Again',()=>{ ruler=[]; rulerRun(); hint(); }],['Stop Measuring',()=>setTool('select')]],px,py); return; }
  if(tool!=='select'||mode){ showMenu([['Center Here',center],['Stop, Back to Select',()=>{ placeId=null; placeBack=null; setTool('select'); },{key:'Esc'}]],px,py); return; }
  const H=hits(px,py), L=H.filter(q=>typeof q==='string').map(q=>M.items.get(q)).filter(Boolean), top=H[0], it=typeof top==='string'?M.items.get(top):null, plain=top&&!it?top:null, ward=L.find(i=>i.k==='district');
  if(player){ showMenu([it&&(it.n||kindName(it.k,it)),it&&['Show Details',()=>select([it.id])],['Measure from Here',measure,{key:'Q'}],['Center Here',center]],px,py); return; }
  const here=()=>[clip&&['Paste Here',()=>paste(at),{key:'Ctrl+V'}],null,['Add a Pin Here',()=>{ setTool('pin'); pinTap(px,py); },{key:'P'}],['Add a Label Here',()=>add('label',[at]),{key:'L'}],['Log an Event Here',()=>add('event',[at]),{key:'E'}]], last=[null,['Measure from Here',measure,{key:'Q'}],['Center Here',center]];
  if(it&&sel.size>1&&sel.has(it.id)){ showMenu([sel.size+' Selected',['Move',()=>{ mode='move'; hint(); }],['Duplicate',duplicate,{key:'Ctrl+D'}],['Copy',()=>copy(),{key:'Ctrl+C'}],['Clear Selection',()=>select([]),{key:'Esc'}],null,['Delete All',removeSel,{key:'Del',danger:1}]],px,py); return; }
  const t=tagTarget(L,it), tag=t?[null,...tagRows(t,px,py),null]:[];
  const reshaped_=it&&ordinary(it); if(reshaped_&&!sel.has(it.id)) select([it.id]);
  if(plain||reshaped_&&!helper){ showMenu([plain&&plain.as?FORMS[plain.as.bf].label:'Ordinary Building',['Make This a Place',()=>{ if(!plain){ makePlace(it.id); return; } select([]); pinSpot=null; const q=keepBuilding(plain,'pin'+Date.now()); if(q){ select([q.id]); goField('','f-n'); } }],!helper&&['Change Shape',()=>plain?changeGhost(plain):changeShape(it.id)],areaToClear(plain?plain.c:it.p)&&['Clear This Spot',()=>plain?clearSpot(plain):clearShaped(it.id),{key:'Del'}],ward&&['Select '+(ward.n||word('district')),()=>select([ward.id])],...tag,...here().filter(q=>!q||q[0]!=='Add a Pin Here'),...last],px,py); return; }
  if(!it||['water','land'].includes(it.k)&&!it.n){ if(it) select([it.id]); else select([]); showMenu([...tag,...here(),...last,[everything()?'Search Everything':'Find a Place',findPlace,{key:'\\'}],it&&['Delete '+kindName(it.k,it),removeSel,{danger:1}]],px,py); return; }
  if(!sel.has(it.id)) select([it.id]); const id=it.id, K=KINDS[it.k], road=isRoad(it.k), edge=nodal(it)&&onLine(it,px,py), kinds=['highway','avenue','street','alley'];
  showMenu([...(t===it?tag.slice(1):[it.n||kindName(it.k,it),...(tag.length?[...tag.slice(1)]:[])]),
    sheetKind(it.k)&&['Open Full Sheet',()=>openSheet(id)],
    ['Rename',()=>{ if(road&&!it.rp){ const n=nearest(at[0],at[1],path(it)); setTool('naming'); openName(id,[n.x,n.y]); } else goField('','f-n',true); }],
    road&&!it.rp&&['Change Type',()=>showMenu(['Road Type',...kinds.map(k=>[KINDS[k].label,()=>{ edit(id,{k,w:undefined}); panel(); },{on:k===it.k}])],px,py),{more:1}],
    ['Add a Note',()=>goField('notes','f-notes')],
    it.k==='building'&&!helper&&['Change Shape',()=>changeShape(id)],
    PLACES.includes(it.k)&&it.pt!=='town'&&!isDist(it.k)&&it.k!=='station'&&canHold(it)&&!isPlace(it)&&['Make This a Place',()=>makePlace(id)],
    ['Hide from Players',()=>{ edit(id,{gm:it.gm?undefined:1}); panel(); },{on:!!it.gm}],
    edge&&edge.d<14&&['Add a Node Here',()=>putNode(it,px,py)],
    boxy(it)&&['Rotate a Quarter Turn',()=>{ const p=M.items.get(id).p; edit(id,{p:turnTo(p,facing(frameOf(p))+90)},'turn'); panel(); }],
    ...(road?[]:[K.shape!=='point'&&['Move',()=>{ mode='move'; hint(); }],K.shape==='area'&&['Scale',startScale],['Duplicate',duplicate,{key:'Ctrl+D'}],['Copy',()=>copy(),{key:'Ctrl+C'}]]),
    !isDist(it.k)&&ward&&['Select '+(ward.n||word('district')),()=>select([ward.id])],
    ...(K.shape==='area'&&it.k!=='building'||road?here():[]),...last,null,
    ['Delete',removeSel,{key:'Del',danger:1}]],px,py); }
canvas.addEventListener('wheel',e=>{ e.preventDefault(); cancelAnimationFrame(fly); const [x,y]=pos(e); const by=-clamp(e.deltaY*(e.deltaMode?18:1),-160,160)*(e.ctrlKey?.008:.0022); if(R.mode==='glass'&&!R.calm&&!e.ctrlKey&&Math.abs(by)>.1) glideBy(x,y,by); else { glide=null; zoomAt(x,y,Math.exp(by)); } },{passive:false});
/* each notch of the wheel is spread over a few screens; a new notch adds to what is left of the last */
let glide=null; function glideBy(x,y,by){ const on=!!glide; glide={x,y,left:(glide?glide.left:0)+by,at:glide?glide.at:performance.now()}; if(!on) requestAnimationFrame(glideOn); }
function glideOn(){ if(!glide) return; const now=performance.now(), part=Math.abs(glide.left)<.004?1:1-Math.exp(-Math.max(4,now-glide.at)/48), d=glide.left*part; glide.at=now; glide.left-=d; zoomAt(glide.x,glide.y,Math.exp(d)); if(part===1||cam.s<=.006&&d<0||cam.s>=9&&d>0) glide=null; else requestAnimationFrame(glideOn); }
/* A small readout of how smoothly the last move went. */
let tempo=null; const meter=R.mode&&document.querySelector('script[src="js/glass.js"]')&&h('button',{id:'meter',title:'Hide the speed readout',onclick(){ showMeter(false); }});
const metering=()=>!!meter&&!!local.get('speed'), showMeter=on=>{ local.set('speed',on); meterText(); const b=$('f-speed'); if(b) b.textContent=on?'Hide Speed Readout':'Show Speed Readout'; };
function meterText(t){ meter.hidden=!metering(); if(meter.hidden) return; if(t) meter.last=t; meter.textContent=(R.mode==='glass'?R.glass.card+', '+R.painters.length+(R.painters.length===1?' helper':' helpers'):R.mode==='plain'?'Graphics card not in use ('+R.fell+')':'Starting')+(meter.last?'. '+meter.last:'. Move the map to measure.'); }
function timeMove(){ if(!metering()) return; const now=performance.now(); if(tempo){ tempo.last=now; return; } tempo={t0:now,last:now,l:now,n:0,worst:0}; const tick=()=>{ const t=performance.now(), p=tempo; if(p.n) p.worst=Math.max(p.worst,t-p.l); if(!p.n) p.t0=t; p.l=t; if(t-p.last>120){ tempo=null; if(p.n>20) meterText('Last move: '+Math.round((p.n)/((t-p.t0)/1000))+' screens a second, slowest '+Math.round(p.worst)+' ms.'); return; } p.n++; requestAnimationFrame(tick); }; requestAnimationFrame(tick); }
if(meter){ $('stage').append(meter); meterText(); setInterval(()=>{ if(!tempo) meterText(); },2000); }
/* Outlines that share a corner move as one, so a shore, its ward and its police
   district stay together. Hold Alt to move just the one. */
const OUTLINES=['land','district','hood','zone'];
function mates(it,q){ const kin=o=>KINDS[o.k].group===KINDS[it.k].group||OUTLINES.includes(o.k)&&OUTLINES.includes(it.k); return [...M.items.values()].filter(o=>o.id!==it.id&&KINDS[o.k].shape!=='point'&&kin(o)).map(o=>[o,o.p.findIndex(v=>dist(v,q)<.15)]).filter(o=>o[1]>=0); }
function vertexHint(){ toast('Corner picked. Press Delete to remove just this corner.'); }
function removeVertex(){ const it=one(), v=corner; if(!it||!v||v.id!==it.id) return false; corner=null; const min=KINDS[it.k].shape==='area'?3:2; if(it.p.length<=min) return false; const cut=(o,i)=>[o.id,patched(o,{p:o.p.filter((_,j)=>j!==i)})], n=it.p.length, next=[it.p[(v.i+1)%n],it.p[(v.i+n-1)%n]];
  const same=KINDS[it.k].shape==='area'?mates(it,it.p[v.i]).filter(([o,i])=>{ const l=o.p.length, a=o.p[(i+1)%l], b=o.p[(i+l-1)%l]; return l>3&&KINDS[o.k].shape==='area'&&(dist(a,next[0])<.15&&dist(b,next[1])<.15||dist(a,next[1])<.15&&dist(b,next[0])<.15); }):[];
  const key='corner'+Date.now(), list=[cut(it,v.i),...same.map(([o,i])=>cut(o,i))]; if(WAITS.includes(it.k)){ reshape(list.map(([id,o])=>[M.items.get(id),o.p])); panel(); return true; } commit(list,key); if(same.length){ const ids=list.map(q=>q[0]).filter(id=>isDist(M.items.get(id).k)&&streetsOf(id).length); if(ids.length||joined()) refit(ids,key); } panel(); return true; }
addEventListener('keydown',e=>{ const typing=/INPUT|TEXTAREA|SELECT/.test(e.target.tagName)&&!['range','checkbox','radio','color'].includes(e.target.type), k=e.key.toLowerCase(), cmd=e.ctrlKey||e.metaKey;
  if(!$('sheet').hidden){ if(k==='escape'&&!demo) sheet(null); return; } if(cmd&&k==='k'&&!swap&&everything()){ e.preventDefault(); findPlace(); return; } if(typing){ if(k==='escape'||k==='enter'&&e.target.tagName==='INPUT') e.target.blur(); return; }
  if(swap&&!(cmd&&k==='z')){ const b=e.target.tagName==='BUTTON'||e.target.tagName==='INPUT'; if(k==='escape') endSwap('cancel'); else if(k==='enter'&&!b) endSwap('keep'); if(!k.startsWith('arrow')&&!['+','=','-'].includes(k)) return; }
  if(cmd&&k==='z'){ e.preventDefault(); e.shiftKey?redo():undo(); return; } if(cmd&&k==='y'){ e.preventDefault(); redo(); return; } if(cmd&&!e.shiftKey&&!e.altKey&&['c','x','v','d'].includes(k)){ if(k==='c'&&String(getSelection())) return; e.preventDefault(); if(e.repeat) return; if(k==='v') paste(); else if(k==='d') duplicate(); else if(copy()&&k==='x') removeSel(); return; } if(cmd||e.altKey) return; const btn=e.target.tagName==='BUTTON';
  if(e.key==='\\'){ e.preventDefault(); findPlace(); return; }
  if(k===' '&&!btn){ space=true; e.preventDefault(); canvas.style.cursor='grab'; } else if(k==='enter'&&!btn) mode==='scale'?endScale(true):shape?catchUp():finish(); else if(k==='escape'){ if(draft) cancelDraft(); else if(mode==='scale') endScale(false); else if(mode==='measure'&&ruler.length){ ruler=[]; rulerRun(); hint(); } else if(toolMode()) setTool('select'); else if(mode){mode=null;placeId=null;placeBack=null;hint();redraw();} else if(tool!=='select') setTool('select'); else if(sel.size||ghost) select([]); else if(book) book.id?(book.id=null,panel(),redraw()):closeBook(); }
  else if(k==='delete'||k==='backspace'){ e.preventDefault(); if(mode==='measure'){ ruler=ruler.slice(0,-1); rulerRun(); hint(); } else if(draft) backPoint(); else if(ghost) clearSpot(ghost); else removeVertex()||removeSel(); } else if(k==='g') $('player').click(); else if(k==='m') $('board').click(); else if(k==='c') $('book').click(); else if(k==='+'||k==='=') zoomAt(W/2,H/2,1.4); else if(k==='-') zoomAt(W/2,H/2,1/1.4);
  else if(k.startsWith('arrow')&&!btn&&e.target.type!=='range'){ const d=80/cam.s; if(k==='arrowleft')cam.x-=d; if(k==='arrowright')cam.x+=d; if(k==='arrowup')cam.y-=d; if(k==='arrowdown')cam.y+=d; moved(); }
  else { const t=TOOLS.find(q=>q[4]&&q[4].toLowerCase()===k); if(t) setTool(t[0]); } });
/* on the site, the window that searches every tab; in a copy of the map on its own, the box in the panel */
const everything=()=>{ try{ return window.parent!==window&&window.parent.searchAll||null; }catch(e){ return null; } };
function findPlace(){ const all=everything(); if(all){ all(); return; } if(demo) return; if(book) closeBook(); if(board) openBoard(false); setTool('select'); select([]); filterBar(); goField('places','f-find',true); }
addEventListener('keyup',e=>{ if(e.key===' '){ space=false; canvas.style.cursor=tool==='select'?'default':'crosshair'; } });

/* ---------- side panel ---------- */
const fText=(it,key,label,area)=>{ const links=h('div',{class:'mentions'}), show=t=>links.replaceChildren(...mentioned(t)); if(['r','pn','notes'].includes(key)) show(it[key]);
  return h('label',{},h('span',{},label),h(area?'textarea':'input',{id:'f-'+key,value:it[key]||'',rows:area||1,oninput(e){ edit(it.id,{[key]:e.target.value||undefined},key); },onchange(e){ if(['r','pn','notes'].includes(key)) show(e.target.value); }}),links); };
const fRange=(it,key,label,min,max,st,def,fmt,after)=>{ const out=h('b',{style:'font-weight:500'},fmt(it[key]??def)); return h('label',{},h('span',{},label,out),h('input',{type:'range',id:'f-'+key,min,max,step:st,value:it[key]??def,oninput(e){ out.textContent=fmt(+e.target.value); edit(it.id,{[key]:+e.target.value},key); after&&after(key); }})); };
const fPick=(id,label,opts,val,on)=>h('label',{},label?h('span',{},label):null,(()=>{ const s=h('select',{id:'f-'+id,onchange:e=>on(e.target.value)},opts.map(([v,t])=>Array.isArray(t)?h('optgroup',{label:v},t.map(([a,b])=>h('option',{value:a},b))):h('option',{value:v},t))); s.value=val; return s; })());
/* a name for screen readers, where the heading above already says it */
const named_=(n,l)=>{ l.firstChild.setAttribute('aria-label',n); return l; };
const fTick=(id,label,val,on)=>h('label',{class:'tick'},h('input',{type:'checkbox',id:'f-'+id,checked:!!val,onchange:e=>on(e.target.checked)}),label);
const fColor=(it,list,label='Color',key='c')=>{ const sw=h('div',{class:'sw'}); const draw=()=>{ const c=(M.items.get(it.id)||it)[key]||it[key]; sw.replaceChildren(...list.map(q=>h('button',{'aria-label':'Color '+q,style:'background:'+q,'aria-pressed':q===c,onclick(){ edit(it.id,{[key]:q},key); draw(); }})),h('input',{type:'color',id:'f-'+key,'aria-label':'Any color',value:/^#[0-9a-f]{6}$/i.test(c||'')?c:'#888888',oninput(e){ edit(it.id,{[key]:e.target.value},key); }})); }; draw(); return h('label',{onclick:e=>e.target.tagName!=='INPUT'&&e.preventDefault()},h('span',{},label),sw); };
const length=m=>M.units==='km'?(m<1000?Math.round(m)+' m':(m/1000).toFixed(1)+' km'):(m<500?Math.round(m/.3048)+' feet':(m/1609.34).toFixed(1)+' miles');
const extent=a=>M.units==='km'?(a/1e6).toFixed(2)+' km²':a<60000?Math.round(a/4046.9*10)/10+' acres':(a/2.59e6).toFixed(2)+' sq miles';
const FONTN=[['deco','Art deco'],['street','Plain'],['type','Typewriter'],['serif','Old print']];

/* A part of the panel that folds away. Whether it is open is remembered in this browser; shut, it says in a few words what is inside. */
const folds={...(local.get('folds')||{})}, foldSet=(id,on)=>{ folds[id]=on; local.set('folds',folds); };
const sec=(id,title,sum,body,open)=>{ const on=folds[id]??!!open; return h('section',{class:'sec','data-sec':id},h('h2',{},h('button',{class:'folder','aria-expanded':on,onclick(){ foldSet(id,!on); panel(); const b=document.querySelector(`[data-sec="${id}"] .folder`); if(b) b.focus({preventScroll:true}); }},h('i',{class:'arrow'}),h('span',{},title),!on&&sum&&h('small',{},sum))),on&&h('div',{class:'within'},body())); };
/* open a part, then put the cursor in one of its fields */
function goField(sec_,id,all){ if($('panel').classList.contains('shut')) $('panelbtn').click(); if(sec_) foldSet(sec_,true); panel(); const f=$(id); if(f){ f.focus(); f.scrollIntoView({block:'nearest'}); if(all&&f.select) f.select(); } }
/* the top of an item's panel stays in sight: what it is, and its name */
const sizeOf=it=>KINDS[it.k].shape==='line'?length(pathLen(path(it))):KINDS[it.k].shape==='area'&&it.k!=='building'?extent(Math.abs(area(path(it)))):'';
/* on the shared site, the way to what the campaign manager holds about something */
const loreBtn=it=>{ let f=null; try{ f=window.parent!==window&&window.parent.openLore; }catch(e){} return f&&!player&&it.n&&h('button',{class:'mini',title:'Open it in the campaign manager',onclick:()=>f(it.id)},'Lore'); };
const headOf=it=>{ const kind=kindName(it.k,it), id=it.id; return h('div',{class:'head'},h('div',{class:'headrow'},h('span',{},kind,sizeOf(it)&&h('small',{},', '+sizeOf(it).replace(' miles',' mi'))),sheetKind(it.k)&&h('button',{class:'mini',id:'fullsheet',onclick:()=>openSheet(id)},'Full Sheet'),loreBtn(it),!it.un&&h('button',{class:'mini',onclick:()=>goTo(M.items.get(id))},'Zoom To'),h('button',{class:'mini','aria-label':'Close',title:'Back to the city (Esc)',onclick:()=>select([])},'✕')),
  (e=>LISTED.includes(it.k)&&!it.un?withStar(e,'item',id,it.n||kind):e)(h('textarea',{id:'f-n',class:'title',rows:1,'aria-label':'Name',autocomplete:'off',placeholder:it.k==='label'?'Text':'Name this '+(it.k==='land'?'island':kind.toLowerCase()),value:it.n||'',onkeydown(e){ if(e.key==='Enter'&&(it.k!=='label'||!e.shiftKey)&&!e.isComposing){ e.preventDefault(); e.target.blur(); } },oninput(e){ const f=e.target; if(it.k!=='label'&&f.value.includes('\n')) f.value=f.value.replace(/\s*\n\s*/g,' '); tall(f); edit(id,{n:f.value||undefined},'n'); }}))); };
const tall=f=>{ f.style.height='auto'; f.style.height=f.scrollHeight+2+'px'; }; // a long name gets a second line

function panel(){ fillPanel(); tips($('panel')); const f=document.querySelector('#panel .title'); if(f) tall(f); }
function fillPanel(){ const P=$('panel'), it=one(); const top=P.scrollTop, page=(it?it.id:book?'b'+book.tab+book.id:sel.size+'')+!!ghost, same=P.dataset.for===page; P.dataset.for=page;
  if(swap) P.replaceChildren(...swapPanel()); else if(mode==='name') P.replaceChildren(...namePanel()); else if(mode==='measure') P.replaceChildren(...measurePanel()); else if(it&&it.k==='event') P.replaceChildren(...eventPanel(it)); else if(player&&it) P.replaceChildren(...playerPanel(it)); else if(book&&!it&&!sel.size&&!ghost&&!listing) P.replaceChildren(...bookPanel()); else if(board&&!it&&!sel.size&&!ghost) P.replaceChildren(...boardPanel()); else if(listing) P.replaceChildren(...tagPanel()); else if(ghost&&!player&&!helper) P.replaceChildren(h('h1',{},ghost.as?FORMS[ghost.as.bf].label:'Ordinary Building'),h('p',{},ghost.as?'Part of what fills this block. Change its shape, or turn it into a place to name it and add notes.':`Part of the street, about ${Math.max(1,Math.round(ghost.h/3.6))} floors. Change its shape, or turn it into a place to name it and add notes.`),h('div',{class:'row'},h('button',{class:'main',onclick(){ const q=keepBuilding(ghost,'pin'+Date.now()); if(q){ select([q.id]); goField('','f-n'); } }},'Make This a Place'),h('button',{class:'line',id:'ghostshape',onclick:()=>ghost&&changeGhost(ghost)},'Change Shape'),areaToClear(ghost.c)&&h('button',{class:'line',id:'clearspot',onclick:()=>ghost&&clearSpot(ghost)},'Clear This Spot')));
  else if(it) P.replaceChildren(...ordinary(it)?ordinaryPanel(it):itemPanel(it)); else if(sel.size) P.replaceChildren(...(helper?[h('h1',{},sel.size+' Things'),h('p',{},'Click one to read or edit it.')]:manyPanel())); else if(tool==='building') P.replaceChildren(...buildPanel()); else if(tool==='pier') P.replaceChildren(...pierPanel()); else if(tool==='pin') P.replaceChildren(...pinPanel()); else P.replaceChildren(...cityPanel()); P.scrollTop=same?top:0; }

/* ---------- several things at once ---------- */
/* everything wholly inside a box, on the layers that are switched on */
function boxed(b,more){ const on={road:show.roads,transit:show.transit,turf:show.turf,district:show.districts||!!M.filter,zone:!!M.filter,building:show.buildings,terrain:true,label:show.labels,pin:show.pins,event:show.events};
  const ids=[...M.items.values()].filter(i=>{ const q=box(i); return !i.un&&on[KINDS[i.k].group]&&!secret(i)&&(i.k!=='zone'||i.fl===M.filter.id&&!(player&&M.filter.gm))&&q[0]>=b[0]&&q[1]>=b[1]&&q[2]<=b[2]&&q[3]<=b[3]; }).map(i=>i.id);
  select(more?[...new Set([...sel,...ids])]:ids); if(!ids.length) toast('Nothing fits wholly inside that box.'); }
const owners=i=>typeof i.by!=='string'?[]:i.by[0]==='~'?i.by.split('|').slice(1).filter(q=>q.length>2):[i.by];
/* what a group move carries. Joins between areas are left to be made again when an area moves. */
function groupItems(){ const L=[...sel].map(i=>M.items.get(i)).filter(Boolean), areas=L.some(i=>isDist(i.k)); return L.filter(i=>!(areas&&isMade(i)&&!i.rp)); }
/* a suggested street stays a suggestion if its area comes along, and is yours if not */
function shifted(o,dx,dy,ids){ const x={p:o.p.map(q=>[r1(q[0]+dx),r1(q[1]+dy)]),...(o.lx!=null?{lx:r1(o.lx+dx),ly:r1(o.ly+dy)}:{}),...(o.cl?{cl:o.cl.map(c=>c.map(q=>[r1(q[0]+dx),r1(q[1]+dy)]))}:{}),...(o.gl&&[...ids].some(i=>isDist((M.items.get(i)||{}).k))?{gl:{...o.gl,p:o.gl.p.map(q=>[r1(q[0]+dx),r1(q[1]+dy)])}}:{})}, w=owners(o); return w.length&&w.every(i=>ids.has(i))?{...o,...x}:patched(o,x); }

/* Copies live here while the page is open, so they can go into another city. */
function copy(quiet){ let L=[...sel].map(i=>M.items.get(i)).filter(Boolean); if(!L.length){ if(!quiet) toast('Select something to copy first.'); return null; } const ids=new Set(L.map(i=>i.id)); L=L.filter(i=>!(i.by&&i.by.startsWith('~r|')&&ids.has(i.by.slice(3)))); clip={L,b:bounds(L)}; if(!quiet) toast(`Copied ${sel.size===1?(L[0].n||KINDS[L[0].k].label.toLowerCase()):sel.size+' things'}. Ctrl+V puts it where the pointer is.`); return clip; }
function paste(at){ if(locked()) return; if(!clip){ toast('Nothing copied yet.'); return; } const b=clip.b, c=[(b[0]+b[2])/2,(b[1]+b[3])/2]; at=at||mouse||[cam.x,cam.y]; const dx=at[0]-c[0], dy=at[1]-c[1];
  const L=clip.L.filter(i=>(i.k!=='zone'||M.filters.some(f=>f.id===i.fl))&&(i.k!=='event'||M.items.has(i.ses))); if(!L.length){ toast('That belongs to a filter or a session this city doesn’t have.'); return; }
  const ids=store.newIds(L), to=new Map(L.map((i,n)=>[i.id,ids[n]])), all=new Set(to.keys()), top=Math.max(0,...[...M.items.values()].map(q=>q.o||0)), low=Math.min(...L.map(q=>q.o??1e9));
  const made=L.map((o,n)=>{ const i={...shifted(o,dx,dy,all),id:ids[n]}; if(i.by) i.by=i.by[0]==='~'?i.by.split('|').map(q=>to.get(q)||q).join('|'):to.get(i.by);
    if(i.bj){ i.bj=Object.fromEntries(Object.entries(i.bj).map(([k,v])=>[k[0]==='~'?k:to.get(k),v]).filter(q=>q[0]&&q[0]!=='undefined')); } if(i.tg) i.tg=Object.fromEntries(Object.entries(i.tg).filter(([k])=>M.filters.some(f=>f.id===k))); if(i.o!=null) i.o=top+1+i.o-low; delete i.gl; if(ordinary(i)) i.fx=1; else delete i.kp; return i; });
  const key='paste'+Date.now(); if(!commit(made.map(i=>[i.id,i]),key)) return; if(made.some(i=>i.k==='building'||i.k==='pin')) setDown(); for(const i of made) if(i.k==='highway'&&i.ex) layExits(i.id,key); if(made.some(isCrossing)) tidy(key); setTool('select'); select(ids.filter(i=>M.items.has(i))); }
function duplicate(){ if(locked()) return; const was=clip; if(copy(true)){ const b=clip.b, d=36/cam.s; paste([(b[0]+b[2])/2+d,(b[1]+b[3])/2+d]); } clip=was; }

const kindName=(k,i)=>i&&i.sb&&k==='district'?'Suburb':i&&isLot(i)?'Parking Lot':isDist(k)?word(k):i&&ordinary(i)?'Ordinary Building':KINDS[k].label;
function manyPanel(){ const its=[...sel].map(i=>M.items.get(i)).filter(Boolean), all=f=>its.every(f), roads=all(i=>isRoad(i.k)), now=()=>its.map(i=>M.items.get(i.id)).filter(Boolean), each=(f,x)=>{ commit(now().filter(f).map(i=>[i.id,patched(i,x(i))])); panel(); };
  const same=(L,f)=>L.length&&L.every(i=>f(i)===f(L[0]))?f(L[0]):'~', mixed=[['~','Mixed']], opts=(v,o)=>v==='~'?[...mixed,...o]:o;
  const kinds=new Map(); for(const i of its) kinds.set(i.k,(kinds.get(i.k)||0)+1);
  const out=[h('h1',{},its.length+' Selected')];
  if(kinds.size>1) out.push(h('p',{},'Untick a kind to leave it out.'),...[...kinds].sort((a,b)=>b[1]-a[1]).map(([k,n])=>fTick('has-'+k,`${kindName(k)} (${n})`,true,()=>select(its.filter(i=>i.k!==k).map(i=>i.id)))));
  if(player) return out;
  out.push(h('div',{class:'row'},h('button',{class:'main',onclick(){ mode='move'; hint(); }},'Move'),h('button',{class:'line',title:'Ctrl+D',onclick:()=>duplicate()},'Duplicate'),h('button',{class:'line',title:'Ctrl+C, then Ctrl+V where you want it',onclick:()=>copy()},'Copy')),h('p',{},'You can also drag any one of them.'));
  if(roads){ const v=same(its,i=>i.k); out.push(fPick('kind','Road Type',opts(v,['highway','avenue','street','alley'].map(k=>[k,KINDS[k].label])),v,v=>v!=='~'&&each(()=>true,()=>({k:v,w:undefined})))); }
  const holds=all(i=>i.k==='pin'||canHold(i)); if(holds){ const plain=all(i=>i.k==='pin'), v=same(its,i=>i.k==='pin'?i.pt:i.pk||''); out.push(fPick('pt','Pin',opts(v,[...(plain?[]:[['','Automatic']]),...pinTypes(plain),...(plain?[]:[['none','No pin']])]),v,v=>v!=='~'&&each(i=>i.k!=='pin'||PINS[v],i=>i.k==='pin'?{pt:v}:{pk:v||undefined})));
    const c=same(its,i=>(pinOf(i)||{}).c); out.push(h('div',{},h('span',{class:'cap'},'Pin Color'),h('div',{class:'sw'},BRIGHT.map(q=>h('button',{'aria-label':'Color '+q,style:'background:'+q,'aria-pressed':q===c,onclick:()=>each(()=>true,i=>i.k==='pin'?{c:q}:{pc:q})}))))); }
  if(!holds&&all(i=>['pin','turf','metro'].includes(i.k))||all(i=>i.k==='district')){ const l=all(i=>i.k==='district')?COLORS:BRIGHT, v=same(its,i=>i.c); out.push(h('div',{},h('span',{class:'cap'},'Color'),h('div',{class:'sw'},l.map(c=>h('button',{'aria-label':'Color '+c,style:'background:'+c,'aria-pressed':c===v,onclick:()=>each(()=>true,()=>({c}))}))))); }
  const can=i=>['district','hood','building','pin','station','turf','land','park'].includes(i.k), T=its.filter(can); 
  if(T.length&&M.filters.length){ out.push(h('h2',{},'Filters'),T.length<its.length&&h('p',{},`Sets the ${T.length} that can have one.`)); for(const f of M.filters){ const o=[['','Nothing set'],...f.opts.map(q=>[q.id,q.n])], get=q=>i=>((i.tg||{})[f.id]||{})[q]||'', set=(q,v)=>v!=='~'&&each(can,i=>{ const n={...((i.tg||{})[f.id]||{}),[q]:v}; for(const k in n) if(!n[k]) delete n[k]; const tg={...(i.tg||{}),[f.id]:n}; if(!Object.keys(n).length) delete tg[f.id]; return {tg:Object.keys(tg).length?tg:undefined}; }), v=same(T,get('v')), g=same(T,get('g'));
    out.push(h('div',{class:'tag'},h('b',{},f.n),h('div',{class:'pair'},fPick('v-'+f.id,'Public',opts(v,o),v,x=>set('v',x)),fPick('g-'+f.id,'Truth',opts(g,[['','Same'],...o.slice(1)]),g,x=>set('g',x))))); } }
  const Z=all(i=>i.k==='zone')&&M.filters.find(f=>all(i=>i.fl===f.id)); if(Z){ const v=same(its,i=>i.v||''); out.push(fPick('zv',Z.n,opts(v,[['','Nothing set'],...Z.opts.map(q=>[q.id,q.n])]),v,x=>x!=='~'&&each(()=>true,()=>({v:x||undefined})))); }
  out.push(h('h2',{},'Players'),fTick('gm','Hide All from Players',all(i=>i.gm),v=>each(()=>true,()=>({gm:v?1:undefined}))),h('div',{class:'row'},h('button',{class:'line',onclick:()=>select([])},'Clear Selection'),h('button',{class:'line danger',onclick:removeSel},'Delete All')));
  return out.filter(Boolean); }

/* ---------- naming roads ---------- */
/* naming: {ids: the pieces of one road, at: where the box sits, d: its ward, tries} */
const wardAt=p=>[...M.items.values()].filter(i=>i.k==='district'&&inItem(p[0],p[1],i)).sort((a,b)=>(b.o||0)-(a.o||0))[0]||null;
const midOf=it=>{ const p=path(it), L=pathLen(p)/2; let l=0; for(let i=1;i<p.length;i++){ const d=dist(p[i-1],p[i]); if(l+d>=L&&d) return [lerp(p[i-1][0],p[i][0],(L-l)/d),lerp(p[i-1][1],p[i][1],(L-l)/d)]; l+=d; } return p[0]; };
let wholeRoad=true, looseStyle={ns:'people'};
const styleOf=d=>NAME_STYLES[(d||looseStyle).ns]?(d||looseStyle).ns:'people';
/* A name makes a suggested street yours, so it survives new streets. The joins
   along a border stay suggestions; refit hands them their names back. */
const named=(ids,n)=>ids.map(i=>M.items.get(i)).filter(i=>i&&(i.n||'')!==n).map(i=>[i.id,isMade(i)?(o=>{ if(!n) delete o.n; return o; })({...i,n}):patched(i,{n:n||undefined})]);
function nameAt(px,py){ const x=wx(px),y=wy(py), r=14/cam.s; let b=null,bd=1e9; for(const it of M.items.values()){ if(!isRoad(it.k)||it.rp||it.k==='street'&&cam.s<.12||it.k==='alley'&&cam.s<.25||!boxHit(box(it),[x,y,x,y],r+30)) continue; const n=nearest(x,y,path(it)), d=Math.max(0,n.d-(it.w||KINDS[it.k].w)/2); if(d<r&&d-KINDS[it.k].rank*2/cam.s<bd){ bd=d-KINDS[it.k].rank*2/cam.s; b={it,at:[n.x,n.y]}; } }
  if(!b){ closeName(); return; } openName(b.it.id,b.at); }
function openName(id,at){ closeName(); numOpen=false; const it=M.items.get(id), ids=wholeRoad?new Runs(M.items).of(id):[id]; naming={id,ids,at,d:wardAt(at),tries:0}; sel=new Set(ids); nameBox(); panel(); redraw(); }
function closeName(){ if(!naming) return; saveName(); naming=null; sel.clear(); nameBox(); panel(); redraw(); }
function saveName(){ const f=$('road-name'); if(!naming||!f) return; const v=f.value.trim(), l=named(naming.ids,v); if(l.length) commit(l,'name'+naming.id); }
/* the little box beside the road */
function nameBox(){ const E=$('namer'); if(!naming){ E.hidden=true; E.replaceChildren(); return; } const it=M.items.get(naming.id); E.hidden=false;
  const f=h('input',{id:'road-name','aria-label':'Road name',placeholder:'Name this '+KINDS[it.k].label.toLowerCase(),value:it.n||'',autocomplete:'off',maxLength:80,onblur:saveName,onkeydown(e){ if(e.key==='Enter'){ e.preventDefault(); e.stopPropagation(); e.shiftKey?nextRoad():closeName(); } else if(e.key==='Escape'){ e.stopPropagation(); f.value=(M.items.get(naming.id)||{}).n||''; closeName(); } }});
  E.replaceChildren(f,h('div',{class:'row'},h('button',{class:'line',title:'Another idea in this ward’s style',onclick(){ const n=idea(); if(!n){ toast('This style has no unused names left. Pick another in the panel.'); return; } f.value=n; f.focus(); f.select(); }},'Suggest'),h('button',{class:'main',title:'Shift+Enter',onclick:nextRoad},'Save, Next Road')));
  nameBoxAt(); f.focus({preventScroll:true}); f.select(); }
function nameBoxAt(){ const E=$('namer'); if(!naming||E.hidden) return; const w=E.offsetWidth, t=E.offsetHeight, x=clamp(sx(naming.at[0])-w/2,8,Math.max(8,W-w-8)); let y=sy(naming.at[1])+22; if(y+t>H-60) y=sy(naming.at[1])-t-22; E.style.left=x+'px'; E.style.top=clamp(y,8,Math.max(8,H-t-60))+'px'; }
function idea(){ const it=M.items.get(naming.id), d=naming.d&&M.items.get(naming.d.id), N=new Namer(M.items,styleOf(d),d?d.id:'',(d||looseStyle).nl||''); let n=null; if(M.num&&!it.n&&!naming.num){ naming.num=1; const l=new Numbering(M.items,M.num).one(naming.ids); if(l) return l.find(q=>!N.full.has(q.toLowerCase()))||l[0]; } for(let i=0;i<=naming.tries;i++) n=N.next(it.k,upright(path(it))); if(!n&&naming.tries){ naming.tries=0; return idea(); } naming.tries++; return n; }
/* the closest main road without a name, this ward's first */
function nextRoad(){ const from=naming.at, w=naming.d; closeName(); let b=null,bd=1e12; for(const it of M.items.values()){ if(it.n||it.rp||isCrossing(it)||!['avenue','highway'].includes(it.k)||pathLen(path(it))<80) continue; const m=midOf(it), d=dist(m,from)+(w&&!inItem(m[0],m[1],w)?1e6:0); if(d<bd){ bd=d; b=[it,m]; } }
  if(!b){ toast('Every main road has a name.'); return; } openName(b[0].id,b[1]); flyTo({x:b[1][0],y:b[1][1],s:Math.max(cam.s,.25)}); }
/* unnamed roads of a ward, each as its list of pieces, in order across the ward */
function unnamed(d,main){ const R_=new Runs(M.items), seen=new Set(), out=[]; for(const it of M.items.values()){ if(seen.has(it.id)||!isRoad(it.k)||it.rp||it.n||isCrossing(it)||it.k==='alley'||it.k==='highway') continue; const ids=R_.of(it.id).filter(i=>!seen.has(i)); ids.forEach(i=>seen.add(i)); const L=ids.map(i=>M.items.get(i)); 
    let inside=0,len=0,big=L[0]; for(const q of L){ const l=pathLen(path(q)), m=midOf(q); len+=l; if(inItem(m[0],m[1],d)) inside+=l; if(l>pathLen(path(big))) big=q; } if(inside<len/2||len<120||main&&!L.some(q=>q.k!=='street')) continue; const up=upright(path(big)), m=midOf(big); out.push({ids,k:main?'avenue':big.k,up,at:up?m[0]:m[1]}); }
  return out.sort((a,b)=>a.up-b.up||a.at-b.at); }
function nameWard(id,main){ closeName(); if(locked()) return; const d=M.items.get(id), L=unnamed(d,main), what=main?'main road':'street'; if(!L.length){ toast(`Every ${what} here has a name.`); return; } const N=new Namer(M.items,styleOf(d),d.id,d.nl||''), ops=[]; let n=0; for(const r of L){ const v=N.next(r.k,r.up); if(!v) break; ops.push(...named(r.ids,v)); n++; }
  if(ops.length) commit(ops,'ward'+Date.now()); toast(!n?'This style has no unused names left. Pick another.':`Named ${n} ${what}${n===1?'':'s'}.${n<L.length?` That’s all this style has; ${L.length-n} still need one.`:''} Undo takes them back.`); panel(); }
let nameWardId=null;
/* ---------- street numbers across the city ---------- */
let numOpen=false, numView=null;
const numbering=()=>numOpen&&mode==='name';
const numPlan=()=>{ if(!numView||numView.items!==M.items||numView.o!==M.num||numView.rev!==rev){ const N=new Numbering(M.items,M.num||{}); numView={N,plan:N.plan(),items:M.items,o:M.num,rev}; } return numView; };
/* what each road would be called, in amber, before anything is named */
function drawNumbers(){ const {plan,N}=numPlan(), taken=[]; g.save(); g.lineCap='round'; g.strokeStyle=INK.event; for(const r of plan.list){ if(!r.main&&cam.s<.12) continue; g.globalAlpha=r.main?.75:.4; g.lineWidth=r.main?2:1.2; g.beginPath(); for(const id of r.ids) path(M.items.get(id)).forEach((q,i)=>i?g.lineTo(sx(q[0]),sy(q[1])):g.moveTo(sx(q[0]),sy(q[1]))); g.stroke(); } g.globalAlpha=1;
  const o={...NUM_BASE,...M.num}; for(const ax of ['ew','ns']) if(o[ax]&&o[ax+'From']==='mid'){ const v=N.start[ax].mid; g.setLineDash([10,8]); g.lineWidth=2.5; g.strokeStyle=INK.red; g.beginPath(); if(ax==='ew'){ g.moveTo(0,sy(v)); g.lineTo(W,sy(v)); } else { g.moveTo(sx(v),0); g.lineTo(sx(v),H); } g.stroke(); g.setLineDash([]); }
  g.font="600 14px "+FONTS.street; g.textAlign='center'; g.textBaseline='middle'; g.lineWidth=4; g.strokeStyle=INK.halo; g.fillStyle='#f2d264'; for(const r of [...plan.list].sort((a,b)=>b.main-a.main||a.num%5-b.num%5)){ const x=sx(r.at[0]),y=sy(r.at[1]); if(x<0||y<0||x>W||y>H) continue; const t=cam.s<.25?r.n.replace(/ (Street|Avenue)$/,''):r.n, w=g.measureText(t).width/2+3, b=[x-w,y-9,x+w,y+9]; if(taken.some(q=>boxHit(q,b,2))) continue; taken.push(b); g.strokeText(t,x,y); g.fillText(t,x,y); } g.restore(); }
function numberPanel(){ const o={...NUM_BASE,...M.num}, set=x=>{ M.num={...o,...x}; saveMeta(); panel(); }, ward=(word('district')||'district').toLowerCase(), {plan,N}=numPlan(), D=[...M.items.values()].filter(i=>i.k==='district'&&!i.sb).sort((a,b)=>(a.n||'').localeCompare(b.n||'')), out=[], L=plan.list, changed=L.filter(r=>r.n!==r.was);
  const ends=[...L].sort((a,b)=>a.num-b.num), dirs=(ax,label)=>{ out.push(fTick('n-'+ax,label,o[ax],v=>set({[ax]:v?1:0}))); if(!o[ax]) return; out.push(fPick('n-from-'+ax,'Count from',Object.entries(NUM_START[ax]),o[ax+'From'],v=>set({[ax+'From']:v})));
    if(o[ax+'From']==='mid'){ const S=N.start[ax], b=h('b',{style:'font-weight:500'}), show=v=>b.textContent=Math.round((v-S.lo)/(S.hi-S.lo||1)*100)+'% of the way '+(ax==='ew'?'south':'east'); show(S.mid); out.push(h('label',{},h('span',{},'Dividing Line',b),h('input',{type:'range',id:'f-n-at-'+ax,min:Math.round(S.lo),max:Math.round(S.hi),step:10,value:S.mid,oninput(e){ show(+e.target.value); M.num={...o,...M.num,[ax+'At']:+e.target.value}; redraw(); },onchange:e=>set({[ax+'At']:+e.target.value})}))); } };
  out.push(h('button',{class:'line back',onclick(){ numOpen=false; panel(); redraw(); }},'‹ Name Roads'),h('h1',{},'City-Wide Numbers'),h('p',{},'A road’s number comes from where it lies, so one count runs through every '+ward+'. Amber shows the plan. Nothing is named until you say so.'));
  dirs('ew','East-West Roads: 71st Street'); dirs('ns','North-South Roads: 5th Avenue');
  if(o.ew||o.ns){ const b=h('b',{style:'font-weight:500'},o.per+' to the mile'); out.push(h('label',{},h('span',{},'Numbers',b),h('input',{type:'range',id:'f-n-per',min:4,max:24,step:1,value:o.per,oninput(e){ b.textContent=e.target.value+' to the mile'; },onchange:e=>set({per:+e.target.value})})),h('p',{},'Roads between two numbers become '+(o.ew?'Terrace, Place or Court':'Court, Lane or Way')+': 71st '+(o.ew?'Street, 71st Terrace, 72nd Street.':'Avenue, 71st Court, 72nd Avenue.')));
    out.push(fPick('n-words','First Twenty',[['1','Written out: Ninth Street'],['0','In figures: 9th Street']],o.words?'1':'0',v=>set({words:+v})),fTick('n-main','Main Roads Only',o.main,v=>set({main:v?1:0})),fTick('n-redo','Redo Existing Numbers',o.redo,v=>set({redo:v?1:0})));
    if(D.length>1) out.push(h('h2',{},word('district')+'s Taking Part'),...D.map(d=>fTick('n-w-'+d.id,d.n||'(no name)',!d.nx,v=>{ edit(d.id,{nx:v?undefined:1}); panel(); })));
    out.push(h('h2',{},'Plan'),h('p',{},L.length?`${n_(L.length,'road','roads')}, from ${ends[0].n} to ${ends[ends.length-1].n}. ${plan.extra?plan.extra+' of them fall between two numbers.':''} ${plan.left.length?n_(plan.left.length,'road has','roads have')+' no free number and can be named by hand.':''} Roads you’ve given another name keep it.`:'No roads fit these settings.'));
    const clash=[...new Set(plan.clash.map(q=>q.n))]; if(clash.length) out.push(h('p',{},clash.slice(0,3).join(' and ')+(clash.length>1?' are names':' is the name')+' of a road the count doesn’t cover, so '+(clash.length>1?'those numbers are':'that number is')+' skipped. Rename it to free the number.'));
    const at=[...M.items.values()].filter(i=>i.n&&!i.un&&!isRoad(i.k)&&/\b(\d+(st|nd|rd|th)|first|second|third|fourth|fifth|sixth|seventh|eighth|ninth|tenth|eleventh|twelfth|\w+teenth|twentieth)\s+(street|avenue|terrace|place)\b/i.test(i.n));
    if(at.length) out.push(h('p',{},'These places have a street number in their name. The road beside each one in this plan:'),h('div',{class:'list'},at.map(i=>{ const p=spotOf(i); let b=null,bd=1e9; for(const r of L) for(const id of r.ids){ const q=nearest(p[0],p[1],path(M.items.get(id))); if(q.d<bd){ bd=q.d; b=r; } } return h('button',{class:'line2',onclick(){ flyTo({x:p[0],y:p[1],s:.7}); }},h('span',{},i.n,h('small',{},b&&bd<250?'On or near '+b.n:'No numbered road close by'))); })));
    out.push(h('div',{class:'row'},h('button',{class:'main',disabled:!changed.length,onclick:applyNumbers},changed.length?`Number ${n_(changed.length,'Road','Roads')}`:'All Numbered'),h('button',{class:'line',onclick:clearNumbers},'Remove Numbers'))); }
  return out.filter(Boolean); }
function applyNumbers(){ if(locked()) return; const ops=numPlan().plan.list.flatMap(r=>named(r.ids,r.n)); if(!ops.length) return; if(!M.num){ M.num={...NUM_BASE}; saveMeta(); } if(commit(ops,'number'+Date.now())) toast('Numbered. Undo takes them back.'); panel(); }
function clearNumbers(){ if(locked()) return; const ids=[...M.items.values()].filter(i=>isRoad(i.k)&&isNumbered(i.n)).map(i=>i.id); if(!ids.length){ toast('No road has a number for a name.'); return; } commit(named(ids,''),'number'+Date.now()); toast('Numbers taken off. Undo puts them back.'); panel(); }
/* the address of a place, worked out from the roads around it */
const addressField=it=>{ const f=h('input',{id:'f-ad',value:it.ad||'',maxLength:120,autocomplete:'off',placeholder:'None yet',oninput:e=>edit(it.id,{ad:e.target.value||undefined},'ad')}); return h('label',{},h('span',{},'Address'),h('div',{class:'addrow'},f,h('button',{class:'line',type:'button',onclick(e){ e.preventDefault(); const a=new Numbering(M.items,M.num||{}).address(spotOf(it)); if(!a){ toast('No named street close by. Name the street first.'); return; } f.value=a; edit(it.id,{ad:a},'ad'); }},'Suggest'))); };
function namePanel(){ if(numOpen) return numberPanel(); const D=[...M.items.values()].filter(i=>i.k==='district').sort((a,b)=>(a.n||'').localeCompare(b.n||'')); if(naming&&naming.d) nameWardId=naming.d.id; const here=wardAt([cam.x,cam.y]); let d=M.items.get(nameWardId)||here||D[0]||null; if(d) nameWardId=d.id;
  const st=styleOf(d), put=x=>{ if(d) edit(d.id,x,'style'); else Object.assign(looseStyle,x); if(naming) naming.tries=0; }, W_=(word('district')||'district').toLowerCase();
  return [h('h1',{},'Name Roads'),h('p',{},'Click a road, type its name and press Enter. Shift+Enter goes on to the nearest main road without one.'),h('div',{class:'row'},h('button',{class:'line',onclick(){ if(naming) closeName(); numOpen=true; panel(); redraw(); }},'Number the City’s Streets')),
    fTick('whole','Whole Road',wholeRoad,v=>{ wholeRoad=v; if(naming){ const {id,at}=naming; openName(id,at); } }),
    h('h2',{},'Suggestions'),D.length>0&&fPick('nw',word('district'),D.map(q=>[q.id,q.n||'(no name)']),d.id,v=>{ if(naming) closeName(); nameWardId=v; panel(); }),
    fPick('ns','Style',Object.entries(NAME_STYLES).map(([k,v])=>[k,v.label]),st,v=>{ put({ns:v}); panel(); }),
    st==='own'&&h('label',{},h('span',{},'Your Names, One per Line'),h('textarea',{id:'f-nl',rows:6,maxLength:6000,value:(d||looseStyle).nl||'',oninput:e=>put({nl:e.target.value||undefined})})),
    st==='own'&&h('p',{},'“Street” or “Avenue” is added unless you give one.'),
    d&&h('div',{class:'row'},h('button',{class:'main',onclick:()=>nameWard(d.id,true)},'Name Main Roads'),h('button',{class:'line',onclick:()=>nameWard(d.id,false)},'Name Every Street')),
    h('p',{},'Only roads without a name get one. No name is used twice.')].filter(Boolean); }

/* what a street does where it leads nowhere: a pick for each such end */
function endFields(it){ if(!canEnd(it)||it.un) return null; const look=R.lookup(M), id=it.id, L=[0,1].filter(e=>{ const n=endOf(look,it,e); return n&&n.kind!=='flush'; }); if(!L.length) return null;
  const f=L.map(e=>{ const own=(it.en||[])[e], auto=endOf(look,own?{...it,id:it.id,en:undefined}:it,e); if(own) look.ends.delete(id); return fPick('en'+e,endSide(it,e)+' Street End',[['','Automatic: '+ENDS[auto.kind].toLowerCase()],...Object.entries(ENDS)],own||'',v=>{ const en=[...(M.items.get(id).en||[null,null])]; en[e]=v||null; edit(id,{en:en.some(Boolean)?en:undefined}); panel(); }); }); return f.length>1?h('div',{class:'pair'},f):f[0]; }

/* a building off the street that was given another shape: how it looks, and nothing to write about it */
function ordinaryPanel(it){ const id=it.id, out=[h('h1',{},kindName(it.k,it))]; if(helper) return out;
  return [...out,h('p',{},'Drag it to move it, or use the settings below to change how it looks. Turn it into a place to name it and add notes.'),h('div',{class:'row'},h('button',{class:'main',onclick:()=>makePlace(id)},'Make This a Place'),areaToClear(it.p)&&h('button',{class:'line',id:'clearspot',onclick:()=>clearShaped(id)},'Clear This Spot')),
    ...shapeSection(it),h('div',{class:'row acts'},h('button',{class:'line',onclick(){ mode='move'; hint(); }},'Move'),h('button',{class:'line',onclick:()=>duplicate()},'Duplicate'))]; }

function itemPanel(it){ const K=KINDS[it.k], id=it.id, out=[], cur=()=>M.items.get(id), z=K.z; const add_=(...x)=>out.push(...x.filter(Boolean));
  add_(headOf(it));
  if(helper){ add_(canHold(it)||it.k==='station'||it.k==='pin'&&it.pt!=='town'?addressField(it):null,sec('notes','Notes',it.pn||it.notes?plainOf(it.pn||it.notes).slice(0,60):'None yet',()=>[fText(it,'pn','Players Can See',3),fText(it,'notes','GM Only',3)],true),...tieSections(it)); return out; }
  if(isDist(it.k)) add_(...districtPanel(it));
  if(isRoad(it.k)) add_(fPick('kind','Road Type',['highway','avenue','street','alley'].map(k=>[k,KINDS[k].label]),it.k,v=>{ edit(id,{k:v,w:undefined}); panel(); }));
  if(isRoad(it.k)||it.k==='rail'||it.k==='metro') add_(fPick('st','Level',Object.entries(RUNS),it.st||'',v=>{ const key='st'+Date.now(); edit(id,{st:v||undefined},key); if(isRoad(it.k)){ tidy(id+key); if(it.ex) layExits(id,id+key); } panel(); }));
  if(it.st==='bridge'&&!it.rp&&(isRoad(it.k)||it.k==='rail'||it.k==='metro')) add_(fPick('bt','Bridge Style',Object.entries(BRIDGES).map(([k,b])=>[k,b.label]),it.bt||'',v=>{ edit(id,{bt:v||undefined,bk:undefined}); panel(); }),it.bt&&fColor({...it,bk:it.bk||BRIDGES[it.bt].c},BRIDGE_COLORS,'Bridge Color','bk'));
  if(isRoad(it.k)) add_(endFields(it));
  if(it.k==='highway'&&!isCrossing(it)){ const n=rampsOf(id).length; add_(fPick('ex','Exits',Object.entries(EXITS),it.ex||'none',v=>{ const key='ex'+Date.now(); edit(id,{ex:v==='none'?undefined:v},key); layExits(id,id+key); panel(); if(v!=='none'&&!rampsOf(id).length) toast('No main road crosses it with room for an exit.'); }),it.ex&&h('p',{},n?`${n} ramp${n===1?'':'s'}.`:'No room for ramps yet.')); }
  if(isRoad(it.k)&&['highway','avenue'].includes(it.k)&&!it.rp) add_(h('div',{class:'pair'},fPick('sg','Route Sign',Object.entries(SIGNS),it.sg||'',v=>{ edit(id,{sg:v||undefined},'sg'); panel(); }),it.sg!=='none'&&h('label',{},h('span',{},'Route Number'),h('input',{id:'f-rn',maxLength:4,value:it.rn||'',placeholder:(signOf({...it,rn:undefined})||{}).n||'76',oninput(e){ edit(id,{rn:e.target.value.trim()||undefined},'rn'); }}))));
  if(isCrossing(it)&&joined()) add_(h('div',{class:'pair'},[0,1].map(e=>{ const q=path(it), a=e?q[q.length-1]:q[0], b=e?q[0]:q[q.length-1], side=Math.abs(a[1]-b[1])>Math.abs(a[0]-b[0])?(a[1]<b[1]?'North':'South'):(a[0]<b[0]?'West':'East'); return fPick('ln'+e,side+' End',Object.entries(LANDINGS),(it.ln||[])[e]||'road',v=>{ const key='ln'+Date.now(), ln=[...(cur().ln||['road','road'])]; ln[e]=v; edit(id,{ln},key); commit([[id,{...cur()}]],id+key,true); refit([],id+key); }); })));
  if(it.k==='pier') add_(...pierSection(it)); if(it.k==='rail') add_(...railSection(it)); if(it.k==='yard') add_(...yardSection(it)); if(isLine(it)) add_(...lineSection(it)); if(it.k==='station') add_(...stationSection(it),fTick('bs','Local Stop',it.bs,v=>{ edit(id,{bs:v?1:undefined}); panel(); }));
  if(it.k==='ferry') add_(fTick('lane','Shipping Lane',it.lane,v=>edit(id,{lane:v?1:undefined})),fColor(it,['#8fa9ad',...BRIGHT.slice(0,6)]));
  if(it.k==='zone') add_(fColor(it,BRIGHT,'Fallback Color'));
  if(it.k==='park') add_(...isLot(it)?lotSection(it):parkSection(it));
  if(it.k==='hill') add_(fRange(it,'ht','Height',14,150,2,40,v=>M.units==='km'?v+' m':Math.round(v/.3048)+' feet'));
  if(it.k==='pin') add_(fPick('pt','Type',pinTypes(true),it.pt,v=>edit(id,{pt:v})),!player&&!it.un&&it.pt!=='town'&&houseRow(it)); 
  if(['turf','metro','pin'].includes(it.k)) add_(fColor(it,BRIGHT)); if(it.k==='building') add_(sec('shape','Building',(FORMS[it.bf]||{}).label||'Plain Block',()=>shapeSection(it),true));
  if(it.k==='label') add_(fPick('f','Font',FONTN,it.f||'deco',v=>edit(id,{f:v})),fRange(it,'fs','Size',9,80,1,20,v=>v+' px'),fRange(it,'ls','Letter Spacing',0,24,1,0,v=>v+' px'),fRange(it,'rot','Tilt',-90,90,1,0,v=>v+'°'),fTick('grow','Scale with Map',it.grow,v=>edit(id,{grow:v?1:undefined})),fColor(it,['#e6e2d6','#a7aaa3',...BRIGHT.slice(0,6)]));
  if(canHold(it)) add_(sec('pin','Pin and Address',[it.pk==='none'?'No pin':pinOf(it)&&PINS[pinOf(it).pt][0],it.ad].filter(Boolean).join(', '),()=>[...pinSection(it),addressField(it)],true));
  else if(it.k==='pin'&&it.pt!=='town'&&!it.un||it.k==='station') add_(addressField(it));
  add_(sec('notes','Notes',it.pn||it.notes?plainOf(it.pn||it.notes).slice(0,60):'None yet',()=>[fText(it,'pn','Players Can See',3),fText(it,'notes','GM Only',3),canHold(it)&&fTick('gp','Hide What This Is',it.gp,v=>edit(id,{gp:v?1:undefined})),fTick('gm','Hide from Players',it.gm,v=>edit(id,{gm:v?1:undefined}))].filter(Boolean),true));
  add_(...tagSection(it),...tieSections(it)); if(isDist(it.k)) add_(joinSection(it));
  const L=LEVELS.map((n,i)=>[i-1,i===2?word('district'):n]); const show_=[]; if(it.k==='district'||it.k==='hood') show_.push(fColor(it,COLORS));
  if(it.k!=='label') { if(K.shape!=='point') show_.push(h('div',{class:'pair'},fPick('f','Font',FONTN,it.f||(isDist(it.k)?'deco':it.k==='turf'?'type':['water','land','river'].includes(it.k)?'serif':'street'),v=>edit(id,{f:v})),fRange(it,'lsz','Name Size',.5,2.5,.1,1,v=>Math.round(v*100)+'%'))); }
  show_.push(h('div',{class:'pair'},fPick('z0',K.shape==='point'||canHold(it)?'Show from':'Show Name from',L,levelsOf(it)[0],v=>edit(id,{z0:+v})),fPick('z1','To',L,levelsOf(it)[1],v=>edit(id,{z1:+v}))));
  if(K.shape==='line') show_.push(fRange(it,'w','Width',2,it.k==='river'?500:it.k==='pier'?120:70,1,it.k==='pier'?pierOf(it).w:K.w,v=>length(v)));
  if(K.shape!=='point') show_.push(fTick('s','Smooth Curves',it.s,v=>{ edit(id,{s:v?1:0}); }));
  if(isRoad(it.k)&&it.k!=='highway') show_.push(fTick('nb','No Buildings',it.nb,v=>edit(id,{nb:v?1:undefined})));
  if(LISTED.includes(it.k)) show_.push(folderField(it,'place')); if(nodal(it)) show_.push(h('p',{},'Double-click its '+(K.shape==='line'?'line':'edge')+' to add a node. Alt-click anywhere to pull it out to that spot.'));
  const order=v=>{ const os=[...M.items.values()].filter(q=>KINDS[q.k].shape==='area').map(q=>q.o||0); edit(id,{o:v>0?Math.max(...os)+1:Math.min(...os)-1}); };
  if(['water','land','district','hood','zone','turf'].includes(it.k)) show_.push(h('div',{class:'row'},h('button',{class:'line',onclick:()=>order(1)},'Bring to Front'),h('button',{class:'line',onclick:()=>order(-1)},'Send to Back')));
  add_(sec('display','Display','',()=>show_));
  add_(h('div',{class:'row acts'},K.shape!=='point'&&h('button',{class:'line',onclick(){ mode='move'; hint(); }},'Move'),K.shape==='area'&&h('button',{class:'line',title:'Make it bigger or smaller, keeping its shape',onclick:startScale},'Scale'),K.shape==='area'&&h('button',{class:'line',onclick(){ cutId=id; setTool('cut'); }},'Cut in Two'),it.k==='pin'&&h('button',{class:'line',onclick(){ edit(id,{un:1}); select([]); toast('It’s waiting in the city panel under “Not on the Map Yet”.'); }},'Take off Map'),h('button',{class:'line',title:'Ctrl+D. Ctrl+C and Ctrl+V copy it to another spot or another city.',onclick:()=>duplicate()},'Duplicate'),h('button',{class:'line danger',onclick:removeSel},'Delete')));
  return out; }

/* ---------- what lies inside a park ---------- */
const ownsPlace=it=>[...M.items.values()].some(b=>b.k==='building'&&!b.un&&!(FORMS[b.bf]||{}).flat&&inItem(...centroid(path(b)),it));
function parkSection(it){ const id=it.id, own=ownsPlace(it), auto=guessPark(it,own), T=PARK_TYPES[parkType(it,own)], K=T===PARK_TYPES.open;
  return [fPick('gt','Park Type',[['','Automatic: '+PARK_TYPES[auto].label.toLowerCase()],...Object.entries(PARK_TYPES).map(([k,t])=>[k,t.label])],it.gt||'',v=>{ edit(id,{gt:v||undefined,pf:undefined}); panel(); }),
    fRange(it,'tr','Trees',0,100,5,T.tr,v=>v?v+'%':'None'),
    ...(K?[]:[h('div',{class:'pair'},fPick('pd','Ponds',[['','Automatic'],['0','None'],...(T===PARK_TYPES.square?[1]:[1,2,3,4,5]).map(n=>[String(n),String(n)])],it.pd===undefined?'':String(it.pd),v=>{ edit(id,{pd:v===''?undefined:+v}); }),fPick('nl','Lamps',[['','Lit'],['1','None']],it.nl?'1':'',v=>{ edit(id,{nl:v?1:undefined}); })),
    h('div',{class:'row'},h('button',{class:'line',id:'newpaths',onclick(){ edit(id,{seed:((M.items.get(id)||it).seed||0)+1}); }},'Try Another Layout'),PARK_TUNE[parkType(it,own)]&&h('button',{class:'line',id:'tunepark','aria-expanded':tuneOpen,onclick(){ tuneOpen=!tuneOpen; panel(); }},tuneOpen?'Close Fine-Tuning':'Fine-Tune the Park')),...(tuneOpen&&PARK_TUNE[parkType(it,own)]?tunePark(it):[])])]; }
function lotSection(it){ const id=it.id; return [fPick('gs','Lot Style',[['','Automatic: '+LOT_STYLES[lotStyle({...it,gs:undefined})].toLowerCase()],...Object.entries(LOT_STYLES)],it.gs||'',v=>{ edit(id,{gs:v||undefined}); panel(); }),
  fRange(it,'fu','Cars',0,100,5,lotFull(it),v=>v?v+'% full':'Empty'),fRange(it,'tr','Trees',0,100,5,lotTrees(it),v=>v?v+'%':'None'),fPick('nl','Lamps',[['','Lit'],['1','None']],it.nl?'1':'',v=>{ edit(id,{nl:v?1:undefined}); }),
  h('div',{class:'row'},h('button',{class:'line',id:'turnrows',onclick(){ edit(id,{rt:(M.items.get(id)||it).rt?undefined:1}); }},'Turn the Rows'),h('button',{class:'line',id:'newcars',onclick(){ edit(id,{seed:((M.items.get(id)||it).seed||0)+1}); }},'Shuffle the Cars'))]; }
/* how many there are of each thing in a park */
function tunePark(it){ const id=it.id, K=parkPlan(it,R.lookup(M),R.pcache); if(!K||!K.counts) return []; const put=(k,v)=>{ edit(id,{pf:{...(M.items.get(id).pf||{}),[k]:v}},'pf'+k); }, rows=PARK_TUNE[K.type][0].filter(k=>K.most[k]>0).map(k=>{ const n=K.counts[k], say=v=>v?String(v):'None', b=h('b',{style:'font-weight:500'},say(n)); return h('label',{},h('span',{},PARK_PARTS[k][0],b),h('input',{type:'range',id:'f-pf-'+k,min:0,max:K.most[k],step:1,value:n,oninput(e){ b.textContent=say(+e.target.value); put(k,+e.target.value); },onchange:()=>panel()})); });
  return [rows.length?h('p',{},'Each slider stops at what there is room for. The rest of the park stays as it is.'):h('p',{},'There is no room here for more than what it has.'),...rows,it.pf&&h('div',{class:'row'},h('button',{class:'line',id:'untune',onclick(){ edit(id,{pf:undefined}); panel(); }},'Back to Automatic'))].filter(Boolean); }


/* ---------- a place's own pin ---------- */
const pinTypes=town=>Object.entries(PINS).filter(([k])=>town||k!=='town').map(([k,v])=>[k,v[0]]);
function pinSection(it){ const id=it.id, auto=PINS[guessPin(it)][0]; return [fPick('pk','Pin',[['',`Automatic: ${auto.toLowerCase()}`],...pinTypes(false),['none','No pin']],it.pk||'',v=>{ edit(id,{pk:v||undefined,...(v&&v!=='none'?{pl:1}:{})}); panel(); }),it.pk!=='none'&&fColor({...it,pc:it.pc||(isLot(it)?'#5f6e78':it.k==='park'?PIN_GREEN:PIN_RED)},BRIGHT,'Pin Color','pc'),!isPlace(it)&&h('p',{},`Name this ${isLot(it)?"parking lot":it.k} and it gets a pin.`)]; }
/* a plain marker can move into the building or park it stands on, or get one of its own */
function houseRow(it){ const [x,y]=it.p[0], all=[...M.items.values()].filter(i=>canHold(i)&&!i.un&&inItem(x,y,i)&&freeFor(i,it.n)), b=all.find(i=>i.k==='building')||all.find(i=>i.n&&sameName(i.n,it.n)), q=!b&&show.buildings&&R.hits.find(q=>!q.it&&inPoly(x,y,q.c));
  return h('div',{class:'row'},(b||q)&&h('button',{class:'line',onclick(){ const key='house'+Date.now(), t=b||keepBuilding(q,key); if(t&&absorb(it.id,t.id,key)) select([t.id]); }},b&&b.k==='park'?'Use the Park':'Put on This Building'),h('button',{class:'line',onclick(){ const id=it.id, p=it.p[0]; setTool('pin'); pinSpot={p,pin:id}; hint(); panel(); redraw(); }},'Give It a Building')); }

/* ---------- landmark shapes ---------- */
const boxy=it=>it.k==='building'&&!!FORMS[it.bf]&&it.p.length===4;
/* the white knob: it stands off the front and turns the building */
function turnKnob(it){ const f=frameOf(it.p), a=[f.c[0]-f.v[0]*f.d/2,f.c[1]-f.v[1]*f.d/2], s=[sx(a[0]),sy(a[1])]; return [s,[s[0]-f.v[0]*30,s[1]-f.v[1]*30]]; }
function onForm(x,y,it){ const f=frameOf(it.p), up=(it.h||20)*liftOf(it.h||20)*R.rise({show,s:cam.s}); if(!up||Math.abs(x-f.c[0])>f.w+f.d) return false; if(inItem(x,y,it)) return true; const p=to_(it.p,.6); for(let i=1;i<=6;i++) if(inPoly(x,y+up*i/6,p)) return true; return false; }
const roadBy=(c,far)=>{ let b=null,bd=far; for(const i of M.items.values()) if(isRoad(i.k)&&!i.rp&&i.st!=='tunnel'&&boxHit(box(i),[...c,...c],far)){ const n=nearest(c[0],c[1],path(i)); if(n.d<bd){ bd=n.d; b=n; } } return b; };
/* a turn close to square with the nearest street settles there */
function besideRoad(c,deg){ const n=roadBy(c,150); if(!n) return null; const a=n.ang*180/Math.PI; for(let i=0;i<4;i++){ const q=a+90*i, d=((deg-q)%360+540)%360-180; if(Math.abs(d)<5) return q; } return null; }
/* where a new shape stands: ships at a pier, trains on a track, the rest facing a street */
function standing(F,c,S){ return F===FORMS.jet&&atGate(M.items.values(),c,S[0],S[1])||(F&&F.boat?berth(M.items.values(),c,S[0],S[1]):F&&F.rail&&onTrack(M.items.values(),c,S[0],S[1])||faceRoad(boxAt(c,S[0],S[1],0),1)); }
/* put a new building's front on the street beside it; turn: line it up as well */
function faceRoad(p,turn){ const c=frameOf(p).c, n=roadBy(c,turn?220:120); if(!n) return turn?turnTo(p,180):p; if(turn){ let d=Math.atan2(n.x-c[0],-(n.y-c[1]))*180/Math.PI; if(n.d<.5) d=n.ang*180/Math.PI; return turnTo(p,besideRoad(c,d)??d); }
  let b=0,bd=1e9; for(let i=0;i<p.length;i++){ const q=p[(i+1)%p.length], d=Math.hypot((p[i][0]+q[0])/2-n.x,(p[i][1]+q[1])/2-n.y); if(d<bd){ bd=d; b=i; } } return [...p.slice(b),...p.slice(0,b)]; }
/* ---- favorites ---- (js/favorites.js; only the admin has them, and never in Player View)
   kind: 'shape' or 'item'. A list that shows them has the class starlist and a restar(id) that draws it again. */
const favs=site&&site.favorites||null, starring=()=>!!favs&&!player, isFav=(kind,id)=>starring()&&favs.has(kind,id), favFirst=(kind,l,idOf=q=>q)=>[...l.filter(q=>isFav(kind,idOf(q))),...l.filter(q=>!isFav(kind,idOf(q)))];
function starBtn(kind,id,name){ if(!starring()) return null; const b=h('button',{class:'star',onclick(){ starred=id; favs.set(kind,[id],!favs.has(kind,id)); }}); b.look=()=>{ const on=favs.has(kind,id); b.textContent=on?'★':'☆'; b.title=on?'Remove from Favorites':'Add to Favorites'; b.setAttribute('aria-pressed',on); b.setAttribute('aria-label','Favorite: '+name); }; b.dataset.star=kind+':'+id; b.look(); return b; }
const withStar=(e,kind,id,name)=>starring()?h('div',{class:'starrow'},e,starBtn(kind,id,name)):e;
let starred=null; // the one just clicked here, so it keeps the keyboard's place when its list is drawn again
if(favs) favs.listen(()=>{ const f=document.activeElement, held=f&&f.dataset.star, id=starred; starred=null; for(const e of document.querySelectorAll('.starlist')) e.restar(id); for(const b of document.querySelectorAll('.star')) b.look(); if(held&&!f.isConnected){ const b=[...document.querySelectorAll('.star')].find(b=>b.dataset.star===held); if(b) b.focus({preventScroll:true}); } });
/* ---- picking a shape ---- (the groups are in catalog.js) */
/* the ones used lately, kept in this browser */
const FIRST_SHAPES=['block','pub','elemcity','church','step','factory'];
const lateShapes=()=>{ const l=(local.get('shapes')||[]).filter(k=>k===''||FORMS[k]); return [...l,...FIRST_SHAPES.filter(k=>!l.includes(k))].filter(k=>!isFav('shape',k)).slice(0,6); };
const usedShape=k=>local.set('shapes',[k,...(local.get('shapes')||[]).filter(q=>q!==k)].slice(0,12));

const favShapes=()=>starring()?favs.all('shape').filter(k=>k===''||FORMS[k]).sort((a,b)=>shapeName(a).localeCompare(shapeName(b))):[];

/* pictures are drawn once each, when they first come into view */
const _shots=new Map();
function shapeShot(k,cv){ let s=_shots.get(k); if(!s){ s=document.createElement('canvas'); s.width=288; s.height=208; formPicture(k||'plain',s,144,104); _shots.set(k,s); } cv.getContext('2d').drawImage(s,0,0,cv.width,cv.height); }
function shapeTile(k,on,pick,see,small){ const cv=h('canvas',{width:288,height:208,'aria-hidden':'true'}); { if(see){ cv.shape=k; see.observe(cv); } else shapeShot(k,cv); }
  const F=FORMS[k], n=v=>M.units==='km'?Math.round(v):Math.round(v/.3048); return withStar(h('button',{class:'shape','aria-pressed':on===k,onclick:()=>pick(k)},cv,h('span',{},shapeName(k)),!small&&h('small',{},F?`${n(F.size[0])} × ${n(F.size[1])} ${M.units==='km'?'m':'feet'}`:'Any size')),'shape',k,shapeName(k)); }

/* what stands in the side panel: the favorites, the latest shapes, and the way to all the others. o: as for browseShapes */
function shapePicker(on,pick,o={}){ const go=k=>{ usedShape(k); pick(k); }, box_=h('div',{class:'starlist'}), tiles=l=>h('div',{class:'shapes'},l.map(k=>shapeTile(k,on,go,null,1)));
  box_.restar=()=>{ const l=lateShapes(), f=favShapes(); if(on!=null&&!l.includes(on)&&!f.includes(on)) l.splice(0,0,on), l.length=Math.min(l.length,6); box_.replaceChildren(...(f.length?[h('h3',{},'Favorites'),tiles(f)]:[]),h('h3',{},'Recently Used'),tiles(l)); }; box_.restar();
  return [h('button',{class:'line browse',onclick:()=>browseShapes({...o,on,pick})},'Browse All Shapes'),box_]; }

/* the window. o: {title, on: the shape in use, pick(shape, usual), lot: what is being changed; there the size is a choice, usual: the choice to begin with} */
let shapesAt='', navAt=[0,0]; const FAVS='Favorites'; /* navAt: how far the list of groups is scrolled, across (on a phone) and down; kept for the next time the window opens */
function browseShapes(o){ const groups=shapeGroups(), all=[...new Set(groups.flatMap(g=>g.keys))]; let q='', usual=!!o.usual; if(shapesAt&&(shapesAt===FAVS?!favShapes().length:!groups.some(g=>g.name===shapesAt))) shapesAt='';
  const grid=h('div',{class:'shapegrid starlist',id:'shapegrid'}), nav=h('nav',{class:'shapenav','aria-label':'Shape Groups',onscroll(){ if(nav.isConnected) navAt=[nav.scrollLeft,nav.scrollTop]; }}), see=new IntersectionObserver(L=>{ for(const e of L) if(e.isIntersecting){ see.unobserve(e.target); shapeShot(e.target.shape,e.target); } },{root:grid,rootMargin:'300px'});
  const close=()=>{ see.disconnect(); sheet(null); }, pick=k=>{ close(); usedShape(k); o.pick(k,usual); }, tiles=l=>h('div',{class:'shapes'},l.map(k=>shapeTile(k,o.on,pick,see)));
  const link=(name,n)=>h('button',{'aria-pressed':!q&&shapesAt===name,onclick(){ shapesAt=name; q=find.value=''; show(); }},h('span',{},name||'All Shapes'),h('small',{},n));
  const show=()=>{ see.disconnect(); const favorites=favShapes(), at=nav.isConnected?[nav.scrollLeft,nav.scrollTop]:navAt; nav.replaceChildren(link('',all.length),...(favorites.length||shapesAt===FAVS?[link(FAVS,favorites.length)]:[]),...CATALOG.flatMap(([s])=>[h('h3',{},s),...groups.filter(g=>g.section===s).map(g=>link(g.name,g.keys.length))])); [nav.scrollLeft,nav.scrollTop]=at; const seen=new Set();
    if(q){ const l=favFirst('shape',findShapes(q,groups)); grid.replaceChildren(h('h2',{},l.length?`${l.length} ${l.length===1?'Match':'Matches'}`:'No Matches'),l.length?tiles(l):h('p',{},'Try a plainer word, such as “school” or “dock”.')); }
    else if(shapesAt===FAVS) grid.replaceChildren(h('h2',{},FAVS),favorites.length?tiles(favorites):h('p',{},'Click the star on a shape to keep it here.'));
    else if(shapesAt) grid.replaceChildren(h('h2',{},shapesAt),tiles(favFirst('shape',groups.find(g=>g.name===shapesAt).keys))); else grid.replaceChildren(...[{name:FAVS,keys:favorites},...groups].flatMap(g=>{ const l=g.keys.filter(k=>!seen.has(k)); l.forEach(k=>seen.add(k)); return l.length?[h('h2',{},g.name),tiles(l)]:[]; })); grid.scrollTop=0; };
  /* a star moves its shape to the top, so what is in view is held still while the rest shifts */
  grid.restar=id=>{ const top=grid.scrollTop, edge=grid.getBoundingClientRect().top, tileOf=k=>[...grid.querySelectorAll('.star')].find(b=>b.dataset.star===k), keep=top>8&&[...grid.querySelectorAll('.star')].find(b=>b.dataset.star!=='shape:'+id&&b.getBoundingClientRect().top>=edge), y=keep&&keep.getBoundingClientRect().top; show(); const now=keep&&tileOf(keep.dataset.star); grid.scrollTop=top; if(now) grid.scrollTop+=now.getBoundingClientRect().top-y; };
  const find=h('input',{type:'search',id:'f-shape',placeholder:'Search shapes','aria-label':'Search Shapes',autocomplete:'off',oninput(){ q=find.value.trim(); show(); },onkeydown(e){ if(e.key==='Enter'){ const l=q?favFirst('shape',findShapes(q,groups)):[]; if(l.length){ e.preventDefault(); pick(l[0]); } } else if(e.key==='Escape'&&q){ e.stopPropagation(); q=find.value=''; show(); } }});
  const sizes=()=>{ const b=(v,t)=>h('button',{'aria-pressed':usual===v,onclick(){ usual=v; size.replaceChildren(...sizes()); }},t); return [b(true,'Usual Size'),b(false,'Fit This Lot')]; }, size=h('div',{class:'tabs',role:'group','aria-label':'Size'}); if(o.lot) size.append(...sizes());
  show(); sheet(h('div',{class:'box browser',role:'dialog','aria-label':o.title||'Shapes'},h('div',{class:'shapehead'},h('h1',{},o.title||'Shapes'),o.lot&&size,find,h('button',{class:'line',onclick:close},'Close')),nav,grid),'shapes'); [nav.scrollLeft,nav.scrollTop]=navAt; if(matchMedia('(hover:hover)').matches) find.focus(); const now=o.on&&grid.querySelector('.shape[aria-pressed=true]'); if(now) grid.scrollTop=now.getBoundingClientRect().top-grid.getBoundingClientRect().top-grid.clientHeight/2+80; }

/* ---- another shape for a building that stands already ----
   usual: at the size it was drawn for, its front staying on the same line; otherwise fitted to the lot */
function reshaped(p,k,usual){ const F=FORMS[k]; if(!F) return p; if(F.free&&!usual) return p; const q=squared(p); if(!usual) return q; const f=frameOf(q), a=dist(q[0],q[1])||1, m=[(q[0][0]+q[1][0])/2,(q[0][1]+q[1][1])/2], n=[(q[3][0]+q[2][0])/2-m[0],(q[3][1]+q[2][1])/2-m[1]], l=Math.hypot(...n)||1, u=[(q[1][0]-q[0][0])/a,(q[1][1]-q[0][1])/a], [w,d]=F.size;
  const at=(x,y)=>[r1(m[0]+u[0]*x+n[0]/l*y),r1(m[1]+u[1]*x+n[1]/l*y)]; return [at(-w/2,0),at(w/2,0),at(w/2,d),at(-w/2,d)]; }
/* q: one of the ordinary buildings that fill a block. It becomes a building of its own, yet no place: no name, no pin.
   A plain block keeps the looks it had; one from a street remembers its lot (gl), so that the street stays as it is around it. */
function changeGhost(q){ if(locked()) return; const was=q.as&&q.as.bf||''; browseShapes({title:'Change Shape',on:was||null,lot:1,usual:true,pick(k,usual){ const F=FORMS[k], key='shape'+Date.now(), id=store.newId(store.room()), fine=v=>[Math.round(v[0]*100)/100,Math.round(v[1]*100)/100], same=!F&&q.f&&!q.as, p0=q.c.map(same?fine:v=>[r1(v[0]),r1(v[1])]), p=reshaped(p0,k,usual), look=looksOf(q);
    const it={id,k:'building',p,kp:1,h:F?usual?F.size[2]:Math.max(3,Math.round(F.size[2]*clamp(Math.sqrt(dist(p[0],p[1])*dist(p[1],p[2])/F.size[0]/F.size[1]),.5,1.8))):same?Math.round(q.h*100)/100:Math.round(q.h),...(look.rf?{rf:look.rf}:{}),...(look.dk?{dk:1}:{}),...(F?{bf:k}:{}),...(same?{rl:looksAsBuilt(q,M.items.values(),R.lookup(M))}:{}),...(q.lot?{gl:{p:q.as.p.map(v=>[...v]),as:q.as.id}}:!q.as?{gl:{p:q.c.map(fine)}}:{})}; ghost=null; if(commit([[id,it]],key)){ select([id]); toast('Shape changed. It’s still an ordinary building, with no name or pin.'); } else panel(); }}); }
function changeShape(id){ if(locked()) return; const it=M.items.get(id); browseShapes({title:'Change Shape',on:it.bf||'',lot:1,usual:false,pick(k,usual){ const o=M.items.get(id), F=FORMS[k], was=FORMS[o.bf]; edit(id,F?{bf:k,p:usual?reshaped(o.p,k,true):F.free&&o.p.length<9?o.p:squared(o.p),...(was&&o.c===was.c?{c:undefined}:{}),...(usual||o.h===undefined?{h:F.size[2]}:{})}:{bf:undefined,c2:undefined},'shape'); panel(); }}); }

const pierKinds=(val,on)=>fPick('pr','Pier Type',Object.entries(PIERS).map(([k,v])=>[k,v.label]),val,on);
function pierPanel(){ return [h('h1',{},'New Pier'),h('p',{},'Start on the shore and draw out over the water.'),pierKinds(pierKind,v=>{ pierKind=v; panel(); })]; }
/* a pier keeps the width you gave it; one still at its usual width takes the new kind's */
function pierSection(it){ const id=it.id, cur=()=>M.items.get(id); return [pierKinds(it.pr||'',v=>{ const o=cur(); edit(id,{pr:v||undefined,...(!o.w||o.w===pierOf(o).w?{w:undefined}:{})},'pr'); pierKind=v; panel(); }),pierOf(it).far&&h('div',{class:'row'},h('button',{class:'line',title:'Swaps the shore end and the water end',onclick(){ edit(id,{p:[...cur().p].reverse()}); panel(); }},'Turn Around'))].filter(Boolean); }
/* a railway's tracks, and the train standing on it */
function railSection(it){ const id=it.id, out=[fRange(it,'tk','Tracks',1,4,1,1,v=>String(v)),fPick('tv','Train',[['','None'],...Object.entries(TRAINS)],it.tv||'',v=>{ edit(id,{tv:v||undefined},'tv'); panel(); })]; if(it.tv) out.push(fRange(it,'tl','Cars',2,100,1,24,v=>String(v)),fRange(it,'tp','Train Position',0,100,1,50,v=>v+'% along'),h('div',{class:'row'},h('button',{class:'line',onclick(){ const o=M.items.get(id); edit(id,{p:[...o.p].reverse(),tp:100-(o.tp??50)}); panel(); }},'Turn Train Around'))); return out; }
function yardSection(it){ const Q=yardOf(it), id=it.id, turn=((Math.round(it.ya??Q.ang*180/Math.PI)%180)+180)%180, pick=(k,label,o)=>fPick(k,label,Object.entries(o),it[k]||Object.keys(o)[0],v=>{ edit(id,{[k]:v===Object.keys(o)[0]?undefined:v},k); panel(); });
  return [fRange({...it,tn:Math.min(it.tn??Q.fit,Q.fit)},'tn','Tracks',0,Math.max(2,Q.fit),1,Q.fit,v=>v?String(v):'None, just ground'),pick('cg','Cargo',CARGO),it.cg!=='none'&&fRange(it,'tf','Fullness',0,100,5,55,v=>v+'%'),pick('ye','Lines Enter at',YARD_ENDS),fRange({...it,ya:turn},'ya','Track Direction',0,179,1,turn,v=>v+'°'),fColor(it.c?it:{...it,c:'#2b2a27'},['#2b2a27','#2a2622','#3a3b39','#24282a','#3b352c'],'Ground'),h('p',{},`Holds up to ${Q.fit} tracks. A railway you draw snaps to the point where the tracks come together.`)].filter(Boolean); }
function buildPanel(){ return [h('h1',{},'New Building'),h('p',{},'Pick a shape, then click the map. It turns to face the nearest street, a ship ties up at the nearest pier, and a train stands on the nearest track.'),...shapePicker(stamp,k=>{ stamp=k; cancelDraft(); panel(); hint(); },{title:'New Building'})]; }
function shapeSection(it){ const id=it.id, any=isEveryday(it), S=asDrawn(it,()=>M.items.values()), F=FORMS[it.bf], f=frameOf(it.p), cur=()=>M.items.get(id), out=[], set=(key,x)=>edit(id,x,key);
  const slide=(k,label,min,max,v,fmt,f)=>{ const b=h('b',{style:'font-weight:500'},fmt(v)); return h('label',{},h('span',{},label,b),h('input',{type:'range',id:'f-'+k,min,max,step:1,value:Math.round(v),oninput(e){ b.textContent=fmt(+e.target.value); f(+e.target.value); }})); };
  const pic=(F||any)&&h('canvas',{width:168,height:128,'aria-hidden':'true'}); if(pic) formPicture(S.bf,pic,84,64,any&&{id,us:S.us,uv:it.uv,c:it.c,c2:it.c2});
  out.push(h('button',{class:'line shapebtn',id:'changeshape',onclick:()=>changeShape(id)},pic||h('i',{class:'plain'}),h('span',{},h('small',{},'Change Shape'),F?F.label:'Plain Block')));
  if(any) out.push(fPick('us','Use',[['','Automatic: '+USES[asDrawn({...it,us:undefined},()=>M.items.values()).us].toLowerCase()],...Object.entries(USES)],it.us||'',v=>{ edit(id,{us:v||undefined},'us'); panel(); }),h('div',{class:'row'},h('button',{class:'line',id:'shuffle',title:'Another version of the same use',onclick(){ edit(id,{uv:((cur().uv||0)+1)%1000||undefined}); panel(); }},'Shuffle')));
  out.push(fRange(it,'h','Height',4,320,1,20,v=>F&&F.boat?length(v):`${Math.max(1,Math.round(v/3.6))} floors`));
  const DIR=['north','northeast','east','southeast','south','southwest','west','northwest'], say=v=>`${v%360}°, ${DIR[Math.round(v/45)%8]}`;
  out.push(slide('turn',F&&F.boat?'Bow':'Facing',0,359,facing(f),say,v=>set('turn',{p:turnTo(cur().p,v)})));
  if(it.p.length===4){ const size=(k,v)=>{ const q=frameOf(cur().p); set(k,{p:boxAt(q.c,k==='bw'?v:q.w,k==='bd'?v:q.d,q.ang,q.cw)}); }; out.push(h('div',{class:'pair'},slide('bw',F&&F.boat?'Width':'Width',4,Math.max(300,f.w),f.w,length,v=>size('bw',v)),slide('bd',F&&F.boat?'Length':'Depth',4,Math.max(300,f.d),f.d,length,v=>size('bd',v))));
    out.push(h('div',{class:'row'},!(F&&F.boat)&&h('button',{class:'line',title:'Moves the front to the next side; the footprint stays',onclick(){ const p=cur().p; edit(id,{p:[...p.slice(1),p[0]]}); panel(); }},'Next Front'),F&&h('button',{class:'line',onclick(){ const q=frameOf(cur().p); edit(id,{p:boxAt(q.c,F.size[0],F.size[1],q.ang,q.cw),h:F.size[2]}); panel(); }},'Usual Size'))); }
  const W_=['#59443f','#6b3a35','#4d5a60','#6a6044','#8b8674','#a39a80','#5d6b75','#30363a']; if(any){ const L=everydayLook({...S,c:undefined,c2:undefined,dk:undefined}); out.push(fColor(it.c?it:{...it,c:L.wall},[L.wall,...W_.filter(c=>c!==L.wall)],'Walls'),fColor(it.c2?it:{...it,c2:L.trim},[L.trim,...['#b8ae96','#4b6a60','#3f4a4e','#a08a55','#a0483a','#7f929c'].filter(c=>c!==L.trim)],'Trim','c2'),(it.c||it.c2)&&h('div',{class:'row'},h('button',{class:'line',id:'ownlook',onclick(){ edit(id,{c:undefined,c2:undefined}); panel(); }},'Usual Colors')),fTick('dk','Dark Windows',it.dk,v=>edit(id,{dk:v?1:undefined}))); return out.filter(Boolean); }
  out.push(fColor(F&&!it.c?{...it,c:F.c}:it,F?[F.c,...W_.filter(c=>c!==F.c)]:W_,F?(F.boat?'Hull':'Walls'):'Roof Color'));
  if(F) out.push(fColor(it.c2?it:{...it,c2:F.c2},[F.c2,...['#4b6a60','#3f4a4e','#a08a55','#a0483a','#54504a','#7f929c','#8b8674'].filter(c=>c!==F.c2)],F.boat?'Cabin and Trim':'Roof and Trim','c2'),fTick('dk','Dark Windows',it.dk,v=>edit(id,{dk:v?1:undefined})));
  return out; }

const streetsOf=id=>[...M.items.values()].filter(q=>q.by===id);
/* Lay out areas again (ids), fitting them to their neighbours. */
const joined=()=>M.join&&M.join!=='off';
/* zone: boxes around what changed; when not given, the change just made under the same key says where */
function refit(ids,key,zone){ if(shape){ const q=takeShape(); ids=[...new Set([...ids,...q.ids])]; if(zone) zone=[...zone,...q.boxes]; else if(q.boxes.length&&past.length&&past[past.length-1].key===key) zone=[...q.boxes,...changedBy(key)]; hint(); }
  const ops=refitCity(M.items,M.ground,M.join,ids,l=>store.newIds(l),M.shore,zone||changedBy(key));
  /* the short joins along a border are made afresh; give them back their names */
  const gone=ops.filter(q=>!q[1]).map(q=>M.items.get(q[0])).filter(i=>i&&i.n&&isRoad(i.k)&&isMade(i)), mid=i=>i.p[Math.floor(i.p.length/2)];
  if(gone.length) for(const q of ops) if(q[1]&&isRoad(q[1].k)&&isMade(q[1])&&!q[1].n){ let b=null,bd=60; for(const i of gone){ const d=dist(mid(i),mid(q[1])); if(i.by===q[1].by&&d<bd){ bd=d; b=i; } } if(b) q[1]={...q[1],n:b.n}; }
  /* and a join between two pieces of a named road takes that road's name */
  const bare=new Set(ops.filter(q=>q[1]&&isRoad(q[1].k)&&isMade(q[1])&&!q[1].rp&&!q[1].n).map(q=>q[0]));
  if(bare.size&&[...M.items.values()].some(i=>i.n&&isRoad(i.k)&&!isCrossing(i))){ const after=new Map(M.items); for(const [id,v] of ops) v?after.set(id,v):after.delete(id); const R_=new Runs(after); for(const q of ops) if(bare.has(q[0])){ const n=(R_.next.get(q[0])||[]).map(i=>after.get(i).n).find(Boolean); if(n) q[1]={...q[1],n}; } }
  return commit(ops,key,true); }
const changedBy=key=>{ const e=past[past.length-1]; return key&&e&&e.key===key?e.ops.flatMap(o=>[o[1],o[2]]).filter(Boolean).map(box):undefined; };
/* a highway's ramps, made afresh; ramps someone has changed are left alone */
/* lay again the ramps of any highway that these roads touch */
function rampsBy(roads,key){ for(const q of [...M.items.values()]) if(q.k==='highway'&&q.ex&&!q.rp&&roads.some(o=>o.id!==q.id&&boxHit(box(o),box(q),400))) layOne(q.id,key); }
const rampsOf=id=>[...M.items.values()].filter(i=>i.by==='~r|'+id);
function layExits(id,key){ const h0=M.items.get(id); let ok=layOne(id,key); if(h0) for(const o of [...M.items.values()]) if(o.id!==id&&o.k==='highway'&&o.ex&&!o.rp&&boxHit(box(o),box(h0),60)) ok=layOne(o.id,key)||ok; return ok; } // the other highways it meets may gain or lose an interchange too
function layOne(id,key){ const it=M.items.get(id), old=rampsOf(id).map(i=>[i.id,null]), base=new Map(M.items); for(const [k] of old) base.delete(k); const l=it&&it.ex&&!isCrossing(it)?exitsFor(it,base,M.ground):[], ids=store.newIds(l); return commit([...old,...l.map((q,i)=>[ids[i],{...q,id:ids[i]}])],key,true); }
/* after a bridge, a tunnel or a border has changed */
const tidy=(key,ids=[])=>{ if(joined()||ids.length) refit(ids,key); };
/* replace an area's untouched suggestions with a fresh set */
function suggest(d,key){ const id=d.id, ids=[id]; key=key||'fit'+Date.now(); if(d.k==='hood'&&d.pat!=='same'){ const c=middle(d), up=[...M.items.values()].filter(q=>q.k==='district'&&inItem(c[0],c[1],q)&&streetsOf(q.id).length)[0]; if(up) ids.unshift(up.id); } // the area around it makes room
  commit([[id,patched(d,{})]],key); refit(ids,key); if(!streetsOf(id).length) toast(d.pat==='same'?'Pick a street pattern first. Right now it follows the area around it.':d.pat==='none'?'This district is set to have no streets of its own.':'No room for new streets here.'); sel=new Set([id]); redraw(); }
function connectAll(){ if(locked()) return; const on=joined(); if(!on){ M.join='avenue'; saveMeta(); } const ids=[...M.items.values()].filter(i=>isDist(i.k)&&streetsOf(i.id).length).map(i=>i.id); if(!ids.length){ toast('Suggest streets for an area first. They’ll join up from then on.'); panel(); return; }
  refit(ids,'join'+Date.now()); const by=new Set([...M.items.values()].filter(isMade).map(i=>i.by)), n=k=>[...by].filter(b=>b.startsWith(k)).length, b=n('~s')+n('~c'), x=n('~x'); toast(`Joined ${b} border${b===1?'':'s'} and linked ${x} bridge and tunnel end${x===1?'':'s'}. Undo puts it back.`); panel(); }
/* how an area meets each neighbour */
function joinSection(it){ if(!joined()||it.k==='hood'&&(!it.pat||it.pat==='same')) return null; const id=it.id, near=neighbours(it,M.items,M.ground); if(!near.list.length&&!near.water) return null; const cur=k=>(M.items.get(id).bj||{})[k];
  const set=(k,v,o)=>{ const key='bj'+Date.now(), l=[[id,patched(M.items.get(id),{bj:{...(M.items.get(id).bj||{}),[k]:v||undefined}})]]; if(o&&M.items.get(k).bj&&M.items.get(k).bj[id]) l.push([k,patched(M.items.get(k),{bj:{...M.items.get(k).bj,[id]:undefined}})]); commit(l,key); refit(o?[id,k].filter(q=>streetsOf(q).length):[id].filter(q=>streetsOf(q).length),key); if(o&&(v==='wall'||[...M.items.values()].some(q=>q.eg===pairKey(id,k))||v&&!streetsOf(id).length&&!streetsOf(k).length)) smoothEdges(id,key); };
  const n=near.list.length+(near.water?1:0), own=Object.keys(it.bj||{}).length; return sec('borders','Borders',n+(own?`, ${own} set here`:', all as the city'),()=>[...near.list.map(o=>fPick('bj-'+o.id,o.n||word(o.k),[['','Same as the city: '+JOINS[M.join].toLowerCase()],...Object.entries(JOINS)],cur(o.id)||(o.bj&&o.bj[id])||'',v=>set(o.id,v,o))),near.water&&fPick('bj-w','Water',[['','Same as the city: '+SHORES[M.shore||'none'].toLowerCase()],...Object.entries(SHORES)],cur('~w')||'',v=>set('~w',v)),
    EDGE_SORT[it.fab]&&!siteKind(it)&&fRange(it,'ez','Soft Edge',0,200,10,0,v=>v?v+'%':'Off'),near.list.length&&h('div',{class:'row'},h('button',{class:'line',id:'smooth',onclick(){ smoothEdges(id); }},'Smooth the Edges'))].filter(Boolean)); }
/* fit the streets on both sides of an area's borders to each other, drawn by hand or not */
function smoothEdges(id,key){ if(locked()) return; const ops=easeEdges(M.items,M.ground,[id],M.join,l=>store.newIds(l)); if(!ops.length){ if(!key) toast('The streets already meet along these borders.'); return; } if(key){ commit(ops,key,true); return; } commit(ops,'ease'+Date.now()); toast(`Fitted ${ops.length} street${ops.length===1?'':'s'} along the borders. Undo puts them back.`); panel(); }
/* the finer points of a kind of district: which buildings make it up, or which plots fill its blocks */
let tuneOpen=false;
function tuneSection(it){ const id=it.id, cur=()=>M.items.get(id), F=FABRICS[it.fab], Q=siteKind(it)&&SITES[it.si]; if(!F||F.none||Q&&Q.kinds.length<2) return [];
  const out=[h('button',{class:'line',id:'tune','aria-expanded':tuneOpen,onclick(){ tuneOpen=!tuneOpen; panel(); }},tuneOpen?'Close Fine-Tuning':'Fine-Tune the Mix')]; if(!tuneOpen) return out;
  const slide=(k,label,v,max,say,put)=>{ const b=h('b',{style:'font-weight:500'},say(v)); return h('label',{},h('span',{},label,b),h('input',{type:'range',id:'f-'+k,min:0,max,step:max>100?25:5,value:v,oninput(e){ b.textContent=say(+e.target.value); put(+e.target.value); },onchange:()=>panel()})); };
  if(Q){ out.push(h('p',{},'How common each kind of plot is. 100% is usual for this kind of district.'),...Q.kinds.map(k=>slide('sm-'+k,PLOTS[k].label,(it.sm||{})[k]??100,400,v=>v?v+'%':'None',v=>{ const m={...(cur().sm||{})}; if(v===100) delete m[k]; else m[k]=v; edit(id,{sm:Object.keys(m).length?m:undefined},'sm'+k); }))); }
  else { const mx=it.mx||{}, L=Object.keys(mx).filter(k=>FABRICS[k]), used=L.reduce((a,k)=>a+mx[k],0), put=(k,v)=>{ const m={...(cur().mx||{})}; if(v) m[k]=v; else delete m[k]; edit(id,{mx:Object.keys(m).length?m:undefined},'mx'+k); };
    out.push(h('p',{},L.length?`${F.label} fill the other ${Math.max(0,100-used)}%.`:`Every street here is ${F.label.toLowerCase()}. Add a second or third kind to break it up.`),...L.map(k=>slide('mx-'+k,FABRICS[k].label,mx[k],90,v=>v?v+'%':'Remove',v=>put(k,v))),
      fPick('mxadd','Add a Building Type',[['','Choose…'],...Object.entries(FABRICS).filter(([k,f])=>!f.none&&k!==it.fab&&!L.includes(k)).map(([k,f])=>[k,f.label])],'',v=>{ if(v){ put(v,20); panel(); } })); }
  if(!Q&&isHome(it.fab)) out.push(slide('rs','Shops on Main Roads',it.rs??SHOPS_SHARE[it.fab]??0,100,v=>v?v+'%':'None',v=>edit(id,{rs:v===SHOPS_SHARE[it.fab]?undefined:v},'rs')));
  const own=!Q&&STREET_SETS[it.fab]; if(own) out.push(slide('rz',it.fab==='redlight'?'Clubs, Shows and Hotels':'Chinatown Shops and Halls',it.rz??own.share,100,v=>v?v+'%':'None',v=>edit(id,{rz:v===own.share?undefined:v},'rz')));
  if(!Q&&AMONG[it.fab]) out.push(slide('cv','Churches, Schools, Corner Shops and Parks',it.cv??100,300,v=>v?v+'%':'None',v=>edit(id,{cv:v===100?undefined:v},'cv')));
  if(CHARACTERS[districtKind(it)].si&&it.si) out.push(fTick('si','Fill Whole Blocks',1,()=>{ edit(id,{si:undefined},'si'); panel(); }));
  return out; }
/* picking a kind sets everything it is made of; streets that are already there stay as they are */
function setKind(id,k){ const it=M.items.get(id), c=CHARACTERS[k], bare=![...M.items.values()].some(q=>isRoad(q.k)&&boxHit(box(q),box(it),0)&&path(q).some(p=>inItem(p[0],p[1],it))); edit(id,{ch:k,fab:c.fab,mx:c.mx&&{...c.mx},si:c.si,sm:undefined,sf:undefined,...(bare||k==='same'?{pat:c.pat}:{})},'ch'); return bare; }
const kindList=it=>{ const G={}; for(const [k,c] of Object.entries(CHARACTERS)) if(!c.hood||it.k==='hood') (G[c.g]=G[c.g]||[]).push([k,c.label]); return Object.entries(G); };
function districtPanel(it){ const id=it.id, cur=()=>M.items.get(id), mine=()=>streetsOf(id); let t;
  /* suggested streets follow the settings until you take them over */
  const follow=key=>{ clearTimeout(t); if(mine().length) t=setTimeout(()=>cur()&&suggest(cur(),id+key),160); };
  const has=mine().length, none=(FABRICS[it.fab]||{}).none, want=CHARACTERS[districtKind(it)].si, turn=it.ang||0; return [
    sec('type',word(it.k)+' Type',CHARACTERS[districtKind(it)].label,()=>[named_(word(it.k)+' type',fPick('ch','',kindList(it),districtKind(it),v=>{ if(setKind(id,v)) follow('ch'); setTimeout(panel,200); })),
      ...(none?[]:[want&&!it.si&&h('button',{class:'main',id:'fillblocks',onclick(){ edit(id,{si:want,ch:districtKind(it)},'si'); panel(); }},'Fill Its Blocks: '+SITES[want].label),h('div',{class:'pair'},fRange(it,'sf','Density',0,100,5,siteKind(it)?70:100,v=>v+'%'),fRange(it,'ht','Height',.3,3,.05,1,v=>Math.round(v*100)+'%')),fPick('sc','Condition',Object.entries(SITE_STATE),it.sc||'',v=>{ edit(id,{sc:v||undefined},'sc'); }),FABRICS[it.fab]&&it.fab!=='same'&&fPick('pu','Plain Buildings',[['','Automatic'],...Object.entries(USES)],it.pu||'',v=>{ edit(id,{pu:v||undefined},'pu'); }),...tuneSection(it)]),
      (it.cl||[]).length>0&&h('button',{class:'line',id:'fillspots',title:'Lets the ground you cleared fill up again.',onclick(){ edit(id,{cl:undefined}); panel(); }},`Fill the Cleared Spots (${it.cl.length})`),
      it.k==='district'&&fTick('sb','Suburb',it.sb,v=>{ edit(id,{sb:v?1:undefined}); panel(); })].filter(Boolean),true),
    sec('streets','Streets',PATTERNS[it.pat]?PATTERNS[it.pat].label+(turn?`, ${turn}°`:''):'',()=>[fPick('pat','Pattern',Object.entries(PATTERNS).filter(q=>!q[1].hood||it.k==='hood').map(([k,v])=>[k,v.label]),it.pat,v=>{ edit(id,{pat:v},'pat'); follow('pat'); }),
      fRange(it,'ang','Direction',-45,45,1,0,v=>v+'°',follow),h('div',{class:'pair'},fRange(it,'sp','Block Size',.5,2.5,.05,1,v=>Math.round(v*100)+'%',follow),fRange(it,'tr','Trees',0,100,5,0,v=>v?v+'%':'None')),
      h('div',{class:'row'},h('button',{class:has?'line':'main',onclick(){ foldSet('streets',true); suggest(has?{...cur(),seed:(cur().seed||1)+1}:cur()); panel(); }},has?'Try Different Streets':'Suggest Streets'),has>0&&h('button',{class:'line',onclick(){ const key='clr'+Date.now(); commit(mine().map(q=>[q.id,null]),key); tidy(key); panel(); }},'Clear Them'))].filter(Boolean),!has)]; }

let finding='';
function cityPanel(){ if(demo&&!M.items.size) return []; const S=[['districts','District Colors and Borders'],['roads','Roads'],['buildings','Buildings'],['height','Building Height'],['transit','Transit'],['turf','Turf'],['labels','Names and Labels'],['pins','Pins'],['events','Session Events']]; let out=[];
  out.push(h('h1',{},M.name||'City')); const wait=!player&&!demo&&!helper?waiting():[], find=h('label',{},h('span',{},'Find a Place',!everything()&&h('kbd',{},'\\')),h('input',{id:'f-find',placeholder:'Name or note',autocomplete:'off',oninput(e){ finding=e.target.value; F.draw(); },onkeydown(e){ if(e.key==='Enter'){ const b=finding.trim()&&document.querySelector('[data-sec=places] .line2'); if(b){ e.preventDefault(); e.stopPropagation(); b.click(); } } },value:finding}));
  const rank={land:-1,district:0,hood:.5,person:.6,faction:.7,pin:1,building:2,turf:3,station:4}, order=i=>pinOf(i)&&(i.k!=='park'||i.pl)?1:rank[i.k]??9, F=folderList('place',{q:()=>finding,none:'Nothing named yet.',row:i=>({side:pinOf(i)?(PINS[pinOf(i).pt]||PINS.note)[0].replace(/ \(.*/,''):kindOf(i)}),
    items:q=>[...M.items.values()].filter(i=>(i.n||i.notes||i.pn)&&!(player&&(!known(i)||i.un&&!isBook(i.k)))&&i.k!=='zone'&&(q?searchText(i).includes(q):!i.un&&LISTED.includes(i.k)&&(i.n||i.k!=='building'))).sort((a,b)=>order(a)-order(b)||(nameIn(a)||'').localeCompare(nameIn(b)||''))}), all=S.filter(q=>!show[q[0]]);
  out.push(...wait.slice(0,-1),sec('places','Places','',()=>[find,...F.out,...wait.slice(-1)],true),sec('layers','Layers',all.length?all.map(q=>q[1]).join(', ')+' off':'All on',()=>S.map(([k,t])=>fTick('show-'+k,t,show[k],v=>{ show[k]=v; local.set('show',show); redraw(); })),player));
  if(player||helper) return out; if(!demo) out.push(streetSection()); const k=M.sketch, add=out; out=[];
  if(k) out.push(fTick('show-sketch','Show Sketch',show.sketch,v=>{ show.sketch=v; local.set('show',show); redraw(); }),slider('sk-op','Opacity',.05,1,.05,k.op,v=>Math.round(v*100)+'%',v=>{ M.sketch={...M.sketch,op:v}; }),slider('sk-w','Real Width',Math.log(500),Math.log(80467.2),'any',Math.log(k.w),v=>length(Math.exp(v)),v=>{ M.sketch={...M.sketch,w:Math.exp(v)}; }),h('div',{class:'row'},h('button',{class:'line',onclick(){ mode='sketch'; hint(); }},'Move It'),h('button',{class:'line danger',onclick(){ const old=M.sketch; M.sketch=null; M.sketchImg=null; saveMeta(); panel(); if(old.asset&&store.assets) store.assets.delete(old.asset).catch(()=>{}); }},'Remove')));
  else out.push(h('p',{},'Add a photo or scan of a map you have drawn, then draw over it. It never appears in exports.'),h('div',{class:'row'},h('button',{class:'line',onclick:()=>!locked()&&$('filesketch').click()},'Add a Sketch')));
  { const q=out; add.push(sec('sketch','Tracing Sketch',k?'Added':'None',()=>q)); out=[]; } out.push(h('label',{},h('span',{},'City Name'),h('input',{id:'f-cityname',value:M.name,oninput(e){ if(demo) return; M.name=e.target.value||'Untitled city'; saveMeta(); }})),fPick('ground','Base Map',[['land','Land: draw the water'],['sea','Open water: draw the islands']],M.ground,v=>{ if(locked()) return; M.ground=v; R.reset(); saveMeta(); }));
  out.push(h('div',{class:'pair'},...['district','hood'].map(k=>h('label',{},h('span',{},k==='hood'?'Smaller Areas':'Main Areas'),h('input',{id:'f-word-'+k,value:word(k),oninput(e){ if(demo) return; M.words={...M.words,[k]:e.target.value.trim()||undefined}; saveMeta(); }})))));
  out.push(h('div',{},h('span',{class:'cap'},'Sheet Fields'),h('div',{class:'row'},...[['district',word('district')],['hood',word('hood')],['place','Places']].map(([k,t])=>h('button',{class:'line',onclick:()=>!locked()&&fieldsSheet(k)},t)))));
  if(meter) out.push(h('div',{class:'row'},h('button',{id:'f-speed',class:'line',onclick:()=>showMeter(!metering())},metering()?'Hide Speed Readout':'Show Speed Readout')));
  add.push(sec('settings','City Settings','',()=>out)); return add; }

function streetSection(){ const on=joined(); return sec('join','Street Connections',on?JOINS[M.join]:'Not joined up',()=>[on&&fPick('join','Where Areas Meet',Object.entries(JOINS),M.join,v=>{ M.join=v; saveMeta(); connectAll(); }),on&&fPick('shore','Where Streets Reach the Water',Object.entries(SHORES),M.shore||'none',v=>{ M.shore=v; saveMeta(); connectAll(); }),h('div',{class:'row'},h('button',{class:on?'line':'main',onclick:connectAll},on?'Connect Again':'Connect the Streets'),h('button',{class:'line',onclick(){ if(locked()) return; const ops=[], seen=new Map(M.items), key='ends'+Date.now(); for(const [id,v] of levelCrossings(seen,M.ground)) seen.set(id,v); for(let k=0;k<3;k++){ const l=looseEnds(seen,M.ground); if(!l.length) break; for(const [id,v] of l) seen.set(id,v); } for(const [id,v] of seen) if(M.items.get(id)!==v) ops.push([id,v]); if(ops.length) commit(ops,key,true); toast(ops.length?`Tidied ${ops.length} street${ops.length===1?'':'s'}. Undo puts them back.`:'No loose ends to tidy.'); }},'Tidy Loose Ends'))].filter(Boolean)); }
/* what has been written about something. open: only what players may read */
const wordsOn=(i,open=player)=>[i.ad,seenAs(i,open).r,i.pn,...(open?[]:[i.notes,...(aliasOf(i)?[aliasOf(i).n,aliasOf(i).r]:[]),...Object.values(i.sh||{})])].filter(Boolean), searchText=i=>[nameIn(i),...wordsOn(i)].filter(Boolean).join(' ').toLowerCase();
/* things that exist but have no spot yet */
function waiting(){ const L=[...M.items.values()].filter(i=>i.un&&!isBook(i.k)&&i.k!=='event').sort((a,b)=>(a.n||'').localeCompare(b.n||'')); return [L.length>0&&h('details',{class:'wait',open:false},h('summary',{},`Not on the Map Yet (${L.length})`),h('p',{},'Pick one, then click its building or any spot.'),h('div',{class:'list'},L.map(i=>h('button',{onclick:()=>goTo(i)},h('span',{},i.n||'(no name)'),h('small',{},i.at||''))))),
  h('div',{class:'row'},h('button',{class:'line',onclick:()=>!locked()&&bulkSheet()},'Add a List of Places'))].filter(Boolean); }
function bulkSheet(){ sheet(h('form',{class:'box',onsubmit(e){ e.preventDefault(); const names=$('bulk').value.split('\n').map(q=>q.trim()).filter(Boolean).slice(0,300); if(!names.length) return; const l=names.map(n=>({k:'pin',p:[[0,0]],n,pt:'landmark',c:BRIGHT[0],un:1})), ids=store.newIds(l); commit(l.map((q,i)=>[ids[i],{id:ids[i],...q}])); sheet(null); panel(); toast(names.length+' added. Find them under “Not on the Map Yet”.'); }},h('h1',{},'Add a List of Places'),h('p',{},'One name per line. They wait in the city panel until you put them on a building or anywhere on the map.'),h('textarea',{id:'bulk',rows:10,'aria-label':'Names, one per line'}),h('div',{class:'row'},h('button',{class:'main'},'Add Them'),h('button',{type:'button',class:'line',onclick:()=>sheet(null)},'Cancel')))); $('bulk').focus(); }

/* ---------- what players see when you click something ---------- */
function playerPanel(it){ const k=sheetKind(it.k), F=M.filters.filter(f=>!f.gm), rows=(k?M.sheets[k]:[]).filter(f=>!f.gm&&it.sh&&it.sh[f.id]); return [h('h1',{},it.n||kindName(it.k,it)),it.ad&&h('p',{},rich(it.ad)),it.pn&&h('p',{class:'read'},rich(it.pn)),
  ...F.map(f=>{ const o=((it.tg||{})[f.id]||{}).v, q=f.opts.find(z=>z.id===o&&!z.gm); return q&&h('p',{},f.n+': '+q.n); }),...(isLine(it)?stopStrip(it):it.k==='station'?stationSection(it):[]),...rows.flatMap(f=>[h('h2',{},f.n),h('p',{class:'read'},rich(it.sh[f.id]))]),...placeTies(it)].filter(Boolean); }

/* ---------- sheets ---------- */
function openSheet(id){ const it=M.items.get(id), k=sheetKind(it.k), sh=()=>M.items.get(id).sh||{}; const box_=(label,gm,val,on)=>h('label',{},h('span',{},label,gm?h('b',{class:'gm'},'GM Only'):null),h('textarea',{'aria-label':label,rows:Math.min(12,Math.max(2,Math.ceil((val||'').length/85)+(val||'').split('\n').length-1)),value:val||'',oninput:e=>on(e.target.value)}));
  sheet(h('div',{class:'box wide'},h('h1',{},it.n||kindName(it.k,it)),box_('Notes Players Can See',0,it.pn,v=>edit(id,{pn:v||undefined},'pn')),...M.sheets[k].map(f=>box_(f.n,f.gm,sh()[f.id],v=>edit(id,{sh:{...sh(),[f.id]:v||undefined}},'sh'+f.id))),box_('GM Notes',1,it.notes,v=>edit(id,{notes:v||undefined},'notes')),
    h('div',{class:'row'},h('button',{class:'main',onclick(){ sheet(null); panel(); }},'Done'),!helper&&h('button',{class:'line',onclick:()=>fieldsSheet(k,()=>openSheet(id))},'Change These Fields')))); }
function fieldsSheet(k,back){ const L=M.sheets[k], done=()=>{ saveMeta(); fieldsSheet(k,back); }; sheet(h('div',{class:'box'},h('h1',{},'Sheet Fields'),h('p',{},`What a ${(k==='place'?'place':word(k)).toLowerCase()} sheet asks for in ${M.name}. Anything already written in a field you remove is kept, but hidden.`),
  ...L.map((f,i)=>h('div',{class:'opt'},h('input',{'aria-label':'Field name',value:f.n,oninput(e){ f.n=e.target.value; saveMeta(); }}),h('label',{class:'tick'},h('input',{type:'checkbox',checked:!!f.gm,onchange(e){ e.target.checked?f.gm=1:delete f.gm; saveMeta(); }}),'GM'),h('button',{'aria-label':'Move up',disabled:!i,onclick(){ L.splice(i-1,0,...L.splice(i,1)); done(); }},'↑'),h('button',{class:'danger',onclick(){ L.splice(i,1); done(); }},'Remove'))),
  h('div',{class:'row'},h('button',{class:'line',onclick(){ L.push({id:uid(),n:'New field'}); done(); }},'Add a Field'),h('button',{class:'main',onclick(){ back?back():sheet(null); }},'Done')))); }

/* ---------- filters ---------- */
const STARTERS={ 'Who’s in charge':['City Hall','Old money','Organized crime','People','Contested'], 'Crime':['First crew','Second crew','Independents','Contested'], 'Police districts':['Central','North','South','East','West'], 'Wealth':['Rich','Comfortable','Working class','Poor'] };
function useFilter(id){ M.filter=M.filters.find(f=>f.id===id)||null; listing=null; local.set('filter:'+store.id,M.filter?M.filter.id:null); if(!M.filter&&tool==='zone') setTool('select'); filterBar(); panel(); redraw(); }
let lit=null; const light=id=>{ if(lit!==id){ lit=id; redraw(); } }; // the choice in the key under the pointer
function filterBar(){ lit=null; const E=$('filter'); if(demo&&!store.id){ E.hidden=true; return; } E.hidden=false; const list=M.filters.filter(f=>!(player&&f.gm)), F=M.filter&&list.includes(M.filter)?M.filter:null;
  const pick=h('select',{id:'f-filter','aria-label':'Filter',onchange:e=>e.target.value==='+'?(filterBar(),!locked()&&filterStart()):useFilter(e.target.value)},h('option',{value:''},'No filter'),list.map(f=>h('option',{value:f.id},f.n||'Untitled filter')),!player&&!helper&&h('option',{value:'+'},'New filter…')); pick.value=F?F.id:'';
  E.replaceChildren(pick,...(F?[h('div',{class:'legend'},F.opts.filter(o=>!(player&&o.gm)).map(o=>h('button',{'aria-pressed':!!listing&&listing.id===o.id,onpointerenter:()=>light(o.id),onpointerleave:()=>light(null),onfocus:e=>e.target.matches(':focus-visible')&&light(o.id),onblur:()=>light(null),onclick(){ if(tool!=='select') setTool('select'); select([]); listing=o; panel(); filterBar(); }},h('i',{style:'background:'+o.c}),h('span',{},o.n||'Untitled')))),!player&&!helper&&h('div',{class:'row'},h('button',{class:'line',onclick:()=>!locked()&&filterSheet(F)},'Edit'),h('button',{class:'line',title:'Draw an area that belongs only to this filter',onclick:()=>setTool('zone')},'Draw a Zone'))].filter(Boolean):[])); }
function filterStart(){ const make=(n,opts)=>{ const f={id:uid(),n,opts:opts.map((o,i)=>({id:uid(),n:o,c:BRIGHT[i%BRIGHT.length]}))}; M.filters.push(f); saveMeta(); useFilter(f.id); filterSheet(f); };
  sheet(h('div',{class:'box'},h('h1',{},'New Filter'),h('p',{},'A filter colors the same map by a different question: who runs it, who polices it, who’s rich. Start from one of these or from nothing. Every name and color can be changed.'),h('div',{class:'row'},Object.entries(STARTERS).map(([n,o])=>h('button',{class:'line',onclick:()=>make(n,o)},n))),h('div',{class:'row'},h('button',{class:'main',onclick:()=>make('New Filter',['First choice'])},'Start from Nothing'),h('button',{class:'line',onclick:()=>sheet(null)},'Cancel')))); }
function filterSheet(F,gone){ const save=()=>{ saveMeta(); filterBar(); }, again=()=>{ save(); filterSheet(F); }; sheet(h('div',{class:'box'},h('h1',{},'Edit Filter'),h('label',{},h('span',{},'Name'),h('input',{id:'flt-name',value:F.n,oninput(e){ F.n=e.target.value; save(); }})),h('label',{class:'tick'},h('input',{type:'checkbox',id:'flt-gm',checked:!!F.gm,onchange(e){ e.target.checked?F.gm=1:delete F.gm; save(); }}),'Hide from Players'),h('h2',{},'Choices'),
  ...F.opts.map((o,i)=>h('div',{class:'opt'},h('input',{type:'color','aria-label':'Color',value:o.c,oninput(e){ o.c=e.target.value; save(); }}),h('input',{'aria-label':'Choice name',value:o.n,oninput(e){ o.n=e.target.value; save(); }}),h('label',{class:'tick'},h('input',{type:'checkbox',checked:!!o.gm,onchange(e){ e.target.checked?o.gm=1:delete o.gm; save(); }}),'GM'),h('button',{class:'danger',onclick(){ F.opts.splice(i,1); again(); }},'Remove'))),
  h('div',{class:'row'},h('button',{class:'line',onclick(){ F.opts.push({id:uid(),n:'New choice',c:BRIGHT[F.opts.length%BRIGHT.length]}); again(); }},'Add a Choice'),h('button',{class:'main',onclick(){ sheet(null); panel(); }},'Done')),h('div',{class:'row'},h('button',{class:'danger',onclick(){ if(!gone){ filterSheet(F,true); return; } const z=[...M.items.values()].filter(i=>i.k==='zone'&&i.fl===F.id); M.filters=M.filters.filter(q=>q!==F); if(z.length) commit(z.map(i=>[i.id,null])); saveMeta(); useFilter(null); sheet(null); }},gone?'Delete It and Its Zones for Good?':'Delete Filter')))); }
/* in the details panel: what each filter says about this thing */
function tagSection(it){ const zone=it.k==='zone'; if(!zone&&!['district','hood','building','pin','station','turf','land','park'].includes(it.k)) return []; const fs=zone?M.filters.filter(f=>f.id===it.fl):M.filters; if(!fs.length) return [];
  const said=f=>{ const q=zone?it:(it.tg||{})[f.id]||{}; return (f.opts.find(o=>o.id===(q.v||q.g))||{}).n; }, on=M.filter&&fs.includes(M.filter)?M.filter:null, first=on?said(on)||on.n+' not set':'', rest=fs.filter(f=>f!==on&&said(f)).length;
  return [sec(zone?'zonefilter':'filters',zone?'Filter':'Filters',first?first+(rest?`, ${rest} other${rest===1?'':'s'} set`:''):rest?`${rest} of ${fs.length} set`:'None set',()=>[h('div',{class:'pair cols'},h('span',{},'Public'),h('span',{},'Truth')),...(on?[on,...fs.filter(f=>f!==on)]:fs).map(f=>{ const cur=()=>{ const q=M.items.get(it.id); return zone?{v:q.v,g:q.g}:(q.tg||{})[f.id]||{}; }, set=x=>setTag(it.id,f,x), o=[['','Not set'],...f.opts.map(q=>[q.id,q.n])], v=fPick('v-'+f.id,'',o,cur().v||'',v=>set({v})), g_=fPick('g-'+f.id,'',[['','Same'],...o.slice(1)],cur().g||'',g=>set({g}));
    named_(f.n+', public',v); named_(f.n+', truth',g_); return h('div',{class:'tag'},h('b',{},f.n),h('div',{class:'pair'},v,g_)); })],zone)]; }
/* what a filter says about one thing: x is {v: what is known, g: the truth} */
function setTag(id,f,x){ const it=M.items.get(id), zone=it.k==='zone', n={...(zone?{v:it.v,g:it.g}:(it.tg||{})[f.id]||{}),...x}; for(const k in n) if(!n[k]) delete n[k]; if(zone) return edit(id,{v:n.v,g:n.g}); const tg={...(it.tg||{}),[f.id]:n}; if(!Object.keys(n).length) delete tg[f.id]; return edit(id,{tg:Object.keys(tg).length?tg:undefined}); }
/* click a colour in the legend: everything tied to it */
function tagPanel(){ const F=M.filter,o=listing; if(!F||!F.opts.includes(o)){ listing=null; return cityPanel(); } const L=[]; for(const i of M.items.values()){ if(secret(i)||player&&i.un) continue; const t=i.k==='zone'?(i.fl===F.id?i:null):(i.tg||{})[F.id]; if(!t) continue; const open=t.v===o.id, secret=!player&&t.g===o.id; if(open||secret) L.push([i,secret&&!open?'Secretly':open&&t.g&&!player?'Only on paper':'']); }
  return [h('h1',{},o.n),h('p',{},L.length?`Everything tied to it in “${F.n}”.`:`Nothing is set to this in “${F.n}” yet. Select an area or a pin to set it.`),h('div',{class:'list'},L.map(([i,s])=>h('button',{onclick:()=>goTo(i)},h('span',{},i.n||'(no name)'),h('small',{},s||(isDist(i.k)?word(i.k):KINDS[i.k].label))))),h('div',{class:'row'},h('button',{class:'line',onclick(){ listing=null; panel(); filterBar(); }},'Back to the City'))]; }
const slider=(id,label,min,max,st,val,fmt,on)=>{ const o=h('b',{style:'font-weight:500'},fmt(val)); return h('label',{},h('span',{},label,o),h('input',{type:'range',id,min,max,step:st,value:val,oninput(e){ o.textContent=fmt(+e.target.value); on(+e.target.value); redraw(); },onchange:saveMeta})); };
function goTo(i){ if(isBook(i.k)){ openBook(i.id); return; } if(i.k==='event'){ openEvent(i); return; } if(i.un){ if(locked()) return; setTool('select'); select([]); placeId=i.id; mode='place'; hint(); toast('Zoom in close if you like, then click the spot.'); return; } const c=KINDS[i.k].shape==='area'?(q=>({...q,s:i.k==='building'?Math.min(q.s,1.2):q.s}))(fit([i])):{x:path(i)[Math.floor(path(i).length/2)][0],y:path(i)[Math.floor(path(i).length/2)][1],s:Math.max(cam.s,LEVEL_SCALE[Math.max(1,i.z0??KINDS[i.k].z[0])+1])}; setTool('select'); select([i.id]); flyTo(c); }

/* ---------- folders for long lists ---------- */
/* How each list can be sorted into folders. A path is [folder, subfolder…]. */
const GROUPS={ person:[['faction','Faction'],['ward',null],['mine','My Folders'],['az','A to Z']], faction:[['type','Type'],['ward',null],['mine','My Folders'],['az','A to Z']], place:[['ward',null],['type','Type'],['mine','My Folders'],['az','A to Z']] };
const PINS_={town:'Towns',hideout:'Hideouts',hq:'Headquarters',lair:'Villain Lairs',crime:'Crime Scenes',landmark:'Landmarks',police:'Police',hospital:'Hospitals',contact:'Contacts',bar:'Bars and Clubs',food:'Restaurants',note:'Notes',park:'Parks',church:'Churches',sport:'Ballparks and Arenas',stage:'Theaters and Music',works:'Industry',air:'Airports'};
const kindFolder=i=>pinOf(i)?PINS_[pinOf(i).pt]||'Pins':i.k==='land'?'Islands and Land':({building:'Buildings',station:'Stations',turf:'Turf',park:'Parks',hill:'Hills'})[i.k]||kindName(i.k,i)+'s';
const LAST='\uffff', loose=t=>LAST+t, folderName=t=>t.replace(LAST,''); // these sort to the end
const cleanPath=t=>t.split('/').map(q=>q.trim()).filter(Boolean).slice(0,4).join(' / ');
let treeOf=null, tree=null, sorting=null; // sorting: {kind, on: ids ticked, to: folder typed}
const treeState=()=>{ if(treeOf!==store.id||!tree){ treeOf=store.id; tree={by:{},open:{},...(local.get('tree:'+store.id)||{})}; } return tree; }, treeKeep=()=>local.set('tree:'+store.id,treeState());
/* players never see how you file things */
const groupsFor=kind=>GROUPS[kind].filter(g=>!(player&&g[0]==='mine')), groupBy=kind=>{ const l=groupsFor(kind), b=treeState().by[kind]; return l.some(g=>g[0]===b)?b:l[0][0]; };
function pathFor(kind,by){ if(by==='az') return ()=>[]; if(by==='mine') return i=>i.fo?i.fo.split(' / '):[loose('Not in a Folder')];
  if(kind==='place'){ if(by==='type') return i=>[kindFolder(i)]; const D=[...M.items.values()].filter(i=>i.k==='district').sort((a,b)=>(b.o||0)-(a.o||0)); return i=>{ if(i.k==='land') return [loose(' Islands and Land')]; if(i.k==='district') return [i.n||'(no name)']; const p=spotOf(i), d=D.find(d=>inItem(p[0],p[1],d)); return [d?d.n||'(no name)':loose('Outside Every '+word('district').toLowerCase()),kindFolder(i)]; }; }
  const L=new Links(M.items); if(by==='type') return i=>[FACTIONS[seenAs(i).ft]||FACTIONS.other];
  if(by==='ward'){ const D=[...M.items.values()].filter(i=>i.k==='district').sort((a,b)=>(b.o||0)-(a.o||0)); return i=>{ const T=tiesOf(i.id,L).filter(q=>PLACES.includes(q.it.k)&&!q.it.un), own=T.find(q=>q.it.k==='district'); let d=own&&own.it; for(const q of d?[]:T){ const p=spotOf(q.it); d=D.find(d=>inItem(p[0],p[1],d)); if(d) break; } return [d?d.n||'(no name)':loose('No '+word('district').toLowerCase())]; }; }
  return i=>{ const T=tiesOf(i.id,L).filter(q=>q.it.k==='faction'), f=(T.find(q=>!q.l.gm)||T[0]||{}).it; return f?[FACTIONS[seenAs(f).ft]||FACTIONS.other,nameIn(f)||'(no name)']:[loose('No Faction')]; }; }
/* The whole list: how to group it, then the folders. o: {items(q), row(i): small text and dot, q(): search, none: text} */
function folderList(kind,o){ const box_=h('div',{class:'list tree starlist'}), S=treeState(), by=groupBy(kind), sort=()=>sorting&&sorting.kind===kind&&!player?sorting:null, bar=h('div',{class:'treebar'});
  const draw=(focus)=>{ const q=o.q().trim().toLowerCase(), all=o.items(q), pick=sort(), want=pathFor(kind,by), root={sub:new Map(),items:[],n:0,ids:[]};
    const row=i=>{ const r=o.row(i), inside=[r.dot||null,h('span',{},nameIn(i)||'(no name)',r.sub&&h('small',{},r.sub)),r.side&&h('small',{},r.side)]; return pick?h('label',{class:'pickrow'},h('input',{type:'checkbox',checked:pick.on.has(i.id),onchange(e){ e.target.checked?pick.on.add(i.id):pick.on.delete(i.id); draw(); }}),inside):withStar(h('button',{class:'line2',onclick:()=>goTo(i)},inside),'item',i.id,i.n||'(no name)'); };
    /* Favorites come first. They also stay in their folders, but not twice in a list without any. */
    const fav=pick||q?[]:all.filter(i=>isFav('item',i.id)), loner=i=>!fav.includes(i), top=fav.length?[h('h3',{},'Favorites'),h('div',{class:'favs'},fav.map(row))]:[];
    if(!all.length){ box_.replaceChildren(h('p',{},q?'Nothing by that name.':o.none)); foot([],false); return; }
    if(q||by==='az'){ box_.replaceChildren(...top,...(q?favFirst('item',all,i=>i.id).slice(0,80):all.filter(loner).slice(0,1000)).map(row),...(q&&all.length>80?[h('p',{},`And ${all.length-80} more. Type more of the name.`)]:[])); foot([],true); return; }
    for(const i of all){ let at=root; at.n++; at.ids.push(i.id); for(const s of want(i)){ if(!at.sub.has(s)) at.sub.set(s,{sub:new Map(),items:[],n:0,ids:[]}); at=at.sub.get(s); at.n++; at.ids.push(i.id); } at.items.push(i); }
    const keys=[], short=all.length<=12, build=(f,key,depth)=>{ const out=[], names=[...f.sub.keys()].sort((a,b)=>a.localeCompare(b,undefined,{numeric:true})&&((a[0]===LAST)-(b[0]===LAST)||a.localeCompare(b,undefined,{numeric:true})));
      out.push(...(depth?f.items:f.items.filter(loner)).map(row)); if(depth&&f.n<=6&&by!=='mine'){ for(const n of names) out.push(...f.sub.get(n).items.map(row)); return out; } // too few to be worth another level
      if(depth&&by!=='mine') for(const n of [...names]) if(f.sub.get(n).n===1){ out.push(...f.sub.get(n).items.map(row)); names.splice(names.indexOf(n),1); }
      for(const n of names){ const g=f.sub.get(n), k=key+'/'+n, open=S.open[k]??short; keys.push(k); const some=pick&&g.ids.filter(i=>pick.on.has(i)).length;
        out.push(h('div',{class:'fold'},h('div',{class:'foldrow'},pick&&h('input',{type:'checkbox','aria-label':'Everything in '+folderName(n).trim(),checked:some===g.n,indeterminate:some>0&&some<g.n,onchange(e){ for(const i of g.ids) e.target.checked?pick.on.add(i):pick.on.delete(i); draw(); }}),h('button',{class:'folder','data-k':k,'aria-expanded':open,onclick(){ S.open[k]=!open; treeKeep(); draw(k); }},h('i',{class:'arrow'}),h('span',{},folderName(n).trim()),h('small',{},String(g.n)))),open&&h('div',{class:'inside'},build(g,k,depth+1)))); }
      return out; };
    box_.replaceChildren(...top,...build(root,kind+':'+by,0)); foot(keys,false,Object.fromEntries(keys.map(k=>[k,S.open[k]??short]))); if(focus){ const b=[...box_.querySelectorAll('.folder')].find(b=>b.dataset.k===focus); if(b) b.focus({preventScroll:true}); } };
  /* opening everything goes level by level, since shut folders haven't been laid out */
  const foot=(keys,flat,now)=>{ const pick=sort(), any=now&&Object.values(now).some(Boolean), btn=(t,f)=>h('button',{class:'mini',onclick:f},t); bar.replaceChildren(...[!flat&&keys.length>0&&btn(any?'Close All':'Open All',()=>{ if(any){ for(const k in S.open) if(k.startsWith(kind+':'+by+'/')) S.open[k]=false; for(const k of keys) S.open[k]=false; } else openAll(); treeKeep(); draw(); }),!player&&!demo&&by==='mine'&&!pick&&btn('Sort into Folders',()=>{ sorting={kind,on:new Set(),to:''}; panel(); })].filter(Boolean)); if(pick) sorter.replaceChildren(...sortBox(pick)); };
  const openAll=()=>{ const want=pathFor(kind,by); for(const i of o.items('')){ let k=kind+':'+by; for(const s of want(i)){ k+='/'+s; S.open[k]=true; } } };
  const sorter=h('div',{}), sortBox=pick=>{ const n=pick.on.size, had=[...new Set(o.items('').map(i=>i.fo).filter(Boolean))].sort(), move=to=>{ if(!n){ toast('Tick the ones to move first.'); return; } const ops=[...pick.on].map(i=>M.items.get(i)).filter(Boolean).map(i=>{ const c={...i,fo:to}; if(!to) delete c.fo; return [i.id,c]; }); if(!commit(ops,'fold'+Date.now())) return; if(to){ let k=kind+':mine'; for(const s of to.split(' / ')){ k+='/'+s; S.open[k]=true; } treeKeep(); } pick.on.clear(); pick.to=''; panel(); toast(to?`Moved ${ops.length} to “${to}”.`:`Took ${ops.length} out of ${ops.length===1?'its folder':'their folders'}.`); };
    return [h('div',{class:'sortbox'},h('p',{},'Tick what to move, then name a folder. Use a slash for a subfolder, like “Allies / Press”.'),h('div',{class:'addrow'},h('input',{id:'sort-to',list:'sort-had','aria-label':'Folder to move them to',placeholder:'Folder',maxLength:120,autocomplete:'off',value:pick.to,oninput:e=>pick.to=e.target.value,onkeydown(e){ if(e.key==='Enter'){ e.preventDefault(); const t=cleanPath(pick.to); t?move(t):toast('Type a folder name.'); } }}),h('datalist',{id:'sort-had'},had.map(q=>h('option',{value:q}))),h('button',{class:'main',onclick(){ const t=cleanPath(pick.to); t?move(t):toast('Type a folder name.'); }},n?'Move '+n:'Move')),h('div',{class:'row'},h('button',{class:'line',onclick:()=>move('')},'Take out of Folders'),h('button',{class:'line',onclick(){ sorting=null; panel(); }},'Done Sorting')))]; };
  const out=[fPick('by-'+kind,'Group by',groupsFor(kind).map(([k,t])=>[k,t||word('district')]),by,v=>{ S.by[kind]=v; sorting=null; treeKeep(); panel(); }),bar,sorter,box_]; box_.restar=()=>draw(); draw(); return {out,draw}; }
/* the folder something is in, on its own panel */
const folderField=(it,kind)=>{ const had=[...new Set([...M.items.values()].filter(i=>i.fo&&(kind==='place'?!isBook(i.k):i.k===kind)).map(i=>i.fo))].sort(); return h('label',{},h('span',{},'Folder'),h('input',{id:'f-fo',list:'f-fo-l',value:it.fo||'',placeholder:'None. Try “Allies / Press”',maxLength:120,autocomplete:'off',onchange(e){ const t=cleanPath(e.target.value), c={...M.items.get(it.id),fo:t}; if(!t) delete c.fo; commit([[it.id,c]]); }}),h('datalist',{id:'f-fo-l'},had.map(q=>h('option',{value:q})))); };
const LISTED=['land','district','hood','pin','building','turf','park','yard','hill','station'];

/* ---------- the campaign: people, factions, sessions ---------- */
/* book: null when shut, else {tab, id: the page that is open, q: search} */
const TABS=[['person','People'],['faction','Factions'],['session','Sessions']];
/* whether players may know of something, whoever is looking */
const isOpen=i=>{ const q=i.ses&&M.items.get(i.ses); return !(i.gm||i.gp||ordinary(i)||i.un&&!isBook(i.k)&&i.k!=='event'||q&&q.gm); };
const known=i=>{ if(!player) return true; const q=i.ses&&M.items.get(i.ses); return !secret(i)&&!(q&&q.gm); };
const tiesOf=(id,L)=>(L||new Links(M.items)).of(id).filter(q=>known(q.it)&&!(player&&(q.l.gm||!tieOpen_(M.items.get(id),q.it))));
/* somebody as this view may know them */
const seenAs=(i,open=player)=>open?faceOf(i):i;
/* every tie something has, for the almanac */
const tiedTo=id=>new Links(M.items).of(id).map(({it,l})=>({id:it.id,k:it.k,name:shown(it,false),how:plainOf(l.r),gm:!!l.gm,open:isOpen(it),alias:!!aliasOf(it)&&!(aliasOf(it).show||[]).includes(id)}));
/* Written text with its links working. One that leads to nothing this view may know of is only its words. */
let nameList_=null;
const namesNow=()=>{ if(!nameList_){ nameList_=new Names(M.items); setTimeout(()=>{ nameList_=null; }); } return nameList_; };
const target=(name,words)=>{ const i=namesNow().find(name,words,player?isOpen:null); return i&&(!i.un||isBook(i.k))?i:null; };
const linkTo=(i,words)=>h('button',{type:'button',class:'inlink',title:'Open '+(nameIn(i)||'this'),onclick(e){ e.preventDefault(); goTo(i); }},words);
function rich(t){ const out=[]; let at=0; t=String(t||''); for(const m of t.matchAll(MARKED())){ out.push(t.slice(at,m.index)); at=m.index+m[0].length; const [,name,words,label,url,bold,it]=m;
    if(name){ const i=target(name,words), say=linkWords(name,words)||(i&&nameIn(i))||''; out.push(i?linkTo(i,say):say); } else if(url) out.push(h('a',{href:url,target:'_blank',rel:'noopener noreferrer'},label)); else out.push(h(bold?'b':'i',{},rich(bold||it))); }
  out.push(t.slice(at)); return out.filter(Boolean); }
/* A box being typed in can't hold a link, so what it links to is listed under it. */
function mentioned(t){ const had=new Map(); for(const m of String(t||'').matchAll(MARKED())) if(m[1]){ const i=target(m[1],m[2]); if(i) had.set(i.id,i); } return had.size?[h('small',{},'Links to '),...[...had.values()].map(i=>linkTo(i,nameIn(i)))]:[]; }
const kindOf=i=>isDist(i.k)?kindName(i.k,i):i.k==='event'?'Event':kindName(i.k,i);
/* what somebody is called: in Player View, and in what players get, an alter ego takes the place of the real name */
const nameIn=(i,open=player)=>open&&aliasOf(i)?aliasOf(i).n:i.n;
const shown=(i,open=player)=>i.k==='event'?eventTitle(i):i.k==='session'?sessionTitle(i):nameIn(i,open)||'(no name)';
const eventTitle=i=>i.n||'Something happened', sessionTitle=i=>'Session '+(i.no||'?')+(i.n?': '+i.n:'');
function openBook(id,tab){ const it=id&&M.items.get(id); if(tool!=='select'||mode) setTool('select'); if(board){ board=false; trip=null; $('board').setAttribute('aria-pressed',false); } listing=null; book={tab:it?it.k:tab||(book?book.tab:'person'),id:it?id:null,q:''}; $('book').setAttribute('aria-pressed',true); select([]); filterBar(); const l=litItems(); if(l.length){ const c=fit(l.map(q=>q.it)); flyTo({...c,s:clamp(c.s*.85,.02,.4)}); } if($('panel').classList.contains('shut')) $('panelbtn').click(); }
function closeBook(){ book=null; $('book').setAttribute('aria-pressed',false); panel(); redraw(); }

/* what the open page lights up on the map: [{it, c, far: known only through a member}] */
function litItems(){ if(!book||!book.id||sel.size) return []; const me=M.items.get(book.id); if(!me) return []; const L=new Links(M.items), out=new Map(), put=(i,c,far)=>{ if(PLACES.includes(i.k)&&!i.un&&!(out.has(i.id)&&far)) out.set(i.id,{it:i,c,far}); };
  const col=i=>i.c||INK.event, mine=me.k==='faction'?col(me):INK.event;
  for(const q of tiesOf(me.id,L)){ if(q.it.k==='person'&&me.k==='faction') for(const z of tiesOf(q.it.id,L)) put(z.it,mine,true); put(q.it,mine); }
  if(me.k==='session') for(const e of eventsOf(M.items,me.id)) if(known(e)){ if(!e.un) out.set(e.id,{it:e,c:INK.event}); }
  return [...out.values()]; }
function drawLit(){ const l=litItems(); if(!l.length) return; const X=sx, Y=sy; g.save(); g.fillStyle='rgba(8,11,12,.5)'; g.fillRect(0,0,W,H);
  const spotted=i=>KINDS[i.k].shape!=='area'||canHold(i)&&!!pinOf(i)&&Math.min(box(i)[2]-box(i)[0],box(i)[3]-box(i)[1])*cam.s<46; const names=[]; for(const {it,c,far} of l.sort((a,b)=>(KINDS[b.it.k].shape==='area')-(KINDS[a.it.k].shape==='area'))){ if(it.k==='event') continue; g.globalAlpha=far?.6:1;
    if(!spotted(it)){ g.beginPath(); path(it).forEach((q,i)=>i?g.lineTo(X(q[0]),Y(q[1])):g.moveTo(X(q[0]),Y(q[1]))); g.closePath(); g.fillStyle=c; g.globalAlpha=far?.12:.26; g.fill(); g.globalAlpha=far?.6:1; g.strokeStyle=c; g.lineWidth=far?1.5:2.5; g.setLineDash(far?[5,5]:[]); g.stroke(); g.setLineDash([]); }
    else { const at=spotOf(it), x=X(at[0]), y=Y(at[1])-(pinOf(it)&&it.pt!=='town'?22:0); const r=g.createRadialGradient(x,y,2,x,y,30); r.addColorStop(0,c); r.addColorStop(1,'rgba(0,0,0,0)'); g.fillStyle=r; g.globalAlpha=far?.3:.75; g.beginPath(); g.arc(x,y,30,0,7); g.fill(); g.globalAlpha=1; g.beginPath(); g.arc(x,y,far?5:8,0,7); g.fillStyle=far?'#15181a':c; g.fill(); g.strokeStyle=far?c:'#fff'; g.lineWidth=2; g.stroke(); }
    if(spotted(it)){ const [x,y]=spotOf(it); R.lab.push([it.id,X(x)-14,Y(y)-(pinOf(it)?38:14),X(x)+14,Y(y)+8]); }
    names.push([it,spotOf(it),!spotted(it)]); }
  g.globalAlpha=1; g.font="600 14px 'Barlow Condensed',sans-serif"; g.textAlign='center'; g.textBaseline='middle'; g.lineJoin='round'; const taken=[]; for(const [it,p,mid] of names){ if(!it.n||mid&&R.lab.some(q=>q[0]===it.id)) continue; const w=g.measureText(it.n).width/2+3, x=X(p[0]); for(const y of [Y(p[1])+(mid?0:14),Y(p[1])-(mid?0:44)]){ const b=[x-w,y-8,x+w,y+8]; if(taken.some(t=>boxHit(t,b))) continue; taken.push(b); g.strokeStyle='#0c0f10'; g.lineWidth=4; g.strokeText(it.n,x,y); g.fillStyle='#fff'; g.fillText(it.n,x,y); break; } }
  const evs=l.filter(q=>q.it.k==='event').map(q=>q.it); if(evs.length) R.events(g,M,{show:{},player,ses:book.id},{event:evs},X,Y).forEach(([i,n])=>{ const x=X(i.p[0][0]), y=Y(i.p[0][1]); R.marker(g,x,y,n,i.gm); R.lab.push([i.id,x-12,y-28,x+12,y+2]); if(i.n){ g.font="400 14px 'Special Elite',monospace"; g.strokeStyle='#0c0f10'; g.lineWidth=4; const t=i.n.length>34?i.n.slice(0,32)+'…':i.n; g.strokeText(t,x,y+12); g.fillStyle=INK.event; g.fillText(t,x,y+12); } });
  g.restore(); }

/* names someone can type to pick a thing: Map name -> item */
function pickList(kinds,not=[]){ const m=new Map(), all=[...M.items.values()].filter(i=>kinds.includes(i.k)&&(i.n||i.k==='session')&&known(i)&&!not.includes(i.id)).sort((a,b)=>kinds.indexOf(a.k)-kinds.indexOf(b.k)), D=[...M.items.values()].filter(i=>i.k==='district'&&i.n);
  for(const i of all){ let n=shown(i); if(m.has(n)){ const p=!i.un&&!isBook(i.k)&&spotOf(i), d=p&&D.find(d=>inItem(p[0],p[1],d)); n+=` (${d&&!isDist(i.k)?d.n:kindOf(i).toLowerCase()})`; const b=n; for(let k=2;m.has(n);k++) n=b+' '+k; } m.set(n,i); } return m; }
const findIn=(m,q)=>{ const t=q.trim().toLowerCase(); if(!t) return null; const l=[...m]; return (l.find(([n])=>n.toLowerCase()===t)||[])[1]||null; };
const only=(m,q)=>{ const t=q.trim().toLowerCase(), l=[...m].filter(([n])=>n.toLowerCase().startsWith(t)); return l.length===1?l[0][1]:null; };
const link=(a,b,x,key)=>{ const ops=linkOps(M.items,a,b,x); return ops.length>0&&commit(ops,key||'link'+Date.now()); };
/* players don't know about a new person or faction until you say so */
function make(k,x={},key){ const id=store.newId(store.room()), nth=[...M.items.values()].filter(i=>i.k===k).length; const it={id,k,un:1,p:[[0,0]],...(k==='session'?{no:Math.max(0,...sessionsOf(M.items).map(s=>s.no||0))+1}:{gm:1}),...(k==='faction'?{c:BRIGHT[nth%BRIGHT.length],ft:'other'}:{}),...x}; return commit([[id,it]],key||'make'+id)?id:null; }

/* One list of ties on a page: rows, and a box to add another. */
let tieOpen=null;
function tieList(me,kinds,title,o={}){ const L=o.links||new Links(M.items), rows=tiesOf(me.id,L).filter(q=>kinds.includes(q.it.k)); if(player&&!rows.length) return []; const id='add-'+kinds[0];
  const add=()=>{ const v=$(id).value.trim(); if(!v||locked()) return; const m=pickList(kinds,[me.id]), t=findIn(m,v)||only(m,v), key='tie'+Date.now(); if(t) link(me.id,t.id,{},key); else if(['person','faction'].includes(kinds[0])){ const n=make(kinds[0],{n:v},key); if(n){ link(me.id,n,{},key); toast(`Added ${v} to your ${kinds[0]==='person'?'people':'factions'}.`); } } else { toast('No place by that name. Pick it from the list, or on the map.'); return; } panel(); const f=$(id); if(f) f.focus(); };
  const near=rows.sort((a,b)=>(b.it.k==='district')-(a.it.k==='district')||shown(a.it).localeCompare(shown(b.it)));
  return [h('h2',{},title),h('div',{class:'list ties'},near.map(({it,l})=>{ const open=!player&&tieOpen===me.id+it.id; return h('div',{class:open?'tie open':'tie'},h('div',{class:'tierow'},h('button',{onclick:()=>goTo(it)},it.k==='faction'?swatch(it.c):null,h('span',{},shown(it),(l.r||it.k==='person'&&seenAs(it).r)&&h('small',{},plainOf(l.r||seenAs(it).r))),!player&&l.gm?h('small',{class:'gm'},'Secret'):null),!player&&h('button',{class:'more','aria-label':'Change the link to '+shown(it),'aria-expanded':open,onclick(){ tieOpen=open?null:me.id+it.id; panel(); }},'Edit')),
      open&&h('div',{class:'tieedit'},h('label',{},h('span',{},'Role or Tie'),h('input',{id:'f-tie',value:l.r||'',placeholder:o.hint||'Owns it, lives here, works for…',maxLength:120,oninput:e=>link(me.id,it.id,{r:e.target.value},'tier'+me.id+it.id)})),fTick('tie-gm','Hide from Players',l.gm,v=>{ link(me.id,it.id,{gm:v?1:0}); panel(); }),h('div',{class:'row'},h('button',{class:'line danger',onclick(){ tieOpen=null; link(me.id,it.id,null); panel(); }},'Remove Link')))); })),
    !player&&h('div',{class:'addrow'},h('input',{id,list:id+'-l','aria-label':'Add to '+title,placeholder:o.add||'Add a name',autocomplete:'off',onkeydown:e=>{ if(e.key==='Enter'){ e.preventDefault(); e.stopPropagation(); add(); } }}),h('datalist',{id:id+'-l'},[...pickList(kinds,[me.id,...rows.map(q=>q.it.id)]).keys()].map(n=>h('option',{value:n}))),h('button',{class:'line',onclick:add},'Add')),
    !player&&kinds.includes('pin')&&h('div',{class:'row'},h('button',{class:'line',onclick(){ linkFrom=me.id; mode='link'; hint(); redraw(); }},'Pick on the Map'))].filter(Boolean); }
let linkFrom=null;
function linkAt(px,py){ const l=hits(px,py).filter(q=>typeof q==='string').map(q=>M.items.get(q)).filter(i=>i&&PLACES.includes(i.k)&&i.id!==linkFrom), had=new Set(new Links(M.items).of(linkFrom).map(q=>q.it.id)), t=l.find(i=>!had.has(i.id)); if(!t){ toast(l.length?`Already linked to ${shown(l[0])}.`:'Click a place or an area.'); return; } if(link(linkFrom,t.id,{})){ toast(`Linked to ${shown(t)}.`); panel(); redraw(); } }

function bookPanel(){ const it=book.id&&M.items.get(book.id); if(book.id&&(!it||!known(it))) book.id=null; if(book.id) return it.k==='session'?sessionPage(it):whoPage(it);
  const out=[h('h1',{},'Dossiers'),h('div',{class:'tabs',role:'group','aria-label':'Show'},TABS.map(([k,t])=>h('button',{'aria-pressed':book.tab===k,onclick(){ book.tab=k; book.q=''; panel(); redraw(); }},t)))], k=book.tab;
  if(k==='session'){ const S=sessionsOf(M.items).filter(known); if(!player) out.push(h('div',{class:'row'},h('button',{class:'main',onclick(){ if(locked()) return; const id=make('session',{on:new Date().toLocaleDateString('en-CA')}); if(id) openBook(id); }},'New Session')));
    out.push(S.length?h('div',{class:'list'},S.map(s=>{ const n=eventsOf(M.items,s.id).filter(known).length; return h('button',{class:'line2',onclick:()=>openBook(s.id)},h('span',{},sessionTitle(s),h('small',{},[s.on&&dayOf(s.on),n&&n+(n===1?' event':' events'),!player&&s.gm&&'hidden from players'].filter(Boolean).join(', ')))); })):h('p',{},player?'Nothing here yet.':'Start one for each game. Events you log in it show up on the map as numbered markers.')); return out; }
  const L=new Links(M.items), what=k==='person'?'person':'faction', F=folderList(k,{q:()=>book.q,none:player?'Nothing here yet.':k==='person'?'Nobody yet. Add the people your players will meet.':'None yet. Add the gangs, families and offices that pull the strings.',
    items:q=>[...M.items.values()].filter(i=>i.k===k&&known(i)&&(!q||(searchText(i)+' '+tiesOf(i.id,L).filter(z=>z.it.k==='faction'||isDist(z.it.k)).map(z=>nameIn(z.it)).join(' ')).toLowerCase().includes(q))).sort((a,b)=>(nameIn(a)||'~').localeCompare(nameIn(b)||'~')),
    row:i=>{ const T=tiesOf(i.id,L), f=T.filter(z=>z.it.k==='faction'), sub=k==='person'?plainOf(seenAs(i).r)||f.map(z=>nameIn(z.it)).join(', '):[groupBy(k)!=='type'&&FACTIONS[seenAs(i).ft||'other']||'',n_(T.filter(z=>z.it.k==='person').length,'person','people'),n_(T.filter(z=>PLACES.includes(z.it.k)).length,'place','places')].filter(Boolean).join(', '); return {sub,dot:k==='faction'?swatch(i.c):f.length?swatch((f.find(z=>!z.l.gm)||f[0]).it.c):h('i',{class:'dot walk'})}; }});
  if(!player){ const add=()=>{ const v=$('new-who').value.trim(); if(!v||locked()) return; const same=[...M.items.values()].find(i=>i.k===k&&(i.n||'').toLowerCase()===v.toLowerCase()); if(same){ toast(`${same.n} is already here.`); openBook(same.id); return; } const id=make(k,{n:v}); if(id) openBook(id); }; out.push(h('div',{class:'addrow'},h('input',{id:'new-who','aria-label':'New '+what,placeholder:'New '+what+'’s name',maxLength:120,autocomplete:'off',onkeydown:e=>{ if(e.key==='Enter'){ e.preventDefault(); add(); } }}),h('button',{class:'main',onclick:add},'Add'))); }
  out.push(h('label',{},h('span',{},'Find'),h('input',{id:'f-who',value:book.q,placeholder:k==='person'?'Name, role, faction or ward':'Name, type or ward',autocomplete:'off',oninput(e){ book.q=e.target.value; F.draw(); }})),...F.out); return out; }
const n_=(n,a,b)=>n?n+' '+(n===1?a:b):'';
const dayOf=d=>{ const t=new Date(d+'T12:00'); return isNaN(t)?d:t.toLocaleDateString(undefined,{day:'numeric',month:'long',year:'numeric'}); };
const backTo=(t,f)=>h('button',{class:'back',onclick:f},'‹ '+t);

/* the portrait players have of an alter ego: in their copy it comes with the map, and in Player View it's fetched */
function facePic(it){ const a=aliasOf(it), pic=src=>h('img',{class:'facepic',src,alt:'Portrait of '+nameIn(it)}); if(it.im) return pic(it.im); if(!a||!a.p||!site) return null; const i=pic(''); i.hidden=true; site.picture(a.p).then(s=>{ if(s){ i.src=s; i.hidden=false; } }).catch(e=>console.error(e)); return i; }
function whoPage(it){ const L=new Links(M.items), id=it.id, P=it.k==='person', out=[backTo(P?'All People':'All Factions',()=>{ book.id=null; panel(); redraw(); })], lit=litItems();
  if(player) out.push(facePic(it),h('h1',{},nameIn(it)||'(no name)'),seenAs(it).r&&h('p',{},rich(seenAs(it).r)),seenAs(it).stt&&h('p',{},STATUS[seenAs(it).stt]),it.pn&&h('p',{class:'read'},rich(it.pn)));
  else out.push(h('div',{class:'headrow'},h('h1',{},it.n||(P?'New Person':'New Faction')),loreBtn(it),starBtn('item',id,it.n||'(no name)')),fText(it,'n','Name'),...(P?[fText(it,'r','Role'),fPick('stt','Status',Object.entries(STATUS),it.stt||'',v=>edit(id,{stt:v||undefined}))]:[fPick('ft','Type',Object.entries(FACTIONS),it.ft||'other',v=>edit(id,{ft:v})),fColor(it,BRIGHT)]));
  if(lit.some(q=>q.far)) out.push(h('p',{},'Solid places are theirs. Hollow ones belong to their people.'));
  out.push(...tieList(it,P?['faction']:['person'],P?'Belongs to':'People',{links:L,hint:P?'Boss, lieutenant, on the payroll…':'Boss, lieutenant, on the payroll…',add:P?'Add a faction':'Add a person'}),...tieList(it,PLACES,'Places',{links:L,add:'Add a place'}),...tieList(it,P?['person']:['faction'],P?'Connected to':'Other Factions',{links:L,hint:P?'Sister, rival, old partner…':'Ally, rival, owes them…',add:P?'Add a person':'Add a faction'}),...sceneList(it,L));
  if(!player) out.push(h('h2',{},'Notes'),aliasOf(it)&&h('p',{class:'gm'},`Alter Ego: players know ${P?'them':'it'} only as “${aliasOf(it).n}”, with the role and ties picked in Campaign.`),fText(it,'pn','Players Can See',3),fText(it,'notes','GM Only',5),folderField(it,it.k),fTick('gm','Hide from Players',it.gm,v=>edit(id,{gm:v?1:undefined})),h('div',{class:'row'},h('button',{class:'line danger',onclick(){ if(commit([[id,null]])){ lore([id]); book.id=null; panel(); redraw(); toast('Deleted. Undo brings it back.'); } }},'Delete')));
  return out.filter(Boolean); }
/* what has happened to a person, a faction or a place, newest first */
function sceneList(it,L){ const E=tiesOf(it.id,L).map(q=>q.it).filter(i=>i.k==='event'||i.k==='session'), no=i=>{ const s=i.k==='session'?i:M.items.get(i.ses); return s?s.no||0:0; }; if(!E.length) return []; E.sort((a,b)=>no(b)-no(a)||(b.ix||0)-(a.ix||0));
  return [h('h2',{},it.k==='person'||it.k==='faction'?'Seen in':'Events'),h('div',{class:'list'},E.map(i=>h('button',{class:'line2',onclick:()=>goTo(i)},h('i',{class:'mark'},String(no(i)||'')),h('span',{},shown(i)))))]; }

function sessionPage(s){ const id=s.id, L=new Links(M.items), E=eventsOf(M.items,id).filter(known), out=[backTo('All Sessions',()=>{ book.id=null; panel(); redraw(); }),h('h1',{},sessionTitle(s))];
  if(player) out.push(h('p',{},[s.on&&dayOf(s.on),s.day].filter(Boolean).join('. ')),s.pn&&h('p',{class:'read'},rich(s.pn)));
  else out.push(fText(s,'n','Title'),h('div',{class:'pair'},h('label',{},h('span',{},'Number'),h('input',{type:'number',id:'f-no',min:0,max:9999,value:s.no??'',oninput:e=>edit(id,{no:e.target.value===''?undefined:clamp(Math.round(+e.target.value),0,9999)},'no')})),h('label',{},h('span',{},'Played on'),h('input',{type:'date',id:'f-on',value:s.on||'',onchange:e=>edit(id,{on:e.target.value||undefined},'on')}))),fText(s,'day','Date in the City'),fText(s,'pn','Recap for Players',5));
  out.push(h('h2',{},'Events')); if(!E.length) out.push(h('p',{},player?'None yet.':'Log what happened and where. Markers join up in order on the map.'));
  else out.push(h('div',{class:'list'},E.map((e,i)=>h('div',{class:'tierow'},h('button',{onclick:()=>openEvent(e)},h('i',{class:'mark'},String(i+1)),h('span',{},eventTitle(e),(e.un||e.at)&&h('small',{},[e.at,e.un&&'not on the map'].filter(Boolean).join(', ')))),!player&&h('button',{class:'more',disabled:!i,'aria-label':'Move “'+eventTitle(e)+'” earlier',onclick(){ swapEvents(e,E[i-1]); }},'↑'),!player&&h('button',{class:'more',disabled:i===E.length-1,'aria-label':'Move “'+eventTitle(e)+'” later',onclick(){ swapEvents(e,E[i+1]); }},'↓')))));
  if(!player){ const add=()=>{ const v=$('new-event').value.trim(); if(!v||locked()) return; const n=makeEvent({n:v,ses:id,un:1,p:[[0,0]]}); if(!n) return; placeId=n; placeBack=id; mode='place'; hint(); panel(); redraw();  };
    out.push(h('div',{class:'addrow'},h('input',{id:'new-event','aria-label':'What happened',placeholder:'What happened',maxLength:120,autocomplete:'off',onkeydown:e=>{ if(e.key==='Enter'){ e.preventDefault(); e.stopPropagation(); add(); } }}),h('button',{class:'main',onclick:add},'Add'))); }
  const seen=new Map(); for(const e of E) for(const q of tiesOf(e.id,L)) if(q.it.k==='person'||q.it.k==='faction') seen.set(q.it.id,q.it); const own=new Set(tiesOf(id,L).map(q=>q.it.id)), extra=[...seen.values()].filter(i=>!own.has(i.id));
  if(extra.length) out.push(h('h2',{},'In These Events'),h('div',{class:'list'},extra.sort((a,b)=>shown(a).localeCompare(shown(b))).map(i=>h('button',{class:'line2',onclick:()=>openBook(i.id)},i.k==='faction'?swatch(i.c):null,h('span',{},shown(i),seenAs(i).r&&h('small',{},plainOf(seenAs(i).r)))))));
  out.push(...tieList(s,['person'],extra.length?'Also Appeared':'Who Appeared',{links:L,hint:'Met them, hired them…',add:'Add a person'}));
  if(!player) out.push(h('h2',{},'GM Only'),fText(s,'notes','Plans, Clues and Loose Ends',6),fTick('gm','Hide from Players',s.gm,v=>{ edit(id,{gm:v?1:undefined}); redraw(); }));
  out.push(h('div',{class:'row'},h('button',{class:'line',onclick:()=>saveFile(slug()+'-session-'+(s.no||0)+'.txt',recap(s))},'Save Players’ Recap'),!player&&h('button',{class:'line danger',onclick(){ const all=eventsOf(M.items,id); if(commit([[id,null],...all.map(e=>[e.id,null])])){ book.id=null; panel(); redraw(); toast(all.length?`Deleted, with its ${n_(all.length,'event','events')}. Undo brings it back.`:'Deleted. Undo brings it back.'); } }},'Delete')));
  return out.filter(Boolean); }
/* text for handing out: only what players may know */
function recap(s){ const E=eventsOf(M.items,s.id).filter(e=>!e.gm); return [sessionTitle(s),[s.on&&dayOf(s.on),s.day].filter(Boolean).join('. '),'',plainOf(s.pn),...(E.length?['','What happened',...E.map((e,i)=>{ const p=new Links(M.items).of(e.id).find(q=>PLACES.includes(q.it.k)&&!q.l.gm&&!q.it.gm&&!q.it.gp); return `${i+1}. ${eventTitle(e)}${p?` (${shown(p.it)})`:''}${e.at?', '+e.at:''}${e.pn?'\n   '+plainOf(e.pn):''}`; })]:[])].join('\n').replace(/\n{3,}/g,'\n\n').trim()+'\n'; }
let placeBack=null;
const swapEvents=(a,b)=>{ if(commit([[a.id,{...a,ix:b.ix||0}],[b.id,{...b,ix:a.ix||0}]])){ panel(); redraw(); } };
const openEvent=e=>{ if(e.un&&!player){ select([e.id]); return; } if(e.un) return; select([e.id]); flyTo({x:e.p[0][0],y:e.p[0][1],s:Math.max(cam.s,.2)}); };
/* the session new events go into: the open one, else the latest, else a first one */
function sessionNow(key){ const o=book&&book.id&&M.items.get(book.id); if(o&&o.k==='session') return o.id; const l=sessionsOf(M.items)[0]; return l?l.id:make('session',{on:new Date().toLocaleDateString('en-CA')},key); }
function makeEvent(x,key){ key=key||'event'+Date.now(); const ses=x.ses||sessionNow(key); if(!ses) return null; const id=store.newId(store.room()), E=eventsOf(M.items,ses); return commit([[id,{id,k:'event',ses,ix:E.length?(E[E.length-1].ix||0)+1:1,...x}]],key)?id:null; }
/* an event dropped on or right beside a place is linked to it */
function placeNear(p){ let b=null, bd=1e9; for(const i of M.items.values()){ if(i.un||!['pin','building','station'].includes(i.k)||i.pt==='town') continue; const d=i.k==='building'?(inItem(p[0],p[1],i)?0:1e9):dist(p,i.p[0]); if(d<Math.min(60,Math.max(25,18/cam.s))&&d<bd){ bd=d; b=i; } } return b; }
function logHere(place){ if(locked()) return; const p=spotOf(place), key='event'+Date.now(), id=makeEvent({p:[[r1(p[0]),r1(p[1])]],lk:[{t:place.id}]},key); if(!id) return; select([id]); const f=$('f-n'); if(f) f.focus(); }
function eventPanel(it){ const id=it.id, L=new Links(M.items), s=M.items.get(it.ses), out=[s&&known(s)&&backTo(sessionTitle(s),()=>openBook(s.id))];
  if(player) return [...out,h('h1',{},eventTitle(it)),it.at&&h('p',{},it.at),it.pn&&h('p',{class:'read'},rich(it.pn)),...tieList(it,PLACES,'Where',{links:L}),...tieList(it,['person'],'People',{links:L}),...tieList(it,['faction'],'Factions',{links:L})].filter(Boolean);
  out.push(h('h1',{},'Event'),fText(it,'n','What happened'),h('div',{class:'pair'},fText(it,'at','When'),fPick('ses','Session',sessionsOf(M.items).map(q=>[q.id,sessionTitle(q)]),it.ses,v=>{ const E=eventsOf(M.items,v); edit(id,{ses:v,ix:E.length?(E[E.length-1].ix||0)+1:1}); panel(); redraw(); })),
    ...tieList(it,['person'],'People',{links:L,add:'Add a person',hint:'Got away, was hurt…'}),...tieList(it,['faction'],'Factions',{links:L,add:'Add a faction'}),...tieList(it,PLACES,'Where',{links:L,add:'Add a place'}),
    h('h2',{},'Notes'),fText(it,'pn','Players Can See',3),fText(it,'notes','GM Only',3),fTick('gm','Hide from Players',it.gm,v=>{ edit(id,{gm:v?1:undefined}); redraw(); }),
    h('div',{class:'row'},h('button',{class:'line',onclick(){ placeId=id; placeBack=null; mode='place'; hint(); }},it.un?'Put on the Map':'Move It'),!it.un&&h('button',{class:'line',onclick(){ edit(id,{un:1}); panel(); redraw(); }},'Take off Map'),h('button',{class:'line danger',onclick(){ const back=it.ses; removeSel(); if(M.items.has(back)&&book) openBook(back); }},'Delete')));
  return out.filter(Boolean); }
/* on a place's own panel */
const some=(L,none)=>L.length?L.slice(0,3).join(', ')+(L.length>3?` and ${L.length-3} more`:''):none;
function tieSections(it){ if(!PLACES.includes(it.k)||it.pt==='town') return []; const L=new Links(M.items), T=tiesOf(it.id,L), of=k=>T.filter(q=>q.it.k===k).map(q=>shown(q.it)).sort(), E=sceneList(it,L), n=T.filter(q=>['event','session'].includes(q.it.k)).length;
  return [sec('people','People',some(of('person'),'None yet'),()=>tieList(it,['person'],'People',{links:L,add:'Add a person',hint:'Owner, regular, works here…'}).slice(1)),sec('factions','Factions',some(of('faction'),'None yet'),()=>tieList(it,['faction'],'Factions',{links:L,add:'Add a faction',hint:'Owns it, meets here…'}).slice(1)),
    sec('events','Events',n?n+' logged':'None yet',()=>[...E.slice(1),h('div',{class:'row'},h('button',{class:'line',onclick:()=>logHere(it)},'Log an Event Here'))])]; }
function placeTies(it){ if(!PLACES.includes(it.k)||it.pt==='town') return []; const L=new Links(M.items); return [...tieList(it,['person'],'People',{links:L,add:'Add a person',hint:'Owner, regular, works here…'}),...tieList(it,['faction'],'Factions',{links:L,add:'Add a faction',hint:'Owns it, meets here…'}),...sceneList(it,L),!player&&h('div',{class:'row'},h('button',{class:'line',onclick:()=>logHere(it)},'Log an event here'))].filter(Boolean); }

/* ---------- measuring ---------- */
const TRAFFIC=[['.8','Empty streets'],['1','Ordinary day'],['1.9','Rush hour']];
let ruler=[], road=null, drive=null, pace={rank:5,traffic:'1',...(local.get('pace')||{})};
function rulerPut(p){ ruler=[...ruler,p]; rulerRun(); }
function rulerRun(){ road=null; if(ruler.length>1){ drive=drive||new Drive(M.items); const L=[]; for(let i=1;i<ruler.length;i++) L.push(drive.route(ruler[i-1],ruler[i])); road=L.every(Boolean)?{p:L.map(q=>q.p),m:L.reduce((a,q)=>a+q.m,0),min:L.reduce((a,q)=>a+q.min,0)}:null; } panel(); redraw(); }
const rulerLen=()=>ruler.slice(1).reduce((a,p,i)=>a+dist(ruler[i],p),0);
function drawRuler(){ if(mode!=='measure'||!ruler.length) return; const line=(p,c,w,d)=>{ g.beginPath(); p.forEach((q,i)=>i?g.lineTo(sx(q[0]),sy(q[1])):g.moveTo(sx(q[0]),sy(q[1]))); g.setLineDash([]); g.strokeStyle='#0c0f10'; g.lineWidth=w+3; g.stroke(); g.setLineDash(d||[]); g.strokeStyle=c; g.lineWidth=w; g.stroke(); g.setLineDash([]); };
  g.lineJoin='round'; g.lineCap='round'; if(road) for(const p of road.p) line(p,INK.event,4); const pts=mouse&&ruler.length?[...ruler,mouse]:ruler; if(ruler.length>1) line(ruler,'#fff',2,[7,7]); if(mouse&&!drag){ g.globalAlpha=.55; line([ruler[ruler.length-1],mouse],'#fff',1.6,[4,6]); g.globalAlpha=1; }
  ruler.forEach((q,i)=>knob(sx(q[0]),sy(q[1]),6,i?'#fff':INK.event)); g.font="600 15px 'Barlow Condensed',sans-serif"; g.textAlign='center'; g.textBaseline='middle'; for(let i=1;i<pts.length;i++){ if(i>=ruler.length&&drag) break; const a=pts[i-1], b=pts[i]; if(dist(a,b)*cam.s<50) continue; const t=length(dist(a,b)), x=(sx(a[0])+sx(b[0]))/2, y=(sy(a[1])+sy(b[1]))/2-12; g.strokeStyle='#0c0f10'; g.lineWidth=4; g.strokeText(t,x,y); g.fillStyle='#fff'; g.fillText(t,x,y); } }
const spell=m=>m<1/6?Math.max(1,Math.round(m*60))+' seconds':m<1.5?Math.round(m*60)+' seconds':mins(m);
function measurePanel(){ const out=[h('h1',{},'Measure')], n=ruler.length, d=rulerLen(), way=(t,v,s)=>h('div',{class:'way'},h('span',{},t,s&&h('small',{},s)),h('b',{},v)), save=()=>{ local.set('pace',pace); panel(); };
  if(n<2){ out.push(h('p',{},n?'Click where it ends. Keep clicking to add stops.':'Click where it starts.')); return out; }
  const mph=RANK_MPH[pace.rank], kph=mph*1.609, on=road&&road.m, foot=road?Math.max(d,road.m):null, T=(()=>{ const N=new Network(M.items,visible); let m=0, r=[]; for(let i=1;i<n;i++){ const t=N.trip(ruler[i-1],ruler[i]); if(!t.legs.some(l=>l.line)) return null; m+=t.min; r.push(...t.legs.filter(l=>l.line).map(l=>l.line.n||'a line')); } return {m,r:[...new Set(r)]}; })();
  out.push(h('p',{class:'big'},length(d)+' in a straight line'),
    road?way('Driving',spell(road.min*pace.traffic),length(on)+' by road'):way('Driving','No way through','The roads don’t connect these points'),
    road&&way('Lights and siren',spell(road.min*.55),'Ignores traffic'),
    foot&&way('On foot',spell(foot/WALK),'Along the streets'),foot&&way('Running',spell(foot/(WALK*2.4)),'A fit person who can keep it up'),
    T&&T.m<foot/WALK&&way('Transit',spell(T.m),T.r.join(', then ')),way('Flying',spell(d/1000/kph*60),`Rank ${pace.rank}, ${M.units==='km'?Math.round(kph)+' km/h':mph+' mph'}, straight there`),
    h('div',{class:'pair'},fPick('traffic','Traffic',TRAFFIC,pace.traffic,v=>{ pace.traffic=v; save(); }),fPick('rank','Flight or Speed Rank',RANK_MPH.map((v,i)=>[String(i),i+': '+(M.units==='km'?Math.round(v*1.609)+' km/h':v+' mph')]),String(pace.rank),v=>{ pace.rank=+v; save(); })),
    h('p',{},'Times are estimates from the road types on your map.'),h('div',{class:'row'},h('button',{class:'line',onclick(){ ruler=ruler.slice(0,-1); rulerRun(); }},'Remove Last Point'),h('button',{class:'line',onclick(){ ruler=[]; rulerRun(); }},'Start Again')));
  return out.filter(Boolean); }

/* ---------- transit ---------- */
const net={n:5,hub:'',tm:'metro',st:'raised',seed:1,...(local.get('net')||{})}, LINES=['Red','Gold','Green','Blue','Olive','Violet','Orange','Gray'];
const visible=i=>!secret(i), lines=()=>[...M.items.values()].filter(i=>isLine(i)&&visible(i)).sort((a,b)=>(a.n||'~').localeCompare(b.n||'~')), stops=l=>stopsOn(l,M.items).filter(s=>visible(s.it)), mins=v=>v<1.5?'1 minute':v<90?Math.round(v)+' minutes':(Math.floor(v/60)+' h '+Math.round(v%60)+' min');
function openBoard(on){ if(on&&book) closeBook(); board=on; $('board').setAttribute('aria-pressed',on); trip=null; if(on){ setTool('select'); listing=null; select([]); if(levelOf(cam.s)!==0&&lines().length) flyTo(fit([...cityItems(),...lines().filter(l=>l.k==='metro')])); filterBar(); } else { panel(); redraw(); } }
const swatch=c=>h('i',{class:'dot',style:'background:'+(c||'#8fa9ad')});
/* everywhere a trip can start or end, by name */
function spots(){ const m=new Map(), rank={station:0,pin:1,building:1,park:1,hood:2,district:3}; for(const i of [...M.items.values()].filter(i=>i.n&&!i.un&&visible(i)&&i.k in rank&&i.pt!=='town').sort((a,b)=>rank[a.k]-rank[b.k])) m.set(m.has(i.n)?`${i.n} (${(isDist(i.k)?word(i.k):KINDS[i.k].label).toLowerCase()})`:i.n,i); return m; }
const spotOf=i=>KINDS[i.k].shape==='area'?middle(i):i.p[0];
function findTrip(all){ const f=q=>{ const t=q.trim().toLowerCase(); if(!t) return null; for(const [n,i] of all) if(n.toLowerCase()===t) return i; for(const [n,i] of all) if(n.toLowerCase().startsWith(t)) return i; return null; }, a=f(ends[0]),b=f(ends[1]); trip=null; if(a&&b&&a!==b){ const N=new Network(M.items,visible), A=spotOf(a),B=spotOf(b), r=N.trip(A,B); let at=A; r.draw=[]; for(const l of r.legs){ if(l.line){ const q=N.lines.find(z=>z.l===l.line); for(let i=1;i<l.ids.length;i++){ const [u,v]=[l.ids[i-1],l.ids[i]]; if(q.loop&&Math.abs(u-v)>q.L/2){ const lo=Math.min(u,v),hi=Math.max(u,v); r.draw.push({c:l.line.c||'#8fa9ad',p:stretch(path(l.line),0,lo)},{c:l.line.c||'#8fa9ad',p:stretch(path(l.line),hi,q.L)}); } else r.draw.push({c:l.line.c||'#8fa9ad',p:stretch(path(l.line),u,v)}); } at=l.to.p[0]; } else { const to=l.to?l.to.p[0]:B; r.draw.push({p:[at,to]}); at=to; } } r.draw=r.draw.filter(d=>d.p.length>1); trip={a,b,res:r}; } redraw(); }
function boardPanel(){ const out=[], L=lines(), all=spots(), res=h('div',{class:'trip'}); const show_=()=>{ findTrip(all); if(!trip){ res.replaceChildren(...(ends[0].trim()&&ends[1].trim()?[h('p',{},'Pick two places from the list as you type.')]:[])); return; } const r=trip.res, rides=r.legs.filter(l=>l.line);
      res.replaceChildren(h('p',{class:'big'},'About '+mins(r.min)),...(rides.length?[]:[h('p',{},L.length?'Walking is quickest.':'There are no lines yet, so this is on foot.')]),h('ol',{},r.legs.map(l=>l.line?h('li',{},swatch(l.line.c),h('span',{},`${l.line.n||'Unnamed line'} from ${l.from.n||'the station'} to ${l.to.n||'the station'}`,h('small',{},`${l.n} stop${l.n>1?'s':''}, ${mins(l.min)}, plus about ${mins(l.wait)} waiting`))):h('li',{},h('i',{class:'dot walk'}),h('span',{},`Walk to ${l.to?l.to.n||'the station':trip.b.n}`,h('small',{},mins(l.walk))))))); };
  out.push(h('h1',{},'Transit')); const names=h('datalist',{id:'spots'},[...all.keys()].map(n=>h('option',{value:n})));
  out.push(h('h2',{},'Plan a Trip'),names,...[0,1].map(i=>h('label',{},h('span',{},i?'To':'From'),h('input',{id:'trip-'+i,list:'spots',autocomplete:'off',placeholder:'A station, place or area',value:ends[i],oninput(e){ ends[i]=e.target.value; show_(); }}))),res); setTimeout(show_);
  const under=l=>{ const q=path(l), m=stretch(q,0,pathLen(q)/2).pop(); return L.some(o=>o!==l&&o.k==='metro'&&along(path(o),...m).d<80); }; out.push(h('h2',{},'Lines')); if(L.length) out.push(h('div',{class:'list'},L.map(l=>{ const s=stops(l), sv=serviceOf(l); return h('button',{class:'line2',onclick:()=>{ setTool('select'); select([l.id]); flyTo(fit([l])); }},swatch(l.c),h('span',{},l.n||'Unnamed '+sv.label.toLowerCase(),h('small',{},s.length?`${length(pathLen(path(l)))}, ${s.length} stop${s.length>1?'s':''}, every ${everyOf(l)} min`:l.k==='metro'&&under(l)?'Track used by another line':'No stops yet'))); }))); else out.push(h('p',{},player?'No lines to show.':'No lines yet. Draw one, or have some suggested below.'));
  if(player) return out;
  out.push(h('div',{class:'row'},h('button',{class:'line',onclick:()=>setTool('metro')},'Draw a Line'),h('button',{class:'line',onclick:()=>setTool('station')},'Add a Station')));
  const bare=L.filter(l=>!stops(l).length&&(l.k==='ferry'||pathLen(path(l))>1200&&!under(l))); if(bare.length) out.push(h('div',{class:'row'},h('button',{class:'line',onclick(){ const key='bare'+Date.now(); for(const l of bare) placeStations(l,key); panel(); }},`Add Stops to ${bare.length===1?'the Empty Line':bare.length+' Empty Lines'}`)));
  const areas=[...M.items.values()].filter(i=>i.k==='district'&&i.n&&!i.sb), mine=[...M.items.values()].filter(i=>i.by==='~net'&&(i.tm||'metro')===net.tm), keep=()=>local.set('net',net), hub=areas.some(a=>a.id===net.hub)?net.hub:'', auto=areas.length>1?defaultHub([...M.items.values()].filter(i=>i.k==='district')):null;
  out.push(h('h2',{},'Suggest Lines')); if(areas.length<2) return out.concat(h('p',{},'Draw and name at least two areas first.'));
  const count=h('b',{style:'font-weight:500'},net.n+''); out.push(h('div',{class:'pair'},fPick('net-tm','Service',Object.entries(SERVICES).map(([k,v])=>[k,v.label]),net.tm,v=>{ net.tm=v; if(v==='bus'||v==='tram') net.st=''; keep(); panel(); }),fPick('net-st','Level',[['raised','Elevated'],['tunnel','Underground'],['','On the ground']],net.st,v=>{ net.st=v; keep(); })),
    fPick('net-hub','Hub',[['','Pick for me'+(auto&&auto.n?': '+auto.n:'')],...areas.map(a=>[a.id,a.n])],hub,v=>{ net.hub=v; keep(); }),h('label',{},h('span',{},'Lines',count),h('input',{type:'range',id:'f-net-n',min:1,max:12,step:1,value:net.n,oninput(e){ net.n=+e.target.value; count.textContent=net.n; keep(); }})),
    h('p',{},'Lines follow your main roads and bridges and try to reach every area. Any line you change is yours and stays; the rest are swapped out when you try again.'),h('div',{class:'row'},h('button',{class:mine.length?'line':'main',onclick(){ if(mine.length) net.seed++; keep(); suggestLines(); }},mine.length?'Try Different Lines':'Suggest Lines'),mine.length>0&&h('button',{class:'line',onclick(){ commit(mine.flatMap(l=>[[l.id,null],...streetsOf(l.id).map(s=>[s.id,null])])); panel(); }},'Clear them')));
  return out; }
function suggestLines(){ if(locked()) return; const old=[...M.items.values()].filter(i=>i.by==='~net'&&(i.tm||'metro')===net.tm), gone=old.flatMap(l=>[[l.id,null],...streetsOf(l.id).map(s=>[s.id,null])]), work=new Map(M.items); gone.forEach(([id])=>work.delete(id));
  const taken=new Set([...work.values()].filter(isLine).map(l=>l.c)), order=BRIGHT.map((c,i)=>i).sort((a,b)=>taken.has(BRIGHT[a])-taken.has(BRIGHT[b])), what=net.tm==='bus'?'Route':net.tm==='commuter'?'Branch':'Line', bus=net.tm==='bus'||net.tm==='tram';
  const l=suggestNetwork(work,M.ground,{...net,colors:order.map(i=>BRIGHT[i]),names:order.map((i,n)=>bus?'Route '+(n+1):LINES[i]+' '+what)}); if(!l.length){ toast('No room for a line here.'); return; } const ids=store.newIds(l), key='net'+Date.now(), put=l.map((q,i)=>({id:ids[i],...q})); put.forEach(q=>work.set(q.id,q)); const all=[], name=stationNamer(work); let n=0;
  for(const q of put) for(const s of suggestStations(q,work,serviceOf(q).gap,name,M.ground)){ work.set('+'+n++,{...s,id:'+'+n}); all.push(s); } const sid=store.newIds(all); commit([...gone,...put.map(q=>[q.id,q]),...all.map((s,i)=>[sid[i],{id:sid[i],...s}])],key); trip=null; select([]); flyTo(fit(put)); toast(`${put.length} line${put.length>1?'s':''} and ${all.length} stations. Click any of them to change it.`); }
/* fresh stops for one line; the ones someone has touched stay */
function placeStations(l,key,keep){ const all=streetsOf(l.id), work=new Map(M.items), stay=[]; all.forEach(o=>work.delete(o.id));
  /* keep: only the line moved, so a stop that is still on it, or close by, stays and keeps its name */
  if(keep) for(const o of all){ const q=along(path(l),...o.p[0]); if(q.d>120) continue; const p=q.d<3?o.p:[[r1(q.x),r1(q.y)]]; if(q.d>REACH&&stay.some(z=>dist(z.p[0],p[0])<300)) continue; const z=p===o.p?o:{...o,p}; stay.push(z); work.set(o.id,z); } const old=all.filter(o=>!stay.some(z=>z.id===o.id)), shift=stay.filter(z=>M.items.get(z.id)!==z).map(z=>[z.id,z]);
  const s=suggestStations(l,work,l.gap||serviceOf(l).gap||1e9,stationNamer(work),M.ground), ids=store.newIds(s); return commit([...old.map(o=>[o.id,null]),...shift,...s.map((q,i)=>[ids[i],{id:ids[i],...q}])],key||'stops'+Date.now()); }
/* when a line moves, its stops go with it */
/* a station's marker sits where its platforms do: on the track, and off a tight curve */
function settleStations(list,key){ const lines=list.flatMap(([id,v])=>v&&v.k==='metro'&&isTrain(v)?[v]:[]), near=s=>list.some(q=>q[0]===s.id)||lines.some(l=>boxHit(box(l),box(s),120)&&along(path(l),...s.p[0]).d<=REACH), T=[...M.items.values()].filter(s=>s.k==='station'&&!s.un&&near(s)); if(!T.length) return;
  for(let i=0;i<3;i++){ const L=R.lookup(M).stops, ops=T.flatMap(q=>{ const s=M.items.get(q.id), A=s&&L.get(s.id); return A&&A.decks.length&&dist([A.x,A.y],s.p[0])>1.5?[[s.id,{...s,p:[[r1(A.x),r1(A.y)]]}]]:[]; }); if(!ops.length||!commit(ops,key,true)) return; } }
/* the track a station being dragged is close to */
const onTrack=(it,p)=>{ let b=null; for(const l of M.items.values()) if(isLine(l)&&!l.un&&serves(l,it)&&boxHit(box(l),[...p,...p],70)){ const q=along(path(l),...p); if(q.d<=70&&(!b||q.d<b.d)) b=q; } return b?[r1(b.x),r1(b.y)]:p; };
function carryStations(moved,key){ const ops=[]; for(const [was,now] of moved){ if(streetsOf(now.id).length) placeStations(now,key,true); for(const s of M.items.values()){ if(s.k!=='station'||s.by===now.id) continue; const p=s.p[0]; if(along(path(was),...p).d>REACH) continue; const q=along(path(now),...p); if(q.d>REACH&&q.d<4000&&!linesAt(s,M.items).length) ops.push([s.id,{...s,p:[[r1(q.x),r1(q.y)]]}]); } } if(ops.length) commit(ops,key); }
function stopStrip(l){ const s=stops(l); return [h('h2',{},s.length?'Stops, End to End':'Stops'),s.length?h('div',{class:'strip',style:'--c:'+(l.c||'#8fa9ad')},s.map(q=>{ const o=linesAt(q.it,M.items).filter(z=>z.id!==l.id&&visible(z)); return h('button',{onclick:()=>goTo(q.it)},h('span',{},q.it.n||'(no name)'),o.map(z=>h('i',{class:'dot',title:z.n||'',style:'background:'+(z.c||'#8fa9ad')}))); })):h('p',{},'No stops yet.')]; }
function lineSection(it){ const id=it.id, cur=()=>M.items.get(id), sv=serviceOf(it), n=streetsOf(id).length; let t, t2, was=it; const metro=it.k==='metro'; return [
    it.k!=='ferry'&&!it.s&&fRange(it,'cr','Corner Curve',0,300,10,0,v=>v?length(v)+' radius':'Sharp',()=>{ clearTimeout(t2); t2=setTimeout(()=>{ if(cur()){ carryStations([[was,cur()]],id+'cr'); was=cur(); } },200); }),
    metro&&fPick('tm','Service',Object.entries(SERVICES).map(([k,v])=>[k,v.label]),it.tm||'metro',v=>{ edit(id,{tm:v==='metro'?undefined:v,ev:undefined,kph:undefined,gap:undefined}); panel(); }),
    fRange(it,'ev','Frequency',2,120,1,sv.ev,v=>v+' min'),fRange(it,'kph','Speed',10,120,1,sv.kph,v=>M.units==='km'?v+' km/h':Math.round(v/1.609)+' mph'),
    metro&&fRange(it,'gap','Stop Spacing',250,8000,50,sv.gap,v=>length(v),()=>{ clearTimeout(t); if(streetsOf(id).length) t=setTimeout(()=>{ if(cur()) placeStations(cur(),id+'gap'); },200); }),
    h('div',{class:'row'},h('button',{class:stops(it).length?'line':'main',onclick(){ placeStations(cur()); panel(); }},n?'Space Stops Again':stops(it).length?'Fill in More Stops':'Add Stops'),n>0&&h('button',{class:'line',onclick(){ commit(streetsOf(id).map(s=>[s.id,null])); panel(); }},'Clear them')),
    ...stopStrip(it),h('div',{class:'row'},h('button',{class:'line',onclick(){ board?(select([]),panel()):openBoard(true); }},'All Lines'))].filter(Boolean); }
function stationSection(it){ const l=linesAt(it,M.items).filter(visible), t=l.filter(isTrain), under=t.length>0&&t.every(q=>q.st==='tunnel'), S=t.some(q=>q.st==='tunnel')&&!under?{...EL_STYLES,...SUB_STYLES}:under?SUB_STYLES:EL_STYLES, A=R.lookup(M).stops.get(it.id), own=A&&(A.decks.length?EL_STYLES[A.kind]:SUB_STYLES[A.sub]); return [...(player||!t.length?[]:[fPick('sy','Station Style',[['','Automatic'+(!it.sy&&own?' ('+own.toLowerCase().replace('art deco','Art Deco').replace(/ el$/,' El')+')':'')],...Object.entries(S)],it.sy||'',v=>{ edit(it.id,{sy:v||undefined},'sy'); panel(); })]),h('h2',{},'Lines'),l.length?h('div',{class:'list'},l.map(q=>h('button',{class:'line2',onclick(){ select([q.id]); }},swatch(q.c),h('span',{},q.n||'Unnamed line')))):h('p',{},'None. Put it on a line and it joins that line.')].concat(player?[]:[h('div',{class:'row'},h('button',{class:'line',onclick(){ ends[ends[0]&&!ends[1]?1:0]=it.n||''; openBoard(true); }},'Use in a Trip'))]); }

/* ---------- sheets: start, cities, export ---------- */
function sheet(e,what=''){ const S=$('sheet'); S.dataset.what=what; S.hidden=!e; S.replaceChildren(...(e?[e]:[])); if(e) tips(S); }
$('sheet').addEventListener('pointerdown',e=>{ if(e.target===$('sheet')&&!demo) sheet(null); });
const radio=(name,v,t,on)=>h('label',{class:'tick'},h('input',{type:'radio',name,value:v,id:name+'-'+v,checked:on}),t);
const picked=n=>document.querySelector(`input[name=${n}]:checked`).value;
function startSheet(err){ if(helper){ sheet(h('div',{class:'box'},h('h1',{},'No City Yet'),h('p',{},'The admin hasn’t added one. It will show up here once they do.')),'start'); return; }
 if(!M.items.size){ const s=sampleCity(); M.items=new Map(s.items.map(i=>[i.id,i])); M.ground='land'; R.reset(); cam={x:300,y:-300,s:.1}; redraw(); }
  const go=e=>{ e.preventDefault(); makeCity({name:$('newname').value.trim()||'Untitled city',ground:picked('ground'),units:'mi',join:'avenue'},[]); };
  sheet(h('form',{class:'box',onsubmit:go},h('h1',{},'Map Your City'),h('p',{},err||'Draw it from the whole skyline down to a single block. You decide where everything goes.'),h('label',{},h('span',{},'City Name'),h('input',{id:'newname',autocomplete:'off',maxLength:60})),radio('ground','land','Start with land, and draw the water',true),radio('ground','sea','Start with open water, and draw the islands'),h('div',{class:'row'},h('button',{class:'main'},'Start Drawing')),h('div',{class:'row'},h('button',{type:'button',class:'line',onclick(){ const s=sampleCity(); makeCity(s.meta,s.items); }},'Explore a Sample City'),h('button',{type:'button',class:'line',onclick:()=>$('fileopen').click()},'Open a Backup'),store.maps.length>0&&h('button',{type:'button',class:'line',onclick:()=>store.id&&store.ready?sheet(null):openCity(store.maps[0].id)},'Cancel'))),'start'); }
let sure=null, copying=null, titling=null; const nameOf=m=>m.id===store.id?M.name:m.name;
/* save a new name for any city in the list, open or not */
async function retitle(m,n){ titling=null; n=n.trim().slice(0,80); if(n&&n!==nameOf(m)){ if(m.id===store.id){ M.name=n; m.name=n; saveMeta(); panel(); } else { const was=m.name; m.name=n; try{ await store.rename(m.id,n); }catch(e){ m.name=was; toast('That didn’t rename. Try again.'); } } } if($('sheet').dataset.what==='cities') citiesSheet(); }
function citiesSheet(){ catchUp(); if(swap) return; sheet(h('div',{class:'box'},h('h1',{},'Your Cities'),...store.maps.map(m=>titling===m.id?h('div',{class:'city'},h('input',{id:'f-retitle','aria-label':'City Name',value:nameOf(m)||'',maxLength:80,onkeydown(e){ if(e.key==='Enter') retitle(m,e.target.value); else if(e.key==='Escape'){ e.stopPropagation(); titling=null; citiesSheet(); } }}),h('button',{onclick:()=>retitle(m,$('f-retitle').value)},'Save'),h('button',{onclick(){ titling=null; citiesSheet(); }},'Cancel')):h('div',{class:'city'},h('button',{onclick:()=>m.id===store.id?sheet(null):openCity(m.id)},nameOf(m)||'Untitled city'),h('button',{disabled:!!copying,onclick(){ sure=null; titling=m.id; citiesSheet(); const f=$('f-retitle'); f.focus(); f.select(); }},'Rename'),h('button',{disabled:!!copying,async onclick(){ if(copying) return; sure=null; copying=m.id; citiesSheet(); try{ const c=await store.copy(m.id); toast(`Created “${c.name}”.`); }catch(e){ toast('That didn’t copy. Try again.'); } copying=null; if($('sheet').dataset.what==='cities') citiesSheet(); }},copying===m.id?'Copying…':'Duplicate'),h('button',{class:'danger',disabled:!!copying,async onclick(){ if(sure!==m.id){ sure=m.id; citiesSheet(); return; } sure=null; const was=m.id===store.id; if(was){ store.close(); store.dirty.clear(); store.metaDirty=false; clearTimeout(store.t); store.id=null; demo=true; } try{ await store.remove(m.id); }catch(e){ toast('That didn’t delete. Try again.'); } store.maps=store.maps.filter(q=>q.id!==m.id); if(was){ M.items=new Map(); store.maps[0]?openCity(store.maps[0].id):startSheet(); } else citiesSheet(); }},sure===m.id?'Delete for good?':'Delete'))),h('div',{class:'row'},h('button',{class:'main',onclick:()=>startSheet()},'New City'),h('button',{class:'line',onclick:()=>$('fileopen').click()},'Open a Backup'),h('button',{class:'line',onclick(){sure=null;sheet(null);}},'Close'))),'cities'); }
function exportSheet(){ catchUp(); if(swap) return; sheet(h('div',{class:'box'},h('h1',{},'Export'),h('h2',{},'Picture of the Map'),radio('area','view','What’s on screen now',true),radio('area','all','The whole city'),h('div',{style:'height:10px'}),radio('who','player','For players: hides everything marked GM only',true),radio('who','gm','For me: shows everything'),h('div',{class:'row'},h('button',{class:'main',onclick:savePicture},'Save Picture')),h('h2',{},'Map for Players'),h('p',{},site?helper?'Only the admin can update the map that players see.':'What anyone who opens your site can zoom, search and click, without signing in.':'A page your players can zoom, search and click, ready to paste into Google Sites.'),!helper&&h('div',{class:'row'},h('button',{class:'line',onclick:shareSheet},'Set Up the Player Map')),h('h2',{},'Backup'),h('p',{},'A file with everything in this city except the traced sketch. Open it later from the city menu.'),h('div',{class:'row'},h('button',{class:'line',onclick:saveBackup},'Save Backup File'),h('button',{class:'line',onclick:()=>sheet(null)},'Close')))); }
/* The map for players: choose what they can read, check it, then copy the page. */
let share={from:'city',code:'',turn:0};
function shareSheet(){ if(locked()&&!player||noMap()) return; if(player) $('player').click();
  const title=local.get('share:'+store.id)||M.name, copy=playerCopy({...metaOut(),name:title},[...M.items.values()]), {sheets}=copy.meta, turn=++share.turn, S=$('sheet'), keep=S.dataset.what==='share'?[S.scrollTop,...[...S.querySelectorAll('details')].map(d=>d.open)]:[]; share.code='';
  const written=(k,f)=>[...M.items.values()].filter(i=>!i.gm&&!i.gp&&!(i.un&&!isBook(i.k))&&sheetKind(i.k)===k&&i.sh&&i.sh[f.id]).length, forms=[['district',word('district')],['hood',word('hood')],['place','Places']].map(([k,t])=>[k,t,(M.sheets[k]||[]).map(f=>[f,written(k,f)]).filter(q=>q[1])]).filter(q=>q[2].length);
  const flag=(o,on)=>{ on?delete o.gm:o.gm=1; if(M.filter&&!M.filters.includes(M.filter)) M.filter=null; saveMeta(); filterBar(); shareSheet(); };
  const named=copy.items.filter(i=>i.n&&(['pin','building','park','turf','label','event'].includes(i.k)||isBook(i.k))).sort((a,b)=>a.k.localeCompare(b.k)||a.n.localeCompare(b.n)), told=copy.items.map(i=>[i,playerText(i,sheets)]).filter(q=>q[1].length);
  const row=(i,t)=>h('div',{class:'way'},h('span',{},i.n||kindName(i.k,i),h('small',{class:t?'read':''},t||kindOf(i))),h('button',{class:'line','aria-label':'Hide '+(i.n||'this')+' from players',onclick(){ edit(copy.real.get(i.id)||i.id,canHold(i)?{gp:1}:{gm:1}); shareSheet(); }},'Hide'));
  const count=(k,a,b)=>{ const n=copy.items.filter(i=>i.k===k).length; return n+' '+(n===1?a:b); };
  const copyBtn=h('button',{class:'main',id:'share-copy',disabled:true,onclick:copyShare},'Preparing…'), saveBtn=h('button',{class:'line',id:'share-save',disabled:true,onclick:()=>saveFile(slug()+'-players.html',new Blob([share.code],{type:'text/html'}))},'Save as a Web Page'), size=h('p',{id:'share-size'},'');
  sheet(h('div',{class:'box wide'},h('h1',{},'Map for Players'),site&&h('p',{class:'gm'},'This map is public. Anyone with your site’s address can open it.'),h('p',{},'Players can zoom, search, plan trips and click places, but not change anything. GM notes, secret links and everything you’ve hidden are left out of the page altogether.'),
    h('label',{},h('span',{},'Title Players See'),h('input',{id:'share-title',value:title,maxLength:80,autocomplete:'off',onchange(e){ const t=e.target.value.trim(); local.set('share:'+store.id,t&&t!==M.name?t:null); shareSheet(); }})),h('h2',{},'Opens on'),radio('from','city','The whole city',share.from==='city'),radio('from','view','What’s on my screen now',share.from==='view'),
    ...(forms.length||M.filters.length?[h('h2',{},'Players Can Read'),h('p',{},'Tick what to share. This changes Player View too.')]:[]),
    ...forms.flatMap(([k,t,l])=>[h('b',{class:'cap'},t),h('div',{class:'ticks'},l.map(([f,n])=>fTick('sh-'+k+'-'+f.id,`${f.n} (${n})`,!f.gm,v=>flag(f,v))))]),
    ...(M.filters.length?[h('b',{class:'cap'},'Map Filters'),h('div',{class:'ticks'},M.filters.map(f=>fTick('sh-f-'+f.id,f.n||'Untitled filter',!f.gm,v=>flag(f,v))))]:[]),
    h('h2',{},'Check It'),h('p',{},`This page will hold ${count('district',word('district').toLowerCase(),word('district').toLowerCase()+'s')}, ${(n=>n+(n===1?' pin':' pins'))(copy.items.filter(pinOf).length)}, ${count('station','station','stations')}, ${count('person','person','people')} and ${count('faction','faction','factions')}.`),
    h('details',{},h('summary',{},`Names on the Map (${named.length})`),h('div',{},named.map(i=>row(i)))),
    h('details',{},h('summary',{},`Text Players Can Read (${told.length})`),told.length?h('div',{},told.map(([i,t])=>row(i,t.join('\n')))):h('p',{},'Nothing yet. Use “Notes Players Can See” on a place, or tick something above.')),
    ...(site?[h('h2',{},'Update Your Site'),h('p',{},'Your changes stay private until you press Update Player Map.'),h('div',{class:'row'},h('button',{class:'main',id:'site-put',onclick:()=>sitePut(copy)},'Update Player Map'),h('button',{class:'line',id:'site-gone',onclick:siteGone},'Take It Down'),h('button',{class:'line',onclick:()=>sheet(null)},'Close')),h('p',{id:'site-now'},siteNow)]:[]),
    h('h2',{},'Put It on Google Sites'),h('ol',{class:'steps'},h('li',{},'Press Copy Code.'),h('li',{},'In Google Sites, open Pages, press +, and pick Full page embed.'),h('li',{},'Press Add embed, then Embed code. Paste, then press Next and Insert.'),h('li',{},'To update it later, copy the code again and paste it over the old code.')),
    h('div',{class:'row'},copyBtn,saveBtn,h('button',{class:'line',onclick:()=>sheet(null)},'Close')),size,h('textarea',{id:'share-code',readOnly:true,hidden:true,'aria-label':'Code for your site',rows:4})),'share');
  for(const r of S.querySelectorAll('input[name=from]')) r.onchange=()=>{ share.from=r.value; shareSheet(); }; if(keep.length){ S.scrollTop=keep[0]; S.querySelectorAll('details').forEach((d,i)=>d.open=!!keep[i+1]); S.scrollTop=keep[0]; }
  withFaces(copy,site&&site.picture).then(()=>playerPage(copy,share.from==='view'?[cam.x,cam.y,W/cam.s,H/cam.s]:null)).then(code=>{ if(turn!==share.turn) return; share.code=code; copyBtn.disabled=saveBtn.disabled=false; copyBtn.textContent='Copy Code'; size.textContent=`${Math.round(code.length/1000)} KB. It’s a snapshot, so players see changes only when you replace it.`; },e=>{ console.error(e); if(turn===share.turn){ copyBtn.textContent='Copy Code'; size.textContent=location.protocol==='file:'?'The page couldn’t be made. This copy is missing the file js/source.js. Download Metroscape again and keep all its files together.':'The page couldn’t be made. Reload Metroscape in an up-to-date browser and try again.'; } }); }
/* the map on this site that anyone can open */
let siteNow='';
const siteSay=t=>{ siteNow=t; const e=$('site-now'); if(e) e.textContent=t; };
async function sitePut(copy){ const b=$('site-put'); b.disabled=true; siteSay('Updating…'); try{ await site.publish(await withFaces(copy,site.picture),share.from==='view'?[cam.x,cam.y,W/cam.s,H/cam.s]:null); siteSay('Updated '+new Date().toLocaleTimeString([],{hour:'numeric',minute:'2-digit'})+'. Visitors see it the next time they open the site.'); }catch(e){ console.error(e); siteSay('That didn’t go through. The old map is still up. Try again.'); } if($('site-put')) $('site-put').disabled=false; }
let goneSure=0;
async function siteGone(){ if(Date.now()-goneSure>4000){ goneSure=Date.now(); const b=$('site-gone'); b.textContent='Take It Down for Everyone?'; setTimeout(()=>{ if($('site-gone')) $('site-gone').textContent='Take It Down'; },4000); return; } goneSure=0; try{ await site.unpublish(); siteSay('Taken down. Visitors see no map until you update it again.'); }catch(e){ siteSay('That didn’t go through. Try again.'); } }
async function copyShare(){ const b=$('share-copy'), done=()=>{ b.textContent='Copied'; setTimeout(()=>{ b.textContent='Copy Code'; },2500); }; try{ await navigator.clipboard.writeText(share.code); done(); return; }catch(e){}
  const t=$('share-code'); t.hidden=false; t.value=share.code; t.focus(); t.select(); let ok=false; try{ ok=document.execCommand('copy'); }catch(e){} if(ok){ t.hidden=true; done(); } else $('share-size').textContent='Your browser blocked the copy. The code is selected below: press Ctrl+C, or Cmd+C on a Mac.'; }
/* start the page players get */
function openViewer(){ const v=viewer; player=true; demo=false; store.ready=true; store.items=new Map(unpackItems(v).map(i=>[i.id,i])); M.items=store.items; R.reset(); meta(v.meta); const all=[...M.items.values()];
  $('book').hidden=!all.some(i=>['person','faction','session'].includes(i.k)); $('board').hidden=!all.some(isLine); $('cities').title='Show the whole city'; $('panelbtn').before(h('button',{id:'measure',title:'Measure a distance (Q)',onclick:()=>setTool(mode==='measure'?'select':'measure')},'Measure'));
  size(); cam=v.view?{x:v.view[0],y:v.view[1],s:clamp(Math.min(W/v.view[2],H/v.view[3]),.006,9)}:city(); panel(); redraw(); v.ready=true; }
const slug=()=>(M.name||'city').toLowerCase().replace(/[^a-z0-9]+/g,'-').replace(/^-|-$/g,'')||'city';
async function saveFile(filename,data){ try{ if(!window.claude||location.protocol==='file:'){ const a=h('a',{href:URL.createObjectURL(data instanceof Blob?data:new Blob([data])),download:filename}); a.click(); sheet(null); return; } const d=await window.claude.use('downloads'); if(!d) throw {code:'unavailable'}; await d.save({filename,data}); sheet(null); toast('Saved '+filename); }catch(e){ if(e&&e.code!=='declined') toast('This view can’t save files. Try opening the page in a browser on a computer.'); } }
/* the colour key, bottom left of an exported picture */
function legendOn(q,hh,who){ const F=M.filter; if(!F||(who&&F.gm)) return; const o=F.opts.filter(z=>!(who&&z.gm)); q.font="500 15px 'Barlow Condensed',sans-serif"; q.textAlign='left'; q.textBaseline='middle'; const w=Math.max(q.measureText(F.n).width,...o.map(z=>q.measureText(z.n).width+22))+28, ht=o.length*22+42, y=hh-ht-16; q.fillStyle='#1d2122'; q.fillRect(16,y,w,ht); q.fillStyle='#e6e2d6'; q.fillText(F.n,30,y+20); o.forEach((z,i)=>{ q.fillStyle=z.c; q.fillRect(30,y+36+i*22,13,13); q.fillStyle='#e6e2d6'; q.fillText(z.n,52,y+43+i*22); }); }
function savePicture(){ const all=picked('area')==='all', who=picked('who')==='player'; let w=W,hh=H,c={...cam}; if(all){ const b=bounds(cityItems())||[0,0,4,3]; w=1800; hh=clamp(w*(b[3]-b[1])/(b[2]-b[0]),900,2400); c=fit(cityItems(),w,hh); } const k=all?2:Math.min(3,4000/w), cv=h('canvas'); cv.width=w*k; cv.height=hh*k; const q=cv.getContext('2d'); q.scale(k,k); R.draw(q,M,{W:w,H:hh,...c,show,player:who,board,export:true}); legendOn(q,hh,who); cv.toBlob(b=>b?saveFile(slug()+(who?'':'-gm')+'.png',b):toast('The picture couldn’t be made.'),'image/png'); redraw(); }
const saveBackup=()=>saveFile(slug()+'-backup.json',JSON.stringify({app:'noir-city-mapper',v:1,meta:{...metaOut(),sketch:undefined},items:[...M.items.values()]}));
$('fileopen').addEventListener('change',async e=>{ const f=e.target.files[0]; e.target.value=''; if(!f) return; try{ const d=JSON.parse(await f.text()); if(d.app!=='noir-city-mapper'||!Array.isArray(d.items)) throw 0; const ok=d.items.filter(i=>i&&KINDS[i.k]&&Array.isArray(i.p)&&i.p.length&&i.p.every(q=>Array.isArray(q)&&isFinite(q[0])&&isFinite(q[1]))); const m=d.meta||{}; await makeCity({name:String(m.name||'Untitled city').slice(0,80),ground:m.ground==='sea'?'sea':'land',units:m.units==='km'?'km':'mi',...(m.filters?{filters:m.filters}:{}),...(m.sheets?{sheets:m.sheets}:{}),...(m.words?{words:m.words}:{}),...(m.num&&typeof m.num==='object'?{num:m.num}:{}),...(JOINS[m.join]?{join:m.join}:{}),...(SHORES[m.shore]?{shore:m.shore}:{})},Store.deal(ok)); }catch(x){ $('sheet').dataset.what==='start'?startSheet('That file isn’t a city backup.'):toast('That file isn’t a city backup.'); } });

/* ---------- tracing sketch ---------- */
function loadSketch(){ const k=M.sketch; M.sketchImg=null; if(!k) return; const i=new Image(); i.onload=()=>{ if(M.sketch&&M.sketch.src===k.src){ M.sketchImg=i; redraw(); } }; i.onerror=()=>toast('The sketch couldn’t be loaded.'); i.src=k.src; }
$('filesketch').addEventListener('change',async e=>{ const f=e.target.files[0]; e.target.value=''; if(!f) return; toast('Adding your sketch…'); try{ const b=await createImageBitmap(f), q=Math.min(1,3000/Math.max(b.width,b.height)), cv=h('canvas'); cv.width=b.width*q; cv.height=b.height*q; cv.getContext('2d').drawImage(b,0,0,cv.width,cv.height); const jpg=await new Promise(r=>cv.toBlob(r,'image/jpeg',.82)); let src,asset;
  if(window.claude){ store.assets=store.assets||await window.claude.use('assets'); if(!store.assets) throw 0; const u=await store.assets.upload(jpg); asset=u.id; src='/_blob/'+u.id; } else { let k=cv, j=.6; src=k.toDataURL('image/jpeg',j); while(site&&src.length>600000){ const s=h('canvas'); s.width=k.width*.8; s.height=k.height*.8; s.getContext('2d').drawImage(k,0,0,s.width,s.height); k=s; src=k.toDataURL('image/jpeg',j); } }
  M.sketch={src,...(asset?{asset}:{}),x:cam.x,y:cam.y,w:W/cam.s*.8,op:.5}; show.sketch=true; saveMeta(); loadSketch(); select([]); toast('Sketch added. Set its real width, then draw over it.'); }catch(x){ console.error(x); toast('That picture couldn’t be added.'); } });

/* ---------- tips ----------
   What a control does, for the ones a short label can't explain. Shown after a moment's hover or on keyboard focus; on a touch screen, by the small question mark. */
const END_TIP='How the street stops where it leads nowhere. Automatic picks what suits the surroundings.';
const TIPS={
  'Lot Style':'Automatic goes by the size. Driveways open onto the streets beside the lot on their own.',
  'Cars':'How full the lot is.',
  'Turn the Rows':'Runs the rows of cars the other way.',
  'Park Type':'What it is laid out as. Automatic goes by the name and size. Buildings and water you place inside stay put, and paths and trees go around them.',
  'Trees':'How many trees grow here.',
  'Ponds':'Automatic adds them where they suit the type and there is room. Water you draw yourself takes its place.',
  'Lamps':'Lamplight along the paths.',
  'Try Another Layout':'Lays the paths and everything between them out afresh. Undo brings the old layout back.',
  'Station Style':'Automatic picks the building that suits the ward, the ground and the lines that stop here.',
  'Change Shape':'Swaps this building for any shape in the catalog. It stays an ordinary building, with no name or pin.',
  'Clear This Spot':'Takes this building away and keeps the ground empty. Nothing new is put there.',
  'Shops on Main Roads':'How much of each avenue is lined with gas stations, strip malls, diners, movie theaters and the like. They gather where two avenues meet.',
  'Clubs, Shows and Hotels':'How much of these streets the red light places take. The rest is ordinary narrow buildings lit in red, pink and violet.',
  'Chinatown Shops and Halls':'How much of these streets the Chinatown places take: balconied tenements, tea parlors, markets, family halls and the rest. What is left is ordinary narrow shop-houses.',
  'Density':'How much of the land is built on. Lower it for empty lots and gaps.',
  'Height':'How tall buildings are here, compared with what is usual.',
  'Condition':'How well kept the area looks, from working to abandoned.',
  'Suburb':'Marks it as outside the city proper, so city-wide views and suggested transit leave it out.',
  'Fine-Tune the Mix':'Choose which buildings make up this area, and how common each one is.',
  'Pattern':'The layout that suggested streets follow.',
  'Block Size':'Bigger blocks mean fewer streets.',
  'Suggest Streets':'Fits streets around what you have drawn. You can change or delete any of them.',
  'Try Different Streets':'Draws new suggestions. Any street you moved, renamed or changed is yours and stays put.',
  'Clear Them':'Removes the suggestions only. Anything you changed yourself stays.',
  'Borders':'How this area’s streets join each neighbor’s. Anything not set here follows the city.',
  'Public':'What everyone believes. Players see this one.',
  'Truth':'What is really going on. Only you see it, and your own map is colored by it.',
  'Hide What This Is':'Players see an ordinary building or park, with no pin, name or notes.',
  'Hide from Players':'Leaves it out of Player View and the map you share with players.',
  'Hide All from Players':'Leaves them out of Player View and the map you share with players.',
  'GM Only':'Never shown in Player View or on the map you share with players.',
  'Show from':'The furthest zoom level it appears at.',
  'Show Name from':'The furthest zoom level its name appears at.',
  'To':'The closest zoom level it appears at.',
  'Folder':'Files it under “My Folders” in your lists. Use a slash for a subfolder, like “Allies / Press”.',
  'Corner Curve':'How wide the line swings where it turns.',
  'North Street End':END_TIP, 'South Street End':END_TIP, 'East Street End':END_TIP, 'West Street End':END_TIP,
  'No Buildings':'Keeps ordinary buildings from lining this road.',
  'Dark Windows':'No lights on at night.',
  'Smooth Curves':'Rounds the line between its points.',
  'Scale with Map':'The text grows as you zoom in, instead of staying one size on screen.',
  'Exits':'Adds ramps where main roads cross it or end at it, where it meets another highway, and where it runs out. A ramp you change becomes yours and stays put.',
  'Level':'On the ground, on a bridge, raised or underground.',
  'Bridge Style':'What holds the bridge up. A double-decker has a road and a second deck; tracks along the same line take the other deck.',
  'Hub':'Where suggested lines cross.',
  'Frequency':'How long between one departure and the next.',
  'Stop Spacing':'Moving this lays the suggested stops out again.',
  'Fullness':'How much of the yard has something standing on it.',
  'Opacity':'How strongly the sketch shows through.',
  'Facing':'Which way the front looks. You can also drag the white knob on the map.',
  'Tracks':'How many tracks run side by side.',
  'Train Position':'How far along the line the train stands.',
  'Local Stop':'Only buses and streetcars stop here. Trains pass through.',
  'Shipping Lane':'Drawn with long dashes, like a marked channel.',
  'Fill Whole Blocks':'Lays out complete sites across each block, not only buildings along the streets.',
  'Next Front':'Moves the front to the next side. The footprint stays where it is.',
  'Usual Size':'Puts the shape back to the size it started with.',
  'Give It a Building':'Swaps this marker for a building that carries its name, notes and people.',
  'Move':'Then drag it to where it goes.',
  'Cut in Two':'Draw a line across it to split it into two areas.',
  'Take off Map':'Keeps everything written about it. It waits in the city panel until you place it again.',
  'Bring to Front':'Draws it over the areas it overlaps.',
  'Send to Back':'Draws it under the areas it overlaps.',
  'Where Areas Meet':'What runs along the line between two areas. Any area can have its own choice, under Borders.',
  'Connect the Streets':'Joins the streets where areas meet, and links bridges and tunnels to them. Anything you drew or changed stays put.',
  'Connect Again':'Joins the streets again, after big changes.',
  'Soft Edge':'How far this area takes on some of what lies across its borders, block by block. Where the two would clash, lofts, warehouses or apartments go in between. 100% is about two blocks.',
  'Smooth the Edges':'Runs a street along each border, brings the streets on both sides to it, and cuts back stubs. This also changes streets you drew yourself.',
  'Tidy Loose Ends':'Trims or joins short streets that lead nowhere.',
  'Tracing Sketch':'A photo or scan to draw over. It never appears in exports.',
  'Sheet Fields':'Choose what each kind of full sheet asks for.',
  'Base Map':'What lies under everything before you draw.',
  'Add a List of Places':'Paste many names at once. They wait here until you put each one on the map.',
  'Main Areas':'What you call the big areas: wards, districts, boroughs.',
  'Smaller Areas':'What you call the areas inside them.',
  'Show Speed Readout':'Shows how smoothly the map moves on this computer.',
  'Whole Road':'Names every piece of the road at once, through each area it crosses.',
  'Number the City’s Streets':'Works out numbered street names from where each road lies.',
  'Find a Place':'Press \\ to come here from anywhere. Enter goes to the first match.',
  'Draw a Zone':'An area that belongs only to this filter.',
  'Address':'Suggest works it out from the nearest named street.',
  'Pin':'The icon it carries on the map.',
  'Real Width':'How wide the area in the sketch is in the real world.',
};
const TIP=h('div',{id:'tip',role:'tooltip',hidden:true}); document.body.append(TIP); let tipT=0, tipOn=null;
const ownText=e=>[...e.childNodes].filter(n=>n.nodeType===3).map(n=>n.textContent).join('').trim();
/* give every control its tip, by its label */
function tips(root){ for(const e of root.querySelectorAll('label>span,label.tick,button,.cap,.cols>span')){ if(e.dataset.tip) continue; const f=e.matches('.folder')&&e.closest('.sec')?e.querySelector('span'):e, t=TIPS[ownText(f)]; if(!t) continue; e.dataset.tip=t; const c=e.closest('label')||e, field=c.querySelector&&c.querySelector('input,select,textarea')||e; field.setAttribute('aria-description',t);
    const words=[...f.childNodes].find(n=>n.nodeType===3); if(e.tagName!=='BUTTON') words.after(h('i',{class:'ask','aria-hidden':'true',onclick(ev){ ev.preventDefault(); ev.stopPropagation(); tipOn===e?tipHide():tipShow(e); }},'?')); } }
function tipHide(){ clearTimeout(tipT); tipOn=null; TIP.hidden=true; }
function tipShow(e){ if(!e.isConnected) return; tipOn=e; TIP.textContent=e.dataset.tip; TIP.hidden=false; const r=e.getBoundingClientRect(), w=TIP.offsetWidth, t=TIP.offsetHeight; let x=clamp(r.left,6,innerWidth-w-6), y=r.bottom+6; if(y+t>innerHeight-6) y=r.top-t-6; TIP.style.left=x+'px'; TIP.style.top=Math.max(6,y)+'px'; }
document.addEventListener('pointerover',e=>{ if(e.pointerType==='touch') return; const q=e.target.closest&&e.target.closest('[title]'); if(q&&q.title){ q.dataset.tip=q.title; if(!q.hasAttribute('aria-description')) q.setAttribute('aria-description',q.title); q.removeAttribute('title'); } const t=e.target.closest&&e.target.closest('[data-tip]'); if(t===tipOn&&t) return; tipHide(); if(t) tipT=setTimeout(()=>tipShow(t),450); });
document.addEventListener('focusin',e=>{ if(!e.target.matches(':focus-visible')||/^(INPUT|TEXTAREA)$/.test(e.target.tagName)&&!['range','checkbox'].includes(e.target.type)) return; const l=e.target.closest('label'), t=e.target.closest('[data-tip]')||l&&l.querySelector('[data-tip]'); tipHide(); if(t) tipT=setTimeout(()=>tipShow(t),700); });
document.addEventListener('focusout',tipHide); document.addEventListener('pointerdown',e=>{ if(!e.target.closest('.ask')) tipHide(); },true); document.addEventListener('keydown',e=>{ if(e.key==='Escape') tipHide(); },true); document.addEventListener('scroll',tipHide,true);

/* ---------- top bar ---------- */
let tt; function toast(t){ const e=$('toast'); e.textContent=t; e.hidden=false; clearTimeout(tt); tt=setTimeout(()=>e.hidden=true,3800); }
/* on the map for players, resting on the city's name tells how the map is being drawn */
if(viewer) $('cities').onpointerenter=()=>{ $('cities').title='See the whole city. '+(R.mode==='glass'?'Drawn with the graphics card.':R.mode==='wait'?'Still starting.':'Drawn without the graphics card.'); };
$('undo').onclick=undo; $('redo').onclick=redo; $('cities').onclick=()=>{ if(viewer||helper&&store.maps.length<2){ flyTo(city()); return; } if(demo&&!store.maps.length) return; sure=null; citiesSheet(); }; $('export').onclick=()=>demo?locked():exportSheet();
$('board').onclick=()=>openBoard(!board); $('book').onclick=()=>{ if(demo&&!M.items.size) return; if(book&&!sel.size) closeBook(); else openBook(book&&book.id,book?book.tab:'person'); };
$('player').onclick=()=>{ if(viewer) return; catchUp(); if(swap) return; player=!player; $('player').setAttribute('aria-pressed',player); setTool('select'); trip=null; if(player) select([...sel].filter(i=>known(M.items.get(i)))); else panel(); filterBar(); redraw(); };
$('panelbtn').onclick=()=>{ const s=$('panel').classList.toggle('shut'); $('panelbtn').setAttribute('aria-expanded',!s); if(!s) panel(); };
$('zin').onclick=()=>zoomAt(W/2,H/2,1.5); $('zout').onclick=()=>zoomAt(W/2,H/2,1/1.5); $('scale').onclick=()=>{ M.units=M.units==='km'?'mi':'km'; if(!demo&&!viewer&&!helper) saveMeta(); panel(); redraw(); };
LEVELS.forEach((n,i)=>$('levels').append(h('button',{onclick(){ flyTo(i>1?{x:cam.x,y:cam.y,s:LEVEL_SCALE[i]}:i?city():{...fit([...M.items.values()].filter(q=>!q.un)),s:Math.min(.018,fit([...M.items.values()].filter(q=>!q.un)).s)}); }},n)));
if(matchMedia('(max-width:860px)').matches) $('panelbtn').click();
for(const f of ["600 20px 'Josefin Sans'","500 14px 'Barlow Condensed'","600 14px 'Barlow Condensed'","400 14px 'Special Elite'","400 14px 'IM Fell English'"]) document.fonts.load(f).then(()=>{ R.wide.clear(); redraw(); },()=>{});
/* a new version of this page reloads it: keep a half-drawn shape */
const hot=window.claude&&window.claude.hot; if(hot&&hot.snapshot) hot.snapshot(()=>({tool,draft:draft&&{k:draft.k,p:draft.p}}));
addEventListener('pagehide',()=>store.save()); addEventListener('error',e=>console.error(e.message));
M.sheets=freshSheets(); setTool('select'); buttons(); size(); filterBar(); viewer?openViewer():store.start();
/* A picture of one place, for the campaign manager. A building stands by itself; anything else is shown where it is on the map. */
function placePicture(id,w=640,hh=520){ const it=asDrawn(M.items.get(id),()=>M.items.values()); if(!it) return null; const cv=h('canvas'), q=cv.getContext('2d'), solid=it.k==='building'; cv.width=w; cv.height=hh;
  if(solid&&FORMS[it.bf]) standPicture(q,it,w,hh);
  else { const pen=new Renderer(true), b=box(it), up=solid?Math.min(it.h||20,400)*.24:0, wide=Math.max(b[2]-b[0],solid?12:160), tall=Math.max(b[3]-b[1]+up,solid?12:130), v={W:w,H:hh,x:(b[0]+b[2])/2,y:(b[1]+b[3]-up)/2,s:clamp(Math.min(w/wide,hh/tall)*(solid?.8:.92),.006,solid?14:3),show:{...show,events:false,sketch:false},player:false,export:true};
    if(solid) pen.draw(q,M,{...v,only:[it]}); else { pen.prep(M,v,pen.worldOf(v,v,0),4000); pen.draw(q,M,v); } }
  return cv; }
window.__app={edit,link,make,drop:dropItem,putBack,snap:placePicture,setTool,goTo,suggest,get cam(){return cam},set cam(c){cam=c;redraw()},M,R,store,select,get sel(){return sel},one,get player(){return player},isOpen,wordsOn,kindOf,title:shown,seenAs,tiedTo};
}
