import asyncio, json, os
from playwright.async_api import async_playwright
# ревью ред. 37: две покупки цемента по 3000 ₽ в один день в разных магазинах — после переноса проекта обе на месте
async def main():
    async with async_playwright() as p:
        b = await p.chromium.launch(args=['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'])
        ctx = await b.new_context(viewport={'width': 1280, 'height': 900}, accept_downloads=True)
        pg = await ctx.new_page()
        errs = []; pg.on('pageerror', lambda e: errs.append(str(e)))
        await pg.goto('http://127.0.0.1:8772/index.html'); await pg.wait_for_timeout(1300)
        await pg.evaluate("localStorage.clear()"); await pg.reload(); await pg.wait_for_timeout(1300)
        await pg.click('#estBtn'); await pg.wait_for_timeout(600)
        await pg.click('#esApp .fp-nav [data-view="fact"]'); await pg.wait_for_timeout(400)
        for shop in ('Магазин 1', 'Магазин 2'):
            await pg.select_option('#efSt', 'zero'); await pg.select_option('#efK', 'mat')
            await pg.fill('#efT', 'Цемент М500'); await pg.fill('#efShop', shop); await pg.fill('#efS', '3000')
            await pg.click('#efAdd'); await pg.wait_for_timeout(400)
        f0 = await pg.evaluate("JSON.parse(localStorage.getItem('dom13x9:est:fact') || '[]')")
        print('before', len(f0), sum(x['s'] for x in f0), [x['shop'] for x in f0], 'ids differ', len(set(x['id'] for x in f0)) == len(f0))
        await pg.keyboard.press('Escape'); await pg.wait_for_timeout(300)
        await pg.click('#drawBtn'); await pg.wait_for_timeout(200)
        async with pg.expect_download() as dl:
            await pg.click('#projSave')
        d = await dl.value
        path = os.path.abspath('proj38.json'); await d.save_as(path)
        await pg.evaluate("localStorage.clear()"); await pg.reload(); await pg.wait_for_timeout(1300)
        await pg.set_input_files('#projFile', path); await pg.wait_for_timeout(3000)
        f1 = await pg.evaluate("JSON.parse(localStorage.getItem('dom13x9:est:fact') || '[]')")
        print('after load', len(f1), sum(x['s'] for x in f1), 'same ids', sorted(x['id'] for x in f1) == sorted(x['id'] for x in f0))
        await pg.set_input_files('#projFile', path); await pg.wait_for_timeout(3000)
        f2 = await pg.evaluate("JSON.parse(localStorage.getItem('dom13x9:est:fact') || '[]')")
        print('after again', len(f2), sum(x['s'] for x in f2))
        # файл с одинаковыми покупками без номеров и времени — обе остаются, повтор — тоже добавится (их не отличить)
        js = json.load(open(path, encoding='utf-8'))
        for x in js['est']['facts']: x.pop('id', None); x.pop('at', None)
        bad = os.path.abspath('proj38_noid.json'); json.dump(js, open(bad, 'w', encoding='utf-8'), ensure_ascii=False)
        await pg.evaluate("localStorage.clear()"); await pg.reload(); await pg.wait_for_timeout(1300)
        await pg.set_input_files('#projFile', bad); await pg.wait_for_timeout(3000)
        f3 = await pg.evaluate("JSON.parse(localStorage.getItem('dom13x9:est:fact') || '[]')")
        print('no ids', len(f3), sum(x['s'] for x in f3))
        print('errors', errs)
        assert not errs, f'ошибки страницы: {errs[:3]}'
        assert len(f1) == len(f0) == 2 and len(f2) == 2, f'загрузка проекта задвоила расходы: {len(f0)} → {len(f1)} → {len(f2)}'
        assert sorted(x['id'] for x in f1) == sorted(x['id'] for x in f0), 'после загрузки поменялись номера расходов'
        assert len(f3) == 2, f'файл без номеров: ожидалось 2 расхода, а {len(f3)}'
        await ctx.close(); await b.close()
asyncio.run(main())
