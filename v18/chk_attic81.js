// ред. 81: всё, что поднимается сквозь чердак и кровлю (дымоход, трубы вентблока, фановая), — мимо балок, стропил, прогонов и воздуховодов;
// каналы вентблока — внутри блока; решётки чердаков — выше утеплителя и ниже кладки фронтона
const E=require(process.argv[2] || __dirname + '/engine.js');   // ред. 90: путь к движку — по умолчанию рядом
const L=E.buildLayout(E.WALL_T,E.FOUND.W,E.FOUND.H,'fbs');const V=L.sys.vent,rf=L.sys.roof,R=E.ROOF,bad=[];
const zIns=rf.z.joistT+R.ins-R.joist.h, hb=R.raft.b/2, jb=R.joist.b/2;
const B=V.block; if(!B) bad.push('нет vent.block');
const wood=[]; // [x0,x1,y0,y1,z0,z1,name]
for(const j of [...rf.joists,...(rf.sisters||[])]) wood.push([j.xc-jb,j.xc+jb,j.y0,j.y1,rf.z.ml,rf.z.joistT,'балка']);
for(const j of rf.boilerJ) wood.push([j.x0,j.x1,j.y-jb,j.y+jb,rf.z.ml,rf.z.joistT,'балка котельной']);
for(const p of [rf.purV,...rf.purS,rf.purE]) wood.push([p.x0,p.x1,p.y0,p.y1,p.z0,p.z1,'прогон']);
wood.push([rf.lezh.x0,rf.lezh.x1,rf.lezh.y0,rf.lezh.y1,rf.lezh.z0,rf.lezh.z1,'лежень']);
for(const p of rf.posts) wood.push([p.x-75,p.x+75,rf.lezh.y0,rf.lezh.y1,p.z0,p.z1,'стойка']);
for(const m of rf.ml) wood.push([m.x0,m.x1,m.y0,m.y1,rf.z.ml-R.ml.h,rf.z.ml,'мауэрлат']);
const pens=rf.pens.map(p=>({id:p.id,x:p.x,y:p.y,r:p.d/2,z0:p.id==='fan'?rf.zb(p.y)-300:rf.z.ceil,z1:p.top,need:p.id==='chim'?130:10,trim:p.trim}));
for(const p of pens){
  for(const w of wood){ if(p.z1<w[4]||p.z0>w[5])continue; const dx=Math.max(w[0]-p.x,0,p.x-w[1]),dy=Math.max(w[2]-p.y,0,p.y-w[3]),d=Math.hypot(dx,dy)-p.r; if(d<p.need)bad.push(`${p.id}: до «${w[6]}» ${Math.round(d)} мм, нужно ${p.need}`); }
  if(!p.trim) for(const r of rf.rafters){ const d=Math.abs(r.x-p.x)-hb-p.r; if(d<(p.id==='chim'?130:25))bad.push(`${p.id}: до стропила x=${Math.round(r.x)} ${Math.round(d)} мм`); }
  // воздуховоды рекуператора
  for(const r of V.runs)for(let i=1;i<r.pts.length;i++){const a=r.pts[i-1],b=r.pts[i]; if(Math.max(a[2],b[2])<p.z0||Math.min(a[2],b[2])>p.z1)continue; const vx=b[0]-a[0],vy=b[1]-a[1],l2=vx*vx+vy*vy,t=l2?Math.max(0,Math.min(1,((p.x-a[0])*vx+(p.y-a[1])*vy)/l2)):0,d=Math.hypot(a[0]+vx*t-p.x,a[1]+vy*t-p.y)-p.r-r.d/2; if(d<20)bad.push(`${p.id}: до воздуховода ${r.k} ${Math.round(d)} мм`);}
}
for(let i=0;i<pens.length;i++)for(let j=i+1;j<pens.length;j++){const a=pens[i],b=pens[j],d=Math.hypot(a.x-b.x,a.y-b.y)-a.r-b.r;if(d<100)bad.push(`${a.id} и ${b.id}: между трубами ${Math.round(d)} мм`);}
if(B){ for(const k of ['vk','vh','vb']){const p=rf.pens.find(q=>q.id===k),x=B.x[k[1]]; if(!p||Math.abs(p.x-x)>0.5||Math.abs(p.y-B.y)>0.5)bad.push(`${k}: выход не над каналом`); if(x-B.d/2<B.x0+50||x+B.d/2>B.x1-50)bad.push(`${k}: канал вне вентблока`);} 
  const o=V.points.find(p=>p.kind==='out'); if(Math.abs(o.x-B.x.b)>0.5)bad.push('решётка котельной не у своего канала');
  const hd=V.ducts[0],e=hd[hd.length-1]; if(Math.abs(e[0]-B.x.h)>0.5||e[1]<B.y0||e[1]>B.y1)bad.push('короб зонта не приходит в свой канал'); }
for(const g of rf.grilles){ const yf=Math.abs(g.y-g.w/2-rf.yR)>Math.abs(g.y+g.w/2-rf.yR)?g.y-g.w/2:g.y+g.w/2; if(g.z<zIns+10)bad.push(`решётка ${g.gable}: низ ${g.z} ниже утеплителя ${zIns}`); if(g.z+g.h>rf.zb(yf)-40)bad.push(`решётка ${g.gable}: верх у ската`);
  for(const p of pens){ if(g.gable==='W'&&p.x-p.r<600&&p.y+p.r>g.y-g.w/2&&p.y-p.r<g.y+g.w/2)bad.push(`решётка W закрыта трубой ${p.id}`);} }
for(const a of rf.atticV) if(!a.ok) bad.push('продухи чердака: '+a.name);
console.log(JSON.stringify({block:B&&B.x,boilerJ:rf.boilerJ.map(j=>Math.round(j.y)),gW:rf.grilles[0],zIns,bad}));
if(bad.length){console.log(bad.join('\n'));process.exit(1);}
