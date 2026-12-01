// ---------- смета на весь дом: лист поверх модели ----------
// Количества — из модели, цены — каталог ESTP с вашими правками. Правки цен и выбор «бригада / сами» хранятся
// в базе страницы (если её открыли в Claude), иначе — в этом браузере.
function initEstimate(deps = {}) {
  const F = ruFmt;
  const esc = s => String(s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const R = v => F(Math.round(v));
  const M = v => (Math.abs(v) >= 1e6 ? `${F(v / 1e6, 2)} млн` : `${F(Math.round(v / 1000))} тыс.`);
  const ICON_BACK = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M15 5l-7 7 7 7"/></svg>';
  const VIEWS = [['sum', 'Сводка'], ['fact', 'План и факт'], ...EST_STAGES.map(s => [s.id, s.name])];
  let T = WALL_T, model = null, fd = null, est = null, tot = null, mode = 'sum', standalone = false;
  let sec = { f: 100, g: 500, rows: 2 }, fopt = {};
  // правки: ov[key] = { p, w }; opts: бригада по этапам, кровля
  let ov = {}, opts = { cover: 'prof', sewer: 'bio', crew: Object.fromEntries(EST_STAGES.map(s => [s.id, false])), v: 70 };   // ред. 70: заказчик всё делает сам с друзьями
  let store = 'local', dbx = null, readOnly = false;
  // факт: чеки и оплаты по этапам — в базе страницы (по документу на расход), иначе — в этом браузере
  let facts = [], factDel = null, fForm = { st: 'zero', kind: 'mat', d: '' };
  const api = { onWall: null, onClose: null, onPlan: null, onChange: null, onCover: null };
  // этапы сметы → этапы плана работ
  const PLAN_OF = { zero: 'zero', walls: 'walls', roof: 'roof', open: 'open', mep: 'mep', warm: 'floor', finish: 'finish', out: 'out', misc: 'prep' };
  const root = document.createElement('section');
  root.id = 'esApp'; root.className = 'fp-app es-app'; root.hidden = true; root.setAttribute('aria-label', 'Смета на дом');
  root.innerHTML = `
  <header class="fp-head">
    <button type="button" class="fp-back" id="esBack">${ICON_BACK}<span>Модель дома</span></button>
    <div class="fp-title"><h1>Смета на дом</h1><p id="esSubtitle"></p></div>
    <div class="fp-actions">
      <button type="button" class="chip" id="esPrint">Печать</button>
    </div>
  </header>
  <nav class="fp-nav" aria-label="Раздел сметы">${VIEWS.map(([k, t]) => `<button type="button" class="chip" data-view="${k}" aria-pressed="${k === 'sum'}">${t}</button>`).join('')}</nav>
  <div class="fp-work">
    <main class="fp-main"><div class="fp-card fp-tables es-body" id="esBody"></div></main>
    <aside class="fp-aside">
      <div class="fp-card" id="esSummary"></div>
      <div class="fp-card fp-note"><p>Цены — Калининградская область, октябрь 2026. Нажмите на цену — впишите свою.</p><p class="fp-muted" id="esStore"></p></div>
    </aside>
  </div>
  <footer class="fp-footer" id="esFooter"></footer>`;
  document.body.appendChild(root);
  const by = id => root.querySelector('#' + id);
  const body = by('esBody');

  // ---- хранение правок ----
  const LS = { get(k) { try { return JSON.parse(localStorage.getItem('dom13x9:' + k)); } catch (e) { return null; } },
    set(k, v) { try { localStorage.setItem('dom13x9:' + k, JSON.stringify(v)); } catch (e) { /* без памяти */ } } };
  const cleanOpts = o => {
    // правки до ред. 70 — по старому умолчанию «всё бригадой»: заказчик решил всё делать сам, поэтому один раз — всё сами
    const fresh = o && o.v >= 70;
    const crew = Object.fromEntries(EST_STAGES.map(s => [s.id, fresh && o.crew && typeof o.crew[s.id] === 'boolean' ? o.crew[s.id] : false]));
    return { cover: 'prof', sewer: 'bio', crew, v: 70 };
  };
  const cleanOv = o => {
    const r = {};
    if (o && typeof o === 'object') for (const [k, v] of Object.entries(o)) if (ESTP[k] && v && typeof v === 'object') {
      const q = {};
      if (Number.isFinite(v.p) && v.p >= 0) q.p = v.p;
      if (Number.isFinite(v.w) && v.w >= 0) q.w = v.w;
      if (Object.keys(q).length) r[k] = q;
    }
    return r;
  };
  const ST_IDS = EST_STAGES.map(q => q.id);
  const cleanFact = (o, id, fromDb = false) => {
    if (!o || typeof o !== 'object') return null;
    const sm = Number(o.s);
    if (!Number.isFinite(sm) || sm <= 0 || sm > 1e9) return null;
    const d = typeof o.d === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(o.d) ? o.d : '';
    return { id: String(id || o.id || ''), d, st: ST_IDS.includes(o.st) ? o.st : 'misc', t: String(o.t || '').slice(0, 200), shop: String(o.shop || '').slice(0, 80),
      kind: o.kind === 'work' ? 'work' : 'mat', s: Math.round(sm * 100) / 100, at: typeof o.at === 'string' ? o.at : '', loc: !fromDb && o.loc === true };
  };
  const sortFacts = a => a.sort((x, y) => (y.d || '').localeCompare(x.d || '') || (y.at || '').localeCompare(x.at || ''));
  { const o = LS.get('est:opts'), p = LS.get('est:ov'), f = LS.get('est:fact'); if (o) opts = cleanOpts(o); if (p) ov = cleanOv(p);
    if (Array.isArray(f)) facts = sortFacts(f.map(q => cleanFact(q)).filter(q => q && q.id)); }
  // запись в базу: по одной на документ, повтор, если за время записи изменилось
  const writers = {};
  function save(doc, data) {
    LS.set(doc === 'prices' ? 'est:ov' : 'est:opts', data);
    if (api.onChange) api.onChange();
    if (!dbx || readOnly) return;
    const w = writers[doc] || (writers[doc] = { busy: false, next: null });
    w.next = data;
    if (w.busy) return;
    const run = async () => {
      w.busy = true;
      while (w.next) {
        const d = w.next; w.next = null;
        try { await dbx.doc('build/' + doc).set(doc === 'prices' ? { ov: d } : d); }
        catch (e) { if (e && e.code === 'invalid_argument') { readOnly = true; renderStore(); } break; }
      }
      w.busy = false;
    };
    run();
  }
  // расход в базе — отдельный документ; тело без id и пометки «в этом браузере»
  const factBody = f => { const { id, loc, ...b } = f; return b; };
  // keep — расход из файла проекта: сохраняем его номер и время записи, чтобы повторная загрузка того же файла
  // его узнала, а разные покупки с одинаковой суммой и описанием остались разными
  const ID_OK = /^[A-Za-z0-9_-]{4,64}$/;
  // batch — при импорте большого списка: не сортировать и не сохранять в браузер после каждой записи, это делают один раз в конце
  async function addFact(f, keep = false, batch = false) {
    const id0 = keep && ID_OK.test(String(f.id || '')) ? String(f.id) : '';
    if (!(keep && f.at)) f.at = new Date().toISOString();
    if (dbx && !readOnly) {
      try {
        const ref = id0 ? dbx.collection('build/fact/items').doc(id0) : dbx.collection('build/fact/items').doc(); f.id = ref.id; f.loc = false;
        await ref.set(factBody(f));
        if (batch) { facts.push(f); return true; }
        if (!facts.some(q => q.id === f.id)) facts = sortFacts([f, ...facts]);
        LS.set('est:fact', facts); return true;
      } catch (e) { if (e && e.code === 'invalid_argument') { readOnly = true; renderStore(); } else return false; }
    }
    f.id = id0 || 'l' + Date.now().toString(36) + Math.random().toString(36).slice(2, 6); f.loc = true;
    if (batch) { facts.push(f); return true; }
    facts = sortFacts([f, ...facts.filter(q => q.id !== f.id)]); LS.set('est:fact', facts); return true;
  }
  async function delFact(id) {
    const f = facts.find(q => q.id === id);
    if (!f) return;
    if (dbx && !readOnly && !f.loc) {
      try { await dbx.doc('build/fact/items/' + id).delete(); }
      catch (e) { if (e && e.code === 'invalid_argument') { readOnly = true; renderStore(); } return; }
    }
    facts = facts.filter(q => q.id !== id); LS.set('est:fact', facts);
  }
  // расходы, внесённые без базы, — перенести в базу страницы по кнопке
  async function syncLocal() {
    for (const f of facts.filter(q => q.loc)) {
      const ref = dbx.collection('build/fact/items').doc(), g = { ...f, id: ref.id, loc: false };
      try { await ref.set(factBody(g)); } catch (e) { if (e && e.code === 'invalid_argument') { readOnly = true; renderStore(); } return false; }
      facts = facts.filter(q => q.id !== f.id);
      if (!facts.some(q => q.id === g.id)) facts = sortFacts([g, ...facts]);
      LS.set('est:fact', facts);
    }
    return true;
  }
  function renderStore() {
    by('esStore').textContent = store === 'db' ? (readOnly ? 'Только просмотр: правки цен остаются в этом браузере.' : 'Ваши цены сохраняются вместе со страницей — видны на телефоне и компьютере.')
      : 'Ваши цены сохраняются в этом браузере.';
  }
  renderStore();
  // база страницы — только если её открыли в Claude; иначе остаёмся на браузере
  (async () => {
    try {
      if (!window.claude || typeof window.claude.use !== 'function') return;
      const db = await window.claude.use('db');
      if (!db) return;
      dbx = db; store = 'db';
      try { const u = await window.claude.use('user'); if (u && (await u.can('data.write')) === false) readOnly = true; } catch (e) { /* решит первая запись */ }
      renderStore();
      db.doc('build/prices').onSnapshot(s => {
        if (!s.exists) return;
        const d = s.data() || {}; ov = cleanOv(d.ov); LS.set('est:ov', ov);
        if (!root.hidden && model) rerender();
        if (api.onChange) api.onChange();
      }, () => { });
      db.doc('build/opts').onSnapshot(s => {
        if (!s.exists) return;
        opts = cleanOpts(s.data()); LS.set('est:opts', opts);
        if (!root.hidden && model) rerender();
        if (api.onChange) api.onChange();
      }, () => { });
      db.collection('build/fact/items').onSnapshot(q => {
        // расходы, внесённые без базы, остаются в браузере — не теряем их при обновлении из базы
        facts = sortFacts([...q.docs.map(d => cleanFact(d.data(), d.id, true)).filter(Boolean), ...facts.filter(f => f.loc)]); LS.set('est:fact', facts);
        if (!root.hidden && model && mode === 'fact') rerender(); else if (!root.hidden && model) renderSide();
      }, () => { });
    } catch (e) { /* без базы */ }
  })();

  // ---- расчёт ----
  function recalc() {
    fd = foundFbs(model, sec, fopt);
    const sl = deps.sleeves ? deps.sleeves() : null;
    est = estimateAll(model, fd, { cover: opts.cover, sewer: opts.sewer, drill: sl ? sl.drill : null });
    tot = estTotals(est, ov, opts.crew);
  }
  const stageRows = id => est.rows.filter(r => r.st === id);
  const changedKey = k => !!ov[k];

  // ---- сводка ----
  function sumHtml() {
    const area = sum(model.rooms.map(r => r.area));
    let h = '<div class="es-kpis">' +
      `<div class="es-kpi"><b>${M(tot.mat)}</b><span>материалы</span></div>` +
      (tot.work > 0 ? `<div class="es-kpi"><b>${M(tot.work)}</b><span>работы бригады${tot.work < tot.workAll ? ` — из ${M(tot.workAll)}` : ''}</span></div>`
        : `<div class="es-kpi"><b>своими силами</b><span>работы бригады не заказаны — экономия ${M(tot.workAll)}</span></div>`) +
      `<div class="es-kpi"><b>${M(tot.reserve)}</b><span>запас ${F(tot.rate * 100)} % на непредвиденное</span></div>` +
      `<div class="es-kpi main"><b>${M(tot.total)} ₽</b><span>итого · ${R(tot.total / area)} ₽ за м² (${F(area, 1)} м²)</span></div></div>`;
    h += '<div class="es-tools">' +
      '<button type="button" class="chip" data-crew="all">Всё бригадой</button><button type="button" class="chip" data-crew="none">Всё сами</button>' +
      '<button type="button" class="chip" id="esCsv">Скачать CSV</button>' +
      '<button type="button" class="chip" data-plan="sum">План работ и деньги по месяцам →</button>' +
      `<button type="button" class="chip" id="esReset"${Object.keys(ov).length ? '' : ' disabled'}>Сбросить мои цены${Object.keys(ov).length ? ` (${Object.keys(ov).length})` : ''}</button></div>`;
    // этапы полосами
    const maxT = Math.max(...EST_STAGES.map(s => tot.st[s.id].mat + tot.st[s.id].workAll));
    h += '<h2>По этапам</h2><div class="es-stages">';
    for (const s of EST_STAGES) {
      const t = tot.st[s.id], wm = t.mat / maxT * 100, ww = t.workAll / maxT * 100, on = opts.crew[s.id];
      h += `<div class="es-st"><div class="es-st-h"><button type="button" class="es-link" data-view="${s.id}">${esc(s.name)}</button><span class="sub">${esc(s.what)}</span></div>` +
        `<div class="es-bar" aria-hidden="true"><i class="m" style="width:${wm.toFixed(1)}%"></i><i class="w${on ? '' : ' off'}" style="width:${ww.toFixed(1)}%"></i></div>` +
        `<div class="es-st-n"><span>материалы <b>${R(t.mat)}</b></span>${t.workAll ? `<label class="es-crew"><input type="checkbox" data-crewst="${s.id}"${on ? ' checked' : ''}> бригада <b>${R(t.workAll)}</b></label>` : ''}</div></div>`;
    }
    h += '</div><p class="es-legend"><span><i class="m"></i>материалы</span><span><i class="w"></i>работы бригады</span><span><i class="w off"></i>делаете сами</span></p>';
    // крупные статьи
    const top = est.rows.filter(r => !r.work || opts.crew[r.st]).slice().sort((a, b) => b.sum - a.sum).slice(0, 10);
    h += '<h2>Крупные статьи</h2>' + table(['Позиция', 'Этап', { t: 'Сумма, ₽', n: 1 }], top.map(r => [`${esc(r.name)}${r.work ? ' <span class="pill w">работа</span>' : ''}`, esc(EST_STAGES.find(s => s.id === r.st).name), { v: R(r.sum) }]));
    // как сэкономить
    h += '<h2>Где можно сэкономить</h2><ul class="es-save">' + saves().map(([t, v]) => `<li><b>${v}</b><span>${t}</span></li>`).join('') + '</ul>';
    const rk = risks();
    if (rk.length) h += '<h2>Что может добавиться</h2><ul class="es-save risk">' + rk.map(([t, v]) => `<li><b>${v}</b><span>${t}</span></li>`).join('') + '</ul>';
    h += `<h2>Что не входит</h2><p>Кухонная мебель и техника, стиральная и сушильная машины, мебель, насос скважины (он стоит у соседа) и водоподготовка — по анализу воды; всё, что за границей участка: подключение к электросети, дорога, забор. ${ELV.gen ? 'Генератор — если его ещё нет. ' : ''} Инструмент; бытовка, туалет и временный щит для бригады — их привозит бригада или не нужны. Проект, уведомление о стройке и технический план — по ценам вашего кадастрового инженера.</p>`;
    return h;
  }
  // риски: по грунту и воде, которые покажет шурф
  function risks() {
    const out = [], alt = (f, o) => { const fd2 = foundFbs(model, sec, Object.assign({}, fopt, f)); const e2 = estimateAll(model, fd2, Object.assign({ cover: opts.cover, sewer: opts.sewer }, o)); return estTotals(e2, ov, opts.crew).total; };
    if (!fopt.drain) { const d = alt({ drain: true }, {}) - tot.total; if (d > 0) out.push(['Шурф показал: вода после дождя уходит за полдня, грунтовые низко — дренаж не нужен. Если весной вода будет стоять дольше суток или подниматься к подошве ФБС — включите дренаж: труба до подошвы, обмазка лент на всю высоту.', `+${M(d)}`]); }
    return out;
  }
  // экономия: считаем честно разницу вариантов
  function saves() {
    const out = [];
    const alt = (f, o) => { const fd2 = foundFbs(model, sec, Object.assign({}, fopt, f)); const e2 = estimateAll(model, fd2, Object.assign({ cover: opts.cover, sewer: opts.sewer }, o)); return estTotals(e2, ov, opts.crew).total; };
    // своими руками — то, где много труда и мало риска; кладку, кровлю, электрику и стяжку лучше оставить бригаде
    const DIY = ['finish', 'warm', 'out', 'zero'], diy = DIY.reduce((a, id) => a + (opts.crew[id] ? tot.st[id].work : 0), 0);
    if (diy > 0) out.push(['Своими руками — отделка, утепление, отмостка и подготовка под пол: много труда, мало риска. Кладку, кровлю, электрику и стяжку лучше отдать бригаде.', `до −${M(diy * (1 + tot.rate))}`]);
    const opt = est.rows.filter(r => ['ac', 'cam', 'intercom', 'stove', 'chimSand', 'chimKit'].includes(r.key) && !r.work);
    if (opt.length) out.push(['Кондиционеры, камеры и домофон, печь-камин с дымоходом можно поставить позже: кабели и трассы заложены, а проход дымохода через кровлю ставят сразу, вместе с кровлей.', `−${M(sum(opt.map(r => r.sum)) * (1 + tot.rate))} сейчас`]);
    return out;
  }
  // ---- план и факт ----
  const today = () => { const d = new Date(); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`; };
  const dmy = s => (s ? `${s.slice(8, 10)}.${s.slice(5, 7)}.${s.slice(0, 4)}` : '—');
  function factHtml() {
    const bySt = {}, kinds = { mat: 0, work: 0 };
    for (const f of facts) { bySt[f.st] = (bySt[f.st] || 0) + f.s; kinds[f.kind] += f.s; }
    const spent = sum(facts.map(f => f.s)), plan = tot.total, left = plan - spent;
    let h = '<div class="es-kpis es-kf">' +
      `<div class="es-kpi"><b>${M(plan)}</b><span>по смете с запасом ${F(tot.rate * 100)} %</span></div>` +
      `<div class="es-kpi"><b>${M(spent)}</b><span>потрачено: материалы ${M(kinds.mat)}, работы ${M(kinds.work)}</span></div>` +
      `<div class="es-kpi main"><b>${left >= 0 ? M(left) : '−' + M(-left)} ₽</b><span>${left >= 0 ? 'осталось по смете' : 'сверх сметы'}</span></div></div>`;
    // по этапам: план — материалы и работы бригады по смете, факт — внесённые расходы
    const rows = EST_STAGES.map(st => {
      const pl = tot.st[st.id].mat + tot.st[st.id].work, fa = bySt[st.id] || 0, pc = pl ? fa / pl * 100 : 0, d = pl - fa;
      const bar = `<span class="es-fbar" aria-hidden="true"><i class="${fa > pl * 1.001 ? 'over' : ''}" style="width:${Math.min(100, pc).toFixed(1)}%"></i></span>`;
      return [`<button type="button" class="es-link" data-view="${st.id}">${esc(st.name)}</button>`, { v: R(pl) }, { v: fa ? R(fa) : '—' },
        { v: fa ? (d < 0 ? `<span class="es-over">перерасход ${R(-d)}</span>` : R(d)) : '' }, fa ? `${bar}<span class="es-pc">${F(pc)} %</span>` : ''];
    });
    rows.push(['Запас на непредвиденное', { v: R(tot.reserve) }, { v: '' }, { v: '' }, '']);
    rows.push(['<b>Всего</b>', { v: `<b>${R(plan)}</b>` }, { v: `<b>${R(spent)}</b>` }, { v: left < 0 ? `<b class="es-over">перерасход ${R(-left)}</b>` : `<b>${R(left)}</b>` }, '']);
    h += '<h2>По этапам</h2>' + table(['Этап', { t: 'План, ₽', n: 1 }, { t: 'Факт, ₽', n: 1 }, { t: 'Остаток, ₽', n: 1 }, 'Израсходовано'], rows, 'es-ftab');
    h += '<p class="fp-muted">План этапа — материалы и работы бригады по смете с вашими ценами; запас на непредвиденное — отдельной строкой. Остаток — сколько ещё можно потратить на этап, не выходя из сметы; перерасход — красным.</p>';
    // форма
    const stOpts = EST_STAGES.map(st => `<option value="${st.id}"${st.id === fForm.st ? ' selected' : ''}>${esc(st.name)}</option>`).join('');
    h += '<h2>Внести расход</h2><div class="es-fform">' +
      `<label class="fp-sel"><span>Дата</span><input type="date" id="efD" value="${fForm.d || today()}"></label>` +
      `<label class="fp-sel"><span>Этап</span><select id="efSt">${stOpts}</select></label>` +
      `<label class="fp-sel"><span>Что</span><select id="efK"><option value="mat">Материалы</option><option value="work"${fForm.kind === 'work' ? ' selected' : ''}>Работа</option></select></label>` +
      '<label class="fp-sel wide"><span>За что</span><input type="text" id="efT" maxlength="200" placeholder="например, ФБС 24.4.6 — 36 шт с доставкой"></label>' +
      '<label class="fp-sel"><span>Где</span><input type="text" id="efShop" maxlength="80" placeholder="магазин, бригада"></label>' +
      '<label class="fp-sel"><span>Сумма, ₽</span><input type="number" id="efS" min="0" step="any" inputmode="decimal" placeholder="0"></label>' +
      '<button type="button" class="chip tape" id="efAdd">Добавить</button></div><p class="fp-muted" id="efMsg"></p>';
    // список
    if (facts.length) {
      h += `<h2>Расходы · ${facts.length}</h2>` + table(['Дата', 'Этап', 'За что', { t: '₽', n: 1 }, ''], facts.map(f => [esc(dmy(f.d)), esc((EST_STAGES.find(q => q.id === f.st) || {}).name || ''),
        `${esc(f.t || (f.kind === 'work' ? 'работа' : 'материалы'))}${f.shop ? `<span class="sub">${esc(f.shop)}</span>` : ''}${f.kind === 'work' ? ' <span class="pill w">работа</span>' : ''}${store === 'db' && f.loc ? ' <span class="pill loc">в этом браузере</span>' : ''}`,
        { v: R(f.s) }, store === 'db' && readOnly && !f.loc ? '' : `<button type="button" class="chip es-del" data-fdel="${esc(f.id)}"${factDel === f.id ? ' data-armed="1"' : ''}>${factDel === f.id ? 'Точно удалить?' : 'Удалить'}</button>`]), 'es-flist');
      const nLoc = facts.filter(f => f.loc).length;
      if (store === 'db' && !readOnly && nLoc) h += `<p class="fp-muted">${nLoc} ${(m => m % 100 > 10 && m % 100 < 20 ? 'расходов сохранены' : m % 10 === 1 ? 'расход сохранён' : m % 10 >= 2 && m % 10 <= 4 ? 'расхода сохранены' : 'расходов сохранены')(nLoc)} только в этом браузере. <button type="button" class="chip" id="efSync">Перенести в базу страницы</button></p>`;
      h += '<div class="es-tools"><button type="button" class="chip" id="efCsv">Скачать расходы CSV</button></div>';
    } else h += '<p class="fp-muted">Пока расходов нет. Вносите чеки и оплаты бригаде по мере стройки — здесь будет видно, где укладываетесь в смету, а где нет.</p>';
    h += `<p class="fp-muted">${store === 'db' && !readOnly ? 'Расходы сохраняются вместе со страницей — видны на телефоне и компьютере.' : store === 'db' ? 'Только просмотр: новые расходы сохранятся в этом браузере.' : 'Расходы сохраняются в этом браузере.'}</p>`;
    return h;
  }
  function factCsv() {
    const q = v => `"${String(v).replace(/"/g, '""')}"`, n = v => String(Math.round(v * 100) / 100).replace('.', ',');
    const lines = [['Дата', 'Этап', 'Что', 'За что', 'Где', 'Сумма, ₽'].map(q).join(';')];
    for (const f of facts) lines.push([dmy(f.d), (EST_STAGES.find(x => x.id === f.st) || {}).name || '', f.kind === 'work' ? 'работа' : 'материалы', f.t, f.shop].map(q).concat(n(f.s)).join(';'));
    lines.push([q('Итого'), q(''), q(''), q(''), q(''), n(sum(facts.map(f => f.s)))].join(';'));
    return '﻿' + lines.join('\r\n');
  }
  // ---- этап ----
  function stageHtml(id) {
    const s = EST_STAGES.find(q => q.id === id), rows = stageRows(id), t = tot.st[id];
    let h = `<div class="es-sthead"><div><h2>${esc(s.name)}</h2><p class="fp-muted">${esc(s.what)}</p></div>` +
      '<div class="es-sthead-r">' + (t.workAll ? `<label class="es-crew big"><input type="checkbox" data-crewst="${id}"${opts.crew[id] ? ' checked' : ''}> работы — бригадой</label>` : '') +
      (PLAN_OF[id] ? `<button type="button" class="chip" data-plan="${PLAN_OF[id]}">В плане работ →</button>` : '') + '</div></div>';
    const groups = [...new Set(rows.map(r => r.grp))];
    for (const g of groups) {
      const gr = rows.filter(r => r.grp === g);
      h += `<h3>${esc(g)}</h3><div class="fp-tw"><table class="fp-t es-t"><thead><tr><th>Позиция</th><th class="n">Кол-во</th><th>Ед.</th><th class="n">Цена, ₽</th><th class="n">Сумма, ₽</th></tr></thead><tbody>`;
      for (const r of gr) {
        const off = r.work && !opts.crew[id], c = ESTP[r.key], def = r.work ? c.w : c.p, mine = changedKey(r.key) && (r.work ? ov[r.key].w != null : ov[r.key].p != null);
        h += `<tr class="${r.work ? 'wrow' : ''}${off ? ' off' : ''}"><td>${esc(r.name)}${r.work ? ' <span class="pill w">работа</span>' : ''}${c.have ? ' <span class="pill have">есть у вас</span>' : ''}` +
          `${r.note ? `<span class="sub">${esc(r.note)}</span>` : ''}${c.have && c.market ? `<span class="sub">на рынке ~${R(c.market)} ₽/${esc(r.unit)}</span>` : ''}</td>` +
          `<td class="n">${F(r.qty, r.qty % 1 ? (r.qty < 10 ? 2 : 1) : 0)}<span class="u"> ${esc(r.unit)}</span></td><td>${esc(r.unit)}</td>` +
          `<td class="n"><input class="es-price${mine ? ' mine' : ''}" type="number" inputmode="decimal" min="0" step="any" value="${r.price}" data-key="${r.key}" data-kind="${r.work ? 'w' : 'p'}" aria-label="Цена: ${esc(r.name)}" title="${mine ? `ваша цена; по каталогу ${R(def)}` : 'цена по каталогу'}"></td>` +
          `<td class="n">${off ? `<s>${R(r.sum)}</s>` : R(r.sum)}</td></tr>`;
      }
      const gm = sum(gr.filter(r => !r.work).map(r => r.sum)), gw = sum(gr.filter(r => r.work).map(r => r.sum));
      h += `</tbody><tfoot><tr><td colspan="4">Итого «${esc(g)}»${gw ? ` · работы ${opts.crew[id] ? R(gw) : 'сами'}` : ''}</td><td class="n">${R(gm + (opts.crew[id] ? gw : 0))}</td></tr></tfoot></table></div>`;
    }
    h += `<div class="es-sttot"><span>Материалы <b>${R(t.mat)} ₽</b></span><span>Работы <b>${opts.crew[id] ? `${R(t.work)} ₽` : `сами (бригада — ${R(t.workAll)} ₽)`}</b></span><span>Этап <b>${R(t.mat + t.work)} ₽</b></span></div>`;
    const i = EST_STAGES.findIndex(q => q.id === id);
    h += '<div class="es-pager">' + (i > 0 ? `<button type="button" class="chip" data-view="${EST_STAGES[i - 1].id}">← ${esc(EST_STAGES[i - 1].name)}</button>` : '<button type="button" class="chip" data-view="sum">← Сводка</button>') +
      (i < EST_STAGES.length - 1 ? `<button type="button" class="chip" data-view="${EST_STAGES[i + 1].id}">${esc(EST_STAGES[i + 1].name)} →</button>` : '') + '</div>';
    return h;
  }
  const table = (heads, rows, cls = '') => {
    const lab = heads.map(h => String(h.t ?? h).replace(/<[^>]+>/g, '').replace(/,\s*₽$/, '').trim());
    return `<div class="fp-tw"><table class="fp-t${cls ? ' ' + cls : ''}"><thead><tr>` + heads.map(h => `<th${h.n ? ' class="n"' : ''}>${h.t ?? h}</th>`).join('') + '</tr></thead><tbody>' +
      rows.map(r => '<tr>' + r.map((c, i) => { const l = cls && lab[i] ? ` data-l="${esc(lab[i])}"` : ''; return c && typeof c === 'object' ? `<td class="n"${l}>${c.v}</td>` : `<td${l}>${c}</td>`; }).join('') + '</tr>').join('') + '</tbody></table></div>';
  };

  function renderSide() {
    const area = sum(model.rooms.map(r => r.area));
    by('esSummary').innerHTML = `<div class="fp-stat"><b>${M(tot.total)}</b><span>₽ итого</span></div>` +
      `<p class="fp-muted">${R(tot.total / area)} ₽ за м² · кровля — профнастил</p>` +
      '<div class="fp-kv">' + EST_STAGES.map(s => `<span>${esc(s.name)}</span><b>${M(tot.st[s.id].mat + tot.st[s.id].work)}</b>`).join('') + `<span>Запас ${F(tot.rate * 100)} %</span><b>${M(tot.reserve)}</b></div>` +
      (facts.length ? `<p class="fp-muted">Потрачено ${M(sum(facts.map(f => f.s)))} ₽ из ${M(tot.total)} — <button type="button" class="es-link" data-view="fact">план и факт</button></p>` : '');
    by('esSubtitle').textContent = `материалы ${M(tot.mat)} ₽ · с работами ${M(tot.total)} ₽`;
    by('esFooter').textContent = `Смета по модели дома 13 × 9 м. Цены — ориентир на октябрь 2026, Калининградская область; перед закупкой сверяйте у поставщиков.`;
    for (const x of root.querySelectorAll('[data-wall]')) x.setAttribute('aria-pressed', String(+x.dataset.wall === T));
  }
  function render() {
    root.dataset.view = mode;
    for (const x of root.querySelectorAll('.fp-nav [data-view]')) x.setAttribute('aria-pressed', String(x.dataset.view === mode));
    body.innerHTML = mode === 'sum' ? sumHtml() : mode === 'fact' ? factHtml() : stageHtml(mode);
    renderSide();
  }
  function rerender() { const y = root.scrollTop; recalc(); render(); root.scrollTop = y; }
  function setView(v) { mode = v; render(); root.scrollTop = 0; const b = root.querySelector(`.fp-nav [data-view="${v}"]`); if (b) b.scrollIntoView({ block: 'nearest', inline: 'nearest' }); }
  function setT(t, notify = false) {
    t = +t;
    if (model && t === T && model.vkey === VKEY()) return;
    T = t; model = buildLayout(T, FOUND.W, FOUND.H, 'fbs');
    if (!root.hidden) rerender();
    if (notify && api.onWall) api.onWall(T);
  }
  // ---- CSV ----
  function csv() {
    const q = v => `"${String(v).replace(/"/g, '""')}"`, n = v => String(Math.round(v * 100) / 100).replace('.', ',');
    const lines = [['Этап', 'Раздел', 'Позиция', 'Кол-во', 'Ед.', 'Цена, ₽', 'Сумма, ₽', 'Работа', 'Примечание'].map(q).join(';')];
    for (const r of est.rows) {
      const off = r.work && !opts.crew[r.st];
      lines.push([EST_STAGES.find(s => s.id === r.st).name, r.grp, r.name, n(r.qty), r.unit, n(r.price), off ? '0' : n(r.sum), r.work ? (off ? 'сами' : 'бригада') : '', r.note].map((v, i) => ([3, 5, 6].includes(i) ? v : q(v))).join(';'));
    }
    lines.push(['Итого', '', 'Материалы', '', '', '', n(tot.mat), '', ''].map(q).join(';'), ['Итого', '', 'Работы бригады', '', '', '', n(tot.work), '', ''].map(q).join(';'),
      ['Итого', '', `Запас ${F(tot.rate * 100)} %`, '', '', '', n(tot.reserve), '', ''].map(q).join(';'), ['Итого', '', 'Всего', '', '', '', n(tot.total), '', ''].map(q).join(';'));
    return '﻿' + lines.join('\r\n');
  }
  async function download(data = csv(), filename = `smeta-dom-13x9-${T}.csv`) {
    try {
      if (window.claude && typeof window.claude.use === 'function') {
        const dl = await window.claude.use('downloads');
        if (dl) { await dl.save({ filename, data }); return; }
      }
    } catch (e) { if (e && e.code && !['unavailable', 'not_granted', 'capability_disabled', 'capability_removed'].includes(e.code)) return; }
    const a = document.createElement('a');
    a.href = URL.createObjectURL(new Blob([data], { type: 'text/csv;charset=utf-8' })); a.download = filename;
    document.body.appendChild(a); a.click(); setTimeout(() => { URL.revokeObjectURL(a.href); a.remove(); }, 1000);
  }
  // ---- события ----
  root.addEventListener('click', e => {
    const b = e.target.closest('button');
    if (!b || b.disabled) return;
    if (b.dataset.view) setView(b.dataset.view);
    else if (b.dataset.wall) setT(b.dataset.wall, true);
    else if (b.dataset.crew) { for (const s of EST_STAGES) opts.crew[s.id] = b.dataset.crew === 'all'; save('opts', opts); rerender(); }
    else if (b.id === 'esCsv') download();
    else if (b.id === 'efCsv') download(factCsv(), 'fakt-dom-13x9.csv');
    else if (b.id === 'efSync') { b.disabled = true; b.textContent = 'Переношу…'; syncLocal().then(() => rerender()); }
    else if (b.id === 'efAdd') {
      const v = id => root.querySelector('#' + id), msg = v('efMsg');
      const f = cleanFact({ d: v('efD').value, st: v('efSt').value, kind: v('efK').value, t: v('efT').value.trim(), shop: v('efShop').value.trim(), s: Number(String(v('efS').value).replace(',', '.')) });
      if (!f) { msg.textContent = 'Впишите сумму больше нуля.'; v('efS').focus(); return; }
      b.disabled = true; msg.textContent = 'Сохраняю…';
      fForm = { st: f.st, kind: f.kind, d: f.d };
      addFact(f).then(ok => { if (!ok) { b.disabled = false; msg.textContent = 'Не сохранилось — попробуйте ещё раз.'; return; } rerender();
        const m2 = root.querySelector('#efMsg'); if (m2) { m2.textContent = `Добавлено: ${R(f.s)} ₽.`; root.querySelector('#efT').focus(); } });
    }
    else if (b.dataset.fdel) {
      // без системного диалога: второе нажатие подтверждает
      const id = b.dataset.fdel;
      if (factDel === id) { factDel = null; delFact(id).then(() => rerender()); return; }
      factDel = id; rerender(); setTimeout(() => { if (factDel === id) { factDel = null; if (!root.hidden && mode === 'fact') rerender(); } }, 4000);
    }
    else if (b.dataset.plan) { if (api.onPlan) api.onPlan(b.dataset.plan); }
    else if (b.id === 'esReset') {
      // без системного диалога: второе нажатие в течение 4 с подтверждает
      if (b.dataset.armed) { ov = {}; save('prices', ov); rerender(); return; }
      b.dataset.armed = '1'; b.textContent = 'Точно сбросить? Нажмите ещё раз';
      setTimeout(() => { if (b.isConnected && b.dataset.armed) { delete b.dataset.armed; b.textContent = `Сбросить мои цены (${Object.keys(ov).length})`; } }, 4000);
    }
  });
  root.addEventListener('change', e => {
    const t = e.target;
    if (t.dataset.crewst) { opts.crew[t.dataset.crewst] = t.checked; save('opts', opts); rerender(); }
    else if (t.classList.contains('es-price')) {
      const k = t.dataset.key, kind = t.dataset.kind, v = Number(String(t.value).replace(',', '.')), c = ESTP[k];
      const def = kind === 'w' ? c.w : c.p;
      if (!Number.isFinite(v) || v < 0) { rerender(); return; }
      const o = Object.assign({}, ov[k] || {});
      if (Math.abs(v - (def || 0)) < 1e-9) delete o[kind]; else o[kind] = Math.round(v * 100) / 100;
      if (Object.keys(o).length) ov[k] = o; else delete ov[k];
      save('prices', ov); rerender();
      const nx = root.querySelector(`.es-price[data-key="${k}"][data-kind="${kind}"]`);
      if (nx && e.isTrusted) nx.closest('tr').classList.add('flash');
    }
  });
  root.addEventListener('keydown', e => {
    if (e.key === 'Enter' && e.target.classList && e.target.classList.contains('es-price')) { e.target.blur(); return; }
    if (e.key === 'Enter' && ['efS', 'efT', 'efShop'].includes(e.target.id)) { e.preventDefault(); const a = root.querySelector('#efAdd'); if (a) a.click(); return; }
    if (e.key === 'Escape') { e.stopPropagation(); close(); }
  });
  by('esBack').onclick = () => close();
  by('esPrint').onclick = () => window.print();
  function open(t) {
    if (t) setT(t); else if (!model) setT(T);
    root.hidden = false; document.body.classList.add('floor-open');
    rerender();
    by('esBack').focus({ preventScroll: true });
  }
  function close() {
    if (standalone) return;
    root.hidden = true;
    if (!document.querySelector('.fp-app:not([hidden])')) document.body.classList.remove('floor-open');
    if (api.onClose) api.onClose();
  }
  Object.assign(api, {
    open, close, setT, isOpen: () => !root.hidden,
    setView: v => { mode = v; if (!root.hidden) render(); },
    setFound: (s, o) => { sec = Object.assign({}, s); fopt = Object.assign({}, o); if (model && !root.hidden) rerender(); },
    totals: () => { if (!model) setT(T); if (!est) recalc(); return tot; },
    cover: () => opts.cover,
    syncPur: () => {},
    price: k => estPrice(k, ov).p,
    priceW: k => estPrice(k, ov).w,
    setCover: () => {},
    // для плана работ: строки с суммами, выбор «бригада / сами», кровля и стоки — всегда по текущим ценам
    snapshot: () => { if (!model) setT(T); recalc(); return { rows: est.rows, crew: Object.assign({}, opts.crew), cover: opts.cover, sewer: opts.sewer, rate: tot.rate, wallIn: est.wallIn, total: tot.total }; },
    facts: () => facts.slice(),
    // перенос проекта: свои цены, «бригада / сами», кровля и стоки, расходы — в файл и обратно. Расходы из файла
    // добавляются к своим со своим номером и временем записи; повтор — только та же операция: тот же номер или
    // та же запись целиком вместе со временем, когда её внесли (так узнаётся и расход, перенесённый потом в базу).
    // Две покупки на одну сумму в один день — разные операции, обе остаются
    exportData: () => ({ ov, opts, facts: facts.map(f => { const { loc, ...b } = f; return b; }) }),
    importData: async d => {
      let n = 0;
      if (d && d.ov && typeof d.ov === 'object') { ov = cleanOv(d.ov); LS.set('est:ov', ov); if (dbx && !readOnly) { try { await dbx.doc('build/prices').set({ ov }); } catch (e) { /* останется в браузере */ } } }
      if (d && d.opts && typeof d.opts === 'object') { opts = cleanOpts(d.opts); LS.set('est:opts', opts); if (dbx && !readOnly) { try { await dbx.doc('build/opts').set(opts); } catch (e) { /* останется в браузере */ } } }
      // весь список, без обрезки. Повтор — тот же номер или та же запись целиком вместе со временем внесения: по ключам, без
      // перебора; новые записи копятся и сортируются и сохраняются в браузер один раз — и 10 000 операций грузятся быстро
      if (d && Array.isArray(d.facts)) {
        const rec = f => [f.at, f.d, f.st, f.s, f.t, f.shop, f.kind].join('\u0001');
        const ids = new Set(facts.map(x => x.id)), recs = new Set(facts.filter(x => x.at).map(rec));
        for (const q of d.facts) {
          const f = cleanFact(q, q && q.id); if (!f) continue;
          if ((f.id && ids.has(f.id)) || (f.at && recs.has(rec(f)))) continue;
          const id = f.id;
          if (await addFact({ id: f.id, at: f.at, d: f.d, st: f.st, t: f.t, shop: f.shop, kind: f.kind, s: f.s }, true, true)) { n++; if (id) ids.add(id); if (f.at) recs.add(rec(f)); }
        }
        const seen = new Set(); facts = sortFacts(facts.filter(f => (seen.has(f.id) ? false : (seen.add(f.id), true)))); LS.set('est:fact', facts);
      }
      if (model && !root.hidden) rerender();
      if (api.onChange) api.onChange();
      return n;
    }
  });
  return api;
}
