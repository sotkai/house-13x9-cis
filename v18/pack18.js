// ---------- комплект чертежей на печать: листы A3 из текущей модели ----------
// Каждый лист — копия чертежа с уже вычисленными цветами и шрифтами (в светлой теме): на бумаге не зависит
// от темы экрана и от того, какой лист открыт. Первый лист — паспорт дома и проверки модели.
const PACK_ROOT = { fd: 'fdApp', ms: 'msApp', roof: 'roofApp', floor: 'floorApp', el: 'elApp', lv: 'lvApp', st: 'stApp', od: 'odApp', wz: 'wzApp' };
const PACK_GROUPS = [
  { id: 'fd', name: 'Фундамент и пол', sub: 'план фундамента, уровни пола, узел у наружной стены', on: true },
  { id: 'msr', name: 'Кладка: порядовка', sub: 'каждый ряд в плане', on: true },
  { id: 'msw', name: 'Кладка: наружные и несущие стены', sub: 'развёртки с проёмами и перемычками', on: true },
  { id: 'msp', name: 'Перегородки', sub: 'план, узлы и каркас ГКЛ', on: false },
  { id: 'od', name: 'Окна и двери', sub: 'где какое, эскизы и узел примыкания', on: true },
  { id: 'roof', name: 'Кровля', sub: 'план, стропила, разрез 1-1, фронтоны', on: true },
  { id: 'st', name: 'Печь и дымоход', sub: 'разрез по трубе, план у печи', on: true },
  { id: 'floor', name: 'Тёплый пол', sub: 'петли и коллектор', on: true },
  { id: 'el', name: 'Электрощит', sub: 'однолинейная схема', on: true },
  { id: 'lv', name: 'Слаботочный щит', sub: 'что куда подключать', on: true },
  { id: 'wz', name: 'Санузлы и кухня', sub: 'стены с выводами', on: true }
];
const CHK_MARK = { ok: '✓', assume: '≈', todo: '!', bad: '✗', warn: '!', ask: '?' };
// итог проверок по статусам: «10 проверено · 4 при допущениях · 2 требуют проверки»
function chkSummary(rows) {
  const n = st => rows.filter(r => r.st === st).length;
  return [['ok', 'проверено'], ['assume', 'при допущениях'], ['todo', 'требует проверки'], ['warn', 'с замечанием'], ['bad', 'не проходит']]
    .filter(([s]) => n(s)).map(([s, t]) => `${n(s)} — ${t}`).join(' · ');
}
const PACK_SKIP = 'button, nav, .fp-legend, .fp-aside, .fp-chips, .fp-toolbar, .fp-actions, .fp-head';
const packEsc = s => String(s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const packLc = s => s.charAt(0).toLowerCase() + s.slice(1);
function packCur(k) { const b = document.querySelector(`#${PACK_ROOT[k]} .fp-nav [aria-pressed="true"]`); return b ? b.dataset.view : null; }
// варианты выпадающего списка листа (ряды, стены) — лист открывается и закрывается в одном шаге, на экране не мелькает
function packPeek(apps, T, k, v, sel) {
  const a = apps[k], was = a.isOpen(), pv = packCur(k);
  if (!was) a.open(T);
  a.setView(v);
  const el = document.getElementById(sel), o = el ? [...el.options].map(q => [q.value, q.textContent.trim()]) : [];
  if (pv && pv !== v) a.setView(pv);
  if (!was) a.close();
  return o;
}
function packJobs(apps, T, g) {
  switch (g) {
    case 'fd': return [['fd', 'plan', 'Фундамент — план'], ['fd', 'lv', 'Уровни пола'], ['fd', 'n1', 'Узел у наружной стены']];
    case 'msr': return packPeek(apps, T, 'ms', 'rows', 'msRow').map(([v, t]) => ['ms', 'rows', 'Кладка: ' + packLc(t), ['msRow', v]]);
    case 'msw': case 'msp': {
      // при ГКЛ в списке стен — каркасы перегородок «G:…»; к ним — план перегородок с узлами
      const isP = ([v, t]) => v.startsWith('G:') || /^Перегородка/.test(t);
      const js = packPeek(apps, T, 'ms', 'el', 'msWall').filter(w => isP(w) === (g === 'msp')).map(([v, t]) => ['ms', 'el', v.startsWith('G:') ? 'Каркас ' + t.replace(/ \(ГКЛ\)$/, '') : 'Развёртка: ' + packLc(t), ['msWall', v]]);
      return g === 'msp' ? [['ms', 'gkl', 'Перегородки ГКЛ — план, что купить, узлы'], ...js] : js;
    }
    case 'od': return [['od', 'plan', 'Окна и двери — где какое'], ['od', 'draw', 'Окна и двери — эскизы и узел']];
    case 'roof': return [['roof', 'plan', 'План кровли'], ['roof', 'rafters', 'Стропильная система'], ['roof', 's1', 'Разрез 1-1'], ['roof', 'gables', 'Фронтоны']];
    case 'st': return [['st', 'sec', 'Печь — разрез по трубе'], ['st', 'plan', 'Печь — план у печи']];
    case 'floor': return [['floor', 'all', 'Тёплый пол — петли', ['fpLoop', '']], ['floor', 'collector', 'Тёплый пол — коллектор']];
    case 'el': return [['el', 'sch', 'Электрощит — однолинейная схема']];
    case 'lv': return [['lv', 'wire', 'Слаботочный щит — подключение']];
    case 'wz': return [['wz', 'bath1', 'Санузел с ванной — стены с выводами'], ['wz', 'bath2', 'Санузел с душем — стены с выводами'], ['wz', 'kitchen', 'Кухня — стены с выводами']];
  }
  return [];
}
// копия узла со снимком вычисленных стилей; id — свои у каждой копии, ссылки на узоры и маркеры переписаны
const PK_SVG_INH = ['fill', 'fill-opacity', 'fill-rule', 'stroke', 'stroke-width', 'stroke-dasharray', 'stroke-dashoffset', 'stroke-linecap', 'stroke-linejoin', 'stroke-miterlimit', 'stroke-opacity',
  'color', 'font-family', 'font-size', 'font-weight', 'font-style', 'font-variant-numeric', 'letter-spacing', 'text-anchor', 'dominant-baseline', 'paint-order', 'visibility', 'marker-start', 'marker-mid', 'marker-end', 'white-space'];
const PK_SVG_OWN = { opacity: '1', display: 'inline', 'stop-color': 'rgb(0, 0, 0)', 'stop-opacity': '1', 'clip-path': 'none', mask: 'none', filter: 'none', 'vector-effect': 'none', 'mix-blend-mode': 'normal', 'baseline-shift': '0px', 'text-decoration-line': 'none' };
const PK_HTML = ['display', 'flex-wrap', 'flex-direction', 'align-items', 'justify-content', 'row-gap', 'column-gap', 'color', 'background-color', 'background-image', 'background-size', 'background-position', 'background-repeat', 'box-shadow',
  'border-top-width', 'border-top-style', 'border-top-color', 'border-right-width', 'border-right-style', 'border-right-color', 'border-bottom-width', 'border-bottom-style', 'border-bottom-color',
  'border-left-width', 'border-left-style', 'border-left-color', 'border-top-left-radius', 'border-top-right-radius', 'border-bottom-right-radius', 'border-bottom-left-radius',
  'width', 'height', 'margin-top', 'margin-right', 'margin-bottom', 'margin-left', 'padding-top', 'padding-right', 'padding-bottom', 'padding-left',
  'font-family', 'font-size', 'font-weight', 'font-style', 'line-height', 'letter-spacing', 'text-transform', 'white-space', 'vertical-align', 'opacity', 'box-sizing', 'font-variant-numeric', 'text-align'];
function packSnap(src, pfx) {
  const copy = src.cloneNode(true), a = [src, ...src.querySelectorAll('*')], b = [copy, ...copy.querySelectorAll('*')];
  const cs = a.map(e => getComputedStyle(e)), at = new Map(a.map((e, i) => [e, i]));
  for (let i = 0; i < a.length; i++) {
    const e = a[i], tag = e.tagName.toLowerCase();
    if (tag === 'style' || tag === 'script') { b[i].remove(); continue; }
    if (tag === 'title' || tag === 'desc' || tag === 'metadata') continue;
    const c = cs[i], isSvg = e instanceof SVGElement, pi = i ? at.get(e.parentElement) : undefined, p = pi !== undefined && a[pi] instanceof SVGElement ? cs[pi] : null;
    let st = '';
    if (isSvg) {
      for (const k of PK_SVG_INH) { const v = c.getPropertyValue(k); if (!p || p.getPropertyValue(k) !== v) st += `${k}:${v};`; }
      for (const k in PK_SVG_OWN) { const v = c.getPropertyValue(k); if (v && v !== PK_SVG_OWN[k]) st += `${k}:${v};`; }
    }
    // HTML (подпись, легенда) и значки-svg внутри неё — со своими размерами и отступами
    if (!isSvg || (!e.ownerSVGElement && i > 0)) for (const k of PK_HTML) { if (isSvg && k === 'display') continue; const v = c.getPropertyValue(k); if (v) st += `${k}:${v};`; }
    b[i].setAttribute('style', st);
    b[i].removeAttribute('class');
  }
  // узоры и маркеры, которые лежат в другом svg страницы, — копируем к себе
  const ids = new Map(), own = new Set(b.filter(e => e.id).map(e => e.id)), ext = [];
  const refs = new Set();
  for (const e of b) for (const x of e.attributes) { for (const m of x.value.matchAll(/url\(\s*["']?[^"')#]*#([^"')]+)["']?\s*\)/g)) refs.add(m[1]); if (x.localName === 'href' && x.value[0] === '#') refs.add(x.value.slice(1)); }
  for (const id of refs) if (!own.has(id)) { const r = document.getElementById(id); if (r instanceof SVGElement && !src.contains(r)) ext.push(packSnap(r, '')); }
  if (ext.length) { const d = document.createElementNS('http://www.w3.org/2000/svg', 'defs'); for (const x of ext) d.appendChild(x); copy.insertBefore(d, copy.firstChild); b.push(d, ...d.querySelectorAll('*')); }
  for (const e of b) if (e.id) { ids.set(e.id, pfx + e.id); e.id = pfx + e.id; }
  const fix = s => s.replace(/url\(\s*(["']?)[^"')#]*#([^"')]+)\1\s*\)/g, (m, q, id) => (ids.has(id) ? `url(#${ids.get(id)})` : m));
  for (const e of b) for (const x of [...e.attributes]) {
    if (x.value.includes('url(')) x.value = fix(x.value);
    else if (x.localName === 'href' && x.value[0] === '#' && ids.has(x.value.slice(1))) x.value = '#' + ids.get(x.value.slice(1));
  }
  return copy;
}
// снять чертежи: каждый лист — в нужном виде, потом всё вернуть как было
function packCollect(apps, T, groups, shot) {
  const jobs = groups.flatMap(g => packJobs(apps, T, g).map(([pg, v, t, sel]) => ({ g, pg, v, t, sel })));
  const html = document.documentElement, theme = html.getAttribute('data-theme'), seen = new Map(), out = [];
  const vis = e => e.getClientRects().length > 0;
  let img = null;
  html.setAttribute('data-theme', 'light');
  try {
    if (shot) img = shot();
    for (const j of jobs) {
      const a = apps[j.pg], root = document.getElementById(PACK_ROOT[j.pg]);
      if (!seen.has(j.pg)) seen.set(j.pg, { was: a.isOpen(), view: packCur(j.pg), sels: {} });
      const s = seen.get(j.pg);
      if (!a.isOpen()) a.open(T);
      a.setView(j.v);
      if (j.sel) {
        const [id, val] = j.sel, el = document.getElementById(id);
        if (el) { if (!(id in s.sels)) s.sels[id] = el.value; if (el.value !== val) { el.value = val; el.dispatchEvent(new Event('change', { bubbles: true })); } }
      }
      const svgs = [...root.querySelectorAll('svg')].filter(e => !e.closest(PACK_SKIP) && !e.ownerSVGElement && vis(e) && e.getBoundingClientRect().width > 120);
      if (!svgs.length) continue;
      const n = out.length;
      const cap = [...root.querySelectorAll('.fp-caption')].filter(e => vis(e) && e.textContent.trim()).map(e => e.textContent.trim().replace(/\s+/g, ' ')).join(' ');
      const leg = [...root.querySelectorAll('.fp-legend')].filter(e => vis(e) && e.textContent.trim()).map((e, i) => packSnap(e, `pk${n}l${i}-`));
      out.push({ ...j, cap, leg, svgs: svgs.map((e, i) => {
        const vb = e.viewBox && e.viewBox.baseVal, r = e.getBoundingClientRect(), el = packSnap(e, `pk${n}s${i}-`);
        if (!vb || !vb.width) el.setAttribute('viewBox', `0 0 ${r.width} ${r.height}`);
        el.removeAttribute('width'); el.removeAttribute('height'); el.setAttribute('preserveAspectRatio', 'xMidYMid meet');
        // размер на экране — чтобы на листе сохранить соотношение чертежей между собой (схема-ключ меньше развёртки)
        return { el, w: r.width, h: vb && vb.width ? r.width * vb.height / vb.width : r.height };
      }) });
    }
  } finally {
    for (const [k, s] of seen) {
      const a = apps[k];
      for (const [id, val] of Object.entries(s.sels)) { const el = document.getElementById(id); if (el && el.value !== val) { el.value = val; el.dispatchEvent(new Event('change', { bubbles: true })); } }
      if (s.view) a.setView(s.view);
      if (!s.was) a.close();
    }
    if (theme === null) html.removeAttribute('data-theme'); else html.setAttribute('data-theme', theme);
  }
  return { sheets: out, img };
}
// раскладка чертежей листа в одном масштабе: один ряд или два — где крупнее; s — мм на пиксель экрана
function packLayout(sz, W, H, gap = 6) {
  const idx = sz.map((q, i) => i);
  const fit = rows => {
    const rh = rows.map(r => Math.max(...r.map(i => sz[i].h)));
    const s = Math.min(...rows.map(r => (W - (r.length - 1) * gap) / r.reduce((t, i) => t + sz[i].w, 0)), (H - (rows.length - 1) * gap) / rh.reduce((a, b) => a + b, 0));
    return { rows, s };
  };
  let best = fit([idx]);
  for (let k = 1; k < sz.length; k++) { const f = fit([idx.slice(0, k), idx.slice(k)]); if (f.s > best.s * 1.05) best = f; }
  return best;
}
function packStamp(cx, title, n, N) {
  return `<footer class="pk-foot"><p class="pk-note">Размеры — в миллиметрах, отметки — в метрах от чистого пола ±0,000. Размеры брать по числам, лист линейкой не мерить. ` +
    'Это расчётная модель: перед работами сверьте с обмерами на месте и с паспортами изделий.</p>' +
    `<table class="pk-stamp"><tr><td class="o">Дом 13 × 9 м</td><td class="n" rowspan="3"><span>Лист</span><b>${n}</b><span>из ${N}</span></td></tr>` +
    `<tr><td class="t">${packEsc(title)}</td></tr><tr><td class="m">${packEsc(cx.meta)}</td></tr></table></footer>`;
}
function packSheet(cx, s, n, N) {
  const sec = document.createElement('section'); sec.className = 'pk-sheet';
  const grp = (PACK_GROUPS.find(g => g.id === s.g) || {}).name || '';
  sec.innerHTML = `<header class="pk-head"><span>${packEsc(grp)}</span><span>${packEsc(s.t)}</span></header><div class="pk-body"><div class="pk-draw"></div></div>` + packStamp(cx, s.t, n, N);
  const draw = sec.querySelector('.pk-draw'), body = sec.querySelector('.pk-body');
  // поле листа A3 внутри рамки, без шапки и штампа, — около 380 × 231 мм; подпись и легенда — под чертежом
  const capH = s.cap ? Math.ceil(s.cap.length / 210) * 4.2 + 2.5 : 0, legH = s.leg.reduce((t, l) => t + (l.textContent.length > 190 ? 9 : 5) + 2.5, 0);
  const L = packLayout(s.svgs, 380, (231 - capH - legH) * 0.97);
  for (const r of L.rows) {
    const row = document.createElement('div'); row.className = 'pk-row';
    for (const i of r) { const q = s.svgs[i]; q.el.setAttribute('class', 'pk-svg'); q.el.style.width = (q.w * L.s).toFixed(2) + 'mm'; q.el.style.height = (q.h * L.s).toFixed(2) + 'mm'; row.appendChild(q.el); }
    draw.appendChild(row);
  }
  if (s.cap) { const p = document.createElement('p'); p.className = 'pk-cap'; p.textContent = s.cap; body.appendChild(p); }
  for (const l of s.leg) { l.style.width = 'auto'; l.style.height = 'auto'; l.style.margin = '0'; l.style.padding = '0'; l.classList.add('pk-leg'); body.appendChild(l); }
  return sec;
}
function packTitle(cx, sheets, img, N) {
  const L = cx.L, C = projectChecks(L, cx), { rf, fd, U, A, P, od, stp, EL } = C, cov = cx.cover;
  const area = L.rooms.reduce((s, r) => s + r.area, 0);
  let tot = null; try { tot = cx.totals ? cx.totals() : null; } catch (e) { tot = null; }
  const kv = [
    ['Исходные данные', `грунт — ${fd.soil.short}, без изысканий${fd.pad.b ? `; подушка ${fd.pad.b} мм` : ''}; пол над поясом ${cx.sec.f} мм; под утеплителем — ${fd.o.base === 'prep' ? 'подбетонка' : 'песок'}${fd.o.drain ? '; дренаж' : ''}`],
    ['Площадь помещений', `${fmtA(area)} м²`],
    ['Наружные стены', `${cx.T} мм`],
    ['Кровля', COVERS[cov] ? COVERS[cov].name : cov],
    ['Земля у стен', EL(-cx.sec.g)],
    ['Верх пояса на ФБС', EL(fd.z.beltTop)],
    ['Верх кладки · верхний пояс', `${EL(rf.z.masonry)} · ${EL(rf.z.top)}`],
    ['Потолок комнат · конёк', `${EL(rf.z.ceil)} · ${EL(rf.z.ridge.prof)}`],
    ['Окна', `${od.tot.n} ${plural(od.tot.n, 'окно', 'окна', 'окон')}, ${od.types.length} ${plural(od.types.length, 'тип', 'типа', 'типов')}`],
    ['Тёплый пол', `${U.loops.length} ${plural(U.loops.length, 'петля', 'петли', 'петель')}, ${fmtN(U.balance.min / 1000, 1)}–${fmtN(U.balance.max / 1000, 1)} м, повороты R${NB}${A.r} мм`],
    ['Ввод электричества', `${P.input.A}${NB}А на фазу · щит ${P.used} из ${P.box.m} модулей`],
    ['Дымоход', `верх трубы ${EL(stp.z.top)}`],
    ...(tot ? [['Смета с запасом', `${fmtN(tot.total / 1e6, 2)} млн ₽`]] : [])
  ];
  const li = r => `<li class="${r.st}"><span class="m">${CHK_MARK[r.st]}</span><span><b>${packEsc(r.t)}.</b> ${packEsc(r.x)}</span></li>`;
  const sec = document.createElement('section'); sec.className = 'pk-sheet pk-title';
  sec.innerHTML = '<div class="pk-tbody"><div class="pk-tl">' +
    `<div class="pk-eye">Комплект чертежей · ${N} ${plural(N, 'лист', 'листа', 'листов')} A3 · редакция ${PROJECT_REV} от ${new Date().toLocaleDateString('ru-RU')}</div><h1>Дом 13 × 9 м</h1>` +
    `<p class="pk-lead">Дом из пеноблока на ленте из блоков ФБС. Листы собраны из одной модели: размеры, отметки и проёмы на всех листах одни и те же. Листы разных редакций не смешивать.</p>` +
    (img ? `<figure class="pk-shot"><img src="${img}" alt="Модель дома"><figcaption>Модель — вид как на экране в момент печати</figcaption></figure>` : '') +
    '<table class="pk-kv"><tbody>' + kv.map(([k, v]) => `<tr><th>${packEsc(k)}</th><td>${packEsc(v)}</td></tr>`).join('') + '</tbody></table>' +
    '<div class="pk-tocw"><h2>Состав комплекта</h2><ol class="pk-toc"><li>Паспорт дома и проверки</li>' + sheets.map(s => `<li>${packEsc(s.t)}</li>`).join('') + '</ol></div>' +
    '</div><div class="pk-tr">' +
    `<h2>Проверки модели: ${chkSummary(C.rows)}</h2><ul class="pk-chk">${C.rows.map(li).join('')}</ul>` +
    `<h2>Подтвердить до стройки</h2><ul class="pk-chk">${C.ask.map(li).join('')}</ul>` +
    '</div></div>' + packStamp(cx, 'Паспорт дома и проверки', 1, N);
  return sec;
}
// печать: собрать листы, напечатать, убрать за собой
function packPrint(cx, groups) {
  const { sheets, img } = packCollect(cx.apps, cx.T, groups, cx.shot);
  const N = sheets.length + 1, old = document.getElementById('printPack');
  if (old) old.remove();
  const pack = document.createElement('div'); pack.id = 'printPack';
  pack.appendChild(packTitle(cx, sheets, img, N));
  sheets.forEach((s, i) => pack.appendChild(packSheet(cx, s, i + 2, N)));
  document.body.appendChild(pack); document.body.classList.add('pack-print');
  let done = false;
  const clean = () => { if (done) return; done = true; document.body.classList.remove('pack-print'); pack.remove(); window.removeEventListener('afterprint', clean); };
  window.addEventListener('afterprint', clean);
  // если браузер не сообщит о конце печати — убрать при следующем действии на странице
  setTimeout(() => window.addEventListener('pointerdown', clean, { once: true }), 1500);
  window.print();
  return N;
}
// окно выбора: какие разделы печатать
function packDialog(getCx, back) {
  let dlg = document.getElementById('pkDlg');
  const rd = () => { try { return JSON.parse(localStorage.getItem('dom13x9:pack')) || {}; } catch (e) { return {}; } };
  const wr = v => { try { localStorage.setItem('dom13x9:pack', JSON.stringify(v)); } catch (e) { /* без памяти */ } };
  if (!dlg) {
    dlg = document.createElement('div'); dlg.id = 'pkDlg'; dlg.className = 'pk-dlg'; dlg.hidden = true;
    dlg.innerHTML = '<div class="pk-card" role="dialog" aria-modal="true" aria-labelledby="pkTitle" tabindex="-1">' +
      '<div class="pk-top"><h2 id="pkTitle">Комплект чертежей</h2><button type="button" class="pk-x" data-pk-close aria-label="Закрыть">×</button></div>' +
      '<p class="pk-sub" id="pkSub"></p><div class="pk-list" id="pkList"></div>' +
      '<div class="pk-bar"><button type="button" class="chip" data-pk-all="1">Все</button><button type="button" class="chip" data-pk-all="0">Только паспорт</button>' +
      '<span class="pk-n" id="pkN"></span><button type="button" class="chip pk-go" id="pkGo">Печать</button></div><p class="pk-msg" id="pkMsg" role="status"></p></div>';
    document.body.appendChild(dlg);
    const close = () => { dlg.hidden = true; const f = dlg._back; if (f && f.isConnected) f.focus({ preventScroll: true }); };
    const count = () => {
      const on = [...dlg.querySelectorAll('[data-pk]')].filter(x => x.checked), n = 1 + on.reduce((s, x) => s + Number(x.dataset.n), 0);
      dlg.querySelector('#pkN').textContent = `${n} ${plural(n, 'лист', 'листа', 'листов')} A3`;
      wr(Object.fromEntries([...dlg.querySelectorAll('[data-pk]')].map(x => [x.dataset.pk, x.checked])));
    };
    dlg.addEventListener('click', e => {
      if (e.target === dlg || e.target.closest('[data-pk-close]')) { close(); return; }
      const all = e.target.closest('[data-pk-all]');
      if (all) { for (const x of dlg.querySelectorAll('[data-pk]')) x.checked = all.dataset.pkAll === '1'; count(); return; }
      if (e.target.closest('#pkGo')) {
        const groups = [...dlg.querySelectorAll('[data-pk]')].filter(x => x.checked).map(x => x.dataset.pk), msg = dlg.querySelector('#pkMsg'), go = dlg.querySelector('#pkGo');
        go.disabled = true; msg.textContent = 'Собираю листы…';
        // дать странице показать «Собираю…», потом — сборка и окно печати
        setTimeout(() => {
          try { const N = packPrint(getCx(), groups); msg.textContent = `Готово: ${N} ${plural(N, 'лист', 'листа', 'листов')}. В окне печати — «Сохранить как PDF», формат A3, альбомная.`; }
          catch (err) { msg.textContent = 'Не получилось собрать комплект: ' + (err && err.message ? err.message : err); }
          go.disabled = false;
        }, 30);
      }
    });
    dlg.addEventListener('change', e => { if (e.target.matches('[data-pk]')) count(); });
    dlg.addEventListener('keydown', e => {
      if (e.key === 'Escape') { e.stopPropagation(); e.preventDefault(); close(); return; }
      if (e.key !== 'Tab') return;
      // фокус не уходит за окно
      const f = [...dlg.querySelectorAll('button, input')].filter(x => !x.disabled && x.getClientRects().length);
      if (!f.length) return;
      if (e.shiftKey && document.activeElement === f[0]) { e.preventDefault(); f[f.length - 1].focus(); }
      else if (!e.shiftKey && document.activeElement === f[f.length - 1]) { e.preventDefault(); f[0].focus(); }
    });
    dlg._count = count;
  }
  const cx = getCx(), saved = rd();
  dlg._back = back || document.activeElement;
  const ns = Object.fromEntries(PACK_GROUPS.map(g => [g.id, packJobs(cx.apps, cx.T, g.id).length]));
  dlg.querySelector('#pkSub').textContent = `Листы A3, альбомные, из текущей модели: ${cx.meta}. Первый лист — паспорт дома и проверки. В окне печати выберите «Сохранить как PDF» — получится один файл для бригады.`;
  dlg.querySelector('#pkList').innerHTML = '<label class="pk-item"><input type="checkbox" checked disabled><span>Паспорт дома<small>основные размеры и отметки, проверки модели, состав комплекта</small></span><b>1</b></label>' +
    PACK_GROUPS.filter(g => ns[g.id]).map(g => `<label class="pk-item"><input type="checkbox" data-pk="${g.id}" data-n="${ns[g.id]}"${(g.id in saved ? saved[g.id] : g.on) ? ' checked' : ''}><span>${packEsc(g.name)}<small>${packEsc(g.sub)}</small></span><b>${ns[g.id]}</b></label>`).join('');
  dlg.querySelector('#pkMsg').textContent = '';
  dlg.querySelector('#pkGo').disabled = false;
  dlg._count();
  dlg.hidden = false;
  const first = dlg.querySelector('[data-pk]') || dlg.querySelector('#pkGo');
  first.focus({ preventScroll: true });
}
// ---------- конец комплекта ----------
