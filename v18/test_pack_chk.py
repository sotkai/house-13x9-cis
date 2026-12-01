import asyncio
from playwright.async_api import async_playwright
async def main():
    async with async_playwright() as p:
        b = await p.chromium.launch(args=['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'])
        ctx = await b.new_context(viewport={'width': 1280, 'height': 900})
        pg = await ctx.new_page()
        errs = []; pg.on('pageerror', lambda e: errs.append(str(e)))
        await pg.goto('http://127.0.0.1:8772/index.html'); await pg.wait_for_timeout(1400)
        await pg.click('#drawBtn'); await pg.wait_for_timeout(200)
        await pg.click('#drawMenu [data-tab="chk"]'); await pg.wait_for_timeout(400)
        print('pack link', await pg.evaluate("!!document.querySelector('#sheetBody [data-pack]')"))
        await pg.click('#sheetBody [data-pack]'); await pg.wait_for_timeout(500)
        print('dialog open', await pg.evaluate("!document.getElementById('pkDlg').hidden"))
        await pg.keyboard.press('Escape'); await pg.wait_for_timeout(300)
        print('dialog closed', await pg.evaluate("document.getElementById('pkDlg').hidden"), 'sheet still open', await pg.evaluate("!document.getElementById('sheet').hidden"), 'focus back', await pg.evaluate("document.activeElement && document.activeElement.dataset.pack"))
        # клик по фону закрывает
        await pg.click('#sheetBody [data-pack]'); await pg.wait_for_timeout(400)
        await pg.mouse.click(10, 880); await pg.wait_for_timeout(300)
        print('closed by backdrop', await pg.evaluate("document.getElementById('pkDlg').hidden"))
        # «Только паспорт» → 1 лист
        await pg.click('#sheetBody [data-pack]'); await pg.wait_for_timeout(400)
        await pg.click('[data-pk-all="0"]'); await pg.wait_for_timeout(100)
        print('only passport', await pg.evaluate("document.getElementById('pkN').textContent"))
        await pg.click('[data-pk-all="1"]'); await pg.wait_for_timeout(100)
        print('all', await pg.evaluate("document.getElementById('pkN').textContent"))
        await pg.reload(); await pg.wait_for_timeout(1400)
        await pg.click('#drawBtn'); await pg.click('#packBtn'); await pg.wait_for_timeout(400)
        print('remembered all', await pg.evaluate("document.getElementById('pkN').textContent"))
        print('errors', errs)
        assert not errs, f'ошибки страницы: {errs[:3]}'
        assert (await pg.evaluate("document.getElementById('pkN').textContent")).startswith('45 '), 'выбор «все листы» не запомнился'
        await ctx.close(); await b.close()
asyncio.run(main())
