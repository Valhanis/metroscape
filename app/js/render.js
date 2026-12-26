/* Draws the map onto a canvas. Knows nothing about editing: app.js hands it
   the items, the camera and what to show. */
'use strict';

const INK = { event:'#e0b83c',
  sea:'#0b1113', seaLine:'#33464a', land:'#1b1e1f', park:'#1f3327', parkLine:'#36543f', tree:'#2b4733',
  casing:'#0f1112', alley:'#34393a', street:'#4a4f4f', avenue:'#747872', highway:'#a9a592', rail:'#6b6a66',
  roof:['#30363a','#363b3d','#2b3033','#3b3f3f','#5a2f2b','#2f4a42','#5c4c2c','#3a4656','#2a2b2b','#2f2b28','#262a2a','#332c29','#3b322e','#3f3e3a','#474b4b','#2f2e2d','#43362f','#38424a','#3a3532','#2e3539','#44382f','#393d3a','#332f2d','#473a34'], wall:'#15181a', edge:'#4b5254', lit:'#e9d9a0', placeRoof:'#59443f',
  text:'#e6e2d6', dim:'#a7aaa3', halo:'#0c0f10', red:'#c8372d',
};
/* Zoom levels are numbered from -1 (Region) to 3 (Block). */
const LEVELS = ['Region','City','District','Street','Block'];
const LEVEL_SCALE = [.009,.055,.2,.7,2.6];
const levelOf = s => s<.022 ? -1 : s<.11 ? 0 : s<.36 ? 1 : s<1.4 ? 2 : 3;
const FONTS = { deco:"'Josefin Sans',Futura,sans-serif", street:"'Barlow Condensed','Arial Narrow',sans-serif", type:"'Special Elite','Courier New',monospace", serif:"'IM Fell English',Georgia,serif" };
const PINS = { // 24 x 24 outlines
  town:['Town (small dot)',''],
  hideout:['Hideout','M4 20V10l8-6 8 6v10h-5v-6H9v6z'], hq:['Headquarters','M12 2l3 7h7l-5.500 4.500 2 7.500-6.500-4.500L5.500 21l2-7.500L2 9h7z'],
  lair:['Villain lair','M12 2a8 8 0 0 0-8 8c0 3 1.500 5 3.500 6v5h9v-5c2-1 3.500-3 3.500-6a8 8 0 0 0-8-8zM9 9a2 2 0 1 1 0 4 2 2 0 0 1 0-4zm6 0a2 2 0 1 1 0 4 2 2 0 0 1 0-4z'],
  crime:['Crime scene','M5 2l7 7 7-7 3 3-7 7 7 7-3 3-7-7-7 7-3-3 7-7-7-7z'], landmark:['Landmark','M12 2l9 5v3H3V7zM5 11h3v7H5zm5.500 0h3v7h-3zM16 11h3v7h-3zM3 19h18v3H3z'],
  police:['Police','M12 2l8 3v7c0 5-3.500 8.500-8 10-4.500-1.500-8-5-8-10V5z'], hospital:['Hospital','M9 3h6v6h6v6h-6v6H9v-6H3V9h6z'],
  contact:['Contact','M12 3a4.500 4.500 0 1 1 0 9 4.500 4.500 0 0 1 0-9zM3 21c0-5 4-7.500 9-7.500s9 2.500 9 7.500z'], bar:['Bar or club','M3 4h18l-7.500 8.500V19H17v2H7v-2h3.500v-6.500z'],
  food:['Restaurant','M5 2h1.500v6h1.200V2h1.600v6h1.200V2H12v7.500c0 1.700-1 2.700-2.300 3.100V22H7.300v-9.400C6 12.200 5 11.200 5 9.500zM19 2v20h-2.500v-7H14V8c0-3.500 2-6 5-6z'],
  note:['Note','M5 2h10l4 4v16H5zM8 9h8v1.800H8zm0 4h8v1.800H8z'],
  park:['Park or garden','M12 1.500l6 8h-3l4.500 6.500h-6v6h-3v-6h-6L9 9.500H6z'],
  parking:['Parking','M6 2.500h8a6 6 0 0 1 0 12h-3.500v7H6zM10.500 6.500v4h3.200a2 2 0 0 0 0-4z'],
  church:['Church','M10.300 1.500h3.400v4.200h4.300v3.400h-4.300v3.400l7.300 4.500V22h-6.800v-3.500a2.200 2.200 0 0 0-4.400 0V22H3v-5l7.300-4.500V9.100H6V5.700h4.300z'],
  sport:['Ballpark or arena','M12 2a10 10 0 1 1 0 20 10 10 0 0 1 0-20zM5.600 5.200c2.900 4.200 2.900 9.400 0 13.600l1.700 1.200c3.500-5 3.500-11 0-16zM18.400 5.200c-2.900 4.200-2.900 9.400 0 13.600l-1.700 1.200c-3.500-5-3.500-11 0-16z'],
  stage:['Theater or music','M9 4l11-2.500v14a3.200 3.200 0 1 1-2.600-3.100V7l-5.800 1.300v9.900A3.200 3.200 0 1 1 9 15.100z'],
  works:['Industry','M2 21V10.500l5.500 3.500v-3.500L13 14v-3.500l2 1.300V3h4.500v18z'],
  dock:['Harbor or ship','M12 1.5a3 3 0 0 1 1.200 5.750V9H17v2.400h-3.800v7.900c2.700-.5 4.700-2.200 5.400-4.600l-1.900.7 2.600-4.700 2.700 4.300-1.500-.2c-.9 4.500-4.500 7.500-8.500 7.500s-7.600-3-8.500-7.500l-1.500.2 2.700-4.300 2.600 4.700-1.900-.7c.7 2.400 2.700 4.100 5.500 4.600v-7.900H7V9h3.800V7.250A3 3 0 0 1 12 1.500zm0 1.900a1.150 1.150 0 1 0 0 2.300 1.150 1.150 0 0 0 0-2.300z'],
  air:['Airport','M12 1.500c1 0 1.700 1.200 1.700 2.700v5l8.300 5v2.300l-8.300-2.600v4.600l2.600 2v1.800L12 21l-4.300 1.300v-1.800l2.600-2v-4.600L2 16.500v-2.300l8.300-5v-5c0-1.500.7-2.700 1.700-2.700z'],
};
const _p2d={}; const pinPath=k=>_p2d[k]||(_p2d[k]=new Path2D((PINS[k]||PINS.note)[1]));

/* What a filter says about an item. {c: colour, c2: what players believe, if that differs} */
function filterLook(m, it, player){ const F=m.filter; if(!F) return null; const t=it.k==='zone'?{v:it.v,g:it.g}:(it.tg||{})[F.id]; if(!t) return null; const opt=id=>F.opts.find(o=>o.id===id&&!(player&&o.gm)); const a=opt(t.v), b=player?null:opt(t.g); const o=b||a; return o?{c:o.c,n:o.n,id:o.id,id2:b&&a&&a!==b?a.id:null,c2:b&&a&&a!==b?a.c:null,secret:!!b}:null; }

const mixed=(a,b,t)=>{ const n=q=>q[0]==='#'?[1,3,5].map(i=>parseInt(q.slice(i,i+2),16)):q.match(/\d+/g).map(Number), x=n(a), y=n(b); return `rgb(${x.map((v,i)=>Math.round(lerp(v,y[i],t))).join()})`; };
const mix=(a,b,t)=>{ const n=q=>[1,3,5].map(i=>parseInt(q.slice(i,i+2),16)), x=n(a), y=n(b); return `rgb(${x.map((v,i)=>Math.round(lerp(v,y[i],t))).join()})`; };

/* fields that only words, pins and lists show: changing them leaves the ground as it is */
const WORDS=new Set(['n','notes','lx','ly','lsz','f','z0','z1','pl','pn','pt','pc','gp','ad','lk','pk']), sameLook=(a,b)=>{ if(a.k!==b.k||a.k==='park'&&a.n!==b.n&&parkType(a)!==parkType(b)) return false; for(const k in a) if(a[k]!==b[k]&&!WORDS.has(k)) return false; for(const k in b) if(!(k in a)&&!WORDS.has(k)) return false; return true; }, NONE=new Set();
/* an area where nothing but its cleared spots changed: those spots, else null */
const clearedOnly=(a,b)=>a&&b&&isDist(a.k)&&a.cl!==b.cl&&sameLook({...a,cl:0},{...b,cl:0})?clearedChange(a,b):null, clearedChange=(a,b)=>{ const A=clearedIn(a), B=clearedIn(b); return [...A.filter(q=>!B.includes(q)),...B.filter(q=>!A.includes(q))]; };
const TILE=256; // side of one tile of the kept picture, in pixels
/* does this street pass within m metres of a box? */
const nearBox=(it,b,m)=>{ const p=path(it), r=[b[0]-m,b[1]-m,b[2]+m,b[3]+m]; return p.some((q,i)=>i&&segRect(p[i-1],q,r)); };
class Renderer {
  constructor(alone){ this.bcache=new Map(); this.tcache=new Map(); this.scache=new Map(); this.pcache=new Map(); this.jobs=new Map(); this.hills=new WeakMap(); this.old=new Set(); this.look=null; this.missing=false; this.busy=false; this.tiles=new Map(); this.K=null; this.renew=[]; this.lifted=new Map(); // lifted: buildings being dragged, as they were before
    this.crew=alone||typeof Crew==='undefined'?null:new Crew(d=>this.take(d)); this.was=new Map(); this.wide=new Map(); this.later=0; this.held=new Map(); } // held: areas being reshaped, drawn as they were until that is done
  /* items changed inside these boxes: rebuild buildings there */
  touch(boxes, items){ this.look=null; if(this.crew) this.crew.forget(id=>{ const it=items.get(id); return !it||boxes.some(b=>boxHit(box(it),b,95)); }); for(const id of this.jobs.keys()){ const it=items.get(id); if(!it||boxes.some(b=>boxHit(box(it),b,95))) this.jobs.delete(id); } for(const c of [this.bcache,this.tcache,this.scache]) for(const id of c.keys()){ const it=items.get(id); if(!it) c.delete(id); else if(boxes.some(b=>boxHit(box(it),b,95)&&(!isRoad(it.k)||nearBox(it,b,95)))){ if(c!==this.scache&&!this.old.has(id)) this.renew.push(it); this.old.add(id); } } // the old ones stay up until new ones are ready
    for(const [k,t] of this.tiles) if(boxes.some(b=>boxHit(t.b,b,40))) this.tiles.delete(k); if(this.mg) this.mg.drop(boxes); }
  reset(){ this.old.clear(); this.bcache.clear(); this.tcache.clear(); this.scache.clear(); this.pcache.clear(); this.jobs.clear(); this.tiles.clear(); this.look=null; this.last=null; this.near=null; this.K=null; this.lifted.clear(); this.mg=null; this.held.clear(); if(this.crew) this.crew.forget(()=>true); }
  lookup(m){ return this.look||(this.look=this.last=new Lookup(m.items.values(),m.ground,this.last)); }

  /* m: {items, ground, sketch, sketchImg}; v: {W,H,x,y,s,show:{},sel:Set,player,frozen,export,rect} */
  draw(g, m, v){ this.watched=false; this.missing=false; this.mg=null; this.base(g,m,v); this.names(g,m,v); }

  /* ---- the live map ----
     Everything but names, pins and stations is kept as square tiles, one layer of
     them for each scale the map has rested at. Moving the map only lays the tiles
     down again and draws the few that come into view; going back to a place, or
     zooming out from it, finds them still there. While you zoom, tiles of the
     nearest scales are stretched until sharp ones are ready behind them. Changing
     something redraws only the ground around it. */
  live(g, m, v, dpr){
    const now=performance.now(), F=m.filter&&!(v.player&&m.filter.gm), S=v.show, Tp=Math.round(TILE*dpr), T=Tp/dpr; this.eye=v; this.dpr=dpr;
    const key=[dpr,m.ground,!!v.player,!!v.board,S.districts,S.roads,S.buildings,S.height,S.transit,S.turf,S.sketch,F?JSON.stringify(m.filter):''].join('|'), refs=[v.trip,m.sketch,m.sketchImg];
    const K=this.K||(this.K={key:null,refs,layers:[],goal:null,shown:null,at:0,size:0,pool:[]});
    // a building that is being dragged or turned comes out of the picture and is drawn on top of it, so that nothing else needs doing again until it is let go
    const up=v.lift||NONE, dirty=[]; let ch=this.changes(m); this.watched=true;
    for(const id of up) if(!this.lifted.has(id)){ const c=ch.find(q=>q[1]&&q[1].id===id), was=c?c[0]:m.items.get(id); this.lifted.set(id,was); if(was) dirty.push(was); }
    for(const [id,was] of this.lifted) if(!up.has(id)){ this.lifted.delete(id); this.near=null; for(const it of [was,m.items.get(id)]) if(it) dirty.push(it); }
    if(this.lifted.size) ch=ch.filter(q=>!q[1]||!up.has(q[1].id)); if(ch.length){ this.near=null; if(this.mg) this.mg.drop(ch.flat().filter(i=>i&&isRoad(i.k)).map(box)); if(v.frozen) K.stale=true; }
    if(K.key!==key||refs.some((q,i)=>q!==K.refs[i])||ch.length&&F||ch.length>600){ K.key=key; K.refs=refs; for(const L of K.layers) if(L!==K.shown) this.drop(L); if(K.shown&&K.shown.past&&!K.layers.includes(K.shown)); else if(K.shown) K.shown.past=true; K.layers=[]; K.goal=null; } // the old picture stays up until the new one is ready
    const moved=v.x!==K.lx||v.y!==K.ly||v.s!==K.ls; if(moved) K.at=now; K.lx=v.x; K.ly=v.y; K.ls=v.s; this.later=0; this.busy=false; this.missing=false; const hard=now-K.lt>32; K.lt=now; // the last screen took long: do less in this one
    // which scale to draw at
    const G0=K.goal, k=G0?v.s/G0.s:0; if(!G0||G0.s!==v.s){ if(!G0||now-K.at>=120||k<.4||k>3||v.frozen) K.goal=this.layer(v.s,T,Tp); else this.later=130; }
    const G=K.goal, live=[...new Set([G,K.shown])];
    // what has changed
    if(K.stale&&!v.frozen){ K.stale=false; for(const L of K.layers) if(L!==G) this.drop(L); for(const [q,t] of G.tiles) t.redo=true; }
    for(const it of [...dirty,...ch.flatMap(q=>clearedOnly(...q)||q),...v.frozen?[]:this.greens(ch,m)]) if(it&&!this.above(it)){ const p=KINDS[it.k].shape==='line'&&path(it);
      for(const L of new Set([...K.layers,...live.filter(Boolean)])){ const r=this.extent(it,L.s,v.frozen), e=r.e; for(const t of [...L.tiles.values()]){ if(!boxHit(t.b,r)) continue; if(p){ const n=[t.b[0]-e,t.b[1]-e,t.b[2]+e,t.b[3]+e]; if(!p.some((q,i)=>i&&segRect(p[i-1],q,n))) continue; } if(live.includes(L)&&boxHit(t.b,this.worldOf(v,v,0))) t.due=t.due?[Math.min(t.due[0],r[0]),Math.min(t.due[1],r[1]),Math.max(t.due[2],r[2]),Math.max(t.due[3],r[3])]:r; else this.free(L,t); } } }
    // the streets around a change may get other buildings: their ground is done over once those are known
    if(this.renew.length&&!v.frozen){ const L0=this.renew.map(it=>[box(it),path(it)]); this.renew=[]; for(const L of [...K.layers]) if(L.s>.42) for(const t of [...L.tiles.values()]){ const near=[t.b[0]-60,t.b[1]-60,t.b[2]+60,t.b[3]+60]; if(L0.some(([b,p])=>boxHit(b,near)&&p.some((q,i)=>i&&segRect(p[i-1],q,near)))) L===G?t.redo=true:this.free(L,t); } }
    // draw what is missing, the middle of the screen first
    let drew=false; const crew=this.crew&&!this.crew.off, t0=performance.now(), spent=()=>performance.now()-t0, see=this.span(G,v), mid=q=>Math.abs(q[0]+.5-(see[0]+see[2]+1)/2)+Math.abs(q[1]+.5-(see[1]+see[3]+1)/2), all=[]; for(let i=see[0];i<=see[2];i++) for(let j=see[1];j<=see[3];j++) all.push([i,j]); all.sort((a,b)=>mid(a)-mid(b));
    const behind=this.stack(v,G), spare=behind.full; // whether something else can stand in for a while
    for(const L of live) if(L) for(const [i,j] of this.cells(L,v)){ const t=L.tiles.get(i+','+j); if(t&&t.due){ if(spent()>(hard?12:40)){ this.busy=true; break; } this.tile(m,v,L,i,j,30); } }
    if(v.s===G.s||now-K.at>=120||k>.85||!G.tiles.size||!spare){ let any=false; const most=v.frozen?1e9:!spare?30:hard||moved?0:8;
      for(const [i,j] of all){ let t=G.tiles.get(i+','+j); if(t&&t.c&&!t.part&&!t.redo) continue; if(any&&spent()>most) break;
        if(crew&&!v.frozen&&t&&(t.part||t.held||t.redo)&&t.tried===this.crew.fresh&&now-t.asked<150) continue; // nothing new for it yet
        if(this.tile(m,v,G,i,j,8,crew&&spare?600:0,t&&(t.part&&!t.redo||crew&&t.redo&&t.c))) any=drew=true; else if(!crew) any=true; } }
    let ready=true; for(const [i,j] of all){ const t=G.tiles.get(i+','+j); if(!t||!t.c){ ready=false; this.missing=true; } else if(t.part||t.redo) this.missing=true; }
    if(ready&&K.shown!==G){ if(K.shown&&K.shown.past) this.drop(K.shown); K.shown=G; }
    // then a border around the screen, on the side it is moving to first
    if(ready&&G.s===v.s&&!v.frozen&&!this.missing){ const dx=v.x-(K.px??v.x), dy=v.y-(K.py??v.y), R=[]; for(let i=see[0]-1;i<=see[2]+1;i++) for(let j=see[1]-1;j<=see[3]+1;j++) if(i<see[0]||j<see[1]||i>see[2]||j>see[3]){ const t=G.tiles.get(i+','+j); if(!t||!t.c||t.part||t.redo) R.push([i,j,t]); }
      R.sort((a,b)=>((b[0]-a[0])*dx+(b[1]-a[1])*dy)); let first=!moved; for(const [i,j,t] of R){ if(!first&&(hard||spent()>4)) break; if(crew&&t&&t.tried===this.crew.fresh&&now-t.asked<150) continue; if(this.tile(m,v,G,i,j,5,1e9)) first=!(drew=true); else if(!crew) first=false; } if(R.length) this.busy=true; }
    this.waiting=!!crew&&!moved&&!drew&&(this.missing||this.busy); // only for the helpers: no need to hurry the next screen
    if(moved){ K.px=K.qx; K.py=K.qy; K.qx=v.x; K.qy=v.y; }
    if(crew) this.crew.pump(m.items,m.ground);
    // on to the screen
    const st=this.stack(v,K.shown||G); if(!st.full){ g.setTransform(dpr,0,0,dpr,0,0); this.base(g,m,{...v,rough:1,cached:1}); }
    g.setTransform(1,0,0,1,0,0); g.globalAlpha=1; g.setLineDash([]); for(const L of st.list.reverse()) this.lay(g,L,v,dpr); g.imageSmoothingEnabled=true;
    this.trim(v); g.setTransform(dpr,0,0,dpr,0,0); if(up.size){ g.save(); this.base(g,m,{...v,only:[...up].map(id=>m.items.get(id)).filter(Boolean),cached:1}); g.restore(); } this.names(g,m,v); if(this.fading) this.busy=true; }
  /* the ground that an item is drawn on: [x0, y0, x1, y1], e metres wider than the item itself */
  extent(it,s,moving){ const b=box(it); if(it.k==='building'){ const e=(it.bf||isEveryday(it)?Math.max(40,(b[2]-b[0]+b[3]-b[1])*.3):8)+4/s, r=[b[0]-e,b[1]-e-Math.min(it.h||20,400)*.7,b[2]+e,b[3]+e]; r.e=e; return r; } const g=KINDS[it.k].group, e=(g==='terrain'?230:moving&&isRoad(it.k)?35:110)+40/s, r=[b[0]-e,b[1]-e,b[2]+e,b[3]+e]; r.e=e; return r; }
  /* the tiles of a layer that this view needs: [first column, first row, last column, last row] */
  span(L,v){ const w=L.T/L.s, a=v.W/2/v.s, b=v.H/2/v.s, e=1/L.s; return [Math.floor((v.x-a-e)/w),Math.floor((v.y-b-e)/w),Math.floor((v.x+a+e)/w),Math.floor((v.y+b+e)/w)]; }
  cells(L,v){ const q=this.span(L,v), out=[]; if((q[2]-q[0])*(q[3]-q[1])>900) return out; for(let i=q[0];i<=q[2];i++) for(let j=q[1];j<=q[3];j++) out.push([i,j]); return out; }
  layer(s,T,Tp){ const K=this.K; let L=K.layers.find(q=>q.s===s); if(!L) K.layers.push(L={s,T,Tp,tiles:new Map()}); return L; }
  /* layers to lay down for this view, best on top, until the screen is full */
  stack(v,top){ const K=this.K, off=L=>Math.abs(Math.log(L.s/v.s))+(L.s<v.s?.2:0), list=[]; for(const L of [...new Set([top,K.shown,...K.layers.filter(L=>L.tiles.size).sort((a,b)=>off(a)-off(b))])]){ if(!L||!L.tiles.size) continue; let has=0; const C=this.cells(L,v); for(const [i,j] of C){ const t=L.tiles.get(i+','+j); if(t&&t.c) has++; } if(has) list.push(L); if(C.length&&has===C.length) return {list,full:true}; } return {list,full:false}; }
  lay(g,L,v,dpr){ const same=L.s===v.s, z=v.s*dpr, w=L.T/L.s, now=performance.now(), ox=Math.round(v.W*dpr/2-v.x*z), oy=Math.round(v.H*dpr/2-v.y*z), X=i=>same?ox+i*L.Tp:Math.round((i*w-v.x)*z+v.W*dpr/2), Y=j=>same?oy+j*L.Tp:Math.round((j*w-v.y)*z+v.H*dpr/2); g.imageSmoothingEnabled=!same;
    for(const [i,j] of this.cells(L,v)){ const t=L.tiles.get(i+','+j); if(!t||!t.c) continue; t.used=now; const x=X(i), y=Y(j); if(same) g.drawImage(t.c,x,y); else g.drawImage(t.c,x,y,X(i+1)-x,Y(j+1)-y); } }
  /* draw one tile, or the part of it that changed. wait: how long it may stay away while its buildings are worked out. again: only if they are ready. */
  tile(m,v,L,i,j,budget,wait=0,again){ const k=i+','+j, w=L.T/L.s, dpr=this.dpr, now=performance.now(), b=[i*w,j*w,i*w+w,j*w+w]; let t=L.tiles.get(k); if(!t) L.tiles.set(k,t={b,k,c:null,used:now,since:now});
    const V={...v,W:L.T,H:L.T,x:b[0]+w/2,y:b[1]+w/2,s:L.s,rect:null}, due=t.c&&!t.redo&&t.due, z=L.s*dpr, px=due&&[Math.max(0,Math.floor((due[0]-b[0])*z)),Math.max(0,Math.floor((due[1]-b[1])*z)),Math.min(L.Tp,Math.ceil((due[2]-b[0])*z)),Math.min(L.Tp,Math.ceil((due[3]-b[1])*z))];
    if(px&&(px[2]<=px[0]||px[3]<=px[1])){ t.due=null; return true; } const rect=V.rect=px?[b[0]+px[0]/z,b[1]+px[1]/z,b[0]+px[2]/z,b[1]+px[3]/z]:b;
    t.asked=now; t.tried=this.crew?this.crew.fresh:0; const done=v.frozen||this.prep(m,V,rect,budget); if(!done&&(again||!t.c&&now-t.since<wait)){ t.held=!t.c; return false; }
    if(!t.c){ t.c=this.K.pool.pop()||document.createElement('canvas'); if(t.c.width!==L.Tp||t.c.height!==L.Tp) t.c.width=t.c.height=L.Tp; t.g=t.c.getContext('2d',{alpha:false}); this.K.size+=L.Tp*L.Tp*4; }
    const c=t.g; c.save(); c.setTransform(1,0,0,1,0,0); if(px){ c.beginPath(); c.rect(px[0],px[1],px[2]-px[0],px[3]-px[1]); c.clip(); } c.setTransform(dpr,0,0,dpr,0,0); this.base(c,m,{...V,cached:1}); c.restore(); t.part=!done; t.held=false; t.due=null; if(!px) t.redo=false; return true; }
  free(L,t){ L.tiles.delete(t.k); if(t.c){ this.K.size-=L.Tp*L.Tp*4; if(this.K.pool.length<24) this.K.pool.push(t.c); t.c=null; } }
  drop(L){ for(const t of L.tiles.values()) this.free(L,t); const n=this.K.layers.indexOf(L); if(n>=0) this.K.layers.splice(n,1); }
  /* let go of the tiles that have been out of sight for longest */
  trim(v){ const K=this.K, small=(navigator.deviceMemory||8)<=4||Math.min(screen.width,screen.height)<700, most=(small?90:320)*1e6; if(K.size<=most&&K.layers.length<14) return; const L=[], now=performance.now(); for(const l of K.layers) for(const t of l.tiles.values()) if(now-t.used>400) L.push([t,l]); L.sort((a,b)=>a[0].used-b[0].used); for(const [t,l] of L){ if(K.size<=most*.85&&K.layers.length<10) break; this.free(l,t); if(!l.tiles.size&&l!==K.goal&&l!==K.shown) K.layers.splice(K.layers.indexOf(l),1); } }
  /* what a helper has worked out */
  take(d){ if(d.S){ for(const K of d.S.blocks) K.site=SITES[K.site]; this.scache.set(d.id,d.S); this.old.delete(d.id); } else if(d.b){ this.bcache.set(d.id,d.b); if(d.t) this.tcache.set(d.id,d.t); this.old.delete(d.id); } }
  /* names, pins, events and the campaign's own notes are not part of the picture */
  above(it){ return it.k!=='station'&&KINDS[it.k].shape==='point'||it.k==='event'||it.k==='label'||KINDS[it.k].group==='book'; }
  /* the parks whose paths go around something that changed */
  greens(ch,m){ const out=new Set(), L=ch.flat().filter(i=>i&&i.k!=='park'&&!this.above(i)&&(i.k==='building'||i.k==='station'||i.k==='water'||i.k==='yard'||KINDS[i.k].shape==='line')); if(L.length&&L.length<200) for(const p of m.items.values()) if(p.k==='park'&&L.some(i=>boxHit(box(p),box(i),30))) out.add(p); else if(p.k==='park'&&ch.some(q=>q.some(i=>i&&i.k==='park'&&i.id!==p.id&&boxHit(box(p),box(i))))) out.add(p); const A=ch.flat().filter(isAir); if(A.length&&A.length<200) for(const q of airStir(A,this.air,m.items)) out.add(q); return out; }
  /* what is different from last time: [[before, after]] */
  changes(m){ const W=this.was, out=[]; let fresh=0; for(const it of m.items.values()){ const w=W.get(it.id); if(w===it||w&&this.held.has(it.id)) continue; if(!w) fresh++; out.push([w,it]); } if(W.size+fresh!==m.items.size) for(const [id,w] of W) if(!m.items.has(id)) out.push([w,null]);
    for(const [w,it] of out) it?W.set(it.id,it):W.delete(w.id); if(out.length) this.near=null; const F=m.filter; /* the list of what is close by still holds the old ones */ return out.filter(([w,it])=>(F||w&&!this.above(w)||it&&!this.above(it))&&!(w&&it&&sameLook(w,it))); }
  worldOf(v,c,more){ const a=v.W/2/c.s*(1+more), b=v.H/2/c.s*(1+more); return [c.x-a,c.y-b,c.x+a,c.y+b]; }
  /* work out buildings and trees ahead of drawing them; false when time ran out */
  prep(m,v,rect,budget){ const b=v.show.buildings&&v.s>.42, t=v.show.roads&&v.s>.55, t0=performance.now(); let look=null;
    if(this.crew&&!this.crew.off){ let ok=true; const eye=this.eye||v;
      if(b||t) for(const it of this.around(m,rect)){ if(!isRoad(it.k)||it.k==='highway'||it.un||!boxHit(box(it),rect,150)) continue; const od=this.old.has(it.id), q=this.bcache.get(it.id), dress=b&&v.s>.6; if(od||b&&!q||t&&!this.tcache.has(it.id)||dress&&!q.dr){ ok=false; this.crew.ask(it,{trees:t||od,dress:dress||od},eye); } }
      if(v.show.buildings&&v.s>.16) for(const it of this.around(m,rect)) if((it.k==='hood'||it.k==='district')&&(this.old.has(it.id)||!this.scache.has(it.id))&&siteKind(it)&&boxHit(box(it),rect,30)){ ok=false; this.crew.ask(it,{site:1},eye); }
      return ok; }
    if(b||t) for(const it of this.around(m,rect)){ if(!isRoad(it.k)||it.k==='highway'||it.un||!boxHit(box(it),rect,150)) continue; const od=this.old.has(it.id), nb=b&&(od||!this.bcache.has(it.id)), nt=t&&(od||!this.tcache.has(it.id)), nd=b&&v.s>.6&&(nb||!this.bcache.get(it.id).dr); if(!nb&&!nt&&!nd) continue; if(performance.now()-t0>budget) return false; look=look||this.lookup(m); if(nb) this.bcache.set(it.id,buildingsAlong(it,look)); if(nt) this.tcache.set(it.id,treesAlong(it,look)); if(od){ this.old.delete(it.id); if(!nb) this.bcache.delete(it.id); if(!nt) this.tcache.delete(it.id); } if(nd){ if(nb&&performance.now()-t0>budget) return false; dressAlong(it,this.bcache.get(it.id),look); } }
    // whole sites, small areas before large ones
    if(v.show.buildings&&v.s>.16){ const L=[]; for(const it of this.around(m,rect)) if((it.k==='hood'||it.k==='district')&&(this.old.has(it.id)||this.jobs.has(it.id)||!this.scache.has(it.id))&&siteKind(it)&&boxHit(box(it),rect,30)) L.push(it);
      const size=q=>{ const b=box(q); return (b[2]-b[0])*(b[3]-b[1]); }; if(L.length>1) L.sort((a,b)=>size(a)-size(b));
      for(const it of L){ if(performance.now()-t0>budget) return false; let j=this.jobs.get(it.id); if(!j) this.jobs.set(it.id,j=siteJob(it,look=look||this.lookup(m),rect)); const done=j.run(t0+Math.max(4,budget)); if(done||!this.scache.has(it.id)) this.scache.set(it.id,j.S); if(!done) return false; this.jobs.delete(it.id); this.old.delete(it.id); } }
    return true; }
  /* the filled blocks in view */
  sites(m,view){ const out=[]; if(this.scache.size) for(const [id,q] of this.scache){ const it=m.items.get(id); if(it&&siteKind(it)&&boxHit(q.box,view,30)) out.push(q); } return out; }
  /* every building on screen, the one in front last: for finding what was clicked */
  get hits(){ const c=this.seen; if(!c) return []; const {m,view,lift,s}=c, out=[]; if(s<=.6||!c.on) return out; for(const it of m.items.values()){ if(it.un||it.gm&&c.player) continue; const b=isRoad(it.k)&&boxHit(box(it),view,150)&&this.bcache.get(it.id); if(!b) continue; for(const q of b) if(q.x>view[0]-70&&q.x<view[2]+70&&q.y>view[1]-70&&q.y<view[3]+110&&!this.taken(m,c,q)) out.push(q); if(b.among) for(const q of b.among.parts) if(boxHit(box(q.it),view,60)&&!this.taken(m,c,q)) out.push({lot:1,c:q.c,x:q.x,y:q.y,h:q.h,t:0,sd:q.sd,as:q.it}); }
    for(const S of this.sites(m,view)) for(const q of S.parts) if(boxHit(box(q.it),view,60)) out.push({c:q.c,x:q.x,y:q.y,h:q.h,t:0,sd:q.sd,as:q.it});
    for(const it of m.items.values()) if(it.k==='building'&&!it.un&&!(it.gm&&c.player)&&boxHit(box(it),view,330)){ const p=path(it), q=centroid(p); out.push({c:p,x:q[0],y:q[1],h:it.h||20,t:0,sd:hashStr(it.id),it}); } return lift?out.sort((a,b)=>layerOf(a.it)-layerOf(b.it)||a.y-b.y):out; }
  /* in a quiet moment, get the surroundings ready; true while there is more to do */
  ahead(m,v,budget){ if(this.bcache.size>1400){ const far=this.worldOf(v,v,3.4); for(const id of this.bcache.keys()){ const it=m.items.get(id); if(!it||!boxHit(box(it),far,150)){ this.bcache.delete(id); this.tcache.delete(id); this.old.delete(id); } } }
    const t0=performance.now(), more=!this.prep(m,v,this.worldOf(v,v,v.s>1?2.2:1.4),budget), crew=this.crew&&!this.crew.off, K=this.K; if(crew) this.crew.pump(m.items,m.ground); if(!K||!K.goal||v.frozen) return more;
    // the same place from further off, for when you zoom out
    for(const f of [.42,.17]){ const s=v.s*f; if(s<.006) break; const far={...v,s}; let L=K.layers.find(L=>L.s/s>.72&&L.s/s<1.4&&this.cells(L,far).every(([i,j])=>{ const t=L.tiles.get(i+','+j); return t&&t.c&&!t.part; })); if(L){ for(const [i,j] of this.cells(L,far)) L.tiles.get(i+','+j).used=t0; continue; }
      L=this.layer(s,K.goal.T,K.goal.Tp); for(const [i,j] of this.cells(L,far)){ const t=L.tiles.get(i+','+j); if(t&&t.c&&!t.part){ t.used=t0; continue; } if(crew&&t&&t.tried===this.crew.fresh&&t0-t.asked<200) continue; this.tile(m,far,L,i,j,4,crew?1e9:0,t&&t.part); if(performance.now()-t0>=budget) break; } if(crew) this.crew.pump(m.items,m.ground); this.trim(v); return true; }
    return more; }

  /* what lies in or near this part of the map; the list is kept while the view stays close by. Only the live map keeps one: it knows when something changes. */
  around(m,view){ if(!this.watched||this.held.size) return m.items.values(); let n=this.near; if(!n||n.of!==m.items||view[0]<n.b[0]||view[1]<n.b[1]||view[2]>n.b[2]||view[3]>n.b[3]){ const a=(view[2]-view[0])*.5+100, c=(view[3]-view[1])*.5+100, b=[view[0]-a,view[1]-c,view[2]+a,view[3]+c]; n=this.near={of:m.items,b,l:[...m.items.values()].filter(it=>KINDS[it.k].shape==='point'||boxHit(box(it),b,340))}; } return n.l; }
  /* sort what is in view by kind */
  gather(m,v,view,live){ const by={}, held=!live&&this.held.size?this.held:null; for(const k in KINDS) by[k]=[]; const far=v.s>.42?150:80;
    if(v.only){ for(const it of v.only) if(!it.un&&!(it.gm&&v.player)) by[it.k].push(it); this.fill(m,by,null); return by; } const up=v.lift&&v.lift.size?v.lift:null;
    for(let it of this.around(m,view)){ if(up&&up.has(it.id)){ if(!live) continue; it=m.items.get(it.id)||it; } if(held&&held.has(it.id)) it=held.get(it.id); if(it.un||it.gm&&v.player) continue; const sh=KINDS[it.k].shape; if(sh==='point'||boxHit(box(it),view,it.k==='building'?330:sh==='area'?240:far)) by[it.k].push(it); }
    const o=(a,b)=>(a.o||0)-(b.o||0)||(a.id<b.id?-1:1); by.district.sort(o); by.hood.sort(o); by.turf.sort(o); this.fill(m,by,[...by.hood,...by.district]); by.zone=by.zone.filter(z=>m.filter&&z.fl===m.filter.id&&!(v.player&&m.filter.gm)).sort(o); return by; }
  /* a building with no shape of its own is drawn as what its district and size make of it */
  fill(m,by,areas){ const all=()=>areas||(areas=[...m.items.values()].filter(q=>q.k==='hood'||q.k==='district')), L=by.building; for(let i=0;i<L.length;i++) L[i]=asDrawn(L[i],all); }
  aim(m,v){ const {W,H,s}=v; this.X=x=>(x-v.x)*s+W/2; this.Y=y=>(y-v.y)*s+H/2; this.F=m.filter&&!(v.player&&m.filter.gm)?m.filter:null; this.lift=v.show.buildings&&v.show.height&&s>.6?.24*clamp((s-.8)/1.1,0,1):0; }
  names(g,m,v){ const view=this.worldOf(v,v,0); this.aim(m,v); this.view=view; this.seen={m,view,lift:this.lift,s:v.s,on:v.show.buildings,player:v.player}; g.lineJoin='round'; g.lineCap='round'; g.globalAlpha=1; g.setLineDash([]); const by=this.gather(m,v,view,true); if(v.lit&&this.F) this.spotlight(g,m,v,by); this.labels(g,m,v,by,levelOf(v.s),this.X,this.Y,v.s); }
  /* one choice of the filter picked out: everything else goes dark. v.lit: the choice's id */
  spotlight(g,m,v,by){ const {X,Y}=this, d=this.dpr||1, c=this.dark||(this.dark=document.createElement('canvas')), q=c.getContext('2d'), w=Math.round(v.W*d), h=Math.round(v.H*d), on=it=>{ const t=filterLook(m,it,v.player); return t&&(t.id===v.lit||!v.player&&t.id2===v.lit); }, trace=(g,it)=>{ g.beginPath(); path(it).forEach((p,i)=>i?g.lineTo(X(p[0]),Y(p[1])):g.moveTo(X(p[0]),Y(p[1]))); g.closePath(); }, lit=[];
    if(c.width!==w||c.height!==h){ c.width=w; c.height=h; } q.setTransform(d,0,0,d,0,0); q.globalCompositeOperation='source-over'; q.clearRect(0,0,v.W,v.H); q.fillStyle='rgba(6,9,10,.62)'; q.fillRect(0,0,v.W,v.H);
    for(const k of ['land','district','hood','turf','park','building','zone']) for(const it of by[k]){ if(!filterLook(m,it,v.player)) continue; q.globalCompositeOperation='destination-out'; trace(q,it); q.fillStyle='#000'; q.fill(); if(on(it)) lit.push(it); else { q.globalCompositeOperation='source-over'; q.fillStyle='rgba(6,9,10,.62)'; q.fill(); } }
    g.drawImage(c,0,0,v.W,v.H); g.strokeStyle=INK.text; g.lineWidth=2.5; for(const it of lit){ trace(g,it); g.stroke(); }
    g.lineWidth=3; for(const k of ['pin','station']) for(const it of by[k]) if(on(it)){ g.beginPath(); g.arc(X(it.p[0][0]),Y(it.p[0][1])-(k==='pin'&&it.pt!=='town'?22:0),19,0,6.3); g.stroke(); } }

  base(g, m, v){
    const {W,H,s}=v, lvl=levelOf(s), view=v.rect||this.worldOf(v,v,0), by=this.gather(m,v,view), o=(a,b)=>(a.o||0)-(b.o||0)||(a.id<b.id?-1:1);
    if(v.rough) for(const k of ['alley','street','building','hill','rail','ferry','turf','zone','metro','pier','yard']) by[k]=[];
    this.aim(m,v); const X=this.X, Y=this.Y, F=this.F, look=it=>F?filterLook(m,it,v.player):null; this.view=view;
    const trace=(p,close)=>{ let lx=1e9,ly=1e9; p.forEach((q,i)=>{ const x=X(q[0]),y=Y(q[1]); if(i&&i<p.length-1&&Math.abs(x-lx)+Math.abs(y-ly)<1.2) return; i?g.lineTo(x,y):g.moveTo(x,y); lx=x;ly=y; }); if(close) g.closePath(); };
    g.lineJoin='round'; g.lineCap='round'; g.globalAlpha=1; g.setLineDash([]);

    // on its own, on top of the picture
    if(v.only){ if(v.show.buildings&&s>.42) this.buildings(g,m,v,by,view,X,Y,s); else if(v.show.buildings){ const up=this.rise(v); this.forms(g,m,v,by.building.filter(i=>shaped(i,up)),up); for(const it of by.building) if(!shaped(it,up)){ g.beginPath(); trace(path(it),1); g.fillStyle=this.roof(m,it,v); g.fill(); } } return; }
    // ground, sea, islands
    g.fillStyle=m.ground==='sea'?INK.sea:INK.land; g.fillRect(0,0,W,H);
    const shore=(p,clipIn)=>{ g.save(); g.beginPath(); if(clipIn){ trace(p,1); g.clip(); g.beginPath(); } trace(p,1);
      g.strokeStyle=INK.seaLine; for(const [w,a] of [[70,.10],[44,.13],[20,.18]]){ g.globalAlpha=a; g.lineWidth=Math.max(w*s*6,w*.55); g.stroke(); } g.restore(); };
    // where houses stand in gardens, grass between the lots too
    const green=v.show.buildings&&s>.6&&!v.rough?[...by.district,...by.hood].filter(i=>isHome(i.fab)&&!siteKind(i)):[], cuts=p=>{ let e=false; for(let i=0,j=p.length-1;i<p.length&&!e;j=i++) e=segRect(p[j],p[i],view); return e; }, grass=p=>{ if(!green.length) return; const mid=[(view[0]+view[2])/2,(view[1]+view[3])/2], edge=p&&cuts(p); if(p&&!edge&&!inPoly(mid[0],mid[1],p)) return; g.save(); if(edge){ g.beginPath(); trace(p,1); g.clip(); } g.fillStyle=BASE.lawn; g.globalAlpha=clamp((s-.6)/.2,0,1); let all=false; for(const i of green){ const q=path(i); if(!cuts(q)){ if(inPoly(mid[0],mid[1],q)&&!all){ all=true; g.fillRect(0,0,W,H); } continue; } g.beginPath(); trace(q,1); g.fill(); } g.restore(); };
    const air=v.show.buildings&&s>.03&&!F?(this.air=airfields(m.items,v,this.air)):null, airy={X,Y,s,view,up:v.show.buildings?this.rise(v):0}; this.airy=air;
    if(m.ground!=='sea'){ grass(); if(air) drawAirGrass(g,air,airy); }
    for(const it of [...by.water,...by.land].sort(o)){ const p=path(it), w=it.k==='water';
      if(!w) shore(p); g.beginPath(); trace(p,1); g.fillStyle=w?INK.sea:INK.land; g.fill(); if(w) shore(p,1); else { grass(p); if(air) { drawAirGrass(g,air,airy,()=>trace(p,1)); g.beginPath(); trace(p,1); } }
      g.strokeStyle=INK.seaLine; g.lineWidth=1.3; g.stroke(); }
    for(const it of by.river){ const w=Math.max(1.6,(it.w||80)*s); g.beginPath(); trace(path(it)); g.strokeStyle=INK.seaLine; g.lineWidth=w+2.4; g.stroke(); g.strokeStyle=INK.sea; g.lineWidth=w; g.stroke();
      for(const b of by.water){ g.save(); g.beginPath(); trace(path(b),1); g.clip(); g.beginPath(); trace(path(it)); g.lineWidth=w+5; g.stroke(); g.restore(); } } // no banks inside a bay
    // parks
    for(const it of by.pier) drawPier(g,it,{X,Y,s,up:v.show.buildings?this.rise(v):0});
    if(v.show.buildings&&s>.6&&!v.rough) this.grounds(g,by,X,Y,s);
    // district tint, or the colours of the chosen filter
    const stripes=(it,c,a)=>{ g.save(); g.beginPath(); trace(path(it),1); g.clip(); const b=box(it), x0=Math.max(0,X(b[0])), x1=Math.min(W,X(b[2])), y0=Math.max(0,Y(b[1])), y1=Math.min(H,Y(b[3])), gap=18, off=((X(b[0])+Y(b[1]))%gap+gap)%gap; g.strokeStyle=c; g.globalAlpha=a; g.lineWidth=6; g.beginPath(); for(let q=Math.floor((x0+y0)/gap)*gap+off; q<x1+y1+gap; q+=gap){ g.moveTo(q-y0,y0); g.lineTo(q-y1,y1); } g.stroke(); g.restore(); };
    const wash=(it,c,a)=>{ g.beginPath(); trace(path(it),1); g.fillStyle=c; g.globalAlpha=a; g.fill(); g.globalAlpha=1; };
    if(v.show.districts||F) for(const it of [...by.district,...by.hood]){ const q=look(it); if(F){ if(q){ wash(it,q.c,s<.36?.5:.28); if(q.c2) stripes(it,q.c2,s<.36?.55:.3); } else if(it.k==='district') wash(it,'#6d7a80',.1); } else if(it.k==='district'||it.c) wash(it,it.c||'#6d7a80',s<.36?.3:s<1.4?.16:.09); }
    for(const it of by.zone){ const q=look(it); wash(it,q?q.c:it.c||'#6d7a80',s<.36?.42:.22); if(q&&q.c2) stripes(it,q.c2,.4); }
    for(const it of by.park){ const p=path(it); g.beginPath(); trace(p,1); const lot=isLot(it); g.fillStyle=lot?'#2a2e2f':INK.park; g.globalAlpha=F?.55:1; g.fill(); g.globalAlpha=1; g.strokeStyle=lot?'#5c6361':INK.parkLine; g.lineWidth=1; g.stroke(); }
    const track={X,Y,s,view,F,up:v.show.buildings?this.rise(v):0,line:trace}; for(const it of by.yard.sort(o)) drawYard(g,it,track);
    if(v.show.buildings&&s>.16) for(const q of this.sites(m,view)) drawSite(g,q,track,s<=.42||v.rough);
    for(const it of by.hill) this.hill(g,it,X,Y,s);
    for(const it of by.park) this.park(g,m,v,it,by,s);
    // roads
    const mg=this.mg&&this.mg.items===m.items?this.mg:(this.mg=new Merges(m.items));
    const W_=(it,min)=>Math.max(min,(it.w||KINDS[it.k].w)*s), fade=clamp((s-.03)/.05,0,1), near=clamp((s-.75)/.9,0,1); // close up, roads turn to dark asphalt with pale kerbs
    const cutAt=new Map(), body=it=>{ const c=cutAt.get(it.id); if(!c) return path(it); const p=path(it), L=pathLen(p); return portion(p,c[0],L-c[1]); };
    const roads=(k,min,a)=>{ const list=by[k].filter(i=>!i.st&&!i.rp); if(!list.length||a<=0) return; g.globalAlpha=a;
      const groups=new Map(); for(const it of list){ const w=W_(it,min); const q=groups.get(w); q?q.push(it):groups.set(w,[it]); }
      if(s>.25||k==='highway'){ g.strokeStyle=k==='highway'?INK.casing:mix(INK.casing,'#5c6361',near); for(const [w,l] of groups){ g.lineWidth=w+Math.min(5,1.2+s*1.6)*(k==='highway'?1.6:1); g.beginPath(); for(const it of l) trace(body(it)); g.stroke(); } }
      return groups; };
    const paint=(groups,k,a)=>{ if(!groups) return; g.globalAlpha=a; g.strokeStyle=k==='highway'?INK[k]:mix(INK[k],k==='avenue'?'#2c3132':'#24292a',near); for(const [w,l] of groups){ g.lineWidth=w; g.beginPath(); for(const it of l) trace(body(it)); g.stroke(); } };
    // tunnels lie under everything else that runs on the ground, and show through it faintly
    const O={X,Y,s,trace}, half=it=>it.k==='metro'?clamp(s*4.5,1.9,6)*(it.tm==='tram'?.7:it.tm==='bus'?.5:1):it.k==='rail'?clamp(tubeHalf(it)*s,1.7,14):clamp((it.w||KINDS[it.k].w)*s*.5,it.k==='highway'?2.6:1.9,24), tint=it=>it.k==='metro'?mix(it.c||'#b99a4a','#ffffff',.22):it.k==='rail'?INK.rail:TUBE.edge;
    const under=[...(v.show.roads?['alley','street','avenue','highway'].flatMap(k=>by[k]):[]),...(v.show.transit&&!v.board?[...by.rail,...by.metro]:[])].filter(i=>i.st==='tunnel'), below=under.length&&s>.3&&!v.rough?(v.frozen?this.look||this.last:this.lookup(m)):null, mouthsAt=it=>below&&below.mouths.get(it.id)||[];
    const tunnel=(it,a)=>{ const [q,z]=mouthsAt(it).map(q=>q?q.t1-q.back:0), p=path(it); drawTube(g,q||z?portion(p,q||0,pathLen(p)-(z||0)):p,O,tint(it),half(it),a); };
    for(const it of under) if(it.k!=='metro') tunnel(it,.8);
    if(v.show.roads){
      const tone=k=>k==='highway'?INK[k]:mix(INK[k],k==='avenue'?'#2c3132':'#24292a',near), kerb=mix(INK.casing,'#5c6361',near), rim=Math.min(5,1.2+s*1.6);
      // rounded corners, tapers where a wide road becomes a narrow one, and fades where one kind of road meets another
      const C=s>.16&&!v.rough?this.corners(m,v,view).filter(q=>q.k!=='highway'&&(q.taper||q.mouth?s>(q.mouth?.28:.16):s>.4)):[], E=[];
      const blend=f=>{ const x=X(f.x),y=Y(f.y),q=g.createRadialGradient(x,y,f.r0*s,x,y,f.r1*s), a=tone(f.to), b=tone(f.k); q.addColorStop(0,a); q.addColorStop(.5,mixed(a,b,.42)); q.addColorStop(1,b); return q; }, shade=q=>q.f?q.f.s===s&&q.f.vx===v.x&&q.f.vy===v.y?q.f.g:(q.f.s=s,q.f.vx=v.x,q.f.vy=v.y,q.f.g=blend(q.f)):tone(q.k);
      const shape=q=>{ g.beginPath(); if(q.taper) q.taper.forEach((c,i)=>i?g.lineTo(X(c[0]),Y(c[1])):g.moveTo(X(c[0]),Y(c[1]))); else { g.moveTo(X(q.a[0]),Y(q.a[1])); g.quadraticCurveTo(X(q.c[0]),Y(q.c[1]),X(q.b[0]),Y(q.b[1])); g.lineTo(X(q.c[0]),Y(q.c[1])); } g.closePath(); };
      const stop=(it,e,back,len,fill,cut=[0,0])=>{ const p=path(it), L=pathLen(p), hw=W_(it,1.2)/s/2; len=Math.max(len,cut[0]+4,cut[1]+4); if(L<back+len+hw) return null; const c=cutAt.get(it.id)||[0,0]; if(c[e]) return null; c[e]=back+len; cutAt.set(it.id,c); let o; const q=e?portion(p,L-back,L-back-len-1):portion(p,back,back+len+1), d=dist(q[0],q[1])||1, ux=(q[1][0]-q[0][0])/d, uy=(q[1][1]-q[0][1])/d; E.push(o={it,fill,p:q,side:[1,-1].map((z,i)=>{ const l=beside(q,z*hw), c=cut[i], a=[l[0][0]+ux*c,l[0][1]+uy*c]; let n=1; while(n<l.length-1&&(l[n][0]-a[0])*ux+(l[n][1]-a[1])*uy<=0) n++; return [a,...l.slice(n)]; })}); return o; };
      for(const q of C) if(q.end){ const it=m.items.get(q.end); if(it&&!it.un&&!(it.gm&&v.player)) stop(it,q.e,q.back,q.len,()=>shade(q),q.cut); }
      // a road meets the way down into a tunnel with a square end
      if(s>.3&&!v.rough) for(const tn of under) if(isRoad(tn.k)){ const u=path(tn); for(const c of [u[0],u[u.length-1]]) for(const h of ['street','avenue','highway']) for(const it of by[h]) if(!it.st&&!it.rp){ const p=path(it), e=dist(p[0],c)<12?0:dist(p[p.length-1],c)<12?1:-1; if(e<0||stop(it,e,0,Math.min(12,pathLen(p)*.45),()=>tone(it.k))||cutAt.has(it.id)) continue; const hw=W_(it,1.2)/s/2; if(pathLen(p)<hw*2+12){ cutAt.set(it.id,[pathLen(p),0]); E.push({it,fill:()=>tone(it.k),p,side:[beside(p,hw),beside(p,-hw)]}); } } }
      // every other end: flush with the road it meets, or as suits a street that leads nowhere
      const bars=[], lost=[]; if(s>.4&&!v.rough){ const look=v.frozen?this.look||this.last:this.lookup(m), seen=[view[0]-40,view[1]-40,view[2]+40,view[3]+40]; if(look) for(const k of ['alley','street','avenue']) for(const it of by[k]) if(canEnd(it)) for(const e of [0,1]){ const p=path(it), z=e?p[p.length-1]:p[0]; if(z[0]<seen[0]||z[0]>seen[2]||z[1]<seen[1]||z[1]>seen[3]) continue; const n=endOf(look,it,e); if(!n||n.kind==='round'&&!n.pull) continue; const hw=wide(it), plain=()=>tone(it.k), len=Math.min(hw*1.6+3,pathLen(p)*.45);
        if(n.kind==='flush'){ if(n.back+Math.max(...n.cut)>1) lost.push([z[0],z[1],...(u=>e?[u.ux,u.uy]:[-u.ux,-u.uy])(pointAt(p,e?pathLen(p):0)),hw,n]); const t=n.to, up=t&&KINDS[t.k].rank<KINDS[it.k].rank, f=up&&{x:z[0],y:z[1],r0:t.hw,r1:t.hw+24,to:t.k,k:it.k}; const q=stop(it,e,n.back,f?Math.max(len,Math.min(f.r1+2,pathLen(p)*.45)):len,f?()=>blend(f):plain,n.cut);
          if(q&&n.turn!==undefined){ q.cap=1; const l=q.side[n.turn], a=l[0], c=q.side[1-n.turn][0], b=l[1]||a, u=dist(a,c)||1, w=dist(a,b)||1, r=Math.min(hw*.9,w*.8), A=[lerp(a[0],c[0],r/u),lerp(a[1],c[1],r/u)], B=[lerp(a[0],b[0],r/w),lerp(a[1],b[1],r/w)], bend=[0,.25,.5,.75,1].map(t=>[lerp(lerp(A[0],a[0],t),lerp(a[0],B[0],t),t),lerp(lerp(A[1],a[1],t),lerp(a[1],B[1],t),t)]); l.splice(0,1,...bend); } continue; }
        const q=stop(it,e,n.pull,n.kind==='bulb'?NECK:len,plain); if(!q) continue; if(n.kind==='bulb') q.side=bulbSides(it,e,n); else { if(n.kind!=='open') q.cap=1; bars.push([it,n]); } } }
      // no rounded corners where a road runs on past the end it is drawn with
      if(lost.length) for(let i=C.length-1;i>=0;i--){ const q=C[i]; if(q.c&&lost.some(([x,y,ux,uy,hw,n])=>[q.a,q.b].some(c=>{ const t=-(c[0]-x)*ux-(c[1]-y)*uy, w=(c[0]-x)*uy-(c[1]-y)*ux; return Math.abs(w)<hw+.6&&t>-3&&t<n.back+lerp(n.cut[1],n.cut[0],(w/hw+1)/2)-.4; }))) C.splice(i,1); }
      const A=[['alley',.4,clamp((s-.12)/.2,0,1)],['street',.55,fade*lerp(.95,1,clamp((s-.3)/.2,0,1))],['avenue',1.2,1]], gs=A.map(([k,m_,a])=>roads(k,m_,a));
      const ends=k=>{ for(const q of E) if(q.it.k===k){ g.beginPath(); trace([...q.side[0],...[...q.side[1]].reverse()],1); g.fillStyle=q.fill(q.p); g.fill(); } };
      if(C.length||E.length){ g.globalAlpha=1; g.lineJoin='round'; g.strokeStyle=kerb; g.lineCap='butt'; g.lineWidth=rim; if(E.length){ g.beginPath(); for(const q of E) { for(const l of q.side) trace(l); if(q.cap) trace([q.side[0][0],q.side[1][0]]); } g.stroke(); } g.lineCap='round'; for(const q of C) if(!q.mouth&&!q.end){ shape(q); g.stroke(); } }
      A.forEach(([k,,a],i)=>{ paint(gs[i],k,a); g.lineCap='butt'; for(const q of C) if(q.k===k&&q.mouth){ g.beginPath(); trace(q.mouth); g.strokeStyle=shade(q); g.lineWidth=Math.max(.55,q.w*s); g.stroke(); } g.lineCap='round'; ends(k); for(const q of C) if(q.k===k&&!q.mouth&&!q.end){ shape(q); g.fillStyle=shade(q); g.fill(); g.strokeStyle=g.fillStyle; g.lineWidth=.8; g.stroke(); } });
      for(const [it,n] of bars) drawBarrier(g,it,n,{X,Y,s});
      if(v.show.buildings&&s>.3) for(const q of this.sites(m,view)) drawMouths(g,q,track,kerb,rim);
      paint(roads('highway',2.4,1),'highway',1); g.globalAlpha=1; ends('highway');
      if(s>.5){ g.strokeStyle='#26292a'; g.lineCap='butt'; g.lineWidth=Math.max(1,.5*s); g.globalAlpha=clamp((s-.5)/.25,0,1); for(const it of by.highway) if(!it.st){ g.beginPath(); trace(path(it)); g.stroke(); } g.globalAlpha=1;
        if(s>1.1){ g.setLineDash([3.5*s,6*s]); g.strokeStyle='#a9a592'; g.lineWidth=Math.max(.8,.3*s); g.globalAlpha=.6; for(const it of by.avenue) if(!it.st){ g.beginPath(); trace(path(it)); g.stroke(); } g.setLineDash([]); g.globalAlpha=1; } g.lineCap='round'; }
    }
    // railways on the ground lie under the buildings beside them; with the transit board open they wait for the rest
    const railDeck=it=>Math.max(clamp(5*s,1.3,7)+3,s>.3?(((it.tk||1)-1)*TRACK_GAP+5.4)*s:0), plainRail=(it,a)=>{ const w=clamp(5*s,1.3,7); if(a<=0) return; g.globalAlpha=a; g.lineCap='butt'; g.beginPath(); trace(path(it)); g.strokeStyle=INK.casing; g.lineWidth=w+2; g.stroke(); g.strokeStyle=INK.rail; g.lineWidth=w; g.stroke(); g.strokeStyle=INK.casing; g.lineWidth=Math.max(.6,w-1.6); g.setLineDash([5,5]); g.stroke(); g.setLineDash([]); g.globalAlpha=1; g.lineCap='round'; };
    const railway=it=>{ const a=v.board?0:clamp((s-.28)/.2,0,1); plainRail(it,1-a); drawTrack(g,laid(it),{...track,a}); drawCars(g,[trainOf(it,laid(it)[(it.tk||1)>>1])],track); };
    if(v.show.transit&&!v.board){ const R=by.rail.filter(onGround), a=clamp((s-.28)/.2,0,1); for(const it of R) plainRail(it,1-a); if(a>0&&R.length){ const look=this.lookup(m), nets=R.map(it=>railNet(look,it)); drawNets(g,nets,{...track,a},s>.45&&v.show.buildings?this.sites(m,view).flatMap(q=>driveSlabs(q,nets)):null); drawCars(g,nets.map(n=>trainOf(n.it,n.lines[n.lines.length>>1])),track); } }
    // the ways down into tunnels
    for(const it of under) if(it.k==='metro') tunnel(it,.95);
    if(below) for(const it of under) for(const q of mouthsAt(it)) if(q&&boxHit(boxOf(q.p.slice(0,1)),view,120)) drawMouth(g,it,q,O,isRoad(it.k)?it.k==='highway'?INK.highway:mix(INK[it.k],it.k==='avenue'?'#2c3132':'#24292a',near):INK.rail,mix(INK.casing,'#5c6361',near),mix(INK.avenue,'#2c3132',near));
    if(s>.55&&v.show.roads&&!v.rough) this.streetTrees(g,m,v,by,view,X,Y,s);
    // buildings
        if(v.show.buildings&&s>.42&&!v.rough) this.buildings(g,m,v,by,view,X,Y,s);
    else if(v.show.buildings){ const up=this.rise(v), F_=by.building.filter(i=>shaped(i,up)); this.flats(g,m,v,F_,up); for(const it of by.building){ if(shaped(it,up)) continue; g.beginPath(); trace(path(it),1); g.fillStyle=this.roof(m,it,v); g.fill(); } this.forms(g,m,v,F_.filter(i=>!FORMS[i.bf].flat),up); }
    if(s>.3) for(const it of under) tunnel(it,it.k==='metro'?.5:.3);
    // bridges, causeways and raised roads stand above the rest
    const close=Math.max(1,s/2); // edges, posts and shadows keep their size on the ground from here in
    /* Shadows fall further from a line the higher it stands. Where one comes down to meet a road or track on the ground (or going into
       a tunnel), its shadow draws in under it over the last stretch; where it runs on to another raised piece, or just stops, it stays high. */
    let lines=null; const up=i=>i.st&&i.st!=='tunnel', kin=(a,b)=>isRoad(a.k)?isRoad(b.k):a.k===b.k, lands=(it,c)=>{ if(!lines) lines=[...m.items.values()].filter(i=>(isRoad(i.k)||i.k==='rail'||i.k==='metro')&&!i.rp&&!i.un&&!(i.gm&&v.player)); let ground=false; for(const o of lines){ if(o===it||o.id===it.id||!kin(it,o)||!boxHit(box(o),[...c,...c],24)) continue; const d=nearest(c[0],c[1],path(o)).d; if(d<=14+(isRoad(o.k)?wide(o)*.6:0)) { if(up(o)) return false; ground=true; } } return ground; };
    /* skip: how far in from each end it still lies on the road it joins. Gives where the shadow runs, and the part that has posts. */
    const fall=(it,skip=[0,0])=>{ if(it.rp===2&&!it.ow) skip=[0,0]; /* an overpass lies on its own road all the way: up over what it crosses and down again */ const p=path(it), L=pathLen(p), hop=it.rp===2&&!it.ow, ramp=hop?L*.34:Math.min(!it.rp&&(it.k==='street'||it.k==='alley')?60:100,L*.45), low=[p[0],p[p.length-1]].map(c=>lands(it,c)), T=new Set([0,L]); let l=0; for(let i=1;i<p.length;i++) T.add(Math.min(L,l+=dist(p[i-1],p[i])));
      low.forEach((z,e)=>{ if(z) for(let i=0;i<=16;i++){ const d=Math.min(L,skip[e]+ramp*i/16); T.add(e?L-d:d); } });
      const high=t=>{ let h=1; low.forEach((z,e)=>{ if(z){ const q=clamp(((e?L-t:t)-skip[e])/ramp,0,1); h=Math.min(h,q*q*(3-2*q)); } }); return h; };
      return {low,L,high,from:low.map((z,e)=>z?Math.min(L*.48,skip[e]+1.5):0),posts:low.map((z,e)=>z?Math.min(L*.48,skip[e]+ramp*.45):0),along:(a,b,at=[])=>[a,...[...T].filter(t=>t>a+.05&&t<b-.05).sort((x,y)=>x-y),b].map(t=>{ const q=pointAt(p,t), h=high(t); at.push(t); return [q.x+5*h,q.y+9*h]; })}; };
    const deck=(it,w,c,part)=>{ const p=path(it), far=s<.3, kind=it.st; g.lineCap='butt'; if(part==='top'){ g.beginPath(); trace(p); g.strokeStyle=c; g.lineWidth=w*(far?1:.9); g.lineCap='round'; g.stroke(); return; }
      if(kind==='causeway'){ g.beginPath(); trace(p); g.strokeStyle=INK.seaLine; g.lineWidth=w*1.9+5; g.stroke(); g.strokeStyle=INK.land; g.lineWidth=w*1.9+2.6; g.stroke(); }
      const F_=far?null:fall(it); if(!far){ g.save(); g.globalAlpha=.45; g.beginPath(); trace(F_.along(0,F_.L)); g.strokeStyle='#000'; g.lineWidth=w+3*close; g.stroke(); g.restore(); }
      g.beginPath(); trace(p); g.strokeStyle=INK.casing; g.lineWidth=w+(far?3:5*close); g.stroke();
      if(kind!=='causeway'){ g.strokeStyle='#d8d3c2'; g.lineWidth=w+(far?1.6:2.6*close); g.stroke(); } g.strokeStyle=c; g.lineWidth=w; g.stroke();
      if(!far&&kind!=='causeway'&&!bridgeOf(it)){ const gap=(kind==='raised'?22:46)*s, wide=w+(kind==='raised'?4:9)*close; g.setLineDash([Math.max(1.5,2.5*s),gap]); g.lineDashOffset=F_.posts[0]*s; g.beginPath(); trace(portion(p,F_.posts[0],F_.L-F_.posts[1])); g.strokeStyle='#d8d3c2'; g.globalAlpha=kind==='raised'?.35:.55; g.lineWidth=wide; g.stroke(); g.setLineDash([]); g.lineDashOffset=0; g.beginPath(); trace(p); g.globalAlpha=1; g.strokeStyle=c; g.lineWidth=w*.82; g.stroke(); }
      g.lineCap='round'; };
    /* From afar an exchange is only thin lines, and each ramp waits until it is big enough on screen to be told apart:
       the long outer ramps come first, then the short ones, then the loops. Edges, shadows and posts follow closer in. */
    const seen=it=>{ if(s>.3) return 1; const b=box(it); return clamp((Math.max(b[2]-b[0],b[3]-b[1])*s-5)/9,0,1)*clamp((s-.014)/.012,0,1); }, edge=clamp((s-.07)/.15,0,1), detail=clamp((s-.3)/.3,0,1);
    const thin=(it,w,c)=>{ const p=path(it); g.lineCap='butt'; if(edge>0){ g.beginPath(); trace(p); g.strokeStyle=INK.casing; g.lineWidth=w+3*edge; g.stroke(); g.strokeStyle='#d8d3c2'; g.lineWidth=w+1.6*edge; g.stroke(); } g.beginPath(); trace(p); g.strokeStyle=c; g.lineWidth=w; g.stroke(); g.lineCap='round'; };
    const spans=v.board?[]:bridgesOf([...(v.show.roads?['alley','street','avenue','highway'].flatMap(k=>by[k]):[]),...(v.show.transit?[...by.rail,...by.metro]:[])],[...['alley','street','avenue','highway'].flatMap(k=>by[k]),...by.rail,...by.metro]), BV={X,Y,s,W,H}, onScreen=it=>isRoad(it.k)?W_(it,it.k==='highway'?2.6:1.8):it.k==='rail'?railDeck(it):Math.max(s*9,3.4); for(const q of spans) bridgeFoot(g,q.it,BV,onScreen(q.it),q.mates);
    if(v.show.roads) { const D=[]; for(const k of ['alley','street','avenue','highway']) for(const it of by[k]) if(it.rp?seen(it)>0:it.st&&it.st!=='tunnel') D.push([it,W_(it,k==='highway'&&!it.rp?2.6:it.rp?(it.rp===2&&!it.ow?1.2:.8):1.8),null]);
      const skin=it=>it.rp===2&&!it.ow&&it.k!=='highway'?mix(INK.avenue,'#2c3132',near):it.rp||it.st?it.k==='highway'&&it.rp===2?INK.highway:it.k==='highway'||it.rp?'#8a8778':mix(INK[it.k],'#3a4041',near):it.k==='highway'?INK.highway:mix(INK[it.k],it.k==='avenue'?'#2c3132':'#24292a',near);
      /* the surface, in up to three pieces: each end runs into the colour of the road it joins */
      const parts=it=>{ const q=mg.ends(it), a=q.a?q.a.len:0, b=q.b?q.b.len:0, p=path(it); return {q,mid:a||b?portion(p,a,q.L-b):p,wide:a||b?portion(p,Math.max(0,a-1),Math.min(q.L,q.L-b+1)):p,ends:[q.a&&[q.a,portion(p,0,a)],q.b&&[q.b,portion(p,q.L,q.L-b)]].filter(Boolean)}; };
      const along=(z,c0,c1,keep)=>{ const a=z[1][0],b=z[1][z[1].length-1], l=g.createLinearGradient(X(a[0]),Y(a[1]),X(b[0]),Y(b[1])); l.addColorStop(0,c0); if(keep) l.addColorStop(keep,c0); if(c0!=='rgba(0,0,0,0)') l.addColorStop(keep+(1-keep)*.5,mixed(c0,c1,.5)); l.addColorStop(1,c1); return l; };
      const fill=(it,w,c,P)=>{ g.lineCap='butt'; g.lineWidth=w; g.beginPath(); trace(P.wide); g.strokeStyle=c; g.stroke(); for(const z of P.ends){ if(z[0].tip&&(z[0].o.st||z[0].o.k==='highway')&&!it.rp){ const [cx,cy]=z[0].at, a=pointAt(z[1],1), b=z[0].u, u=P.q.hw, h=z[0].hh, f=a.ux*b.ux+a.uy*b.uy<0?-1:1; g.beginPath(); for(const e of [1,-1]) trace([[cx,cy],[cx-a.uy*u*e,cy+a.ux*u*e],[cx-b.uy*h*e*f,cy+b.ux*h*e*f]],1); g.fillStyle=skin(z[0].o); g.fill(); } const f=along(z,it.rp===2&&!it.ow&&z[0].o.rp?c:skin(z[0].o),c,z[0].keep); if((z[0].w!==null||z[0].flare||z[0].slim)&&s>.3){ const half=mg.half(P.q), n=Math.max(2,Math.ceil(z[0].len/(z[0].flare?1.5:5))), q=[]; for(let i=0;i<=n;i++){ const u=pointAt(z[1],z[0].len*i/n); q.push([u.x,u.y]); } const h=i=>half(z===P.ends[0]&&P.q.a?z[0].len*i/n:P.q.L-z[0].len*i/n), l=beside(q,h), r=beside(q,i=>-h(i)); if(z[0].flare){ const a=pointAt(z[1],0), k=z[0].ext; for(const c of [l[0],r[0]]){ c[0]-=a.ux*k; c[1]-=a.uy*k; } } g.beginPath(); trace([...l,...r.reverse()],1); g.fillStyle=f; g.fill(); } else { g.beginPath(); trace(z[1]); g.strokeStyle=f; g.stroke(); } } g.lineCap='round'; };
      const span=(it,w,c)=>{ const P=parts(it), kind=it.st, S=fall(it,[P.q.a,P.q.b].map(z=>z&&z.over>0?z.over:0)); g.lineCap='butt';
        if(kind==='causeway'){ g.beginPath(); trace(path(it)); g.strokeStyle=INK.seaLine; g.lineWidth=w*1.9+5; g.stroke(); g.strokeStyle=INK.land; g.lineWidth=w*1.9+2.6; g.stroke(); }
        g.save(); g.globalAlpha=detail; g.lineWidth=w+3*close; const p=path(it), Q=P.q, far=z=>z?Math.min(Q.L*(it.rp===2&&!it.ow?.22:.48),z.tip?z.len:z.over+(z.o.k==='highway'?95:45)):0, a=S.low[0]?0:far(Q.a), b=S.low[1]?0:far(Q.b); for(const [z,l] of [[Q.a,a&&S.along(0,a)],[Q.b,b&&S.along(Q.L-b,Q.L).reverse()]]) if(z&&l){ g.beginPath(); trace(l); g.strokeStyle=along([z,l],'rgba(0,0,0,0)','rgba(0,0,0,.45)',z.tip?0:Math.min(.9,(z.over+(z.o.k==='highway'?35:0))/far(z))); g.stroke(); } g.beginPath(); if(S.low[0]||S.low[1]){ const at=[], l=S.along(a||S.from[0],Q.L-(b||S.from[1]),at), hw=mg.half(Q), n=i=>hw(at[i])+1.5*close/s*S.high(at[i]); trace([...beside(l,n),...beside(l,i=>-n(i)).reverse()],1); g.fillStyle='rgba(0,0,0,.45)'; g.fill(); /* as wide as the road is there */ } else { trace(S.along(a,Q.L-b)); g.strokeStyle='rgba(0,0,0,.45)'; g.stroke(); } g.restore();
        const K=mg.kerbs(it).l; g.beginPath(); for(const q of K) trace(q); g.strokeStyle=INK.casing; g.lineWidth=(3+2*detail)*close; g.stroke(); if(kind!=='causeway'){ g.strokeStyle='#d8d3c2'; g.lineWidth=(1.6+detail)*close; g.stroke();
          const A0=Math.max(P.q.a?P.q.a.len:0,S.posts[0]), B0=Math.max(P.q.b?P.q.b.len:0,S.posts[1]); g.beginPath(); if((it.rp!==2||it.ow)&&A0+B0<S.L-2&&!bridgeOf(it)) trace(portion(path(it),A0,S.L-B0)); g.setLineDash([Math.max(1.5,2.5*s),(kind==='raised'?22:46)*s]); g.lineDashOffset=(A0-(P.q.a?P.q.a.len:0))*s; g.globalAlpha=(kind==='raised'?.35:.55)*detail; g.lineWidth=w+(kind==='raised'?4:9)*close; g.stroke(); g.setLineDash([]); g.lineDashOffset=0; g.globalAlpha=1; }
        fill(it,w,c,P);
        if(s>.5&&!it.ow&&it.k==='highway'){ g.lineCap='butt'; g.beginPath(); trace(path(it)); g.strokeStyle='#26292a'; g.lineWidth=Math.max(1,.5*s); g.globalAlpha=clamp((s-.5)/.25,0,1); g.stroke(); g.globalAlpha=1; } else if(s>1.1&&!it.ow&&it.k==='avenue'){ g.lineCap='butt'; g.beginPath(); trace(path(it)); g.setLineDash([3.5*s,6*s]); g.strokeStyle='#a9a592'; g.lineWidth=Math.max(.8,.3*s); g.globalAlpha=.6; g.stroke(); g.setLineDash([]); g.globalAlpha=1; } g.lineCap='round'; };
      for(const q of D) q[2]=skin(q[0]);
      const rank=q=>q[0].rp===2?2:q[0].rp?1:0; D.sort((a,b)=>rank(a)-rank(b)); // ramps lie on the roads they join, bridges over both
      if(s<.3){ for(const o of [0,2]){ const l=D.filter(q=>(rank(q)===2)===(o===2)); for(const q of l){ if(!q[0].rp){ deck(...q); continue; } g.globalAlpha=seen(q[0]); thin(...q); g.globalAlpha=1; } for(const q of l) if(q[0].rp||q[0].k==='highway'){ if(q[0].rp) g.globalAlpha=seen(q[0]); fill(q[0],q[1],q[2],parts(q[0])); g.globalAlpha=1; } } }
      else { const nose=()=>{ for(const it of by.highway) if(!it.rp&&it.st!=='tunnel') for(const q of mg.noses(it)){ g.beginPath(); trace(q,1); g.fillStyle=skin(it); g.fill(); } }; let done=0; for(const q of D){ if(!done&&rank(q)){ nose(); done=1; } span(...q); } }
      // which way each ramp runs
      if(s>.55&&!v.rough){ g.strokeStyle='#22282a'; g.lineWidth=Math.max(1.2,1.5*s); g.globalAlpha=clamp((s-.55)/.25,0,.85); g.lineJoin='round'; g.beginPath(); for(const [it] of D) if(it.ow){ const p=path(it), L=pathLen(p), n=Math.max(1,Math.round(L/75)), a=Math.min(3.4,(it.w||9)*.3)*s; for(let i=0;i<n;i++){ const t=L*(i+.5)/n, M_=mg.ends(it); if(M_.a&&t<M_.a.over*.6||M_.b&&L-t<M_.b.over*.6) continue; const q=pointAt(p,t), x=X(q.x), y=Y(q.y); if(x<-20||y<-20||x>W+20||y>H+20) continue; const ux=q.ux*a, uy=q.uy*a; g.moveTo(x-ux*.7-uy,y-uy*.7+ux); g.lineTo(x+ux*.7,y+uy*.7); g.lineTo(x-ux*.7+uy,y-uy*.7-ux); } } g.stroke(); g.globalAlpha=1; } }
    // from further off each portal is a small mark across the line
    if(s>.045&&s<=.3) for(const it of under) if(it.k!=='metro'){ const p=path(it); for(const q of [p,[...p].reverse()]) drawPortalMark(g,{p:q},O,half(it)); }
    // rail and metro; with the transit board open the rest of the map steps back
    if(v.board){ g.globalAlpha=.5; g.fillStyle=INK.halo; g.fillRect(0,0,W,H); g.globalAlpha=1; }
    if(v.show.transit||v.board){
      for(const it of by.ferry){ g.beginPath(); trace(path(it)); g.strokeStyle=it.c||'#8fa9ad'; g.lineWidth=2; g.setLineDash(it.lane?[13,9]:[1.5,6]); g.stroke(); g.setLineDash([]); }
      // raised track: every deck first, then every floor, so where one branches off another no edge runs across the rails
      const high=by.rail.filter(i=>i.st&&i.st!=='tunnel'); for(const it of high) deck(it,railDeck(it),INK.casing); g.lineCap='butt'; g.strokeStyle=INK.casing; if(high.length>1) for(const it of high){ g.beginPath(); trace(path(it)); g.lineWidth=railDeck(it); g.stroke(); } g.lineCap='round';
      for(const it of by.rail){ if(it.st==='tunnel'){ if(v.board) drawTube(g,path(it),O,INK.rail,half(it),.8); } else if(it.st||v.board) railway(it); }
      const stops=v.board||v.rough?[]:this.stopsSeen(m,v,view), stopO={X,Y,s,up:v.show.height?this.rise(v):0}, front=A=>A.head&&centroid(A.head.p)[1]>A.y; for(const A of stops){ if(A.head&&!front(A)) this.form(g,m,v,A.head,stopO.up); drawStop(g,A,stopO,1); }
      const thin=it=>it.tm==='bus'?.5:it.tm==='tram'?.7:1, wide=it=>clamp(s*9,v.board?4.4:3.4,Math.max(9,s*3.1))*thin(it); by.metro.sort((a,b)=>thin(a)-thin(b)||(a.id<b.id?-1:1));
      for(const it of by.metro){ if(it.st==='tunnel'&&!v.board) continue; if(it.st&&it.st!=='tunnel'&&s>.3) deck(it,Math.max(s*9,3.4),'#2a2f30'); g.beginPath(); trace(path(it)); g.globalAlpha=.85; g.strokeStyle=INK.halo; g.lineWidth=wide(it)+2.5; g.stroke(); g.strokeStyle=it.c||'#b99a4a'; g.lineWidth=wide(it); g.stroke(); g.globalAlpha=1; }
      g.lineCap='butt'; for(const [p,c,it] of this.shared([...m.items.values()].filter(i=>i.k==='metro'&&!i.un&&!(i.gm&&v.player)))){ g.beginPath(); trace(p); g.setLineDash([12*Math.max(1,s/2.9),12*Math.max(1,s/2.9)]); g.strokeStyle=c; g.lineWidth=wide(it); g.stroke(); g.setLineDash([]); } g.lineCap='round';
      for(const A of stops){ drawStop(g,A,stopO); if(front(A)) this.form(g,m,v,A.head,stopO.up); }
      /* a building the tracks run through stands over them, from as far out as it stands up at all */
      if(stopO.up&&v.show.buildings&&!v.board&&!v.rough) for(const [A,b] of this.oversSeen(m,v,view)) this.form(g,m,v,b,stopO.up,A);
      if(v.trip) for(const [w,c] of [[13,INK.halo],[9,'#fff'],[5,null]]) for(const q of v.trip){ g.beginPath(); trace(q.p); g.setLineDash(q.c?[]:[2,9]); g.strokeStyle=c||q.c; g.lineWidth=q.c?w:w*.5; if(q.c||c) g.stroke(); g.setLineDash([]); }
    }
    for(const q of spans) bridgeOver(g,q.it,BV,onScreen(q.it),q.mates);
    // turf
    if(v.show.turf) for(const it of by.turf){ g.save(); g.beginPath(); trace(path(it),1); g.strokeStyle=it.c||INK.red; g.fillStyle=it.c||INK.red; g.globalAlpha=.12; g.fill(); g.globalAlpha=.9; g.lineWidth=2; g.setLineDash([9,5]); g.stroke(); g.setLineDash([]); g.clip();
      const b=box(it), x0=Math.max(0,X(b[0])), x1=Math.min(W,X(b[2])), y0=Math.max(0,Y(b[1])), y1=Math.min(H,Y(b[3])), gap=11, off=((X(b[0])+Y(b[1]))%gap+gap)%gap; g.globalAlpha=.42; g.lineWidth=1.3; g.beginPath();
      for(let q=Math.floor((x0+y0)/gap)*gap+off; q<x1+y1; q+=gap){ g.moveTo(q-y0,y0); g.lineTo(q-y1,y1); } g.stroke(); g.restore(); }
    // district borders
    for(const it of by.zone){ const q=look(it); g.beginPath(); trace(path(it),1); g.strokeStyle=q?q.c:it.c||'#a7aaa3'; g.lineWidth=2.4; g.stroke(); }
    if(v.show.districts) for(const it of [...by.district,...by.hood]){ const hood=it.k==='hood'; if(hood&&s<.06) continue; g.beginPath(); trace(path(it),1); g.strokeStyle=F?'#a7aaa3':it.c||(hood?'#a7aaa3':'#6d7a80'); g.globalAlpha=hood?.6:.85; g.lineWidth=lvl<2&&!hood?1.3:1.6; g.setLineDash(hood?[4,5]:lvl<2?[]:[10,6]); g.stroke(); g.setLineDash([]); g.globalAlpha=1; }
    // tracing sketch
    const k=m.sketch; if(k&&m.sketchImg&&v.show.sketch&&!v.export){ g.globalAlpha=k.op??.5; const iw=k.w*s, ih=iw*m.sketchImg.naturalHeight/m.sketchImg.naturalWidth; g.drawImage(m.sketchImg,X(k.x)-iw/2,Y(k.y)-ih/2,iw,ih); g.globalAlpha=1; }
  }

  /* rounded street corners, worked out a tile at a time and kept until a road there changes */
  corners(m,v,view){ const C=640, out=[]; let roads=null; for(let i=Math.floor((view[0]-60)/C);i<=Math.floor((view[2]+60)/C);i++) for(let j=Math.floor((view[1]-60)/C);j<=Math.floor((view[3]+60)/C);j++){ const k=i+','+j; let t=this.tiles.get(k); if(!t){ if(v.frozen) continue; roads=roads||[...m.items.values()].filter(q=>isRoad(q.k)); const b=[i*C,j*C,i*C+C,j*C+C]; t={b,l:new Joints(roads,b).all()}; if(!v.export) this.tiles.set(k,t); } for(const q of t.l) out.push(q); } return out; }
  /* the stations in view, from the north down */
  stopsSeen(m,v,view){ if(v.s<=.38||!v.show.transit) return []; const out=[]; for(const A of this.lookup(m).stops.values()){ const it=m.items.get(A.st.id); if(it&&!it.un&&!(it.gm&&v.player)&&A.x>view[0]-80&&A.x<view[2]+80&&A.y>view[1]-80&&A.y<view[3]+95) out.push(A); } return out.sort((a,b)=>a.y-b.y||(a.st.id<b.st.id?-1:1)); }
  oversSeen(m,v,view){ const out=[]; for(const A of this.lookup(m).stops.values()){ const it=A.over&&m.items.get(A.st.id), b=it&&m.items.get(A.over); if(!b||it.un||it.gm&&v.player||b.un||b.gm&&v.player||v.lift&&v.lift.has(b.id)) continue; const q=box(b); if(q[0]<view[2]+20&&q[2]>view[0]-20&&q[1]<view[3]+95&&q[3]>view[1]-20) out.push([A,b]); } return out.sort((p,q)=>p[0].y-q[0].y||(p[1].id<q[1].id?-1:1)); }
  /* shaped landmarks stand up from ward level on, well before ordinary blocks do */
  rise(v){ return v.show.height?clamp((v.s-.1)/.15,0,1):0; }
  form(g,m,v,it,up,A){ const b=box(it); if(Math.max(b[2]-b[0],b[3]-b[1])*v.s<(it.make||(FORMS[it.bf]||{}).fine?4:9)){ g.beginPath(); it.p.forEach((c,i)=>i?g.lineTo(this.X(c[0]),this.Y(c[1])):g.moveTo(this.X(c[0]),this.Y(c[1]))); g.closePath(); g.fillStyle=this.roof(m,it,v); g.fill(); return; } const q=this.F&&filterLook(m,it,v.player); drawForm(g,it,{X:this.X,Y:this.Y,s:v.s,up,c:q&&q.c,c2:q&&q.c,lines:q?null:A&&A.colors}); }
  /* what lies flat under everything that stands: airfields as a whole, the rest one by one */
  flats(g,m,v,list,up){ const air=this.airy&&!v.only; if(air) drawAirfield(g,this.airy,{X:this.X,Y:this.Y,s:v.s,view:this.view,up}); this.forms(g,m,v,list.filter(i=>FORMS[i.bf].flat&&!(air&&AIR_FLAT[i.bf])),up); }
  forms(g,m,v,list,up){ g.lineJoin='round'; for(const it of cranesOver(list.sort((a,b)=>layerOf(a)-layerOf(b)||centroid(a.p)[1]-centroid(b.p)[1]))) this.form(g,m,v,it,up); }
  /* a lot whose building is a place of its own, drawn by itself. Where players can't see that, the street's own building stands there */
  taken(m,v,q){ const it=q.own&&m.items.get(q.own); return !!it&&!(it.gm&&v.player); }
  roof(m,it,v){ const q=this.F&&filterLook(m,it,v.player); return q?q.c:PLAINLY[it.bf]?everydayLook(it).wall:it.c||(FORMS[it.bf]||{}).c||it.rl&&INK.roof[it.rl.t]||INK.placeRoof; }

  /* where two lines run along the same track, both colours show in turn */
  shared(list){ const thin=it=>it.tm==='bus'?.5:it.tm==='tram'?.7:1; list.sort((a,b)=>thin(a)-thin(b)||(a.id<b.id?-1:1)); if(this.sh&&this.sh.k.length===list.length&&this.sh.k.every((q,i)=>q===list[i])) return this.sh.v; const v=[]; list.forEach((b,i)=>{ if(!i) return; const p=path(b); let run=[], on=null; const end=()=>{ if(run.length>1) v.push([run,on.c||'#b99a4a',on]); run=[]; };
      for(let j=1;j<p.length;j++){ const n=Math.max(1,Math.ceil(dist(p[j-1],p[j])/40)); for(let q=0;q<n;q++){ const at=f=>[lerp(p[j-1][0],p[j][0],f/n),lerp(p[j-1][1],p[j][1],f/n)], m=at(q+.5), o=list.slice(0,i).find(a=>boxHit(box(a),[...m,...m],14)&&nearest(m[0],m[1],path(a)).d<14); if(o!==on) end(); on=o; if(o){ if(!run.length) run.push(at(q)); run.push(at(q+1)); } } } end(); });
    this.sh={k:[...list],v}; return v; }

  /* what lies inside a park. Water drawn in it shows through, too. */
  park(g,m,v,it,by,s){ const {X,Y,view}=this, W=by.water.filter(q=>boxHit(box(q),box(it))&&((q.o||0)>(it.o||0)||Math.abs(area(path(q)))<Math.abs(area(path(it))))), V=by.river.filter(q=>q.st!=='tunnel'&&boxHit(box(q),box(it),(q.w||80)/2));
    const z=box(it); if(s*Math.max(z[2]-z[0],z[3]-z[1])>18&&s>.05){ const K=parkPlan(it,v.frozen?this.look||this.last:v.rough&&!this.pcache.has(it.id)?null:this.lookup(m),this.pcache); if(K&&!v.rough&&isLot(it)) drawLot(g,K,{X,Y,s,view}); else if(K&&!v.rough){ const up=this.rise(v); drawPark(g,K,{X,Y,s,view,forms:l=>{ if(v.show.buildings) for(const q of l) drawForm(g,q,{X,Y,s,up}); }}); } }
    if(W.length||V.length){ const line=(p,c)=>{ g.beginPath(); p.forEach((q,i)=>i?g.lineTo(X(q[0]),Y(q[1])):g.moveTo(X(q[0]),Y(q[1]))); if(c) g.closePath(); }; g.save(); line(path(it),1); g.clip(); for(const [c,e] of [[s>.35?'#6b6650':'#33545a',s>.35?2.2*s:2.4],['#142a30',0]]){ for(const q of W){ line(path(q),1); g.fillStyle=g.strokeStyle=c; g.lineWidth=e; g.fill(); if(e) g.stroke(); } for(const q of V){ line(path(q)); g.strokeStyle=c; g.lineWidth=Math.max(1.6,(q.w||80)*s)+e; g.stroke(); } } g.restore(); } }

  /* high ground: terraces that lighten as they climb, shaded on the side away from the light, with map-maker's ticks running downhill */
  hill(g,it,X,Y,s){ let c=this.hills.get(it); if(!c){ const p=path(it), m=middle(it), n=clamp(Math.round((it.ht||40)/14),2,8), sg=area(p)>0?1:-1; c={ring:[],dark:new Path2D(),lit:new Path2D(),tick:new Path2D()};
      for(let r=0;r<n;r++){ const f=1-r/(n+.4), q=p.map((a,i)=>{ const w=1+noise(i/7,r*3,7)*.05*(r?1:0); return [m[0]+(a[0]-m[0])*f*w,m[1]+(a[1]-m[1])*f*w]; }), z=new Path2D(); q.forEach((a,i)=>i?z.lineTo(a[0],a[1]):z.moveTo(a[0],a[1])); z.closePath(); c.ring.push(z); let l=0;
        for(let i=0;i<q.length;i++){ const a=q[i],b=q[(i+1)%q.length],L=dist(a,b); if(L<.1) continue; const nx=(b[1]-a[1])/L*sg,ny=-(b[0]-a[0])/L*sg,t=nx*-.7+ny*-.7, P=t<-.1?c.dark:t>.1?c.lit:null; if(P){ P.moveTo(a[0],a[1]); P.lineTo(b[0],b[1]); }
          for(;l<L;l+=17){ const x=lerp(a[0],b[0],l/L),y=lerp(a[1],b[1],l/L),k=9+hash2(i,l|0,r)*13; c.tick.moveTo(x,y); c.tick.lineTo(x+nx*k,y+ny*k); } l-=L; } } this.hills.set(it,c); }
    g.save(); g.translate(X(0),Y(0)); g.scale(s,s); g.lineCap='round'; for(const z of c.ring){ g.fillStyle='rgba(226,216,186,.035)'; g.fill(z); } g.lineWidth=Math.max(9,3/s); g.strokeStyle='rgba(0,0,0,.26)'; g.stroke(c.dark); g.lineWidth=Math.max(4,1.4/s); g.strokeStyle='rgba(226,216,186,.13)'; g.stroke(c.lit); if(s>.09){ g.lineWidth=Math.max(1,.8/s); g.strokeStyle='rgba(226,216,186,.17)'; g.stroke(c.tick); } g.restore(); }
  /* trees along the streets, and in the yards where houses stand apart (tr: how many, out of 100) */
  streetTrees(g,m,v,by,view,X,Y,s){ const look=v.cached?null:this.lookup(m), L=[], W=by.park.flatMap(q=>isLot(q)&&this.pcache.get(q.id)?.plan?.gates||[]);
    for(const k of ['street','avenue']) for(const it of by[k]){ let l=this.tcache.get(it.id); if(!l||look&&this.old.has(it.id)){ if(!look) continue; l=treesAlong(it,look); this.tcache.set(it.id,l); }
      for(const [x,y,r] of l){ if(x<view[0]-9||x>view[2]+9||y<view[1]-9||y>view[3]+13||W.some(e=>inDrive(e,x,y))) continue; L.push([x,y,r,0]); } }
    if(!L.length) return; g.save(); g.translate(X(0),Y(0)); g.scale(s,s); drawTrees(g,L.sort(byDepth),pxPerMetre(g,s),.06); g.restore(); }

  /* the ground of the lots along the streets */
pieces(by){ const L=[]; for(const k of ['alley','street','avenue']) for(const it of by[k]){ const b=this.bcache.get(it.id); if(b&&b.dr&&(k!=='alley'||b.length)) for(const D of b.dr) if(boxHit(D.box,this.view,0)) L.push(typeof readyPiece==='undefined'?D:readyPiece(D)); } return L; }
  grounds(g,by,X,Y,s){ const L=this.pieces(by); if(!L.length) return; g.save(); g.transform(s,0,0,s,X(0),Y(0)); g.lineCap='butt'; drawGround(g,L,s,clamp((s-.6)/.2,0,1),this.view); g.restore(); }
  /* light from the shop windows, on the pavement */
  glow(g,by,X,Y,s){ g.save(); g.transform(s,0,0,s,X(0),Y(0)); g.fillStyle=INK.lit; g.globalAlpha=.09; for(const D of this.pieces(by)) if(D.q.glow) g.fill(D.q.glow); redGlow(g,this.pieces(by),s); chinaGlow(g,this.pieces(by),s); g.restore(); }

  buildings(g,m,v,by,view,X,Y,s){ if(s>1.1) this.glow(g,by,X,Y,s);
    const look=v.cached?null:this.lookup(m), list=[], small=s<=.6, plain=[];
    for(const k of ['alley','street','avenue']) for(const it of by[k]){ let b=this.bcache.get(it.id);
      if(!b||look&&this.old.has(it.id)){ if(!look) continue; b=buildingsAlong(it,look); this.bcache.set(it.id,b); }
      if(small){ if(b.length||b.among&&b.among.parts.length) plain.push(b); continue; }
      if(b.among) for(const q of b.among.parts) if(boxHit(box(q.it),view,q.h+20)&&!this.taken(m,v,q)) list.push(q);
      for(const q of b) if(q.x>view[0]-70&&q.x<view[2]+70&&q.y>view[1]-70&&q.y<view[3]+110&&!this.taken(m,v,q)) list.push(q); }
    if(!v.only) for(const S of this.sites(m,view)) for(const q of S.parts) if(boxHit(box(q.it),view,q.h+20)) list.push(q);
    for(const it of by.building){ const p=path(it), c=centroid(p); list.push({c:p,x:c[0],y:c[1],h:it.h||20,sd:hashStr(it.id),it,...(asOnStreet(it.rf)&&!it.bf&&p.length===4?{f:it.rf,w:hashStr(it.id)%97,dk:it.dk,...it.rl}:{}),t:0}); }
    const ways=v.board?[]:this.stopsSeen(m,v,view).flatMap(A=>A.blds.filter(b=>b!==A.head)); for(const it of ways){ const c=centroid(it.p); list.push({c:it.p,x:c[0],y:c[1],h:it.h,t:0,sd:hashStr(it.id),it}); }
    const lift=v.show.height?.24*clamp((s-.8)/1.1,0,1):0, poly=(c,dy)=>{ for(let i=0;i<c.length;i++){ const x=X(c[i][0]),y=Y(c[i][1])-dy; i?g.lineTo(x,y):g.moveTo(x,y); } g.closePath(); };
    if(small){ // far out: each road's buildings are one ready-made shape
      g.save(); g.transform(s,0,0,s,X(0),Y(0)); for(const b of plain){ if(!b.shape){ b.shape=INK.roof.map(()=>new Path2D()); for(const q of b.among?[...b,...b.among.parts.filter(q=>!FORMS[q.it.bf].flat)]:b){ if(q.own) continue; const p=b.shape[q.t]; (q.far||q.c).forEach((c,i)=>i?p.lineTo(c[0],c[1]):p.moveTo(c[0],c[1])); p.closePath(); } } b.shape.forEach((p,i)=>{ g.fillStyle=INK.roof[i]; g.fill(p); }); } g.restore(); }
    if(!lift){ // flat footprints, drawn in a few big batches
      if(s>.6){ g.beginPath(); const e=1.5*s; for(const q of list){ if(q.it&&(q.it.make||FORMS[q.it.bf])) continue; for(let i=0;i<q.c.length;i++){ const x=X(q.c[i][0])+e,y=Y(q.c[i][1])+e; i?g.lineTo(x,y):g.moveTo(x,y); } g.closePath(); } g.fillStyle=INK.casing; g.fill('nonzero'); }
      for(let t=0;t<INK.roof.length;t++){ g.beginPath(); for(const q of list) if(q.t===t&&!q.it) poly(q.c,0); g.fillStyle=INK.roof[t]; g.fill('nonzero'); }
      const up=this.rise(v), F_=list.filter(q=>q.it&&shaped(q.it,up)).map(q=>q.it); this.flats(g,m,v,F_,up); for(const q of list) if(q.it&&!q.it.make&&!shaped(q.it,up)){ g.beginPath(); poly(q.c,0); g.fillStyle=this.roof(m,q.it,v); g.fill(); }
      this.forms(g,m,v,[...F_.filter(i=>!FORMS[i.bf].flat),...ways],up);
      return; }
    const dress={X,Y,s,lift,shades:this.shades=this.shades||new Map()}; cranesOver(list.sort((a,b)=>layerOf(a.it)-layerOf(b.it)||a.y-b.y),q=>q.it); if(!v.only) this.flats(g,m,v,[],this.rise(v));
    for(const q of list){ if(q.it&&AIR_FLAT[q.it.bf]&&this.airy&&!v.only) continue; const c=q.c, dy=Math.min(q.h,260)*lift*s; if(!q.it&&(X(q.x)<-90*s||X(q.x)>v.W+90*s)) continue;
      if(q.it&&(q.it.make||FORMS[q.it.bf])){ this.form(g,m,v,q.it,this.rise(v)); continue; }
      const T=s>1.05&&townTower(q); if(T){ this.form(g,m,v,T,lift*1.25/liftOf(T.h)); continue; } // stands a little over its neighbors, not as high as a landmark
      if(DRESSED(q)&&(s>1.05||DRESS[q.f].home)){ dress.top=q.it?this.roof(m,q.it,v):INK.roof[q.t]; drawHouse(g,q,dress); continue; }
      if(q.f==='shack'&&s>1.05&&c.length===4){ dress.top=q.it?this.roof(m,q.it,v):null; drawShack(g,q,dress); continue; }
      const cw=area(c)>0;
      for(let i=0;i<c.length;i++){ let a=c[i],b=c[(i+1)%c.length]; if(!cw)[a,b]=[b,a]; if(b[0]>=a[0]-.01) continue; // wall faces the viewer
        const ax=X(b[0]),ay=Y(b[1]),bx=X(a[0]),by_=Y(a[1]); g.beginPath(); g.moveTo(ax,ay); g.lineTo(bx,by_); g.lineTo(bx,by_-dy); g.lineTo(ax,ay-dy); g.closePath(); g.fillStyle=INK.wall; g.fill();
        if(s>1.7&&dy>5){ const len=Math.hypot(bx-ax,by_-ay), cols=clamp(Math.floor(len/(3.4*s)),1,14), rows=clamp(Math.floor(dy/Math.max(3.4,3.6*lift*s)),1,26), ww=(bx-ax)/cols, sl=(by_-ay)/cols, rh=dy/rows; g.beginPath();
          for(let r=0;r<rows;r++) for(let k=0;k<cols;k++) if(!q.dk&&hash2(k+i*31,r,q.sd)<.2){ const x=ax+ww*(k+.28),y=ay+sl*(k+.28)-rh*(r+.25); g.moveTo(x,y); g.lineTo(x+ww*.44,y+sl*.44); g.lineTo(x+ww*.44,y+sl*.44-rh*.5); g.lineTo(x,y-rh*.5); g.closePath(); }
          g.fillStyle=INK.lit; g.globalAlpha=.8; g.fill(); g.globalAlpha=1; } }
      g.beginPath(); poly(c,dy); g.fillStyle=q.it?this.roof(m,q.it,v):INK.roof[q.t]; g.fill(); g.strokeStyle=INK.edge; g.lineWidth=.8; g.stroke();
      if(s>2&&q.h>24&&!q.it&&!DRESSED(q)){ const x=X(q.x),y=Y(q.y)-dy,f=.42; g.beginPath(); c.forEach((p,i)=>{ const px=x+(X(p[0])-x)*f,py=y+(Y(p[1])-Y(q.y))*f; i?g.lineTo(px,py):g.moveTo(px,py); }); g.closePath(); g.fillStyle=INK.wall; g.globalAlpha=.5; g.fill(); g.globalAlpha=1; }
    }
  }

  /* What was on the last screen, so names stay put while the map moves: one that is up keeps its place until something
     more important truly needs it, and names come and go softly. Pictures for saving start from nothing. */
  recall(m,v){ const N=this.shownNames||(this.shownNames=new Map()), now=performance.now(), first=v.export||this.namesOf!==m.items; if(first||N.size>4000) N.clear(); if(!v.export) this.namesOf=m.items; this.fading=false;
    const n=this.nameTurn=(this.nameTurn||0)+1, step=clamp(now-(this.nameAt||0),8,50)/170, soft=!(first||v.frozen||this.calm); this.nameAt=now;
    return { was:k=>{ const q=N.get(k); return !!q&&q.on===n-1; },
      /* how strongly to draw it now; ok: there is room for it */
      show:(k,ok)=>{ let q=N.get(k); if(!q){ if(!ok) return 0; N.set(k,q={a:0,on:0,n:0}); } if(q.n!==n-1) q.a=0; q.a=soft?clamp(q.a+(ok?step:-step),0,1):ok?1:0; if(ok) q.on=n; if(q.a>0) q.n=n; if(q.a>0&&q.a<1) this.fading=true; return q.a; } }; }
  labels(g,m,v,by,lvl,X,Y,s){ const F=this.F, past=this.recall(m,v);
    const taken=[]; this.lab=[]; const W=v.W,H=v.H;
    const free=(x,y,w,h,was)=>{ const b=[x-w/2,y-h/2,x+w/2,y+h/2]; if(taken.some(t=>boxHit(t,b,was?-3:2))) return false; taken.push(b); return true; };
    const seen=(it)=>{ const z=v.show.pins?levelsOf(it):KINDS[it.k].z; if(v.board&&it.k==='station'&&s>.03) return lvl>=(it.z0?it.z0-1:0); return lvl>=(it.z0??z[0])&&lvl<=(it.z1??z[1]); };
    const put=(txt,x,y,o)=>{ g.font=`${o.w||600} ${o.px}px ${FONTS[o.f||'street']}`; g.letterSpacing=(o.ls||0)+'px'; g.textAlign='center'; g.textBaseline='middle';
      const lines=txt.split('\n'), lh=o.px*1.08, w=Math.max(...lines.map(l=>this.size(g,l,o.ls,o))), h=lh*lines.length;
      if(x+w/2<0||x-w/2>W||y+h<0||y-h>H) { g.letterSpacing='0px'; return false; }
      const key=o.it&&!o.force?(o.key||'n')+o.it.id:null, ok=o.force||free(x,y,w,h,key&&past.was(key)), al=key?past.show(key,ok):ok?1:0; if(!al){ g.letterSpacing='0px'; return false; } if(o.force) taken.push([x-w/2,y-h/2,x+w/2,y+h/2]);
      g.save(); g.translate(x+(o.ls||0)/2,y); if(o.rot) g.rotate(o.rot*Math.PI/180); g.globalAlpha=(o.a??1)*al; g.strokeStyle=INK.halo; g.lineWidth=Math.max(3,o.px*.2); g.fillStyle=o.c||INK.text;
      lines.forEach((l,i)=>{ const yy=(i-(lines.length-1)/2)*lh; this.halo(g,l,0,yy,o.px,o)||g.fillText(l,0,yy); }); g.restore(); g.letterSpacing='0px'; g.globalAlpha=1; if(o.it&&ok) this.lab.push([o.it.id,x-w/2,y-h/2,x+w/2,y+h/2]); return ok; };
    const wrap=(t,n)=>{ if(t.includes('\n')||t.length<=n) return t; const w=t.split(' '); let l='',out=[]; for(const q of w){ if(l&&(l+' '+q).length>n){out.push(l);l=q;} else l=l?l+' '+q:q; } out.push(l); return out.join('\n'); };
    const spot=it=>it.lx!=null?[it.lx,it.ly]:middle(it);
    const reach=it=>{ const b=box(it); return Math.min(b[2]-b[0],b[3]-b[1])*s; };

    // Every pin: plain markers, and the pins that buildings and parks carry themselves. On a building it stands on the roof, with the name at its foot.
    const up=v.show.buildings?this.rise(v):0, own=it=>pinOf(it)&&!(v.player&&it.gp), pins=[], pinned=new Set(), roof=it=>FORMS[it.bf]?(it.h||20)*liftOf(it.h||20)*up*s*(FORMS[it.bf].hub?1.42:.9):Math.min(it.h||20,260)*this.lift*s;
    const tops=up?by.building.filter(i=>FORMS[i.bf]):[];
    if(v.show.pins) for(const it of [...by.pin,...by.building,...by.park]){ if(!own(it)) continue; if(!seen(it)){ if(it.k!=='park') pinned.add(it.id); continue; } const a=arriving(it,s); if(it.k==='park'&&!it.pl&&reach(it)<30){ pinned.add(it.id); continue; }
      const q=it.k==='pin'?it.p[0]:it.k==='park'?spot(it):middle(it), b=it.k==='building'?it:it.k==='pin'&&it.pt!=='town'?tops.find(b=>inItem(q[0],q[1],b)):null, x=X(q[0]), y0=Y(q[1]), foot=b?Y(box(b)[3])-y0+9:0; pinned.add(it.id); pins.push({it,q:pinOf(it),a,x,y:y0-(b?roof(b):0),y0,under:b?Math.max(11,foot>120?11:foot):11}); }
    pins.sort((a,b)=>a.y0-b.y0);
    // points first: they hold their place
    if((v.show.transit||v.board)&&s>.03) for(const it of by.station){ if(!seen(it)) continue; const x=X(it.p[0][0]),y=Y(it.p[0][1]); if(x<-20||x>W+20||y<-20||y>H+20) continue; const r=(v.board?clamp(s*14,3.6,9):Math.min(clamp(s*14,3.6,9),lerp(9,4.6,clamp((s-.6)/.6,0,1))))*((it.z0||0)>1?.75:1); /* the station itself shows close up, so its dot shrinks */ g.beginPath(); g.arc(x,y,r,0,6.3); g.fillStyle=INK.text; g.fill(); g.lineWidth=2.2; g.strokeStyle=INK.halo; g.stroke(); taken.push([x-r,y-r,x+r,y+r]); this.lab.push([it.id,x-r-3,y-r-3,x+r+3,y+r+3]); }
    for(const {it,q,a,x,y} of pins){ if(x<-30||x>W+30||y<-10||y>H+50||a<.03) continue; const fl=F&&filterLook(m,it,v.player), pc=F?(fl?fl.c:'#4b5254'):q.c||INK.red; g.globalAlpha=a; if(q.pt==='town'){ g.beginPath(); g.arc(x,y,3.6,0,6.3); g.fillStyle=F&&fl?fl.c:q.c||INK.dim; g.fill(); g.lineWidth=1.6; g.strokeStyle=INK.halo; g.stroke(); g.globalAlpha=1; taken.push([x-4,y-4,x+4,y+4]); this.lab.push([it.id,x-9,y-9,x+9,y+9]); continue; }
      const R=14, k=.6+.4*a; g.save(); g.translate(x,y); g.scale(k,k); g.beginPath(); g.moveTo(0,0); g.lineTo(-7,-10); g.arc(0,-22,R,Math.PI*.72,Math.PI*2.28); g.lineTo(0,0); g.closePath(); g.fillStyle=pc; g.fill(); g.lineWidth=1.6; g.strokeStyle=INK.halo; g.stroke();
      if(it.gm||it.gp){ g.beginPath(); g.arc(0,-22,R+3,0,6.3); g.setLineDash([3,3]); g.strokeStyle=INK.text; g.lineWidth=1.2; g.stroke(); g.setLineDash([]); }
      g.translate(-8.4,-30.4); g.scale(.7,.7); g.fillStyle='#fff'; g.fill(pinPath(q.pt),'evenodd'); g.restore(); g.globalAlpha=1; taken.push([x-R*k,y-36*k,x+R*k,y]); if(a>.3) this.lab.push([it.id,x-R,y-38,x+R,y+2,1]); }
    for(const [it,n] of this.events(g,m,v,by,X,Y)){ const x=X(it.p[0][0]),y=Y(it.p[0][1]); if(x<-20||x>W+20||y<-10||y>H+40||!seen(it)) continue; this.marker(g,x,y,n,it.gm); taken.push([x-12,y-28,x+12,y]); this.lab.push([it.id,x-12,y-28,x+12,y+2]); if(it.n&&v.show.labels&&(v.ses||lvl>0)) put(wrap(it.n,22),x,y+(it.n.length>22?18:11),{px:14,f:'type',w:400,c:INK.event,it}); }
    if(v.show.labels){
      for(const it of by.label){ if(!seen(it)) continue; const px=it.grow?clamp((it.fs||20)*s/LEVEL_SCALE[2],7,160):(it.fs||20); put(it.n||'Label',X(it.p[0][0]),Y(it.p[0][1]),{px,f:it.f||'deco',ls:it.ls||0,rot:it.rot,c:it.c,force:1,it}); }
      // While a filter is on, its answers come first: each on a plate of its own colour, with the names of places working around them.
      const plates=[]; if(F) for(const it of [...by.zone,...by.hood,...by.district,...by.land]){ const z=it.k==='zone', t=filterLook(m,it,v.player), n=z?it.n||t&&t.n:t&&t.n, big=reach(it); if(!n||!seen(it)||big<(z?26:34)) continue;
        const px=clamp(big*.07,13,19)*(z&&it.lsz||1), f=z&&it.f||'street', txt=wrap(n,18), L=txt.split('\n'), w=Math.max(...L.map(l=>this.size(g,l,0,{px,f})))+px*.9, h=px*1.12*L.length+px*.42, c=spot(it), x=X(c[0]), y=Y(c[1]); if(x+w/2<0||x-w/2>W||y+h/2<0||y-h/2>H) continue;
        const at=d=>[x-w/2,y+d-h/2,x+w/2,y+d+h/2], clear=(l,b)=>!l.some(q=>boxHit(q,b,3)), ways=[0,1,-1,2,-2].map(k=>k*(h+4)); let d=it.lx!=null?0:ways.find(d=>clear(taken,at(d)))??ways.slice(0,3).find(d=>clear(plates,at(d))); if(d===undefined){ if(z) continue; d=0; }
        const b=at(d), col=t?t.c:it.c||'#6b6f64', k=[1,3,5].map(i=>parseInt(col.slice(i,i+2),16)), ink=k[0]*.3+k[1]*.59+k[2]*.11>118?'#0c0f10':'#fff'; plates.push(b); taken.push(b); this.lab.push([it.id,...b]);
        g.beginPath(); g.roundRect(b[0],b[1],w,h,3); g.fillStyle=col; g.fill(); g.lineWidth=2; g.strokeStyle=INK.halo; g.stroke(); g.font=`600 ${px}px ${FONTS[f]}`; g.textAlign='center'; g.textBaseline='middle'; g.fillStyle=ink; L.forEach((l,i)=>g.fillText(l,x,(b[1]+b[3])/2+(i-(L.length-1)/2)*px*1.12+px*.06)); }
      if(v.show.districts) for(const it of by.district){ if(!it.n||!seen(it)) continue; const q=spot(it), px=clamp(reach(it)*.13*(F?.62:1),F?12:13,F?19:34)*(it.lsz||1); if(reach(it)<34) continue; const t=wrap(it.n,F?16:11), o={px,f:it.f||'deco',ls:px*.06,a:F?.8:lvl===2?.75:1,c:INK.text,force:1,it}; let d=0;
        if(F){ const L=t.split('\n'), w=Math.max(...L.map(l=>this.size(g,l,o.ls,o)))/2, h=px*.54*L.length, x=X(q[0]), y=Y(q[1]), ok=d=>!plates.some(b=>boxHit(b,[x-w,y+d-h,x+w,y+d+h],1)); for(let k=0;k<30;k++){ const e=(k%2?1:-1)*Math.ceil(k/2)*5; if(ok(e)){ d=e; break; } } plates.push([x-w,y+d-h,x+w,y+d+h]); }
        put(t,X(q[0]),Y(q[1])+d,o); }
      if(v.show.districts) for(const it of by.hood){ if(!it.n||!seen(it)||reach(it)<24) continue; const q=spot(it); put(wrap(it.n,14),X(q[0]),Y(q[1]),{px:clamp(reach(it)*.1,13,21)*(it.lsz||1),f:it.f||'deco',w:400,c:'#d5d2c6',it,force:it.lx!=null}); }
      if(v.show.turf) for(const it of by.turf){ if(!it.n||!seen(it)||reach(it)<30) continue; const q=spot(it); put(wrap(it.n,16),X(q[0]),Y(q[1]),{px:15*(it.lsz||1),f:it.f||'type',c:'#f0b9b1',it,force:it.lx!=null}); }
      for(const k of ['water','land','park','yard','hill']) for(const it of by[k]){ if(!it.n||pinned.has(it.id)||v.player&&it.gp||!seen(it)||reach(it)<30) continue; const q=spot(it); put(wrap(it.n,14),X(q[0]),Y(q[1]),{px:clamp(reach(it)*.09,13,k==='park'||k==='yard'||k==='hill'?18:26)*(it.lsz||1),f:it.f||(k==='park'||k==='yard'?'street':'serif'),w:k==='park'?500:400,c:k==='water'?'#8fa9ad':k==='park'&&!isLot(it)?'#9db8a4':INK.dim,it}); }
      for(const it of by.building){ if(!it.n||pinned.has(it.id)||v.player&&it.gp||!seen(it)||!v.show.buildings) continue; const q=spot(it), dy=FORMS[it.bf]?(it.h||20)*liftOf(it.h||20)*this.rise(v)*s*.5:(this.lift&&s>.8&&v.show.height)?Math.min(it.h||20,260)*.24*clamp((s-.8)/1.1,0,1)*s:0; put(wrap(it.n,16),X(q[0]),Y(q[1])-(it.lx!=null?0:dy),{px:(s>1.4?15:13)*(it.lsz||1),f:it.f||'street',it}); }
      if(v.show.transit) for(const it of by.station) if(it.n&&seen(it)&&s>(v.board?.075:.13)) { const x=X(it.p[0][0]),y=Y(it.p[0][1]); const d=clamp(s*14,3.6,9)+10, sides=past.was('a'+it.id)?[['a',-d],['n',d]]:[['n',d],['a',-d]]; for(const [key,e] of sides) if(put(it.n,x,y+e,{px:13,f:'street',it,key})) break; }
      for(const {it,q,a,x,y0,under} of pins){ if(!it.n||a<.35) continue; const fade=clamp((a-.35)/.65,0,1), hid=it.gm||it.gp;
        if(it.k==='park'){ const px=clamp(reach(it)*.09,13,18)*(it.lsz||1), t=wrap(it.n,14); put(t,x,y0+px*.7+3+(t.split('\n').length-1)*px*.54,{px,f:it.f||'street',w:500,c:hid?'#f0b9b1':isLot(it)?INK.dim:'#9db8a4',a:fade,it}); continue; }
        const at=it.lx!=null, t=it.k==='building'?wrap(it.n,24):it.n, extra=(t.split('\n').length-1)*7.6; put(t,at?X(it.lx):x,at?Y(it.ly):y0+(q.pt==='town'?13:under+extra),{px:14*(it.lsz||1),f:it.f||'street',a:fade,it,c:hid?'#f0b9b1':INK.text}); }
      // no line writes its name across the station it runs through
      if(up) for(const it of tops) if(FORMS[it.bf].hub&&seen(it)){ const f=frameOf(it.p), r=f.w*.42*s; for(let t=-.5;t<=.5;t+=.2){ const x=X(f.c[0]+f.v[0]*f.d*t), y=Y(f.c[1]+f.v[1]*f.d*t); taken.push([x-r,y-r,x+r,y+r]); } }
      const L=[]; let rank=0; for(const k of ['river','highway','avenue','rail','metro','ferry','pier','street','alley']){ rank+=100; if(k==='river'||k==='pier'?0:isRoad(k)?!v.show.roads:!v.show.transit) continue; for(const it of by[k]) if((it.n||it.rn)&&seen(it)) this.along(g,it,k,v,X,Y,s,L,rank); }
      for(const q of L) q.was=past.was(q.key); L.sort((a,b)=>b.was-a.was||a.rank-b.rank); for(const q of L){ const a=past.show(q.key,free(...q.at,q.was)); if(a) q.draw(a); }
    }
  }

  /* What happened where: numbered evidence markers. With one session open (v.ses),
     only its events show, numbered in order and joined up. */
  events(g,m,v,by,X,Y){ if(v.show.events===false) return []; const L=by.event.filter(i=>{ const q=m.items.get(i.ses); return !(v.player&&q&&q.gm)&&(!v.ses||i.ses===v.ses); });
    if(v.ses){ L.sort((a,b)=>(a.ix||0)-(b.ix||0)); if(L.length>1){ g.beginPath(); L.forEach((i,n)=>n?g.lineTo(X(i.p[0][0]),Y(i.p[0][1])):g.moveTo(X(i.p[0][0]),Y(i.p[0][1]))); g.setLineDash([2,7]); g.lineCap='round'; g.strokeStyle=INK.halo; g.lineWidth=5; g.stroke(); g.strokeStyle=INK.event; g.lineWidth=2.6; g.stroke(); g.setLineDash([]); } }
    return L.map((i,n)=>{ const q=m.items.get(i.ses); return [i,v.ses?n+1:q?q.no||'':'']; }); }
  marker(g,x,y,n,gm){ const w=11,t=y-27; g.beginPath(); g.moveTo(x-w+2,t); g.lineTo(x+w-2,t); g.lineTo(x+w,y-7); g.lineTo(x+4,y-7); g.lineTo(x,y); g.lineTo(x-4,y-7); g.lineTo(x-w,y-7); g.closePath(); g.fillStyle=INK.event; g.fill(); g.lineWidth=1.6; g.strokeStyle=INK.halo; g.stroke(); if(gm){ g.setLineDash([3,3]); g.strokeStyle=INK.text; g.lineWidth=1.2; g.strokeRect(x-w-3,t-3,w*2+6,26); g.setLineDash([]); }
    g.font=`600 15px ${FONTS.street}`; g.textAlign='center'; g.textBaseline='middle'; g.fillStyle='#15181a'; g.fillText(String(n),x,y-16.5); }

  /* A name and its dark edge. Outlining letters is slow, so while the map moves (this.quick) names are laid down from small pictures of themselves.
     True when the letters are done too; without o, only the edge is drawn. */
  halo(g,t,x,y,px,o){ if(!this.quick||typeof OffscreenCanvas==='undefined'){ g.strokeText(t,x,y); return false; }
    const q=Math.max(4,Math.ceil(px/4)*4), font=g.font, k=font.replace(/[\d.]+px/,'')+'|'+q+'|'+(o?(o.ls?(o.ls/px).toFixed(3):0)+g.fillStyle:'')+'|'+(g.lineWidth/px).toFixed(2)+'|'+t, S=this.edges||(this.edges=new Map()); let c=S.get(k);
    if(!c){ if(S.size>1500){ for(const e of S.values()) e.pic.close(); S.clear(); } const f=q/px, z=2*(this.dpr||1)*(q>48?.5:1), lw=g.lineWidth*f, d=this.pen||(this.pen=new OffscreenCanvas(8,8).getContext('2d',{willReadFrequently:true})), set=()=>{ d.font=font.replace(/[\d.]+px/,q+'px'); d.letterSpacing=(o&&o.ls||0)*f+'px'; }; set(); const w=Math.ceil(d.measureText(t).width+lw+8), h=Math.ceil(q*1.5+lw+4); d.canvas.width=Math.ceil(w*z); d.canvas.height=Math.ceil(h*z); d.scale(z,z); set(); d.textAlign='center'; d.textBaseline='middle'; d.lineJoin='round'; d.lineCap='round'; d.lineWidth=lw; d.strokeStyle=INK.halo; d.strokeText(t,w/2,h/2); if(o){ d.fillStyle=g.fillStyle; d.fillText(t,w/2,h/2); } S.set(k,c={w:d.canvas.width/z,h:d.canvas.height/z,cx:w/2,cy:h/2,pic:d.canvas.transferToImageBitmap()}); }
    const f=px/q; g.drawImage(c.pic,x-c.cx*f,y-c.cy*f,c.w*f,c.h*f); return !!o; }
  /* how wide a line of text is. Measured once at one size: names grow and shrink with every step of a zoom. */
  size(g,t,ls,o){ const k=(o.w||600)+(o.f||'')+'|'+t; let w=this.wide.get(k); if(w===undefined){ if(this.wide.size>8000) this.wide.clear(); const was=[g.font,g.letterSpacing]; g.font=`${o.w||600} 100px ${FONTS[o.f||'street']}`; g.letterSpacing='0px'; w=g.measureText(t).width/100; [g.font,g.letterSpacing]=was; this.wide.set(k,w); } return w*o.px+(ls||0)*t.length; }
  /* Where names stand along a line, as parts of its length: the middle, then the quarters, then the eighths. Coming closer only
     adds places between the ones there are, so no name ever slides. Signs stand a third of the way between names. */
  marks(L,least,sign){ const out=[]; for(let j=0,n=1;j<14;j++,n*=2){ if(j&&L/n/(sign?1:2)<least) break; for(let i=0;i<n;i++) if(sign) for(const e of [1,2]){ if(!j&&e===2&&L/3<least/2||j&&(3*i+e)%2===0) continue; out.push([(i+e/3)/n,j]); } else out.push([(i+.5)/n,j]); } return out; }
  /* names and signs that follow a line, added to list for labels() to place */
  along(g,it,k,v,X,Y,s,list,rank){
    const sign=(k==='highway'||k==='avenue')&&signOf(it); let only=false;
    if(sign){ const r=box(it), size=clamp(15+s*9,17,24)*(it.lsz||1); only=sign.only; if((r[2]-r[0]+r[3]-r[1])*s>size*1.6){ const P=path(it), L=pathLen(P)*s, w=signWide(sign,size), all=this.marks(L,only?300:480,!only);
        for(const [f,j] of all){ const q=pointAt(P,f*L/s), x=X(q.x), y=Y(q.y); if(x<-30||y<-30||x>v.W+30||y>v.H+30) continue; list.push({key:'r'+f.toFixed(5)+it.id,rank:rank+j,at:[x,y,w,size],draw:a=>{ g.globalAlpha=a; drawSign(g,sign,x,y,size); g.globalAlpha=1; }}); } } if(only||!it.n) return; }
    const rough=box(it); if((rough[2]-rough[0]+rough[3]-rough[1])*1.5*s<it.n.length*4) return; let P=path(it).map(q=>[X(q[0]),Y(q[1])]); const px=(k==='river'?16:k==='highway'?14:k==='avenue'?14:13)*(it.lsz||1); const L=pathLen(P);
    g.font=`${k==='river'?400:500} ${px}px ${FONTS[it.f||(k==='river'?'serif':'street')]}`; g.textAlign='center'; g.textBaseline='middle'; g.letterSpacing='0px';
    const txt=it.n, wk=k+'|'+px+'|'+(it.f||'')+'|'+txt; let wt=this.wide.get(wk); if(!wt){ { const of='c|'+g.font+'|'; wt=[...txt].map(c=>{ let w=this.wide.get(of+c); if(w===undefined) this.wide.set(of+c,w=g.measureText(c).width); return w+.7; }); } wt.T=wt.reduce((a,b)=>a+b,0); this.wide.set(wk,wt); } const wd=wt, T=wt.T; if(L<T+14) return;
    const acc=[0]; for(let i=1;i<P.length;i++) acc.push(acc[i-1]+dist(P[i-1],P[i]));
    const at=t=>{ let lo=0,hi=acc.length-2; while(lo<hi){ const q=(lo+hi+1)>>1; acc[q]<=t?lo=q:hi=q-1; } const l=acc[lo+1]-acc[lo]||1,f=(t-acc[lo])/l,a=P[lo],b=P[lo+1]; return [lerp(a[0],b[0],f),lerp(a[1],b[1],f),Math.atan2(b[1]-a[1],b[0]-a[0])]; };
    const ink=k==='river'||k==='ferry'?'#8fa9ad':k==='highway'?'#f0ecd9':k==='metro'?(it.c||INK.text):INK.text, font=g.font;
    for(const [f,j] of this.marks(L,Math.max(360,T*2.2))){ const mid=f*L, c=at(mid); if(c[0]<-T||c[0]>v.W+T||c[1]<-T||c[1]>v.H+T) continue;
      const a0=at(mid-T/2), a1=at(mid+T/2-.01), turn=Math.max(T/2,60*s), b0=at(Math.max(0,mid-turn)), b1=at(Math.min(L,mid+turn)-.01), flip=b1[0]<b0[0]; /* which way up: by a stretch of the street itself, so a name doesn't turn over on the way in */ let t=mid-T/2, bend=Math.abs(((a1[2]-a0[2]+Math.PI*3)%(Math.PI*2))-Math.PI); if(bend>1.2) continue;
      const bw=Math.max(px,Math.abs(a1[0]-a0[0])), bh=Math.max(px,Math.abs(a1[1]-a0[1])); list.push({key:'l'+f.toFixed(5)+it.id,rank:rank+j+20,at:[c[0],c[1],bw,bh],draw:al=>{ g.font=font; g.textAlign='center'; g.textBaseline='middle'; g.strokeStyle=INK.halo; g.lineWidth=3.4; g.fillStyle=ink; g.globalAlpha=al;
      const mx=(a0[0]+a1[0])/2-c[0], my=(a0[1]+a1[1])/2-c[1]; if(bend<.04&&mx*mx+my*my<2){ g.save(); g.translate(c[0],c[1]); g.rotate(Math.atan2(a1[1]-a0[1],a1[0]-a0[0])+(flip?Math.PI:0)); g.letterSpacing='0.7px'; this.halo(g,txt,.35,.5,px,{ls:.7})||g.fillText(txt,.35,.5); g.restore(); g.letterSpacing='0px'; g.globalAlpha=1; return; }
      const ch=flip?[...txt].reverse():[...txt], ww=flip?[...wd].reverse():wd, pos=ch.map((q,j)=>{ const r=at(t+ww[j]/2); t+=ww[j]; return [q,r[0],r[1],r[2]+(flip?Math.PI:0)]; });
      for(const pass of [0,1]) for(const [q,x,y,a] of pos){ const cs=Math.cos(a),sn=Math.sin(a); g.save(); g.transform(cs,sn,-sn,cs,x,y); if(pass) g.fillText(q,0,.5); else if(q===' '){ g.beginPath(); g.moveTo(-px*.15,0); g.lineTo(px*.15,0); g.lineWidth=px*.8; g.stroke(); g.lineWidth=3.4; } else this.halo(g,q,0,.5,px,0); g.restore(); } g.globalAlpha=1; }});
    } }
}
