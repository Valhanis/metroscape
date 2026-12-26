/* Answers questions about where things are, for Oracle. Runs beside the page, not in it, because learning the
   street plan takes several seconds. It only reads: it holds its own copy of the city and has no way to change the real one.
   In:  { set: {items, gone, all, ground, units, filters} }  what the city holds, or what changed in it
        { n, ask: 'place' | 'near' | 'route' | 'city', … , hide }   hide: leave out what is marked secret
   Out: { n, text } or { n, lost: true } when a name isn't on the map. */
'use strict';
importScripts(...['geo.js','city.js','links.js','roads.js','names.js','numbers.js','transit.js','campaign.js','shapes.js','places.js'].map(f=>f+location.search));

const ITEMS=new Map(); let units='mi', filters=[], hide=false;
let drive=null, nets={}, roads=null, addresses=null; // each is worked out once, then again only after what it depends on changes
const LINEAR=new Set(['station','metro','ferry']);

onmessage=({data:q})=>{
  if(q.set) take(q.set);
  if(!q.ask) return;
  hide=!!q.hide;
  try{ postMessage({n:q.n,...ASK[q.ask](q)}); }catch(e){ if(e instanceof Lost) postMessage({n:q.n,lost:true,text:e.message}); else { console.error(e); postMessage({n:q.n,text:'The map couldn’t work that out.'}); } }
};
function take(s){ const touched=[]; if(s.all) ITEMS.clear(); for(const id of s.gone||[]){ touched.push(ITEMS.get(id)); ITEMS.delete(id); } for(const i of s.items||[]){ touched.push(ITEMS.get(i.id),i); ITEMS.set(i.id,i); }
  units=s.units; filters=s.filters||[]; const hit=f=>s.all||touched.some(i=>i&&f(i)); if(hit(i=>isRoad(i.k))){ drive=roads=addresses=null; } if(hit(i=>LINEAR.has(i.k))) nets={}; if(hit(i=>i.k==='district')) addresses=null; }

/* ---- saying it ---- */
class Lost extends Error {}
const far = m => units==='km' ? (m<950?Math.max(10,Math.round(m/10)*10)+' m':(m/1000).toFixed(1)+' km') : (m*3.28084<1000?Math.max(10,Math.round(m*3.28084/50)*50)+' ft':(m/1609.34).toFixed(1)+' mi');
const mins = v => v<1.5?'about 1 minute':v<90?'about '+Math.round(v)+' minutes':'about '+Math.floor(v/60)+' h '+Math.round(v%60)+' min';
const COMPASS=['east','southeast','south','southwest','west','northwest','north','northeast'];
const way = (a,b) => COMPASS[(Math.round(Math.atan2(b[1]-a[1],b[0]-a[0])/(Math.PI/4))+8)%8];
const list = L => L.length<2?L.join(''):L.slice(0,-1).join(', ')+' and '+L[L.length-1];
const some = (L,n) => L.length>n?L.slice(0,n).join(', ')+' and '+(L.length-n)+' more':list(L);
const uniq = L => [...new Set(L)];

/* ---- what is there ---- */
const seen = i => !i.un&&!isBook(i.k)&&!['zone','event','label','cut','turf'].includes(i.k)&&!(hide&&(i.gm||i.gp));
const spot = i => KINDS[i.k].shape==='area'&&i.p.length>2?middle(i):KINDS[i.k].shape==='line'?pointAt(path(i),pathLen(path(i))/2):i.p[0];
const at = i => { const q=spot(i); return Array.isArray(q)?q:[q.x,q.y]; };
const all = f => { const out=[]; for(const i of ITEMS.values()) if(seen(i)&&f(i)) out.push(i); return out; };
const wards = p => all(i=>i.k==='district'&&inItem(p[0],p[1],i)).sort((a,b)=>(a.sb||0)-(b.sb||0)||(b.o||0)-(a.o||0));
const hoods = p => all(i=>i.k==='hood'&&i.n&&inItem(p[0],p[1],i)).sort((a,b)=>Math.abs(area(path(a)))-Math.abs(area(path(b))));
const what = i => i.k==='station'?'station':i.k==='building'?(i.bf&&FORMS[i.bf]?FORMS[i.bf].label:'Building'):isLot(i)?'Parking lot':i.k==='hood'?'neighborhood':i.k==='pin'?'marked place':i.k==='metro'?serviceOf(i).label:i.k==='ferry'?(i.lane?'Shipping route':'Ferry'):KINDS[i.k].label.toLowerCase();
const named = i => i.n?i.n+' ('+what(i)+')':what(i);
const inside = p => { const h=hoods(p)[0], w=wards(p)[0]; return [h&&h.n,w&&w.n].filter(Boolean).join(', '); };
const network = () => nets[hide]||(nets[hide]=new Network(ITEMS,i=>seen(i)));
const linesOf = s => { const q=network().st.get(s.id); return q?uniq(q.on.map(([o])=>o.l.n||serviceOf(o.l).label)):[]; };

/* Every named stretch of road, in squares, so the street under a point is quick to find. */
const SQUARE=100;
function streets(){ if(roads) return roads; roads=new Map(); for(const i of ITEMS.values()) if(isRoad(i.k)&&i.n){ const p=path(i), hit=new Set(); for(let j=1;j<p.length;j++){ const a=p[j-1],b=p[j],n=Math.max(1,Math.ceil(dist(a,b)/40)); for(let z=0;z<=n;z++){ const x=Math.floor(lerp(a[0],b[0],z/n)/SQUARE),y=Math.floor(lerp(a[1],b[1],z/n)/SQUARE); hit.add(x+','+y); } } for(const k of hit){ const q=roads.get(k); q?q.push(i):roads.set(k,[i]); } } return roads; }
/* [[metres, road]] near a point, nearest first, each name once */
function streetsBy(p,max){ const S=streets(), n=Math.ceil(max/SQUARE), x=Math.floor(p[0]/SQUARE), y=Math.floor(p[1]/SQUARE), best=new Map(); for(let a=-n;a<=n;a++) for(let b=-n;b<=n;b++) for(const i of S.get((x+a)+','+(y+b))||[]){ if(hide&&i.gm) continue; const d=nearest(p[0],p[1],path(i)).d, w=best.get(i.n); if(d<=max&&(!w||d<w[0])) best.set(i.n,[d,i]); } return [...best.values()].sort((a,b)=>a[0]-b[0]); }

/* ---- finding by name ---- */
const plain = t => String(t||'').toLowerCase().replace(/[’']/g,'').replace(/[^\p{L}\p{N}]+/gu,' ').replace(/^the /,'').trim();
const FIRST=['building','pin','district','hood','park','land','station'];
/* {n, p: where, i: the item} */
function find(q){ if(q&&q.id){ const i=ITEMS.get(q.id); if(i&&seen(i)) return {n:i.n||what(i),p:at(i),i}; q=q.name; } else if(q&&q.name) q=q.name;
  const t=plain(q); if(!t) throw new Lost('No place was named.');
  const pool=all(i=>i.n), rank=i=>(FIRST.indexOf(i.k)+1||99), pick=f=>pool.filter(i=>f(plain(i.n))).sort((a,b)=>rank(a)-rank(b)||a.n.length-b.n.length)[0];
  let i=pick(n=>n===t); if(i) return {n:i.n,p:at(i),i};
  const c=String(q).split(/\s+(?:and|at|&)\s+|\s*[&\/]\s*/i); if(c.length===2){ const p=corner(plain(c[0]),plain(c[1])); if(p) return {n:p.n,p:p.p}; }
  const bare=t.replace(/ (station|stop|district|neighborhood|park|building)$/,''); i=pick(n=>n===bare)||pick(n=>n.startsWith(t))||pick(n=>(' '+n+' ').includes(' '+t+' ')); if(i) return {n:i.n,p:at(i),i};
  const near=pool.filter(i=>!isRoad(i.k)&&t.split(' ').some(w=>w.length>3&&plain(i.n).includes(w))).map(i=>i.n); throw new Lost('Nothing called “'+q+'” is on the map.'+(near.length?' Similar names: '+some(uniq(near),8)+'.':'')); }
/* where two streets meet */
function corner(a,b){ const get=t=>all(i=>isRoad(i.k)&&i.n&&(plain(i.n)===t||plain(baseName(i.n))===t)), A=get(a), B=get(b); let best=null; for(const u of A) for(const v of B) if(boxHit(box(u),box(v),30)) for(const [s,r] of [[u,v],[v,u]]) for(const p of path(s)){ const q=nearest(p[0],p[1],path(r)); if(!best||q.d<best.d) best={d:q.d,p:[q.x,q.y],n:u.n+' and '+v.n}; } 
  if(best&&best.d>5) for(const u of A) for(const v of B) if(boxHit(box(u),box(v),30)){ const p=path(u), q=path(v); for(let i=1;i<p.length;i++) for(let j=1;j<q.length;j++){ const x=meet(p[i-1],p[i],q[j-1],q[j]); if(x) return {d:0,p:x,n:best.n}; } } return best&&best.d<40?best:null; }
function meet(a,b,c,d){ const rx=b[0]-a[0],ry=b[1]-a[1],sx=d[0]-c[0],sy=d[1]-c[1],z=rx*sy-ry*sx; if(!z) return null; const t=((c[0]-a[0])*sy-(c[1]-a[1])*sx)/z,u=((c[0]-a[0])*ry-(c[1]-a[1])*rx)/z; return t>=0&&t<=1&&u>=0&&u<=1?[a[0]+rx*t,a[1]+ry*t]:null; }

/* ---- the lists the GM keeps, such as who runs an area ---- */
function picks(i,p){ const out=[]; for(const f of filters){ if(hide&&f.gm) continue; const say=v=>{ const o=f.opts.find(q=>q.id===v); return o&&!(hide&&o.gm)?o.n:''; }, one=(t,from)=>{ const v=say(t.v), g=hide?'':say(t.g); return v||g?f.n+': '+[v,g&&g!==v&&(v?'but secretly ':'secretly ')+g].filter(Boolean).join(', ')+from:''; };
    const own=i&&(i.tg||{})[f.id]; let s=own&&one(own,''); if(!s&&p) for(const z of [...ITEMS.values()].filter(z=>z.k==='zone'&&z.fl===f.id&&!(hide&&(z.gm||z.gp))&&inItem(p[0],p[1],z)).sort((a,b)=>(b.o||0)-(a.o||0))) if((s=one(z,z.n?' ('+z.n+')':''))) break;
    if(!s&&p) for(const a of [...hoods(p),...wards(p)]) if(a!==i&&(a.tg||{})[f.id]&&(s=one(a.tg[f.id],' (all of '+a.n+')'))) break; if(s) out.push(s); } return out; }

/* ---- the questions ---- */
const people=k=>k==='same'||k==='none'?'':(FABRICS[k]||{}).label;
function character(a){ return uniq([(CHARACTERS[a.ch]||{}).label,people(a.fab),(PATTERNS[a.pat]&&!PATTERNS[a.pat].none)?PATTERNS[a.pat].label:'']).filter(Boolean).join('; ').toLowerCase(); }
/* where in the city: its middle is the middle of every district that isn't a suburb */
function cityPart(p){ const D=all(i=>i.k==='district'&&!i.sb), b=boxOf(D.flatMap(d=>path(d))), c=[(b[0]+b[2])/2,(b[1]+b[3])/2], r=Math.hypot(b[2]-b[0],b[3]-b[1])/2; if(!D.length) return ''; return dist(p,c)<r*.18?'near the middle of the city':'in the '+way(c,p)+' of the city'; }
const stationsBy=(p,n)=>[...network().st.values()].map(s=>[dist(p,s.it.p[0]),s.it]).sort((a,b)=>a[0]-b[0]).slice(0,n);
const stationWords=([d,s])=>s.n+' station ('+(linesOf(s).join(', ')||'no line')+'), '+far(d);
function aroundArea(i){ const poly=path(i), within=j=>{ const q=at(j); return inItem(q[0],q[1],i); }, out=[], put=(t,L,n=40)=>{ if(L.length) out.push(t+': '+some(L,n)+'.'); };
  if(isDist(i.k)){ const c=character(i); if(c) out.push('Character: '+c+'.'); }
  if(i.k!=='hood') put('Neighborhoods inside',all(j=>j.k==='hood'&&j.n&&within(j)).map(j=>j.n)); if(i.k==='land') put('Districts on it',all(j=>j.k==='district'&&within(j)).map(j=>j.n));
  // whatever area comes first when walking out over the border
  const by=new Map(), L=pathLen(poly), n=Math.min(160,Math.ceil(L/60)), c=middle(i), pool=all(j=>j!==i&&j.n&&j.k===i.k); if(pool.length&&isDist(i.k)){ const ring=[...poly,poly[0]]; for(let z=0;z<n;z++){ const q=pointAt(ring,L*z/n); for(const s of [-1,1]) for(const d of [25,90]){ const x=q.x-q.uy*s*d, y=q.y+q.ux*s*d; if(inItem(x,y,i)) continue; for(const j of pool) if(inItem(x,y,j)) by.set(j,(by.get(j)||0)+1); } } put('Next to it',[...by].sort((a,b)=>b[1]-a[1]).map(([j])=>j.n+' ('+way(c,middle(j))+')'),12); }
  put('Named places',all(j=>isPlace(j)&&j.n&&within(j)).map(named)); put('Stations',all(j=>j.k==='station'&&within(j)).map(j=>j.n+' ('+(linesOf(j).join(', ')||'no line')+')'));
  const main=new Map(); for(const r of all(j=>['highway','avenue'].includes(j.k)&&j.n&&boxHit(box(j),box(i)))){ const p=path(r); let m=0; for(let z=1;z<p.length;z++){ const q=[(p[z][0]+p[z-1][0])/2,(p[z][1]+p[z-1][1])/2]; if(inItem(q[0],q[1],i)) m+=dist(p[z],p[z-1]); } if(m>60) main.set(r.n,(main.get(r.n)||0)+m); } put('Main roads through it',[...main].sort((a,b)=>b[1]-a[1]).map(q=>q[0]),14);
  const b=box(i); out.push('It is about '+far(b[2]-b[0])+' across from west to east and '+far(b[3]-b[1])+' from north to south.'); return out; }

const ASK={
  /* Where one thing is, and what it's part of. For an area, also what it holds and what it touches. */
  place(q){ const f=find(q.at), i=f.i, p=f.p, out=[i?named(i)+(isPlace(i)&&i.k==='building'&&i.at?'':'')+'.':'The corner of '+f.n+'.'];
    if(i&&(i.k==='metro'||i.k==='ferry'&&!i.lane)){ const l=network().lines.find(z=>z.l===i); out.push(l?'It stops at, in order: '+l.stops.map(s=>s.it.n||'an unnamed station').join(', ')+(l.loop?', and round again':'')+'. A service comes about every '+everyOf(i)+' minutes.':'It has no stations yet.'); return {text:out.join('\n')}; }
    if(i&&KINDS[i.k].shape==='line'&&i.k!=='pier'){ const same=all(j=>j.k===i.k&&j.n===i.n), through=uniq(same.flatMap(j=>{ const P=path(j), L=pathLen(P), n=Math.max(1,Math.ceil(L/250)); return Array.from({length:n},(_,z)=>{ const c=pointAt(P,L*(z+.5)/n); return (wards([c.x,c.y])[0]||{}).n; }); }).filter(Boolean)), b=boxOf(same.flatMap(j=>path(j))); out.push('It runs about '+far(same.reduce((s,j)=>s+pathLen(path(j)),0))+(b[2]-b[0]>b[3]-b[1]?', mostly east to west':', mostly north to south')+(through.length?', through '+some(through,12):'')+'.'); return {text:out.join('\n')}; }
    const w=wards(p).filter(a=>a!==i), h=hoods(p).filter(a=>a!==i&&(!i||i.k!=='district')), isle=all(j=>j.k==='land'&&j.n&&j!==i&&inItem(p[0],p[1],j)).sort((a,b)=>Math.abs(area(path(a)))-Math.abs(area(path(b))))[0];
    const ins=[...(i&&i.k==='district'?[]:h.map(a=>a.n+' (neighborhood)')),...(i&&i.k==='district'?[]:w.map(a=>a.n+' (district)')),...(isle?[isle.n+' (island)']:[])]; if(ins.length) out.push('Inside '+list(ins)+'.');
    const big=h[0]||w[0]; if(!i||!isDist(i.k)&&i.k!=='land'){ if(big){ const c=middle(big), b=box(big), r=Math.hypot(b[2]-b[0],b[3]-b[1])/2; out.push(dist(p,c)<r*.2?'It is near the middle of '+big.n+'.':'It is in the '+way(c,p)+' of '+big.n+'.'); const ch=character(big); if(ch) out.push('The area around it: '+ch+'.'); } }
    const part=cityPart(p); if(part) out.push('It is '+part+'.');
    if(i&&(isDist(i.k)||i.k==='land'||i.k==='park'&&i.n)) out.push(...aroundArea(i));
    if(!i||!isDist(i.k)&&i.k!=='land'){ if(i&&i.ad) out.push('Address: '+i.ad+'.'); else if(i&&['building','pin'].includes(i.k)){ addresses=addresses||new Numbering(ITEMS,{}); const a=addresses.address(p); if(a) out.push('By the street numbers its address would be about '+a+'.'); } const s=streetsBy(p,220).slice(0,4); if(s.length) out.push('Nearest streets: '+s.map(([d,r])=>r.n+' ('+far(d)+')').join(', ')+'.'); const t=stationsBy(p,2); if(t.length) out.push('Nearest stations: '+t.map(stationWords).join('; ')+'.'); }
    const k=picks(i,p); if(k.length) out.push(...k.map(t=>t+'.')); if(i&&(i.gm||i.gp)) out.push('Players can’t see this on their map.'); return {text:out.join('\n')}; },
  /* What is close by, nearest first. for: only things that fit a word, looked for across the whole city */
  near(q){ const f=find(q.at), p=f.p, want=plain(q.want), R=want?1e9:q.within==='far'?2500:900, out=[], fits=i=>!want||want.split(' ').every(w=>plain([i.n,what(i),i.k==='building'||i.k==='park'?guessPin(i):'',KINDS[i.k].label].join(' ')).includes(w.replace(/s$/,'')));
    const gap=i=>KINDS[i.k].shape==='point'?dist(p,i.p[0]):inItem(p[0],p[1],i)&&i!==f.i&&KINDS[i.k].shape==='area'?0:nearest(p[0],p[1],path(i),KINDS[i.k].shape==='area').d, L=all(i=>i!==f.i&&(isPlace(i)||['station','park','pier','yard'].includes(i.k)&&(i.n||want)||i.k==='building'&&i.bf&&(want||q.within!=='far'))&&fits(i)).map(i=>[i.k==='building'?dist(p,at(i)):gap(i),i]).filter(a=>a[0]<=R).sort((a,b)=>a[0]-b[0]);
    const line=([d,i])=>'- '+(i.k==='station'?i.n+' (station: '+(linesOf(i).join(', ')||'no line')+')':named(i))+', '+(d<15?'right there':far(d)+' '+way(p,at(i)))+(want&&inside(at(i))?', in '+inside(at(i)):'');
    const N=L.filter(a=>a[1].n), U=L.filter(a=>!a[1].n); out.push((want?'Closest to '+f.n+' that fits “'+q.want+'”':'Within '+far(R)+' of '+f.n)+(inside(p)?' ('+inside(p)+')':'')+':'); out.push(...(want?L.slice(0,12):[...N.slice(0,25),...U.slice(0,12)]).map(line)); if(!L.length) out.push(want?'Nothing on the map fits that. Ordinary buildings along the streets have no kind recorded.':'Nothing named or placed by hand is that close, only ordinary buildings.'); if(!want){ const s=streetsBy(p,250).slice(0,8); if(s.length) out.push('Streets close by: '+list(s.map(a=>a[1].n))+'.'); } return {text:out.join('\n')}; },
  /* Ways of getting from one place to another */
  route(q){ const A=find(q.from), B=find(q.to), d=dist(A.p,B.p), out=['From '+A.n+' to '+B.n+':','- Straight line: '+far(d)+' '+way(A.p,B.p)+'. Someone flying at 60 mph takes '+mins(d/1609.34)+'.']; if(d<5) return {text:'Those are the same spot.'};
    drive=drive||new Drive(ITEMS); const r=drive.route(A.p,B.p), T=network().trip(A.p,B.p), foot=r?Math.max(d,r.m):null;
    if(r){ out.push('- Driving: '+far(r.m)+', '+mins(r.min)+' on an ordinary day, '+mins(r.min*1.9)+' in rush hour, '+mins(r.min*.55)+' with lights and siren.'); const s=along_(r.p); if(s.length) out.push('  By way of: '+s.join(', then ')+'.'); out.push('- On foot: '+mins(foot/WALK)+' along the streets, or '+mins(foot/WALK/2.4)+' running.'); }
    else out.push('- Driving and walking: no road on the map connects these two places, so there is no way to drive between them.');
    if(T.legs.some(l=>l.line)&&(!foot||T.min<foot/WALK)){ out.push('- Transit: '+mins(T.min)+'. '+T.legs.map(l=>l.line?'take '+(l.line.n||serviceOf(l.line).label)+' from '+(l.from.n||'the station')+' to '+(l.to.n||'the station')+' ('+l.n+(l.n===1?' stop)':' stops)'):'walk '+mins(l.walk)+(l.to&&l.to.n?' to '+l.to.n:'')).join(', then ')+'.'); } else out.push('- Transit: nothing that helps.');
    const a=inside(A.p), b=inside(B.p); if(a||b) out.push(A.n+' is in '+(a||'no named area')+'. '+B.n+' is in '+(b||'no named area')+'.'); out.push('Times are estimates.'); return {text:out.join('\n')}; },
  /* The whole city in a few lines, so she knows her way around before asking. */
  city(){ const D=all(i=>i.k==='district'&&i.n), H=all(i=>i.k==='hood'&&i.n), out=[]; for(const d of D){ const h=H.filter(i=>{ const q=at(i); return inItem(q[0],q[1],d); }).map(i=>i.n); out.push('- '+d.n+' ('+cityPart(middle(d)).replace(/^in the | of the city$/g,'').replace('near the middle','middle')+(d.sb?', suburb':'')+')'+(h.length?': '+h.join(', '):'')); } const loose=H.filter(i=>{ const q=at(i); return !D.some(d=>inItem(q[0],q[1],d)); }).map(i=>i.n); if(loose.length) out.push('- Other neighborhoods: '+loose.join(', ')); const L=network().lines.map(l=>l.l.n).filter(Boolean); if(L.length) out.push('- Transit lines: '+uniq(L).join(', '));
    const P=k=>uniq(all(i=>k==='place'?isPlace(i)&&i.n&&i.k!=='park':i.k===k&&i.n&&!isLot(i)).map(i=>i.n)); for(const [k,t] of [['land','Islands'],['park','Parks'],['place','Named places']]){ const q=P(k); if(q.length) out.push('- '+t+': '+q.join(', ')); } return {text:out.join('\n')}; },
};
/* The streets a drive follows: "north on X for 0.4 mi". Short bits between two streets are left out. */
function along_(p){ const S=streets(), runs=[]; for(let i=1;i<p.length;i++){ const a=p[i-1],b=p[i],l=dist(a,b); if(l<1) continue; const m=[(a[0]+b[0])/2,(a[1]+b[1])/2], x=Math.floor(m[0]/SQUARE), y=Math.floor(m[1]/SQUARE); let n='', bd=14; for(let u=-1;u<=1;u++) for(let v=-1;v<=1;v++) for(const r of S.get((x+u)+','+(y+v))||[]){ if(hide&&r.gm) continue; const d=nearest(m[0],m[1],path(r)).d; if(d<bd){ bd=d; n=r.n; } } const last=runs[runs.length-1]; if(!n) continue; if(last&&last.n===n){ last.m+=l; last.b=b; } else runs.push({n,m:l,a,b}); }
  const big=runs.filter(r=>r.m>45), out=[]; for(const r of big){ const last=out[out.length-1]; if(last&&last.n===r.n){ last.m+=r.m; last.b=r.b; } else out.push({...r}); } const L=out.map(r=>way(r.a,r.b)+' on '+r.n+' for '+far(r.m)); return L.length>14?[...L.slice(0,7),'('+(L.length-13)+' more streets)',...L.slice(-6)]:L; }
