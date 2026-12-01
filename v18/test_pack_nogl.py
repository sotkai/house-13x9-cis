import asyncio, json
from playwright.async_api import async_playwright
async def main():
    async with async_playwright() as p:
        b = await p.chromium.launch(args=['--disable-3d-apis', '--disable-webgl', '--disable-gpu'])
        ctx = await b.new_context(viewport={'width': 1280, 'height': 900})
        await ctx.add_init_script("window.__prints = 0; window.print = () => { window.__prints++; };")
        pg = await ctx.new_page()
        errs = []; pg.on('pageerror', lambda e: errs.append(str(e)))
        await pg.goto('http://127.0.0.1:8772/index.html'); await pg.wait_for_timeout(1500)
        print('buttons', await pg.evaluate("[...document.querySelectorAll('.nogl-grid button')].map(b => b.textContent)"))
        await pg.evaluate("[...document.querySelectorAll('.nogl-grid button')].pop().click()"); await pg.wait_for_timeout(500)
        print('dialog', await pg.evaluate("!document.getElementById('pkDlg').hidden"), await pg.evaluate("document.getElementById('pkN').textContent"))
        await pg.click('#pkGo'); await pg.wait_for_timeout(2500)
        print('msg', await pg.evaluate("document.getElementById('pkMsg').textContent"), 'prints', await pg.evaluate("window.__prints"))
        pkI = await pg.evaluate("(() => { const p = document.getElementById('printPack'); return p && [p.children.length, !!p.querySelector('.pk-shot'), p.querySelector('.pk-stamp .m').textContent]; })()"); print('pack', pkI)
        await pg.emulate_media(media='print')
        await pg.pdf(path='pack_nogl.pdf', prefer_css_page_size=True, print_background=True)
        print('errors', errs)
        assert not errs, f'ошибки страницы: {errs[:3]}'
        pk = pkI and pkI[0]
        assert pk == 34 and await pg.evaluate('window.__prints') == 1, f'комплект без 3D: {pk} листов'
        await ctx.close(); await b.close()
asyncio.run(main())
