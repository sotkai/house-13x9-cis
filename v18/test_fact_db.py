import asyncio, json
from playwright.async_api import async_playwright
MOCK = open('mockdb.js', encoding='utf-8').read()
async def add(pg, st, kind, t, shop, sm):
    await pg.select_option('#efSt', st); await pg.select_option('#efK', kind)
    await pg.fill('#efT', t); await pg.fill('#efShop', shop); await pg.fill('#efS', sm)
    await pg.press('#efS', 'Enter'); await pg.wait_for_timeout(350)
async def main():
    async with async_playwright() as p:
        b = await p.chromium.launch(args=['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'])
        for mode in ['rw', 'ro', 'ro-known']:
            ctx = await b.new_context(viewport={'width': 1280, 'height': 900})
            await ctx.add_init_script(f"sessionStorage.getItem('mockmode') || sessionStorage.setItem('mockmode', '{mode}');" + MOCK)
            pg = await ctx.new_page()
            errs = []; pg.on('pageerror', lambda e: errs.append(str(e)))
            await pg.goto('http://127.0.0.1:8772/index.html'); await pg.wait_for_timeout(1300)
            await pg.click('#estBtn'); await pg.wait_for_timeout(500)
            await pg.click('#esApp .fp-nav [data-view="fact"]'); await pg.wait_for_timeout(300)
            await add(pg, 'zero', 'mat', 'Бетон В15 — 3 м³', 'РБУ', '19500')
            await add(pg, 'roof', 'work', 'Кровельщики, аванс', 'бригада', '50000')
            store = await pg.evaluate("JSON.parse(sessionStorage.getItem('mockdb')||'{}')")
            items = {k: v for k, v in store.items() if k.startswith('build/fact/items/')}
            rows = await pg.evaluate("document.querySelectorAll('#esApp .es-flist tbody tr').length")
            print(mode, 'db items', len(items), 'rows', rows, 'subs', await pg.evaluate("window.__colSubs"), 'bodies have id/loc:', any('id' in v or 'loc' in v for v in items.values()))
            print(mode, 'note', await pg.evaluate("[...document.querySelectorAll('#esBody .fp-muted')].pop().textContent"), '| pills', await pg.evaluate("document.querySelectorAll('#esApp .pill.loc').length"))
            # удалить первый
            fid = await pg.evaluate("(document.querySelector('#esApp [data-fdel]')||{}).dataset?.fdel || ''")
            if fid:
                await pg.evaluate(f"document.querySelector('#esApp [data-fdel=\"{fid}\"]').click()"); await pg.wait_for_timeout(150)
                await pg.evaluate(f"document.querySelector('#esApp [data-fdel=\"{fid}\"]').click()"); await pg.wait_for_timeout(300)
            store = await pg.evaluate("JSON.parse(sessionStorage.getItem('mockdb')||'{}')")
            print(mode, 'after delete db', len([k for k in store if k.startswith('build/fact/items/')]), 'rows', await pg.evaluate("document.querySelectorAll('#esApp .es-flist tbody tr').length"))
            # перезагрузка: из базы и из браузера
            await pg.reload(); await pg.wait_for_timeout(1300)
            await pg.click('#estBtn'); await pg.wait_for_timeout(500)
            await pg.click('#esApp .fp-nav [data-view="fact"]'); await pg.wait_for_timeout(300)
            print(mode, 'after reload rows', await pg.evaluate("document.querySelectorAll('#esApp .es-flist tbody tr').length"), 'side', await pg.evaluate("(document.getElementById('esSummary').innerText.match(/Потрачено[^\\n]*/)||[''])[0]"))
            # CSV через мок downloads
            await pg.click('#efCsv'); await pg.wait_for_timeout(300)
            sv = await pg.evaluate("window.__saved || null")
            print(mode, 'csv', sv and sv['filename'], sv and sv['data'][:120].replace('\r\n', ' | '))
            if mode == 'rw':
                # локальные расходы (внесены без базы) → кнопка переноса
                await pg.evaluate("localStorage.setItem('dom13x9:est:fact', JSON.stringify([...JSON.parse(localStorage.getItem('dom13x9:est:fact')||'[]'), {id:'lx1', d:'2026-10-01', st:'walls', kind:'mat', t:'Клей для блоков', shop:'Леруа', s: 4200, at:'2026-10-01T10:00:00Z', loc:true}]))")
                await pg.reload(); await pg.wait_for_timeout(1300)
                await pg.click('#estBtn'); await pg.wait_for_timeout(500)
                await pg.click('#esApp .fp-nav [data-view="fact"]'); await pg.wait_for_timeout(300)
                print(mode, 'local pill', await pg.evaluate("document.querySelectorAll('#esApp .pill.loc').length"), 'sync btn', await pg.evaluate("!!document.getElementById('efSync')"))
                await pg.screenshot(path='s18_fact_sync.png', full_page=False)
                await pg.click('#efSync'); await pg.wait_for_timeout(500)
                store = await pg.evaluate("JSON.parse(sessionStorage.getItem('mockdb')||'{}')")
                print(mode, 'after sync db', len([k for k in store if k.startswith('build/fact/items/')]), 'pills', await pg.evaluate("document.querySelectorAll('#esApp .pill.loc').length"), 'btn', await pg.evaluate("!!document.getElementById('efSync')"))
            print(mode, 'errors', errs)
            assert not errs, f'{mode}: ошибки страницы {errs[:3]}'
            assert sv and sv['filename'] == 'fakt-dom-13x9.csv' and 'Бетон В15' in sv['data'], f'{mode}: CSV расходов не выгрузился'
            await ctx.close()
        await b.close()
asyncio.run(main())
