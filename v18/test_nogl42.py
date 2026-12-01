import asyncio
from playwright.async_api import async_playwright
# ред. 42 → 49: без 3D — прогоны только из досок: в листе «Кровля» и в смете выбора нет, станция биоочистки и подбетонка — без выбора
async def main():
    async with async_playwright() as p:
        b = await p.chromium.launch(args=['--disable-3d-apis', '--disable-webgl', '--disable-gpu'])
        ctx = await b.new_context(viewport={'width': 1280, 'height': 900})
        pg = await ctx.new_page()
        errs = []; pg.on('pageerror', lambda e: errs.append(str(e)))
        await pg.goto('http://127.0.0.1:8772/index.html'); await pg.wait_for_timeout(1500)
        assert await pg.evaluate("!!document.querySelector('.nogl')")
        names = await pg.evaluate("[...document.querySelectorAll('.nogl-grid button')].map(b => b.textContent)")
        await pg.evaluate(f"document.querySelectorAll('.nogl-grid button')[{names.index('Кровля')}].click()"); await pg.wait_for_timeout(700)
        rp = await pg.evaluate("!!document.querySelector('#rpPur')")
        await pg.evaluate("document.querySelector('#roofApp .fp-nav [data-view=\"calc\"]').click()"); await pg.wait_for_timeout(500)
        calc = await pg.evaluate("document.querySelector('#rpTables').innerText")
        await pg.keyboard.press('Escape'); await pg.wait_for_timeout(300)
        await pg.evaluate(f"document.querySelectorAll('.nogl-grid button')[{names.index('Фундамент и пол')}].click()"); await pg.wait_for_timeout(700)
        base = await pg.evaluate("!!document.querySelector('#fdBase')")
        await pg.keyboard.press('Escape'); await pg.wait_for_timeout(300)
        await pg.evaluate(f"document.querySelectorAll('.nogl-grid button')[{names.index('Смета')}].click()"); await pg.wait_for_timeout(900)
        await pg.evaluate("document.querySelector('#esApp .fp-nav [data-view=\"sum\"]').click()"); await pg.wait_for_timeout(600)
        es = await pg.evaluate("!!document.querySelector('#esPur, #esSewer')")
        await pg.evaluate("document.querySelector('#esApp .fp-nav [data-view=\"out\"]').click()"); await pg.wait_for_timeout(600)
        t = await pg.evaluate("document.querySelector('#esApp').innerText")
        print('rpPur', rp, 'fdBase', base, 'es', es, 'boards', 'доски 50×250 на гвоздях' in calc, 'bio', 'Станция биоочистки' in t, 'septic', 'Септик' in t)
        assert not rp and not base and not es and 'доски 50×250 на гвоздях' in calc and 'клеён' not in calc.lower()
        assert 'Станция биоочистки' in t and 'Септик' not in t and 'поле фильтрации' not in t.lower()
        print('errors', errs); assert not errs
        await ctx.close(); await b.close()
asyncio.run(main())
