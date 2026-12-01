import asyncio, json, re
from playwright.async_api import async_playwright
# ред. 43: перегородки только ГКЛ — переключателя нет; листы, смета, план работ, проверки, 3D и файл проекта — под ГКЛ;
# старое сохранение «блок» в браузере ничего не меняет
URL = 'http://127.0.0.1:8772/index.html'
async def main():
    async with async_playwright() as p:
        b = await p.chromium.launch(args=['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'])
        ctx = await b.new_context(viewport={'width': 1300, 'height': 950}, accept_downloads=True)
        await ctx.add_init_script("try { if (!sessionStorage.getItem('t43')) { localStorage.setItem('dom13x9:part', JSON.stringify('block')); sessionStorage.setItem('t43', '1'); } } catch (e) {}")
        pg = await ctx.new_page()
        errs = []; pg.on('pageerror', lambda e: errs.append(str(e)))
        await pg.goto(URL); await pg.wait_for_timeout(1500)
        ev = pg.evaluate
        async def esc(): await pg.keyboard.press('Escape'); await pg.wait_for_timeout(350)
        async def menu(sel): await pg.click('#drawBtn'); await pg.wait_for_timeout(150); await pg.click(f'#drawMenu {sel}'); await pg.wait_for_timeout(800)
        async def view(app, v): await ev(f"document.querySelector('#{app} .fp-nav [data-view=\"{v}\"]').click()"); await pg.wait_for_timeout(600)
        async def text(sel): return await ev(f"document.querySelector('{sel}').innerText")
        r = {}
        r['switch'] = await ev("!!document.querySelector('#partSeg, [data-part], #esPart')")
        await menu('#msBtn')
        r['navG'] = await ev("!!document.querySelector('#msApp .fp-nav [data-view=\"gkl\"]').offsetParent")
        await view('msApp', 'gkl'); r['msPlanG'] = 'План перегородок ГКЛ' in await text('#msCaption')
        await view('msApp', 'el'); r['gWalls'] = await ev("[...document.querySelectorAll('#msWall option')].filter(o => o.value.startsWith('G:')).length")
        r['msWalls'] = await ev("[...document.querySelectorAll('#msWall option')].filter(o => !o.value.startsWith('G:')).length")
        await view('msApp', 'mat'); t = await text('#msTables'); r['msRowsP'] = 'Ряды перегородок' in t; r['msGkl'] = 'каркасные ГКЛ' in t; r['ms100'] = '×100' in t
        await esc()
        await pg.click('#estBtn'); await pg.wait_for_timeout(900)
        await view('esApp', 'sum'); r['esPur'] = await ev("!!document.querySelector('#esPur')")
        await view('esApp', 'zero'); t = await text('#esApp'); r['estB75'] = 'Бетон В15' in t and 'Бетон В7,5' not in t; r['estStrip'] = 'полос' in t.lower() and 'перегород' in t.lower()
        await view('esApp', 'walls'); t = await text('#esApp'); r['est100'] = '600×300×100' in t or 'Кладка перегородок' in t
        await view('esApp', 'finish'); t = await text('#esApp'); r['estG'] = 'ГКЛ 12,5 мм' in t
        await esc()
        await pg.click('#planBtn'); await pg.wait_for_timeout(900)
        t = await ev("document.querySelector('#plApp').textContent"); r['planG'] = 'Опоры под верх перегородок ГКЛ' in t and 'Нарезать швы под перегородками' in t; r['plan100'] = 'Перегородки 100 мм' in t
        await esc()
        await menu('#fdBtn'); await view('fdApp', 'calc'); t = await text('#fdApp'); r['fdG'] = 'Перегородки ГКЛ на стяжке' in t; r['fdStrips'] = 'на полосах' in t
        await esc()
        await menu('#floorBtn'); await view('floorApp', 'schedule'); t = await text('#floorApp'); r['flCross'] = 'Переходы под перегородками' in t; r['flHoles'] = 'Отверстия в перегородках' in t
        await esc()
        await menu('[data-tab="part"]'); t = await text('#sheetBody'); r['sheetPart'] = 'Из чего' in t and 'На чём стоит' in t and 'Блок' not in t
        await menu('[data-tab="chk"]'); t = await text('#sheetBody'); r['chkG'] = 'Перегородки ГКЛ на стяжке' in t; r['chkStrip'] = 'Основание перегородок' in t
        await pg.click('#sheetClose'); await pg.wait_for_timeout(300)
        await ev("document.querySelector('[data-stage=\"fnd\"]').click()"); await pg.wait_for_timeout(1200)
        t = await ev("document.getElementById('labels').textContent"); r['lblPrep'] = 'Подбетонка В15' in t
        await ev("document.querySelector('[data-stage=\"walls\"]').click()"); await pg.wait_for_timeout(1200)
        t = await ev("document.getElementById('labels').textContent"); r['lblPart'] = 'Перегородки' in t
        await ev("document.querySelector('[data-stage=\"ready\"]').click()"); await pg.wait_for_timeout(600)
        print(json.dumps(r, ensure_ascii=False))
        assert not r['switch'], 'переключатель остался'
        assert r['navG'] and r['msPlanG'] and r['gWalls'] == 10 and r['msWalls'] == 6 and not r['msRowsP'] and r['msGkl'] and not r['ms100'], 'кладка'
        assert not r['esPur'] and r['estB75'] and not r['estStrip'] and not r['est100'] and r['estG'], 'смета'
        assert r['planG'] and not r['plan100'] and r['fdG'] and not r['fdStrips'] and r['flCross'] and not r['flHoles'], 'план, фундамент, тёплый пол'
        assert r['sheetPart'] and r['chkG'] and not r['chkStrip'] and r['lblPrep'] and not r['lblPart'], 'листы и 3D'
        # файл проекта — без настройки перегородок
        await pg.click('#drawBtn'); await pg.wait_for_timeout(150)
        async with pg.expect_download() as dl:
            await pg.click('#projSave')
        d = await dl.value; data = json.loads(open(await d.path(), encoding='utf-8').read())
        print('file', data.get('rev'), 'part' in data); assert data['rev'] >= 43 and 'part' not in data
        print('errors', errs)
        assert not errs
        await b.close()
asyncio.run(main())
