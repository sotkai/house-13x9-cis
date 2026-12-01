// ---------- чертежи кровли и разрезы: лист поверх модели, как чертежи тёплого пола ----------
// Свой расчёт раскладки: модель дома подписывается на смену стены через api.onWall
function initRoofDrawing() {
  const RN = { kitchen: 'Кухня-гостиная', room1: 'Комната №1', room2: 'Комната №2', room3: 'Комната №3', bath1: 'С/У (ванна)', bath2: 'С/У (душ)',
    hall: 'Холл', entry: 'Прихожая', boiler: 'Котельная', wardrobe: 'Гардероб' };
  const F = ruFmt;
  const esc = s => String(s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const EL = v => (Math.abs(v) < 0.5 ? '±0,000' : (v > 0 ? '+' : '−') + F(Math.abs(v) / 1000, 3));
  const VIEWS = [['plan', 'План кровли'], ['rafters', 'Стропила'], ['s1', 'Разрез 1-1'], ['s2', 'Разрез 2-2'], ['s3', 'Разрез 3-3'], ['gables', 'Фронтоны'], ['calc', 'Расчёт'], ['mat', 'Ведомость'], ['cut', 'Раскрой']];
  const NOSVG = ['calc', 'mat', 'cut'];
  const ICON_BACK = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M15 5l-7 7 7 7"/></svg>';
  let T = WALL_T, model = null, rf = null, fd = null, mode = 'plan', cover = 'prof', view = [0, 0, 15000, 11000], vis = view, standalone = false;
  let fsec = { f: 100, g: 500, rows: 2 }, fopt = {};
  const api = { onWall: null, onClose: null, price: null };
  const root = document.createElement('section');
  root.id = 'roofApp'; root.className = 'fp-app'; root.hidden = true; root.setAttribute('aria-label', 'Кровля и разрезы');
  root.innerHTML = `
  <header class="fp-head">
    <button type="button" class="fp-back" id="rpBack">${ICON_BACK}<span>Модель дома</span></button>
    <div class="fp-title"><h1>Кровля и разрезы</h1><p id="rpSubtitle"></p></div>
    <div class="fp-actions">
      <button type="button" class="chip" id="rpPrint">Печать</button>
    </div>
  </header>
  <nav class="fp-nav" aria-label="Лист чертежей">${VIEWS.map(([k, t]) => `<button type="button" class="chip" data-view="${k}" aria-pressed="${k === 'plan'}">${t}</button>`).join('')}</nav>
  <div class="fp-work">
    <main class="fp-main">
      <div class="fp-box" id="rpBox">
        <div class="fp-toolbar">
          <button type="button" class="chip tape" id="rpDims" aria-pressed="true">Размеры</button>
          <div class="fp-zoom"><button type="button" class="icon" id="rpMinus" aria-label="Отдалить">−</button><button type="button" class="chip" id="rpFit">Вписать</button><button type="button" class="icon" id="rpPlus" aria-label="Приблизить">+</button></div>
        </div>
        <div class="fp-stage" id="rpStage"><svg id="rpSvg" class="fp-svg rp-svg" xmlns="http://www.w3.org/2000/svg" role="img" aria-label="Чертёж кровли"><style id="rpStyle"></style><defs id="rpDefs"></defs><g id="rpBase"></g><g id="rpDyn"></g></svg></div>
        <div class="fp-legend" id="rpLegend"></div>
        <p class="fp-caption" id="rpCaption"></p>
      </div>
      <div class="fp-card fp-tables" id="rpTables"></div>
    </main>
    <aside class="fp-aside">
      <div class="fp-card" id="rpSummary"></div>
      <div class="fp-card fp-note"><p>Шпильки Мауэрлата — при заливке верхнего пояса, пятки — при кладке фронтонов. Свод на трёх прогонах — показать конструктору.</p></div>
    </aside>
  </div>
  <footer class="fp-footer" id="rpFooter"></footer>`;
  document.body.appendChild(root);
  const by = id => root.querySelector('#' + id);
  const svg = by('rpSvg'), styleEl = by('rpStyle'), defsEl = by('rpDefs'), baseG = by('rpBase'), dynG = by('rpDyn');
  const PRINT = [1497, 869];
  let printing = false, saved = null;
  const stageSize = () => { if (printing) return PRINT; const r = svg.getBoundingClientRect(); return [r.width, r.height]; };
  const touch = matchMedia('(pointer: coarse)').matches;
  const dimsOn = () => by('rpDims').getAttribute('aria-pressed') === 'true';
  const compact = () => { const [w] = stageSize(); return w > 0 && w < 700; };   // телефон: без выносок, подписи короче
  const COV = () => COVERS[cover];
  const roomName = id => RN[id] || (model.rooms.find(r => r.id === id) || { name: id }).name;

  // ---- примитивы: план — в мм как есть, разрезы — (u, −z) ----
  const P = p => p.map(v => Math.round(v * 10) / 10).join(' ');
  const R4 = (x0, y0, x1, y1, cls) => `<rect x="${Math.min(x0, x1)}" y="${Math.min(y0, y1)}" width="${Math.abs(x1 - x0)}" height="${Math.abs(y1 - y0)}" class="${cls}"/>`;
  const RZ = (u0, u1, z0, z1, cls) => R4(u0, -z1, u1, -z0, cls);                        // прямоугольник разреза
  const PG = (pts, cls) => `<polygon points="${pts.map(p => P(p)).join(' ')}" class="${cls}"/>`;
  const PZ = (pts, cls) => PG(pts.map(([u, z]) => [u, -z]), cls);
  const PL = (pts, cls) => `<polyline points="${pts.map(p => P(p)).join(' ')}" class="${cls}"/>`;
  const PLZ = (pts, cls) => PL(pts.map(([u, z]) => [u, -z]), cls);
  const SG = (a, b, cls = 'ln') => `<path d="M${P(a)} L${P(b)}" class="${cls}"/>`;
  const txt = (x, y, s, cls = '', anchor = 'middle') => `<text x="${Math.round(x)}" y="${Math.round(y)}" text-anchor="${anchor}" dominant-baseline="middle" class="t ${cls}">${esc(s)}</text>`;
  const CIR = (x, y, r, cls) => `<circle cx="${Math.round(x)}" cy="${Math.round(y)}" r="${Math.round(r)}" class="${cls}"/>`;

  // ---- геометрия, общая для разрезов ----
  const sec = { s1: null, s2: null, s3: null };
  function sections() {
    const w = id => model.walls.find(q => q.id === id), op = (wid, id) => (w(wid).openings || []).find(o => o.id === id);
    const o1 = op('S', 'ОК-01'), o6 = op('N', 'ОК-06'), o3 = op('S', 'ОК-03'), o4 = op('N', 'ОК-04');
    const clamp = (v, a, b) => Math.min(b - 150, Math.max(a + 150, v));
    sec.s1 = { kind: 'x', at: clamp((o1.a + o1.b) / 2, o6.a, o6.b), title: 'Разрез 1-1 — поперёк кухни-гостиной и котельной' };
    sec.s2 = { kind: 'x', at: (Math.max(o3.a, o4.a) + Math.min(o3.b, o4.b)) / 2, title: 'Разрез 2-2 — поперёк комнат №3 и №1' };
    sec.s3 = { kind: 'y', at: rf.yR, title: 'Разрез 3-3 — вдоль конька' };
  }
  // помещения вдоль линии разреза: интервалы по u
  function roomsAlong(s) {
    const out = [], L0 = s.kind === 'x' ? 0 : 0, L1 = s.kind === 'x' ? model.H : model.W;
    for (const r of model.rooms) {
      let a = null;
      for (let u = L0; u <= L1; u += 25) {
        const inside = s.kind === 'x' ? inPoly(r.poly, s.at, u) : inPoly(r.poly, u, s.at);
        if (inside && a === null) a = u;
        if ((!inside || u + 25 > L1) && a !== null) { out.push({ id: r.id, a, b: u }); a = null; }
      }
    }
    return out;
  }
  // стены, которые режет плоскость: u0..u1, высота, проёмы
  function wallsCut(s) {
    const res = [], z = rf.z;
    for (const wl of model.walls) {
      const along = s.kind === 'x' ? wl.dir === 'x' : wl.dir === 'y';
      if (!along) continue;
      const lo = s.kind === 'x' ? wl.x0 : wl.y0, hi = s.kind === 'x' ? wl.x1 : wl.y1;
      if (s.at < lo || s.at > hi) continue;
      const u0 = s.kind === 'x' ? wl.y0 : wl.x0, u1 = s.kind === 'x' ? wl.y1 : wl.x1;
      const bearing = wl.outer || wl.bearing;
      const o = (wl.openings || []).find(q => s.at >= q.a && s.at <= q.b);
      // перегородка ГКЛ — от стяжки до низа балок; вентблок — до потолка
      res.push({ id: wl.id, u0, u1, bearing, outer: wl.outer, vent: wl.vent, gkl: !!wl.gkl, z0: bearing ? fd.z.beltTop : wl.gkl ? -FND.fin.stone : fd.o.base === 'prep' ? fd.z.xpsBot : 0, z1: bearing ? z.masonry : wl.gkl ? z.ml : z.ceil, op: o || null });
    }
    return res;
  }

  // ---- разрез: плоскость x = at (поперечный, u = y) или y = at (продольный, u = x) ----
  function sectionSvg(s) {
    const z = rf.z, R = ROOF, cov = COV(), W = model.W, H = model.H, c = rf.c;
    const LEN = s.kind === 'x' ? H : W, o = R.eave;
    let g = '';
    // грунт, ленты ФБС с поясом, пол по грунту, цоколь и отмостка — из модуля фундамента
    g += fndCutSvg(fd, model, { kind: s.kind, at: s.at });
    // стены
    for (const wl of wallsCut(s)) {
      const cls = wl.vent ? 'wl part' : wl.bearing ? 'wl' : 'wl part gk';
      if (wl.op) {
        g += RZ(wl.u0, wl.u1, wl.z0, wl.op.sill, cls) + RZ(wl.u0, wl.u1, wl.op.top + (wl.bearing ? 140 : 0), wl.z1, cls);
        if (wl.bearing) g += RZ(wl.u0, wl.u1, wl.op.top, wl.op.top + 140, 'cc');
        if (wl.op.kind === 'win') {
          const m = (wl.u0 + wl.u1) / 2, outU = wl.u0 < LEN / 2 ? wl.u0 : wl.u1, sg = wl.u0 < LEN / 2 ? -1 : 1;
          g += RZ(m - 35, m + 35, wl.op.sill, wl.op.top, 'winf') + RZ(outU - sg * 40, outU + sg * 60, wl.op.sill - 25, wl.op.sill, 'cc');
        }
      } else g += RZ(wl.u0, wl.u1, wl.z0, wl.z1, cls);
      // верхний пояс: у наружной стены снаружи — вкладыш ЭППС 100, бетон — изнутри; у несущей — бетон во всю толщину
      if (wl.bearing && wl.outer) { const out0 = wl.u0 < LEN / 2; g += RZ(out0 ? wl.u0 : wl.u1 - 100, out0 ? wl.u0 + 100 : wl.u1, z.masonry, z.top, 'eps') + RZ(out0 ? wl.u0 + 100 : wl.u0, out0 ? wl.u1 : wl.u1 - 100, z.masonry, z.top, 'cc'); }
      else if (wl.bearing) g += RZ(wl.u0, wl.u1, z.masonry, z.top, 'cc');
    }
    // фронтоны в продольном разрезе: стена над поясом до стропил, подушка и дверца
    if (s.kind === 'y') for (const gb of rf.gables) {
      const top = rf.zb(s.at) - R.gap, pd = rf.pads.find(p => p.id === gb.id && s.at >= p.y0 - 1 && s.at <= p.y1 + 1);
      let parts = [[z.top, pd ? pd.z0 : top]];
      // дверца чердака: над ней монолитная перемычка до низа пятки — в разрезе бетоном
      const dl = gb.id === 'E' && rf.door.lint, inL = dl && s.at >= dl.y0 && s.at <= dl.y1;
      if (gb.id === 'E') parts = [[z.top, rf.door.z0], [inL ? dl.z1 : rf.door.z1, pd ? pd.z0 : top]];
      // бетон перемычки и пятки — шириной T − 100, по бокам — пластины блока 50 мм
      const shell = (x0, x1, z0, z1) => (x0 > gb.x0 + 1 ? RZ(gb.x0, x0, z0, z1, 'wl') : '') + (x1 < gb.x1 - 1 ? RZ(x1, gb.x1, z0, z1, 'wl') : '');
      if (inL) g += RZ(dl.x0, dl.x1, dl.z0, dl.z1, 'cc pad') + shell(dl.x0, dl.x1, dl.z0, dl.z1);
      for (const [a, b] of parts) if (b > a) g += RZ(gb.x0, gb.x1, a, b, 'wl');
      if (pd) g += RZ(pd.x0, pd.x1, pd.z0, pd.z1, 'cc pad') + shell(pd.x0, pd.x1, pd.z0, pd.z1) + (pd.step ? RZ(pd.step.x0, pd.step.x1, pd.step.z0, pd.step.z1, 'cc pad') : '');
      if (gb.id === 'E') g += RZ(gb.x0 + 40, gb.x1 - 40, rf.door.z0, rf.door.z1, 'winf');
      // над пяткой — кладка до стропил вокруг прогона не идёт: прогон проходит насквозь
    }
    // поперечный разрез: фронтон за плоскостью — контуром
    if (s.kind === 'x') {
      const gb = s.at < c.XWm ? rf.gables.find(q => q.id === 'W') : rf.gables.find(q => q.id === 'E');
      g += PLZ(gb.poly, 'hid');
    }
    // Мауэрлат
    for (const m of rf.ml) {
      if (s.kind === 'x' && s.at >= m.x0 && s.at <= m.x1) g += RZ(m.y0, m.y1, z.top, z.ml, 'wd');
    }
    // стропила: лента от карниза до карниза; в продольном — торцы ног у конька
    if (s.kind === 'x') {
      const us = [-o, rf.yR, H + o], bot = us.map(u => [u, rf.zb(u)]), top = us.map(u => [u, rf.zt(u)]);
      g += PZ([...bot, ...top.reverse()], 'wd rafter');
      // контробрешётка, настил и покрытие
      const cb = us.map(u => [u, rf.zt(u) + 50 / rf.ca]), cv = us.map(u => [u, rf.zr(u, cov)]);
      g += PZ([...us.map(u => [u, rf.zt(u)]), ...cb.slice().reverse()], 'cbat');
      g += PZ([...cb, ...cv.slice().reverse()], 'roof');
      // свесы: лобовая доска, подшивка, желоб
      for (const [u, sgn] of [[-o, 1], [H + o, -1]]) {
        g += RZ(u - (sgn > 0 ? 25 : 0), u + (sgn > 0 ? 0 : 25), rf.zb(u) - 30, rf.zr(u, cov) + 10, 'wd');
        g += `<path d="M${P([u - sgn * 30, -(rf.zb(u) + 20)])} a 70 70 0 0 0 ${-sgn * 140} 0" class="gut"/>`;
      }
      // свод в кухне: утеплитель в толще стропил и поперечный слой, отделка
      const inV = s.at > c.Lp && s.at < c.XWm;
      if (inV) {
        const a = c.Tp, b = c.BTm, u2 = [a, rf.yR, b];
        g += PZ([...u2.map(u => [u, rf.zb(u) - 45]), ...u2.slice().reverse().map(u => [u, rf.zt(u)])], 'ins');
        g += PLZ(u2.map(u => [u, rf.zIn(u)]), 'lin');
        // стенка над котельной до ската, утеплённая
        g += RZ(rf.closure.y0, rf.closure.y1, rf.closure.z0, rf.closure.z1, 'frame');
        // перекрытие котельной: балки поперёк — в разрезе торцами
        g += RZ(c.BTp, c.Bo, z.ml, z.ml + R.ins, 'ins') + SG([c.BTp, -z.ceil], [c.Bo, -z.ceil], 'lin');
        for (const bj of rf.boilerJ) g += RZ(bj.y - 25, bj.y + 25, z.ml, z.joistT, 'wd');
        // прогоны свода — сечения: коньковый и два боковых
        g += RZ(rf.purV.y0, rf.purV.y1, rf.purV.z0, rf.purV.z1, 'gl');
        for (const p of rf.purS) g += RZ(p.y0, p.y1, p.z0, p.z1, 'gl');
      } else {
        // холодный чердак: балки (ближние — контуром), утеплитель, подшивка, лежень, прогон, стойка за плоскостью
        g += RZ(c.Tp, c.Bo, z.ml, z.ml + R.ins, 'ins');
        { const jc = rf.jCut || { d: 0, len: 0 }, a = R.ml.off, b = H - R.ml.off;     // торцы балок у карниза — со срезом по скату
          g += PZ([[a, z.ml], [rf.LWc, z.ml], [rf.LWc, z.joistT], [a + jc.len, z.joistT], [a, z.joistT - jc.d]], 'wd far') + PZ([[rf.LWc, z.ml], [b, z.ml], [b, z.joistT - jc.d], [b - jc.len, z.joistT], [rf.LWc, z.joistT]], 'wd far'); }
        g += SG([c.Tp, -z.ceil], [c.Bo, -z.ceil], 'lin');
        g += RZ(rf.lezh.y0, rf.lezh.y1, rf.lezh.z0, rf.lezh.z1, 'wd');
        g += RZ(rf.purE.y0, rf.purE.y1, rf.purE.z0, rf.purE.z1, 'wd');
        const pst = rf.posts.reduce((m, p) => (Math.abs(p.x - s.at) < Math.abs(m.x - s.at) ? p : m), rf.posts[0]);
        if (pst) g += RZ(rf.yR - R.post.b / 2, rf.yR + R.post.b / 2, pst.z0, pst.z1, 'wd far');
        g += RZ(rf.yR - 300, rf.yR + 300, z.ml + R.ins, z.ml + R.ins + 12, 'osb');
      }
    } else {
      // вдоль конька: покрытие у конька, торцы стропил, прогоны и стойки в длину
      const xa = -R.over, xb = W + R.over, zB = rf.zb(s.at), zT = rf.zt(s.at), zR = rf.zr(s.at, cov);
      g += RZ(c.Lp, c.XWm, zB - 45, zT, 'ins');
      for (const r of rf.rafters) g += RZ(r.x - 25, r.x + 25, zB, zT, 'wd');
      g += RZ(xa, xb, zT, zT + 50 / rf.ca, 'cbat') + RZ(xa, xb, zT + 50 / rf.ca, zR, 'roof');
      g += PZ([[xa + 300, zR], [xb - 300, zR], [xb - 300, zR + 60], [xa + 300, zR + 60]], 'roof ridgecap');
      g += RZ(rf.purV.x0, rf.purV.x1, rf.purV.z0, rf.purV.z1, 'gl');
      g += RZ(rf.purE.x0, rf.purE.x1, rf.purE.z0, rf.purE.z1, 'wd');
      for (const jx of rf.purEJoints) g += SG([jx, -rf.purE.z0], [jx, -rf.purE.z1], 'ln joint');
      for (const p of rf.posts) g += RZ(p.x - R.post.b / 2, p.x + R.post.b / 2, p.z0, p.z1, 'wd');
      g += RZ(rf.lezh.x0, rf.lezh.x1, rf.lezh.z0, rf.lezh.z1, 'wd');
      // балки перекрытия поперёк — торцы
      g += RZ(c.XWp, c.Rm, z.ml, z.ml + R.ins, 'ins') + SG([c.XWp, -z.ceil], [c.Rm, -z.ceil], 'lin');
      for (const j of [...rf.joists.filter(q => q.side === 'N'), ...rf.sisters]) g += RZ(j.xc - ROOF.joist.b / 2, j.xc + ROOF.joist.b / 2, z.ml, z.joistT, 'wd');
      // свод: отделка по коньку
      g += SG([c.Lp, -rf.zIn(s.at)], [c.XWm, -rf.zIn(s.at)], 'lin');
    }
    return g;
  }
  // подписи и размеры разреза — в слое, который пересчитывается под масштаб
  function sectionDyn(s, k) {
    const z = rf.z, cov = COV(), W = model.W, H = model.H, c = rf.c, R = ROOF;
    const LEN = s.kind === 'x' ? H : W, L0 = s.kind === 'x' ? -R.eave : -R.over;
    let d = '';
    // помещения
    const cpS = compact();
    for (const r of roomsAlong(s)) if (r.b - r.a > (cpS ? 2600 : 900)) d += txt((r.a + r.b) / 2, -1250, roomName(r.id), 'room');
    if (cpS) { /* на телефоне подписи слоёв — в ведомости */ } else if (s.kind === 'x' && s.at < c.XWm) {
      d += txt((c.Tp + rf.yR) / 2, -(rf.zIn((c.Tp + rf.yR) / 2) - 260), 'свод по стропилам', 'sub');
      d += txt((c.BTp + c.Bo) / 2 + 300, -(z.ml + R.ins + 260), 'чердак', 'sub');
    } else if (s.kind === 'x') d += txt(rf.yR - 1600, -(z.ml + R.ins + 300), 'холодный чердак', 'sub');
    else { d += txt((c.XWp + c.Rm) / 2, -(z.ml + R.ins + 300), 'холодный чердак', 'sub'); d += txt((c.Lp + c.XWm) / 2, -(rf.zIn(s.at) - 300), 'свод', 'sub'); }
    // отметки слева
    const ux = L0 - (cpS ? 60 * k : 260 * Math.min(1, k / 6) + 300);
    const marks = [[0, 'пол'], [fd.z.beltTop, ''], [z.top, 'верх пояса'], [z.ml, 'Мауэрлат'], [z.ridge[cov.id], 'конёк']];
    if (s.kind === 'x' && s.at < c.XWm && !cpS) marks.push([rf.vault.hRidge, 'свод']);
    marks.push([fd.z.ground, 'земля'], [fd.z.base, cpS ? '' : 'низ ФБС']);
    let lastZ = null;
    for (const [zz, note] of marks.sort((a, b) => b[0] - a[0])) {
      if (lastZ !== null && Math.abs(lastZ - zz) < 11 * k) continue;
      lastZ = zz;
      const tri = 5 * k, y = -zz;
      d += `<path d="M${P([ux - tri, y - tri * 1.2])} L${P([ux + tri, y - tri * 1.2])} L${P([ux, y])} Z" class="elm"/>` + SG([ux - 3 * tri, y], [ux + 18 * tri, y], 'ln elm-l');
      d += txt(ux + 2 * tri, y - tri * 2.4, EL(zz) + (note && !cpS ? ' ' + note : ''), 'el', 'start');
    }
    // размеры: по осям наружных граней и свесы
    if (dimsOn()) {
      const yD = -(fd.z.base) + 450 + 24 * k;
      const D = (a, b, cap) => dimH(a, b, yD, cap, k);
      d += D(0, LEN, F(LEN));
      d += dimH(L0, 0, yD + 22 * k, F(-L0), k) + dimH(LEN, LEN - L0, yD + 22 * k, F(-L0), k);
      if (s.kind === 'x') {
        // уклон
        const ua = 1800, za = rf.zr(ua, cov) + 250;
        d += txt(ua, -za, `${R.pitch}°`, 'big');
      }
      // высоты: потолок, свод, конёк
      if (s.kind === 'x' && !cpS) {
        const um = s.at < c.XWm ? rf.yR + 700 : rf.c.Tp + 450;
        d += dimV(0, s.at < c.XWm ? rf.zIn(um) : z.ceil, um, s.at < c.XWm ? `${F(rf.zIn(um))} до свода` : `${F(z.ceil)} до потолка`, k);
      }
    }
    // пирог: выноска с подписью слоёв
    const pie = compact() ? null : s.kind === 'x' && s.at < c.XWm ? pieVault(cov) : s.kind === 'x' ? pieCold(cov) : null;
    if (pie) {
      const ua = 2500, za = rf.zr(ua, cov);
      const tx = ua - 1400, tz = za + 900 + 14 * k * pie.length;
      d += SG([ua, -za], [tx + 60 * k, -tz + 6 * k], 'ln lead');
      pie.forEach((line, i) => { d += txt(tx, -tz + i * 13 * k + 10 * k, line, i === 0 ? 'pie b' : 'pie', 'start'); });
      // чердачное перекрытие: над комнатами в 2-2, над котельной в 1-1
      const at = pieAttic(), ua2 = s.at < c.XWm ? (c.BTp + c.Bo) / 2 : rf.LWc + 2200, za2 = z.ml + 120;
      const tx2 = H + R.eave + 350, tz2 = z.ml - 200;
      d += SG([ua2, -za2], [tx2 - 20 * k, -tz2 - 4 * k], 'ln lead');
      at.forEach((line, i) => { d += txt(tx2, -tz2 + i * 13 * k + 6 * k, line, i === 0 ? 'pie b' : 'pie', 'start'); });
    }
    return d;
  }
  const pieVault = cov => ['Свод (сверху вниз):', ...cov.pie, 'Стропила 50×200, минвата 200', 'Брусок 50×50 поперёк, минвата 50', 'Пароизоляция с проклейкой', 'Натяжной потолок по скатам; прогоны — в коробах'];
  const pieCold = cov => ['Кровля над чердаком:', ...cov.pie, 'Стропила 50×200 — без утеплителя'];
  const pieAttic = () => ['Чердачное перекрытие (сверху вниз):', 'Фанера 12 мм — только ходовая дорожка', 'Минвата 50 поперёк балок, по брускам 50×50', 'Балки 50×200, между ними минвата 200', 'Пароизоляция с проклейкой швов', 'Обрешётка 25×100 через 400 — держит плёнку и вату', 'Натяжной потолок, на 60 мм ниже балок'];
  // размерные линии в разрезе: горизонтальная (y — экранная) и вертикальная
  function dimH(a, b, y, cap, k) {
    const t = 4 * k;
    return SG([a, y], [b, y], 'ln dimln') + SG([a - t, y + t], [a + t, y - t], 'ln dimln') + SG([b - t, y + t], [b + t, y - t], 'ln dimln') +
      SG([a, y - 6 * k], [a, y + 3 * k], 'ln dimln') + SG([b, y - 6 * k], [b, y + 3 * k], 'ln dimln') + txt((a + b) / 2, y - 7 * k, cap, 'dim');
  }
  function dimV(z0, z1, u, cap, k) {
    const t = 4 * k, a = -z0, b = -z1;
    return SG([u, a], [u, b], 'ln dimln') + SG([u - t, a + t], [u + t, a - t], 'ln dimln') + SG([u - t, b + t], [u + t, b - t], 'ln dimln') +
      `<text transform="translate(${Math.round(u - 6 * k)},${Math.round((a + b) / 2)}) rotate(-90)" text-anchor="middle" dominant-baseline="middle" class="t dim">${esc(cap)}</text>`;
  }

  // ---- план кровли ----
  function planSvg() {
    const W = model.W, H = model.H, R = ROOF, c = rf.c;
    const x0 = -R.over, x1 = W + R.over, y0 = -R.eave, y1 = H + R.eave;
    let g = '';
    for (const w of model.walls) if (w.outer || w.bearing) g += R4(w.x0, w.y0, w.x1, w.y1, 'wl ghost');
    g += R4(x0, y0, x1, rf.yR, 'slope n') + R4(x0, rf.yR, x1, y1, 'slope s');
    g += R4(c.Lp, c.Tp, c.XWm, c.BTm, 'vaultz');
    g += SG([x0, rf.yR], [x1, rf.yR], 'ridge');
    // желоба, воронки и стояки, снегозадержатели
    g += SG([x0, y0 - 40], [x1, y0 - 40], 'gutl') + SG([x0, y1 + 40], [x1, y1 + 40], 'gutl');
    for (const [x, y] of [[R.down, y0 - 40], [W - R.down, y0 - 40], [R.down, y1 + 40], [W - R.down, y1 + 40]]) g += CIR(x, y, 90, 'dp');
    g += SG([x0 + 200, y0 + 450], [x1 - 200, y0 + 450], 'snow') + SG([x0 + 200, y1 - 450], [x1 - 200, y1 - 450], 'snow');
    // проходы
    for (const p of rf.pens) {
      if (p.id === 'chim') g += R4(p.x - p.d / 2 - 40, p.y - p.d / 2 - 40, p.x + p.d / 2 + 40, p.y + p.d / 2 + 40, 'pen chim') + CIR(p.x, p.y, p.d / 2, 'pen in');
      else g += CIR(p.x, p.y, p.d / 2 + 30, 'pen');
    }
    // дверца и решётки во фронтонах — на торцах
    g += R4(W - 60, rf.door.y0, W + 60, rf.door.y1, 'door');
    return g;
  }
  function planDyn(k) {
    const W = model.W, H = model.H, R = ROOF, cov = COV();
    const x0 = -R.over, x1 = W + R.over, y0 = -R.eave, y1 = H + R.eave;
    const sl = rf.slopeLen * rf.roofLen / 1e6;
    let d = '';
    const cp = compact(), xs0 = W * (cp ? 0.42 : 0.47);
    for (const [y, dir, n] of [[(y0 + rf.yR) / 2, -1, 1], [(rf.yR + y1) / 2, 1, 2]]) {
      d += txt(xs0, y - 9 * k, cp ? `Скат ${n} · ${F(sl)} м²` : `Скат ${n} · ${R.pitch}° · ${F(sl, 1)} м²`, 'big');
      const ax = xs0, ay = y + 8 * k, L = 22 * k;
      d += SG([ax, ay - dir * L / 2], [ax, ay + dir * L / 2], 'ln arw') + `<path d="M${P([ax - 4 * k, ay + dir * (L / 2 - 6 * k)])} L${P([ax, ay + dir * L / 2])} L${P([ax + 4 * k, ay + dir * (L / 2 - 6 * k)])}" class="ln arw"/>`;
    }
    d += txt(x1 - 250, rf.yR - 8 * k, `конёк ${EL(rf.z.ridge[cov.id])}`, 'sub', 'end');
    d += txt((rf.c.Lp + rf.c.XWm) / 2, rf.c.Tp + (cp ? 2600 : 1700), cp ? 'свод' : 'свод над кухней-гостиной', 'sub warm');
    if (!cp) { d += txt(x0 + 300, y0 - 40 - 14 * k, 'желоб, воронки по углам', 'sub', 'start'); d += txt(x1 - 200, y0 + 450 + 10 * k, 'снегозадержатели', 'sub', 'end'); }
    rf.pens.forEach((p, i) => {
      const r = 7 * k, x = p.x + (p.d / 2 + 30) + r * 0.9, y = p.y - (p.d / 2 + 30) - r * 0.9;
      d += CIR(x, y, r, 'tag') + txt(x, y + 0.5 * k, String(i + 1), 'tagt');
    });
    const ch = rf.pens.find(p => p.id === 'chim');
    if (ch && !cp) d += txt(ch.x + 26 * k, ch.y + 2 * k, `дымоход: верх ${EL(ch.top)}, ${F(ch.over / 1000, 1)} м над кровлей`, 'sub', 'start');
    if (!cp) d += txt(W + 80, rf.yR + 300 + 14 * k, 'дверца на чердак', 'sub', 'start');
    if (dimsOn()) {
      d += dimPlanH(x0, x1, y1 + 40 + 40 * k, F(x1 - x0), k) + dimPlanH(0, W, y1 + 40 + 24 * k, F(W), k);
      d += dimPlanV(y0, y1, x0 - 40 * k, F(y1 - y0), k) + dimPlanV(0, H, x0 - 24 * k, F(H), k);
      d += dimPlanH(x0, 0, y1 + 40 + 24 * k, F(R.over), k) + dimPlanV(y0, 0, x0 - 24 * k, F(R.eave), k);
    }
    return d;
  }
  function dimPlanH(a, b, y, cap, k) { return dimH(a, b, y, cap, k); }
  function dimPlanV(a, b, x, cap, k) {
    const t = 4 * k;
    return SG([x, a], [x, b], 'ln dimln') + SG([x - t, a + t], [x + t, a - t], 'ln dimln') + SG([x - t, b + t], [x + t, b - t], 'ln dimln') +
      `<text transform="translate(${Math.round(x - 7 * k)},${Math.round((a + b) / 2)}) rotate(-90)" text-anchor="middle" dominant-baseline="middle" class="t dim">${esc(cap)}</text>`;
  }

  // ---- план стропил ----
  function raftersSvg() {
    const W = model.W, H = model.H, R = ROOF, c = rf.c;
    let g = '';
    for (const w of model.walls) if (w.outer || w.bearing) g += R4(w.x0, w.y0, w.x1, w.y1, 'wl ghost');
    for (const p of rf.pads) g += R4(p.x0, p.y0, p.x1, p.y1, 'cc pad');
    // балки перекрытия и котельной — под стропилами
    for (const j of rf.joists) g += R4(j.xc - ROOF.joist.b / 2, j.y0, j.xc + ROOF.joist.b / 2, j.y1, 'jst');
    // под стойками — ещё по две доски к балке во всю длину: тройная балка
    for (const s of rf.sisters) g += R4(s.xc - ROOF.joist.b / 2, s.y0, s.xc + ROOF.joist.b / 2, s.y1, 'jst dbl');
    for (const b of rf.boilerJ) g += R4(b.x0, b.y - 25, b.x1, b.y + 25, 'jst');
    for (const m of rf.ml) g += R4(m.x0, m.y0, m.x1, m.y1, 'wd ml');
    g += R4(rf.lezh.x0, rf.lezh.y0, rf.lezh.x1, rf.lezh.y1, 'wd lz');
    // стропила и выносы
    for (const r of rf.rafters) g += R4(r.x - 25, -R.eave, r.x + 25, H + R.eave, r.kind === 'barge' ? 'wd brg' : 'wd rft');
    for (const o of rf.outs) g += R4(o.x0, o.y - R.raft.b / 2, o.x1, o.y + R.raft.b / 2, 'wd out');
    // прогоны и стойки
    g += R4(rf.purV.x0, rf.purV.y0, rf.purV.x1, rf.purV.y1, 'gl');
    for (const p of rf.purS) g += R4(p.x0, p.y0, p.x1, p.y1, 'gl');
    for (const p of [rf.purV, ...rf.purS]) for (let i = 1; i < p.n; i++) g += SG([p.x0, p.y0 + i * PUR.t], [p.x1, p.y0 + i * PUR.t], 'ln ply');
    g += R4(rf.purE.x0, rf.purE.y0, rf.purE.x1, rf.purE.y1, 'wd pe');
    for (const p of rf.posts) g += R4(p.x - R.post.b / 2, rf.yR - R.post.h / 2, p.x + R.post.b / 2, rf.yR + R.post.h / 2, 'post');
    for (const jx of rf.purEJoints) g += SG([jx, rf.purE.y0 - 60], [jx, rf.purE.y1 + 60], 'ln joint');
    // проходы: дымоход с обходом
    for (const p of rf.pens) {
      if (p.id === 'chim') {
        g += CIR(p.x, p.y, p.d / 2, 'pen in') + CIR(p.x, p.y, p.d / 2 + 130, 'pen clr');
        if (p.trim) { const xs = rf.xs.filter(x => Math.abs(x - p.x) < rf.sR * 1.5); const a = Math.min(...xs), b = Math.max(...xs);
          g += R4(a, p.y - p.d / 2 - 180, b, p.y - p.d / 2 - 130, 'wd trim') + R4(a, p.y + p.d / 2 + 130, b, p.y + p.d / 2 + 180, 'wd trim'); }
      } else g += CIR(p.x, p.y, p.d / 2, 'pen');
      // фановая труба: отвод в чердаке от стояка к выходу — пунктиром
      if (p.run) for (let i = 1; i < p.run.length; i++) g += SG(p.run[i - 1], p.run[i], 'hid');
    }
    return g;
  }
  function raftersDyn(k) {
    const W = model.W, H = model.H, R = ROOF, c = rf.c;
    let d = '';
    // на узком экране длинные подписи наезжают друг на друга — там короткие, подробности — в таблице «Элементы» ниже
    const sh = k > 34;
    d += txt((rf.purV.x0 + rf.purV.x1) / 2, rf.yR - 12 * k, sh ? 'коньковый прогон' : `коньковый прогон — ${purTxt(rf.purV, rf.pur.mode)}`, 'sub', 'middle');
    for (const p of rf.purS) d += txt((p.x0 + p.x1) / 2, p.yc - 12 * k, sh ? 'боковой прогон' : `боковой прогон — ${purTxt(p, rf.pur.mode)}`, 'sub', 'middle');
    d += txt((rf.purE.x0 + rf.purE.x1) / 2, rf.yR - 12 * k, sh ? 'прогон на стойках' : 'прогон 150×200 на стойках 150×150, лежень 150×150', 'sub', 'middle');
    d += txt((c.XWp + c.Rm) / 2, (rf.LWc + H) / 2 + 300, sh ? 'балки перекрытия' : 'балки перекрытия 50×200, шаг 590; под стойками — тройные', 'sub', 'middle');
    d += txt(W / 2, R.ml.off - 14 * k, sh ? 'Мауэрлат' : 'Мауэрлат 200×150 на шпильках М12 через 1 м', 'sub', 'middle');
    d += txt((c.Lp + c.XWm) / 2, (c.BTp + c.Bo) / 2, sh ? 'балки котельной' : 'балки котельной на опорах бруса', 'sub', 'middle');
    const ch = rf.pens.find(p => p.id === 'chim');
    if (ch && ch.trim) d += txt(ch.x + 300, ch.y + 520, sh ? 'обход трубы' : 'стропило в обход трубы: два ригеля 50×200', 'sub', 'start');
    if (dimsOn()) {
      const y = -R.eave - 36 * k;
      d += dimH(rf.xs[0], rf.xs[rf.xs.length - 1], y, `${rf.nR - 1} × ${F(rf.sR, 1)} = ${F(rf.xs[rf.xs.length - 1] - rf.xs[0])}`, k);
      d += dimH(-R.over, 0, y + 18 * k, F(R.over), k) + dimH(W, W + R.over, y + 18 * k, F(R.over), k);
      const yp = rf.yR + 30 * k, pts = [c.XWp, ...rf.posts.map(p => p.x), c.Rm];
      for (let i = 1; i < pts.length; i++) d += dimH(pts[i - 1], pts[i], yp, F(pts[i] - pts[i - 1]), k);
    }
    return d;
  }

  // ---- фронтоны: три вида рядом ----
  function gableFrames() {
    const H = model.H, gap = 2600, [sw] = stageSize(), narrow = sw > 0 && sw < 700, dz = 5300;
    return [{ id: 'W', title: 'Западный — снаружи', flip: false, off: 0, dz: 0 }, { id: 'XW', title: 'Внутренний — со стороны кухни', flip: false, off: narrow ? 0 : H + gap, dz: narrow ? dz : 0 },
      { id: 'E', title: 'Восточный — снаружи', flip: true, off: narrow ? 0 : 2 * (H + gap), dz: narrow ? 2 * dz : 0 }].map(f => Object.assign(f, { narrow }));
  }
  // узел: прогон проходит через фронтон — пятка, гидроизоляция, гнездо, зазор с минватой, ленты, подрезанные блоки
  function purlinNode() {
    const M = msPlanCached(model, fd), G = (M.gables || []).find(q => q.id === 'W');
    const sl = G ? G.holes.find(h => h.t === 'slot' && h.pad && h.pad.pur && h.pad.pur[0] === 'S') : null;
    if (!sl) return '';
    const p = sl.pad, pr = sl.pur[0], gb = rf.gables.find(q => q.id === 'W'), R = ROOF;
    const yA = p.y0 - 450, yB = p.y1 + 450, zA = p.z0 - 380, zg = y => rf.zb(y) - R.gap, zT = Math.max(rf.zt(yA), rf.zt(yB)) + 40;
    const win = [[yA, zA], [yB, zA], [yB, zT], [yA, zT]];
    const PL = (pts, cls) => `<path d="M${pts.map(([y, z]) => `${Math.round(y)} ${Math.round(-z)}`).join(' L')} Z" class="${cls}"/>`;
    const RC = (y0, y1, z0, z1, cls) => `<rect x="${Math.round(Math.min(y0, y1))}" y="${Math.round(-Math.max(z0, z1))}" width="${Math.round(Math.abs(y1 - y0))}" height="${Math.round(Math.abs(z1 - z0))}" class="${cls}"/>`;
    const LN = ls => `<path d="${ls.map(([y0, z0, y1, z1]) => `M${Math.round(y0)} ${Math.round(-z0)} L${Math.round(y1)} ${Math.round(-z1)}`).join(' ')}" class="nd-ld big"/>`;
    const NC = (y, z, n) => `<circle cx="${Math.round(y)}" cy="${Math.round(-z)}" r="34" class="nd-cn"/><text x="${Math.round(y)}" y="${Math.round(-z)}" text-anchor="middle" dominant-baseline="central" class="nd-cnt" style="font-size:40px">${n}</text>`;
    let g = '';
    // кладка вокруг: те же блоки, что на развёртке, обрезанные окном узла
    for (const row of G.rows) for (const q of Object.values(row.wy)) for (const pc of q.pieces) {
      const poly = pc.t === 'd' && pc.poly ? pc.poly : [[pc.a, pc.z0], [pc.b, pc.z0], [pc.b, pc.z0 + pc.h], [pc.a, pc.z0 + pc.h]];
      const cl = msClip(poly, win);
      if (cl && cl.length > 2 && msArea(cl) > 50) g += PL(cl, pc.t === 'f' ? 'nd-blkf' : 'nd-blkc');
    }
    // стропило над фронтоном и полоса минваты в зазоре под ним
    const ys = [yA, (yA + yB) / 2, yB];
    g += PL([...ys.map(y => [y, rf.zb(y)]), ...ys.slice().reverse().map(y => [y, rf.zt(y)])], 'nd-roof');
    g += PL([...ys.map(y => [y, zg(y)]), ...ys.slice().reverse().map(y => [y, rf.zb(y)])], 'nd-woolf');
    g += RC(p.y0, p.y1, p.z0, p.z1, 'nd-conc');
    const sc = msClip([[sl.a, sl.z0], [sl.b, sl.z0], [sl.b, sl.z1], [sl.a, sl.z1]], gb.poly);
    if (sc && sc.length > 2) g += PL(sc, 'nd-woolf');
    for (const y of [pr.y0 + 40, pr.y1 - 40]) g += RC(y - 8, y + 8, p.z0 + 40, p.z1 + 110, 'nd-m16');
    g += RC(pr.y0, pr.y1, pr.z0, pr.z1, 'nd-wd') + `<path d="M${pr.y0} ${-pr.z0} L${pr.y1} ${-pr.z1} M${pr.y0} ${-pr.z1} L${pr.y1} ${-pr.z0}" class="nd-sec"/>`;
    // пакет досок — швы между досками
    for (let i = 1; i * PUR.t < pr.b - 1; i++) g += `<path d="M${Math.round(pr.y0 + i * PUR.t)} ${Math.round(-pr.z0)} V${Math.round(-pr.z1)}" class="nd-wpb" style="stroke-width:3"/>`;
    g += `<path d="M${Math.round(sl.a)} ${Math.round(-(p.z1 + 3))} H${Math.round(sl.b)}" class="nd-wpb"/>`;
    g += `<path d="M${Math.round(sl.a - 6)} ${Math.round(-p.z1)} V${Math.round(-zg(sl.a))} M${Math.round(sl.b + 6)} ${Math.round(-p.z1)} V${Math.round(-zg(sl.b))}" class="nd-psul"/>`;
    const yc = (pr.y0 + pr.y1) / 2;
    g += NC(p.y0 + 52, p.z0 + 75, 1) + NC(sl.a - 170, p.z0 - 150, 2) + NC(sl.b + 200, p.z1 - 90, 3) + NC(yc, (pr.z0 + pr.z1) / 2, 4) + NC(sl.a - 200, pr.z0 + 110, 5) + NC(sl.b + 220, pr.z0 + 140, 6) + NC(sl.b + 52, p.z1 + 50, 7) + NC(yB - 220, rf.zt(yB - 220) + 70, 8);
    g += LN([[sl.a - 140, p.z0 - 125, pr.y0 + 40, p.z1 - 30], [sl.b + 168, p.z1 - 75, sl.b - 10, p.z1 + 3], [sl.a - 166, pr.z0 + 110, sl.a + 8, pr.z0 + 110], [sl.b + 186, pr.z0 + 140, sl.b + 7, pr.z0 + 140], [yB - 220, rf.zt(yB - 220) + 36, yB - 220, (zg(yB - 220) + rf.zb(yB - 220)) / 2]]);
    const vb = [yA - 30, -(zT + 160), yB - yA + 60, zT + 160 - zA + 30];
    const items = [`пятка В15 ${F(p.x1 - p.x0)} × ${F(p.y1 - p.y0)} × ${F(p.z1 - p.z0)} с сеткой Ø8; по бокам — пластины блока`, 'две шпильки М16, замоноличены в пятку; прогон — на гайки с шайбами',
      'под прогон — гидроизоляция в 2 слоя', `прогон ${F(pr.b)} × ${F(pr.h)} — пакет из ${pr.b / PUR.t} досок ${PUR.t}×${pr.h} на гвоздях, — насквозь, наружу под свес фронтона; торцы — антисептик`,
      `гнездо — прогон + по ${F(sl.gap)} мм с боков; зазор: снаружи на 60–80 мм — ПСУЛ (предварительно сжатая лента, раскрывается и сама добирает неровности), глубже — минвата плотно. Монтажную пену не надо: она жёсткая, а доски сохнут и двигаются — пена отходит щелью`, 'снаружи по зазору — паропроницаемая лента поверх ПСУЛ; изнутри — пароизоляционная, внахлёст на пароизоляцию свода',
      'выпуск прогона снаружи — сверху фартук из оцинковки с капельником, торец открыт и окрашен: дерево должно сохнуть',
      'блоки по бокам гнезда — подрезанные, на клей: пустот не оставлять', `по верху фронтона — зазор ${F(R.gap)} мм до стропил: минвата и пена`];
    return '<h2>Узел: прогон через фронтон</h2><figure class="ms-node gk-node"><svg viewBox="' + vb.map(Math.round).join(' ') + '" role="img" aria-label="Узел: прогон проходит через фронтон">' + g + '</svg>' +
      `<figcaption><ol class="gk-call">${items.map(s => `<li>${esc(s)}</li>`).join('')}</ol><span>${esc(`Вид снаружи на западный фронтон у северного бокового прогона; у остальных пяток — так же. На западном фронтоне за кладкой тёплый свод кухни, внутренний отделяет его от холодного чердака: там зазоры заделывают герметично. Прогон кладут в гнездо сверху, когда кладка фронтона готова.`)}</span>${(() => {
        // мостик холода по прогону: дерево вдоль волокон λ ≈ 0,35; одномерно через толщину фронтона, без свеса — в запас
        const T = (rf.gables.find(q => q.id === 'W') || { th: WALL_T }).th, lw = 0.35, tI = 20, tO = CLIMATE.tOut;
        const Rp = ENV.rsi + T / 1000 / lw + ENV.rse, ts = tI - (tI - tO) * ENV.rsi / Rp, Rw = ENV.rsi + T / 1000 / ENV.lambda + ENV.rse;
        return `<p class="fp-muted">${esc(`Мостик холода. Зазор у прогона всё равно есть, но дерево само — утеплитель: вдоль волокон λ ≈ ${String(lw).replace('.', ',')}, это всего в 1,7 раза хуже газобетона. Сопротивление по прогону через фронтон ${T} мм — ${F(Rp, 2)} м²·°С/Вт против ${F(Rw, 2)} у кладки. При ${String(tO).replace('-', '−')} °С снаружи поверхность прогона у стены изнутри — около ${F(ts, 1)} °С; точка росы при 20 °С и влажности 55 % — 10,7 °С. Конденсата нет, отдельно утеплять прогон не нужно — нужно плотно заделать зазор (ПСУЛ + минвата) и не дать пару из свода уйти в щель: пароизоляционная лента изнутри обязательна.`)}</p>`; })()}</figcaption></figure>`;
  }
  // узел: стропило на Мауэрлате — запил, зазор у внутренней грани, шпилька, уголок; над чердаком рядом — балка
  function raftNode() {
    const R = ROOF, n = rf.notch, zM = rf.z.ml, zT = rf.z.top, cc = rf.calc[cover], jt = cc.joints ? cc.joints.rows : [];
    const jm = jt.find(q => q.id === 'ml'), jr = jt.find(q => q.id === 'rj');
    const yA = -380, yB = rf.mlIn + 520, zA = zT - 260, zTop = rf.zt(yB) + 60;
    const PL = (pts, cls) => `<path d="M${pts.map(([y, z]) => `${Math.round(y)} ${Math.round(-z)}`).join(' L')} Z" class="${cls}"/>`;
    const RC = (y0, y1, z0, z1, cls) => `<rect x="${Math.round(y0)}" y="${Math.round(-z1)}" width="${Math.round(y1 - y0)}" height="${Math.round(z1 - z0)}" class="${cls}"/>`;
    const NC = (y, z, k) => `<circle cx="${Math.round(y)}" cy="${Math.round(-z)}" r="30" class="nd-cn"/><text x="${Math.round(y)}" y="${Math.round(-z)}" text-anchor="middle" dominant-baseline="central" class="nd-cnt" style="font-size:34px">${k}</text>`;
    const LN = ls => `<path d="${ls.map(([y0, z0, y1, z1]) => `M${Math.round(y0)} ${Math.round(-z0)} L${Math.round(y1)} ${Math.round(-z1)}`).join(' ')}" class="nd-ld big"/>`;
    const TX = (y, z, t, a = 'start') => `<text x="${Math.round(y)}" y="${Math.round(-z)}" text-anchor="${a}" class="nd-t" style="font-size:30px">${esc(t)}</text>`;
    let g = RC(0, Math.min(yB, rf.T), zA, zT, 'nd-conc');                                  // верхний пояс
    g += RC(R.ml.off, rf.mlIn, zT, zM, 'nd-wd');                                         // Мауэрлат
    g += `<path d="M${R.ml.off} ${-zT - 4} H${rf.mlIn}" class="nd-wpb"/>`;
    g += RC(rf.mlC - 7, rf.mlC + 7, zT - 200, zM + 30, 'nd-m16');                        // шпилька
    // стропило с запилом
    const bot = [[yA, rf.zb(yA)], [R.ml.off, rf.zb(R.ml.off)], [R.ml.off, zM], [n.y0, zM], [yB, rf.zb(yB)]];
    g += PL([...bot, [yB, rf.zt(yB)], [yA, rf.zt(yA)]], 'nd-wd');
    // балка перекрытия рядом со стропилом — за ним, контуром; уголок — сбоку стропила, на брусе
    { const jc = rf.jCut, zJ = rf.z.joistT; g += `<path d="M${R.ml.off} ${-zM} V${-(zJ - jc.d)} L${R.ml.off + jc.len} ${-zJ} H${yB}" class="nd-psul" style="stroke-dasharray:18 12"/>`; }
    g += `<path d="M${Math.round(rf.mlC + 10)} ${-Math.round(zM + 90)} V${-zM} H${Math.round(rf.mlC + 95)}" class="nd-wpb" style="stroke-width:9"/>`;
    // размеры запила
    g += LN([[R.ml.off, zM + 12, n.y0, zM + 12]]) + TX(R.ml.off + 50, zM + 30, `${F(Math.round(n.seat))}`, 'middle');
    g += LN([[R.ml.off - 14, rf.zb(R.ml.off), R.ml.off - 14, zM]]) + TX(R.ml.off - 26, (rf.zb(R.ml.off) + zM) / 2 - 10, `${F(Math.round(n.dV))}`, 'end');
    g += NC(rf.mlC, zT + 75, 1) + NC(R.ml.off - 120, zM + 110, 2) + NC(rf.mlIn + 90, zM - 60, 3) + NC(rf.mlC + 60, zM + 230, 4) + NC(yB - 80, rf.z.joistT + 45, 5);
    g += LN([[rf.mlC + 52, zM + 200, rf.mlC + 14, zM + 90]]);
    g += LN([[rf.mlIn + 60, zM - 45, n.y0 + 20, zM + n.lift / 2]]);
    const vb = [yA - 20, -(zTop + 20), yB - yA + 40, zTop - zA + 60];
    const items = [`Мауэрлат ${R.ml.b} × ${R.ml.h} на гидроизоляции, шпилька М12 через 1 м — в верхнем поясе`,
      `запил: площадка ${F(Math.round(n.seat))} мм по брусу, упор у наружной грани ${F(Math.round(n.dV))} мм по вертикали — ${F(Math.round(n.dN))} мм поперёк доски, ${F(n.dN / R.raft.h * 100)} % высоты (не больше трети)`,
      `у внутренней грани бруса стропило выше его на ${F(Math.round(n.lift))} мм — опирается только площадкой; щель — пеной при утеплении`,
      `уголок 90 × 90 на каждую ногу${jm ? `: ${jm.how.replace(/^уголок 90 × 90 на каждую ногу: /, '')}; отрыв ветром ${F(jm.F, 1)} кН, держит ${F(jm.T, 1)}` : ''}`,
      `над чердаком — балка перекрытия вплотную сбоку (контур)${jr ? `: ${jr.how}` : ''}`];
    return '<h2>Узел: стропило на Мауэрлате</h2><figure class="ms-node gk-node"><svg viewBox="' + vb.map(Math.round).join(' ') + '" role="img" aria-label="Узел: стропило на Мауэрлате">' + g + '</svg>' +
      `<figcaption><ol class="gk-call">${items.map(s => `<li>${esc(s)}</li>`).join('')}</ol><span>${esc(`Разрез поперёк стены. Первое стропило запиливают по шаблону и примеряют на место; остальные — по нему.`)}</span></figcaption></figure>`;
  }
  function gablesSvg() {
    const H = model.H, R = ROOF, z = rf.z, cov = COV();
    let g = '';
    for (const fr of gableFrames()) {
      const gb = rf.gables.find(q => q.id === fr.id), U = y => fr.off + (fr.flip ? H - y : y);
      g += `<g transform="translate(0 ${fr.dz})">`;
      // стена ниже пояса — до 2,0 м, пояс, фронтон
      const ya = gb.poly[0][0], yb = gb.poly[gb.poly.length - 1][0];
      g += R4(U(ya), -z.top, U(yb), -(z.top - 700), 'wl ghost') + R4(U(ya), -z.top, U(yb), -z.masonry, 'cc');
      // кладка фронтона — по порядовке: целые, резаные и косые по скату блоки, добор по высоте
      const G = (msPlanCached(model, fd).gables || []).find(q => q.id === fr.id);
      if (G) {
        for (const row of G.rows) { const q = Object.values(row.wy)[0]; for (const p of q.pieces) {
          const cls = p.t === 'f' ? 'gblk' : p.t === 'hc' ? 'gblk strip' : 'gblk cut';
          if (p.t === 'd' && p.poly) g += PZ(p.poly.map(([y, zz]) => [U(y), zz]), cls);
          else g += RZ(Math.min(U(p.a), U(p.b)), Math.max(U(p.a), U(p.b)), p.z0, p.z0 + p.h, cls);
        } }
        for (const l of G.lints || []) g += RZ(Math.min(U(l.a), U(l.b)), Math.max(U(l.a), U(l.b)), l.z0, l.z1, 'cc');
        // гнёзда над пятками: прогон — в торец, зазор вокруг него — минвата
        for (const hh of G.holes.filter(h => h.t === 'slot')) { const pl = msClip([[hh.a, hh.z0], [hh.b, hh.z0], [hh.b, hh.z1], [hh.a, hh.z1]], gb.poly); if (pl && pl.length > 2) g += PZ(pl.map(([y, zz]) => [U(y), zz]), 'ins'); }
        g += PZ(gb.poly.map(([y, zz]) => [U(y), zz]), 'gout');
      } else g += PZ(gb.poly.map(([y, zz]) => [U(y), zz]), 'wl');
      for (const pd of rf.pads.filter(p => p.id === fr.id)) g += RZ(Math.min(U(pd.y0), U(pd.y1)), Math.max(U(pd.y0), U(pd.y1)), pd.z0, pd.z1, 'cc pad') + (pd.step ? RZ(Math.min(U(pd.y0), U(pd.y1)), Math.max(U(pd.y0), U(pd.y1)), pd.step.z0, pd.step.z1, 'cc pad') : '');
      // прогоны: торцы
      if (fr.id !== 'E') { g += RZ(U(rf.purV.y0), U(rf.purV.y1), rf.purV.z0, rf.purV.z1, 'gl'); for (const p of rf.purS) g += RZ(U(p.y0), U(p.y1), p.z0, p.z1, 'gl'); }
      if (fr.id !== 'W') g += RZ(U(rf.purE.y0), U(rf.purE.y1), rf.purE.z0, rf.purE.z1, 'wd');
      // кровля над фронтоном: контур свеса
      if (fr.id !== 'XW') {
        const e = R.eave, pts = [[-e, rf.zr(-e, cov)], [rf.yR, rf.zr(rf.yR, cov)], [H + e, rf.zr(H + e, cov)], [H + e, rf.zb(H + e)], [rf.yR, rf.zb(rf.yR)], [-e, rf.zb(-e)]];
        g += PZ(pts.map(([y, zz]) => [U(y), zz]), 'roof ghost');
      }
      if (fr.id === 'E') g += RZ(U(rf.door.y1), U(rf.door.y0), rf.door.z0, rf.door.z1, 'winf');
      for (const gr of rf.grilles.filter(q => q.gable === fr.id)) g += RZ(U(gr.y) - gr.w / 2, U(gr.y) + gr.w / 2, gr.z, gr.z + gr.h, 'grl');
      if (fr.id === 'XW') {
        const op = model.walls.find(w => w.id === 'XW').openings;
        for (const o of op) g += RZ(U(o.a), U(o.b), z.top - 700, Math.min(o.top, z.top - 700), 'hid');
      }
      g += '</g>';
    }
    return g;
  }
  function gablesDyn(k) {
    const H = model.H, z = rf.z, R = ROOF;
    let d = '';
    for (const fr of gableFrames()) {
      const gb = rf.gables.find(q => q.id === fr.id), U = y => fr.off + (fr.flip ? H - y : y);
      d += `<g transform="translate(0 ${fr.dz})">`;
      d += txt(fr.off + H / 2, -(z.ridge.prof + 450) - 8 * k, fr.title, 'big');
      const pds = rf.pads.filter(p => p.id === fr.id), pd = pds.find(p => p.pur === 'V' || p.pur === 'E');
      if (pd) {
        const tops = [...new Set(pds.map(p => EL(p.z1)))].join(' и ');
        d += SG([U(rf.yR) + 150, -(pd.z0 + 60)], [U(rf.yR) + 900, -(pd.z0 - 380)], 'ln lead') +
          txt(U(rf.yR) + 930, -(pd.z0 - 380), `${pds.length > 1 ? `${pds.length} пятки` : 'пятка'} ${F(pd.x1 - pd.x0)}×${F(pd.y1 - pd.y0)}×${F(pd.z1 - pd.z0)}`, 'sub', 'start') +
          txt(U(rf.yR) + 930, -(pd.z0 - 380) + 13 * k, `верх ${tops}`, 'sub', 'start') +
          (pd.step ? txt(U(rf.yR) + 930, -(pd.z0 - 380) + 26 * k, `ступень +${F(Math.round(pd.step.h))}: верх ${EL(pd.step.z1)}`, 'sub', 'start') : '');
      }
      d += txt(fr.off + H / 2, -(z.top - 350), `${F(gb.area, 1)} м² · ${F(gb.th)} мм · ${F(gb.v, 2)} м³`, 'sub');
      if (fr.id === 'E') d += txt(U(rf.yR), -(rf.door.z0 - 140), 'дверца 600×800', 'sub');
      if (fr.id === 'XW') d += txt(fr.off + H / 2, -(z.top - 350) + 14 * k, 'утеплить со стороны чердака 100 мм', 'sub warm');
      if (dimsOn()) {
        const ya = gb.poly[0][0], yb = gb.poly[gb.poly.length - 1][0];
        d += dimH(Math.min(U(ya), U(yb)), Math.max(U(ya), U(yb)), -(z.top - 700) + 26 * k, F(yb - ya), k);
        d += dimV(z.top, z.top + gb.hMax, U(rf.yR) - 420, F(gb.hMax), k);
        d += txt(U(rf.yR) - 520, -(z.top + gb.hMax) + 2 * k, `${EL(z.top + gb.hMax)} верх кладки`, 'el', 'end');
        d += txt(Math.min(U(ya), U(yb)) - 60, -z.top, EL(z.top), 'el', 'end');
      }
      d += '</g>';
    }
    return d;
  }

  // ---- вид по умолчанию ----
  function bounds() {
    const W = model.W, H = model.H, R = ROOF, z = rf.z;
    if (mode === 'plan' || mode === 'rafters') return [-R.over - 1500, -R.eave - 1300, W + R.over + 1400, H + R.eave + 1300];
    if (mode === 'gables') { const fr = gableFrames(); return fr[0].narrow ? [-1500, -(z.ridge.prof + 800), H + 1200, -(z.top - 1150) + fr[2].dz] : [-1300, -(z.ridge.prof + 800), fr[2].off + H + 3200, -(z.top - 1150)]; }
    const yb = -(fd.z.base) + 900;
    if (mode === 's3') return compact() ? [-R.over - 2900, -(z.ridge.prof + 700), W + R.over + 300, yb] : [-R.over - 2600, -(z.ridge.prof + 1100), W + R.over + 600, yb];
    return compact() ? [-R.eave - 1700, -(z.ridge.prof + 700), H + R.eave + 300, yb] : [-R.eave - 2700, -(z.ridge.prof + 3300), H + R.eave + 4200, yb];
  }
  function defaultView() {
    const [sw, sh] = stageSize(), wpx = Math.max(200, sw), hpx = Math.max(200, sh);
    const [x0, y0, x1, y1] = bounds(), k = Math.max((x1 - x0) / (wpx - 20), (y1 - y0) / (hpx - 20));
    const cx = (x0 + x1) / 2, cy = (y0 + y1) / 2;
    return [cx - wpx * k / 2, cy - hpx * k / 2, wpx * k, hpx * k];
  }
  function patterns(k) {
    const s = v => Math.max(v, 7 * k);
    const ins = s(60), gr = s(140), wl = s(110);
    return `<pattern id="rpIns" width="${ins}" height="${ins}" patternUnits="userSpaceOnUse" patternTransform="rotate(45)"><rect width="${ins}" height="${ins}" class="pt-ins"/><path d="M0 0 V${ins}" class="pt-insl"/></pattern>` +
      `<pattern id="rpGr" width="${gr}" height="${gr}" patternUnits="userSpaceOnUse" patternTransform="rotate(45)"><rect width="${gr}" height="${gr}" class="pt-gr"/><path d="M0 0 V${gr}" class="pt-grl"/></pattern>` +
      `<pattern id="rpWl" width="${wl}" height="${wl}" patternUnits="userSpaceOnUse" patternTransform="rotate(45)"><rect width="${wl}" height="${wl}" class="pt-wl"/><path d="M0 0 V${wl}" class="pt-wll"/></pattern>` +
      `<pattern id="rpEps" width="${s(50)}" height="${s(50)}" patternUnits="userSpaceOnUse"><rect width="${s(50)}" height="${s(50)}" class="pt-eps"/><circle cx="${s(25)}" cy="${s(25)}" r="${s(50) / 6}" class="pt-epsd"/></pattern>` +
      `<pattern id="rpSand" width="${s(60)}" height="${s(60)}" patternUnits="userSpaceOnUse"><rect width="${s(60)}" height="${s(60)}" class="pt-sand"/><circle cx="${s(60) * 0.25}" cy="${s(60) * 0.3}" r="${s(60) / 14}" class="pt-sandd"/><circle cx="${s(60) * 0.72}" cy="${s(60) * 0.75}" r="${s(60) / 14}" class="pt-sandd"/></pattern>` +
      `<pattern id="rpGrv" width="${s(90)}" height="${s(90)}" patternUnits="userSpaceOnUse"><rect width="${s(90)}" height="${s(90)}" class="pt-sand"/><circle cx="${s(90) * 0.3}" cy="${s(90) * 0.3}" r="${s(90) / 5}" class="pt-grv"/></pattern>`;
  }
  function renderPlan(reset = true) {
    root.dataset.drawing = mode;
    // расчёт и ведомость — без чертежа, но с выбором покрытия
    root.classList.toggle('rp-nosvg', NOSVG.includes(mode));
    let s = '<rect x="-30000" y="-30000" width="80000" height="80000" class="bg"/>';
    if (mode === 'plan') s += planSvg();
    else if (mode === 'rafters') s += raftersSvg();
    else if (mode === 'gables') s += gablesSvg();
    else if (sec[mode]) s += sectionSvg(sec[mode]);
    baseG.innerHTML = s;
    if (reset) view = defaultView();
    applyView();
    const cap = { plan: 'Желоба по обоим карнизам, 4 водостока, снегозадержатели над обоими карнизами.',
      rafters: `Свод кухни — на трёх прогонах из досок ${PUR.t}×${rf.purS[0].h} на гвоздях, без стоек; над комнатами — прогон на стойках с лежня. Свесы фронтонов ${fmtR(ROOF.over)} мм: крайние стропила лежат на выпусках Мауэрлата и прогонов за фронтон, к стропилу над фронтоном их держат вставки ${ROOF.raft.b}×${ROOF.raft.h} — по 4 на скат.`,
      s1: '',
      s2: sec.s2.title + '. Стойки — над тройными балками у продольной стены, над простенками, не над дверями.',
      s3: '',
      gables: `Кладка — по порядовке, как на листе «Кладка → Развёртки»: косые блоки режут по шаблону уклона, Ø8 — в каждом третьем ряду. Пятки под прогоны — бетон со шпильками М16; на наружных фронтонах — шириной ${F(model.T - 100)}, по бокам пластины блока 50 мм. Над пяткой — гнездо: прогон и по ${MS.purGap} мм с боков, зазор — минвата, по бокам — подрезанные блоки. Над дверцей — монолитная перемычка заодно с пяткой.${rf.pads.some(p => p.step) ? ' На внутреннем фронтоне под коньком сходятся два прогона с низом на разной высоте: пятка — ступенчатая, одним бетоном; западная половина — под прогон свода, восточная выше — под прогон чердака.' : ''}` };
    by('rpCaption').textContent = cap[mode] || '';
    const LG = {
      plan: '<span><i class="lg sw slope"></i>скаты</span><span><i class="lg sw vaultz"></i>свод</span><span><i class="lg ridge"></i>конёк</span><span><i class="lg gutl"></i>желоб</span><span><i class="lg snow"></i>снегозадержатели</span>',
      rafters: '<span><i class="lg sw wd"></i>стропила, Мауэрлат</span><span><i class="lg sw gl"></i>прогон из досок</span><span><i class="lg sw jst"></i>балки перекрытия</span><span><i class="lg sw cc"></i>бетонная пятка</span>',
      gables: '<span><i class="lg sw blk"></i>целый блок</span><span><i class="lg sw cut"></i>резаный и косой по скату</span><span><i class="lg sw strip"></i>добор по высоте</span><span><i class="lg sw cc"></i>бетон: пятки, перемычка</span>',
      sec: '<span><i class="lg sw wl"></i>пеноблок</span><span><i class="lg sw cc"></i>бетон</span><span><i class="lg sw wd"></i>дерево</span><span><i class="lg sw gl"></i>прогон из досок</span><span><i class="lg sw ins"></i>минвата</span><span><i class="lg sw eps"></i>ЭППС</span><span><i class="lg sw sand"></i>песок</span>'
    };
    by('rpLegend').innerHTML = LG[mode] || LG.sec;
    renderSide();
    renderTables();
  }
  function applyView() {
    svg.setAttribute('viewBox', view.join(' '));
    const [rw, rh] = stageSize();
    const k = rw > 0 && rh > 0 ? Math.max(view[2] / rw, view[3] / rh) : view[2] / 1000;
    vis = rw > 0 && rh > 0 ? [view[0] - (rw * k - view[2]) / 2, view[1] - (rh * k - view[3]) / 2, rw * k, rh * k] : view;
    const q = v => (v * k).toFixed(2);
    styleEl.textContent =
      `.rp-svg .o,.rp-svg .wl,.rp-svg .cc,.rp-svg .wd,.rp-svg .gl,.rp-svg .fbs,.rp-svg .ins,.rp-svg .eps,.rp-svg .scr,.rp-svg .fin,.rp-svg .roof,.rp-svg .cbat,.rp-svg .frame,.rp-svg .osb,.rp-svg .winf,.rp-svg .grl,.rp-svg .jst,.rp-svg .post,.rp-svg .pen,.rp-svg .door,.rp-svg .slope,.rp-svg .vaultz{stroke-width:${q(0.9)}px}` +
      `.rp-svg .ln{stroke-width:${q(1)}px}.rp-svg .lin{stroke-width:${q(2)}px}.rp-svg .ridge{stroke-width:${q(1.6)}px;stroke-dasharray:${q(14)} ${q(4)} ${q(3)} ${q(4)}}` +
      `.rp-svg .hid,.rp-svg .dashed{stroke-width:${q(1)}px;stroke-dasharray:${q(6)} ${q(4)}}.rp-svg .snow{stroke-width:${q(2)}px;stroke-dasharray:${q(5)} ${q(3)}}.rp-svg .gutl,.rp-svg .gut{stroke-width:${q(3)}px}` +
      `.rp-svg .wp{stroke-width:${q(2)}px}.rp-svg .geo{stroke-width:${q(1.2)}px;stroke-dasharray:${q(7)} ${q(3)}}.rp-svg .film{stroke-width:${q(1.1)}px;stroke-dasharray:${q(4)} ${q(3)}}` +
      `.rp-svg .pt-insl,.rp-svg .pt-grl,.rp-svg .pt-wll{stroke-width:${q(0.8)}px}.rp-svg .wd.far{stroke-dasharray:${q(6)} ${q(4)}}.rp-svg .brk{stroke-width:${q(1.2)}px}.rp-svg .elm-l{stroke-width:${q(0.8)}px}.rp-svg .joint{stroke-width:${q(2)}px}.rp-svg .lead{stroke-width:${q(0.8)}px}.rp-svg .arw{stroke-width:${q(1.4)}px}` +
      `.rp-svg .t{font-size:${q(11)}px;stroke-width:${q(3.6)}px}.rp-svg .t.room{font-size:${q(12.5)}px}.rp-svg .t.sub,.rp-svg .t.dim,.rp-svg .t.el{font-size:${q(10)}px}.rp-svg .t.big{font-size:${q(12.5)}px}.rp-svg .t.pie{font-size:${q(9.5)}px}`;
    defsEl.innerHTML = patterns(k);
    let d = '';
    if (mode === 'plan') d = planDyn(k);
    else if (mode === 'rafters') d = raftersDyn(k);
    else if (mode === 'gables') d = gablesDyn(k);
    else if (sec[mode]) d = sectionDyn(sec[mode], k);
    dynG.innerHTML = d;
  }

  // ---- таблицы ----
  // таблица; на телефоне широкие (от 4 колонок) — карточками: первая ячейка — заголовком, числа и короткие — в строку с подписью колонки
  const table = (heads, rows, cls = '') => {
    const hs = heads.map(h => String((h && typeof h === 'object' ? h.t : h) || '').replace(/<[^>]+>/g, ''));
    if (!cls && heads.length >= 4) cls = 'stack';
    const td = (c, i) => { const l = hs[i] && i > 0 ? ` data-l="${esc(hs[i])}"` : ''; if (c && typeof c === 'object') return `<td class="n"${l}>${c.v}</td>`;
      const s = String(c ?? ''), short = i > 0 && s.replace(/<[^>]+>/g, '').length <= 14; return `<td${short ? ` class="${hs[i] ? 'sh' : 'mk'}"` : ''}${l}>${s}</td>`; };
    return '<div class="fp-tw"><table class="fp-t ' + cls + '"><thead><tr>' + heads.map(h => `<th${h.n ? ' class="n"' : ''}>${h.t ?? h}</th>`).join('') + '</tr></thead><tbody>' +
      rows.map(r => '<tr>' + r.map(td).join('') + '</tr>').join('') + '</tbody></table></div>';
  };
  const N = (v, d = 0) => ({ v: F(v, d) });
  const okMark = ok => (ok ? '<b class="ok">✓</b>' : '<b class="bad">✗</b>');
  function calcHtml() {
    const cc = rf.calc[cover], L = ROOF.load, cov = COV();
    let h = `<h2>Нагрузки</h2><p>Снег — II район, ${F(L.sg, 1)} кПа; на подветренном скате при уклоне 20–30° коэффициент ${F(L.mu, 2)} (СП 20.13330, прил. Б). Ветер — по Балтийску, III район, ${F(L.w0, 2)} кПа: с запасом для всей области.</p>`;
    h += table(['Нагрузка', { t: 'Норм., кПа', n: 1 }, { t: 'Расч., кПа', n: 1 }], [
      [`Покрытие «${cov.name}» и стропила, по скату`, N(cc.gCold, 2), N(cc.gCold * L.gfG, 2)],
      ['То же со сводом: минвата 250, пароизоляция, потолок — в запас, как под доску', N(cc.gVault, 2), N(cc.gVault * L.gfG, 2)],
      ['Снег на горизонтальную проекцию', N(cc.sN, 2), N(cc.sD, 2)],
      ['Чердачное перекрытие: утеплитель, обрешётка, балки', N(cc.gCeil, 2), N(cc.gCeil * L.gfG, 2)],
      ['Временная на чердак', N(L.live, 2), N(L.live * L.gfL, 2)]
    ]);
    if (cc.gPur) h += `<p class="fp-muted">Прогонам к грузу от стропил добавлен свой вес (древесина ${F(ROOF.wood.rho)} кг/м³): коньковый свода — ${F(cc.gPur.V, 2)}, боковые — ${F(cc.gPur.S, 2)}, коньковый над чердаком — ${F(cc.gPur.E, 2)} кН/м, в расчёте — × ${F(L.gfG, 1)}. С ним же — грузы на пятки, стойки, тройные балки и ленты.</p>`;
    h += '<h2>Проверка сечений</h2>';
    h += table(['Элемент', 'Сечение', { t: 'Напряжение / предел, МПа', n: 1 }, { t: 'Прогиб / предел, мм', n: 1 }, { t: 'Загрузка', n: 1 }, ''],
      cc.res.map(r => [esc(r.name), esc(r.sec), { v: `${F(r.sig, 1)} / ${F(r.R)}` }, r.f != null ? { v: `${F(r.f, 1)} / ${F(r.lim, 1)}` } : { v: r.tauV != null ? `скалывание ${F(r.tauV, 2)} / ${F(ROOF.wood.Rs, 1)}` : r.N != null ? `N ${F(r.N, 1)} кН, λ ${F(r.lam)}` : '—' }, { v: `${F(r.use * 100)} %` }, okMark(r.ok)]));
    h += `<p>${cc.ok ? 'Все сечения проходят.' : '<b class="bad">Есть элементы, которые не проходят.</b>'} Самый нагруженный — ${esc(cc.worst.name.toLowerCase())}, ${F(cc.worst.use * 100)} % несущей способности. Расчётные сопротивления — сосна 2-го сорта ${F(ROOF.wood.R)} МПа, пакеты досок прогонов — × ${F(PUR.k, 1)} на неравномерную работу; прогиб — не больше 1/${ROOF.defl} пролёта.</p>`;
    { // запас по прогибу, если модуль упругости под длительной нагрузкой взять на четверть ниже (ред. 86)
      const fr = cc.res.filter(r => r.f != null), k75 = Math.max(...fr.map(r => r.f / 0.75 / r.lim));
      h += `<p class="fp-muted">Прогибы посчитаны при модуле упругости древесины ${F(ROOF.wood.E)} МПа. ${k75 <= 1 ? `Запас такой, что они проходят и при модуле на четверть ниже (длительная нагрузка, сырая доска): наибольший прогиб тогда — ${F(k75 * 100)} % предела` : '<b class="bad">При модуле на четверть ниже (длительная нагрузка) часть прогибов выходит за предел — доску брать сухую, сечения показать конструктору</b>'}.</p>`; }
    h += '<h2>Ветер и крепёж</h2>';
    h += `<p>Берег — местность А: на высоте конька ${F(cc.ze, 1)} м k = ${F(cc.kz, 2)}, ζ = ${F(cc.zeta, 2)} (СП 20.13330.2016, табл. 11.2 и 11.4). На каркас — ветер с пульсацией: отсос ${F(cc.wD, 2)} кПа по скату. На крепёж покрытия — пиковый: у краёв ${F(cc.clad[0].w, 2)}, в середине ската ${F(cc.clad[1].w, 2)} кПа (cp ${F(RW.cpEdge, 1)} и ${F(RW.cpMid, 1)}, п. 11.2). Профнастил лёгкий — его вес отсос почти не гасит, держит только крепёж.</p>`;
    const nm = v => String(v).replace('.', ',');
    h += table(['Узел', 'Как крепить', { t: 'Нужно / держит', n: 1 }, ''], [
      ...(cc.joints ? cc.joints.rows.filter(q => q.id === 'stud') : []).map(q => [esc(q.name), `${esc(q.how)}, ${rf.mat[cover].studs} шт`, { v: `${F(q.F, 1)} / ${F(q.T, 1)} кН` }, okMark(q.ok)]),
      ...(cc.joints ? cc.joints.rows.filter(q => q.id === 'ml') : []).map(q => [esc(q.name), esc(q.how), { v: `${F(q.F, 1)} / ${F(q.T, 1)} кН` }, okMark(q.ok)]),
      ...cc.clad.flatMap(z => { const e = z.id === 'edge', where = e ? 'у краёв' : 'в середине', batOk = z.bat.F <= z.bat.nails, cbOk = z.cb.F <= z.cb.nails;
        return [[`Профнастил — ${where}`, `саморез ${nm(RW.scr.d)} × 35 ${e ? 'в каждую волну' : 'через волну'}, ${F(z.scr.n, 1)} шт/м²`, { v: `${F(z.scr.F * 1000)} / ${F(z.scr.T * 1000)} Н` }, okMark(z.scr.F <= z.scr.T)],
          [`Обрешётка к контробрешётке — ${where}`, batOk ? `два гвоздя ${nm(RW.bat.d.toFixed(1))} × 70 на перекрестье` : `саморез ${nm(RW.bat.screwD)} × 70 — двух гвоздей мало: ${F(z.bat.nails * 1000)} Н`, { v: `${F(z.bat.F * 1000)} / ${F((batOk ? z.bat.nails : z.bat.screw) * 1000)} Н` }, okMark(true)],
          [`Контробрешётка к стропилу — ${where}`, cbOk ? `гвозди ${nm(RW.cb.nailD)} × 90 через ${RW.cb.nailS}` : `саморезы ${RW.cb.screwD} × 100 через ${RW.cb.screwS} — гвоздей ${nm(RW.cb.nailD)} × 90 через ${RW.cb.nailS} мало: ${F(z.cb.nails, 2)} кН/м`, { v: `${F(z.cb.F, 2)} / ${F(cbOk ? z.cb.nails : z.cb.screws, 2)} кН/м` }, okMark(true)]]; }),
      ['Прогоны к пяткам', 'по две шпильки М16, замоноличены в пятку', { v: `вниз: конёк ~${F(cc.res.find(r => r.id === 'purV').react, 0)} кН, боковой ~${F(cc.res.find(r => r.id === 'purS').react, 0)} кН` }, okMark(true)]
    ]);
    h += `<p>Выдёргивание — по СП 64.13330.2017: гвоздь ${F(RW.Rn, 1)}·π·d·l, шуруп и саморез ${F(RW.Rs, 1)}·π·d·l (l — заделка в дерево). Итог: <b>контробрешётку — на саморезы ${RW.cb.screwD} × 100 через ${RW.cb.screwS}</b>, гвозди её не держат даже в середине ската; обрешётку в полосе ${F(RW.edge)} мм у карнизов, торцов и конька — саморезом ${nm(RW.bat.screwD)} × 70; профнастил там же — в каждую волну. Шпилька М12 держит меньшее из трёх — сталь, сцепление с бетоном пояса, смятие бруса под шайбой: ${F(((cc.joints && cc.joints.rows.find(q => q.id === 'stud')) || { T: 0 }).T, 1)} кН при отрыве ${F(cc.studF, 1)}.</p>`;
    if (cc.joints) {
      h += '<h2>Узлы каркаса</h2>';
      h += table(['Узел', 'Чем крепить', { t: 'Усилие / держит', n: 1 }, ''], cc.joints.rows.filter(q => q.grp !== 'sup').map(q => [`${esc(q.name)}<span class="sub">${esc(q.note)}</span>`, esc(q.how), q.kind === 'constr' ? { v: `держит ${F(q.T, 1)} кН<span class="sub">конструктивно</span>` } : { v: `${F(q.F, 2)} / ${F(q.T, 1)} кН` }, okMark(q.ok)]));
      h += `<p>Срез гвоздя и самореза — по СП 64.13330.2017, табл. 20: смятие 0,35·c·d и 0,8·a·d, изгиб 2,5·d² + 0,01·a² ≤ 4·d²; саморез ${FJ.scr.d} × ${FJ.scr.l} держит ${F(cc.joints.sS, 2)} кН на срез и ${F(cc.joints.sW, 2)} кН на выдёргивание. Отрыв — ветер с пульсацией минус 0,9 веса кровли; у вставок свеса — пиковый у края. Уголки и пластины — оцинкованные, толщиной от 2 мм, под саморезы 5 мм.</p>`;
      const sp = cc.joints.rows.filter(q => q.grp === 'sup');
      if (sp.length) {
        h += '<h2>Опоры: смятие и анкеры</h2>';
        h += table(['Опора', 'Как устроена', { t: 'Усилие / держит, кН', n: 1 }, ''], sp.map(q => [`${esc(q.name)}<span class="sub">${esc(q.note)}</span>`, esc(q.how), { v: `${F(q.F, 1)} / ${F(q.T, 1)}` }, okMark(q.ok)]));
        h += `<p>Смятие древесины поперёк волокон — ${F(ROOF.wood.R90)} МПа на опорной площадке и ${F(ROOF.wood.R90w)} МПа под шайбой (СП 64.13330.2017, табл. 3). Шпилька в бетоне — меньшее из стали класса 5.8 и сцепления с бетоном В20 по длине заделки (СП 63.13330, п. 10.3.24; резьбу считаем как гладкий стержень — в запас). Отрыв — ветер с пульсацией минус 0,9 веса кровли. Пятки и кладку под ними проверяет «Кладка: класс блоков».</p>`;
      }
    }
    h += '<h2>Снегозадержатели</h2>';
    h += `<p>Гладкий профнастил отпускает снег пластом, а по СП 17.13330 на скатной кровле с наружным водостоком снегозадержание обязательно. Ряд — над стеной, в 350–500 мм от края карниза, по обоим скатам. Он держит снег всего ската выше: ${F(cc.snowG.L, 1)} м по горизонтали × ${F(L.sg, 1)} кПа × ${F(L.gfS, 1)} × sin ${ROOF.pitch}° = <b>${F(cc.snowG.q, 1)} кН на метр карниза</b>. На кронштейн: ${cc.snowG.per.map(p => `при шаге ${F(p.s, 1)} м — ${F(p.F, 1)} кН`).join(', ')}. Шаг берите по паспорту снегозадержателя на эту нагрузку; кронштейны — через профнастил в сплошную доску обрешётки над стеной.</p>`;
    h += '<h2>Водосток</h2>';
    h += `<p>Четыре трубы по углам: на каждую — ${F(cc.gut.F, 1)} м² горизонтальной проекции ската. Для скатной кровли берут пятиминутный дождь: q5 = 4ⁿ·q20 = ${F(cc.gut.q5)} л/с с га при q20 ≈ ${RW.rain.q20} (уточнить по карте СП 32.13330), расход на трубу — ${F(cc.gut.Q, 2)} л/с. Система 125/90 по паспортам принимает ${RW.pipe}–110 м² на трубу — запас ${cc.gut.ok ? 'двойной' : '<b class="bad">недостаточный</b>'}. Желоб — с уклоном 3–5 мм на метр к воронкам, кронштейны через 600.</p>`;
    h += '<h2>Фронтоны на ветер</h2>';
    h += `<p>Наружный фронтон ${F(cc.gab.t * 1000)} мм поднимается над поясом до ${F(cc.gab.h, 2)} м. Полоса у конька как консоль от пояса: ветер ${F(cc.gab.w, 2)} кПа (с пульсацией, c = 1 в запас) — изгиб ${F(cc.gab.M, 2)} кН·м на метр, растяжение ${F(cc.gab.sigM, 3)} МПа, свой вес снимает ${F(cc.gab.sigN, 3)}; остаётся ${F(cc.gab.net, 3)} при ${F(cc.gab.R, 2)} МПа для кладки на клею по неперевязанному сечению — ${F(cc.gab.use * 100)} % ${okMark(cc.gab.ok)}. На деле фронтон держат ещё Мауэрлат и прогоны в гнёздах и арматура Ø8 в каждом третьем ряду.</p>`;
    if (rf.atticV) {
      h += '<h2>Проветривание холодных чердаков</h2>';
      h += table(['Чердак', { t: 'Проекция кровли, м²', n: 1 }, { t: 'Нужно, см²', n: 1 }, { t: 'Низ — софит, см²', n: 1 }, { t: 'Верх — решётки, см²', n: 1 }, ''],
        rf.atticV.map(v => [esc(v.name), N(v.A, 1), N(v.need), { v: `${F(v.low)}<span class="sub">${v.eaves.map(e => F(e, 1)).join(' + ')} м × ${F(AV.soffit)}</span>` },
          { v: `${F(v.high)}<span class="sub">${v.gs.length} × ${v.gs[0].w}×${v.gs[0].h} × ${F(AV.kG * 100)} %</span>` }, okMark(v.ok)]));
      h += `<p>СП 17.13330.2017, п. 4.4: у холодного чердака отверстия — не меньше 1/300 горизонтальной проекции кровли над ним. Чердаков два: над комнатами и над котельной — его отделяет стенка свода, он проветривается сам. Низ — перфорированный софит карниза со свободным сечением не меньше ${F(AV.soffit)} см² на метр (смотреть в паспорте), верх — решётки с сеткой во фронтонах у самого ската, свободное сечение — ${F(AV.kG * 100)} % размера. Чтобы воздух от софита дошёл до чердака, у карниза утеплитель перекрытия не доводят до мембраны: ветрозащитный бортик и зазор не меньше 50 мм в каждом пролёте между стропилами. Коньковый аэратор проветривает зазор под покрытием — в счёт чердака его не берём.</p>`;
    }
    h += '<h2>Утепление</h2>';
    { const hN = model.sys.heat, rG = 1 / rf.uGableIn, rC = 1 / rf.uClosure;
      h += table(['Где', 'Слои', { t: 'R, м²·°C/Вт', n: 1 }, { t: 'Норма', n: 1 }, ''], [
        ['Свод кухни-гостиной', 'минвата 200 между стропилами и 50 поперёк по брускам, пароизоляция, натяжной потолок', N(cc.r, 2), N(cc.rNormRoof, 2), okMark(cc.r >= cc.rNormRoof)],
        ['Перекрытие над комнатами и котельной', 'минвата 200 между балками и 50 поперёк сверху, пароизоляция, обрешётка 25×100 под балками', N(cc.r, 2), N(cc.rNormCeil, 2), okMark(cc.r >= cc.rNormCeil)],
        ['Внутренний фронтон — стена кухни к чердаку', `блок ${F(rf.c.XWp - rf.c.XWm)} и минвата 100 со стороны чердака под ветрозащитой — над кухней, от перекрытия до стропил, ${F(rf.vault.insXW, 1)} м²`, N(rG, 2), N(hN.rNorm, 2), okMark(rG >= hN.rNorm)],
        ['Стенка свода над котельной', `каркас 50 × 100 с минватой 100, снаружи — бруски 50 × 50 поперёк по каркасу и боковому прогону, между ними минвата 50, ветрозащита; ${F(rf.vault.closure, 1)} м²`, N(rC, 2), N(hN.rNorm, 2), okMark(rC >= hN.rNorm)]
      ]);
      h += `<p>Мостики по дереву учтены. Нормы — СП 50.13330, табл. 3, для Калининграда (ГСОП ${F(cc.gsop)}); для стен к холодному чердаку в запас взята полная норма стен. Без наружного слоя 50 мм стенка над котельной давала бы R ≈ 2,2 — ниже нормы, а боковой прогон над ней остался бы мостиком холода: этот слой закрывает и его. Скат над котельной не утепляют — там холодный чердак, утеплён её потолок, 250 мм. Торцы ваты свода над стенкой закрывают ветрозащитой.</p>`; }
    h += '<h2>Проходы через кровлю</h2>';
    h += table(['Проход', { t: 'До конька, м', n: 1 }, 'Высота', 'Что учесть'], rf.pens.map(p => [esc(p.name), N(p.dr / 1000, 1),
      p.id === 'chim' ? `верх ${EL(p.top)}, над кровлей ${F(p.over / 1000, 1)} м` : 'на 0,5 м выше ската',
      p.id === 'chim' ? `${esc(p.rule)}; и не ниже 5 м от колосника — это решает${p.braces ? '; выше 1,5 м — растяжки' : ''}${p.trim ? '; стропило в обход, два ригеля' : ''}. Разделка до дерева — по инструкции выбранного дымохода, заложено ${F(STP.gap)} мм`
        : p.id === 'fan' ? `${p.run ? `от стояка в чердаке — отводами 45° к коньку на ${F(Math.round(p.dRiser / 10) * 10)} мм${p.x0 != null && Math.abs(p.x - p.x0) > 1 ? ` и на ${F(Math.abs(p.x - p.x0))} мм в просвет стропил` : ''}, трубу в чердаке утеплить; ` : p.x0 != null && Math.abs(p.x - p.x0) > 1 ? `сместить в просвет стропил двумя отводами 45° на ${F(Math.abs(p.x - p.x0))} мм; ` : ''}до ближайшего открываемого окна (${esc(p.winId || '—')}) — ${F((p.win || 0) / 1000, 2)} м по горизонтали: ${p.ok ? 'не меньше 4 м' : '<b class="bad">меньше 4 м</b>'} (СП 30.13330.2020, п. 18.18); над скатом — не меньше 0,2 м, принято 0,5`
          : `в просвете между стропилами${p.x0 != null && Math.abs(p.x - p.x0) > 1 ? `, воздуховод на чердаке отвести на ${F(Math.abs(p.x - p.x0))} мм` : ''}`]));
    const ch = rf.pens.find(p => p.id === 'chim');
    if (ch && ch.alt) h += `<p>Печь стоит у северной стены, поэтому трубе нужно ${F(ch.over / 1000, 1)} м над кровлей. Если поставить печь так, чтобы труба вышла в 1–1,5 м от конька, хватит ${F(ch.alt.over / 1000, 1)} м — без растяжек, и сползающий снег трубу не давит. В проекте «Микеа 3» труба выходит именно у конька.</p>`;
    h += '<p class="fp-muted">Расчёт оценочный, по упрощённым схемам: стропила над чердаком — балки от Мауэрлата до конькового прогона, над сводом — на трёх опорах (Мауэрлат, боковой прогон, конёк); прогон над чердаком — каждый пролёт как простая балка, стык на накладках над стойкой. Опорные узлы, врубки и крепёж не проверены: их и кровлю над сводом без затяжек нужно показать конструктору.</p>';
    return h;
  }
  function matHtml() {
    const mt = rf.mat[cover], cov = COV();
    let h = `<h2>Пирог кровли — ${esc(cov.name.toLowerCase())}</h2>`;
    h += '<div class="fp-pies">' + [['Свод над кухней-гостиной', pieVault(cov).slice(1)], ['Кровля над чердаком', pieCold(cov).slice(1)], ['Чердачное перекрытие', pieAttic().slice(1)]].map(([t, ls]) => `<div><b>${t}</b><ol>${ls.map(l => `<li>${esc(l)}</li>`).join('')}</ol></div>`).join('') + '</div>';
    const groups = [...new Set(mt.rows.map(r => r.grp))];
    for (const gname of groups) {
      h += `<h2>${esc(gname)}</h2>`;
      h += table(['Материал', { t: 'Кол-во', n: 1 }, 'Ед.', 'Примечание'], mt.rows.filter(r => r.grp === gname).map(r => [esc(r.name), { v: F(r.qty, r.qty % 1 ? (r.qty < 1 ? 2 : 1) : 0) }, r.unit, esc(r.note)]));
    }
    h += '<p class="fp-muted">Количества — по модели с запасом на подрезку 5–10 %. Пиломатериал естественной влажности до 20 %, антисептировать до монтажа. Дерево и метизы считаются одинаково для обоих покрытий; меняются настил, обрешётка и само покрытие.</p>';
    return h;
  }
  // ---- раскрой досок ----
  const LEN = L => `${F(L / 1000, L % 1000 ? 1 : 0)} м`;
  // какие длины есть на складе: 6, 4 и 3 м (обычно) / только 6 м / пилорама пилит в размер
  let stockK = 'std', shopTxt = '';
  const STOCKS = [['std', '6, 4 и 3 м'], ['s6', 'только 6 м'], ['any', 'пилорама в размер']];
  function cutHtml() {
    const mt = rf.mat[cover], c6 = mt.cut6, ca = mt.cutAny, ct = { std: mt.cut, s6: c6, any: ca }[stockK] || mt.cut;
    const pr = (api.price && api.price('lumber')) || (typeof ESTP !== 'undefined' && ESTP.lumber ? ESTP.lumber.p : 0);
    const prD = (api.price && api.price('lumberDry')) || (typeof ESTP !== 'undefined' && ESTP.lumberDry ? ESTP.lumberDry.p : pr);
    const rub = v => `${F(Math.round(v * pr / 100) * 100)} ₽`, R0 = (v, p = pr) => Math.round(v * p / 100) * 100;
    let h = '<h2>Что заказать</h2>';
    h += `<div class="ct-stock"><span class="fp-muted">Длины на складе</span><div class="seg" role="group" aria-label="Какие длины досок есть на складе">${STOCKS.map(([k, t]) => `<button type="button" data-stock="${k}" aria-pressed="${k === stockK}">${t}</button>`).join('')}</div></div>`;
    // список в магазин: та же таблица, с деньгами и досками прогонов свода
    const rows = [], shop = [];
    let vT = 0, rT = 0;
    const put = (name, L, n, v, p, use) => { rows.push([esc(name), { v: LEN(L) }, N(n), N(v, 2), ...(pr ? [{ v: F(R0(v, p)) }] : []), esc(use)]); shop.push(`${name} — ${LEN(L)} — ${n} шт`); vT += v; rT += R0(v, p); };
    for (const sc of ct.secs) for (const o of sc.order) put(sc.name, o.L, o.n, sc.b * sc.h * o.L * o.n / 1e9, pr, o.L < 6000 && stockK === 'std' ? 'под остатки' : sc.use);
    for (const l of ct.lin) put(`${l.name} ${l.b}×${l.h}`, 6000, l.n6, l.v, pr, `${F(l.m)} м: ${l.note}`);
    if (mt.nPB) put(`Доска ${PUR.t}×${rf.purS[0].h} камерной сушки`, PUR.len, mt.nPB, mt.vPurB, prD, `прогоны свода — целые, коньковый ${rf.purV.n}, боковые по ${rf.purS[0].n}`);
    rows.push(['<b>Всего</b>', '', '', { v: `<b>${F(vT, 2)}</b>` }, ...(pr ? [{ v: `<b>${F(rT)}</b>` }] : []), '']);
    h += table(['Пиломатериал', { t: 'Длина', n: 1 }, { t: 'Шт', n: 1 }, { t: 'м³', n: 1 }, ...(pr ? [{ t: '₽', n: 1 }] : []), 'На что'], rows);
    shopTxt = `Пиломатериал на кровлю (дом 13×9), склад: ${STOCKS.find(q => q[0] === stockK)[1]}\n${shop.join('\n')}\nВсего ${F(vT, 2)} м³${pr ? `, около ${F(rT)} ₽` : ''}`;
    h += `<p class="ct-copy"><button type="button" class="chip" id="ctCopy">Скопировать список в магазин</button></p><pre class="ct-shop" id="ctShop" hidden></pre>`;
    const save = mt.vSimple - ct.vAll, waste = ct.secs.reduce((q, s) => q + s.b * s.h * (s.len - s.need), 0) / ct.secs.reduce((q, s) => q + s.b * s.h * s.len, 0);
    h += `<p>По раскрою — <b>${F(ct.vAll, 2)} м³</b> вместо ${F(mt.vSimple, 2)} м³ «по доске на деталь»: на ${F(save, 2)} м³ меньше${pr ? `, около ${rub(save)} по цене сметы` : ''}. Короче всего выходят Мауэрлат и лежень: их стыкуют, а остатки складывают с прогоном и стойками.</p>`;
    const d6 = c6.vAll - ct.vAll, dA = ct.vAll - ca.vAll;
    const tips = [];
    if (stockK === 'std' && d6 > 0.005) tips.push(`Если на складе только 6 м: ${c6.secs.map(s => `${s.name.toLowerCase()} — ${F(s.order.reduce((q, o) => q + o.n, 0))} шт`).join(', ')}; это +${F(d6, 2)} м³.`);
    if (stockK === 'std' && dA > 0.02) {
      const ex = ca.secs.map(s => [s, s.order.filter(o => o.L === 4500 || o.L === 5000)]).filter(([, o]) => o.length).map(([s, o]) => `${s.name.toLowerCase()} — ${o.map(q => `${F(q.n)} × ${LEN(q.L)}`).join(' и ')}`);
      tips.push(`Если пилорама пилит в размер 4,5 и 5 м: ${ex.join('; ')}. Балки выйдут почти без обрезков — ещё −${F(dA, 2)} м³${pr ? `, ${rub(dA)}` : ''}.`);
    }
    tips.push(`В отход — ${F(waste * 100)} % досок: обрезки балок 1,2–1,8 м пойдут на распорки, накладки на стыки и леса; от стропил — по ${F(ct.secs[0].groups[0].waste)} мм.`);
    h += `<ul class="ct-tips">${tips.map(t => `<li>${esc(t)}</li>`).join('')}</ul>`;
    // схема распила — одинаковые доски одной строкой
    h += '<h2>Схема распила</h2><p class="fp-muted">Доска — полоса во всю длину; штриховка — обрезок. На торцах доски — по 10 мм на опиловку, на пропил — 4 мм.</p>';
    for (const sc of ct.secs) {
      const nb = sc.boards.length;
      h += `<div class="ct-sec"><h3>${esc(sc.name)} — ${F(nb)} ${nb % 10 === 1 && nb % 100 !== 11 ? 'доска' : nb % 10 >= 2 && nb % 10 <= 4 && (nb % 100 < 12 || nb % 100 > 14) ? 'доски' : 'досок'}</h3>`;
      for (const g of sc.groups) {
        const seg = g.cuts.map(c => `<i class="ct-p${c.part != null ? ' run' : ''}" data-el="${esc(c.el)}" style="flex-grow:${c.len}" title="${esc(`${c.name}${c.part != null ? `, кусок ${c.part + 1}` : ''}: ${F(c.len)} мм`)}">${F(c.len)}&nbsp;${esc(c.short)}</i>`).join('') +
          (g.waste > 30 ? `<i class="ct-w" style="flex-grow:${Math.round(g.waste)}" title="обрезок ${F(Math.round(g.waste))} мм">${F(Math.round(g.waste))}</i>` : '');
        h += `<div class="ct-row"><div class="ct-q"><b>${F(g.n)} ×</b><span>${LEN(g.L)}</span></div><div class="ct-track"><div class="ct-bar" style="width:${(g.L / 6000 * 100).toFixed(2)}%">${seg}</div></div></div>`;
      }
      h += '</div>';
    }
    // стыки
    const runs = ct.secs.flatMap(s => s.runs.map(r => [s, r])).filter(([, r]) => r.parts.length > 1);
    if (runs.length) {
      const how = r => r.lap ? `в полдерева с нахлёстом ${F(r.lap)} мм, через нахлёст — шпилька М12` : r.id === 'purE' ? 'над стойкой; накладки из обрезков 50×200 с двух сторон на болтах М12' : 'на балке; скобы или пластины с двух сторон';
      h += '<h2>Стыки</h2><ul class="ct-joints">' + runs.map(([, r]) => `<li data-el="${esc(r.id)}"><b>${esc(r.name)}, ${F(r.len)} мм</b> — ${esc(r.parts.map(v => F(v)).join(' + '))}. ` +
        `${esc(`${r.joints.length > 1 ? 'Стыки' : 'Стык'} в ${r.joints.map(x => F(Math.round(x - r.x0))).join(' и ')} мм ${r.from}, ${how(r)}.`)}</li>`).join('') + '</ul>';
    }
    // детали
    const det = ct.secs.flatMap(s => s.items.map(it => [`${esc(it.name)}<span class="sub">${s.b}×${s.h}</span>`, N(it.len), N(it.n), esc(it.parts ? `из ${it.parts.length} кусков: ${it.parts.map(v => F(v)).join(' + ')}` : it.note || '')]));
    h += '<h2>Детали</h2>' + table(['Деталь', { t: 'Длина, мм', n: 1 }, { t: 'Шт', n: 1 }, 'Примечание'], det);
    h += '<p class="fp-muted">Длины — по модели; перед распилом проверьте по месту первую деталь каждого вида, особенно стропила: запил у конька и карниза размечают по шаблону.</p>';
    return h;
  }
  function renderTables() {
    let h = '';
    if (mode === 'calc') h = calcHtml();
    else if (mode === 'mat') h = matHtml();
    else if (mode === 'cut') h = cutHtml();
    else if (mode === 'plan') {
      const sl = rf.slopeLen * rf.roofLen / 1e6;
      h = '<h2>Кровля</h2>' + table(['Что', { t: 'Значение', n: 1 }], [
        ['Уклон', { v: `${ROOF.pitch}°` }], ['Скаты', { v: `2 × ${F(sl, 1)} м²` }], ['Длина ската с карнизом', { v: `${F(rf.slopeLen)} мм` }],
        ['Карниз / вынос на фронтонах', { v: `${F(ROOF.eave)} / ${F(ROOF.over)} мм` }], ['Конёк', { v: EL(rf.z.ridge[cover]) }], ['Низ стропил у края карниза', { v: EL(rf.z.eaveB) }]]);
      h += '<h2>Проходы через кровлю</h2>' + table([{ t: '№', n: 1 }, 'Проход', 'Где', 'Высота'], rf.pens.map((p, i) => [N(i + 1), esc(p.name), `${F(p.x)} от западного торца, ${F(p.dr)} от конька`, p.id === 'chim' ? `${EL(p.top)} — ${F(p.over / 1000, 1)} м над кровлей` : '0,5 м над скатом']));
    } else if (mode === 'rafters') {
      h = '<h2>Элементы</h2>' + table(['Элемент', 'Сечение', { t: 'Кол-во', n: 1 }, 'Где'], [
        ['Стропила', '50×200', N(rf.rafters.length * 2), `${rf.rafters.length} пар, шаг ${F(rf.sR, 1)}, длина ${F(rf.rafterLen)}`],
        ['Мауэрлат', '200×150', { v: `${F(rf.ml.reduce((s, m) => s + (m.x1 - m.x0), 0) / 1000, 1)} м` }, 'север и юг — с выпусками за фронтоны, и продольная стена'],
        ['Коньковый прогон свода', purTxt(rf.purV, rf.pur.mode), N(1), `${F(rf.purV.x1 - rf.purV.x0)} мм, от выноса западного фронтона до стены кухни`],
        ['Боковые прогоны свода', purTxt(rf.purS[0], rf.pur.mode, true), N(rf.purS.length), `${F(rf.purS[0].x1 - rf.purS[0].x0)} мм, посередине скатов`],
        ['Прогон над чердаком', '150×200', N(1), `${F(rf.purE.x1 - rf.purE.x0)} мм, стык над стойкой`],
        ['Стойки', '150×150', N(rf.posts.length), `над тройными балками; пролёты прогона ${rf.spans.map(v => F(v)).join(', ')} мм; высота ${F(rf.posts[0] ? rf.posts[0].z1 - rf.posts[0].z0 : 0)}`],
        ['Лежень', '150×150', N(1), `${F(rf.lezh.x1 - rf.lezh.x0)} мм по балкам у продольной стены`],
        ['Балки перекрытия', '50×200', N(rf.joists.length), `шаг ${F(rf.sR, 1)}; под стойками — тройные: ещё ${F(rf.sisters.length)} ${plural(rf.sisters.length, 'доска', 'доски', 'досок')}; торец у карниза — срез по скату ${F(Math.round(rf.jCut.d / 5) * 5)} мм на длине ${F(Math.round(rf.jCut.len / 10) * 10)}`],
        ['Балки над котельной', '50×200', N(rf.boilerJ.length), 'на опорах бруса'],
        ['Пятки', 'бетон В15', N(rf.pads.length), 'по три на западном и внутреннем фронтонах, одна на восточном']]);
      h += raftNode();
    } else if (mode === 'gables') {
      h = '<h2>Кладка фронтонов</h2>' + table(['Фронтон', { t: 'Площадь, м²', n: 1 }, { t: 'Толщина', n: 1 }, { t: 'Объём, м³', n: 1 }, { t: 'Высота, мм', n: 1 }],
        rf.gables.map(g => [esc(g.name), N(g.area, 1), N(g.th), N(g.v, 2), N(g.hMax)]));
      h += '<p>Фронтоны вошли в смету на стены. Армирование — каждый третий ряд, как в проекте; верх фронтона крепят к стропилам и прогонам. Внутренний фронтон между кухней и чердаком — утеплить со стороны чердака 100 мм, иначе это холодная стена кухни.</p>';
      h += purlinNode();
    } else {
      const sc = sec[mode];
      h = `<h2>${esc(sc.title)}</h2>` + table(['Отметка', 'Что'], [
        [EL(0), 'чистый пол'], [EL(rf.z.belt0), 'верх пояса по ФБС'], [EL(rf.z.masonry), 'верх кладки, под верхний пояс'], [EL(rf.z.top), 'верх верхнего пояса'],
        [EL(rf.z.ml), 'верх Мауэрлата'], [EL(rf.z.ceil), 'потолок комнат'], [EL(rf.vault.hRidge), 'свод кухни под коньком'], [EL(rf.purV.z0), 'низ конькового прогона свода'], [EL(rf.purS[0].z0), 'низ боковых прогонов свода'], [EL(rf.z.ridge[cover]), 'конёк']]);
      h += `<p class="fp-muted">Пол по грунту, ленты ФБС, цоколь и отмостка — по листу «Фундамент и пол»: земля ${EL(fd.z.ground)}, низ ФБС ${EL(fd.z.base)}. Слои и узлы — там же.</p>`;
    }
    by('rpTables').innerHTML = h;
  }
  function renderSide() {
    const cc = rf.calc[cover], mt = rf.mat[cover];
    by('rpSummary').innerHTML = `<div class="fp-stat"><b>${ROOF.pitch}°</b><span>уклон кровли</span></div><div class="fp-range">конёк ${EL(rf.z.ridge[cover])}</div>` +
      `<p class="fp-muted">Кровля ${F(rf.area)} м² · свод в кухне до ${F(rf.vault.hRidge / 1000, 2)} м</p>` +
      `<div class="fp-kv"><span>Пиломатериал</span><b>${F(mt.vWood, 1)} м³</b><span>Доски прогонов</span><b>${F(mt.nPB)} шт, ${F(mt.vPurB, 2)} м³</b><span>Минвата</span><b>${F(mt.rows.find(r => r.name.startsWith('Минвата')).qty, 1)} м³</b>` +
      `<span>Сечения</span><b class="${cc.ok ? 'ok' : 'bad'}">${cc.ok ? 'проходят' : 'не проходят'}</b></div>`;
    by('rpSubtitle').textContent = `уклон ${ROOF.pitch}° · конёк ${EL(rf.z.ridge[cover])} · кровля ${F(rf.area)} м²`;
    by('rpFooter').textContent = `Кровля по проекту «Микеа 3», пересчитана под дом 13 × 9 м. Отметки — от чистого пола, размеры — мм.`;
    for (const x of root.querySelectorAll('[data-wall]')) x.setAttribute('aria-pressed', String(+x.dataset.wall === T));
  }
  function refresh() {
    sections();
    for (const x of root.querySelectorAll('[data-view]')) x.setAttribute('aria-pressed', String(x.dataset.view === mode));
    renderPlan();
  }
  function setView(v) {
    mode = v;
    for (const x of root.querySelectorAll('[data-view]')) x.setAttribute('aria-pressed', String(x.dataset.view === v));
    renderPlan(); root.scrollTop = 0;
  }
  function setT(t, notify = false) {
    t = +t;
    if (model && t === T && model.vkey === VKEY()) return;
    T = t; model = buildLayout(T, FOUND.W, FOUND.H, 'fbs'); rf = model.sys.roof; fd = foundFbs(model, fsec, fopt);
    if (!root.hidden) refresh();
    if (notify && api.onWall) api.onWall(T);
  }
  root.addEventListener('click', e => {
    const b = e.target.closest('button');
    if (!b) return;
    if (b.dataset.view) setView(b.dataset.view);
    else if (b.dataset.stock) { stockK = b.dataset.stock; renderTables(); }
    else if (b.id === 'ctCopy') {
      const done = ok => { b.textContent = ok ? 'Скопировано' : 'Не вышло — выделите текст ниже'; const p = by('ctShop'); if (!ok && p) { p.textContent = shopTxt; p.hidden = false; } };
      try { navigator.clipboard.writeText(shopTxt).then(() => done(true), () => done(false)); } catch (er) { done(false); }
    }
    else if (b.dataset.wall) setT(b.dataset.wall, true);
  });
  // прогоны свода — выбор проекта: страница перестраивает модель и все листы
  by('rpDims').onclick = () => { const b = by('rpDims'); b.setAttribute('aria-pressed', String(b.getAttribute('aria-pressed') !== 'true')); renderPlan(false); };
  by('rpFit').onclick = () => { view = defaultView(); applyView(); };
  by('rpBack').onclick = () => close();
  function zoom(f, cx = 0.5, cy = 0.5) {
    const nw = Math.max(400, Math.min(60000, view[2] * f)), nh = view[3] * nw / view[2];
    view = [view[0] + (view[2] - nw) * cx, view[1] + (view[3] - nh) * cy, nw, nh]; applyView();
  }
  by('rpPlus').onclick = () => zoom(0.72);
  by('rpMinus').onclick = () => zoom(1.4);
  const pointers = new Map(); let last = null;
  const center = () => { const ps = [...pointers.values()]; return { x: ps.reduce((s, p) => s + p.x, 0) / ps.length, y: ps.reduce((s, p) => s + p.y, 0) / ps.length, d: ps.length === 2 ? Math.hypot(ps[0].x - ps[1].x, ps[0].y - ps[1].y) : 0 }; };
  const frac = (x, y) => {
    const r = svg.getBoundingClientRect(), k = Math.max(view[2] / r.width, view[3] / r.height);
    const ox = (r.width * k - view[2]) / 2, oy = (r.height * k - view[3]) / 2;
    return [Math.min(1, Math.max(0, ((x - r.left) * k - ox) / view[2])), Math.min(1, Math.max(0, ((y - r.top) * k - oy) / view[3]))];
  };
  svg.addEventListener('pointerdown', e => { svg.setPointerCapture(e.pointerId); pointers.set(e.pointerId, { x: e.clientX, y: e.clientY }); last = center(); });
  svg.addEventListener('pointermove', e => {
    if (!pointers.has(e.pointerId)) return;
    pointers.set(e.pointerId, { x: e.clientX, y: e.clientY });
    const now = center(), r = svg.getBoundingClientRect(), k = Math.max(view[2] / r.width, view[3] / r.height);
    view[0] -= (now.x - last.x) * k; view[1] -= (now.y - last.y) * k;
    if (now.d && last.d) { const [fx, fy] = frac(now.x, now.y); zoom(last.d / now.d, fx, fy); } else applyView();
    last = now;
  });
  const end = e => { pointers.delete(e.pointerId); last = pointers.size ? center() : null; };
  svg.addEventListener('pointerup', end); svg.addEventListener('pointercancel', end);
  svg.addEventListener('wheel', e => { e.preventDefault(); const [fx, fy] = frac(e.clientX, e.clientY); zoom(e.deltaY > 0 ? 1.12 : 1 / 1.12, fx, fy); }, { passive: false });
  new ResizeObserver(() => { if (!root.hidden) applyView(); }).observe(by('rpStage'));
  addEventListener('beforeprint', () => { if (root.hidden || printing) return; printing = true; saved = view.slice(); view = defaultView(); applyView(); });
  addEventListener('afterprint', () => { if (!printing) return; printing = false; view = saved || defaultView(); applyView(); });
  by('rpPrint').onclick = () => window.print();
  root.addEventListener('keydown', e => { if (e.key === 'Escape') { e.stopPropagation(); close(); } });
  function open(t) {
    if (t) setT(t); else if (!model) setT(T);
    root.hidden = false; document.body.classList.add('floor-open');
    refresh();
    by('rpBack').focus({ preventScroll: true });
  }
  function close() {
    if (standalone) return;
    root.hidden = true;
    if (!document.querySelector('.fp-app:not([hidden])')) document.body.classList.remove('floor-open');
    if (api.onClose) api.onClose();
  }
  function focus(el) {
    for (const x of root.querySelectorAll('.ct-hit')) x.classList.remove('ct-hit');
    if (mode !== 'cut' || !el) return;
    const hits = [...root.querySelectorAll('#rpTables [data-el]')].filter(x => x.dataset.el === el);
    for (const x of hits) { x.classList.add('ct-hit'); const r = x.closest('.ct-row'); if (r) r.classList.add('ct-hit'); }
    if (hits[0]) requestAnimationFrame(() => (hits[0].closest('.ct-row') || hits[0]).scrollIntoView({ block: 'center' }));
  }
  Object.assign(api, { focus, open, close, setT, isOpen: () => !root.hidden, setView: v => { if (!root.hidden) setView(v); else mode = v; },
    setCover: () => {},
    setFound: (s, o) => { fsec = Object.assign({}, s); fopt = Object.assign({}, o); if (model) { fd = foundFbs(model, fsec, fopt); if (!root.hidden) renderPlan(false); } } });
  return api;
}
