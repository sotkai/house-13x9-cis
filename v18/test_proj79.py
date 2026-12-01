import asyncio, json
from playwright.async_api import async_playwright
# ред. 79: провода 3D-щита проложены заново — проверка геометрии: у каждого провода оба конца, ни одного касания, ни одного прохода сквозь аппарат
URL = 'http://127.0.0.1:8772/index.html'
GET = "(()=>{const c=window.__p3dElChk;return {fails:c.fails,wires:c.wires,cables:c.cables,nh:c.hits.length,ni:c.inside.length,hits:c.hits.slice(0,3),inside:c.inside.slice(0,3)};})()"
async def main():
    async with async_playwright() as p:
        b = await p.chromium.launch(args=['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'])
        pg = await b.new_page(viewport={'width': 1400, 'height': 900}); errs = []; pg.on('pageerror', lambda e: errs.append(str(e)))
        await pg.goto(URL); await pg.wait_for_timeout(1500)
        await pg.evaluate("window.__el.open()"); await pg.click('#elApp [data-view="d3"]'); await pg.wait_for_timeout(1500)
        r = {'gen': await pg.evaluate(GET)}
        await pg.get_by_role('button', name='Без генератора').click(); await pg.wait_for_timeout(2000)
        if await pg.evaluate("document.querySelector('#elApp [data-view=\"d3\"]').getAttribute('aria-pressed')") != 'true':
            await pg.click('#elApp [data-view="d3"]'); await pg.wait_for_timeout(1500)
        r['nogen'] = await pg.evaluate(GET)
        await pg.get_by_role('button', name='С генератором').click(); await pg.wait_for_timeout(1000)
        await pg.evaluate("window.__lv && window.__lv.open && window.__lv.open()"); await pg.wait_for_timeout(500)
        print(json.dumps(r, ensure_ascii=False))
        for k, v in r.items():
            assert not v['fails'], (k, v['fails'])
            assert v['nh'] == 0, (k, v['hits'])
            assert v['ni'] == 0, (k, v['inside'])
            assert v['wires'] > 50 and v['cables'] > 20, k
        assert r['gen']['wires'] > r['nogen']['wires']
        assert not errs, errs
        await b.close()
    print('ok')
asyncio.run(main())
