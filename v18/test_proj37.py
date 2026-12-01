import asyncio, json, os
from playwright.async_api import async_playwright
# перенос проекта: сохранить в файл → очистить браузер → загрузить из файла → всё на месте
async def main():
    async with async_playwright() as p:
        b = await p.chromium.launch(args=['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'])
        ctx = await b.new_context(viewport={'width': 1280, 'height': 900}, accept_downloads=True)
        pg = await ctx.new_page()
        errs = []; pg.on('pageerror', lambda e: errs.append(str(e)))
        await pg.goto('http://127.0.0.1:8772/index.html'); await pg.wait_for_timeout(1300)
        await pg.evaluate("localStorage.clear()"); await pg.reload(); await pg.wait_for_timeout(1300)
        # расход в смете
        await pg.click('#estBtn'); await pg.wait_for_timeout(600)
        await pg.click('#esApp .fp-nav [data-view="fact"]'); await pg.wait_for_timeout(400)
        await pg.select_option('#efSt', 'zero'); await pg.select_option('#efK', 'mat')
        await pg.fill('#efT', 'Бетон В15 — 6 м³'); await pg.fill('#efShop', 'РБУ'); await pg.fill('#efS', '33000')
        await pg.click('#efAdd'); await pg.wait_for_timeout(400)
        await pg.keyboard.press('Escape'); await pg.wait_for_timeout(300)
        # отметка в плане и высота пола над землёй — прямо в хранилище, как их пишут листы
        await pg.evaluate("""(() => { const p = JSON.parse(localStorage.getItem('dom13x9:plan') || '{"done":{},"start":""}'); p.done['zero.belt'] = '2027-05-02'; p.start = '2027-04'; localStorage.setItem('dom13x9:plan', JSON.stringify(p));
          localStorage.setItem('dom13x9:sec', JSON.stringify({ f: 120, g: 650 })); })()""")
        await pg.reload(); await pg.wait_for_timeout(1300)
        # сохранить проект
        await pg.click('#drawBtn'); await pg.wait_for_timeout(200)
        async with pg.expect_download() as dl:
            await pg.click('#projSave')
        d = await dl.value
        path = os.path.abspath('proj37.json'); await d.save_as(path)
        js = json.load(open(path, encoding='utf-8'))
        print('saved', d.suggested_filename, 'keys', sorted(js.keys()), 'facts', len(js['est']['facts']), 'done', js['plan']['done'], 'sec', js['sec'])
        print('toast', await pg.evaluate("(document.getElementById('projToast') || {}).textContent"))
        # чистый браузер
        await pg.evaluate("localStorage.clear()"); await pg.reload(); await pg.wait_for_timeout(1300)
        print('after clear', await pg.evaluate("[localStorage.getItem('dom13x9:est:fact'), localStorage.getItem('dom13x9:plan'), localStorage.getItem('dom13x9:sec')]"))
        # загрузить: неправильный файл
        bad = os.path.abspath('proj37_bad.json'); open(bad, 'w').write('{"app":"other"}')
        await pg.set_input_files('#projFile', bad); await pg.wait_for_timeout(500)
        print('bad toast', await pg.evaluate("(document.getElementById('projToast') || {}).textContent"))
        # загрузить свой
        await pg.set_input_files('#projFile', path); await pg.wait_for_timeout(600)
        print('toast', await pg.evaluate("(document.getElementById('projToast') || {}).textContent"))
        await pg.wait_for_timeout(2500)
        print('after load', await pg.evaluate("[JSON.parse(localStorage.getItem('dom13x9:est:fact') || '[]').length, localStorage.getItem('dom13x9:plan'), localStorage.getItem('dom13x9:sec')]"))
        # повторная загрузка того же файла — без дублей
        await pg.set_input_files('#projFile', path); await pg.wait_for_timeout(600)
        print('again toast', await pg.evaluate("(document.getElementById('projToast') || {}).textContent"))
        await pg.wait_for_timeout(2500)
        print('after again', await pg.evaluate("JSON.parse(localStorage.getItem('dom13x9:est:fact') || '[]').length"))
        print('errors', errs)
        assert not errs, f'ошибки страницы: {errs[:3]}'
        al = await pg.evaluate("[JSON.parse(localStorage.getItem('dom13x9:est:fact') || '[]').length, JSON.parse(localStorage.getItem('dom13x9:sec') || '{}').g]")
        assert al == [1, 650], f'после загрузки файла проекта ожидались 1 расход и цоколь 650, а {al}'
        await ctx.close(); await b.close()
asyncio.run(main())
