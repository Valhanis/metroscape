/* Runs beside the page, not in it: works out what stands along the streets and
   on the big sites, so that the map can keep moving meanwhile. crew.js hands out
   the work. Keeps its own copy of the city, told of every change. */
'use strict';
/* no drawing happens here, so a path is only written down: [step, numbers...] */
self.Path2D=class { constructor(){ this.l=[]; }
  moveTo(x,y){ this.l.push(0,x,y); } lineTo(x,y){ this.l.push(1,x,y); } closePath(){ this.l.push(2); } arc(x,y,r,a,b){ this.l.push(3,x,y,r,a,b); } ellipse(x,y,u,v,q,a,b){ this.l.push(4,x,y,u,v,q,a,b); }
  rect(x,y,w,h){ this.l.push(5,x,y,w,h); } quadraticCurveTo(a,b,x,y){ this.l.push(6,a,b,x,y); } bezierCurveTo(a,b,c,d,x,y){ this.l.push(7,a,b,c,d,x,y); } };
if(!self.LAYOUT_READY) importScripts(...['geo.js','city.js','links.js','roads.js','names.js','numbers.js','transit.js','campaign.js','render.js','shapes.js','harbor.js','yards.js','plots.js','sites.js','dress.js','homes.js','stops.js','tracks.js','ends.js','tunnels.js','parks.js','lots.js','airfield.js','landmarks.js','civic.js','faith.js','noir.js','towers.js','fair.js','housing.js','dwellings.js','everyday.js','halls.js','classics.js','redlight.js','chinatown.js','kitchens.js','parkland.js','bridges.js','trades.js','stage.js','shadows.js','fort.js'].map(f=>f+location.search));

const ITEMS=new Map(); let ground='land', look=null, last=null;
onmessage=({data:q})=>{
  if(q.items){ for(const id of q.gone) ITEMS.delete(id); for(const it of q.items) ITEMS.set(it.id,it); ground=q.ground; look=null; }
  for(const j of q.jobs||[]){ const it=ITEMS.get(j.id), out={id:j.id,n:j.n}, send=[], t0=performance.now(); look=look||(last=new Lookup(ITEMS.values(),ground,last));
    if(it) try{ if(j.site) out.S=packSite(siteOf(it,look)); else { const b=buildingsAlong(it,look); out.t=j.trees?treesAlong(it,look):null; if(j.dress){ dressAlong(it,b,look); b.dr=b.dr.map(D=>packPiece(D,send)); } out.b=b; } }catch(e){ out.bad=String(e); }
    out.ms=performance.now()-t0; postMessage(out,send); } };
const packPath=(P,send)=>{ const a=Float64Array.from(P.l); send.push(a.buffer); return a; };
const packPiece=(D,send)=>({box:D.box,tr:D.tr,pk:D.pk,base:[...D.base].map(([c,P])=>[c,packPath(P,send)]),fills:[...D.fills].map(([c,P])=>[c,packPath(P,send)]),q:Object.entries(D.q).map(([k,P])=>[k,packPath(P,send)])});
const packSite=S=>({...S,blocks:S.blocks.map(K=>({...K,site:Object.keys(SITES).find(k=>SITES[k]===K.site),shapes:null,bay:null,join:null}))});
postMessage({up:1});
