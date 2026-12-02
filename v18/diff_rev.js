// ред. 90: дифференциальная проверка — прошлая редакция как эталон. Печатает все строки сметы и шаги плана, которые изменились
// на 108 наборах настроек. Запуск: node diff_rev.js <engine.js прошлой редакции> [engine.js новой]. ALLOWED содержит ключи строк сметы и шагов с ожидаемыми изменениями.
// Любое другое отличие даёт код выхода 1.
const A = require(require('path').resolve(process.argv[2])), B = require(process.argv[3] ? require('path').resolve(process.argv[3]) : __dirname + '/engine.js');
const ALLOWED = (process.env.ALLOWED || '').split(',').filter(Boolean);
const conf = [];
for (const gen of [true, false]) for (const soil of ['loam', 'sandM', 'clay']) for (const pad of ['sand9', 'none', 'fl12']) for (const drain of [false, true]) for (const [f, g] of [[100, 500], [0, 100], [400, 1500]]) conf.push({ gen, sec: { f, g, rows: 2 }, fd: { soil, pad, inner: 300, base: 'prep', drain } });
const one = (E, c) => { E.ELV.gen = c.gen; const L = E.buildLayout(E.WALL_T, E.FOUND.W, E.FOUND.H, 'fbs'); const fd = E.foundFbs(L, c.sec, c.fd); const e = E.estimateAll(L, fd, {}); E.estTotals(e, {}, {}); const st = E.planStages(L, fd, {});
  return { rows: new Map(e.rows.map(r => [r.st + '|' + r.grp + '|' + r.key + '|' + r.name, r])), steps: new Map(st.flatMap(s => s.steps.map(q => [q.id, JSON.stringify(q)]))) }; };
const ch = new Map();
for (const c of conf) { const a = one(A, c), b = one(B, c);
  for (const k of new Set([...a.rows.keys(), ...b.rows.keys()])) { const x = a.rows.get(k), y = b.rows.get(k); const d = !x ? 'новая' : !y ? 'убрана' : (x.qty !== y.qty || x.note !== y.note) ? `${x.qty}→${y.qty}${x.note !== y.note ? ' (примечание)' : ''}` : null; if (d) { const key = k + ' : ' + d; ch.set(key, (ch.get(key) || 0) + 1); } }
  for (const k of new Set([...a.steps.keys(), ...b.steps.keys()])) if (a.steps.get(k) !== b.steps.get(k)) { const key = 'шаг плана ' + k + (!a.steps.get(k) ? ' новый' : !b.steps.get(k) ? ' убран' : ' текст изменён'); ch.set(key, (ch.get(key) || 0) + 1); } }
console.log('настроек', conf.length); for (const [k, n] of ch) console.log(`${n}×  ${k}`);
const unexpected = [...ch.keys()].filter(k => !ALLOWED.some(a => k.includes(a)));
if (unexpected.length) { console.log(`\nне в списке ожидаемых (ALLOWED): ${unexpected.length}`); process.exitCode = 1; }
