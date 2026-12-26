/* Whole sites that fill the middle of large blocks. An area with
     si  what fills its blocks ('' only buildings along the streets)
     sf  how full they are, percent (70)     sm  {kind of plot: share of its usual number, percent}     sc  '' working, 'worn' run-down, 'dead' abandoned
   Everything is worked out from the streets around each block, so it follows when they change. */
'use strict';

const SITE_STATE={'':'Working', worn:'Run-down', dead:'Abandoned'};
const SITE_C=4; // size of the squares used to find free ground, metres

const siteKind = a => (a.k==='hood'||a.k==='district') && !!SITES[a.si] && !!a.fab && a.fab!=='same' && !(FABRICS[a.fab]||{}).none && !a.un;
function polysMeet(a,b){ if(!boxHit(boxOf(a),boxOf(b),0)) return false; if(inPoly(a[0][0],a[0][1],b)||inPoly(b[0][0],b[0][1],a)) return true; const o=(p,q,r)=>(q[0]-p[0])*(r[1]-p[1])-(q[1]-p[1])*(r[0]-p[0]);
  for(let i=0,j=a.length-1;i<a.length;j=i++) for(let k=0,l=b.length-1;k<b.length;l=k++) if(o(a[j],a[i],b[k])*o(a[j],a[i],b[l])<0&&o(b[l],b[k],a[j])*o(b[l],b[k],a[i])<0) return true; return false; }

/* the outline of a set of squares, as rings with their steps smoothed out */
function ringsOf(has,nx,x0,y0,[i0,j0,i1,j1]){ const C=SITE_C, next=new Map(), key=(i,j)=>j*(nx+1)+i, add=(a,b)=>{ const l=next.get(a); l?l.push(b):next.set(a,[b]); };
  for(let j=j0;j<=j1;j++) for(let i=i0;i<=i1;i++) if(has(i,j)){ if(!has(i,j-1)) add(key(i,j),key(i+1,j)); if(!has(i+1,j)) add(key(i+1,j),key(i+1,j+1)); if(!has(i,j+1)) add(key(i+1,j+1),key(i,j+1)); if(!has(i-1,j)) add(key(i,j+1),key(i,j)); }
  const out=[]; for(const a of next.keys()) while((next.get(a)||[]).length){ const r=[]; let k=a; do{ r.push(k); const l=next.get(k); if(!l||!l.length) break; k=l.pop(); } while(k!==a); if(r.length<6) continue; const p=r.map(k=>[x0+(k%(nx+1))*C,y0+Math.floor(k/(nx+1))*C]);
      let far=0,fd=0; p.forEach((q,i)=>{ const d=dist(q,p[0]); if(d>fd){ fd=d; far=i; } });
      const thin=(l)=>{ const keep=new Set([0,l.length-1]), st=[[0,l.length-1]]; while(st.length){ const [u,v]=st.pop(); let m=-1,md=C*.95; for(let i=u+1;i<v;i++){ const d=segDist(l[i][0],l[i][1],l[u][0],l[u][1],l[v][0],l[v][1]); if(d>md){ md=d; m=i; } } if(m>0){ keep.add(m); st.push([u,m],[m,v]); } } return l.filter((_,i)=>keep.has(i)); };
      out.push([...thin(p.slice(0,far+1)),...thin([...p.slice(far),p[0]]).slice(1,-1)]); }
  return out; }

const bigOne=b=>!b.void&&Math.abs(area(path(b)))>2000;
const siteOf=(area,look)=>{ const j=siteJob(area,look); j.run(Infinity); return j.S; };
/* Works out one area. The blocks are cut up at once; its plots can be laid out a few at a time: first: the part to begin with. run(until) stops at that moment and says whether all is done. */
function siteJob(area,look,first){ const C=SITE_C, b=box(area), x0=b[0]-C, y0=b[1]-C, nx=Math.ceil((b[2]-b[0])/C)+2, ny=Math.ceil((b[3]-b[1])/C)+2, N=nx*ny, S={id:area.id,box:b,blocks:[],parts:[],mouths:[]}; if(N>1.6e7) return {S,run:()=>true};
  let all=null, n=0; const start=(function*(){
  const cx=i=>x0+(i+.5)*C, cy=j=>y0+(j+.5)*C, open=new Uint8Array(N), room=new Float32Array(N).fill(60), rail=[];
  /* open: ground of this area with no street on it. room: metres to spare before a building is too close to something. */
  const fill=(p,m,f)=>{ const q=boxOf(p); for(let j=Math.max(0,Math.floor((q[1]-y0)/C));j<Math.min(ny,Math.ceil((q[3]-y0)/C)+1);j++){ const y=cy(j), X=[]; for(let i=0,k=p.length-1;i<p.length;k=i++) if(p[i][1]>y!==p[k][1]>y) X.push(p[k][0]+(y-p[k][1])/(p[i][1]-p[k][1])*(p[i][0]-p[k][0])); X.sort((a,b)=>a-b); for(let n=0;n+1<X.length;n+=2) for(let i=Math.max(0,Math.ceil((X[n]-x0)/C-.5));i<Math.min(nx,(X[n+1]-x0)/C-.5);i++) f(j*nx+i); }
    if(m) for(let i=0,k=p.length-1;i<p.length;k=i++) line(p[k][0],p[k][1],p[i][0],p[i][1],m,(c,d)=>f(c,d)); };
  const line=(ax,ay,bx,by,r,f)=>{ for(let j=Math.max(0,Math.floor((Math.min(ay,by)-r-y0)/C));j<=Math.min(ny-1,Math.floor((Math.max(ay,by)+r-y0)/C));j++) for(let i=Math.max(0,Math.floor((Math.min(ax,bx)-r-x0)/C));i<=Math.min(nx-1,Math.floor((Math.max(ax,bx)+r-x0)/C));i++){ const d=segDist(cx(i),cy(j),ax,ay,bx,by); if(d<=r) f(j*nx+i,d); } };
  const edge=path(area); fill(edge,0,c=>{ open[c]=1; });
  const shut=p=>fill(p,6,(c,d)=>{ if(d===undefined){ open[c]=0; room[c]=-1; } else room[c]=Math.min(room[c],d-5); });
  const at=look.hoods.indexOf(area); look.hoods.forEach((h,i)=>{ if(i>at&&h!==area&&(area.k==='district'||h.fab&&h.fab!=='same')&&boxHit(box(h),b,0)) fill(path(h),0,c=>{ open[c]=0; }); });
  for(const q of look.parks) if(boxHit(box(q),b,10)) shut(path(q));
  const segs=look.around((b[0]+b[2])/2,(b[1]+b[3])/2,Math.max(b[2]-b[0],b[3]-b[1])/2+40), streets=[];
  let turn=0; for(const g of segs){ if(++turn%150===0) yield; const q=g[4]; if(q.st==='tunnel') continue; const road=isRoad(q.k)&&!q.st, h=q.hw; if(road) streets.push(g); line(g[0],g[1],g[2],g[3],h+26,(c,d)=>{ d-=h; if(road&&d<.8) open[c]=0; room[c]=Math.min(room[c],d-(road?5.5:q.k==='rail'?6:4)); }); if(q.k==='rail') rail.push(g); }
  for(const q of look.dug) if(boxHit(q.b,b,10)) fill(q.p,4,(c,d)=>{ room[c]=Math.min(room[c],d===undefined?-1:d-3); }); // the way down into a tunnel
  const held=look.blds.filter(q=>boxHit(box(q),b,8)&&!(FORMS[q.bf]||{}).boat);
  if(look.terrain.some(t=>boxHit(box(t),b,30))) for(let j=0;j<ny;j++){ if(j%40===39) yield; for(let i=0;i<nx;i++){ const c=j*nx+i; if(open[c]&&look.wet(cx(i),cy(j))){ open[c]=0; line(cx(i),cy(j),cx(i),cy(j),9,(k)=>{ room[k]=Math.min(room[k],0); }); room[c]=-1; } } }
  for(let i=0,k=edge.length-1;i<edge.length;k=i++) line(edge[k][0],edge[k][1],edge[i][0],edge[i][1],6,(c,d)=>{ room[c]=Math.min(room[c],d-4); });
  /* the blocks: joined-up open ground */
  const of=new Int32Array(N).fill(-1), blocks=[]; for(let c=0;c<N;c++){ if(c%400000===399999) yield; if(!open[c]||of[c]>=0) continue; const n=blocks.length, l=[c]; of[c]=n; for(let t=0;t<l.length;t++){ const q=l[t], i=q%nx; for(const k of [i?q-1:-1,i<nx-1?q+1:-1,q-nx,q+nx]) if(k>=0&&k<N&&open[k]&&of[k]<0){ of[k]=n; l.push(k); } } blocks.push({l,turn:new Float64Array(36),sum:new Float64Array(36)}); }
  for(const g of streets){ const L=Math.hypot(g[2]-g[0],g[3]-g[1]); if(L<2) continue; const ux=(g[2]-g[0])/L, uy=(g[3]-g[1])/L, a=((Math.atan2(uy,ux)*180/Math.PI)%90+90)%90, m=[(g[0]+g[2])/2,(g[1]+g[3])/2]; for(const e of [1,-1]){ const o=(g[4].hw+7)*e, i=Math.floor((m[0]-uy*o-x0)/C), j=Math.floor((m[1]+ux*o-y0)/C); if(i<0||j<0||i>=nx||j>=ny) continue; const B=blocks[of[j*nx+i]]; if(B){ const k=Math.floor(a/2.5)%36; B.turn[k]+=L; B.sum[k]+=L*a; } } }
  yield; const Q=SITES[area.si], list=[]; for(const B of blocks) if(B.l.length*C*C>1500){ yield; list.push(...siteBlock(S,area,B,{nx,ny,x0,y0,of,n:blocks.indexOf(B),room,rail,held,edge,look})); }
  /* one plot holds the main building: the one where such a building of yours stands, or else the largest */
  if(Q.top&&(area.sm||{})[Q.top]!==0&&list.length){ const mine=held.filter(h=>h.bf===Q.star).map(h=>centroid(path(h))), has=q=>mine.some(c=>{ const x=c[0]-q.K.o[0], y=c[1]-q.K.o[1], u=x*Math.cos(q.K.ang)+y*Math.sin(q.K.ang)-q.U0, v=y*Math.cos(q.K.ang)-x*Math.sin(q.K.ang)-q.V0; return u>q.P.i0*C&&u<q.P.i1*C&&v>q.P.j0*C&&v<q.P.j1*C; }); (list.find(has)||list.reduce((a,b)=>b.P.n>a.P.n?b:a)).P.top=1; }
  for(const k in Q.few||{}){ const [ha,least]=Q.few[k], n=Math.floor(list.reduce((a,q)=>a+q.P.n,0)*C*C/1e4/ha*((area.sm||{})[k]??100)/100+.15), at=q=>hash2(Math.round(q.P.p[0]/30),Math.round(q.P.p[1]/30),hashStr(area.id)+k.length);
    list.filter(q=>!q.P.top&&q.P.n*C*C>=least).sort((a,b)=>at(a)-at(b)).slice(0,n).forEach(q=>{ q.P.set=k; }); }
  for(const q of list){ const r=Math.max(q.P.w,q.P.h)/2+50; q.P.sea=[0,0]; for(let i=0;i<16;i++){ const c=Math.cos(i*Math.PI/8), s=Math.sin(i*Math.PI/8); if(look.wet(q.P.p[0]+r*c,q.P.p[1]+r*s)){ q.P.sea[0]+=c; q.P.sea[1]+=s; if(i%2===0) q.P.shore=true; } } }
  if(first){ const seen=q=>boxHit([q.P.p[0],q.P.p[1],q.P.p[0],q.P.p[1]],first,150)?0:1; list.sort((a,b)=>seen(a)-seen(b)); } // what is on screen comes first
  all=list; })();
  return {S,run(until){ while(!all){ start.next(); if(!all&&performance.now()>until) return false; } while(n<all.length){ const q=all[n++]; sitePlot(S,q.K,q.P,q); q.K.shapes=q.K.bay=null; if(performance.now()>until) break; } return n>=all.length; }}; }

/* one block: cut it into plots with drives between, then lay each plot out */
function siteBlock(S,area,B,G){ const C=SITE_C, Q=SITES[area.si], Z=Q.cut||[150,230,3.2], {nx,ny,x0,y0,of,n:me,room,rail,held,edge,look}=G, state=area.sc||'', full=(area.sf??70)/100; let best=-1, a=0; for(let k=0;k<36;k++){ const p=(k+35)%36, q=(k+1)%36, w=B.turn[p]+B.turn[k]+B.turn[q]; if(w>best){ best=w; a=w?(B.sum[p]+B.sum[k]+B.sum[q]+(k===0?-90*B.turn[p]:0)+(k===35?90*B.turn[q]:0))/w:0; } }
  if(Q.aim) a=area.ang||0; // these face the way the area is turned
  const ang=a*Math.PI/180, cs=Math.cos(ang), sn=Math.sin(ang); let o=[0,0], span=[1e9,1e9,0,0]; for(const c of B.l){ const i=c%nx, j=Math.floor(c/nx); o[0]+=i; o[1]+=j; span=[Math.min(span[0],i),Math.min(span[1],j),Math.max(span[2],i),Math.max(span[3],j)]; } o=[x0+(o[0]/B.l.length+.5)*C,y0+(o[1]/B.l.length+.5)*C];
  const out=(u,v)=>[o[0]+u*cs-v*sn,o[1]+u*sn+v*cs], cell=(u,v)=>{ const p=out(u,v), i=Math.floor((p[0]-x0)/C), j=Math.floor((p[1]-y0)/C), c=j*nx+i; return i<0||j<0||i>=nx||j>=ny||of[c]!==me?-1:c; };
  let U0=1e9,V0=1e9,U1=-1e9,V1=-1e9; for(const c of B.l){ const x=x0+(c%nx+.5)*C-o[0], y=y0+(Math.floor(c/nx)+.5)*C-o[1], u=x*cs+y*sn, v=y*cs-x*sn; U0=Math.min(U0,u); U1=Math.max(U1,u); V0=Math.min(V0,v); V1=Math.max(V1,v); }
  U0-=C; V0-=C; const mx=Math.ceil((U1-U0)/C)+2, my=Math.ceil((V1-V0)/C)+2, map=new Int32Array(mx*my), taken=new Uint8Array(mx*my); for(let j=0;j<my;j++) for(let i=0;i<mx;i++) map[j*mx+i]=cell(U0+(i+.5)*C,V0+(j+.5)*C);
  const ok=(k)=>map[k]>=0&&room[map[k]]>=0&&!taken[k], K={o,ang,rl:rail.map(g=>[[g[0],g[1]],[g[2],g[3]]].map(([x,y])=>[(x-o[0])*cs+(y-o[1])*sn,(y-o[1])*cs-(x-o[0])*sn])),rings:[],plots:[],drives:[],knots:[],lots:[],aprons:[],spots:[],weeds:[],fences:[],walks:[],trees:[],site:Q}; { const has=(i,j)=>i>=0&&j>=0&&i<nx&&j<ny&&of[j*nx+i]===me; K.rings=ringsOf(has,nx,x0,y0,span).map(r=>r.map(p=>{ const x=p[0]-o[0],y=p[1]-o[1]; return [x*cs+y*sn,y*cs-x*sn]; })); }
  const seed=hashStr(area.id), plots=[];
  const cut=(i0,j0,i1,j1,deep)=>{ let a=i1,b=j1,c=i0,d=j0,n=0; for(let j=j0;j<j1;j++) for(let i=i0;i<i1;i++) if(map[j*mx+i]>=0){ n++; a=Math.min(a,i); c=Math.max(c,i+1); b=Math.min(b,j); d=Math.max(d,j+1); } if(n*C*C<700) return; const w=(c-a)*C, h=(d-b)*C, p=out(U0+(a+c)/2*C,V0+(b+d)/2*C), r=hash2(Math.round(p[0]/30),Math.round(p[1]/30),seed);
    const big=Z[0]+(Z[1]-Z[0])*r; if(deep<7&&(w>big||h>big*.85||w*h*.0001>Z[2])){ const f=.4+.2*hash2(Math.round(p[1]/30),Math.round(p[0]/30),seed+1); if(w>=h){ const m=a+Math.round((c-a)*f); K.drives.push([U0+m*C,V0+(b-2)*C,U0+m*C,V0+(d+2)*C]); cut(a,b,m-1,d,deep+1); cut(m+1,b,c,d,deep+1); } else { const m=b+Math.round((d-b)*f); K.drives.push([U0+(a-2)*C,V0+m*C,U0+(c+2)*C,V0+m*C]); cut(a,b,c,m-1,deep+1); cut(a,m+1,c,d,deep+1); } return; }
    plots.push({i0:a,j0:b,i1:c,j1:d,w,h,n,p}); };
  cut(0,0,mx,my,0);
  for(const d of K.drives){ const h=d[0]===d[2], z=[(d[0]+d[2])/2,(d[1]+d[3])/2], i0=Math.floor((Math.min(d[0],d[2])-U0)/C), i1=Math.floor((Math.max(d[0],d[2])-U0)/C), j0=Math.floor((Math.min(d[1],d[3])-V0)/C), j1=Math.floor((Math.max(d[1],d[3])-V0)/C); for(let j=Math.max(0,j0-(h?0:1));j<=Math.min(my-1,j1);j++) for(let i=Math.max(0,i0-(h?1:0));i<=Math.min(mx-1,i1);i++) taken[j*mx+i]=1; }
  // the ground kept free where drives open is the same wherever your own buildings stand, so that moving one never lays the plots out again
  const inside=(u,v)=>map[Math.floor((v-V0)/C)*mx+Math.floor((u-U0)/C)]>=0, hold=(u,v)=>{ for(const a of [-4,0,4]) for(const b of [-4,0,4]) taken[Math.floor((v+b-V0)/C)*mx+Math.floor((u+a-U0)/C)]=1; };
  { const spots=[], was=[...K.drives], say={blocked:false}; K.join=joinDrives(S,K,look,held,out,inside,(u,v)=>spots.push([u,v]),say); if(say.blocked) joinDrives({mouths:[]},{...K,drives:was,knots:[]},look,[],out,inside,hold,{}); else for(const q of spots) hold(...q); }
  S.blocks.push(K); return plots.map(P=>({K,P,Q,area,U0,V0,mx,my,map,taken,ok,out,rail,held,edge,state,full,seed,ang})); }

function sitePlot(S,K,P,G){ const C=SITE_C, {Q,area,U0,V0,mx,map,taken,ok,out,rail,edge,state,full,seed,ang}=G, R=rng(seed^Math.imul(Math.round(P.p[0]/12)*73856093^Math.round(P.p[1]/12)*19349663,1)), u0=U0+P.i0*C, v0=V0+P.j0*C, W=P.w, D=P.h, dead=state==='dead', worn=state==='worn';
  const reach=Math.hypot(W,D)/2+10, held=G.held.filter(h=>boxHit(box(h),[P.p[0],P.p[1],P.p[0],P.p[1]],reach));
  const near=rail.reduce((a,g)=>Math.min(a,segDist(P.p[0],P.p[1],g[0],g[1],g[2],g[3])),200), rim=nearest(P.p[0],P.p[1],[...edge,edge[0]]).d, size=P.n*C*C;
  let kind; const bare=(1-full)*(Q.soft?.35:.55)+(dead?.3:worn?.08:0)*(Q.soft?.5:1); if(P.top) kind=Q.top; else if(P.set) kind=P.set; else if(R()<bare) kind=Q.rest; else { const L=Q.want({W,D,size,near,rim,shore:P.shore}); for(const k in area.sm||{}) if(L[k]) L[k]*=area.sm[k]/100; const draw=()=>{ let t=Object.values(L).reduce((a,b)=>a+b,0)*R(); for(const k in L){ if(!L[k]) continue; t-=L[k]; if(t<=0) return k; } return Q.rest; }; kind=draw(); if(Q.few&&Q.few[kind]){ for(const k in Q.few) L[k]=0; kind=draw(); } } // the few have their plots already
  const plan=PLOTS[kind]; K.plots.push({u:u0-2,v:v0-2,w:W+4,d:D+4,c:dead&&plan.gd||plan.g,kind}); if(!Q.soft&&(kind!=='waste'||R()<.5)) K.fences.push([u0+1,v0+1,W-2,D-2]);
  const pick=l=>l[Math.floor(R()*l.length)], roofs=dead?['#33322f','#3d342e','#3a3a37']:Q.roofs?Q.roofs:worn?['#4d3d33','#43423d','#3f4446','#5a4234']:['#434a4c','#4b4f4e','#3f4648','#504a42'], walls=dead?Q.wallsDead||['#463a34','#45433e']:Q.walls||['#5e4438','#55504a','#4c5456','#64564a','#5b5a52'];
  /* the best free spot for a w by d piece. score: smaller is better, given its middle in plot measure (0 to W, 0 to D) */
  let T=null, lost=0; const find=(w,d,score)=>{ const a=Math.ceil(w/C), b=Math.ceil(d/C), I=P.i1-P.i0, J=P.j1-P.j0; if(a>I||b>J) return null; if(!T){ T=new Int32Array((I+1)*(J+1)); for(let j=0;j<J;j++) for(let i=0;i<I;i++) T[(j+1)*(I+1)+i+1]=(ok((P.j0+j)*mx+P.i0+i)?0:1)+T[j*(I+1)+i+1]+T[(j+1)*(I+1)+i]-T[j*(I+1)+i]; }
    let best=null,bs=1e9; for(let j=0;j+b<=J;j++) for(let i=0;i+a<=I;i++) if(T[(j+b)*(I+1)+i+a]-T[j*(I+1)+i+a]-T[(j+b)*(I+1)+i]+T[j*(I+1)+i]===0){ const s=score((i+a/2)*C,(j+b/2)*C); if(s<bs){ bs=s; best=[(i+a/2)*C,(j+b/2)*C]; } } return best; };
  const claim=(x,y,w,d,gap)=>{ T=null; for(let j=Math.floor((y-d/2-gap)/C+.01);j<Math.ceil((y+d/2+gap)/C-.01);j++) for(let i=Math.floor((x-w/2-gap)/C+.01);i<Math.ceil((x+w/2+gap)/C-.01);i++){ const a=P.i0+i,b=P.j0+j; if(a>=0&&b>=0&&a<mx&&b*mx+a<taken.length) taken[b*mx+a]=1; } };
  const rimOf=(x,y)=>Math.min(x,y,W-x,D-y), to=q=>(x,y)=>Math.hypot(x-q[0],y-q[1]), side=(x,y)=>rimOf(x,y), centre=(x,y)=>Math.hypot(x-W/2,y-D/2);
  /* where a building of yours stands in this plot: [x, y, width, depth] */
  const inPlot=h=>{ const L=path(h).map(p=>{ const x=p[0]-K.o[0], y=p[1]-K.o[1]; return [x*Math.cos(ang)+y*Math.sin(ang)-u0,y*Math.cos(ang)-x*Math.sin(ang)-v0]; }), b=boxOf(L), c=[(b[0]+b[2])/2,(b[1]+b[3])/2]; return c[0]>0&&c[1]>0&&c[0]<W&&c[1]<D&&[...c,b[2]-b[0],b[3]-b[1]]; };
  /* stand a piece: q quarter turns, front up the plot at 0 */
  const put=(bf,w,d,score,x={})=>{ const sizes=x.fixed?[1]:[1,.84,.68,.54]; for(const f of sizes){ const a=w*f, b=d*(x.long?1:f); if(x.min&&Math.max(a,b)<x.min) break; for(const turn of x.turn===undefined?(R()<.5?[0,1]:[1,0]):[x.turn&1]){ const A=turn?b:a, B=turn?a:b, c=find(A,B,score); if(!c||x.within&&score(...c)>x.within) continue; const mine=x.star&&held.map(h=>h.bf===bf&&inPlot(h)).find(Boolean); mine?claim(...mine,x.gap??5):claim(c[0],c[1],A,B,x.gap??5); const q=x.turn??(turn+(x.face?0:R()<.5?2:0)), z=out(u0+c[0],v0+c[1]), it={id:S.id+':'+Math.round(z[0])+':'+Math.round(z[1]),k:'building',bf,h:x.h||FORMS[bf].size[2],p:boxAt(z,a,b,ang+q*Math.PI/2)}; if(x.c||!x.own) it.c=x.c||pick(walls); if(x.c2||!x.own) it.c2=x.c2||pick(roofs); if(PLAINLY[bf]){ delete it.c2; it.us=plotUse(kind,area,it.id); }
        if(dead||worn&&R()<.3) it.dk=1;
        const s=boxAt(z,a-1,b-1,ang+q*Math.PI/2), on=held.filter(h=>polysMeet(s,path(h)));
        const r=mine?{at:mine,w:mine[2],d:mine[3],q}:{at:c,w:A,d:B,q}; if(mine) return r; if(on.length){ if(on.some(bigOne)) lost+=A*B; } else S.parts.push({c:it.p,x:z[0],y:z[1],h:it.h,t:0,sd:hashStr(it.id),it}); return r; } } return null; };
  const lot=(w,d,score,busy)=>{ for(const f of [1,.75,.55]) for(const t of [0,1]){ const A=(t?d:w)*f, B=(t?w:d)*f, c=find(A,B,score); if(!c) continue; claim(c[0],c[1],A,B,2); const rows=[], along=A>=B, L=along?A:B, H=along?B:A, n=Math.max(1,Math.floor(H/17)); for(let r=0;r<n;r++) for(const e of [0,1]){ const y=-H/2+H*(r+.5)/n+(e?5.6:-5.6); for(let k=0;k<Math.floor((L-3)/2.8);k++){ const x=-L/2+2.9+k*2.8, on=R()<busy, col=Math.floor(R()*6); rows.push([u0+c[0]+(along?x:y),v0+c[1]+(along?y:x),along?1:0,on?col:-1,e?1:-1]); } } K.lots.push({u:u0+c[0]-A/2,v:v0+c[1]-B/2,w:A,d:B,rows,open:busy<.1,n,...(dead?{poor:1}:{})}); return 1; } };
  const busy=dead?.03:worn?.28:.62, trucks=(w,s,x={})=>!dead&&R()<(worn?.55:.95)&&put('trucks',w,16,s,{own:1,h:4.2,gap:2,long:1,min:16,...x}), heap=(s=side,k=1)=>put('heap',18+R()*18*k,14+R()*10*k,s,{h:3+R()*3.5,gap:3,c:pick(['#4a4038','#54483c','#3e3b38']),c2:pick(['#5c4030','#6b4a34','#4a4f4f'])});
  const hall=(w,d,s,x={})=>put(dead&&R()<.4?'shell':'hall',w,d,s,{h:6+R()*4,gap:4,...x}), rot=(bf,...a)=>put(dead&&R()<.55||worn&&R()<.08?'shell':bf,...a);
  /* things on the ground: a lawn or court, a footpath, trees where there is room */
  const patch=(x,y,w,d,c,round)=>K.plots.push({u:u0+x-w/2,v:v0+y-d/2,w,d,c,round}), walk=(...p)=>{ for(let i=1;i<p.length;i++) K.walks.push([u0+p[i-1][0],v0+p[i-1][1],u0+p[i][0],v0+p[i][1]]); };
  const free=(x,y)=>{ const k=(P.j0+Math.floor(y/C))*mx+P.i0+Math.floor(x/C); return x>1&&y>1&&x<W-1&&y<D-1&&map[k]>=0&&ok(k); }, tree=(x,y,r=2.2+R()*1.8)=>{ if(free(x,y)) K.trees.push([u0+x,v0+y,r,R()<.5?0:1]); };
  const trees=(per,clump=6)=>{ const n=size/per, at=Array.from({length:Math.max(2,Math.round(n/clump))},()=>[R()*W,R()*D]); for(let i=0;i<n;i++){ const q=at[Math.floor(R()*at.length)], a=R()*6.3, l=R()<.4?70*R():22*R(); tree(q[0]+Math.cos(a)*l,q[1]+Math.sin(a)*l); } };
  /* a service road through the points given, a walled basin around tanks, and the railway through this plot */
  const road=(...p)=>{ for(let i=1;i<p.length;i++){ const [a,b]=[p[i-1],p[i]], x=Math.sign(b[0]-a[0])*3.7, y=Math.sign(b[1]-a[1])*3.7; K.drives.push([u0+a[0]-x,v0+a[1]-y,u0+b[0]+x,v0+b[1]+y]); claim((a[0]+b[0])/2,(a[1]+b[1])/2,Math.abs(b[0]-a[0])+7,Math.abs(b[1]-a[1])+7,0); } for(const [a,b] of [[p[0],p[1]],[p[p.length-1],p[p.length-2]]]){ const l=dist(a,b)||1; K.join(u0+a[0],v0+a[1],(a[0]-b[0])/l,(a[1]-b[1])/l,14); } }, bund=(x,y,w,d,c='#282723')=>{ patch(x,y,w,d,'#4d4a40'); patch(x,y,w-3.4,d-3.4,c); };
  const track=[]; for(const g of rail){ const q=[[g[0],g[1]],[g[2],g[3]]].map(([x,y])=>[(x-K.o[0])*Math.cos(ang)+(y-K.o[1])*Math.sin(ang)-u0,(y-K.o[1])*Math.cos(ang)-(x-K.o[0])*Math.sin(ang)-v0]); if(Math.max(q[0][0],q[1][0])>0&&Math.min(q[0][0],q[1][0])<W&&Math.max(q[0][1],q[1][1])>0&&Math.min(q[0][1],q[1][1])<D) track.push(q); }
  /* cars where you say: [x, y, 1 when they point up the plot, a colour or -1 for an empty bay] */
  const bays=l=>K.lots.push({u:u0,v:v0,w:0,d:0,rows:l.map(q=>[u0+q[0],v0+q[1],q[2],q[3]])});
  const X={W,D,size,R,bays,road,bund,track,fence:(x,y,w,d)=>K.fences.push([u0+x,v0+y,w,d]),sea:Math.hypot(...P.sea)>.5&&[P.sea[0]*Math.cos(ang)+P.sea[1]*Math.sin(ang),P.sea[1]*Math.cos(ang)-P.sea[0]*Math.sin(ang)],put,lot,to,side,centre,claim,pick,walls,roofs,dead,worn,busy,full,trucks,heap,hall,rot,patch,walk,tree,speck:(x,y,r)=>K.trees.push([u0+x,v0+y,r,R()<.5?0:1]),trees,free,area,top:P.top,hue:hashStr(area.id)};
  const lot0=K.lots.length; plan.plan(X);
  // stains, weeds and scrub trees
  const n=size/(dead?420:worn?520:760)*(Q.soft?.35:kind==='waste'||kind==='store'?1.5:1); for(let i=0;i<n;i++) K.spots.push([u0+R()*W,v0+R()*D,2+11*R()**2,R()<(dead?.75:.62)?0:1]);
  const w=size/(Q.soft&&!dead?(worn?900:1e9):kind==='waste'?170:dead?240:worn?700:2600), tufts=Array.from({length:Math.max(2,Math.round(w/9))},()=>[R()*W,R()*D]); for(let i=0;i<w;i++){ const q=tufts[Math.floor(R()*tufts.length)], a=R()*6.3, l=R()<.25?60*R():16*R(), x=clamp(q[0]+Math.cos(a)*l,1,W-1), y=clamp(q[1]+Math.sin(a)*l,1,D-1),r=1+R()*1.6, k=(P.j0+Math.floor(y/C))*mx+P.i0+Math.floor(x/C); if(map[k]>=0&&ok(k)) K.weeds.push([u0+x,v0+y,r+(R()<.2?1.4:0),R()<.5?0:1]); }
  // where a large building of yours pushed out a main one, use what is left around it; a small one, or a spot you cleared, never brings in anything new
  if(lost>600){ for(let j=P.j0;j<P.j1;j++) for(let i=P.i0;i<P.i1;i++){ const z=out(U0+(i+.5)*C,V0+(j+.5)*C); if(held.some(h=>bigOne(h)&&boxHit(box(h),[...z,...z],5)&&(inItem(z[0],z[1],h)||nearest(z[0],z[1],path(h),true).d<5))) taken[j*mx+i]=1; } T=null; Q.again(X); }
  finishLots(S,K,K.lots.slice(lot0),{Q,dead,R:k=>hash2(k,Math.round(u0+v0),seed%9973),box:[u0,v0,W,D],out,mapped:(u,v)=>{ const i=Math.floor((u-U0)/C), j=Math.floor((v-V0)/C); return i>=0&&j>=0&&i<mx&&j*mx+i<map.length&&map[j*mx+i]>=0; }}); }

/* Once a plot is laid out, its parking gets lanes across the ends of the rows, planted islands, lamps, and a way in from the nearest drive or street */
function finishLots(S,K,L,{Q,dead,R,box:[u0,v0,W,D],out,mapped}){ for(const [li,l] of L.entries()){ if(!l.w) continue; const along=l.rows.length?l.rows[0][2]===1:l.w>=l.d, len=along?l.w:l.d, H=along?l.d:l.w, cu=l.u+l.w/2, cv=l.v+l.d/2, n=l.n, at=(x,y)=>along?[cu+x,cv+y]:[cu+y,cv+x], pos=q=>along?q[0]-cu:q[1]-cv, r=k=>R(li*997+k);
    const cross=n>1&&len>44?len/2-6.6:0; if(cross) l.rows=l.rows.filter(q=>Math.abs(pos(q))<cross-1.4);
    if(Q.soft&&!dead&&l.rows.length>30){ const xs=l.rows.map(pos), a=Math.min(...xs), b=Math.max(...xs), many=Math.round((b-a)/2.8); l.rows.forEach((q,i)=>{ const k=Math.round((pos(q)-a)/2.8); if(k===0||k===many||many>26&&k%13===Math.floor(many/2)%13){ q[3]=-2; if(r(i)<.8) K.trees.push([q[0],q[1],1.7+r(i+500)*.7,3]); } }); }
    if(!dead){ l.lamps=[]; l.arrows=[]; const m=H/n; for(let i=n>1?1:0;i<Math.max(1,n);i++) for(let x=-len/2+(len>40?15:len/2);x<len/2-4;x+=31) l.lamps.push(at(x,-H/2+(i?m*i:.4))); for(let i=0;i<n;i++) for(let x=-len/2+13,k=i;x<len/2-9;x+=27,k++) l.arrows.push([...at(x,-H/2+m*(i+.5)+(k%2?1.4:-1.4)),(along?0:Math.PI/2)+(k%2?Math.PI:0)]); }
    // ways in: from the ends of the lanes, straight on to whatever drive or street is nearest
    const ways=[]; for(let i=0;i<n;i++) for(const e of [-1,1]) ways.push([at(e*len/2,-H/2+H/n*(i+.5)),along?[e,0]:[0,e]]); if(cross) for(const x of [-cross-3,cross+3]) for(const e of [-1,1]) ways.push([at(x,e*H/2),along?[0,e]:[e,0]]);
    const lane=(Q.laneW||7.5)/2, parts=S.parts.filter(q=>dist([q.x,q.y],out(cu,cv))<l.w+l.d+90), found=[], look_=ways=>{ for(const [p,d,e] of ways){ let how=null, t=0; for(;t<44;t+=1){ const u=p[0]+d[0]*t, v=p[1]+d[1]*t; if(K.drives.some(z=>segDist(u,v,z[0],z[1],z[2],z[3])<lane)){ how='drive'; break; } if(!mapped(u,v)){ how='street'; break; } if(u<u0-9||v<v0-9||u>u0+W+9||v>v0+D+9) break; const o=K.lots.find(o=>o!==l&&o.w&&u>o.u-3&&u<o.u+o.w+3&&v>o.v-3&&v<o.v+o.d+3); if(o){ if(u>o.u&&u<o.u+o.w&&v>o.v&&v<o.v+o.d) how='lot'; if(how) break; }
        let hit=false; for(const f of [-3.6,0,3.6]){ const z=out(u-d[1]*f,v+d[0]*f); if(parts.some(q=>inPoly(z[0],z[1],q.it.p))) hit=true; } if(hit) break; } if(how) found.push({p,d,t,how,e}); } }; look_(ways);
    if(!found.length) look_([-1,1].map(e=>[at(0,e*H/2),along?[0,e]:[e,0],e])); // or else through the middle of a row
    const far=f=>f.t+(f.how==='lot'?18:0); found.sort((a,b)=>far(a)-far(b)||a.p[0]-b.p[0]); const got=[]; for(const f of found){ if(got.length>=(l.w*l.d>2600?2:1)) break; if(got.some(g=>dist(g.p,f.p)<26)) continue; const {p,d}=f; let t=f.t; if(f.how!=='street') K.drives.push([p[0]-d[0],p[1]-d[1],p[0]+d[0]*(t+1),p[1]+d[1]*(t+1)]); else { const k=K.join&&K.join(p[0]-d[0],p[1]-d[1],d[0],d[1],t+16); if(!k) continue; t=k; } got.push(f); K.aprons.push([p[0]-d[0]*.4,p[1]-d[1]*.4,p[0]+d[0]*f.t,p[1]+d[1]*f.t]);
      if(f.e){ const side=q=>(along?q[1]-cv:q[0]-cu)*f.e; l.rows=l.rows.filter(q=>!(Math.abs(pos(q))<4&&side(q)>0)); l.lamps=(l.lamps||[]).map(q=>Math.abs(pos(q))<4?at(8,along?q[1]-cv:q[0]-cu):q); K.trees=K.trees.filter(q=>q[3]!==3||segDist(q[0],q[1],p[0],p[1],p[0]-d[0]*H*.4,p[1]-d[1]*H*.4)>4); }
      const clear=q=>!(segDist(q[0],q[1],p[0],p[1],p[0]+d[0]*t,p[1]+d[1]*t)<lane+1.6); K.trees=K.trees.filter(clear); K.weeds=K.weeds.filter(clear); K.spots=K.spots.filter(clear); } } }

/* The drives between the plots belong to the street plan. One that reaches a street opens onto it, one that would run
   along beside a street turns into it instead, none crosses a railway or runs through a building you placed, and one that leads nowhere is left out.
   K.drives goes in as [u,v,u,v] along either axis. Returns the means to open any other drive's end onto a street ahead of it. */
function joinDrives(S,K,look,held,out,inside,hold,say){ const lane=(K.site.laneW||7.5)/2, cs=Math.cos(K.ang), sn=Math.sin(K.ang), track=(x,y,r)=>!look.near(x,y,r+3,(g,e)=>!(g[4].k==='rail'&&g[4].st!=='tunnel'&&g[4].st!=='raised'&&e+g[4].hw<r));
  const taken=(p,m)=>held.some(b=>!b.void&&boxHit(box(b),[...p,...p],m)&&(inItem(p[0],p[1],b)||nearest(p[0],p[1],path(b),true).d<m)&&(say.blocked=true)); // a building of yours is in the way
  const street=(x,y,r)=>{ let b=null; look.near(x,y,r+22,(g,e)=>{ const q=g[4]; if(isRoad(q.k)&&!q.st&&!q.rp&&e<r&&(!b||e<b.e)) b={e,g}; return true; }); return b; };
  /* straight on from u,v until the kerb of a street: opens the kerb there and returns how far off it was */
  const open=(u,v,du,dv,max)=>{ const wx=du*cs-dv*sn, wy=du*sn+dv*cs; let q=null, t=0; for(;t<=max;t+=.5){ const p=out(u+du*t,v+dv*t); q=street(p[0],p[1],.6); if(q) break; if(track(p[0],p[1],7)||taken(p,3)||look.wet(p[0],p[1])||look.inPark(p[0],p[1])) return null; } if(!q||q.g[4].k==='highway') return null;
    const g=q.g, l=Math.hypot(g[2]-g[0],g[3]-g[1])||1, tx=(g[2]-g[0])/l, ty=(g[3]-g[1])/l, sin=Math.abs(wx*ty-wy*tx), p=out(u+du*t,v+dv*t); if(sin<.45) return null; if(g[4].wl&&((p[0]-g[0])*-ty+(p[1]-g[1])*tx)*g[4].wl>0) return null; // no way through a wall
    const more=q.e/sin; t+=more; const x=p[0]+wx*more, y=p[1]+wy*more, f=tx*-wy+ty*wx<0?-1:1; if(!S.mouths.some(m=>Math.hypot(m.x-x,m.y-y)<8)) S.mouths.push({x:r1(x),y:r1(y),dx:-wx,dy:-wy,tx:tx*f,ty:ty*f,w:lane,sin,c:K.site.lane}); return t; };
  const over=(p,a)=>look.near(p[0],p[1],12,(g,e)=>g[4].k!=='rail'||g[4].st||e+g[4].hw>=9||offAngle(a,Math.atan2(g[3]-g[1],g[2]-g[0]))>.75); // a drive may pass straight over the tracks
  const L=[], step=2; for(const d of K.drives){ const h=d[1]===d[3], f=h?d[1]:d[0], a=h?d[0]:d[1], b=h?d[2]:d[3], at=t=>h?[t,f]:[f,t], n=Math.floor((b-a)/step), dir=K.ang+(h?0:Math.PI/2), st=[];
    for(let i=0;i<=n;i++){ const c=at(a+i*step), p=out(...c); if(!inside(...c)){ st.push(0); continue; } if(track(p[0],p[1],9)&&!over(p,K.ang+(h?0:Math.PI/2))||taken(p,4.5)){ st.push(2); continue; } let by=1; look.near(p[0],p[1],24,(g,e)=>{ const q=g[4]; if(!isRoad(q.k)||q.st||q.rp) return true; const o=offAngle(dir,Math.atan2(g[3]-g[1],g[2]-g[0])); if(e<13&&o<.6||e<22&&o<.25){ by=3; return false; } return true; }); st.push(by); }
    for(let i=0;i<=n;i++){ if(st[i]!==1) continue; let j=i; while(j<n&&st[j+1]===1) j++; if((j-i)*step>=8) L.push({h,f,at,a:a+i*step,b:a+j*step,next:[st[i-1],st[j+1]],way:0,on:0}); i=j; } }
  const meet=(p,q)=>p.h!==q.h&&q.f>p.a-6&&q.f<p.b+6&&p.f>q.a-6&&p.f<q.b+6, lines=[];
  for(const p of L) for(const e of [0,1]){ const s=e?1:-1, t=e?p.b:p.a, why=p.next[e], go=(max)=>{ const r=open(...p.at(t),...(p.h?[s,0]:[0,s]),max); if(r===null) return false; for(let q=0;q<r;q+=4) hold(...p.at(t+s*q)); if(e) p.b+=r; else p.a-=r; p.way++; return true; };
    if(why===undefined){ if(!L.some(q=>meet(p,q)&&Math.abs(q.f-t)<10)) go(26); } else if(why===0) go(12)||(e?p.b-=3:p.a+=3);
    else if(why===2){ e?p.b-=2:p.a+=2; } else { const c=p.at(t), z=out(...c), q=street(z[0],z[1],24); if(q){ const g=q.g, l2=(g[2]-g[0])**2+(g[3]-g[1])**2||1, k=clamp(((z[0]-g[0])*(g[2]-g[0])+(z[1]-g[1])*(g[3]-g[1]))/l2,0,1), x=lerp(g[0],g[2],k)-z[0], y=lerp(g[1],g[3],k)-z[1], l=Math.hypot(x,y)||1, du=(x*cs+y*sn)/l, dv=(y*cs-x*sn)/l, r=open(c[0],c[1],du,dv,26); if(r!==null){ for(let w=0;w<r;w+=3) hold(c[0]+du*w,c[1]+dv*w); p.way++; lines.push([p,[c[0],c[1],c[0]+du*r,c[1]+dv*r]]); } } } }
  /* only those with a way out, by themselves or through another */
  const todo=L.filter(p=>p.way); for(const p of todo) p.on=1; while(todo.length){ const p=todo.pop(); for(const q of L) if(!q.on&&meet(p,q)){ q.on=1; todo.push(q); } }
  const all=L.filter(p=>p.on&&(p.way>1||p.b-p.a>28||L.some(q=>q!==p&&q.on&&meet(p,q)))), kept=new Set(all), ends=p=>[p.at(p.a),p.at(p.b)].map(c=>out(...c)); K.drives=all.map(p=>[...p.at(p.a),...p.at(p.b)]); for(const [p,l] of lines) if(kept.has(p)) K.drives.push(l);
  const live=K.drives.flatMap(d=>[out(d[0],d[1]),out(d[2],d[3])]); S.mouths=S.mouths.filter(m=>m.kept||(live.some(c=>Math.hypot(c[0]-m.x,c[1]-m.y)<3)&&(m.kept=1)));
  for(const d of K.drives) K.knots.push([d[0],d[1]],[d[2],d[3]]); K.lane=lane;
  return (u,v,du,dv,max)=>{ const t=open(u,v,du,dv,max); if(t) K.drives.push([u,v,u+du*t,v+dv*t]); return t; }; }

/* where drives open onto streets: the kerb gives way and curves in. o: {X, Y, s}, kerb and rim: the colour and width of the kerb line */
const laneTone=(c,s)=>c||mixed('#343a3a','#23292a',clamp((s-.75)/.9,0,1));
function drawMouths(g,S,o,kerb,rim){ const {X,Y,s,view}=o; if(!S.mouths||s<.3) return; for(const m of S.mouths){ if(m.x<view[0]-9||m.x>view[2]+9||m.y<view[1]-9||m.y>view[3]+9) continue; const px=-m.dy, py=m.dx, f=px*m.tx+py*m.ty<0?-1:1, w=m.w/m.sin, r=2.4, side=e=>[[m.x+m.tx*f*e*(w+r),m.y+m.ty*f*e*(w+r)],[m.x+m.tx*f*e*w,m.y+m.ty*f*e*w],[m.x+m.tx*f*e*w+m.dx*r*1.3,m.y+m.ty*f*e*w+m.dy*r*1.3]], A=side(1), B=side(-1), at=c=>[X(c[0]),Y(c[1])], back=c=>[c[0]-m.dx*.9,c[1]-m.dy*.9];
    g.beginPath(); g.moveTo(...at(back(A[0]))); g.lineTo(...at(A[0])); g.quadraticCurveTo(...at(A[1]),...at(A[2])); g.lineTo(...at(B[2])); g.quadraticCurveTo(...at(B[1]),...at(B[0])); g.lineTo(...at(back(B[0]))); g.closePath(); g.fillStyle=laneTone(m.c,s); g.fill();
    g.strokeStyle=kerb; g.lineWidth=rim/2; g.lineCap='round'; g.beginPath(); for(const l of [A,B]){ g.moveTo(...at(l[0])); g.quadraticCurveTo(...at(l[1]),...at(l[2])); } g.stroke(); } }

/* the parts of a block's ground, each made into one ready shape the first time it is needed */
function blockShapes(K){ if(K.shapes) return K.shapes; const P=f=>{ const p=new Path2D(); f(p); return p; }, dots=(l,k)=>P(p=>{ for(const q of l) if(q[3]===k){ p.moveTo(q[0]+q[2],q[1]); p.arc(q[0],q[1],q[2],0,7); } }), lines=l=>P(p=>{ for(const d of l){ p.moveTo(d[0],d[1]); p.lineTo(d[2],d[3]); } });
  return K.shapes={ outline:P(p=>{ for(const r of K.rings){ r.forEach((q,i)=>i?p.lineTo(q[0],q[1]):p.moveTo(q[0],q[1])); p.closePath(); } }), drives:lines(K.drives), aprons:lines(K.aprons), knots:P(p=>{ for(const q of K.knots){ p.moveTo(q[0]+K.lane,q[1]); p.arc(q[0],q[1],K.lane,0,7); } }), walks:lines(K.walks),
    spots:[0,1].map(k=>P(p=>{ for(const q of K.spots) if(q[3]===k){ p.moveTo(q[0]+q[2],q[1]); p.ellipse(q[0],q[1],q[2],q[2]*.62,0,0,7); } })), weeds:[0,1].map(k=>dots(K.weeds,k)),
    fences:P(p=>{ for(const f of K.fences){ const C=[[f[0],f[1]],[f[0]+f[2],f[1]],[f[0]+f[2],f[1]+f[3]],[f[0],f[1]+f[3]]]; for(let i=0;i<4;i++){ const a=C[i], b=C[(i+1)%4], L=dist(a,b)||1, at=t=>[lerp(a[0],b[0],t/L),lerp(a[1],b[1],t/L)], X=[]; for(const [q,r] of K.rl){ const h=crossAt(a,b,q,r); if(h){ const w=6/Math.max(.35,Math.abs((b[0]-a[0])*(r[1]-q[1])-(b[1]-a[1])*(r[0]-q[0]))/L/(dist(q,r)||1)); X.push([h[0]*L-w,h[0]*L+w]); } } X.sort((u,v)=>u[0]-v[0]); let t=0; for(const [u,v] of [...X,[L,L]]){ if(u>t+.5){ p.moveTo(...at(t)); p.lineTo(...at(Math.min(u,L))); } t=Math.max(t,v); } } } }) }; }

/* o: {X, Y, s, view}. The ground of each block; what stands on it is drawn with the other buildings */
function drawSite(g,S,o,flat){ const {s}=o, near=clamp((s-.16)/.12,0,1); if(near<=0) return; g.save(); g.translate(o.X(0),o.Y(0)); g.scale(s,s);
  for(const K of S.blocks){ const Z=blockShapes(K), Q=K.site; g.save(); g.translate(K.o[0],K.o[1]); g.rotate(K.ang); g.clip(Z.outline,'evenodd'); g.globalAlpha=near; g.fillStyle=Q.ground||'#2a2c2b'; g.fill(Z.outline,'evenodd');
    for(const p of K.plots){ g.fillStyle=p.c; if(p.round){ g.beginPath(); g.ellipse(p.u+p.w/2,p.v+p.d/2,p.w/2,p.d/2,0,0,7); g.fill(); } else g.fillRect(p.u,p.v,p.w,p.d); }
    if(s>.45) [['rgba(10,10,9,.17)',0],['rgba(130,112,86,.075)',1]].forEach(([c,k])=>{ g.fillStyle=c; g.fill(Z.spots[k]); });
    g.lineCap='butt'; g.strokeStyle=g.fillStyle=laneTone(Q.lane,s); g.lineWidth=Q.laneW||7.5; g.stroke(Z.drives); g.fill(Z.knots);
    if(s>.5&&K.aprons.length){ g.strokeStyle='#353a3b'; g.stroke(Z.aprons); }
    for(const l of K.lots){ g.fillStyle='#24282a'; g.fillRect(l.u,l.v,l.w,l.d); if(s>.7&&l.w&&Q.soft){ g.strokeStyle='#454b4a'; g.lineWidth=.3; g.strokeRect(l.u,l.v,l.w,l.d); } }
    if(s>.3&&K.walks.length){ g.lineCap='round'; g.strokeStyle='#4f5048'; g.lineWidth=2.4; g.stroke(Z.walks); g.lineCap='butt'; }
    if(s>.55){ Z.weeds.forEach((p,k)=>{ g.fillStyle=k?'#29392c':'#323f2f'; g.fill(p); });
      if(K.fences.length){ g.strokeStyle='rgba(150,150,138,.34)'; g.lineWidth=Math.max(.35,.8/s); g.stroke(Z.fences); if(s>1.3){ g.setLineDash([.5,4.5]); g.lineWidth=1.1; g.stroke(Z.fences); g.setLineDash([]); } } }
    g.restore(); }
  const lots=s>.55?S.blocks.filter(K=>K.lots.length).map(siteBays):[], seen=(x,y,r)=>x>o.view[0]-r&&x<o.view[2]+r&&y>o.view[1]-r&&y<o.view[3]+r, in_=clamp((s-.55)/.2,0,1); for(const f of [lotFloor,lotGlow,lotCars]) for(const B of lots) f(g,B,s,seen,in_);
  if(s>.4){ const T=[]; for(const K of S.blocks){ if(!K.tw){ const c=Math.cos(K.ang), d=Math.sin(K.ang); K.tw=K.trees.map(q=>[K.o[0]+q[0]*c-q[1]*d,K.o[1]+q[0]*d+q[1]*c,q[2],q[3]===3?3:0]); } for(const t of K.tw) if(t[0]>o.view[0]-9&&t[0]<o.view[2]+9&&t[1]>o.view[1]-9&&t[1]<o.view[3]+13) T.push(t); } g.globalAlpha=near; drawTrees(g,T.sort(byDepth),pxPerMetre(g,s)); g.globalAlpha=1; }
  for(const B of lots) lotLamps(g,B,s,seen);
  if(flat){ g.globalAlpha=near; const by=new Map(); for(const q of S.parts){ const F=FORMS[q.it.bf]||{}; if(F.fine) continue; const c=F.flat?q.it.c||F.c:mixed(q.it.c2||q.it.c||'#4a4f4f','#59656a',.4); (by.get(c)||by.set(c,[]).get(c)).push([q.it.p,(FORMS[q.it.bf]||{}).round&&{x:q.x,y:q.y,r:dist(q.it.p[0],q.it.p[1])/2}]); } for(const [c,l] of by){ g.beginPath(); for(const [p,z] of l){ if(z){ g.moveTo(z.x+z.r,z.y); g.arc(z.x,z.y,z.r,0,7); continue; } p.forEach((q,i)=>i?g.lineTo(q[0],q[1]):g.moveTo(q[0],q[1])); g.closePath(); } g.fillStyle=c; g.fill('nonzero'); } }
  g.restore(); }
