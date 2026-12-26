/* The map as one web page for players. Only what is listed here can leave the
   city: an unknown field is dropped, not passed on. */
'use strict';

/* fields that draw the map or that Player view already shows */
const SHARED = new Set('id k n p o pr tn tf cg ye ya tk tv tl tp c c2 s w h bf ht ang ch fab pat seed sp mx tr sb ns nb rp st ex z0 z1 lx ly lsz ls f fs rot cr lane ln lp sg rn ow tm ev kph pt pn ad un v fl ft r stt no on ix at bs grow pl pk pc si sf sc sm dk cv rf rs rz ez wl cl sy en gt pd nl pf gs fu rt bt bk rl gl kp us uv pu'.split(' '));

/* The city as players may have it: {meta, items}. Works on copies. Somebody with an alter ego goes under that name and an id of its own,
   so nothing in it leads back to the real one. real: whose each of those ids is, for the GM's own page only. */
function playerCopy(meta, all){
  const filters=(meta.filters||[]).filter(f=>!f.gm).map(f=>({id:f.id,n:f.n,opts:f.opts.filter(o=>!o.gm).map(o=>({id:o.id,n:o.n,c:o.c}))})), choices=new Map(filters.map(f=>[f.id,new Set(f.opts.map(o=>o.id))]));
  const sheets={}; for(const k in meta.sheets||{}) sheets[k]=meta.sheets[k].filter(f=>!f.gm).map(f=>({id:f.id,n:f.n}));
  const byId=new Map(all.map(i=>[i.id,i])), hidden=i=>{ const s=i.ses&&byId.get(i.ses); return i.gm||s&&s.gm||i.un&&!isBook(i.k)&&i.k!=='event'||i.k==='zone'&&!(choices.has(i.fl)&&choices.get(i.fl).has(i.v)); };
  const kept=all.filter(i=>!hidden(i)), there=new Set(kept.filter(i=>!i.gp).map(i=>i.id)), face=new Map(kept.filter(aliasOf).map(i=>[i.id,aliasOf(i)])), idFor=id=>face.has(id)?face.get(id).i:id;
  // A link in a text names something, and the name of a hidden thing mustn't go along. So links go by id, and one that leads nowhere for players is only its words.
  let names=null; const told=t=>typeof t==='string'&&t.includes('[[')?t.replace(/\[\[([^\[\]|]+)(?:\|([^\[\]]*))?\]\]/g,(m,name,words)=>{ names=names||new Names(byId); const q=names.find(name,words,i=>there.has(i.id)&&!i.gp), say=linkWords(name,words); return q?`[[#${idFor(q.id)}|${say||(aliasOf(q)||q).n}]]`:say; }):t;
  const items=kept.map(real=>{ const i=faceOf(real), o={}; if(i.gp){ for(const k of ['id','k','p','o','pr','c','c2','s','w','h','bf','rf','rl','gl','kp','us','uv','dk']) if(i[k]!==undefined) o[k]=i[k]; return o; } // a secret place is just a building to them
    for(const k in i) if(SHARED.has(k)) o[k]=i[k];
    if(face.has(i.id))o.id=idFor(i.id);
    for(const k of ['r','pn','ad','at']) if(o[k]) o[k]=told(o[k]);
    if(i.by&&i.by.split('|').every(q=>q[0]==='~'||!byId.has(q)||there.has(q))) o.by=i.by;
    if(i.bj) o.bj=Object.fromEntries(Object.entries(i.bj).filter(([k])=>!byId.has(k)||there.has(k)));
    if(i.ses&&there.has(i.ses)) o.ses=i.ses;
    const lk=(i.lk||[]).filter(l=>!l.gm&&there.has(l.t)&&tieOpen_(real,byId.get(l.t))).map(l=>l.r?{t:idFor(l.t),r:told(l.r)}:{t:idFor(l.t)}); if(lk.length) o.lk=lk;
    const form=sheets[isDist(i.k)?i.k:'place']||[], sh={}; for(const f of form) if(i.sh&&i.sh[f.id]) sh[f.id]=told(i.sh[f.id]); if(Object.keys(sh).length) o.sh=sh;
    const tg={}; for(const f in i.tg||{}) if(choices.has(f)&&choices.get(f).has(i.tg[f].v)) tg[f]={v:i.tg[f].v}; if(Object.keys(tg).length) o.tg=tg;
    return o; });
  const m={name:meta.name,ground:meta.ground,units:meta.units,filters,sheets,words:meta.words||{}}; for(const k of ['join','shore','num']) if(meta[k]) m[k]=meta[k];
  return {meta:m,items,real:new Map([...face].map(([id,a])=>[a.i,id])),faces:new Map([...face.values()].filter(a=>a.p).map(a=>[a.i,a.p]))};
}
/* Puts the alter egos' portraits into that copy. The real person's portrait is never on the map, so it can't end up here. get: a portrait by its id */
async function withFaces(copy, get){ if(get) await Promise.all(copy.items.filter(i=>copy.faces.has(i.id)).map(async i=>{ const p=await get(copy.faces.get(i.id)); if(p) i.im=p; })); return copy; }
/* everything a player could read about one item of that copy */
function playerText(i, sheets){ const form=sheets[isDist(i.k)?i.k:'place']||[]; return [i.r,i.ad,i.pn,...form.map(f=>i.sh&&i.sh[f.id]&&f.n+': '+i.sh[f.id])].filter(Boolean).map(plainOf); }

/* Items as columns, with each point as a step from the last: about two thirds the size. */
function packItems(items){
  const cols={}; items.forEach((i,n)=>{ for(const k in i){ const c=cols[k]=cols[k]||[[],[]]; let v=i[k]; if(k==='p'){ let x=0,y=0; v=v.flatMap(q=>{ const a=Math.round(q[0]*10),b=Math.round(q[1]*10),r=[a-x,b-y]; x=a; y=b; return r; }); } c[0].push(n); c[1].push(v); } });
  for(const k in cols){ let was=0; cols[k][0]=cols[k][0].length===items.length?0:cols[k][0].map(n=>{ const d=n-was; was=n; return d; }); } return {n:items.length,cols}; }
function unpackItems({n,cols}){
  const out=Array.from({length:n},()=>({})); for(const k in cols){ let at=0; const [rows,vals]=cols[k]; vals.forEach((v,j)=>{ at=rows?at+rows[j]:j; if(k==='p'){ let x=0,y=0; const p=[]; for(let q=0;q<v.length;q+=2){ x+=v[q]; y+=v[q+1]; p.push([x/10,y/10]); } v=p; } out[at][k]=v; }); } return out; }

async function squeeze(text){ const b=new Uint8Array(await new Response(new Blob([text]).stream().pipeThrough(new CompressionStream('gzip'))).arrayBuffer()); let s=''; for(let i=0;i<b.length;i+=32768) s+=String.fromCharCode(...b.subarray(i,i+32768)); return btoa(s).replace(/.{160}/g,'$&\n'); }

/* The page's own bare frame, taken before the app fills it in. */
const SHELL=[...document.querySelectorAll('header,main,#sheet,input[type=file]')].map(e=>e.outerHTML).join('\n');
let appText=null;
/* what only the helpers beside the page run */
const HELPERS=['js/paint.js','js/layout.js'];
/* A copy opened from disk can't read its own files, so it takes them from js/source.js, which holds the same text. */
const sourceFile=()=>new Promise((ok,no)=>{ const s=document.createElement('script'); s.src='js/source.js'; s.onload=()=>{ s.remove(); const q=window.APP_SOURCE; delete window.APP_SOURCE; q?ok(q):no(new Error('js/source.js is empty')); }; s.onerror=()=>{ s.remove(); no(new Error('js/source.js is missing')); }; document.head.append(s); });
/* the copy for Google Sites gets its code from here; the one on this site is only the city */
async function appCode(){ if(appText) return appText; if(location.protocol==='file:') return appText=await sourceFile(); const get=async u=>{ const r=await fetch(u); if(!r.ok) throw new Error(u); return r.text(); }, files=[...document.querySelectorAll('script[src^="js/"]:not([type=module])')].map(s=>s.getAttribute('src').replace(/\?.*/,'')).filter(s=>s!=='js/sample.js');
  const all=[...files,...HELPERS], [css,...js]=await Promise.all([get('style.css'),...all.map(get)]); return appText={css,files:Object.fromEntries(all.map((f,i)=>[f,js[i]]))}; }

/* view: [x, y, width, height] in metres to open on, or null for the whole city */
async function playerPage(copy, view){
  const {css,files}=await appCode(), esc=s=>String(s).replace(/[&<>"]/g,c=>'&#'+c.charCodeAt(0)+';'), fonts=document.querySelector('link[href*="fonts.googleapis"]');
  const pack=await squeeze(JSON.stringify({city:{meta:copy.meta,view,...packItems(copy.items)},files}));
  return `<!DOCTYPE html>
<html lang="en">
<head>
<meta charset="utf-8">
<title>${esc(copy.meta.name)}</title>
<meta name="viewport" content="width=device-width,initial-scale=1">
${fonts?`<link rel="stylesheet" href="${esc(fonts.getAttribute('href'))}">`:''}
<style>
${css}
</style>
</head>
<body class="viewer">
${SHELL}
<p id="opening" style="position:fixed;inset:0;margin:0;display:grid;place-items:center;background:#0b1113;color:#e6e2d6;z-index:9;text-align:center;padding:20px">Opening the map…</p>
<script type="text/plain" id="pack">
${pack}
</script>
<script>
(async()=>{ const say=document.getElementById('opening');
  try{ const raw=atob(document.getElementById('pack').textContent.replace(/\\s+/g,'')), bytes=Uint8Array.from(raw,c=>c.charCodeAt(0));
    const d=JSON.parse(await new Response(new Blob([bytes]).stream().pipeThrough(new DecompressionStream('gzip'))).text());
    document.body.classList.add('viewer'); window.PLAYERMAP=d.city; d.city.code=d.files; const s=document.createElement('script'); s.textContent=Object.keys(d.files).filter(f=>!${JSON.stringify(HELPERS)}.includes(f)).map(f=>d.files[f]).join('\\n;\\n'); document.body.append(s);
    if(window.PLAYERMAP.ready) say.remove(); else throw 0;
  }catch(e){ say.textContent='This map needs a newer browser. Try an up-to-date Chrome, Edge, Firefox or Safari.'; } })();
</script>
</body>
</html>`;
}
