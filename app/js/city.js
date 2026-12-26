/* What gives each district its character: how its streets run and what stands
   along them. Both are only suggestions that follow what has been drawn. */
'use strict';

const PATTERNS = {
  grid:     {label:'Straight grid', a:95, b:200, major:5},
  terraces: {label:'Long narrow blocks', a:64, b:210},
  crooked:  {label:'Crooked old streets', a:85, b:105, jit:.36, drop:.24},
  winding:  {label:'Winding roads', a:130, b:250, warp:85, drop:.2, smooth:1},
  super:    {label:'Big superblocks', a:250, b:300, drop:.06},
  yards:    {label:'Large yards', a:170, b:330, jit:.08, drop:.25},
  lanes:    {label:'Tangled lanes', a:44, b:62, jit:.42, drop:.32, kind:'alley'},
  radial:   {label:'Rings and spokes', a:125, b:125, radial:1},
  alleys:   {label:'Narrow blocks cut by alleys', a:39, b:104, jit:.06, twin:1},
  stalls:   {label:'Market lanes', a:22, b:70, jit:.05, drop:.03, kind:'alley', front:1},
  lots:     {label:'Curving suburb with dead ends', a:95, b:230, warp:115, drop:.26, smooth:1},
  none:     {label:'No streets of its own', none:1},
  same:     {label:'Same as around it', none:1, hood:1},
};
/* w frontage, d depth, gap between, set back from road, h height, fill = share of lots built on */
const FABRICS = {
  towers:   {label:'Skyscrapers', w:[24,56], d:[29,39], gap:[0,5], set:3, h:[32,230], fill:.95, back:1},
  tenement: {label:'Tenement blocks', w:[7.6,15.5], d:[19,24], gap:[0,1], set:2, h:[15,27], fill:.96, back:1},
  old:      {label:'Cramped old buildings', w:[9,20], d:[10,20], gap:[0,3], set:1, h:[9,21], fill:.92, back:1},
  row:      {label:'Rowhouses', w:[4.6,6.2], d:[12,17], gap:[0,0], set:3, h:[8,12], fill:.96},
  house:    {label:'Detached houses', w:[11,16], d:[10,14], gap:[9,17], set:9, h:[6,9], fill:.9},
  mansion:  {label:'Mansions in grounds', w:[22,38], d:[16,26], gap:[30,65], set:20, h:[9,16], fill:.85},
  factory:  {label:'Factories', w:[40,90], d:[34,60], gap:[10,28], set:7, h:[8,20], fill:.8, back:1},
  shed:     {label:'Warehouses', w:[45,100], d:[24,36], gap:[7,15], set:5, h:[8,14], fill:.9},
  slab:     {label:'Housing project slabs', w:[55,85], d:[14,18], gap:[32,55], set:18, h:[36,64], fill:.9},
  shack:    {label:'Shacks', w:[5,10], d:[5,9], gap:[0,3], set:1, h:[3,6], fill:.86, back:1},
  campus:   {label:'Institutions', w:[35,70], d:[18,28], gap:[20,42], set:12, h:[12,26], fill:.85},
  mixed:    {label:'Ordinary mixed streets', w:[12,26], d:[12,22], gap:[1,8], set:3, h:[8,22], fill:.88},
  loft:     {label:'Old factory lofts', w:[15,38], d:[26,37], gap:[0,3], set:2, h:[16,34], fill:.94, back:1},
  deco:     {label:'Grand deco blocks', w:[26,54], d:[28,38], gap:[2,9], set:5, h:[28,105], fill:.9},
  walkup:   {label:'Walk-up apartments', w:[12,20], d:[17,24], gap:[0,2], set:2, h:[12,18], fill:.95, back:1},
  flats:    {label:'Apartment blocks', w:[26,46], d:[18,25], gap:[2,8], set:4, h:[21,46], fill:.93, back:1},
  shops:    {label:'Shops with flats above', w:[6,12], d:[15,22], gap:[0,0], set:.8, h:[8,15], fill:.97, back:1},
  twins:    {label:'Two-family houses', w:[8,11], d:[12,16], gap:[2,4.5], set:5, h:[7,10], fill:.94},
  chinatown:{label:'Packed shop-houses', w:[4.6,9], d:[12,17], gap:[0,.3], set:.6, h:[9,24], fill:.99, back:1, tint:[0,1,2,3,4,4,5,6]},
  redlight: {label:'Red light fronts', w:[6,12], d:[13,21], gap:[0,.4], set:.8, h:[8,17], fill:.97},
  stalls:   {label:'Market stalls', w:[2.6,5.5], d:[2.6,4.2], gap:[.4,1.6], set:.5, h:[2.6,3.4], fill:.92, back:1, tint:[4,5,6,7,4,5,6,3]},
  ranch:    {label:'Low suburban houses', w:[14,20], d:[9,12], gap:[6,11], set:9, h:[4,6], fill:.93},
  estate:   {label:'Great houses on big lots', w:[32,58], d:[20,32], gap:[70,140], set:46, h:[10,18], fill:.82},
  stores:   {label:'Strip malls and big stores', w:[45,110], d:[28,48], gap:[22,50], set:28, h:[6,9], fill:.85},
  none:     {label:'No buildings', none:1},
  same:     {label:'Same as around it', none:1, hood:1},
};
for(const k in FABRICS) FABRICS[k].key=k;
/* The kinds of district. Each one brings its own streets (pat, only a first
   suggestion), its buildings (fab, with others mixed in: mx) or the whole sites
   that fill its blocks (si, from plots.js). g: heading in the list. */
const CHARACTERS = {
  downtown: {label:'Downtown skyscrapers', g:'City Center', pat:'grid', fab:'towers', mx:{deco:15}},
  deco:     {label:'Art deco center', g:'City Center', pat:'grid', fab:'deco', mx:{shops:10}},
  civic:    {label:'Grand civic quarter', g:'City Center', pat:'radial', fab:'campus', mx:{deco:20}},
  shopping: {label:'Main street shops', g:'City Center', pat:'grid', fab:'shops', mx:{walkup:20}},
  lofts:    {label:'Old factory lofts', g:'City Center', pat:'grid', fab:'loft', mx:{shops:12}},
  mixed:    {label:'A bit of everything', g:'City Center', pat:'grid', fab:'mixed'},
  rows:     {label:'Rowhouses', g:'City Neighborhoods', pat:'terraces', fab:'row', mx:{walkup:12,shops:8}},
  tenement: {label:'Tenements', g:'City Neighborhoods', pat:'terraces', fab:'tenement', mx:{walkup:15,shops:10}},
  walkups:  {label:'Walk-up apartments', g:'City Neighborhoods', pat:'terraces', fab:'walkup', mx:{shops:12,flats:8}},
  flats:    {label:'Apartment blocks', g:'City Neighborhoods', pat:'grid', fab:'flats', mx:{walkup:15,shops:8}},
  oldtown:  {label:'Old quarter', g:'City Neighborhoods', pat:'crooked', fab:'old', mx:{shops:12}},
  chinatown:{label:'Packed shop-houses and alleys', g:'City Neighborhoods', pat:'alleys', fab:'chinatown'},
  market:   {label:'Open-air market', g:'City Neighborhoods', pat:'stalls', fab:'stalls', mx:{chinatown:45}},
  redlight: {label:'Red light district', g:'City Neighborhoods', pat:'crooked', fab:'redlight'},
  slum:     {label:'Shantytown', g:'City Neighborhoods', pat:'lanes', fab:'shack'},
  twofamily:{label:'Two-family streets', g:'Suburbs', pat:'terraces', fab:'twins', mx:{house:20,shops:5}},
  suburb:   {label:'Quiet suburb', g:'Suburbs', pat:'winding', fab:'house', mx:{ranch:15}},
  commuter: {label:'Commuter suburb', g:'Suburbs', pat:'lots', fab:'ranch', mx:{house:20}},
  estates:  {label:'Old-money estates', g:'Suburbs', pat:'winding', fab:'mansion', mx:{house:12}},
  greatlots:{label:'Great houses on big lots', g:'Suburbs', pat:'winding', fab:'estate', mx:{mansion:15}},
  industry: {label:'Industrial', g:'Work', pat:'yards', fab:'factory', si:'works'},
  ironworks:{label:'Ironworks', g:'Work', pat:'yards', fab:'factory', si:'iron'},
  docks:    {label:'Freight and warehouses', g:'Work', pat:'yards', fab:'shed', si:'freight'},
  shipyard: {label:'Shipyard', g:'Work', pat:'yards', fab:'shed', si:'ship'},
  power:    {label:'Power station', g:'Work', pat:'super', fab:'shed', si:'power'},
  nuclear:  {label:'Nuclear power station', g:'Work', pat:'super', fab:'shed', si:'nuclear'},
  sewage:   {label:'Water treatment works', g:'Work', pat:'super', fab:'shed', si:'sewage'},
  fuel:     {label:'Tank farm', g:'Work', pat:'super', fab:'shed', si:'fuel'},
  campus:   {label:'University or research campus', g:'Large Grounds', pat:'super', fab:'campus', si:'campus'},
  hospital: {label:'Hospital', g:'Large Grounds', pat:'super', fab:'campus', si:'hospital'},
  projects: {label:'Housing project', g:'Large Grounds', pat:'super', fab:'slab', si:'project'},
  mall:     {label:'Shopping center', g:'Large Grounds', pat:'super', fab:'stores', si:'shops'},
  drivein:  {label:'Drive-in theater', g:'Large Grounds', pat:'none', fab:'stores', si:'drivein'},
  same:     {label:'Same as around it', g:'Other', pat:'same', fab:'same', hood:1},
  none:     {label:'No buildings', g:'Other', pat:'none', fab:'none'},
};
/* the kind an area counts as: the one picked for it, or what its buildings say when it is older than these kinds */
function districtKind(d){ const fits=k=>{ const c=CHARACTERS[k]; return c&&c.fab===d.fab&&(!d.si||c.si===d.si); }; const L=Object.keys(CHARACTERS).filter(fits); return fits(d.ch)?d.ch:L.find(k=>CHARACTERS[k].pat===d.pat)||L[0]||(d.k==='hood'?'same':'mixed'); }

/* What stands on one lot: the area's own kind, or one of those mixed in with it
   (mx: {kind: share out of 100}). Kinds keep together by the block or so, with
   the odd stray in between. */
const _mix=new WeakMap();
function mixOf(d){ let r=_mix.get(d); if(r) return r; const own=d.fab||'mixed', L=Object.entries(d.mx||{}).filter(([k,v])=>v>0&&FABRICS[k]&&!FABRICS[k].none&&k!==own), rest=Math.max(0,100-L.reduce((a,q)=>a+q[1],0)); if(rest) L.unshift([own,rest]); const T=L.reduce((a,q)=>a+q[1],0)||1; let c=0;
  r={list:L.map(([k,v])=>[FABRICS[k],c+=v/T]), room:(l=>{ const r=q=>FABRICS[q].none?0:FABRICS[q].d[1]+FABRICS[q].set; return Math.min(Math.max(...l.map(r)),DRESS[own]&&!isHome(own)?Math.max(22,r(own))*1.15:1e9); })(L.map(q=>q[0]))}; _mix.set(d,r); return r; }
function fabricAt(d,x,y,r){ if(!d) return FABRICS.mixed; if(!d.mx) return FABRICS[d.fab||'mixed']||FABRICS.mixed; const l=mixOf(d).list, sd=hashStr(d.id), n=70, u=x+noise(x/60,y/60,sd)*34, v=y+noise(x/60+9,y/60,sd)*34; const q=r<.2?r/.2:hash2(Math.floor(u/n),Math.floor(v/n),sd); return (l.find(z=>q<z[1])||l[l.length-1])[0]; }

/* Soft edges. An area with ez (how far its edge reaches in, percent; 100 is about two blocks) takes on some of what lies
   across the border, block by block and more of it the closer to the line. Where the two would clash, most of what
   goes there is something that belongs between them. */
const EDGE_SORT={factory:'work',shed:'work',row:'low',old:'low',twins:'home',house:'home',ranch:'home',shack:'low',tenement:'mid',walkup:'mid',shops:'mid',mixed:'mid',chinatown:'mid',redlight:'mid',loft:'mid',flats:'high',towers:'tall',deco:'tall'};
const EDGE_MIX={ 'work low':{loft:4,shed:3.4,shops:1.6,walkup:1}, 'work mid':{loft:5,shed:3.4,shops:1.6}, 'work high':{loft:5,shed:2,walkup:2}, 'work tall':{loft:5,flats:2}, 'work home':{shed:3,twins:3,shops:2},
  'tall low':{flats:4,walkup:3,shops:1}, 'tall mid':{flats:4,loft:2}, 'tall home':{flats:4,walkup:3,twins:2}, 'high low':{walkup:4,shops:1}, 'high home':{walkup:4,twins:3,shops:1}, 'mid home':{twins:5,shops:1}, 'low home':{twins:5} };
const edgeMix=(a,b)=>{ const x=EDGE_SORT[a.fab], y=EDGE_SORT[b.fab]; return x&&y?EDGE_MIX[x+' '+y]||EDGE_MIX[y+' '+x]||null:null; };
/* the kind of building the edge lends to this spot, or null for the area's own */
function edgeFabric(look,d,x,y){ const z=look.edgeAt(d,x,y); if(!z) return null; const mix=edgeMix(d,z.o), f=1-z.e/z.far; if(z.q>(mix?.12+.86*f:.55*f)) return null; const deep=q=>q&&q.d?q.d[1]+q.set:0, own=deep(FABRICS[d.fab]), L=Object.fromEntries(Object.entries(mix||{[z.o.fab]:1}).filter(([k])=>deep(FABRICS[k])>own*.6)); /* shallow houses would leave the middle of a deep block bare */ if(!Object.keys(L).length) return null; let t=Object.values(L).reduce((a,b)=>a+b,0)*z.p; for(const k in L){ t-=L[k]; if(t<=0) return FABRICS[k]; } return null; }

/* Spots inside an area that you want left empty: cl holds their outlines. To whatever fills the ground they are like a building that isn't there. */
const _cleared=new WeakMap(), clearedIn=a=>(a.cl||[]).map(p=>{ let q=_cleared.get(p); if(!q) _cleared.set(p,q={id:'~cl',k:'building',void:1,p}); return q; });

/* What a look-up works out about one line, or about the coast, holds until that item is edited, so it is kept. */
const _bits=new WeakMap(); let _coast={list:[],sea:null,shore:null,known:null}, _stamp=0;

/* A look-up of what is where, rebuilt when the map changes. */
class Lookup {
  /* was: the look-up from before a change; whatever that change left alone is taken over from it */
  constructor(items, ground, was){ const lines=[];
    this.sea = ground==='sea'; this.cells = new Map(); this.C = 80;
    this.terrain=[]; this.parks=[]; this.blds=[]; this.districts=[]; this.hoods=[]; this.shore=new Set(); this.known=new Map(); this.spots=new Map(); this.edges=null;
    const stations=[], metro=[]; this.rails=[]; this.tunnels=[];
    for (const it of items){ if(it.k==='station') stations.push(it); else if(it.k==='metro'&&isTrain(it)) metro.push(it); else if(it.k==='rail') this.rails.push(it);
      if (it.k==='water'||it.k==='land') this.terrain.push(it);
      else if (it.k==='park'||it.k==='yard') this.parks.push(it); // no streets or buildings inside
      else if (it.k==='building') this.blds.push(it);
      else if (it.k==='district') this.districts.push(it);
      else if (it.k==='hood') this.hoods.push(it);
      else if (it.st==='tunnel'){ if(isRoad(it.k)) this.tunnels.push(it); }
      else if (it.k==='river'||it.k==='metro'&&it.st==='raised'||it.k==='rail'||isRoad(it.k)) lines.push(it);
    }
    for(const a of [...this.districts,...this.hoods]) if(a.cl) this.blds.push(...clearedIn(a));
    const o=(a,b)=>(a.o||0)-(b.o||0)||(a.id<b.id?-1:1);
    this.terrain.sort(o); this.districts.sort(o); this.hoods.sort(o);
    const eq=(a,b)=>a.length===b.length&&a.every((q,i)=>q===b[i]), W=was&&was.sea===this.sea?was:null, sameLines=!!W&&eq(lines,W.lines), sameAreas=!!W&&eq(this.districts,W.districts)&&eq(this.hoods,W.hoods)&&eq(this.parks,W.parks); this.lines=lines;
    if(sameLines) this.cells=W.cells; else for(const it of lines) this.addLine(it);
    if(sameAreas){ this.spots=W.spots; this.edges=W.edges; this.rims=W.rims; if(sameLines){ this.among=W.among; this.corners=W.corners; } }
    const T=this.terrain, C_=_coast; if(C_.sea===this.sea&&C_.list.length===T.length&&T.every((t,i)=>t===C_.list[i])){ this.shore=C_.shore; this.known=C_.known; } else { _coast={list:T,sea:this.sea,shore:this.shore,known:this.known};
    for(const t of this.terrain){ const p=path(t); for(let i=0,j=p.length-1;i<p.length;j=i++){ const n=Math.max(1,Math.ceil(dist(p[i],p[j])/this.C)); for(let q=0;q<n;q++){ const a=[lerp(p[j][0],p[i][0],q/n),lerp(p[j][1],p[i][1],q/n)],b=[lerp(p[j][0],p[i][0],(q+1)/n),lerp(p[j][1],p[i][1],(q+1)/n)]; this.each(boxOf([a,b]),1,k=>this.shore.add(k)); } } } }
    if(W&&sameLines&&W.shore===this.shore&&eq(this.rails,W.rails)&&eq(this.parks,W.parks)) this.nets=W.nets;
    // stations take their ground before anything else is built
    this.facts=[...metro,...stations,...this.terrain,...this.parks,...this.districts,...this.hoods,...this.lines,...this.blds.filter(b=>!b.void)]; this.ends=new Map(); this.stops=stopsIn(this,stations,metro,W); for(const A of this.stops.values()) for(const p of A.room) this.blds.push({id:'~st',k:'building',void:1,p});
    this.mouths=new Map(); this.dug=[]; for(const it of [...this.tunnels,...this.rails.filter(r=>r.st==='tunnel'),...metro.filter(r=>r.st==='tunnel')]) if(!it.un) this.mouths.set(it.id,mouthsOf(this,it,metro)); for(const [id,l] of this.mouths) for(const m of l) if(m&&m.t1){ const p=mouthRoom(m.it,m); this.dug.push({p,b:boxOf(p)}); this.blds.push({id:'~mo',k:'building',void:1,p}); }
    this.bcell=new Map(); for(const b of this.blds){ const q=box(b); this.each(q,60,k=>this.put(this.bcell,k,b)); }
    // the streets are laid out as if a building that was only given another shape still stood as it did
    this.reshaped=this.blds.filter(b=>b.gl); this.lots=this.blds; this.lcell=this.bcell; if(this.reshaped.length){ this.lots=this.blds.map(onOldLot); this.lcell=new Map(); for(const b of this.lots) this.each(box(b),60,k=>this.put(this.lcell,k,b)); }
  }
  put(m,k,v){ const a=m.get(k); if(a) a.push(v); else m.set(k,[v]); }
  each(b,m,f){ const C=this.C; for(let i=Math.floor((b[0]-m)/C);i<=Math.floor((b[2]+m)/C);i++) for(let j=Math.floor((b[1]-m)/C);j<=Math.floor((b[3]+m)/C);j++) f(i*100003+j); }
  addLine(it){ let l=_bits.get(it); if(!l){ l=[]; const p=path(it), info={id:it.id,nb:it.nb,k:it.k,st:it.st,rp:it.rp,wl:it.wl,hw:(it.w||KINDS[it.k].w)/2,rank:(KINDS[it.k].rank||9)+hashStr(it.id)/4294967296};
      for(let i=1;i<p.length;i++){ const a=p[i-1],b=p[i],n=Math.max(1,Math.ceil(dist(a,b)/this.C));
        for(let q=0;q<n;q++){ const s=[lerp(a[0],b[0],q/n),lerp(a[1],b[1],q/n),lerp(a[0],b[0],(q+1)/n),lerp(a[1],b[1],(q+1)/n),info,0]; // the last is a mark for around()
          this.each([Math.min(s[0],s[2]),Math.min(s[1],s[3]),Math.max(s[0],s[2]),Math.max(s[1],s[3])],0,k=>l.push(k,s)); } } _bits.set(it,l); }
    for(let i=0;i<l.length;i+=2){ const a=this.cells.get(l[i]); if(a) a.push(l[i+1]); else this.cells.set(l[i],[l[i+1]]); } }
  /* visit line pieces within about r of a point */
  near(x,y,r,f){ const C=this.C,i0=Math.floor((x-r)/C),i1=Math.floor((x+r)/C),j0=Math.floor((y-r)/C),j1=Math.floor((y+r)/C);
    for(let i=i0;i<=i1;i++) for(let j=j0;j<=j1;j++){ const a=this.cells.get(i*100003+j); if(a) for(const s of a) if(f(s,segDist(x,y,s[0],s[1],s[2],s[3])-s[4].hw)===false) return false; } return true; }
  /* away from any shoreline a whole cell is either wet or dry */
  wet(x,y){ const k=Math.floor(x/this.C)*100003+Math.floor(y/this.C), edge=this.shore.has(k); if(!edge&&this.known.has(k)) return this.known.get(k); let w=this.sea; for(const t of this.terrain) if(inItem(x,y,t)) w=t.k==='water'; if(!edge) this.known.set(k,w); return w; }
  /* areas that may hold a point of this cell, topmost first, each with whether its edge runs through the cell */
  areasIn(x,y){ const C=this.C,i=Math.floor(x/C),j=Math.floor(y/C),k=i*100003+j; let r=this.spots.get(k); if(r) return r;
    if(!this.edges){ this.edges=new Map(); for(const l of [this.parks,this.hoods,this.districts]) for(const t of l){ const p=path(t), e=new Set(); this.edges.set(t,e); for(let u=0,v=p.length-1;u<p.length;v=u++){ const n=Math.max(1,Math.ceil(dist(p[u],p[v])/C)); for(let q=0;q<n;q++) this.each(boxOf([[lerp(p[v][0],p[u][0],q/n),lerp(p[v][1],p[u][1],q/n)],[lerp(p[v][0],p[u][0],(q+1)/n),lerp(p[v][1],p[u][1],(q+1)/n)]]),1,c=>e.add(c)); } } }
    const pick=l=>{ const o=[]; for(let n=l.length-1;n>=0;n--){ const t=l[n], edge=this.edges.get(t).has(k); if(edge||inItem((i+.5)*C,(j+.5)*C,t)) o.push([t,edge]); } return o; };
    r={parks:pick(this.parks),hoods:pick(this.hoods),districts:pick(this.districts)}; this.spots.set(k,r); return r; }
  inPark(x,y){ return this.areasIn(x,y).parks.some(([t,e])=>!e||inItem(x,y,t)); }
  /* the neighborhood here if it sets its own streets (pat) or buildings (fab) */
  hoodAt(x,y,what){ for(const [q,e] of this.areasIn(x,y).hoods) if(q[what]&&q[what]!=='same'&&(!e||inItem(x,y,q))) return q; return null; }
  wardAt(x,y){ for(const [q,e] of this.areasIn(x,y).districts) if(!e||inItem(x,y,q)) return q; return null; }
  /* the area whose own settings hold here: the topmost neighborhood with trees of its own, else the ward */
  anyAt(x,y){ for(const [q,e] of this.areasIn(x,y).hoods) if(q.tr!==undefined&&(!e||inItem(x,y,q))) return q; return this.wardAt(x,y); }
  districtAt(x,y){ return this.hoodAt(x,y,'fab')||this.wardAt(x,y); }
  /* every line piece within about r of a point, once each */
  around(x,y,r){ const C=this.C,out=[],m=++_stamp,i0=Math.floor((x-r)/C),i1=Math.floor((x+r)/C),j0=Math.floor((y-r)/C),j1=Math.floor((y+r)/C); for(let i=i0;i<=i1;i++) for(let j=j0;j<=j1;j++){ const a=this.cells.get(i*100003+j); if(a) for(const s of a) if(s[5]!==m){ s[5]=m; const z=r+s[4].hw; if((s[0]<s[2]?s[0]:s[2])-x<z&&x-(s[0]>s[2]?s[0]:s[2])<z&&(s[1]<s[3]?s[1]:s[3])-y<z&&y-(s[1]>s[3]?s[1]:s[3])<z) out.push(s); } } return out; }
}

/* the box of each line piece, its road's width included, side by side: quick to run through */
function segBoxes(segs){ const B=new Float64Array(segs.length*4); for(let i=0,k=0;i<segs.length;i++){ const g=segs[i], w=g[4].hw; B[k++]=(g[0]<g[2]?g[0]:g[2])-w; B[k++]=(g[1]<g[3]?g[1]:g[3])-w; B[k++]=(g[0]>g[2]?g[0]:g[2])+w; B[k++]=(g[1]>g[3]?g[1]:g[3])+w; } return B; }

/* Suggested streets for one district. Returns [{k, p, s}] clipped to the
   district, stopping at water, parks, railways and most highways.
   An area with an keeps its pattern pinned to that spot however its outline changes. zone is a box to stay
   within, when only a part is wanted, and clear(x,y) says whether a street may go there. */
function suggestStreets(d, look, zone, clear){
  const P=PATTERNS[d.pat]||PATTERNS.grid; if(P.none) return [];
  const poly=path(d), bb=box(d), c=d.an||centroid(poly), seed=d.seed||1, sp=d.sp||1, a=P.a*sp, b=P.b*sp, th=(d.ang||0)*Math.PI/180, co=Math.cos(th), si=Math.sin(th);
  const R=Math.hypot(bb[2]-bb[0],bb[3]-bb[1])/2+Math.hypot(c[0]-(bb[0]+bb[2])/2,c[1]-(bb[1]+bb[3])/2);
  const node=(i,j)=>{ let u=i*a,v=j*b; if(P.jit){ u+=(hash2(i,j,seed)-.5)*2*P.jit*a; v+=(hash2(i,j,seed+7)-.5)*2*P.jit*b; } return [u,v]; };
  const place=(u,v)=>{ if(P.warp){ const n=P.warp*sp; const du=noise(u/520,v/520,seed)*n, dv=noise(u/520+40,v/520,seed+3)*n; u+=du; v+=dv; } return [c[0]+u*co-v*si, c[1]+u*si+v*co]; };
  const out=[], minRun=Math.min(a,b)*.55;
  const okAt=(x,y,ang,over)=>{ if(zone&&(x<zone[0]||y<zone[1]||x>zone[2]||y>zone[3])) return false; if(!inPoly(x,y,poly)||look.wet(x,y)||look.inPark(x,y)) return false; if(d.k!=='hood'&&look.hoodAt(x,y,'pat')||clear&&!clear(x,y)) return false;
    return look.near(x,y,Math.min(a,b)*.42+20,(s,e)=>{ const k=s[4].k; if(s[4].rp) return true;
      if(k==='metro'||(k==='highway'&&s[4].st==='raised')) return true; if(k==='river') return e>10; if(k==='rail') return over||e>8; if(k==='highway'&&!over&&e<8) return false;
      if(e<Math.min(a,b)*.36){ let q=Math.abs(ang-Math.atan2(s[3]-s[1],s[2]-s[0]))%Math.PI; if(q>Math.PI/2) q=Math.PI-q; if(q<.42) return false; }
      return true; }); };
  /* reach on a little way to meet an existing road */
  const reach=(p,q)=>{ const L=dist(p,q)||1, ux=(q[0]-p[0])/L, uy=(q[1]-p[1])/L, max=Math.min(a,b)*.75; let best=null;
    for(let t=0;t<=max;t+=4){ const x=q[0]+ux*t,y=q[1]+uy*t; if(look.wet(x,y)||look.inPark(x,y)||clear&&!clear(x,y)) return null; let hit=false;
      look.near(x,y,20,(s,e)=>{ if(s[4].k==='river'||s[4].k==='rail'||s[4].k==='metro') return true; if(e+s[4].hw<4){hit=s[4].k!=='highway';return false;} }); if(hit){best=[x,y];break;} } return best; };
  const emit=(pts,kind,over)=>{ let run=[]; const flush=()=>{ if(run.length>1&&pathLen(run)>minRun){
        const h=reach(run[1],run[0]), t=reach(run[run.length-2],run[run.length-1]); if(h) run[0]=h; if(t) run[run.length-1]=t;
        const p=simplify(run,P.smooth||P.radial?3:.6).map(q=>[r1(q[0]),r1(q[1])]); const o={k:kind,p}; if(P.smooth||(P.radial&&p.length>2)) o.s=1; out.push(o); } run=[]; };
    for(let i=1;i<pts.length;i++){ const p=pts[i-1],q=pts[i]; if(!p||!q){flush();continue;} const L=dist(p,q),n=Math.max(1,Math.ceil(L/9)),ang=Math.atan2(q[1]-p[1],q[0]-p[0]);
      for(let s=run.length?1:0;s<=n;s++){ const x=lerp(p[0],q[0],s/n),y=lerp(p[1],q[1],s/n); if(okAt(x,y,ang,over)) run.push([x,y]); else flush(); } }
    flush(); };
  const kind=P.kind||'street';
  if(P.radial){
    const rings=Math.ceil(R/a);
    for(let r=1;r<=rings;r++){ const n=Math.max(16,r*12), pts=[]; for(let i=0;i<=n;i++){ const t=i/n*Math.PI*2; pts.push([c[0]+Math.cos(t)*r*a,c[1]+Math.sin(t)*r*a]); } emit(pts,r%3===0?'avenue':kind,false); }
    let n=8, from=0; for(let r0=0;r0<rings;){ for(let i=0;i<n;i++){ if(from&&i%2===0) continue; const t=th+i/n*Math.PI*2; emit([[c[0]+Math.cos(t)*Math.max(r0,.01)*a,c[1]+Math.sin(t)*Math.max(r0,.01)*a],[c[0]+Math.cos(t)*rings*a,c[1]+Math.sin(t)*rings*a]],!from&&i%2===0?'avenue':kind,i%4===0); }
      from=1; r0=r0?r0*2:3; n*=2; if(n>64) break; }
    return out;
  }
  const NI=Math.ceil(R/a)+1, NJ=Math.ceil(R/b)+1;
  const line=(get,n,id,major)=>{ const pts=[]; for(let i=-n;i<=n;i++){ const q=get(i); if(i>-n&&P.drop&&hash2(id*31+i,i*17+id,seed+11)<P.drop) pts.push(null, place(...q));
        else if(P.warp&&i>-n){ const o=get(i-1), m=Math.ceil(Math.hypot(q[0]-o[0],q[1]-o[1])/30); for(let s=1;s<=m;s++) pts.push(place(lerp(o[0],q[0],s/m),lerp(o[1],q[1],s/m))); }
        else pts.push(place(...q)); }
    emit(pts, major?'avenue':P.twin&&((id%4)+4)%4===3?'alley':kind, hash2(id,5,seed)<.34); };
  for(let j=-NJ;j<=NJ;j++) line(i=>node(i,j),NI,j*2,P.major&&((j%P.major)+P.major)%P.major===2);
  for(let i=-NI;i<=NI;i++) line(j=>node(i,j),NJ,i*2+1,P.major&&((i%P.major)+P.major)%P.major===2);
  return out;
}

/* Trees along one road: [x, y, radius, shade]. Kept off other roads and off the water. */
function treesAlong(road, look){ const out=[]; if(road.st||road.rp||road.k==='highway'||road.k==='alley') return out; const p=path(road), hw=(road.w||KINDS[road.k].w)/2, R=rng(hashStr(road.id)+5), yards=look.parks.filter(q=>q.k==='yard'&&boxHit(box(q),box(road),40)), bulbs=canEnd(road)?[0,1].map(e=>endOf(look,road,e)).filter(n=>n&&n.kind==='bulb'):[]; let L=0;
  for(let i=1;i<p.length;i++){ const a=p[i-1],b=p[i],l=dist(a,b); if(l<.1) continue; const nx=-(b[1]-a[1])/l, ny=(b[0]-a[0])/l; for(;L<l;L+=9){ for(const side of [1,-1]){ const x0=lerp(a[0],b[0],L/l), y0=lerp(a[1],b[1],L/l), u=[R(),R(),R(),R()], d=look.anyAt(x0+nx*side*(hw+9),y0+ny*side*(hw+9)); const want=d?d.tr||0:0; if(u[0]*100>=want) continue;
      const put=(o,r)=>{ const x=x0+nx*side*(hw+o)+(b[0]-a[0])/l*(u[3]-.5)*5, y=y0+ny*side*(hw+o)+(b[1]-a[1])/l*(u[3]-.5)*5; if(!bulbs.some(n=>Math.hypot(x-n.x,y-n.y)<BULB+r*.7)&&look.near(x,y,14,(s,e)=>s[4].st==='tunnel'||s[4].k==='metro'||e>=(s[4].k==='rail'?r+2:.6))&&!look.wet(x,y)&&!look.dug.some(q=>boxHit(q.b,[x,y,x,y],r)&&inPoly(x,y,q.p))&&!yards.some(q=>inItem(x,y,q))) out.push([x,y,r,u[2]>.5?1:0]); };
      const o=d.fab&&d.fab!=='same'?d:look.districtAt(x0+nx*side*(hw+9),y0+ny*side*(hw+9)), F=FABRICS[o&&o.fab]||FABRICS.mixed; if(F.none){ put(3,1.8+u[2]*1.3); continue; } put(F.set>7?3+u[1]*4:1.7,1.8+u[2]*1.3); if(F.gap[1]>8&&!F.none&&!isHome(F.key)) put(8+u[1]*Math.min(60,F.set+F.d[1]+14),2.6+u[3]*2.6); } } L-=l; } return out; }

/* Buildings along one road, both sides. The rules don't depend on the order
   roads are visited in: where two roads compete for a corner, the higher
   ranked one keeps its lots. */
const midX=(a,b)=>Math.round(a[0]+b[0]), midY=(a,b)=>Math.round(a[1]+b[1]);
/* Whether any road, track or river comes inside a four-cornered lot, or too close to
   it. The corners are checked where lots are laid out; this catches what runs between them. */
function onLine(c,segs,own){ let x0=1e9,y0=1e9,x1=-1e9,y1=-1e9; for(const q of c){ if(q[0]<x0) x0=q[0]; if(q[0]>x1) x1=q[0]; if(q[1]<y0) y0=q[1]; if(q[1]>y1) y1=q[1]; }
  const side=(px,py,qx,qy,x,y)=>(qx-px)*(y-py)-(qy-py)*(x-px)>0;
  for(const g of segs){ const o=g[4], room=o.hw+(o.id===own?0:o.k==='rail'||o.k==='river'||o.k==='highway'?6:o.rp?2:.5), [ax,ay,bx,by]=g; if((ax<bx?ax:bx)>x1+room||(ax>bx?ax:bx)<x0-room||(ay<by?ay:by)>y1+room||(ay>by?ay:by)<y0-room) continue;
    let in1=0, in2=0; for(let i=0;i<4;i++){ const u=c[i], v=c[(i+1)&3];
      if(side(u[0],u[1],v[0],v[1],ax,ay)!==side(u[0],u[1],v[0],v[1],bx,by)&&side(ax,ay,bx,by,u[0],u[1])!==side(ax,ay,bx,by,v[0],v[1])) return true;
      if(segDist(ax,ay,u[0],u[1],v[0],v[1])<room||segDist(bx,by,u[0],u[1],v[0],v[1])<room) return true;
      in1+=side(u[0],u[1],v[0],v[1],ax,ay)?1:0; in2+=side(u[0],u[1],v[0],v[1],bx,by)?1:0; }
    if(in1===0||in1===4||in2===0||in2===4) return true; } // a piece wholly inside
  return false; }
const SLIM=6.5, TALL=60; // the most a building over TALL metres rises for each metre of its narrower side
/* whether two footprints lie over each other by more than e metres */
function clash(a,b,e=.35){ for(const p of [a,b]) for(let i=0;i<p.length;i++){ const j=(i+1)%p.length, x=p[j][1]-p[i][1], y=p[i][0]-p[j][0], l=Math.hypot(x,y); if(l<.01) continue; let a0=1e9,a1=-1e9,b0=1e9,b1=-1e9; for(const q of a){ const t=(q[0]*x+q[1]*y)/l; if(t<a0) a0=t; if(t>a1) a1=t; } for(const q of b){ const t=(q[0]*x+q[1]*y)/l; if(t<b0) b0=t; if(t>b1) b1=t; } if(a1-b0<e||b1-a0<e) return false; } return true; }
/* A building from the street that was made into a place stands on its own lot still (rl: how it looked, see keepBuilding). The street
   counts it as built, so that everything around it stays put, and marks the lot as taken (own: its id). */
const onItsLot=(b,c)=>b.p.length===4&&b.p.every((q,i)=>Math.abs(q[0]-c[i][0])<.03&&Math.abs(q[1]-c[i][1])<.03);
/* its outline, drawn in a little: it may touch the building next door */
const drawnIn=p=>{ const m=centroid(p); return p.map(q=>{ const l=dist(q,m)||1, k=Math.max(.5,1-.3/l); return [m[0]+(q[0]-m[0])*k,m[1]+(q[1]-m[1])*k]; }); };
const _snug=new WeakMap(), snug=b=>{ if(!b.rl) return path(b); let r=_snug.get(b); if(!r) _snug.set(b,r=drawnIn(path(b))); return r; };
/* the same for a shop, church or the like on a lot of its own (rl.as: which piece it was, rl.at: where): is this one of them, still where it was? */
const keptPiece=(b,tag,whole)=>!!(b.rl&&b.rl.as)&&(whole?b.rl.as===tag:b.rl.as.startsWith(tag))&&hashStr(String(b.p))===b.rl.at;
/* An ordinary building that was given another shape remembers the lot it came from (gl: {p: the outline there, as: which piece it was, if one}).
   onOldLot stands in for it there. Whatever its new shape reaches over is left out, and nothing else on the street moves. */
const _oldLot=new WeakMap(), onOldLot=b=>{ if(!b.gl) return b; let q=_oldLot.get(b.gl); if(!q) _oldLot.set(b.gl,q={id:b.id,k:'building',p:b.gl.p,rl:b.gl.as?{as:b.gl.as,at:hashStr(String(b.gl.p))}:{}}); return q; };
function hideUnder(road,list,look){ for(const b of look.reshaped){ const z=box(b); if(!boxHit(box(road),z,150)) continue; const e=drawnIn(path(b)); for(const q of list) if(!q.own&&boxHit(boxOf(q.c),z,0)&&polysMeet(q.c,e)) q.own=b.id; } }
function buildingsAlong(road, look){
  const out=[]; if(road.nb||road.st||road.k==='highway'||!isRoad(road.k)) return out;
  const p=path(road), hw=(road.w||KINDS[road.k].w)/2, rank=KINDS[road.k].rank+hashStr(road.id)/4294967296;
  const age={worn:[.05,.35],dead:[.28,1]}; // for each condition: lots left empty, buildings gone dark
  const seg=[]; let L=0; for(let i=1;i<p.length;i++){ const l=dist(p[i-1],p[i]); if(l>.01){ seg.push([L,l,p[i-1],p[i]]); L+=l; } }
  const at=(t)=>{ let lo=0; while(lo<seg.length-1&&t>seg[lo][0]+seg[lo][1]) lo++; const s=seg[lo],f=clamp((t-s[0])/s[1],0,1); return [lerp(s[2][0],s[3][0],f),lerp(s[2][1],s[3][1],f)]; };
  const among=out.among=road.k==='alley'?null:amongAlong(road,look,at,L,hw,rank); const kept=[...look.tipsOn(road).map(t=>t.lot),...among?among.plots:[]].map(p=>({c:p,m:centroid(p),r:Math.max(...p.map(q=>dist(q,centroid(p))))})); if(road.wl&&among) wallAlong(road,look,at,L,hw,among); const mark=hashStr(road.id)%9973; // a church here, a gas station there
  let segs=[], SB=null, hx=0, hy=0, hr=-1; // the roads near by, looked up afresh every so often along the way
  for(const side of [1,-1]){ const held=among?among.held[side]:[];
    const rnd=rng(hashStr(road.id)+side); let t=1, miss=0;
    while(t<L-4){
      const m=at(Math.min(L,t+6)), m0=at(Math.max(0,t-2)), dl=dist(m,m0)||1, nx0=-(m[1]-m0[1])/dl*side, ny0=(m[0]-m0[0])/dl*side;
      const d=look.districtAt(m[0]+nx0*(hw+8),m[1]+ny0*(hw+8)), r=[rnd(),rnd(),rnd(),rnd(),rnd(),rnd()], lent=d&&d.ez&&!siteKind(d)?edgeFabric(look,d,m[0]+nx0*(hw+8),m[1]+ny0*(hw+8)):null, F=lent||fabricAt(d,m[0]+nx0*(hw+8),m[1]+ny0*(hw+8),(r[4]*7+r[5]*3)%1), own=lent?FABRICS[d.fab||'mixed']:F, room0=d&&d.mx?mixOf(d).room:own.none?0:own.d[1]+own.set;
      if(F.none||d&&siteKind(d)||(road.k==='alley'&&!(d&&['lanes','stalls'].includes(d.pat)))){ t+=12; continue; }
      const ht=lerp(F.h[0],F.h[1],F.h[1]>100?r[4]**2.2:r[4])*(d&&d.ht?d.ht:1), foot=q=>ht>TALL&&ht>SLIM*q?ht/SLIM:q; // a tall building needs a base to match
      const N_=PATTERNS[d&&d.pat], half=N_&&N_.front?N_.a*(d.sp||1)*.5-2.5:N_&&N_.twin?N_.a*(d.sp||1)*.37:1e9; // narrow blocks are shared between both sides
      const w0=lerp(F.w[0],F.w[1],r[0]); let w=foot(miss?lent?Math.max(9,w0*(.25+.3*r[3])):Math.max(F.w[0],w0*.6):w0), dep=Math.min(half-F.set,foot(lerp(F.d[0],F.d[1],r[1])),d&&d.mx&&DRESS[d.fab]&&!isHome(d.fab)?mixOf(d).room-F.set:1e9,lent?room0-F.set:1e9); const gap=lerp(F.gap[0],F.gap[1],r[2]);
      if(F.key==='redlight'||d&&d.fab==='chinatown'){ const q=held.find(q=>t<q[1]+.3&&t+w>q[0]-.3); if(q){ const left=q[0]-.35-t; if(left<5.5){ t=q[1]+.35; miss=0; continue; } w=left; } } // close up to the places that stand there already
      if(t+w>L){ break; }
      const A=at(t),B=at(t+w),l=dist(A,B); const t0=t; t+=w+gap; if(held.length&&held.some(q=>t0<q[1]+.3&&t0+w>q[0]-.3)){ miss=0; continue; }
      const old=d&&age[d.sc], lack=hash2(midX(A,B),midY(A,B),77); if(r[3]>(F.w[1]>30&&DRESS[F.key]&&!isHome(F.key)?1:F.fill)||l<w*.8||d&&d.sf!==undefined&&lack>d.sf/100||old&&hash2(midY(A,B),midX(A,B),78)<old[0]){ miss=0; continue; }
      const ux=(B[0]-A[0])/l,uy=(B[1]-A[1])/l,nx=-uy*side,ny=ux*side,off=hw+F.set, cx0=(A[0]+B[0])/2, cy0=(A[1]+B[1])/2, reserve=Math.min(room0,half), stall=F.key==='stalls', front=N_&&N_.front;
      let inner=0; const reach=w/2+off+dep*2+28+Math.max(reserve,F.set+dep*2+12); if(Math.abs(cx0-hx)+Math.abs(cy0-hy)+reach>hr){ hx=cx0; hy=cy0; hr=reach+45; segs=roomAround(look,hx,hy,hr); SB=segBoxes(segs); }
      for(const f of F.back?[1,.7,.45,'back']:[1,.7,.45]){
        const second=f==='back'; if(second&&(!inner||front&&!stall)) break; if(inner&&!second) continue;
        const D=dep*(second?.8:f); if(D<(stall?2:4)) break;
        const from=second?inner+(stall?1.9:3+r[5]*5):0, q=(a,b)=>[cx0+ux*a+nx*(off+from+b),cy0+uy*a+ny*(off+from+b)], h=w/2*(second?.9:1), c=[q(-h,0),q(h,0),q(h,D),q(-h,D)], tests=[c[0],c[1],c[2],c[3],q(0,D),q(0,D/2),q(0,0)];
        let ok=true, mine=null;
        const most=Math.max(reserve,F.set+from+D*2+1.5,8)+1.01, x0=Math.min(c[0][0],c[1][0],c[2][0],c[3][0])-most, x1=Math.max(c[0][0],c[1][0],c[2][0],c[3][0])+most, y0=Math.min(c[0][1],c[1][1],c[2][1],c[3][1])-most, y1=Math.max(c[0][1],c[1][1],c[2][1],c[3][1])+most, by=[]; for(let i=0,k=0;i<segs.length;i++,k+=4) if(SB[k]<=x1&&SB[k+2]>=x0&&SB[k+1]<=y1&&SB[k+3]>=y0) by.push(segs[i]); // only these can matter to this lot
        for(let i=0;i<7&&ok;i++){ const x=tests[i][0],y=tests[i][1], back=i===2||i===3||i===4, depth=F.set+from+(back?D:i===5?D/2:0), need=second?Math.max(reserve,depth+1.5):0, share=half<1e9&&back;
          const lim=Math.max(reserve,need,depth+D,8)+1; for(const g of by){ const o=g[4], z=lim+o.hw; if((g[0]<g[2]?g[0]:g[2])-x>z||x-(g[0]>g[2]?g[0]:g[2])>z||(g[1]<g[3]?g[1]:g[3])-y>z||y-(g[1]>g[3]?g[1]:g[3])>z) continue; const e=segDist(x,y,g[0],g[1],g[2],g[3])-o.hw;
            if(share&&o.id!==road.id&&isRoad(o.k)&&!o.rp&&(o.k!=='alley'||road.k==='alley')&&e<depth+.1&&Math.abs((g[2]-g[0])*ux+(g[3]-g[1])*uy)>.8*Math.hypot(g[2]-g[0],g[3]-g[1])){ ok=false; break; } if(o.id===road.id?e<(second?depth*.93:(back?D*.85:0)+F.set-1.2):o.k==='metro'?e<.5:o.k==='river'||o.k==='rail'||o.k==='highway'?e<6:o.rp?e<2:o.k==='alley'&&road.k!=='alley'?e<.8:e<(second&&!(stall&&front)?need:o.rank>rank?reserve:F.set*.8)){ ok=false; break; } }
          if(ok&&(look.wet(x,y)||look.inPark(x,y))) ok=false; }
        if(ok){ const m=q(0,D/2), z=Math.hypot(h,D/2); for(const o of kept) if(Math.abs(o.m[0]-m[0])+Math.abs(o.m[1]-m[1])<(z+o.r)*1.42&&clash(c,o.c)){ ok=false; break; } for(let i=out.length-1;i>=0&&ok;i--){ const o=out[i]; if(Math.abs(o.x-m[0])+Math.abs(o.y-m[1])<(z+o.r)*1.42&&clash(c,o.c)) ok=false; } } // on the inside of a bend a street would build over itself
        if(ok&&onLine(c,by,road.id)) ok=false; // a wide building can straddle a street that passes between two test points
        if(ok){ const m=q(0,D/2), a=look.lcell.get(Math.floor(m[0]/look.C)*100003+Math.floor(m[1]/look.C));
          if(a) for(const b of a){ if(b.rl&&onItsLot(b,c)){ mine=b; continue; } const e=snug(b); if(inPoly(m[0],m[1],e)||c.some(v=>inPoly(v[0],v[1],e))||e.some(v=>inPoly(v[0],v[1],c))){ ok=false; break; } } }
        if(ok){ inner=D; out.push({c, r:Math.hypot(h,D/2), x:q(0,D/2)[0], y:q(0,D/2)[1], h:Math.min(ht*(second?.7:1),SLIM*Math.max(TALL/SLIM,Math.min(h*2,D))), t:F.tint?F.tint[Math.floor(r[second?3:5]*F.tint.length)%F.tint.length]:Math.floor(r[second?3:5]*3.99), sd:Math.floor(r[5]*1e6)+(second?1:0)}); const b=out[out.length-1], key=d&&DRESS[d.fab]&&!isHome(d.fab)&&{factory:'loft',shed:'loft',slab:'flats',campus:'flats'}[F.key]||F.key, Q=DRESS[key]; if(key==='shack') b.f=key; if(Q){ b.f=key; b.m=[t0,t0+w,side,second]; const run=Q.run?hash2(Math.floor((t0+(mark%7)*5)/Q.run),side+mark,76):hash2(b.sd%9973,2,76); b.w=Math.floor(run*9973); if(Q.roofs) b.t=Q.roofs[Math.floor((Q.run?run*.8+r[3]/5:r[3])*31)%Q.roofs.length]; if(Q.run&&!second) b.h=Math.round((lerp(F.h[0],F.h[1],run)+(r[4]-.5)*.5)*(d&&d.ht?d.ht:1)*10)/10; }
          if(old&&hash2(out.length,road.p.length,79)<old[1]){ b.dk=1; b.t=8+(b.t%4); } if(mine) out[out.length-1].own=mine.id; }
      }
      if(inner) miss=0; else { miss=1; t=t0+Math.min(6,F.w[0]); }
      if(t<=t0) t=t0+5;
    }
  }
  if(look.reshaped.length) hideUnder(road,among?[...out,...among.parts]:out,look);
  return out;
}
