// ---------- слаботочный щит: подключение, сборка, кабельный журнал ----------
// Шкаф 19" 6U в котельной рядом с электрощитом. На схеме — вид спереди без двери: каждый кабель из дома заделан в свой
// порт патч-панели, дальше — патч-корд в коммутатор или регистратор. Нажатие на кабель, порт или устройство оставляет только
// то, что с ним связано. Порты показаны условно — подключать по надписям на устройствах.
function initLvPanel() {
  const F = ruFmt;
  const esc = s => String(s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const VIEWS = [['wire', 'Подключение'], ['din', 'Сборка'], ['d3', '3D'], ['cab', 'Кабельный журнал']];
  const ICON_BACK = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M15 5l-7 7 7 7"/></svg>';
  let T = WALL_T, model = null, P = null, mode = 'wire';
  const api = { onWall: null, onClose: null, price: null, priceW: null };
  const root = document.createElement('section');
  root.id = 'lvApp'; root.className = 'fp-app el-app lv-app'; root.hidden = true; root.setAttribute('aria-label', 'Слаботочный щит');
  root.innerHTML = `
  <header class="fp-head">
    <button type="button" class="fp-back" id="lvBack">${ICON_BACK}<span>Модель дома</span></button>
    <div class="fp-title"><h1>Слаботочный щит</h1><p id="lvSubtitle"></p></div>
    <div class="fp-actions">
      <button type="button" class="chip" id="lvPrint">Печать</button>
    </div>
  </header>
  <nav class="fp-nav" aria-label="Лист слаботочного щита">${VIEWS.map(([k, t]) => `<button type="button" class="chip" data-view="${k}" aria-pressed="${k === 'wire'}">${t}</button>`).join('')}</nav>
  <div class="fp-work">
    <main class="fp-main">
      <div class="fp-card el-card" id="lvWireCard"><h2 class="el-wh">Что куда подключается в слаботочном щите</h2><p class="fp-muted el-whint">Нажмите на кабель или устройство — останется только связанное с ним.</p><div class="el-wire" id="lvWire" tabindex="0" aria-label="Схема подключения слаботочного щита"></div><div class="fp-legend" id="lvWireLegend"></div><p class="fp-caption" id="lvWireCaption"></p></div>
      <div class="fp-card el-card p3d-card" id="lv3dCard" hidden><div class="p3d" id="lv3d"></div><div class="p3d-bar"><p class="p3d-info" id="lv3dInfo"></p><span class="p3d-btns"><button type="button" class="chip" id="lv3dPan" aria-pressed="false">Двигать</button><button type="button" class="chip" id="lv3dIn" aria-label="Приблизить">+</button><button type="button" class="chip" id="lv3dOut" aria-label="Отдалить">−</button><button type="button" class="chip" id="lv3dReset">Вернуть вид</button></span></div></div>
      <div class="fp-card fp-tables" id="lvTables"></div>
    </main>
    <aside class="fp-aside">
      <div class="fp-card" id="lvSummary"></div>
    </aside>
  </div>
  <footer class="fp-footer" id="lvFooter"></footer>
  <div class="el-wf" id="lvWireInfo" hidden aria-live="polite"><div class="el-wf-h"><b id="lvWfT"></b><button type="button" class="chip" id="lvWireAll">Показать всё</button></div><div class="el-wf-b" id="lvWfB"></div></div>`;
  document.body.appendChild(root);
  const by = id => root.querySelector('#' + id);
  const pr = k => (api.price ? api.price(k) : (ESTP[k] || {}).p || 0);
  const prw = k => (api.priceW ? api.priceW(k) : (ESTP[k] || {}).w || 0);
  const table = (heads, rows) => '<div class="fp-tw"><table class="fp-t"><thead><tr>' + heads.map(h => `<th${h.n ? ' class="n"' : ''}>${h.t ?? h}</th>`).join('') + '</tr></thead><tbody>' +
    rows.map(r => '<tr>' + r.map(c => (typeof c === 'object' && c !== null ? `<td class="n">${c.v}</td>` : `<td>${c}</td>`)).join('') + '</tr>').join('') + '</tbody></table></div>';
  const plural = (n, a, b, c) => (n % 10 === 1 && n % 100 !== 11 ? a : n % 10 >= 2 && n % 10 <= 4 && (n % 100 < 12 || n % 100 > 14) ? b : c);

  // ---- геометрия: шкаф 6U, ряды по высоте условно, ширина — как у 19" ----
  const X0 = 60, X1 = 640, YT = 100, YB = 450, RL = 96, RR = 604;
  const G = { tag0: 110, tag1: 150, pp0: 158, pp1: 192, pt: 170, sw0: 210, sw1: 236, nv0: 254, nv1: 290, sh1: 294, d0: 322, d1: 354, sh2: 358, pd0: 382, pd1: 410, ups0: 468, ups1: 526, top: 40 };
  const ppX = i => (i <= 12 ? 122 + (i - 1) * 19 : 372 + (i - 13) * 19);
  const KIND = { cam: 'dc', ap: 'da', door: 'di', mon: 'di', lan: 'dl' };
  const r1 = v => Math.round(v * 10) / 10;
  const wd = pts => 'M' + pts.map(p => `${r1(p[0])} ${r1(p[1])}`).join('L');
  // у провода — светлая подложка, чтобы пересечения читались; PE — зелёный с жёлтым
  const wire = (pts, cls) => `<path d="${wd(pts)}" class="wh ${cls}"/><path d="${wd(pts)}" class="wr ${cls}"/>` + (cls === 'lpe' ? `<path d="${wd(pts)}" class="wr pey"/>` : '');
  let LM = null, sel = null;   // связи текущей схемы и что выбрано

  function lvSvg() {
    const R = P.runs, top = [], wr = [], dv = [], bg = [];
    const links = [], nodes = {};
    const rect = (x, y, w, h, cls, rx = 0) => `<rect x="${r1(x)}" y="${r1(y)}" width="${r1(w)}" height="${r1(h)}"${rx ? ` rx="${rx}"` : ''} class="${cls}"/>`;
    const txt = (x, y, s, cls, a = 'start') => `<text x="${r1(x)}" y="${r1(y)}" text-anchor="${a}" class="${cls}">${esc(s)}</text>`;
    // связь: провод от порта до порта; ov — виден только при выборе
    const link = (id, a, b, pts, cls, o = {}) => {
      const L = Object.assign({ id, a, b, pts, cls }, o); links.push(L);
      if (!o.ov) wr.push(`<g data-k="${o.k || 'w:' + id}" data-f="w:${id}">${wire(pts, cls)}<path d="${wd(pts)}" class="hit"/></g>`);
      return L;
    };
    const dev = (id, x, y, w, h, cls, label, sub, extra = '') => {
      nodes[id] = { id, x, y, w, h };
      dv.push(`<g data-k="d:${id}" data-f="d:${id}">` + rect(x, y, w, h, 'lvd ' + cls, 3) + extra + (label ? txt(x + w / 2, y + h / 2 + (sub ? -1.5 : 3), label, 'lvl', 'middle') : '') + (sub ? txt(x + w / 2, y + h / 2 + 8.5, sub, 'lvs', 'middle') : '') + '</g>');
    };
    const port = (x, y, cls = '') => rect(x - 5, y - 4, 10, 8, 'lvp ' + cls, 1.5);
    // ---- корпус, рейки, полки ----
    bg.push(rect(X0, YT, X1 - X0, YB - YT, 'box', 8) + rect(RL - 8, YT + 4, 8, YB - YT - 8, 'rail', 1) + rect(RR, YT + 4, 8, YB - YT - 8, 'rail', 1) +
      rect(RL, G.sh1, RR - RL, 3, 'rail') + rect(RL, G.sh2, RR - RL, 3, 'rail'));
    [['1', (G.pp0 + G.pp1) / 2], ['2–3', (G.sw0 + G.nv1) / 2], ['4–5', (G.d0 + G.d1) / 2], ['6', (G.pd0 + G.pd1) / 2]].forEach(([u, y]) => {
      bg.push('<g class="ctx">' + rect(24, y - 7, 26, 14, 'bdg', 7) + txt(37, y + 3, u, 'bdt', 'middle') + '</g>');
    });
    bg.push('<g class="ctx">' + txt(8, 14, 'Слаботочный щит 6U · вид спереди без двери', 'h') + txt(37, 160, 'юнит', 'bdt', 'middle') + '</g>');
    // ---- кабели из дома: сверху через кабельный ввод, у каждого — бирка; сзади патч-панели — в свой порт ----
    for (const r of R) {
      const x = ppX(r.pp);
      link('c' + r.id, 'run:' + r.id, 'pp:' + r.pp, [[x, G.top], [x, G.tag0]], 'cbl', { k: 't:' + r.id, run: r.id, kind: 'cab' });
      link('k' + r.id, 'run:' + r.id, 'pp:' + r.pp, [[x, G.tag1], [x, G.pt]], 'core', { k: 't:' + r.id, run: r.id, kind: 'core' });
      top.push(`<g data-k="t:${r.id}" data-f="t:${r.id}">` + rect(x - 6.5, G.tag0, 13, G.tag1 - G.tag0, 'tg tgc', 3) +
        `<text transform="translate(${r1(x + 3)},${G.tag1 - 4}) rotate(-90)" class="tgt tgc lvtg">${esc(r.id)}</text></g>`);
    }
    top.push('<g class="ctx">' + txt(116, 30, `UTP cat.5e от точек дома — ${R.length} ${plural(R.length, 'кабель', 'кабеля', 'кабелей')}, у каждой точки свой`, 'ot') + '</g>');
    // ---- патч-панель ----
    let pp = '';
    for (let i = 1; i <= 24; i++) { const used = R.some(r => r.pp === i); pp += port(ppX(i), G.pt + 5, used ? 'on' : 'off') + (i <= 12 || used ? txt(ppX(i), G.pp1 - 3, String(i), 'lvn inv', 'middle') : ''); }
    nodes.PP = { id: 'PP' };
    // подписи — над портами и под ними, левее оптики оператора
    dv.push(`<g data-k="d:PP" data-f="d:PP">` + rect(RL + 2, G.pp0, RR - RL - 4, G.pp1 - G.pp0, 'lvd pp', 2) + pp + txt(538, G.pp0 + 9.5, 'Патч-панель 24 × RJ45', 'lvl inv', 'end') + txt(538, G.pp1 - 3, 'кабели заделаны сзади', 'lvs inv', 'end') + '</g>');
    // ---- коммутатор (сверху на регистраторе) и регистратор ----
    const swX = j => { const r = R.find(q => q.to && q.to.dev === 'SW' && q.to.port === j); return r ? ppX(r.pp) : 198 + (j - 1) * 19; };
    // порт 9 — снизу справа: оттуда патч-корд идёт прямо вниз, в роутер, и ничего не пересекает
    const SW9 = 360, sw0 = Math.min(...[1, 2, 3, 4, 5, 6, 7, 8].map(swX)) - 10;
    let sp = '';
    for (let j = 1; j <= 8; j++) sp += port(swX(j), G.sw0 + 4, R.some(q => q.to && q.to.dev === 'SW' && q.to.port === j) ? 'on poe' : 'off poe');
    sp += port(SW9, G.sw1 - 4, 'on');
    dev('SW', sw0, G.sw0, 412 - sw0, G.sw1 - G.sw0, 'sw', '', '', sp + txt(sw0 + 6, G.sw1 - 5, 'Коммутатор', 'lvl', 'start') + txt(sw0 + 62, G.sw1 - 5, 'порты 1–8 — PoE', 'lvs', 'start') +
      txt(SW9 - 8, G.sw1 - 5, '9', 'lvn', 'end') + txt(SW9 + 8, G.sw1 - 5, 'в роутер', 'lvs', 'start'));
    let np = '';
    for (let j = 1; j <= 8; j++) np += port(ppX(j), G.nv0 + 4, R.some(q => q.to && q.to.dev === 'NVR' && q.to.port === j) ? 'on poe' : 'off poe');
    np += port(290, G.nv1 - 4, 'on');
    dev('NVR', 110, G.nv0, 224, G.nv1 - G.nv0, 'nvr', '', '', np + txt(222, G.nv1 - 13, 'Видеорегистратор · диск 2 ТБ', 'lvl', 'middle') + txt(222, G.nv1 - 4.5, 'порты 1–8 PoE — камерам', 'lvs', 'middle'));
    // ---- вторая полка: контроллер, роутер, терминал оператора ----
    const RT = { lan1: 240, lan2: 290, lan3: SW9, wan: 385, pw: 225 };
    dev('HA', 110, G.d0, 90, G.d1 - G.d0, 'ha', 'Контроллер', 'умный дом', port(150, G.d0 + 4, 'on') + rect(108, G.d0 + 12, 6, 8, 'lvp on', 1));
    dev('RT', 220, G.d0, 180, G.d1 - G.d0, 'rt', '', '', txt(310, G.d1 - 4, 'Роутер', 'lvl', 'middle') + port(RT.lan1, G.d0 + 4, 'on') + port(RT.lan2, G.d0 + 4, 'on') + port(RT.lan3, G.d0 + 4, 'on') + port(RT.wan, G.d0 + 4, 'on wan') +
      txt(RT.lan1, G.d0 + 15, '1', 'lvn', 'middle') + txt(RT.lan2, G.d0 + 15, '2', 'lvn', 'middle') + txt(RT.lan3, G.d0 + 15, '3', 'lvn', 'middle') + txt(RT.wan, G.d0 + 15, 'WAN', 'lvn', 'middle'));
    dev('ONT', 430, G.d0, 130, G.d1 - G.d0, 'ont', 'ONT оператора', 'оптика → сеть', port(452, G.d0 + 4, 'on') + rect(543, G.d0 + 1, 10, 8, 'lvp opt', 1.5));
    // ---- блок розеток и питание ----
    const SO = [150, 225, 300, 375, 450, 525], SOD = ['HA', 'RT', 'NVR', 'ONT', 'SW', null], SON = ['контр.', 'роутер', 'регистр.', 'ONT', 'коммут.', 'запас'];
    let ps = '';
    SO.forEach((x, i) => { ps += `<circle cx="${x}" cy="${(G.pd0 + G.pd1) / 2}" r="7.5" class="lvso"/><circle cx="${x - 2.4}" cy="${(G.pd0 + G.pd1) / 2}" r="1.3" class="lvsh"/><circle cx="${x + 2.4}" cy="${(G.pd0 + G.pd1) / 2}" r="1.3" class="lvsh"/>` + txt(x, G.pd1 + 10, SON[i], 'lvs', 'middle'); });
    dev('PDU', 120, G.pd0, 470, G.pd1 - G.pd0, 'pdu', '', '', ps + txt(586, G.pd0 + 17, 'Блок розеток', 'lvs inv', 'end'));
    dev('UPS', 400, G.ups0, 160, G.ups1 - G.ups0, 'ups', 'ИБП 850 ВА', 'на полке под шкафом', '');
    bg.push('<g class="ctx">' + rect(392, G.ups1 + 4, 176, 4, 'rail', 1) + '</g>');
    nodes.XS1 = { id: 'XS1' };
    top.push(`<g data-k="d:XS1" data-f="d:XS1"><rect x="592" y="483" width="28" height="28" rx="5" class="lvd xs"/><circle cx="606" cy="497" r="8.5" class="lvso"/><circle cx="603.5" cy="497" r="1.4" class="lvsh"/><circle cx="608.5" cy="497" r="1.4" class="lvsh"/>` + txt(606, 476, 'розетка', 'lvs', 'middle') + '</g>');
    nodes.GND = { id: 'GND' };
    top.push(`<g data-k="d:GND" data-f="d:GND"><circle cx="82" cy="436" r="4.5" class="lvgnd"/><path d="M76 442h12M78 445h8M80.5 448h3" class="lvgl"/>` + txt(92, 439, 'болт заземления', 'lvs', 'start') + '</g>');
    nodes.ZB = { id: 'ZB' };
    top.push(`<g data-k="d:ZB" data-f="d:ZB">` + rect(61, 62, 27, 14, 'lvd zb', 3) + txt(74.5, 72, 'Zigbee', 'lvs b', 'middle') + '</g>');
    // ---- провода в шкафу: патч-корды ----
    for (const r of R) {
      if (!r.to) continue;
      const x = ppX(r.pp), y1 = r.to.dev === 'NVR' ? G.nv0 : G.sw0;
      link('p' + r.id, 'pp:' + r.pp, r.to.dev + ':' + r.to.port, [[x, G.pp1], [x, y1]], 'pc ' + KIND[r.k], { run: r.id, kind: 'patch' });
    }
    // выходы на роутер: коммутатор, регистратор, контроллер; терминал — в WAN. Друг друга не пересекают
    link('uSW', 'SW:9', 'RT:lan3', [[SW9, G.sw1], [RT.lan3, G.d0]], 'pc du', { kind: 'up', dev: 'SW' });
    link('uNVR', 'NVR:lan', 'RT:lan2', [[290, G.nv1], [RT.lan2, G.d0]], 'pc du', { kind: 'up', dev: 'NVR' });
    link('uHA', 'HA:lan', 'RT:lan1', [[150, G.d0], [150, 314], [RT.lan1, 314], [RT.lan1, G.d0]], 'pc du', { kind: 'up', dev: 'HA' });
    link('uONT', 'ONT:lan', 'RT:wan', [[452, G.d0], [452, 314], [RT.wan, 314], [RT.wan, G.d0]], 'pc du', { kind: 'wan', dev: 'ONT' });
    link('fib', 'ISP', 'ONT:opt', [[548, G.top], [548, G.d0]], 'opt', { k: 'cab:ISP', kind: 'fib' });
    top.push('<g data-k="cab:ISP" data-f="w:fib">' + txt(556, 30, 'оптика оператора', 'ot') + '</g>');
    link('usb', 'HA:usb', 'ZB', [[110, 338], [74, 338], [74, 77]], 'usb', { kind: 'usb' });
    // питание: розетка ← W24, ИБП ← розетка, блок розеток ← ИБП; от блока розеток к устройствам — при выборе
    const fd = P.feed;
    link('w24', 'W24', 'XS1', [[606, 598], [606, 511]], 'cab24', { k: 'cab:W24', kind: 'w24' });
    top.push(`<g data-k="cab:W24" data-f="w:w24">` + txt(598, 566, `${fd.W} · ВВГнг-LS ${fd.cable}`, 'ot', 'end') + txt(598, 578, `от ${fd.dev} электрощита`, 'ot', 'end') + '</g>');
    link('upsIn', 'UPS:in', 'XS1', [[560, 497], [592, 497]], 'pw', { kind: 'pw' });
    link('upsOut', 'UPS:out', 'PDU:in', [[480, G.ups0], [480, G.pd1]], 'pw', { kind: 'pw' });
    link('pe', 'PEW', 'GND', [[8, 436], [77.5, 436]], 'lpe', { k: 'cab:PE', kind: 'pe' });
    top.push('<g data-k="cab:PE" data-f="w:pe">' + txt(8, 420, 'PE от шины', 'lvs b') + txt(8, 429, 'электрощита', 'lvs') + '</g>');
    // шнуры питания от блока розеток — от верха розетки к устройству, друг друга не пересекают
    const so = (G.pd0 + G.pd1) / 2 - 7;
    const PW = {
      HA: [[150, so], [150, G.d1]], RT: [[225, so], [225, G.d1]],
      NVR: [[300, so], [300, 366], [412, 366], [412, 272], [334, 272]],
      ONT: [[375, so], [375, 372], [500, 372], [500, G.d1]],
      SW: [[450, so], [450, 378], [624, 378], [624, 223], [412, 223]]
    };
    SOD.forEach((d, i) => { if (d && PW[d]) link('pw' + d, 'PDU:s' + (i + 1), d + ':pw', PW[d], 'pw', { ov: true, kind: 'pwd', dev: d, so: i + 1 }); });
    LM = { links, nodes, runs: R };
    const Wd = 700, Ht = 606;
    return `<svg class="el-wsvg lv-wsvg" xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${Wd} ${Ht}" width="${Wd}" height="${Ht}" role="img" aria-label="Что куда подключается в слаботочном щите">` +
      `<g class="ly-bg">${bg.join('')}</g><g class="ly-wr">${wr.join('')}</g><g class="ly-dv">${dv.join('')}</g><g class="ly-top">${top.join('')}</g><g class="ly-focus"></g></svg>`;
  }

  // ---- выбор: что связано с кабелем, портом или устройством ----
  const LINK = id => LM.links.find(l => l.id === id);
  const devOf = end => (end || '').split(':')[0];
  function selOf(k) {
    if (!LM || !k) return null;
    const i = k.indexOf(':'), t = k.slice(0, i), v = k.slice(i + 1);
    const S = { key: k, type: t, on: new Set(), links: new Set(), sel: new Set() };
    const L = l => { if (!l) return; S.links.add(l.id); S.on.add('w:' + l.id); };
    const D = d => { if (d) S.on.add('d:' + d); };
    const runLinks = id => LM.links.filter(l => l.run === id);
    const up = d => LM.links.find(l => l.dev === d && (l.kind === 'up' || l.kind === 'wan'));
    const pw = d => LM.links.find(l => l.kind === 'pwd' && l.dev === d);
    const toNet = d => { const u = up(d); if (u) { L(u); D('RT'); } const w = LINK('uONT'); L(w); D('ONT'); L(LINK('fib')); S.on.add('cab:ISP'); };
    if (t === 't' || t === 'pp') {
      // кабель: бирка → порт патч-панели → патч-корд → коммутатор или регистратор → роутер → оператор
      const r = t === 't' ? LM.runs.find(q => q.id === v) : LM.runs.find(q => q.pp === +v);
      if (!r) return null;
      S.run = r; S.key = 't:' + r.id; S.type = 'run';
      S.on.add('t:' + r.id); D('PP');
      for (const l of runLinks(r.id)) L(l);
      if (r.to) { D(r.to.dev); toNet(r.to.dev); }
      return S;
    }
    if (t === 'w') {
      const l = LINK(v); if (!l) return null;
      if (l.run) return selOf('t:' + l.run);
      if (l.kind === 'pwd') return selOf('d:' + l.dev);
      S.type = 'link'; S.link = l; L(l); D(devOf(l.a)); D(devOf(l.b));
      if (l.id === 'upsIn' || l.id === 'upsOut') { D('XS1'); D('UPS'); D('PDU'); }
      return S;
    }
    if (t === 'cab') {
      S.type = 'cab'; S.ent = v; S.on.add('cab:' + v);
      if (v === 'W24') { L(LINK('w24')); D('XS1'); L(LINK('upsIn')); D('UPS'); }
      if (v === 'ISP') { L(LINK('fib')); D('ONT'); L(LINK('uONT')); D('RT'); }
      if (v === 'PE') { L(LINK('pe')); D('GND'); }
      return S;
    }
    if (t !== 'd') return null;
    S.type = 'dev'; S.dev = v; D(v); S.sel.add(v);
    const power = d => { const p = pw(d); if (p) { L(p); D('PDU'); } };
    if (v === 'PP') { for (const r of LM.runs) { S.on.add('t:' + r.id); for (const l of runLinks(r.id)) L(l); if (r.to) D(r.to.dev); } return S; }
    if (v === 'SW' || v === 'NVR') {
      for (const r of LM.runs.filter(q => q.to && q.to.dev === v)) { S.on.add('t:' + r.id); D('PP'); for (const l of runLinks(r.id)) L(l); }
      const u = up(v); L(u); D('RT'); power(v); return S;
    }
    if (v === 'RT') { for (const l of LM.links.filter(q => q.kind === 'up' || q.kind === 'wan')) { L(l); D(l.dev); } L(LINK('fib')); S.on.add('cab:ISP'); power('RT'); return S; }
    if (v === 'ONT') { L(LINK('fib')); S.on.add('cab:ISP'); L(LINK('uONT')); D('RT'); power('ONT'); return S; }
    if (v === 'HA') { L(LINK('uHA')); D('RT'); L(LINK('usb')); D('ZB'); power('HA'); return S; }
    if (v === 'ZB') { L(LINK('usb')); D('HA'); return S; }
    if (v === 'PDU') { L(LINK('upsOut')); D('UPS'); for (const l of LM.links.filter(q => q.kind === 'pwd')) { L(l); D(l.dev); } return S; }
    if (v === 'UPS') { L(LINK('upsIn')); D('XS1'); L(LINK('w24')); S.on.add('cab:W24'); L(LINK('upsOut')); D('PDU'); for (const l of LM.links.filter(q => q.kind === 'pwd')) { L(l); D(l.dev); } return S; }
    if (v === 'XS1') { L(LINK('w24')); S.on.add('cab:W24'); L(LINK('upsIn')); D('UPS'); return S; }
    if (v === 'GND') { L(LINK('pe')); S.on.add('cab:PE'); return S; }
    return S;
  }
  function focusSvg(S) {
    let h = '';
    for (const id of S.links) { const l = LINK(id); h += wire(l.pts, l.cls); }
    // свои провода питания видны только здесь — по ним тоже можно нажать
    for (const id of S.links) { const l = LINK(id); if (l.ov) h += `<path d="${wd(l.pts)}" class="hit" data-k="d:${l.dev}"/>`; }
    // порты на обоих концах патч-корда: в патч-панели (сзади в него же заделан кабель) и в устройстве
    if (S.run) {
      h += `<rect x="${ppX(S.run.pp) - 6.5}" y="${G.pt}" width="13" height="10" rx="2" class="lvhl"/>`;
      const pc = LINK('p' + S.run.id);
      if (pc) { const [x, y] = pc.pts[pc.pts.length - 1]; h += `<rect x="${x - 6.5}" y="${y - 1}" width="13" height="10" rx="2" class="lvhl"/>`; }
    }
    return h;
  }
  // ---- что написать о выбранном ----
  function info(S) {
    const b = s => `<b>${s}</b>`, fd = P.feed, R = P.runs;
    const way = arr => `<p class="way">${arr.filter(Boolean).map(esc).join(' → ')}</p>`;
    const camN = R.filter(r => r.k === 'cam').length;
    if (S.type === 'run') {
      const r = S.run, nv = r.to && r.to.dev === 'NVR';
      const dst = r.to ? (nv ? `порт ${r.to.port} регистратора (PoE)` : `порт ${r.to.port} коммутатора${r.poe ? ' (PoE)' : ''}`) : '';
      const to = (r.note || '').replace(/^интернет\s*/, '');
      const what = { cam: `камера на фасаде, ${r.where}`, ap: `точка Wi-Fi на потолке, ${r.where}`, door: 'вызывная панель домофона у входной двери', mon: `монитор домофона, ${r.where}`, lan: `интернет-розетка, ${r.where}${to ? ', ' + to : ''}` }[r.k];
      const pw = r.poe ? `${b('Питание')} — по этому же кабелю, PoE от ${nv ? 'регистратора' : 'коммутатора'}: около ${r.poe} Вт. Отдельная розетка у ${r.k === 'cam' ? 'камеры' : r.k === 'ap' ? 'точки' : r.k === 'door' ? 'панели' : 'монитора'} не нужна.` : `${b('Питания')} по кабелю нет: телевизор или компьютер включают в обычную розетку рядом.`;
      const use = { cam: 'Запись — на диск регистратора; смотреть с телефона — через роутер.', ap: 'Точка раздаёт Wi-Fi вместо роутера: из металлического шкафа сигнал роутера до комнат не дойдёт.', door: 'Вызов приходит на монитор в прихожей и в приложение на телефоне.', mon: 'Монитор связан с вызывной панелью через коммутатор.', lan: 'До 1 Гбит/с — быстрее и надёжнее Wi-Fi для телевизора и компьютера.' }[r.k];
      return { t: `${r.id} — ${what}`, b: `<p>${b('Кабель')} UTP cat.5e, ${F(r.len, 1)} м — от точки до шкафа, целый, без соединений. Заходит сверху и сзади патч-панели заделывается в порт ${r.pp} по схеме T568B. Бирка ${esc(r.id)} — на обоих концах.</p>` +
        (r.to ? `<p>${b('Спереди')} — патч-корд 0,5 м из порта ${r.pp} патч-панели в ${dst}.</p>` : `<p>${b('Свободного порта нет')} — нужен коммутатор побольше.</p>`) + `<p>${pw}</p><p class="mt">${use}</p>` +
        way([r.id, `патч-панель, порт ${r.pp}`, r.to ? (nv ? `регистратор, порт ${r.to.port}` : `коммутатор, порт ${r.to.port}`) : '', 'роутер', 'ONT', 'интернет']) };
    }
    if (S.type === 'dev') {
      const v = S.dev;
      if (v === 'PP') return { t: 'Патч-панель на 24 порта cat.5e', b: `<p>Сюда приходят все ${R.length} ${plural(R.length, 'кабель', 'кабеля', 'кабелей')} из дома: каждый заделывают сзади в свой порт, по цветам жил по схеме T568B. Спереди — короткие патч-корды в коммутатор и регистратор.</p>` +
        `<p>Порты 1–${camN} — камеры, ${camN + 1}–${R.length} — точки Wi-Fi, домофон и розетки; ${24 - R.length} свободны — на будущее.</p><p class="mt">Одножильный кабель из стены в коммутатор напрямую не включают: вилка на нём от перегибов расшатывается. Через патч-панель кабель лежит неподвижно, а переставить устройство — это переставить патч-корд.</p>` };
      if (v === 'SW') { const sw = R.filter(r => r.to && r.to.dev === 'SW'); return { t: 'Коммутатор гигабитный: 8 портов PoE+ и 1 обычный', b: `<p>${b('Порты 1–8')} — из патч-панели: ${sw.map(r => r.id).join(', ')}. PoE питает точки Wi-Fi и домофон: ${P.poeSw} Вт из ${LVP.swBudget}; розеткам питание не подаётся — порт сам это определяет.</p><p>${b('Порт 9')} — в порт 3 роутера.</p><p>${b('Питание')} — от своего блока питания из блока розеток.</p><p class="mt">Камеры сюда не включены: у регистратора свои порты PoE, и камеры не видят домашнюю сеть.</p>` }; }
      if (v === 'NVR') return { t: 'Видеорегистратор на 8 камер, диск 2 ТБ', b: `<p>${b('Порты 1–8 PoE')} — камеры: ${R.filter(r => r.k === 'cam').map(r => r.id).join(', ')}, по патч-кордам из патч-панели. Питание камер — от регистратора, ${P.poeNvr} Вт из ${LVP.nvrBudget}.</p><p>${b('Порт LAN')} — в порт 2 роутера: смотреть записи с телефона.</p>` +
        `<p>Диск 2 ТБ — около ${P.recDays} суток круглосуточной записи с ${camN} камер, при записи по движению — дольше.</p><p class="mt">Камеры сидят в своей сети за регистратором и в интернет напрямую не ходят — так безопаснее.</p>` };
      if (v === 'RT') return { t: 'Роутер', b: `<p>${b('WAN')} — от ONT оператора. ${b('LAN 1')} — контроллер, ${b('LAN 2')} — регистратор, ${b('LAN 3')} — коммутатор.</p><p class="mt">Wi-Fi роутера выключить: в металлическом шкафу он всё равно не пробьёт, сеть раздают точки доступа AP1 и AP2.</p>` };
      if (v === 'ONT') return { t: 'Оптический терминал оператора (ONT)', b: '<p>Оптика от оператора — в оптический порт, порт LAN — в WAN роутера.</p><p class="mt">ONT обычно даёт оператор. Если оптики нет — на этом месте 4G-модем с антенной на фасаде, к роутеру так же.</p>' };
      if (v === 'HA') return { t: 'Контроллер умного дома', b: `<p>${b('LAN')} — в порт 1 роутера. ${b('USB')} — удлинитель к Zigbee-адаптеру над шкафом.</p><p>Датчики дыма, угарного газа и движения — по Zigbee, без проводов; камеры и домофон он берёт по сети.</p><p class="mt">Всё работает и без интернета. Датчики протечки — проводами к своему контроллеру у ввода воды: кран он закрывает сам, даже без света.</p>` };
      if (v === 'ZB') return { t: 'Zigbee-адаптер — снаружи шкафа', b: '<p>USB-удлинителем 1–2 м от контроллера — на верх шкафа или на стену рядом.</p><p class="mt">Металлический шкаф глушит радио: адаптер внутри не достанет до датчиков в дальних комнатах.</p>' };
      if (v === 'PDU') return { t: 'Блок розеток на 6 розеток', b: '<p>Питается от ИБП. В розетки — блоки питания контроллера, роутера, регистратора, ONT и коммутатора; одна свободна.</p><p class="mt">Всё в шкафу работает от ИБП — при отключении сети связь, камеры и контроллер не гаснут.</p>' };
      if (v === 'UPS') return { t: 'ИБП 850 ВА / 480 Вт', b: `<p>Вилкой — в розетку под шкафом (линия ${fd.W}), выход — в блок розеток шкафа.</p><p>Нагрузка — около ${P.ups.load} Вт: камеры, точки Wi-Fi, домофон, регистратор, сеть и контроллер. Без сети — примерно ${P.ups.min} минут.</p>` +
        (fd.res ? `<p class="mt">${fd.W} — на резервной шине электрощита: пока заводят генератор и переключают SA1, работает ИБП, дальше — генератор.</p>` : '') };
      if (v === 'XS1') return { t: 'Розетка 230 В под шкафом', b: `<p>Кабель ${fd.W} ВВГнг-LS ${fd.cable} от ${fd.dev} электрощита: L — в клемму L, N — в N, PE — в клемму заземления розетки.</p><p class="mt">В эту розетку — только ИБП.</p>` };
      if (v === 'GND') return { t: 'Болт заземления шкафа', b: '<p>Провод ПуГВ 1×6 жёлто-зелёный — от шины PE электрощита, он рядом. На болт — и перемычку с двери.</p><p class="mt">Внутри шкафа 230 В: металлический корпус заземляют обязательно.</p>' };
      return { t: v, b: '' };
    }
    if (S.type === 'cab') {
      if (S.ent === 'W24') return { t: `${fd.W} — питание щита, ВВГнг-LS ${fd.cable}`, b: `<p>От дифавтомата ${fd.dev} ${fd.rating}, 30 мА${fd.res ? ', на резервной шине электрощита: при отключении сети — от генератора' : ''}. Здесь — в розетку под шкафом, в неё — ИБП.</p>` };
      if (S.ent === 'ISP') return { t: 'Ввод оператора — оптика', b: '<p>Кабель оператора заходит сверху и включается в ONT; от ONT — патч-корд в WAN роутера.</p><p class="mt">Трассу от улицы до котельной согласуйте с оператором заранее: гофру под его кабель лучше заложить до отделки.</p>' };
      return { t: 'PE от электрощита', b: '<p>ПуГВ 1×6 жёлто-зелёный — с шины PE электрощита на болт заземления шкафа.</p>' };
    }
    if (S.type === 'link') {
      const l = S.link;
      const T = { uSW: ['Патч-корд: коммутатор → роутер', 'Порт 9 коммутатора — в порт 3 роутера: всё, что включено в коммутатор, выходит в интернет через роутер.'],
        uNVR: ['Патч-корд: регистратор → роутер', 'Порт LAN регистратора — в порт 2 роутера: смотреть камеры с телефона.'],
        uHA: ['Патч-корд: контроллер → роутер', 'Порт LAN контроллера — в порт 1 роутера.'],
        uONT: ['Патч-корд: ONT → роутер', 'Порт LAN терминала оператора — в порт WAN роутера.'],
        usb: ['USB-удлинитель к Zigbee-адаптеру', 'От контроллера наружу, на верх шкафа: металл глушит радио.'],
        upsIn: ['Вилка ИБП — в розетку', 'ИБП питается от розетки под шкафом, линия ' + fd.W + '.'],
        upsOut: ['ИБП → блок розеток', 'Выход ИБП — в вилку блока розеток шкафа.'] }[l.id] || ['Провод', ''];
      return { t: T[0], b: `<p>${T[1]}</p>` };
    }
    return { t: '', b: '' };
  }
  function focus(k) {
    const svg = by('lvWire').querySelector('svg');
    let S = k ? selOf(k) : null;
    if (S && sel && sel.key === S.key) S = null;
    sel = S;
    if (svg) {
      svg.classList.toggle('fx', !!S);
      for (const el of svg.querySelectorAll('[data-f]')) el.classList.toggle('on', !!S && S.on.has(el.getAttribute('data-f')));
      for (const el of svg.querySelectorAll('.lvd.sel')) el.classList.remove('sel');
      if (S) for (const id of S.sel) { const r = svg.querySelector(`g[data-k="d:${id}"] > .lvd`); if (r) r.classList.add('sel'); }
      svg.querySelector('.ly-focus').innerHTML = S ? focusSvg(S) : '';
    }
    const box = by('lvWireInfo');
    if (S) { const inf = info(S); by('lvWfT').innerHTML = esc(inf.t); by('lvWfB').innerHTML = inf.b; box.hidden = false; }
    else box.hidden = true;
  }

  // ---- под схемой — по шагам ----
  function wireHtml() {
    const R = P.runs, fd = P.feed, cams = R.filter(r => r.k === 'cam'), sw = R.filter(r => r.to && r.to.dev === 'SW');
    const li = [
      `<b>Кабели из дома</b> — UTP cat.5e, ${R.length} шт., звездой: от каждой точки свой кабель до шкафа, без соединений по дороге. Заходят сверху и заделываются сзади в патч-панель, ${R.length} портов по порядку: ${cams.length ? `1–${cams.length} — камеры, ` : ''}${sw.map(r => `${r.pp} — ${r.id}`).join(', ')}.`,
      `<b>Камеры</b> ${cams.map(r => r.id).join(', ')} — патч-кордами в порты PoE регистратора: он их и питает, и пишет. Порт LAN регистратора — в роутер.`,
      `<b>Точки Wi-Fi, домофон и интернет-розетки</b> — в порты 1–8 коммутатора. Точки и домофон берут питание по кабелю (PoE), розетки — нет. Порт 9 коммутатора — в роутер.`,
      '<b>Роутер</b>: WAN — от ONT оператора, LAN 1 — контроллер, LAN 2 — регистратор, LAN 3 — коммутатор. Wi-Fi роутера выключить — сеть раздают точки доступа.',
      '<b>Контроллер умного дома</b> — в роутер; Zigbee-адаптер — на USB-удлинителе снаружи шкафа: металл глушит радио.',
      `<b>Питание.</b> Линия ${fd.W} от ${fd.dev} электрощита${fd.res ? ' (резервная шина — от генератора тоже)' : ''} — в розетку под шкафом; в неё — ИБП на полке, от ИБП — блок розеток в шкафу, в него — блоки питания устройств. Без сети ИБП держит всё примерно ${P.ups.min} минут.`,
      '<b>Заземление.</b> Корпус шкафа — проводом ПуГВ 1×6 на шину PE электрощита, на тот же болт — перемычку с двери.'
    ];
    let h = '<h2>Что куда — по порядку</h2><ol class="el-how el-ord">' + li.map(s => `<li>${s}</li>`).join('') + '</ol>';
    h += '<h2>Чего нельзя</h2><ul class="el-how">' +
      '<li><b>Сращивать кабель.</b> Каждый кабель — целый, от точки до патч-панели. Не хватило — тянут новый, скрутки и «удлинители» на UTP не делают.</li>' +
      '<li><b>Включать кабель из стены прямо в коммутатор.</b> Только через патч-панель и патч-корд: одножильная жила в вилке от перегибов ломается.</li>' +
      '<li><b>Класть UTP вплотную к силовым кабелям.</b> Параллельно — не ближе 5 см или в своей гофре; пересекать — под прямым углом.</li>' +
      '<li><b>Ставить роутер с Wi-Fi и Zigbee-адаптер внутрь металлического шкафа</b> — сигнал до дальних комнат не дойдёт.</li></ul>';
    h += `<h2>Кабели и патч-корды</h2><p class="fp-muted">UTP cat.5e, 4 пары, чистая медь — не CCA (омеднённый алюминий): на нём PoE греет кабель и теряет напряжение. ${F(Math.ceil(P.utp / 5) * 5)} м по журналу. К камерам на фасаде — в гофре, вход в коробку камеры снизу. Патч-корды — ${P.cords} шт. по 0,5–1 м. На обоих концах каждого кабеля — бирка, как в «Кабельном журнале».</p>`;
    return h;
  }
  // ---- сборка: что где стоит, комплектация ----
  function dinHtml() {
    const R = P.runs, fd = P.feed;
    const rows = [['юнит 1', 'Патч-панель 24 × RJ45', `кабели ${R[0].id}–${R[R.length - 1].id} по порядку, ${24 - R.length} портов свободны`],
      ['юниты 2–3', 'Полка: видеорегистратор, на нём — коммутатор', 'регистратор с диском 2 ТБ, коммутатор на 9 портов'],
      ['юниты 4–5', 'Полка: контроллер, роутер, ONT оператора', 'ONT обычно ставит оператор'], ['юнит 6', 'Блок розеток на 6 розеток', 'питается от ИБП']];
    let h = '<h2>Шкаф 19" на 6 юнитов</h2><p>Настенный, глубиной 350 мм. Место — в котельной рядом с электрощитом и, как и он, подальше от труб. Низ шкафа — примерно на 1,3 м от пола, под ним — полка для ИБП. Сверху — ввод кабелей, снизу — питание и заземление.</p>';
    h += '<div class="lv-rack" aria-label="Что где стоит в шкафу">' + rows.map(([u, a, s]) => `<div class="lv-u"><span class="lv-un">${esc(u)}</span><b>${esc(a)}</b><span class="lv-us">${esc(s)}</span></div>`).join('') + '</div>' +
      `<div class="lv-u lv-out"><span class="lv-un">под шкафом</span><b>Полка: ИБП 850 ВА и розетка 230 В</b><span class="lv-us">розетка — линия ${esc(fd.W)} из электрощита, в ней — только ИБП</span></div>`;
    h += '<h2>Порядок сборки</h2><ol class="el-how el-ord">' +
      '<li><b>Кабели — до штукатурки.</b> Каждый — целым куском от точки до места шкафа, с запасом 1,5–2 м у шкафа и 0,3 м у точки. Бирки с номером из «Кабельного журнала» — на оба конца сразу.</li>' +
      '<li><b>Шкаф</b> — на стену, на 4 анкера. Кабели заводят сверху через кабельный ввод, запас укладывают петлёй и стягивают липучкой.</li>' +
      `<li><b>Патч-панель</b> — в верхний юнит. Кабели заделывают сзади по порядку: порт 1 — ${esc(R[0].id)}, порт ${R.length} — ${esc(R[R.length - 1].id)}, все по схеме T568B. Каждый порт сразу проверяют тестером витой пары — горят все 8 жил по порядку.</li>` +
      '<li><b>Полки и устройства:</b> регистратор с диском, на него — коммутатор; на вторую полку — контроллер, роутер и ONT; внизу — блок розеток.</li>' +
      '<li><b>Патч-корды</b> — по листу «Подключение». Корпус шкафа — проводом 1×6 на шину PE электрощита.</li>' +
      `<li><b>Питание:</b> ИБП — на полку под шкафом, вилкой в розетку ${esc(fd.W)}; блок розеток — в ИБП, в блок — блоки питания устройств. Дальше — настройка роутера, регистратора, точек Wi-Fi и контроллера.</li></ol>`;
    const NM = { lvCab: 'Шкаф 19" настенный 6U, 350 мм', lvPatch: 'Патч-панель 19" на 24 порта cat.5e', lvSwitch: 'Коммутатор гигабитный 9 портов, 8 PoE+ на 63 Вт', lvRouter: 'Роутер гигабитный: 1 WAN + 3 LAN',
      nvr: 'Видеорегистратор IP, 8 каналов, 8 портов PoE', nvrHdd: 'Диск 2 ТБ для видеонаблюдения', ups: 'ИБП 850 ВА / 480 Вт', pdu: 'Блок розеток 19", 6 розеток', lvSmall: 'Патч-корды, полки, розетка, ввод, бирки' };
    const bomRows = P.bom.map(([k, n, note]) => [esc(NM[k] || (ESTP[k] || {}).name || k), { v: F(n) }, { v: pr(k) ? F(pr(k) * n) : '—' }, esc(note || '')]);
    const total = P.bom.reduce((q, [k, n]) => q + pr(k) * n, 0);
    bomRows.push(['<b>Всего по шкафу</b>', '', { v: `<b>${F(total)}</b>` }, 'без кабеля, камер, точек Wi-Fi, домофона и контроллера']);
    h += '<h2>Комплектация</h2>' + table(['Что', { t: 'Шт', n: 1 }, { t: '₽', n: 1 }, 'Примечание'], bomRows);
    h += `<p class="fp-muted">Цены — из сметы, с вашими правками; сборка и настройка — отдельной строкой сметы, ${F(prw('wLvPanel'))} ₽. Примеры моделей: коммутатор TP-Link TL-SG1210P, регистратор HiWatch DS-N208PC, ИБП Ippon Back Basic 850, шкаф ЦМО ШРН-Э-6.350 — или любые с теми же портами и мощностью. Камеры, точки Wi-Fi, домофон, контроллер и кабель — в смете своими строками.</p>`;
    const pcost = Math.round((pr('lvPatch') + pr('lvSmall') * 0.3) / 100) * 100;
    h += '<h2>Можно ли дешевле</h2><ul class="el-how">' +
      `<li><b>Роутер оператора.</b> На оптике оператор обычно ставит терминал со встроенным роутером — тогда свой роутер не нужен: минус ${F(pr('lvRouter'))} ₽, коммутатор, регистратор и контроллер включают в порты терминала, Wi-Fi в нём выключают. Свой роутер нужен, если терминал без роутера или в нём не хватает настроек.</li>` +
      `<li><b>Без патч-панели</b> — обжать кабели вилками прямо в коммутатор и регистратор: дешевле примерно на ${F(pcost)} ₽. Но вилка на одножильном кабеле от перегибов расшатывается, а каждая перестановка — переобжим. Не советую.</li>` +
      '<li><b>Диск 1 ТБ</b> вместо 2 ТБ — дешевле всего на 2–3 тыс. ₽, а записи хватит вдвое меньше. Не стоит.</li>' +
      '<li><b>Шкаф 9U</b> вместо 6U — дороже на 2–3 тыс. ₽, зато ИБП встаёт внутрь, а не на полку под шкафом. По работе разницы нет.</li></ul>';
    return h;
  }
  // ---- кабельный журнал ----
  function cabHtml() {
    const R = P.runs, fd = P.feed;
    const to = r => (r.to ? (r.to.dev === 'NVR' ? `регистратор · ${r.to.port}` : `коммутатор · ${r.to.port}`) : '—');
    const sub = r => { const t = r.k === 'lan' ? (r.note || '').replace(/^интернет\s*/, '') : ''; return r.where + (t ? ', ' + t : ''); };
    const rows = R.map(r => [`<b>${esc(r.id)}</b>`, `${esc(LVP.what[r.k])}<span class="sub">${esc(sub(r))}</span>`, { v: F(r.len, 1) }, { v: r.poe ? F(r.poe) : '—' }, { v: F(r.pp) }, esc(to(r))]);
    rows.push([`<b>${fd.W}</b>`, `Питание щита<span class="sub">от ${esc(fd.dev)} электрощита, ВВГнг-LS ${esc(fd.cable)}</span>`, { v: '—' }, { v: '—' }, { v: '—' }, 'розетка под шкафом']);
    rows.push(['<b>PE</b>', 'Заземление шкафа<span class="sub">ПуГВ 1×6 жёлто-зелёный от шины PE электрощита</span>', { v: '—' }, { v: '—' }, { v: '—' }, 'болт заземления']);
    rows.push(['<b>ВВОД</b>', 'Оптика оператора<span class="sub">трасса — по месту, с оператором</span>', { v: '—' }, { v: '—' }, { v: '—' }, 'ONT']);
    let h = '<h2>Кабельный журнал слаботочки</h2>' + table(['Кабель', 'Куда', { t: 'Длина, м', n: 1 }, { t: 'PoE, Вт', n: 1 }, { t: 'Порт ПП', n: 1 }, 'Включён в'], rows);
    h += `<p class="fp-muted">Все линии — UTP cat.5e, 4 пары. Длины — по трассам модели: от щита по потолку к точке и вниз, с запасом на подъёмы и разделку; всего ${F(P.utp, 1)} м, в смету — ${F(Math.ceil(P.utp / 5) * 5)} м. Бирки — на обоих концах. PoE — сколько устройство берёт по кабелю; самая длинная линия ${F(Math.max(...R.map(r => r.len)), 1)} м — до 100 м PoE и гигабит работают без потерь.</p>`;
    h += '<h2>Проверки</h2><ul class="el-chk">' +
      `<li class="${P.poeSw <= LVP.swBudget ? 'ok' : 'bad'}"><b>${P.poeSw <= LVP.swBudget ? '✓' : '✗'} PoE коммутатора.</b> ${P.poeSw} Вт из ${LVP.swBudget}.</li>` +
      `<li class="${P.poeNvr <= LVP.nvrBudget ? 'ok' : 'bad'}"><b>${P.poeNvr <= LVP.nvrBudget ? '✓' : '✗'} PoE регистратора.</b> ${P.poeNvr} Вт из ${LVP.nvrBudget}.</li>` +
      `<li class="${R.every(r => r.to) ? 'ok' : 'bad'}"><b>${R.every(r => r.to) ? '✓' : '✗'} Порты.</b> Коммутатор — ${P.swUsed} из 9, регистратор — ${P.cams} из 8, патч-панель — ${R.length} из 24.</li>` +
      `<li class="${LVP.ups.w >= P.ups.load ? 'ok' : 'bad'}"><b>${LVP.ups.w >= P.ups.load ? '✓' : '✗'} ИБП.</b> Нагрузка ≈ ${P.ups.load} Вт из ${LVP.ups.w}; без сети ≈ ${P.ups.min} мин${model.sys.elec.gen ? ' — хватит, чтобы завести генератор' : ' — интернет и камеры при коротком отключении сети'}.</li></ul>`;
    return h;
  }
  function renderSide() {
    const R = P.runs, total = P.bom.reduce((q, [k, n]) => q + pr(k) * n, 0);
    by('lvSummary').innerHTML = `<div class="fp-stat"><b>${R.length}</b><span>${plural(R.length, 'кабель', 'кабеля', 'кабелей')} UTP в щите</span></div><div class="fp-range">шкаф 6U, ${F(Math.ceil(P.utp / 5) * 5)} м кабеля</div>` +
      `<div class="fp-kv"><span>Камеры</span><b>${P.cams}</b><span>PoE коммутатора</span><b>${P.poeSw} из ${LVP.swBudget} Вт</b><span>PoE регистратора</span><b>${P.poeNvr} из ${LVP.nvrBudget} Вт</b>` +
      `<span>Без сети</span><b>≈ ${P.ups.min} мин</b><span>Шкаф с начинкой</span><b>${F(total)} ₽</b></div>`;
    by('lvSubtitle').textContent = `${R.length} ${plural(R.length, 'кабель', 'кабеля', 'кабелей')} · ${P.cams} ${plural(P.cams, 'камера', 'камеры', 'камер')} · шкаф 6U`;
    by('lvFooter').textContent = 'Слаботочный щит дома 13 × 9 м по модели точек. Кабель — UTP cat.5e; питание — от резервной шины электрощита через ИБП.';
    for (const x of root.querySelectorAll('[data-wall]')) x.setAttribute('aria-pressed', String(+x.dataset.wall === T));
  }
  let v3 = null, v3P = null;
  const info3 = q => { by('lv3dInfo').innerHTML = q ? `<b>${esc(q.t)}</b><span>${esc(q.s || '')}</span>` : '<b>Нажмите на устройство или порт</b><span>Один палец — крутить (с «Двигать» — двигать щит), двумя пальцами — двигать и приближать. Мышью: правая кнопка — двигать, колесо — приблизить.</span>'; };
  function show3d() {
    if (v3 && v3P === P) return;
    hide3d(); v3P = P;
    v3 = p3dMount(by('lv3d'), { label: 'Слаботочный шкаф в 3D', build: S => p3dLvBuild(P, S), onPick: info3, yaw: 0.5, pitch: 0.12 });
    if (by('lv3dPan').getAttribute('aria-pressed') === 'true' && v3.setPan) v3.setPan(true);
    info3(null);
  }
  function hide3d() { if (v3) { v3.dispose(); v3 = null; v3P = null; } }
  function d3Html() {
    return '<h2>Шкаф в 3D</h2><p>Сверху вниз — как в «Сборке»: патч-панель, полка с регистратором и коммутатором, полка с контроллером, роутером и ONT, блок розеток; под шкафом — полка с ИБП и розетка ' + esc(P.feed.W) + '. ' +
      'Вилки в патч-панели — по цвету кабеля: красные — камеры, синие — точки Wi-Fi, фиолетовые — домофон, зелёные — интернет-розетки. Патч-корды — того же цвета, что вилки: из патч-панели в регистратор и коммутатор; светлые — в роутер, жёлтый — от ONT в WAN роутера. Нажмите на корд — внизу будет, откуда и куда он идёт.</p>';
  }
  function render() {
    root.dataset.drawing = mode;
    by('lvWireCard').hidden = mode !== 'wire';
    by('lv3dCard').hidden = mode !== 'd3';
    if (mode === 'd3') show3d(); else hide3d();
    sel = null; by('lvWireInfo').hidden = true;
    if (mode === 'wire') {
      by('lvWire').innerHTML = lvSvg();
      by('lvWireLegend').innerHTML = [['dc', 'камеры'], ['da', 'точки Wi-Fi'], ['di', 'домофон'], ['dl', 'интернет-розетки'], ['du', 'в роутер'], ['opt', 'оптика'], ['usb', 'USB'], ['pw', 'питание 230 В']].map(([c, t]) => `<span><i class="lg lv-w ${c}"></i>${t}</span>`).join('') +
        '<span><i class="lg el-w pe"></i>PE — заземление</span><span><i class="lg el-tag tgc">CAM1</i>кабель из дома, бирка</span>';
      by('lvWireCaption').textContent = 'Кабели из дома — сзади в патч-панель, спереди — патч-корды в коммутатор и регистратор.';
    }
    by('lvTables').innerHTML = mode === 'd3' ? d3Html() : mode === 'din' ? dinHtml() : mode === 'cab' ? cabHtml() : wireHtml();
    for (const x of root.querySelectorAll('[data-view]')) x.setAttribute('aria-pressed', String(x.dataset.view === mode));
    renderSide();
  }
  function setView(v) { mode = v; render(); root.scrollTop = 0; }
  function setT(t, notify = false) {
    t = +t;
    if (model && t === T && model.vkey === VKEY()) return;
    T = t; model = buildLayout(T, FOUND.W, FOUND.H, 'fbs'); P = lvPanel(model);
    if (!root.hidden) render();
    if (notify && api.onWall) api.onWall(T);
  }
  root.addEventListener('click', e => {
    const b = e.target.closest('button');
    if (!b) return;
    if (b.dataset.view) setView(b.dataset.view);
    else if (b.dataset.wall) setT(b.dataset.wall, true);
  });
  by('lvBack').onclick = () => close();
  by('lvPrint').onclick = () => window.print();
  root.addEventListener('keydown', e => { if (e.key === 'Escape') { e.stopPropagation(); if (sel) focus(null); else close(); } });
  by('lvWire').addEventListener('click', e => { const el = e.target.closest('[data-k]'); focus(el && by('lvWire').contains(el) ? el.dataset.k : null); });
  by('lvWireAll').onclick = () => focus(null);
  by('lv3dReset').onclick = () => { if (v3) v3.reset(); };
  by('lv3dPan').onclick = e => { const on = e.currentTarget.getAttribute('aria-pressed') !== 'true'; e.currentTarget.setAttribute('aria-pressed', String(on)); if (v3 && v3.setPan) v3.setPan(on); };
  by('lv3dIn').onclick = () => { if (v3 && v3.zoomBy) v3.zoomBy(1 / 1.3); };
  by('lv3dOut').onclick = () => { if (v3 && v3.zoomBy) v3.zoomBy(1.3); };
  function open(t) {
    if (t) setT(t); else if (!model) setT(T);
    root.hidden = false; document.body.classList.add('floor-open');
    render();
    by('lvBack').focus({ preventScroll: true });
  }
  function close() {
    hide3d();
    root.hidden = true;
    if (!document.querySelector('.fp-app:not([hidden])')) document.body.classList.remove('floor-open');
    if (api.onClose) api.onClose();
  }
  Object.assign(api, { open, close, setT, isOpen: () => !root.hidden,
    setView: v => { if (VIEWS.some(q => q[0] === v)) { if (!root.hidden) setView(v); else mode = v; } },
    refresh: () => { if (model && !root.hidden) render(); },
    _3d: () => v3,
    _wire: () => ({ M: LM, sel: k => selOf(k), focus: k => focus(k), current: () => sel }) });
  return api;
}
