/* Runs beside the page, not in it: draws square pieces of the map, buildings and
   all, and hands each back as a finished picture. glass.js gives out the work and
   puts the pictures on the screen. Keeps its own copy of the city, told of every
   change. */
'use strict';
if(!self.PAINT_READY) importScripts(...['geo.js','city.js','links.js','roads.js','names.js','numbers.js','transit.js','campaign.js','render.js','shapes.js','harbor.js','yards.js','plots.js','sites.js','dress.js','homes.js','stops.js','tracks.js','ends.js','tunnels.js','parks.js','lots.js','airfield.js','landmarks.js','civic.js','faith.js','noir.js','towers.js','fair.js','housing.js','dwellings.js','everyday.js','halls.js','classics.js','redlight.js','chinatown.js','kitchens.js','parkland.js','bridges.js','trades.js','stage.js','shadows.js','fort.js'].map(f=>f+location.search));

const R=new Renderer(true), MAP={items:new Map(),ground:'land',filter:null,sketch:null,sketchImg:null}, NOTHING=new Set(); let scene=null, side=0, cv=null, g=null;
R.watched=true;
onmessage=({data:q})=>{ if(q.empty){ R.reset(); MAP.items.clear(); }
  if(q.pack) q.items=JSON.parse(q.pack);
  if(q.items){ const boxes=[]; for(const id of q.gone){ const o=MAP.items.get(id); if(o&&isRoad(o.k)) boxes.push(box(o)); MAP.items.delete(id); } for(const it of q.items){ const o=MAP.items.get(it.id); for(const i of [o,it]) if(i&&isRoad(i.k)) boxes.push(box(i)); MAP.items.set(it.id,it); } R.near=null; if(boxes.length&&R.mg) R.mg.drop(boxes); if(!q.touch) R.look=null; }
  if(q.touch) { R.touch(q.touch,MAP.items); R.renew=[]; }
  if(q.scene){ scene=q.scene; MAP.ground=scene.ground; MAP.filter=scene.filter; MAP.sketch=scene.sketch; if(q.img!==undefined){ MAP.sketchImg=q.img; if(q.img){ q.img.naturalWidth=q.img.width; q.img.naturalHeight=q.img.height; } } }
  if(q.job) paint(q.job); };

function paint(j){ const t0=performance.now(), out={n:j.n}, send=[];
  try{ const v={...scene.v,W:j.T,H:j.T,x:j.x,y:j.y,s:j.s,rect:j.b,frozen:j.frozen,lift:j.lift};
    // buildings along the streets here, and on the big sites. While something is being dragged the old ones stand.
    const had=new Set(R.bcache.keys()), sites=new Set(R.scache.keys()), old=new Set(R.old); if(j.frozen) R.old=NOTHING; R.prep(MAP,v,j.b,1e9); if(j.frozen) R.old=old;
    const news=[]; for(const [id,b] of R.bcache) if(!had.has(id)||old.has(id)&&!R.old.has(id)) news.push([id,plain(b)]); if(news.length) out.roads=news;
    const S=[]; for(const [id,q] of R.scache) if(!sites.has(id)||old.has(id)&&!R.old.has(id)) S.push([id,{box:q.box,parts:q.parts}]); if(S.length) out.sites=S;
    if(side!==j.px){ side=j.px; cv=new OffscreenCanvas(side,side); g=cv.getContext('2d',{alpha:false,willReadFrequently:true}); }
    g.save(); g.setTransform(j.px/j.T,0,0,j.px/j.T,0,0); R.base(g,MAP,{...v,cached:1}); g.restore();
    out.pic=cv.transferToImageBitmap(); send.push(out.pic);
    if(R.bcache.size>900){ let n=R.bcache.size-600; for(const id of R.bcache.keys()){ if(n--<=0) break; if(R.old.has(id)) continue; const it=MAP.items.get(id); if(it&&boxHit(box(it),j.b,400)) continue; R.bcache.delete(id); R.tcache.delete(id); } }
  }catch(e){ out.bad=String(e&&e.stack||e); }
  out.ms=performance.now()-t0; postMessage(out,send); }
/* what finding a clicked building needs, without the drawing that goes with it */
const plain=b=>{ const l=b.map(q=>({...q})); if(b.among) l.among={parts:b.among.parts}; return l; };
postMessage({up:1});
