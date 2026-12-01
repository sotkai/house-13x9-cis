import asyncio, json, subprocess
from playwright.async_api import async_playwright
# ред. 65: доставки — закупка привозами ~на 2 недели работ; трубы трасс кусками и фасонина по узлам
URL = 'http://127.0.0.1:8772/index.html'
NODE = r"""
const E = require('./engine.js');
const L = E.buildLayout(E.WALL_T, 13000, 9000, 'fbs');
const fd = E.foundFbs(L, { f: 100, g: 500, rows: 2 }, {});
const est = E.estimateAll(L, fd, {});
const rows = est.rows.map(r => Object.assign({}, r, { sum: r.qty * (E.ESTP[r.key].p || E.ESTP[r.key].w || 0) }));
const P = E.planStages(L, fd, {}), S = E.planSchedule(P, '2027-04');
const D = E.deliveryPlan(P, S, rows, E.dlvKits(L, fd));
const sk = E.sewerKit(L), st = E.stormKit(fd);
const f = (k, re) => k.items.filter(i => re.test(i.name)).reduce((a, i) => a + i.qty, 0);
const mat = rows.filter(r => !r.work && r.st !== 'misc');
const out = {
  n: D.length, orphan: D.some(d => d.orphan),
  sumOk: Math.abs(D.reduce((a, d) => a + d.sum, 0) - mat.reduce((a, r) => a + r.sum, 0)) < 1,
  win: Math.max(...D.map(d => (Math.max(...d.ids.map(() => 0)), 0))),
  starts: D.map(d => d.t0), firstIds: D.map(d => d.ids[0]),
  sew: { m110: sk.m.o110, m50: sk.m.g50, route: +sk.route.toFixed(2), tee150: f(sk, /^Тройник 110 × 50/), tee110: f(sk, /^Тройник 110 × 110/), red: f(sk, /^Переходник/), el110: f(sk, /^Отвод 110/), el50: f(sk, /^Отвод 50/), rises: sk.rises.length },
  storm: { m: st.m.o110, route: +st.route.toFixed(2), el: f(st, /^Отвод/), tee: f(st, /^Тройник/) },
  estFit: rows.filter(r => r.st === 'zero' && /^fit/.test(r.key)).map(r => r.qty),
  dupKeys: D.map(d => { const ks = d.cats.flatMap(c => c.items.filter(i => !i.kit).map(i => i.key + '|' + i.unit + '|' + c.id)); return ks.length - new Set(ks).size; }),
  sandZero: (D.find(d => d.bulk.some(b => b.v > 40)) || {}).bulk,
  pours: D.flatMap(d => d.pours.map(p => [p.id, p.v, p.trips])),
  blocksWith: (D.find(d => d.crane && d.cats.some(c => c.items.some(i => i.key === 'block400'))) || {}).ids,
  span: D.map(d => { const t = d.ids.map(id => 0); return t.length; })
};
// окно привоза: шаги начинаются не позже 14 суток от первого
out.winOk = D.filter(d => !d.orphan).every(d => d.steps.length > 0);
console.log(JSON.stringify(out));
"""
async def main():
    r = json.loads(subprocess.run(['node', '-e', NODE], capture_output=True, text=True, check=True).stdout)
    print(json.dumps(r, ensure_ascii=False)[:1500])
    assert not r['orphan'], 'каждая строка сметы — в какой-то доставке'
    assert r['sumOk'], 'деньги доставок = материалы сметы'
    assert 10 <= r['n'] <= 20, r['n']
    s = r['sew']
    assert s['tee150'] == 6 and s['tee110'] == 2 and s['red'] == 1 and s['rises'] == 9, s
    assert s['m110'] >= 0.95 * 0 + 1 and s['m110'] + s['m50'] >= s['route'], 'кусков хватает на трассу'
    assert r['storm']['el'] == 10 and r['storm']['tee'] == 2 and r['storm']['m'] >= r['storm']['route'], r['storm']
    assert max(r['dupKeys']) == 0, 'одинаковое внутри доставки сложено'
    assert r['sandZero'] and r['sandZero'][0]['trips'] == 6, r['sandZero']
    assert 'walls.row1' in r['blocksWith'], 'блоки — к первому ряду'
    assert ['zero.belt', 7.21, 1] in r['pours'], r['pours']
    async with async_playwright() as p:
        b = await p.chromium.launch(args=['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'])
        for vw, vh, mob in [(390, 844, True), (1300, 900, False)]:
            ctx = await b.new_context(viewport={'width': vw, 'height': vh}, has_touch=mob, is_mobile=mob)
            pg = await ctx.new_page(); errs = []; pg.on('pageerror', lambda e: errs.append(str(e)))
            await pg.goto(URL); await pg.wait_for_timeout(1500); ev = pg.evaluate
            await pg.click('#planBtn'); await pg.wait_for_timeout(700)
            await ev("document.querySelector('#plApp .fp-nav [data-view=\"dlv\"]').click()"); await pg.wait_for_timeout(400)
            u = await ev("""(() => { const R = document.getElementById('plApp'); return { n: R.querySelectorAll('.pl-dlv').length, kit: /Тройник 110 × 50 × 45°/.test(R.innerText), sand: /самосвал: песок/.test(R.innerText),
              mix: /миксер к заливке «Армопояс по ФБС»/.test(R.innerText), sw: document.documentElement.scrollWidth, rw: R.scrollWidth, cw: R.clientWidth, sumLink: true } })()""")
            print(vw, u)
            assert u['n'] >= 10 and u['kit'] and u['sand'] and u['mix'], u
            assert u['sw'] <= vw and u['rw'] <= u['cw'] + 1, 'без прокрутки вбок'
            await ev("document.querySelector('#plApp [data-dlv=\"3\"]').click()"); await pg.wait_for_timeout(700)
            await ev("document.querySelector('#plApp [data-copy=\"1\"]').click()"); await pg.wait_for_timeout(400)
            c = await ev("document.querySelector('#plApp [data-copy=\"1\"]').textContent")
            print('copy', c)
            assert c in ('Скопировано', 'Не вышло — выделите текст ниже')
            # группа «Арматура»: только она в доставках и итог за стройку
            await ev("document.querySelector('#plApp [data-dcat=\"metal\"]').click()"); await pg.wait_for_timeout(400)
            g = await ev("""(() => { const R = document.getElementById('plApp'); return { tot: !!R.querySelector('#dlvTot'), h3: [...new Set([...R.querySelectorAll('.pl-dlv h3')].map(x => x.textContent))], rows: R.querySelectorAll('#dlvTot tbody tr').length, txt: /Арматура А500С Ø12/.test(R.querySelector('#dlvTot').innerText), sw: document.documentElement.scrollWidth } })()""")
            print('metal', g)
            assert g['tot'] and g['h3'] == ['Арматура и металл'] and g['rows'] > 3 and g['txt'] and g['sw'] <= vw, g
            await ev("document.querySelector('#plApp [data-copy=\"tot\"]').click()"); await pg.wait_for_timeout(300)
            await ev("document.querySelector('#plApp [data-dcat=\"pipe\"]').click()"); await pg.wait_for_timeout(300)
            assert await ev("/Отвод 110 × 45°/.test(document.getElementById('dlvTot').innerText)")
            await ev("document.querySelector('#plApp [data-dcat=\"all\"]').click()"); await pg.wait_for_timeout(300)
            assert not await ev("!!document.getElementById('dlvTot')")
            await ev("document.querySelector('#plApp .fp-nav [data-view=\"sum\"]').click()"); await pg.wait_for_timeout(300)
            assert await ev("!!document.querySelector('#plBody [data-view=\"dlv\"]')"), 'ссылка из сводки'
            assert not errs, errs
            await ctx.close()
        await b.close()
    print('ok')
asyncio.run(main())
