// ---------- чертежи тёплого пола: лист поверх модели — свой вид, таблицы и печать ----------
// Работает и без 3D: строит раскладку сам; модель дома подписывается на смену стены через api.onWall
function initFloorDrawing() {
  const RN = { kitchen: 'Кухня-гостиная', room1: 'Комната №1', room2: 'Комната №2', room3: 'Комната №3', bath1: 'С/У (ванна)', bath2: 'С/У (душ)',
    hall: 'Холл', entry: 'Прихожая', boiler: 'Котельная', wardrobe: 'Гардероб' };
  const F = ruFmt;
  const esc = s => String(s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const VIEWS = [['all', 'Петли'], ['transit', 'Холл и прихожая'], ['collector', 'Коллектор'], ['doors', 'Двери'], ['schedule', 'Ведомость']];
  const DOORS = [['d2', 'Дверь котельной'], ['passX', 'Прихожая → холл'], ['d6', 'Холл → комната №1'], ['d4', 'Холл → комната №3']];
  const ICON_BACK = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M15 5l-7 7 7 7"/></svg>';
  let T = WALL_T, model = null, mode = 'all', chosen = '', detail = 'd2', view = [0, 0, 14000, 10000], vis = view, standalone = false;
  const api = { onWall: null, onClose: null };
  const root = document.createElement('section');
  root.id = 'floorApp'; root.className = 'fp-app'; root.hidden = true; root.setAttribute('aria-label', 'Чертежи тёплого пола');
  root.innerHTML = `
  <header class="fp-head">
    <button type="button" class="fp-back" id="fpBack">${ICON_BACK}<span>Модель дома</span></button>
    <div class="fp-title"><h1>Тёплый пол</h1><p id="fpSubtitle"></p></div>
    <div class="fp-actions">
      <button type="button" class="chip" id="fpPrint">Печать</button>
    </div>
  </header>
  <nav class="fp-nav" aria-label="Лист чертежей">${VIEWS.map(([k, t]) => `<button type="button" class="chip" data-view="${k}" aria-pressed="${k === 'all'}">${t}</button>`).join('')}</nav>
  <div class="fp-work">
    <main class="fp-main">
      <div class="fp-box" id="fpBox">
        <div class="fp-toolbar">
          <label class="fp-sel" id="fpLoopLabel"><span>Петля</span><select id="fpLoop" aria-label="Петля на чертеже"></select></label>
          <label class="fp-sel" id="fpDetailLabel" hidden><span>Проход</span><select id="fpDetail" aria-label="Дверной проход">${DOORS.map(([k, t]) => `<option value="${k}">${t}</option>`).join('')}</select></label>
          <button type="button" class="chip tape" id="fpDims" aria-pressed="true">Размеры</button>
          <div class="fp-zoom"><button type="button" class="icon" id="fpMinus" aria-label="Отдалить">−</button><button type="button" class="chip" id="fpFit">Вписать</button><button type="button" class="icon" id="fpPlus" aria-label="Приблизить">+</button></div>
        </div>
        <div class="fp-stage" id="fpStage"><svg id="fpSvg" class="fp-svg" xmlns="http://www.w3.org/2000/svg" role="img" aria-label="План раскладки труб тёплого пола"><style id="fpStyle"></style><g id="fpBase"></g><g id="fpDyn"></g></svg></div>
        <div class="fp-legend" id="fpLegend"></div>
        <p class="fp-caption" id="fpCaption"></p>
      </div>
      <div class="fp-chips" id="fpChips"></div>
      <div class="fp-card fp-tables" id="fpTables"></div>
    </main>
    <aside class="fp-aside">
      <div class="fp-card" id="fpSummary"></div>
    </aside>
  </div>
  <footer class="fp-footer" id="fpFooter"></footer>`;
  document.body.appendChild(root);
  const by = id => root.querySelector('#' + id);
  const svg = by('fpSvg'), styleEl = by('fpStyle'), baseG = by('fpBase'), dynG = by('fpDyn');
  // при печати чертёж занимает лист A3 альбомный без полей — 396 × 230 мм; толщины линий и шрифты считаются под него
  const PRINT = [1497, 869];
  let printing = false, saved = null;
  const stageSize = () => { if (printing) return PRINT; const r = svg.getBoundingClientRect(); return [r.width, r.height]; };
  const uf = () => model.sys.heat.ufh;
  // проверка трасс — один раз на модель
  let auditOf = null, auditRes = null;
  const audit = () => { if (auditOf !== model) { auditOf = model; auditRes = ufhAudit(model); } return auditRes; };
  const AUDIT_T = { cross: 'трубы ближе 16 мм друг к другу', wall: 'труба в стене не в проёме и не в отверстии', furniture: 'змейка под встроенной мебелью или сантехникой',
    shortSegment: 'поворот не помещается — дуги налезают', nonOrthogonal: 'поворот не под прямым углом' };
  function auditHtml() {
    const A = audit();
    if (!A.issues.length) return `<p class="fp-muted">Проверка трасс: все повороты — дугой ${F(A.r)} мм по оси трубы, ${F(A.returns)} разворотов «грушей» (шире ряда не больше чем на ${F(A.bulge)} мм с каждой стороны). Трубы нигде не сходятся ближе диаметра, сквозь стены идут только в дверях, проёмах и отверстиях, змейка не заходит под тумбы, шкафы, ванну, душ, унитаз и печь.</p>`;
    return '<h2>Замечания к трассам</h2><ul>' + A.issues.map(q => `<li><b>${esc(q.loop)}</b>${q.other ? ' и ' + esc(q.other) : ''}: ${esc(AUDIT_T[q.kind] || q.kind)}${q.wall ? ' ' + esc(q.wall) : ''} — x ${F(Math.round(q.at[0]))}, y ${F(Math.round(q.at[1]))} мм</li>`).join('') + '</ul>';
  }
  const idx = l => uf().loops.indexOf(l);
  const roomName = id => RN[id] || (model.rooms.find(r => r.id === id) || { name: id }).name;
  const loopRooms = l => (l.rooms.length > 1 ? 'Санузлы' : roomName(l.room));
  const wall = id => model.walls.find(w => w.id === id);
  const opening = (w, id) => wall(w).openings.find(o => o.id === id);
  const touch = matchMedia('(pointer: coarse)').matches;

  // ---- геометрия листа: всё в мм, y вниз; толщины и шрифты пересчитываются под масштаб в applyView ----
  const P = p => p.map(v => Math.round(v * 10) / 10).join(' ');
  const rect = (r, cls) => `<rect x="${r.x0}" y="${r.y0}" width="${r.x1 - r.x0}" height="${r.y1 - r.y0}" class="${cls}"/>`;
  const txt = (x, y, s, cls = '', anchor = 'middle') => `<text x="${Math.round(x)}" y="${Math.round(y)}" text-anchor="${anchor}" dominant-baseline="middle" class="t ${cls}">${esc(s)}</text>`;
  const seg = (a, b, cls = 'ln') => `<path d="M${P(a)} L${P(b)}" class="${cls}"/>`;
  const dim = (a, b, caption) => {
    const dx = b[0] - a[0], dy = b[1] - a[1], ln = Math.hypot(dx, dy), nx = -dy / ln * 45, ny = dx / ln * 45;
    return seg(a, b, 'ln dimln') + seg([a[0] - nx, a[1] - ny], [a[0] + nx, a[1] + ny], 'ln dimln') + seg([b[0] - nx, b[1] - ny], [b[0] + nx, b[1] + ny], 'ln dimln') +
      txt((a[0] + b[0]) / 2 + (Math.abs(dy) > Math.abs(dx) ? -70 : 0), (a[1] + b[1]) / 2 + (Math.abs(dy) > Math.abs(dx) ? 0 : -70), caption, 'dim', Math.abs(dy) > Math.abs(dx) ? 'end' : 'middle');
  };
  // трасса петли по частям: подача, змейка, обратка — с дугами радиусом 80 мм, как в длинах
  const pipe = (l, ph, cls) => (l.trace.paths[ph] ? `<path d="${l.trace.paths[ph]}" class="p ${cls}"/>` : '');
  function baseSvg() {
    let s = '<rect x="-20000" y="-20000" width="60000" height="60000" class="bg"/>';
    for (const r of model.rooms) s += `<polygon points="${r.poly.map(p => p.join(',')).join(' ')}" class="${['hall', 'entry'].includes(r.id) ? 'rm tr' : 'rm'}"/>`;
    const FIX = ['base', 'fridge', 'wardrobe', 'closet', 'tub', 'shower', 'toilet', 'bench', 'stove', 'vanity'];
    for (const f of model.furniture || []) if (FIX.includes(f.t)) s += rect(f, 'fu');
    for (const w of model.walls) {
      s += rect(w, w.outer ? 'wl out' : 'wl');
      for (const o of w.openings || []) {
        const r = w.dir === 'x' ? { x0: o.a, x1: o.b, y0: w.y0, y1: w.y1 } : { x0: w.x0, x1: w.x1, y0: o.a, y1: o.b };
        s += rect(r, o.kind === 'win' ? 'win' : 'op');
      }
    }
    return s;
  }
  // рамка подписи в мм: по ней стрелки обходят текст, а подпись петли не ложится на название комнаты
  const labelBox = (x, y, text, fs, anchor, k) => {
    const w = String(text).length * fs * 0.62 * k, h = fs * 0.75 * k, x0 = anchor === 'start' ? x : anchor === 'end' ? x - w : x - w / 2;
    return [x0 - 2 * k, y - h, x0 + w + 2 * k, y + h];
  };
  const hit = (a, b) => a[0] < b[2] && a[2] > b[0] && a[1] < b[3] && a[3] > b[1];
  function roomLabels(k, out) {
    if (['collector', 'doors'].includes(mode)) return;
    const at = { kitchen: [2200, 1500], room1: [11150, 6500], room2: [7000, 1700], room3: [11000, 1700], hall: [8000, 4080], entry: [5750, 6150],
      boiler: [2200, 7650], bath1: [7850, 5500], bath2: [8300, 8050], wardrobe: [11650, 4100] };
    // название, которое не помещается в окно целиком, не рисуем: обрезанное «Комна…» только мешает
    const inView = q => q[0] > vis[0] && q[2] < vis[0] + vis[2] && q[1] > vis[1] && q[3] < vis[1] + vis[3];
    for (const [id, p] of Object.entries(at)) {
      const name = roomName(id), box = labelBox(p[0], p[1], name, 12.5, 'middle', k);
      if (!inView(box)) continue;
      out.s += txt(p[0], p[1], name, 'room'); out.boxes.push(box);
      if ((id === 'hall' || id === 'entry') && k < 30) {
        out.s += txt(p[0], p[1] + 15 * k, 'греется транзитом', 'sub warm'); out.boxes.push(labelBox(p[0], p[1] + 15 * k, 'греется транзитом', 10, 'middle', k));
      }
    }
  }
  function loopLabels(k, out) {
    if (mode !== 'all') return;
    const rooms = out.boxes.slice();
    const place = (x, y, text, c) => {
      let b = labelBox(x, y, text, 11.5, 'middle', k);
      const r = rooms.find(q => hit(q, b));
      if (r) { y = r[3] + 10 * k; b = labelBox(x, y, text, 11.5, 'middle', k); }
      out.s += txt(x, y, text, `loop ${c}`); out.boxes.push(b);
    };
    for (const l of shownLoops()) {
      const c = 'c' + (idx(l) % 10), short = k > 17 && !chosen;
      place(l.c[0], l.c[1] + 26 * k, short ? l.id : `${l.id} · ${F(l.len / 1000, 1)} м`, c);
      if (l.c2) place(l.c2[0], l.c2[1] + 22 * k, l.id, c);
    }
  }
  function rulers(k) {
    if (by('fpDims').getAttribute('aria-pressed') !== 'true' || !['all', 'transit'].includes(mode)) return '';
    const step = [1000, 2000, 5000].find(v => v / k >= 54) || 5000, W = model.W, H = model.H;
    let s = dim([0, -24 * k], [W, -24 * k], F(W)) + dim([-30 * k, 0], [-30 * k, H], F(H));
    // подписи делений не ложатся на общий размер посередине стороны
    for (let x = step; x < W; x += step) s += seg([x, -6 * k], [x, 0], 'ln tick') + (Math.abs(x - W / 2) > 34 * k ? txt(x, -12 * k, F(x), 'sub') : '');
    for (let y = step; y < H; y += step) s += seg([-6 * k, y], [0, y], 'ln tick') + (Math.abs(y - H / 2) > 14 * k ? txt(-9 * k, y, F(y), 'sub', 'end') : '');
    return s;
  }
  // трубы в дверном проходе: какая петля, подача или обратка, на каком расстоянии от края
  function doorSpec() {
    const wx = wall('XW'), wy = wall('LW'), wb = wall('Bw');
    const defs = { d2: { w: wx, o: opening('XW', 'Д-2'), axis: 'y', title: 'Дверь котельной', edge: 'от северного края', position: (wx.x0 + wx.x1) / 2 },
      passX: { w: wy, o: opening('LW', 'проём прихожая — холл'), axis: 'x', title: 'Проём из прихожей в холл', edge: 'от западного края', position: (wy.y0 + wy.y1) / 2 },
      d6: { w: wy, o: opening('LW', 'Д-6'), axis: 'x', title: 'Дверь комнаты №1', edge: 'от западного края', position: (wy.y0 + wy.y1) / 2 },
      d4: { w: wb, o: opening('Bw', 'Д-4'), axis: 'x', title: 'Дверь комнаты №3', edge: 'от западного края', position: (wb.y0 + wb.y1) / 2 } };
    const d = defs[detail]; d.pipes = [];
    for (const l of uf().loops) for (const k of ['supply', 'ret']) {
      const pts = l[k];
      for (let i = 1; i < pts.length; i++) {
        const a = pts[i - 1], b = pts[i], ix = d.axis === 'y' ? 0 : 1, iy = 1 - ix;
        if (Math.abs(a[iy] - b[iy]) < 0.1 && Math.min(a[ix], b[ix]) < d.position && Math.max(a[ix], b[ix]) > d.position && a[iy] > d.o.a && a[iy] < d.o.b)
          d.pipes.push({ l, id: l.id, kind: k === 'supply' ? 'подача' : 'обратка', k, at: a[iy], offset: a[iy] - d.o.a });
      }
    }
    d.pipes.sort((a, b) => a.at - b.at);
    return d;
  }
  function defaultView() {
    const m = uf().man, [sw, sh] = stageSize(), wpx = Math.max(200, sw), hpx = Math.max(200, sh), narrow = wpx < 600;
    // окно вокруг точки (cx, cy) с масштабом k мм на пиксель — пропорции как у листа, без полей
    const around = (cx, cy, k) => [cx - wpx * k / 2, cy - hpx * k / 2, wpx * k, hpx * k];
    if (mode === 'collector') {
      // выходы через 30 мм должны быть различимы: на телефоне — крупнее, только шкаф и начало труб
      const k = narrow ? Math.max((m.x1 - m.x0 + 240) / wpx, 900 / hpx) : Math.max((m.x1 - m.x0 + 1040) / wpx, 1200 / hpx);
      return around((m.x0 + m.x1) / 2, m.y0 + 80, k);
    }
    if (mode === 'transit') return [3500, 3100, 7400, 5900];
    if (mode === 'doors') {
      // поперёк стены: подписи труб, стена, линия размера; на широком экране — ещё и коллектор с холлом
      const d = doorSpec(), half = (d.axis === 'y' ? d.w.x1 - d.w.x0 : d.w.y1 - d.w.y0) / 2, v = d.position, lab = 6 * 10.5 * 0.6;
      const ctx = narrow ? [60, 60] : [1400, 700], perpPx = d.axis === 'y' ? wpx : hpx, alongPx = d.axis === 'y' ? hpx : wpx;
      const k = Math.max((2 * half + 90 + 305 + ctx[0] + ctx[1]) / (perpPx - lab - 24), (d.o.b - d.o.a + (narrow ? 420 : 700)) / (alongPx - 30));
      const lo = v - half - 90 - (lab + 12) * k - ctx[0], hi = v + half + 305 + 12 * k + ctx[1], ac = (d.o.a + d.o.b) / 2;
      return d.axis === 'y' ? around((lo + hi) / 2, ac - 20 * k, k) : around(ac, (lo + hi) / 2, k);
    }
    const focus = uf().loops.find(l => l.id === chosen);
    if (focus) { const ps = focus.trace.points, xs = ps.map(p => p[0]), ys = ps.map(p => p[1]); return [Math.min(...xs) - 500, Math.min(...ys) - 500, Math.max(...xs) - Math.min(...xs) + 1000, Math.max(...ys) - Math.min(...ys) + 1000]; }
    // весь дом: поля под линейки — в пикселях экрана, лишнее место поровну по краям
    const k = Math.max(model.W / (wpx - 96), model.H / (hpx - 64));
    return [-80 * k - (wpx * k - model.W - 96 * k) / 2, -50 * k - (hpx * k - model.H - 64 * k) / 2, wpx * k, hpx * k];
  }
  // стрелки и точки выходов — их размер зависит от масштаба, поэтому рисуются заново при каждом приближении
  // стрелки не ставим у самых концов трассы, на скруглениях (там линия уходит с ломаной) и под подписями
  function arrowsAlong(pts, cls, stepMM, size, avoid = []) {
    let s = '', acc = stepMM * 0.5;
    const free = (x, y) => !avoid.some(b => x > b[0] - size && x < b[2] + size && y > b[1] - size && y < b[3] + size);
    for (let i = 1; i < pts.length; i++) {
      const a = pts[i - 1], b = pts[i], L = Math.hypot(b[0] - a[0], b[1] - a[1]);
      if (L < 1) continue;
      const ux = (b[0] - a[0]) / L, uy = (b[1] - a[1]) / L;
      const t0 = (i > 1 ? 80 : 3 * size) + size, t1 = L - (i < pts.length - 1 ? 80 : 3 * size) - size;
      let t = acc;
      while (t < L) {
        const x = a[0] + ux * t, y = a[1] + uy * t, bx = x - ux * size, by_ = y - uy * size;
        if (t > t0 && t < t1 && free(x, y) && free(bx, by_))
          s += `<path d="M${P([bx - uy * size * 0.6, by_ + ux * size * 0.6])} L${P([x, y])} L${P([bx + uy * size * 0.6, by_ - ux * size * 0.6])}" class="ar ${cls}"/>`;
        t += stepMM;
      }
      acc = t - L;
    }
    return s;
  }
  // подписи поверх стрелок: выходы коллектора, трубы в проёме и размер проёма; boxes — где стрелок не рисовать
  function overlay(k, out) {
    let s = '';
    const boxes = out.boxes, chW = fs => fs * 0.62 * k, inside = (x0, x1, y0, y1) => x0 > vis[0] + 6 * k && x1 < vis[0] + vis[2] - 6 * k && y0 > vis[1] + 6 * k && y1 < vis[1] + vis[3] - 6 * k;
    if (mode === 'collector') {
      const m = uf().man, fs = 9.5;
      // номера петель у выходов: подписи уходят в сторону, противоположную трубе, чтобы не лечь на неё
      for (const l of uf().loops) for (const kk of ['S', 'R']) {
        const p = l.port[kk], nb = kk === 'S' ? l.supply[1] : l.ret[l.ret.length - 2], north = nb && nb[1] < p[1];
        const y = north ? m.y1 + 70 : m.y0 - 70, label = l.id.replace('ТП', '') + (kk === 'S' ? ' П' : ' О'), w = label.length * chW(fs);
        boxes.push([p[0] - 0.7 * fs * k, north ? y - 2 * k : y - w - 2 * k, p[0] + 0.7 * fs * k, north ? y + w + 2 * k : y + 2 * k]);
        s += `<text transform="translate(${p[0]},${y}) rotate(-90)" text-anchor="${north ? 'end' : 'start'}" dominant-baseline="middle" class="t port-l ${kk === 'S' ? 'ps' : 'pr'}">${esc(label)}</text>`;
      }
      // название шкафа — если слева хватает места; на узком экране его заменяет подпись под чертежом
      const cy = (m.y0 + m.y1) / 2, tw = 9 * chW(13);
      if (inside(m.x0 - 60 - tw, m.x0 - 60, cy - 8 * k, cy + 8 * k)) s += txt(m.x0 - 60, cy, 'Коллектор', 'big', 'end');
    }
    if (mode === 'doors') {
      const d = doorSpec(), v = d.position, half = (d.axis === 'y' ? d.w.x1 - d.w.x0 : d.w.y1 - d.w.y0) / 2, fs = 10.5;
      for (const p of d.pipes) {
        const cls = 'c' + (idx(p.l) % 10), label = `${p.id} ${p.k === 'supply' ? 'П' : 'О'}`, w = label.length * chW(fs), c = v - half - 90;
        if (d.axis === 'y') {
          boxes.push([c - w - 3 * k, p.at - 0.7 * fs * k, c + 3 * k, p.at + 0.7 * fs * k]);
          s += txt(c, p.at, label, `door-l ${cls}`, 'end');
        } else {
          boxes.push([p.at - 0.7 * fs * k, c - w - 3 * k, p.at + 0.7 * fs * k, c + 3 * k]);
          s += `<text transform="translate(${p.at},${c}) rotate(-90)" text-anchor="start" dominant-baseline="middle" class="t door-l ${cls}">${esc(label)}</text>`;
        }
      }
      if (by('fpDims').getAttribute('aria-pressed') === 'true') {
        // размер проёма по кладке — за стеной, где трубы уже разошлись; подпись там, где она видна целиком
        const off = v + half + 260, cap = `проём ${F(d.o.b - d.o.a)}`, cw = cap.length * chW(10), hh = 7 * k;
        const a = d.axis === 'y' ? [off, d.o.a] : [d.o.a, off], b = d.axis === 'y' ? [off, d.o.b] : [d.o.b, off];
        const nx = d.axis === 'y' ? 45 : 0, ny = d.axis === 'y' ? 0 : 45;
        s += seg(a, b, 'ln dimln') + seg([a[0] - nx, a[1] - ny], [a[0] + nx, a[1] + ny], 'ln dimln') + seg([b[0] - nx, b[1] - ny], [b[0] + nx, b[1] + ny], 'ln dimln');
        const spots = d.axis === 'y'
          ? [[a[0], a[1] - 110, 'middle'], [b[0], b[1] + 110, 'middle'], [a[0] + 14 * k, (a[1] + b[1]) / 2, 'start']]
          : [[b[0] + 90, b[1], 'start'], [a[0] - 90, a[1], 'end'], [(a[0] + b[0]) / 2, a[1] + 16 * k, 'middle']];
        const fit = spots.find(([x, y, an]) => { const x0 = an === 'start' ? x : an === 'end' ? x - cw : x - cw / 2; return inside(x0, x0 + cw, y - hh, y + hh); }) || spots[spots.length - 1];
        const x0 = fit[2] === 'start' ? fit[0] : fit[2] === 'end' ? fit[0] - cw : fit[0] - cw / 2;
        boxes.push([x0 - 2 * k, fit[1] - hh, x0 + cw + 2 * k, fit[1] + hh]);
        s += txt(fit[0], fit[1], cap, 'dim', fit[2]);
      }
    }
    out.s += s;
  }
  function dynSvg(k) {
    let s = '';
    const list = shownLoops(), arrows = chosen || ['collector', 'doors', 'transit'].includes(mode), top = { s: '', boxes: [] };
    roomLabels(k, top); loopLabels(k, top); overlay(k, top);
    if (arrows) for (const l of list) {
      const c = 'c' + (idx(l) % 10);
      const feeds = mode === 'all' || mode === 'schedule' ? [l.supply, l.rows, l.ret] : [l.supply, l.ret];
      for (const pts of feeds) s += arrowsAlong(pts, c, 70 * k, 5 * k, top.boxes);
    }
    for (const l of uf().loops) for (const kk of ['S', 'R']) {
      const p = l.port[kk];
      s += `<circle cx="${p[0]}" cy="${p[1]}" r="${(mode === 'collector' ? 4 : 3) * k}" class="port ${kk === 'S' ? 's' : 'r'}"/>`;
    }
    return s + rulers(k) + top.s;
  }
  const shownLoops = () => { const sel = uf().loops.find(l => l.id === chosen); return sel && mode !== 'doors' ? [sel] : uf().loops; };
  function renderPlan(reset = true) {
    root.dataset.drawing = mode;
    by('fpLoopLabel').hidden = ['doors', 'schedule'].includes(mode);
    by('fpDetailLabel').hidden = mode !== 'doors';
    by('fpBox').hidden = mode === 'schedule';
    const sel = uf().loops.find(l => l.id === chosen);
    let s = baseSvg();
    for (const l of shownLoops()) {
      const c = 'c' + (idx(l) % 10), w = sel ? ' sel' : '';
      if (mode === 'all' || mode === 'schedule') s += pipe(l, 'rows', `rows ${c}${w}`);
      s += pipe(l, 'supply', `sup ${c}${w}`) + pipe(l, 'ret', `ret ${c}${w}`);
    }
    s += rect(uf().man, 'man');
    baseG.innerHTML = s;
    if (reset) view = defaultView();
    applyView();
    const n = uf().loops.length;
    by('fpCaption').textContent = sel ? `${sel.id} · ${loopRooms(sel)} · шаг ${sel.step} мм · ${F(sel.len / 1000, 1)} м, из них в комнате ${F(sel.activeLen / 1000, 1)} м` :
      mode === 'transit' ? 'Холл и прихожую греют транзитные трубы.' :
      mode === 'collector' ? `Шкаф коллектора ${F(uf().man.x1 - uf().man.x0)} мм; номер — петля, П — подача, О — обратка.` :
      mode === 'doors' ? 'Трубы — в стяжке над поясом: нужно не меньше 80 мм пола.' :
      `${n} ${plural(n, 'петля', 'петли', 'петель')}.`;
    by('fpLegend').innerHTML = '<span><i class="lg sup"></i>подача</span><span><i class="lg ret"></i>обратка</span><span><i class="lg dot s"></i>выход подачи</span><span><i class="lg dot r"></i>выход обратки</span>' +
      (chosen || mode !== 'all' ? '<span>› — куда идёт вода</span>' : '') + (mode === 'all' || mode === 'transit' ? '<span><i class="lg tr"></i>греется транзитом</span>' : '');
    renderSide();
    renderTables();
  }
  function applyView() {
    svg.setAttribute('viewBox', view.join(' '));
    const [rw, rh] = stageSize();
    const k = rw > 0 && rh > 0 ? Math.max(view[2] / rw, view[3] / rh) : view[2] / 1000;
    vis = rw > 0 && rh > 0 ? [view[0] - (rw * k - view[2]) / 2, view[1] - (rh * k - view[3]) / 2, rw * k, rh * k] : view;
    const q = v => (v * k).toFixed(2);
    const S = '#fpSvg ';
    styleEl.textContent =
      `${S}.p{stroke-width:${q(1.5)}px}${S}.p.rows{stroke-width:${q(1.1)}px}${S}.p.sel{stroke-width:${q(2.2)}px}${S}.p.rows.sel{stroke-width:${q(1.6)}px}` +
      `${S}.p.ret{stroke-dasharray:${q(7)} ${q(4)}}${S}.ln{stroke-width:${q(1)}px}${S}.man{stroke-width:${q(1.4)}px}${S}.ar{stroke-width:${q(1.4)}px}` +
      `${S}.t{font-size:${q(11)}px;stroke-width:${q(4.4)}px}${S}.t.room{font-size:${q(12.5)}px}${S}.t.sub,${S}.t.dim{font-size:${q(10)}px}${S}.t.big{font-size:${q(13)}px}` +
      `${S}.t.port-l{font-size:${q(9.5)}px;stroke-width:${q(2.6)}px}${S}.t.door-l{font-size:${q(10.5)}px}${S}.t.loop{font-size:${q(11.5)}px}`;
    dynG.innerHTML = dynSvg(k);
  }
  const table = (heads, rows, cls = '') => '<div class="fp-tw"><table class="fp-t ' + cls + '"><thead><tr>' + heads.map(h => `<th${h.n ? ' class="n"' : ''}>${h.t ?? h}</th>`).join('') + '</tr></thead><tbody>' +
    rows.map(r => '<tr>' + r.map(c => (c && typeof c === 'object' ? `<td class="n">${c.v}</td>` : `<td>${c}</td>`)).join('') + '</tr>').join('') + '</tbody></table></div>';
  const N = (v, d = 0) => ({ v: F(v, d) });
  const loopBtn = l => `<button type="button" class="fp-link" data-loop="${l.id}">${l.id}</button>`;
  function holesTable() {
    const U = uf();
    return table(['Переход', { t: 'Труб', n: 1 }, 'Где, мм от стены', 'Как'], U.holes.map((q, i) => {
      const d = q.d.map(Math.round).sort((a, b) => a - b), n = q.at.length;
      const where = n > 1 ? `${F(d[0])}–${F(d[d.length - 1])} ${q.ref}` : `${F(d[0])} ${q.ref}`;
      const size = `в стяжке, ${F(Math.round(d[d.length - 1] - d[0] + 2 * GKL.keep))} мм без дюбелей`;
      return [`<b>Переход ${i + 1}</b> ${esc(roomName(q.from))} → ${esc(roomName(q.to).toLowerCase())}<span class="sub">${esc(q.what)}</span>`, N(n), where, size];
    }));
  }
  function loopsTable(list) {
    return table(['Петля', { t: 'Всего, м', n: 1 }, { t: 'В комнате', n: 1 }, { t: 'Подводки', n: 1 }, { t: 'Шаг', n: 1 }],
      list.map(l => [`${loopBtn(l)}<span class="sub">${esc(l.rooms.map(roomName).join(' + '))}</span>`, { v: `<b>${F(l.len / 1000, 1)}</b>` }, N(l.activeLen / 1000, 1), N(l.feedLen / 1000, 1), N(l.step)]));
  }
  function renderTables() {
    const U = uf(), sel = U.loops.find(l => l.id === chosen), b = U.balance;
    let h = '';
    if (mode === 'doors') {
      const d = doorSpec(), span = d.pipes.length ? d.pipes[d.pipes.length - 1].at - d.pipes[0].at + 34 : 0;
      h = `<h2>${d.title}</h2><p>${trub(d.pipes.length)} полосой ${F(span)} мм в проёме ${F(d.o.b - d.o.a)} мм — считая каждую трубу в гофре Ø34. Отсчёт ${d.edge} проёма в кладке.</p>`;
      h += table([{ t: '№', n: 1 }, 'Труба', { t: 'От края, мм', n: 1 }], d.pipes.map((p, i) => [N(i + 1), `${p.id} · ${p.kind}<span class="sub">${esc(loopRooms(p.l))}</span>`, N(p.offset)]));
      h += '<p class="fp-muted">Трубы лежат в стяжке над поясом. Порог и уплотнитель двери крепят клеем, не дюбелями: под ними трубы.</p>';
    } else if (mode === 'collector') {
      const m = U.man;
      h = `<h2>Подключение к коллектору</h2><p>${U.loops.length} ${plural(U.loops.length, 'петля', 'петли', 'петель')} — ${U.loops.length} ${plural(U.loops.length, 'пара', 'пары', 'пар')} «подача / обратка». Расстояния — от левого края шкафа; номер петли — номер выхода.</p>`;
      h += table(['Петля', 'Помещение', { t: 'Подача, мм', n: 1 }, { t: 'Обратка, мм', n: 1 }, 'Куда уходит'], U.loops.map(l => {
        const nb = l.supply[1], north = nb && nb[1] < l.port.S[1];
        return [loopBtn(l), esc(loopRooms(l)), N(l.port.S[0] - m.x0), N(l.port.R[0] - m.x0), north ? 'в кухню — в стяжке под перегородкой' : 'в пол через дверь'];
      }));
      h += '<p class="fp-muted">У коллектора трубы идут плотным пучком: здесь и под шкафом прихожей их кладут в защитной гофре. Над шкафом — розетка контроллера, под ним — датчик протечки.</p>';
      const hy = U.hyd;
      if (hy) {
        h += '<h2>Расходомеры и насос</h2>' + table(['Петля', 'Помещение', { t: 'Тепло, Вт', n: 1 }, { t: 'Расход, л/мин', n: 1 }, { t: 'Потеря, кПа', n: 1 }],
          U.loops.map(l => [loopBtn(l), esc(loopRooms(l)), { v: `${F(Math.round((l.q + (l.qTr || 0)) / 10) * 10)}${l.qTr > 5 ? `<span class="sub">в т. ч. транзит ${F(Math.round(l.qTr / 10) * 10)}</span>` : ''}` }, { v: F(l.flow, 2) }, { v: F(l.dp, 1) }]));
        h += `<p>Расход — по всему теплу петли, в комнате и на транзите через холл и прихожую, при перепаде 5 °C между подачей и обраткой: на эту цифру ставят расходомер петли. Самая тяжёлая петля — ${hy.crit}, ${F(hy.dpMax, 1)} кПа; с коллектором (~${hy.man}) и котлом (~${hy.boiler}) насосу нужно ~${F(hy.head)} кПа — ${F(hy.m, 1)} м при ${F(hy.Q, 1)} л/мин. Насос — отдельный, у котла (схема 2 котельной); типовому 25-40 этой точки хватает с запасом: сверьте с графиком насоса выбранной модели.</p>`;
        h += '<p class="fp-muted">Оценка: труба 16 × 2, вода ~40 °C, на повороты и клапаны петли +30 %; коллектор и котёл — типовые потери, точные — по их паспортам.</p>';
      }
    } else if (mode === 'transit') {
      const tr0 = U.transit, ent = model.sys.heat.loss.find(q => q.id === 'entry').q, hall = model.sys.heat.loss.find(q => q.id === 'hall').q;
      h = '<h2>Как греются холл и прихожая</h2>';
      h += table(['Где', 'Что лежит', { t: 'Тепло, Вт', n: 1 }, { t: 'Нужно, Вт', n: 1 }], [
        ['Прихожая', `${trub(model.sys.heat.cross.passX.length)} к комнатам и обратка санузлов змейкой у входной двери`, N(Math.round(tr0.entry.q / 10) * 10), N(Math.round(ent / 10) * 10)],
        ['Холл', `${trub(model.sys.heat.cross.passX.length)} к спальням, разнесены по ширине холла`, N(Math.round(tr0.hall.q / 10) * 10), N(Math.round(hall / 10) * 10)]
      ]);
      h += '<p>Трубы здесь без изоляции — это и есть отопление холла и прихожей. Холлу тепла достаётся больше, чем он теряет: он будет теплее 18 °C, а лишнее уйдёт в комнаты. Своего термостата нет: когда комнаты прогреты и их петли закрыты, транзит тоже остывает.' + ((k6 => (k6 ? ` Поэтому в прихожей — конвектор ${k6.id} на ${F(k6.w)} Вт со своим термостатом: он держит прихожую и холл, пока транзит стоит.` : ''))(model.sys.heat.convs.find(c => c.room === 'entry'))) + '</p>';
      h += '<p class="fp-muted">Тепло транзита — оценка по EN 1264 для воды 40/34 °C и плитки; ограничено теплом пола при 24 °C на поверхности.</p>';
    } else {
      h = `<h2>${sel ? 'Петля ' + sel.id : 'Длины петель'}</h2>` + loopsTable(sel ? [sel] : U.loops);
      h += `<p>Всего ${F(U.len / 1000, 1)} м трубы, петли от ${F(b.min / 1000, 1)} до ${F(b.max / 1000, 1)} м (разница ${F(b.spread / 1000, 1)} м) — расходомеры коллектора выравнивают такую разницу без труда. Длина — по оси трубы со скруглениями и по 0,6 м на подъём к коллектору; запас на обрезки не включён.</p>`;
      h += auditHtml();
      if (sel) h += '<details><summary>Точки трассы ' + sel.id + '</summary><p class="fp-muted">Вершины трассы от выхода подачи до выхода обратки, мм от северо-западного угла дома (x — на восток, y — на юг).</p>' +
        table([{ t: '№', n: 1 }, { t: 'x', n: 1 }, { t: 'y', n: 1 }], sel.trace.points.map((p, i) => [N(i + 1), N(p[0]), N(p[1])])) + '</details>';
      if (mode === 'schedule') {
        h += `<h2>Переходы под перегородками</h2><p>Перегородки — ГКЛ, их ставят на готовую стяжку: отверстий не нужно, трубы проходят под ними в стяжке. Эти места — на плане перегородок и развёртках каркаса: ±${GKL.keep} мм без дюбелей. Через несущие стены трубы идут только в дверных проёмах — они на листе «Двери».</p>` + holesTable();
        h += '<h2>До заливки стяжки</h2><ol><li>Обмерить комнаты, проёмы и встроенную мебель — трассы привязаны к модели.</li><li>Выбрать трубу 16 × 2 с радиусом изгиба не больше 80 мм (пять диаметров). На плане все повороты уже нарисованы этим радиусом: развороты при шаге 150, 125 и 100 — «грушей», она шире ряда на 5–30 мм с каждой стороны; длины петель посчитаны по этой линии.</li><li>Проверить, что над поясом в дверях не меньше 80 мм пола.</li><li>Опрессовать петли 6 бар на сутки и заливать стяжку под давлением; первый прогрев — через 28 суток.</li></ol>';
      }
    }
    by('fpTables').innerHTML = h;
  }
  function renderSide() {
    const U = uf(), b = U.balance;
    const list = U.loops.map((l, i) => `<button type="button" data-loop="${l.id}" aria-pressed="${chosen === l.id}" class="c${i % 10}"><i></i><span>${l.id}<small>${esc(loopRooms(l))}</small></span><b>${F(l.len / 1000, 1)}</b></button>`).join('');
    by('fpSummary').innerHTML = `<div class="fp-stat"><b>${U.loops.length}</b><span>${plural(U.loops.length, 'петля', 'петли', 'петель')}</span></div><div class="fp-range">${F(b.min / 1000, 1)}–${F(b.max / 1000, 1)} м</div>` +
      `<p class="fp-muted">Длина петли с подводками. Разница ${F(b.spread / 1000, 1)}\u00a0м.</p><div class="fp-loop-list">${list}</div>` +
      (chosen ? '<button type="button" class="chip fp-all" data-loop="">Показать все петли</button>' : '');
    by('fpChips').innerHTML = `<button type="button" data-loop="" aria-pressed="${!chosen}" class="all">Все</button>` + U.loops.map((l, i) => `<button type="button" data-loop="${l.id}" aria-pressed="${chosen === l.id}" class="c${i % 10}"><i></i>${l.id} · ${F(l.len / 1000, 1)}</button>`).join('');
    by('fpSubtitle').textContent = `${U.loops.length}\u00a0${plural(U.loops.length, 'петля', 'петли', 'петель')} · ${F(b.min / 1000, 1)}–${F(b.max / 1000, 1)}\u00a0м · всего ${F(U.len / 1000)}\u00a0м`;
    by('fpFooter').textContent = `Трассы по модели дома 13 × 9 м. Труба PE-Xa 16 × 2. Размеры — мм, проверяются на месте.`;
    for (const x of root.querySelectorAll('[data-wall]')) x.setAttribute('aria-pressed', String(+x.dataset.wall === T));
  }
  function refresh() {
    by('fpLoop').innerHTML = '<option value="">Все петли</option>' + uf().loops.map(l => `<option value="${l.id}">${l.id} · ${esc(loopRooms(l))} · ${F(l.len / 1000, 1)} м</option>`).join('');
    if (chosen && !uf().loops.some(l => l.id === chosen)) chosen = '';
    by('fpLoop').value = chosen;
    renderPlan();
  }
  function setView(v) {
    mode = v; if (v !== 'all') chosen = '';
    for (const x of root.querySelectorAll('[data-view]')) x.setAttribute('aria-pressed', String(x.dataset.view === v));
    by('fpLoop').value = chosen; renderPlan();
    root.scrollTop = 0;
  }
  function choose(id) {
    chosen = id;
    if (id && !['all', 'schedule'].includes(mode)) mode = 'all';
    for (const x of root.querySelectorAll('[data-view]')) x.setAttribute('aria-pressed', String(x.dataset.view === mode));
    by('fpLoop').value = chosen; renderPlan();
  }
  function setT(t, notify = false) {
    t = +t;
    if (model && t === T && model.vkey === VKEY()) return;
    T = t; model = buildLayout(T, FOUND.W, FOUND.H, 'fbs');
    if (!root.hidden) refresh();
    if (notify && api.onWall) api.onWall(T);
  }
  root.addEventListener('click', e => {
    const b = e.target.closest('button');
    if (!b) return;
    if (b.dataset.view) setView(b.dataset.view);
    else if (b.dataset.loop !== undefined) choose(b.dataset.loop);
    else if (b.dataset.wall) setT(b.dataset.wall, true);
  });
  by('fpLoop').onchange = e => choose(e.target.value);
  by('fpDetail').onchange = e => { detail = e.target.value; renderPlan(); };
  by('fpDims').onclick = () => { const b = by('fpDims'); b.setAttribute('aria-pressed', String(b.getAttribute('aria-pressed') !== 'true')); renderPlan(false); };
  by('fpFit').onclick = () => { view = defaultView(); applyView(); };
  by('fpBack').onclick = () => close();
  function zoom(f, cx = 0.5, cy = 0.5) {
    const nw = Math.max(600, Math.min(40000, view[2] * f)), nh = view[3] * nw / view[2];
    view = [view[0] + (view[2] - nw) * cx, view[1] + (view[3] - nh) * cy, nw, nh]; applyView();
  }
  by('fpPlus').onclick = () => zoom(0.72);
  by('fpMinus').onclick = () => zoom(1.4);
  const pointers = new Map(); let last = null;
  const center = () => { const ps = [...pointers.values()]; return { x: ps.reduce((s, p) => s + p.x, 0) / ps.length, y: ps.reduce((s, p) => s + p.y, 0) / ps.length, d: ps.length === 2 ? Math.hypot(ps[0].x - ps[1].x, ps[0].y - ps[1].y) : 0 }; };
  // точка экрана → доля видимого окна (с учётом полей при сохранении пропорций)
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
  new ResizeObserver(() => { if (!root.hidden) applyView(); }).observe(by('fpStage'));
  // печать — и кнопкой, и из меню браузера: на листе вид по умолчанию, после печати — как было на экране
  addEventListener('beforeprint', () => { if (root.hidden || printing) return; printing = true; saved = view.slice(); view = defaultView(); applyView(); });
  addEventListener('afterprint', () => { if (!printing) return; printing = false; view = saved || defaultView(); applyView(); });
  by('fpPrint').onclick = () => window.print();
  root.addEventListener('keydown', e => { if (e.key === 'Escape') { e.stopPropagation(); close(); } });
  function open(t) {
    if (t) setT(t); else if (!model) setT(T);
    root.hidden = false; document.body.classList.add('floor-open');
    refresh();
    by('fpBack').focus({ preventScroll: true });
  }
  function close() {
    if (standalone) return;
    root.hidden = true;
    if (!document.querySelector('.fp-app:not([hidden])')) document.body.classList.remove('floor-open');
    if (api.onClose) api.onClose();
  }
  // без 3D (нет WebGL) — чертежи остаются единственным видом
  function alone(msg) {
    standalone = true; by('fpBack').hidden = true;
    open(T);
    by('fpCaption').textContent = msg;
  }
  Object.assign(api, { open, close, setT, alone, isOpen: () => !root.hidden, setView: v => { if (!root.hidden) setView(v); else mode = v; } });
  return api;
}
