// ---------- план работ: этапы, сроки, деньги по месяцам и отметки о сделанном ----------
// Этапы и шаги — planStages по модели; деньги — из сметы (deps.snapshot) с вашими ценами и выбором «бригада / сами».
// Отметки и дата начала хранятся в базе страницы (если её открыли в Claude), иначе — в этом браузере.
function initPlan(deps) {
  const F = ruFmt;
  const esc = s => String(s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const R = v => F(Math.round(v));
  const M = v => (Math.abs(v) >= 1e6 ? `${F(v / 1e6, 2)} млн` : `${F(Math.round(v / 1000))} тыс.`);
  const MON = ['январь', 'февраль', 'март', 'апрель', 'май', 'июнь', 'июль', 'август', 'сентябрь', 'октябрь', 'ноябрь', 'декабрь'];
  const MON3 = ['янв', 'фев', 'мар', 'апр', 'май', 'июн', 'июл', 'авг', 'сен', 'окт', 'ноя', 'дек'];
  const MONG = ['января', 'февраля', 'марта', 'апреля', 'мая', 'июня', 'июля', 'августа', 'сентября', 'октября', 'ноября', 'декабря'];
  const DAY = 864e5;
  const ICON_BACK = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M15 5l-7 7 7 7"/></svg>';
  const EST_OF = { prep: 'misc', zero: 'zero', walls: 'walls', roof: 'roof', open: 'open', mep: 'mep', plaster: 'finish', floor: 'warm', finish: 'finish', floors: 'finish', out: 'out', facade: 'finish', docs: null };
  let T = WALL_T, model = null, fd = null, stages = [], sched = null, costs = null, cash = [], snap = null, dlv = [], mode = 'sum', standalone = false;
  let sec = { f: 100, g: 500, rows: 2 }, fopt = {};
  let prog = { done: {}, start: '' };
  let store = 'local', dbx = null, readOnly = false;
  const api = { onWall: null, onClose: null, onOpen: null, onScene: null, onProgress: null };
  // этапы, которые можно посмотреть в 3D: что стоит к их концу
  const SCENE = { zero: 'Фундамент в 3D', walls: 'Коробка в 3D', roof: 'Стропила в 3D', open: 'Окна и двери в 3D', floor: 'Пол в 3D', out: 'Снаружи в 3D' };
  const root = document.createElement('section');
  root.id = 'plApp'; root.className = 'fp-app pl-app'; root.hidden = true; root.setAttribute('aria-label', 'План работ');
  root.innerHTML = `
  <header class="fp-head">
    <button type="button" class="fp-back" id="plBack">${ICON_BACK}<span>Модель дома</span></button>
    <div class="fp-title"><h1>План работ</h1><p id="plSubtitle"></p></div>
    <div class="fp-actions">
      <label class="fp-sel"><select id="plStart" aria-label="Месяц начала стройки"></select></label>
      <button type="button" class="chip" id="plPrint">Печать</button>
    </div>
  </header>
  <nav class="fp-nav" aria-label="Этап плана" id="plNav"></nav>
  <div class="fp-work">
    <main class="fp-main"><div class="fp-card fp-tables pl-body" id="plBody"></div></main>
    <aside class="fp-aside">
      <div class="fp-card" id="plSide"></div>
      <div class="fp-card fp-note"><p>Отмечайте сделанное — сроки пересчитаются от сегодняшнего дня.</p><p class="fp-muted" id="plStore"></p></div>
    </aside>
  </div>
  <footer class="fp-footer" id="plFooter"></footer>
  <div class="pl-tip" id="plTip" role="tooltip" hidden></div>`;
  document.body.appendChild(root);
  const by = id => root.querySelector('#' + id);
  const body = by('plBody'), tip = by('plTip');

  // ---- даты ----
  const todayT = () => { const d = new Date(); return Date.UTC(d.getFullYear(), d.getMonth(), d.getDate()); };
  const ymOf = t => { const d = new Date(t); return d.getUTCFullYear() * 12 + d.getUTCMonth(); };
  const ymStr = k => `${Math.floor(k / 12)}-${String(k % 12 + 1).padStart(2, '0')}`;
  const isoDay = t => new Date(t).toISOString().slice(0, 10);
  const parseDay = s => { const p = String(s).split('-').map(Number); return Date.UTC(p[0], p[1] - 1, p[2] || 1); };
  const dm = t => { const d = new Date(t); return `${d.getUTCDate()} ${MONG[d.getUTCMonth()]}`; };
  const dmy = t => { const d = new Date(t); return `${d.getUTCDate()} ${MONG[d.getUTCMonth()]} ${d.getUTCFullYear()}`; };
  const my = t => { const d = new Date(t); return `${MON[d.getUTCMonth()]} ${d.getUTCFullYear()}`; };
  const range = (a, b) => { const A = new Date(a), B = new Date(b - DAY); return A.getUTCFullYear() === B.getUTCFullYear() ? `${dm(a)} — ${dm(b - DAY)} ${B.getUTCFullYear()}` : `${dmy(a)} — ${dmy(b - DAY)}`; };
  const rangeS = (a, b) => { const A = new Date(a), B = new Date(b - DAY); return `${A.getUTCDate()} ${MON3[A.getUTCMonth()]}${A.getUTCFullYear() !== B.getUTCFullYear() ? ' ' + A.getUTCFullYear() : ''} — ${B.getUTCDate()} ${MON3[B.getUTCMonth()]} ${B.getUTCFullYear()}`; };
  const weeks = s => Math.max(1, Math.round(s.wd / 5));
  const wks = n => `${n} ${n % 10 === 1 && n % 100 !== 11 ? 'неделя' : (n % 10 >= 2 && n % 10 <= 4 && (n % 100 < 10 || n % 100 >= 20) ? 'недели' : 'недель')}`;

  // ---- хранение отметок ----
  const LS = { get(k) { try { return JSON.parse(localStorage.getItem('dom13x9:' + k)); } catch (e) { return null; } },
    set(k, v) { try { localStorage.setItem('dom13x9:' + k, JSON.stringify(v)); } catch (e) { /* без памяти */ } } };
  const clean = o => {
    const r = { done: {}, start: '' };
    if (o && typeof o === 'object') {
      if (o.done && typeof o.done === 'object') for (const [k, v] of Object.entries(o.done)) if (/^[a-z]+\.[a-z0-9]+$/i.test(k) && /^\d{4}-\d{2}-\d{2}$/.test(String(v))) r.done[k] = String(v);
      if (/^\d{4}-\d{2}$/.test(String(o.start || ''))) r.start = String(o.start);
    }
    return r;
  };
  { const p = LS.get('plan'); if (p) prog = clean(p); }
  let busy = false, next = null;
  function save() {
    LS.set('plan', prog);
    if (api.onProgress) api.onProgress();
    if (!dbx || readOnly) return;
    next = JSON.parse(JSON.stringify(prog));
    if (busy) return;
    (async () => {
      busy = true;
      while (next) {
        const d = next; next = null;
        try { await dbx.doc('build/progress').set(d); }
        catch (e) {
          const c = e && e.code;
          if (c === 'unavailable') { await new Promise(r => setTimeout(r, 400 + Math.random() * 600)); try { await dbx.doc('build/progress').set(d); continue; } catch (e2) { /* дальше — локально */ } }
          if (c === 'invalid_argument' || c === 'revoked' || c === 'not_granted' || c === 'capability_disabled' || c === 'capability_removed') { readOnly = true; renderStore(); }
          break;
        }
      }
      busy = false;
    })();
  }
  function renderStore() {
    by('plStore').textContent = store === 'db' ? (readOnly ? 'Только просмотр: отметки остаются в этом браузере.' : 'Отметки сохраняются вместе со страницей — видны на телефоне и компьютере.')
      : 'Отметки сохраняются в этом браузере.';
  }
  renderStore();
  (async () => {
    try {
      if (!window.claude || typeof window.claude.use !== 'function') return;
      const db = await window.claude.use('db');
      if (!db) return;
      dbx = db; store = 'db'; renderStore();
      db.doc('build/progress').onSnapshot(s => {
        if (!s.exists) return;
        prog = clean(s.data()); LS.set('plan', prog);
        if (!root.hidden && model) rerender();
        if (api.onProgress) api.onProgress();
      }, () => { });
    } catch (e) { /* без базы */ }
  })();

  // ---- расчёт ----
  const startStr = () => {
    const now = todayT(), cur = ymStr(ymOf(now));
    const s = prog.start || cur;
    return s === cur ? isoDay(now) : s + '-01';
  };
  function actual() {
    // этапы с отметками: начало — по первой отметке, конец — по последней, если отмечено всё
    const a = {};
    for (const s of stages) {
      const ds = s.steps.map(q => prog.done[q.id]).filter(Boolean).map(parseDay);
      if (!ds.length) continue;
      const done = ds.length === s.steps.length;
      a[s.id] = { start: Math.min(...ds), end: Math.max(...ds) + DAY, done, frac: ds.length / s.steps.length };
    }
    return a;
  }
  function recalc() {
    fd = foundFbs(model, sec, fopt);
    snap = deps.snapshot ? deps.snapshot() : null;
    const dr = deps.sleeves ? deps.sleeves() : null;
    stages = planStages(model, fd, { cover: 'prof', sewer: 'bio', wallIn: snap ? snap.wallIn : null,
      drill: dr ? dr.drill : null, beltSleeves: dr ? dr.belt : null });
    const act = actual(), now = todayT();
    // план от выбранного начала; сделанное — по отметкам, оставшееся — не раньше сегодняшнего дня
    const base = planSchedule(stages, startStr());
    sched = replan(base, act, now);
    costs = snap ? planCosts(snap.rows, snap.crew, snap.rate) : null;
    cash = costs ? planCash(stages, sched, costs, snap.rate) : [];
    try { dlv = snap ? deliveryPlan(stages, sched, snap.rows, dlvKits(model, fd)) : []; } catch (e) { dlv = []; }
  }
  function replan(base, act, now) {
    // план целиком впереди и отметок нет — оставляем как есть
    if (!Object.keys(act).length && base.t0 >= now) return base;
    const out = {};
    for (const s of stages) {
      const a = act[s.id];
      if (a && a.done) { out[s.id] = { start: a.start, end: a.end, wait: s.waitAfter || 0, ready: a.start, done: true }; continue; }
      // остаток этапа — по тому же календарю и погоде, но не раньше сегодняшнего дня
      let d = Math.max(now, a ? now : base.t0);
      for (const x of s.after) if (out[x]) d = Math.max(d, out[x].end + (out[x].wait || 0) * DAY);
      for (const [x, days] of s.minAfter || []) if (out[x]) d = Math.max(d, out[x].end + days * DAY);
      const wd = a ? Math.max(1, Math.ceil(s.wd * (1 - a.frac))) : s.wd;
      const q = planSchedule([Object.assign({}, s, { wd, after: [], minAfter: [] })], isoDay(d))[s.id];
      // начатый этап: сделанная часть — по отметкам, остаток — когда позволит сезон; между ними — пауза
      const segs = a && q.start - a.end > 7 * DAY ? [[a.start, a.end], [q.start, q.end]] : null;
      out[s.id] = Object.assign({}, q, { start: a ? Math.min(a.start, q.start) : q.start, ready: d, began: !!a, resume: q.start, segs });
    }
    out.t0 = Math.min(base.t0, ...Object.values(act).map(x => x.start)); out.t0plan = base.t0;
    out.t1 = Math.max(...stages.map(s => out[s.id].end));
    return out;
  }
  // состояние этапа: сделан, идёт (начат или предыдущие сделаны), впереди
  const stDone = s => s.steps.every(q => prog.done[q.id]);
  const stCount = s => s.steps.filter(q => prog.done[q.id]).length;
  function state(s) {
    if (stDone(s)) return 'done';
    if (stCount(s) > 0) return 'now';
    if (s.after.every(a => stDone(stages.find(q => q.id === a)))) return 'now';
    return 'next';
  }
  const STATE_T = { done: 'сделано', now: 'сейчас', next: 'впереди' };

  // ---- обзор ----
  function sumHtml() {
    const now = todayT(), all = sum(stages.map(s => s.steps.length)), dn = sum(stages.map(stCount));
    const cur = stages.filter(s => state(s) === 'now');
    const live = sched.docs ? sched.docs.end : sched.t1;
    const k0 = ymOf(now), soon = cash.filter(r => r.k >= k0 && r.k < k0 + 3).reduce((a, r) => a + r.total, 0);
    let h = '<div class="pl-kpis">' +
      `<div class="pl-kpi main"><b>${cur.length ? esc(cur.map(s => s.short).join(', ')) : 'всё сделано'}</b><span>${cur.length ? `сейчас · ${esc(range(sched[cur[0].id].start, sched[cur[0].id].end))}` : 'сейчас'}</span></div>` +
      `<div class="pl-kpi"><b>${esc(my(live - DAY))}</b><span>можно жить — техплан и регистрация</span></div>` +
      `<div class="pl-kpi"><b>${F(Math.round(dn / all * 100))} %</b><span>сделано: ${dn} из ${all} шагов</span></div>` +
      (costs ? `<div class="pl-kpi"><b>${M(soon)} ₽</b><span>нужно за ${MON[new Date(now).getUTCMonth()]} и два следующих месяца</span></div>` : '') + '</div>';
    h += gantt();
    h += leadHtml();
    if (dlv.length) { const n = dlv.filter(d => !d.orphan).length; h += `<h2>Доставки</h2><p>${n} ${plural(n, 'привоз', 'привоза', 'привозов')} по порядку стройки, каждый — к работам примерно на две недели: трубы по длинам, фасонина, крепёж, песок и бетон к тем же работам. <button type="button" class="es-link" data-view="dlv">Открыть доставки</button></p>`; }
    h += embHtml();
    h += '<h2>Этапы и сроки</h2>' + tableHtml();
    h += printAll();
    return h;
  }
  function gantt() {
    const now = todayT(), m0 = ymOf(sched.t0), m1 = ymOf(sched.t1 - DAY), n = m1 - m0 + 1;
    const X = t => { const d = new Date(t), k = ymOf(t) - m0, dim = new Date(Date.UTC(d.getUTCFullYear(), d.getUTCMonth() + 1, 0)).getUTCDate(); return (k + (d.getUTCDate() - 1) / dim) / n * 100; };
    const months = Array.from({ length: n }, (_, i) => m0 + i);
    let h = '<h2>График</h2><div class="pl-legend" aria-hidden="true"><span><i class="next"></i>впереди</span><span><i class="now"></i>сейчас</span><span><i class="done"></i>сделано</span><span><i class="today"></i>сегодня</span></div>';
    h += `<div class="pl-gwrap"><div class="pl-g" style="--n:${n}">`;
    h += '<div class="pl-gh"><span class="pl-gn"></span><div class="pl-gt">' + months.map((k, i) => `<span class="pl-m${k % 12 === 0 || i === 0 ? ' y' : ''}${(k % 3 === 0 && (i === 0 || i > 1)) || i === 0 ? ' q' : ''}" style="left:${(i / n * 100).toFixed(3)}%;width:${(100 / n).toFixed(3)}%">${MON3[k % 12]}${k % 12 === 0 || i === 0 ? `<small>${Math.floor(k / 12)}</small>` : ''}</span>`).join('') + '</div></div>';
    const todayX = now >= sched.t0 && now < sched.t1 ? X(now) : null;
    stages.forEach((s, i) => {
      const q = sched[s.id], st = state(s), c = costs ? costs[s.id] : null;
      const lbl = `${i + 1}. ${s.name}: ${range(q.start, q.end)}, ${wks(weeks(s))}${c && c.total ? `, ≈ ${M(c.total)} ₽` : ''}, ${STATE_T[st]}`;
      h += `<div class="pl-gr"><button type="button" class="pl-gn" data-view="${s.id}"><span>${i + 1}</span>${esc(s.short)}</button><div class="pl-gt">` +
        months.map((k, j) => (k % 12 === 0 && j ? `<i class="pl-ygrid" style="left:${(j / n * 100).toFixed(3)}%"></i>` : '')).join('') +
        (todayX != null ? `<i class="pl-today" style="left:${todayX.toFixed(3)}%"></i>` : '') +
        (q.segs || [[q.start, q.end]]).map(([a, b], j) => `<button type="button" class="pl-bar ${st}" data-view="${s.id}" data-tip="${esc(lbl)}"${j ? ' tabindex="-1" aria-hidden="true"' : ` aria-label="${esc(lbl)}"`} style="left:${X(a).toFixed(3)}%;width:${Math.max(0.6, X(b) - X(a)).toFixed(3)}%"></button>`).join('') + '</div></div>';
    });
    // деньги по месяцам — та же шкала месяцев; одна ось, значения — в подсказке и в таблице
    if (cash.length) {
      const mx = Math.max(...cash.map(r => r.total)), top = niceTop(mx), imax = cash.findIndex(r => r.total === mx);
      h += `<div class="pl-gr pl-cashr"><div class="pl-gn pl-axis"><span>${M(top)}</span><b>Деньги по месяцам</b><span>0</span></div><div class="pl-gt pl-cash">` +
        cash.map((r, j) => {
          const hh = r.total / top * 100, lab = `${MON[r.m]} ${r.y}: ${r.total ? `${M(r.total)} ₽ — ${[r.mat >= 500 ? `материалы ${M(r.mat)}` : '', r.work >= 500 ? `работы ${M(r.work)}` : ''].filter(Boolean).join(', ')}; с начала ${M(r.cum)}` : 'нет трат'}`;
          return `<div class="pl-col" style="left:${(j / n * 100).toFixed(3)}%;width:${(100 / n).toFixed(3)}%" tabindex="0" role="img" aria-label="${esc(lab)}" data-tip="${esc(lab)}">` +
            (r.total ? `<i style="height:${hh.toFixed(2)}%"></i>` : '') + (j === imax ? `<em style="bottom:calc(${hh.toFixed(2)}% + 3px)">${M(r.total)}</em>` : '') + '</div>';
        }).join('') + (todayX != null ? `<i class="pl-today" style="left:${todayX.toFixed(3)}%"></i>` : '') + '</div></div>';
    }
    h += '</div></div>';
    h += `<p class="fp-muted pl-cap">Материалы — к началу этапа, работа — по мере выполнения; с запасом ${snap ? F(snap.rate * 100) : 7} % из сметы. ${cash.length ? `Всего по плану ${M(cash[cash.length - 1].cum)} ₽.` : ''} Нажмите на этап — откроется его список.</p>`;
    if (cash.length) h += '<details class="pl-det"><summary>Деньги по месяцам — таблицей</summary>' + table(['Месяц', { t: 'Материалы', n: 1 }, { t: 'Работы', n: 1 }, { t: 'Всего', n: 1 }, { t: 'С начала', n: 1 }],
      cash.filter(r => r.total > 0).map(r => [`${MON[r.m]} ${r.y}`, { v: R(r.mat) }, { v: R(r.work) }, { v: R(r.total) }, { v: R(r.cum) }])) + '</details>';
    return h;
  }
  const niceTop = v => { if (!(v > 0)) return 1; const p = Math.pow(10, Math.floor(Math.log10(v))), f = v / p; return (f <= 1 ? 1 : f <= 2 ? 2 : f <= 2.5 ? 2.5 : f <= 5 ? 5 : 10) * p; };
  function leadHtml() {
    const now = todayT(), L = planLead(sched).filter(l => l.by >= now - 60 * DAY);
    if (!L.length) return '';
    return '<h2>Заказать заранее</h2><ul class="pl-lead">' + L.map(l => {
      const late = l.by < now, soon = !late && l.by < now + 30 * DAY;
      return `<li class="${late ? 'late' : soon ? 'soon' : ''}"><b>${late ? 'пора' : 'до ' + esc(dmy(l.by))}</b><span>${esc(l.t)}<small>${esc(l.n)}</small></span></li>`;
    }).join('') + '</ul>';
  }
  function embHtml() {
    const items = stages.flatMap(s => s.steps.filter(q => q.k === 'emb').map(q => [s, q]));
    return '<h2>Не забыть заложить</h2><p class="fp-muted">То, что потом не сделать без разборки. Отметки — общие с этапами.</p><div class="pl-steps">' + items.map(([s, q]) => stepHtml(q, s)).join('') + '</div>';
  }
  function tableHtml() {
    return table(['Этап', 'Сроки', { t: 'По смете', n: 1 }, { t: 'Готово', n: 1 }],
      stages.map((s, i) => {
        const q = sched[s.id], c = costs ? costs[s.id] : null;
        return [`<button type="button" class="es-link" data-view="${s.id}">${i + 1}. ${esc(s.name)}</button><span class="sub">${esc(PLAN_SEASON[s.season].name)}</span>`,
          `${esc(rangeS(q.start, q.end))}<span class="sub">${wks(weeks(s))}</span>`, { v: c && c.total ? M(c.total) : '—' }, { v: `${stCount(s)}/${s.steps.length}` }];
      }));
  }
  function printAll() {
    return '<section class="pl-printall" aria-hidden="true"><h2>Все этапы — список для стройки</h2>' + stages.map((s, i) =>
      `<h3>${i + 1}. ${esc(s.name)} · ${esc(range(sched[s.id].start, sched[s.id].end))}</h3><ul>` + s.steps.map(q => `<li><span class="box">${prog.done[q.id] ? '✓' : ''}</span><b>${esc(q.t)}</b> — ${esc(q.n)}</li>`).join('') + '</ul>').join('') + '</section>';
  }
  const table = (heads, rows) => '<div class="fp-tw"><table class="fp-t"><thead><tr>' + heads.map(h => `<th${h.n ? ' class="n"' : ''}>${h.t ?? h}</th>`).join('') + '</tr></thead><tbody>' +
    rows.map(r => '<tr>' + r.map(c => (c && typeof c === 'object' ? `<td class="n">${c.v}</td>` : `<td>${c}</td>`)).join('') + '</tr>').join('') + '</tbody></table></div>';
  const GO = { fd: 'Фундамент', roof: 'Кровля', floor: 'Тёплый пол', est: 'Смета', sheet: 'Раздел', view: 'Модель', ms: 'Кладка', el: 'Электрощит', lv: 'Слаботочный щит', st: 'Печь и дымоход', od: 'Окна и двери', wz: 'Санузлы и кухня' };
  const GOV = { 'fd:calc': 'Расчёт фундамента', 'fd:plan': 'План фундамента', 'fd:n1': 'Узел у стены', 'fd:site': 'Отмостка', 'fd:n3': 'Крыльцо',
    'roof:rafters': 'Стропила', 'roof:gables': 'Фронтоны', 'roof:plan': 'План кровли', 'roof:mat': 'Ведомость кровли', 'roof:s1': 'Разрез 1-1',
    'floor:all': 'Петли пола', 'floor:collector': 'Коллектор', 'sheet:sec': 'Проходы через ленты', 'sheet:heat': 'Отопление', 'sheet:site': 'Участок', 'sheet:chk': 'Проверки', 'sheet:mark': 'Разметка', 'sheet:elec': 'Электрика',
    'sheet:smart': 'Умный дом', 'sheet:vent': 'Вентиляция', 'sheet:water': 'Вода и канализация', 'sheet:est': 'Стены и пояса', 'view:nets': 'Схема сетей', 'view:site': 'Участок',
    'fd:lv': 'Уровни пола', 'ms:rows': 'Порядовка', 'ms:el': 'Развёртки стен', 'ms:mat': 'Ведомость кладки', 'roof:cut': 'Раскрой досок', 'el:sch': 'Схема щита', 'el:din': 'Сборка щита', 'el:wire': 'Подключение щита', 'el:cab': 'Кабельный журнал',
    'lv:wire': 'Слаботочный щит', 'lv:din': 'Сборка слаботочки', 'lv:cab': 'Журнал слаботочки',
    'st:sec': 'Разрез по трубе', 'st:plan': 'План у печи', 'st:list': 'Дымоход: ведомость' };
  const goLabel = l => GOV[`${l.to}:${l.v}`] || GO[l.to];
  const KIND_TAG = { emb: 'заложить заранее', chk: 'проверить', buy: 'заказать', doc: 'документ' };
  function stepHtml(q, s, n) {
    const d = prog.done[q.id];
    return `<div class="pl-step${d ? ' on' : ''}"><label><input type="checkbox" data-step="${q.id}"${d ? ' checked' : ''}>` +
      `<span class="t">${n ? `<i class="no">${n}</i>` : ''}<b>${esc(q.t)}</b>${KIND_TAG[q.k] ? `<span class="pl-kind ${q.k}">${KIND_TAG[q.k]}</span>` : ''}${s ? `<em>${esc(s.short)}</em>` : ''}` +
      `<small>${esc(q.n)}</small>${d ? `<small class="when">отмечено ${esc(dmy(parseDay(d)))}</small>` : ''}</span></label>` +
      (q.link ? `<button type="button" class="chip pl-go" data-go="${q.link.to}:${q.link.v}" aria-label="${esc(q.t)}: открыть «${esc(goLabel(q.link))}»">${esc(goLabel(q.link))} →</button>` : '') + '</div>';
  }
  // ---- этап ----
  // ---- доставки (ред. 65): закупка привозами примерно на две недели работ ----
  const qf = v => String(Math.round(v * 100) / 100).replace('.', ',');
  const trucksOf = d => {
    const t = [];
    if (d.shop) t.push(`машина из магазина${d.long ? ' — длинномер (арматура, доски, профнастил)' : ''}`);
    if (d.crane) t.push('манипулятор с завода — блоки и перемычки');
    if (d.cats.some(c => c.id === 'order')) t.push('поставщик под заказ привозит сам');
    for (const b of d.bulk) t.push(`самосвал: ${b.name.replace(/ с доставкой$/, '').toLowerCase()} ${qf(b.v)} м³ — ${b.trips} ${plural(b.trips, 'рейс', 'рейса', 'рейсов')} по ${DLV.truck} м³`);
    for (const p of d.pours) t.push(p.trips ? `миксер к заливке «${p.t}»: ${qf(p.v)} м³ — ${p.trips} ${plural(p.trips, 'рейс', 'рейса', 'рейсов')}` : `«${p.t}»: ${qf(p.v)} м³ — мало для миксера, замес на месте`);
    return t;
  };
  // группа товаров (ред. 65, доп.): только арматура, только трубы… — по всем доставкам и итогом за стройку
  const DCAT_S = { bulk: 'Сыпучее', conc: 'Бетон', heavy: 'Блоки и ЖБИ', order: 'Под заказ', pipe: 'Трубы и фасонина', metal: 'Арматура и металл', roofel: 'Кровля и водосток', elec: 'Электрика', wood: 'Дерево и листы', ins: 'Утеплитель и плёнки', dry: 'Смеси', fix: 'Крепёж', other: 'Оборудование' };
  let dlvCat = (() => { try { const v = JSON.parse(localStorage.getItem('dom13x9:dlvCat')); return DCAT_S[v] ? v : 'all'; } catch (e) { return 'all'; } })();
  const dcats = d => (dlvCat === 'all' ? d.cats : d.cats.filter(c => c.id === dlvCat));
  // итог группы за всю стройку: одинаковое по всем доставкам сложено, упаковка — на общий объём
  function dlvTotal(cat) {
    const m = new Map();
    for (const d of dlv) for (const c of d.cats) if (c.id === cat) for (const x of c.items) {
      const k = x.kit ? 'kit:' + x.name : x.key + '|' + x.unit;
      const t = m.get(k) || { key: x.key, name: x.name, unit: x.unit, kit: x.kit, qty: 0, n: [] };
      t.qty += x.qty; if (!t.n.includes(d.n)) t.n.push(d.n); m.set(k, t);
    }
    return [...m.values()].map(t => Object.assign(t, { qty: Math.round(t.qty * 100) / 100, note: t.kit ? '' : dlvPack(t.key, t.qty, t.name) }));
  }
  const dlvTxt = d => [`Доставка ${d.n}${d.by ? ' — к ' + dmy(d.by) : ''}${dlvCat === 'all' ? '' : ' · ' + DCAT_S[dlvCat]}`, ...dcats(d).flatMap(c => [`\n${c.t}:`, ...c.items.map(x => `— ${x.name}: ${qf(x.qty)} ${x.unit}${x.note ? ' (' + x.note + ')' : ''}`)])].join('\n');
  function dlvHtml() {
    if (!dlv.length) return '<p class="fp-muted">Нет данных сметы — откройте смету один раз, чтобы посчитать доставки.</p>';
    const now = todayT(), real = dlv.filter(d => !d.orphan);
    const shops = real.filter(d => d.shop).length, trips = sum(real.flatMap(d => d.bulk.map(b => b.trips))), mix = sum(real.flatMap(d => d.pours.map(p => p.trips)));
    const nx = real.find(d => d.t1 > now) || real[real.length - 1];
    let h = '<div class="pl-kpis">' +
      `<div class="pl-kpi main"><b>${real.length} ${plural(real.length, 'доставка', 'доставки', 'доставок')}</b><span>каждая — к работам примерно на две недели</span></div>` +
      `<div class="pl-kpi"><b>${nx ? 'к ' + esc(dm(nx.by)) : '—'}</b><span>${nx ? `ближайшая: № ${nx.n}, ${esc(nx.stages.join(', ').toLowerCase())}` : ''}</span></div>` +
      `<div class="pl-kpi"><b>${shops} + ${trips} + ${mix}</b><span>машин из магазина, самосвалов и миксеров за всю стройку</span></div></div>`;
    h += '<p class="fp-muted">Закупка по порядку стройки: в каждой доставке — всё к своим работам, одинаковое сложено. Трубы канализации и ливнёвки посчитаны по трассам модели: кусками нужной длины и с фасониной в каждом узле. Песок и бетон приезжают отдельными машинами, но к тем же работам. Даты — от выбранного старта, привезти за два дня до начала. Деньги — из сметы с вашими ценами.</p>';
    const present = Object.keys(DCAT_S).filter(k => dlv.some(d => d.cats.some(c => c.id === k)));
    if (dlvCat !== 'all' && !present.includes(dlvCat)) dlvCat = 'all';
    h += '<div class="fp-chips pl-dcat" role="group" aria-label="Группа товаров">' + [['all', 'Всё'], ...present.map(k => [k, DCAT_S[k]])].map(([k, t]) => `<button type="button" data-dcat="${k}" aria-pressed="${dlvCat === k}">${esc(t)}</button>`).join('') + '</div>';
    const shown = dlv.filter(d => dcats(d).length);
    if (dlvCat !== 'all') {
      const tot = dlvTotal(dlvCat);
      h += `<section class="pl-dlv pl-dtot" id="dlvTot"><div class="pl-dh"><h2>${esc(DCAT_S[dlvCat])} — за всю стройку</h2><b>${tot.length} ${plural(tot.length, 'позиция', 'позиции', 'позиций')}</b></div>` +
        table(['Что', { t: 'Сколько', n: 1 }, 'Доставки'], tot.map(x => [`${esc(x.name)}${x.note ? `<small class="pl-dn">${esc(x.note)}</small>` : ''}<small class="pl-du">${x.n.map(n => '№ ' + n).join(', ')}</small>`, { v: `${qf(x.qty)} ${esc(x.unit)}` }, x.n.map(n => '№ ' + n).join(', ')])) +
        `<p class="pl-dc"><button type="button" class="chip" data-copy="tot">Скопировать список</button></p></section>`;
    }
    h += '<nav class="pl-dnav" aria-label="Доставки">' + shown.map(d => `<button type="button" data-dlv="${d.n}"><b>${d.n}</b><span>${d.by ? esc(dm(d.by)) : '—'}</span></button>`).join('') + '</nav>';
    for (const d of shown) {
      h += `<section class="pl-dlv${d.t1 && d.t1 < now ? ' past' : ''}" id="dlv${d.n}">`;
      h += `<div class="pl-dh"><h2>Доставка ${d.n}${d.by ? ` <span>к ${esc(dmy(d.by))}</span>` : ''}</h2>${dlvCat === 'all' ? `<b>${M(d.sum)} ₽</b>` : ''}</div>`;
      if (d.t0) h += `<p class="pl-dw"><b>${esc(range(d.t0, d.t1))}</b> · ${esc(d.stages.join(', '))}: ${esc(d.steps.map(s => s.t).join(', '))}</p>`;
      const tr = dlvCat === 'all' ? trucksOf(d) : [];
      if (tr.length) h += '<ul class="pl-dtr">' + tr.map(t => `<li>${esc(t)}</li>`).join('') + '</ul>';
      if (dlvCat === 'all' && d.lead && d.lead.length) h += '<p class="pl-dld"><b>Заказать заранее:</b> ' + d.lead.map(l => `${esc(l.name.split(/ — |, /)[0])} — до ${esc(dm(l.by))}${l.n ? ` (${esc(l.n)})` : ''}`).join('; ') + '</p>';
      for (const c of dcats(d)) {
        h += `<h3>${esc(c.t)}</h3>` + table(['Что', { t: 'Сколько', n: 1 }, 'Для чего'], c.items.map(x => [
          `${esc(x.name)}${x.note ? `<small class="pl-dn">${esc(x.note)}</small>` : ''}${x.use.length ? `<small class="pl-du">${esc(x.use.join(', '))}</small>` : ''}`, { v: `${qf(x.qty)} ${esc(x.unit)}` }, esc(x.use.join(', '))]));
      }
      h += `<p class="pl-dc"><button type="button" class="chip" data-copy="${d.n}">Скопировать список</button></p></section>`;
    }
    h += '<pre class="ct-shop pl-dpre" id="plDlvTxt" hidden></pre>';
    return h;
  }
  function stageHtml(id) {
    const i = stages.findIndex(s => s.id === id), s = stages[i], q = sched[id], c = costs ? costs[id] : null, st = state(s);
    let h = `<div class="pl-sthead"><div><h2>${i + 1}. ${esc(s.name)}</h2><p class="fp-muted">${esc(s.what)}</p>${SCENE[id] ? `<button type="button" class="chip pl-go pl-scene" data-scene="${id}">${SCENE[id]} →</button>` : ''}</div><span class="pl-pill ${st}">${STATE_T[st]}</span></div>`;
    h += '<div class="pl-meta">' +
      `<span><b>${esc(range(q.start, q.end))}</b>${q.segs ? `с паузой: продолжение с ${esc(dm(q.resume))}` : wks(weeks(s))}</span>` +
      `<span><b>${esc(PLAN_SEASON[s.season].name)}</b>когда можно</span>` +
      (c && c.total ? `<span><b>≈ ${M(c.total)} ₽</b>материалы ${M(c.mat)}${c.workAll ? `, работы ${c.crew ? M(c.work) : 'сами'}` : ''}</span>` : `<span><b>—</b>${id === 'docs' ? 'по ценам кадастрового инженера' : 'в смете нет'}</span>`) + '</div>';
    if (q.began && q.segs) h += `<p class="pl-wait">Остаток этапа ждёт сезона — ${esc(PLAN_SEASON[s.season].name)}. Продолжить можно с ${esc(dmy(q.resume))}.</p>`;
    else if (!q.began && !q.done && (q.moved || q.start - q.ready > 20 * DAY)) h += `<p class="pl-wait">Этап ждёт сезона — ${esc(PLAN_SEASON[s.season].name)}. Раньше ${esc(dmy(q.start))} начинать не стоит.</p>`;
    const links = [...(EST_OF[id] ? [{ to: 'est', v: EST_OF[id], t: 'Смета этапа' }] : []), ...(s.links || [])];
    if (links.length) h += '<div class="pl-links">' + links.map(l => `<button type="button" class="chip" data-go="${l.to}:${l.v}">${esc(l.t || goLabel(l))} →</button>`).join('') + '</div>';
    h += '<h3>По порядку работ</h3><div class="pl-steps">' + s.steps.map((x, j) => stepHtml(x, null, j + 1)).join('') + '</div>';
    h += `<div class="pl-stfoot"><span>${stCount(s)} из ${s.steps.length} отмечено</span>${stCount(s) < s.steps.length ? `<button type="button" class="chip" data-all="${id}">Отметить весь этап</button>` : `<button type="button" class="chip" data-none="${id}">Снять отметки</button>`}</div>`;
    h += '<div class="es-pager">' + (i > 0 ? `<button type="button" class="chip" data-view="${stages[i - 1].id}">← ${esc(stages[i - 1].short)}</button>` : '<button type="button" class="chip" data-view="sum">← Сводка</button>') +
      (i < stages.length - 1 ? `<button type="button" class="chip" data-view="${stages[i + 1].id}">${esc(stages[i + 1].short)} →</button>` : '<button type="button" class="chip" data-view="sum">Сводка →</button>') + '</div>';
    return h;
  }
  function renderSide() {
    const all = sum(stages.map(s => s.steps.length)), dn = sum(stages.map(stCount));
    by('plSide').innerHTML = `<div class="fp-stat"><b>${F(Math.round(dn / all * 100))} %</b><span>сделано</span></div>` +
      `<p class="fp-muted">${dn} из ${all} шагов · до заселения — ${esc(my((sched.docs ? sched.docs.end : sched.t1) - DAY))}</p>` +
      '<div class="pl-prog">' + stages.map((s, i) => {
        const k = stCount(s), st = state(s);
        return `<button type="button" class="pl-pr ${st}${mode === s.id ? ' cur' : ''}" data-view="${s.id}"><span>${i + 1}. ${esc(s.short)}</span><i style="--p:${(k / s.steps.length * 100).toFixed(1)}%"></i><b>${k}/${s.steps.length}</b></button>`;
      }).join('') + '</div>';
    const live = sched.docs ? sched.docs.end : sched.t1;
    // старт — тот, что выбран; если по отметкам начали раньше — так и пишем
    const t0p = sched.t0plan || sched.t0, early = ymOf(sched.t0) < ymOf(t0p);
    by('plSubtitle').textContent = `${stages.length} этапов · старт ${my(t0p)}${early ? ` (первые отметки — ${my(sched.t0)})` : ''} · можно жить — ${my(live - DAY)}`;
    by('plFooter').textContent = 'План по модели дома 13 × 9 м. Сроки — ориентир: бригада 2–4 человека, пять дней в неделю; погода — средние температуры Калининграда. Деньги — из сметы.';
    renderNav();
  }
  function renderNav() {
    const nav = by('plNav');
    const html = `<button type="button" class="chip" data-view="sum" aria-pressed="${mode === 'sum'}">Сводка</button><button type="button" class="chip" data-view="dlv" aria-pressed="${mode === 'dlv'}">Доставки</button>` +
      stages.map((s, i) => `<button type="button" class="chip pl-nv ${state(s)}" data-view="${s.id}" aria-pressed="${mode === s.id}">${i + 1}. ${esc(s.short)}</button>`).join('');
    if (nav.innerHTML !== html) nav.innerHTML = html;
  }
  function renderStart() {
    const sel = by('plStart'), now = ymOf(todayT()), cur = prog.start ? Number(prog.start.slice(0, 4)) * 12 + Number(prog.start.slice(5, 7)) - 1 : now;
    const lo = Math.min(cur, now - 6), hi = Math.max(cur, now + 18);
    let h = '';
    for (let k = lo; k <= hi; k++) h += `<option value="${ymStr(k)}"${k === cur ? ' selected' : ''}>Старт: ${MON[k % 12]} ${Math.floor(k / 12)}${k === now ? ' — сейчас' : ''}</option>`;
    sel.innerHTML = h;
  }
  function render() {
    root.dataset.view = mode;
    body.innerHTML = mode === 'sum' ? sumHtml() : mode === 'dlv' ? dlvHtml() : stageHtml(mode);
    renderSide();
    // график шире экрана — прокручиваем к ближайшей работе
    const gw = body.querySelector('.pl-gwrap');
    if (gw && gw.scrollWidth > gw.clientWidth + 4) {
      // имена этапов закреплены слева, поэтому сдвиг полосы внутри дорожки и есть нужная прокрутка
      const bar = body.querySelector('.pl-bar.now') || body.querySelector('.pl-bar.next');
      if (bar) gw.scrollLeft = Math.max(0, bar.offsetLeft - 24);
    }
    for (const x of root.querySelectorAll('.fp-nav [data-view]')) x.setAttribute('aria-pressed', String(x.dataset.view === mode));
  }
  function rerender() { const y = root.scrollTop; recalc(); render(); root.scrollTop = y; }
  function setView(v) {
    if (v !== 'sum' && v !== 'dlv' && !stages.some(s => s.id === v)) v = 'sum';
    mode = v; if (!root.hidden) { render(); root.scrollTop = 0; const b = root.querySelector(`.fp-nav [data-view="${v}"]`); if (b) b.scrollIntoView({ block: 'nearest', inline: 'nearest' }); }
  }
  function setT(t, notify = false) {
    t = +t;
    if (model && t === T && model.vkey === VKEY()) return;
    T = t; model = buildLayout(T, FOUND.W, FOUND.H, 'fbs');
    if (!root.hidden) rerender();
    if (notify && api.onWall) api.onWall(T);
  }

  // ---- подсказка над полосами и столбиками ----
  function showTip(el) {
    const t = el.dataset.tip; if (!t) return;
    tip.textContent = t; tip.hidden = false;
    const r = el.getBoundingClientRect(), w = tip.offsetWidth, hgt = tip.offsetHeight;
    let x = r.left + r.width / 2 - w / 2, y = r.top - hgt - 8;
    x = Math.max(8, Math.min(window.innerWidth - w - 8, x));
    if (y < 8) y = r.bottom + 8;
    tip.style.left = x + 'px'; tip.style.top = y + 'px';
  }
  const hideTip = () => { tip.hidden = true; };
  root.addEventListener('pointerover', e => { const el = e.target.closest('[data-tip]'); if (el) showTip(el); });
  root.addEventListener('pointerout', e => { if (e.target.closest('[data-tip]')) hideTip(); });
  root.addEventListener('focusin', e => { const el = e.target.closest('[data-tip]'); if (el) showTip(el); else hideTip(); });
  root.addEventListener('scroll', hideTip, { passive: true });

  // ---- события ----
  root.addEventListener('click', e => {
    const b = e.target.closest('button');
    if (!b) return;
    if (b.dataset.go) { e.preventDefault(); const [to, v] = b.dataset.go.split(':'); if (api.onOpen) api.onOpen({ to, v }); return; }
    if (b.dataset.scene) { e.preventDefault(); if (api.onScene) api.onScene(b.dataset.scene); return; }
    if (b.dataset.dcat) { dlvCat = b.dataset.dcat; try { localStorage.setItem('dom13x9:dlvCat', JSON.stringify(dlvCat)); } catch (er) { /* без памяти */ } const y = root.scrollTop; render(); root.scrollTop = y; return; }
    if (b.dataset.dlv) { const s = by('dlv' + b.dataset.dlv); if (s) s.scrollIntoView({ block: 'start', behavior: 'smooth' }); return; }
    if (b.dataset.copy) {
      const d = dlv.find(x => String(x.n) === b.dataset.copy), txt = b.dataset.copy === 'tot' ? [`${DCAT_S[dlvCat]} — за всю стройку`, ...dlvTotal(dlvCat).map(x => `— ${x.name}: ${qf(x.qty)} ${x.unit}${x.note ? ' (' + x.note + ')' : ''}`)].join('\n') : d ? dlvTxt(d) : '';
      const done = ok => { b.textContent = ok ? 'Скопировано' : 'Не вышло — выделите текст ниже'; const p = by('plDlvTxt'); if (!ok && p) { p.textContent = txt; p.hidden = false; b.closest('section').after(p); } };
      try { navigator.clipboard.writeText(txt).then(() => done(true), () => done(false)); } catch (er) { done(false); }
      return;
    }
    if (b.dataset.view) setView(b.dataset.view);
    else if (b.dataset.all || b.dataset.none) {
      const s = stages.find(q => q.id === (b.dataset.all || b.dataset.none)), d = isoDay(todayT());
      for (const q of s.steps) { if (b.dataset.all) { if (!prog.done[q.id]) prog.done[q.id] = d; } else delete prog.done[q.id]; }
      save(); rerender();
    }
  });
  root.addEventListener('change', e => {
    const t = e.target;
    if (t.dataset.step) {
      if (t.checked) prog.done[t.dataset.step] = isoDay(todayT()); else delete prog.done[t.dataset.step];
      save(); rerender();
      const nx = root.querySelector(`[data-step="${t.dataset.step}"]`); if (nx && e.isTrusted) nx.focus({ preventScroll: true });
    } else if (t.id === 'plStart') {
      const now = ymStr(ymOf(todayT()));
      prog.start = t.value === now ? '' : t.value; save(); rerender();
    }
  });
  root.addEventListener('keydown', e => { if (e.key === 'Escape') { e.stopPropagation(); if (!tip.hidden) { hideTip(); return; } close(); } });
  by('plBack').onclick = () => close();
  by('plPrint').onclick = () => window.print();
  function open(t) {
    if (t) setT(t); else if (!model) setT(T);
    root.hidden = false; document.body.classList.add('floor-open');
    renderStart(); rerender();
    by('plBack').focus({ preventScroll: true });
  }
  function close() {
    if (standalone) return;
    hideTip();
    root.hidden = true;
    if (!document.querySelector('.fp-app:not([hidden])')) document.body.classList.remove('floor-open');
    if (api.onClose) api.onClose();
  }
  Object.assign(api, {
    open, close, setT, isOpen: () => !root.hidden,
    setView: v => { if (!root.hidden) setView(v); else mode = v; },
    setFound: (s, o) => { sec = Object.assign({}, s); fopt = Object.assign({}, o); if (model && !root.hidden) rerender(); },
    refresh: () => { if (model && !root.hidden) rerender(); },
    // отметки из 3D: шаг модели закрывает несколько шагов плана
    isDone: id => !!prog.done[id],
    setDone: (ids, on) => { const d = isoDay(todayT()); for (const id of ids) { if (on) { if (!prog.done[id]) prog.done[id] = d; } else delete prog.done[id]; } save(); if (model && !root.hidden) rerender(); },
    // перенос проекта: отметки выполнения и месяц начала; из файла отметки добавляются к своим
    exportData: () => JSON.parse(JSON.stringify(prog)),
    importData: async d => {
      const c = clean(d);
      let n = 0;
      for (const [k, v] of Object.entries(c.done)) if (!prog.done[k]) { prog.done[k] = v; n++; }
      if (c.start && !prog.start) prog.start = c.start;
      LS.set('plan', prog);
      if (dbx && !readOnly) { try { await dbx.doc('build/progress').set(JSON.parse(JSON.stringify(prog))); } catch (e) { /* останется в браузере */ } }
      if (model && !root.hidden) rerender();
      return n;
    }
  });
  return api;
}
