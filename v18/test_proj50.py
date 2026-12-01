import asyncio, json, subprocess
from playwright.async_api import async_playwright
# ред. 50: смета без бытовых расходов бригады и с ценами 2026 по Калининграду; этапы «Окна» и «Снаружи» по шагам;
# демпферная лента только по каменным стенам, коллектор на стене котельной; одна стрелка на подводку тёплого пола
URL = 'http://127.0.0.1:8772/index.html'
JS = r"""
const E=require('./engine.js');const L=E.buildLayout(400,E.FOUND.W,E.FOUND.H,'fbs');const fd=E.foundFbs(L,{f:100,g:500,rows:2},{});
const e=E.estimateAll(L,fd,{});const k=x=>e.rows.filter(r=>r.key===x);
const man=L.sys.heat.ufh.man,bt=L.walls.find(w=>w.gkl&&w.dir==='x'&&Math.abs(w.y1-man.y0)<1);
console.log(JSON.stringify({toilet:k('toiletRent').length,power:k('tempPower').length,
 conc:E.ESTP.concB20.p,blk:E.ESTP.block400.p,bio:k('bioSt').length&&E.ESTP.bioSt.p,manWall:!!bt}));
"""
async def main():
    eng = json.loads(subprocess.run(['node', '-e', JS], capture_output=True, text=True, check=True).stdout)
    print('engine', eng)
    assert eng['toilet'] == 0 and eng['power'] == 0, 'туалет и временный щит убраны'
    assert eng['conc'] >= 8500 and eng['blk'] >= 9000 and eng['bio'] >= 180000, 'цены 2026'
    assert eng['manWall'], 'коллектор у перегородки ГКЛ — на стойках'
    async with async_playwright() as p:
        b = await p.chromium.launch(args=['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'])
        for w, h in [(1300, 900), (390, 844)]:
            ctx = await b.new_context(viewport={'width': w, 'height': h}, has_touch=w < 600)
            pg = await ctx.new_page(); errs = []; pg.on('pageerror', lambda e: errs.append(str(e)))
            await pg.goto(URL); await pg.wait_for_timeout(1500)
            ev = pg.evaluate
            r = {}
            for st, n in [('open', 4), ('vent', 5), ('part', 3), ('fin', 2), ('out', 7)]:
                for _ in range(2):  # ред. 57: из «Дома» кнопка сразу открывает фундамент, сетка — со второго нажатия
                    if w < 600 and not await pg.evaluate("document.getElementById('viewbar').classList.contains('st-open')"): await pg.click('#stPick'); await pg.wait_for_timeout(300)
                await pg.click(f'[data-stage="{st}"]'); await pg.wait_for_timeout(1200)
                r[st] = [await ev("document.getElementById('pieN').textContent")]
                for i in range(n):
                    await ev(f"document.querySelector('#pieDots [data-pie=\"{i}\"]').click()"); await pg.wait_for_timeout(600)
                    r[st].append(await ev("document.getElementById('pieTxt').textContent"))
                r[st + 'W'] = await ev("Math.max(document.getElementById('pieRow').getBoundingClientRect().right, document.getElementById('viewbar').getBoundingClientRect().right) <= innerWidth + 1")
            # ред. 53: подписи и размеры на этапе — одной кнопкой
            l0 = await ev("document.getElementById('labels').textContent.length")
            await pg.click('#pieLbl'); await pg.wait_for_timeout(700)
            r['lblOff'] = [await ev("document.getElementById('labels').textContent.trim().length"), await ev("document.getElementById('pieLbl').getAttribute('aria-pressed')")]
            await pg.click('#pieLbl'); await pg.wait_for_timeout(700)
            r['lblOn'] = await ev("document.getElementById('labels').textContent.length") == l0 and l0 > 0
            print(w, json.dumps(r, ensure_ascii=False), errs)
            assert r['lblOff'] == [0, 'false'] and r['lblOn'], 'кнопка подписей'
            assert r['open'][0] == '1 / 4' and r['out'][0] == '1 / 7', 'этапы открываются с первого шага'
            assert 'Окна' in r['open'][1] and 'Монтажный шов' in r['open'][2] and 'Входная дверь' in r['open'][4] and 'Каркас' in r['part'][1] and 'Межкомнатные' in r['fin'][2]  # ред. 58: двери — на «Отделке»
            assert not any('Дренаж' in s for s in r['out'][1:]) and 'Ливнёвка' in r['out'][3] and 'Отмостка' in r['out'][5] and 'Крыльцо' in r['out'][7]   # ред. 70: дренаж выключен
            assert r['vent'][0] == '1 / 5' and 'Рекуператор' in r['vent'][1] and 'Вентблок' in r['vent'][5], 'вентиляция по шагам'
            assert r['openW'] and r['outW'] and r['ventW'], 'не шире экрана'
            assert not errs, errs
            await ctx.close()
        await b.close()
    print('OK')
asyncio.run(main())
