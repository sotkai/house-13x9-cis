// ред. 90: пересечения в 3D по всему дому — все детали из ящиков (ФБС, пояс, блоки, перемычки, утеплитель, доски каркаса,
// обрешётка и т. п.) на последних этапах стройки «Фасад» и «Отделка» (этапы накопительные — там стоит всё). Пара деталей,
// которые входят друг в друга глубже допуска TOL по всем трём осям, — пересечение. Наклонные стропила и вставки свесов
// (габарит у них не тело) не берутся: их проверяет chk_attic81.js. Пары, которые так и задуманы (узлы), — в ALLOWED с причиной.
// Запуск: сервер `python3 -m http.server 8772 --directory test`, затем node clash3d.js. Код выхода 1 — есть пересечения не из ALLOWED.
const { chromium } = require('playwright');
const TOL = +(process.env.TOL || 10);   // мм
// мягкое и заполнители: в них по проекту лежат трубы, профили, бруски — не пересечение
const SOFT = new Set(['wool', 'sand', 'eps', 'paintW', 'damp', 'wpf', 'wallIn', 'gutter', 'blind', 'osb', 'fac', 'screed', 'memb', 'plast']);
const DUCT = new Set(['vSup', 'vExt', 'vOut', 'nv', 'stp']);           // трубы и воздуховоды: сквозь стену — это отверстие, а не пересечение
const ALLOWED = {   // 'k1 × k2' (по алфавиту): почему так задумано
  'blkc × frame': 'подоконник заведён в откосы', 'blk2 × frame': 'подоконник заведён в откосы', 'blk × frame': 'подоконник заведён в откосы',
  'frame × vSup': 'рамка прохода воздуховода во внутреннем фронтоне', 'frame × vExt': 'рамка прохода воздуховода', 'stp × well': 'ливнёвка входит в дождеприёмник',
  'blk × nv': 'вытяжка кухни входит в канал вентблока', 'blk2 × nv': 'вытяжка кухни входит в канал вентблока',
  'blk × fm.wood': 'обвязка 100×150 над перегородкой опирается в стены на 150 мм', 'blk2 × fm.wood': 'обвязка 100×150 над перегородкой опирается в стены на 150 мм',
};
const SPECIAL = new Set(['eps × porch']);
// известные, ждут решения заказчика (ред. 90) — печатаются, но тест не валят; решённое — убрать отсюда
const KNOWN = {
  'conc × conc': 'перемычки 2ПБ17-2 и 2ПБ19-3 на Т-стыке несущих стен заходят одна в другую; ступень пятки фронтона на 43 мм в пятке',
  'blkc × conc': 'блок у Т-стыка стоит в месте перемычки 2ПБ17-2',
  'blk × conc': 'первый ряд вентблока (низ −0,185) заходит на 85 мм в пояс ФБС (верх −0,100) полосой 100 мм',
  'eps × porch': 'плита крыльца с зазором 20 мм от стены режет утеплитель цоколя 50 мм',
  'blk × vOut': 'колено воздуховода у восточного фронтона на 80 мм в кладке выше отверстия', 'blk2 × vOut': 'колено воздуховода у восточного фронтона на 80 мм в кладке выше отверстия',
  'cbat × vSup': 'спуск воздуховода к потолку проходит сквозь брусок обрешётки 25×100', 'cbat × vExt': 'то же — вытяжка', 'cbat × vOut': 'то же — наружный воздуховод',
};   // мягкое, но всё равно ошибка: плита крыльца не должна резать утеплитель цоколя
(async () => {
  const b = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
  const pg = await (await b.newContext({ viewport: { width: 1280, height: 800 } })).newPage();
  const errs = []; pg.on('pageerror', e => errs.push(String(e)));
  await pg.goto('http://127.0.0.1:8772/index.html'); await pg.waitForTimeout(1500);
  let bad = 0;
  for (const st of ['fac', 'fin']) {
    const items = await pg.evaluate(`((st) => {
      const S = window.__st; S.stage = st; S.sub = S.sub || {}; S.sub[st] = 999;
      const g = window.__stageBuild(st), MK = window.__matKeys(), out = [];
      g.updateMatrixWorld(true);
      g.traverse(o => {
        if (!o.isMesh) return; const mk = MK.get(o.material) || '?';
        if (o.userData.boxes) o.userData.boxes.forEach((bx, i) => { const d = o.userData.parts && o.userData.parts[i]; out.push({ k: d ? d.k : mk, id: d ? JSON.stringify(d) : mk + '#' + i, b: bx }); });
        else if (o.userData.boxes0) o.userData.boxes0.forEach((bx, i) => out.push({ k: mk, id: mk + '#' + i, b: bx }));
        else if (o.userData.part && !['raft', 'out', 'fascia', 'soffit'].includes(o.userData.part.k)) { o.geometry.computeBoundingBox(); const bb = o.geometry.boundingBox.clone().applyMatrix4(o.matrixWorld);
          out.push({ k: o.userData.part.k, id: JSON.stringify(o.userData.part), b: [bb.min.x * 1000, bb.max.x * 1000, bb.min.z * 1000, bb.max.z * 1000, bb.min.y * 1000, bb.max.y * 1000] }); }
      });
      return out; })('${st}')`);
    const pen = (a0, a1, c0, c1) => Math.min(a1, c1) - Math.max(a0, c0);
    const it = items.map(p => ({ ...p, b: [Math.min(p.b[0], p.b[1]), Math.max(p.b[0], p.b[1]), Math.min(p.b[2], p.b[3]), Math.max(p.b[2], p.b[3]), Math.min(p.b[4], p.b[5]), Math.max(p.b[4], p.b[5])] })).sort((a, c) => a.b[0] - c.b[0]);
    { const seen = new Map(); for (const p of it) { const h = p.b.map(Math.round).join(); const o = seen.get(h); if (!o || (String(o.k).startsWith('fm.') && !String(p.k).startsWith('fm.'))) seen.set(h, p); } it.splice(0, it.length, ...[...seen.values()].sort((a, c) => a.b[0] - c.b[0])); }   // одна деталь в двух сетках — один раз
    const groups = new Map();
    for (let i = 0; i < it.length; i++) for (let j = i + 1; j < it.length && it[j].b[0] < it[i].b[1] - TOL; j++) {
      const p = it[i], q = it[j]; const d = [pen(p.b[0], p.b[1], q.b[0], q.b[1]), pen(p.b[2], p.b[3], q.b[2], q.b[3]), pen(p.b[4], p.b[5], q.b[4], q.b[5])];
      if (Math.min(...d) <= TOL) continue;
      const key = [String(p.k), String(q.k)].sort().join(' × ');
      if ((p.k === q.k && p.k !== 'conc') || p.b.join() === q.b.join() || /G$/.test(p.k) || /G$/.test(q.k)) continue;   // стыки одного материала, дубли, призрачные слои
      if ((SOFT.has(p.k) || SOFT.has(q.k)) && !SPECIAL.has(key)) continue;
      const du = DUCT.has(p.k) ? p : DUCT.has(q.k) ? q : null, wa = du === p ? q : p;
      if (du && /^(blk|blk2|blkc|blkh|conc)$/.test(wa.k) && [0, 2, 4].some(a => du.b[a] <= wa.b[a] + 1 && du.b[a + 1] >= wa.b[a + 1] - 1 && wa.b[a + 1] - wa.b[a] < 400)) continue;   // насквозь через тонкое — отверстие
      if (!groups.has(key)) groups.set(key, { n: 0, ex: [] }); const g = groups.get(key); g.n++; if (g.ex.length < (process.env.SHOW ? 12 : 3)) g.ex.push(`${p.id} [${p.b.map(Math.round)}] ↔ ${q.id} [${q.b.map(Math.round)}] глубина ${d.map(Math.round).join('/')}`);
    }
    console.log(`\n== этап ${st}: деталей ${it.length}, групп пересечений ${groups.size}`);
    for (const [k, g] of [...groups].sort((a, c) => c[1].n - a[1].n)) { const ok = ALLOWED[k], kn = KNOWN[k]; if (!ok && !kn) bad++; console.log(`${ok ? '  (задумано: ' + ok + ')' : kn ? '  ! известно, ждёт решения: ' + kn + ' —' : '✗'} ${g.n}×  ${k}`); if (!ok) g.ex.forEach(e => console.log('      ' + e)); }
  }
  if (errs.length) { console.log('ошибки страницы', errs.slice(0, 3)); bad++; }
  process.exitCode = bad ? 1 : 0; await b.close();
})();
