/* Saving. Each city is a document maps/<id> (name and settings) plus up to 32
   "parts" that hold its items. An item's id starts with the letter of its part,
   so an edit rewrites one small part, not the whole city.
   Edits also sit in this browser until the save is confirmed. */
'use strict';

const PARTS = '0123456789abcdefghijklmnopqrstuv';
const local = { get(k){ try{ return JSON.parse(localStorage.getItem(k)); }catch(e){ return null; } }, set(k,v){ try{ v==null?localStorage.removeItem(k):localStorage.setItem(k,JSON.stringify(v)); return true; }catch(e){ return false; } } };

/* Stand-in used when the page is opened as a plain file, outside Claude. */
function browserDb(){
  const pre='cityfile:', subs=[]; const snap=(path)=>{ const d=local.get(pre+path); return {id:path.split('/').pop(),exists:!!d,data:()=>d||undefined,metadata:{fromCache:false}}; };
  const list=(c)=>{ const out=[]; for(let i=0;i<localStorage.length;i++){ const k=localStorage.key(i); if(k.startsWith(pre+c+'/')&&!k.slice(pre.length+c.length+1).includes('/')) out.push(snap(k.slice(pre.length))); } return {docs:out,metadata:{fromCache:false}}; };
  const ping=()=>subs.forEach(s=>s.f(list(s.c)));
  return { doc:p=>({ get:async()=>snap(p), set:async d=>{ if(!local.set(pre+p,d)) throw {code:'quota_exceeded'}; ping(); }, delete:async()=>{ local.set(pre+p,null); ping(); } }),
    collection:c=>({ onSnapshot(f){ const s={c,f}; subs.push(s); setTimeout(()=>f(list(c))); return ()=>subs.splice(subs.indexOf(s),1); } }) };
}

/* The same item, whatever order its fields are in. */
const alike=(a,b)=>{ if(a===b) return true; if(!a||!b) return false; const k=Object.keys(a); return k.length===Object.keys(b).length&&k.every(q=>a[q]===b[q]||JSON.stringify(a[q])===JSON.stringify(b[q])); };

class Store {
  constructor(on){ this.on=on; this.db=null; this.maps=[]; this.id=null; this.ready=false; this.remote={}; this.dirty=new Map(); this.saving=false; this.items=new Map(); this.metaDirty=false; this.hold=false; }

  async start(){
    this.on.status('loading'); const slow=setTimeout(()=>this.on.status('slow'),10000);
    if(window.METRO){ this.where='cloud'; this.db=window.METRO.db; } else if(window.claude&&window.claude.use){ this.where='cloud'; try{ this.db=await window.claude.use('db'); }catch(e){} } else { this.where='browser'; this.db=browserDb(); }
    if(!this.db){ clearTimeout(slow); this.where='none'; this.on.status('lost'); this.on.maps([],true); return; }
    let first=true;
    this.db.collection('maps').onSnapshot(s=>{ const sure=!s.metadata.fromCache; if(!sure&&first) return; clearTimeout(slow);
      this.maps=s.docs.map(d=>({id:d.id,...d.data()})).sort((a,b)=>(b.updated||0)-(a.updated||0)); if(first) this.on.status(''); this.on.maps(this.maps,first); first=false; },
      ()=>{ clearTimeout(slow); this.where='none'; this.on.status('lost'); if(first) this.on.maps([],true); });
  }

  /* Open a saved city. on.open fires once everything has truly arrived. */
  open(id){
    this.close(); this.id=id; this.ready=false; this.items=new Map(); this.remote={}; this.dirty=new Map(); this.on.status('loading');
    const slow=setTimeout(()=>this.on.status('slow'),10000);
    this.off=this.db.collection('maps/'+id+'/parts').onSnapshot(s=>{
      if(this.id!==id) return; if(!this.ready&&s.metadata.fromCache) return;
      const changed=[], seen=new Set();
      for(const d of s.docs){ const now=d.data().items||{}, was=this.remote[d.id]||{}; seen.add(d.id);
        if(now===was) continue; this.remote[d.id]=now;
        for(const k in now) if(!this.dirty.has(k)&&(!this.items.has(k)||(now[k]!==was[k]&&!alike(now[k],this.items.get(k))))) changed.push([k,now[k]]);
        for(const k in was) if(!(k in now)&&!this.dirty.has(k)&&this.items.has(k)) changed.push([k,null]); }
      if(!this.ready){ clearTimeout(slow); this.ready=true; for(const [k,v] of changed) if(v) this.items.set(k,v);
        const kept=local.get('unsaved:'+id); if(kept){ for(const k in kept){ kept[k]?this.items.set(k,kept[k]):this.items.delete(k); this.dirty.set(k,kept[k]||null); } }
        this.on.status('saved'); this.on.open(id); if(this.dirty.size) this.later(); }
      else if(changed.length) this.on.remote(changed);
    },()=>{ clearTimeout(slow); this.on.status('lost'); });
  }
  close(){ this.off&&this.off(); this.off=null; }

  /* A part with room in it, for new items. */
  sizes(){ const size={}; for(const p of PARTS) size[p]=0; for(const [k,v] of this.items) size[k[0]]+=Store.weigh(v); return size; }
  static weigh(v){ return 150+(v.p?v.p.length*18:0)+(v.notes?v.notes.length*2:0)+(v.pn?v.pn.length*2:0)+(v.lk?v.lk.length*60:0)+(v.sh?JSON.stringify(v.sh).length*1.2:0); }
  static emptiest(size){ let b='0'; for(const p of PARTS) if(size[p]<size[b]) b=p; return b; }
  room(){ const size=this.sizes(); if(this._r&&size[this._r]<60000) return this._r; return this._r=Store.emptiest(size); }
  /* ids for many new items at once, spread so that no part outgrows what one save can hold */
  newIds(list){ const size=this.sizes(); let p=Store.emptiest(size), run=0; return list.map(v=>{ const w=Store.weigh(v); if(run+w>40000){ p=Store.emptiest(size); run=0; } run+=w; size[p]+=w; return this.newId(p); }); }
  newId(part){ return part+Date.now().toString(36).slice(-5)+Math.random().toString(36).slice(2,8); }

  /* hold: changes are only being tried out, so nothing is written, here or in the cloud, until release */
  release(){ if(!this.hold) return; this.hold=false; if(this.dirty.size) this.changed([]); else if(this.metaDirty) this.later(); }
  changed(ids){ for(const id of ids) this.dirty.set(id,this.items.get(id)||null); if(this.hold) return; if(!this.id||!this.db) return; local.set('unsaved:'+this.id,Object.fromEntries(this.dirty)); this.later(); }
  meta(m){ this.metaNow=m; this.metaDirty=true; if(this.id&&this.db) this.later(); }
  later(ms=900){ if(this.hold) return; this.on.status('saving'); clearTimeout(this.t); this.t=setTimeout(()=>this.save(),ms); }

  async save(){ if(this.hold) return;
    if(this.saving){ this.again=true; return; } if(!this.id||!this.db||!this.ready) return;
    this.saving=true; this.again=false; const id=this.id; clearTimeout(this.t);
    try{
      const parts={}; for(const [k,v] of this.dirty) (parts[k[0]]=parts[k[0]]||[]).push([k,v]);
      for(const p in parts){ const was=this.remote[p]||{}; let items;
        if(this.db.patch) items=await this.db.patch(id,p,parts[p].map(([k,v])=>[k,v,was[k]||null])); // someone else may be writing the same part
        else { items={...was}; for(const [k,v] of parts[p]) v?items[k]=v:delete items[k]; await this.db.doc('maps/'+id+'/parts/'+p).set({items}); } if(this.id!==id) return; this.remote[p]=items;
        for(const [k,v] of parts[p]) if(this.dirty.get(k)===v) this.dirty.delete(k);
        local.set('unsaved:'+id,this.dirty.size?Object.fromEntries(this.dirty):null); }
      if(this.metaNow&&(this.metaDirty||Object.keys(parts).length&&!this.db.patch)){ this.metaDirty=false; this.mine=Date.now(); await this.db.doc('maps/'+id).set({...this.metaNow,updated:this.mine}); }
      this.wait=0; if(!this.dirty.size&&!this.metaDirty) this.on.status('saved'); else this.again=true;
    }catch(e){ this.wait=Math.min(60000,(this.wait||3000)*2); this.on.status(e&&e.code==='quota_exceeded'?'full':e&&e.code==='resource-exhausted'?'spent':e&&['revoked','not_granted','permission-denied'].includes(e.code)?'lost':'retry'); if(this.id===id) this.t=setTimeout(()=>this.save(),this.wait); }
    finally{ this.saving=false; if(this.again) this.later(200); }
  }

  /* Write a whole new city, then the entry that makes it show in the list. */
  async create(meta, items){
    const id='c'+Date.now().toString(36), parts={}; for(const it of items) (parts[it.id[0]]=parts[it.id[0]]||{})[it.id]=it;
    if(this.db.fill) await this.db.fill(id,parts); else for(const p in parts) await this.db.doc('maps/'+id+'/parts/'+p).set({items:parts[p]});
    await this.db.doc('maps/'+id).set({...meta,updated:Date.now()}); return id;
  }
  async rename(id,name){ const s=await this.db.doc('maps/'+id).get(); if(!s.exists) throw 0; await this.db.doc('maps/'+id).set({...s.data(),name}); }
  /* A full copy of one city, including edits that haven't finished saving. */
  async copy(id){
    const from=this.maps.find(m=>m.id===id)||{}, here=id===this.id&&this.ready, {id:_,updated,...saved}=from, meta=here&&this.metaNow&&this.metaDirty?this.metaNow:saved; let items;
    if(here) items=[...this.items.values()]; else { const all={}; for(const d of await Promise.all([...PARTS].map(p=>this.db.doc('maps/'+id+'/parts/'+p).get()))) if(d.exists) Object.assign(all,d.data().items); const kept=local.get('unsaved:'+id)||{}; for(const k in kept) kept[k]?all[k]=kept[k]:delete all[k]; items=Object.values(all); }
    const names=new Set(this.maps.map(m=>m.name)), base=String(meta.name||'Untitled city').replace(/ copy( \d+)?$/,'').slice(0,68); let name=base+' copy'; for(let n=2;names.has(name);n++) name=base+' copy '+n;
    const next={...meta,name}, made=await this.create(next,items); if(!this.maps.some(m=>m.id===made)) this.maps=[{id:made,...next,updated:Date.now()},...this.maps]; return {id:made,name};
  }
  async remove(id){ await this.db.doc('maps/'+id).delete(); for(const p of PARTS) await this.db.doc('maps/'+id+'/parts/'+p).delete().catch(()=>{}); local.set('unsaved:'+id,null); }
  /* Split items over parts when they come from a file or the sample. */
  static deal(list){
    // items that already fit keep their ids: suggested buildings are worked out from those, so a city opened from a file looks as it did
    const got=new Set(), sum={}; if(list.every(it=>{ const id=it.id; if(typeof id!=='string'||!/^[0-9a-v][\w-]{1,30}$/.test(id)||got.has(id)) return false; got.add(id); return (sum[id[0]]=(sum[id[0]]||0)+Store.weigh(it))<120000; })) return list;
    let i=0,n=0; const map={}; const out=list.map(it=>{ const w=Store.weigh(it); if(n+w>45000&&i<31){i++;n=0;} n+=w; const id=PARTS[i]+'x'+hashStr(it.id+'').toString(36)+map_n++; map[it.id]=id; return {...it,id}; }); for(const o of out){ if(o.by) o.by=o.by[0]==='~'?o.by.split('|').map(q=>map[q]||q).join('|'):map[o.by]||undefined; if(o.bj) o.bj=Object.fromEntries(Object.entries(o.bj).map(([k,v])=>[map[k]||k,v])); if(o.lk) o.lk=o.lk.map(l=>({...l,t:map[l.t]||l.t})); if(o.ae&&o.ae.show) o.ae={...o.ae,show:o.ae.show.map(q=>map[q]||q)}; if(o.ses) o.ses=map[o.ses]||o.ses; } for(const o of out) if(!o.by) delete o.by; return out; }
}
let map_n=0;
