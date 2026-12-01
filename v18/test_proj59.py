import asyncio, json
from playwright.async_api import async_playwright
# ред. 59: этапы Штукатурка/Перегородки/Потолки/Фасад, «Что купить», «Сделано» из 3D в план, «За минуту»
URL = 'http://127.0.0.1:8772/index.html'
async def main():
    async with async_playwright() as p:
        b = await p.chromium.launch(args=['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'])
        pg = await (await b.new_context(viewport={'width': 390, 'height': 844})).new_page(); errs = []; pg.on('pageerror', lambda e: errs.append(str(e)))
        await pg.goto(URL); await pg.wait_for_timeout(1500)
        ev = pg.evaluate
        names = await ev("[...document.querySelectorAll('#stSeg [data-stage]')].map(b=>b.dataset.stage).join(',')")
        assert names == 'fnd,walls,pie,open,vent,plast,floor,part,ceil,fin,out,fac,ready', names
        r = {}
        for st in ['plast', 'part', 'ceil', 'fac']:
            await ev(f"document.querySelector('#stSeg [data-stage=\"{st}\"]').click()"); await pg.wait_for_timeout(500)
            r[st] = await ev("[document.querySelectorAll('#pieDots button').length, document.getElementById('pieTxt').textContent.split(' · ')[0], !!document.getElementById('pieBuy') && !document.getElementById('pieBuy').hidden]")
        print(json.dumps(r, ensure_ascii=False))
        assert r['plast'][0] == 2 and r['part'][0] == 3 and r['ceil'][0] == 3 and r['fac'][0] == 2, r
        # «Что купить» на шаге фундамента
        await ev("document.querySelector('#stSeg [data-stage=\"fnd\"]').click()"); await pg.wait_for_timeout(500)
        assert await ev("document.getElementById('pieBuy').hidden"), 'на 1-м ряду ФБС покупать нечего — кнопки нет'
        await ev("document.querySelector('#pieDots [data-pie=\"2\"]').click()"); await pg.wait_for_timeout(500)
        await ev("document.getElementById('pieBuy').click()"); await pg.wait_for_timeout(400)
        buy = await ev("(()=>{const c=document.getElementById('buyCard'); return [!c.hidden, c.querySelectorAll('tr').length, c.textContent.includes('₽')]})()")
        print('buy', buy)
        assert buy[0] and buy[1] > 1 and buy[2], 'карточка покупок'
        await ev("document.getElementById('buyClose').click()"); await pg.wait_for_timeout(300)
        assert await ev("document.getElementById('buyCard').hidden"), 'карточка закрывается'
        # «Сделано» уходит в план и переживает перезагрузку
        await ev("document.getElementById('pieDone').click()"); await pg.wait_for_timeout(500)
        d1 = await ev("[document.getElementById('pieDone').getAttribute('aria-pressed'), document.querySelectorAll('#pieDots button.ok').length]")
        await pg.reload(); await pg.wait_for_timeout(1500)
        await ev("document.querySelector('#stSeg [data-stage=\"fnd\"]').click()"); await pg.wait_for_timeout(500)
        d2 = await ev("document.querySelectorAll('#pieDots button.ok').length")
        print('done', d1, d2)
        assert d1[0] == 'true' and d1[1] >= 1 and d2 >= 1, 'сделано сохраняется'
        # «За минуту» — шаги идут сами
        await ev("document.getElementById('stPlay').click()"); t0 = await ev("document.getElementById('pieTxt').textContent")
        await pg.wait_for_timeout(2500); t1 = await ev("document.getElementById('pieTxt').textContent")
        await ev("document.getElementById('stPlay').click()")
        print('play', t0[:30], '→', t1[:30])
        assert t0 != t1, 'проигрывание идёт'
        sw = await ev("document.documentElement.scrollWidth")
        assert sw <= 390, sw
        assert not errs, errs
        await b.close()
asyncio.run(main())
