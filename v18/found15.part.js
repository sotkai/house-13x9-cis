// ---------- фундамент и пол ниже чистого пола: общий кусок разреза для узлов и для разрезов кровли ----------
// Разрез — плоскость x = at (u = y) или y = at (u = x); в SVG координаты (u, −z). Возвращает SVG-строку.
function fndCutSvg(fd, model, s) {
  const P = p => p.map(v => Math.round(v * 10) / 10).join(' ');
  const R4 = (x0, y0, x1, y1, cls) => `<rect x="${Math.min(x0, x1)}" y="${Math.min(y0, y1)}" width="${Math.abs(x1 - x0)}" height="${Math.abs(y1 - y0)}" class="${cls}"/>`;
  const RZ = (u0, u1, z0, z1, cls) => (u1 > u0 + 0.5 && z1 > z0 + 0.5 ? R4(u0, -z1, u1, -z0, cls) : '');
  const PZ = (pts, cls) => `<polygon points="${pts.map(([u, z]) => P([u, -z])).join(' ')}" class="${cls}"/>`;
  const SG = (a, b, cls) => `<path d="M${P([a[0], -a[1]])} L${P([b[0], -b[1]])}" class="${cls}"/>`;
  const z = fd.z, B = FND.blind, LEN = s.kind === 'x' ? model.H : model.W, T = model.T;
  const lo = s.lo ?? -3000, hi = s.hi ?? LEN + 3000;
  let g = '';
  // грунт снаружи и под домом
  g += RZ(lo, hi, z.base - 600, z.ground, 'gr');
  // ленты, которые режет плоскость
  const strips = model.strips.filter(st => (s.kind === 'x' ? s.at >= st.x0 && s.at <= st.x1 : s.at >= st.y0 && s.at <= st.y1))
    .map(st => ({ a: s.kind === 'x' ? st.y0 : st.x0, b: s.kind === 'x' ? st.y1 : st.x1, id: st.id }))
    .sort((p, q) => p.a - q.a);
  // пояс: ядро 400 — на наружных лентах заподлицо с наружной гранью, на внутренних во всю ширину ленты;
  // опалубка ЭППС — по 50 мм с обеих сторон ядра (снаружи выступает за ФБС)
  const coreOf = st => (st.a < 1 ? [0, FND.beltCore] : st.b > LEN - 1 ? [LEN - FND.beltCore, LEN] : [st.a, st.b]);
  const beltOf = st => { const [c0, c1] = coreOf(st); return [c0 - FND.beltT, c1 + FND.beltT]; };
  // ячейки между лентами: песок, подбетонка, утеплитель — от грани пояса до грани пояса
  for (let i = 0; i < strips.length - 1; i++) {
    const A = strips[i], Bs = strips[i + 1];
    const a = beltOf(A)[1], b = beltOf(Bs)[0];
    if (b - a < 50) continue;
    g += RZ(A.b, Bs.a, z.inner, z.prepBot, 'sand') + SG([A.b, z.inner], [Bs.a, z.inner], 'geo');
    // песок над уступом ФБС у наружных лент
    if (a < A.b) g += RZ(a, A.b, z.fbsTop, z.prepBot, 'sand');
    if (b > Bs.a) g += RZ(Bs.a, b, z.fbsTop, z.prepBot, 'sand');
    // гидроизоляция пола: по подбетонке, у поясов — вверх по ЭППС опалубки и на 100 мм на верх пояса, под отсечную
    if (fd.o.base === 'prep') g += RZ(a, b, z.prepBot, z.xpsBot, 'cc prep') + SG([a, z.xpsBot], [b, z.xpsBot], 'wp') +
      SG([a, z.xpsBot], [a, z.beltTop], 'wp') + SG([a, z.beltTop], [a - FND.beltT - 100, z.beltTop], 'wp') + SG([b, z.xpsBot], [b, z.beltTop], 'wp') + SG([b, z.beltTop], [b + FND.beltT + 100, z.beltTop], 'wp');
    else g += SG([a, z.xpsBot], [b, z.xpsBot], 'film');
    g += RZ(a, b, z.xpsBot, z.xpsTop, 'eps');
  }
  for (const st of strips) {
    const bF = st.b - st.a, pad = fd.pad.b ? (fd.pad.b - bF) / 2 : 0;
    for (let r = 0; r < fd.sec.rows; r++) g += RZ(st.a, st.b, z.rowBot(r), z.rowTop(r), 'fbs');
    if (fd.pad.b) g += RZ(st.a - pad, st.b + pad, z.base, z.sole, 'cc');
    const [ba, bb] = beltOf(st);
    g += RZ(ba, ba + FND.beltT, z.beltBot, z.beltTop, 'eps') + RZ(ba + FND.beltT, bb - FND.beltT, z.beltBot, z.beltTop, 'cc rc') + RZ(bb - FND.beltT, bb, z.beltBot, z.beltTop, 'eps');
  }
  // стяжка и покрытие — от стены до стены, над поясами тоже
  const walls = model.walls.filter(w => (s.kind === 'x' ? w.dir === 'x' && s.at >= w.x0 && s.at <= w.x1 : w.dir === 'y' && s.at >= w.y0 && s.at <= w.y1))
    .map(w => ({ a: s.kind === 'x' ? w.y0 : w.x0, b: s.kind === 'x' ? w.y1 : w.x1, outer: w.outer, gkl: !!w.gkl, op: (w.openings || []).find(o => s.at >= o.a && s.at <= o.b) }))
    // перегородки ГКЛ стоят на готовой стяжке — пол под ними не прерывается
    .filter(w => !w.gkl && !(w.op && w.op.kind !== 'win' && !w.outer)).sort((p, q) => p.a - q.a);
  const finAt = u => {
    const r = model.rooms.find(q => (s.kind === 'x' ? inPoly(q.poly, s.at, u) : inPoly(q.poly, u, s.at)));
    return r ? FND.fin[r.floor] ?? 15 : 15;
  };
  for (let i = 0; i < walls.length - 1; i++) {
    const a = walls[i].b, b = walls[i + 1].a;
    if (b - a < 30) continue;
    const fin = finAt((a + b) / 2);
    // над поясами стяжка опускается до верха пояса
    g += RZ(a, b, z.xpsTop, -fin, 'scr');
    for (const st of strips) { const [ba, bb] = beltOf(st); const u0 = Math.max(a, ba), u1 = Math.min(b, bb); if (u1 > u0) g += RZ(u0, u1, z.beltTop, z.xpsTop, 'scr'); }
    g += RZ(a, b, -fin, 0, fin === 15 ? 'fin' : 'fin lam');
  }
  // снаружи: цоколь, отмостка — с двух концов разреза, если там наружная лента
  const outer = [];
  if (strips.length && strips[0].a < 1) outer.push(-1);
  if (strips.length && strips[strips.length - 1].b > LEN - 1) outer.push(1);
  for (const sg of outer) {
    const U = d => (sg < 0 ? -d : LEN + d), noBlind = (s.skip || []).includes(sg);                     // d — расстояние наружу от фасада
    const top = d => z.blindWall - (d - 60) * B.slope;
    const lay = (d0, d1, t0, t1, cls) => PZ([[U(d0), top(d0) - t0], [U(d1), top(d1) - t0], [U(d1), top(d1) - t1], [U(d0), top(d0) - t1]], cls);
    if (!noBlind) {
      g += lay(60, B.w, 0, B.conc, 'cc blind') + lay(60, B.w, B.conc, B.conc + B.xps, 'eps') + lay(0, B.w, B.conc + B.xps, B.conc + B.xps + B.sand, 'sand');
      g += SG([U(0), top(0) - B.conc - B.xps - B.sand], [U(B.w), top(B.w) - B.conc - B.xps - B.sand], 'geo');
    }
    // утеплитель цоколя — по ФБС до низа пояса, выше — стенка опалубки пояса; сетка и штукатурка — по обоим
    g += RZ(Math.min(U(0), U(FND.plinth.xps)), Math.max(U(0), U(FND.plinth.xps)), z.plinthBot, z.beltBot, 'eps');
    g += RZ(Math.min(U(FND.plinth.xps), U(FND.plinth.xps + 10)), Math.max(U(FND.plinth.xps), U(FND.plinth.xps + 10)), z.blindWall, z.beltTop, 'plast');
    // гидроизоляция по ФБС снаружи: пояс закрыт опалубкой ЭППС
    const wpBot = fd.drain ? z.sole : z.blindBot;
    g += SG([U(0), z.beltBot], [U(0), wpBot], 'wp');
  }
  return g;
}

// поле температур узла по 2D-расчёту: клетки 50 мм цветом — от холодного к тёплому, контуры материалов, подписи
function psiFieldSvg(Rp, tIn, tOut) {
  const W = Rp.x1 - Rp.x0, H = Rp.z1 - Rp.z0, sx = 440 / W, k = sx, Hs = H * k;
  const X = x => ((x - Rp.x0) * k).toFixed(1), Y = z => ((Rp.z1 - z) * k).toFixed(1);
  const stops = [[0, [44, 90, 160]], [0.35, [120, 170, 220]], [0.6, [232, 226, 170]], [0.8, [240, 170, 90]], [1, [205, 70, 50]]];
  const col = v => { let i = 0; while (i < stops.length - 2 && v > stops[i + 1][0]) i++; const [a, ca] = stops[i], [b, cb] = stops[i + 1], t = Math.max(0, Math.min(1, (v - a) / (b - a))); return `rgb(${ca.map((c, j) => Math.round(c + (cb[j] - c) * t)).join(',')})`; };
  let o = `<svg class="secfig" style="max-width:620px" viewBox="0 0 440 ${(Hs + 40).toFixed(0)}" role="img" aria-label="Поле температур в узле стены, пояса и пола по 2D-расчёту"><g shape-rendering="crispEdges">`;
  for (let r = 0; r < Rp.rows; r++) {
    let c = 0;
    while (c < Rp.cols) {
      const s = Rp.v.substr((r * Rp.cols + c) * 2, 2);
      let c2 = c + 1;
      while (c2 < Rp.cols && Rp.v.substr((r * Rp.cols + c2) * 2, 2) === s) c2++;
      if (s !== '--') o += `<rect x="${(c * Rp.step * k).toFixed(1)}" y="${(r * Rp.step * k).toFixed(1)}" width="${((c2 - c) * Rp.step * k + 0.3).toFixed(1)}" height="${(Rp.step * k + 0.3).toFixed(1)}" style="fill:${col(+s / 100)}"/>`;
      c = c2;
    }
  }
  o += '</g>';
  for (const [a, b, z0, z1] of Rp.rects) o += `<rect x="${X(a)}" y="${Y(z1)}" width="${((b - a) * k).toFixed(1)}" height="${((z1 - z0) * k).toFixed(1)}" style="fill:none;stroke:rgba(0,0,0,0.45);stroke-width:0.6"/>`;
  const tx = (x, z, t, a = 'middle') => `<text x="${X(x)}" y="${Y(z)}" text-anchor="${a}" font-size="10" font-weight="600" style="fill:#1b1b1b;paint-order:stroke;stroke:rgba(255,255,255,0.7);stroke-width:2.5">${t}</text>`;
  o += tx(-900, 700, 'снаружи') + tx(1300, 500, 'внутри') + tx(200, 600, 'стена') + tx(1300, -150, 'ЭППС пола') + tx(200, -600, 'ФБС') + tx(-900, -900, 'грунт');
  // шкала
  const y0 = Hs + 14, n = 20;
  for (let i = 0; i < n; i++) o += `<rect x="${(60 + i * 16).toFixed(1)}" y="${y0.toFixed(1)}" width="16.5" height="9" style="fill:${col(i / (n - 1))}"/>`;
  const lab = (x, t, a) => `<text x="${x}" y="${(y0 + 21).toFixed(1)}" text-anchor="${a}" font-size="9.5" style="fill:var(--muted)">${t}</text>`;
  o += lab(60, `${String(tOut).replace('-', '−')} °C`, 'start') + lab(380, `+${tIn} °C`, 'end') + lab(220, `${String((tOut + tIn) / 2).replace('-', '−')} °C`, 'middle');
  return o + '</svg>';
}
// ---------- лист «Фундамент и пол» поверх модели ----------
function initFoundDrawing() {
  const F = ruFmt;
  const esc = s => String(s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const EL = v => (Math.abs(v) < 0.5 ? '±0,000' : (v > 0 ? '+' : '−') + F(Math.abs(v) / 1000, 3));
  const VIEWS = [['plan', 'План фундамента'], ['lv', 'Уровни пола'], ['site', 'Отмостка и ливнёвка'], ['n1', 'Узел у наружной стены'], ['n2', 'Узел в проёме'], ['n3', 'Вход и крыльцо'],
    ['calc', 'Расчёт'], ['mat', 'Ведомость'], ['steps', 'Порядок работ']];
  const NOSVG = ['calc', 'mat', 'steps'];
  const ICON_BACK = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M15 5l-7 7 7 7"/></svg>';
  const NETC = { k: 'k', w: 'w', e: 'e', h: 'h' };
  let T = WALL_T, model = null, fd = null, mode = 'plan', view = [0, 0, 15000, 11000], standalone = false;
  let sec = { f: 100, g: 500, rows: 2 }, opt = Object.assign({}, FD_DEF);
  const api = { onWall: null, onClose: null, onSec: null, onOpt: null };
  const root = document.createElement('section');
  root.id = 'fdApp'; root.className = 'fp-app'; root.hidden = true; root.setAttribute('aria-label', 'Фундамент и пол');
  root.innerHTML = `
  <header class="fp-head">
    <button type="button" class="fp-back" id="fdBack">${ICON_BACK}<span>Модель дома</span></button>
    <div class="fp-title"><h1>Фундамент и пол</h1><p id="fdSubtitle"></p></div>
    <div class="fp-actions">
      <button type="button" class="chip" id="fdPrint">Печать</button>
    </div>
  </header>
  <nav class="fp-nav" aria-label="Лист чертежей">${VIEWS.map(([k, t]) => `<button type="button" class="chip" data-view="${k}" aria-pressed="${k === 'plan'}">${t}</button>`).join('')}</nav>
  <div class="fp-work">
    <main class="fp-main">
      <div class="fp-box" id="fdBox">
        <div class="fp-toolbar">
          <button type="button" class="chip tape" id="fdDrain" aria-pressed="false">Дренаж</button>
          <button type="button" class="chip tape" id="fdDims" aria-pressed="true">Размеры</button>
          <div class="fp-zoom"><button type="button" class="icon" id="fdMinus" aria-label="Отдалить">−</button><button type="button" class="chip" id="fdFit">Вписать</button><button type="button" class="icon" id="fdPlus" aria-label="Приблизить">+</button></div>
        </div>
        <div class="fp-stage" id="fdStage"><svg id="fdSvg" class="fp-svg fd-svg" xmlns="http://www.w3.org/2000/svg" role="img" aria-label="Чертёж фундамента"><style id="fdStyle"></style><defs id="fdDefs"></defs><g id="fdGeo"></g><g id="fdDyn"></g></svg></div>
        <div class="fp-legend" id="fdLegend"></div>
        <p class="fp-caption" id="fdCaption"></p>
      </div>
      <div class="fp-card fp-tables" id="fdTables"></div>
    </main>
    <aside class="fp-aside">
      <div class="fp-card" id="fdSummary"></div>
      <div class="fp-card fp-note"><p>Перед стройкой — шурф у угла до подошвы ФБС: грунт, подушка, вода. Отметки — нивелиром.</p></div>
    </aside>
  </div>
  <footer class="fp-footer" id="fdFooter"></footer>`;
  document.body.appendChild(root);
  const by = id => root.querySelector('#' + id);
  const svg = by('fdSvg'), styleEl = by('fdStyle'), defsEl = by('fdDefs'), baseG = by('fdGeo'), dynG = by('fdDyn');
  const PRINT = [1497, 869];
  let printing = false, saved = null;
  const stageSize = () => { if (printing) return PRINT; const r = svg.getBoundingClientRect(); return [r.width, r.height]; };
  const touch = matchMedia('(pointer: coarse)').matches;
  const dimsOn = () => by('fdDims').getAttribute('aria-pressed') === 'true';
  const compact = () => { const [w] = stageSize(); return w > 0 && w < 700; };
  const roomName = id => (model.rooms.find(r => r.id === id) || { name: id }).name;

  // ---- примитивы ----
  const P = p => p.map(v => Math.round(v * 10) / 10).join(' ');
  const R4 = (x0, y0, x1, y1, cls) => `<rect x="${Math.min(x0, x1)}" y="${Math.min(y0, y1)}" width="${Math.abs(x1 - x0)}" height="${Math.abs(y1 - y0)}" class="${cls}"/>`;
  const RZ = (u0, u1, z0, z1, cls) => R4(u0, -z1, u1, -z0, cls);
  const PG = (pts, cls) => `<polygon points="${pts.map(p => P(p)).join(' ')}" class="${cls}"/>`;
  const PZ = (pts, cls) => PG(pts.map(([u, z]) => [u, -z]), cls);
  const PL = (pts, cls) => `<polyline points="${pts.map(p => P(p)).join(' ')}" class="${cls}"/>`;
  const PLZ = (pts, cls) => PL(pts.map(([u, z]) => [u, -z]), cls);
  const SG = (a, b, cls = 'ln') => `<path d="M${P(a)} L${P(b)}" class="${cls}"/>`;
  const SGZ = (a, b, cls = 'ln') => SG([a[0], -a[1]], [b[0], -b[1]], cls);
  const txt = (x, y, s, cls = '', anchor = 'middle') => `<text x="${Math.round(x)}" y="${Math.round(y)}" text-anchor="${anchor}" dominant-baseline="middle" class="t ${cls}">${esc(s)}</text>`;
  const CIR = (x, y, r, cls) => `<circle cx="${Math.round(x)}" cy="${Math.round(y)}" r="${Math.round(r * 10) / 10}" class="${cls}"/>`;
  const arrow = (a, b, k, cls = 'arw') => {
    const dx = b[0] - a[0], dy = b[1] - a[1], L = Math.hypot(dx, dy) || 1, ux = dx / L, uy = dy / L, h = 7 * k;
    return SG(a, b, 'ln ' + cls) + `<path d="M${P([b[0] - ux * h - uy * h * 0.5, b[1] - uy * h + ux * h * 0.5])} L${P(b)} L${P([b[0] - ux * h + uy * h * 0.5, b[1] - uy * h - ux * h * 0.5])}" class="ln ${cls}"/>`;
  };
  // размерная линия: план — по экрану; разрез — так же, z уже перевёрнут
  function dimH(a, b, y, cap, k, cls = '') {
    const t = 4 * k, ln = 'ln dimln' + (cls ? ' ' + cls : '');
    return SG([a, y], [b, y], ln) + SG([a - t, y + t], [a + t, y - t], ln) + SG([b - t, y + t], [b + t, y - t], ln) +
      SG([a, y - 6 * k], [a, y + 3 * k], ln) + SG([b, y - 6 * k], [b, y + 3 * k], ln) + txt((a + b) / 2, y - 7 * k, cap, 'dim' + (cls ? ' ' + cls : ''));
  }
  function dimV(a, b, x, cap, k, side = -1, cls = '') {
    const t = 4 * k, ln = 'ln dimln' + (cls ? ' ' + cls : '');
    return SG([x, a], [x, b], ln) + SG([x - t, a + t], [x + t, a - t], ln) + SG([x - t, b + t], [x + t, b - t], ln) +
      SG([x - 6 * k, a], [x + 3 * k, a], ln) + SG([x - 6 * k, b], [x + 3 * k, b], ln) +
      `<text transform="translate(${Math.round(x + side * 7 * k)},${Math.round((a + b) / 2)}) rotate(-90)" text-anchor="middle" dominant-baseline="middle" class="t dim${cls ? ' ' + cls : ''}">${esc(cap)}</text>`;
  }
  // отметка: треугольник на линии, подпись над ней
  function elMark(u, zz, k, note = '', side = 1) {
    const tri = 5 * k, y = -zz, u2 = u + side * 16 * tri;
    return `<path d="M${P([u - tri, y - tri * 1.2])} L${P([u + tri, y - tri * 1.2])} L${P([u, y])} Z" class="elm"/>` + SG([u - side * 2 * tri, y], [u2, y], 'ln elm-l') +
      txt(u + side * 1.6 * tri, y - tri * 2.3, EL(zz) + (note ? ' ' + note : ''), 'el', side > 0 ? 'start' : 'end');
  }
  // набор отметок: [z, подпись, важность]; близкие к уже поставленным пропускаются, главные ставятся первыми
  function elMarks(list, u, k, side, cp) {
    const acc = [];
    for (const m of list.slice().sort((a, b) => (a[2] ?? 5) - (b[2] ?? 5))) if (!acc.some(q => Math.abs(q[0] - m[0]) < 12 * k)) acc.push(m);
    return acc.sort((a, b) => b[0] - a[0]).map(([zz, note]) => elMark(u, zz, k, cp ? '' : note, side)).join('');
  }
  // выноска со списком слоёв
  function callout(from, at, lines, k, anchor = 'start') {
    let d = SG(from, [at[0] + (anchor === 'start' ? -10 : 10) * k, at[1] + 4 * k], 'ln lead');
    lines.forEach((l, i) => { d += txt(at[0], at[1] + i * 13 * k + 10 * k, l, i === 0 ? 'pie b' : 'pie', anchor); });
    return d;
  }
  // подписи, которые не должны налезать друг на друга: упрощённо — по порядку
  function tagBox(x, y, s, k, cls = '') {
    const w = (s.length * 6.4 + 10) * k, h = 15 * k;
    return `<rect x="${Math.round(x - w / 2)}" y="${Math.round(y - h / 2)}" width="${Math.round(w)}" height="${Math.round(h)}" rx="${Math.round(3 * k)}" class="tag ${cls}"/>` + txt(x, y + 0.5 * k, s, 'tagt');
  }

  // ---- план фундамента ----
  function planSvg() {
    const W = model.W, H = model.H;
    let g = '';
    g += R4(0, 0, W, H, 'house');
    for (const q of fd.cells) g += R4(q.x0, q.y0, q.x1, q.y1, 'cell');
    for (const st of model.strips) g += R4(st.x0, st.y0, st.x1, st.y1, 'strip');
    // ядро пояса на наружных лентах — по наружной грани, 400 мм
    const bw = FND.beltCore;
    g += `<path d="M${bw} ${bw} H${W - bw} V${H - bw} H${bw} Z" class="ln beltl"/>`;
    for (const w of model.walls) if (w.outer || w.bearing) g += R4(w.x0, w.y0, w.x1, w.y1, 'wl ghost');
    // диагонали
    g += SG([0, 0], [W, H], 'ln diag') + SG([W, 0], [0, H], 'ln diag');
    // гильзы через ленты
    for (const s of model.utils.sleeves) {
      const [a, b] = s.seg;
      g += SG(a, b, `ln slv ${NETC[s.net] || ''}`);
    }
    return g;
  }
  function planDyn(k) {
    const W = model.W, H = model.H, cp = compact();
    let d = '';
    // метки гильз: у южной ленты — под домом, у поперечной — слева от неё, у продольной — над ней
    const cr = model.strips.find(q => q.id === 'cross'), lg = model.strips.find(q => q.id === 'long');
    const used = [];
    let tags = '';
    for (const s of model.utils.sleeves) {
      let tx = s.x, ty = s.y;
      if (s.strip === 'южная') ty = H + 22 * k;
      else if (s.strip === 'поперечная') tx = cr.x0 - 26 * k;
      else ty = lg.y0 - 16 * k;
      while (used.some(p => Math.abs(p[0] - tx) < 30 * k && Math.abs(p[1] - ty) < 15 * k)) { if (s.strip === 'поперечная') ty -= 17 * k; else tx += 32 * k; }
      used.push([tx, ty, s.id.length]);
      tags += tagBox(tx, ty, s.id, k, NETC[s.net] || '');
    }
    // подпись диагонали — вдоль неё, в первой ячейке
    const ang = Math.atan2(H, W), dgx = W * 0.2, dgy = H * 0.2 - 10 * k, dgT = `диагональ ${F(fd.diag)} ± 20`;
    // подписи ячеек — ближе к середине, но не на метках гильз и подписи диагонали
    const obS = [], obD = [];
    for (const [tx, ty, n] of used) { const w = (n * 6.4 + 16) * k / 2, h = 11 * k; obD.push([tx - w, tx + w, ty - h, ty + h]); }
    { const hl = dgT.length * 5.9 * k / 2, hh = 7 * k, hx = hl * Math.cos(ang) + hh * Math.sin(ang), hy = hl * Math.sin(ang) + hh * Math.cos(ang); obD.push([dgx - hx, dgx + hx, dgy - hy, dgy + hy]); }
    for (const q of fd.cells) {
      const t1 = cp ? `№${q.id} · ${F(q.area, 1)} м²` : `Ячейка ${q.id} · ${F(q.area, 1)} м²`;
      const t2 = cp ? `песок ${F(q.vol * FND.fillK, 1)} м³` : `песок ${F(fd.fillT)} мм — ${F(q.vol * FND.fillK, 1)} м³`;
      const t3 = cp ? '' : `низ ${EL(fd.z.inner)} → верх ${EL(fd.z.prepBot)}`;
      const bw = (Math.max(t1.length * 7.3, t2.length * 5.9, t3.length * 5.9) + 10) * k, bh = (t3 ? 50 : 34) * k, dy = (t3 ? 1 : -7) * k;
      const mx = (q.x0 + q.x1) / 2, my = (q.y0 + q.y1) / 2, cand = [];
      for (let i = 0; i <= 12; i++) for (let j = 0; j <= 12; j++) cand.push([q.x0 + bw / 2 + (q.x1 - q.x0 - bw) * i / 12, q.y0 + bh / 2 + (q.y1 - q.y0 - bh) * j / 12]);
      // место с наименьшим наложением на метки и подпись диагонали; при равных — ближе к середине
      const ov = (x, y, o) => Math.max(0, Math.min(x + bw / 2, o[1]) - Math.max(x - bw / 2, o[0])) * Math.max(0, Math.min(y + bh / 2, o[3]) - Math.max(y - bh / 2, o[2]));
      const score = ([x, y]) => obD.reduce((s, o) => s + 10 * ov(x, y, o), 0) + obS.reduce((s, o) => s + ov(x, y, o), 0) + 0.05 * bh * Math.hypot(x - mx, y - my);
      const [cx, by_] = cand.reduce((m, c) => (score(c) < score(m) ? c : m));
      const cy = by_ - dy;
      d += txt(cx, cy - 16 * k, t1, 'room');
      d += txt(cx, cy + 2 * k, t2, 'sub');
      if (t3) d += txt(cx, cy + 18 * k, t3, 'sub');
    }
    d += tags;
    d += `<text transform="translate(${Math.round(dgx)},${Math.round(dgy)}) rotate(${(ang * 180 / Math.PI).toFixed(1)})" text-anchor="middle" dominant-baseline="middle" class="t sub">${esc(dgT)}</text>`;
    if (dimsOn()) {
      const cr = model.strips.find(q => q.id === 'cross'), lg = model.strips.find(q => q.id === 'long');
      const y1 = -26 * k, y2 = -50 * k;
      d += dimH(0, cr.x0, y1, F(cr.x0), k) + dimH(cr.x0, cr.x1, y1, F(cr.x1 - cr.x0), k) + dimH(cr.x1, W, y1, F(W - cr.x1), k) + dimH(0, W, y2, F(W), k);
      const x1 = W + 26 * k, x2 = W + 50 * k;
      d += dimV(0, lg.y0, x1, F(lg.y0), k, 1) + dimV(lg.y0, lg.y1, x1, F(lg.y1 - lg.y0), k, 1) + dimV(lg.y1, H, x1, F(H - lg.y1), k, 1) + dimV(0, H, x2, F(H), k, 1);
      d += dimV(0, FBS.outer, -26 * k, F(FBS.outer), k);
    }
    return d;
  }

  // ---- уровни пола: покрытия, отметки стяжки, швы в проёмах, воронка у трапа ----
  const lvData = () => floorLevels(model, fd);
  function lvSvg() {
    const FL = lvData(), W = model.W, H = model.H;
    let g = R4(0, 0, W, H, 'house');
    for (const r of FL.rooms) g += PG(r.poly, `lvr ${r.lam ? 'lam' : 'til'}`);
    for (const w of model.walls) g += R4(w.x0, w.y0, w.x1, w.y1, w.outer || w.bearing ? 'wl lvw' : 'wl lvw part');
    // дверные проёмы и проходы — разрыв стены; поперёк — шов стяжки по демпферной ленте
    for (const j of FL.joints) {
      if (j.inner) { g += j.dir === 'x' ? SG([j.a, j.c], [j.b, j.c], 'ln lvj') : SG([j.c, j.a], [j.c, j.b], 'ln lvj'); continue; }
      const [x0, x1, y0, y1] = j.dir === 'x' ? [j.a, j.b, j.w0, j.w1] : [j.w0, j.w1, j.a, j.b];
      g += R4(x0, y0, x1, y1, j.outer ? 'lvop out' : 'lvop');
      if (!j.outer) g += j.dir === 'x' ? SG([j.a, j.c], [j.b, j.c], 'ln lvj') : SG([j.c, j.a], [j.c, j.b], 'ln lvj');
    }
    const f = FL.funnel;
    if (f) g += CIR(f.x, f.y, f.r, 'lvf') + CIR(f.x, f.y, f.keep, 'lvk') + R4(f.x - 75, f.y - 75, f.x + 75, f.y + 75, 'lvtrap');
    return g;
  }
  // на телефоне — коротко: имя и отметка стяжки, остальное — в таблице под чертежом
  const LV_SHORT = { kitchen: 'Кухня', hall: 'Холл', entry: 'Прихожая', bath1: 'Ванная', bath2: 'Душ', boiler: 'Котельная', room1: 'Комн. 1', room2: 'Комн. 2', room3: 'Комн. 3', wardrobe: 'Гард.' };
  function lvDyn(k) {
    const FL = lvData(), cp = compact(), f = FL.funnel;
    let d = '';
    for (const r of FL.rooms) {
      let [cx, cy] = r.c;
      // в котельной подпись — левее воронки, чтобы не лечь на трап и стену
      if (r.id === 'boiler' && f) { const x0 = Math.min(...r.poly.map(p => p[0])); cx = (x0 + f.x - f.r) / 2; cy = f.y; }
      if (cp) { d += txt(cx, cy - 7 * k, LV_SHORT[r.id] || r.name, 'sub') + txt(cx, cy + 7 * k, EL(r.top), 'sub b'); continue; }
      d += txt(cx, cy - 15 * k, r.name, 'room') + txt(cx, cy + 1 * k, `стяжка ${EL(r.top)}`, 'sub b') + txt(cx, cy + 15 * k, `${r.short} ${F(r.fin)} мм`, 'sub');
    }
    if (f) d += txt(f.x, f.y + f.r + 14 * k, cp ? `трап ${EL(f.top)}` : `трап: стяжка ${EL(f.top)}`, 'sub w');
    for (const j of FL.joints.filter(q => q.inner)) {
      // на телефоне подпись шва — у его начала: посередине она ложится на отметку комнаты
      const tm = cp ? 0.2 : 0.5, x = j.dir === 'x' ? j.a + (j.b - j.a) * tm : j.c, y = j.dir === 'x' ? j.c : j.a + (j.b - j.a) * tm;
      d += txt(x, cp ? y - 6 * k : y + 14 * k, cp ? 'шов' : `шов стяжки: ${F(j.parts[0] / 1000, 2)} + ${F(j.parts[1] / 1000, 2)} м`, 'sub w');
    }
    return d;
  }
  function lvHtml() {
    const FL = lvData(), f = FL.funnel, z = fd.z;
    const order = ['kitchen', 'hall', 'entry', 'bath1', 'bath2', 'boiler', 'room1', 'room2', 'room3', 'wardrobe'];
    const rs = FL.rooms.slice().sort((a, b) => order.indexOf(a.id) - order.indexOf(b.id));
    let h = '<h2>Отметки пола по помещениям</h2>' + table(['Помещение', 'Покрытие', { t: 'Покрытие, мм', n: 1 }, { t: 'Верх стяжки', n: 1 }, { t: 'Стяжка, мм', n: 1 }, { t: 'Над трубой', n: 1 }],
      rs.map(r => [esc(r.name), esc(r.cover) + (r.id === 'boiler' && f ? `<span class="sub">воронка к трапу: у трапа ${EL(f.top)}, уклон ${F(f.slope * 100, 1)} %</span>` : ''),
        N(r.fin), { v: EL(r.top) }, N(r.scr), { v: r.id === 'boiler' ? 'труб нет' : `${F(r.over)} мм` }]));
    h += `<p>Чистый пол везде на одной отметке ±0,000, порогов нет. Под плитку и керамогранит стяжка ниже — ${EL(-FND.fin.stone)}, под ламинат — ${EL(-FND.fin.wood)}: плитка с клеем толще ламината с подложкой на ${F(FND.fin.stone - FND.fin.wood)} мм. Разница уходит в шов стяжки в дверном проёме, где одно покрытие встречает другое, — там и стыковочный профиль.</p>`;
    h += `<p class="fp-muted">Толщины покрытий — для керамогранита 9–10 мм на клею 5 мм и ламината 8 мм на подложке 2 мм. Если ламинат будет 10 или 12 мм — стяжку под ним опустить на столько же, на 2 или 4 мм. Отметки маяков сверьте с покрытием, которое реально купите.</p>`;
    h += '<h2>Как выставить маяки</h2><ol class="fd-steps">' + [
      ['Репер', 'Отметка ±0,000 — чистый пол — одна на весь дом, у входной двери: от неё же считались проёмы и кладка.'],
      ['Линия +1,000', 'Лазерным нивелиром — по всем стенам на метр выше чистого пола. От неё меряют вниз: верх маяков под плитку — ' + fmtN(1000 + FND.fin.stone) + ' мм, под ламинат — ' + fmtN(1000 + FND.fin.wood) + ' мм: в трёх комнатах маяки на ' + (FND.fin.stone - FND.fin.wood) + ' мм выше, ламинат тоньше плитки с клеем — и чистый пол везде на одной отметке.'],
      ['Маяки', 'Через 1,2–1,5 м, первый — в 200–300 мм от стены; по ним правило. Полусухую стяжку уплотняют и затирают машиной, мокрую — тянут правилом.'],
      ['Швы', 'В каждом дверном проёме — демпферная лента поперёк, под полотном двери: стяжки комнат не связаны, трещины не идут по дому. Трубы тёплого пола проходят шов в гофре.' + FL.joints.filter(q => q.inner).map(j => ` ${j.id.charAt(0).toUpperCase() + j.id.slice(1)}: помещение ${F(j.len / 1000, 2)} м — длиннее 6 м между швами (СП 29.13330.2011, п. 8.14), поэтому поперёк — ещё один шов на всю толщину стяжки, в ${F(j.parts[0] / 1000, 2)} м от ${j.dir === 'x' ? 'северной' : 'западной'} стены, в промежутке между петлями${j.free ? ' — его пересекают только подводки, в гофре' : ` (его пересекают ${j.crossed.join(', ')} — перенести петли)`}. Над ним в плитке — деформационный шов: эластичная затирка или профиль.`).join('')],
      ...(f ? [['Котельная', `Вокруг трапа — воронка радиусом ${F(f.r / 1000, 1)} м с уклоном ${F(f.slope * 100, 1)} %: у стен ${EL(-FND.fin.tech)}, у трапа ${EL(f.top)}. Трубы отопления — не ближе ${F(f.keep / 1000, 1)} м к трапу, там стяжка тоньше.`]] : []),
      ['Проверка', 'Двухметровым правилом: под ламинат — не больше 2 мм просвета, под плитку — 3 мм; по нивелиру — ±3 мм от отметки.']
    ].map(([a, b]) => `<li><b>${esc(a)}</b><span>${esc(b)}</span></li>`).join('') + '</ol>';
    h += `<h2>Высота комнат</h2><p>От чистого пола до потолка — ${F(FL.ceil / 1000, 2)} м во всех комнатах, холле, прихожей, санузлах и котельной. В кухне-гостиной — свод по стропилам, под коньком ${F(FL.vault / 1000, 2)} м. Стены — ${(rw => { const lr = rw[rw.length - 1]; return lr.cut ? `${rw.length - 1} целых рядов блока и доборный ${F(lr.h)} мм` : `${rw.length} целых рядов блока`; })(msRows(fd.z.beltTop, model.sys.roof.z.masonry))}, верхний пояс 250 мм, сверху Мауэрлат и балки; потолок натяжной — на ${F(ROOF.ceil)} мм ниже балок: обрешётка 25 мм, профиль и зазор.</p>`;
    return h;
  }
  // ---- отмостка, ливнёвка, дренаж, заземление, крыльцо ----
  function siteSvg() {
    const W = model.W, H = model.H, B = FND.blind, st = fd.storm, pr = fd.porch;
    let g = '';
    // отмостка кольцом, крыльцо поверх
    g += `<path d="M${-B.w} ${-B.w} H${W + B.w} V${H + B.w} H${-B.w} Z M0 0 V${H} H${W} V0 Z" class="blindp" fill-rule="evenodd"/>`;
    // деформационные швы через 2 м по оси отмостки
    const seg = (x0, y0, x1, y1) => SG([x0, y0], [x1, y1], 'ln bjoint');
    for (let x = B.joint; x < W; x += B.joint) { g += seg(x, -B.w, x, 0); if (x < pr.x0 - 50 || x > pr.x1 + 50) g += seg(x, H, x, H + B.w); }
    for (let y = B.joint; y < H; y += B.joint) g += seg(-B.w, y, 0, y) + seg(W, y, W + B.w, y);
    g += seg(-B.w, -B.w, 0, 0) + seg(W + B.w, -B.w, W, 0) + seg(-B.w, H + B.w, 0, H) + seg(W + B.w, H + B.w, W, H);
    g += R4(0, 0, W, H, 'house');
    for (const w of model.walls) if (w.outer) g += R4(w.x0, w.y0, w.x1, w.y1, 'wl ghost');
    // крыльцо: площадка и ступени
    g += R4(pr.x0, pr.y0, pr.x1, pr.y1, 'porchp');
    for (const s of pr.steps) g += R4(pr.x0, s.y0, pr.x1, s.y1, 'porchp step');
    // инженерные сети на юг — чтобы видеть пересечения с ливнёвкой
    for (const s of model.utils.sleeves.filter(q => q.exit)) g += SG([s.x, H], [s.x, H + 3600], `ln util ${NETC[s.net] || ''}`);
    // дренаж
    if (fd.drain) {
      const dr = fd.drain;
      g += PL(dr.ring, 'drl') + PL(dr.link, 'drl');
      for (const [x, y] of dr.wells) g += CIR(x, y, 160, 'well dr');
      g += CIR(dr.coll.x, dr.coll.y, 400, 'well dr');
    }
    // ливнёвка
    for (const l of st.lines) g += PL(l.pts, 'stl');
    for (const b of st.branches) g += PL(b, 'stl');
    g += PL(st.outlet, 'stl');
    for (const q of st.inlets) g += R4(q.x - 150, q.y - 150, q.x + 150, q.y + 150, 'inlet');
    for (const q of st.downs) g += CIR(q.x, q.side === 'N' ? -80 : H + 80, 50, 'dpp');
    g += CIR(st.well.x, st.well.y, 200, 'well');
    // заземление
    const e = fd.earth;
    g += PL([...e.rods.slice().reverse(), e.entry], 'earthl');
    for (const [x, y] of e.rods) g += CIR(x, y, 90, 'rod');
    return g;
  }
  function siteDyn(k) {
    const W = model.W, H = model.H, B = FND.blind, st = fd.storm, pr = fd.porch, cp = compact(), z = fd.z;
    let d = '';
    // поток в трубах
    const flow = (a, b) => { const m = [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2], L = Math.hypot(b[0] - a[0], b[1] - a[1]); if (L < 1500) return ''; const ux = (b[0] - a[0]) / L, uy = (b[1] - a[1]) / L; return arrow([m[0] - ux * 180, m[1] - uy * 180], [m[0] + ux * 180, m[1] + uy * 180], k, 'stla'); };
    for (const l of st.lines) for (let i = 0; i < l.pts.length - 1; i++) d += flow(l.pts[i], l.pts[i + 1]);
    d += arrow([st.outlet[1][0] - 900, st.outlet[1][1]], st.outlet[1], k, 'stla');
    d += txt(st.outlet[1][0], st.outlet[1][1] - 12 * k, cp ? 'выпуск' : 'выпуск в кювет или колодец', 'sub st', 'end');
    d += txt(st.outlet[1][0], st.outlet[1][1] + 12 * k, `низ ${EL(st.outInv)}`, 'sub', 'end');
    d += txt(st.well.x + 260, st.well.y + 30 * k, cp ? 'колодец' : `колодец, низ ${EL(st.well.inv)}`, 'sub st', 'start');
    // дождеприёмники: подпись у северо-западного — над отмосткой
    if (cp) d += txt(W + B.w, -B.w - 14 * k, 'дождеприёмники', 'sub st', 'end') + txt(-B.w, -B.w - 14 * k, `отмостка ${F(B.w)}`, 'sub', 'start');
    else {
      const q = st.inlets.find(i => i.id === 'NW');
      d += txt(q.x - 150, -B.w - 14 * k, `дождеприёмники, выход ${EL(st.inv0)}`, 'sub st', 'start');
      d += txt(W * 0.72, -B.w - 14 * k, `отмостка ${F(B.w)}: у стены ${EL(z.blindWall)}, у края ${EL(z.blindEdge)}`, 'sub');
    }
    if (!cp) d += txt((pr.x1 + W) / 2 + 500, H + B.w * 0.8, 'швы через 2 м', 'sub');
    // крыльцо
    d += txt((pr.x0 + pr.x1) / 2, (pr.y0 + pr.y1) / 2 + 300, cp ? 'крыльцо' : `крыльцо ${EL(pr.top)}`, 'sub');
    if (!cp) d += txt((pr.x0 + pr.x1) / 2, pr.yEnd + 12 * k, `${pr.nSteps} ступени по ${F(pr.rise)} мм`, 'sub');
    // сети
    for (const s of model.utils.sleeves.filter(q => q.exit)) d += txt(s.x, H + 3600 + 12 * k, s.id, `sub net ${NETC[s.net] || ''}`, 'middle');
    // дренаж
    if (fd.drain) {
      const dr = fd.drain;
      d += txt(-FND.drain.off - 10 * k, H / 2 - 14 * k, cp ? 'дренаж' : `дренаж, низ ${EL(dr.inv0)} → ${EL(dr.invC)}`, 'sub dr', 'end');
      d += txt(dr.coll.x + 420, dr.coll.y + 4 * k, cp ? 'насос' : 'колодец с насосом', 'sub dr', 'start');
    }
    // заземление
    const e = fd.earth;
    d += txt(e.rods[0][0] - 140, (e.rods[0][1] + e.rods[e.rods.length - 1][1]) / 2, cp ? 'заземление' : `заземление: ${e.n} электрода по 3 м`, 'sub earth', 'end');
    if (dimsOn()) {
      d += dimV(-B.w, 0, W + B.w + 26 * k, F(B.w), k, 1);
      d += dimH(e.rods[0][0], 0, H - 600 + 22 * k, F(FND.earth.off), k);
      if (!cp) d += dimV(e.rods[1][1], e.rods[0][1], e.rods[0][0] - 26 * k, F(FND.earth.step), k);
      d += dimH(pr.x0, pr.x1, pr.yEnd + (cp ? 20 : 40) * k, F(pr.x1 - pr.x0), k);
      if (!cp) d += dimV(H, pr.y1, pr.x1 + 26 * k, F(pr.y1 - pr.y0), k, 1);
      d += dimV(-FND.storm.off, 0, -B.w - 26 * k, F(FND.storm.off), k);
    }
    return d;
  }

  // ---- узлы: общий фон — грунт, ленты, пол ----
  // u — от наружной грани стены внутрь (снаружи — минус)
  const n1Rng = () => [-(FND.blind.w + 1300), 1900];
  function n1Svg() {
    const z = fd.z, B = FND.blind, Tw = model.T;
    const [lo, hi] = n1Rng();
    // берём северную стену в кухне: x посередине кухни, разрез вдоль y
    const kx = (model.walls.find(w => w.id === 'W').x1 + model.walls.find(w => w.id === 'XW').x0) / 2;
    const s = { kind: 'x', at: kx, lo: lo - 1500, hi: hi + 2000 };
    let g = fndCutSvg(fd, model, s);
    // стена: пеноблок от пояса, штукатурка снаружи
    g += RZ(0, Tw, z.beltTop, 1200, 'wl') + RZ(-20, 0, z.beltTop, 1200, 'plast');
    for (let zz = z.beltTop + 25; zz < 1200; zz += 300) g += SGZ([0, zz], [Tw, zz], 'ln joint');
    g += PLZ([[-60, 1180], [Tw / 2, 1260], [Tw + 60, 1190]], 'brk');
    g += SGZ([0, z.beltTop], [Tw, z.beltTop], 'wp');
    // отлив цоколя
    g += PLZ([[0, z.beltTop + 30], [-FND.plinth.xps - 30, z.beltTop - 10], [-FND.plinth.xps - 30, z.beltTop - 40]], 'flash');
    // демпферная лента и трубы тёплого пола
    g += RZ(Tw, Tw + 10, z.xpsTop, -FND.fin.stone, 'damp');
    for (let u = Tw + 100; u < hi - 80; u += UFHC.step) g += CIR(u, -(z.xpsTop + 8), 8, 'ufh');
    // ливнёвка под отмосткой
    const st = fd.storm, dSt = FND.storm.off;
    g += CIR(-dSt, -(st.inv0 + FND.storm.d / 2), FND.storm.d / 2, 'pipe st');
    if (fd.drain) {
      const dd = FND.drain.off, zc = fd.drain.inv0 + FND.drain.d / 2;
      g += RZ(-dd - 200, -dd + 200, fd.drain.inv0 - 100, fd.drain.inv0 + 300, 'grv') + PZ([[-dd - 200, fd.drain.inv0 - 100], [-dd + 200, fd.drain.inv0 - 100], [-dd + 200, fd.drain.inv0 + 300], [-dd - 200, fd.drain.inv0 + 300]], 'geo');
      g += CIR(-dd, -zc, FND.drain.d / 2, 'pipe dr');
      g += SGZ([-6, z.beltBot], [-6, z.sole], 'memb');
    }
    // обрыв справа и снизу: дальше — фон
    g += R4(hi, -6000, hi + 6000, 6000, 'bg') + R4(lo - 3000, -(z.base - 480), hi + 6000, -(z.base - 6000), 'bg');
    g += PLZ([[hi - 40, 1000], [hi + 40, 600], [hi - 40, 0], [hi + 40, z.inner - 300]], 'brk');
    g += PLZ([[lo - 1500, z.base - 440], [lo * 0.6, z.base - 500], [hi * 0.3, z.base - 450], [hi, z.base - 500]], 'brk');
    return g;
  }
  function n1Dyn(k) {
    const z = fd.z, B = FND.blind, Tw = model.T, cp = compact(), [lo, hi] = n1Rng();
    let d = '';
    // отметки внутри — справа, снаружи — слева
    d += elMarks([[0, 'чистый пол', 0], [-FND.fin.stone, 'стяжка', 4], [z.xpsTop, 'ЭППС', 3], [z.xpsBot, fd.o.base === 'prep' ? 'подбетонка' : 'песок', 1],
      ...(fd.o.base === 'prep' ? [[z.prepBot, 'песок', 2]] : []), [z.inner, 'грунт внутри', 1]], hi - 30 * k, k, -1, cp);
    d += elMarks([[z.beltTop, 'верх пояса', 0], [z.blindWall, 'отмостка', 1], [z.ground, 'земля', 2], [z.fbsTop, 'верх ФБС', 3], [z.sole, fd.pad.b ? 'низ ФБС' : 'подошва', 1],
      ...(fd.pad.b ? [[z.base, 'подошва', 0]] : [])], lo + 30 * k, k, 1, cp);
    if (!cp) {
      const fl = fd.pies.stone.filter(q => q.t > 0 || ['wp', 'film', 'film2', 'geo'].includes(q.id));
      d += callout([hi - 500, -(z.xpsTop + 40)], [Tw + 200, -1260], ['Пол (сверху вниз):', ...fl.map(q => q.short)], k);
      d += callout([-700, -(z.blindWall - 60)], [lo + 200, -1260], ['Отмостка (сверху вниз):', `бетон В20 — ${B.conc}, сетка, уклон ${F(B.slope * 100)} %`, 'плёнка', `ЭППС — ${B.xps}`, `песок — ${B.sand}`, 'геотекстиль'], k);
      d += txt(-260, -(z.beltTop - 70), 'цоколь: ЭППС 50, сетка, штукатурка', 'sub', 'end');
      d += txt(-FND.storm.off, -(fd.storm.inv0 - 90) + 8 * k, 'ливнёвка Ø110', 'sub st');
      d += txt(FND.beltCore / 2, -(z.beltTop - 150), `ядро ${F(FND.beltCore)} × ${F(FND.belt)}`, 'sub');
      d += txt(225, -(z.rowTop(1) - 290), 'ФБС', 'sub');
      if (fd.drain) d += txt(-FND.drain.off, -(fd.drain.inv0 - 260), 'дренаж Ø110 в щебне', 'sub dr');
      d += txt(Tw + 30, -(z.xpsTop + 30), 'демпфер', 'sub', 'start');
      if (fd.o.base === 'prep') d += txt(FND.beltCore + FND.beltT + 40, -(z.xpsBot + 30) + 10 * k, 'гидроизоляция самоклеящаяся — по ЭППС на пояс, без горелки', 'sub', 'start');
    }
    if (dimsOn()) {
      d += dimH(-B.w, 0, -(z.blindWall) - 30 * k - 160, F(B.w), k);
      d += dimV(-(z.beltTop), -(z.blindWall), -FND.plinth.xps - 120, F(z.beltTop - z.blindWall), k);
      d += dimV(-(z.ground), -(z.base), lo + 380, F(z.ground - z.base), k);
      d += dimH(0, Tw, -900 - 14 * k, F(Tw), k);
    }
    return d;
  }

  // узел в дверном проёме котельной: поперёк поперечной ленты, трубы отопления по поясу в стяжке
  function n2Geo() {
    const cr = model.strips.find(q => q.id === 'cross'), xc = (cr.x0 + cr.x1) / 2;
    const d2 = model.walls.find(w => w.id === 'XW').openings.find(o => o.id === 'Д-2');
    return { cr, xc, y: (d2.a + d2.b) / 2, d2, half: 1500 };
  }
  function n2Svg() {
    const z = fd.z, G = n2Geo(), xw = model.walls.find(w => w.id === 'XW');
    const s = { kind: 'y', at: G.y, lo: G.xc - G.half - 2000, hi: G.xc + G.half + 2000 };
    let g = fndCutSvg(fd, model, s);
    // дверная коробка до обрыва и порог
    g += RZ(xw.x0 + 60, xw.x0 + 130, 0, 520, 'door') + RZ(xw.x0 + 40, xw.x1 - 40, 0, 6, 'flash');
    // трубы в гофре по поясу и демпферный шов в проёме
    g += RZ(G.cr.x0 - 700, G.cr.x1 + 700, z.beltTop + 1, z.beltTop + 26, 'gofr') + RZ(G.cr.x0 - 700, G.cr.x1 + 700, z.beltTop + 5, z.beltTop + 21, 'hpipe');
    g += RZ(xw.x0 - 5, xw.x0 + 5, z.beltTop, -FND.fin.stone, 'damp');
    // демпфер у грани утеплителя
    g += PLZ([[xw.x0 + 20, 560], [xw.x0 + 95, 500], [xw.x0 + 170, 540]], 'brk');
    g += R4(G.xc - G.half - 3000, -(z.fbsTop - 650), G.xc + G.half + 3000, 6000, 'bg');
    g += PLZ([[G.xc - G.half, z.fbsTop - 620], [G.xc, z.fbsTop - 680], [G.xc + G.half, z.fbsTop - 630]], 'brk');
    return g;
  }
  function n2Dyn(k) {
    const z = fd.z, G = n2Geo(), cp = compact(), xw = model.walls.find(w => w.id === 'XW');
    const h = model.utils.sleeves.find(q => q.id === 'О1');
    let d = '';
    const lo = cp ? G.xc - 1100 : G.xc - G.half, hi = cp ? G.xc + 1100 : G.xc + G.half;
    d += elMarks([[0, 'чистый пол', 0], [z.xpsTop, 'ЭППС', 3], [z.beltTop, 'верх пояса', 1], [z.xpsBot, fd.o.base === 'prep' ? 'подбетонка' : 'песок', 2], [z.fbsTop, 'верх ФБС', 2]], hi - 30 * k, k, -1, cp);
    d += txt(lo + (cp ? 450 : 600), -260, roomName('boiler'), 'room') + txt(hi - (cp ? 650 : 900), -260, roomName('entry'), 'room');
    if (!cp) {
      d += callout([G.cr.x1 + 400, -(z.beltTop + 14)], [G.cr.x1 + 250, -(z.beltTop) + 420], [`Отопление: ${h ? h.pipe : 'трубы PE-Xa 16'}`, 'каждая в гофре 25, по верху пояса', `над поясом ${F(fd.sec.f - FND.fin.stone)} мм стяжки`], k);
      d += callout([xw.x0, -(z.xpsTop - 40)], [lo + 120, -(z.xpsTop) + 560], ['Шов в проёме:', 'демпферная лента на всю стяжку,', 'трубы — в гофре сквозь шов'], k);
      d += txt(G.xc, -(z.beltTop - 150), `пояс ${F(FND.beltCore)} × ${F(FND.belt)} в ЭППС`, 'sub');
      d += txt(G.xc, -(z.fbsTop - 290), 'ФБС', 'sub');
      d += txt(xw.x1 + 60, -380, 'Д-2', 'sub', 'start');
    }
    if (dimsOn()) {
      d += dimH(G.cr.x0, G.cr.x1, -(z.fbsTop - 560) + 20 * k, F(G.cr.x1 - G.cr.x0), k);
      d += dimV(0, -(z.beltTop), G.cr.x0 - 180, F(fd.sec.f), k);
    }
    return d;
  }

  // вход: разрез поперёк южной стены по двери Д-1; снаружи — слева
  function n3Geo() {
    const pr = fd.porch, x = (pr.x0 + pr.x1) / 2, H = model.H;
    return { x, H, U: y => H - y };          // u = расстояние внутрь от фасада: y = H − u
  }
  function n3Svg() {
    const z = fd.z, G = n3Geo(), pr = fd.porch, PP = FND.porch, Tw = model.T, H = model.H;
    // общий разрез строим по y и зеркалим: снаружи (юг) — слева
    const s = { kind: 'x', at: G.x, lo: H - 4000, hi: H + 5000, skip: [1] };
    let g = `<g transform="translate(${H} 0) scale(-1 1)">` + fndCutSvg(fd, model, s) + '</g>';
    // внутри мы ничего не меняем; дальше рисуем в координатах u (внутрь от фасада)
    // стена с дверью: проём, коробка, порог, перемычка
    g += RZ(0, Tw, z.beltTop, -FND.fin.stone, 'scr') + RZ(0, Tw, -FND.fin.stone, 0, 'fin');
    g += RZ(Tw / 2 - 35, Tw / 2 + 35, 0, 620, 'door') + RZ(Tw / 2 - 60, Tw / 2 + 80, 0, 20, 'flash');
    g += PLZ([[Tw / 2 - 80, 660], [Tw / 2, 600], [Tw / 2 + 80, 640]], 'brk');
    // крыльцо: ЭППС под всем, ПГС, борта, песок, плита и ступени
    const u0 = -(FND.plinth.xps + FND.plinth.finish + PP.gap), uL = -(pr.y1 - H), uE = -(pr.yEnd - H);
    const xpsT = z.ground - 50, xpsB = xpsT - PP.xps, pgsB = xpsB - 250;
    g += RZ(uE - 150, u0, pgsB, xpsB, 'grv') + RZ(uE - 150, u0, xpsB, xpsT, 'eps');
    g += RZ(uL + 150, u0 - 150, xpsT, pr.top - PP.slab, 'sand');
    g += PZ([[u0, pr.top], [uL, pr.top], [uL, xpsT], [uL + 150, xpsT], [uL + 150, pr.top - PP.slab], [u0 - 150, pr.top - PP.slab], [u0 - 150, xpsT], [u0, xpsT]], 'cc porchc');
    pr.steps.forEach((s2, i) => { const a = -(s2.y1 - H), b = -(s2.y0 - H); g += RZ(a, b, xpsT, s2.top, 'cc porchc'); });
    g += RZ(u0, u0 + PP.gap, xpsB, pr.top, 'gapf');
    // обрыв снизу
    g += R4(-8000, -(z.ground - 1050), 8000, 8000, 'bg') + PLZ([[-(pr.yEnd - H) - 700, z.ground - 1020], [0, z.ground - 1080], [2000, z.ground - 1030]], 'brk');
    return g;
  }
  function n3Dyn(k) {
    const z = fd.z, pr = fd.porch, PP = FND.porch, Tw = model.T, H = model.H, cp = compact();
    let d = '';
    const uL = -(pr.y1 - H), uE = -(pr.yEnd - H);
    d += elMarks([[0, 'пол', 1], [pr.top, 'крыльцо', 0], ...pr.steps.map(s2 => [s2.top, '', 2]), [z.ground, 'земля', 1]], uE - 560, k, 1, cp);
    d += txt(cp ? 650 : 1000, -300, roomName('entry'), 'room');
    if (!cp) {
      d += callout([uL / 2, -(pr.top - 70)], [uL + 100, -(pr.top) - 1250], ['Крыльцо (сверху вниз):', 'керамогранит с насечкой', `плита В20 ${PP.slab} с бортами, сетка Ø8`, 'песок послойно', `ЭППС ${PP.xps} под всем крыльцом`, 'ПГС 250 по геотекстилю'], k);
      d += txt(-(FND.plinth.xps + FND.plinth.finish + PP.gap / 2), -(pr.top + 140), `зазор ${PP.gap}`, 'sub', 'middle');
      d += txt(Tw / 2 + 120, -420, 'Д-1', 'sub', 'start');
      d += txt(uL / 2, -(pr.top) - 70, `площадка на ${F(-pr.top)} мм ниже порога`, 'sub');
    }
    if (dimsOn()) {
      const y = -(z.ground) + 40 * k;
      d += dimH(uL, 0, y, F(pr.y1 - pr.y0), k);
      pr.steps.forEach(s2 => { d += dimH(-(s2.y1 - H), -(s2.y0 - H), y, F(s2.y1 - s2.y0), k); });
      d += dimV(-(pr.steps[0] ? pr.steps[0].top : z.ground), -pr.top, uL - 120, F(pr.rise), k);
    }
    return d;
  }

  // ---- вид по умолчанию ----
  function bounds() {
    const W = model.W, H = model.H, z = fd.z, B = FND.blind;
    const cp = compact();
    if (mode === 'plan') return [-1500, -1300, W + 1300, H + 1300];
    if (mode === 'lv') return [-500, -500, W + 500, H + 500];
    if (mode === 'site') return [-FND.earth.off - (cp ? 3600 : 2600), -B.w - 1200, W + FND.storm.off + FND.storm.out + 600, H + 4000];
    if (mode === 'n1') { const [lo, hi] = n1Rng(); return [lo - 200, cp ? -800 : -1300, hi + 150, -(z.base - 650)]; }
    if (mode === 'n2') { const G = n2Geo(); return cp ? [G.xc - 1100, -600, G.xc + 1100, -(z.fbsTop - 700)] : [G.xc - G.half - 150, -700, G.xc + G.half + 150, -(z.fbsTop - 700)]; }
    if (mode === 'n3') return [-(fd.porch.yEnd - H) - (cp ? 650 : 900), cp ? -900 : -1500, cp ? 1100 : 1900, -(z.ground - 1100)];
    return [0, 0, W, H];
  }
  function defaultView() {
    const [sw, sh] = stageSize(), wpx = Math.max(200, sw), hpx = Math.max(200, sh);
    const [x0, y0, x1, y1] = bounds(), k = Math.max((x1 - x0) / (wpx - 20), (y1 - y0) / (hpx - 20));
    const cx = (x0 + x1) / 2, cy = (y0 + y1) / 2;
    return [cx - wpx * k / 2, cy - hpx * k / 2, wpx * k, hpx * k];
  }
  function patterns(k) {
    const s = v => Math.max(v, 7 * k);
    const gr = s(140), wl = s(110), sd = s(60), gv = s(90), ins = s(60);
    return `<pattern id="fdGr" width="${gr}" height="${gr}" patternUnits="userSpaceOnUse" patternTransform="rotate(45)"><rect width="${gr}" height="${gr}" class="pt-gr"/><path d="M0 0 V${gr}" class="pt-grl"/></pattern>` +
      `<pattern id="fdWl" width="${wl}" height="${wl}" patternUnits="userSpaceOnUse" patternTransform="rotate(45)"><rect width="${wl}" height="${wl}" class="pt-wl"/><path d="M0 0 V${wl}" class="pt-wll"/></pattern>` +
      `<pattern id="fdEps" width="${s(50)}" height="${s(50)}" patternUnits="userSpaceOnUse"><rect width="${s(50)}" height="${s(50)}" class="pt-eps"/><circle cx="${s(25)}" cy="${s(25)}" r="${s(50) / 6}" class="pt-epsd"/></pattern>` +
      `<pattern id="fdSand" width="${sd}" height="${sd}" patternUnits="userSpaceOnUse"><rect width="${sd}" height="${sd}" class="pt-sand"/><circle cx="${sd * 0.25}" cy="${sd * 0.3}" r="${sd / 14}" class="pt-sandd"/><circle cx="${sd * 0.72}" cy="${sd * 0.75}" r="${sd / 14}" class="pt-sandd"/></pattern>` +
      `<pattern id="fdGrv" width="${gv}" height="${gv}" patternUnits="userSpaceOnUse"><rect width="${gv}" height="${gv}" class="pt-sand"/><circle cx="${gv * 0.3}" cy="${gv * 0.3}" r="${gv / 5}" class="pt-grv"/><circle cx="${gv * 0.78}" cy="${gv * 0.74}" r="${gv / 6}" class="pt-grv"/></pattern>` +
      `<pattern id="fdIns" width="${ins}" height="${ins}" patternUnits="userSpaceOnUse" patternTransform="rotate(45)"><rect width="${ins}" height="${ins}" class="pt-ins"/><path d="M0 0 V${ins}" class="pt-insl"/></pattern>` +
      `<pattern id="fdBl" width="${s(200)}" height="${s(200)}" patternUnits="userSpaceOnUse" patternTransform="rotate(45)"><rect width="${s(200)}" height="${s(200)}" class="pt-bl"/><path d="M0 0 V${s(200)}" class="pt-bll"/></pattern>`;
  }
  const CAP = {
    plan: `Ленты ФБС, по ним армопояс: ядро ${F(FND.beltCore)} × ${F(FND.belt)} в несъёмной опалубке ЭППС. Перегородки — ГКЛ на стяжке. Цветные метки — гильзы.`,
    site: 'Отмостка 1 м утеплённая; ливнёвка — отдельно от дренажа и сброса станции.',
    n1: 'Утеплитель цоколя и отмостки — углом: грунт у ленты не промерзает.',
    n2: 'Трубы отопления — только в дверных проёмах, по верху пояса, в гофре.',
    n3: 'Крыльцо — отдельный монолит, зазор 20 мм; площадка на 50 мм ниже порога.',
    lv: 'Чистый пол везде ±0,000, без порогов; швы стяжки — в дверных проёмах.'
  };
  function renderPlan(reset = true) {
    root.dataset.drawing = mode;
    root.classList.toggle('rp-nosvg', NOSVG.includes(mode));
    let s = '<rect x="-40000" y="-40000" width="100000" height="100000" class="bg"/>';
    if (mode === 'plan') s += planSvg();
    else if (mode === 'lv') s += lvSvg();
    else if (mode === 'site') s += siteSvg();
    else if (mode === 'n1') s += n1Svg();
    else if (mode === 'n2') s += n2Svg();
    else if (mode === 'n3') s += n3Svg();
    baseG.innerHTML = s;
    if (reset) view = defaultView();
    applyView();
    by('fdCaption').textContent = CAP[mode] || '';
    const sec_ = '<span><i class="lg sw fbs"></i>ФБС</span><span><i class="lg sw cc"></i>бетон</span><span><i class="lg sw eps"></i>ЭППС</span><span><i class="lg sw sand"></i>песок</span><span><i class="lg sw gr"></i>грунт</span><span><i class="lg wp"></i>гидроизоляция</span>';
    const LG = {
      plan: '<span><i class="lg sw strip"></i>ленты ФБС</span><span><i class="lg sw cell"></i>ячейки под песок</span><span><i class="lg beltl"></i>грань пояса</span><span><i class="lg slv k"></i>канализация</span><span><i class="lg slv w"></i>вода</span><span><i class="lg slv e"></i>кабель</span><span><i class="lg slv h"></i>отопление</span>',
      site: `<span><i class="lg sw blindp"></i>отмостка</span><span><i class="lg stl"></i>ливнёвка</span>${fd.drain ? '<span><i class="lg drl"></i>дренаж</span>' : ''}<span><i class="lg earthl"></i>заземление</span><span><i class="lg sw porchp"></i>крыльцо</span>`,
      n1: sec_, n2: sec_, n3: sec_,
      lv: '<span><i class="lg sw lvt"></i>плитка, керамогранит</span><span><i class="lg sw lvl"></i>ламинат</span><span><i class="lg lvjl"></i>шов стяжки</span><span><i class="lg lvfl"></i>воронка к трапу</span>'
    };
    by('fdLegend').innerHTML = LG[mode] || '';
    renderSide();
    renderTables();
  }
  function applyView() {
    svg.setAttribute('viewBox', view.join(' '));
    const [rw, rh] = stageSize();
    const k = rw > 0 && rh > 0 ? Math.max(view[2] / rw, view[3] / rh) : view[2] / 1000;
    const q = v => (v * k).toFixed(2);
    const S = '.fd-svg ';
    styleEl.textContent =
      `${S}.wl,${S}.cc,${S}.fbs,${S}.eps,${S}.scr,${S}.fin,${S}.sand,${S}.grv,${S}.strip,${S}.cell,${S}.house,${S}.porchp,${S}.inlet,${S}.well,${S}.dpp,${S}.rod,${S}.door,${S}.plast,${S}.damp,${S}.gofr,${S}.hpipe,${S}.pipe,${S}.ufh,${S}.flash,${S}.gapf{stroke-width:${q(0.9)}px}` +
      `${S}.ln{stroke-width:${q(1)}px}${S}.wp{stroke-width:${q(2.6)}px}${S}.film{stroke-width:${q(1.4)}px;stroke-dasharray:${q(5)} ${q(3)}}${S}.geo{stroke-width:${q(1.6)}px;stroke-dasharray:${q(8)} ${q(3)}}${S}.memb{stroke-width:${q(2)}px;stroke-dasharray:${q(3)} ${q(2)}}` +
      `${S}.beltl{stroke-width:${q(1)}px;stroke-dasharray:${q(6)} ${q(4)}}${S}.diag{stroke-width:${q(0.8)}px;stroke-dasharray:${q(10)} ${q(5)}}${S}.slv{stroke-width:${q(4)}px}${S}.util{stroke-width:${q(1.4)}px;stroke-dasharray:${q(7)} ${q(4)}}` +
      `${S}.lvj{stroke-width:${q(3)}px;stroke-dasharray:${q(5)} ${q(3)}}${S}.lvf{stroke-width:${q(1.4)}px;stroke-dasharray:${q(6)} ${q(3)}}${S}.lvk{stroke-width:${q(0.9)}px;stroke-dasharray:${q(2)} ${q(3)}}${S}.lvw,${S}.lvr,${S}.lvop{stroke-width:${q(0.8)}px}` +
      `${S}.stl{stroke-width:${q(2.4)}px}${S}.drl{stroke-width:${q(2)}px;stroke-dasharray:${q(9)} ${q(4)}}${S}.earthl{stroke-width:${q(1.8)}px;stroke-dasharray:${q(2)} ${q(3)}}${S}.bjoint{stroke-width:${q(0.8)}px}` +
      `${S}.pt-grl,${S}.pt-wll,${S}.pt-insl{stroke-width:${q(0.8)}px}${S}.pt-bll{stroke-width:${q(0.9)}px}${S}.brk{stroke-width:${q(1.2)}px}${S}.elm-l{stroke-width:${q(0.8)}px}${S}.joint{stroke-width:${q(0.6)}px}${S}.lead{stroke-width:${q(0.8)}px}${S}.arw,${S}.stla{stroke-width:${q(1.4)}px}` +
      `${S}.t{font-size:${q(11)}px;stroke-width:${q(3.6)}px}${S}.t.room{font-size:${q(12.5)}px}${S}.t.sub,${S}.t.dim,${S}.t.el{font-size:${q(10)}px}${S}.t.big{font-size:${q(12.5)}px}${S}.t.pie{font-size:${q(9.5)}px}${S}.t.tagt{font-size:${q(9.5)}px;stroke-width:0}${S}.tag{stroke-width:${q(1)}px}`;
    defsEl.innerHTML = patterns(k);
    let d = '';
    if (mode === 'plan') d = planDyn(k);
    else if (mode === 'lv') d = lvDyn(k);
    else if (mode === 'site') d = siteDyn(k);
    else if (mode === 'n1') d = n1Dyn(k);
    else if (mode === 'n2') d = n2Dyn(k);
    else if (mode === 'n3') d = n3Dyn(k);
    dynG.innerHTML = d;
  }

  // ---- таблицы ----
  const table = (heads, rows, cls = '') => '<div class="fp-tw"><table class="fp-t ' + cls + '"><thead><tr>' + heads.map(h => `<th${h.n ? ' class="n"' : ''}>${h.t ?? h}</th>`).join('') + '</tr></thead><tbody>' +
    rows.map(r => '<tr>' + r.map(c => (c && typeof c === 'object' ? `<td class="n">${c.v}</td>` : `<td>${c}</td>`)).join('') + '</tr>').join('') + '</tbody></table></div>';
  const N = (v, d = 0) => ({ v: F(v, d) });
  const okMark = ok => (ok ? '<b class="ok">✓</b>' : '<b class="bad">✗</b>');
  const step = (id, k, label, sub, v, min, max, st) => `<div class="inp"><label for="${id}">${label}<span>${sub}</span></label><div class="step"><button type="button" data-fk="${k}" data-d="${-st}" aria-label="Меньше">−</button><input id="${id}" data-fk="${k}" type="number" inputmode="numeric" min="${min}" max="${max}" step="${st}" value="${v}"><button type="button" data-fk="${k}" data-d="${st}" aria-label="Больше">+</button></div></div>`;
  function inputsHtml() {
    const z = fd.z;
    let h = '<h2>Что есть на месте</h2><p class="fp-muted">Меряют рулеткой и нивелиром; шурф покажет грунт и подушку.</p>';
    h += '<div class="fd-form">';
    h += `<label class="fp-sel wide"><span>Грунт под подошвой</span><select id="fdSoil">${SOILS.map(q => `<option value="${q.id}"${q.id === opt.soil ? ' selected' : ''}>${esc(q.name)}</option>`).join('')}</select></label>`;
    h += `<label class="fp-sel wide"><span>Под блоками ФБС</span><select id="fdPad">${PADS.map(q => `<option value="${q.id}"${q.id === opt.pad ? ' selected' : ''}>${esc(q.name)}</option>`).join('')}</select></label>`;
    h += step('fdG', 'g', 'Чистый пол выше земли', `земля ${EL(z.ground)}`, sec.g, 100, 1500, 50);
    h += step('fdF', 'f', 'Чистый пол выше верха пояса', `верх пояса ${EL(z.beltTop)}`, sec.f, 0, 400, 10);
    h += step('fdIn', 'inner', 'Грунт внутри ниже верха ФБС', `после снятия растительного слоя, ${EL(z.inner)}`, opt.inner, 0, 1500, 50);
    h += '</div>';
    if (sec.f !== ROOF.floor) h += `<p class="warn">Высота стен и кровля посчитаны при ${ROOF.floor} мм от пояса до чистого пола. При ${sec.f} мм потолки станут ${sec.f > ROOF.floor ? 'ниже' : 'выше'} на ${Math.abs(sec.f - ROOF.floor)} мм — или добавьте/уберите это на первом ряду кладки.</p>`;
    return h;
  }
  function calcHtml() {
    const z = fd.z, so = fd.soil;
    let h = inputsHtml();
    h += '<h2>Отметки</h2>' + table(['Отметка', 'Что'], [
      [EL(0), 'чистый пол'], [EL(-FND.fin.wood), 'верх стяжки под ламинат'], [EL(-FND.fin.stone), 'верх стяжки под плитку'], [EL(z.xpsTop), 'верх ЭППС'],
      [EL(z.beltTop), 'верх пояса, отсечная гидроизоляция, первый ряд кладки'], [EL(z.xpsBot), fd.o.base === 'prep' ? 'верх подбетонки' : 'верх песка'],
      ...(fd.o.base === 'prep' ? [[EL(z.prepBot), 'верх песка']] : []), [EL(z.fbsTop), 'верх ФБС, низ пояса'], [EL(z.blindWall), 'отмостка у стены'],
      [EL(z.ground), 'земля'], [EL(z.inner), 'грунт внутри после снятия растительного слоя'], [EL(z.sole), 'низ ФБС'], ...(fd.pad.b ? [[EL(z.base), 'низ подушки']] : [])]);
    // основание
    h += '<h2>Основание: давление под подошвой</h2>';
    h += `<p>Нагрузки — от стен, фронтонов, кровли с полным снегом и перекрытия, нормативные. R — расчётное сопротивление грунта «${esc(so.short)}» по СП 22.13330 (прил. Б: R0 = ${F(so.R0)} кПа с поправкой на ширину ${fd.pad.b ? 'подушки' : 'блока'} и глубину ${F(fd.d, 2)} м).</p>`;
    h += table(['Лента', { t: 'От дома, кН/м', n: 1 }, { t: 'Фундамент, кН/м', n: 1 }, { t: 'Подошва, мм', n: 1 }, { t: 'p / R, кПа', n: 1 }, { t: 'Загрузка', n: 1 }, ''],
      fd.strips.map(s => [`${esc(s.name)}<span class="sub">${s.parts.map(p => `${esc(p.name)} ${F(p.v, 1)}`).join(' · ')}</span>`, N(s.N, 1), N(s.G, 1), N(s.b * 1000), { v: `${F(s.p)} / ${F(s.R)}` }, { v: `${F(s.use * 100)} %` }, okMark(s.ok)]));
    h += `<p>${fd.worst.ok ? `Основание держит с запасом: самая нагруженная — ${esc(fd.worst.name.toLowerCase())} лента, ${F(fd.worst.use * 100)} % от R.` : `<b class="bad">Давление больше R</b> под ${esc(fd.worst.name.toLowerCase())} лентой. Нужен геолог или уширение подошвы.`} Больше половины давления — вес самих блоков, дом из пеноблока даёт около ${F(fd.worst.N / (fd.worst.N + fd.worst.G) * 100)} %. Осадку без геологии не посчитать: нужны слои грунта, их сжимаемость и уровень воды (СП 22.13330). Сколько добавит дом и одинаково ли под всеми лентами — покажет только расчёт по данным участка.</p>`;
    // пучение
    h += '<h2>Морозное пучение</h2>';
    h += `<p>Нормативная глубина промерзания — ${F(fd.dfn, 2)} м (СП 22.13330: ${F(so.d0, 2)} × √${F(FND.Mt, 1)} для грунта «${esc(so.short)}»; ${F(FND.Mt, 1)} — сумма отрицательных среднемесячных температур Калининграда по СП 131.13330.2025, табл. 7.1: ${CLIMATE.month.map((t, i) => [t, i]).filter(([t]) => t < 0).map(([t, i]) => `${['январь', 'февраль', 'март', 'апрель', 'май', 'июнь', 'июль', 'август', 'сентябрь', 'октябрь', 'ноябрь', 'декабрь'][i]} ${F(t, 1).replace('-', '−')}`).join(', ')}; для Балтийска — см. примечание о климате в «Отоплении»). У отапливаемого дома с полом по грунту — ${F(fd.df, 2)} м. Подошва на ${F(fd.d, 2)} м — ниже ${fd.d > fd.dfn ? 'не только расчётной, но и нормативной глубины, то есть и зимой до отопления' : 'расчётной глубины'}: снизу на подошву пучение не действует.</p>`;
    if (fd.hv.tau) {
      h += table(['Наружная лента', { t: 'Сила пучения, кН/м', n: 1 }, { t: 'Держит, кН/м', n: 1 }, ''],
        fd.strips.filter(s => s.outer).map(s => [esc(s.name), N(s.heaveF, 1), N(s.heaveHold, 1), okMark(s.heaveOk)]));
      h += `<p>Такой грунт ${esc(fd.hv.name)}: по боковой грани в мёрзлом слое действует касательная сила до ${F(fd.hv.tau)} кПа (Пособие к СНиП 2.02.01-83, п. 3.323). Её держат вес дома с лентой и трение ниже мёрзлого слоя. ${(hs => { const bad = hs.filter(s => !s.heaveOk), k = Math.min(...hs.map(s => s.heaveHold / s.heaveF)); return bad.length ? `<b class="bad">Не держат: ${esc(bad.map(s => s.name.toLowerCase()).join(', '))}.</b> Нужны меры — песок в пазухах до низа промерзания, утеплённая отмостка, — решение за конструктором.` : `Держат все наружные ленты, наименьший запас ×${F(Math.floor(k * 10) / 10, 1)}.`; })(fd.strips.filter(s => s.outer))} Утеплённая отмостка и песок в пазухах уменьшают эту силу — в расчёте это не учтено, в запас.</p>`;
      if (fd.winter) {
        const w = fd.winter, kk = v => `×${F(Math.floor(v * 100) / 100, 2)}`, cl = v => (v >= 1 ? 'ok' : 'warn');
        h += `<h3>Зимовка недостроя</h3><p>Запас выше — у готового дома: ленты держит вес стен и кровли. Пока стен нет, держат только блоки и трение ниже мёрзлого слоя: <b class="${cl(w.kF)}">только ФБС — ${kk(w.kF)}</b>, <b class="${cl(w.kB)}">ФБС с поясом — ${kk(w.kB)}</b>. ` +
          (w.ok ? 'Держат и без дома.' : 'Меньше единицы — ленту может приподнять, сильнее там, где грунт мокрый; грунт и цифры приняты без изысканий, но на запас готового дома здесь рассчитывать нельзя.') +
          ' Если стройка зимует без стен, основание защищают от промерзания (СП 22.13330, п. 5.5.8): снаружи у лент — ЭППС 50–100 по грунту полосой ~1 м (тот, что потом пойдёт в отмостку), пазухи засыпаны песком, вода от лент отведена, снег к ним не сгребают. ФБС уже стоят: если зимовали без нагрузки — до пояса пройдите нивелиром по верху блоков, разница высот покажет, двигались ли они.</p>';
      }
    } else h += '<p>Песок средней крупности не пучинистый: касательных сил пучения нет.</p>';
    // теплопотери пола
    const rs = fd.rooms, sq = sum(rs.map(r => r.q)), fn = fd.flNorm;
    h += '<h2>Пол по грунту: теплозащита и потери</h2>';
    h += `<p>По СП 50.13330.2024, п. Г.7: пол делится на зоны по 2 м от наружных стен, у стен теряется больше. Базовые сопротивления зон — ${ZONES_R.map(v => F(v, 1)).join(' / ')} м²·°C/Вт (табл. Г.3, грунт λ ${F(FLOOR_PSI.lamG, 1)}), к ним добавляется ЭППС ${FND.xps} мм — ${F(fn.rIns, 2)}; стяжку и покрытие не считаем, в запас. Отдельно — потери в стыке пола со стеной: ψ ≈ ${F(fn.psi, 3)} Вт/(м·°C) на периметр ${F(fn.P)} м. Для этого узла — стена на поясе в опалубке ЭППС, ФБС с ЭППС ${FND.plinth.xps} до отмостки, утеплённая отмостка, пол с ЭППС между лентами — ψ в таблицах нет, он посчитан по 2D-модели температурного поля узла при верхе пояса на ${F(fd.sec.f)} мм ниже чистого пола: чем ближе пояс к стяжке, тем больше мостик (при 0 мм — ~${F(floorPsi(0), 2)}).</p>`;
    h += table(['Помещение', { t: 'м²', n: 1 }, { t: 'Зоны I / II / III', n: 1 }, { t: 'Стык, м', n: 1 }, { t: 'U, Вт/м²·°C', n: 1 }, { t: 'Потери, Вт', n: 1 }],
      [...rs.map(r => [esc(r.name), N(r.area, 1), { v: r.A.slice(0, 3).map(a => F(a, 1)).join(' / ') }, r.edge ? N(r.edge, 1) : '—', N(r.u, 3), N(r.q)]),
        ['<b>Весь пол</b>', N(sum(rs.map(r => r.area)), 1), { v: fn.Az.slice(0, 3).map(a => F(a, 1)).join(' / ') }, { v: '' }, N(sum(rs.map(r => r.u * r.area)) / sum(rs.map(r => r.area)), 3), { v: `<b>${F(sq)}</b>` }]]);
    h += `<p>Приведённое сопротивление всего пола — A / (Σ Aᵢ/Rᵢ + ψ·P) = ${F(fn.A, 1)} / (${F(fn.Kz, 1)} + ${F(fn.psi * fn.P, 1)}) = <b>${F(fn.R, 2)}</b> м²·°C/Вт; без стыка было бы ${F(fn.R0, 2)}. Требуется по табл. 3 (графа «полов по грунту»): ${F(fn.Rtr, 2)} при ГСОП отопительного периода ${F(fn.gsop)}, а если ГСОП брать за весь год — потери через грунт идут круглый год, — ${F(fn.RtrY, 2)} при ${F(fn.gsopY)}. ${fn.ok ? `<b class="ok">Проходит по обоим</b>; пол прошёл бы и при ψ до ~${F(fn.psiMax, 2)}.` : fn.okH ? `<b class="warn">Проходит только по отопительному периоду</b> — с годовым ГСОП нужен ψ не больше ${F(fn.psiMax, 2)}: опустить верх пояса или утеплить стык.` : '<b class="bad">Не проходит</b> — нужно больше ЭППС под стяжкой или утеплить стык.'} ψ узла подтверждает конструктор расчётом температурного поля (СП 230.1325800).</p>`;
    h += `<p>Потери пола по помещениям — в расчёте отопления при ${String(CLIMATE.tOut).replace('-', '−')} °C${fd.sec.f !== ROOF.floor ? `; там ψ — для верха пояса на ${F(ROOF.floor)} мм ниже пола, как в проекте` : ''}.</p>`;
    // отчёт по 2D-расчёту ψ: геометрия, граничные условия, сетка, потоки, поле температур и самая холодная точка
    if (typeof FLOOR_PSI_REP !== 'undefined') {
      const Rp = FLOOR_PSI_REP, tIn = 20, tOut = CLIMATE.tOut, dT = tIn - tOut, rh = 55;
      const gm = Math.log(rh / 100) + 17.62 * tIn / (243.12 + tIn), dew = 243.12 * gm / (17.62 - gm);
      const tw = tOut + Rp.tw[1] * dT, tf = tOut + Rp.tf[1] * dT, mn = v => String(v).replace('-', '−');
      h += '<h3>Расчёт ψ узла: как получено</h3>';
      h += `<p>Разрез у наружной стены: стена ${F(model.T)} мм на поясе в опалубке ЭППС, ФБС с ЭППС ${F(FND.plinth.xps)} по цоколю, утеплённая отмостка ${F(FND.blind.w)} мм, пол — ЭППС ${F(FND.xps)} по подбетонке, стяжка; верх пояса — на ${F(Rp.f)} мм ниже чистого пола, земля — на 500. Стационарная двумерная теплопроводность, метод конечных объёмов: ${F(Rp.N)} клеток, 10 мм у узла, к краям — до 400 мм. Область — 20 м наружу и вниз, внутрь — до середины дома, 4,5 м; на её краях и на срезе стены в 1 м над полом потока нет. Rsi пола — ${F(Rp.rs[0], 2)}, стены — ${F(Rp.rs[1], 2)}, Rse — ${F(Rp.rs[2], 3)} м²·°C/Вт; λ: пеноблок ${F(ENV.lambda, 3)}, ЭППС ${F(FND.lamXps, 3)}, бетон 2,04, грунт ${F(FLOOR_PSI.lamG, 1)} Вт/(м·°C) — как в п. Г.7 СП 50.13330.2024.</p>`;
      h += table(['Поток на 1 м узла при разнице 1 °C', { t: 'Вт/(м·°C)', n: 1 }], [
        ['Весь узел — 2D-расчёт, L2D', N(Rp.L2D, 3)],
        [`Стена на 1 м высоты по 1D, U = ${F(Rp.Uw, 3)}`, N(Rp.Uwh, 3)],
        ['Пол на полосе 4,5 м — по зонам табл. Г.3 с ЭППС', N(Rp.fz, 3)],
        ['<b>ψ = L2D − стена − пол</b>', { v: `<b>${F(Rp.psi, 3)}</b>` }]]);
      h += psiFieldSvg(Rp, tIn, tOut);
      h += `<p>Проверка модели: в верху стены поток ${F(Rp.qTop, 3)} против ${F(Rp.Uw, 3)} по 1D — срез на 1 м достаточно далеко от узла; сколько тепла ушло наружу, столько пришло изнутри. Самое холодное место внутри — угол у пола: на стене ${F(tw, 1)} °C, на полу у стены ${F(tf, 1)} °C при ${tIn} / ${mn(tOut)} °C. Точка росы при ${tIn} °C и влажности ${rh} % — ${F(dew, 1)} °C: конденсата в углу нет.</p>`;
      h += table(['Верх пояса ниже пола, мм', { t: 'L2D', n: 1 }, { t: 'ψ', n: 1 }, { t: 'Угол у пола, °C', n: 1 }],
        Rp.byF.map(([f, l, p, t1]) => [f === Rp.f ? `<b>${F(f)}</b> — как в проекте` : F(f), N(l, 3), N(p, 3), N(tOut + t1 * dT, 1)]));
      h += '<p class="fp-muted">Расчёт наш, по исходным модели; для проекта ψ подтверждает конструктор своим расчётом температурного поля (СП 50.13330.2024, прил. Г; СП 230.1325800). До этого проверка пола остаётся «при допущениях».</p>';
    }
    h += `<p>Тёплый пол дополнительно отдаёт вниз около 5 % своего тепла: над трубой сопротивление ~0,15, под ней — больше 3 м²·°C/Вт. По EN 1264-4 под полом по грунту нужен утеплитель с R не меньше 1,25 — у ЭППС ${FND.xps} мм ${F(FND.xps / 1000 / FND.lamXps, 2)}.</p>`;
    // подсыпка
    h += '<h2>Песок под пол</h2>' + table(['Ячейка', { t: 'м²', n: 1 }, { t: 'Слой, мм', n: 1 }, { t: 'Песок, м³', n: 1 }],
      [...fd.cells.map(q => [`${q.id} — ${esc(q.name)}`, N(q.area, 1), N(fd.fillT), N(q.vol * FND.fillK, 1)]), ['<b>Всего</b>', N(fd.cellA, 1), { v: '' }, { v: `<b>${F(fd.fillV * FND.fillK, 1)}</b>` }]]);
    h += `<p>С запасом ${F((FND.fillK - 1) * 100)} % на уплотнение. Каждые 100 мм, на которые грунт внутри окажется выше, — минус ${F(fd.cellA * 0.1 * FND.fillK, 1)} м³ песка.</p>`;
    {
      const Fl = fd.gkl.floor, Gp = fd.gkl.plan;
      h += '<h2>Перегородки ГКЛ на стяжке</h2>';
      h += `<p>${Gp.parts.length} перегородок ГКЛ (${F(Gp.T.area, 1)} м²) стоят на готовой стяжке ${F(Fl.h)} мм по ЭППС ${FND.xps}. Самая тяжёлая — ${Fl.worst.mark}, ${esc(Fl.worst.name)}: ${F(Fl.qk, 2)} кН/м, расчётная ${F(Fl.qd, 2)}. Стяжку считали балкой на упругом основании, и в худшем случае — когда нарезной шов рядом треснул насквозь и плита несёт груз краем: изгиб ${F(Fl.sig, 2)} МПа при допустимых ${F(Fl.R, 2)} (${F(Fl.use * 100)} %), давление на ЭППС ${F(Fl.p, 1)} кПа при длительно допустимых ~${Fl.pR} (${F(Fl.pUse * 100)} %). ${okMark(Fl.ok)}</p>`;
      h += `<p class="fp-muted">Принято: стяжка М200 как В15 (Rbt ${String(GKL.scr.Rbt).replace('.', ',')} МПа, γ ${String(GKL.scr.gam).replace('.', ',')}), E ${F(GKL.scr.E)} МПа; постель ${F(Fl.k)} МН/м³ — ЭППС (${GKL.scr.kXps} МН/м³) последовательно с ${fd.o.base === 'prep' ? 'подбетонкой на песке' : 'песком'} (${Fl.kB} МН/м³). Шов — на треть толщины, в ${GKL.cut} мм от оси перегородки: дюбели ПН идут по оси и в него не попадают. Каркас, узлы и раскладка листов — в «Кладка → Перегородки ГКЛ».</p>`;
    }
    h += '<h2>Проверки</h2><ul class="fd-checks">' + fd.checks.map(c => `<li>${okMark(c.ok)} ${esc(c.text)}</li>`).join('') + '</ul>';
    h += '<p class="fp-muted">Расчёт оценочный, по табличным характеристикам грунта. Для окончательного решения по основанию нужна инженерная геология участка — или хотя бы шурф с описанием грунта.</p>';
    return h;
  }
  function piesHtml() {
    const B = FND.blind, PP = FND.porch;
    const list = (t, ls) => `<div><b>${t}</b><ol>${ls.map(l => `<li>${esc(l)}</li>`).join('')}</ol></div>`;
    const floor = t => fd.pies[t].map(q => q.name + (q.t && !/\d мм/.test(q.name) && q.id !== 'fin' ? ` — ${F(q.t)} мм` : q.id === 'fin' ? ` — ${F(q.t)} мм` : ''));
    return '<div class="fp-pies">' + list('Пол: плитка и керамогранит', floor('stone')) + list('Пол: ламинат', floor('wood')) +
      list('Отмостка', [`Бетон В20 F150 W6 — ${B.conc} мм, сетка 100×100×4, уклон ${F(B.slope * 100)} %`, 'Плёнка ПЭ 200 мкм', `ЭППС — ${B.xps} мм, вплотную к цоколю`, `Песок — ${B.sand} мм, виброплита`, 'Геотекстиль 200 г/м²', 'Уплотнённый грунт']) +
      list('Цоколь', [`ЭППС ${FND.plinth.xps} мм на клей без растворителей`, 'Мастика битумно-полимерная в 2 слоя под ним', 'Сетка 160 г/м² на базовом клее', 'Цокольная штукатурка или клинкерная плитка', 'Отлив по верху, под первый ряд кладки']) +
      list('Крыльцо', ['Керамогранит с насечкой', `Плита В20 F200 W6 — ${PP.slab} мм с бортами, сетка Ø8`, 'Песок послойно', `ЭППС — ${PP.xps} мм под всем крыльцом`, 'ПГС — 250 мм', 'Геотекстиль']) + '</div>';
  }
  function matHtml() {
    const mt = foundMaterials(fd, model);
    let h = '<h2>Пироги</h2>' + piesHtml();
    for (const gname of [...new Set(mt.rows.map(r => r.grp))]) {
      h += `<h2>${esc(gname)}</h2>`;
      h += table(['Материал', { t: 'Кол-во', n: 1 }, 'Ед.', 'Примечание'], mt.rows.filter(r => r.grp === gname).map(r => [esc(r.name), { v: F(r.qty, r.qty % 1 ? 1 : 0) }, r.unit, esc(r.note)]));
    }
    h += '<p class="fp-muted">Количества — по модели, с запасом на подрезку 5–10 %. Армопояс по ФБС (бетон, арматура, опалубка) — в смете стен. Трубы тёплого пола — в листе «Тёплый пол».</p>';
    return h;
  }
  function stepsHtml() {
    const st = foundSteps(fd);
    let h = '';
    let n = 0;
    for (const s of st) {
      h += `<h2>${esc(s.stage)}</h2><ol class="fd-steps" start="${n + 1}">` + s.items.map(([a, b]) => `<li><b>${esc(a)}</b><span>${esc(b)}</span></li>`).join('') + '</ol>';
      n += s.items.length;
    }
    h += '<p class="fp-muted">Это порядок нулевого цикла и пола. Общий план стройки по этапам — следующим шагом.</p>';
    return h;
  }
  function renderTables() {
    let h = '';
    const z = fd.z;
    if (mode === 'calc') h = calcHtml();
    else if (mode === 'mat') h = matHtml();
    else if (mode === 'steps') h = stepsHtml();
    else if (mode === 'lv') h = lvHtml();
    else if (mode === 'plan') {
      h = '<h2>Ленты</h2>' + table(['Что', { t: 'Значение', n: 1 }], [
        ['Наружные ленты', { v: `${F(FBS.outer)} мм` }], ['Внутренние ленты', { v: `${F(FBS.cross.x1 - FBS.cross.x0)} мм` }], ['ФБС', { v: `${fd.sec.rows} ряда, низ ${EL(z.sole)}` }],
        ['Армопояс', { v: `ядро ${F(FND.beltCore)} × ${F(FND.belt)}, верх ${EL(z.beltTop)}` }], ['Диагонали', { v: `${F(fd.diag)} мм` }], ['Внутри лент', { v: `${F(fd.cellA, 1)} м²` }]]);
      h += '<h2>Гильзы через ленты</h2>' + table(['Метка', 'Что', 'Где'], model.utils.sleeves.map(s => [`<b>${esc(s.id)}</b>`, esc(s.name), esc(s.where)]));
      h += '<p class="fp-muted">Отметки гильз — в разделе «Проходы через ленты».</p>';
    } else if (mode === 'site') {
      const st = fd.storm;
      h = '<h2>Ливнёвка</h2>' + table(['Что', { t: 'Значение', n: 1 }], [
        ['Труба', { v: `ПВХ ${FND.storm.d}, ${F(st.len / 1000, 1)} м` }], ['Уклон', { v: `${F(FND.storm.slope * 100)} %` }],
        ['Низ трубы у дождеприёмника', { v: EL(st.inv0) }], ['Низ в колодце', { v: EL(st.well.inv) }], ['Выпуск', { v: EL(st.outInv) }]]);
      h += '<p>Ливнёвку ведут под отмосткой — сверху её укрывает ЭППС. Трубы с уклоном пустеют после дождя, промерзание им не страшно. Пересекает воду, кабель и выпуск канализации выше них — укладывать после них.</p>';
      h += '<h2>Заземление</h2>' + table(['Что', { t: 'Значение', n: 1 }], [['Электроды', { v: `${fd.earth.n} × 3 м, через 3 м` }], ['Сопротивление, оценка', { v: `~${F(fd.earth.R)} Ом` }], ['Норма для повторного заземления', { v: 'не больше 30 Ом' }]]);
      h += `<p>Контур — в ${F(FND.earth.off / 1000, 1)} м от западной стены, у котельной: полоса 40×4 входит через цоколь к главной шине щита. После монтажа — замер сопротивления электролабораторией${fd.earth.ok ? '' : '; по оценке не хватает — добавьте электроды'}.</p>`;
      if (fd.drain) h += '<h2>Дренаж</h2>' + table(['Что', { t: 'Значение', n: 1 }], [['Труба', { v: `Ø${FND.drain.d} в щебне, ${F(fd.drain.len / 1000, 1)} м` }], ['Низ трубы', { v: `${EL(fd.drain.inv0)} → ${EL(fd.drain.invC)}` }], ['Глубина траншеи', { v: `~${F(fd.drain.depth, 1)} м` }]]);
      else h += '<h2>Дренаж</h2><p>Не включён: в шурфе вода после дождя уходит за полдня, грунтовые воды низко — хватает гидроизоляции лент до низа отмостки, утеплённой отмостки и ливнёвки. Нужен, если весной вода у подошвы будет стоять дольше суток. Включите кнопкой «Дренаж» — появятся трасса, колодцы и ведомость.</p>';
    } else {
      const ps = mode === 'n3' ? null : fd.pies.stone;
      h = `<h2>${mode === 'n1' ? 'Узел у наружной стены' : mode === 'n2' ? 'Узел в дверном проёме' : 'Вход и крыльцо'}</h2>`;
      if (ps) h += table(['Слой пола', { t: 'мм', n: 1 }], ps.map(q => [esc(q.name), q.t ? N(q.t) : { v: '—' }]));
      else h += table(['Что', { t: 'Значение', n: 1 }], [['Площадка', { v: `${F(fd.porch.x1 - fd.porch.x0)} × ${F(fd.porch.y1 - fd.porch.y0)} мм, ${EL(fd.porch.top)}` }],
        ['Ступени', { v: `${fd.porch.nSteps} × ${F(fd.porch.rise)} мм, проступь ${F(fd.porch.tread)}` }], ['Зазор к дому', { v: `${FND.porch.gap} мм` }]]);
      if (mode === 'n3') h += '<p>Над крыльцом нужен козырёк: свес кровли 650 мм площадку не закрывает. Кронштейны козырька — в кладку над дверью, не в утеплитель.</p>';
      if (mode === 'n1') h += `<p>Перегородки ГКЛ ставят на готовую стяжку: ЭППС и стяжка под ними сплошные, демпферная лента — по наружным и несущим стенам. Под каждой перегородкой стяжку надрезают на треть, в ${GKL.cut} мм от оси, — шов уходит под перегородку.</p>`;
    }
    by('fdTables').innerHTML = h;
  }
  function renderSide() {
    const mt = foundMaterials(fd, model), q = n => (mt.rows.find(r => r.name.startsWith(n)) || { qty: 0 }).qty;
    const conc = sum(mt.rows.filter(r => /^Бетон/.test(r.name)).map(r => r.qty));
    const sand = sum(mt.rows.filter(r => /^Песок|^ПГС/.test(r.name)).map(r => r.qty));
    const xps = sum(mt.rows.filter(r => /^ЭППС/.test(r.name)).map(r => r.qty));
    by('fdSummary').innerHTML = `<div class="fp-stat"><b>${F(fd.worst.use * 100)} %</b><span>загрузка основания</span></div><div class="fp-range">${esc(fd.soil.short)}</div>` +
      `<p class="fp-muted">Пол ${EL(0)} · пояс ${EL(fd.z.beltTop)} · земля ${EL(fd.z.ground)}</p>` +
      `<div class="fp-kv"><span>Песок</span><b>${F(sand, 1)} м³</b><span>Бетон</span><b>${F(conc, 1)} м³</b><span>ЭППС</span><b>${F(xps)} м²</b><span>Ливнёвка</span><b>${F(fd.storm.len / 1000)} м</b>` +
      `<span>Пол теряет</span><b>${F(sum(fd.rooms.map(r => r.q)))} Вт</b><span>Проверки</span><b class="${fd.checks.every(c => c.ok) ? 'ok' : 'bad'}">${fd.checks.every(c => c.ok) ? 'проходят' : 'есть замечания'}</b></div>`;
    by('fdSubtitle').textContent = `пол ±0,000 · пояс ${EL(fd.z.beltTop)} · земля ${EL(fd.z.ground)} · ФБС ${fd.sec.rows} ряда`;
    by('fdFooter').textContent = `Существующие ленты ФБС под дом 13 × 9 м. Отметки — от чистого пола, размеры — мм; всё проверяется на месте.`;
    for (const x of root.querySelectorAll('[data-wall]')) x.setAttribute('aria-pressed', String(+x.dataset.wall === T));
    by('fdDrain').setAttribute('aria-pressed', String(!!opt.drain));
  }
  function recalc() { fd = foundFbs(model, sec, opt); }
  function refresh() {
    recalc();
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
    T = t; model = buildLayout(T, FOUND.W, FOUND.H, 'fbs'); recalc();
    if (!root.hidden) refresh();
    if (notify && api.onWall) api.onWall(T);
  }
  // изменения исходных данных: пересчёт без сброса масштаба
  const changed = (what) => {
    recalc(); renderPlan(false);
    if (what === 'sec' && api.onSec) api.onSec(Object.assign({}, sec));
    if (what === 'opt' && api.onOpt) api.onOpt(Object.assign({}, opt));
  };
  const LIM = { g: [100, 1500], f: [0, 400], inner: [0, 1500] };
  const setNum = (k, v) => {
    const [a, b] = LIM[k], r = Math.min(b, Math.max(a, Math.round(v / 10) * 10));
    if (k === 'inner') { opt.inner = r; changed('opt'); } else { sec[k] = r; changed('sec'); }
  };
  root.addEventListener('click', e => {
    const b = e.target.closest('button');
    if (!b) return;
    if (b.dataset.view) setView(b.dataset.view);
    else if (b.dataset.wall) setT(b.dataset.wall, true);
    else if (b.dataset.fk && b.dataset.d) { const k = b.dataset.fk, cur = k === 'inner' ? opt.inner : sec[k]; setNum(k, cur + Number(b.dataset.d)); }
  });
  root.addEventListener('change', e => {
    const t = e.target;
    if (t.id === 'fdSoil') { opt.soil = t.value; changed('opt'); }
    else if (t.id === 'fdPad') { opt.pad = t.value; changed('opt'); }
    else if (t.dataset && t.dataset.fk) { const v = Number(t.value); if (Number.isFinite(v)) setNum(t.dataset.fk, v); else renderTables(); }
  });
  by('fdDrain').onclick = () => { opt.drain = !opt.drain; changed('opt'); };
  by('fdDims').onclick = () => { const b = by('fdDims'); b.setAttribute('aria-pressed', String(b.getAttribute('aria-pressed') !== 'true')); renderPlan(false); };
  by('fdFit').onclick = () => { view = defaultView(); applyView(); };
  by('fdBack').onclick = () => close();
  function zoom(f, cx = 0.5, cy = 0.5) {
    const nw = Math.max(300, Math.min(60000, view[2] * f)), nh = view[3] * nw / view[2];
    view = [view[0] + (view[2] - nw) * cx, view[1] + (view[3] - nh) * cy, nw, nh]; applyView();
  }
  by('fdPlus').onclick = () => zoom(0.72);
  by('fdMinus').onclick = () => zoom(1.4);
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
  new ResizeObserver(() => { if (!root.hidden && model) applyView(); }).observe(by('fdStage'));
  addEventListener('beforeprint', () => { if (root.hidden || printing) return; printing = true; saved = view.slice(); view = defaultView(); applyView(); });
  addEventListener('afterprint', () => { if (!printing) return; printing = false; view = saved || defaultView(); applyView(); });
  by('fdPrint').onclick = () => window.print();
  root.addEventListener('keydown', e => { if (e.key === 'Escape') { e.stopPropagation(); close(); } });
  function open(t) {
    if (t) setT(t); else if (!model) setT(T);
    root.hidden = false; document.body.classList.add('floor-open');
    refresh();
    by('fdBack').focus({ preventScroll: true });
  }
  function close() {
    if (standalone) return;
    root.hidden = true;
    if (!document.querySelector('.fp-app:not([hidden])')) document.body.classList.remove('floor-open');
    if (api.onClose) api.onClose();
  }
  Object.assign(api, {
    open, close, setT, isOpen: () => !root.hidden,
    setView: v => { if (!root.hidden) setView(v); else mode = v; },
    setSec: s => { sec = Object.assign({}, sec, s); if (model) { recalc(); if (!root.hidden) renderPlan(false); } },
    setOpt: o => { opt = Object.assign({}, opt, o); if (model) { recalc(); if (!root.hidden) renderPlan(false); } },
    get: () => ({ sec: Object.assign({}, sec), opt: Object.assign({}, opt) })
  });
  return api;
}
