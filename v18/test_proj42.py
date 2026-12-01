import asyncio, json, re
from playwright.async_api import async_playwright
# ред. 42 → 49: прогоны свода — только пакет досок на гвоздях (клеёный брус убран): лист «Кровля», смета, план работ,
# подписи 3D; старый выбор «клеёный» в памяти браузера и в файле проекта не действует; свесы фронтонов — выпуски и вставки
URL = 'http://127.0.0.1:8772/index.html'
async def main():
    async with async_playwright() as p:
        b = await p.chromium.launch(args=['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'])
        ctx = await b.new_context(viewport={'width': 1300, 'height': 950}, accept_downloads=True)
        pg = await ctx.new_page()
        errs = []; pg.on('pageerror', lambda e: errs.append(str(e)))
        await pg.goto(URL); await pg.wait_for_timeout(500)
        await pg.evaluate("localStorage.setItem('dom13x9:pur', JSON.stringify('glu'))")
        await pg.reload(); await pg.wait_for_timeout(1500)
        ev = pg.evaluate
        async def esc(): await pg.keyboard.press('Escape'); await pg.wait_for_timeout(350)
        async def menu(sel): await pg.click('#drawBtn'); await pg.wait_for_timeout(150); await pg.click(f'#drawMenu {sel}'); await pg.wait_for_timeout(800)
        async def view(app, v): await ev(f"document.querySelector('#{app} .fp-nav [data-view=\"{v}\"]').click()"); await pg.wait_for_timeout(600)
        async def text(sel): return await ev(f"document.querySelector('{sel}').innerText")
        r = {}
        await menu('#roofBtn'); r['rpPur'] = await ev("!!document.querySelector('#rpPur')")
        await view('roofApp', 'rafters'); t = await text('#roofApp')
        r['capBoards'] = 'из досок 50×250 на гвоздях' in t; r['capOver'] = 'выпусках Мауэрлата и прогонов' in t
        await view('roofApp', 'calc'); t = await text('#roofApp')
        r['calcBoards'] = '3 доски 50×250 на гвоздях' in t and '4 доски 50×250 на гвоздях' in t; r['mlOut'] = 'Выпуск Мауэрлата за фронтон' in t
        r['glu'] = 'клеён' in t.lower()
        await view('roofApp', 'gables'); t = await text('#roofApp'); r['bridge'] = 'Мостик холода' in t and 'ПСУЛ' in t
        await view('roofApp', 'mat'); t = await text('#roofApp')
        r['matBoards'] = 'камерной сушки, нестроганая — прогоны свода' in t; r['glu'] = r['glu'] or 'клеён' in t.lower()
        await view('roofApp', 'cut'); t = await text('#roofApp'); r['cutIns'] = 'Вставка свеса фронтона' in t
        r['bad'] = re.findall(r'undefined|NaN|Infinity|\[object', t)
        await esc()
        await pg.click('#estBtn'); await pg.wait_for_timeout(900)
        await view('esApp', 'sum'); r['esPur'] = await ev("!!document.querySelector('#esPur')"); t = await text('#esApp')
        r['saveGlu'] = 'клеён' in t.lower()
        await view('esApp', 'roof'); t = await text('#esApp'); r['estDry'] = 'Доска камерной сушки' in t; r['estGlu'] = 'клеён' in t.lower()
        await view('esApp', 'walls'); t = await text('#esApp'); r['psul'] = 'ПСУЛ' in t and 'Фартук из оцинковки' in t
        await esc()
        await pg.click('#planBtn'); await pg.wait_for_timeout(900)
        t = await ev("document.querySelector('#plApp').textContent"); r['planBoards'] = 'сшить на земле' in t; r['planOver'] = 'выпуски лягут крайние стропила' in t; r['planGlu'] = 'клеён' in t.lower()
        await esc()
        await ev("document.querySelector('[data-stage=\"pie\"]').click()"); await pg.wait_for_timeout(1200)
        # ред. 53: этап открывается с первого шага; каркас целиком — 7-й
        await ev("document.querySelector('#pieDots [data-pie=\"6\"]').click()"); await pg.wait_for_timeout(1200)
        t = await ev("document.getElementById('labels').textContent"); r['lblBoards'] = 'пакета досок' in t; r['lblOver'] = 'Свес фронтона' in t
        await ev("document.querySelector('[data-stage=\"ready\"]').click()"); await pg.wait_for_timeout(600)
        print(json.dumps(r, ensure_ascii=False))
        assert not r['rpPur'] and not r['esPur'], 'выбора прогонов больше нет'
        assert r['capBoards'] and r['capOver'] and r['calcBoards'] and r['mlOut'] and r['matBoards'] and not r['glu'], 'кровля'
        assert r['cutIns'] and not r['bad'], 'раскрой'
        assert r['estDry'] and not r['estGlu'] and not r['saveGlu'] and r['psul'], 'смета'
        assert r['planBoards'] and r['planOver'] and not r['planGlu'] and r['lblBoards'] and r['lblOver'], 'план, 3D'
        assert r['bridge'], 'узел прогона: мостик холода'
        async with pg.expect_download() as dl:
            await pg.click('#drawBtn'); await pg.wait_for_timeout(150); await pg.click('#projSave')
        d = await dl.value; pth = await d.path(); data = json.loads(open(pth, encoding='utf-8').read())
        print('file', data.get('rev'), data.get('pur')); assert data['rev'] >= 49 and data['pur'] == 'boards'
        print('errors', errs)
        assert not errs
        await b.close()
asyncio.run(main())
