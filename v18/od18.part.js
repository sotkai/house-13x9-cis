// ---------- окна и двери: ведомость для заказа, эскизы с узлом, где какое ----------
// Ведомость — то, что отдают оконной фирме и продавцу дверей: проёмы, размеры изделий, створки, подоконники и отливы.
// Размеры изделий — от проёмов кладки с монтажными зазорами; окончательные дают замерщики по готовым проёмам.
function initOdPanel() {
  const F = ruFmt;
  const esc = s => String(s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const VIEWS = [['list', 'Ведомость'], ['draw', 'Эскизы и узел'], ['plan', 'Где какое']];
  const ICON_BACK = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M15 5l-7 7 7 7"/></svg>';
  let T = WALL_T, model = null, P = null, mode = 'list', fsec = null, fopt = null;
  // проёмы — из порядовки при текущих отметках фундамента: размеры изделий считают от того, что получится в кладке
  const plan = () => odPlan(model, fsec ? msPlanCached(model, foundFbs(model, fsec, fopt || {})) : null);
  const api = { onWall: null, onClose: null, price: null, priceW: null };
  const root = document.createElement('section');
  root.id = 'odApp'; root.className = 'fp-app od-app'; root.hidden = true; root.setAttribute('aria-label', 'Окна и двери');
  root.innerHTML = `
  <header class="fp-head">
    <button type="button" class="fp-back" id="odBack">${ICON_BACK}<span>Модель дома</span></button>
    <div class="fp-title"><h1>Окна и двери</h1><p id="odSubtitle"></p></div>
    <div class="fp-actions">
      <button type="button" class="chip" id="odPrint">Печать</button>
    </div>
  </header>
  <nav class="fp-nav" aria-label="Лист окон и дверей">${VIEWS.map(([k, t]) => `<button type="button" class="chip" data-view="${k}" aria-pressed="${k === 'list'}">${t}</button>`).join('')}</nav>
  <div class="fp-work">
    <main class="fp-main">
      <div class="fp-card od-card" id="odDrawCard" hidden></div>
      <div class="fp-card fp-tables" id="odTables"></div>
    </main>
    <aside class="fp-aside">
      <div class="fp-card" id="odSummary"></div>
      <div class="fp-card fp-note"><p>Окна заказывают по замеру готовых проёмов.</p></div>
    </aside>
  </div>
  <footer class="fp-footer" id="odFooter"></footer>`;
  document.body.appendChild(root);
  const by = id => root.querySelector('#' + id);
  const pr = k => (api.price ? api.price(k) : (ESTP[k] || {}).p || 0);
  const prw = k => (api.priceW ? api.priceW(k) : (ESTP[k] || {}).w || 0);
  const table = (heads, rows) => '<div class="fp-tw"><table class="fp-t"><thead><tr>' + heads.map(h => `<th${h.n ? ' class="n"' : ''}>${h.t ?? h}</th>`).join('') + '</tr></thead><tbody>' +
    rows.map(r => '<tr>' + r.map(c => (typeof c === 'object' && c !== null ? `<td class="n">${c.v}</td>` : `<td>${c}</td>`)).join('') + '</tr>').join('') + '</tbody></table></div>';
  const plural = (n, a, b, c) => (n % 10 === 1 && n % 100 !== 11 ? a : n % 10 >= 2 && n % 10 <= 4 && (n % 100 < 12 || n % 100 > 14) ? b : c);
  const rn = r => (r ? r.name.replace('С/У (ванна)', 'Санузел с ванной').replace('С/У (душ)', 'Санузел с душем') : '');
  const rl = r => rn(r).replace(/^[А-ЯЁ]/, c => c.toLowerCase());
  const x = (a, b) => `${F(a)} × ${F(b)}`;
  const r1 = v => Math.round(v * 10) / 10;

  // ---- ведомость ----
  function listHtml() {
    const W = P.types, D = P.dtypes, E = P.entry;
    let h = '<h2>Окна</h2>';
    h += table(['Марка', 'Где', { t: 'Шт', n: 1 }, { t: 'Проём, мм', n: 1 }, { t: 'Окно, мм', n: 1 }, 'Створки', { t: 'Подоконник', n: 1 }, { t: 'Отлив', n: 1 }],
      W.map(t => [`<b>${t.mark}</b>`, t.ids.map(id => { const q = P.wins.find(w => w.id === id); return `${esc(rl(q.room))}<span class="sub">${esc(id)}, ${esc(wallName(q.wall))}</span>`; }).join(''),
        { v: F(t.n) }, { v: `${x(t.op.w, t.op.h)}<span class="sub">низ на ${F(t.op.sill)} от пола</span>` }, { v: `${x(t.frame.w, t.frame.h)}<span class="sub">+ подставочный 30</span>` },
        t.parts.map(p => `${p.t} ${F(p.w)}`).join(' + ') + (t.wet ? '<span class="sub">стекло матовое</span>' : ''), { v: x(t.sill.d, t.sill.l) }, { v: x(t.drip.d, t.drip.l) }]));
    h += `<p class="fp-muted">Окно — размер рамы без подставочного профиля: проём минус 20 мм на зазор с каждой стороны и сверху, снизу — подставочный профиль 30 мм и 20 мм под ним (ГОСТ 30971-2012: для белого ПВХ — 20–60 мм). ` +
      `Створки: ПО — поворотно-откидная, Г — глухая; ширины — по раме. Подоконник и отлив — глубина × длина, мм.</p>`;
    h += '<h2>Что заказать в оконной фирме</h2><ul class="el-how">' +
      '<li><b>Профиль</b> ПВХ 70 мм, 5 камер, белый. <b>Стеклопакет</b> двухкамерный 40 мм с энергосберегающим стеклом — при электрическом отоплении каждый ватт потерь в счёте.</li>' +
      `<li><b>В каждом окне одна открывающаяся створка</b>, остальные глухие: дом одноэтажный, глухие моют снаружи, а фурнитура лишних створок не нужна. Всего створок ${P.tot.sashO + P.tot.sashG}: открываются ${P.tot.sashO}, глухих ${P.tot.sashG}.</li>` +
      '<li><b>Фурнитура</b> с микропроветриванием и москитные сетки на открывающихся створках. В санузле — матовое внутреннее стекло.</li>' +
      `<li><b>Подставочный профиль</b> 30 мм — на все окна: под него заходят подоконник и отлив. Подоконники ${F(P.tot.sill, 1)} м, отливы ${F(P.tot.drip, 1)} м — в ведомости по каждому окну.</li>` +
      `<li><b>Монтаж по ГОСТ 30971-2012</b>, шов из трёх слоёв: снаружи — паропроницаемая лента или ПСУЛ, в середине — пена, изнутри — пароизоляционная лента. Крепёж — анкерные пластины, от углов 150–180 мм и через 700 мм: всего около ${F(P.tot.fix)} шт. Шов — ${F(P.tot.seam, 1)} м.</li>` +
      `<li><b>Где в стене:</b> рама — в ${F(P.off)} мм от наружной грани, треть толщины стены ${F(P.T)} мм. Изнутри откос ${F(P.inner)} мм — штукатурка по сетке, снаружи — фасадная штукатурка.</li></ul>`;
    h += '<h2>Двери</h2>';
    const drows = [];
    if (E) drows.push(['<b>ДН-1</b>', `${esc(rl(E.room))}<span class="sub">${esc(E.id)}, входная</span>`, { v: '1' }, { v: x(E.op.w, E.op.h) },
      `стальная утеплённая с терморазрывом; блок ${x(E.std.w, E.std.h)} — типовой<span class="sub">или под заказ ${x(E.block.w, E.block.h)}</span>`]);
    for (const t of D) drows.push([`<b>${t.mark}</b>`, t.ids.map(id => { const q = P.doors.find(d => d.id === id); return `${esc(q.rooms.map(rl).join(' — '))}<span class="sub">${esc(id)}</span>`; }).join(''),
      { v: F(t.n) }, { v: x(t.op.w, t.op.h) }, `полотно ${x(t.leaf.w, t.leaf.h)} с коробкой и доборами` + (t.ids.some(id => P.doors.find(d => d.id === id).cut) ? '<span class="sub">подрезать низ на 15–20 мм или решётка — для вентиляции</span>' : '')]);
    h += table(['Марка', 'Где', { t: 'Шт', n: 1 }, { t: 'Проём, мм', n: 1 }, 'Что купить'], drows);
    if (P.pass.length) h += `<p class="fp-muted">Без дверей — ${P.pass.map(p => `${esc(p.id.replace('проём ', ''))} (${F(p.op.w)} мм)`).join(', ')}: откосы оштукатурить, как стены.</p>`;
    h += '<p class="fp-muted">Межкомнатное полотно 700 — под проём 770–800 мм, 800 — под 870–900, высота 2000 — под проём 2060–2100: проёмы в кладке уже под эти размеры. Двери ставят после стяжки и штукатурки, до чистовой отделки стен — так проще выставить доборы.</p>';
    // по смете
    const winS = pr('window') * P.tot.opA + (pr('sillSet') + prw('wSill')) * P.tot.n, dS = pr('doorEntry') + (pr('doorIn') + prw('wDoor')) * P.doors.filter(d => !d.outer).length;
    h += '<h2>Сколько стоит</h2>' + table(['Что', { t: '₽', n: 1 }, 'Основание расчёта'], [
      ['Окна с установкой', { v: F(Math.round(pr('window') * P.tot.opA)) }, `${F(P.tot.opA, 1)} м² проёмов × ${F(pr('window'))} ₽`],
      ['Подоконники, отливы, откосы', { v: F((pr('sillSet') + prw('wSill')) * P.tot.n) }, `${P.tot.n} ${plural(P.tot.n, 'окно', 'окна', 'окон')} × ${F(pr('sillSet') + prw('wSill'))} ₽ с работой`],
      ['Входная дверь', { v: F(pr('doorEntry')) }, 'с установкой'],
      ['Межкомнатные двери', { v: F((pr('doorIn') + prw('wDoor')) * P.doors.filter(d => !d.outer).length) }, `${P.doors.filter(d => !d.outer).length} шт × ${F(pr('doorIn') + prw('wDoor'))} ₽ с установкой`],
      ['<b>Всего</b>', { v: `<b>${F(Math.round(winS + dS))}</b>` }, 'цены — из сметы, с вашими правками']]);
    h += '<p class="fp-muted">Для сверки: у калининградских фирм окно REHAU 70 мм с двухкамерным стеклопакетом «под ключ» — от 12 до 13 тыс. ₽ за м² изделия; в смете 11 500 ₽ за м² проёма — это то же самое, проём больше окна на зазоры.</p>';
    return h;
  }
  const wallName = id => ({ N: 'северная стена', S: 'южная стена', W: 'западная стена', E: 'восточная стена' }[id] || 'внутренняя стена');

  // ---- эскизы: окна изнутри, двери, узел ----
  const SVG = (w, h, body, label) => `<svg class="od-svg" xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${w} ${h}" width="${w}" height="${h}" role="img" aria-label="${esc(label)}">${body}</svg>`;
  const T_ = (x0, y0, s, cls = '', a = 'start') => `<text x="${r1(x0)}" y="${r1(y0)}" text-anchor="${a}"${cls ? ` class="${cls}"` : ''}>${esc(s)}</text>`;
  const R_ = (x0, y0, w, h, cls) => `<rect x="${r1(x0)}" y="${r1(y0)}" width="${r1(w)}" height="${r1(h)}" class="${cls}"/>`;
  const L_ = (pts, cls) => `<path d="M${pts.map(p => `${r1(p[0])} ${r1(p[1])}`).join('L')}" class="${cls}"/>`;
  // размерная линия с засечками и подписью
  function dimH(x0, x1, y, s, up = false) { return L_([[x0, y], [x1, y]], 'dl') + L_([[x0 - 3, y + 3], [x0 + 3, y - 3]], 'dl') + L_([[x1 - 3, y + 3], [x1 + 3, y - 3]], 'dl') + T_((x0 + x1) / 2, y + (up ? -4 : 11), s, 'dt', 'middle'); }
  function dimV(x0, y0, y1, s) { return L_([[x0, y0], [x0, y1]], 'dl') + L_([[x0 - 3, y0 + 3], [x0 + 3, y0 - 3]], 'dl') + L_([[x0 - 3, y1 + 3], [x0 + 3, y1 - 3]], 'dl') + `<text transform="translate(${r1(x0 + 11)},${r1((y0 + y1) / 2)}) rotate(-90)" text-anchor="middle" class="dt">${esc(s)}</text>`; }
  function winCell(t, ox, oy, k) {
    // окно изнутри: проём пунктиром, рама, импосты, створки, знаки открывания: линии сходятся у петель
    const fw = t.frame.w * k, fh = t.frame.h * k, sub = 30 * k, g = 20 * k;
    const X0 = ox + g, Y0 = oy + g;
    let s = R_(ox, oy, t.op.w * k, t.op.h * k, 'op');
    s += R_(X0, Y0, fw, fh, 'fr') + R_(X0, Y0 + fh, fw, sub, 'sub');
    const pf = 62 * k, im = 82 * k;
    let px = X0;
    t.parts.forEach((p, i) => {
      const pw = p.w * k, left = i === 0, right = i === t.parts.length - 1;
      const gx0 = px + (left ? pf : im / 2), gx1 = px + pw - (right ? pf : im / 2), gy0 = Y0 + pf, gy1 = Y0 + fh - pf;
      if (p.t !== 'Г') {
        const sw = 46 * k;
        s += R_(gx0 - 6 * k, gy0 - 6 * k, gx1 - gx0 + 12 * k, gy1 - gy0 + 12 * k, 'sa') + R_(gx0 + sw - 6 * k, gy0 + sw - 6 * k, gx1 - gx0 - 2 * sw + 12 * k, gy1 - gy0 - 2 * sw + 12 * k, 'gl');
        const ix0 = gx0 + sw - 6 * k, ix1 = gx1 - sw + 6 * k, iy0 = gy0 + sw - 6 * k, iy1 = gy1 - sw + 6 * k;
        // петли слева, ручка справа: поворот — сплошные к середине левой стороны, откидывание — пунктир к середине низа
        s += L_([[ix1, iy0], [ix0, (iy0 + iy1) / 2], [ix1, iy1]], 'sym') + L_([[ix0, iy0], [(ix0 + ix1) / 2, iy1], [ix1, iy0]], 'sym t');
        s += R_(ix1 + 6 * k - 4, (iy0 + iy1) / 2 - 9, 5, 18, 'hd');
      } else s += R_(gx0, gy0, gx1 - gx0, gy1 - gy0, 'gl');
      s += T_((gx0 + gx1) / 2, gy0 + 11, p.t, 'pt', 'middle');
      px += pw;
      if (!right) s += R_(px - im / 2, Y0 + pf * 0.4, im, fh - pf * 0.8, 'imp');
    });
    // размеры: ширины створок и рамы снизу, высота справа
    const yb = oy + t.op.h * k + 12;
    if (t.parts.length > 1) { let a = X0; for (const p of t.parts) { s += dimH(a, a + p.w * k, yb, F(p.w)); a += p.w * k; } }
    s += dimH(X0, X0 + fw, yb + (t.parts.length > 1 ? 18 : 0), `окно ${F(t.frame.w)}`);
    s += dimV(ox + t.op.w * k + 10, Y0, Y0 + fh, F(t.frame.h));
    return s;
  }
  function winsSvg() {
    const k = 0.085, cols = 3, cw = 236, ty = 30;
    const rows = Math.ceil(P.types.length / cols), chs = [];
    for (let r = 0; r < rows; r++) chs.push(Math.max(...P.types.slice(r * cols, r * cols + cols).map(t => t.op.h * k)) + 80);
    let s = T_(8, 16, 'Окна — вид изнутри, мм. Пунктир — проём в кладке', 'h'), y = ty;
    P.types.forEach((t, i) => {
      const c = i % cols, r = Math.floor(i / cols);
      if (c === 0 && r > 0) y += chs[r - 1];
      const ox = 14 + c * cw;
      s += T_(ox, y + 10, `${t.mark} · ${t.n} шт`, 'mk') + T_(ox + 70, y + 10, `проём ${x(t.op.w, t.op.h)}`, 'ms');
      s += winCell(t, ox, y + 20, k);
    });
    const H = y + chs[rows - 1] + 26;
    s += T_(8, H - 8, 'Линии сходятся у петель: сплошные — створка поворачивается, пунктир — откидывается на проветривание. Г — глухая.', 'ms');
    return SVG(cols * cw + 20, H, s, 'Эскизы окон');
  }
  function doorsSvg() {
    const k = 0.075, E = P.entry, list = [];
    if (E) list.push({ mark: 'ДН-1', n: 1, op: E.op, leaf: { w: E.std.w - 2 * 45, h: E.std.h - 45 }, box: E.std, outer: true });
    for (const t of P.dtypes) list.push({ mark: t.mark, n: t.n, op: t.op, leaf: t.leaf, box: { w: t.leaf.w + 2 * 30, h: t.leaf.h + 30 + 10 }, outer: false });
    const cw = 140, H = 2100 * k + 92;
    let s = T_(8, 16, 'Двери — вид со стороны открывания, мм', 'h');
    list.forEach((d, i) => {
      const ox = 16 + i * cw, oy = 40, ow = d.op.w * k, oh = d.op.h * k;
      s += T_(ox, oy - 10, `${d.mark} · ${d.n} шт`, 'mk');
      s += R_(ox, oy, ow, oh, 'op');
      const bw = d.box.w * k, bh = d.box.h * k, bx = ox + (ow - bw) / 2, by0 = oy + oh - bh;
      s += R_(bx, by0, bw, bh, d.outer ? 'dbx o' : 'dbx');
      const lw = d.leaf.w * k, lh = d.leaf.h * k, lx = ox + (ow - lw) / 2, ly = oy + oh - lh - (d.outer ? 0 : 10 * k);
      s += R_(lx, ly, lw, lh, d.outer ? 'dlf o' : 'dlf') + R_(lx + lw - 9, ly + lh * 0.48, 4, 12, 'hd');
      s += dimH(ox, ox + ow, oy + oh + 12, `проём ${F(d.op.w)}`);
      s += T_(ox + ow / 2, oy + oh + 34, d.outer ? `блок ${x(d.box.w, d.box.h)}` : `полотно ${F(d.leaf.w)}`, 'ms', 'middle');
    });
    return SVG(16 + list.length * cw, H, s, 'Эскизы дверей');
  }
  function nodeSvg() {
    // разрез по низу окна: стена, рама на подставочном профиле, шов из трёх слоёв, отлив снаружи, подоконник изнутри
    const k = 0.9, Tw = P.T, off = P.off, inner = P.inner, fac = 20, pl = 15;
    const ox = 250, sy = 300, W = Math.round(ox + (Tw + pl + 50) * k + 230);          // ox — наружная грань стены, sy — низ проёма (верх кладки под окном)
    const X = mm => ox + mm * k, Y = mm => sy - mm * k;  // mm по стене от наружной грани и по высоте от низа проёма
    let s = T_(8, 16, `Узел у подоконника — стена ${F(Tw)} мм`, 'h');
    s += '<defs><pattern id="odHatch" width="7" height="7" patternUnits="userSpaceOnUse" patternTransform="rotate(45)"><path d="M0 0V7" class="hl"/></pattern></defs>';
    s += R_(X(0), Y(0), Tw * k, 150 * k, 'blk') + R_(X(0), Y(0), Tw * k, 150 * k, 'hat');
    s += R_(X(-fac), Y(0), fac * k, 150 * k, 'fac') + R_(X(Tw), Y(0), pl * k, 150 * k, 'pls');
    // подставочный профиль и рама
    s += R_(X(off), Y(50), 70 * k, 30 * k, 'sub');
    s += R_(X(off), Y(150), 70 * k, 100 * k, 'fr') + R_(X(off + 15), Y(150 + 60), 40 * k, 60 * k, 'gl');
    // шов под подставочным профилем: снаружи лента, в середине пена, изнутри пароизоляция
    s += R_(X(off), Y(20), 70 * k, 20 * k, 'foam') + R_(X(off - 4), Y(20), 4 * k, 20 * k, 'tpo') + R_(X(off + 70), Y(20), 4 * k, 20 * k, 'tpi');
    // отлив: под профиль на 25 мм, наружу с уклоном, свес 40 мм за фасад, капельник
    const dripX0 = off + 25, dripX1 = -fac - 40;
    s += L_([[X(dripX0), Y(22)], [X(off), Y(22)], [X(0), Y(8)], [X(dripX1), Y(-2)], [X(dripX1), Y(-14)]], 'drip');
    // подоконник: заходит под раму на 20 мм, свес 50 мм за штукатурку
    const sl0 = off + 70 - 20, sl1 = Tw + pl + 50;
    s += R_(X(off + 74), Y(30), (Tw - off - 74) * k, 30 * k, 'foam') + R_(X(sl0), Y(50), (sl1 - sl0) * k, 20 * k, 'sill');
    // выноски
    const lab = (x1, y1, x2, y2, t1, t2, a = 'start') => L_([[x1, y1], [x2, y2]], 'ld') + `<circle cx="${r1(x1)}" cy="${r1(y1)}" r="2" class="ldot"/>` + T_(x2 + (a === 'start' ? 4 : -4), y2 - 2, t1, 'nt', a) + (t2 ? T_(x2 + (a === 'start' ? 4 : -4), y2 + 10, t2, 'ns', a) : '');
    s += lab(X(off + 35), Y(120), X(off + 35) + 30, Y(232), 'рама 70 мм', `в ${F(off)} мм от наружной грани — треть стены`);
    s += lab(X(off + 18), Y(35), X(Tw + pl + 50) + 24, Y(110), 'подставочный профиль 30', 'под него — подоконник и отлив');
    s += lab(X(sl1 - 20), Y(40), X(sl1) + 24, Y(66), `подоконник ${F(P.types[0] ? P.types[0].sill.d : 0)}`, 'свес за штукатурку 50 мм');
    s += lab(X(off + 72), Y(10), X(Tw + pl + 50) + 24, Y(-24), 'пароизоляционная лента', 'изнутри шов плотнее, чем снаружи');
    s += lab(X(off + 35), Y(10), X(Tw + pl + 50) + 24, Y(-60), 'монтажная пена', 'центральный слой, зазор 20 мм');
    s += lab(X(off - 2), Y(10), X(-fac - 40) - 10, Y(-46), 'паропроницаемая лента', 'снаружи: выпускает пар, не пускает воду', 'end');
    s += lab(X(dripX1 + 10), Y(-6), X(-fac - 40) - 10, Y(60), `отлив ${F(P.types[0] ? P.types[0].drip.d : 0)}`, 'свес за фасад 40 мм, уклон наружу', 'end');
    s += lab(X(Tw * 0.62), Y(-90), X(Tw + pl + 50) + 24, Y(-112), `пеноблок ${F(Tw)}`, 'изнутри штукатурка, снаружи фасад');
    s += dimH(X(0), X(off), Y(-160) + 8, F(off)) + dimH(X(off), X(off + 70), Y(-160) + 8, '70') + dimH(X(off + 70), X(Tw), Y(-160) + 8, F(inner));
    s += T_(X(-fac) - 4, Y(160), 'улица', 'ms', 'end') + T_(X(Tw + pl) + 6, Y(160), 'комната', 'ms');
    return SVG(W, 500, s, 'Узел примыкания окна снизу');
  }
  function drawHtml() {
    return `<h2 class="od-h">Окна</h2><div class="od-wrap" tabindex="0">${winsSvg()}</div>` +
      `<h2 class="od-h">Двери</h2><div class="od-wrap" tabindex="0">${doorsSvg()}</div>` +
      `<h2 class="od-h">Узел у подоконника</h2><div class="od-wrap" tabindex="0">${nodeSvg()}</div>` +
      '<p class="fp-caption">Шов по периметру: снаружи лента, в середине пена, изнутри пароизоляция.</p>';
  }
  // ---- где какое: план с марками ----
  function planSvg() {
    const L = model, k = 0.05, pad = 34, Wd = L.W * k + 2 * pad, Hd = L.H * k + 2 * pad + 18;
    const X = v => pad + v * k, Y = v => pad + 18 + v * k;
    let s = T_(8, 16, 'Где какое окно и дверь — план', 'h');
    for (const r of L.rooms) s += T_(X(r.centroid[0]), Y(r.centroid[1]) + 4, rn(r), 'rm', 'middle');
    for (const w of L.walls) s += R_(X(w.x0), Y(w.y0), (w.x1 - w.x0) * k, (w.y1 - w.y0) * k, w.outer ? 'pw o' : 'pw');
    const mk = {};
    for (const t of P.types) for (const id of t.ids) mk[id] = t.mark;
    for (const d of P.doors) mk[d.outer ? d.id : d.id] = d.outer ? 'ДН-1' : d.type.mark;
    for (const w of L.walls) for (const o of w.openings) {
      const id = o.id === 'проём' ? 'Д-8' : o.id, hz = w.dir === 'x';
      const x0 = hz ? X(o.a) : X(w.x0), y0 = hz ? Y(w.y0) : Y(o.a), ww = hz ? (o.b - o.a) * k : (w.x1 - w.x0) * k, hh = hz ? (w.y1 - w.y0) * k : (o.b - o.a) * k;
      s += R_(x0, y0, ww, hh, o.kind === 'win' ? 'pwin' : 'pgap');
      if (o.kind === 'win') s += hz ? L_([[x0, y0 + hh / 2], [x0 + ww, y0 + hh / 2]], 'pgl') : L_([[x0 + ww / 2, y0], [x0 + ww / 2, y0 + hh]], 'pgl');
      if (!mk[id]) continue;
      const cx = x0 + ww / 2, cy = y0 + hh / 2;
      // марка — снаружи у наружных стен, у внутренних — сбоку от проёма
      let tx = cx, ty = cy;
      if (w.outer) { if (w.id === 'N') ty = y0 - 8; else if (w.id === 'S') ty = y0 + hh + 16; else if (w.id === 'W') tx = x0 - 6; else tx = x0 + ww + 6; }
      else if (hz) ty = cy + (o.kind === 'door' ? -6 : -6); else tx = cx + 8;
      const a = w.outer && w.id === 'W' ? 'end' : w.outer && w.id === 'E' ? 'start' : hz ? 'middle' : 'start';
      s += `<g class="pm${o.kind === 'win' ? ' w' : ''}">` + T_(tx, ty, mk[id], 'pmk', a) + '</g>';
    }
    return SVG(Math.round(Wd), Math.round(Hd), s, 'План с марками окон и дверей');
  }
  function planHtml() {
    return `<div class="od-wrap" tabindex="0">${planSvg()}</div><p class="fp-caption">О — окна, ДН — входная дверь, ДВ — межкомнатные. Одинаковые по размеру и створкам — одна марка.</p>`;
  }
  function renderSide() {
    const t = P.tot;
    by('odSummary').innerHTML = `<div class="fp-stat"><b>${t.n}</b><span>${plural(t.n, 'окно', 'окна', 'окон')}, ${P.types.length} ${plural(P.types.length, 'марка', 'марки', 'марок')}</span></div>` +
      `<div class="fp-range">${t.sashO + t.sashG} створок: ${t.sashO} открываются</div>` +
      `<div class="fp-kv"><span>Окна, изделия</span><b>${F(t.area, 1)} м²</b><span>Подоконники</span><b>${F(t.sill, 1)} м</b><span>Отливы</span><b>${F(t.drip, 1)} м</b>` +
      `<span>Монтажный шов</span><b>${F(t.seam, 1)} м</b><span>Двери</span><b>1 входная + ${P.doors.filter(d => !d.outer).length}</b></div>`;
    by('odSubtitle').textContent = `${t.n} ${plural(t.n, 'окно', 'окна', 'окон')} · ${P.doors.length} ${plural(P.doors.length, 'дверь', 'двери', 'дверей')}`;
    by('odFooter').textContent = 'Окна и двери дома 13 × 9 м. Проёмы — из кладки; размеры изделий — с монтажными зазорами по ГОСТ 30971-2012, окончательно — по замеру.';
    for (const b of root.querySelectorAll('[data-wall]')) b.setAttribute('aria-pressed', String(+b.dataset.wall === T));
  }
  function render() {
    root.dataset.drawing = mode;
    const card = by('odDrawCard');
    card.hidden = mode === 'list';
    card.innerHTML = mode === 'draw' ? drawHtml() : mode === 'plan' ? planHtml() : '';
    by('odTables').hidden = mode !== 'list';
    by('odTables').innerHTML = mode === 'list' ? listHtml() : '';
    for (const b of root.querySelectorAll('[data-view]')) b.setAttribute('aria-pressed', String(b.dataset.view === mode));
    renderSide();
  }
  function setView(v) { mode = v; render(); root.scrollTop = 0; }
  function setT(t, notify = false) {
    t = +t;
    if (model && t === T && model.vkey === VKEY()) return;
    T = t; model = buildLayout(T, FOUND.W, FOUND.H, 'fbs'); P = plan();
    if (!root.hidden) render();
    if (notify && api.onWall) api.onWall(T);
  }
  root.addEventListener('click', e => {
    const b = e.target.closest('button');
    if (!b) return;
    if (b.dataset.view) setView(b.dataset.view);
    else if (b.dataset.wall) setT(b.dataset.wall, true);
  });
  by('odBack').onclick = () => close();
  by('odPrint').onclick = () => window.print();
  root.addEventListener('keydown', e => { if (e.key === 'Escape') { e.stopPropagation(); close(); } });
  function open(t) {
    if (t) setT(t); else if (!model) setT(T);
    root.hidden = false; document.body.classList.add('floor-open');
    render();
    by('odBack').focus({ preventScroll: true });
  }
  function close() {
    root.hidden = true;
    if (!document.querySelector('.fp-app:not([hidden])')) document.body.classList.remove('floor-open');
    if (api.onClose) api.onClose();
  }
  Object.assign(api, { open, close, setT, isOpen: () => !root.hidden,
    setView: v => { if (VIEWS.some(q => q[0] === v)) { if (!root.hidden) setView(v); else mode = v; } },
    refresh: () => { if (model && !root.hidden) render(); }, _P: () => P,
    setFound: (sc, o) => { fsec = Object.assign({}, sc); fopt = Object.assign({}, o); if (model) { P = plan(); if (!root.hidden) render(); } } });
  return api;
}
