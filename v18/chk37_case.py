import asyncio
from playwright.async_api import async_playwright
async def main():
    async with async_playwright() as p:
        b = await p.chromium.launch(args=['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'])
        ctx = await b.new_context(viewport={'width': 1280, 'height': 860})
        pg = await ctx.new_page()
        errs = []; pg.on('pageerror', lambda e: errs.append(str(e)))
        await pg.goto('http://127.0.0.1:8772/index.html'); await pg.wait_for_timeout(1000)
        await pg.evaluate("""localStorage.setItem('dom13x9:sec', JSON.stringify({ f: 100, g: 800 })); localStorage.setItem('dom13x9:fd', JSON.stringify({ soil: 'sandM', pad: 'none', inner: 300, base: 'prep', drain: false }));""")
        await pg.reload(); await pg.wait_for_timeout(1300)
        await pg.click('#drawBtn'); await pg.click('#drawMenu [data-tab="chk"]'); await pg.wait_for_timeout(500)
        rows = await pg.evaluate("[...document.querySelectorAll('#sheetBody .chk li')].map(l => l.className + ' | ' + l.innerText.replace(/\\s+/g, ' ').slice(0, 200)).filter(t => /Проходы|Фундамент\\./.test(t))")
        for r in rows: print(r)
        summ = await pg.evaluate("document.querySelector('#sheetBody p') ? document.querySelector('#sheetBody p').innerText : ''")
        print('summary:', summ)
        await pg.keyboard.press('Escape'); await pg.wait_for_timeout(200)
        await pg.click('#drawBtn'); await pg.click('#drawMenu [data-tab="sec"]'); await pg.wait_for_timeout(500)
        t = await pg.evaluate("document.querySelector('#sheetBody').innerText")
        i = t.find('Проходы'); print(t[i:i+900])
        await pg.evaluate("localStorage.removeItem('dom13x9:sec'); localStorage.removeItem('dom13x9:fd')")
        print('errors', errs)
        assert not errs, f'ошибки страницы: {errs[:3]}'
        # песок, подушки нет, земля −0,800: К1 ниже подошвы — проверка ОБЯЗАНА это поймать
        assert any(r.startswith('bad') and 'К1' in r for r in rows), 'лист «Проверки» не заметил К1 ниже подошвы ФБС'
        assert '1 — не проходит' in summ, f'в сводке ожидалось ровно одно «не проходит»: {summ}'
        await ctx.close(); await b.close()
asyncio.run(main())
