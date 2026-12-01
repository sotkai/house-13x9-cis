import asyncio
from playwright.async_api import async_playwright
async def main():
    async with async_playwright() as p:
        b = await p.chromium.launch(args=['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'])
        ctx = await b.new_context(viewport={'width': 1280, 'height': 900})
        pg = await ctx.new_page()
        errs = []; pg.on('pageerror', lambda e: errs.append(str(e)))
        await pg.goto('http://127.0.0.1:8772/index.html'); await pg.wait_for_timeout(1400)
        await pg.click('#drawBtn'); await pg.wait_for_timeout(150); await pg.click('#msBtn'); await pg.wait_for_timeout(700)
        await pg.evaluate("(() => { const b = [...document.querySelectorAll('#msApp [data-view=\"mat\"]')].find(x => x.offsetParent); if (b) b.click(); })()"); await pg.wait_for_timeout(700)
        t = await pg.evaluate("document.querySelector('#msTables').innerText"); i = t.find('Перемычки: нагрузка'); print(t[i:i+2300])
        await pg.keyboard.press('Escape'); await pg.wait_for_timeout(300)
        await pg.click('#drawBtn'); await pg.click('#drawMenu [data-tab="est"]'); await pg.wait_for_timeout(600)
        t = await pg.evaluate("document.getElementById('sheetBody').textContent"); i = t.find('2ПБ10-1'); print('--- est'); print(t[i-200:i+300]); i = t.find('Бетон верхнего пояса'); print(t[i:i+300])
        print('errors', errs)
        assert not errs, f'ошибки страницы: {errs[:3]}'
        assert i >= 0, 'в смете нет строки «Бетон верхнего пояса»'
        await ctx.close(); await b.close()
asyncio.run(main())
