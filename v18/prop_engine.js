// ред. 90: property-тесты движка — случайные настройки (грунт, подушка, отметки, дренаж, генератор, бригада) против 7 инвариантов.
// Запуск: node prop_engine.js [engine.js] [число вариантов, по умолчанию 1500]
// property-тесты движка «Дом 13×9»: случайные настройки, инварианты
const E = require(process.argv[2] ? require('path').resolve(process.argv[2]) : __dirname + '/engine.js');
const N = +process.argv[3] || 1500;
let seed = 12345; const rnd = () => (seed = (seed * 1103515245 + 12345) % 2147483648) / 2147483648;
const pick = a => a[Math.floor(rnd() * a.length)];
const fails = {}; const F = (k, m) => { (fails[k] = fails[k] || []).push(m); };
const bad = /NaN|undefined|Infinity|\[object|null/;
const scanStr = (o, path, k, seen = new Set()) => { if (o == null || seen.has(o)) return; if (typeof o === 'string') { if (bad.test(o)) F(k, path + ': ' + o.slice(0, 160)); return; } if (typeof o === 'number') { if (!Number.isFinite(o)) F(k, path + ' = ' + o); return; } if (typeof o !== 'object') return; seen.add(o); for (const [kk, v] of Object.entries(o)) if (typeof v !== 'function') scanStr(v, path + '.' + kk, k, seen); };
const Lc = {};
const lay = gen => { E.ELV.gen = gen; return Lc[gen] || (Lc[gen] = E.buildLayout(E.WALL_T, E.FOUND.W, E.FOUND.H, 'fbs')); };
const stIds = E.EST_STAGES.map(s => s.id);
const run = c => {
  E.ELV.gen = c.gen; const L = lay(c.gen);
  const fd = E.foundFbs(L, c.sec, c.fd);
  const est = E.estimateAll(L, fd, { cover: 'prof', sewer: 'bio' });
  const tot = E.estTotals(est, c.ov, c.crew);
  return { L, fd, est, tot };
};
const sig = r => JSON.stringify(r.est.rows.map(q => [q.key, q.qty, q.st])) + '|' + r.tot.total.toFixed(2);
const cases = [];
const base = { gen: true, sec: { f: 100, g: 500, rows: 2 }, fd: { soil: 'loam', pad: 'sand9', inner: 300, base: 'prep', drain: false }, crew: Object.fromEntries(stIds.map(s => [s, false])), ov: {} };
cases.push(base, Object.assign({}, base, { gen: false }));
for (let i = 0; i < N; i++) cases.push({
  gen: rnd() < 0.5,
  sec: { f: 10 * Math.floor(rnd() * 41), g: 100 + 50 * Math.floor(rnd() * 29), rows: 2 },
  fd: { soil: pick(E.SOILS).id, pad: pick(E.PADS).id, inner: pick([0, 100, 200, 300, 400, 500]), base: 'prep', drain: rnd() < 0.5 },
  crew: Object.fromEntries(stIds.map(s => [s, rnd() < 0.5])), ov: {} });
let n = 0; const first = {};
for (const c of cases) {
  const id = JSON.stringify({ g: c.gen, s: c.sec, f: c.fd });
  let r; try { r = run(c); } catch (e) { F('исключение в расчёте', id + ' ' + e.message); continue; }
  n++;
  // 1. строки сметы конечные и положительные, тексты без NaN/undefined
  for (const q of r.est.rows) { if (!(q.qty > 0) || !Number.isFinite(q.qty)) F('кол-во ≤0/NaN', id + ' ' + q.key + ' ' + q.qty); if (bad.test(q.name + q.note)) F('текст сметы', q.key + ': ' + q.name + ' / ' + q.note); }
  // 2. итог = сумма этапов; материалы ≥ 0
  const sm = Object.values(r.tot.st).reduce((s, q) => s + q.mat + q.work, 0);
  if (Math.abs(sm * (1 + r.tot.rate) - r.tot.total) > 0.01) F('итог ≠ сумма этапов', id);
  // 3. монотонность: бригада на всех этапах не дешевле, чем «всё сами»
  const allC = E.estTotals(r.est, c.ov, Object.fromEntries(stIds.map(s => [s, true]))).total, none = E.estTotals(r.est, c.ov, {}).total;
  if (allC < none - 0.01) F('бригада дешевле, чем сами', id);
  // 4. рост цены любой позиции не уменьшает итог
  const k = pick(r.est.rows).key; const p0 = E.estPrice(k, {}); const t1 = E.estTotals(r.est, { [k]: { p: p0.p * 2 + 1, w: p0.w * 2 + 1 } }, c.crew).total;
  if (t1 < r.tot.total - 0.01) F('цена выше — итог ниже', id + ' ' + k);
  // 5. материалы фундамента неотрицательные
  try { for (const q of E.foundMaterials(r.fd, r.L).rows) if (!(q.qty >= 0) ) F('фундамент: кол-во <0/NaN', id + ' ' + q.name + ' ' + q.qty); } catch (e) { F('исключение foundMaterials', id + ' ' + e.message); }
  // 6. план работ: деньги этапов плана = итог сметы (каждая строка ровно в одном этапе)
  try {
    const st = E.planStages(r.L, r.fd, { cover: 'prof', sewer: 'bio' });
    const sch = E.planSchedule(st, '2027-04-01');
    for (const s of st) { const q = sch[s.id]; if (!(q.end >= q.start)) F('план: конец раньше начала', s.id); for (const a of s.after) if (sch[a] && q.start < sch[a].end - 1) F('план: этап раньше предшественника', s.id + ' < ' + a); }
    scanStr(st.map(s => ({ t: s.title, st: s.steps.map(x => [x.t, x.txt, x.title, x.text]) })), 'plan', 'план: NaN/undefined в тексте');
    E.estTotals(r.est, c.ov, c.crew);   // восстановить r.sum после проверок 3–4 (estTotals пишет в строки)
    const pc = E.planCosts(r.est.rows, c.crew, r.tot.rate), ps = Object.values(pc).reduce((s, q) => s + q.total, 0);
    if (Math.abs(ps - r.tot.total) > 1) F('план: деньги этапов ≠ итог сметы', `${id} план ${ps.toFixed(0)} смета ${r.tot.total.toFixed(0)}`);
    // каждая строка ровно в одном этапе
    if (n <= 3) { const cnt = new Map(); const PC = Object.keys(pc); /* через вызовы planCosts по одной строке */
      for (const q of r.est.rows) { const one = E.planCosts([q], c.crew, 0); const hits = Object.entries(one).filter(([, v]) => v.mat + v.workAll > 0).map(([kk]) => kk); if (hits.length !== 1 && q.sum > 0) F('строка сметы не в одном этапе плана', `${q.st}/${q.grp}/${q.key} → [${hits}]`); } }
    try { const dv = E.deliveryPlan(st, sch, r.est.rows, E.dlvKits(r.L, r.fd)); scanStr(dv, 'dlv', 'доставки: NaN/undefined'); } catch (e) { F('исключение deliveryPlan (на странице молча пусто)', id + ' ' + e.message); }
  } catch (e) { F('исключение в плане', id + ' ' + e.message); }
  // 7. идемпотентность / нет скрытого состояния: повтор расчёта этих же настроек после других даёт то же
  if (first[id]) { if (first[id] !== sig(r)) F('повтор даёт другой результат', id); } else first[id] = sig(r);
}
// повтор базового варианта в конце (после всех случайных — проверка кэшей)
const rb = run(base), rb2 = sig(rb);
if (rb2 !== first[JSON.stringify({ g: base.gen, s: base.sec, f: base.fd })]) F('кэш: базовый вариант после других настроек другой', '');
console.log('вариантов посчитано:', n, 'из', cases.length);
for (const [k, v] of Object.entries(fails)) { console.log(`\n✗ ${k}: ${v.length}`); [...new Set(v)].slice(0, 6).forEach(x => console.log('   ' + x)); }
if (!Object.keys(fails).length) console.log('все инварианты выполнены');
process.exitCode = Object.keys(fails).length ? 1 : 0;   // падает сам
