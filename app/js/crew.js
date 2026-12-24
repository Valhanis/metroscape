/* Hands the working out of buildings to helpers that run beside the page
   (layout.js). Where none can be had, as in a copy opened from disk, the map
   does that work itself, a little at a time. */
'use strict';

const _steps=['moveTo','lineTo','closePath','arc','ellipse','rect','quadraticCurveTo','bezierCurveTo'], _nums=[2,2,0,5,7,4,4,6];
function readPath(a){ const P=new Path2D(); for(let i=0;i<a.length;){ const k=a[i++]; switch(k){ case 0: P.moveTo(a[i],a[i+1]); break; case 1: P.lineTo(a[i],a[i+1]); break; case 2: P.closePath(); break; default: P[_steps[k]](...a.subarray(i,i+_nums[k])); } i+=_nums[k]; } return P; }
/* a piece of ground as it came from a helper, made ready to draw the first time it is in view */
function readyPiece(D){ if(!D.base.map) return D; const P=l=>l.map(([k,a])=>[k,readPath(a)]); D.base=new Map(P(D.base)); D.fills=new Map(P(D.fills)); D.q=Object.fromEntries(P(D.q)); return D; }

class Crew {
  constructor(take){ this.take=take; this.team=[]; this.wants=new Map(); this.sent=new Map(); this.known=new Map(); this.ground=null; this.stale=true; this.n=0; this.fresh=0; this.off=true;
    const code=typeof window!=='undefined'&&window.PLAYERMAP&&window.PLAYERMAP.code; if(code){ if(typeof Worker!=='undefined') this.byText(code); return; }
    const tag=typeof document!=='undefined'&&[...document.scripts].find(s=>/(^|\/)js\/crew\.js/.test(s.getAttribute('src')||'')); if(!tag||location.protocol==='file:'||typeof Worker==='undefined') return;
    this.dir=tag.src.replace(/crew\.js.*$/,''); const v=new URL(tag.src).search; this.hire(()=>new Worker(this.dir+'layout.js'+v),()=>this.byText()); }
  /* some places only let a page run helpers that it wrote itself */
  async byText(code){ try{ const get=async f=>{ if(code) return code['js/'+f]; const r=await fetch(this.dir+f); if(!r.ok) throw 0; return r.text(); }, own=await get('layout.js'), files=own.match(/importScripts\(([^)]*)\)/)[1].match(/[\w.]+\.js/g), all=await Promise.all(files.map(get)), cut=own.indexOf('if(!self.LAYOUT_READY)');
      const url=URL.createObjectURL(new Blob([own.slice(0,cut),'self.LAYOUT_READY=1;\n',all.join('\n;\n'),'\n',own.slice(cut)],{type:'text/javascript'})); this.hire(()=>new Worker(url),()=>{}); }catch(e){} }
  /* one to begin with; more, up to three, once the first has shown that it works */
  hire(make,fail){ let up=false, w; const no=()=>{ if(up) return this.quit(); up=true; clearTimeout(late); if(w) w.terminate(); fail(); }, late=setTimeout(no,8000);
    try{ w=make(); }catch(e){ no(); return; }
    const join=w=>{ const q={w,load:0}; w.onmessage=e=>this.got(q,e.data); w.onerror=()=>this.quit(); this.known.clear(); this.stale=true; for(const o of this.team) o.fresh=false; this.team.push(q); this.off=false; };
    w.onerror=e=>{ e.preventDefault&&e.preventDefault(); no(); }; w.onmessage=e=>{ if(!e.data.up) return; up=true; clearTimeout(late); join(w); for(let n=Math.min(3,Math.floor((navigator.hardwareConcurrency||2)/2));n>1;n--){ const b=make(); b.onerror=()=>b.terminate(); b.onmessage=e=>e.data.up&&!this.over&&join(b); } }; }
  quit(){ this.over=true; this.off=true; for(const q of this.team) q.w.terminate(); this.team=[]; this.wants.clear(); this.sent.clear(); }
  got(q,d){ if(d.up) return; q.load--; if(this.sent.get(d.id)===d.n){ this.sent.delete(d.id); if(d.bad){ console.warn(d.bad); this.quit(); return; } this.fresh++; this.take(d); } if(this.items) this.pump(this.items,this.on); }
  /* these are no longer as they were when asked for */
  forget(test){ this.stale=true; for(const l of [this.sent,this.wants]) for(const id of l.keys()) if(test(id)) l.delete(id); }
  ask(it,what,eye){ if(this.sent.has(it.id)) return; const b=box(it); this.wants.set(it.id,{...what,at:performance.now(),d:Math.abs((b[0]+b[2])/2-eye.x)+Math.abs((b[1]+b[3])/2-eye.y)+(what.site?400:0)}); }
  tell(items,ground){ const K=this.known, set=[], gone=[]; for(const it of items.values()) if(K.get(it.id)!==it){ set.push(it); K.set(it.id,it); } if(K.size!==items.size) for(const id of K.keys()) if(!items.has(id)){ gone.push(id); K.delete(id); } this.stale=false; if(set.length||gone.length||ground!==this.ground){ this.ground=ground; for(const q of this.team) q.w.postMessage({items:set,gone,ground}); } }
  /* give out what is asked for, nearest first; whatever nobody asked for lately has gone out of sight */
  pump(items,ground){ this.items=items; this.on=ground; if(this.off||!this.wants.size) return; const free=this.team.filter(q=>q.load<4); if(!free.length) return;
    const now=performance.now(), L=[...this.wants].filter(([id,q])=>now-q.at<900||(this.wants.delete(id),false)).sort((a,b)=>b[1].d-a[1].d); if(!L.length) return; if(this.stale||L.some(([id])=>!this.known.has(id))) this.tell(items,ground);
    while(L.length){ const q=free.reduce((a,b)=>b.load<a.load?b:a); if(q.load>=8) break; const jobs=[]; while(L.length&&jobs.length<2){ const [id,w]=L.pop(), n=++this.n; this.wants.delete(id); this.sent.set(id,n); jobs.push({id,n,site:w.site,trees:w.trees,dress:w.dress}); if(w.site) break; } q.load+=jobs.length; q.w.postMessage({jobs}); } }
}
