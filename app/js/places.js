/* Places. A building or a park becomes a place when it has a name (or pl:1, when
   the Pin tool made it one), and a place carries its own pin.
     pl  a place even without a name     pk  its icon, or 'none' for no pin
     pc  its pin's colour                gp  players see only an ordinary building
   A 'pin' item is a plain marker: something with no building of its own.
   A building off the street that was only given another shape is no place: it stays an ordinary building until it is made one. */
'use strict';

const PIN_RED='#c8372d', PIN_GREEN='#4c7a58';
const FORM_PIN = { cinema:'stage', drivein:'stage', bowl:'sport', church:'church', cathedral:'church', stadium:'sport', ballpark:'sport', arena:'sport', goldarena:'sport', opera:'stage', grandopera:'stage', concerthall:'stage', musichall:'stage', moviepalace:'stage', magictheater:'stage', burlesque:'stage', girlsclub:'stage', xxxcinema:'stage', chineseopera:'stage', upstairstemple:'church', dragclub:'stage', dancehall:'stage', vicepost:'police', streetclinic:'hospital', comedyclub:'stage', amphitheater:'stage', bandshell:'stage', showboat:'stage', millcabaret:'stage', puppettheater:'stage', radiotheater:'stage', wrestling:'sport', dogtrack:'sport', ballroom:'stage', filmstudio:'stage', rollerrink:'sport', icerink:'sport', racetrack:'sport', pavilion:'stage', green:'park',
  factory:'works', mill:'works', slip:'works', depot:'works', boiler:'works', silos:'works', shell:'works', pipes:'works', heap:'works', power:'works', stack:'works', furnace:'works', tank:'works', water:'works', powerhouse:'works', reactors:'works', reactor:'works', casks:'works', intake:'works', guard:'works', powerline:'works', cooling:'works', switchyard:'works', substation:'works', pylon:'works', conveyor:'works', coal:'works', clarifier:'works', basin:'works', digester:'works', gasholder:'works', opentank:'works', sphere:'works', bullets:'works', loadrack:'works', crane:'works', stacks:'works', terminal:'air', concourse:'air', atc:'air', hangar:'air', jet:'air', engine:'works', wagons:'works', roundhouse:'works', engshed:'works', sigbox:'works', gantry:'works', flood:'works', trucks:'works',
  boxship:'dock', freighter:'dock', tug:'dock', railbarge:'dock', ferryboat:'dock', trawler:'dock', patrol:'police', policehq:'police', precinct:'police', precinct2:'police', jail:'police', football:'sport' };
for(const k of 'pizzeria deli steaks hotdog automat pancakes friedchicken soulfood smokehouse crabhouse taqueria jerk cuban rotisserie takeout noodlehouse koreanbbq phohouse kebab taverna ethiopian pierogi trucklot steakhouse brasserie finedining oyster sushi dimsum thai indian meze tapas tearoom beerhall greenhouse foodhall revolving trattoria diner burger cafe teaparlor roastduck chopsuey mooncakes'.split(' ')) FORM_PIN[k]='food';
const canHold = i => i.k==='building'||i.k==='park';
/* what its shape, or a plain word in its name, suggests */
const guessPin = i => isLot(i) ? 'parking' : i.k==='park' ? 'park' : /\b(precinct|police)\b/i.test(i.n||'') ? 'police' : /\bhospital\b/i.test(i.n||'') ? 'hospital' : FORM_PIN[i.bf]||'landmark';
const isPlace = i => i.k==='pin' || canHold(i)&&!!(i.n||i.pl);
const ordinary = i => i.k==='building'&&!!i.kp&&!isPlace(i)&&!['notes','pn','sh','lk','ad','tg','fo','gm','gp','pk'].some(k=>i[k]);
const _pin = new WeakMap();
/* the pin something shows: {pt: icon, c: colour}, or null */
function pinOf(i){ if(i.k==='pin') return i; if(!canHold(i)||i.pk==='none'||!isPlace(i)) return null; let q=_pin.get(i); if(!q) _pin.set(i,q={pt:i.pk||guessPin(i),c:i.pc||(isLot(i)?'#5f6e78':i.k==='park'?PIN_GREEN:PIN_RED)}); return q; }
/* the zoom levels a name or pin shows at */
const levelsOf = i => { const z=canHold(i)&&pinOf(i)?KINDS.pin.z:KINDS[i.k].z; return [i.z0??z[0],i.z1??z[1]]; };
/* how much of something is showing (0 to 1) as it comes in at its first level and goes after its last; each keeps its own moment */
const LEVEL_FROM = [0,.022,.11,.36,1.4,1e9];
function arriving(i,s){ const [a,b]=levelsOf(i), from=LEVEL_FROM[a+1], to=LEVEL_FROM[b+2]; if(s<from||s>=to) return 0;
  const t=from?Math.log(s/from)/Math.log(1.75):1, late=(hashStr(i.id)%97)/97*.5; return Math.min(clamp((t-late)/.5,0,1),to<1e9?clamp(Math.log(to/s)/Math.log(1.3),0,1):1); }

const sameName = (a,b) => { const n=q=>(q||'').toLowerCase().replace(/^the /,'').replace(/[^a-z0-9]/g,''); return n(a)===n(b); };
/* Move everything a marker holds onto a building or park, point every link at it
   and drop the marker: [[id, item or null]]. Nothing written on either is lost. */
function mergePlace(items, pinId, toId){
  const a=items.get(pinId), t=items.get(toId); if(!a||!t||a.k!=='pin'||!canHold(t)) return [];
  const both=(x,y)=>x&&y&&x!==y?y+'\n\n'+x:x||y, o={...t,n:t.n||a.n,pl:1}; delete o.by;
  for(const k of ['notes','pn']) o[k]=both(a[k],t[k]); for(const k of ['ad','at','fo','z0','z1']) o[k]=t[k]??a[k];
  const sh={...(t.sh||{})}; for(const k in a.sh||{}) sh[k]=both(a.sh[k],sh[k]); if(Object.keys(sh).length) o.sh=sh;
  if(a.tg||t.tg) o.tg={...(t.tg||{}),...(a.tg||{})}; if(a.gm) o.gp=1;
  if(a.pt!=='landmark'&&a.pt!=='town') o.pk=a.pt; if(a.c&&a.c!==PIN_RED) o.pc=a.c;
  const lk=l=>{ const out=[]; for(let q of l){ if(q.t===pinId) q={...q,t:toId}; const was=out.findIndex(z=>z.t===q.t); if(was<0) out.push(q); else { const w=out[was], m={...q,...w}; if(q.r&&w.r&&q.r!==w.r) m.r=w.r+', '+q.r; if(!(q.gm&&w.gm)) delete m.gm; out[was]=m; } } return out; };
  const mine=lk([...(t.lk||[]),...(a.lk||[])]).filter(q=>q.t!==toId); if(mine.length) o.lk=mine; else delete o.lk;
  for(const k in o) if(o[k]===undefined) delete o[k];
  const ops=[[toId,o],[pinId,null]]; for(const i of items.values()) if(i.id!==toId&&i.id!==pinId&&i.lk&&i.lk.some(l=>l.t===pinId)) ops.push([i.id,{...i,lk:lk(i.lk)}]);
  return ops; }
