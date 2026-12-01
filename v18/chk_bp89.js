// проверка модели обвязки котельной: стыки концов, арматура на трубах, пересечения
const c = (()=>{const vm=require('vm'),fs=require('fs');const s=fs.readFileSync(__dirname+'/engine.js','utf8');const c={console,module:{},require};vm.createContext(c);vm.runInContext(s+';globalThis.__L=buildLayout(WALL_T,FOUND.W,FOUND.H,"fbs");',c);return code=>vm.runInContext(code,c)})();
const M = c('boilerPipes(__L)');
const d3 = (a, b) => Math.hypot(a[0]-b[0], a[1]-b[1], a[2]-b[2]);
const segs = p => p.pts.slice(1).map((q, i) => [p.pts[i], q]);
const ptSeg = (p, a, b) => { const ab = [b[0]-a[0], b[1]-a[1], b[2]-a[2]], l2 = ab[0]**2+ab[1]**2+ab[2]**2; let t = l2 ? ((p[0]-a[0])*ab[0]+(p[1]-a[1])*ab[1]+(p[2]-a[2])*ab[2])/l2 : 0; t = Math.max(0, Math.min(1, t)); return d3(p, [a[0]+ab[0]*t, a[1]+ab[1]*t, a[2]+ab[2]*t]); };
const ptPipe = (p, q) => Math.min(...segs(q).map(([a, b]) => ptSeg(p, a, b)));
function segSeg(p1, q1, p2, q2) { // min distance between segments
  const sub=(a,b)=>[a[0]-b[0],a[1]-b[1],a[2]-b[2]], dot=(a,b)=>a[0]*b[0]+a[1]*b[1]+a[2]*b[2];
  const d1=sub(q1,p1), d2=sub(q2,p2), r=sub(p1,p2), a=dot(d1,d1), e=dot(d2,d2), f=dot(d2,r); let s,t;
  if (a<=1e-9&&e<=1e-9) return d3(p1,p2);
  if (a<=1e-9){s=0;t=Math.max(0,Math.min(1,f/e));} else { const cc=dot(d1,r); if(e<=1e-9){t=0;s=Math.max(0,Math.min(1,-cc/a));} else { const b=dot(d1,d2), den=a*e-b*b; s=den>1e-9?Math.max(0,Math.min(1,(b*f-cc*e)/den)):0; t=(b*s+f)/e; if(t<0){t=0;s=Math.max(0,Math.min(1,-cc/a));} else if(t>1){t=1;s=Math.max(0,Math.min(1,(b-cc)/a));} } }
  const c1=[p1[0]+d1[0]*s,p1[1]+d1[1]*s,p1[2]+d1[2]*s], c2=[p2[0]+d2[0]*t,p2[1]+d2[1]*t,p2[2]+d2[2]*t]; return d3(c1,c2);
}
const inBox = (p, b, m = 2) => p[0] >= b[0]-m && p[0] <= b[1]+m && p[1] >= b[2]-m && p[1] <= b[3]+m && p[2] >= b[4]-m && p[2] <= b[5]+m;
const byId = Object.fromEntries(M.pipes.map(p => [p.id, p])), it = Object.fromEntries(M.items.map(i => [i.id, i]));
const fails = [];
for (const p of M.pipes) for (const [e, pt] of [[p.a, p.pts[0]], [p.b, p.pts[p.pts.length-1]]]) {
  let ok = false, why = '';
  if (!e) why = 'нет описания конца';
  else if (e.k === 'floor') ok = pt[2] === 0;
  else if (e.k === 'eq') ok = M.eqs[e.id] && inBox(pt, M.eqs[e.id].box);
  else if (e.k === 'tee') ok = byId[e.id] && ptPipe(pt, byId[e.id]) < 1;
  else if (e.k === 'join') { const q = byId[e.id]; ok = q && (d3(pt, q.pts[0]) < 1 || d3(pt, q.pts[q.pts.length-1]) < 1); }
  else if (e.k === 'item') ok = it[e.id] && d3(pt, it[e.id].at) < 160;
  else if (e.k === 'in') ok = byId[e.id] && ptPipe(pt, byId[e.id]) < byId[e.id].d / 2;
  else if (e.k === 'open') ok = true;
  if (!ok) fails.push(`конец ${p.id} ${JSON.stringify(e)} @${pt} ${why}`);
}
for (const i of M.items) if (i.on) { const d = ptPipe(i.at, byId[i.on]); if (d > 1) fails.push(`арматура ${i.id} не на трубе ${i.on}: ${d.toFixed(1)}`); }
// связность: какие трубы соединены (общий конец, тройник, арматура, оборудование) — для пропуска в проверке пересечений
const onIt = (p, q) => [p.a, p.b].some(e => e && e.k === 'item' && it[e.id] && it[e.id].on === q.id);
const linked = (p, q) => onIt(p, q) || onIt(q, p) || [p.a, p.b].some(e => e && (e.id === q.id)) || [q.a, q.b].some(e => e && e.id === p.id) ||
  [p.a, p.b].some(e => e && (e.k === 'eq' || e.k === 'item') && [q.a, q.b].some(f => f && f.k === e.k && f.id === e.id)) ||
  [p.pts[0], p.pts[p.pts.length-1]].some(a => [q.pts[0], q.pts[q.pts.length-1]].some(b => d3(a, b) < 1));
const clash = [];
for (let i = 0; i < M.pipes.length; i++) for (let j = i + 1; j < M.pipes.length; j++) { const p = M.pipes[i], q = M.pipes[j];
  let md = 1e9; for (const [a, b] of segs(p)) for (const [c2, e] of segs(q)) md = Math.min(md, segSeg(a, b, c2, e));
  const need = (p.d + q.d) / 2;
  if (md < need - 0.5 && !linked(p, q)) clash.push(`${p.id}×${q.id}: ${md.toFixed(1)} < ${need}`); }
// трубы сквозь чужое оборудование
for (const p of M.pipes) for (const e of Object.values(M.eqs)) {
  if ([p.a, p.b].some(x => x && x.k === 'eq' && x.id === e.id)) continue;
  if (e.id === 'ubox' || (e.id === 'us' || e.id === 'ur')) { continue; }
  const b = e.box, r = p.d / 2;
  for (const [a, q] of segs(p)) { const N = Math.max(2, Math.ceil(d3(a, q) / 5));
    for (let k = 0; k <= N; k++) { const t = k / N, pt = [a[0]+(q[0]-a[0])*t, a[1]+(q[1]-a[1])*t, a[2]+(q[2]-a[2])*t];
      let hit = pt[0] > b[0]-r && pt[0] < b[1]+r && pt[1] > b[2]-r && pt[1] < b[3]+r && pt[2] > b[4]-r && pt[2] < b[5]+r;
      if (hit && e.cyl) hit = Math.hypot(pt[0]-e.cyl.x, pt[1]-e.cyl.y) < e.cyl.r + r;
      if (hit && e.id === 'wh') hit = Math.hypot(pt[0]-(b[0]+b[1])/2, pt[1]-(b[2]+b[3])/2) < 295 + r;
      if (hit) { clash.push(`${p.id} сквозь ${e.id} @${pt.map(Math.round)}`); k = N + 1; } } } }
// арматура: шар радиуса R вокруг — не задевает чужие трубы
const RK = { valve: 22, mvalve: 30, filter: 30, filterM: 28, reducer: 28, gauge: 20, check: 18, safety: 20, drain: 20, union: 18, mixer: 26, tee: 14, sgroup: 30, tstat: 26, thermo: 20, pump: 50, bypass: 20, mini: 14, avalve: 16, flow: 10, servo: 14, airv: 10, treat: 55 };
for (const i of M.items) { const R = RK[i.kind]; if (!R) continue;
  for (const p of M.pipes) { if (p.id === i.on || (i.kind==='flow'||i.kind==='servo'||i.kind==='airv')) continue; if ([p.a, p.b].some(e => e && (e.id === i.id || e.id === i.on))) continue;
    const d = ptPipe(i.at, p); if (d < R + p.d / 2 - 0.5 && !(byId[i.on] && linked(byId[i.on], p) && d < 1)) clash.push(`арматура ${i.id} (${i.kind}) и труба ${p.id}: ${d.toFixed(0)} < ${R + p.d / 2}`); } }
const pos = [...new Set([...M.items.map(i => i.pos), ...Object.values(M.eqs).map(e => e.pos)].filter(Boolean))].sort((a,b)=>a.split('.').map(Number).reduce((s,v)=>s*100+v,0)-b.split('.').map(Number).reduce((s,v)=>s*100+v,0));
process.exitCode = fails.length || clash.length ? 1 : 0;   // ред. 90: падает сам
console.log(JSON.stringify({ pipes: M.pipes.length, items: M.items.length, eqs: Object.keys(M.eqs).length, traces: M.traces.length, len: M.len, pos, fails, clash }, null, 1));
