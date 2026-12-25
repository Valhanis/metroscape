/* Puts the map on the screen through the graphics card. The map is kept as square
   pictures, as render.js does it, but they are drawn by painters that run beside
   the page (paint.js) and kept on the card, which lays them down for every move.
   So the page itself never stops to draw. Names, pins and whatever is being
   dragged go on a clear sheet on top. Where a browser can't do this, the map is
   drawn the way render.js draws it. */
'use strict';

class Glass {
  constructor(canvas,strict){ this.c=canvas; const o={failIfMajorPerformanceCaveat:!!strict,alpha:false,antialias:false,depth:false,stencil:false,powerPreference:'high-performance',desynchronized:false}, g=this.g=canvas.getContext('webgl2',o); if(!g) throw new Error(strict?'no graphics card to use':'this browser has it turned off'); if(strict&&/swiftshader|llvmpipe|softpipe|software|basic render/i.test(this.name)) throw new Error('no graphics card to use'); /* one that is only imitated is slower than none */ this.lost=false; this.begin();
    canvas.addEventListener('webglcontextlost',e=>{ e.preventDefault(); this.lost=true; }); canvas.addEventListener('webglcontextrestored',()=>{ this.begin(); this.lost=false; this.back&&this.back(); }); }
  begin(){ const g=this.g, sh=(t,s)=>{ const q=g.createShader(t); g.shaderSource(q,s); g.compileShader(q); return q; }, p=this.p=g.createProgram();
    g.attachShader(p,sh(g.VERTEX_SHADER,`#version 300 es
in vec2 c; uniform vec4 r; uniform vec2 size; out vec2 u; void main(){ u=c; vec2 q=(r.xy+c*(r.zw-r.xy))/size; gl_Position=vec4(q.x*2.-1.,1.-q.y*2.,0.,1.); }`));
    g.attachShader(p,sh(g.FRAGMENT_SHADER,`#version 300 es
precision highp float; in vec2 u; uniform sampler2D t; uniform float a; out vec4 o; void main(){ o=vec4(texture(t,u).rgb*a,a); }`)); g.linkProgram(p); if(!g.getProgramParameter(p,g.LINK_STATUS)) throw new Error('shader'); g.useProgram(p);
    const b=g.createBuffer(); g.bindBuffer(g.ARRAY_BUFFER,b); g.bufferData(g.ARRAY_BUFFER,new Float32Array([0,0,1,0,0,1,1,1]),g.STATIC_DRAW); const l=g.getAttribLocation(p,'c'); g.enableVertexAttribArray(l); g.vertexAttribPointer(l,2,g.FLOAT,false,0,0);
    this.u=Object.fromEntries(['r','size','t','a'].map(k=>[k,g.getUniformLocation(p,k)])); g.enable(g.BLEND); g.blendFunc(g.ONE,g.ONE_MINUS_SRC_ALPHA); g.pixelStorei(g.UNPACK_COLORSPACE_CONVERSION_WEBGL,g.NONE); this.pool=[]; }
  /* a picture on the card; q: one to use again */
  put(pic,q){ const g=this.g, w=pic.width, h=pic.height; if(!q){ const i=this.pool.findIndex(p=>p.w===w&&p.h===h); q=i>=0?this.pool.splice(i,1)[0]:null; } if(!q){ q={t:g.createTexture(),w,h}; g.bindTexture(g.TEXTURE_2D,q.t); g.texStorage2D(g.TEXTURE_2D,Math.floor(Math.log2(Math.max(w,h)))+1,g.RGBA8,w,h); g.texParameteri(g.TEXTURE_2D,g.TEXTURE_WRAP_S,g.CLAMP_TO_EDGE); g.texParameteri(g.TEXTURE_2D,g.TEXTURE_WRAP_T,g.CLAMP_TO_EDGE); } else g.bindTexture(g.TEXTURE_2D,q.t);
    g.texSubImage2D(g.TEXTURE_2D,0,0,0,g.RGBA,g.UNSIGNED_BYTE,pic); q.small=false; q.f=0; return q; }
  free(q){ if(this.pool.length<40) this.pool.push(q); else this.g.deleteTexture(q.t); }
  clear(w,h,c){ const g=this.g; if(this.c.width!==w||this.c.height!==h){ this.c.width=w; this.c.height=h; } g.viewport(0,0,w,h); const n=i=>parseInt(c.slice(i,i+2),16)/255; g.clearColor(n(1),n(3),n(5),1); g.clear(g.COLOR_BUFFER_BIT); g.uniform2f(this.u.size,w,h); }
  /* scale: pixels on screen for each of its own */
  draw(q,x0,y0,x1,y1,scale,a){ const g=this.g; g.bindTexture(g.TEXTURE_2D,q.t); const f=scale===1?g.NEAREST:scale<.8?g.LINEAR_MIPMAP_LINEAR:g.LINEAR; if(f===g.LINEAR_MIPMAP_LINEAR&&!q.small){ g.generateMipmap(g.TEXTURE_2D); q.small=true; } if(q.f!==f){ q.f=f; g.texParameteri(g.TEXTURE_2D,g.TEXTURE_MIN_FILTER,f); g.texParameteri(g.TEXTURE_2D,g.TEXTURE_MAG_FILTER,f===g.NEAREST?f:g.LINEAR); }
    g.uniform1f(this.u.a,a); g.uniform4f(this.u.r,x0,y0,x1,y1); g.drawArrays(g.TRIANGLE_STRIP,0,4); }
  /* which card is at work */
  get name(){ const g=this.g, e=g.getExtension('WEBGL_debug_renderer_info'); return String(g.getParameter(e?e.UNMASKED_RENDERER_WEBGL:g.RENDERER)); }
  get card(){ const s=this.name; return (s.match(/ANGLE \([^,]*, ([^,(]*)/)||[0,s])[1].replace(/ (Direct3D|OpenGL|Vulkan).*/,'').trim(); }
}

class GlassRenderer extends Renderer {
  /* poke: ask for another screen */
  constructor(canvas,poke){ super(true); this.poke=poke; this.mode='wait'; this.born=performance.now(); this.painters=[]; this.jobs2=new Map(); this.n=0; this.seq=0; this.touched=[]; this.picks=new Map(); this.pickSites=new Map(); this.queue=[]; this.after=new Set(); this.batch=new Map(); this.ready=new Map(); this.fell=null; this.calm=matchMedia('(prefers-reduced-motion:reduce)').matches; this.stats={tiles:0,ms:0};
    const tag=[...document.scripts].find(s=>/(^|\/)js\/glass\.js/.test(s.getAttribute('src')||'')); this.sheet=document.createElement('canvas'); this.sheet.id='ground'; this.sheet.setAttribute('aria-hidden','true');
    const code=window.PLAYERMAP&&window.PLAYERMAP.code; /* the map for players carries its own code, and uses the card only where there is a real one */
    try{ if(!code&&(!tag||location.protocol==='file:')||typeof Worker==='undefined'||typeof OffscreenCanvas==='undefined') throw new Error('helpers can’t run here'); this.glass=new Glass(this.sheet,!!window.PLAYERMAP); this.glass.back=()=>{ this.G=null; this.reset(); this.poke(); }; /* everything kept on the card went with it */ canvas.before(this.sheet); if(code) this.byText(code); else { this.dir=tag.src.replace(/glass\.js.*$/,''); const v=new URL(tag.src).search; this.hire(()=>new Worker(this.dir+'paint.js'+v),()=>this.byText()); } setTimeout(()=>{ if(this.mode==='wait') this.plain('slow to start'); },9000); }catch(e){ this.plain(String(e.message||e)); } }
  /* from here on, draw as render.js does */
  plain(why){ if(this.mode==='plain') return; this.mode='plain'; this.fell=why; for(const q of this.painters) q.w.terminate(); this.painters=[]; this.jobs2.clear(); this.sheet.remove(); this.K=null; this.lifted.clear(); this.was.clear(); this.crew=typeof Crew==='undefined'?null:new Crew(d=>this.take(d)); setTimeout(this.poke); }
  async byText(code){ try{ const get=async f=>{ if(code) return code['js/'+f]; const r=await fetch(this.dir+f); if(!r.ok) throw 0; return r.text(); }, own=await get('paint.js'), files=own.match(/importScripts\(([^)]*)\)/)[1].match(/[\w.]+\.js/g), all=await Promise.all(files.map(get)), i=own.indexOf('importScripts('), j=own.indexOf('\n',i);
      const url=URL.createObjectURL(new Blob(["'use strict';\n",all.join('\n;\n'),'\n',own.slice(j)],{type:'text/javascript'})); this.hire(()=>new Worker(url),()=>this.plain('helpers can’t run here')); }catch(e){ this.plain('helpers can’t run here'); } }
  hire(make,fail){ let up=false, w; const no=()=>{ if(up) return; up=true; clearTimeout(late); if(w) w.terminate(); if(this.mode==='wait') fail(); }, late=setTimeout(no,4000);
    const join=w=>{ const q={w,load:0,raw:true}; // raw: has not been told about the city yet
      w.onmessage=e=>this.got(q,e.data); w.onerror=()=>this.plain('a helper stopped'); this.painters.push(q); this.mode='glass'; this.poke(); };
    try{ w=make(); }catch(e){ no(); return; } w.onerror=e=>{ e.preventDefault&&e.preventDefault(); no(); };
    w.onmessage=e=>{ if(!e.data.up||up) return; up=true; clearTimeout(late); if(this.mode==='plain'){ w.terminate(); return; } join(w); const small=(navigator.deviceMemory||8)<=4, n=Math.max(1,Math.min(small?2:7,(navigator.hardwareConcurrency||2)-2)); for(let k=1;k<n;k++){ const b=make(); b.onerror=()=>b.terminate(); b.onmessage=e=>{ if(e.data.up) this.mode==='glass'?join(b):b.terminate(); }; } }; }

  reset(){ super.reset(); this.edges=null; if(!this.painters) return; this.jobs2.clear(); this.queue=[]; this.picks.clear(); this.pickSites.clear(); this.touched=[]; this.after.clear(); this.batch.clear(); this.ready.clear(); this.was.clear(); this.stirred=[]; for(const q of this.painters){ q.load=0; q.raw=true; } if(this.G){ for(const L of this.G.all) this.dropLayer(L); this.G=null; } }
  touch(boxes,items){ super.touch(boxes,items); if(this.mode==='plain') return; this.touched.push(...boxes); this.renew=[]; for(const c of [this.picks,this.pickSites]) for(const id of c.keys()) if(!items.has(id)) c.delete(id);
    // the streets around the change may get other buildings all along them
    for(const it of items.values()){ const road=isRoad(it.k)&&!it.un&&it.k!=='highway'; if(!road&&!siteKind(it)) continue; if(!boxes.some(b=>boxHit(box(it),b,95)&&(!road||nearBox(it,b,95)))) continue; this.stirred.push(road?{b:box(it),p:path(it)}:{b:box(it)}); this.picks.delete(it.id); } }
  stirred=[];

  live(g,m,v,dpr){ if(this.mode==='plain') return super.live(g,m,v,dpr); this.eye=v; const W=Math.floor(v.W*dpr), H=Math.floor(v.H*dpr), gl=this.glass; g.setTransform(1,0,0,1,0,0); g.clearRect(0,0,g.canvas.width,g.canvas.height); this.later=0; this.busy=false; this.waiting=false; this.missing=false;
    if(gl.lost) { this.names2(g,m,v,dpr); return; } if(this.mode==='wait'){ gl.clear(W,H,m.ground==='sea'?INK.sea:INK.land); this.missing=true; this.waiting=true; this.names2(g,m,v,dpr); return; }
    const now=performance.now(), F=m.filter&&!(v.player&&m.filter.gm), S=v.show, px=Math.round(TILE*dpr), T=px/dpr;
    const key=[dpr,m.ground,!!v.player,!!v.board,S.districts,S.roads,S.buildings,S.height,S.transit,S.turf,S.sketch,F?JSON.stringify(m.filter):''].join('|'), refs=[v.trip,m.sketch,m.sketchImg];
    const K=this.G||(this.G={key:null,refs,layers:[],all:new Set(),goal:null,shown:null,from:null,at:0,size:0,still:0,slowAt:0});
    // what is different from last time
    const up=v.lift||NONE, dirty=[]; let ch=this.changes(m); this.watched=true; const send=new Map(), gone=[]; for(const [w,it] of ch) if(!it) gone.push(w.id); else if(!up.has(it.id)) send.set(it.id,it);
    for(const id of up) if(!this.lifted.has(id)){ const c=ch.find(q=>q[1]&&q[1].id===id), was=c?c[0]:m.items.get(id); this.lifted.set(id,was); this.after.delete(id); if(was) dirty.push(was); }
    for(const [id,was] of this.lifted) if(!up.has(id)){ this.lifted.delete(id); const it=m.items.get(id); for(const q of [was,it]) if(q) dirty.push(q); if(it){ send.set(id,it); this.after.add(id); } }
    if(this.lifted.size) ch=ch.filter(q=>!q[1]||!up.has(q[1].id)); if(ch.length||dirty.length) this.near=null; if(ch.length&&this.mg) this.mg.drop(ch.flat().filter(i=>i&&isRoad(i.k)).map(box));
    let anew=K.key!==key||refs.some((q,i)=>q!==K.refs[i])||ch.length&&F||ch.length>600; if(anew){ K.key=key; K.refs=refs; for(const L of [...K.layers]) if(L!==K.shown) this.dropLayer(L); if(K.shown) K.shown.past=true; K.layers=[]; K.goal=null; this.queue=[]; }
    if(v.frozen&&ch.length) K.stale=true; const settle=K.stale&&!v.frozen; if(settle) K.stale=false;
    // tell the painters
    const news=send.size||gone.length||this.touched.length||anew; if(news||dirty.length||this.stirred.length||settle) this.seq++;
    if(news){ this.tell({items:[...send.values()],gone,...(this.touched.length?{touch:this.touched}:{}),...(anew?{scene:this.scene(m,v)}:{})},anew?m.sketchImg:undefined,this.painters.filter(p=>!p.raw)); this.touched=[]; }
    { const raw=this.painters.filter(p=>p.raw); if(raw.length){ const all=[...m.items.values()].map(i=>up.has(i.id)?this.lifted.get(i.id):i).filter(Boolean); this.tell({empty:1,pack:JSON.stringify(all),gone:[],scene:this.scene(m,v)},m.sketchImg,raw); for(const p of raw) p.raw=false; } }

    const moved=v.x!==K.lx||v.y!==K.ly||v.s!==K.ls; if(moved) K.at=now; const dx=v.x-(K.lx??v.x), dy=v.y-(K.ly??v.y); K.lx=v.x; K.ly=v.y; K.ls=v.s;
    const G0=K.goal, k=G0?v.s/G0.s:0; if(!G0||G0.s!==v.s){ if(!G0||now-K.at>=90||k<.62||k>1.7||v.frozen) K.goal=this.layerOf(v.s,T,px); else this.later=95; } const G=K.goal;
    /* Something was picked up, put down, turned or taken back. Pieces still on their way show it where it no longer is, so they are
       let go. The ones it touches are redrawn at once with everything around them as it was, and only when the hands have been still
       for a moment is it worked out what the change means for the streets and grounds nearby, which can take seconds. */
    const hasty=!v.frozen&&!anew&&(dirty.length>0||ch.some(q=>q.some(i=>i&&(i.k==='building'||i.k==='station')))); if(dirty.length||hasty) this.letGo(); if(hasty) K.slowAt=now+500;
    // whatever lies on changed ground is out of date
    const live=[G,K.shown], sight=this.worldOf(v,v,0), stale=(L,t)=>live.includes(L)&&boxHit(t.b,sight)?t.need=this.seq:live.includes(L)&&t.q?t.need=this.seq:this.freeTile(L,t);
    const rushed=(L,t)=>{ stale(L,t); if(hasty) t.rush=this.seq; };
    for(const it of [...dirty,...ch.flatMap(q=>clearedOnly(...q)||q),...v.frozen?[]:this.greens([...ch,...dirty.map(i=>[i])],m)]) if(it&&!this.above(it)){ const p=KINDS[it.k].shape==='line'&&path(it); for(const L of K.all){ const r=this.extent(it,L.s,v.frozen), e=r.e; for(const t of [...L.tiles.values()]){ if(!boxHit(t.b,r)) continue; if(p){ const n=[t.b[0]-e,t.b[1]-e,t.b[2]+e,t.b[3]+e]; if(!p.some((q,i)=>i&&segRect(p[i-1],q,n))) continue; } rushed(L,t); } } }
    if(this.stirred.length&&!v.frozen){ const list=this.stirred; this.stirred=[]; for(const L of [...K.all]) if(L.s>.16) for(const t of [...L.tiles.values()]){ const near=[t.b[0]-60,t.b[1]-60,t.b[2]+60,t.b[3]+60]; if(list.some(({b,p})=>(!p||L.s>.42)&&boxHit(b,near)&&(!p||p.some((q,i)=>i&&segRect(p[i-1],q,near))))) stale(L,t); } }
    if(settle){ for(const L of [...K.layers]) if(!live.includes(L)) this.dropLayer(L); for(const L of new Set(live)) if(L) for(const t of L.tiles.values()) if(t.q) t.need=this.seq; }
    // what is wanted, most urgent first. Pieces in sight that have changed go in one batch, and the next batch waits for it.
    const unsent=new Set(); for(const [t,sent] of this.batch) if(!sent){ unsent.add(t); this.batch.delete(t); } // still to be drawn, if anyone still wants them
    const quick=t=>t.rush>(t.fast??-1), rush=live.some(L=>L&&[...L.tiles.values()].some(t=>t.q&&quick(t)&&boxHit(t.b,sight))), hold=!v.frozen&&now<K.slowAt; if(!rush&&this.after.size) this.after.clear(); if(hold) this.later=this.later||Math.ceil(K.slowAt-now)+5; this.calmer=now<K.slowAt+8000;
    const open=!this.batch.size, late=(L,t,rank)=>{ const near=boxHit(t.b,sight); if(!v.frozen&&(rush?!quick(t)&&(t.q||!near):hold&&(t.q||!near))) return; if(t.q&&near){ if(open||unsent.has(t)) this.batch.set(t,false); if(this.batch.get(t)===false) want.push([rank,L,t]); } else if(t.sent<t.need) want.push([rank,L,t]); };
    const see=this.span(G,v), mx=(see[0]+see[2])/2, my=(see[1]+see[3])/2, want=[], add=(L,i,j,rank)=>{ let t=L.tiles.get(i+','+j); if(!t){ const w=L.T/L.s; L.tiles.set(i+','+j,t={k:i+','+j,b:[i*w,j*w,i*w+w,j*w+w],q:null,need:this.seq,have:-1,sent:-1,used:now}); } t.used=now; if(t.q&&t.have>=t.need) return true; late(L,t,rank); return !!t.q; };
    let ready=true, fresh=true; for(let i=see[0];i<=see[2];i++) for(let j=see[1];j<=see[3];j++){ if(!add(G,i,j,Math.abs(i-mx)+Math.abs(j-my))) ready=false; const t=G.tiles.get(i+','+j); if(!t.q||t.have<t.need) fresh=false; }
    if(K.shown&&K.shown!==G) for(const [i,j] of this.cells(K.shown,v)){ const t=K.shown.tiles.get(i+','+j); if(t&&t.q){ t.used=now; if(!K.shown.past&&t.have<t.need){ fresh=false; late(K.shown,t,50); } } }
    if(!v.frozen&&G.s===v.s){ const far=(q,n)=>{ for(let i=see[0]-n;i<=see[2]+n;i++) for(let j=see[1]-n;j<=see[3]+n;j++) if(i===see[0]-n||j===see[1]-n||i===see[2]+n||j===see[3]+n) add(G,i,j,q-Math.sign((i-mx)*dx+(j-my)*dy)*20); }; far(100,1); far(200,2);
      // the same place from further off, for when you zoom out, and from a little closer
      let r=300; for(const f of [.42,.17,2.1]){ const s=v.s*f; if(s<.006||s>9) continue; const c={...v,s}; if(f>1){ c.W*=.9; c.H*=.9; } let L=K.layers.find(L=>L.s/s>.72&&L.s/s<1.4&&L!==G&&L.tiles.size>8); if(!L){ if(!moved&&fresh) L=this.layerOf(s,T,px); else continue; } const C=this.span(L,c); for(let i=C[0];i<=C[2];i++) for(let j=C[1];j<=C[3];j++) add(L,i,j,r); r+=100; } }
    if(!this.batch.size&&this.ready.size) this.change();
    want.sort((a,b)=>a[0]-b[0]); this.queue=want; this.frozen=!!v.frozen; this.up=up.size?new Set(up):null; this.give();
    if(ready&&K.shown!==G){ if(K.from) K.from=null; const o=K.shown; K.from=o&&!this.calm?{L:o,at:now}:null; K.shown=G; if(o&&o.past&&!K.from) this.dropLayer(o); }
    // on to the screen
    gl.clear(W,H,m.ground==='sea'?INK.sea:INK.land); let a=1; if(K.from){ a=(now-K.from.at)/130; if(a>=1||!this.cells(K.from.L,v).length){ a=1; const L=K.from.L; K.from=null; if(L.past) this.dropLayer(L); } }
    const st=this.stackOf(v,a<1?K.from.L:K.shown||G); if(!st.full&&!(a<1&&ready)) this.rough(m,v,W,H); for(const L of st.list.reverse()) this.lay2(L,v,dpr,W,H,1); if(a<1){ this.lay2(G,v,dpr,W,H,a); this.busy=true; }
    this.missing=!fresh||!ready; this.waiting=this.missing&&a>=1; this.trim2(v);
    g.setTransform(dpr,0,0,dpr,0,0); const top=[...up,...this.after].map(id=>m.items.get(id)).filter(Boolean); if(top.length){ g.save(); this.base(g,m,{...v,only:top,cached:1}); g.restore(); }
    this.quick=(moved||this.fading)&&!v.frozen; this.names(g,m,v); if(this.quick) this.later=this.later||110; this.quick=false; if(this.fading) this.busy=true; }
  names2(g,m,v,dpr){ g.setTransform(dpr,0,0,dpr,0,0); this.names(g,m,v); }
  scene(m,v){ return {ground:m.ground,filter:m.filter||null,sketch:m.sketch||null,v:{show:{...v.show},player:!!v.player,board:!!v.board,trip:v.trip||null}}; }
  tell(q,img,to){ if(img===undefined&&!q.scene){ for(const p of to) p.w.postMessage(q); return; } if(!img||!img.naturalWidth){ for(const p of to) p.w.postMessage({...q,img:null}); return; }
    // the tracing sketch goes along as a picture of its own
    let c=this.trace; if(!c||c.of!==img){ const o=document.createElement('canvas'); o.width=img.naturalWidth; o.height=img.naturalHeight; o.getContext('2d').drawImage(img,0,0); c=this.trace={of:img,d:o.getContext('2d').getImageData(0,0,o.width,o.height)}; } for(const p of to){ const o=new OffscreenCanvas(c.d.width,c.d.height); o.getContext('2d').putImageData(c.d,0,0); const b=o.transferToImageBitmap(); p.w.postMessage({...q,img:b},[b]); } }

  /* ---- handing out the work ----
     Neighbouring pieces go to the same painter, who knows the buildings there, unless another has nothing to do. */
  give(){ const team=this.painters.filter(p=>!p.raw), Q=this.queue; if(!Q.length||!team.length) return; let free=team.filter(p=>p.load<2); while(Q.length&&free.length){ const [rank,L,t]=Q.shift(); const due=this.batch.get(t); if(L.tiles.get(t.k)!==t||due===true||due===undefined&&t.sent>=t.need) continue; const hurry=!this.frozen&&t.rush>(t.fast??-1), spare=this.calmer&&!this.frozen&&!hurry&&team.length>1?team[team.length-1]:null; if(spare){ free=free.filter(p=>p!==spare); if(!free.length){ Q.unshift([rank,L,t]); break; } } // one stays free for the next move
      const c=Math.floor(t.b[0]/420)*7+Math.floor(t.b[1]/420)*13, own=team[((c%team.length)+team.length)%team.length], p=own.load<(hurry?1:2)&&own!==spare?own:free.reduce((a,b)=>b.load<a.load?b:a); if(rank>=100&&p.load>0&&team.length>1&&p!==own) { Q.unshift([rank,L,t]); break; }
      const n=++this.n; t.sent=this.seq; if(due===false) this.batch.set(t,true); p.load++; this.jobs2.set(n,{L,t,seq:this.seq,p,hurry}); p.w.postMessage({job:{n,x:(t.b[0]+t.b[2])/2,y:(t.b[1]+t.b[3])/2,s:L.s,b:t.b,T:L.T,px:L.Tp,frozen:this.frozen||hurry,lift:this.up}}); free=team.filter(p=>p.load<2&&p!==spare); } }
  got(p,d){ if(d.up) return; const j=this.jobs2.get(d.n); if(!j){ if(d.pic) d.pic.close(); return; } this.jobs2.delete(d.n); p.load--; if(d.bad){ console.warn(d.bad); this.plain('a helper stopped'); return; } this.stats.tiles++; this.stats.ms+=d.ms; if(j.void){ if(d.pic) d.pic.close(); this.poke(); this.give(); return; }
    if(j.seq===this.seq&&!this.touched.length){ for(const [id,b] of d.roads||[]) this.picks.set(id,b); for(const [id,s] of d.sites||[]) this.pickSites.set(id,s); }
    const {L,t}=j, K=this.G; if(!K||!K.all.has(L)||L.tiles.get(t.k)!==t){ d.pic.close(); this.give(); return; }
    // pieces that replace older ones change over together, so that a road never shows a break halfway
    if(this.batch.has(t)){ if(t.next) t.next.pic.close(); t.next={pic:d.pic,seq:j.seq,hurry:j.hurry}; this.ready.set(t,L); this.batch.delete(t); if(!this.batch.size) this.change(); } else this.set(L,t,d.pic,j.seq,j.hurry);
    this.give(); if(this.sees(t)) this.poke(); }
  sees(t){ const v=this.eye; return boxHit(t.b,this.worldOf(v,v,0)); }
  change(){ for(const [t,L] of this.ready) if(t.next){ const n=t.next; t.next=null; this.set(L,t,n.pic,n.seq,n.hurry); } this.ready.clear(); this.poke(); }
  /* forget the pieces on their way to replace others */
  letGo(){ for(const j of this.jobs2.values()) if(j.t.q){ j.void=true; j.t.sent=-1; } for(const t of this.ready.keys()) if(t.next){ t.next.pic.close(); t.next=null; } this.ready.clear(); this.batch.clear(); this.queue=[]; }
  /* hurry: drawn before its surroundings were worked out, so it is still to be drawn properly */
  set(L,t,pic,seq,hurry){ if(!t.q) this.G.size+=pic.width*pic.height*5.34; t.q=this.glass.put(pic,t.q); pic.close(); if(hurry) t.fast=seq; else t.fast=t.have=seq; }
  layerOf(s,T,px){ const K=this.G; let L=K.layers.find(q=>q.s===s); if(!L){ K.layers.push(L={s,T,Tp:px,tiles:new Map()}); K.all.add(L); } return L; }
  freeTile(L,t){ L.tiles.delete(t.k); if(this.batch.delete(t)&&!this.batch.size) setTimeout(()=>this.G&&!this.batch.size&&this.change()); if(t.next){ t.next.pic.close(); t.next=null; this.ready.delete(t); } if(t.q){ this.G.size-=t.q.w*t.q.h*5.34; if(!this.glass.lost) this.glass.free(t.q); t.q=null; } }
  dropLayer(L){ const K=this.G; for(const t of [...L.tiles.values()]) this.freeTile(L,t); K.all.delete(L); const n=K.layers.indexOf(L); if(n>=0) K.layers.splice(n,1); if(K.from&&K.from.L===L) K.from=null; if(K.shown===L) K.shown=null; }
  /* layers to lay down for this view, best on top, until the screen is full */
  stackOf(v,top){ const K=this.G, off=L=>Math.abs(Math.log(L.s/v.s))+(L.s<v.s?.2:0), list=[]; for(const L of [...new Set([top,K.shown,...K.layers.filter(L=>L.tiles.size).sort((a,b)=>off(a)-off(b))])]){ if(!L||!L.tiles.size) continue; let has=0; const C=this.cells(L,v); for(const [i,j] of C){ const t=L.tiles.get(i+','+j); if(t&&t.q) has++; } if(has) list.push(L); if(C.length&&has===C.length) return {list,full:true}; } return {list,full:false}; }
  lay2(L,v,dpr,W,H,a){ const same=L.s===v.s, z=v.s*dpr, w=L.T/L.s, now=performance.now(), cx=v.W*dpr/2, cy=v.H*dpr/2, ox=Math.round(cx-v.x*z), oy=Math.round(cy-v.y*z), X=i=>same?ox+i*L.Tp:(i*w-v.x)*z+cx, Y=j=>same?oy+j*L.Tp:(j*w-v.y)*z+cy;
    for(const [i,j] of this.cells(L,v)){ const t=L.tiles.get(i+','+j); if(!t||!t.q) continue; t.used=now; this.glass.draw(t.q,X(i),Y(j),X(i+1),Y(j+1),same?1:w*z/L.Tp,a); } }
  /* nothing at hand for this place yet: water, wards and main roads, drawn here and now */
  rough(m,v,W,H){ let c=this.sketchy; if(!c){ c=this.sketchy=document.createElement('canvas'); c.g=c.getContext('2d',{alpha:false,willReadFrequently:true}); } const w=Math.round(v.W), h=Math.round(v.H); if(c.width!==w||c.height!==h){ c.width=w; c.height=h; } c.g.setTransform(1,0,0,1,0,0); this.base(c.g,m,{...v,W:w,H:h,rough:1,cached:1}); const q=this.glass.put(c); this.glass.draw(q,0,0,W,H,W/w>1?2:1,1); this.glass.free(q); }
  trim2(v){ const K=this.G, small=(navigator.deviceMemory||8)<=4||Math.min(screen.width,screen.height)<700, most=(small?120:1100)*1e6; if(K.size<=most&&K.layers.length<18) return; const L=[], now=performance.now(); for(const l of K.all) for(const t of l.tiles.values()) if(now-t.used>600) L.push([t,l]); L.sort((a,b)=>a[0].used-b[0].used);
    for(const [t,l] of L){ if(K.size<=most*.85&&K.layers.length<13) break; this.freeTile(l,t); if(!l.tiles.size&&l!==K.goal&&l!==K.shown&&(!K.from||K.from.L!==l)){ K.all.delete(l); const n=K.layers.indexOf(l); if(n>=0) K.layers.splice(n,1); } } }
  /* a picture to save is drawn here, in one go, so what stands in it has to be worked out here too */
  draw(g,m,v){ if(this.mode!=='plain'){ this.watched=false; this.aim(m,v); this.prep(m,v,this.worldOf(v,v,0),1e9); } super.draw(g,m,v); }
  ahead(m,v,budget){ return this.mode==='plain'?super.ahead(m,v,budget):false; }
  /* the buildings on screen, for finding what was clicked: the painters send along where each stands */
  get hits(){ if(this.mode==='plain'||!this.seen) return super.hits; const {m,view}=this.seen, keep=[this.bcache,this.scache]; if(this.seen.on&&this.seen.s>.6) for(const it of m.items.values()) if(isRoad(it.k)&&it.k!=='highway'&&!it.un&&!this.picks.has(it.id)&&boxHit(box(it),view,150)) this.picks.set(it.id,buildingsAlong(it,this.lookup(m)));
    this.bcache=this.picks; this.scache=this.pickSites; try{ return super.hits; } finally{ [this.bcache,this.scache]=keep; } }
}
