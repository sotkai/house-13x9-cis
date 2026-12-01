import asyncio
from playwright.async_api import async_playwright
async def main():
    async with async_playwright() as p:
        b = await p.chromium.launch(args=['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'])
        ctx = await b.new_context(viewport={'width': 1280, 'height': 860})
        pg = await ctx.new_page()
        errs = []; pg.on('pageerror', lambda e: errs.append(str(e)))
        await pg.goto('http://127.0.0.1:8772/index.html'); await pg.wait_for_timeout(1300)
        await pg.click('#drawBtn'); await pg.click('#drawMenu [data-tab="chk"]'); await pg.wait_for_timeout(500)
        rows = await pg.evaluate("[...document.querySelectorAll('#sheetBody .chk li')].map(l => l.className + ' | ' + l.innerText.replace(/\\s+/g, ' ').slice(0, 140))")
        for r in rows: print(r)
        await pg.keyboard.press('Escape'); await pg.wait_for_timeout(200)
        await pg.click('#drawBtn'); await pg.click('#drawMenu [data-tab="mark"]'); await pg.wait_for_timeout(500)
        txt = await pg.evaluate("[...document.querySelectorAll('#sheetBody tr')].map(t => t.innerText.replace(/\\s+/g, ' ')).filter(t => /стиральн|сушильн/i.test(t)).join('\\n')")
        print(txt)
        print('errors', errs)
        assert not errs, f'ошибки страницы: {errs[:3]}'
        assert rows and not [r for r in rows if r.startswith('bad')], 'в «Проверках» есть «не проходит» при настройках по умолчанию: ' + str([r for r in rows if r.startswith('bad')][:3])
        # ред. 90: строк про стиральную/сушильную машину в таблицах «Разметки» больше нет (было пусто и в ред. 89) — эта часть только печатает
        await ctx.close(); await b.close()
asyncio.run(main())
