/* What makes a city block look lived in: the ground behind the buildings, the
   church or gas station among them, and what stands on the roofs. All of it is
   worked out from the buildings that city.js puts along a road. */
'use strict';

/* yard: what lies behind; walls: their colours; roofs: shades from INK.roof; run: metres of street built at one go; top: what may stand on the roof (see roofOf) */
const DRESS = {
  row:      {yard:'garden', walls:['#4a2f28','#54382c','#3f2c27','#4b4038','#573a31'], roofs:[12,13,15,16,12], run:42, stoop:1, top:'row'},
  twins:    {yard:'garden', home:'twins', walls:['#4a4038','#46352e','#4c4a42','#573a31'], roofs:[18,19,21,16], run:60, top:'row'},
  house:    {yard:'lawn', home:'house', walls:['#5a564a','#4a5255','#54483a','#4f3228','#48504a','#5f5a50'], roofs:[18,19,20,21,22], top:'row', pool:.13},
  ranch:    {yard:'lawn', home:'ranch', walls:['#5a564a','#54483a','#4f3a2e','#4a5255','#575043'], roofs:[18,20,21,22,23], top:'row', pool:.2},
  mansion:  {yard:'grounds', home:'mansion', walls:['#5b5342','#4f3a2e','#5f5a50','#4b4a44'], roofs:[19,22,20,21], top:'old'},
  estate:   {yard:'grounds', home:'estate', walls:['#5b5342','#5f5a50','#54483a','#4b4a44'], roofs:[19,22,21], top:'old'},
  tenement: {yard:'court', walls:['#4a2f28','#54392c','#4c3d31','#3d2a26','#5a4a38'], roofs:[15,13,14,12], top:'tenement', esc:.75, shop:.35},
  walkup:   {yard:'court', walls:['#4c3d31','#543a2e','#4a4338','#45302a'], roofs:[14,13,15,12], top:'tenement', esc:.5, shop:.2},
  flats:    {yard:'court', walls:['#54483a','#4b382e','#4c4a42','#5b4e3c'], roofs:[14,13,15], top:'flats', shop:.25},
  old:      {yard:'court', walls:['#4f453a','#4a372d','#45423c','#574a38'], roofs:[16,12,15,17], top:'old', pitch:.62, shop:.4},
  shops:    {yard:'yard', walls:['#4f3a2e','#54483a','#46322b','#444440'], roofs:[13,12,14,15], top:'tenement', shop:1},
  chinatown:{yard:'yard', walls:['#5a3028','#4f3a2e','#47443a','#3f4a42'], top:'tenement', shop:1, signs:.6, esc:.5},
  redlight: {yard:'yard', walls:['#4a2c2c','#46342e','#3a3438','#523a34'], roofs:[13,12,14,15], top:'tenement', shop:1, signs:.8, esc:.45, neon:1},
  stalls:   {yard:'square', walls:['#4a4236'], top:'stall'},
  loft:     {yard:'yard', walls:['#4f3228','#45352c','#4c4538','#563a2c'], roofs:[14,12,13,15], top:'loft', esc:.5, shop:.3},
  deco:     {yard:'plaza', walls:['#5b5342','#524c40','#5a4c3a','#4b4a44'], roofs:[14,13,15], top:'deco', shop:.8, tiers:1},
  towers:   {yard:'plaza', walls:['#3a4348','#4a473f','#333c42','#524c40'], roofs:[14,13,15], top:'towers', shop:.7, tiers:1},
  mixed:    {yard:'court', walls:['#4a372d','#4c463b','#454643','#52392f'], roofs:[13,14,12,15], top:'tenement', esc:.3, shop:.35},
};
const DRESSED=q=>DRESS[q.f];
/* A wall along the working side of a road (wl: 1 its left, -1 its right), open where roads and tracks pass, with a guard's hut by each gate. */
function wallAlong(road,look,at,L,hw,o){ const s=road.wl, off=hw+2.4, P=t=>{ const a=at(Math.max(0,t-1)), b=at(Math.min(L,t+1)), l=dist(a,b)||1, m=at(t); return [m[0]-(b[1]-a[1])/l*s*off,m[1]+(b[0]-a[0])/l*s*off,Math.atan2(b[1]-a[1],b[0]-a[0])]; };
  const shut=q=>!look.wet(q[0],q[1])&&!look.inPark(q[0],q[1])&&look.near(q[0],q[1],30,(g,e)=>g[4].id===road.id||g[4].st==='tunnel'||g[4].k==='metro'||e>(g[4].k==='rail'?2:3.5))&&!look.blds.some(b=>boxHit(box(b),[q[0],q[1],q[0],q[1]],3)&&(inItem(q[0],q[1],b)||nearest(q[0],q[1],path(b),true).d<2.5));
  const add=(bf,x,y,a,w,d,h,c,c2)=>{ const p=boxAt([x,y],w,d,a).map(q=>[r1(q[0]),r1(q[1])]); o.parts.push({c:p,x,y,h,t:13,sd:o.parts.length,it:{id:'~w'+road.id+o.parts.length,k:'building',p,bf,h,c,c2}}); };
  const step=4, n=Math.floor(L/step); let from=null, last=null, gap=false; const close=()=>{ if(from&&last){ const l=dist(from,last); if(l>3) add('wall',(from[0]+last[0])/2,(from[1]+last[1])/2,Math.atan2(last[1]-from[1],last[0]-from[0]),l+.6,1.3,4.6,'#5e4a3e','#6a6355'); } from=last=null; };
  for(let i=0;i<=n;i++){ const q=P(i*step), ok=shut(q); if(!ok){ if(from&&!gap&&i>3&&look.near(q[0],q[1],20,(g,e)=>g[4].id===road.id||!isRoad(g[4].k)||e>3.5)===false){ const g=P((i-2)*step), a=g[2]; add('hall',g[0]-Math.sin(a)*s*5.5,g[1]+Math.cos(a)*s*5.5,a+(s>0?0:Math.PI),6,5,3.6,'#7a4a3a','#4d5355'); } close(); gap=true; continue; } gap=false;
    if(from&&(Math.abs(Math.sin(q[2]-from[2]))>.05||dist(from,q)>=24)){ last=q; close(); from=q; continue; } if(!from) from=q; else last=q; } close(); }

/* The other things found among such buildings, and how likely one is every couple of blocks. */
const AMONG = {
  row:{church:.2,school:.11,green:.13,play:.09,parked:.12,pump:.07,market:.08,fire:.03,cafe:.03,garageman:.03,bankhall:.02}, twins:{church:.18,school:.12,green:.12,play:.08,pump:.08,market:.08,fire:.03,cafe:.03},
  house:{church:.07,school:.03,green:.08,market:.04,pump:.02,swim:.025,church2:.06}, ranch:{church:.06,school:.03,green:.08,market:.04,pump:.025,swim:.03,church2:.06}, mansion:{church:.03,green:.05,school:.01,church2:.03},
  tenement:{church:.2,school:.13,green:.08,play:.13,parked:.14,pump:.04,market:.07,fire:.04,cafe:.04,garageman:.03}, walkup:{church:.18,school:.13,green:.12,play:.1,parked:.12,pump:.06,market:.08,fire:.04,cafe:.03,garageman:.03,bankhall:.02},
  flats:{church:.13,school:.13,green:.18,play:.1,parked:.1,garage:.1,market:.1,fire:.04,cafe:.02,bankhall:.03}, old:{church:.25,school:.07,green:.22,parked:.08,fire:.03,bankhall:.04},
  shops:{church:.1,theater:.12,green:.1,parked:.25,pump:.08,market:.12,picture:.06,cafe:.06,bankhall:.05,fire:.02}, chinatown:{temple:.12,green:.12,parked:.1,school:.06,cafe:.05,picture:.03,fire:.03},
  redlight:{parked:.2,cafe:.05,church:.03,fire:.02},
  loft:{church:.05,parked:.3,garage:.1,pump:.08,green:.07,garageman:.08,cafe:.05,fire:.03}, deco:{theater:.14,plaza:.2,garage:.13,church:.07,bankhall:.05,picture:.04,fire:.02}, towers:{plaza:.3,garage:.18,church:.05,theater:.05},
  mixed:{church:.15,school:.1,green:.12,parked:.16,pump:.09,market:.1,fire:.04,cafe:.05,garageman:.04,picture:.03,bankhall:.03},
};
/* where working ground meets homes */
const AMONG_EDGE={haul:.2,parked:.16,garageman:.14,cafe:.08,pump:.07,church:.04};
const AMONG_SIZE = {haul:[46,28],church:[24,28],temple:[18,16],school:[66,28],green:[30,27],play:[36,28],parked:[34,27],pump:[30,23],market:[40,27],garage:[38,28],theater:[28,30],plaza:[40,30],fire:[30,30],cafe:[32,24],garageman:[32,28],bankhall:[24,26],picture:[30,40]};

/* The small trade on the corners, laid down after the others: how likely one is in every square of 150 m. */
const CORNERS = {
  row:{pub:.15,coffee:.07,laundry:.08,trattoria:.05,funeral:.03,library:.02,post:.02,chapel:.05,eatery:.08}, twins:{pub:.09,coffee:.05,laundry:.06,trattoria:.04,funeral:.025,library:.02,post:.02,chapel:.02,eatery:.06},
  house:{library:.012,post:.012}, ranch:{library:.012,post:.012},
  tenement:{pub:.14,laundry:.11,pawn:.08,coffee:.06,trattoria:.06,funeral:.03,library:.015,post:.015,chapel:.08,eatery:.09}, walkup:{pub:.12,laundry:.1,coffee:.08,trattoria:.06,pawn:.04,funeral:.03,library:.02,post:.02,chapel:.05,eatery:.09},
  flats:{coffee:.1,laundry:.09,pub:.06,trattoria:.05,library:.02,post:.02,eatery:.09}, old:{pub:.15,trattoria:.07,coffee:.06,pawn:.06,funeral:.03,library:.015,chapel:.03,eatery:.1},
  shops:{coffee:.11,pub:.1,trattoria:.08,pawn:.06,club:.05,laundry:.05,post:.03,library:.02,chapel:.04,eatery:.14}, chinatown:{laundry:.1,coffee:.08,pawn:.06,club:.03,eatery:.26},
  redlight:{pawn:.12,pub:.1,club:.06,laundry:.05,chapel:.08},
  loft:{coffee:.09,pub:.08,club:.07,pawn:.03,chapel:.03,eatery:.1}, deco:{coffee:.07,club:.06,trattoria:.05,post:.03,library:.03,eatery:.22}, towers:{coffee:.08,club:.04,post:.03,eatery:.16},
  mixed:{pub:.11,coffee:.08,laundry:.08,trattoria:.05,pawn:.05,funeral:.03,club:.02,library:.02,post:.02,chapel:.05,eatery:.1},
};
/* kind: [shape, street front, depth, least depth it still looks right at] */
const CORNER_SHAPES={pub:['pub',18,18,14],coffee:['cafe',16,16,13],laundry:['laundry',16,18,13],trattoria:['trattoria',26,23,18],pawn:['pawn',14,20,14],club:['club',22,28,19],funeral:['funeral',28,24,18],library:['library',46,40,33],post:['postoffice',40,38,31],chapel:['storechapel',12,20,14]};
/* which part of its lot such a place covers when it is only a patch of color from far off: front left corner, back right corner */
const PATCH={elemsub:[.09,.43,.91,.82],midsub:[.06,.28,.95,.82],highsub:[.02,.25,.92,.5],elemcity:[0,.5,1,1],library:[0,.26,1,1],postoffice:[0,.12,1,.64],pub:[0,0,1,.68],trattoria:[0,.1,.6,1],taqueria:[.05,.45,.95,1],taverna:[0,.3,1,1],sushi:[0,.4,1,1],ethiopian:[.15,.3,.85,1],greenhouse:[0,.38,1,1],whitechurch:[.1,.1,.9,.96],brickchurch:[.1,.06,.9,.99],fieldchurch:[.02,.06,.92,.99],modchurch:[.04,.08,.98,.95],onionchurch:[.1,.15,.9,.98],synagogue:[.05,.1,.95,.96]};
/* Schools, by the room there is: the biggest that fits, starting from the one drawn. [shape, front, depth, how often the draw starts here] */
const CITY_SCHOOLS=[['highcity',84,60,.14],['midcity',62,50,.3],['elemcity',54,44,1],['elemcity',48,37,0],['elemcity',58,30,0],['elemcity',60,25,0]], SUBURB_SCHOOLS=[['highsub',178,144,.14],['midsub',118,82,.32],['midsub',104,72,0],['elemsub',100,76,1],['elemsub',88,60,0],['elemsub',86,46,0]];

/* Blocks here: squares of 70 m with uneven sides. Returns null, or {o: the area across the border, e: metres to it, q: 0 to 1, by chance}. */
Lookup.prototype.edgeAt=function(d,x,y){ if(!d||!d.ez) return null; const far=190*d.ez/100, n=70, sd=hashStr(d.id)+5, i=Math.floor((x+noise(x/60,y/60,sd)*34)/n), j=Math.floor((y+noise(x/60+9,y/60,sd)*34)/n), k=d.id+'|'+i+'|'+j; this.rims=this.rims||new Map(); let r=this.rims.get(k); if(r!==undefined) return r; r=null;
  const cx=(i+.5)*n, cy=(j+.5)*n; for(let e=20;e<=far&&!r;e+=25) for(let a=0;a<16;a++){ const u=cx+Math.cos(a*Math.PI/8)*e, v=cy+Math.sin(a*Math.PI/8)*e; if(this.wet(u,v)) continue; const o=this.districtAt(u,v); if(o&&o!==d&&o.fab!==d.fab&&EDGE_SORT[o.fab]){ r={o,e,far,q:hash2(i,j,sd),p:hash2(j,i,sd+3)}; break; } }
  this.rims.set(k,r); return r; };
/* the place picked out in one square of the city: {x,y,kind,road,u}, on the street nearest to it */
Lookup.prototype.spotIn=function(i,j){ const S=185, k=i*100003+j; this.among=this.among||new Map(); if(this.among.has(k)) return this.among.get(k); let r=null;
  const x=(i+.5+(hash2(i,j,51)-.5)*.75)*S, y=(j+.5+(hash2(i,j,52)-.5)*.75)*S, d=this.districtAt(x,y), rim=d&&d.ez&&!siteKind(d)&&this.edgeAt(d,x,y), L=d&&!siteKind(d)&&(d.cv??100)>0&&(rim&&rim.e<rim.far*.7&&(EDGE_SORT[rim.o.fab]==='work')&&!isHome(d.fab)?AMONG_EDGE:AMONG[d.fab||'mixed']);
  if(L){ let t=hash2(i,j,53)*100/(d.cv??100), kind; for(const q in L){ t-=L[q]; if(t<0){ kind=q==='church2'?'church':q; break; } } // more churches, listed last so that nothing else moves
    if(kind){ let best=70, id; for(const g of this.around(x,y,70)){ const o=g[4]; if(!isRoad(o.k)||o.k==='highway'||o.k==='alley'||o.st||o.rp) continue; const e=segDist(x,y,g[0],g[1],g[2],g[3])-o.hw; if(e<best){ best=e; id=o.id; } } if(id) r={x,y,kind,road:id,u:hash2(i,j,54),d}; } }
  this.among.set(k,r); return r; };

Lookup.prototype.cornerIn=function(i,j){ const S=150, k=i*100003+j; this.corners=this.corners||new Map(); if(this.corners.has(k)) return this.corners.get(k); let r=null;
  const draw=(i,j)=>{ const x=(i+.5+(hash2(i,j,71)-.5)*.8)*S, y=(j+.5+(hash2(i,j,72)-.5)*.8)*S, d=this.districtAt(x,y), L=d&&!siteKind(d)&&(d.cv??100)>0&&CORNERS[d.fab||'mixed']; if(L){ let t=hash2(i,j,73)*100/(d.cv??100); for(const q in L){ t-=L[q]; if(t<0) return {x,y,d,kind:q}; } } return null; }, one=draw(i,j);
  if(one){ const {x,y,d}=one; let {kind}=one; if(['funeral','library','post','club','chapel'].includes(kind)) for(let v=-2;v<=0&&kind;v++) for(let u=-2;u<=2;u++) if((v<0||u<0)&&(draw(i+u,j+v)||{}).kind===kind){ kind=null; break; } // two of these never stand close together
    // the widest street close by gets it, and the nearest among those
    if(kind){ let best=1e9, id; for(const g of this.around(x,y,75)){ const o=g[4]; if(!isRoad(o.k)||o.k==='highway'||o.k==='alley'||o.st||o.rp) continue; const e=segDist(x,y,g[0],g[1],g[2],g[3])-o.hw-KINDS[o.k].rank*18; if(e<best){ best=e; id=o.id; } } if(id) r={x,y,kind,road:id,u:hash2(i,j,74),d}; } }
  this.corners.set(k,r); return r; };

/* Sets those places down along one road. Returns {parts, lots, trees, cars, held:{side:[[from,to]]}}; held stretches get no other buildings. */
function amongAlong(road,look,at,L,hw,rank){ const S=185, o={parts:[],lots:[],trees:[],cars:[],marks:[],lamps:[],lines:[],plots:[],held:{1:[],'-1':[]}}, tips=look.tipsOn(road), p=path(road), seen=new Set(); let run=0;
  const spots=[], small=[], found=(S,seen,x,y,look1,to)=>{ const i0=Math.floor((x-75)/S), i1=Math.floor((x+75)/S), j0=Math.floor((y-75)/S), j1=Math.floor((y+75)/S); for(let u=i0;u<=i1;u++) for(let v=j0;v<=j1;v++){ const k=u*100003+v; if(seen.has(k)) continue; seen.add(k); const z=look[look1](u,v); if(z&&z.road===road.id) to.push(z); } }, seen2=new Set(); for(let i=1;i<p.length;i++){ const a=p[i-1], b=p[i], l=dist(a,b), n=Math.max(1,Math.ceil(l/60)); for(let q=0;q<=n;q++){ const x=lerp(a[0],b[0],q/n), y=lerp(a[1],b[1],q/n); found(S,seen,x,y,'spotIn',spots); found(150,seen2,x,y,'cornerIn',small); } }
  for(const z of spots){ if(yours(z,75)) continue; // a landmark of yours stands there already
    const [t,side]=along(z); const sub=isHome(z.d.fab)&&SUBURB_LOTS[z.kind], [w,full]=sub||AMONG_SIZE[z.kind], room=roomOf(z.d), near=Math.min(full,Math.max(room,20));
    if(z.kind==='school'&&school(z,side,t,!!sub,room)) continue; settle(z,side,t,w,sub&&full>near+4?[full,(full+near)/2,near]:[near],near,room,sub,[0,14,-14,28,-28,42,-42,60,-60]); }
  if(road.k==='avenue') shopsAlong(road,look,at,L,o.held,settle,spots);
  const ate=[], corner=z=>{ if(yours(z,45)) return; const [t,side]=along(z), [bf,w,full,least]=z.kind==='eatery'?eateryFor(z,ate):CORNER_SHAPES[z.kind], home=isHome(z.d.fab)&&DRESS[z.d.fab].yard!=='garden', room=roomOf(z.d), near=Math.min(full,Math.max(room,18)), deep=[full,...full>near?[near]:[]].filter(D=>D>=least); z.bf=bf; if(deep.length) settle(z,side,t,home?w+6:w,home?[full+6]:deep,near,room,home,[...cornersNear(z,t,w),0,12,-12,26,-26,42,-42]); }; for(const z of small) if(z.kind!=='eatery') corner(z);
  placesAlong(RED_SET,road,look,at,L,hw,settle,roomOf);
  function roomOf(d){ const F=FABRICS[d.fab||'mixed']; return d.mx?mixOf(d).room:F.d[1]+F.set; }
  function yours(z,r){ return look.lots.some(b=>b.bf&&Math.abs(box(b)[0]-z.x)<150&&Math.abs(box(b)[1]-z.y)<150&&!(b.rl&&b.rl.as)&&!(FORMS[b.bf]||{}).boat&&dist(centroid(path(b)),[z.x,z.y])<r); }
  /* where along the road a place is, and on which side */
  function along(z){ let best=1e9, t=0, side=1, run=0; for(let i=1;i<p.length;i++){ const a=p[i-1], b=p[i], l=dist(a,b); if(l<.01) continue; const f=clamp(((z.x-a[0])*(b[0]-a[0])+(z.y-a[1])*(b[1]-a[1]))/l/l,0,1), e=Math.hypot(z.x-lerp(a[0],b[0],f),z.y-lerp(a[1],b[1],f)); if(e<best){ best=e; t=run+f*l; side=(b[0]-a[0])*(z.y-a[1])-(b[1]-a[1])*(z.x-a[0])>0?1:-1; } run+=l; } return [t,side]; }
  /* how far to slide a lot w metres wide so that it stands on a street corner, nearest corner first */
  function cornersNear(z,t,w){ const c=at(clamp(t,0,L)), out=[]; let run=0; const near=look.around(c[0],c[1],70).filter(g=>g[4].id!==road.id&&isRoad(g[4].k)&&g[4].k!=='highway'&&g[4].k!=='alley'&&!g[4].st);
    for(let i=1;i<p.length;i++){ const a=p[i-1], b=p[i], l=dist(a,b); if(l<.01) continue; if(run<t+80&&run+l>t-80) for(const g of near){ const vx=g[2]-g[0], vy=g[3]-g[1], n=Math.hypot(vx,vy), X=((b[0]-a[0])*vy-(b[1]-a[1])*vx); if(n<.1||Math.abs(X)/l/n<.7) continue; const f=((g[0]-a[0])*vy-(g[1]-a[1])*vx)/X, h=((g[0]-a[0])*(b[1]-a[1])-(g[1]-a[1])*(b[0]-a[0]))/X; if(f<-.01||f>1.01||h*n<-hw-2||h*n>n+hw+2) continue; for(const s of [1,-1]) out.push(run+f*l+s*(g[4].hw+w/2+1.3)-t); } run+=l; }
    return out.filter(s=>Math.abs(s)<72).sort((a,b)=>Math.abs(a)-Math.abs(b)).slice(0,4); }
  function school(z,side,t,sub,room){ const L=sub?SUBURB_SCHOOLS:CITY_SCHOOLS; let i=0; while(z.u*7%1>=L[i][3]) i++; for(;i<L.length;i++){ z.bf=L[i][0]; if(settle(z,side,t,L[i][1],[L[i][2]],Math.min(L[i][2],Math.max(room,20)),room,true,[0,20,-20,45,-45,70,-70])) return true; } z.bf=null; return false; }
  /* finds room for a lot w metres wide near t along the road, the deepest that fits, and fills it */
  function settle(z,side,t,w,deep,near,room,sub,slips){ for(const D of deep) for(const s of slips){ const t0=t+s-w/2; if(t0<1||t0+w>L-1||o.held[side].some(h=>t0<h[1]+1&&t0+w>h[0]-1)) continue; const A=at(t0), B=at(t0+w), l=dist(A,B); if(l<w*.985) continue;
      const ux=(B[0]-A[0])/l, uy=(B[1]-A[1])/l, nx=-uy*side, ny=ux*side, to=(x,y)=>[A[0]+ux*x+nx*(hw+y),A[1]+uy*x+ny*(hw+y)], lot=[to(0,.6),to(w,.6),to(w,D),to(0,D)], M=to(w/2,D/2); if(look.districtAt(M[0],M[1])!==z.d) continue;
      const segs=look.around(M[0],M[1],w/2+D+room); let ok=true; const ni=sub?Math.ceil(w/13):4, Ys=D>near?[1,D*.25,D*.5,near+.5,(near+D)/2,D]:[1,D/2,D];
      for(let i=0;i<=ni&&ok;i++) for(let j=0;j<Ys.length&&ok;j++){ const y=Ys[j], c=to(w*i/ni,y); if(look.wet(c[0],c[1])||look.inPark(c[0],c[1])) ok=false; for(const g of segs){ const q=g[4], e=segDist(c[0],c[1],g[0],g[1],g[2],g[3])-q.hw; if(q.id===road.id?e<y*.88-.8:q.k==='metro'?e<.5:q.k==='river'||q.k==='rail'||q.k==='highway'?e<6:q.rp||q.k==='alley'?e<1.5:e<(q.rank>rank?room:1)||y>near&&(e<room+1||e<y-1&&Math.abs((g[2]-g[0])*ux+(g[3]-g[1])*uy)>.75*Math.hypot(g[2]-g[0],g[3]-g[1]))){ ok=false; break; } } }
      if(ok&&(tips.some(t=>clash(t.lot,lot))||o.plots.some(q=>clash(q,lot)))) ok=false; if(ok&&onLine(lot,segs,road.id)) ok=false;
      if(ok){ const b=boxOf(lot); if(look.lots.some(q=>boxHit(box(q),b,1)&&polysMeet(path(q),lot)&&!keptPiece(q,lotTag(z)))) ok=false; } if(!ok) continue;
      o.held[side].push([t0,t0+w]); o.plots.push(lot); if(z.kind==='market') z.wet=Array.from({length:12},(_,i)=>i*Math.PI/6).some(a=>look.wet(M[0]+Math.cos(a)*170,M[1]+Math.sin(a)*170)); furnish(o,z,w,D,to,lot,Math.atan2(uy,ux)); return [t0,t0+w]; }
    return null; }
  for(const t of tips) if(t.own===road.id) fillTip(o,t);
  if(!road.wl) for(const z of small) if(z.kind==='eatery') corner(z); // after all the rest, whose numbers must stay as they were: places made from them are known by those
  placesAlong(CHINA_SET,road,look,at,L,hw,settle,roomOf); // and these after the restaurants, for the same reason
  const kept=look.lots.filter(b=>b.rl&&b.rl.as); if(kept.length) for(const q of o.parts){ const b=kept.find(b=>keptPiece(b,q.it.id,1)); if(b) q.own=b.id; }
  return o; }
/* ---- the sharp end of a block ----
   Where two streets part at a narrow angle no ordinary lot fits between them. The tip belongs to one of the two:
   among taller buildings it carries a flatiron, among houses a small green. Both streets keep their own lots off it. */
const TIP_MIN=.2, TIP_MAX=1.02;
/* the two ways out of a point along a path, each [far point, how long it runs] */
function armsAt(it,x,y){ const p=path(it), r=[]; let run=0, best=null; for(let i=1;i<p.length;i++){ const a=p[i-1], b=p[i], l=dist(a,b); if(l<.01) continue; const f=clamp(((x-a[0])*(b[0]-a[0])+(y-a[1])*(b[1]-a[1]))/l/l,0,1), e=Math.hypot(x-lerp(a[0],b[0],f),y-lerp(a[1],b[1],f)); if(!best||e<best.e) best={e,t:run+f*l}; run+=l; }
  if(!best||best.e>2.5) return r; for(const s of [-1,1]){ const len=s<0?best.t:run-best.t; if(len<24) continue; const A=pointAt(p,best.t+s*Math.min(len,18)), B=pointAt(p,best.t+s*Math.min(len,48)), u=[A.x-x,A.y-y], v=[B.x-x,B.y-y], a=Math.hypot(...u), b=Math.hypot(...v); if((u[0]*v[0]+u[1]*v[1])/a/b<.996) continue; r.push({it,d:[v[0]/b,v[1]/b],len,hw:(it.w||KINDS[it.k].w)/2,end:best.t<2.5||run-best.t<2.5}); } return r; }
Lookup.prototype.tipsOn=function(road){ if(!this.ends_){ this.ends_=new Map(); this.wedges=new Map(); this.roadOf=new Map(); for(const it of this.lines) if(isRoad(it.k)&&!it.un){ this.roadOf.set(it.id,it); const p=path(it); for(const q of [p[0],p[p.length-1]]) this.put(this.ends_,Math.floor(q[0]/this.C)*100003+Math.floor(q[1]/this.C),[q,it.id]); } }
  if(road.k==='alley'||road.st||road.rp) return []; const p=path(road), out=new Set(), at=new Set(); for(let i=1;i<p.length;i++) this.each(boxOf([p[i-1],p[i]]),3,k=>{ for(const e of this.ends_.get(k)||[]) if(segDist(e[0][0],e[0][1],p[i-1][0],p[i-1][1],p[i][0],p[i][1])<2.5) at.add(Math.round(e[0][0]/4)+','+Math.round(e[0][1]/4)); });
  for(const k of at) for(const t of this.tipsAt(k)) if(t.of.includes(road.id)) out.add(t);
  // Ends a hair apart can file one corner under two keys: keep one piece, the same one whichever street asks.
  const all=[...out].sort((a,b)=>a.lot[0][0]-b.lot[0][0]||a.lot[0][1]-b.lot[0][1]), kept=[]; for(const t of all) if(!kept.some(q=>q.of.join()===t.of.join()&&clash(q.lot,t.lot))) kept.push(t); return kept; };
Lookup.prototype.tipsAt=function(key){ let r=this.wedges.get(key); if(r) return r; this.wedges.set(key,r=[]); const [X,Y]=key.split(',').map(v=>v*4), ids=new Set(), at=[]; this.each([X,Y,X,Y],4,k=>{ for(const e of this.ends_.get(k)||[]) if(Math.abs(e[0][0]-X)<=2.01&&Math.abs(e[0][1]-Y)<=2.01) at.push(e); }); if(!at.length) return r; at.sort((a,b)=>a[1]<b[1]?-1:1); const [x,y]=at[0][0];
  for(const s of this.around(x,y,3)) if(isRoad(s[4].k)) ids.add(s[4].id); const arms=[...ids].flatMap(id=>this.roadOf.has(id)?armsAt(this.roadOf.get(id),x,y):[]); if(arms.length<2) return r; for(const a of arms) a.t=Math.atan2(a.d[1],a.d[0]); arms.sort((a,b)=>a.t-b.t);
  for(let i=0;i<arms.length;i++){ const a=arms[i], b=arms[(i+1)%arms.length]; if(a===b||a.it===b.it) continue; const g=((b.t-a.t)%(2*Math.PI)+2*Math.PI)%(2*Math.PI); if(g<TIP_MIN||g>TIP_MAX||[a,b].some(q=>q.it.nb||q.it.st||q.it.rp||q.it.k==='highway'||q.it.k==='alley')) continue; const t=tipOf(this,x,y,a,b,g); if(t) r.push(t); }
  return r; };
function tipOf(look,x,y,a,b,g){ const m=[a.d[0]+b.d[0],a.d[1]+b.d[1]], l=Math.hypot(...m), u=[m[0]/l,m[1]/l], n=[-u[1],u[0]], k=Math.tan(g/2), sin=Math.sin(g/2); /* n points from a towards b */
  const F0=look.districtAt(x+u[0]*(a.hw+b.hw+8)/k*.5,y+u[1]*(a.hw+b.hw+8)/k*.5); if(!F0||siteKind(F0)) return null; const F=fabricAt(F0,x+u[0]*30,y+u[1]*30,.5); if(F.none||F.key==='stalls'||F.key==='campus') return null;
  const home=isHome(F0.fab)&&DRESS[F0.fab].yard!=='garden', rank=q=>KINDS[q.it.k].rank+hashStr(q.it.id)/4294967296, own=(rank(a)>rank(b)?a:b).it.id, sd=hashStr(own+Math.round(x)+','+Math.round(y))%99991, green=home||F.h[1]<9||hash2(sd,1,3)<.16, set=green?.9:Math.min(F.set,2.4)+.2;
  // the kerb lines pushed in by the setback: they cross at tip o, turned a little when one street is wider
  const ha=a.hw+set, hb=b.hw+set, s0=(ha+hb)/2/sin, off=(ha-hb)/2/Math.cos(g/2), o=[x+u[0]*s0+n[0]*off,y+u[1]*s0+n[1]*off], P=(t,v)=>[o[0]+u[0]*t+n[0]*v,o[1]+u[1]*t+n[1]*v], most=Math.min(a.len,b.len)-s0*Math.cos(g/2)-8;
  const wide=green?home?17:14:clamp(F.w[1]*1.3,13,21), near=green?2.4:wide*.14; for(const f of green?[1,.75,.55]:[1,.82,.68]){ const w=wide*f, t0=(green?near:w*.14)/2/k, t1=Math.min(w/2/k,green?52:46); if(t1>most||t1-t0<(green?7:9)||!green&&2*t1*k<9) continue; const w1=t1*k, w0=t0*k, lot=[P(t0,-w0),P(t0,w0),P(t1,w1),P(t1,-w1)]; let ok=true; const c=P((t0+t1)/2,0), segs=look.around(c[0],c[1],t1), B=boxOf(lot);
    for(let i=0;i<=4&&ok;i++) for(const v of [-.92,0,.92]){ const q=P(lerp(t0,t1,i/4),v*lerp(w0,w1,i/4)); if(look.wet(q[0],q[1])||look.inPark(q[0],q[1])||look.districtAt(q[0],q[1])!==F0){ ok=false; break; } for(const z of segs){ const r=z[4]; if(r.k==='metro') continue; if(segDist(q[0],q[1],z[0],z[1],z[2],z[3])-r.hw<(r.k==='rail'||r.k==='river'||r.k==='highway'?6:.4)){ ok=false; break; } } if(!ok) break; }
    if(!ok||onLine(lot,segs.filter(z=>z[4].id!==a.it.id&&z[4].id!==b.it.id&&z[4].k!=='metro'),'')||look.lots.some(q=>boxHit(box(q),B,1)&&polysMeet(path(q),lot)&&!keptPiece(q,'~tip'+sd.toString(36),1))) continue;
    return {lot,own,of:[a.it.id,b.it.id],green,home,d:F0,F,sd,P,t0,t1,w0,w1,ang:Math.atan2(u[1],u[0])}; }
  return null; }
function fillTip(o,t){ const {P,t0,t1,w0,w1,sd,d,F}=t, h=k=>hash2(sd,k,19), dead=d.sc==='dead', L=t1-t0; o.plots.push(t.lot);
  if(t.green){ o.lots.push([t.home?'#28372c':'#263329',t.lot]); const at=(f,v)=>P(lerp(t0,t1,f),v*lerp(w0,w1,f)); if(!t.home&&w1>4){ const c=at(.72,0), r=Math.min(3.4,w1*.4); o.lots.push(['#4a4b43',Array.from({length:12},(_,i)=>[c[0]+r*Math.cos(i*Math.PI/6),c[1]+r*Math.sin(i*Math.PI/6)])]); o.lines.push([at(.98,-.9),c],[at(.98,.9),c],[at(.3,0),c]); }
    const n=clamp(Math.round(L*w1/34*trees(d)/.7),2,9); for(let i=0;i<n;i++){ const f=.16+.76*(i+h(i+2)*.6)/n, v=((i&1?1:-1)*(.3+h(i+20)*.34)), q=at(f,t.home?v:v>0?.62:-.62), r=Math.min(1.5+h(i+40)*1.6,.7+f*w1*.7); o.trees.push([q[0],q[1],r,h(i+60)<.5?0:1]); } return; }
  // a flatiron: its narrow end looks out over the junction
  o.lots.push(['#303332',t.lot]); const p=[P(t0,-w1),P(t0,w1),P(t1,w1),P(t1,-w1)].map(q=>[r1(q[0]),r1(q[1])]), c=centroid(p), H=clamp(lerp(F.h[0],F.h[1],F.h[1]>100?h(5)**2.2:.45+h(5)*.55)*(d.ht||1)*1.12,9,Math.min(120,w1*2*SLIM)), wall=['#6e5f50','#6b4a3e','#6a5644','#74675a','#6a4a3e','#5f4a40'][Math.floor(h(6)*6)];
  o.parts.push({c:t.lot,x:c[0],y:c[1],h:H,t:13,sd,it:{id:'~tip'+sd.toString(36),k:'building',p,bf:'wedge',tar:1,h:Math.round(H*10)/10,c:wall,c2:['#8f866f','#7f7a69','#567067'][Math.floor(h(7)*3)],...(dead?{dk:1}:{})}}); }
/* a neighborhood's coffee shops are one chain, in one color */
const cupOf=d=>['#a0483a','#3f6a7a','#4b7a5f','#a08a45'][hashStr(d.id)%4];
/* what its pieces' ids begin with */
const lotTag=z=>'~'+Math.floor(z.u*1e9).toString(36);
/* what each of them is made of; to(x along the street, y back from it) */
function furnish(o,z,w,D,to,lot,ang){ const R=rng(Math.floor(z.u*1e9)), n=o.parts.length, ward=z.d, dead=ward.sc==='dead', ground=(c,q=lot)=>o.lots.push([c,q]), box4=(x,y,a,b)=>[to(x,y),to(x+a,y),to(x+a,y+b),to(x,y+b)];
  const put=(bf,x,y,a,b,h,c,c2)=>{ const p=box4(x,y,a,b).map(q=>[r1(q[0]),r1(q[1])]), m=centroid(p); o.parts.push({c:p,x:m[0],y:m[1],h,t:13,sd:n*7+o.parts.length,it:{id:lotTag(z)+o.parts.length,k:'building',p,bf,h,c,...(PLAINLY[bf]?{us:lotUse(z.kind,ward)}:c2?{c2}:{}),...(dead?{dk:1}:{})}}); const q=PATCH[bf]; if(q) o.parts[o.parts.length-1].far=box4(x+a*q[0],y+b*q[1],a*(q[2]-q[0]),b*(q[3]-q[1])); };
  const tree=(x,y,r=2+R()*1.6)=>o.trees.push([...to(x,y),r,R()<.5?0:1]), row=(x0,y,x1,gap=6)=>{ for(let x=x0;x<=x1;x+=gap) tree(x,y); }, pick=l=>l[Math.floor(R()*l.length)];
  const cars=(x,y,a,b)=>{ for(let v=y;v+4.6<=y+b+.1;v+=v===y?10.6:5.2+6) for(let u=x;u+2.2<=x+a;u+=2.7) { o.marks.push([to(u,v),to(u,v+4.6)],[to(u+2.7,v),to(u+2.7,v+4.6)]); if(R()<(dead?.06:.68)) o.cars.push([box4(u+.35,v+.2,1.9,4.2),Math.floor(R()*7),z.kind==='drivein']); } if(!dead&&a*b>150) for(let v=y-.4,i=0;v+4.6<=y+b+.1;v+=i++?11.2:10.6) if(i%2===0) for(let u=x+Math.min(a/2,13);u<x+a-4;u+=29) o.lamps.push(to(u,v)); };
  if(z.bf){ const f=FORMS[z.bf], set=isHome(ward.fab)&&DRESS[ward.fab].yard!=='garden'&&z.kind!=='school'?3:.4, k=Math.sqrt((w-set*2)/f.size[0]); ground(z.kind==='school'||set>1?'#28362b':'#30322f'); put(z.bf,set,set,w-set*2,D-set*2,f.size[2]*clamp(k,.8,1)*(.94+R()*.12),z.red||z.kind==='eatery'?mixed(f.c,pick(['#6b4a3e','#4a5058','#7a6a58']),R()*.3):z.kind==='coffee'||R()<.45?f.c:pick(['#6b4a3e','#75604a','#7a6a58','#5e4438','#8b7f6a']),z.kind==='coffee'?cupOf(ward):f.c2); return; }
  if(z.shop){ furnishShop(z.kind,{cup:z.u*11%1<.35&&cupOf(ward),roadside:z.u*17%1<.65&&ROADSIDE[Math.floor(z.u*173%1*ROADSIDE.length)],w,D,ground,put,box4,tree,row,cars,pick,R,line:(a,b)=>o.lines.push([to(...a),to(...b)])}); return; }
  if(isHome(ward.fab)&&SUBURB_LOTS[z.kind]&&furnishHome(z.kind,{w,D,ground,put,box4,tree,row,cars,pick,R,line:(a,b)=>o.lines.push([to(...a),to(...b)])})) return;
  switch(z.kind){
    case 'haul': ground('#2b2e2f'); put('depot',3,D-15,w-20,13,7,pick(['#6a6458','#5e4438','#5c5a52']),'#434a4c'); put('trucks',4,3,w-22,8,4,'#77756a','#5c4030'); cars(w-14,3,12,D-8); break;
    case 'fire': ground('#33373a'); put('firehouse',2,6,w-4,D-8,15+R()*3,'#7a4236','#a39a80'); break;
    case 'cafe': ground('#292d2e'); put('diner',3,5,20,8,5,'#9aa0a0',pick(['#a0483a','#3f6a7a','#4b7a5f'])); cars(3,D-7,w-6,5); cars(w-7,5,6,5); put('totem',w-6,1.8,4.4,1.6,10,'#6d6f6b','#a0483a'); break;
    case 'garageman': ground('#292d2e'); put('autoshop',3,D-15,24,13,7,pick(['#6a6458','#7a5a4a','#6f6a62']),'#4d5355'); cars(3,3,w-8,D-20); put('heap',w-5,D-8,4,4,1.5,'#1d1e1f','#26282a'); break;
    case 'bankhall': ground('#3a3b38'); put('bank',1.5,1,w-3,D-2,17+R()*3,pick(['#a39a80','#8f8772','#9a8a70']),FORMS.bank.c2); break;
    case 'picture': ground('#33332f'); put('cinema',2,3,w-4,D-5,18,pick(['#7a5a4a','#8d7d64','#5f5a60']),pick(['#a0483a','#3f6a7a','#a08a45'])); break;
    case 'church': ground('#28302a'); { /* mostly the old parish kind; now and then another faith, or a plainer church */
      const q=z.u*13%1, bf=q<.12?'brickchurch':q<.24?'fieldchurch':q<.31?'synagogue':q<.37?'onionchurch':q<.43?'mosque':null; if(bf){ const f=FORMS[bf], a=Math.min(w-1,(D-1.5)*f.size[0]/f.size[1]*1.2); put(bf,(w-a)/2,.8,a,D-1.6,f.size[2]*clamp(a/f.size[0],.75,1),bf==='brickchurch'?pick([f.c,'#6b4a3e','#75604a']):f.c,f.c2); if(a<w-6) row(1.6,D-3,(w-a)/2-1,4); break; } const a=13+R()*3, x=(w-a)/2+(R()<.5?-3:3); put('church',x,3,a,D-5,20+R()*6,pick(['#77685a','#6b4a3e','#8b8674']),'#3f4a4e'); row(2.5,3,x-2); row(x+a+2.5,3,w-2); tree(x>w/2-a/2?3:w-3,D-4); tree(x>w/2-a/2?3:w-3,D/2); } break;
    case 'temple': ground('#33332f'); put('hall',2,5,w-4,D-7,9,'#7a3a2e','#4b6a60'); tree(2,2.5,1.6); tree(w-2,2.5,1.6); break;
    case 'school': ground('#2f3232'); put(R()<.5?'ell':'block',2,3,38,Math.min(20,D-6),12+R()*4,pick(['#6b4a3e','#75604a','#7a6a58']),'#4d5355'); put('courts',44,4,20,Math.min(D-6,22),.4,pick(['#35474a','#4a3b35']),'#a9ab9a'); row(3,D-1.5,w-3,7); break;
    case 'green': ground('#223329'); { const m=[w/2,D/2]; for(const q of [[1,1],[w-1,1],[1,D-1],[w-1,D-1]]) o.lines.push([to(...q),to(...m)]); ground('#4a4b43',Array.from({length:12},(_,i)=>to(m[0]+3*Math.cos(i*Math.PI/6),m[1]+3*Math.sin(i*Math.PI/6)))); for(let i=0;i<16;i++){ const x=2+R()*(w-4), y=2+R()*(D-4); if(Math.abs(Math.abs(x-m[0])/w-Math.abs(y-m[1])/D)>.07) tree(x,y,2+R()*2); } } break;
    case 'play': ground('#2d3230'); put('courts',3,3,19,D-6,.4,'#4a3b35','#a9ab9a'); ground('#3d392f',box4(24.5,4,9,9)); ground('#34474a',box4(24.5,16,9,7)); row(2,1.2,w-2,8); break;
    case 'parked': ground('#262a2b'); cars(2,2.5,w-4,D-3); if(R()<.6) put('block',w-4.4,1.2,3,3,3,'#6a6458','#565b59'); break;
    case 'pump': ground('#2b2f30'); put('pump',3,3,24,Math.min(16,D-5),5.5,'#6a6458',pick(['#a0483a','#3f6a7a','#8a7a3a'])); break;
    case 'market': if(['shops','old','chinatown','stalls','tenement'].includes(ward.fab)&&z.u*13%1<.5){ ground('#33342f'); const f=FORMS[z.wet?'fishmarket':'market']; put(z.wet?'fishmarket':'market',.5,.8,w-1,D-1.4,10.5,f.c,f.c2); break; } ground('#282c2d'); put('store',1.5,D-15,w-3,14.5,6.5,pick(['#6a6458','#75695a','#5e5448']),'#565b59'); cars(3,3,w-6,5); break;
    case 'garage': ground('#2c3031'); put('garage',1,2,w-2,D-3,13+R()*9,'#77756a','#4d504e'); break;
    case 'theater': ground('#33342f'); put('opera',2,3,w-4,D-4,17+R()*5,pick(['#8d7d58','#7d5548']),'#5f7f73'); break;
    case 'plaza': ground('#34383a'); ground('#3e4345',box4(3,3,w-6,D-6)); put('obelisk',w/2-4,D/2-4,8,8,14+R()*8,'#a39a80','#6d6a5c'); row(5,5,w-4,6); row(5,D-5,w-4,6); break; } }

/* ---- the ground behind the buildings ----
   Each lot runs from the pavement back to the middle of the block. Adds to b, one
   road's buildings: b.dr = paths ready to draw, and marks the shops (q.sh). */
const YARDS={garden:['#28312a','#2c342b','#302e28','#2b2e2d','#2a332c'], court:['#2d2e2d','#292b2a','#32302d','#2b2d2e'], yard:['#292c2d','#2d2d2b','#272a2b'], plaza:['#2e3233','#2c3031']};
YARDS.lawn=YARDS.grounds=['#28352a'];
YARDS.square=['#37352f'];
const BASE={square:'#33322d',lawn:'#25312a',grounds:'#25312a',garden:'#2b2e2b',court:'#2c2d2c',yard:'#2a2c2c',plaza:'#2b2f30'};
const GROUND_CARS=['#8b8674','#5f6e78','#6b3f36','#3f4648','#77756a','#4b5a52','#9a978a'];
/* A road's ground is kept in pieces, one for each square of the city it runs through, so that only what is in view gets drawn. Paths come to be when first used. */
const PIECE=180;
class Piece { constructor(i,j){ this.box=[i*PIECE-70,j*PIECE-70,i*PIECE+PIECE+70,j*PIECE+PIECE+70]; this.base=new Map(); this.fills=new Map(); this.q={}; this.tr=[]; this.pk=null; } path(k){ return this.q[k]||(this.q[k]=new Path2D()); } }
for(const k of ['fence','alley','line','shed','stoop','walk','glow']) Object.defineProperty(Piece.prototype,k,{get(){ return this.path(k); }});
/* how leafy an area is set to be, 1 being usual */
const trees=d=>d&&d.tr!==undefined?clamp(d.tr/55,0,1.8):.7;
function dressAlong(road,b,look){ const all=new Map(); let D; const use=(x,y)=>{ const i=Math.floor(x/PIECE), j=Math.floor(y/PIECE), k=i*100003+j; D=all.get(k); if(!D) all.set(k,D=new Piece(i,j)); };
  const poly=(P,c)=>{ c.forEach((q,i)=>i?P.lineTo(q[0],q[1]):P.moveTo(q[0],q[1])); P.closePath(); const b=D.box; for(const q of c){ if(q[0]<b[0]) b[0]=q[0]; if(q[0]>b[2]) b[2]=q[0]; if(q[1]<b[1]) b[1]=q[1]; if(q[1]>b[3]) b[3]=q[1]; } }, fill=(c,q,base)=>{ const F=base?D.base:D.fills; let P=F.get(c); if(!P) F.set(c,P=new Path2D()); poly(P,q); }, tree=(x,y,r)=>D.tr.push([x,y,r,0]), bays=()=>D.pk||(D.pk=newBays()), parked=(q,k,still)=>bays().cars.push(streetCar(q,k,still));
  const hw=(road.w||KINDS[road.k].w)/2, rank=KINDS[road.k].rank+hashStr(road.id)/4294967296, L=b.filter(q=>q.m&&DRESSED(q)); let hx=0,hy=0,hr=-1,segs=[],SB=null;
  const X=b.among; if(X){ for(const [c,q] of X.lots){ use(...q[0]); fill(c,q); } for(const [x,y,r,k] of X.trees){ use(x,y); tree(x,y,r,k); } for(const [q,k,still] of X.cars){ use(...q[0]); parked(q,k,still); } for(const m of X.marks){ use(...m[0]); bays().stalls.push(m); } for(const l of X.lamps){ use(...l); bays().lights.push(l); } for(const [p,q] of X.lines){ use(...p); D.walk.moveTo(p[0],p[1]); D.walk.lineTo(q[0],q[1]); } }
  redLights(road,look,X,hw,use,k=>D.path(k),poly); chinaLights(road,look,X,hw,use,k=>D.path(k),poly);
  const free=(x,y,own,ux,uy,over,cross=1.4,band=0)=>{ if(SB===null) SB=segBoxes(segs); const z=own+28; for(let i=0,k=0;i<segs.length;i++,k+=4){ if(SB[k]-x>z||x-SB[k+2]>z||SB[k+1]-y>z||y-SB[k+3]>z) continue; const g=segs[i], o=g[4]; if(o.k==='metro') continue; const e=segDist(x,y,g[0],g[1],g[2],g[3])-o.hw; if(o.id===road.id){ if(!over&&e<own*.96-.8) return false; continue; } if(o.k==='rail'||o.k==='river'||o.k==='highway'||o.rp){ if(e<5) return false; continue; } if(o.k==='alley'){ if(e<.6) return false; continue; }
      const l=Math.hypot(g[2]-g[0],g[3]-g[1])||1, along=Math.abs(((g[2]-g[0])*ux+(g[3]-g[1])*uy)/l)>.75; if(along?e<own-(over?5:0):!over&&(e<cross||!o.nb&&e<own&&!(o.rank<rank&&own<=band))) return false; } return !look.wet(x,y)&&!look.inPark(x,y); };
  // the whole depth of the block, under everything else: a strip to each side, back to the middle
  { const p=path(road); let was=null; for(const side of [1,-1]){ was=null; for(let i=1;i<p.length;i++){ const a=p[i-1], b2=p[i], l=dist(a,b2); if(l<.5) continue; const n=Math.max(1,Math.ceil(l/9)), ux=(b2[0]-a[0])/l, uy=(b2[1]-a[1])/l, nx=-uy*side, ny=ux*side; for(let k=i>1?1:0;k<=n;k++){ const x=lerp(a[0],b2[0],k/n), y=lerp(a[1],b2[1],k/n), m=[x+nx*(hw+9),y+ny*(hw+9)], d=look.districtAt(m[0],m[1]), Q=d&&!siteKind(d)&&!FABRICS[d.fab||'mixed'].none&&DRESS[d.fab||'mixed'];
      if(!Q){ was=null; continue; } if(isHome(d.fab)&&Q.yard!=='garden'){ was=null; // grass is there already; far from any road, trees
          const leafy=trees(d); for(let has=k=>d.fab===k||d.mx&&d.mx[k]>0, e=has('estate')?96:has('mansion')?74:56;e<150;e+=7.5){ const X0=x+nx*(hw+e), Y0=y+ny*(hw+e), a2=hash2(Math.round(X0),Math.round(Y0),88); if((noise(X0/75,Y0/75,9)+.32)*leafy<a2*.8) continue; if(!look.near(X0,Y0,e,(s,q)=>s[4].id===road.id||q>(isRoad(s[4].k)&&s[4].k!=='highway'?e:9))) continue; if(look.wet(X0,Y0)||look.inPark(X0,Y0)||look.districtAt(X0,Y0)!==d) continue; use(X0,Y0); tree(X0+(a2-.5)*7,Y0+(hash2(Math.round(Y0),Math.round(X0),88)-.5)*7,2.6+a2*3.6,a2*100%3<1?1:0); } continue; }
        if(Math.abs(x-hx)+Math.abs(y-hy)+75>hr){ hx=x; hy=y; hr=130; segs=roomAround(look,hx,hy,hr); SB=null; } let z=0; const ok=e=>free(x+nx*(hw+e),y+ny*(hw+e),e,ux,uy,1); while(z<63&&ok(z+10.5)) z+=10.5; for(const e of [7,3.5]) if(z<66&&ok(z+e)){ z+=e; break; } const now=[[x+nx*hw,y+ny*hw],[x+nx*(hw+z),y+ny*(hw+z)]]; if(was&&z>0){ use(x,y); fill(d.sc==='dead'?'#272823':BASE[Q.yard],[was[0],now[0],now[1],was[1]],1); } was=now; } } } }
  /* open ground w metres wide put to some use; P(x,y) gives its points, dd how deep it is */
  const useLot=(P,w,dd,set,sd,h)=>{ const lot=[P(1.2,.4-set),P(w-1.2,.4-set),P(w-1.2,dd),P(1.2,dd)], use=h(20); fill(use<.42?'#262a2b':use<.6?'#2b2d27':'#25302a',lot); D.fence.moveTo(...lot[1]); for(const p of [lot[2],lot[3],lot[0]]) D.fence.lineTo(...p);
    if(use<.42){ for(let y=1;y+4.4<dd;y+=y===1?10:11) for(let x=3;x+2<w-3;x+=2.7){ bays().stalls.push([P(x-.4,y-.2),P(x-.4,y+4.4)],[P(x+2.3,y-.2),P(x+2.3,y+4.4)]); if(hash2(sd+Math.round(x),y,64)<.6) parked([P(x,y),P(x+1.9,y),P(x+1.9,y+4.2),P(x,y+4.2)],Math.floor(hash2(sd+Math.round(x),y,65)*7)); } if(w>12&&dd>11) bays().lights.push(P(w/2,.4)); }
    else for(let n=0;n<w*dd/(use<.6?70:60);n++){ const p=P(3+hash2(sd,n,66)*(w-6),1+hash2(sd,n,67)*(dd-3)); tree(p[0],p[1],use<.6?.7+hash2(sd,n,68):1.6+hash2(sd,n,68)*1.8,n&1); } };
  for(let i=0;i<L.length;i++){ const q=L[i], Q=DRESSED(q), c=q.c, W=dist(c[0],c[1]), dp=dist(c[1],c[2]); if(W<1||dp<1) continue; use(c[0][0],c[0][1]); const ux=(c[1][0]-c[0][0])/W, uy=(c[1][1]-c[0][1])/W, nx=(c[2][0]-c[1][0])/dp, ny=(c[2][1]-c[1][1])/dp, set=FABRICS[q.f].set, [t0,t1,side,second]=q.m, band=set+FABRICS[q.f].d[1], sd=q.sd%9973, h=k=>hash2(sd,k,61);
    if(Math.abs(q.x-hx)+Math.abs(q.y-hy)+75>hr){ hx=q.x; hy=q.y; hr=130; segs=roomAround(look,hx,hy,hr); SB=null; }
    if(second) continue;
    // a market square: paving to the middle of the block, with carts, crates and strings of lamps among the stalls
    if(Q.yard==='square'){ const at=(x,y)=>[c[0][0]+ux*x+nx*y,c[0][1]+uy*x+ny*y], y1=8.2, x=h(1)*W, hue=Math.floor(h(2)*7); fill(h(3)<.5?'#37352f':'#3a3832',[at(-1.2,-set+.2),at(W+1.2,-set+.2),at(W+1.2,y1),at(-1.2,y1)]);
      if(h(4)<.4) poly(D.path('car'+hue),[at(x,dp+.4),at(x+1.5,dp+.4),at(x+1.5,dp+1.3),at(x,dp+1.3)]); if(h(5)<.35) poly(D.shed,[at(W-.9,dp+.2),at(W-.1,dp+.2),at(W-.1,dp+.9),at(W-.9,dp+.9)]);
      { const a=at(-.6,dp+1), b=at(W+.6,dp+1); D.path('lamps').moveTo(...a); D.path('lamps').lineTo(...b); for(let k=0;k<=W;k+=1.6){ const p=at(k,dp+1), B=D.path('bulbs'); B.moveTo(p[0]+.22,p[1]); B.arc(p[0],p[1],.22,0,6.3); } } poly(D.glow,[at(-1,-set),at(W+1,-set),at(W+1,y1),at(-1,y1)]); q.sh=0; continue; }
    if(Q.home&&Q.yard!=='garden'){ const far=(Q.yard==='grounds'?Q.home==='estate'?82:56:34), cross=Q.yard==='grounds'?40:24, wide=Q.yard==='grounds'?Q.home==='estate'?170:90:36; if(Math.abs(q.x-hx)+Math.abs(q.y-hy)+far+70>hr){ hx=q.x; hy=q.y; hr=far+125; segs=roomAround(look,hx,hy,hr); SB=null; }
      const at=(x,y)=>[c[0][0]+ux*x+nx*y,c[0][1]+uy*x+ny*y], H=X?X.held[side]:[]; let a=i-1; while(a>=0&&L[a].m[3]) a--; let z=i+1; while(z<L.length&&L[z].m[3]) z++;
      const edge=(O,s)=>{ let gap=O&&O.m[2]===side?s<0?t0-O.m[1]:O.m[0]-t1:null; for(const e of H) if(s<0?e[1]<=t0+1:e[0]>=t1-1){ const k=2*(s<0?t0-e[1]:e[0]-t1); if(gap===null||k<gap) gap=Math.max(0,k); } let bend=0; if(gap!==null&&O&&gap<wide){ const dd=dist(O.c[1],O.c[2])||1, mx=nx+(O.c[2][0]-O.c[1][0])/dd, my=ny+(O.c[2][1]-O.c[1][1])/dd, f=mx*nx+my*ny; if(f>.3) bend=clamp((mx*ux+my*uy)/f,-.5,.5); }
        if(gap!==null&&gap<wide+20) return [Math.min(gap,wide)/2,bend]; let k=0; const most=wide/2; for(;k<most;k+=1.5){ const x=s<0?-k-1.5:W+k+1.5; let ok=true; for(const y of [-set*.6,dp*.5,dp]){ const p=at(x,y); if(look.wet(p[0],p[1])||look.inPark(p[0],p[1])){ ok=false; break; } for(const g of segs){ const o=g[4]; if(o.id===road.id||o.k==='metro') continue; if(segDist(p[0],p[1],g[0],g[1],g[2],g[3])-o.hw<(isRoad(o.k)&&!o.rp?.5:5)){ ok=false; break; } } if(!ok) break; } if(!ok) break; } return [k,0]; };
      const [eL,bL]=edge(L[a],-1), [eR,bR]=edge(L[z],1), left=y=>Math.min(-eL+bL*y,W*.3), right=y=>Math.max(W+eR+bR*y,W*.7), step=Q.yard==='grounds'?4:2.5; let back=dp+far; for(const f of Q.yard==='grounds'?[left,x=>W/2,right]:[left,right]){ let y=dp; for(;y<back;y+=step){ const e=y+step, p=at(clamp(f(e),left(e)+.4,right(e)-.4),e); if(!free(p[0],p[1],set+e,ux,uy,0,e>dp+3?cross:1.4,band)) break; } back=Math.min(back,y); }
      homeYard({q,W,trees:trees(look.anyAt(q.x,q.y)),dp,set,at,left,right,back,h,path:k=>D.path(k),poly,fill,tree}); q.sh=0; continue; }
    let a=i-1; while(a>=0&&L[a].m[3]) a--; let z=i+1; while(z<L.length&&L[z].m[3]) z++; const A=L[a], Z=L[z], before=A&&A.m[2]===side?t0-A.m[1]:null, after=Z&&Z.m[2]===side?Z.m[0]-t1:null;
    const at=(x,y)=>[c[0][0]+ux*x+nx*y,c[0][1]+uy*x+ny*y], ext=(from,s)=>{ let k=0; for(;k<44;k+=2){ const p=at(from+s*(k+2),dp*.5); let ok=true; for(const g of segs){ const o=g[4]; if(o.id===road.id||o.k==='metro') continue; if(segDist(p[0],p[1],g[0],g[1],g[2],g[3])-o.hw<(isRoad(o.k)&&!o.rp?.6:5)){ ok=false; break; } } if(!ok||look.wet(p[0],p[1])||look.inPark(p[0],p[1])) break; } return k; };
    const e0=before===null?ext(0,-1):0, e1=after===null?ext(W,1):0, x0=before!==null&&before<16?-before/2:before!==null?-1.5:e0>13?-1.2:-e0, x1=W+(after!==null&&after<16?after/2:after!==null?1.5:e1>13?1.2:e1); const corner=(before===null&&e0<11)||(after===null&&e1<11);
    const back=x=>{ let y=dp; for(;y<dp+34;y+=2.5){ const p=at(x,y+2.5); if(!free(p[0],p[1],set+y+2.5,ux,uy,0,1.4,band)) break; } return y; }, y0=back(x0+.5), y1=back(x1-.5), k=YARDS[Q.yard], col=q.dk?'#2a2b27':Q.home?LAWNS[Math.floor(h(1)*4)]:k[Math.floor(h(1)*k.length)];
    fill(Q.home?(h(2)<.6?'#28332b':'#2d322c'):Q.yard==='garden'?(h(2)<.5?'#2b302c':'#2e2f2d'):Q.yard==='plaza'?'#323637':'#303332',[at(x0,.4-set),at(x1,.4-set),at(x1,dp*.6),at(x0,dp*.6)]); const lot=[at(x0,dp*.5),at(x1,dp*.5),at(x1,y1),at(x0,y0)]; fill(col,lot);
    const deep=Math.min(y0,y1)-dp; if(Q.yard!=='plaza'&&deep>2){ D.fence.moveTo(...at(x0,dp*.8)); D.fence.lineTo(...at(x0,y0)); D.fence.lineTo(...at(x1,y1)); D.fence.lineTo(...at(x1,dp*.8)); }
    if(deep>6.5&&Q.yard!=='plaza'&&y0<dp+33&&y1<dp+33) poly(D.alley,[at(x0,y0-1.7),at(x1,y1-1.7),at(x1,y1),at(x0,y0)]);
    if(deep>5){ const w=x1-x0, far=dp+deep-3; if(Q.yard==='garden'){ if(h(3)<.5) tree(...at(x0+w*(.25+h(4)*.5),dp+deep*(.35+h(5)*.4)),Math.min(w*.42,1.5+h(6)*1.7),h(7)<.5?0:1); if(h(8)<.28) poly(D.shed,[at(x0+.4,far-2.6),at(x0+3,far-2.6),at(x0+3,far),at(x0+.4,far)]); if(h(9)<.35){ D.line.moveTo(...at(x0+.6,dp+2.2)); D.line.lineTo(...at(x1-.6,dp+deep*.5)); } }
      else if(Q.yard==='court'){ for(let n=0;n<2;n++) if(h(10+n)<.4){ const y=dp+deep*(.25+n*.3); D.line.moveTo(...at(x0+.5,y)); D.line.lineTo(...at(x1-.5,y+(h(12)-.5)*3)); } if(h(13)<.3) tree(...at(x0+w*(.3+h(14)*.4),dp+deep*.6),1.4+h(15)*1.5,1); if(h(16)<.3) poly(D.shed,[at(x1-3.4,far-3),at(x1-.5,far-3),at(x1-.5,far),at(x1-3.4,far)]); }
      else if(Q.yard==='yard'){ for(let x=x0+1;x+2.2<x1-1;x+=2.8) if(hash2(sd,Math.round(x),62)<.4) parked([at(x,dp+1),at(x+1.9,dp+1),at(x+1.9,dp+5.2),at(x,dp+5.2)],Math.floor(hash2(sd,Math.round(x),63)*7)); } }
    if(Q.stoop&&!corner&&W<9){ const x=h(17)<.8?.5:W-1.9; poly(D.stoop,[at(x,-set*.75),at(x+1.4,-set*.75),at(x+1.4,0),at(x,0)]); }
    q.co=corner; if(Q.home&&deep>9&&h(21)<.4){ const w=Math.min(3.6,x1-x0-1), a=h(22)<.5?x0+.3:x1-.3-w; q.xt=[{r:[a,dp+deep-7.4,a+w,dp+deep-2.1],z:2.6,roof:'flat',rise:0,kind:'garage'}]; } q.sh=!q.dk&&(Q.shop===1||corner&&h(18)<.72&&W<30||h(19)<(Q.shop||0)*(road.k==='avenue'?2:.45))?1:0; if(q.sh) poly(Q.neon?D.path('red'):D.glow,[at(0,0),at(W,0),at(W+1,-set-3.5),at(-1,-set-3.5)]);
    // a wide opening before the next building gets some use of its own
    if(after!==null&&after>=16&&after<70&&!(X&&X.held[side].some(e=>e[0]<Z.m[0]&&e[1]>t1))){ const g0=c[1], g1=Z.c[0], w=dist(g0,g1); if(w>10&&w<75){ const vx=(g1[0]-g0[0])/w, vy=(g1[1]-g0[1])/w, P=(x,y)=>[g0[0]+vx*x+nx*y,g0[1]+vy*x+ny*y], E=[1.5,w/2,w-1.5].map(x=>{ let y=0; for(;y<30;y+=3){ const p=P(x,y+3); if(!free(p[0],p[1],set+y+3,ux,uy,0,1.4,band)) break; } return y; }), dd=Math.min(...E); if(dd>8) useLot(P,w,dd,set,sd,h); } }
    for(const [e,s] of [[e0,-1],[e1,1]]) if(e>13&&!(X&&X.held[side].some(v=>s<0?v[1]<=t0+1&&v[1]>t0-e:v[0]>=t1-1&&v[0]<t1+e))){ const P=s<0?(x,y)=>at(x-e,y):(x,y)=>at(W+x,y); let dd=0; for(;dd<30;dd+=3){ const p=P(e/2,dd+3); if(!free(p[0],p[1],set+dd+3,ux,uy,0,1.4,band)) break; } if(dd>8) useLot(P,e,dd,set,sd+s,n=>h(n+s*3)); } }
  b.dr=[...all.values()]; return b.dr; }
/* the pieces in view, one layer at a time */
function drawGround(g,L,s,near,view){ const seen=(x,y,r)=>x>view[0]-r&&x<view[2]+r&&y>view[1]-r&&y<view[3]+r; g.globalAlpha=near; const each=(k,f)=>{ for(const D of L) if(D.q[k]) f(D.q[k]); }, paint=(k,c)=>{ g.fillStyle=c; each(k,P=>g.fill(P)); };
  for(const m of ['base','fills']){ const by=new Map(); for(const D of L) for(const [c,P] of D[m]) by.has(c)?by.get(c).push(P):by.set(c,[P]); for(const [c,l] of by){ g.fillStyle=c; for(const P of l) g.fill(P,'nonzero'); } }
  paint('alley','#1f2425'); paint('bed','#2d2822'); paint('drive','#42474a'); g.strokeStyle='#4a4b44'; g.lineWidth=4; each('lane',P=>g.stroke(P)); paint('way','#53534a'); paint('deck','#453a2f'); paint('rim','#56574e'); paint('pool','#47808a'); paint('court','#35504a');
  if(s>1){ paint('tramp','#1b2b36'); g.strokeStyle='rgba(200,204,188,.5)'; g.lineWidth=.25; each('mark',P=>g.stroke(P)); } if(s>1.6){ g.strokeStyle='rgba(20,20,18,.5)'; g.lineWidth=.14; each('lamps',P=>g.stroke(P)); paint('bulbs',INK.lit); } paint('hedge','#355a40'); if(s>1.2) paint('bush','#2c4a35'); if(s>1.1){ g.strokeStyle='rgba(170,164,146,.26)'; g.lineWidth=Math.max(.22,.7/s); each('fence',P=>g.stroke(P)); }
  g.strokeStyle='#4f5048'; g.lineWidth=1.8; each('walk',P=>g.stroke(P)); if(s>.9){ g.globalAlpha=near*.75; GROUND_CARS.forEach((c,k)=>paint('car'+k,c)); g.globalAlpha=near; }
  const lots=s>.8?L.filter(D=>D.pk).map(D=>D.pk):[], in_=clamp((s-.8)/.3,0,1); if(lots.length){ g.globalAlpha=1; for(const f of [lotFloor,lotGlow,lotCars]) for(const B of lots) f(g,B,s,seen,in_); g.globalAlpha=near; }
  if(s>1){ paint('shed','#3b3a34'); paint('stoop','#57534a'); } if(s>1.9){ g.strokeStyle='rgba(214,208,190,.4)'; g.lineWidth=.16; each('line',P=>g.stroke(P)); }
  const T=[]; for(const D of L) for(const t of D.tr) T.push(t); drawTrees(g,T.sort(byDepth),pxPerMetre(g,s)); for(const B of lots) lotLamps(g,B,s,seen); }

/* ---- roofs ---- */
/* tall buildings step back as they rise: [share of the height, how far in] */
const _tiers=[[[.62,1],[.84,.76],[1,.5]],[[.72,1],[1,.7]],[[.5,1],[.74,.8],[.9,.58],[1,.34]],[[.93,1],[1,.6]]];
const tiersOf=q=>{ const D=DRESSED(q); return D&&D.tiers&&q.h>34&&q.sd%13>4?_tiers[q.f==='deco'?q.sd%3:[3,0,3,1,2][q.sd%5]]:null; };
/* Among a downtown's own buildings some are proper towers: the plainer shapes from towers.js, [shape, share, wall colors, trim colors]. The showpieces are only ever placed by hand. */
const TOWN_TOWERS={
  deco:[['step',24,['#6a6354','#5f5347','#6e6050','#5c5a50'],['#7d6d47','#44665a','#6d6a5e']],['banktower',14,['#746c56','#65584a','#6e695e'],['#8a713a','#44665a','#64453c','#5a5f5c']],['postmodern',9,['#6e564e','#635d53'],['#54423e','#42554f']]],
  towers:[['blackglass',14,['#232a2d','#2d2a26','#22303a'],['#3f4749']],['glass',10,['#46525a','#3c4e52','#50565a'],['#5f6d75']],['setglass',9,['#40555d','#46525a','#3e534e'],['#5f6d75']],['brutal',11,['#625f56','#5a5851','#66605a'],['#4e5352']],['banktower',5,['#746c56','#65584a'],['#8a713a','#44665a','#5a5f5c']],['step',8,['#6a6354','#5c5a50'],['#7d6d47','#6d6a5e']],['postmodern',6,['#6e564e','#635d53'],['#54423e','#42554f']]] };
/* How an ordinary building looks, all that is needed to draw it the same once it no longer belongs to its street:
   its number (sd), paint (w) and roof (t), whether it has a shop (sh), stands on a corner (co) or behind another (back), and what is built onto it (xt) */
function looksAsBuilt(q,items,look){ const o={sd:q.sd,w:q.w,t:q.t}; if(q.m&&q.m[3]) o.back=1; for(const it of items){ if(!isRoad(it.k)||it.un||!boxHit(box(it),[q.x,q.y,q.x,q.y],150)) continue; const b=buildingsAlong(it,look), me=b.find(z=>z.sd===q.sd&&z.x===q.x&&z.y===q.y); if(!me) continue;
    dressAlong(it,b,look); for(const k of ['sh','co']) if(me[k]) o[k]=1; if(me.xt&&me.xt.length) o.xt=me.xt; break; } return o; }
const _town=new WeakMap();
function townTower(q){ let r=_town.get(q); if(r!==undefined) return r; r=null; const L=(!q.it||q.it.rl)&&TOWN_TOWERS[q.f], c=q.c; if(L&&q.h>42&&(q.m?!q.m[3]:q.it&&!q.back)&&c.length===4){ const W=dist(c[0],c[1]), D=dist(c[1],c[2]), sd=q.sd%9973, of=(l,k)=>l[Math.floor(hash2(sd,k,83)*l.length)]; let t=hash2(sd,1,83)*100; if(Math.min(W,D)>19&&Math.max(W,D)<Math.min(W,D)*1.75) for(const [bf,share,walls,trims] of L){ t-=share; if(t<0){ r={id:'~t'+q.sd,k:'building',p:c,bf,calm:1,h:Math.round(q.h),c:of(walls,2),c2:of(trims,3),...(q.dk?{dk:1}:{}),...(q.it&&q.it.c?{c:q.it.c}:{}),...(q.it&&q.it.tg?{tg:q.it.tg}:{})}; break; } } }
  _town.set(q,r); return r; }
/* what stands on one roof, in metres: [kind, share across, share back, width, depth, height] */
const _roof=new WeakMap();
function roofOf(q){ let r=_roof.get(q); if(r) return r; const D=DRESSED(q), c=q.c, T=tiersOf(q), k=T?T[T.length-1][1]:1, W=dist(c[0],c[1])*k, d=dist(c[1],c[2])*k, h=n=>hash2(q.sd%9973,n,71); r=[]; const put=(kind,x,y,w,dd,z)=>r.push([kind,x,y,w,dd,z]);
  const hut=()=>put('hut',h(1)<.5?.28:.72,.62,Math.min(3.2,W*.4),Math.min(4.2,d*.3),2.8), vents=(n)=>{ for(let i=0;i<n;i++) put('vent',.15+h(20+i)*.7,.15+h(30+i)*.7,1,1,.9); }, tank=(x,y,s=1)=>put('tank',x,y,3.4*s,3.4*s,6.2*s), chim=n=>{ for(let i=0;i<n;i++) put('chim',i?.93:.07,.35+h(5+i)*.3,.9,1.5,2.1); };
  switch(D.top){ case 'row': chim(h(2)<.35?2:1); if(h(3)<.45) put('sky',.55,.5,1.4,2,.4); if(h(4)<.2) put('hut',.6,.72,2.2,2.8,2.4); else if(h(4)<.3) put('deck',.5,.72,W*.8,d*.32,.3); else if(h(4)<.5) vents(1); else if(h(4)<.62) put('garden',.5,.72,W*.7,d*.24,.5); if(h(40)<.25) put('aerial',.3,.3,1.6,1.6,3.4); break;
    case 'tenement': hut(); chim(h(2)<.4?2:1); if(q.h>13&&h(3)<.34&&W>7) tank(h(1)<.5?.7:.3,.42,.9); if(h(4)<.4) put('sky',.5,.25,1.8,2.6,.5); vents(1+Math.floor(h(6)*2)); if(W>7&&d>14&&h(41)<.5) put('well',h(1)<.5?.86:.14,.42,Math.min(1.8,W*.14),d*.24,0); { const e=h(42); if(e<.2) put('coop',h(1)<.5?.7:.3,.8,2.6,2,1.9); else if(e<.42) put('wash',.5,.3,Math.min(6,W*.6),.4,2); else if(e<.5&&W>9) put('garden',.5,.2,W*.5,d*.16,.5); } if(h(43)<.3) put('aerial',.25,.65,1.6,1.6,3.6); if(q.sh&&W>9&&h(44)<.16) put('bill',.5,.06,Math.min(9,W*.8),.4,5); break;
    case 'flats': hut(); if(W>34) put('hut',h(1)<.5?.8:.2,.5,3.6,4.4,3); if(h(3)<.55) tank(h(1)<.5?.76:.24,.36); vents(2+Math.floor(h(6)*4)); if(h(7)<.35) put('plant',.5,.3,5,3,1.8); if(h(45)<.4) put('garden',h(1)<.5?.55:.45,.5,7,3.4,.5); if(h(46)<.35) put('wash',.5,.75,6,.4,2); if(h(47)<.4) put('aerial',.6,.75,1.6,1.6,4); if(h(48)<.1) put('bill',.5,.08,10,.4,6); break;
    case 'old': chim(h(2)<.5?2:1); if(h(4)<.3) vents(1); break;
    case 'loft': put('hut',h(1)<.5?.2:.8,.7,4.2,5,4.6); if(h(3)<.7) tank(h(1)<.5?.72:.28,.6,1.15); { const n=Math.min(4,Math.floor(d/8)); if(h(4)<.55) for(let i=0;i<n;i++) put('sky',.5,(i+.6)/(n+.4)*.8,W*.42,2.2,1.1); else vents(3); } break;
    case 'deco': put('hut',.5,.5,W*.42,d*.42,5); if(q.h>70&&h(2)<.6) put('mast',.5,.5,1.2,1.2,q.h*.16); else if(h(3)<.6) tank(.2,.25,1.1); vents(3); break;
    case 'towers': put('plant',h(1)<.5?.32:.68,.5,W*.3,d*.5,4.5); if(h(2)<.3&&q.h>110) put('mast',.5,.5,1,1,q.h*.13); vents(4); if(h(3)<.4) put('fan',h(1)<.5?.72:.28,.3,4,4,2); if(h(3)<.4) put('fan',h(1)<.5?.72:.28,.68,4,4,2); break; }
  if(D.top!=='row'&&D.top!=='old') r.sort((a,b)=>0); _roof.set(q,r); return r; }

/* One market stall: a counter under a striped awning on four posts */
function drawStall(g,q,o){ const {X,Y,s,lift}=o, c=q.c, z=Math.min(q.h,3.4)*Math.max(lift,.12)*s*1.15, pt=(u,v)=>[lerp(lerp(c[0][0],c[1][0],u),lerp(c[3][0],c[2][0],u),v),lerp(lerp(c[0][1],c[1][1],u),lerp(c[3][1],c[2][1],u),v)], shape=(l,col)=>{ g.beginPath(); l.forEach(([u,v,k],i)=>{ const p=pt(u,v), x=X(p[0]), y=Y(p[1])-z*k; i?g.lineTo(x,y):g.moveTo(x,y); }); g.closePath(); g.fillStyle=col; g.fill(); };
  const col=q.dk?'#2b2c2a':o.top; if(s>1.5){ shape([[.06,.1,0],[.94,.1,0],[.94,.9,0],[.06,.9,0]],q.dk?'#1b1b1a':'#6b5a3c'); }
  const n=s>2.2?Math.max(3,Math.round(dist(c[0],c[1])/.8)):1, pale=q.dk?col:mixed(col,'#cfc3a4',.5), y0=pt(.5,0)[1], y1=pt(.5,1)[1]; for(const [a,b] of y0<y1?[[0,.5],[1,.5]]:[[1,.5],[0,.5]]) for(let i=0;i<n;i++) shape([[i/n,a,.72],[(i+1)/n,a,.72],[(i+1)/n,b,1.1],[i/n,b,1.1]],i&1?pale:a===(y0<y1?0:1)?mixed(col,'#b9b09a',.12):mixed(col,'#000000',.14));
  if(s>2.2){ g.beginPath(); [[0,0],[1,0],[1,1],[0,1]].forEach(([u,v],i)=>{ const p=pt(u,v), x=X(p[0]), y=Y(p[1])-z*.72; i?g.lineTo(x,y):g.moveTo(x,y); }); g.closePath(); g.strokeStyle='rgba(12,14,16,.6)'; g.lineWidth=.8; g.stroke(); } }

/* One building: walls, windows, shop front, roof. o: {X,Y,s,dy: how far its top is lifted, lift, wall, top} */
function drawHouse(g,q,o){ if(DRESSED(q).home) return drawHome(g,q,o); if(DRESSED(q).top==='stall') return drawStall(g,q,o); if(STREET_LOOKS[q.f]) return drawStreetHouse(g,q,o); const {X,Y,s,lift}=o, D=DRESSED(q), c=q.c, T=tiersOf(q), W=dist(c[0],c[1]), dp=dist(c[1],c[2]), cw=area(c)>0, wall=q.dk?'#1b1b1a':D.walls[q.w%D.walls.length], cx=(c[0][0]+c[2][0])/2, cy=(c[0][1]+c[2][1])/2, up=lift*s, seen=c[1][0]<c[0][0]===cw; // seen: its front wall faces you
  const quad=(a,b,z0,z1)=>{ g.beginPath(); g.moveTo(X(a[0]),Y(a[1])-z0); g.lineTo(X(b[0]),Y(b[1])-z0); g.lineTo(X(b[0]),Y(b[1])-z1); g.lineTo(X(a[0]),Y(a[1])-z1); g.closePath(); }, ring=(p,dy)=>{ g.beginPath(); p.forEach((v,i)=>{ const x=X(v[0]), y=Y(v[1])-dy; i?g.lineTo(x,y):g.moveTo(x,y); }); g.closePath(); };
  const inner=k=>k===1?c:c.map(p=>[cx+(p[0]-cx)*k,cy+(p[1]-cy)*k]), H=Math.min(q.h,260), awn=()=>{ const n=[(c[1][0]-c[2][0])/dp,(c[1][1]-c[2][1])/dp], z=3.1*up, a=[c[0],c[1],[c[1][0]+n[0]*1.5,c[1][1]+n[1]*1.5],[c[0][0]+n[0]*1.5,c[0][1]+n[1]*1.5]]; g.beginPath(); a.forEach((v,i)=>{ const x=X(v[0]),y=Y(v[1])-(i>1?z*.75:z); i?g.lineTo(x,y):g.moveTo(x,y); }); g.closePath(); g.fillStyle=['#6b3a30','#3f5a4c','#6b5a34','#3e4e60','#5a4a42'][q.sd%5]; g.fill(); };
  const shade=o.shades.get(wall)||(o.shades.set(wall,[mixed(wall,'#0c0e10',.52),mixed(wall,'#0c0e10',.3),mixed(wall,'#c8bfa4',.2)]),o.shades.get(wall));
  if(q.sh&&!seen&&s>1.5) awn();
  let z=0; for(const [f,k] of T||[[1,1]]){ const p=inner(k), a0=z*H*up, a1=f*H*up; for(let i=0;i<4;i++){ let a=p[i], b=p[(i+1)&3]; if(!cw)[a,b]=[b,a]; if(b[0]>=a[0]-.01) continue; const ax=X(b[0]),ay=Y(b[1])-a0,bx=X(a[0]),by=Y(a[1])-a0,dy=a1-a0, len=Math.hypot(bx-ax,by-ay); quad(b,a,a0,a1); g.fillStyle=shade[by<ay?0:1]; g.fill();
      if(dy>4&&len>4){ const front=i===0, m=len/s, cols=clamp(Math.round(m/2.9),1,18), floors=clamp(Math.round((f-z)*H/3.4),1,40), rows=Math.min(floors,Math.max(1,Math.floor(dy/3.2))), ww=(bx-ax)/cols, sl=(by-ay)/cols, rh=dy/rows; const lit=[], dark=[]; for(let r=q.sh&&front&&!z?1:0;r<rows;r++) for(let n=0;n<cols;n++) (!q.dk&&hash2(n+i*31,r+z*100|0,q.sd)<.2?lit:dark).push([ax+ww*(n+.3),ay+sl*(n+.3)-rh*(r+.25)]);
        const win=(l,col,al)=>{ if(!l.length) return; g.beginPath(); for(const [x,y] of l){ g.moveTo(x,y); g.lineTo(x+ww*.42,y+sl*.42); g.lineTo(x+ww*.42,y+sl*.42-rh*.5); g.lineTo(x,y-rh*.5); g.closePath(); } g.globalAlpha=al; g.fillStyle=col; g.fill(); g.globalAlpha=1; }; if(s>2.2&&rh>3.4) win(dark,'#0d1012',.55); if(s>1.5) win(lit,INK.lit,.85);
        if(front&&q.sh&&!z){ const zz=Math.min(dy,3*up); g.beginPath(); g.moveTo(ax+ww*.12,ay+sl*.12); g.lineTo(bx-ww*.12,by-sl*.12); g.lineTo(bx-ww*.12,by-sl*.12-zz*.8); g.lineTo(ax+ww*.12,ay+sl*.12-zz*.8); g.closePath(); g.fillStyle=INK.lit; g.globalAlpha=.62; g.fill(); g.globalAlpha=1; }
        if(D.esc&&!z&&s>1.9&&dy>9&&len>14&&(front||i===2)&&hash2(q.sd,i,72)<D.esc){ const n=Math.min(6,Math.floor(H/3.4)-1), e0=.32+hash2(q.sd,i,73)*.2, ew=Math.min(.34,3.6*s/len); g.beginPath(); for(let r=1;r<=n;r++){ const y=dy*r/(n+1), at=t=>[ax+(bx-ax)*t,ay+(by-ay)*t-y+1.2]; const l=at(e0), m2=at(e0+ew); g.moveTo(l[0],l[1]); g.lineTo(m2[0],m2[1]); if(r<n){ const y2=dy/(n+1); g.moveTo(r&1?l[0]:m2[0],r&1?l[1]:m2[1]); g.lineTo(r&1?m2[0]:l[0],(r&1?m2[1]:l[1])-y2); } } g.strokeStyle='#0a0c0d'; g.lineWidth=Math.max(.7,.28*s); g.stroke(); } } }
    z=f; const pitch=D.pitch&&hash2(q.sd%9973,1,74)<D.pitch&&q.h<30; ring(p,a1);
    if(pitch){ const l=W<dp, e=l?[[0,1],[2,3]]:[[1,2],[3,0]], mid=([i,j])=>[(p[i][0]+p[j][0])/2,(p[i][1]+p[j][1])/2], m0=mid(e[0]), m1=mid(e[1]), rise=Math.min(l?W:dp,14)*.32*up, base=o.top; const [i0,i1]=e[0], [j0,j1]=e[1]; const half=(a,b,u,v,col)=>{ g.beginPath(); g.moveTo(X(a[0]),Y(a[1])-a1); g.lineTo(X(b[0]),Y(b[1])-a1); g.lineTo(X(v[0]),Y(v[1])-a1-rise); g.lineTo(X(u[0]),Y(u[1])-a1-rise); g.closePath(); g.fillStyle=col; g.fill(); g.strokeStyle=INK.edge; g.lineWidth=.6; g.stroke(); };
      g.fillStyle=shade[1]; g.fill(); const A=[p[i1],p[j0],m0,m1], B=[p[j1],p[i0],m1,m0], north=(A[0][1]+A[1][1])<(B[0][1]+B[1][1]); const dark=mixed(base,'#000000',.25), light=mixed(base,'#a39a86',.12); for(const Z of north?[A,B]:[B,A]) half(Z[0],Z[1],Z[2],Z[3],Z===(north?A:B)?dark:light); }
    else { g.fillStyle=o.top; g.fill(); g.strokeStyle=s>1.7?shade[2]:INK.edge; g.lineWidth=s>1.7?Math.max(.8,.35*s):.8; g.stroke(); }
    if(pitch) q.pi=1; }
  if(q.sh&&seen&&s>1.5) awn();
  if(q.sh&&D.signs&&s>1.9&&q.sd%10<D.signs*10){ const n=[(c[1][0]-c[2][0])/dp,(c[1][1]-c[2][1])/dp], p=[lerp(c[0][0],c[1][0],.8)+n[0]*.9,lerp(c[0][1],c[1][1],.8)+n[1]*.9], z=4*up, hh=Math.min(5,q.h-5)*up; g.fillStyle=['#b0483c','#3f8a7a','#b08a3c','#a04a6a'][q.sd%4]; if(hh>3) g.fillRect(X(p[0])-.45*s,Y(p[1])-z-hh,.9*s,hh); }
  if(s<1.35||q.pi) { if(!q.pi) return; }
  roofThings(g,q,o,inner(T?T[T.length-1][1]:1),H*up,q.pi?roofOf(q).filter(r=>r[0]==='chim'):roofOf(q),cw); }

/* roof furniture, back to front. P: the corners of the roof, base: how far up the screen it is lifted */
function roofThings(g,q,o,P,base,list,cw){ const {X,Y,s,lift}=o, up=lift*s, U=[(P[1][0]-P[0][0]),(P[1][1]-P[0][1])], V=[(P[3][0]-P[0][0]),(P[3][1]-P[0][1])], w=Math.hypot(...U)||1, d=Math.hypot(...V)||1, u=[U[0]/w,U[1]/w], v=[V[0]/d,V[1]/d], L=list.map(r=>({r,x:P[0][0]+U[0]*r[1]+V[0]*r[2],y:P[0][1]+U[1]*r[1]+V[1]*r[2]})).sort((a,b)=>a.y-b.y);
  const ring=(p,dy)=>{ g.beginPath(); p.forEach((e,i)=>{ const x=X(e[0]), y=Y(e[1])-dy; i?g.lineTo(x,y):g.moveTo(x,y); }); g.closePath(); }, quad=(a,b,z0,z1)=>{ g.beginPath(); g.moveTo(X(a[0]),Y(a[1])-z0); g.lineTo(X(b[0]),Y(b[1])-z0); g.lineTo(X(b[0]),Y(b[1])-z1); g.lineTo(X(a[0]),Y(a[1])-z1); g.closePath(); };
  for(const {r,x,y} of L){ const [kind,,,a,b,h]=r; if(Math.max(a,b)*s<2.4) continue; const at=(i,j)=>[x+u[0]*a/2*i+v[0]*b/2*j,y+u[1]*a/2*i+v[1]*b/2*j], f=[at(-1,-1),at(1,-1),at(1,1),at(-1,1)], z1=base+h*up;
    if(kind==='well'){ ring(f,base); g.fillStyle='#0e1112'; g.fill(); const n=[...f].sort((m,n)=>m[1]-n[1]).slice(0,2).sort((m,n)=>m[0]-n[0]); quad(n[0],n[1],base-Math.min(b*.5*s,3*up),base); g.fillStyle='#3a322b'; g.fill(); continue; }
    if(kind==='wash'){ if(q.dk) continue; g.strokeStyle='#a9a592'; g.lineWidth=Math.max(.5,.12*s); const e=Math.abs(u[0])>=Math.abs(v[0])?u:v, l=[x-e[0]*a/2,y-e[1]*a/2], m=[x+e[0]*a/2,y+e[1]*a/2], p=t=>[lerp(l[0],m[0],t),lerp(l[1],m[1],t)]; g.beginPath(); for(const t of [0,1]){ const e=p(t); g.moveTo(X(e[0]),Y(e[1])-base); g.lineTo(X(e[0]),Y(e[1])-z1); } g.moveTo(X(l[0]),Y(l[1])-z1); g.lineTo(X(m[0]),Y(m[1])-z1); g.stroke(); for(let i=0;i<4;i++){ if(hash2(q.sd,i,76)<.2) continue; quad(p(.08+i*.23),p(.08+i*.23+.16),z1-1.3*up,z1); g.fillStyle=['#c9c2ae','#7f8f9a','#a87a64','#8d9a80','#b9a56a'][(q.sd+i*3)%5]; g.fill(); } continue; }
    if(kind==='garden'){ ring(f,base); g.fillStyle='#4a4136'; g.fill(); if(!q.dk) for(let i=-1;i<2;i+=2) for(let j=-1;j<2;j++){ const e=at(i*.62,j*.6); g.beginPath(); g.arc(X(e[0]),Y(e[1])-base-.5*up,Math.min(a,b)*.19*s,0,7); g.fillStyle=(i+j)&1?'#3f6146':'#557a4c'; g.fill(); } continue; }
    if(kind==='aerial'){ g.strokeStyle='#9a978a'; g.lineWidth=Math.max(.6,.14*s); g.beginPath(); g.moveTo(X(x),Y(y)-base); g.lineTo(X(x),Y(y)-z1); for(const e of [.8,1]) { g.moveTo(X(x)-.8*s,Y(y)-base-h*up*e+.2*s); g.lineTo(X(x)+.8*s,Y(y)-base-h*up*e-.2*s); } g.stroke(); continue; }
    if(kind==='bill'){ const l=at(-1,0), m=at(1,0), E=l[0]<m[0]?[l,m]:[m,l], face=l[0]>m[0]===cw; g.strokeStyle='#14181a'; g.lineWidth=Math.max(.7,.25*s); g.beginPath(); for(const t of [.1,.5,.9]){ const e=[lerp(l[0],m[0],t),lerp(l[1],m[1],t)]; g.moveTo(X(e[0]),Y(e[1])-base); g.lineTo(X(e[0]),Y(e[1])-z1); } g.stroke(); quad(E[0],E[1],base+1.2*up,z1); g.fillStyle=q.dk||!face?'#2b3033':['#8a4438','#3f6272','#a5823f','#4f6b52'][q.sd%4]; g.fill(); if(face&&!q.dk){ const p=t=>[lerp(E[0][0],E[1][0],t),lerp(E[0][1],E[1][1],t)]; quad(p(.12),p(.62),base+(h*.62)*up,base+(h*.82)*up); g.fillStyle='#dccfae'; g.fill(); quad(p(.12),p(.45),base+(h*.42)*up,base+(h*.52)*up); g.fill(); } continue; }
    if(kind==='tank'){ const R=a/2*s, X0=X(x), Y0=Y(y), leg=base+h*.34*up, t=base+h*.86*up; g.strokeStyle='#14181a'; g.lineWidth=Math.max(.7,.3*s); g.beginPath(); for(const i of [-.7,0,.7]){ g.moveTo(X0+R*i,Y0-base); g.lineTo(X0+R*i,Y0-leg); } g.stroke(); const E=.62; g.beginPath(); g.ellipse(X0,Y0-leg,R,R*E,0,0,Math.PI); g.lineTo(X0-R,Y0-t); g.lineTo(X0+R,Y0-t); g.closePath(); g.fillStyle='#4a382b'; g.fill(); g.beginPath(); g.ellipse(X0,Y0-t,R,R*E,0,0,7); g.fillStyle='#6b5340'; g.fill(); g.beginPath(); g.moveTo(X0-R,Y0-t); g.lineTo(X0,Y0-t-(h*.2*up+R*.3)); g.lineTo(X0+R,Y0-t); g.ellipse(X0,Y0-t,R,R*E,0,0,Math.PI); g.closePath(); g.fillStyle='#59483a'; g.fill(); continue; }
    if(kind==='sky'){ ring(f,base+h*up); g.fillStyle=q.dk?'#20272a':hash2(q.sd,1,75)<.35?'#8f8a66':'#4f6269'; g.fill(); if(s>2.2){ g.strokeStyle='#20282b'; g.lineWidth=.6; g.stroke(); } continue; }
    if(kind==='deck'){ ring(f,base); g.fillStyle='#544535'; g.fill(); continue; }
    if(kind==='mast'){ g.strokeStyle='#8b8674'; g.lineWidth=Math.max(1,.5*s); g.beginPath(); g.moveTo(X(x),Y(y)-base); g.lineTo(X(x),Y(y)-z1); g.stroke(); g.fillStyle=INK.red; g.beginPath(); g.arc(X(x),Y(y)-z1,Math.max(1.1,.5*s),0,7); g.fill(); continue; }
    for(let i=0;i<4;i++){ let m=f[i], n=f[(i+1)&3]; if(!cw)[m,n]=[n,m]; if(n[0]>=m[0]-.01) continue; quad(n,m,base,z1); g.fillStyle=kind==='chim'?'#38241e':kind==='coop'?'#4a3d30':'#1d2224'; g.fill(); } ring(f,z1); g.fillStyle=kind==='chim'?'#5e4034':kind==='coop'?'#77664d':kind==='vent'?'#6a6d6a':kind==='plant'||kind==='fan'?'#565c5d':mixed(o.top,'#8b8674',.22); g.fill();
    if(kind==='fan'&&a*s>6){ g.beginPath(); g.arc(X(x),Y(y)-z1,a*.34*s,0,7); g.fillStyle='#1d2224'; g.fill(); } } }
