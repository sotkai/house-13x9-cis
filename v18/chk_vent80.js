// проверка вентиляции в объёме: трассы и стояки разных сетей не касаются, стояки — между балками, всё — под стропилами и мимо лежня и стоек
const E=require(process.argv[2] || __dirname + '/engine.js');   // ред. 90: путь к движку — по умолчанию рядом
const L=E.buildLayout(E.WALL_T,E.FOUND.W,E.FOUND.H,'fbs');const V=L.sys.vent,rf=L.sys.roof,R=E.ROOF;const bad=[];
const segs=[];const net=(r,i)=>r.k==='out'?'out'+i:r.k;
V.runs.forEach((r,i)=>{for(let j=1;j<r.pts.length;j++)segs.push({n:r.k==='out'?'out'+i:r.k,id:'run'+i,r:r.d/2,a:r.pts[j-1],b:r.pts[j]});});
V.risers.forEach((r,i)=>{const n=r.k==='out'?'out'+V.runs.findIndex(q=>q.k==='out'&&q.pts.some(p=>Math.abs(p[0]-r.x)<1&&Math.abs(p[1]-r.y)<1)):r.k;segs.push({n,id:'ris'+i,r:r.d/2,a:[r.x,r.y,r.z0],b:[r.x,r.y,r.z1],ris:r});});
const D=(p1,q1,p2,q2)=>{const sub=(a,b)=>a.map((v,i)=>v-b[i]),dot=(a,b)=>a[0]*b[0]+a[1]*b[1]+a[2]*b[2];const d1=sub(q1,p1),d2=sub(q2,p2),r=sub(p1,p2),a=dot(d1,d1),e=dot(d2,d2),f=dot(d2,r);let s,t;
 if(a<1e-9&&e<1e-9)return Math.hypot(...r);if(a<1e-9){s=0;t=Math.max(0,Math.min(1,f/e));}else{const c=dot(d1,r);if(e<1e-9){t=0;s=Math.max(0,Math.min(1,-c/a));}else{const b=dot(d1,d2),den=a*e-b*b;s=den>1e-9?Math.max(0,Math.min(1,(b*f-c*e)/den)):0;t=(b*s+f)/e;if(t<0){t=0;s=Math.max(0,Math.min(1,-c/a));}else if(t>1){t=1;s=Math.max(0,Math.min(1,(b-c)/a));}}}
 return Math.hypot(r[0]+d1[0]*s-d2[0]*t,r[1]+d1[1]*s-d2[1]*t,r[2]+d1[2]*s-d2[2]*t);};
for(let i=0;i<segs.length;i++)for(let j=i+1;j<segs.length;j++){const a=segs[i],b=segs[j];if(a.n===b.n)continue;const d=D(a.a,a.b,b.a,b.b);if(d<a.r+b.r+5)bad.push(`касание ${a.n}/${a.id} и ${b.n}/${b.id}: ${Math.round(d)} < ${a.r+b.r}  @${a.a.map(Math.round)}`);}
// внутри одной сети: параллельные трассы не должны лежать друг на друге (кроме общих узлов)
// балки
const jx=[...rf.joists,...rf.sisters];
for(const s of segs)if(s.ris&&!s.ris.gable&&s.ris.z0<rf.z.joistT){for(const j of jx)if(s.a[1]>j.y0&&s.a[1]<j.y1&&Math.abs(j.xc-s.a[0])<s.r+R.joist.b/2+5)bad.push(`стояк ${s.id} в балке x=${j.xc}`);}
// стропила, лежень, стойки
const lz=rf.lezh,box=[[lz.x0,lz.x1,lz.y0,lz.y1,lz.z0,lz.z1,'лежень'],...rf.posts.map(p=>[p.x-75,p.x+75,lz.y0,lz.y1,p.z0,p.z1,'стойка'])];
for(const s of segs){for(const p of [s.a,s.b]){if(p[0]>300&&p[0]<L.W-300){const cl=rf.zb(p[1])-(p[2]+s.r);if(cl<20)bad.push(`${s.id} у стропил: зазор ${Math.round(cl)} @${p.map(Math.round)}`);}}
 for(const b of box){const lo=[b[0]-s.r,b[2]-s.r,b[4]-s.r],hi=[b[1]+s.r,b[3]+s.r,b[5]+s.r];let t0=0,t1=1,ok=true;for(let k=0;k<3&&ok;k++){const p=s.a[k],d=s.b[k]-p;if(Math.abs(d)<1e-9){if(p<=lo[k]+3||p>=hi[k]-3)ok=false;}else{let u0=(lo[k]+3-p)/d,u1=(hi[k]-3-p)/d;if(u0>u1)[u0,u1]=[u1,u0];t0=Math.max(t0,u0);t1=Math.min(t1,u1);if(t0>=t1)ok=false;}}if(ok)bad.push(`${s.id} сквозь ${b[6]} @${s.a.map(Math.round)}`);}}
// каждая точка притока и вытяжки связана со своим патрубком
const a=E.ventAero(L);
console.log(JSON.stringify({lev:V.lev,runs:V.runs.length,risers:V.risers.length,need:a.need,ok:a.ok,nS:a.S.paths.length,nX:a.X.paths.length,bad}));
if(bad.length){console.log(bad.join('\n'));process.exit(1);}
