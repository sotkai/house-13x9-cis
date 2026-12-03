// ред. 90: окружение — файл открывается локально (file://) без интернета в 10 сценариях: телефоны, планшет, компьютер,
// без WebGL, с запрещённым хранилищем (приватный режим), медленный процессор, масштаб 200 %. Плюс: смета без 3D = смета в 3D.
// Запуск из v18 после build.py: node env_offline.js [id сценария]. Падает сам (код 1) и пишет, что не так. Снимки — в env_shots/.
const { chromium, devices } = require('playwright');
const fs = require('fs'), path = require('path'), os = require('os');
const S = fs.mkdtempSync(path.join(os.tmpdir(), 'dom-env-'));
fs.mkdirSync(path.join(__dirname, 'env_shots'), { recursive: true });
fs.writeFileSync(S + '/offline.html', '<!doctype html><html lang="ru"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"></head><body>' + fs.readFileSync(__dirname + '/dom-13x9.html', 'utf8') + '</body></html>');
const SHOTS = path.join(__dirname, 'env_shots');
const URL = 'file://' + S + '/offline.html';
const PROBLEMS = [];
const GL = ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'];
const SC = [
  { id: 'iphone-dark', dev: 'iPhone 13', dark: true },
  { id: 'android360', ctx: { viewport: { width: 360, height: 780 }, isMobile: true, hasTouch: true, deviceScaleFactor: 3 } },
  { id: 'android-landscape', ctx: { viewport: { width: 780, height: 360 }, isMobile: true, hasTouch: true, deviceScaleFactor: 3 } },
  { id: 'ipad', dev: 'iPad (gen 7)' },
  { id: 'desktop1280', ctx: { viewport: { width: 1280, height: 800 } } },
  { id: 'desktop1920-dark', ctx: { viewport: { width: 1920, height: 1080 } }, dark: true },
  { id: 'nowebgl', ctx: { viewport: { width: 1280, height: 800 } }, args: ['--disable-gpu', '--disable-webgl', '--disable-3d-apis'] },
  { id: 'nostorage', ctx: { viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true }, init: `(()=>{const t=()=>{throw new DOMException('blocked','SecurityError')};Object.defineProperty(window,'localStorage',{get:t});Object.defineProperty(window,'sessionStorage',{get:t});try{Object.defineProperty(window,'indexedDB',{get:t})}catch(e){}})()` },
  { id: 'slowcpu-phone', ctx: { viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true }, cpu: 6 },
  { id: 'zoom200', ctx: { viewport: { width: 640, height: 400 }, deviceScaleFactor: 2 } },
];
(async () => {
  const only = process.argv[2];
  for (const sc of SC) {
    if (only && sc.id !== only) continue;
    const b = await chromium.launch({ args: sc.args || GL });
    const ctx = await b.newContext(Object.assign({}, sc.dev ? devices[sc.dev] : sc.ctx, { colorScheme: sc.dark ? 'dark' : 'light', locale: 'ru-RU' }));
    let net = [];
    await ctx.route('**/*', r => { const u = r.request().url(); if (u.startsWith('file:') || u.startsWith('data:') || u.startsWith('blob:')) return r.continue(); net.push(u); return r.abort(); });
    if (sc.init) await ctx.addInitScript(sc.init);
    const pg = await ctx.newPage(); const errs = [];
    pg.on('pageerror', e => errs.push('PAGEERROR ' + String(e).slice(0, 200)));
    pg.on('console', m => { if (m.type() === 'error' || m.type() === 'warning') errs.push(m.type() + ' ' + m.text().slice(0, 200)); });
    if (sc.cpu) { const c = await ctx.newCDPSession(pg); await c.send('Emulation.setCPUThrottlingRate', { rate: sc.cpu }); }
    const t0 = Date.now();
    await pg.goto(URL, { waitUntil: 'load', timeout: 120000 });
    const tLoad = Date.now() - t0;
    await pg.waitForTimeout(sc.cpu ? 6000 : 1500);
    const ev = s => pg.evaluate(s);
    if (await pg.locator("#guideModel").isVisible()) await pg.click("#guideModel");
    const r = await ev(`(()=>{const c=document.querySelector('canvas');let gl=null;try{gl=!!(c&&(c.getContext('webgl2')||c.getContext('webgl')))}catch(e){}
      return {over: document.documentElement.scrollWidth - innerWidth, canvas: !!c && c.width>0, gl, title: document.title,
        heap: performance.memory ? Math.round(performance.memory.usedJSHeapSize/1e6) : null,
        small: [...document.querySelectorAll('button,a,[role=button]')].filter(x=>x.offsetParent&&getComputedStyle(x).visibility!=='hidden').map(x=>x.getBoundingClientRect()).filter(q=>q.width>0&&(q.width<32||q.height<32)).length,
        btns: [...document.querySelectorAll('button')].filter(x=>x.offsetParent).length}})()`);
    await pg.screenshot({ path: `${SHOTS}/${sc.id}-home.png` });
    // смета, план, один лист — открываются ли
    const steps = [];
    for (const [bid, root] of [['estBtn', 'esApp'], ['planBtn', 'plApp']]) {
      try { if (await pg.locator('#' + bid).isVisible()) await pg.click('#' + bid, { timeout: 5000 }); else await pg.getByRole('button', { name: bid === 'estBtn' ? 'Смета' : 'План работ', exact: true }).click({ timeout: 5000 }); await pg.waitForTimeout(sc.cpu ? 4000 : 800);
        const ov = await ev(`document.documentElement.scrollWidth - innerWidth`);
        const ok = await ev(`(()=>{const e=document.getElementById('${root}');return !!e && !e.hidden && e.innerText.length})()`);
        if (!ok) PROBLEMS.push(`${sc.id}: ${root} не открылся`); if (ov > 1) PROBLEMS.push(`${sc.id}: ${root} прокрутка вбок ${ov}px`);
        if (root === 'esApp') { const h = await ev(`(document.querySelector('#esApp .fp-title p, #esApp p')||{}).textContent||''`); (global.EST = global.EST || {})[sc.id] = h; }
                steps.push(`${root}:${ok}${ov > 1 ? ' ПРОКРУТКА ВБОК ' + ov : ''}`);
        await pg.screenshot({ path: `${SHOTS}/${sc.id}-${root}.png` });
        await pg.keyboard.press('Escape'); await pg.waitForTimeout(400);
        if (!(await ev(`document.getElementById('${root}').hidden`))) { await pg.keyboard.press('Escape'); await pg.waitForTimeout(300); }
      } catch (e) { steps.push(`${root}: ОШИБКА ${String(e).slice(0, 120)}`); }
    }
    if (sc.id !== 'nowebgl') try { await pg.click('#drawBtn', { timeout: 5000 }); await pg.waitForTimeout(200); const checks = pg.locator('#drawMenu [data-tab="chk"]'); if (await checks.isVisible()) throw Error('Пункт «Проверки» виден в меню'); await checks.evaluate(button => button.click()); await pg.waitForTimeout(sc.cpu ? 3000 : 600);
      const n = await ev(`document.getElementById('sheetBody').innerText.length`); steps.push('Проверки:' + n);
      await pg.screenshot({ path: `${SHOTS}/${sc.id}-chk.png` }); await pg.keyboard.press('Escape');
    } catch (e) { steps.push('Проверки: ОШИБКА ' + String(e).slice(0, 120)); }
    // повторная загрузка — сохранённое состояние не ломает страницу
    await pg.reload(); await pg.waitForTimeout(sc.cpu ? 5000 : 1200);
    if (errs.filter(e => !/WebGL/.test(e)).length) PROBLEMS.push(`${sc.id}: ошибки ${errs.slice(0, 3)}`);
    if (r.over > 1) PROBLEMS.push(`${sc.id}: главная — прокрутка вбок ${r.over}px`);
    if (net.length) PROBLEMS.push(`${sc.id}: запросы в сеть ${net.slice(0, 3)}`);
    if (steps.some(s => /ОШИБКА/.test(s))) PROBLEMS.push(`${sc.id}: ${steps.filter(s => /ОШИБКА/.test(s)).map(s => s.slice(0, 80))}`);
    console.log(JSON.stringify({ id: sc.id, loadMs: tLoad, ...r, steps, net: [...new Set(net)].slice(0, 5), errs: [...new Set(errs)].slice(0, 8) }));
    await b.close();
  }
  // смета без 3D должна совпадать со сметой в 3D (ред. 90: раньше без 3D включался дренаж, +197 тыс.)
  if (global.EST && global.EST.nowebgl && global.EST.desktop1280 && global.EST.nowebgl !== global.EST.desktop1280) PROBLEMS.push(`смета без 3D «${global.EST.nowebgl}» ≠ в 3D «${global.EST.desktop1280}»`);
  fs.rmSync(S, { recursive: true, force: true });
  if (PROBLEMS.length) { console.log('\nПРОБЛЕМЫ:\n' + PROBLEMS.join('\n')); process.exitCode = 1; } else console.log('\nокружение: замечаний нет по проверенным пунктам');
})();
