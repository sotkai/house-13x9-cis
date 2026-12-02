// ---------- санузлы и кухня: стены изнутри с выводами, модули кухни, раскладка плитки ----------
// Развёртка — стены по часовой стрелке, как их видно, если стоять в комнате: А — северная, Б — восточная, В — южная, Г — западная.
// Размеры — от левого угла стены и от чистого пола. По этим листам сантехник и электрик ставят выводы до штукатурки.
function initWzPanel() {
  const F = ruFmt;
  const esc = s => String(s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const VIEWS = [['bath1', 'С/у с ванной'], ['bath2', 'С/у с душем'], ['kitchen', 'Кухня'], ['tile', 'Плитка']];
  const ICON_BACK = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M15 5l-7 7 7 7"/></svg>';
  let T = WALL_T, model = null, P = null, mode = 'bath1';
  const api = { onWall: null, onClose: null, price: null, priceW: null };
  const root = document.createElement('section');
  root.id = 'wzApp'; root.className = 'fp-app wz-app'; root.hidden = true; root.setAttribute('aria-label', 'Санузлы и кухня');
  root.innerHTML = `
  <header class="fp-head">
    <button type="button" class="fp-back" id="wzBack">${ICON_BACK}<span>Модель дома</span></button>
    <div class="fp-title"><h1>Санузлы и кухня</h1><p id="wzSubtitle"></p></div>
    <div class="fp-actions">
      <button type="button" class="chip" id="wzPrint">Печать</button>
    </div>
  </header>
  <nav class="fp-nav" aria-label="Лист санузлов и кухни">${VIEWS.map(([k, t]) => `<button type="button" class="chip" data-view="${k}" aria-pressed="${k === 'bath1'}">${t}</button>`).join('')}</nav>
  <div class="fp-work">
    <main class="fp-main">
      <div class="fp-card wz-card" id="wzDrawCard"></div>
      <div class="fp-card fp-tables" id="wzTables"></div>
    </main>
    <aside class="fp-aside">
      <div class="fp-card" id="wzSummary"></div>
      <div class="fp-card fp-note"><p>Выводы воды опрессовать до штукатурки; стены с трубами — сфотографировать с рулеткой.</p></div>
    </aside>
  </div>
  <footer class="fp-footer" id="wzFooter"></footer>`;
  document.body.appendChild(root);
  const by = id => root.querySelector('#' + id);
  const pr = k => (api.price ? api.price(k) : (ESTP[k] || {}).p || 0);
  const table = (heads, rows) => '<div class="fp-tw"><table class="fp-t"><thead><tr>' + heads.map(h => `<th${h.n ? ' class="n"' : ''}>${h.t ?? h}</th>`).join('') + '</tr></thead><tbody>' +
    rows.map(r => '<tr>' + r.map(c => (typeof c === 'object' && c !== null ? `<td class="n">${c.v}</td>` : `<td>${c}</td>`)).join('') + '</tr>').join('') + '</tbody></table></div>';
  const plural = (n, a, b, c) => (n % 10 === 1 && n % 100 !== 11 ? a : n % 10 >= 2 && n % 10 <= 4 && (n % 100 < 12 || n % 100 > 14) ? b : c);
  const r1 = v => Math.round(v * 10) / 10;
  const T_ = (x, y, s, cls = '', a = 'start') => `<text x="${r1(x)}" y="${r1(y)}" text-anchor="${a}"${cls ? ` class="${cls}"` : ''}>${esc(s)}</text>`;
  const R_ = (x, y, w, h, cls) => `<rect x="${r1(x)}" y="${r1(y)}" width="${r1(Math.max(0, w))}" height="${r1(Math.max(0, h))}" class="${cls}"/>`;
  const L_ = (pts, cls) => `<path d="M${pts.map(p => `${r1(p[0])} ${r1(p[1])}`).join('L')}" class="${cls}"/>`;
  const RN = { bath1: 'Санузел с ванной', bath2: 'Санузел с душем', kitchen: 'Кухня' };
  const room = id => P.rooms.find(r => r.id === id);

  // ---- развёртка одной комнаты ----
  function roomSvg(R) {
    const k = R.kitchen ? 0.11 : 0.12, H = WZP.h, gap = 34, top = 44, base = top + H * k;
    const ws = R.walls, Wd = ws.reduce((s, w) => s + w.len * k, 0) + gap * (ws.length - 1) + 60;
    let s = '', x0 = 30;
    s += T_(8, 16, `${RN[R.id]} — стены изнутри, мм; высоты — от чистого пола`, 'h');
    for (const w of ws) {
      const X = u => x0 + u * k, Y = v => base - v * k;
      s += T_(X(0), top - 18, `${w.letter} — ${w.name}`, 'wt') + T_(X(w.len), top - 18, F(w.len), 'ws', 'end');
      // стена и потолок
      s += R_(X(0), Y(H), w.len * k, H * k, 'wall');
      // плитка: сетка, подрезанные — подсвечены
      for (const c of w.tile.cells) s += R_(X(c.u0), Y(c.v1), (c.u1 - c.u0) * k, (c.v1 - c.v0) * k, c.cut ? 'tc cut' : 'tc');
      if (R.kitchen && w.mods) {
        // нижние шкафы по модулям, столешница, цоколь
        for (const m of w.mods) {
          const cls = m.t === 'filler' ? 'mod fl' : m.t === 'cornerS' ? 'mod cr' : ['dw', 'hob', 'sink'].includes(m.t) ? 'mod ap' : 'mod';
          s += R_(X(m.u0), Y(870), (m.u1 - m.u0) * k, 770 * k, cls) + R_(X(m.u0), Y(100), (m.u1 - m.u0) * k, 100 * k, 'plinth');
          const sl = m.t === 'mod' ? m.label.replace('шкаф ', '') : m.t === 'hob' ? 'плита' : m.t === 'sink' ? 'мойка' : m.t === 'dw' ? 'ПММ' : m.t === 'corner' ? 'угловой' : m.t === 'cornerS' ? 'угол' : '';
          if (sl && (m.u1 - m.u0) * k > 18) s += T_(X((m.u0 + m.u1) / 2), Y(470), sl, 'ml', 'middle');
        }
        const run = [Math.min(...w.mods.map(m => m.u0)), Math.max(...w.mods.map(m => m.u1))];
        s += R_(X(run[0]), Y(900), (run[1] - run[0]) * k, 30 * k, 'ctop');
      }
      for (const f of w.fix) {
        const fx = X(f.u0), fw = (f.u1 - f.u0) * k, fy = Y(f.v1), fh = (f.v1 - f.v0) * k;
        if (['dw', 'sink', 'hob'].includes(f.t) && R.kitchen) continue;
        if (f.t === 'mirror') { s += R_(fx + 2, fy, fw - 4, fh, 'mir'); continue; }
        if (f.t === 'shower') { s += R_(fx, Y(100), fw, 100 * k, 'fx') + R_(fx, fy, fw, fh, 'glass') + T_(fx + fw / 2, Y(1500), 'душ', 'fl', 'middle'); continue; }
        if (f.t === 'toilet') { s += R_(fx + fw * 0.1, Y(800), fw * 0.8, 400 * k, 'fx') + R_(fx, Y(400), fw, 400 * k, 'fx') + T_(fx + fw / 2, Y(220), 'унитаз', 'fl', 'middle'); continue; }
        if (f.t === 'towel') { s += R_(fx, fy, fw, fh, 'fx tw'); for (let i = 1; i < 6; i++) s += L_([[fx, fy + fh * i / 6], [fx + fw, fy + fh * i / 6]], 'twb'); continue; }
        s += R_(fx, fy, fw, fh, f.t === 'upper' || f.t === 'hood' || f.t === 'fridge' ? 'fx up' : 'fx') + (fw > 24 ? T_(fx + fw / 2, fy + Math.min(fh / 2 + 3, 14), f.label, 'fl', 'middle') : '');
      }
      // проёмы
      for (const o of w.ops) {
        const ox = X(o.u0), ow = (o.u1 - o.u0) * k, oy = Y(o.v1), oh = (o.v1 - o.v0) * k;
        s += R_(ox, oy, ow, oh, o.kind === 'win' ? 'opw' : 'opd') + T_(ox + ow / 2, oy + 12, o.mark, 'om', 'middle');
        if (o.kind === 'win') s += T_(ox + ow / 2, oy + oh + 10, `низ ${F(o.v0)}`, 'ph', 'middle');
      }
      // выводы
      const marks = [];
      for (const p of w.pts) {
        const px = X(p.u), py = Y(p.v);
        if (p.net === 'w') {
          if (p.inWall) s += L_([[px, base], [px, py]], p.k === 'h' ? 'pipe h' : 'pipe c');
          s += `<circle cx="${r1(px)}" cy="${r1(py)}" r="3.6" class="pw ${p.k}"/>`;
        } else if (p.net === 'k') {
          if (p.k === 'riser') s += R_(px - 6, Y(H), 12, H * k, 'riser') + T_(px, Y(H) + 10, 'стояк', 'ph', 'middle');
          else s += `<circle cx="${r1(px)}" cy="${r1(base - 4)}" r="${p.d === 'Ø110' ? 6 : 4.5}" class="pk"/>`;
        } else {
          const sq = ['out', 'sw', 'th', 'kup'].includes(p.k);
          s += sq ? R_(px - 3.6, py - 3.6, 7.2, 7.2, 'pe ' + p.k) : `<circle cx="${r1(px)}" cy="${r1(py)}" r="3.8" class="pe ${p.k}"/>`;
        }
        if (p.net !== 'k' || p.k === 'k') marks.push(p);
      }
      // высоты — у точек, расстояния от угла — цепочкой под стеной
      const seen = [];
      for (const p of w.pts) {
        if (p.net === 'k' && p.k === 'riser') continue;
        const px = X(p.u), py = p.net === 'k' ? base - 4 : Y(p.v);
        const lab = p.net === 'k' ? p.d : p.inWall === false ? 'из пола' : F(p.v);
        if (seen.some(q => Math.abs(q[0] - px) < 30 && Math.abs(q[1] - py) < 10)) continue;
        seen.push([px, py]);
        s += T_(px + 6, py - 5, lab, p.net === 'w' ? 'ph w' : p.net === 'k' ? 'ph k' : 'ph e', 'start');
      }
      const us = [...new Set(w.pts.filter(p => p.k !== 'riser').map(p => Math.round(p.u / 5) * 5))].sort((a, b) => a - b);
      const chain = [];
      for (const u of us) if (!chain.length || u - chain[chain.length - 1] >= 60) chain.push(u);
      s += L_([[X(0), base + 16], [X(w.len), base + 16]], 'dl');
      for (const u of chain) s += L_([[X(u), base + 11], [X(u), base + 21]], 'dl') + `<text transform="translate(${r1(X(u) + 3)},${r1(base + 26)}) rotate(90)" class="dv">${F(u)}</text>`;
      s += L_([[X(0), base + 11], [X(0), base + 21]], 'dl') + L_([[X(w.len), base + 11], [X(w.len), base + 21]], 'dl');
      // линия плитки
      if (!R.kitchen) s += L_([[X(0), Y(WZP.tileH)], [X(w.len), Y(WZP.tileH)]], 'tl') + T_(X(w.len) - 2, Y(WZP.tileH) - 3, `плитка до ${F(WZP.tileH)}`, 'ph', 'end');
      x0 += w.len * k + gap;
    }
    const Ht = base + 70;
    return `<svg class="wz-svg" xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${Math.round(Wd)} ${Math.round(Ht)}" width="${Math.round(Wd)}" height="${Math.round(Ht)}" role="img" aria-label="${esc(RN[R.id])}: развёртка стен">${s}</svg>`;
  }
  // план комнаты сверху: какая стена какой буквой
  function keySvg(R) {
    const b = R.box, k = Math.min(150 / (b.x1 - b.x0), 120 / (b.y1 - b.y0)), w = (b.x1 - b.x0) * k, h = (b.y1 - b.y0) * k, ox = 26, oy = 24;
    const X = v => ox + (v - b.x0) * k, Y = v => oy + (v - b.y0) * k;
    let s = R_(ox, oy, w, h, 'kr');
    for (const f of model.furniture) { const cx = (f.x0 + f.x1) / 2, cy = (f.y0 + f.y1) / 2; if (cx > b.x0 && cx < b.x1 && cy > b.y0 && cy < b.y1 && WZP.fix[f.t]) s += R_(X(f.x0), Y(f.y0), (f.x1 - f.x0) * k, (f.y1 - f.y0) * k, 'kf'); }
    const L = { N: [ox + w / 2, oy - 6], S: [ox + w / 2, oy + h + 14], W: [ox - 10, oy + h / 2 + 4], E: [ox + w + 10, oy + h / 2 + 4] };
    for (const wl of R.walls) s += T_(L[wl.dir][0], L[wl.dir][1], wl.letter, 'kl', 'middle');
    s += T_(ox + w / 2, oy + h + 30, 'план, север сверху', 'ph', 'middle');
    return `<svg class="wz-key" xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${Math.round(w + 52)} ${Math.round(h + 62)}" width="${Math.round(w + 52)}" height="${Math.round(h + 62)}" role="img" aria-label="План: буквы стен">${s}</svg>`;
  }
  function legend(R) {
    return '<div class="fp-legend wz-leg">' +
      '<span><i class="lg wz-c"></i>холодная вода</span><span><i class="lg wz-h"></i>горячая вода</span><span><i class="lg wz-k"></i>канализация из пола</span>' +
      '<span><i class="lg wz-e"></i>розетка</span><span><i class="lg wz-o"></i>вывод, выключатель</span>' + (R.kitchen ? '' : '<span><i class="lg wz-kup"></i>коробка уравнивания потенциалов</span>') +
      (R.kitchen ? '<span><i class="lg wz-m"></i>техника</span><span><i class="lg wz-f"></i>добор</span>' : '') + '<span><i class="lg wz-cut"></i>подрезанная плитка</span></div>';
  }
  function roomHtml(R) {
    let h = `<div class="wz-head">${keySvg(R)}<div class="wz-ht"><h2>${RN[R.id]}</h2><p class="fp-muted">Стены — как их видно из комнаты, по часовой стрелке. Цифры у точек — высота от чистого пола; под стеной — расстояния от левого угла. ` +
      (R.kitchen ? 'Нижние шкафы — по модулям: техника на своих местах, между ней — шкафы 600, 450 и 300, остатки — доборы у угла и у холодильника.' : `Плитка 300 × 600 — до ${F(WZP.tileH)} мм, раскладка от середины стены${R.id === 'bath1' ? '; за ванной ниже борта плитки нет' : ''}.`) + '</p></div></div>';
    h += `<div class="wz-wrap" tabindex="0">${roomSvg(R)}</div>` + legend(R);
    return h;
  }
  // ---- что где: таблица выводов ----
  function ptsTable(R) {
    const rows = [];
    for (const w of R.walls) for (const p of w.pts.slice().sort((a, b) => a.u - b.u)) {
      const what = p.net === 'w' ? (p.k === 'h' ? 'горячая вода' : 'холодная вода') : p.net === 'k' ? (p.k === 'riser' ? `стояк ${p.d}` : `канализация ${p.d}`) : WZP.elec[p.k] || p.k;
      const how = p.net === 'w' ? (p.inWall ? `${esc(p.fixture.toLowerCase())}: вывод в стене, труба из пола в штробе` : `${esc(p.fixture.toLowerCase())}: из пола внутри шкафа, ${F(p.off)} мм от стены`)
        : p.net === 'k' ? (p.k === 'riser' ? 'в углу, в коробе до потолка' : `${esc(p.fixture.toLowerCase())}: из пола, ${F(p.off)} мм от стены`) : esc(p.label);
      rows.push([`<b>${w.letter}</b>`, what, { v: F(Math.round(p.u / 5) * 5) }, { v: p.net === 'k' || p.inWall === false ? 'пол' : F(p.v) }, how]);
    }
    return '<h2>Выводы по стенам</h2>' + table(['Стена', 'Что', { t: 'От левого угла', n: 1 }, { t: 'Высота', n: 1 }, 'Как'], rows) +
      '<p class="fp-muted">Горячая — слева, холодная — справа, между ними 150 мм: под эксцентрики смесителя. Высоты: раковина — 550, ванна — 800, душ — 1 100, унитаз — 200. Канализация — из пола, к сифону и унитазу — гибкой гофрой или отводом.</p>';
  }
  function tileRoom(R) {
    const t = R.tile, f = R.floor;
    let rows = [[`Стены, ${WZP.wt[0]} × ${WZP.wt[1]}`, { v: F(t.net, 1) }, { v: F(t.whole) }, { v: F(t.cut) }, { v: F(t.buy) }, { v: F(t.m2, 2) }]];
    if (f) rows.push([`Пол, ${WZP.ft[0]} × ${WZP.ft[1]}`, { v: F(f.net, 1) }, { v: F(f.cells - f.cut) }, { v: F(f.cut) }, { v: F(f.buy) }, { v: F(f.buy * WZP.ft[0] * WZP.ft[1] / 1e6, 2) }]);
    return table(['Где', { t: 'Площадь, м²', n: 1 }, { t: 'Целых', n: 1 }, { t: 'Подрезать', n: 1 }, { t: 'Купить, шт', n: 1 }, { t: 'Купить, м²', n: 1 }], rows);
  }
  function kitchenChecks(R) {
    let h = '<h2>Модули и розетки</h2>';
    const rows = [];
    for (const w of R.walls) for (const m of (w.mods || [])) rows.push([`<b>${w.letter}</b>`, esc(m.label), { v: F(Math.round(m.u0)) }, { v: F(Math.round(m.u1 - m.u0)) }]);
    h += table(['Стена', 'Модуль', { t: 'От левого угла', n: 1 }, { t: 'Ширина', n: 1 }], rows);
    h += '<ul class="el-chk">' + P.checks.map(c => `<li class="${c.ok ? 'ok' : 'bad'}"><b>${c.ok ? '✓' : '✗'} ${esc(c.label)}</b> — стена ${c.wall}, в модуле «${esc(c.mod)}», ${F(c.gap)} мм от его стенки, на ${F(c.v)}.</li>`).join('') + '</ul>';
    h += '<p class="fp-muted">Розетки под столешницей — не за техникой и не ближе 60 мм к стенке шкафа: тогда до них можно добраться, сняв ящик. Вывод варочной панели и розетка духовки расположены в соседних шкафах — за встроенной духовкой к ним не подобраться. Над столешницей розетки — на 1 100, между ней и верхними шкафами.</p>';
    return h;
  }
  function tileHtml() {
    let h = '<h2>Плитка: сколько и как класть</h2>';
    const rows = [];
    let buyW = 0, buyF = 0, netW = 0;
    for (const R of P.rooms) {
      rows.push([`<b>${RN[R.id]}</b>${R.kitchen ? '<span class="sub">фартук от столешницы до шкафов</span>' : `<span class="sub">стены до ${F(WZP.tileH)}</span>`}`, { v: F(R.tile.net, 1) }, { v: F(R.tile.whole) }, { v: F(R.tile.cut) }, { v: F(R.tile.buy) }, { v: F(R.tile.m2, 2) }]);
      buyW += R.tile.m2; netW += R.tile.net;
      if (R.floor) { rows.push([`${RN[R.id]}: пол`, { v: F(R.floor.net, 1) }, { v: F(R.floor.cells - R.floor.cut) }, { v: F(R.floor.cut) }, { v: F(R.floor.buy) }, { v: F(R.floor.buy * WZP.ft[0] * WZP.ft[1] / 1e6, 2) }]); buyF += R.floor.buy * WZP.ft[0] * WZP.ft[1] / 1e6; }
    }
    h += table(['Где', { t: 'Площадь, м²', n: 1 }, { t: 'Целых', n: 1 }, { t: 'Подрезать', n: 1 }, { t: 'Купить, шт', n: 1 }, { t: 'Купить, м²', n: 1 }], rows);
    h += `<p class="fp-muted">Всего плитки на стены — ${F(buyW, 1)} м² на ${F(netW, 1)} м² стен, на пол санузлов — ${F(buyF, 1)} м². «Купить» — целые плитки и подрезка: из одной плитки берут два куска, если они помещаются, плюс 5 % на бой. Коробка 300 × 600 — обычно 1,44 м², 8 плиток; 600 × 600 — 1,44 м², 4 плитки: сверьте с коробками выбранной плитки.</p>`;
    h += '<h2>Как класть</h2><ul class="el-how">' +
      `<li><b>Высота ${F(WZP.tileH)}</b> — ровно 8 рядов по 300 мм от пола: сверху подрезки нет. Выше — влагостойкая краска.</li>` +
      '<li><b>От середины стены</b> — целая плитка или шов посередине, смотря где крайние куски выходят больше: узких полосок у углов не будет.</li>' +
      '<li><b>Ванну ставят до плитки</b>: плитка нависает над бортом, шов — силиконовый. Ниже борта за ванной плитку не кладут, экран ванны — пластиковый или на каркасе.</li>' +
      '<li><b>Гидроизоляция</b> — пол санузлов с заходом на стены 300 мм, в душе — до 2 м; углы — лентой.</li>' +
      '<li><b>Выводы воды</b> — до плитки на нужной высоте и вровень с будущей плиткой: фитинг выступает на толщину клея и плитки.</li></ul>';
    const est = pr('tileWall');
    h += `<p class="fp-muted">В смете плитка стен — по этой раскладке: ${F(buyW, 1)} м² по ${F(est)} ₽ с клеем и затиркой; укладка — по площади стен, ${F(netW, 1)} м².</p>`;
    return h;
  }
  function renderSide() {
    const tot = P.rooms.reduce((s, R) => s + R.tile.m2 + (R.floor ? R.floor.buy * WZP.ft[0] * WZP.ft[1] / 1e6 : 0), 0);
    const pts = P.rooms.reduce((s, R) => s + R.walls.reduce((q, w) => q + w.pts.length, 0), 0);
    by('wzSummary').innerHTML = `<div class="fp-stat"><b>${pts}</b><span>${plural(pts, 'вывод', 'вывода', 'выводов')} на развёртках</span></div><div class="fp-range">плитки — ${F(tot, 1)} м²</div>` +
      '<div class="fp-kv">' + P.rooms.map(R => `<span>${RN[R.id]}</span><b>${F(R.tile.m2 + (R.floor ? R.floor.buy * WZP.ft[0] * WZP.ft[1] / 1e6 : 0), 1)} м²</b>`).join('') +
      `<span>Розетки кухни</span><b>${P.checks.every(c => c.ok) ? 'все доступны' : `${P.checks.filter(c => !c.ok).length} за техникой`}</b></div>`;
    by('wzSubtitle').textContent = `развёртки стен с выводами, модули кухни, плитка`;
    by('wzFooter').textContent = 'Санузлы и кухня дома 13 × 9 м: выводы — по модели сетей, высоты — по типовым приборам; под конкретную сантехнику сверьте с её инструкцией.';
    for (const b of root.querySelectorAll('[data-wall]')) b.setAttribute('aria-pressed', String(+b.dataset.wall === T));
  }
  function render() {
    root.dataset.drawing = mode;
    const R = mode === 'tile' ? null : room(mode);
    by('wzDrawCard').hidden = !R;
    by('wzDrawCard').innerHTML = R ? roomHtml(R) : '';
    by('wzTables').innerHTML = R ? ptsTable(R) + (R.kitchen ? kitchenChecks(R) : '') + '<h2>Плитка</h2>' + tileRoom(R) : tileHtml();
    for (const b of root.querySelectorAll('[data-view]')) b.setAttribute('aria-pressed', String(b.dataset.view === mode));
    renderSide();
  }
  function setView(v) { mode = v; render(); root.scrollTop = 0; }
  function setT(t, notify = false) {
    t = +t;
    if (model && t === T && model.vkey === VKEY()) return;
    T = t; model = buildLayout(T, FOUND.W, FOUND.H, 'fbs'); P = wzPlan(model);
    if (!root.hidden) render();
    if (notify && api.onWall) api.onWall(T);
  }
  root.addEventListener('click', e => {
    const b = e.target.closest('button');
    if (!b) return;
    if (b.dataset.view) setView(b.dataset.view);
    else if (b.dataset.wall) setT(b.dataset.wall, true);
  });
  by('wzBack').onclick = () => close();
  by('wzPrint').onclick = () => window.print();
  root.addEventListener('keydown', e => { if (e.key === 'Escape') { e.stopPropagation(); close(); } });
  function open(t) {
    if (t) setT(t); else if (!model) setT(T);
    root.hidden = false; document.body.classList.add('floor-open');
    render();
    by('wzBack').focus({ preventScroll: true });
  }
  function close() {
    root.hidden = true;
    if (!document.querySelector('.fp-app:not([hidden])')) document.body.classList.remove('floor-open');
    if (api.onClose) api.onClose();
  }
  Object.assign(api, { open, close, setT, isOpen: () => !root.hidden,
    setView: v => { if (VIEWS.some(q => q[0] === v)) { if (!root.hidden) setView(v); else mode = v; } },
    refresh: () => { if (model && !root.hidden) render(); }, _P: () => P });
  return api;
}
