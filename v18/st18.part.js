// ---------- печь-камин и дымоход: разрез по трубе, план у печи, ведомость и проверки ----------
// Разрез — по оси трубы с севера на юг: печь, сэндвич, разделка в своде, проход через кровлю, конёк и линия 10°.
// План — угол кухни у печи: отступы, ось трубы, зона перед дверкой, стропила с ригелями над печью, воздух с улицы.
function initStPanel() {
  const F = ruFmt;
  const esc = s => String(s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const EL = v => (Math.abs(v) < 0.5 ? '±0,000' : (v > 0 ? '+' : '−') + F(Math.abs(v) / 1000, 3));
  const VIEWS = [['sec', 'Разрез по трубе'], ['plan', 'План у печи'], ['list', 'Ведомость и проверки']];
  const ICON_BACK = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M15 5l-7 7 7 7"/></svg>';
  let T = WALL_T, model = null, P = null, mode = 'sec', cover = 'prof';
  const api = { onWall: null, onClose: null, price: null, priceW: null };
  const root = document.createElement('section');
  root.id = 'stApp'; root.className = 'fp-app st-app'; root.hidden = true; root.setAttribute('aria-label', 'Печь и дымоход');
  root.innerHTML = `
  <header class="fp-head">
    <button type="button" class="fp-back" id="stBack">${ICON_BACK}<span>Модель дома</span></button>
    <div class="fp-title"><h1>Печь и дымоход</h1><p id="stSubtitle"></p></div>
    <div class="fp-actions">
      <button type="button" class="chip" id="stPrint">Печать</button>
    </div>
  </header>
  <nav class="fp-nav" aria-label="Лист печи и дымохода">${VIEWS.map(([k, t]) => `<button type="button" class="chip" data-view="${k}" aria-pressed="${k === 'sec'}">${t}</button>`).join('')}</nav>
  <div class="fp-work">
    <main class="fp-main">
      <div class="fp-card st-card" id="stDrawCard"></div>
      <div class="fp-card fp-tables" id="stTables"></div>
    </main>
    <aside class="fp-aside">
      <div class="fp-card" id="stSummary"></div>
      <div class="fp-card fp-note"><p>Отступы и трубу сверьте с паспортом печи и дымохода.</p></div>
    </aside>
  </div>
  <footer class="fp-footer" id="stFooter"></footer>`;
  document.body.appendChild(root);
  const by = id => root.querySelector('#' + id);
  const pr = k => (api.price ? api.price(k) : (ESTP[k] || {}).p || 0);
  const prw = k => (api.priceW ? api.priceW(k) : (ESTP[k] || {}).w || 0);
  const table = (heads, rows) => '<div class="fp-tw"><table class="fp-t"><thead><tr>' + heads.map(h => `<th${h.n ? ' class="n"' : ''}>${h.t ?? h}</th>`).join('') + '</tr></thead><tbody>' +
    rows.map(r => '<tr>' + r.map(c => (typeof c === 'object' && c !== null ? `<td class="n">${c.v}</td>` : `<td>${c}</td>`)).join('') + '</tr>').join('') + '</tbody></table></div>';
  const r1 = v => Math.round(v * 10) / 10;
  const SVG = (w, h, body, label) => `<svg class="st-svg" xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${Math.round(w)} ${Math.round(h)}" width="${Math.round(w)}" height="${Math.round(h)}" role="img" aria-label="${esc(label)}">${body}</svg>`;
  const T_ = (x, y, s, cls = '', a = 'start') => `<text x="${r1(x)}" y="${r1(y)}" text-anchor="${a}"${cls ? ` class="${cls}"` : ''}>${esc(s)}</text>`;
  const R_ = (x, y, w, h, cls) => `<rect x="${r1(Math.min(x, x + w))}" y="${r1(Math.min(y, y + h))}" width="${r1(Math.abs(w))}" height="${r1(Math.abs(h))}" class="${cls}"/>`;
  const L_ = (pts, cls) => `<path d="M${pts.map(p => `${r1(p[0])} ${r1(p[1])}`).join('L')}" class="${cls}"/>`;
  const PG = (pts, cls) => `<polygon points="${pts.map(p => `${r1(p[0])},${r1(p[1])}`).join(' ')}" class="${cls}"/>`;
  const tick = (x, y) => L_([[x - 3, y + 3], [x + 3, y - 3]], 'dl');
  const dimH = (x0, x1, y, s, up = false) => L_([[x0, y], [x1, y]], 'dl') + tick(x0, y) + tick(x1, y) + T_((x0 + x1) / 2, y + (up ? -4 : 11), s, 'dt', 'middle');
  const dimV = (x, y0, y1, s, left = false) => L_([[x, y0], [x, y1]], 'dl') + tick(x, y0) + tick(x, y1) +
    `<text transform="translate(${r1(x + (left ? -5 : 11))},${r1((y0 + y1) / 2)}) rotate(-90)" text-anchor="middle" class="dt">${esc(s)}</text>`;
  // выноска: точка, линия, подпись в две строки
  const lab = (x1, y1, x2, y2, t1, t2, a = 'start') => L_([[x1, y1], [x2, y2]], 'ld') + `<circle cx="${r1(x1)}" cy="${r1(y1)}" r="2" class="ldot"/>` +
    T_(x2 + (a === 'start' ? 4 : -4), y2 - 2, t1, 'nt', a) + (t2 ? T_(x2 + (a === 'start' ? 4 : -4), y2 + 10, t2, 'ns', a) : '');

  // ---- разрез по оси трубы: север слева ----
  function secSvg() {
    const L = model, rf = L.sys.roof, R = ROOF, cov = COVERS[cover], z = P.z, y = P.y, ro = P.rOut, ri = P.rIn, f = P.f, Tw = L.T;
    const yMin = -R.eave - 450, yMax = rf.yR + 250, zMin = -420, zMax = z.top + 260, k = 0.13;
    const ox = 16, oy = 34, W = ox + (yMax - yMin) * k + 118, Hh = oy + (zMax - zMin) * k + 24;
    const X = v => ox + (v - yMin) * k, Y = v => oy + (zMax - v) * k;
    // прямоугольник в координатах разреза: y — с севера на юг, z — вверх, мм
    const RZ = (y0, y1, z0, z1, cls) => R_(X(Math.min(y0, y1)), Y(Math.max(z0, z1)), Math.abs(y1 - y0) * k, Math.abs(z1 - z0) * k, cls);
    const zb = rf.zb, zt = rf.zt, zr = v => rf.zr(v, cov), zi = rf.zIn;
    let s = T_(8, 16, `Разрез по оси трубы с севера на юг, мм · ось в ${F(P.x)} мм от западной грани дома`, 'h');
    s += '<defs><pattern id="stHatch" width="7" height="7" patternUnits="userSpaceOnUse" patternTransform="rotate(45)"><path d="M0 0V7" class="hl"/></pattern>' +
      '<pattern id="stWool" width="10" height="6" patternUnits="userSpaceOnUse"><path d="M0 3 Q2.5 0 5 3 T10 3" class="wl"/></pattern></defs>';
    // пол, стена, пояса, мауэрлат
    s += RZ(Tw, yMax, -100, 0, 'flr') + L_([[X(Tw), Y(0)], [X(yMax), Y(0)]], 'fl');
    s += RZ(0, Tw, -100, rf.z.masonry, 'blk') + RZ(0, Tw, -100, rf.z.masonry, 'hat');
    s += RZ(0, 100, rf.z.masonry, rf.z.top, 'eps') + RZ(100, Tw, rf.z.masonry, rf.z.top, 'conc') + RZ(0, Tw, zMin, -100, 'conc');
    s += RZ(R.ml.off, R.ml.off + R.ml.b, rf.z.top, rf.z.top + R.ml.h, 'wd');
    // свод и кровля: утеплитель между стропилами, сверху покрытие, снизу отделка свода
    const ys = [-R.eave, rf.yR, yMax];
    s += PG([...ys.map(v => [X(v), Y(zb(v))]), ...ys.slice().reverse().map(v => [X(v), Y(zt(v))])], 'ins');
    s += PG([...ys.map(v => [X(v), Y(zt(v))]), ...ys.slice().reverse().map(v => [X(v), Y(zr(v))])], 'rfc');
    const yv = [Tw, rf.yR, yMax];
    s += PG([...yv.map(v => [X(v), Y(zi(v))]), ...yv.slice().reverse().map(v => [X(v), Y(zb(v))])], 'und');
    s += L_(yv.map(v => [X(v), Y(zi(v))]), 'fin');
    // ригели поперёк стропил — в 130 мм от трубы
    const hdr = P.hdr, hb = hdr.b, b0 = hdr.y0, b1 = hdr.y1;
    for (const [a, b] of [[b0 - hb, b0], [b1, b1 + hb]]) s += PG([[X(a), Y(zb(a))], [X(b), Y(zb(b))], [X(b), Y(zt(b))], [X(a), Y(zt(a))]], 'wd');
    // разделка: короб с базальтовой ватой от свода до кровли, снизу — стальной лист
    const boxP = [[X(b0), Y(zi(b0))], [X(b1), Y(zi(b1))], [X(b1), Y(zr(b1))], [X(b0), Y(zr(b0))]];
    s += PG(boxP, 'wool') + PG(boxP, 'woolp');
    s += L_([[X(b0 - 50), Y(zi(b0 - 50)) + 1.5], [X(b1 + 50), Y(zi(b1 + 50)) + 1.5]], 'steel');
    // печь: колосник, дверка на южной стороне; воздух с улицы — за плоскостью разреза, у пола
    s += RZ(f.y0, f.y1, 0, z.outlet, 'stove') + RZ(f.y1 - 2, f.y1 + 18, STOVE.h * 0.3, STOVE.h * 0.72, 'door');
    s += L_([[X(f.y0) + 3, Y(z.grate)], [X(f.y1) - 3, Y(z.grate)]], 'grate');
    s += RZ(-40, f.y0 + 120, 60, 160, 'air');
    // труба: старт на печи, сэндвич, стыки с хомутами, зонт с сеткой
    const zs = z.outlet + STP.start, zc = z.top - STP.cap;
    s += PG([[X(y - ri), Y(z.outlet)], [X(y + ri), Y(z.outlet)], [X(y + ro), Y(zs)], [X(y - ro), Y(zs)]], 'pipeo');
    s += RZ(y - ro, y + ro, zs, zc, 'pipeo') + RZ(y - ri, y + ri, z.outlet, zc, 'pipei');
    const joints = [zs]; for (let j = 0; j < P.n1; j++) joints.push(zs + (j + 1) * 1000); if (P.n05) joints.push(zs + P.n1 * 1000 + 500);
    for (const zj of joints) s += L_([[X(y - ro) - 2.5, Y(zj)], [X(y + ro) + 2.5, Y(zj)]], 'clamp');
    s += PG([[X(y - ro - 70), Y(zc + 110)], [X(y), Y(z.top)], [X(y + ro + 70), Y(zc + 110)]], 'capz') + L_([[X(y - ro), Y(zc + 40)], [X(y + ro), Y(zc + 40)]], 'mesh');
    // тройник с ревизией внизу и кронштейн к стене
    const zt0 = zs + 140;
    s += RZ(y + ro, y + ro + 80, zt0, zt0 + 170, 'pipeo');
    const zbk = Math.min(zi(y) - 300, z.outlet + 1300);
    s += L_([[X(Tw), Y(zbk)], [X(y - ro), Y(zbk)]], 'brk');
    // мастер-флеш и растяжки над кровлей
    const zrf = zr(y);
    s += PG([[X(y - ro - 110), Y(zr(y - ro - 110))], [X(y - ro), Y(zr(y - ro) + 150)], [X(y + ro), Y(zr(y + ro) + 150)], [X(y + ro + 110), Y(zr(y + ro + 110))]], 'flash');
    const zk = zrf + P.over * 0.62;
    if (P.over > STP.brace) for (const d of [-1, 1]) { const yy = y + d * 1250; s += L_([[X(y + d * ro), Y(zk)], [X(yy), Y(zr(yy))]], 'brace'); }
    // конёк, линия 10° от конька, нужная высота
    const zR = z.ridge;
    s += `<circle cx="${r1(X(rf.yR))}" cy="${r1(Y(zR))}" r="3" class="ridge"/>` + T_(X(rf.yR) - 6, Y(zR) - 8, `конёк ${EL(zR)}`, 'ms', 'end');
    s += L_([[X(rf.yR), Y(zR)], [X(yMin), Y(zR - (rf.yR - yMin) * Math.tan(10 * Math.PI / 180))]], 'l10');
    { const dy = 650; s += T_(X(rf.yR - dy), Y(zR - dy * Math.tan(10 * Math.PI / 180)) - 6, 'линия 10° от конька', 'ms', 'end'); }
    s += L_([[X(y) - 30, Y(z.min)], [X(y) + 30, Y(z.min)]], 'minl') + T_(X(y) - 34, Y(z.min) + 3, `нужно ${EL(z.min)}`, 'ms', 'end');
    // размеры: слева от трубы — по высоте, внизу — от стены, вверху — до конька
    s += dimV(X(f.y1) + 14, Y(0), Y(z.outlet), F(z.outlet));
    s += dimV(X(y - ro) - 16, Y(zrf), Y(z.top), `над кровлей ${F(Math.round(P.over))}`, true);
    s += dimV(X(-R.eave - 300), Y(z.grate), Y(z.top), `от колосника ${F(Math.round(z.top - z.grate))}`, true);
    s += L_([[X(-R.eave - 330), Y(z.grate)], [X(f.y0), Y(z.grate)]], 'ld');
    s += dimH(X(Tw), X(y), Y(0) + 16, F(y - Tw)) + dimH(X(y), X(rf.yR), Y(z.top) - 10, `до конька ${F(Math.round(P.pen.dr))}`, true);
    s += dimH(X(b0), X(y - ro), Y(zr(b0)) - 26, F(STP.gap), true) + dimH(X(y + ro), X(b1), Y(zr(b1)) - 26, F(STP.gap), true);
    // отметки справа
    const xm = X(yMax) + 4;
    for (const [v, t] of [[0, 'пол'], [z.outlet, 'выход'], [zi(y), 'свод'], [zrf, 'кровля'], [z.top, 'верх']])
      s += L_([[X(yMax) - 6, Y(v)], [xm, Y(v)]], 'ld') + T_(xm + 3, Y(v) + 3, `${EL(v)} ${t}`, 'ms');
    // выноски — справа от трубы: в комнате под сводом и над кровлей
    const xl = X(y + 700), xr = X(y + 1200);
    s += lab(X(y + ro), Y(zt0 + 85), xl, Y(zt0 + 85), 'тройник с ревизией', 'чистить сажу снизу');
    s += lab(X(y + ri), Y(z.outlet + 700), xl, Y(z.outlet + 760) - 34, 'сэндвич 150/250', 'нержавейка, внутри базальтовая вата');
    s += lab(X((Tw + y - ro) / 2), Y(zbk), xl, Y(zbk) - 28, 'кронштейн к стене', `от трубы до штукатурки ${F(P.toWall.pipe)} мм`);
    s += lab(X((f.y0 + f.y1) / 2), Y(z.outlet * 0.6), xl, Y(z.outlet * 0.6) + 14, `печь-камин ~${F(STOVE.kw)} кВт`, `${F(STOVE.w)} × ${F(STOVE.d)}, высота ${F(STOVE.h)}`);
    s += lab(X(Tw + 60), Y(110), xl, Y(110) + 40, `воздух с улицы Ø${F(P.air.d)}`, 'за разрезом, у пола: решётка с сеткой');
    s += lab(X((b0 + b1) / 2 + 40), Y((zi((b0 + b1) / 2 + 40) + zb((b0 + b1) / 2 + 40)) / 2), xr, Y(zi(y + 1200)) + 40, `разделка ${F(P.box.a)} × ${F(P.box.a)}`, 'базальтовая вата, снизу стальной лист');
    s += lab(X(b1 + hb / 2), Y((zb(b1 + hb / 2) + zt(b1 + hb / 2)) / 2), xr, Y(zi(y + 1200)) + 76, `ригели ${F(R.raft.b)} × ${F(R.raft.h)}`, 'стропило над печью вырезано');
    s += lab(X(y + ro + 60), Y(zr(y + ro + 60) + 40), xr, Y(zr(y + 1200)) - 78, 'мастер-флеш под 22°', 'ставят вместе с покрытием');
    if (P.over > STP.brace) s += lab(X(y + 620), Y(zk - 0.5 * (zk - zr(y + 1250))), xr, Y(zk) - 4, 'растяжки — три троса', `труба выше кровли на ${F(P.over / 1000, 1)} м`);
    s += lab(X(y + ro + 30), Y(z.top - 130), xr, Y(z.top) + 14, P.combustibleRoof ? 'зонт с искроуловителем' : 'зонт', P.combustibleRoof ? 'сетка 5 × 5 мм: кровля горючая' : '');
    s += T_(X(Tw / 2), Y(-260), 'пояс', 'ms', 'middle') + T_(X(yMax) - 6, Y(0) + 12, 'керамогранит по стяжке', 'ms', 'end');
    return SVG(W, Hh, s, 'Разрез по оси дымохода');
  }

  // ---- план у печи: северо-западный угол кухни ----
  function planSvg() {
    const L = model, rf = L.sys.roof, R = ROOF, f = P.f, Tw = L.T, kx = P.kx0, ky = P.ky0;
    const x1 = 3300, y1 = 2850, k = 0.22, ox = 40, oy = 44;
    const X = v => ox + v * k, Y = v => oy + v * k;
    let s = T_(8, 18, 'План у печи — северо-западный угол кухни-гостиной, мм от угла дома', 'h');
    s += '<defs><pattern id="stHatch2" width="7" height="7" patternUnits="userSpaceOnUse" patternTransform="rotate(45)"><path d="M0 0V7" class="hl"/></pattern></defs>';
    s += R_(X(0), Y(0), x1 * k, Tw * k, 'blk') + R_(X(0), Y(0), Tw * k, y1 * k, 'blk') + R_(X(0), Y(0), x1 * k, Tw * k, 'hat2') + R_(X(0), Y(0), Tw * k, y1 * k, 'hat2');
    const w = L.walls.find(q => q.id === 'N'), ok = w.openings.find(o => o.a < x1);
    if (ok) s += R_(X(ok.a), Y(0), (Math.min(x1, ok.b) - ok.a) * k, Tw * k, 'win') + L_([[X(ok.a), Y(Tw / 2)], [X(Math.min(x1, ok.b)), Y(Tw / 2)]], 'gl');
    // мебель рядом: тумба ТВ
    for (const q of L.furniture.filter(q => ['tvunit', 'sofa'].includes(q.t) && q.x0 < x1 && q.y0 < y1)) s += R_(X(q.x0), Y(q.y0), (Math.min(x1, q.x1) - q.x0) * k, (Math.min(y1, q.y1) - q.y0) * k, 'furn');
    // зона без горючего вокруг печи и перед дверкой
    const cl = STOVE.clear;
    s += `<rect x="${r1(X(f.x0 - cl))}" y="${r1(Y(f.y0))}" width="${r1((f.x1 - f.x0 + 2 * cl) * k)}" height="${r1((f.y1 - f.y0 + cl) * k)}" rx="${r1(cl * k)}" class="zone"/>`;
    const [sw, sd] = STP.sheet, sx = (f.x0 + f.x1) / 2 - sw / 2;
    s += R_(X(sx), Y(f.y1), sw * k, sd * k, 'prefire');
    // печь и труба
    s += R_(X(f.x0), Y(f.y0), (f.x1 - f.x0) * k, (f.y1 - f.y0) * k, 'stove') + R_(X(f.x0 + 90), Y(f.y1) - 3, (f.x1 - f.x0 - 180) * k, 3, 'door');
    s += `<circle cx="${r1(X(P.x))}" cy="${r1(Y(P.y))}" r="${r1(P.rOut * k)}" class="pipeo"/><circle cx="${r1(X(P.x))}" cy="${r1(Y(P.y))}" r="${r1(P.rIn * k)}" class="pipei"/>`;
    s += L_([[X(P.x - 200), Y(P.y)], [X(P.x + 200), Y(P.y)]], 'axis') + L_([[X(P.x), Y(P.y - 200)], [X(P.x), Y(P.y + 200)]], 'axis');
    const a = P.box.a / 2;
    s += R_(X(P.x - a), Y(P.y - a), 2 * a * k, 2 * a * k, 'boxl');
    // стропила над печью: вырезанное — пунктиром, ригели; разделка
    const hdr = P.hdr;
    for (const q of rf.rafters.filter(q => q.x > 0 && q.x < x1)) {
      const cut = P.hit.includes(q.x);
      s += cut ? L_([[X(q.x), Y(0)], [X(q.x), Y(hdr.y0 - hdr.b)]], 'raf') + L_([[X(q.x), Y(hdr.y1 + hdr.b)], [X(q.x), Y(y1)]], 'raf') : L_([[X(q.x), Y(0)], [X(q.x), Y(y1)]], 'raf');
    }
    s += R_(X(hdr.x0), Y(hdr.y0 - hdr.b), (hdr.x1 - hdr.x0) * k, hdr.b * k, 'wd') + R_(X(hdr.x0), Y(hdr.y1), (hdr.x1 - hdr.x0) * k, hdr.b * k, 'wd');

    // воздух с улицы
    s += R_(X(P.air.x - P.air.d / 2), Y(-150), P.air.d * k, (P.air.pts[1][1] + 150) * k, 'air');
    // размеры
    s += dimH(X(Tw), X(f.x0), Y(f.y1) + 40, F(f.x0 - kx)) + dimH(X(f.x0), X(f.x1), Y(f.y1) + 40, F(f.x1 - f.x0));
    s += dimV(X(f.x1) + 26, Y(ky), Y(f.y0), F(f.y0 - ky)) + dimV(X(f.x1) + 26, Y(f.y0), Y(f.y1), F(f.y1 - f.y0));
    s += dimH(X(0), X(P.x), Y(y1) - 16, `ось трубы ${F(P.x)}`, true) + dimV(X(0) + 10, Y(0), Y(P.y), `${F(P.y)}`);
    s += dimV(X(sx + sw) + 14, Y(f.y1), Y(f.y1 + sd), F(sd)) + dimH(X(sx), X(sx + sw), Y(f.y1 + sd) + 12, F(sw));
    // выноски — в свободном углу плана, справа внизу
    const xl = X(1900), yl = v => Y(1000 + v * 300);
    // по порядку сверху вниз — как точки на плане: выноски не пересекаются
    s += lab(X(P.air.x + P.air.d / 2), Y(250), xl, yl(0), `воздух с улицы Ø${F(P.air.d)}`, 'сквозь стену у пола к печи');
    s += lab(X(P.x + P.rOut * 0.7), Y(P.y + P.rOut * 0.7), xl, yl(1), `ось трубы: x ${F(P.x)}, y ${F(P.y)}`, `Ø${F(P.ch.d)}/${F(P.ch.out)} — та же точка на разметке`);
    s += lab(X(f.x1 - 40), Y(f.y1 - 80), xl, yl(2), `печь ${F(STOVE.w)} × ${F(STOVE.d)}`, `до стены ${F(P.toWall.n)} мм — по паспорту печи`);
    s += lab(X(hdr.x1 - 40), Y(hdr.y1 + hdr.b / 2), xl, yl(3), 'ригели над печью', `в ${F(STP.gap)} мм от трубы, проём ${F(P.box.a)} × ${F(P.box.a)}`);
    s += lab(X(f.x1 + cl * 0.72), Y(f.y1 + cl * 0.25), xl, yl(4), `горючее — не ближе ${F(cl)} мм`, 'мебель, шторы, тумба ТВ');
    s += lab(X(sx + sw * 0.85), Y(f.y1 + sd * 0.75), xl, yl(5), `зона ${F(sw)} × ${F(sd)} перед дверкой`, P.kitchenFloor === 'stone' ? 'пол негорючий — лист не нужен' : 'металлический лист по негорючему картону');
    return SVG(X(x1) + 16, oy + y1 * k + 30, s, 'План у печи');
  }

  // ---- ведомость, проверки, стоимость ----
  function listHtml() {
    let h = '<h2>Проверки по СП 7.13130</h2><ul class="el-chk">' + P.checks.map(c => `<li class="${c.ok ? 'ok' : c.warn ? 'warn' : 'bad'}"><b>${c.ok ? '✓' : c.warn ? '!' : '✗'}</b> ${esc(c.t)}</li>`).join('') + '</ul>';
    h += '<h2>Что купить</h2>' + table(['Что', { t: 'Сколько', n: 1 }, 'В смете'], P.items.map(([t, n, u, key]) => [esc(t), { v: `${F(n, n % 1 ? 1 : 0)} ${u}` }, esc((ESTP[key] || {}).name || '')]));
    const rows = [['stove', 1], ['chimSand', P.n1 + P.n05 * 0.5], ['chimKit', 1], ['chimPass', 1], ['stoveAir', P.airBuy]];
    const sumM = rows.reduce((q, [k2, n]) => q + pr(k2) * n, 0), work = prw('wStove');
    h += '<h2>Сколько стоит</h2>' + table(['Что', { t: 'Кол-во', n: 1 }, { t: '₽', n: 1 }], [
      ...rows.map(([k2, n]) => [esc(ESTP[k2].name), { v: `${F(n, n % 1 ? 1 : 0)} ${ESTP[k2].unit}` }, { v: F(Math.round(pr(k2) * n)) }]),
      ['Установка печи и дымохода', { v: '1 компл' }, { v: F(work) }],
      ['<b>Всего</b>', '', { v: `<b>${F(Math.round(sumM + work))}</b>` }]]);
    h += '<p class="fp-muted">Цены — из сметы, с вашими правками. Растяжки, кронштейн и разделка — в «комплекте» дымохода; если продавец считает их отдельно, поправьте цену комплекта в смете.</p>';
    h += '<h2>Порядок работ</h2><ol class="el-how">' +
      `<li><b>Кладка</b>: в северной стене у пола — отверстие под воздуховод Ø${F(P.air.d)} за печью.</li>` +
      `<li><b>Стропила</b>: над печью вырезать участок стропила и поставить два ригеля ${F(ROOF.raft.b)} × ${F(ROOF.raft.h)} — в ${F(STP.gap)} мм от будущей трубы; проём ${F(P.box.a)} × ${F(P.box.a)} мм.</li>` +
      '<li><b>Кровля</b>: проход трубы оставить, мастер-флеш поставить вместе с покрытием — врезать потом сложнее.</li>' +
      '<li><b>Свод</b>: утеплитель вокруг проёма — только базальтовая вата; пароизоляцию и натяжной потолок к трубе не подводят: вокруг неё — стальной короб разделки, профиль полотна — по коробу, не по трубе (ПВХ мягчеет от тепла).</li>' +
      `<li><b>Печь и труба</b>: печь — на чистый пол; труба строго вертикально, стыки — по ходу дыма, на каждом хомут. ${P.over > STP.brace ? 'Над кровлей — растяжки.' : ''}</li>` +
      '<li><b>Первый протоп</b> — небольшим огнём по инструкции печи, окна открыты: краска печи и смазка трубы прогорают с запахом.</li></ol>';
    return h;
  }
  function renderSide() {
    by('stSummary').innerHTML = `<div class="fp-stat"><b>${F(P.len + STOVE.h / 1000, 1)} м</b><span>верх трубы от пола</span></div>` +
      `<div class="fp-range">над кровлей ${F(P.over / 1000, 1)} м${P.over > STP.brace ? ' — растяжки' : ''}</div>` +
      `<div class="fp-kv"><span>Печь</span><b>~${F(STOVE.kw)} кВт</b><span>Дымоход</span><b>${F(P.ch.d)}/${F(P.ch.out)}</b><span>Трубы</span><b>${P.n1} × 1 м${P.n05 ? ' + 0,5 м' : ''}</b>` +
      `<span>До конька</span><b>${F(P.pen.dr / 1000, 1)} м</b><span>Проверки</span><b>${P.checks.filter(c => c.ok).length} из ${P.checks.length}</b></div>`;
    by('stSubtitle').textContent = `печь ~${F(STOVE.kw)} кВт, сэндвич ${F(P.ch.d)}/${F(P.ch.out)} через свод и кровлю`;
    by('stFooter').textContent = 'Печь-камин и дымоход дома 13 × 9 м. Высоты — по расчёту кровли, нормы — СП 7.13130.2013; размеры печи — типовые, под выбранную модель сверьте с паспортом.';
    for (const b of root.querySelectorAll('[data-wall]')) b.setAttribute('aria-pressed', String(+b.dataset.wall === T));
  }
  function render() {
    root.dataset.drawing = mode;
    const card = by('stDrawCard');
    card.hidden = mode === 'list';
    card.innerHTML = mode === 'sec' ? `<div class="st-wrap" tabindex="0">${secSvg()}</div><p class="fp-caption">Высота трубы — по линии 10° от конька и 5 м от колосника: решает большее.</p>`
      : mode === 'plan' ? `<div class="st-wrap" tabindex="0">${planSvg()}</div><p class="fp-caption">Пунктир — стропила над печью; в круге 500 мм от печи — ничего горючего.</p>` : '';
    by('stTables').hidden = mode !== 'list';
    by('stTables').innerHTML = mode === 'list' ? listHtml() : '';
    for (const b of root.querySelectorAll('[data-view]')) b.setAttribute('aria-pressed', String(b.dataset.view === mode));
    renderSide();
  }
  function setView(v) { mode = v; render(); root.scrollTop = 0; }
  function recalc() { P = stPlan(model, cover); }
  function setT(t, notify = false) {
    t = +t;
    if (model && t === T && model.vkey === VKEY()) return;
    T = t; model = buildLayout(T, FOUND.W, FOUND.H, 'fbs'); recalc();
    if (!root.hidden) render();
    if (notify && api.onWall) api.onWall(T);
  }
  root.addEventListener('click', e => {
    const b = e.target.closest('button');
    if (!b) return;
    if (b.dataset.view) setView(b.dataset.view);
    else if (b.dataset.wall) setT(b.dataset.wall, true);
  });
  by('stBack').onclick = () => close();
  by('stPrint').onclick = () => window.print();
  root.addEventListener('keydown', e => { if (e.key === 'Escape') { e.stopPropagation(); close(); } });
  function open(t) {
    if (t) setT(t); else if (!model) setT(T);
    root.hidden = false; document.body.classList.add('floor-open');
    render();
    by('stBack').focus({ preventScroll: true });
  }
  function close() {
    root.hidden = true;
    if (!document.querySelector('.fp-app:not([hidden])')) document.body.classList.remove('floor-open');
    if (api.onClose) api.onClose();
  }
  Object.assign(api, { open, close, setT, isOpen: () => !root.hidden,
    setView: v => { if (VIEWS.some(q => q[0] === v)) { if (!root.hidden) setView(v); else mode = v; } },
    refresh: () => { if (model) { recalc(); if (!root.hidden) render(); } },
    setCover: () => {}, _P: () => P });
  return api;
}
