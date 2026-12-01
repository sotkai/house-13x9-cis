import asyncio
from playwright.async_api import async_playwright
async def main():
    async with async_playwright() as p:
        b = await p.chromium.launch(args=['--disable-3d-apis', '--disable-webgl', '--disable-gpu'])
        ctx = await b.new_context(viewport={'width': 1280, 'height': 900})
        pg = await ctx.new_page()
        errs = []; pg.on('pageerror', lambda e: errs.append(str(e)))
        await pg.goto('http://127.0.0.1:8772/index.html'); await pg.wait_for_timeout(1500)
        print('nogl', await pg.evaluate("!!document.querySelector('.nogl')"), await pg.evaluate("document.querySelector('.nogl') && document.querySelector('.nogl').innerText.slice(0,300)"))
        await pg.screenshot(path='nogl.png')
        for i in range(12):
            await pg.evaluate(f"document.querySelectorAll('.nogl-grid button')[{i}].click()"); await pg.wait_for_timeout(500)
            opened = await pg.evaluate("[...document.querySelectorAll('.fp-app')].filter(a=>!a.hidden).map(a=>a.id)")
            print(i, opened)
            await pg.keyboard.press('Escape'); await pg.wait_for_timeout(300)
        # смета -> план и обратно, смена стены
        await pg.evaluate("document.querySelectorAll('.nogl-grid button')[1].click()"); await pg.wait_for_timeout(500)
        print('ms', await pg.evaluate("document.getElementById('msSubtitle').textContent"), 'no wall switch', await pg.evaluate("!document.querySelector('[data-wall]')"))
        await pg.keyboard.press('Escape'); await pg.wait_for_timeout(300)
        await pg.evaluate("document.querySelectorAll('.nogl-grid button')[3].click()"); await pg.wait_for_timeout(500)
        print('od', await pg.evaluate("document.querySelector('#odApp .fp-title p, #odApp header p') && document.querySelector('#odApp header').innerText.slice(0,200)"))
        print('errors', errs)
        assert not errs, f'ошибки страницы: {errs[:3]}'
        assert await pg.evaluate("!!document.querySelector('.nogl')"), 'нет страницы режима без 3D'
        await ctx.close(); await b.close()
asyncio.run(main())
