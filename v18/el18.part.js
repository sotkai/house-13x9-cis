// ---------- электрощит: однолинейная схема, сборка щита, кабельный журнал ----------
// Схема — лист для электрика: прокручивается вбок, печатается целиком на A3. Сборка — рейки щита по модулям.
function initPanel() {
  const F = ruFmt;
  const esc = s => String(s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const VIEWS = [['sch', 'Однолинейная схема'], ['din', 'Сборка щита'], ['d3', '3D'], ['wire', 'Подключение'], ['cab', 'Кабельный журнал']];
  const ICON_BACK = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M15 5l-7 7 7 7"/></svg>';
  let T = WALL_T, model = null, P = null, mode = 'sch', standalone = false;
  const api = { onWall: null, onClose: null, price: null, onGen: null };
  const root = document.createElement('section');
  root.id = 'elApp'; root.className = 'fp-app el-app'; root.hidden = true; root.setAttribute('aria-label', 'Электрощит');
  root.innerHTML = `
  <header class="fp-head">
    <button type="button" class="fp-back" id="elBack">${ICON_BACK}<span>Модель дома</span></button>
    <div class="fp-title"><h1>Электрощит</h1><p id="elSubtitle"></p></div>
    <div class="fp-actions">
      <button type="button" class="chip" id="elPrint">Печать</button>
    </div>
  </header>
  <nav class="fp-nav" aria-label="Лист щита">${VIEWS.map(([k, t]) => `<button type="button" class="chip" data-view="${k}" aria-pressed="${k === 'sch'}">${t}</button>`).join('')}</nav>
  <div class="el-var" role="group" aria-label="Вариант щита"><span>Резерв:</span><button type="button" class="chip" data-gen="1" aria-pressed="true">С генератором</button><button type="button" class="chip" data-gen="0" aria-pressed="false">Без генератора</button><span class="el-vd" id="elVarDiff"></span></div>
  <div class="fp-work">
    <main class="fp-main">
      <div class="fp-card el-card" id="elSheetCard"><div class="el-sheet" id="elSheet" tabindex="0" aria-label="Однолинейная схема щита, прокручивается вбок"></div><div class="fp-legend" id="elLegend"></div><p class="fp-caption" id="elCaption"></p></div>
      <div class="fp-card el-card" id="elWireCard" hidden><h2 class="el-wh">Что куда подключается в щите</h2><p class="fp-muted el-whint">Нажмите на аппарат или провод — останется только связанное с ним.</p><div class="el-wire" id="elWire" tabindex="0" aria-label="Схема подключения щита"></div><div class="fp-legend" id="elWireLegend"></div><p class="fp-caption" id="elWireCaption"></p></div>
      <div class="fp-card el-card p3d-card" id="el3dCard" hidden><div class="p3d" id="el3d"></div><div class="p3d-bar"><p class="p3d-info" id="el3dInfo"></p><span class="p3d-btns"><button type="button" class="chip" id="el3dPan" aria-pressed="false">Двигать</button><button type="button" class="chip" id="el3dIn" aria-label="Приблизить">+</button><button type="button" class="chip" id="el3dOut" aria-label="Отдалить">−</button><button type="button" class="chip" id="el3dReset">Вернуть вид</button></span></div><details class="fp-muted"><summary>Управление 3D</summary><p>Проведите одним пальцем, чтобы повернуть щит. Двумя пальцами можно сдвигать и приближать модель. На компьютере перетаскивайте левой кнопкой для поворота, правой для сдвига. Колесо меняет масштаб.</p></details></div>
      <div class="fp-card fp-tables" id="elTables"></div>
    </main>
    <aside class="fp-aside">
      <div class="fp-card" id="elSummary"></div>
    </aside>
  </div>
  <footer class="fp-footer" id="elFooter"></footer>
  <div class="el-wf" id="elWireInfo" hidden aria-live="polite"><div class="el-wf-h"><b id="elWfT"></b><button type="button" class="chip" id="elWireAll">Показать всё</button></div><div class="el-wf-b" id="elWfB"></div></div>`;
  document.body.appendChild(root);
  const by = id => root.querySelector('#' + id);

  // ---- однолинейная схема ----
  const CW = 50, LW = 88, X0 = 420, YB = 236, YR = 322, YD = 352, YT = 476, RH = 22;
  const ROWS = [['Линия', l => l.W], ['Аппарат', l => (l.pr.kind === 'qfd' ? `${l.pr.curve}${l.pr.In}` : `${l.pr.curve}${l.pr.In}${l.pr.poles > 1 ? ` ${l.pr.poles}P` : ''}`)],
    ['Утечка', l => (l.pr.kind === 'qfd' ? `${l.pr.dI} мА${l.typeA ? ' A' : ''}` : l.pr.rcd ? `${l.pr.rcd.poles}P ${l.pr.rcd.In}/${l.pr.rcd.dI}` : '—')],
    ['Фаза', l => l.phase.replace(/\+/g, '')], ['P, кВт', l => F(l.p, 1)], ['Iр, А', l => F(l.Ib, 1)], ['Кабель', l => l.cable], ['Длина, м', l => F(l.len)], ['ΔU, %', l => F(l.dU, 1)]];
  const YN = YT + ROWS.length * RH;
  // высота строки с подписями — по самой длинной; помещения — не больше трёх, дальше «и ещё»
  const roomsOf = l => (l.rooms.length > 3 ? `${l.rooms.slice(0, 3).join(', ')} и ещё ${l.rooms.length - 3}` : l.rooms.join(', '));
  let NH = 200, HS = 0;
  const sizeRows = () => { NH = Math.min(300, Math.max(150, ...P.lines.map(l => Math.max(l.name.length * 6.2, roomsOf(l).length * 5.2) + 18))); HS = YN + NH + 14; };
  const t = (x, y, s, cls = '', anchor = 'start') => `<text x="${x}" y="${y}" text-anchor="${anchor}" class="${cls}">${esc(s)}</text>`;
  const ln = (x1, y1, x2, y2, cls = 'w') => `<line x1="${x1}" y1="${y1}" x2="${x2}" y2="${y2}" class="${cls}"/>`;
  // автомат: подвижный контакт на оси, крестик — у неподвижного; выключатель нагрузки — с кружком
  const symBreaker = (x, y, mark = 'x') => ln(x, y, x, y + 10) + ln(x, y + 32, x, y + 42) + ln(x, y + 32, x - 9, y + 13) +
    (mark === 'x' ? ln(x - 3, y + 7, x + 3, y + 13, 'w th') + ln(x - 3, y + 13, x + 3, y + 7, 'w th') : mark === 'o' ? `<circle cx="${x}" cy="${y + 10}" r="2.6" class="w hol"/>` : '');
  const symRcd = (x, y) => `<ellipse cx="${x}" cy="${y + 47}" rx="8" ry="3.4" class="w hol"/>` + ln(x - 8, y + 47, x - 12, y + 47, 'w') + ln(x - 12, y + 47, x - 12, y + 24, 'w dash') + ln(x - 12, y + 24, x - 5, y + 24, 'w dash');
  const poles = (x, y, n) => (n > 1 ? Array.from({ length: Math.min(n, 4) }, (_, i) => ln(x - 4, y + 4 + i * 3, x + 4, y - 2 + i * 3, 'w th')).join('') : '');
  const symContact = (x, y) => ln(x, y, x, y + 10) + ln(x, y + 30, x, y + 40) + ln(x, y + 30, x - 9, y + 12);
  const order = () => {
    const ns = [];
    for (const d of P.dev) if (d.line && !ns.includes(d.line) && d.sec !== 'in') ns.push(d.line);
    return ns.map(n => P.lines.find(l => l.n === n));
  };
  // часть схемы: вводная часть (если with) и столбцы линий cols; столбцы — по порядку в щите
  function sheetPart(cols, withIn) {
    const x0 = withIn ? X0 : 24, W = x0 + cols.length * CW + 24;
    const X = i => x0 + i * CW + CW / 2;
    const res = cols.filter(l => l.bus === 'res'), mains = cols.filter(l => l.bus === 'main');
    let g = '';
    // шины
    const iR = cols.findIndex(l => l.bus === 'res'), iRl = cols.length - 1 - [...cols].reverse().findIndex(l => l.bus === 'res');
    if (mains.length || withIn) {
      const a = withIn ? 60 : 0, b = W - 12;
      g += ln(a, YB, b, YB, 'bus') + t(b - 4, YB - 8, 'Основная шина L1 L2 L3 N PE', 'bl', 'end');
    }
    if (res.length) {
      const a = withIn ? 215 : 0, b = X(iRl) + 16;
      g += ln(a, YR, b, YR, 'bus res') + t(X(iR) - 20, YR - 8, 'Резервная шина L1 N PE: сеть или генератор', 'bl res');
    }
    if (withIn) {
      // ввод: выключатель, УЗИП, реле напряжения, трансформатор тока реле приоритета
      g += t(16, 22, `Ввод ${P.input.kw} кВт, 3 фазы по ${P.input.A} А`, 'h');
      g += ln(60, 34, 60, YB) + t(70, 46, `W0 · ВБбШв 5×10 · ${F(P.feeds[0].len)} м — от щита учёта`, 'sm');
      g += symBreaker(60, 58, 'o') + poles(60, 54, 3) + t(72, 82, 'QS1 · выключатель нагрузки 3P 40 А', 'sm');
      g += ln(60, 118, 112, 118) + `<rect x="106" y="124" width="12" height="22" class="w hol"/>` + ln(112, 118, 112, 124) + ln(112, 146, 112, 156) + ln(104, 156, 120, 156) + ln(107, 160, 117, 160) + ln(110, 164, 114, 164) +
        ln(108, 140, 116, 130, 'w th') + t(126, 140, 'FV1 · УЗИП класс II', 'sm');
      g += `<rect x="46" y="170" width="28" height="26" class="w hol"/>` + t(60, 188, 'U', 'sm b', 'middle') + t(82, 186, 'KV1–KV3 · реле напряжения 40 А, по фазам', 'sm');
      g += `<circle cx="60" cy="212" r="6" class="w hol"/>` + ln(66, 212, 92, 212, 'ctl') + `<rect x="92" y="203" width="34" height="18" class="w hol"/>` + t(109, 216, 'KA1', 'xs b', 'middle');
      const ek = cols.find(l => l.key === 'ek');
      if (ek) { const xe = X(cols.indexOf(ek)) + 16; g += ln(126, 212, xe, 212, 'ctl') + ln(xe, 212, xe, YD - 6, 'ctl') + `<path d="M${xe - 3} ${YD - 11} L${xe} ${YD - 5} L${xe + 3} ${YD - 11}" class="ctl"/>` + t(xe + 4, YD - 14, 'откл.', 'xs'); }
      // переключатель «сеть — генератор» и вводная вилка генератора
      if (P.gen) g += ln(200, YB, 200, 262) + ln(230, 250, 230, 262) + ln(215, 296, 215, YR) + ln(215, 296, 203, 266) + `<circle cx="200" cy="264" r="2" class="w fill"/><circle cx="230" cy="264" r="2" class="w fill"/>` +
        t(196, 258, 'I', 'xs', 'end') + t(234, 258, 'II', 'xs') + t(194, 286, 'SA1', 'sm b', 'end') + t(194, 298, 'I–0–II 2P 63 А', 'xs', 'end');
      if (P.gen) g += ln(230, 250, 290, 250) + ln(290, 250, 290, 262) + `<path d="M282 262 h16 v6 a8 8 0 0 1 -16 0 z" class="w hol"/>` +
        t(304, 266, 'XP1 · вилка 32 А', 'xs') + t(304, 278, `WG · 3×4, ${F(P.feeds[1] ? P.feeds[1].len : 0)} м`, 'xs') + t(304, 290, `генератор ≤ ${P.gen.kw} кВт`, 'xs');
    }
    // спуски и аппараты
    cols.forEach((l, i) => {
      const x = X(i), y0 = l.bus === 'res' ? YR : YB;
      g += ln(x, y0, x, YD) + `<circle cx="${x}" cy="${y0}" r="2.2" class="w fill"/>`;
      let y = YD, dev = '';
      if (l.pr.kind === 'qfd') { dev = symBreaker(x, y) + symRcd(x, y); y += 56; g += t(x + 5, YD + 40, `QFD${l.n}`, 'ref'); }
      else {
        dev = symBreaker(x, y) + poles(x, y - 16, l.pr.poles); g += t(x + 5, YD + 30, `QF${l.n}`, 'ref'); y += 42;
        if (l.pr.rcd) { dev += ln(x, y, x, y + 4) + symBreaker(x, y + 4, '') + symRcd(x, y + 4); g += t(x + 5, y + 44, `QD${l.n}`, 'ref'); y += 60; }
      }
      // фотореле и таймер — контакт в линии
      const relay = P.dev.find(d => d.line === l.n && (d.kind === 'kl' || d.kind === 'kt'));
      if (relay) { dev += symContact(x, y + 2); g += t(x + 5, y + 26, relay.id, 'ref'); y += 44; }
      g += dev + ln(x, y, x, YT);
    });
    // таблица под схемой
    g += ln(0, YT, W - 12, YT, 'grid');
    ROWS.forEach(([, f], r) => {
      const y = YT + (r + 1) * RH;
      g += ln(0, y, W - 12, y, 'grid');
      cols.forEach((l, i) => { const bad = (r === 8 && !l.okU) || (r === 6 && !l.okI); g += t(X(i), y - 7, f(l), r === 0 ? 'cell b' : bad ? 'cell bad' : 'cell', 'middle'); });
    });
    cols.forEach((l, i) => {
      g += `<text transform="translate(${X(i) + 4},${YN + NH - 6}) rotate(-90)" class="nm">${esc(l.name)}</text>`;
      g += `<text transform="translate(${X(i) + 16},${YN + NH - 6}) rotate(-90)" class="nm2">${esc(roomsOf(l))}</text>`;
    });
    g += ln(0, YN + NH, W - 12, YN + NH, 'grid');
    for (let i = 0; i <= cols.length; i++) g += ln(x0 + i * CW, YT, x0 + i * CW, YN + NH, 'grid');
    if (withIn) {
      const L = [['QS1', 'не защищает: ввод защищает автомат 3P C25 в щите учёта'], ['FV1', 'УЗИП класс II, 3P+N, «земля» — на XT1 рядом'], ['KV1–KV3', 'реле напряжения на каждую фазу'],
        ['KA1', 'при перегрузе снимает котёл'], ['XD1', 'кросс-модуль: от него фазы к автоматам'], ['SA1', 'переключает L и N резерва: I — сеть, 0 — откл., II — генератор'], ['XP1', 'вилка генератора; WG защищает автомат генератора ≤ 25 А']].filter(([a]) => P.gen || (a !== 'SA1' && a !== 'XP1'));
      L.forEach(([a, b], i) => { g += t(16, 352 + i * 18, a, 'b sm') + t(80, 352 + i * 18, b, 'xs'); });
    }
    return { svg: `<svg class="el-svg el-main" xmlns="http://www.w3.org/2000/svg" width="${W}" height="${HS}" viewBox="0 0 ${W} ${HS}" role="img" aria-label="Однолинейная схема щита">${g}</svg>`, W };
  }
  // подписи строк таблицы — колонка, которая не уезжает при прокрутке
  function labelCol() {
    let g = '';
    ROWS.forEach(([s], r) => { const y = YT + (r + 1) * RH; g += t(LW - 8, y - 7, s, 'cell lab', 'end') + ln(6, y, LW, y, 'grid'); });
    g += ln(6, YT, LW, YT, 'grid') + t(LW - 8, YN + 16, 'Потребитель', 'cell lab', 'end') + t(LW - 8, YN + 30, 'и помещения', 'xs lab', 'end') + ln(6, YN + NH, LW, YN + NH, 'grid');
    return `<svg class="el-svg el-lab" xmlns="http://www.w3.org/2000/svg" width="${LW}" height="${HS}" viewBox="0 0 ${LW} ${HS}" aria-hidden="true">${g}</svg>`;
  }
  function renderSheet() {
    sizeRows();
    const cols = order(), whole = sheetPart(cols, true);
    by('elSheet').innerHTML = labelCol() + whole.svg;
    by('elLegend').innerHTML = '<span><i class="lg el-bus"></i>основная шина</span>' + (P.gen ? '<span><i class="lg el-bus res"></i>резервная шина — от генератора</span>' : '') + '<span><i class="lg el-ctl"></i>управление</span>';
    by('elCaption').textContent = 'ΔU — от щита учёта: ввод W0 и линия при расчётной нагрузке; Iдоп в трубе: 3×1,5 — 15 А, 3×2,5 — 21 А, 3×4 — 27 А.';
  }

  // ---- сборка щита ----
  const KIND_CLS = { qs: 'in', spd: 'in', pet: 'in', vr: 'in', pw: 'in', sa: 'in', kl: 'in', kt: 'in', xd: 'in', qf1: 'qf', qf2: 'qf', qf3: 'qf', qfd: 'qfd', rcd2: 'rcd', rcd4: 'rcd' };
  const RAIL_T = { in: 'ввод и автоматика', res: 'резервная шина — от сети или генератора', main: 'основная шина', spare: 'свободная' };
  function dinHtml() {
    const lineOf = n => P.lines.find(l => l.n === n);
    let h = `<h2>Щит на ${P.box.m} модулей</h2><p>${P.box.rows} ${plural(P.box.rows, 'рейка', 'рейки', 'реек')} по ${P.box.per} ${plural(P.box.per, 'модуль', 'модуля', 'модулей')}; занято ${P.used}, свободно ${P.box.m - P.used} — на новые линии: зарядку машины, сауну, мастерскую. ` +
      (P.gen ? 'Ввод и резервная шина — каждая на своей рейке' : 'Ввод — на первой рейке, кросс-модуль — на второй, резервной шины нет') + '; основная — блоками по фазам, чтобы гребёнчатые шины не перекрещивались' + (P.rails.some((r, i) => i && r.sec === 'main' && P.rails[i - 1].sec === 'main' && r.items[0] && P.rails[i - 1].items.length && (P.lines.find(l => l.n === r.items[0].line) || {}).phase === (P.lines.find(l => l.n === P.rails[i - 1].items[P.rails[i - 1].items.length - 1].line) || {}).phase) ? '; фаза, которой не хватило места в ряду, продолжается на следующей рейке со своей гребёнкой.' : '.') + '</p>';
    h += '<div class="el-din">' + P.rails.map((r, i) => {
      const cells = Array.from({ length: r.lead || 0 }, () => '<div class="dn spare" aria-hidden="true"></div>').join('') + r.items.map(d => {
        const l = d.line ? lineOf(d.line) : null;
        return `<div class="dn ${KIND_CLS[d.kind] || 'in'}${d.sec === 'res' ? ' res' : ''}" style="grid-column:span ${d.mod}" title="${esc(`${d.id} — ${d.name} ${d.rating}${l ? `, ${l.W}: ${l.name}` : d.sub ? `, ${d.sub}` : ''}`)}">` +
          `<b>${esc(d.id)}</b><span class="r">${esc(d.rating)}</span><span class="s">${esc(l ? `${l.W} · ${l.name}` : d.sub)}</span></div>`;
      }).join('') + Array.from({ length: P.box.per - r.used - (r.lead || 0) }, () => '<div class="dn spare" aria-hidden="true"></div>').join('');
      const xd = r.items.find(d => d.kind === 'xd');
      const rt = xd && r.sec === 'in' && r.items.length === 1 ? `справа кросс-модуль ${esc(xd.id)}; слева свободно — сюда встанут SA1 и линии резерва, если генератор понадобится` : esc(RAIL_T[r.sec] || '') + (xd ? `; ${r.lead ? 'справа' : 'последним'} — кросс-модуль ${esc(xd.id)}` : '');
      return `<div class="el-rail"><div class="el-rt"><b>Рейка ${i + 1}</b> · ${rt} · ${F(r.used)} из ${F(P.box.per)}</div><div class="el-rg" style="--per:${P.box.per}">${cells}</div></div>`;
    }).join('') + '</div>';
    h += '<div class="fp-legend el-dlg"><span><i class="lg sw dn-in"></i>ввод и автоматика</span><span><i class="lg sw dn-qfd"></i>дифавтомат</span><span><i class="lg sw dn-qf"></i>автомат</span><span><i class="lg sw dn-rcd"></i>УЗО</span>' + (P.gen ? '<span><i class="lg sw dn-res"></i>от генератора</span>' : '') + '</div>';
    // комплектация
    const NM = { panelBox72: 'Корпус щита на 72 модуля', panelBox96: 'Корпус щита на 96 модулей', panelBox120: 'Корпус щита на 120 модулей', qsIn: 'Выключатель нагрузки 3P 40 А', spd: 'УЗИП класс II, 3P+N',
      vRelay: 'Реле напряжения 1P 40 А', prioRelay: 'Реле приоритета нагрузки, 3 фазы', genSwitch: 'Переключатель I–0–II 2P 63 А: L и N резерва', genInlet: 'Вводная вилка 32 А IP44 на фасад',
      peTerm: 'Клемма PE 16 мм² на DIN-рейку',
      photoRelay: 'Фотореле и таймер на DIN-рейку', brk1: 'Автомат 1P B10', rcbo: 'Дифавтомат 1P+N, 30 мА, тип AC', rcboA: 'Дифавтомат 1P+N, 30 мА, тип A', brk2: 'Автомат 2P C20', brk3: 'Автомат 3P C16',
      rcd2: 'УЗО 2P 40 А, 30 мА', rcd4: 'УЗО 4P, 30 мА, тип A: 40 А варочной, 25 А котлу', combBus: 'Гребёнчатые шины, наконечники НШВИ, маркировка', crossMod: 'Кросс-модуль 4×7, 100 А',
      panelWire: 'Провода внутри щита, кабель к котлу' };
    const pr = k => (api.price ? api.price(k) : (ESTP[k] || {}).p || 0);
    const rows = P.bom.map(([k, n, note]) => [esc(NM[k] || (ESTP[k] || {}).name || k), { v: F(n) }, { v: pr(k) ? F(pr(k) * n) : '—' }, esc(note || '')]);
    const total = P.bom.reduce((q, [k, n]) => q + pr(k) * n, 0);
    rows.push(['<b>Всего по щиту</b>', '', { v: `<b>${F(total)}</b>` }, 'без кабеля и работы']);
    h += '<h2>Комплектация</h2>' + table(['Что', { t: 'Шт', n: 1 }, { t: '₽', n: 1 }, 'Примечание'], rows);
    h += '<p class="fp-muted">Цены — из сметы, с вашими правками. Дифавтоматы — на 2 модуля (17,5 мм каждый): компактные на 1 модуль дороже примерно на 1 000 ₽ за штуку и щит меньше не сделают — ввод и автоматика всё равно занимают рейку.</p>';
    // если собрать розетки под общее УЗО
    const alt = P.rcdAlt;
    if (alt.n) {
      const save = alt.n * (pr('rcboA') - pr('brk1')) - alt.groups.length * pr('rcd2');
      h += `<h2>Можно ли дешевле</h2><p>Если собрать обычные розетки под общие УЗО — ${alt.groups.map(q => `${q.ph}: линии ${q.lines.join(', ')}`).join('; ')} — вместо ${alt.n} дифавтоматов встанут ${alt.n} автоматов и ${alt.groups.length} УЗО. ` +
        `Экономия — ${save > 0 ? `около ${F(Math.round(save / 100) * 100)} ₽` : 'почти никакой'} и ${F(alt.n - alt.groups.length * 2)} модуля, но при утечке на одной линии гаснут сразу две-три соседние. Это того не стоит: оставили дифавтомат на каждую линию.</p>`;
    }
    h += '<p class="fp-muted">Все линии, свет тоже, — на дифзащите 30 мА типа A. Противопожарное УЗО 300 мА на вводе (ПУЭ 7.1.84) — по желанию: 4P 63 А тип S после QS1, ≈ 7 000 ₽ и 4 модуля, место есть.</p>';
    h += '<p class="fp-muted">В санузлах — дополнительное уравнивание потенциалов (ПУЭ 7.1.88, обязательно): коробка с шиной в каждом, к ней провод ПуГВ 1×4 от шины PE щита, PE розеток, корпус электросушителя, стальная ванна или поддон. Коробки и провод — в смете, шаг — в плане работ.</p>';
    return h;
  }

  // ---- подключение: щит спереди без крышки — что куда идёт ----
  // Аппараты стоят как в «Сборке щита». Клеммы — условно: сверху аппарата вход, снизу выход.
  // Провода не сращивают: каждый идёт от клеммы до клеммы. Фазы после реле раздаёт кросс-модуль XD1 — у каждого аппарата
  // свой провод от его шины; два провода в одну клемму — только в наконечнике НШВИ-2. Кабель ввода приходит снизу, поэтому
  // QS1 подключён снизу; автоматы перед УЗО тоже питаются снизу. N и PE к шинам — ярлыками: свой провод до шины виден при выборе.
  const WM = 22, WDH = 76, WX0 = 96, WEL = 8, NMF = 9, NML = 10, LS = 7;
  const WNM = { L1: ['Свет кухни', 'и холла'], L2: ['Свет', 'комнат'], L3: ['Свет', 'санузлов'], top: ['Розетки', 'столешницы'], hob: ['Варочная', 'панель'],
    oven: ['Духовой', 'шкаф'], dw: ['Посудо-', 'моечная'], fridge: ['Холодильник', 'и вытяжка'], liv: ['Розетки', 'гостиной'], r1: ['Розетки', 'комнаты 1'],
    r2: ['Розетки', 'комнаты 2'], r3: ['Розетки', 'комнаты 3'], bath: ['Розетки', 'санузлов'], wash: ['Стиральная', 'машина'], dry: ['Сушильная', 'машина'], ek: ['Электро-', 'котёл'],
    dhw: ['Водо-', 'нагреватель'], conv: ['Конвекторы', 'спален'], convB: ['Конвектор', 'котельной'], convK: ['Конвекторы', 'кухни, прихожей'], towel: ['Полотенце-', 'сушители'], ac: ['Кондицио-', 'неры'],
    outL: ['Уличный', 'свет'], outS: ['Уличные', 'розетки'], xmas: ['Гирлянды'], lv: ['Слаботочный', 'щит'], misc: ['Розетки', 'прихожей'] };
  // клеммы: доли ширины аппарата сверху и снизу; у кросс-модуля — свои, по проводам
  const TERM = { qs: { top: [1 / 6, 3 / 6, 5 / 6], bot: [1 / 6, 3 / 6, 5 / 6] }, spd: { top: [1 / 8, 3 / 8, 5 / 8, 7 / 8], bot: [0.5] }, pet: { top: [0.5], bot: [0.3, 0.7] }, vr: { top: [0.25, 0.75], bot: [0.25] },
    pw: { top: [0.5], bot: [0.5] }, sa: { top: [0.25, 0.75], bot: [0.125, 0.375, 0.625, 0.875] }, kl: { top: [0.3, 0.7], bot: [0.3, 0.7] }, kt: { top: [0.3, 0.7], bot: [0.3, 0.7] },
    qf1: { top: [0.5], bot: [0.5] }, qf2: { top: [0.25, 0.75], bot: [0.25, 0.75] }, qf3: { top: [1 / 6, 3 / 6, 5 / 6], bot: [1 / 6, 3 / 6, 5 / 6] },
    qfd: { top: [0.25, 0.75], bot: [0.25, 0.75] }, rcd2: { top: [0.25, 0.75], bot: [0.25, 0.75] }, rcd4: { top: [1 / 8, 3 / 8, 5 / 8, 7 / 8], bot: [1 / 8, 3 / 8, 5 / 8, 7 / 8] }, xd: { top: [], bot: [] } };
  // SA1 снизу: выход L, N положения «I», L положения «I», выход N — две последние стоят прямо над кросс-модулем
  const SAB = { oL: 0, iN: 1, iL: 2, oN: 3 };
  // шины кросс-модуля сверху вниз: N резерва, L1, L2, L3
  const XBAR = [['rN', 'pn', 'Nрез'], ['t:L1', 'p1', 'L1'], ['t:L2', 'p2', 'L2'], ['t:L3', 'p3', 'L3']];
  const PHC = { L1: 'p1', L2: 'p2', L3: 'p3', N: 'pn', PE: 'pe' }, PHS = ['L1', 'L2', 'L3'];
  const r1 = v => Math.round(v * 10) / 10;
  const twd = (s, fs) => String(s).length * fs * 0.56;
  const split2 = s => {
    if (s.length <= 12) return [s];
    let best = -1;
    for (let i = 0; i < s.length; i++) if (s[i] === ' ' && (best < 0 || Math.abs(i - s.length / 2) < Math.abs(best - s.length / 2))) best = i;
    const cut = q => (q.length > 13 ? q.slice(0, 12) + '…' : q);
    return best < 0 ? [cut(s)] : [cut(s.slice(0, best)), cut(s.slice(best + 1))];
  };
  function wireModel() {
    const per = P.box.per, XE = WX0 + per * WM, XR = XE + 58, E0 = 42, H0 = 62;
    const lineOf = n => P.lines.find(l => l.n === n);
    const phs = l => l.phase.split('+');
    const rails = P.rails.map((r, i) => {
      let x = WX0 + (r.lead || 0) * WM;
      return { i, sec: r.sec, used: r.used, lead: r.lead || 0, items: r.items.map(d => { const o = { d, x, w: d.mod * WM, l: d.line ? lineOf(d.line) : null, k: i }; o.cx = x + o.w / 2; x += o.w; return o; }) };
    });
    const nR = rails.length, all = rails.flatMap(r => r.items);
    const byId = id => all.find(o => o.d.id === id);
    const tx = (o, f) => o.x + o.w * f;
    const relayOf = n => all.find(o => (o.d.kind === 'kl' || o.d.kind === 'kt') && o.d.line === n);
    const endOf = l => byId(l.pr.kind === 'qfd' ? 'QFD' + l.n : l.pr.rcd ? 'QD' + l.n : 'QF' + l.n);
    const nameOf = l => WNM[l.key] || split2(l.name);
    const xd = all.find(o => o.d.kind === 'xd');
    // гребёнки: подряд стоящие дифавтоматы одной фазы — 2P (фаза и N), автоматы 1P — 1P; автомат перед УЗО — пара
    const units = [];
    rails.forEach((r, k) => {
      if (r.sec === 'in' || r.sec === 'spare') return;
      const it = r.items;
      for (let i = 0; i < it.length; i++) {
        const o = it[i], kd = o.d.kind;
        if (kd === 'qfd' || kd === 'qf1') {
          const ph = o.l ? phs(o.l)[0] : 'L1', p = kd === 'qfd' ? 2 : 1, u = units[units.length - 1];
          if (u && u.type === 'comb' && u.k === k && u.ph === ph && u.p === p && u.items[u.items.length - 1] === it[i - 1]) u.items.push(o);
          else units.push({ type: 'comb', k, ph, p, res: r.sec === 'res', items: [o] });
        } else if (/^qf[23]$/.test(kd) && it[i + 1] && /^rcd/.test(it[i + 1].d.kind) && it[i + 1].d.line === o.d.line) { units.push({ type: 'pair', k, qf: o, qd: it[i + 1], ph: phs(o.l) }); i++; }
        else if (/^qf[23]$/.test(kd)) units.push({ type: 'qf', k, qf: o, ph: phs(o.l) });
      }
    });
    // гребёнку питают через крайний справа аппарат: фаза — в его клемму L, N — в клемму N, вместе с зубцами гребёнки
    for (const u of units.filter(q => q.type === 'comb')) {
      const a = u.items[0], b = u.items[u.items.length - 1], T = TERM[b.d.kind].top;
      u.x0 = a.x + 2; u.x1 = b.x + b.w - 2;
      u.fd = b; u.fx = tx(b, T[0]); u.fn = u.p === 2 ? tx(b, T[1]) : null;
    }
    // от кросс-модуля — свой провод каждому: гребёнке, автомату перед УЗО (снизу), автомату без УЗО (сверху)
    const needs = [];
    for (const u of units) {
      if (u.type === 'comb' && !u.res) needs.push({ ch: u.k, ph: u.ph, x: u.fx, dir: 'dn', u, d: u.fd });
      if (u.type === 'pair') u.ph.forEach((ph, j) => needs.push({ ch: u.k + 1, ph, x: tx(u.qf, TERM[u.qf.d.kind].bot[j]), dir: 'up', u, d: u.qf }));
      if (u.type === 'qf') u.ph.forEach((ph, j) => needs.push({ ch: u.k, ph, x: tx(u.qf, TERM[u.qf.d.kind].top[j]), dir: 'dn', u, d: u.qf }));
    }
    // в канале над рядом: сначала провода вверх — чем дальше влево, тем ниже, потом провода вниз — чем дальше влево, тем выше; так они не перекрещиваются
    const lanesIn = ch => needs.filter(q => q.ch === ch && q.dir === 'up').sort((a, b) => b.x - a.x).concat(needs.filter(q => q.ch === ch && q.dir === 'dn').sort((a, b) => a.x - b.x));
    const chs = [...new Set(needs.map(q => q.ch))].sort((a, b) => a - b);
    // порядок клемм XD1 снизу и дорожек правого канала слева направо: кто уходит выше — левее
    const outs = chs.flatMap(lanesIn);
    // что подписать под аппаратом: кабель линии или провод на реле
    const tagOf = o => {
      const l = o.l; if (!l) return null;
      const kd = o.d.kind, rl = relayOf(l.n);
      if (kd === 'kl' || kd === 'kt') return { t: l.W, c: [[TERM[kd].bot[0], phs(l)[0]], [TERM[kd].bot[1], 'N']], name: null };
      if (o !== endOf(l)) return null;
      const ph = phs(l), b = TERM[kd].bot, m = ph.length;
      const c = kd === 'qfd' ? [[b[0], ph[0]], [b[1], 'N']] : kd === 'qf1' ? [[b[0], ph[0]]] :
        /^rcd/.test(kd) ? ph.map((_, i) => [b[i], ph[m - 1 - i]]).concat([[b[b.length - 1], 'N']]) : ph.map((p, j) => [b[j], p]);
      return { t: rl ? '→' + rl.d.id : l.W, c, name: nameOf(l), cab: rl ? null : l.cable };
    };
    // ---- по высоте: ряд, под ним — хвосты и подписи (под кросс-модулем — лесенка его выходов), ниже — провода к следующему ряду ----
    const outZone = r => {
      if (!r) return 0;
      if (r.sec === 'in' && !(xd && r === rails[xd.k])) return 30;
      let m = 0;
      for (const o of r.items) { const t = tagOf(o); if (t && t.name) m = Math.max(m, ...t.name.map(s => twd(s, NMF))); }
      const z = 8 + 13 + (m ? 5 + m : 0) + 6;
      return xd && r === rails[xd.k] ? Math.max(z, 14 + outs.length * 6) : z;
    };
    const topZone = k => {
      const r = rails[k]; if (!r) return 0;
      if (r.sec === 'res' || (xd && k === xd.k)) return xd && k === xd.k && k > 1 ? 62 : 24;   // над кросс-модулем на своей рейке — дорожки проводов к нему
      return units.some(u => u.k === k && (u.type === 'pair' || (u.type === 'comb' && u.p === 2))) ? 36 : units.some(u => u.k === k && u.type === 'comb') ? 18 : 8;
    };
    const resBelow = !!rails[1] && rails[1].sec === 'res';
    const D = [E0 + H0];
    for (let k = 1; k <= nR; k++) {
      const n = lanesIn(k).length;
      const lanesH = k === 1 ? 3 * 8 + 6 + (resBelow ? 12 : 0) : n ? n * LS + 6 : 0;
      D[k] = D[k - 1] + WDH + outZone(rails[k - 1]) + lanesH + topZone(k);
    }
    const levelY = {};
    for (const ch of chs) { const qs = lanesIn(ch); levelY[ch] = qs.map((q, i) => D[ch] - topZone(ch) - 4 - (qs.length - 1 - i) * LS); }
    const resY = D[1] - topZone(1) - 6, l1Y = resY - 12;
    const srcY = { L1: l1Y, L2: l1Y - 8, L3: l1Y - 16 };
    const BZ = D[nR], EB = BZ + 82;
    return { per, XE, XR, E0, rails, nR, all, byId, tx, relayOf, units, needs, outs, lanesIn, levelY, tagOf, D, topZone, resBelow, resY, srcY, BZ, EB, phs, xd };
  }
  // провод: подложка под цветом (на пересечениях видно, какой поверх), у чёрного — светлый контур в тёмной теме, у PE — жёлтые штрихи
  const wireD = pts => 'M' + pts.map(p => `${r1(p[0])} ${r1(p[1])}`).join('L');
  const wirePath = (pts, ph, cls) => {
    const d = wireD(pts), c = PHC[ph] || 'p1', k = cls ? ' ' + cls : '';
    return `<path d="${d}" class="wh${k}"/>` + (c === 'p2' ? `<path d="${d}" class="wo${k}"/>` : '') + `<path d="${d}" class="wr ${c}${k}"/>` + (c === 'pe' ? `<path d="${d}" class="wr pey${k}"/>` : '');
  };
  const capSvg = (x, y, kind) => { const w = kind === 'PE' ? 15 : 11; return `<rect x="${r1(x - w / 2)}" y="${r1(y - 4.5)}" width="${w}" height="9" rx="4.5" class="pill ${kind === 'PE' ? 'pe' : 'n'}"/><text x="${r1(x)}" y="${r1(y + 2.4)}" text-anchor="middle" class="pt${kind === 'PE' ? ' pe' : ''}">${kind}</text>`; };
  let WGM = null, wsel = null;   // связи текущей схемы и что выбрано
  function wireSvg() {
    const M = wireModel();
    const { per, XE, XR, E0, rails, nR, all, byId, tx, units, outs, lanesIn, levelY, tagOf, D, resBelow, resY, srcY, BZ, EB, phs, xd } = M;
    WGM = null;
    const qs = byId('QS1');
    if (!rails[0] || rails[0].sec !== 'in' || !qs || !xd) return '';
    const bg = [], wr = [], cmb = [], dv = [], dots = [], tms = [], top = [];
    const polys = [], terms = [], pills = [], tagL = [], combL = [], src = {}, XT = [];
    const rect = (x, y, w, h, cls, rx = 0) => `<rect x="${r1(x)}" y="${r1(y)}" width="${r1(w)}" height="${r1(h)}"${rx ? ` rx="${rx}"` : ''} class="${cls}"/>`;
    const txt = (x, y, s, cls, a = 'start') => `<text x="${r1(x)}" y="${r1(y)}" text-anchor="${a}" class="${cls}">${esc(s)}</text>`;
    const reg = (pts, ph, net, o) => { const id = polys.length; polys.push(Object.assign({ id, pts, ph, net, cls: '' }, o)); return id; };
    // W — провод на схеме; OV — виден только при выборе; LG — только для связей; ST — жила гребёнки
    const W = (pts, ph, net, cls = '', o = {}) => { const id = reg(pts, ph, net, Object.assign({}, o, { cls })); wr.push(`<g data-k="w:${id}">${wirePath(pts, ph, cls)}<path d="${wireD(pts)}" class="hit"/></g>`); return id; };
    const OV = (pts, ph, net, o = {}) => reg(pts, ph, net, Object.assign({ ov: true }, o));
    const LG = (pts, ph, net, o = {}) => reg(pts, ph, net, Object.assign({ logic: true }, o));
    const ST = (pts, ph, net, o = {}) => reg(pts, ph, net, Object.assign({ stripe: true }, o));
    const tp = (o, side, i) => [tx(o, TERM[o.d.kind][side][i]), side === 'top' ? D[o.k] : D[o.k] + WDH];
    const term = (o, side, i, net, role) => { const p = tp(o, side, i); terms.push({ d: o.d.id, x: p[0], y: p[1], net, role, side, i }); return p; };
    // клемма кросс-модуля: провод заходит сверху или снизу и зажимается на шине своей цепи
    const xdTerm = (x, side, net, role) => { const y = side === 'top' ? D[xd.k] : D[xd.k] + WDH; terms.push({ d: xd.d.id, x, y, net, role, side, i: XT.length }); XT.push({ x, y, side, net }); return [x, y]; };
    // провод в клемму под гребёнкой: виден до гребёнки, дальше — под ней, в ту же клемму, что и её зубец
    const toComb = (pts, ph, net, o = {}) => { const e = pts[pts.length - 1], id = W(pts.slice(0, -1).concat([[e[0], e[1] - 15]]), ph, net, '', o); LG([[e[0], e[1] - 15], e], ph, net, { under: id }); return id; };
    const pillShape = (x, yc, kind, key) => {
      const w = kind === 'PE' ? 15 : 11;
      top.push(`<g data-k="p:${key}" data-f="p:${key}">` + rect(x - 9, yc - 8, 18, 16, 'hitr') + rect(x - w / 2, yc - 4.5, w, 9, `pill ${kind === 'PE' ? 'pe' : 'n'}`, 4.5) +
        txt(x, yc + 2.4, kind, `pt${kind === 'PE' ? ' pe' : ''}`, 'middle') + '</g>');
    };
    // ярлык N или PE: короткий хвост от клеммы; дальше — свой провод до шины, его видно при выборе
    const pill = (x, y, dir, kind, net, meta = {}) => {
      const key = pills.length, y1 = y + dir * 8, far = y + dir * 17;
      W([[x, y], [x, y1]], kind, net, 'th', { pill: key, ent: meta.ent });
      LG([[x, y1], [x, far]], kind, net, { pill: key });
      pills.push(Object.assign({ key, x, y, far, dir, kind, net, start: [x, y] }, meta));
      pillShape(x, y + dir * 12.5, kind, key);
      return key;
    };
    const devPill = (o, side, i, kind, net, role) => { const p = term(o, side, i, net, role); return pill(p[0], p[1], side === 'top' ? -1 : 1, kind, net, { dev: o.d.id }); };
    const D0 = D[0], D0b = D0 + WDH;
    // ---- корпус, рейки, свободные места ----
    bg.push(rect(WEL, E0, XR - WEL, EB - E0, 'box', 10));
    rails.forEach((r, k) => {
      const y = D[k];
      let g = '<g class="ctx">' + rect(WX0 - 6, y + WDH / 2 - 6, per * WM + 12, 12, 'rail', 1.5);
      g += `<circle cx="${WX0 - 16}" cy="${y + WDH / 2}" r="8" class="bdg"/>` + txt(WX0 - 16, y + WDH / 2 + 3.4, String(k + 1), 'bdt', 'middle');
      for (const [a, b] of [[0, r.lead], [r.lead + r.used, per]]) if (b > a) {
        g += rect(WX0 + a * WM + 1, y, (b - a) * WM - 2, WDH, 'free', 3);
        if (b - a >= 2) g += txt(WX0 + (a + b) / 2 * WM, y + WDH / 2 + 3, 'свободно', 'fr', 'middle');
      }
      bg.push(g + '</g>');
    });
    // ---- ввод W0: снизу, по левому каналу — в нижние клеммы QS1; N и PE — сразу на шины ----
    const yNb = BZ + 14, yPb = BZ + 42, yF = BZ + 68, XB = 116, XB1 = 366;
    const xr = { L1: 34, L2: 44, L3: 54 }, yTn = { L1: D0b + 10, L2: D0b + 17, L3: D0b + 24 };
    PHS.forEach((p, j) => {
      const t = term(qs, 'bot', j, 'w0:' + p, 'in');
      W([[41 + j * 3, yF], [xr[p], yF - 10], [xr[p], yTn[p]], [t[0], yTn[p]], t], p, 'w0:' + p, 'in', { ent: 'W0' });
      src['w0:' + p] = { pts: [[41 + j * 3, yF]], ent: 'W0' };
    });
    W([[46, yF - 1], [62, yF - 6], [76, yF - 6], [76, yNb + 4.5], [XB + 2, yNb + 4.5]], 'N', 'nM', 'in', { ent: 'W0' });
    W([[45, yF + 1], [62, yF + 4], [90, yF + 4], [90, yPb + 4.5], [XB + 2, yPb + 4.5]], 'PE', 'pe', 'in', { ent: 'W0' });
    const xt = all.find(o => o.d.kind === 'pet');
    // контур заземления — на клемму XT1 рядом с УЗИП, сверху; без XT1 — на шину PE
    if (xt) { const t = term(xt, 'top', 0, 'pe', 'in'); W([[t[0], E0 - 4], t], 'PE', 'pe', 'in', { ent: 'GND' }); }
    else W([[320, EB + 26], [320, yPb + 4.5]], 'PE', 'pe', 'in', { ent: 'GND' });
    LG([[XB, yNb + 4.5], [XB1, yNb + 4.5]], 'N', 'nM', { bar: 'nM' });
    LG([[XB, yPb + 4.5], [XB1, yPb + 4.5]], 'PE', 'pe', { bar: 'pe' });
    src.nM = { hub: 'nM' }; src.pe = { hub: 'pe' };
    // ---- QS1 сверху: в каждой клемме два провода в одном наконечнике НШВИ-2 — к реле напряжения и к УЗИП ----
    const fv = all.find(o => o.d.kind === 'spd'), kvs = all.filter(o => o.d.kind === 'vr'), ka = all.find(o => o.d.kind === 'pw'), sa = all.find(o => o.d.kind === 'sa');
    const kvPh = o => (o.d.rating.match(/L\d/) || ['L1'])[0];
    // дальний провод пары (к реле) — левый и выше, ближний (к УЗИП) — правый и ниже: друг друга они не перекрещивают
    const yQ = { L1: [D0 - 54, D0 - 47.5], L2: [D0 - 41, D0 - 34.5], L3: [D0 - 28, D0 - 21.5] }, TW = 1.7, fer = [];
    PHS.forEach((p, j) => {
      const t = term(qs, 'top', j, 'q:' + p, 'out'), kv = kvs.find(o => kvPh(o) === p);
      const tK = kv ? term(kv, 'top', 0, 'q:' + p, 'in') : null, tF = fv ? term(fv, 'top', j, 'q:' + p, 'use') : null, dx = tK && tF ? TW : 0;
      if (tK) W([t, [t[0] - dx, t[1] - 5], [t[0] - dx, yQ[p][0]], [tK[0], yQ[p][0]], tK], p, 'q:' + p, '', { twin: dx ? 1 : 0 });
      if (tF) W([t, [t[0] + dx, t[1] - 5], [t[0] + dx, yQ[p][1]], [tF[0], yQ[p][1]], tF], p, 'q:' + p, '', { twin: dx ? 1 : 0 });
      if (dx) fer.push(t);
      src['q:' + p] = { dev: qs.d.id };
    });
    if (fv) {
      devPill(fv, 'top', 3, 'N', 'nM', 'use');
      // «земля» УЗИП — коротким проводом на соседнюю XT1; с XT1 — перемычка 16 мм² на шину PE
      if (xt) { const a = term(fv, 'bot', 0, 'pe', 'use'), b2 = term(xt, 'bot', 0, 'pe', 'use'), yy = a[1] + 6; W([a, [a[0], yy], [b2[0], yy], b2], 'PE', 'pe', 'th'); }
      else devPill(fv, 'bot', 0, 'PE', 'pe', 'use');
    }
    if (xt) devPill(xt, 'bot', 1, 'PE', 'pe', 'use');
    for (const o of kvs) devPill(o, 'top', 1, 'N', 'nM', 'use');
    // ---- с реле напряжения — по одному проводу на фазу через датчики KA1 в шины кросс-модуля ----
    const srcX = {};
    for (const o of kvs) { const p = kvPh(o); srcX[p] = term(o, 'bot', 0, 't:' + p, 'out')[0]; src['t:' + p] = { dev: o.d.id }; }
    const xa = xd.x + 0.8, xw = xd.w - 1.6, yXt = D[xd.k], yXb = yXt + WDH;
    const inXd = x => x > xa + 3 && x < xa + xw - 18;
    const xIL = sa ? tx(sa, TERM.sa.bot[SAB.iL]) : null, xON = sa ? tx(sa, TERM.sa.bot[SAB.oN]) : null;
    const xSA = [xIL, xON].filter(x => x != null && inXd(x));
    const xRt = xSA.length ? Math.min(...xSA) - 9 : xa + xw - 26;
    const xin = {}; PHS.forEach((p, j) => { xin[p] = xa + 14 + j * (xRt - xa - 14) / 2; });
    // кросс-модуль не сразу под вводом (между ними рейка резерва): провода спускаются к нему по свободному краю рейки 2,
    // не через аппараты. Дорожки изнутри наружу: 0 — N на гребёнку резерва, 1–3 — L1–L3 от реле, 4 — L1 к SA1, 5 — N от SA1;
    // чем дорожка правее, тем правее её клемма на кросс-модуле и тем ниже над ним поворот — так провода не перекрещиваются
    const far = xd.k > 1, r2 = rails[1];
    const xC0 = WX0 + (r2 ? r2.lead + r2.used : per) * WM + 7, chX = i => xC0 + i * 6;
    const yJ = i => yXt - 8 - (5 - i) * 6, xF = i => xa + [5, 15, 25, 35, 47, 59][i] * xw / 86.4;
    PHS.forEach((p, j) => {
      if (srcX[p] == null) return;
      if (far) {
        const t = xdTerm(xF(j + 1), 'top', 't:' + p, 'in');
        W([[srcX[p], D0b], [srcX[p], srcY[p]], [chX(j + 1), srcY[p]], [chX(j + 1), yJ(j + 1)], [t[0], yJ(j + 1)], t], p, 't:' + p, '', { ka: true });
        return;
      }
      const t = xdTerm(xin[p], 'top', 't:' + p, 'in');
      W([[srcX[p], D0b], [srcX[p], srcY[p]], [t[0], srcY[p]], t], p, 't:' + p, '', { ka: true });
    });
    if (ka) {
      const x = r1(ka.cx);
      let g = `<g data-k="d:${ka.d.id}" data-f="d:${ka.d.id}"><path d="M${x} ${D0b} L${x} ${r1(srcY.L1 + 3.6)}" class="ctl"/>`;
      PHS.forEach(p => { g += `<circle cx="${x}" cy="${r1(srcY[p])}" r="3.6" class="ring"/>`; });
      g += `</g><g data-k="d:${ka.d.id}" data-f="ctl:${ka.d.id}"><path d="M${x} ${D0} L${x} ${E0 - 6}" class="ctl"/><path d="M${x} ${D0} L${x} ${E0 - 6}" class="hit"/>` + txt(ka.cx - 6, E0 - 12, 'к котлу — вход управления', 'ot', 'end') + '</g>';
      top.push(g);
      terms.push({ d: ka.d.id, x: ka.cx, y: D0, net: 'ctl', role: 'out', side: 'top', i: 0 });
    }
    // ---- SA1: «I» — L1 из кросс-модуля и N с шины N, «II» — генератор сверху; выход — на гребёнку ряда 2 и шину «N рез.» кросс-модуля ----
    const resComb = units.find(u => u.type === 'comb' && u.res && u.p === 2) || units.find(u => u.type === 'comb' && u.res);
    if (sa) {
      const xg = sa.cx, yg = E0 + 10;
      const ySA = { iL: srcY.L3 - 7, oN: srcY.L3 - 13 };
      const tI = term(sa, 'bot', SAB.iL, 't:L1', 'in'), xI = far ? xF(4) : inXd(tI[0]) ? tI[0] : xa + xw - 22, a = xdTerm(xI, 'top', 't:L1', 'out');
      W(far ? [a, [xI, yJ(4)], [chX(4), yJ(4)], [chX(4), ySA.iL], [tI[0], ySA.iL], tI] : xI === tI[0] ? [a, tI] : [a, [xI, yXt - 8], [tI[0], yXt - 8], tI], 'L1', 't:L1', '', { sai: 1 });
      devPill(sa, 'bot', SAB.iN, 'N', 'nM', 'in');
      const t2L = term(sa, 'top', 0, 'g:L', 'in'), t2N = term(sa, 'top', 1, 'g:N', 'in');
      W([[xg, yg], [t2L[0], yg], t2L], 'L1', 'g:L', '', { ent: 'WG' }); W([[xg, yg], [t2N[0], yg], t2N], 'N', 'g:N', '', { ent: 'WG' });
      src['g:L'] = { pts: [[xg, yg]], ent: 'WG' }; src['g:N'] = { pts: [[xg, yg]], ent: 'WG' };
      pill(xg, yg, 1, 'PE', 'pe', { ent: 'WG' });
      const fw = P.feeds.find(f => f.W === 'WG') || { W: 'WG', cable: '3×4' };
      top.push(`<g data-k="cab:WG" data-f="cab:WG"><path d="M${r1(xg)} ${E0 - 20} L${r1(xg)} ${yg}" class="cab"/>` + txt(xg + 8, E0 - 12, `${fw.W} · ${fw.cable} — от вилки генератора XP1`, 'ot') + '</g>');
      if (resBelow && resComb) {
        const tO = term(sa, 'bot', SAB.oL, 'rL', 'out');
        toComb([tO, [tO[0], resY], [resComb.fx, resY], [resComb.fx, D[1]]], 'L1', 'rL');
        src.rL = { dev: sa.d.id };
        const tN = term(sa, 'bot', SAB.oN, 'rN', 'out'), xN = far ? xF(5) : inXd(tN[0]) ? tN[0] : xa + xw - 22, b = xdTerm(xN, 'top', 'rN', 'in');
        W(far ? [tN, [tN[0], ySA.oN], [chX(5), ySA.oN], [chX(5), yJ(5)], [xN, yJ(5)], b] : xN === tN[0] ? [tN, b] : [tN, [tN[0], yXt - 8], [xN, yXt - 8], b], 'N', 'rN');
        src.rN = { dev: sa.d.id };
        if (resComb.p === 2) {
          const c = xdTerm(far ? xF(0) : xa + 5, 'top', 'rN', 'out');
          toComb(far ? [c, [c[0], yJ(0)], [chX(0), yJ(0)], [chX(0), D[1] - 21], [resComb.fn, D[1] - 21], [resComb.fn, D[1]]] : [c, [c[0], D[1] - 21], [resComb.fn, D[1] - 21], [resComb.fn, D[1]]], 'N', 'rN');
        }
      }
    }
    // ---- выходы кросс-модуля: каждому свой провод — снизу лесенкой вправо, по правому каналу вниз, у своего ряда — к аппарату ----
    const rqN = resBelow ? rails[1].items.filter(o => o.d.kind === 'qf1' && o.l).length : 0;
    const rqX = Array.from({ length: rqN }, (_, i) => xdTerm(xa + 5 + i * 7, 'bot', 'rN', 'out'));
    const m = outs.length, xo0 = xa + 7 + rqN * 7, xstep = m > 1 ? Math.min(7, (xa + xw - 20 - xo0) / (m - 1)) : 0;
    const XL0 = XE + 8, lstep = m > 1 ? Math.min(6, (XR - 8 - XL0) / (m - 1)) : 0;
    outs.forEach((q, i) => {
      const xb = xo0 + i * xstep, yS = yXb + 6 + (m - 1 - i) * 6, xl = XL0 + i * lstep;
      const lv = levelY[q.ch][lanesIn(q.ch).indexOf(q)], yT = q.dir === 'up' ? D[q.ch - 1] + WDH : D[q.ch], net = 't:' + q.ph;
      const a = xdTerm(xb, 'bot', net, 'out'), pts = [a, [xb, yS], [xl, yS], [xl, lv], [q.x, lv], [q.x, yT]];
      q.wire = q.u.type === 'comb' ? toComb(pts, q.ph, net, { xo: i }) : W(pts, q.ph, net, '', { xo: i });
    });
    // ---- фотореле и таймер берут фазу и N с выхода своего дифавтомата ----
    for (const o of all.filter(q => q.d.kind === 'kl' || q.d.kind === 'kt')) {
      const l = o.l; if (!l) continue;
      const s0 = byId(l.pr.kind === 'qfd' ? 'QFD' + l.n : 'QF' + l.n), net = 'o:' + l.n;
      [0, 1].forEach(i => { const t = term(o, 'top', i, net, 'in'); W([t, [t[0], D0 - 6]], i ? 'N' : phs(l)[0], net, 'th'); });
      if (s0) top.push(`<g data-k="d:${o.d.id}" data-f="ref:${o.d.id}"><text transform="translate(${r1(o.cx + 3)},${D0 - 9}) rotate(-90)" class="ref">от ${esc(s0.d.id)}</text></g>`);
    }
    // ---- гребёнки; пары «автомат — УЗО»: питание снизу, перемычки поверху ----
    for (const u of units) {
      const y = D[u.k];
      if (u.type === 'comb') {
        const ci = u.ci = combL.length; combL.push(u);
        const Ls = y - 11.5, Ns = y - 7, Ln = u.res ? 'rL' : 't:' + u.ph, Nn = u.res ? 'rN' : 'nM';
        let g = `<g data-k="c:${ci}"><g data-f="c:${ci}">` + rect(u.x0, y - 15, u.x1 - u.x0, 12, 'comb', 2) + `</g><g data-f="cs:${ci}">` + rect(u.x0 + 1, Ls - 1.3, u.x1 - u.x0 - 2, 2.6, 'st ' + PHC[u.ph]);
        const Lx = u.items.map(o => tx(o, TERM[o.d.kind].top[0]));
        if (u.p === 2) {
          // жила N — с разрывами там, где сквозь неё идут ножки фазы
          let a = u.x0 + 1;
          for (const x of Lx) { if (x - 2.2 > a) g += rect(a, Ns - 1.3, x - 2.2 - a, 2.6, 'st pn'); a = x + 2.2; }
          if (u.x1 - 1 > a) g += rect(a, Ns - 1.3, u.x1 - 1 - a, 2.6, 'st pn');
        }
        for (const o of u.items) {
          const T = TERM[o.d.kind].top;
          g += rect(tx(o, T[0]) - 0.8, Ls, 1.6, y - 0.5 - Ls, 'st ' + PHC[u.ph]);
          if (u.p === 2) g += rect(tx(o, T[1]) - 0.8, Ns, 1.6, y - 0.5 - Ns, 'st pn');
        }
        ST([[u.x0 + 1, Ls], [u.x1 - 1, Ls]], u.ph, Ln, { comb: ci });
        if (u.p === 2) ST([[u.x0 + 1, Ns], [u.x1 - 1, Ns]], 'N', Nn, { comb: ci });
        for (const o of u.items) {
          const lt = term(o, 'top', 0, Ln, 'in'); ST([[lt[0], Ls], lt], u.ph, Ln, { comb: ci });
          if (u.p === 2) { const nt = term(o, 'top', 1, Nn, 'in'); ST([[nt[0], Ns], nt], 'N', Nn, { comb: ci }); }
        }
        cmb.push(g + '</g></g>');
        // N основной гребёнки — своим проводом с шины N в клемму N крайнего аппарата, вместе с её зубцом
        if (!u.res && u.p === 2) { LG([[u.fn, y], [u.fn, y - 15]], 'N', 'nM', { comb: ci }); pill(u.fn, y - 15, -1, 'N', 'nM', { comb: ci, fd: u.fd.d.id }); }
      } else if (u.type === 'pair') {
        const m2 = u.ph.length, net = 'u:' + u.qf.l.n, dT = TERM[u.qd.d.kind].top;
        u.ph.forEach((ph, j) => {
          const a = term(u.qf, 'top', j, net, 'out'), b = term(u.qd, 'top', m2 - 1 - j, net, 'in'), h = 8 + (m2 - 1 - j) * 6;
          W([a, [a[0], y - h], [b[0], y - h], b], ph, net);
          term(u.qf, 'bot', j, 't:' + ph, 'in');
        });
        src[net] = { dev: u.qf.d.id };
        devPill(u.qd, 'top', dT.length - 1, 'N', 'nM', 'in');
      } else if (u.type === 'qf') u.ph.forEach((ph, j) => term(u.qf, 'top', j, 't:' + ph, 'in'));
    }
    // резервная гребёнка из двух кусков: 1P под автоматы света и 2P под дифавтоматы — фаза одна
    const resUnits = units.filter(u => u.type === 'comb' && u.res);
    for (let i = 1; i < resUnits.length; i++) {
      const a = resUnits[i - 1], b = resUnits[i], Ls = D[b.k] - 11.5;
      cmb.push(`<g data-k="c:${b.ci}" data-f="cs:${b.ci}">` + rect(a.x1 - 1, Ls - 1.3, b.x0 - a.x1 + 2, 2.6, 'st p1') + '</g>');
      ST([[a.x1 - 1, Ls], [b.x0 + 1, Ls]], 'L1', 'rL', { comb: b.ci });
    }
    // ---- аппараты ----
    const SUB = { qs: ['3P 40 А', 'ввод'], spd: ['УЗИП', '3P+N'], pet: ['PE'], pw: ['приоритет', 'котёл'], sa: ['I–0–II', '2P 63 А'], kl: ['фото'], kt: ['тайм.'] };
    // кросс-модуль: четыре изолированные шины по 7 винтов; клемма — цветом своей шины, провод к шине внутри — при выборе
    const ybX = n => yXt + 25 + Math.max(0, XBAR.findIndex(b => b[0] === n)) * 10;
    const xcol = n => PHC[n === 'rN' ? 'N' : n.slice(2)];
    const xdDraw = () => {
      const x = xa, w = xw, y = yXt, bx0 = x + 3, bx1 = x + w - 21;
      let g = '';
      XBAR.forEach(([n, c, lb]) => {
        const yy = ybX(n);
        g += `<g data-k="b:${n}">` + rect(bx0, yy - 4.5, bx1 - bx0, 9, 'hitr') + rect(bx0, yy - 1.6, bx1 - bx0, 3.2, 'st ' + c, 0.8) +
          Array.from({ length: 7 }, (_, i) => `<circle cx="${r1(bx0 + 4 + i * (bx1 - bx0 - 8) / 6)}" cy="${r1(yy)}" r="1.15" class="scr"/>`).join('') + '</g>' + txt(x + w - 3, yy + 2.5, n === 'rN' && !P.gen ? 'своб.' : lb, 'xbl', 'end');
      });
      return g + txt(x + w - 3, y + 12, xd.d.id, 'id', 'end') + txt(x + w - 3, y + 70, '4×7', 'sb', 'end');
    };
    for (const o of all) {
      const d = o.d, y = D[o.k], x = o.x + 0.8, w = o.w - 1.6, cx = o.cx, kd = d.kind, l = o.l, one = d.mod === 1;
      const tip = `${d.id} — ${d.name.toLowerCase()} ${d.rating}${l && kd !== 'pw' ? `: ${l.W}, ${l.name}` : d.sub ? `, ${d.sub}` : ''}`;
      let g = `<g data-k="d:${d.id}" data-f="d:${d.id}"><title>${esc(tip)}</title>` + rect(x, y, w, WDH, `dv ${KIND_CLS[kd] || 'in'}`, 3);
      const tmc = (cxx, cyy) => `<circle cx="${r1(cxx)}" cy="${r1(cyy)}" r="2.2" class="tm" data-k="d:${d.id}" data-f="d:${d.id}"/>`;
      if (kd === 'xd') { dv.push(g + xdDraw() + '</g>'); for (const t of XT) tms.push(`<circle cx="${r1(t.x)}" cy="${r1(t.y)}" r="2.3" class="tm xt ${xcol(t.net)}" data-k="d:${d.id}" data-f="d:${d.id}"/>`); continue; }
      let s = [];
      if (kd === 'qfd') s = [`${l.pr.curve}${l.pr.In}`, `${l.pr.dI} мА${l.typeA ? ' A' : ''}`];
      else if (kd === 'qf1') s = [`${l.pr.curve}${l.pr.In}`];
      else if (/^qf/.test(kd)) s = [`${l.pr.curve}${l.pr.In} ${l.pr.poles}P`];
      else if (/^rcd/.test(kd)) s = [`УЗО ${l.pr.rcd.In} А`, `${l.pr.rcd.dI} мА`];
      else if (kd === 'vr') s = ['реле U', d.rating];
      else s = SUB[kd] || [d.rating];
      if (d.sec === 'res') g += rect(x + 2, y + 1.5, w - 4, 2.6, 'rsv', 1.3);
      g += txt(cx, y + 15, d.id, one ? 'id1' : 'id', 'middle');
      s.forEach((q, i) => { g += txt(cx, y + 26 + i * 10, q, one && twd(q, 8.5) > w - 2 ? 'sb1' : i ? 'sb' : 'rt', 'middle'); });
      if (['qf1', 'qf2', 'qf3', 'qfd', 'rcd2', 'rcd4', 'qs', 'sa'].includes(kd)) { const lw = one ? 7 : Math.min(w - 12, 6 + d.mod * 5); g += rect(cx - lw / 2, y + 47, lw, 14, 'lv', 2); }
      else if (kd === 'spd') TERM.spd.top.forEach(f => { g += rect(tx(o, f) - 4, y + 50, 8, 8, 'ind', 1.5); });
      else if (kd === 'kl') g += `<circle cx="${r1(cx)}" cy="${y + 54}" r="4" class="disp"/>`;
      else { const dw = Math.min(w - 8, 24); g += rect(cx - dw / 2, y + 49, dw, 10, 'disp', 1.5); }
      const T = TERM[kd] || { top: [], bot: [] };
      T.top.forEach(f => tms.push(tmc(tx(o, f), y)));
      T.bot.forEach(f => tms.push(tmc(tx(o, f), y + WDH)));
      dv.push(g + '</g>');
    }
    // ---- хвосты, ярлыки кабелей и подписи линий: ярлык кабеля — серый, это конец кабеля в щите ----
    for (const o of all) {
      const t = tagOf(o); if (!t) continue;
      const l = o.l, rel = o.d.kind === 'kl' || o.d.kind === 'kt', net = (rel ? 'k:' : 'o:') + l.n;
      const yb = D[o.k] + WDH, yt = yb + 8, wt = o.d.mod === 1 ? 20 : o.w - 6, B = TERM[o.d.kind].bot, cable = !t.t.startsWith('→');
      const cs = t.c.map(([f, ph]) => {
        const tt = term(o, 'bot', B.indexOf(f), net, 'out');
        W([tt, [tt[0], yt]], ph, net, 'th', { tag: o.d.id });
        LG([[tt[0], yt], [tt[0], yt + 13]], ph, net, { tag: o.d.id });
        return { x: tt[0], ph };
      });
      src[net] = { dev: o.d.id };
      const lb = t.cab && twd(`${t.t} · ${t.cab}`, 9.5) + 8 <= wt ? `${t.t} · ${t.cab}` : t.t;
      let g = `<g data-k="t:${o.d.id}" data-f="t:${o.d.id}">` + rect(o.cx - wt / 2, yt, wt, 13, cable ? 'tg tgc' : 'tg', 3) + txt(o.cx, yt + 9.4, lb, cable ? 'tgt tgc' : 'tgt', 'middle');
      if (t.name) {
        const nl = Math.max(...t.name.map(q => twd(q, NMF)));
        g += rect(o.cx - wt / 2, yt + 13, wt, 6 + nl, 'hitr');
        t.name.forEach((q, i) => { g += `<text transform="translate(${r1(o.cx + 3 + (i - (t.name.length - 1) / 2) * NML)},${r1(yt + 18)}) rotate(-90)" text-anchor="end" class="nm">${esc(q)}</text>`; });
      }
      top.push(g + '</g>');
      tagL.push({ dev: o.d.id, k: o.k, cx: o.cx, yt, yb: yt + 13, wt, psx: o.cx - wt / 2 + 4, net, cs, cable, relay: cable ? null : t.t.slice(1), kind: o.d.kind, l });
    }
    // ---- провода, которые видны только при выборе ----
    // N основной шины: от каждого ярлыка — свой провод; в левом канале — своя дорожка, на шине — свой винт
    const nP = pills.filter(q => q.net === 'nM'), rowsN = new Map();
    for (const q of nP) { const r = Math.round(q.far); if (!rowsN.has(r)) rowsN.set(r, []); rowsN.get(r).push(q); }
    for (const row of rowsN.values()) row.sort((a, b) => a.x - b.x).forEach((q, r) => { q.yr = q.far + q.dir * (3 + r * 2.5); });
    nP.sort((a, b) => a.yr - b.yr).forEach((q, i) => {
      const lane = 62 + i * 2.4, yt = yNb - 3 - i * 2.5, s = XB + 24 + i * 12;
      OV([[q.x, q.far], [q.x, q.yr], [lane, q.yr], [lane, yt], [s, yt], [s, yNb]], 'N', 'nM', { pill: q.key });
      LG([[s, yNb], [s, yNb + 4.5]], 'N', 'nM');
    });
    // PE: ярлыки FV1 и WG — своим проводом; PE кабелей линий — от конца кабеля, пучком по рядам, на шине у каждого свой винт
    const peC = pills.filter(q => q.net === 'pe').map(q => ({ y: q.far + q.dir * 3, q })), byRail = new Map();
    for (const t of tagL.filter(t => t.cable)) { if (!byRail.has(t.k)) byRail.set(t.k, []); byRail.get(t.k).push(t); }
    // ряд 1: пучок ниже проводов ввода, которые идут под QS1
    for (const [k, ts] of byRail) peC.push({ y: k === 0 ? Math.max(ts[0].yb + 2.5, D0b + 28) : ts[0].yb + 2.5, k, ts });
    peC.sort((a, b) => a.y - b.y).forEach((c, i) => {
      const lane = 12 + i * 3, yt = yPb - 3 - i * 2.5, s = XB + 24 + i * 12;
      if (c.q) OV([[c.q.x, c.q.far], [c.q.x, c.y], [lane, c.y], [lane, yt], [s, yt], [s, yPb]], 'PE', 'pe', { pill: c.q.key });
      else {
        OV([[Math.max(...c.ts.map(t => t.psx)), c.y], [lane, c.y], [lane, yt], [s, yt], [s, yPb]], 'PE', 'pe', { rail: c.k, bundle: 1 });
        for (const t of c.ts) { t.peStart = [t.psx, t.yb]; t.peY = c.y; OV([[t.psx, t.yb], [t.psx, c.y]], 'PE', 'pe', { tag: t.dev, pecore: 1 }); }
      }
      LG([[s, yPb], [s, yPb + 4.5]], 'PE', 'pe');
    });
    // N кабелей света без защиты от утечки — в шину «N рез.» кросс-модуля, снизу
    const rqT = tagL.filter(t => t.cable && t.kind === 'qf1' && rails[t.k].sec === 'res').sort((a, b) => a.cx - b.cx);
    rqT.forEach((t, i) => {
      const r = rqT.length - 1 - i, x0 = t.cx + 4, yh = t.yb + 4 + r * 3, e = rqX[Math.min(r, rqX.length - 1)];
      if (!e) return;
      t.nStart = [x0, t.yb]; t.nCap = [x0 + 11, yh];
      OV([[x0, t.yb], [x0, yh], [e[0], yh], e], 'N', 'rN', { tag: t.dev, ncore: 1 });
    });
    // выход дифавтомата на фотореле и таймер: фаза и N — по свободному краю щита к клеммам реле сверху
    for (const t of tagL.filter(t => t.relay)) {
      const rl = byId(t.relay); if (!rl || t.cs.length < 2) continue;
      const xs = TERM[rl.d.kind].top.map(f => tx(rl, f)), CL = XE - 12, CN = XE - 17;
      OV([[t.cs[0].x, t.yb], [t.cs[0].x, t.yb + 6], [CL, t.yb + 6], [CL, D0 - 14], [xs[0], D0 - 14], [xs[0], D0 - 6]], t.cs[0].ph, t.net, { tag: t.dev });
      OV([[t.cs[1].x, t.yb], [t.cs[1].x, t.yb + 3], [CN, t.yb + 3], [CN, D0 - 10], [xs[1], D0 - 10], [xs[1], D0 - 6]], 'N', t.net, { tag: t.dev });
    }
    // шины кросс-модуля — для связей: вход и выходы одной шины соединены
    for (const [n] of XBAR) {
      const ts = XT.filter(t => t.net === n); if (!ts.length) continue;
      const ph = n === 'rN' ? 'N' : n.slice(2), yy = ybX(n), xs = ts.map(t => t.x);
      LG([[Math.min(...xs), yy], [Math.max(...xs) + 0.01, yy]], ph, n, { hub: xd.d.id, bar: n });
      for (const t of ts) LG([[t.x, t.y], [t.x, yy]], ph, n, { hub: xd.d.id });
    }
    // ---- шины ----
    const bar = (x0, x1, y, cls) => rect(x0, y, x1 - x0, 9, 'bar ' + cls, 1.5) + Array.from({ length: Math.floor((x1 - x0 - 10) / 12) + 1 }, (_, i) => `<circle cx="${r1(x0 + 6 + i * 12)}" cy="${r1(y + 4.5)}" r="1.9" class="scr"/>`).join('');
    const pairs = units.filter(u => u.type === 'pair');
    const nList = ['W0', fv && fv.d.id, kvs.length && (kvs.length > 1 ? `${kvs[0].d.id}–${kvs[kvs.length - 1].d.id}` : kvs[0].d.id), sa && `${sa.d.id} (I)`, ...pairs.map(u => u.qd.d.id),
      units.some(u => u.type === 'comb' && !u.res && u.p === 2) && 'гребёнки рядов ' + [...new Set(units.filter(u => u.type === 'comb' && !u.res && u.p === 2).map(u => u.k + 1))].join(' и ')].filter(Boolean);
    top.push('<g data-k="b:nM" data-f="b:nM">' + bar(XB, XB1, yNb, 'n') + txt(XB1 + 12, yNb + 7.5, 'Шина N', 'bh') + txt(XB1 + 12, yNb + 19, nList.join(', '), 'bt') + '</g>');
    top.push('<g data-k="b:pe" data-f="b:pe">' + bar(XB, XB1, yPb, 'pe') + txt(XB1 + 12, yPb + 7.5, 'Шина PE', 'bh') + txt(XB1 + 12, yPb + 19, xt ? 'W0 и броня, перемычка с XT1, WG, PE кабелей, корпус' : 'W0 и броня, контур, FV1, WG, PE всех кабелей, корпус', 'bt') + '</g>');
    // ---- кабели снаружи; наконечники НШВИ-2 на QS1 ----
    top.push(`<g data-k="cab:W0" data-f="cab:W0"><path d="M44 ${EB + 26} L44 ${yF + 2}" class="cab"/>` + txt(56, EB + 18, `W0 · ${P.feeds[0].mark} ${P.feeds[0].cable} — от щита учёта`, 'ot') + '</g>');
    top.push('<g data-k="cab:GND" data-f="cab:GND">' + (xt ? txt(xt.cx - 5, E0 - 8, 'ПуГВ 1×16 — от контура заземления', 'ot', 'end') : txt(328, EB + 18, 'ПуГВ 1×16 — от контура заземления', 'ot')) + '</g>');
    if (fer.length) top.push(`<g data-k="d:${qs.d.id}" data-f="d:${qs.d.id}"><title>Два провода в одном наконечнике НШВИ-2</title>` + fer.map(t => rect(t[0] - 3.9, t[1] - 7.5, 7.8, 7, 'fer', 1.6)).join('') + '</g>');
    top.push('<g class="ctx">' + txt(WEL, 14, `Щит ${P.box.m} модулей · вид спереди без крышки`, 'h') + '</g>');
    WGM = { polys, terms, pills, tags: tagL, combs: combL, units, byId, all, src, nets: {}, fails: [], D0b, srcX, srcY, outs, XT, xd: xd.d.id, xdY: Object.fromEntries(XBAR.map(([n]) => [n, ybX(n)])),
      ka: ka ? { id: ka.d.id, x: ka.cx } : null, kvs: kvs.map(o => ({ id: o.d.id, ph: kvPh(o) })), sa: sa ? sa.d.id : null, fv: fv ? fv.d.id : null };
    const Wd = XR + 10, Ht = EB + 30;
    return `<svg class="el-wsvg" xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${Wd} ${Ht}" width="${Wd}" height="${Ht}" role="img" aria-label="Что куда подключается в щите">` +
      '<defs><pattern id="elPeStr" width="8" height="8" patternUnits="userSpaceOnUse" patternTransform="rotate(45)"><rect width="8" height="8" class="pey-f"/><rect width="4" height="8" class="peg-f"/></pattern></defs>' +
      `<g class="ly-bg">${bg.join('')}</g><g class="ly-wr">${wr.join('')}</g><g class="ly-cmb">${cmb.join('')}</g><g class="ly-dv">${dv.join('')}</g>` +
      `<g class="ly-dots">${dots.join('')}</g><g class="ly-tm">${tms.join('')}</g><g class="ly-top">${top.join('')}</g><g class="ly-focus"></g></svg>`;
  }
  // ---- выбор на схеме: остаётся только то, что связано с аппаратом, проводом или шиной ----
  const KEY = v => Math.round(v[0] * 10) + ',' + Math.round(v[1] * 10);
  const onSeg = (v, a, b) => {
    const dx = b[0] - a[0], dy = b[1] - a[1], L2 = dx * dx + dy * dy;
    if (!L2) return false;
    const t = ((v[0] - a[0]) * dx + (v[1] - a[1]) * dy) / L2;
    if (t <= 1e-6 || t >= 1 - 1e-6) return false;
    return Math.abs(dx * (v[1] - a[1]) - dy * (v[0] - a[0])) / Math.sqrt(L2) < 0.05;
  };
  // провода одной цепи — граф: узлы в концах и на ответвлениях
  function wGraph(net) {
    if (WGM.nets[net]) return WGM.nets[net];
    const segs = [];
    for (const p of WGM.polys) if (p.net === net) for (let i = 1; i < p.pts.length; i++) segs.push({ a: p.pts[i - 1], b: p.pts[i], p });
    const verts = segs.flatMap(s => [s.a, s.b]), adj = new Map(), edges = [];
    const add = (a, b, p) => {
      if (KEY(a) === KEY(b)) return;
      const e = { a, b, p }; edges.push(e);
      for (const v of [a, b]) { const k = KEY(v); if (!adj.has(k)) adj.set(k, []); adj.get(k).push(e); }
    };
    for (const s of segs) {
      const cuts = [s.a, s.b, ...verts.filter(v => onSeg(v, s.a, s.b))], d = v => (v[0] - s.a[0]) ** 2 + (v[1] - s.a[1]) ** 2;
      cuts.sort((u, w) => d(u) - d(w));
      for (let i = 1; i < cuts.length; i++) add(cuts[i - 1], cuts[i], s.p);
    }
    return (WGM.nets[net] = { edges, adj });
  }
  function wPath(net, from, stops) {
    const G = wGraph(net), s = KEY(from);
    if (!G.adj.has(s)) return null;
    const prev = new Map([[s, null]]), q = [s];
    while (q.length) {
      const k = q.shift();
      if (stops.has(k)) { const out = []; let c = k; while (prev.get(c)) { const st = prev.get(c); out.push(st.e); c = st.k; } return out; }
      for (const e of G.adj.get(k)) { const o = KEY(e.a) === k ? KEY(e.b) : KEY(e.a); if (!prev.has(o)) { prev.set(o, { e, k }); q.push(o); } }
    }
    return null;
  }
  function wSel(key, type) {
    const S = { key, type, on: new Set(), sel: new Set(), whole: new Set(), edges: new Set(), extra: [], seen: new Set() };
    const meta = p => {
      if (p.pill != null) S.on.add('p:' + p.pill);
      if (p.comb != null) S.on.add('c:' + p.comb);
      if (p.bar) S.on.add('b:' + p.bar);
      if (p.tag) S.on.add('t:' + p.tag);
      if (p.ent) S.on.add('cab:' + p.ent);
      if (p.hub) S.on.add('d:' + p.hub);
    };
    S.edge = e => {
      S.edges.add(e); meta(e.p);
      if (e.p.ka && WGM.ka && Math.abs(e.a[1] - e.b[1]) < 0.01 && Math.min(e.a[0], e.b[0]) < WGM.ka.x && Math.max(e.a[0], e.b[0]) > WGM.ka.x) S.on.add('d:' + WGM.ka.id);
    };
    S.poly = p => { meta(p); if (p.logic) return; S.whole.add(p.id); if (p.ka && WGM.ka) S.on.add('d:' + WGM.ka.id); };
    return S;
  }
  // через какие входы аппарат питает выход: у QS1 — по своей фазе, у SA1 — фаза от фазы, N от N
  const FEED = { qs: (out, t) => t.net.slice(-2) === out.slice(-2), sa: (out, t) => (out === 'rL' ? ['t:L1', 'g:L'] : ['nM', 'g:N']).includes(t.net) };
  // вверх по проводу — до источника: аппарата, шины или кабеля ввода; через аппарат — дальше к его входам
  function traceUp(S, net, pt) {
    const sc = WGM.src[net];
    if (!sc) { WGM.fails.push('нет источника ' + net); return; }
    const G = wGraph(net);
    const stops = new Set(sc.hub ? G.edges.filter(e => e.p.bar === sc.hub).flatMap(e => [KEY(e.a), KEY(e.b)]) :
      sc.dev ? WGM.terms.filter(t => t.d === sc.dev && t.net === net && t.role === 'out').map(t => KEY([t.x, t.y])) : sc.pts.map(KEY));
    const path = wPath(net, pt, stops);
    if (!path) { WGM.fails.push(`нет пути ${net} от ${pt.map(v => Math.round(v)).join(',')}`); return; }
    for (const e of path) S.edge(e);
    if (sc.hub) S.on.add('b:' + sc.hub);
    if (sc.ent) S.on.add('cab:' + sc.ent);
    if (sc.dev) {
      S.on.add('d:' + sc.dev);
      const sk = sc.dev + '|' + net;
      if (S.seen.has(sk)) return;
      S.seen.add(sk);
      const f = FEED[WGM.byId(sc.dev).d.kind];
      for (const t of WGM.terms.filter(t => t.d === sc.dev && t.role === 'in' && (!f || f(net, t)))) traceUp(S, t.net, [t.x, t.y]);
    }
  }
  // целиком провод с аппаратами на нём
  function addNet(S, net, ex) {
    for (const p of WGM.polys) if (p.net === net) S.poly(p);
    for (const t of WGM.terms) if (t.net === net && t.d !== ex) S.on.add('d:' + t.d);
    const sc = WGM.src[net] || {};
    if (sc.hub) S.on.add('b:' + sc.hub);
    if (sc.ent) S.on.add('cab:' + sc.ent);
  }
  // вниз от выхода: свои провода линии — до кабеля и реле; общие провода — целиком
  function addDown(S, net, from) {
    if (!/^[ouk]:/.test(net)) { addNet(S, net, from); return; }
    for (const p of WGM.polys) if (p.net === net) S.poly(p);
    for (const t of WGM.terms.filter(t => t.net === net && t.role === 'in' && t.d !== from)) {
      const sk = t.d + '|down'; if (S.seen.has(sk)) continue; S.seen.add(sk);
      S.on.add('d:' + t.d);
      const TT = WGM.terms.filter(q => q.d === t.d);
      for (const q of TT.filter(q => (q.role === 'in' || q.role === 'use') && q.net !== net)) traceUp(S, q.net, [q.x, q.y]);
      for (const n2 of [...new Set(TT.filter(q => q.role === 'out').map(q => q.net))]) addDown(S, n2, t.d);
    }
    for (const tg of WGM.tags.filter(tg => tg.net === net)) {
      S.on.add('t:' + tg.dev);
      if (tg.peStart) traceUp(S, 'pe', tg.peStart);
      if (tg.nStart) traceUp(S, 'rN', tg.nStart);
    }
  }
  function focusDev(id) {
    const o = WGM.byId(id); if (!o) return null;
    const S = wSel('d:' + id, 'dev'); S.dev = o;
    S.sel.add(id); S.on.add('d:' + id); S.seen.add(id + '|down');
    const T = WGM.terms.filter(t => t.d === id);
    for (const t of T.filter(t => t.role === 'in' || t.role === 'use')) traceUp(S, t.net, [t.x, t.y]);
    for (const net of [...new Set(T.filter(t => t.role === 'out' && t.net !== 'ctl').map(t => t.net))]) addDown(S, net, id);
    if (o.d.kind === 'pw') {
      // реле приоритета: фазы с реле напряжения проходят через его датчики; контакт — на котёл
      for (const kv of WGM.kvs) { const x = WGM.srcX[kv.ph], y = WGM.srcY[kv.ph]; if (x == null) continue; S.on.add('d:' + kv.id); S.extra.push({ pts: [[x, WGM.D0b], [x, y], [WGM.ka.x + 16, y]], ph: kv.ph }); }
      const ek = P.lines.find(l => l.key === 'ek'), tg = ek && WGM.tags.find(t => t.l.n === ek.n && t.cable);
      if (tg) S.on.add('t:' + tg.dev);
      S.on.add('ctl:' + id);
    }
    return S;
  }
  function focusNet(net) { const S = wSel('net:' + net, 'net'); S.net = net; addNet(S, net, null); return S; }
  // концы провода: клемма аппарата, кросс-модуля или реле; у провода в гребёнку клемма — под ней
  const wireEnds = p => [p.pts[0], p.pts[p.pts.length - 1]].map(v => WGM.terms.find(t => t.net === p.net && KEY([t.x, t.y]) === KEY(v)) ||
    WGM.terms.find(t => t.net === p.net && Math.abs(t.x - v[0]) < 0.05 && t.y - v[1] > 0 && t.y - v[1] <= 15.5));
  // один провод: откуда и куда; дальше — вверх до ввода, чтобы было видно, откуда в нём фаза
  function focusWire(p) {
    const S = wSel('w:' + p.id, 'wire'); S.wire = p;
    S.poly(p);
    const ends = S.ends = wireEnds(p), sd = (WGM.src[p.net] || {}).dev;
    for (const t of ends) if (t) S.on.add('d:' + t.d);
    const down = ends.find(t => t && t.role !== 'out' && t.d !== sd) || ends[1];
    if (down) traceUp(S, p.net, [down.x, down.y]);
    return S;
  }
  function focusPill(k) {
    const q = WGM.pills[k]; if (!q) return null;
    const S = wSel('p:' + k, 'pill'); S.pill = q;
    S.on.add('p:' + k);
    traceUp(S, q.net, q.start);
    if (q.dev) S.on.add('d:' + q.dev);
    if (q.ent) S.on.add('cab:' + q.ent);
    if (q.comb != null) {
      S.on.add('c:' + q.comb);
      for (const o of WGM.combs[q.comb].items) S.on.add('d:' + o.d.id);
      for (const p of WGM.polys) if (p.comb === q.comb && p.net === q.net) S.poly(p);
    }
    return S;
  }
  function focusComb(ci) {
    const u = WGM.combs[ci]; if (!u) return null;
    const S = wSel('c:' + ci, 'comb'); S.comb = u;
    S.on.add('c:' + ci);
    for (const o of u.items) S.on.add('d:' + o.d.id);
    for (const p of WGM.polys) if (p.comb === ci) S.poly(p);
    for (const t of WGM.terms.filter(t => t.d === u.items[0].d.id && t.side === 'top')) traceUp(S, t.net, [t.x, t.y]);
    return S;
  }
  function focusCab(ent) {
    const S = wSel('cab:' + ent, 'cab'); S.ent = ent;
    S.on.add('cab:' + ent);
    const ps = WGM.polys.filter(p => p.ent === ent);
    for (const p of ps) S.poly(p);
    for (const t of WGM.terms) if (ps.some(p => p.net === t.net && [p.pts[0], p.pts[p.pts.length - 1]].some(v => KEY(v) === KEY([t.x, t.y])))) S.on.add('d:' + t.d);
    if (ent === 'W0') { S.on.add('b:nM'); S.on.add('b:pe'); }
    if (ent === 'GND') S.on.add('b:pe');
    if (ent === 'WG') { const q = WGM.pills.find(q => q.ent === 'WG'); if (q) traceUp(S, 'pe', q.start); }
    return S;
  }
  function wireFocusSel(k) {
    if (!WGM || !k) return null;
    const i = k.indexOf(':'), t = k.slice(0, i), v = k.slice(i + 1);
    if (t === 'd' || t === 't') return focusDev(v);
    if (t === 'p') return focusPill(+v);
    if (t === 'c') return focusComb(+v);
    if (t === 'b') { const S = focusNet(v); S.key = k; return S; }
    if (t === 'cab') return focusCab(v);
    if (t === 'w') {
      const p = WGM.polys[+v]; if (!p) return null;
      if (p.ent) return focusCab(p.ent);
      if (p.pill != null) return focusPill(p.pill);
      if (p.net === 'ctl') return WGM.ka ? focusDev(WGM.ka.id) : null;
      if (/^[ouk]:/.test(p.net)) { const sc = WGM.src[p.net]; return sc && sc.dev ? focusDev(sc.dev) : null; }
      return focusWire(p);
    }
    return null;
  }
  // куски одного провода — в одну ломаную, чтобы углы были ровными
  const chainEdges = es => {
    const left = es.slice(), out = [];
    while (left.length) {
      const e = left.shift(), pts = [e.a, e.b];
      let grow = true;
      while (grow) {
        grow = false;
        for (let i = 0; i < left.length; i++) {
          const f = left[i], h = KEY(pts[0]), t = KEY(pts[pts.length - 1]);
          if (KEY(f.a) === t) pts.push(f.b); else if (KEY(f.b) === t) pts.push(f.a); else if (KEY(f.b) === h) pts.unshift(f.a); else if (KEY(f.a) === h) pts.unshift(f.b); else continue;
          left.splice(i, 1); grow = true; break;
        }
      }
      out.push(pts);
    }
    return out;
  };
  // где сходятся ровно два конца одной цепи и это не клемма — провод просто продолжается: одна линия, без точки
  const mergeChains = (cs, isT, keepBundle) => {
    const out = cs.slice();
    for (let again = true; again;) {
      again = false;
      const ends = new Map();
      out.forEach((c, i) => [0, 1].forEach(e => { const k = KEY(e ? c.pts[c.pts.length - 1] : c.pts[0]); if (!ends.has(k)) ends.set(k, []); ends.get(k).push([i, e]); }));
      for (const es of ends.values()) {
        if (es.length !== 2 || es[0][0] === es[1][0]) continue;
        const [[i, ei], [j, ej]] = es, a = out[i], b = out[j], v = ei ? a.pts[a.pts.length - 1] : a.pts[0];
        if (a.p.net !== b.p.net || a.p.cls !== b.p.cls || isT(v) || (keepBundle && (a.p.bundle || b.p.bundle))) continue;
        if (out.some((c, n) => n !== i && n !== j && c.p.net === a.p.net && c.pts.some((w, q) => q && onSeg(v, c.pts[q - 1], w)))) continue;
        const pa = ei ? a.pts : a.pts.slice().reverse(), pb = ej ? b.pts.slice().reverse() : b.pts;
        out[i] = { pts: pa.concat(pb.slice(1)), p: a.p.bundle ? b.p : a.p };
        out.splice(j, 1); again = true; break;
      }
    }
    return out;
  };
  function focusSvg(S) {
    const chains = [];
    for (const id of S.whole) chains.push({ pts: WGM.polys[id].pts, p: WGM.polys[id] });
    const byP = new Map();
    for (const e of S.edges) { if (e.p.logic || S.whole.has(e.p.id)) continue; if (!byP.has(e.p.id)) byP.set(e.p.id, []); byP.get(e.p.id).push(e); }
    for (const [id, es] of byP) for (const pts of chainEdges(es)) chains.push({ pts, p: WGM.polys[id] });
    const tk = new Set(WGM.terms.map(t => KEY([t.x, t.y]))), isT = v => tk.has(KEY(v));
    const bund = S.type === 'net', wires = mergeChains(chains.filter(c => !c.p.stripe), isT, bund);
    let h = '';
    for (const c of chains) if (c.p.stripe) h += `<path d="${wireD(c.pts)}" class="wr fs ${PHC[c.p.ph]}"/>`;
    for (const c of wires) h += wirePath(c.pts, c.p.ph, c.p.cls + (bund && c.p.bundle ? ' bund' : ''));
    for (const x of S.extra) h += wirePath(x.pts, x.ph, '');
    // свои провода N и PE видны только здесь — по ним тоже можно нажать
    for (const c of chains) { const k = c.p.ov ? (c.p.pill != null ? 'p:' + c.p.pill : c.p.tag ? 't:' + c.p.tag : null) : null; if (k) h += `<path d="${wireD(c.pts)}" class="hit" data-k="${k}"/>`; }
    // точка — только там, где от провода и правда отходит другой той же цепи; на клеммах и у пучка PE её нет
    const done = new Set();
    for (const c of wires) {
      if (c.p.bundle || c.p.pecore) continue;
      for (const v of [c.pts[0], c.pts[c.pts.length - 1]]) {
        const k = KEY(v); if (done.has(k) || isT(v)) continue;
        if (wires.some(d => d !== c && !d.p.bundle && d.p.net === c.p.net && d.pts.some((w, i) => i && onSeg(v, d.pts[i - 1], w)))) { done.add(k); h += `<circle cx="${r1(v[0])}" cy="${r1(v[1])}" r="2.6" class="jd ${PHC[c.p.ph]}"/>`; }
      }
    }
    // жилы кабеля, которые уходят не в аппарат: PE — на шину PE, N света — в «N рез.»; ярлык у конца кабеля
    const used = new Set([...S.edges].map(e => e.p.id).concat([...S.whole]));
    for (const t of WGM.tags) {
      if (bund || !S.on.has('t:' + t.dev)) continue;
      if (t.peStart && WGM.polys.some(p => p.pecore && p.tag === t.dev && used.has(p.id))) h += `<g><title>PE кабеля ${esc(t.l.W)} — сразу на шину PE</title>${capSvg(t.psx - 4, t.peY, 'PE')}</g>`;
      if (t.nCap && WGM.polys.some(p => p.ncore && p.tag === t.dev && used.has(p.id))) h += `<g><title>N кабеля ${esc(t.l.W)} — в шину «N рез.» кросс-модуля</title>${capSvg(t.nCap[0], t.nCap[1], 'N')}</g>`;
    }
    // внутри кросс-модуля: от клеммы провод идёт к своей шине — по ней фаза и расходится
    const xk = new Set();
    for (const e of S.edges) if (e.p.hub && !e.p.bar) xk.add(KEY(e.p.pts[0]));
    if (S.type === 'net' && WGM.xdY[S.net] != null) for (const t of WGM.XT) if (t.net === S.net) xk.add(KEY([t.x, t.y]));
    for (const t of WGM.XT) {
      if (!xk.has(KEY([t.x, t.y]))) continue;
      const yy = WGM.xdY[t.net], c = PHC[t.net === 'rN' ? 'N' : t.net.slice(2)], d = `M${r1(t.x)} ${r1(t.y)}L${r1(t.x)} ${r1(yy)}`;
      h += `<path d="${d}" class="wh th"/><path d="${d}" class="wr fs ${c}"/><circle cx="${r1(t.x)}" cy="${r1(yy)}" r="1.8" class="scr"/>`;
    }
    for (const t of WGM.terms) if (S.on.has('d:' + t.d)) h += t.d === WGM.xd ? `<circle cx="${r1(t.x)}" cy="${r1(t.y)}" r="2.3" class="tm xt ${PHC[t.net === 'rN' ? 'N' : t.net.slice(2)]}"/>` : `<circle cx="${r1(t.x)}" cy="${r1(t.y)}" r="2.2" class="tm"/>`;
    return h;
  }
  // под схемой — по шагам, словами
  function wireHtml() {
    const M = wireModel(), all = M.all, byId = M.byId;
    const fv = all.find(o => o.d.kind === 'spd'), kvs = all.filter(o => o.d.kind === 'vr'), ka = all.find(o => o.d.kind === 'pw'), sa = all.find(o => o.d.kind === 'sa');
    const W0 = P.feeds[0], WG = P.feeds.find(f => f.W === 'WG');
    const pairs = M.units.filter(u => u.type === 'pair'), resQF = P.gen && M.rails[1] ? M.rails[1].items.filter(o => o.d.kind === 'qf1' && o.l) : [];
    const ek = P.lines.find(l => l.key === 'ek');
    const kv = kvs.length ? `${kvs[0].d.id}–${kvs[kvs.length - 1].d.id}` : '';
    const relays = all.filter(o => (o.d.kind === 'kl' || o.d.kind === 'kt') && o.l);
    const combs = M.units.filter(u => u.type === 'comb' && !u.res), rc = M.units.find(u => u.type === 'comb' && u.res && u.p === 2);
    const byPh = ph => [...combs.filter(u => u.ph === ph).map(u => `гребёнку ряда ${u.k + 1}`), ...pairs.filter(u => u.ph.includes(ph)).map(u => u.qf.d.id)];
    const li = [];
    li.push(`<b>Ввод ${W0.W}</b> (${W0.mark} ${W0.cable}, от щита учёта) заходит снизу и по левому каналу поднимается к QS1: L1, L2, L3 — в нижние клеммы. N — на шину N, PE — на шину PE, туда же броню кабеля.`);
    li.push('<b>Заземление.</b> Провод ПуГВ 1×16 от контура — на клемму XT1 рядом с УЗИП: это главная заземляющая шина дома. С XT1 — перемычка ПуГВ 1×16 на шину PE.');
    if (fv || kv) li.push(`<b>С QS1 сверху</b> — на реле напряжения (L1 — в KV1, L2 — в KV2, L3 — в KV3) и на УЗИП ${fv ? fv.d.id : ''}. В каждой клемме QS1 два провода — к реле и к УЗИП: оба обжимают одним наконечником НШВИ-2. N для УЗИП и реле — с шины N, «земля» УЗИП — на соседнюю XT1; провода к УЗИП — 6 мм², вместе не длиннее 0,5 м.`);
    if (kv) li.push(`<b>С реле ${kv} снизу</b> — по одному проводу на фазу через датчики тока ${ka ? ka.d.id : 'реле приоритета'} в кросс-модуль ${M.xd ? M.xd.d.id : 'XD1'}: у каждой фазы там своя шина. Из шины — к каждому аппарату свой провод: ${PHS.map(p => `${p} — на ${[p === 'L1' && sa ? `${sa.d.id} «I»` : null, ...byPh(p)].filter(Boolean).join(', ')}`).join('; ')}. Провода нигде не сращивают — ни скруток, ни отпаек.` +
      `${ka ? ` Контакт ${ka.d.id} — на вход управления котла${ek ? ` (линия ${ek.W})` : ''}, отдельным кабелем 2×0,75: при перегрузе ввода котёл ждёт.` : ''}`);
    if (sa) li.push(`<b>Сеть или генератор.</b> ${sa.d.id} в положении «I» берёт L1 из кросс-модуля и N с шины N, в «II» — L и N генератора от вилки XP1${WG ? ` по кабелю ${WG.W} ${WG.cable}` : ''}; PE этого кабеля — на шину PE. С выхода ${sa.d.id}: L — в клемму L ${rc ? rc.fd.d.id : 'крайнего дифавтомата'}, это питание гребёнки ряда 2; N — в шину «N рез.» кросс-модуля, а из неё — в клемму N ${rc ? rc.fd.d.id : 'того же дифавтомата'}.`);
    li.push('<b>Дифавтоматы</b> питаются сверху от гребёнки 2P — в ней две жилы, фаза и N. Гребёнку питают через крайний аппарат: провод фазы — в его клемму L, провод N — в клемму N, в те же клеммы, что и зубцы гребёнки. Снизу дифавтомата — фаза и N кабеля линии; PE кабеля в аппарат не заходит — от конца кабеля сразу на шину PE.');
    if (resQF.length) li.push(`<b>Свет ${resQF.map(o => o.d.id).join(' и ')}</b> — автоматы без защиты от утечки: снизу — фаза кабелей ${resQF.map(o => o.l.W).join(' и ')}, их N — в шину «N рез.» кросс-модуля, PE — на шину PE.`);
    if (pairs.length) li.push(`<b>${pairs.map((u, i) => (i ? u.qf.l.name.toLowerCase() : u.qf.l.name)).join(' и ')}.</b> ${pairs.map(u => u.qf.d.id).join(' и ')} питаются снизу — каждая фаза своим проводом из кросс-модуля, сверху перемычками 2,5 мм² — в УЗО ${pairs.map(u => u.qd.d.id).join(' и ')}, туда же N с шины N. Из УЗО снизу — кабели ${pairs.map(u => u.qf.l.W).join(' и ')}: фазы и N, PE — на шину.`);
    if (relays.length) li.push(relays.map(o => { const src = byId('QFD' + o.l.n) || byId('QF' + o.l.n); return `<b>${esc(o.l.name)}</b>: с выхода ${src ? src.d.id : ''} фаза и N — на ${o.d.kind === 'kl' ? 'фотореле' : 'таймер'} ${o.d.id}, с него — кабель ${o.l.W}`; }).join('; ') +
      '. Питание реле — тоже с выхода дифавтомата, не с шины N: иначе дифавтомат будет выбивать. PE этих кабелей в реле не заходит — сразу на шину PE. Датчик фотореле — на фасад, куда не светят фонари.');
    let h = '<h2>Что куда — по порядку</h2><ol class="el-how el-ord">' + li.map(s => `<li>${s}</li>`).join('') + '</ol>';
    h += '<h2>Чего нельзя</h2><ul class="el-how">' +
      '<li><b>Сращивать провода в щите.</b> Скрутки, отпайки и «звёздочки» под одним винтом не делают: каждый провод — от клеммы до клеммы. Раздать фазу нескольким аппаратам — кросс-модулем, гребёнкой или двумя проводами в одном наконечнике НШВИ-2.</li>' +
      '<li><b>N после дифавтомата или УЗО — только в свою линию.</b> Если соединить его с шиной N или с нулём соседней линии, защита начнёт срабатывать сама.</li>' +
      '<li><b>N и PE в этом щите не соединять.</b> PEN делят в щите учёта, дальше до каждой розетки — отдельные N и PE.</li>' +
      (P.gen ? '<li><b>Шину «N рез.» кросс-модуля с шиной N не соединять</b> — для этого SA1 и переключает два полюса, а не один.</li>' : '') +
      (!P.gen ? '' : '<li><b>Генератор без связи N с корпусом.</b> SA1 размыкает и N, поэтому от генератора N дома связан только с N генератора. Чтобы УЗО и дифавтоматы резерва срабатывали при пробое, N генератора соединяют с его корпусом — в одном месте, у генератора: заводская перемычка или, если нейтраль «плавающая», перемычка N–PE в вилке кабеля WG со стороны генератора; корпус — через PE кабеля WG на шину PE дома. В щите дома N и PE не соединять. Так одинаково и при TN-C-S, и при TT. Срабатывание дифзащиты от генератора проверяют прибором — кнопка ТЕСТ этого не показывает.</li>') + '</ul>';
    h += '<h2>Провода внутри щита</h2><p class="fp-muted">ПуГВ в наконечниках НШВИ: 6 мм² — от QS1 к реле и УЗИП, от реле до кросс-модуля, от кросс-модуля до гребёнок, SA1 и автоматов перед УЗО; 2,5 мм² — перемычки из автоматов в УЗО; 1,5 мм² — N к реле напряжения. ' +
      'В отверстие кросс-модуля — один провод. Каждый кабель — с биркой W1…W' + P.lines.length + ' на обоих концах, как в «Кабельном журнале»; аппараты подписаны так же, как на схеме.</p>';
    return h;
  }

  // ---- кабельный журнал ----
  function cabHtml() {
    const C = P.checks;
    let h = '<h2>Кабельный журнал</h2>';
    const prot = l => (l.pr.kind === 'qfd' ? `QFD${l.n} · ${l.pr.curve}${l.pr.In} ${l.pr.dI} мА${l.typeA ? ' A' : ''}` : `QF${l.n} · ${l.pr.curve}${l.pr.In}${l.pr.poles > 1 ? ` ${l.pr.poles}P` : ''}${l.pr.rcd ? ` + QD${l.n} ${l.pr.rcd.poles}P ${l.pr.rcd.In} А` : ''}`);
    const rows = [
      ...P.feeds.map(f => [`<b>${f.W}</b>`, `${esc(f.name)}<span class="sub">${esc(f.note)}</span>`, `<b>${f.cable}</b><span class="sub">${esc(f.mark)}, ${F(f.len)} м</span>`, f.W === 'W0' ? 'QS1 · 3P 40 А' : 'SA1 · II', { v: f.dU != null ? `${F(f.dU, 2)}<span class="sub">на вводе</span>` : '—' }]),
      ...order().map(l => [`<b>${l.W}</b><span class="sub">${esc(l.phase)}${l.bus === 'res' ? ' · рез.' : ''}</span>`, `${esc(l.name)}<span class="sub">${esc(l.rooms.join(', '))}</span>`,
        `<b>${l.cable}</b><span class="sub">${F(l.len)} м</span>`, `${esc(prot(l))}<span class="sub">Iр ${F(l.Ib, 1)} · Iдоп ${l.Iz} А · КЗ: сеть ≤ ${F(Math.max(0, l.zExt), 2)} Ом</span>`,
        { v: `${l.okU ? '' : '<b class="bad">'}${F(l.dU, 1)}${l.okU ? '' : '</b>'}<span class="sub">из ${F(l.dUlim)}</span>` }])
    ];
    h += table(['Линия', 'Куда', 'Кабель', 'Защита', { t: 'ΔU, %', n: 1 }], rows) + `<p class="fp-muted">Кабель — ВВГнг-LS, ввод — бронированный ВБбШв. Iр — расчётный ток линии, Iдоп — допустимый ток кабеля в трубе или штробе. ΔU — от щита учёта: ввод W0 при худшем допустимом перекосе — одна фаза на ${P.w0.In} А, две пустые (${F(P.w0.dUmaxW, 2)} %), — и линия по участкам трассы: свет — поровну на светильники, приборы — по мощности, у розеток вся расчётная нагрузка линии — в самой дальней; предел — 3 % для света и 5 % для остального от начала установки (ГОСТ Р 50571.5.52, прил. G). «КЗ: сеть ≤» — каким может быть сопротивление петли фаза–ноль сети у щита учёта, чтобы автомат линии при замыкании в её конце отключил мгновенно.</p>`;
    // итого по маркам
    const tot = Object.entries(P.cab).sort((a, b) => b[1] - a[1]);
    h += '<h2>Кабель по маркам</h2>' + table(['Марка', { t: 'По журналу, м', n: 1 }, 'Куда'], [
      ...tot.map(([k, v]) => [`ВВГнг-LS ${k}`, { v: F(v) }, k === '3×1,5' ? 'свет, слаботочный щит' : k === '3×2,5' ? 'розетки и приборы' : k === '3×4' ? (P.gen ? 'уличные розетки, генератор' : 'уличные розетки') : 'варочная, котёл']),
      [`ВБбШв 5×10`, { v: F(P.feeds[0].len) }, 'ввод — уточнить по месту']]);
    h += '<p class="fp-muted">Длины — по трассам модели от щита через потолок с запасом 15 % и по 0,3 м на подключение каждой точки. В смету кабель идёт с округлением до 10 м.</p>';
    h += '<h2>Как прокладывать</h2><ul class="el-chk">' +
      '<li><b>Чердак и потолок — в стальных трубах.</b> Перекрытие и свод деревянные (горючие материалы): по чердаку и над потолком свода кабель — только в стальной электротехнической трубе с муфтами (ПУЭ, гл. 2.1; СП 256.1325800 — скрытая прокладка в горючих конструкциях: металлические трубы или глухие металлические короба). Металлорукав и гофра это требование не закрывают.</li>' +
      '<li><b>Коробки — металлические, глухие</b>, на чердаке — на балках у люка, чтобы до них можно было добраться; к светильнику натяжного потолка — труба в металлическую коробку на закладной, светильник — светодиодный, с допуском установки на горючее основание: полотно ПВХ от тепла мягчеет.</li>' +
      '<li><b>Стены из пеноблока — в штробе под штукатуркой</b>, без трубы: основание негорючее. Через пояс — в гильзе, заложенной до бетонирования.</li></ul>';
    // проверки
    const okI = !C.I.length, okU = !C.U.length;
    h += '<h2>Проверки</h2><ul class="el-chk">' +
      `<li class="${okI ? 'ok' : 'bad'}"><b>${okI ? '✓' : '✗'} Сечение по току.</b> ${okI ? 'Iр ≤ ток автомата ≤ Iдоп кабеля на всех линиях: B10 и C10 — на 1,5 мм², C16 и C20 — на 2,5 мм²; уличные розетки — 4 мм², по падению напряжения.' : `Не проходят линии ${C.I.join(', ')}.`}</li>` +
      `<li class="${okU ? 'ok' : 'bad'}"><b>${okU ? '✓' : '✗'} Падение напряжения.</b> От щита учёта: ввод W0 ${F(P.w0.len)} м ${P.w0.cable} — при худшем допустимом перекосе (одна фаза на ${P.w0.In} А, две пустые) ${F(P.w0.dUmaxW, 2)} %, в тяжёлые часы модели — до ${F(Math.max(P.w0.dU.L1, P.w0.dU.L2, P.w0.dU.L3), 2)} %; плюс линия по участкам трассы, у розеток — с нагрузкой в самой дальней. ${okU ? 'Ближе всего к пределу' : `Не проходят линии ${C.U.join(', ')}; хуже всего`} — ${esc(C.dUline.W)} (${esc(C.dUline.name.toLowerCase())}, ${F(C.dUline.len)} м): ${F(C.dUline.dU, 1)} % при пределе ${F(C.dUline.dUlim)} %. При том же перекосе ввод можно удлинить до ~${F(Math.floor(P.w0.lenMax))} м — дальше ${esc(P.w0.worst.W)} выйдет за предел.</li>` +
      `<li class="warn"><b>! Отключение при коротком замыкании.</b> Замыкание фазы на землю в любой точке отключает дифзащита 30 мА — за доли секунды и при любой сети. Замыкание фаза–ноль в конце линии автомат отключит мгновенно, только если петля сети до щита учёта не больше ${F(Math.max(0, C.kz.zMax), 2)} Ом — это требует ${esc(C.kz.line.W)} (${esc(C.kz.line.name.toLowerCase())}, ${F(C.kz.line.len)} м, ${C.kz.line.pr.curve}${C.kz.line.pr.In}). Петлю измеряет электролаборатория при подключении или сообщает сетевая компания; если больше — на длинные линии ставят ${C.kz.line.pr.curve === 'C' ? `B${C.kz.line.pr.In} вместо C${C.kz.line.pr.In} (тогда до ${F(Math.max(0, C.kz.zB), 2)} Ом)` : 'кабель сечением больше'}.${C.kz.gen ? ` От генератора ток КЗ — около ${F(C.kz.gen.Ik)} А (≈ 3 номинальных, сверить по паспорту): ${C.kz.gen.mag.length ? `мгновенно отключатся ${C.kz.gen.mag.join(', ')}, ` : ''}${C.kz.gen.slow.length ? `${C.kz.gen.slow.join(', ')} — с задержкой, по тепловому расцепителю; ` : ''}людей защищает дифзащита — поэтому N генератора соединён с корпусом, как в «Подключении щита».` : ''}</li>` +
      (!C.gen ? '<li class="ok"><b>✓ Без генератора.</b> Резервной шины нет — все линии на основной; при отключении сети работает только ИБП слаботочного щита.</li>' : `<li class="${C.gen.ok ? 'ok' : 'bad'}"><b>${C.gen.ok ? '✓' : '✗'} Генератор.</b> При отключении — около ${F(C.gen.load, 1)} кВт из ${F(C.gen.kw)}, с конвекторами на полную. Чайник и обогреватели в розетки резерва не включать — генератор выбьет свой автомат.</li>`) +
      `<li class="${C.ph.ok ? 'ok' : 'bad'}"><b>${C.ph.ok ? '✓' : '✗'} Нагрузка по фазам и на ввод.</b> В тяжёлые часы без котла, конвекторы и сушители — на полную: до ${F(C.ph.max, 1)} кВт на ${C.ph.phase} при пределе ${F(C.ph.lim, 2)}, всего до ${F(C.ph.base, 2)} из ${F(C.ph.input)} кВт. Котёл — вкл/выкл: у KA1 один контакт, и если котёл целиком не влезает в оба предела, реле его выключает: ${C.ph.ek.map(q => `${({ eve: 'вечером', night: 'ночью', wash: 'при стирке' })[q.id] || q.id} — ${q.on ? 'на полную' : 'стоит'}`).join(', ')}. ${C.ph.ek.some(q => !q.on && q.steps) ? `Ступенями (${C.ph.ek.filter(q => !q.on && q.steps).map(q => `${({ eve: 'вечером', night: 'ночью', wash: 'при стирке' })[q.id] || q.id} — ${F(q.kw)} кВт`).join(', ')}) — только если котёл и реле умеют снимать ТЭНы по одному: сверить по паспорту.` : ''}</li>` +
      `<li class="ok"><b>✓ Щит.</b> ${F(P.used)} ${(n => (n % 10 === 1 && n % 100 !== 11 ? 'модуль' : n % 10 >= 2 && n % 10 <= 4 && (n % 100 < 12 || n % 100 > 14) ? 'модуля' : 'модулей'))(P.used)} из ${F(P.box.m)}, запас ${F(Math.round((P.box.m - P.used) / P.box.m * 100))} %.</li></ul>`;
    // фазы
    const SC = model.sys.elec.scen.filter(s => s.ph), SN = { eve: 'Ужин в мороз', night: 'Ночь в мороз', wash: 'Стирка в мороз' }, lim = P.phases[0].lim;
    h += '<h2>Фазы</h2>' + table(['Фаза', { t: 'Установлено', n: 1 }, ...SC.map(s => ({ t: SN[s.id] || s.name, n: 1 }))],
      [...P.phases.map(q => [q.k, { v: F(q.kw, 1) }, ...SC.map(s => ({ v: s.ph[q.k] > lim ? `<b class="bad">${F(s.ph[q.k], 1)}</b>` : F(s.ph[q.k], 1) }))]),
        ['Котёл', { v: F(model.sys.heat.ekKW, 1) }, ...SC.map(s => ({ v: s.ekOn ? `${F(s.ekOnKW, 1)}<span class="sub">на полную</span>` : `0<span class="sub">стоит${s.ekSteps ? ` · ступенями ${F(s.ekLeft, 1)}` : ''}</span>` }))],
        ['<b>Весь ввод</b>', { v: '' }, ...SC.map(s => ({ v: `${s.base + s.ekOnKW > P.input.kw + 1e-9 ? '<b class="bad">' : '<b>'}${F(s.base + s.ekOnKW, 1)}</b><span class="sub">из ${F(P.input.kw)}</span>` }))]]) +
      `<p class="fp-muted">Линии по фазам: ${P.phases.map(q => `${q.k} — ${q.lines.join(', ')}`).join('; ')}.</p>`;
    h += `<p class="fp-muted">Нагрузка в тяжёлые часы — без котла, кВт; конвекторы и полотенцесушители — по установленной мощности: термостат включает их на полную, и в мороз они могут работать все сразу. На фазу — не больше ${F(lim, 2)} (${P.input.A} А). Котёл — три ТЭНа по ${F(model.sys.heat.ekKW / 3)} кВт, по одному на фазу; KA1 включает его целиком, только если влезает и в ${F(lim, 2)} кВт каждой фазы, и в ${F(P.input.kw)} кВт всего ввода, иначе котёл стоит — стяжка держит тепло. «Ступенями» — сколько осталось бы, если реле снимает ТЭНы по одному: это умеют не все котлы. Резервная шина — на L1.</p>`;
    return h;
  }
  const table = (heads, rows) => '<div class="fp-tw"><table class="fp-t"><thead><tr>' + heads.map(h => `<th${h.n ? ' class="n"' : ''}>${h.t ?? h}</th>`).join('') + '</tr></thead><tbody>' +
    rows.map(r => '<tr>' + r.map(c => (c && typeof c === 'object' ? `<td class="n">${c.v}</td>` : `<td>${c}</td>`)).join('') + '</tr>').join('') + '</tbody></table></div>';

  // ---- сводка и отрисовка ----
  // второй вариант щита (с генератором или без) — для сравнения: щит и кабель генератора, сам генератор в смету не входит
  let other = null;
  const otherP = () => {
    const key = VKEY() + T;
    if (other && other.key === key) return other.P;
    const g = ELV.gen; ELV.gen = !g;
    try { other = { key, P: elecPanel(buildLayout(T, FOUND.W, FOUND.H, 'fbs')) }; } finally { ELV.gen = g; }
    return other.P;
  };
  const panelCost = p => { const pr = k => (api.price ? api.price(k) : (ESTP[k] || {}).p || 0); return p.bom.reduce((q, [k, n]) => q + pr(k) * n, 0) + Math.ceil((p.cab['3×4'] || 0) / 5) * 5 * pr('cab34'); };
  function renderSide() {
    const cab = P.cab, C = P.checks;
    for (const x of root.querySelectorAll('[data-gen]')) x.setAttribute('aria-pressed', String((x.dataset.gen === '1') === ELV.gen));
    { const o = otherP(), d = Math.round((panelCost(P) - panelCost(o)) / 100) * 100;
      by('elVarDiff').textContent = ELV.gen ? `без генератора: щит и кабель дешевле на ${F(d)} ₽, занято ${o.used} ${plural(o.used, 'модуль', 'модуля', 'модулей')} вместо ${P.used}` : `с генератором: +${F(-d)} ₽ к щиту и кабелю, ${o.used} ${plural(o.used, 'модуль', 'модуля', 'модулей')} вместо ${P.used}; сам генератор — отдельно`; }
    by('elSummary').innerHTML = `<div class="fp-stat"><b>${P.lines.length}</b><span>линий в щите</span></div><div class="fp-range">щит на ${P.box.m} модулей, занято ${P.used}</div>` +
      `<div class="fp-kv"><span>Ввод</span><b>${P.input.kw} кВт, 3 × ${P.input.A} А</b>` + Object.keys(cab).filter(k => cab[k] > 0).map(k => `<span>Кабель ${k}</span><b>${F(cab[k])} м</b>`).join('') +
      `<span>Падение напряжения</span><b class="${C.U.length ? 'bad' : 'ok'}">до ${F(C.dUmax, 1)} %</b><span>Сечения</span><b class="${C.I.length ? 'bad' : 'ok'}">${C.I.length ? 'не проходят' : 'проходят'}</b></div>`;
    by('elSubtitle').textContent = `${P.lines.length} линий · ввод ${P.input.kw} кВт · щит ${P.box.m} модулей · ${P.gen ? 'с резервом от генератора' : 'без генератора'}`;
    by('elFooter').textContent = `Электрощит дома 13 × 9 м. Кабель — ВВГнг-LS, медь; допустимые токи — ПУЭ, табл. 1.3.4; УЗО и дифавтоматы — 30 мА, тип A.`;
    for (const x of root.querySelectorAll('[data-wall]')) x.setAttribute('aria-pressed', String(+x.dataset.wall === T));
  }
  // ---- что написать о выбранном: куда и как подключать ----
  function wireInfo(S) {
    const M = WGM, b = s => `<b>${s}</b>`;
    const W0 = P.feeds[0], WG = P.feeds.find(f => f.W === 'WG') || { W: 'WG', mark: 'ВВГнг-LS', cable: '3×4', len: 0 };
    const kvOf = ph => (M.kvs.find(k => k.ph === ph) || { id: 'реле напряжения' }).id;
    const kvAll = M.kvs.length > 1 ? `${M.kvs[0].id}–${M.kvs[M.kvs.length - 1].id}` : M.kvs.map(k => k.id).join('');
    const combOf = o => M.combs.find(u => u.items.includes(o));
    const resC = M.combs.find(u => u.res && u.p === 2);
    const ids = os => os.map(o => o.d.id).join(', ');
    const list = arr => arr.filter(Boolean).join(', ');
    const lineSub = l => { const rs = l.rooms.filter(r => !l.name.toLowerCase().includes(r.toLowerCase())).length ? l.rooms : []; return `<p class="sub">${esc(l.W)} · ${esc(l.name)}${rs.length ? ` — ${esc(rs.join(', '))}` : ''}</p>`; };
    const cab = l => `кабель ${l.W} ВВГнг-LS ${l.cable}, ${F(l.len)} м`;
    const peOf = (l, dev) => `PE (жёлто-зелёная жила) кабеля ${l.W} в ${dev} не заходит: от конца кабеля — сразу на шину PE, в свой винт.`;
    const XD = M.xd;
    // как питается гребёнка: провода — в клеммы крайнего аппарата, вместе с её зубцами
    const feed = u => (u.res ? `фаза — проводом с выхода SA1 в клемму L ${u.fd.d.id}, N резерва — проводом из шины «N рез.» кросс-модуля ${XD} в его клемму N` :
      `${u.ph} — своим проводом из шины ${u.ph} кросс-модуля ${XD} в клемму L ${u.fd.d.id}, N — своим проводом с шины N в его клемму N`);
    const feedSent = u => (u.res && u.p === 1 && resC ? `Она соединена с гребёнкой дифавтоматов этого ряда, а ту питают через ${resC.fd.d.id}: ${feed(resC)}.` : `Гребёнку питают через ${u.fd.d.id}: ${feed(u)}.`);
    const feedSelf = u => (u.res ? `в его клемму L приходит провод с выхода SA1, в клемму N — провод из шины «N рез.» кросс-модуля ${XD}` : `в его клемму L приходит провод из шины ${u.ph} кросс-модуля ${XD}, в клемму N — провод с шины N`);
    const way = arr => `<p class="way">${arr.filter(Boolean).map(esc).join(' → ')}</p>`;
    // кто стоит на проводе, кроме источника и кросс-модуля: гребёнки одного ряда — вместе, списком аппаратов
    const consumers = net => {
      const ds = [...new Set(M.terms.filter(t => t.net === net && t.role !== 'out' && t.d !== XD).map(t => t.d))], used = new Set(), out = [];
      for (const k of [...new Set(M.combs.map(u => u.k))]) {
        const us = M.combs.filter(u => u.k === k && u.items.some(o => ds.includes(o.d.id))), its = us.flatMap(u => u.items.filter(o => ds.includes(o.d.id)));
        if (its.length) { out.push(`${us.length > 1 ? 'гребёнки' : 'гребёнку'} ряда ${k + 1} (${ids(its)})`); its.forEach(o => used.add(o.d.id)); }
      }
      for (const d of ds) if (!used.has(d)) { const o = M.byId(d); out.push(d === M.sa ? `${d} («I»)` : o.l && o.d.kind !== 'pw' ? `${d} (${o.l.name.toLowerCase()})` : d); }
      return out;
    };
    const solo = '<p class="mt">Провод целый, от клеммы до клеммы: посередине его не соединяют и отпаек не делают.</p>';
    if (S.type === 'dev') {
      const o = S.dev, d = o.d, l = o.l, kd = d.kind, id = d.id;
      if (kd === 'qfd' || kd === 'qf1') {
        const u = combOf(o), rl = M.all.find(q => (q.d.kind === 'kl' || q.d.kind === 'kt') && q.d.line === l.n), fd = u.fd === o && !(u.res && u.p === 1);
        let h = lineSub(l) + `<p>${b('Сверху')} — ${kd === 'qfd' ? 'фаза и N' : 'фаза'} с гребёнки ряда ${u.k + 1}. ` +
          (fd ? `Через этот аппарат питается вся гребёнка: ${feedSelf(u)}; в каждой из этих клемм — провод и зубец гребёнки.</p>` : `${feedSent(u)}</p>`);
        if (rl) h += `<p>${b('Снизу')} — фаза и N на ${rl.d.kind === 'kl' ? 'фотореле' : 'таймер'} ${rl.d.id}, в его клеммы сверху. К ${rl.d.id} подключают ${cab(l)}. ${peOf(l, 'реле')}</p>`;
        else if (kd === 'qfd') h += `<p>${b('Снизу')} — ${cab(l)}: фаза в клемму L, ноль в клемму N. ${peOf(l, 'дифавтомат')}</p>`;
        else h += `<p>${b('Снизу')} — фаза: ${cab(l)}. N этого кабеля — в шину «N рез.» кросс-модуля ${XD}, это N резерва. ${peOf(l, 'автомат')} Защита от утечки обязательна для розеток, свету сухих комнат она не нужна.</p>`;
        h += way(u.res ? ['W0', 'QS1', kvOf('L1'), 'KA1', XD, 'SA1', `гребёнка ряда ${u.k + 1}`, id, rl && rl.d.id, l.W] : ['W0', 'QS1', kvOf(u.ph), 'KA1', XD, `гребёнка ряда ${u.k + 1}`, id, rl && rl.d.id, l.W]);
        if (u.res) h += '<p class="mt">При отключении сети — от генератора: WG → SA1 «II» → та же гребёнка.</p>';
        return { t: `${id} — ${kd === 'qfd' ? 'дифавтомат' : 'автомат'} ${l.pr.curve}${l.pr.In}${kd === 'qfd' ? `, ${l.pr.dI} мА${l.typeA ? ', тип A' : ''}` : ''}`, b: h };
      }
      const pr = M.units.find(q => q.type === 'pair' && (q.qf === o || q.qd === o));
      if (pr) {
        const qf = pr.qf, qd = pr.qd, ph = pr.ph, lp = qf.l, kv = [...new Set(ph.map(kvOf))].join(' и ');
        const h = lineSub(lp) + `<p>${b(qf.d.id)} питается снизу: ${ph.join(', ')} — каждая своим проводом из шин ${ph.join(', ')} кросс-модуля ${XD}. Сверху — перемычками 2,5 мм² в ${qd.d.id}.</p>` +
          `<p>${b(qd.d.id)}: сверху — ${ph.join(', ')} от ${qf.d.id} и N своим проводом с шины N. Снизу — ${cab(lp)}: ${ph.join(', ')} и N. ${peOf(lp, 'УЗО')}</p>` + way(['W0', 'QS1', kv.replace(' и ', ', '), 'KA1', XD, qf.d.id, qd.d.id, lp.W]);
        return { t: o === qf ? `${id} — автомат ${lp.pr.curve}${lp.pr.In} ${lp.pr.poles}P` : `${id} — УЗО ${lp.pr.rcd.poles}P ${lp.pr.rcd.In} А, ${lp.pr.rcd.dI} мА`, b: h };
      }
      if (kd === 'qs') return { t: `${id} — выключатель нагрузки ${d.rating}`, b: `<p>${b('Снизу')} — L1, L2, L3 кабеля ввода ${W0.W} (${W0.mark} ${W0.cable}, от щита учёта). N ввода — на шину N, PE и броня — на шину PE.</p>` +
        `<p>${b('Сверху')} — в каждой клемме два провода: на реле напряжения (${M.kvs.map(k => `${k.ph} → ${k.id}`).join(', ')}) и на УЗИП ${M.fv || ''}. Оба провода обжимают одним наконечником НШВИ-2 — так в одну клемму можно завести два.</p>` +
        '<p class="mt">Расцепителя в нём нет: ввод защищает автомат 25 А в щите учёта. Если там его нет — вместо QS1 ставят автомат 3P C25.</p>' };
      if (kd === 'pet') return { t: `${id} — клемма PE у УЗИП, главная заземляющая`, b: `<p>${b('Сверху')} — провод ПуГВ 1×16 от контура заземления.</p><p>${b('Снизу')} — «земля» УЗИП ${M.fv || 'FV1'} коротким проводом 6 мм² и перемычка ПуГВ 1×16 на шину PE.</p><p class="mt">Так путь УЗИП до земли — десяток сантиметров: провода к УЗИП вместе не длиннее 0,5 м.</p>` };
      if (kd === 'spd') return { t: `${id} — УЗИП класс II, 3P+N`, b: `<p>${b('Сверху')} — L1, L2, L3 с выхода QS1 (в клеммах QS1 — вторым проводом в наконечнике НШВИ-2) и N своим проводом с шины N.</p><p>${b('Снизу')} — «земля» коротким проводом 6 мм² на соседнюю клемму PE XT1, куда приходит контур. Провода к УЗИП вместе — не длиннее 0,5 м.</p>` +
        '<p class="mt">Ток нагрузки через УЗИП не идёт: он только гасит импульсы от грозы и скачков в сети.</p>' };
      if (kd === 'vr') {
        const ph = (d.rating.match(/L\d/) || ['L1'])[0];
        return { t: `${id} — реле напряжения 40 А, фаза ${ph}`, b: `<p>${b('Сверху')} — ${ph} с выхода QS1 и N тонким проводом 1,5 мм² с шины N.</p><p>${b('Снизу')} — один провод: через датчик тока KA1 в шину ${ph} кросс-модуля ${XD}. Оттуда — своими проводами на ${list(consumers('t:' + ph))}.</p>` +
          `<p class="mt">При перекосе или обрыве нуля реле отключит только ${ph} — две другие фазы продолжат работать.</p>` };
      }
      if (kd === 'pw') {
        const ek = P.lines.find(q => q.key === 'ek');
        return { t: `${id} — реле приоритета нагрузки`, b: `<p>Провода L1, L2, L3 от реле ${kvAll} к кросс-модулю ${XD} проходят через его датчики тока — KA1 видит, сколько дом берёт с ввода.</p>` +
          `<p>${b('Контакт')} — кабелем 2×0,75 на вход управления электрокотла${ek ? ` (линия ${ek.W})` : ''}: при перегрузе ввода котёл ждёт, остальное работает.</p><p class="mt">Если у котла нет такого входа — в линию котла ставят контактор 4P 25 А.</p>` };
      }
      if (kd === 'xd') {
        const rq = M.tags.filter(t => t.nStart).map(t => t.l.W);
        return { t: `${id} — кросс-модуль 4×7, 100 А`, b: `<p>Четыре изолированные шины по 7 отверстий: L1, L2, L3 и «N рез.» — N резерва. ${b('Приходят')}: в L1, L2, L3 — по одному проводу от реле ${kvAll} через датчики KA1; в «N рез.» — N с выхода SA1.</p>` +
          `<p>${b('Уходят — каждому свой провод')}: ${PHS.map(p => `из ${p} — на ${list(consumers('t:' + p))}`).join('; ')}; из «N рез.» — на ${list(consumers('rN'))}${rq.length ? ` и N кабелей ${rq.join(', ')}` : ''}.</p>` +
          '<p class="mt">Так фаза расходится по щиту без скруток и отпаек: каждый провод — от клеммы до клеммы, в отверстии — один провод в наконечнике НШВИ. Шину «N рез.» с шиной N не соединять.</p>' };
      }
      if (kd === 'sa') {
        const rq = M.tags.filter(t => t.nStart).map(t => t.l.W);
        return { t: `${id} — переключатель I–0–II 2P 63 А`, b: `<p>${b('«I» — сеть')}: снизу L1 из кросс-модуля ${XD} и N своим проводом с шины N.</p>` +
          `<p>${b('«II» — генератор')}: сверху L и N кабеля ${WG.W} ${WG.cable} от вилки XP1 на фасаде; PE этого кабеля — на шину PE.</p>` +
          `<p>${b('Выход')} снизу: L — в клемму L ${resC ? resC.fd.d.id : 'крайнего дифавтомата'}, так фаза резерва приходит на ${list(consumers('rL'))}; N — в шину «N рез.» кросс-модуля, из неё — на ту же гребёнку${rq.length ? ` и N кабелей ${rq.join(', ')}` : ''}.</p>` +
          '<p class="mt">«0» — резерв отключён. Переключатель размыкает и фазу, и N — сеть с генератором не встретятся.</p>' };
      }
      if (kd === 'kl' || kd === 'kt') {
        const s0 = M.byId('QFD' + l.n) || M.byId('QF' + l.n), nm = kd === 'kl' ? 'фотореле' : 'таймер';
        return { t: `${id} — ${nm} ${d.rating}`, b: lineSub(l) + `<p>${b('Сверху')} — фаза и N с выхода ${s0 ? s0.d.id : 'дифавтомата'}, не с шины N: иначе дифавтомат будет выбивать.</p>` +
          `<p>${b('Снизу')} — ${cab(l)}: фаза через контакт реле и N.</p><p>${b('PE')} (жёлто-зелёная жила) кабеля ${l.W} в ${nm} не заходит: от конца кабеля — сразу на шину PE, в свой винт. На схеме он начинается у ярлыка ${l.W}, а не у ${id}.</p>` +
          `<p class="mt">${kd === 'kl' ? 'Выносной датчик — тонким проводом на фасад, туда, куда не светят фонари.' : `Таймер включает водонагреватель ночью, когда дом почти ничего не берёт, и днём с ${DHW.day[0]} до ${DHW.day[1]} — догреть бак до вечера: две программы суточного таймера.`}</p>` };
      }
      return { t: `${id} — ${d.name.toLowerCase()} ${d.rating}`, b: l ? lineSub(l) : '' };
    }
    if (S.type === 'wire') {
      const p = S.wire, [ea, eb] = S.ends || [], A = ea ? ea.d : '?', B = eb ? eb.d : '?';
      if (p.twin) {
        const other = M.polys.find(q => q !== p && q.twin && q.net === p.net), oe = other ? wireEnds(other)[1] : null, to = M.byId(B), kind = to && to.d.kind === 'spd' ? 'УЗИП' : 'реле напряжения';
        return { t: `Провод ${p.ph}: ${A} → ${B}`, b: `<p>ПуГВ 6 мм² с верхней клеммы ${A} — в ${kind} ${B}.</p><p>В той же клемме ${A} — второй провод${oe ? `, на ${oe.d}` : ''}. Оба обжимают одним наконечником НШВИ-2 и затягивают как один — так в одну клемму можно завести два провода.</p>` + solo };
      }
      if (p.ka) return { t: `Провод ${p.ph}: ${A} → ${XD}`, b: `<p>ПуГВ 6 мм² от нижней клеммы ${A} через датчик тока KA1 — в шину ${p.ph} кросс-модуля ${XD}. В эту шину приходит только он, дальше фазу раздаёт ${XD}: на ${list(consumers(p.net))}.</p>` + solo };
      if (p.xo != null) {
        const q = M.outs[p.xo], o = q.d, u = q.u;
        const h = u.type === 'comb' ? `<p>ПуГВ 6 мм² из шины ${p.ph} кросс-модуля ${XD} — в клемму L дифавтомата ${o.d.id}, в ту же, куда входит зубец гребёнки ряда ${u.k + 1}. Через эту клемму питается вся гребёнка: ${ids(u.items)}.</p>` :
          `<p>ПуГВ 6 мм² из шины ${p.ph} кросс-модуля ${XD} — в ${q.dir === 'up' ? 'нижнюю' : 'верхнюю'} клемму ${p.ph} автомата ${o.d.id}${o.l ? ` (${o.l.name.toLowerCase()})` : ''}.</p>`;
        return { t: `Провод ${p.ph}: ${XD} → ${o.d.id}`, b: h + '<p class="mt">У каждого аппарата — свой провод из кросс-модуля: посередине провода не соединяют и отпаек не делают.</p>' };
      }
      if (p.sai) return { t: `Провод L1: ${XD} → SA1 «I»`, b: `<p>ПуГВ 6 мм² из шины L1 кросс-модуля ${XD} — в клемму L положения «I» переключателя SA1: так резервная шина получает сеть.</p>` + solo };
      if (p.net === 'rN' && eb && eb.d === XD) return { t: `Провод N резерва: SA1 → ${XD}`, b: `<p>С выхода N переключателя SA1 — в шину «N рез.» кросс-модуля ${XD}. Это N резерва: от сети или от генератора — смотря по положению SA1.</p><p class="mt">Шину «N рез.» с шиной N не соединять.</p>` };
      if (p.net === 'rN') return { t: `Провод N резерва: ${XD} → ${B}`, b: `<p>Из шины «N рез.» кросс-модуля ${XD} — в клемму N дифавтомата ${B}, в ту же, куда входит зубец гребёнки ряда 2: так N резерва приходит на все её дифавтоматы.</p>` + solo };
      if (p.net === 'rL') return { t: `Провод L резерва: SA1 → ${B}`, b: `<p>С выхода L переключателя SA1 — в клемму L дифавтомата ${B}, в ту же, куда входит зубец гребёнки ряда 2. Так фаза резерва приходит на ${list(consumers('rL'))}.</p>` + solo };
      return { t: `Провод ${p.ph}: ${A} → ${B}`, b: solo };
    }
    if (S.type === 'net') {
      const net = S.net, ph = net.slice(-2);
      if (net.startsWith('q:')) return { t: `Фаза ${ph} с выхода QS1`, b: `<p>Идёт на реле ${kvOf(ph)} и на УЗИП ${M.fv || ''}: два провода 6 мм² в одном наконечнике НШВИ-2 в клемме QS1.</p>` };
      if (net.startsWith('t:')) return { t: `Шина ${ph} кросс-модуля ${XD}`, b: `<p>${b('Приходит')} один провод 6 мм² — от реле ${kvOf(ph)} через датчик тока KA1.</p><p>${b('Уходит — каждому свой провод')}: на ${list(consumers(net))}.</p><p class="mt">В щите провода не сращивают и отпаек не делают: фаза расходится только здесь.</p>` };
      if (net === 'nM') return { t: 'Шина N — нейтраль', b: `<p>Приходит N кабеля ввода W0.</p><p>${b('Отсюда каждому — свой провод')}: на ${list(consumers('nM'))}.</p><p class="mt">N линий после дифавтоматов и УЗО сюда не возвращают, с шиной PE не соединяют.</p>` };
      if (net === 'pe') return { t: 'Шина PE', b: '<p>Приходят PE и броня кабеля ввода W0 и перемычка ПуГВ 1×16 от клеммы XT1, куда подключены контур заземления и УЗИП.</p>' +
        `<p>${b('Сюда же')}: PE кабеля генератора WG и PE всех ${M.tags.filter(t => t.peStart).length} кабелей линий. PE кабеля в аппараты не заходит: от конца кабеля — сразу сюда. На схеме они собраны в пучки по рядам, а на шине у каждого свой винт. И корпус с дверью щита.</p><p class="mt">С шиной N не соединять.</p>` };
      if (net === 'rL') return { t: 'Фаза резерва — выход SA1', b: `<p>От сети (L1 из кросс-модуля) или от генератора — на ${list(consumers('rL'))}.</p>` };
      if (net === 'rN') {
        const rq = M.tags.filter(t => t.nStart).map(t => t.l.W);
        return { t: `Шина «N рез.» кросс-модуля ${XD} — N резерва`, b: `<p>${b('Приходит')} N с выхода SA1 — от сети или от генератора.</p><p>${b('Уходит — каждому свой провод')}: на ${list(consumers('rN'))}${rq.length ? `; N кабелей ${rq.join(', ')} — свет без дифзащиты` : ''}.</p>` +
          '<p class="mt">С шиной N не соединять: для этого SA1 и переключает два полюса.</p>' };
      }
      return { t: 'Провод', b: '' };
    }
    if (S.type === 'comb') {
      const u = S.comb;
      return { t: `Гребёнка ${u.p === 2 ? '2P' : '1P'} ряда ${u.k + 1}${u.res ? ' — резерв' : `, фаза ${u.ph}`}`, b: `<p>${b('На ней')}: ${ids(u.items)}.</p><p>${b('Питание.')} ${feedSent(u)}</p>` +
        (u.p === 2 ? '<p class="mt">В гребёнке 2P две жилы: фаза — в клеммы L, N — в клеммы N. Провод питания заходит в клемму крайнего аппарата вместе с зубцом гребёнки. Дифавтоматы нужны одной серии, иначе гребёнка не встанет.</p>' : `<p class="mt">У автоматов света только фаза, их N — из шины «N рез.» кросс-модуля ${XD}.</p>`) };
    }
    if (S.type === 'pill') {
      const q = S.pill;
      if (q.kind === 'PE') return q.ent === 'WG' ? { t: 'PE кабеля генератора WG', b: '<p>Жёлто-зелёная жила кабеля WG — на шину PE.</p>' } : { t: `«Земля» УЗИП ${q.dev}`, b: '<p>С нижней клеммы УЗИП — на шину PE, провод 6 мм², как можно короче.</p>' };
      if (q.comb != null) { const u = M.combs[q.comb]; return { t: `N гребёнки ряда ${u.k + 1}`, b: `<p>Провод 6 мм² с шины N — в клемму N ${q.fd || u.fd.d.id}, вместе с зубцом гребёнки: так N приходит на ${ids(u.items)}.</p>` }; }
      const o = M.byId(q.dev), kd = o ? o.d.kind : '';
      return { t: `N для ${q.dev}`, b: `<p>Своим проводом с шины N${kd === 'vr' ? ', 1,5 мм² — реле только меряет напряжение' : kd === 'spd' ? ', 6 мм², как можно короче' : /^rcd/.test(kd) ? ', 2,5 мм²' : kd === 'sa' ? ' — это ноль положения «I»' : ''}.</p>` };
    }
    if (S.type === 'cab') {
      if (S.ent === 'W0') return { t: `Ввод ${W0.W} — ${W0.mark} ${W0.cable}, ${F(W0.len)} м`, b: '<p>От щита учёта, в щит заходит снизу.</p><p>L1, L2, L3 — по левому каналу в QS1 снизу; N — на шину N; PE и броня — на шину PE.</p>' };
      if (S.ent === 'WG') return { t: `${WG.W} — кабель генератора ${WG.mark} ${WG.cable}, ${F(WG.len)} м`, b: '<p>От вилки XP1 (32 А, IP44) на фасаде.</p><p>L и N — в SA1 сверху, это положение «II»; PE — на шину PE.</p>' };
      return { t: 'Заземление — ПуГВ 1×16', b: '<p>От контура заземления — на шину PE: это главная заземляющая шина дома, на неё сходятся все PE.</p>' };
    }
    return { t: '', b: '' };
  }
  function wireFocus(k) {
    const svg = by('elWire').querySelector('svg.el-wsvg');
    let S = null;
    if (k && svg && WGM) { WGM.fails = []; S = wireFocusSel(k); }
    if (S && wsel && wsel.key === S.key) S = null;
    wsel = S;
    if (svg) {
      svg.classList.toggle('fx', !!S);
      for (const el of svg.querySelectorAll('[data-f]')) el.classList.toggle('on', !!S && el.getAttribute('data-f').split(' ').some(q => S.on.has(q)));
      for (const el of svg.querySelectorAll('.dv.sel')) el.classList.remove('sel');
      if (S) for (const id of S.sel) { const r = svg.querySelector(`g[data-k="d:${id}"] > .dv`); if (r) r.classList.add('sel'); }
      svg.querySelector('.ly-focus').innerHTML = S ? focusSvg(S) : '';
    }
    const box = by('elWireInfo');
    if (S) { const inf = wireInfo(S); by('elWfT').innerHTML = esc(inf.t); by('elWfB').innerHTML = inf.b; box.hidden = false; }
    else box.hidden = true;
  }
  function renderWire() {
    wsel = null; by('elWireInfo').hidden = true;
    by('elWire').innerHTML = wireSvg();
    by('elWireLegend').innerHTML = [['p1', 'L1 — коричневый'], ['p2', 'L2 — чёрный'], ['p3', 'L3 — серый'], ['pn', 'N — синий'], ['pe', 'PE — жёлто-зелёный']].map(([c, t]) => `<span><i class="lg el-w ${c}"></i>${t}</span>`).join('') +
      '<span><i class="lg el-xd"></i>кросс-модуль XD1: из шины — каждому свой провод</span><span><i class="lg el-fer"></i>два провода в одном наконечнике НШВИ-2</span>' +
      '<span><i class="lg el-pill">N</i>свой провод до шины N</span><span><i class="lg el-comb"></i>гребёнка: фаза и N</span><span><i class="lg el-ring"></i>датчик тока KA1</span>' +
      '<span><i class="lg el-tag tgc">W5</i>конец кабеля линии: L и N — в аппарат, PE — сразу на шину PE</span>';
    by('elWireCaption').textContent = (P.gen ? 'Ряды: 1 — ввод и автоматика, 2 — резерв и кросс-модуль XD1, дальше — линии.' : 'Ряды: 1 — ввод, автоматика и кросс-модуль XD1, дальше — линии.') + ' Вход аппарата — сверху, у QS1 и автоматов перед УЗО — снизу.';
  }
  // ---- 3D: тот же щит, что в «Сборке», объёмом ----
  let v3 = null, v3P = null;
  const info3 = q => { by('el3dInfo').innerHTML = q ? `<b>${esc(q.t)}</b><span>${esc(q.s || '')}</span>` : '<b>Нажмите на аппарат</b>'; };
  function show3d() {
    if (v3 && v3P === P) return;
    hide3d(); v3P = P;
    let WR = null;
    try { const M = wireModel(); wireSvg(); if (WGM) WR = { M, G: WGM, WX0, WM, WDH }; } catch (e) { WR = null; }
    v3 = p3dMount(by('el3d'), { label: 'Электрощит в 3D', build: S => p3dElBuild(P, S, WR), onPick: info3 });
    if (by('el3dPan').getAttribute('aria-pressed') === 'true' && v3.setPan) v3.setPan(true);
    if (typeof window !== 'undefined') window.__p3dElView = v3;
    info3(null);
  }
  function hide3d() { if (v3) { v3.dispose(); v3 = null; v3P = null; } }
  function d3Html() {
    return '<h2>Щит в 3D</h2><p>Аппараты стоят так же, как в «Сборке щита»: по рейкам слева направо, номера реек — слева. Цвет корпуса — как в легенде сборки: ' +
      'серый — ввод и автоматика, голубой — автоматы, зелёный — дифавтоматы, сиреневый — УЗО; оранжевая полоса сверху — резервная шина. ' +
      'Соединения — те же, что в «Подключении», а проложены провода как в настоящем щите: из клеммы — коротко в канал между рейками, по каналу — каждый на своей высоте, между рейками — по боковым коробам. ' +
      'Нули — каждый своим проводом на шину N справа внизу, заземление — на шину PE внизу. Цвета жил: L1 коричневый, L2 чёрный, L3 серый, N синий, PE жёлто-зелёный; толстые над аппаратами — гребёнки. ' +
      'Кабели линий — светлые: заходят снизу через сальники, поднимаются за рейками и выходят прямо под своим аппаратом; их PE сразу внизу уходит на шину PE. Каналы между рейками в 3D раздвинуты, чтобы был виден каждый провод. ' +
      'Нажмите на провод или кабель — он загорится оранжевым целиком, остальные побледнеют, а внизу будет, откуда и куда он идёт.</p><p class="fp-muted">Размер корпуса — примерный: у разных производителей щит на ' + P.box.m + ' модулей отличается на 2–5 см.</p>';
  }
  function render() {
    root.dataset.drawing = mode;
    root.classList.toggle('rp-nosvg', mode !== 'sch' && mode !== 'wire');
    by('elWireCard').hidden = mode !== 'wire';
    by('el3dCard').hidden = mode !== 'd3';
    if (mode === 'd3') show3d(); else hide3d();
    if (mode !== 'wire') { wsel = null; by('elWireInfo').hidden = true; }
    if (mode === 'sch') renderSheet();
    if (mode === 'wire') renderWire();
    by('elTables').innerHTML = mode === 'd3' ? d3Html() : mode === 'din' ? dinHtml() : mode === 'cab' ? cabHtml() : mode === 'wire' ? wireHtml() : schTable();
    for (const x of root.querySelectorAll('[data-view]')) x.setAttribute('aria-pressed', String(x.dataset.view === mode));
    renderSide();
  }
  // под схемой — что где стоит и что подключено к автоматике
  function schTable() {
    const lv = P.lines.find(l => l.key === 'outL'), dh = P.lines.find(l => l.key === 'dhw'), ek = P.lines.find(l => l.key === 'ek');
    return '<h2>Как работает щит</h2><ul class="el-how">' +
      '<li><b>Ввод.</b> Кабель от щита учёта — в выключатель нагрузки QS1. Автомат 25 А по техусловиям стоит в щите учёта и защищает ввод; второй такой же в доме срабатывал бы вместе с ним, поэтому здесь — выключатель без расцепителя. Если в щите учёта автомата нет — на месте QS1 ставят автомат 3P C25.</li>' +
      '<li><b>Защита от скачков.</b> УЗИП FV1 гасит грозовые импульсы, реле напряжения KV1–KV3 отключают фазу при перекосе или обрыве нуля — только её, не весь дом.</li>' +
      '<li><b>Разводка.</b> После реле каждая фаза одним проводом приходит в кросс-модуль XD1, а из него — отдельными проводами к гребёнкам и автоматам. Провода в щите не сращивают.</li>' +
      `<li><b>Котёл — первым.</b> Реле приоритета KA1 следит за током фаз и выключает котёл${ek ? ` (линия ${ek.W})` : ''}, когда дом упирается в любой из двух пределов: 25 А на фазу или 15 кВт на весь ввод по договору. Если реле умеет считать только по фазам — уставка 21 А на фазу: 3 × 21 А × 230 В ≈ 14,5 кВт. Контакт у реле один, поэтому котёл — вкл/выкл: контакт размыкает вход управления котла вместо комнатного термостата, а если такого входа нет — катушку контактора 4P 25 А (ещё 3 модуля). Снимать ТЭНы по одному можно, только если у котла есть вход ограничения мощности или на каждую ступень своё реле — это проверить по паспорту; без этого расчёт считает, что в такие часы котёл стоит.</li>` +
      (!P.gen ? '<li><b>Без генератора.</b> Резервной шины, переключателя SA1 и вилки нет: все линии — на основной шине, от сети. Если генератор понадобится потом — нужна рейка под SA1 и линии резерва; в этом корпусе место есть.</li>' : '') +
      (!P.gen ? '' : `<li><b>Генератор.</b> Переключатель SA1: «I» — резервная шина от сети, «0» — отключена, «II» — от генератора через вилку XP1 на фасаде. Сеть и генератор не встретятся. На резервной шине — свет, холодильник, конвекторы, слаботочный щит и розетки прихожей.</li>`) +
      `<li><b>Автоматика.</b> ${lv ? `Фотореле KL1 включает уличный свет (${lv.W}) в сумерках` : ''}${lv && dh ? ', ' : ''}${dh ? `таймер KT1 пускает водонагреватель (${dh.W}) ночью — не вместе с вечерним пиком ввода — и на ${DHW.day[1] - DHW.day[0]} часа днём (${DHW.day[0]}–${DHW.day[1]}) — догреть бак до вечера` : ''}.</li>` +
      '<li><b>Варочная и котёл</b> — на своих УЗО: варочная на две фазы — автомат 2P C20 и УЗО 4P 40 А, котёл на три — автомат 3P C16 и УЗО 4P 25 А.</li>' +
      '<li><b>Тип A</b> — у дифавтоматов стиральной, сушильной, посудомоечной и кондиционеров: у них электроника, УЗО типа AC на её токи утечки может не сработать.</li></ul>';
  }
  function setView(v) { mode = v; render(); root.scrollTop = 0; }
  function setT(t, notify = false) {
    t = +t;
    if (model && t === T && model.vkey === VKEY()) return;
    T = t; model = buildLayout(T, FOUND.W, FOUND.H, 'fbs'); P = elecPanel(model);
    if (!root.hidden) render();
    if (notify && api.onWall) api.onWall(T);
  }
  root.addEventListener('click', e => {
    const b = e.target.closest('button');
    if (!b) return;
    if (b.dataset.view) setView(b.dataset.view);
    else if (b.dataset.wall) setT(b.dataset.wall, true);
    else if (b.dataset.gen != null) { const g = b.dataset.gen === '1'; if (g !== ELV.gen && api.onGen) api.onGen(g); }
  });
  by('elBack').onclick = () => close();
  by('elPrint').onclick = () => window.print();
  root.addEventListener('keydown', e => { if (e.key === 'Escape') { e.stopPropagation(); if (wsel) wireFocus(null); else close(); } });
  // нажатие на схеме подключения: аппарат, провод, шина, ярлык — или пустое место
  by('elWire').addEventListener('click', e => { const el = e.target.closest('[data-k]'); wireFocus(el && by('elWire').contains(el) ? el.dataset.k : null); });
  by('elWireAll').onclick = () => wireFocus(null);
  by('el3dReset').onclick = () => { if (v3) v3.reset(); };
  by('el3dPan').onclick = e => { const on = e.currentTarget.getAttribute('aria-pressed') !== 'true'; e.currentTarget.setAttribute('aria-pressed', String(on)); if (v3 && v3.setPan) v3.setPan(on); };
  by('el3dIn').onclick = () => { if (v3 && v3.zoomBy) v3.zoomBy(1 / 1.3); };
  by('el3dOut').onclick = () => { if (v3 && v3.zoomBy) v3.zoomBy(1.3); };
  function open(t) {
    if (t) setT(t); else if (!model) setT(T);
    root.hidden = false; document.body.classList.add('floor-open');
    render();
    by('elBack').focus({ preventScroll: true });
  }
  function close() {
    if (standalone) return;
    hide3d();
    root.hidden = true;
    if (!document.querySelector('.fp-app:not([hidden])')) document.body.classList.remove('floor-open');
    if (api.onClose) api.onClose();
  }
  Object.assign(api, { open, close, setT, isOpen: () => !root.hidden,
    setView: v => { if (VIEWS.some(q => q[0] === v)) { if (!root.hidden) setView(v); else mode = v; } },
    refresh: () => { if (model && !root.hidden) render(); },
    _3d: () => v3,
    _wire: () => ({ M: WGM, sel: k => wireFocusSel(k), focus: k => wireFocus(k), current: () => wsel }) });
  return api;
}
