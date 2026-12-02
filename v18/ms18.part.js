// ---------- кладка: порядовка по рядам, развёртки стен и ведомость блоков ----------
function initMasonry() {
  const F = ruFmt;
  const esc = s => String(s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const EL = v => (Math.abs(v) < 0.5 ? '±0,000' : (v > 0 ? '+' : '−') + F(Math.abs(v) / 1000, 3));
  const VIEWS = [['rows', 'Ряды в плане'], ['el', 'Развёртки стен'], ['gkl', 'Перегородки ГКЛ'], ['mat', 'Ведомость']];
  const NOSVG = ['mat'];
  const ICON_BACK = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M15 5l-7 7 7 7"/></svg>';
  let T = WALL_T, model = null, fd = null, M = null, mode = 'rows', row = 1, wall = 'N', view = [0, 0, 15000, 11000], standalone = false;
  let sec = { f: 100, g: 500, rows: 2 }, fopt = {};
  const api = { onWall: null, onClose: null };
  const root = document.createElement('section');
  root.id = 'msApp'; root.className = 'fp-app ms-app'; root.hidden = true; root.setAttribute('aria-label', 'Кладка: порядовка');
  root.innerHTML = `
  <header class="fp-head">
    <button type="button" class="fp-back" id="msBack">${ICON_BACK}<span>Модель дома</span></button>
    <div class="fp-title"><h1>Кладка</h1><p id="msSubtitle"></p></div>
    <div class="fp-actions">
      <button type="button" class="chip" id="msPrint">Печать</button>
    </div>
  </header>
  <nav class="fp-nav" aria-label="Лист кладки">${VIEWS.map(([k, t]) => `<button type="button" class="chip" data-view="${k}" aria-pressed="${k === 'rows'}">${t}</button>`).join('')}</nav>
  <div class="fp-work">
    <main class="fp-main">
      <div class="fp-box" id="msBox">
        <div class="fp-toolbar">
          <label class="fp-sel" id="msRowL"><span>Ряд</span><select id="msRow" aria-label="Ряд кладки"></select></label>
          <label class="fp-sel" id="msWallL" hidden><span>Стена</span><select id="msWall" aria-label="Стена"></select></label>
          <button type="button" class="chip tape" id="msLen" aria-pressed="true">Длины</button>
          <div class="fp-zoom"><button type="button" class="icon" id="msMinus" aria-label="Отдалить">−</button><button type="button" class="chip" id="msFit">Вписать</button><button type="button" class="icon" id="msPlus" aria-label="Приблизить">+</button></div>
        </div>
        <div class="fp-stage" id="msStage"><svg id="msSvg" class="fp-svg ms-svg" xmlns="http://www.w3.org/2000/svg" role="img" aria-label="Порядовка кладки"><style id="msStyle"></style><g id="msBase"></g><g id="msDyn"></g></svg></div>
        <div class="fp-legend" id="msLegend"></div>
        <p class="fp-caption" id="msCaption"></p>
      </div>
      <div class="fp-card fp-tables" id="msTables"></div>
    </main>
    <aside class="fp-aside">
      <div class="fp-card" id="msSummary"></div>
      <div class="fp-card fp-note"><p>Блоки D500 — класса не ниже ${MSC.rec} по паспорту партии. Первый ряд — на раствор по нивелиру, дальше клей-пена с документом на несущую кладку, шов 1–2 мм; под пятками и опорами перемычек — цементный клей. Швы рядов — не ближе 120 мм, углы — с перевязкой. Примыкания встык — пластины в шов через ряд. Ø8 в штробах — ряды 1 и 5 и под окнами.</p></div>
    </aside>
  </div>
  <footer class="fp-footer" id="msFooter"></footer>`;
  document.body.appendChild(root);
  const by = id => root.querySelector('#' + id);
  const svg = by('msSvg'), styleEl = by('msStyle'), baseG = by('msBase'), dynG = by('msDyn');
  const PRINT = [1497, 869];
  let printing = false, saved = null;
  const stageSize = () => { if (printing) return PRINT; const r = svg.getBoundingClientRect(); return [r.width, r.height]; };
  const touch = matchMedia('(pointer: coarse)').matches;
  const lenOn = () => by('msLen').getAttribute('aria-pressed') === 'true';

  // ---- примитивы ----
  const P = p => p.map(v => Math.round(v * 10) / 10).join(' ');
  const R4 = (x0, y0, x1, y1, cls, extra = '') => `<rect x="${Math.min(x0, x1)}" y="${Math.min(y0, y1)}" width="${Math.abs(x1 - x0)}" height="${Math.abs(y1 - y0)}" class="${cls}"${extra}/>`;
  const PG = (pts, cls) => `<polygon points="${pts.map(p => P(p)).join(' ')}" class="${cls}"/>`;
  const SG = (a, b, cls = 'ln') => `<path d="M${P(a)} L${P(b)}" class="${cls}"/>`;
  const txt = (x, y, s, cls = '', anchor = 'middle') => `<text x="${Math.round(x)}" y="${Math.round(y)}" text-anchor="${anchor}" dominant-baseline="middle" class="t ${cls}">${esc(s)}</text>`;
  const PCLS = { f: 'blk', c: 'blk cut', n: 'blk cut', hc: 'blk strip', d: 'blk cut', sl: 'sliver' };

  // ---- данные ----
  const runOf = id => M.runs.find(r => r.id === id);
  const gableOf = id => (M.gables || []).find(g => g.id === id);
  const wallList = () => M.runs.map(r => [r.id, r.kind === 'outer' ? `${r.name} (наружная)` : r.name]).concat(G ? G.parts.map(p => ['G:' + p.id, `${p.mark} — ${p.name} (ГКЛ)`]) : []);
  // перегородки — ГКЛ: порядовка только стен
  const maxRow = () => M.rowsW.length;
  const opName = o => (o.id === 'проём' ? 'проём гардероба' : o.id);
  const narrow = () => stageSize()[0] < 560;

  // ---- ряд в плане ----
  function rowsSvg() {
    const W = model.W, H = model.H;
    let g = R4(0, 0, W, H, 'house');
    for (const R of M.runs) {
      const rw = R.rows.find(q => q.i === row);
      if (!rw) continue;
      for (const k of Object.keys(rw.wy)) {
        const q = rw.wy[k];
        for (const p of q.pieces) {
          const [x0, x1, y0, y1] = R.dir === 'x' ? [p.a, p.b, q.c0, q.c1] : [q.c0, q.c1, p.a, p.b];
          g += R4(x0, y0, x1, y1, PCLS[p.t]);
        }
      }
      for (const l of rw.lints || []) {
        const ws = R.wy, c0 = Math.min(...ws.map(w => w.c0)), c1 = Math.max(...ws.map(w => w.c1));
        const [x0, x1, y0, y1] = R.dir === 'x' ? [l.a, l.b, c0, c1] : [c0, c1, l.a, l.b];
        g += R4(x0, y0, x1, y1, 'lint');
      }
    }
    // где встанут перегородки ГКЛ: каменщику видно, что к стенам ничего не закладывать
    for (const P of G.parts) g += P.X ? R4(P.s0, P.c - P.t / 2, P.s1, P.c + P.t / 2, 'gk-ghost') : R4(P.c - P.t / 2, P.s0, P.c + P.t / 2, P.s1, 'gk-ghost');
    return g + tiesSvg();
  }
  // связи в шов на примыканиях встык: пластина ~300 мм поперёк шва
  const rowTies = () => (M.ties || []).filter(t => t.rows.includes(row));
  function tiesSvg() {
    let g = '';
    for (const t of rowTies()) {
      const w = t.c1 - t.c0, at = t.n === 1 ? [t.c0 + w / 2] : [t.c0 + w * 0.27, t.c0 + w * 0.73];
      for (const e of t.ends) for (const c of at) {
        const [x0, x1, y0, y1] = t.dir === 'x' ? [e - 150, e + 150, c - 18, c + 18] : [c - 18, c + 18, e - 150, e + 150];
        g += R4(x0, y0, x1, y1, 'tie');
      }
    }
    return g;
  }
  function rowsDyn(k) {
    if (!lenOn()) return '';
    let d = '';
    const fs = 9 * k;
    for (const R of M.runs) {
      const rw = R.rows.find(q => q.i === row);
      if (!rw) continue;
      for (const kk of Object.keys(rw.wy)) {
        const q = rw.wy[kk];
        for (const p of q.pieces) {
          if (p.t === 'f') continue;
          const L = p.b - p.a, cx = (p.a + p.b) / 2, cc = (q.c0 + q.c1) / 2;
          const s = p.t === 'hc' ? `${F(L)}↕${F(p.h)}` : F(L);
          if (L / k < s.length * 5.4 + 4 || (q.c1 - q.c0) / k < 9) continue;
          d += R.dir === 'x' ? txt(cx, cc, s, 'pl') : `<text transform="translate(${Math.round(cc)},${Math.round(cx)}) rotate(-90)" text-anchor="middle" dominant-baseline="middle" class="t pl">${esc(s)}</text>`;
        }
      }
    }
    void fs;
    return d;
  }
  // ---- узел над проёмом в наружной стене: перемычки по 120 вплотную и ЭППС снаружи — во всю толщину стены;
  // выше — кладка до шва ряда и верхний пояс: бетон и вкладыш ЭППС 100 снаружи, 4 Ø10, хомуты ----
  function lintNode() {
    const Tw = model.T, n = lintN(Tw), ins = Tw - 120 * n, rf = model.sys.roof, hB = rf.z.top - rf.z.masonry;
    const zL = MS.lintH, zM = zL + 160, zT = zM + hB, c = TOPB.cover, X0 = -210, X1 = Tw + 640, Z0 = -230, Z1 = zT + 60;
    const R = (x0, z0, x1, z1, cls) => `<rect x="${x0}" y="${-z1}" width="${x1 - x0}" height="${z1 - z0}" class="${cls}"/>`;
    const T_ = (x, z, s, a = 'start') => `<text x="${x}" y="${-z}" text-anchor="${a}" dominant-baseline="middle" class="nd-t">${esc(s)}</text>`;
    let g = R(ins + 30, -150, Tw - 70, 0, 'nd-op');
    g += R(0, 0, ins, zL, 'nd-eps');
    for (let i = 0; i < n; i++) g += R(ins + 120 * i, 0, ins + 120 * (i + 1), zL, 'nd-lint');
    g += R(0, zL, Tw, zM, 'nd-blk') + R(0, zM, 100, zT, 'nd-eps') + R(100, zM, Tw, zT, 'nd-conc');
    g += `<rect x="${100 + c - 8}" y="${-(zT - c + 8)}" width="${Tw - 100 - 2 * c + 16}" height="${hB - 2 * c + 16}" rx="8" class="nd-st"/>`;
    for (const [x, z] of [[100 + c, zM + c], [Tw - c, zM + c], [100 + c, zT - c], [Tw - c, zT - c]]) g += `<circle cx="${x}" cy="${-z}" r="8" class="nd-bar"/>`;
    g += T_(-18, zL / 2, `ЭППС ${ins}`, 'end') + T_(Tw + 22, zL / 2, `${n} × 2ПБ по 120`) + T_(Tw + 22, (zL + zM) / 2, 'кладка до шва ряда');
    g += T_(-18, (zM + zT) / 2, 'ЭППС 100', 'end') + T_(Tw + 22, (zM + zT) / 2 + 26, `пояс ${Tw - 100} × ${hB}, 4 Ø10`) + T_(Tw + 22, (zM + zT) / 2 - 26, `хомуты Ø6 через ${TOPB.s}`);
    g += T_(Tw + 22, -75, 'проём');
    // толщина стены: ЭППС + перемычки = стена
    const zd = -195, t = 9;
    g += `<path d="M0 ${-zd} H${Tw} M${-t} ${-zd + t} L${t} ${-zd - t} M${Tw - t} ${-zd + t} L${Tw + t} ${-zd - t} M${ins - t} ${-zd + t} L${ins + t} ${-zd - t} M0 ${-zd + 12} V${-zd - 18} M${Tw} ${-zd + 12} V${-zd - 18} M${ins} ${-zd + 12} V${-zd - 18}" class="nd-d"/>`;
    g += T_(Tw + 22, zd, `${ins} + ${n} × 120 = ${Tw}`);
    return `<h2>Узел над проёмом в наружной стене</h2><figure class="ms-node"><svg viewBox="${X0} ${-Z1} ${X1 - X0} ${Z1 - Z0}" role="img" aria-label="Разрез стены над проёмом">${g}</svg>` +
      `<figcaption>Разрез поперёк стены, снаружи — слева. Перемычки — вплотную друг к другу и к внутренней грани, ЭППС ${ins} — снаружи заподлицо с кладкой: мостика холода нет, и в стену ${Tw} всё входит без выступа. Над проёмом и по ${TOPB.over} за его края шаг хомутов пояса — не больше ${TOPB.s}: там пояс работает балкой; дальше — не больше ${TOPB.s0}. Где именно — на развёртке стены.</figcaption></figure>`;
  }
  // ---- перегородки ГКЛ: план, развёртки каркаса, ведомость и узлы ----
  let G = null;
  const gId = id => (id && id.startsWith('G:') ? id.slice(2) : null);
  const gPart = () => { const id = gId(wall); return id && G ? G.parts.find(p => p.id === id) || null : null; };
  const gRoom = id => (model.rooms.find(r => r.id === id) || { name: id || '—' }).name;
  const TOPK = { joist: 'к балкам — саморез в каждую', block: 'к бобышкам между балками', under: 'к балке над ней', plate: 'к брусу обвязки' };
  // развёртку смотрим со стороны плитки, если она есть, иначе — с юга (перегородка по x) или с запада (по y)
  const gSide = P => { const t = P.sides.find(s => s.tile); return t ? t.sg : P.X ? 1 : -1; };
  // как видно, стоя с этой стороны: слева направо
  const gU = (P, vs) => { const flip = P.X ? vs < 0 : vs > 0; return u => (flip ? P.s0 + P.s1 - u : u); };
  const gBlocks = P => { const n = P.top.n; return Array.from({ length: n }, (_, i) => P.s0 + 25 + (P.len - 50) * i / Math.max(1, n - 1)); };
  function gJoists(P) {
    const xs = (model.sys.roof.joists || []).filter(j => j.y0 < P.s1 && j.y1 > P.s0).map(j => j.xc).sort((p, q) => p - q);
    return [xs.filter(v => v < P.c).pop() ?? P.c - 300, xs.find(v => v > P.c) ?? P.c + 300];
  }
  function gPlanSvg() {
    const rf = model.sys.roof, jb = ROOF.joist.b;
    let g = R4(0, 0, model.W, model.H, 'house');
    for (const j of rf.joists || []) g += SG([j.xc, j.y0], [j.xc, j.y1], 'ln gk-jl');
    for (const j of rf.boilerJ || []) g += SG([j.x0, j.y], [j.x1, j.y], 'ln gk-jl');
    for (const w of model.walls) if (!w.gkl) {
      g += R4(w.x0, w.y0, w.x1, w.y1, 'gk-mw');
      for (const o of w.openings || []) g += w.dir === 'x' ? R4(o.a, w.y0, o.b, w.y1, 'op') : R4(w.x0, o.a, w.x1, o.b, 'op');
    }
    for (const P of G.parts) {
      const R = (a, b, c0, c1, cls) => (P.X ? R4(a, c0, b, c1, cls) : R4(c0, a, c1, b, cls));
      const L_ = (a, b, c, cls) => (P.X ? SG([a, c], [b, c], cls) : SG([c, a], [c, b], cls));
      const c0 = P.c - P.t / 2, c1 = P.c + P.t / 2;
      if (P.top.kind === 'block') { const [lo, hi] = gJoists(P); for (const u of gBlocks(P)) g += R4(lo + jb / 2, u - 25, hi - jb / 2, u + 25, 'gk-wood'); }
      if (P.top.kind === 'plate') g += R(P.s0 - 150, P.s1 + 150, P.c - 50, P.c + 50, 'gk-wood');
      g += R(P.s0, P.s1, c0, c1, 'gk-p');
      for (const s of P.sides) if (s.wet.length) g += L_(P.s0, P.s1, s.sg < 0 ? c0 + 6 : c1 - 6, 'ln gk-wetl');
      for (const o of P.ops) g += R(o.a, o.b, c0 - 1, c1 + 1, 'op');
      g += L_(P.s0, P.s1, P.c + GKL.cut, 'ln gk-cut');
      for (const z of P.zones) g += R(Math.max(P.s0, z.a), Math.min(P.s1, z.b), c0 - 45, c1 + 45, 'gk-keep');
    }
    return g;
  }
  function gPlanDyn(k) {
    let d = '';
    for (const r of model.rooms) {
      const xs = r.poly.map(p => p[0]), ys = r.poly.map(p => p[1]);
      d += txt((Math.min(...xs) + Math.max(...xs)) / 2, (Math.min(...ys) + Math.max(...ys)) / 2, r.name, 'rm');
    }
    // дюбели и трубы — точками постоянного размера на экране; марка — сбоку от перегородки
    const dot = (P, u, r, cls) => `<circle cx="${Math.round(P.X ? u : P.c)}" cy="${Math.round(P.X ? P.c : u)}" r="${(r * k).toFixed(1)}" class="${cls}"/>`;
    // марка — с той стороны перегородки, где дальше до подписи комнаты
    const rc = model.rooms.map(r => { const xs = r.poly.map(p => p[0]), ys = r.poly.map(p => p[1]); return [(Math.min(...xs) + Math.max(...xs)) / 2, (Math.min(...ys) + Math.max(...ys)) / 2]; });
    const far = (x, y) => Math.min(...rc.map(([a, b]) => Math.hypot((a - x) / 2.2, b - y)));
    for (const P of G.parts) {
      for (const c of P.cross) if (!c.along) d += dot(P, c.u, 2.6, `gk-pipe ${c.kind}`);
      for (const u of P.dowels) d += dot(P, u, 1.8, 'gk-dw');
      const m = (P.s0 + P.s1) / 2, off = P.t / 2 + 11 * k;
      const cand = P.X ? [[m, P.c - off, 'middle'], [m, P.c + off, 'middle']] : [[P.c + off, m, 'start'], [P.c - off, m, 'end']];
      const [x, y, an] = cand.reduce((a, b) => (far(b[0], b[1]) > far(a[0], a[1]) + 1 ? b : a));
      d += txt(x, y, P.mark, 'mk', an);
    }
    return d;
  }
  function gElSvg(P) {
    const vs = gSide(P), U = gU(P, vs), z0 = P.z0, zT = P.zTop, zb = z0 + GKL.gapBot, zs1 = zb + P.sheetH;
    const scrB = -FND.xpsTop, xpsB = scrB - FND.xps, jb = ROOF.joist.b, jh = ROOF.joist.h, tp = P.top;
    const RU = (a, b, za, zz, cls) => R4(Math.min(U(a), U(b)), -za, Math.max(U(a), U(b)), -zz, cls);
    const S = P.sides.find(s => s.sg === vs);
    let g = '';
    g += RU(P.s0 - 300, P.s1 + 300, xpsB, scrB, 'gk-xps') + RU(P.s0 - 300, P.s1 + 300, scrB, z0, 'gk-scr');
    for (const z of P.zones) g += RU(Math.max(P.s0, z.a), Math.min(P.s1, z.b), scrB, z0, 'gk-keep');
    for (const c of P.cross) if (!c.along) { const r = c.kind === 'w' ? 13 : 8; g += `<circle cx="${Math.round(U(c.u))}" cy="${-(scrB + r)}" r="${r}" class="gk-pipe ${c.kind}"/>`; }
    // перекрытие
    g += RU(P.s0 - 300, P.s1 + 300, zT, zT + jh, 'gk-ceil');
    if (tp.kind === 'joist') for (const x of tp.joists) g += RU(x - jb / 2, x + jb / 2, zT, zT + jh, 'gk-wood');
    else if (tp.kind === 'block') for (const x of gBlocks(P)) g += RU(x - jb / 2, x + jb / 2, zT, zT + jh, 'gk-wood');
    else if (tp.kind === 'under') g += RU(P.s0, P.s1, zT, zT + jh, 'gk-wood');
    else g += RU(P.s0 - 150, P.s1 + 150, zT, zT + 150, 'gk-wood');
    // листы видимой стороны: ГКЛВ — цветом, плитка — до своей высоты
    // листы через один — чуть темнее: видно, где какой лист и где «Г» у двери
    for (const [i, c] of S.cols.filter(q => q.lay === 2).entries()) {
      g += RU(c.a, c.b, zb, zs1, (c.wet ? 'gk-sh wet' : 'gk-sh') + (i % 2 ? ' alt' : ''));
      if (c.room === 'bath1' || c.room === 'bath2') g += RU(c.a, c.b, zb, Math.min(WZP.tileH, zs1), 'gk-tile');
    }
    // каркас: ПН снизу — кусками между проёмами, сверху — во всю длину; стойки на 15 мм короче; у дверей — UA во всю высоту
    for (const [a, b] of P.pieces) g += RU(a, b, z0, z0 + 40, 'gk-pn');
    g += RU(P.s0, P.s1, zT - 40, zT, 'gk-pn');
    for (const o of P.ops) g += RU(o.a - 40, o.b + 40, o.top, o.top + 40, 'gk-pn') + RU(o.a - 40, o.a, o.top - 150, o.top, 'gk-pn') + RU(o.b, o.b + 40, o.top - 150, o.top, 'gk-pn');
    for (const s of P.studs) {
      if (s.t === 'ua') { g += RU(s.u - 20, s.u + 20, z0, zT, 'gk-ua'); continue; }
      if (s.t === 'short') { const o = P.ops.find(q => s.u > q.a && s.u < q.b); if (o) g += RU(s.u - 25, s.u + 25, o.top + 40, z0 + P.studH, 'gk-st'); continue; }
      g += RU(s.u - 25, s.u + 25, z0, z0 + P.studH, s.extra ? 'gk-st ex' : 'gk-st');
    }
    // закладные из фанеры — внутри каркаса; для прибора с другой стороны — бледнее
    for (const e of P.emb) for (const [h0, h1] of e.strips) g += RU(e.ua, e.ub, Math.max(zb, h0), h1, e.sg === vs ? 'gk-emb' : 'gk-emb back');
    // стыки листов: внешний слой — пунктир, внутренний — точки
    for (const lay of [1, 2]) for (const c of S.cols.filter(q => q.lay === lay)) {
      if (c.a <= P.s0 + 1) continue;
      const o = P.ops.find(q => c.a > q.a && c.a < q.b);
      g += SG([U(c.a), -(o ? o.top : zb)], [U(c.a), -zs1], lay === 2 ? 'ln gk-j2' : 'ln gk-j1');
    }
    for (const o of P.ops) g += RU(o.a, o.b, z0, o.top, 'op') + SG([U(o.a), -z0], [U(o.b), -o.top], 'ln opx') + SG([U(o.a), -o.top], [U(o.b), -z0], 'ln opx');
    for (const b of P.boxes) g += `<circle cx="${Math.round(U(b.u))}" cy="${-Math.round(b.z)}" r="34" class="${b.sg === vs ? 'gk-box' : 'gk-box back'}"/>`;
    for (const d of P.dowels) g += RU(d - 4, d + 4, z0 - 40, z0 + 10, 'gk-dw');
    return g;
  }
  function gMarks(P) {
    const m = [[P.zTop, 'низ балок'], [model.sys.roof.z.ceil, 'потолок']];
    if (P.ops.length) m.push([Math.max(...P.ops.map(o => o.top)), 'верх проёма']);
    if (P.sides.some(s => s.tile) && gSide(P) === P.sides.find(s => s.tile).sg) m.push([WZP.tileH, 'плитка']);
    m.push([0, 'чистый пол'], [P.z0, 'стяжка']);
    m.sort((a, b) => b[0] - a[0]);
    const out = []; let last = -Infinity;
    for (const [z, s] of m.slice().reverse()) { if (z - last < 12 * curK()) continue; last = z; out.push([z, s]); }
    return out;
  }
  function gElDyn(P, k) {
    const vs = gSide(P), U = gU(P, vs), nw = narrow(), ux = P.s0 - (nw ? 10 : 30) * k, xpsB = -FND.xpsTop - FND.xps;
    let d = '';
    for (const [z, s] of gMarks(P)) d += SG([ux, -z], [P.s0, -z], 'ln elm-l') + txt(ux - 4 * k, -z, nw ? s : `${EL(z)} ${s}`, 'el', 'end');
    for (const o of P.ops) {
      const c = (U(o.a) + U(o.b)) / 2;
      d += txt(c, -(o.top / 2) - 7 * k, o.id, 'opn') + txt(c, -(o.top / 2) + 7 * k, `${F(o.b - o.a)} × ${F(o.top - P.z0)}`, 'pl');
    }
    if (lenOn()) {
      // где стойки: от левого края развёртки
      let lastX = -Infinity;
      for (const x of P.studs.map(s => U(s.u)).sort((a, b) => a - b)) {
        if (x - lastX < 11 * k) continue;
        lastX = x;
        d += `<text transform="translate(${Math.round(x)},${Math.round(-xpsB + 40)}) rotate(-90)" text-anchor="end" dominant-baseline="middle" class="t pl">${esc(F(Math.round(x - P.s0)))}</text>`;
      }
      for (const e of P.emb) {
        const [h0, h1] = e.strips[0], w = Math.abs(U(e.ub) - U(e.ua)), s = e.name.split(' — ')[0];
        if (w / k > s.length * 5 + 6 && (h1 - h0) / k > 10) d += txt((U(e.ua) + U(e.ub)) / 2, -(h0 + h1) / 2, s, 'lt');
      }
    }
    d += txt((P.s0 + P.s1) / 2, -(P.zTop + ROOF.joist.h + 14 * k), TOPK[P.top.kind], 'el');
    return d;
  }
  function gBounds(P) {
    const xpsB = -FND.xpsTop - FND.xps;
    return [[P.s0 - 100, -(P.zTop + ROOF.joist.h + 30 * curK() + 100), P.s1 + 300, -xpsB + 700], gMarksPx(P)];
  }
  const gMarksPx = P => { const nw = narrow(); return Math.max(...gMarks(P).map(([z, s]) => (nw ? s : `${EL(z)} ${s}`).length)) * 5.6 + (nw ? 10 : 30) + 12; };
  function gElTables(P) {
    const vs = gSide(P), U = gU(P, vs), rel = u => F(Math.round(U(u) - P.s0));
    const side = s => s.rooms.map(gRoom).join(', ') || '—';
    const studs = P.studs.filter(s => s.t !== 'ua'), ua = P.studs.filter(s => s.t === 'ua');
    let h = `<h2>${P.mark} — ${esc(P.name)}</h2><div class="fp-kv">` +
      `<span>Длина</span><b>${F(P.len)} мм</b><span>Высота каркаса</span><b>${F(P.H)} мм, от стяжки до балок</b><span>Площадь</span><b>${F(P.area, 1)} м²</b>` +
      `<span>Стойки ПС 75</span><b>${F(studs.filter(s => s.t !== 'short').length)} по ${F(P.studH)} мм${studs.some(s => s.t === 'short') ? ` + ${F(studs.filter(s => s.t === 'short').length)} над дверью` : ''}</b>` +
      (ua.length ? `<span>UA 75</span><b>${F(ua.length)} по ${F(P.H)} мм</b>` : '') +
      `<span>Дюбели в стяжку</span><b>${F(P.dowels.length)}${P.glue.length ? `, ${F(P.glue.length)} — на клей` : ''}</b><span>Верх</span><b>${esc(TOPK[P.top.kind])} — ${F(P.top.n)} шт.</b></div>`;
    h += `<p class="fp-muted">${esc(P.top.note)}.</p>`;
    h += table(['Сторона', 'Листы', { t: 'Целых', n: 1 }, { t: '«Г» у двери', n: 1 }, { t: 'Резаных', n: 1 }], P.sides.map(s => {
      const c = s.cols, n = t => c.filter(q => q.kind === t).length;
      return [esc(side(s)) + (s.sg === vs ? '<span class="sub">на развёртке</span>' : ''), (s.wet.length ? 'ГКЛВ' : 'ГКЛ') + ' 2 × 12,5' + (s.tile ? ', плитка' : ''), N(n('full')), N(n('L')), N(n('cut') + n('above'))];
    }));
    h += `<p class="fp-muted">Стойки — от левого края развёртки: ${esc(P.studs.filter(s => s.t !== 'short').map(s => rel(s.u) + (s.t === 'ua' ? ' UA' : '')).sort((a, b) => parseInt(a.replace(/\D/g, '')) - parseInt(b.replace(/\D/g, ''))).join(', '))} мм. Дюбели: ${esc(P.dowels.map(rel).map(v => v).sort((a, b) => parseInt(a.replace(/\D/g, '')) - parseInt(b.replace(/\D/g, ''))).join(', '))} мм.</p>`;
    const span = (a, b) => { const x = [Math.round(U(a) - P.s0), Math.round(U(b) - P.s0)].sort((p, q) => p - q); return `${F(x[0])}…${F(x[1])}`; };
    if (P.zones.length) h += `<p><b>Трубы в стяжке</b>: ${P.zones.map(z => `${span(Math.max(P.s0, z.a), Math.min(P.s1, z.b))} мм — ${[...z.kinds].map(q => (q === 'ufh' ? 'тёплый пол' : 'вода')).join(' и ')}${z.n > 1 ? `, ${z.n} ${plural(z.n, 'труба', 'трубы', 'труб')}` : ''}`).join('; ')} от левого края. Там не сверлить — ПН держат соседние дюбели.</p>`;
    if (P.emb.length) h += '<h2>Закладные</h2>' + table(['Что', 'Сторона', { t: 'От края, мм', n: 1 }, { t: 'Высота от пола, мм', n: 1 }, { t: 'Груз, кг', n: 1 }],
      P.emb.map(e => [esc(e.name), esc(gRoom(e.room)), { v: span(e.ua, e.ub) }, { v: e.strips.map(([a, b]) => `${F(a)}…${F(b)}`).join(', ') }, N(e.kg)]));
    if (P.boxes.length) {
      const KN = { s: 'розетка', s2: 'двойная розетка', a: 'розетка', ws: 'влагозащищённая', sw: 'выключатель', out: 'вывод', lw: 'вывод', th: 'термостат', lan: 'LAN', mon: 'датчик' };
      h += '<h2>Подрозетники для полых стен</h2>' + table(['Что', 'Сторона', { t: 'От края, мм', n: 1 }, { t: 'Высота, мм', n: 1 }], P.boxes.slice().sort((a, b) => U(a.u) - U(b.u)).map(b => [esc(KN[b.k] || b.k), esc(gRoom(b.room)), { v: rel(b.u) }, N(b.z)]));
    }
    return h;
  }
  // ---- узлы ----
  function gNode(title, vb, body, items, cap, big) {
    return `<h3>${esc(title)}</h3><figure class="ms-node gk-node"><svg viewBox="${vb.join(' ')}" role="img" aria-label="${esc(title)}"${big ? ' class="big"' : ''}>${body}</svg>` +
      `<figcaption><ol class="gk-call">${items.map(s => `<li>${esc(s)}</li>`).join('')}</ol>${cap ? `<span>${esc(cap)}</span>` : ''}</figcaption></figure>`;
  }
  const NR = (x0, z0, x1, z1, cls) => `<rect x="${Math.min(x0, x1)}" y="${-Math.max(z0, z1)}" width="${Math.abs(x1 - x0)}" height="${Math.abs(z1 - z0)}" class="${cls}"/>`;
  const NP = (pts, cls, close = false) => `<path d="M${pts.map(([x, z]) => `${Math.round(x * 10) / 10} ${Math.round(-z * 10) / 10}`).join(' L')}${close ? ' Z' : ''}" class="${cls}"/>`;
  const NC = (x, z, n, r = 20) => `<circle cx="${x}" cy="${-z}" r="${r}" class="nd-cn"/><text x="${x}" y="${-z}" text-anchor="middle" dominant-baseline="central" class="nd-cnt"${r > 30 ? ` style="font-size:${Math.round(r * 1.25)}px"` : ''}>${n}</text>`;
  // выноски: [x0, z0, x1, z1] — от номера к детали
  const NL = (ls, big) => `<path d="${ls.map(([x0, z0, x1, z1]) => `M${x0} ${-z0} L${x1} ${-z1}`).join(' ')}" class="nd-ld${big ? ' big' : ''}"/>`;
  function gNodes() {
    const z0 = G.z0, zT = G.zTop, sc = -FND.xpsTop, xb = sc - FND.xps, cut = GKL.cut, zb = z0 + GKL.gapBot, ceil = model.sys.roof.z.ceil, zw = -FND.fin.wood;
    let h = '<h2>Узлы</h2>';
    // 1. низ на стяжке: слева — комната с ламинатом, справа — санузел
    { let g = NR(-430, xb, 430, sc, 'nd-eps');
      g += NP([[-430, sc], [-430, zw], [-62.5, zw], [-62.5, z0], [cut - 2, z0], [cut - 2, z0 - 23], [cut + 2, z0 - 23], [cut + 2, z0], [430, z0], [430, sc]], 'nd-scr', true);
      g += NR(cut - 2, z0 - 23, cut + 2, z0, 'nd-seal');
      g += NR(-37.5, z0, 37.5, z0 + 3, 'nd-tape');
      g += NR(-37.5, z0 + 4, 12.5, 330, 'nd-wool');
      g += NP([[-37.5, z0 + 43], [-37.5, z0 + 3.6], [37.5, z0 + 3.6], [37.5, z0 + 43]], 'nd-pr');
      g += NR(-3, z0 - 40, 3, z0 + 6, 'nd-dw');
      g += NR(-62.5, zb, -50, 330, 'nd-gkl') + NR(-50, zb, -37.5, 330, 'nd-gkl') + NR(37.5, zb, 50, 330, 'nd-gklv') + NR(50, zb, 62.5, 330, 'nd-gklv');
      g += NR(-62.5, z0, -37.5, zb, 'nd-seal') + NR(37.5, z0, 62.5, zb, 'nd-seal');
      g += NR(-430, zw, -72.5, 0, 'nd-lam') + NR(-80, 0, -62.5, 70, 'nd-plinth');
      g += NR(64, z0, 430, 0, 'nd-tile') + NR(64, 0, 76, 330, 'nd-tile');
      g += NP([[430, z0 + 0.5], [63.2, z0 + 0.5], [63.2, 330]], 'nd-wp');
      g += NR(76, 0, 82, 6, 'nd-seal');
      g += NC(-210, 150, 1) + NC(0, -120, 2) + NC(170, -120, 3) + NC(-200, -50, 4) + NC(-210, 260, 5) + NC(210, 260, 6) + NC(300, 90, 7) + NC(-310, 90, 8) + NC(-500, -50, 9) + NC(-500, -135, 10);
      g += NL([[-190, 150, -38, 20], [0, -100, 0, z0 - 42], [155, -105, cut + 2, z0 - 20], [-180, -45, -52, z0 + 4], [-190, 260, -56, 250], [190, 260, 70, 250], [300, 70, 300, z0 + 8], [-310, 70, -310, zw + 6], [-480, -50, -432, -50], [-480, -135, -432, -135]]);
      h += gNode('1. Низ — на стяжке', [-540, -360, 1010, 580], g, [
        'ПН 75 на уплотнительной ленте', `дюбель-гвоздь 6 × 40 по оси ПН, через ≤ ${F(GKL.dowel)} мм, не меньше ${GKL.dowelMin} на профиль; у труб в стяжке — ±${GKL.keep} мм без дюбелей`,
        `нарезной шов стяжки на треть толщины, в ${cut} мм от оси — мимо дюбелей; заполнен герметиком`, `зазор ${GKL.gapBot} мм под листами — герметик`, 'ГКЛ 2 × 12,5 вразбежку',
        'ГКЛВ 2 × 12,5 со стороны санузла; обмазочная гидроизоляция, в углу — лента', 'плитка на клею, в углу — эластичный шов', 'ламинат на подложке: зазор 10 мм у перегородки, плинтус', `стяжка ${F(FND.xpsTop - FND.fin.stone)} мм`, `ЭППС ${FND.xps}`],
        'Разрез поперёк перегородки. Вата 50 мм — в каркасе 75 мм, плотно между стойками. Под ламинат стяжка на 5 мм выше — ступенька уходит под лист.');
    }
    // 2. верх: к балке, примыкание подвижное
    { const zc = ceil, jh = ROOF.joist.h, st = zb + G.sheetH, zs = zT - 330;
      let g = NR(-430, zT, 430, zT + jh, 'nd-wood');
      g += NP([[-430, zT - 1], [430, zT - 1]], 'nd-vb');
      g += NR(-37.5, zT - 4, 37.5, zT - 1, 'nd-tape');
      g += NP([[-37.5, zT - 44], [-37.5, zT - 4.6], [37.5, zT - 4.6], [37.5, zT - 44]], 'nd-pr');
      g += NR(-2.5, zT - 12, 2.5, zT + 45, 'nd-dw');
      g += NR(-37.5, zs, 37.5, zT - GKL.slide - 4, 'nd-stud') + NR(-37.5, zs, 12.5, zT - GKL.slide - 4, 'nd-wool');
      g += NR(-62.5, zs, -50, st, 'nd-gkl') + NR(-50, zs, -37.5, st, 'nd-gkl') + NR(37.5, zs, 50, st, 'nd-gkl') + NR(50, zs, 62.5, st, 'nd-gkl');
      g += NR(-430, zc + 12.5, -64, zT - 1.5, 'nd-pp') + NR(64, zc + 12.5, 430, zT - 1.5, 'nd-pp');
      g += NR(-430, zc, -64, zc + 12.5, 'nd-gkl') + NR(64, zc, 430, zc + 12.5, 'nd-gkl');
      g += NR(-64, zc, -62.5, zc + 12.5, 'nd-seal') + NR(62.5, zc, 64, zc + 12.5, 'nd-seal');
      g += NC(250, zT + 110, 1) + NC(-330, zc - 60, 2) + NC(200, zc - 40, 3) + NC(200, zc - 110, 4) + NC(0, zc - 170, 5) + NC(-200, zc - 140, 6) + NC(330, zc - 60, 7) + NC(-200, zc - 60, 8);
      g += NL([[-330, zc - 40, -330, zT - 2], [182, zc - 30, 37, zT - 2.5], [182, zc - 110, 38, zT - 30], [-182, zc - 140, -56, st - 40], [330, zc - 40, 330, zc + 5], [-182, zc - 55, -63.5, zc + 6]]);
      h += gNode('2. Верх — к перекрытию', [-470, -(zT + jh + 30), 940, jh + 30 + 350], g, [
        'балка перекрытия; вдоль балок — бобышка между ними', 'пароизоляция потолка — сплошная, перегородку ставят на неё', 'уплотнительная лента',
        'ПН 75 — саморезами в каждую балку или бобышку', `стойка на ${GKL.slide} мм короче — к верхнему ПН не крепится`, `листы — на ${GKL.slide} мм ниже балки, в верхний ПН шурупы не ставить`,
        'натяжной потолок — профиль к перегородке саморезами в оба листа, после покраски стен', 'полотно на 60 мм ниже балок: прогиб перекрытия ему не мешает'],
        'Деревянное перекрытие прогибается больше 10 мм — поэтому примыкание подвижное (Кнауф, п. 3.5): балки опускаются, перегородку не давят.');
    }
    // 3. примыкание к каменной стене — разрез в плане
    { let g = NR(-300, -200, 0, 200, 'nd-blk') + NR(0, -200, 15, 200, 'nd-plaster');
      g += NR(15, -37.5, 18, 37.5, 'nd-tape');
      const C = x => NP([[x + 50, 37.5], [x, 37.5], [x, -37.5], [x + 50, -37.5]], 'nd-pr');
      g += NR(20, -37.5, 760, 12.5, 'nd-wool') + C(18) + C(575);
      g += NR(-45, -3, 40, 3, 'nd-dw');
      g += NR(20, 37.5, 760, 50, 'nd-gkl') + NR(20, 50, 760, 62.5, 'nd-gkl') + NR(20, -50, 760, -37.5, 'nd-gkl') + NR(20, -62.5, 760, -50, 'nd-gkl');
      g += NR(15, 37.5, 20, 62.5, 'nd-seal') + NR(15, -62.5, 20, -37.5, 'nd-seal');
      g += NC(-150, 0, 1) + NC(90, -150, 2) + NC(230, -150, 3) + NC(330, 150, 4) + NC(120, 150, 5) + NC(420, -12, 6) + NC(620, 150, 7);
      g += NL([[72, -138, 16.5, -25], [212, -138, 45, -37.5], [330, 130, 330, 57], [102, 138, 18, 57], [620, 130, 600, 38]]);
      h += gNode('3. Примыкание к стене — разрез в плане', [-330, -230, 1120, 460], g, [
        'стена со штукатуркой', 'уплотнительная лента под крайней стойкой', `крайняя стойка ПС 75 — дюбелями 6 × 40 через ≤ ${F(GKL.dowel)} мм, не меньше ${GKL.dowelMin}`,
        'ГКЛ 2 × 12,5: стыки слоёв — со сдвигом на шаг стоек', 'у стены — разделительная лента и шпаклёвка, без жёсткой связи', 'минвата 50 мм', `следующая стойка — через ${GKL.step} мм`],
        'Вид сверху. К перегородке ГКЛ — так же, саморезами в её стойку; угол двух перегородок — стойка к стойке.');
    }
    // 4. дверной проём: UA, перемычка, лист «Г». Стойки — через 600 от начала перегородки, проём 800 — между ними
    { const a = 100, b = 900, top = 2100, st = zb + G.sheetH, sh = G.studH;
      let g = NR(-760, -60, 1960, z0, 'nd-scr') + NR(-760, zT, 1960, zT + 200, 'nd-wood');
      g += NR(a - 40, z0, a, zT, 'nd-ua') + NR(b, z0, b + 40, zT, 'nd-ua');
      g += NR(a - 90, z0, a - 40, z0 + 50, 'nd-ua') + NR(b + 40, z0, b + 90, z0 + 50, 'nd-ua') + NR(a - 90, zT - 50, a - 40, zT, 'nd-ua') + NR(b + 40, zT - 50, b + 90, zT, 'nd-ua');
      g += NR(a - 40, top, b + 40, top + 40, 'nd-hdr') + NR(a - 40, top - 150, a, top, 'nd-hdr') + NR(b, top - 150, b + 40, top, 'nd-hdr');
      for (const x of [-600, 0, 1200, 1800]) g += NR(x - 25, z0, x + 25, z0 + sh, 'nd-st2');
      g += NR(575, top + 40, 625, z0 + sh, 'nd-st2');
      g += NR(a, z0, b, top, 'nd-door');
      g += NP([[-600, zb], [a, zb], [a, top], [600, top], [600, st], [-600, st]], 'nd-sheet', true) + NP([[600, top], [b, top], [b, zb], [1800, zb], [1800, st], [600, st]], 'nd-sheet', true);
      g += `<path d="M${a} ${-(top + 230)} H600 M600 ${-(top + 230)} H${b} M${a} ${-(top + 190)} V${-(top + 270)} M600 ${-(top + 190)} V${-(top + 270)} M${b} ${-(top + 190)} V${-(top + 270)}" class="nd-dim"/>`;
      g += `<text x="${(a + 600) / 2}" y="${-(top + 280)}" text-anchor="middle" class="nd-t big">${F(600 - a)}</text><text x="${(600 + b) / 2}" y="${-(top + 280)}" text-anchor="middle" class="nd-t big">${F(b - 600)}</text>`;
      g += NC(-300, 1250, 1, 60) + NC(350, top + 560, 2, 60) + NC(900, top + 560, 3, 60) + NC(-300, 2450, 4, 60) + NC(500, 1050, 5, 60) + NC(1500, 1450, 6, 60);
      g += NL([[-240, 1250, a - 40, 1250], [350, top + 500, 350, top + 42], [840, top + 560, 627, top + 560], [1440, 1450, 1227, 1450]], true);
      h += gNode('4. Дверной проём', [-800, -(zT + 240), 2800, zT + 240 + 110], g, [
        'UA 75 во всю высоту — уголками к стяжке и к балке; коробку двери крепят к нему', 'перемычка из ПН: концы надрезаны и загнуты вниз, прикручены к UA',
        'короткая стойка над проёмом — под стык листов', `лист «Г»: стык не на стойке проёма — над проёмом, не ближе ${GKL.jamb} мм к краю`, 'проём под коробку: полотно + 2 × (коробка + зазор под пену)',
        `обычная стойка — через ${GKL.step} мм от начала перегородки`],
        `По табл. 25 Кнауф: до 885 мм ширины на UA 75 — полотно до ${GKL.uaMax} кг. Пунктир — стыки наружного слоя; внутренний — так же, со сдвигом на 600.`, true);
    }
    return h;
  }
  function gTables() {
    const T = G.T, Fl = fd.gkl.floor;
    let h = '<h2>Перегородки ГКЛ</h2>' + table(['Марка', 'Между', { t: 'Длина, мм', n: 1 }, { t: 'м²', n: 1 }, 'Обшивка', { t: 'Стойки', n: 1 }, { t: 'Дюбели', n: 1 }, 'Верх'], G.parts.map(P => [
      `<b>${P.mark}</b>`, esc(P.name), N(P.len), N(P.area, 1),
      esc(P.sides.map(s => `${s.wet.length ? 'ГКЛВ' : 'ГКЛ'}${s.tile ? ' + плитка' : ''}`).join(' / ')),
      { v: `${F(P.studs.filter(s => s.t !== 'ua').length)}${P.studs.some(s => s.t === 'ua') ? `<span class="sub">+ ${F(P.studs.filter(s => s.t === 'ua').length)} UA</span>` : ''}` },
      { v: `${F(P.dowels.length)}${P.zones.length ? `<span class="sub">${F(P.zones.length)} ${P.zones.length === 1 ? 'зона' : P.zones.length < 5 ? 'зоны' : 'зон'} у труб</span>` : ''}` },
      esc(TOPK[P.top.kind])]));
    h += `<p class="fp-muted">Номера — с севера на юг, с запада на восток, как на плане. Каждая — два слоя ГКЛ 12,5 мм с каждой стороны на ПС 75 через ${GKL.step} мм, вата 50 мм: ${GKL.t} мм, ~${GKL.kg} кг/м², Rw ≈ ${GKL.rw} дБ. Стена между санузлами — ${FBS.bmT} мм: два каркаса ПС 75 вплотную, вата в оба, внутри — стояк Ø110 в шумоизоляции; люк 300 × 400 напротив ревизии — со стороны душевой. Развёртка каждой — в «Развёртки стен», в списке стен — после каменных.</p>`;
    h += '<h2>Что купить</h2>' + table(['Что', { t: 'Сколько', n: 1 }, 'Где'], [
      ['Профиль ПС 75 × 50, 3 м', N(T.studPcs), `стойки ${F(T.studs)} шт. и короткие над дверями ${F(T.shortL / 1000, 1)} м, +5 %`],
      ['Профиль ПН 75 × 40, 3 м', N(T.guidePcs), `низ, верх и перемычки — ${F(T.guideL, 1)} м, +5 %`],
      ['Профиль UA 75, 3 м, с уголками', N(T.ua), 'стойки дверных проёмов'],
      ['ГКЛ 12,5 мм, 1200 × 3000', N(T.sheets), `по раскладке, +5 %; ${F(T.Lsheets)} листов у дверей — «Г»`],
      ['ГКЛВ 12,5 мм, 1200 × 3000', N(T.sheetsW), 'стороны санузлов и котельной'],
      ['Минвата 50 мм', { v: `${F(T.wool, 1)} м²` }, 'в каркас'],
      ['Шурупы TN 25 / TN 35', { v: `${F(T.tn25)} / ${F(T.tn35)}` }, 'первый / второй слой'],
      ['Дюбель-гвозди 6 × 40', N(T.dowelsF + T.wallFix), `в стяжку ${F(T.dowelsF)}, в стены ${F(T.wallFix)}`],
      ['Саморезы по дереву', N(T.topFix), 'верхний ПН к балкам, бобышкам, брусу'],
      ['Лента уплотнительная', { v: `${F(T.tape)} м` }, 'под ПН и крайние стойки'],
      ['Шпаклёвка для швов / лента', { v: `${F(T.fug)} кг / ${F(T.arm)} м` }, '~1 кг и 1,5 м на м²'],
      ...(T.blocks ? [[`Бобышки ${ROOF.joist.b} × ${ROOF.joist.h}`, N(T.blocks), `${F(T.blockV, 2)} м³ — вдоль балок, ставят с перекрытием`]] : []),
      ...(T.plate.length ? [['Брус обвязки 100 × 150', { v: T.plate.map(l => F(l)).join(', ') + ' мм' }, 'над котельной — под стенку свода']] : []),
      ['Фанера 18 мм', { v: `${F(T.boardA, 1)} м²` }, 'закладные'],
      ['Подрозетники для полых стен', N(T.boxes), 'точки электрики и слаботочки']]);
    h += `<h2>Пол под перегородками</h2><p>Самая тяжёлая — ${Fl.worst.mark}, ${F(Fl.qk, 2)} кН/м, расчётная ${F(Fl.qd, 2)}. Стяжка ${F(Fl.h)} мм на ЭППС как балка на упругом основании — даже когда нарезной шов рядом треснет насквозь: изгиб ${F(Fl.sig, 2)} МПа при ${F(Fl.R, 2)} (${F(Fl.use * 100)} %), на ЭППС ${F(Fl.p, 1)} кПа при ~${Fl.pR}. <b class="${Fl.ok ? 'ok' : 'bad'}">${Fl.ok ? 'Проходит' : 'Не проходит'}</b> — полос в подбетонке не нужно.</p>`;
    h += gNodes();
    return h;
  }
  // ---- развёртка стены ----
  function elGeo() {
    const R = runOf(wall), Lmax = R.dir === 'x' ? model.W : model.H;
    const U = v => (R.flip ? Lmax - v : v), k0 = R.wy[0].k;
    // по длине — от крайнего блока до крайнего; наружные — во всю длину фасада, с торцами соседних стен
    const ps = R.rows.flatMap(rw => rw.wy[k0].pieces);
    const xr = R.kind === 'outer' ? [0, Lmax] : [Math.min(...ps.map(p => p.a)), Math.max(...ps.map(p => p.b))];
    const u0 = Math.min(U(xr[0]), U(xr[1])), u1 = Math.max(U(xr[0]), U(xr[1]));
    return { R, U, Lmax, G: gableOf(wall), k0, u0, u1 };
  }
  function elSvg() {
    { const P = gPart(); if (P) return gElSvg(P); }
    const { R, U, Lmax, G, k0, u0, u1 } = elGeo(), rf = model.sys.roof;
    let g = '';
    // пояс по ФБС и кладка
    g += R4(u0, -fd.z.beltTop, u1, -fd.z.beltBot, 'belt');
    for (const rw of R.rows) {
      // торцы блоков соседней стены в углах — в рядах, где эта стена угол не проходит
      if (R.kind === 'outer') {
        const ps = rw.wy[k0].pieces, lo = Math.min(...ps.map(p => p.a)), hi = Math.max(...ps.map(p => p.b));
        for (const [a, b] of [[0, lo], [hi, Lmax]]) if (b - a > 1) {
          const ua = Math.min(U(a), U(b)), ub = Math.max(U(a), U(b));
          let x = ua;
          for (const w of M.ws) { const xe = Math.min(ub, x + w); g += R4(x, -rw.zb, xe, -(rw.zb + rw.h), 'blk end'); x = xe; }
        }
      }
    }
    for (const rw of R.rows) for (const p of rw.wy[k0].pieces) {
      const a = Math.min(U(p.a), U(p.b)), b = Math.max(U(p.a), U(p.b));
      if (p.t === 'n') {
        // блок с вырезом сверху под перемычку или подоконник
        const pts = [[a, -p.z0]], top = -(p.z0 + rw.h);
        const ns = p.notch.map(([n0, n1, h]) => [Math.min(U(n0), U(n1)), Math.max(U(n0), U(n1)), h]).sort((m, n) => m[0] - n[0]);
        let x = a;
        pts.push([a, top]);
        for (const [n0, n1, h] of ns) { pts.push([n0, top], [n0, -(p.z0 + h)], [n1, -(p.z0 + h)], [n1, top]); x = n1; }
        pts.push([b, top], [b, -p.z0]);
        void x;
        g += PG(pts, 'blk cut');
      } else g += R4(a, -p.z0, b, -(p.z0 + p.h), PCLS[p.t]);
    }
    // проёмы и перемычки
    for (const o of R.ops) {
      const a = Math.min(U(o.a), U(o.b)), b = Math.max(U(o.a), U(o.b));
      g += R4(a, -o.zLo, b, -o.zHi, 'op') + SG([a, -o.zLo], [b, -o.zHi], 'ln opx') + SG([a, -o.zHi], [b, -o.zLo], 'ln opx');
      const la = Math.min(U(o.a - o.e), U(o.b + o.e)), lb = Math.max(U(o.a - o.e), U(o.b + o.e));
      g += R4(la, -o.zHi, lb, -(o.zHi + MS.lintH), 'lint');
    }
    // армирование Ø8: ряды 1 и 5, под окнами
    {
      for (const ri of M.rebar.rows) { const rw = R.rows.find(q => q.i === ri); if (rw) g += SG([u0, -rw.zt], [u1, -rw.zt], 'ln rebar'); }
      for (const o of R.ops.filter(q => q.kind === 'win')) {
        const zl = Math.max(...R.rows.filter(q => q.zt <= o.zLo + 0.5).map(q => q.zt));
        if (Number.isFinite(zl)) { const a = Math.max(u0, Math.min(U(o.a), U(o.b)) - 900), b = Math.min(u1, Math.max(U(o.a), U(o.b)) + 900); g += SG([a, -zl], [b, -zl], 'ln rebar'); }
      }
    }
    // верхний пояс и фронтон: хомуты — по тому же списку, что и в ведомости: над проёмами и по 250 за края — через
    // 150 (пояс там балка), над глухой кладкой — через 400; в углах наружных стен — хомуты соседней стены
    {
      g += R4(u0, -rf.z.masonry, u1, -rf.z.top, 'belt');
      const st = ((model.sys.est.top || {}).stir || []).find(s => s.id === wall), zt = rf.z.top - TOPB.cover, zb = rf.z.masonry + TOPB.cover;
      for (const p of (st ? st.pos : [])) g += SG([U(p.x), -zb], [U(p.x), -zt], p.op ? 'ln stir op' : 'ln stir');
      g += SG([u0 + 25, -zt], [u1 - 25, -zt], 'ln bar10') + SG([u0 + 25, -zb], [u1 - 25, -zb], 'ln bar10');
    }
    if (G) {
      const GU = v => (R.flip ? Lmax - v : v);
      const gk = G.rows[0] ? Object.keys(G.rows[0].wy)[0] : 'o';
      for (const rw of G.rows) for (const p of (rw.wy[gk] || { pieces: [] }).pieces) {
        const a = Math.min(GU(p.a), GU(p.b)), b = Math.max(GU(p.a), GU(p.b));
        if (p.t === 'd' && p.poly) g += PG(p.poly.map(([u, zz]) => [GU(u), -zz]), PCLS.d);
        else g += R4(a, -p.z0, b, -(p.z0 + p.h), PCLS[p.t]);
      }
      for (const l of G.lints || []) g += R4(Math.min(GU(l.a), GU(l.b)), -l.z0, Math.max(GU(l.a), GU(l.b)), -l.z1, 'lint');
      // Ø8 в штробе — каждый третий ряд фронтона
      for (const rw of G.rows.filter(q => q.i % 3 === 0 && q.hi)) g += SG([Math.min(GU(rw.hi[0]), GU(rw.hi[1])), -rw.zt], [Math.max(GU(rw.hi[0]), GU(rw.hi[1])), -rw.zt], 'ln rebar');
      // контур ската поверх: что выше — срезается
      const poly = G.poly.map(([u, zz]) => [GU(u), -zz]);
      const big = [[Math.min(...poly.map(p => p[0])) - 50, -(G.zBase)], ...poly, [Math.max(...poly.map(p => p[0])) + 50, -(G.zBase)], [Math.max(...poly.map(p => p[0])) + 50, -(G.apex + 400)], [Math.min(...poly.map(p => p[0])) - 50, -(G.apex + 400)]];
      g += PG(big, 'sky') + `<polyline points="${poly.map(p => P(p)).join(' ')}" class="ln slope"/>`;
      for (const hh of G.holes) {
        if (hh.t === 'lint') continue;
        // гнездо над пяткой: прогон в торец, зазор вокруг — минвата, сверху — по контуру ската
        if (hh.t === 'slot') {
          const pl = msClip([[hh.a, hh.z0], [hh.b, hh.z0], [hh.b, hh.z1], [hh.a, hh.z1]], G.poly);
          if (pl && pl.length > 2) g += PG(pl.map(([u, zz]) => [GU(u), -zz]), 'woolf');
          for (const q of hh.pur) g += R4(Math.min(GU(q.y0), GU(q.y1)), -q.z0, Math.max(GU(q.y0), GU(q.y1)), -q.z1, 'purw');
          continue;
        }
        const a = Math.min(GU(hh.a), GU(hh.b)), b = Math.max(GU(hh.a), GU(hh.b)); g += R4(a, -hh.z0, b, -Math.min(hh.t === 'pad' ? hh.top : hh.z1, G.apex), hh.t === 'pad' ? 'pad' : 'op');
      }
    }
    return g;
  }
  // отметки слева от развёртки: верх пояса, ряды, верхний пояс; близкие — через одну
  function elMarks(R) {
    const rf = model.sys.roof, k = curK();
    const marks = R.rows.map(q => [q.zt, `ряд ${q.i}`]);
    marks.unshift([R.rows[0].zb - MS.M1, 'пояс']);
    marks.push([rf.z.top, 'верхний пояс']);
    const out = []; let lastY = Infinity;
    for (const [zz, s] of marks) { if (Math.abs(-zz - lastY) < 12 * k) continue; lastY = -zz; out.push([zz, s]); }
    return out;
  }
  const marksPx = R => { const nw = narrow(); return Math.max(...elMarks(R).map(([zz, s]) => (nw ? s : `${EL(zz)} ${s}`).length)) * 5.6 + (nw ? 10 : 30) + 12; };
  function elDyn(k) {
    { const P = gPart(); if (P) return gElDyn(P, k); }
    const { R, U, Lmax, G, k0, u0 } = elGeo();
    let d = '';
    // отметки рядов слева
    const nw = narrow(), ux = u0 - (nw ? 10 : 30) * k;
    for (const [zz, s] of elMarks(R)) {
      d += SG([ux, -zz], [u0, -zz], 'ln elm-l') + txt(ux - 4 * k, -zz, nw ? s : `${EL(zz)} ${s}`, 'el', 'end');
    }
    // длины резаных блоков и подписи проёмов
    if (lenOn()) for (const rw of R.rows) for (const p of rw.wy[k0].pieces) {
      if (p.t === 'f') continue;
      const a = Math.min(U(p.a), U(p.b)), b = Math.max(U(p.a), U(p.b)), L = b - a;
      const s = p.t === 'hc' ? `${F(L)}↕${F(p.h)}` : F(L);
      if (L / k < s.length * 5.4 + 4 || p.h / k < 11) continue;
      d += txt((a + b) / 2, -(p.z0 + p.h / 2), s, 'pl');
    }
    for (const o of R.ops) {
      const a = Math.min(U(o.a), U(o.b)), b = Math.max(U(o.a), U(o.b));
      d += txt((a + b) / 2, -(o.zLo + o.zHi) / 2 - 7 * k, opName(o), 'opn') + txt((a + b) / 2, -(o.zLo + o.zHi) / 2 + 7 * k, `${F(o.b - o.a)} × ${F(o.zHi - o.zLo)}`, 'pl');
      d += txt((a + b) / 2, -(o.zHi + MS.lintH / 2), `${o.lint.mark} × ${o.lint.n}`, 'lt');
    }
    if (G) d += txt((G.u0 + G.u1) / 2, -(G.zBase + 150), 'фронтон', 'opn');
    void Lmax;
    return d;
  }
  // ---- вид ----
  // границы чертежа в мм и поле слева в пикселях — под подписи рядов
  function bounds() {
    if (mode === 'rows' || mode === 'gkl') return [[-500, -500, model.W + 500, model.H + 500], 0];
    { const P = gPart(); if (P) return gBounds(P); }
    const { R, G, u0, u1 } = elGeo();
    const zTop = G ? G.apex + 200 : model.sys.roof.z.top + 250;
    return [[u0 - 100, -zTop, u1 + 300, -(fd.z.beltBot - 150)], marksPx(R)];
  }
  let kNow = 10;
  const curK = () => kNow;
  function defaultView() {
    const [sw, sh] = stageSize(), wpx = Math.max(200, sw), hpx = Math.max(200, sh);
    let [[x0, y0, x1, y1], pad] = bounds();
    // поле под подписи зависит от масштаба (подписи прореживаются) — две итерации хватает
    let k = 10;
    for (let it = 0; it < 2; it++) {
      k = Math.max((x1 - x0) / Math.max(80, wpx - 20 - pad), (y1 - y0) / (hpx - 20));
      kNow = k; if (mode === 'el') pad = bounds()[1];
    }
    const cx = (x0 - pad * k + x1) / 2, cy = (y0 + y1) / 2;
    return [cx - wpx * k / 2, cy - hpx * k / 2, wpx * k, hpx * k];
  }
  function renderPlan(reset = true) {
    root.dataset.drawing = mode;
    root.classList.toggle('rp-nosvg', NOSVG.includes(mode));
    by('msRowL').hidden = mode !== 'rows';
    by('msWallL').hidden = mode !== 'el';
    let s = '<rect x="-40000" y="-40000" width="100000" height="100000" class="bg"/>';
    if (mode === 'rows') s += rowsSvg();
    else if (mode === 'el') s += elSvg();
    else if (mode === 'gkl') s += gPlanSvg();
    baseG.innerHTML = s;
    if (reset) view = defaultView();
    applyView();
    by('msCaption').textContent = caption();
    const gP = mode === 'el' ? gPart() : null;
    by('msLegend').innerHTML = mode === 'gkl' ? '<span><i class="lg sw gkp"></i>перегородка ГКЛ</span><span><i class="lg wetl"></i>сторона ГКЛВ</span><span><i class="lg sw gkwood"></i>бобышки, брус обвязки</span><span><i class="lg sw gkkeep"></i>трубы в стяжке — без дюбелей</span><span><i class="lg gkdw"></i>дюбель</span><span><i class="lg cutl"></i>нарезной шов стяжки</span><span><i class="lg jl"></i>балки перекрытия</span>'
      : gP ? '<span><i class="lg sw gkst"></i>ПС и ПН</span><span><i class="lg sw gkua"></i>UA у двери</span><span><i class="lg sw gkemb"></i>закладная из фанеры</span><span><i class="lg sw gkwet"></i>ГКЛВ</span><span><i class="lg sw gktile"></i>плитка</span><span><i class="lg sw gkkeep"></i>трубы в стяжке — без дюбелей</span><span><i class="lg j2"></i>стык наружного слоя</span><span><i class="lg j1"></i>внутреннего</span><span><i class="lg gkbox"></i>подрозетник</span>'
      : '<span><i class="lg sw blk"></i>целый блок</span><span><i class="lg sw cut"></i>резаный по длине или с вырезом</span><span><i class="lg sw strip"></i>распилен по высоте</span><span><i class="lg sw lint"></i>перемычка, пояс</span>' +
      (mode === 'el' && gableOf(wall) ? '<span><i class="lg sw purw"></i>прогон в гнезде над пяткой</span><span><i class="lg sw woolf"></i>зазор 20 мм — минвата</span>' : '') +
      (mode === 'el' ? `<span><i class="lg rebarl"></i>Ø8 в штробе</span><span><i class="lg stirl"></i>хомуты пояса: над проёмами шаг до ${TOPB.s}, иначе до ${TOPB.s0}</span>` : '') + (mode === 'rows' && rowTies().length ? '<span><i class="lg sw tie"></i>связь в шве</span>' : '') + (M.slivers.length ? '<span><i class="lg sw sliver"></i>узкая щель</span>' : '');
    renderSide();
    renderTables();
  }
  function caption() {
    if (mode === 'rows') {
      const rw = M.rowsW.find(q => q.i === row);
      const par = row % 2 ? 'Углы проходят северная и южная стены.' : 'Углы проходят западная и восточная стены.';
      return `${rw ? `Стены: ${EL(rw.zb)} … ${EL(rw.zt)}${rw.cut ? ' — доборный, блоки распилить по высоте' : row === 1 ? ` — на раствор ${MS.M1} мм` : ''}. ` : ''}${par}`;
    }
    if (mode === 'el' && gPart()) { const P = gPart(), S = P.sides.find(s => s.sg === gSide(P)); return `${P.mark} — каркас ГКЛ, вид из помещения «${S.rooms.map(gRoom).join(', ')}», как стоя в нём. Снизу — стяжка и трубы в ней, сверху — перекрытие; цифры снизу — стойки от левого края, мм.`; }
    if (mode === 'el') { const R = runOf(wall); return `${R.name} стена — вид ${R.view}. Цифры — длины резаных блоков, «↕» — высота.`; }
    if (mode === 'gkl') return `План перегородок ГКЛ: ${G.parts.length} шт., ${F(G.T.area, 1)} м². Красным — переходы труб в стяжке, там ±${GKL.keep} мм без дюбелей; пунктир — нарезной шов стяжки в ${GKL.cut} мм от оси.`;
    return '';
  }
  function applyView() {
    svg.setAttribute('viewBox', view.join(' '));
    const [rw, rh] = stageSize();
    const k = rw > 0 && rh > 0 ? Math.max(view[2] / rw, view[3] / rh) : view[2] / 1000;
    kNow = k;
    const q = v => (v * k).toFixed(2);
    const S = '.ms-svg ';
    styleEl.textContent = `${S}.blk,${S}.lint,${S}.belt,${S}.op,${S}.pad,${S}.purw,${S}.sliver{stroke-width:${q(0.8)}px}${S}.ln{stroke-width:${q(1)}px}${S}.rebar{stroke-width:${q(2)}px;stroke-dasharray:${q(7)} ${q(4)}}${S}.stir{stroke-width:${q(0.6)}px}${S}.stir.op{stroke-width:${q(0.9)}px}${S}.bar10{stroke-width:${q(1.2)}px}` +
      `${S}.gk-p,${S}.gk-mw,${S}.gk-wood,${S}.gk-emb,${S}.gk-box,${S}.gk-ghost{stroke-width:${q(0.8)}px}${S}.gk-ghost{stroke-dasharray:${q(4)} ${q(3)}}${S}.gk-j2{stroke-width:${q(2)}px;stroke-dasharray:${q(7)} ${q(4)}}${S}.gk-j1{stroke-width:${q(1.6)}px;stroke-dasharray:${q(1.6)} ${q(3)}}${S}.gk-jl{stroke-width:${q(0.7)}px}${S}.gk-cut{stroke-width:${q(1.1)}px;stroke-dasharray:${q(5)} ${q(3)}}${S}.gk-wetl{stroke-width:${q(2)}px}${S}.t.rm{font-size:${q(10)}px}${S}.t.mk{font-size:${q(11)}px}` +
      `${S}.slope{stroke-width:${q(1.6)}px}${S}.opx{stroke-width:${q(0.6)}px}${S}.t{font-size:${q(10)}px;stroke-width:${q(3)}px}${S}.t.pl{font-size:${q(9)}px}${S}.t.el{font-size:${q(9.5)}px}${S}.t.opn{font-size:${q(11)}px}${S}.t.lt{font-size:${q(8.5)}px}`;
    dynG.innerHTML = mode === 'rows' ? rowsDyn(k) : mode === 'el' ? elDyn(k) : mode === 'gkl' ? gPlanDyn(k) : '';
  }
  // ---- таблицы ----
  const table = (heads, rows) => '<div class="fp-tw"><table class="fp-t"><thead><tr>' + heads.map(h => `<th${h.n ? ' class="n"' : ''}>${h.t ?? h}</th>`).join('') + '</tr></thead><tbody>' +
    rows.map(r => '<tr>' + r.map(c => (c && typeof c === 'object' ? `<td class="n">${c.v}</td>` : `<td>${c}</td>`)).join('') + '</tr>').join('') + '</tbody></table></div>';
  const N = (v, d = 0) => ({ v: F(v, d) });
  const BNAME = w => `600×300×${w}`;
  const bvol = b => b.buy * MS.L * MS.H * b.w / 1e9;   // сколько купить, м³
  const estPcs = () => {
    const m = model.sys.est.masonry, o = {};
    for (const r of m) o[r.th] = (o[r.th] || 0) + r.pcs;
    return o;
  };
  function rowNotes(rw, kind) {
    const n = [];
    if (rw.i === 1) n.push(`на раствор ${MS.M1} мм по гидроизоляции`);
    if (M.rebar.rows.includes(rw.i)) n.push('Ø8 в штробе ×2');
    if (rw.cut) n.push(`доборный: блоки распилить на ${F(rw.h)} мм`);
    return n.join('; ');
  }
  function matHtml() {
    const ep = estPcs();
    let h = '<h2>Блоки по порядовке</h2>' + table(['Блок', { t: 'Целых', n: 1 }, { t: 'Резаных', n: 1 }, { t: 'Добор по высоте', n: 1 }, { t: 'Нужно', n: 1 }, { t: 'Купить +3 %', n: 1 }, { t: 'м³', n: 1 }],
      M.blocks.map(b => [BNAME(b.w), N(b.full), N(b.cutL), N(b.cutH), N(b.need), { v: `<b>${F(b.buy)}</b>` }, N(bvol(b), 1)]));
    h += `<p class="fp-muted">Резаные блоки разложены по целым: обрезок от одного идёт на другой, если хватает длины. Для сравнения, расчёт по объёму с запасом 5 % даёт следующие количества: ${Object.entries(ep).filter(([, v]) => v).map(([w, v]) => `${BNAME(w)} — ${F(v)} шт`).join(', ')}.</p>`;
    if (M.gables && M.gables.length) {
      h += '<h2>Фронтоны — в том числе</h2>' + table(['Фронтон', 'Блок', { t: 'Рядов', n: 1 }, { t: 'Целых', n: 1 }, { t: 'Косых по скату', n: 1 }, { t: 'Резаных', n: 1 }, { t: 'Добор по высоте', n: 1 }],
        M.gables.map(G => [esc(G.name), BNAME(G.th), N(G.n.rows), N(G.n.full), N(G.n.d), N(G.n.c), N(G.n.hc)]));
      h += `<p class="fp-muted">Фронтоны уже входят в блоки выше. Кладка — на развёртках западной, восточной и несущей у кухни стен: косые блоки режут по шаблону уклона, Ø8 — в каждом третьем ряду, над дверцей чердака — монолитная перемычка заодно с пяткой. Над каждой пяткой — гнездо под прогон: его ширина и по ${MS.purGap} мм с боков, до верха фронтона; блоки по бокам подрезают по гнезду, пустот не оставляют. Зазоры вокруг прогона — минвата, снаружи — лента ПСУЛ, изнутри — пароизоляционная; узел — в «Кровля → Фронтоны».</p>`;
    }
    h += '<h2>Ряды наружных и несущих стен</h2>' + table(['Ряд', { t: 'Низ', n: 1 }, { t: 'Верх', n: 1 }, { t: 'Высота', n: 1 }, 'Что в ряду'], M.rowsW.map(rw => [`${rw.i}`, { v: EL(rw.zb) }, { v: EL(rw.zt) }, N(rw.h), esc(rowNotes(rw, 'wall'))]));
    { const lr = M.rowsW[M.rowsW.length - 1], rf = model.sys.roof;
      h += `<p class="fp-muted">Над последним, ${F(M.rowsW.length)}-м рядом — верхний пояс ${F(rf.z.top - rf.z.masonry)} мм до ${EL(rf.z.top)}, Мауэрлат и балки; потолок комнат — ${EL(rf.z.ceil)}, от чистого пола до потолка ${F(rf.z.ceil / 1000, 2)} м. ${lr.cut ? (Math.abs(2 * lr.h + MS.kerf - MS.H) < 2 ? 'Доборный ряд — ровно в полблока: каждый блок пилится пополам (147 + пропил 5 + 147), обе половины идут в дело, обрезков нет.' : `Вместо распила доборного ряда можно поднять пояс на ${F(lr.h)} мм — бетона больше, зато без пиления.`) : 'Доборного ряда нет: высота стен подобрана под целые блоки.'}</p>`; }
    h += `<h2>Перегородки</h2><p>Перегородки — каркасные ГКЛ, ${G.parts.length} шт., ${F(G.T.area, 1)} м²: в кладке их нет. План, развёртки каркаса, что купить и узлы — во вкладке «Перегородки ГКЛ».</p>`;
    if (M.tieCount) {
      const tb = M.ties.filter(t => t.run === 'XW' || t.run === 'LW');
      h += '<h2>Связи на примыканиях</h2>' + table(['Где', { t: 'Примыканий', n: 1 }, 'Ряды', { t: 'Пластин', n: 1 }], [
        ['Несущие к наружным стенам, по две в шов', N(sum(tb.map(t => t.ends.length))), esc((tb[0] || { rows: [] }).rows.join(', ')), N(M.tieBear)],
        ['<b>Всего</b>', '', '', { v: `<b>${F(M.tieCount)}</b>` }]]);
      h += '<p class="fp-muted">Пластина — оцинкованная перфорированная, ~300 мм, половина в шов одного блока, половина — другого; под неё штроборезом паз 2–3 мм, чтобы шов на клей-пене не вырос. На плане ряда — тёмные полоски поперёк шва.</p>';
    }
    // проёмы — по рядам: это размеры для заказа окон и дверей
    const ops = M.runs.flatMap(R => R.ops.map(o => [R, o]));
    h += '<h2>Проёмы в кладке</h2>' + table(['Проём', 'Стена', { t: 'Ширина × высота', n: 1 }, { t: 'Низ / верх', n: 1 }, 'Перемычка', 'По проекту'],
      ops.map(([R, o]) => [`<b>${esc(opName(o))}</b>`, esc(R.name), { v: `${F(o.b - o.a)} × ${F(o.zHi - o.zLo)}` }, { v: `${EL(o.zLo)} / ${EL(o.zHi)}` },
        esc(`${o.lint.mark} × ${o.lint.n}, опирание ${F(Math.round(o.e))}`), esc([o.kind === 'win' && Math.abs(o.dSill) > 0.5 ? `низ ${o.dSill > 0 ? '+' : '−'}${F(Math.abs(o.dSill))}` : '', Math.abs(o.dTop) > 0.5 ? `верх ${o.dTop > 0 ? '+' : '−'}${F(Math.abs(o.dTop))}` : ''].filter(Boolean).join(', ') || 'как в проекте')]));
    h += '<p class="fp-muted">Окна стоят по рядам: перемычка кончается на шве ряда, низ окна — на шве, если до него не больше 80 мм; так они заложены и в модели, и в ведомости окон. Двери — высотой по проекту: если до шва над перемычкой не больше 50 мм, перемычку поднимают до шва, иначе над ней кладут блоки, подрезанные по высоте. Окна и двери заказывайте по готовым проёмам: монтажный зазор — около 20 мм на сторону.</p>';
    // прочность кладки: местное сжатие под пятками и опорами пояса и перемычек — какой класс блоков нужен
    { const mc = masonryCheck(model), top = mc.items.slice(0, 6);
      h += '<h2>Блоки: какой класс прочности</h2>' + table(['Где', { t: 'Груз, кН', n: 1 }, { t: 'Давление, МПа', n: 1 }],
        top.map(q => [esc(q.where), N(q.N, 1), { v: `${F(q.s, 2)}${q.psi < 1 ? '<span class="sub">треугольником</span>' : ''}` }]));
      h += `<p>Самое нагруженное место — ${esc(top[0] ? top[0].where : '—')}: нужно R кладки не меньше ~${F(mc.need, 2)} МПа. По СП 15.13330 (табл. 6.3) этого хватает с блоками: газобетон автоклавный — от ${mc.auto || 'B3,5+'}, пеноблок неавтоклавный — от ${mc.non || 'B3,5+'}. Покупать — не ниже <b>${mc.rec}</b> по паспорту партии: при нём самое нагруженное место загружено на ~${F(mc.recUse * 100)} % даже у неавтоклавного блока, а запас покрывает разброс партии и то, что R кладки на клею даёт производитель по испытаниям. D500 — плотность, а не прочность.</p>`;
      h += '<p class="fp-muted">Клей-пена — только с документом производителя на несущую кладку из ячеистого бетона. Под пятками прогонов и под опорами перемычек — по два ряда на цементном клее для газобетона: там сосредоточенный груз. Расчёт — по прил. Ж СП 15: под бетонной пяткой давление ровное, под концом пояса или перемычки — треугольником, опора 250 мм; увеличение R на смятие не учтено, в запас.</p>';
    }
    // перемычки: две стадии — бетонирование пояса и работа; груз сверху держит пояс
    const lc = lintelCheck(model), okM = r => (!r.ok ? '<b class="bad">✗</b>' : r.props ? '<b class="warn">стойка</b>' : '<b class="ok">✓</b>');
    h += '<h2>Перемычки: нагрузка</h2>' + table(['Проём', 'Перемычки', { t: 'Бетонирование пояса', n: 1 }, { t: 'В работе', n: 1 }, { t: 'Держит', n: 1 }, { t: 'Пояс над проёмом', n: 1 }, ''],
      lc.rows.map(r => [`<b>${esc(r.id === 'проём' ? 'проём гардероба' : r.id)}</b>${r.conc.length ? `<span class="sub">сверху ${esc(r.conc.join(', '))}</span>` : ''}`,
        r.rc ? `монолитная В15<span class="sub">${F(r.rc.b)} × ${F(Math.round(r.rc.h))}, 2 Ø12 снизу, h0 = ${F(Math.round(r.rc.h0))} (слой 30 до хомута), хомуты Ø6 через ${F(r.rc.st)} — не больше 0,75·h0 = ${F(Math.round(r.rc.stMax))}</span>` : esc(`${r.mark} × ${r.n}`),
        r.qBuild != null ? N(r.qBuild, 2) : '—', r.rc ? { v: `${F(r.rc.M, 1)} кН·м<span class="sub">груз пятки ${F(r.rc.P, 1)} кН, у опоры ${F(r.rc.V, 1)} кН</span>` } : N(r.qServ, 2),
        r.rc ? { v: `${F(r.rc.Mu, 1)} кН·м<span class="sub">срез ${F(r.rc.Qb, 1)} кН</span>` } : N(r.cap, 1), r.belt ? { v: `${F(r.belt.use * 100)} %` } : r.rc ? { v: `${F(r.rc.use * 100)} %` } : '—', okM(r)]));
    h += `<p class="fp-muted">кН/м на одну перемычку, расчётные; «Держит» — по ГОСТ 948-84, табл. 1, вместе со своим весом. Бетонирование: у пояса ещё нет прочности — перемычки держат кладку над собой, свежий бетон пояса, щиты и людей ${F(LINTB.live, 1)} кН/м. В работе всё, что выше кладки, — кровля, перекрытие, фронтон, пятки — держит пояс: балкой на пролёт проёма с нижней арматурой 2 Ø10, по изгибу и срезу без хомутов; перемычкам остаются кладка до пояса и свой вес. «Стойка» — подпереть перемычку посередине на время бетонирования пояса; снимать, когда бетон пояса наберёт ~70 % прочности (как несущую опалубку пролётом до 6 м, СП 70.13330): при +20 °C это около недели, при +5…+10 °C — 2–3 недели, проверяют образцами или прибором. Дверца чердака — под пяткой конькового прогона: её перемычка монолитная, одним бетоном с пяткой, и считается балкой с грузом пятки посередине — по фактическому низкому сечению от верха дверцы до низа пятки, и на изгиб, и на срез у опор: пятка сверху есть только посередине, её высота в запас не учтена; срез — по бетону, без хомутов. Ширина бетона — как у пятки, по бокам — пластины блока 50 мм. Схема — для конструктора.</p>` + lintNode();
    if (M.slivers.length) {
      const u = [...new Set(M.slivers.map(q => { const R = runOf(q.run); return `${R ? R.name : q.run}: ${F(Math.round(q.b - q.a))} мм в ${F(Math.round(q.a))} мм от ${R && R.dir === 'y' ? 'северной' : 'западной'} грани дома`; }))];
      h += `<h2>Узкие места</h2><p>${esc(u.join('; '))}. Это щель между проёмом и примыканием: блок туда не встанет. Проще сдвинуть край проёма до грани стены или заполнить щель клеем с арматурой. На чертежах — красным.</p>`;
    }
    return h;
  }
  function elTables() {
    { const P = gPart(); if (P) return gElTables(P); }
    const R = runOf(wall), k0 = R.wy[0].k;
    const rows = R.rows.map(rw => {
      const cuts = rw.wy[k0].pieces.filter(p => p.t !== 'f');
      const map = {};
      for (const p of cuts) { const s = p.t === 'hc' ? `${F(Math.round(p.b - p.a))}↕${F(Math.round(p.h))}` : p.t === 'n' ? `${F(Math.round(p.b - p.a))} с вырезом` : F(Math.round(p.b - p.a)); map[s] = (map[s] || 0) + 1; }
      const full = rw.wy[k0].pieces.filter(p => p.t === 'f').length;
      return [`${rw.i}`, N(full), esc(Object.entries(map).map(([s, n]) => (n > 1 ? `${s} ×${n}` : s)).join(', ') || '—')];
    });
    let h = `<h2>${esc(R.name)} стена: по рядам</h2>` + table(['Ряд', { t: 'Целых', n: 1 }, 'Резаные, мм'], rows);
    if (R.wy.length > 1) h += '<p class="fp-muted">На развёртке — наружная верста. Внутренняя кладётся так же, но швы её смещены относительно наружной не меньше чем на 100 мм — раскладка в «Ряды в плане».</p>';
    if (R.ops.length) h += '<h2>Проёмы этой стены</h2>' + table(['Проём', { t: 'Проём в кладке', n: 1 }, 'Перемычка'], R.ops.map(o => [`<b>${esc(opName(o))}</b>`, { v: `${F(o.b - o.a)} × ${F(o.zHi - o.zLo)}` }, esc(`${o.lint.mark} × ${o.lint.n}`)]));
    // хомуты верхнего пояса этой стены — те же, что на развёртке и в ведомости
    const st = ((model.sys.est.top || {}).stir || []).find(s => s.id === wall);
    if (st && st.pos.length) {
      const L0 = R.dir === 'x' ? model.W : model.H, U = v => (R.flip ? L0 - v : v);
      const zr = st.zones.map(z => { const a = Math.min(U(z[0]), U(z[1])), b = Math.max(U(z[0]), U(z[1])); return [a, b]; }).sort((p, q) => p[0] - q[0]);
      h += `<h2>Хомуты верхнего пояса</h2><p>${F(st.n)} шт Ø6` + (st.nOp ? `, из них ${F(st.nOp)} — над проёмами и по ${TOPB.over} за края: шаг там ${F(Math.round(st.maxOp))} и меньше (не больше ${TOPB.s})` : '') +
        (st.max > 0 ? `; над глухой кладкой — ${F(Math.round(st.max))} и меньше (не больше ${TOPB.s0})` : '') + `. Первый и последний — в ${TOPB.end} мм от торцов пояса этой стены${R.kind === 'outer' ? '; в углах — хомуты соседней стены' : ''}.</p>` +
        (zr.length ? table(['Зона усиления', { t: 'от, мм', n: 1 }, { t: 'до, мм', n: 1 }, { t: 'хомутов', n: 1 }], zr.map((z, i) => [`${i + 1}`, N(Math.round(z[0])), N(Math.round(z[1])),
          N(st.pos.filter(p => { const u = U(p.x); return p.op && u >= z[0] - 1 && u <= z[1] + 1; }).length)])) + '<p class="fp-muted">Отсчёт — по развёртке слева направо, от края фасада.</p>' : '');
    }
    return h;
  }
  function rowTables() {
    const list = M.runs.map(R => {
      const rw = R.rows.find(q => q.i === row);
      if (!rw) return null;
      const ps = Object.values(rw.wy).flatMap(q => q.pieces).filter(p => p.t !== 'sl');
      const cut = ps.filter(p => p.t !== 'f');
      const map = {};
      for (const p of cut) { const s = p.t === 'hc' ? `${F(Math.round(p.b - p.a))}↕${F(Math.round(p.h))}` : F(Math.round(p.b - p.a)); map[s] = (map[s] || 0) + 1; }
      return [esc(R.name), N(ps.length - cut.length), esc(Object.entries(map).sort((a, b) => parseInt(b[0].replace(/\D/g, '')) - parseInt(a[0].replace(/\D/g, ''))).map(([s, n]) => (n > 1 ? `${s} ×${n}` : s)).join(', ') || '—')];
    }).filter(Boolean);
    return `<h2>Ряд ${row}: подрезка по стенам</h2>` + table(['Стена', { t: 'Целых', n: 1 }, 'Резаные, мм'], list);
  }
  function renderTables() {
    by('msTables').innerHTML = mode === 'mat' ? matHtml() : mode === 'el' ? elTables() : mode === 'gkl' ? gTables() : rowTables();
  }
  function renderSide() {
    const tot = M.blocks.reduce((a, b) => a + b.buy, 0), v = M.blocks.reduce((a, b) => a + bvol(b), 0);
    by('msSummary').innerHTML = `<div class="fp-stat"><b>${F(tot)}</b><span>блоков купить</span></div><div class="fp-range">${F(v, 1)} м³ с запасом 3 % на бой</div>` +
      '<div class="fp-kv">' + M.blocks.map(b => `<span>${BNAME(b.w)}</span><b>${F(b.buy)} шт</b>`).join('') +
      `<span>Рядов стен</span><b>${M.rowsW.length}</b><span>Перегородки ГКЛ</span><b>${G.parts.length} шт., ${F(G.T.area, 1)} м²</b><span>Связей в швах</span><b>${F(M.tieCount || 0)} шт</b><span>Перевязка</span><b class="${M.warn.length ? 'bad' : 'ok'}">${M.warn.length ? `${M.warn.length} мест ближе 120 мм` : 'швы разведены'}</b></div>`;
    by('msSubtitle').textContent = `${M.rowsW.length} рядов стен · ${F(tot)} блоков · ${F(v, 1)} м³`;
    by('msFooter').textContent = `Порядовка по модели дома 13 × 9 м. Блок 600 × 300, клей-пена; размеры — мм, отметки — от чистого пола. Первый ряд проверьте по месту: от него зависит вся раскладка.`;
    for (const x of root.querySelectorAll('[data-wall]')) x.setAttribute('aria-pressed', String(+x.dataset.wall === T));
  }
  function fillSelects() {
    let h = '';
    for (let i = 1; i <= maxRow(); i++) {
      const rw = M.rowsW.find(q => q.i === i);
      h += `<option value="${i}"${i === row ? ' selected' : ''}>Ряд ${i}${i === 1 ? ' — на раствор' : rw && rw.cut ? ` — добор ${F(rw.h)} мм` : !rw ? ' — только перегородки' : ''}</option>`;
    }
    by('msRow').innerHTML = h;
    by('msWall').innerHTML = wallList().map(([id, t]) => `<option value="${esc(id)}"${id === wall ? ' selected' : ''}>${esc(t)}</option>`).join('');
  }
  function recalc() {
    fd = foundFbs(model, sec, fopt);
    M = msPlanCached(model, fd);
    G = fd.gkl.plan;
    if (!M.runs.some(r => r.id === wall) && !gPart()) wall = 'N';
    row = Math.min(row, maxRow());
  }
  let pendingG = false;
  function refresh() { recalc(); if (pendingG) { pendingG = false; if (G && !gPart()) wall = 'G:' + G.parts[0].id; } fillSelects(); for (const x of root.querySelectorAll('[data-view]')) x.setAttribute('aria-pressed', String(x.dataset.view === mode)); renderPlan(); }
  // «gel» — развёртки каркаса ГКЛ: та же вкладка развёрток, сразу на первой перегородке
  function viewOf(v) {
    if (v === 'gel') { if (G && !gPart()) wall = 'G:' + G.parts[0].id; return G ? 'el' : 'el'; }
    return v === 'gkl' && !G ? 'rows' : v;
  }
  function setView(v) { v = viewOf(v); mode = v; for (const x of root.querySelectorAll('[data-view]')) x.setAttribute('aria-pressed', String(x.dataset.view === v)); renderPlan(); root.scrollTop = 0; }
  function setT(t, notify = false) {
    t = +t;
    if (model && t === T && model.vkey === VKEY()) return;
    T = t; model = buildLayout(T, FOUND.W, FOUND.H, 'fbs');
    if (!root.hidden) refresh(); else M = null;
    if (notify && api.onWall) api.onWall(T);
  }
  root.addEventListener('click', e => {
    const b = e.target.closest('button');
    if (!b) return;
    if (b.dataset.view) setView(b.dataset.view);
    else if (b.dataset.wall) setT(b.dataset.wall, true);
  });
  by('msRow').onchange = e => { row = +e.target.value; renderPlan(false); };
  by('msWall').onchange = e => { wall = e.target.value; renderPlan(); };
  by('msLen').onclick = () => { const b = by('msLen'); b.setAttribute('aria-pressed', String(b.getAttribute('aria-pressed') !== 'true')); applyView(); };
  by('msFit').onclick = () => { view = defaultView(); applyView(); };
  by('msBack').onclick = () => close();
  function zoom(f, cx = 0.5, cy = 0.5) {
    const nw = Math.max(300, Math.min(60000, view[2] * f)), nh = view[3] * nw / view[2];
    view = [view[0] + (view[2] - nw) * cx, view[1] + (view[3] - nh) * cy, nw, nh]; applyView();
  }
  by('msPlus').onclick = () => zoom(0.72);
  by('msMinus').onclick = () => zoom(1.4);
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
  new ResizeObserver(() => { if (!root.hidden && model) applyView(); }).observe(by('msStage'));
  addEventListener('beforeprint', () => { if (root.hidden || printing) return; printing = true; saved = view.slice(); view = defaultView(); applyView(); });
  addEventListener('afterprint', () => { if (!printing) return; printing = false; view = saved || defaultView(); applyView(); });
  by('msPrint').onclick = () => window.print();
  root.addEventListener('keydown', e => { if (e.key === 'Escape') { e.stopPropagation(); close(); } });
  function open(t) {
    if (t) setT(t); else if (!model) setT(T);
    root.hidden = false; document.body.classList.add('floor-open');
    refresh();
    by('msBack').focus({ preventScroll: true });
  }
  function close() {
    if (standalone) return;
    root.hidden = true;
    if (!document.querySelector('.fp-app:not([hidden])')) document.body.classList.remove('floor-open');
    if (api.onClose) api.onClose();
  }
  Object.assign(api, {
    open, close, setT, isOpen: () => !root.hidden,
    setView: v => { if (VIEWS.some(q => q[0] === v) || v === 'gel') { if (!root.hidden) setView(v); else { pendingG = v === 'gel'; mode = v === 'gel' ? 'el' : v; } } },
    setFound: (s, o) => { sec = Object.assign({}, s); fopt = Object.assign({}, o); if (model && !root.hidden) { recalc(); fillSelects(); renderPlan(false); } else M = null; },
    blocks: () => { if (!model) setT(T); if (!M) recalc(); return M.blocks; }
  });
  return api;
}
