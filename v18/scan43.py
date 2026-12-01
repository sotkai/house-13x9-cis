import asyncio, re, sys
from playwright.async_api import async_playwright
# ред. 43: все листы и все виды приложений — нет undefined/NaN/[object и следов блочных перегородок
BAD = re.compile(r'undefined|NaN|Infinity|\[object|\$\{|[Бб]лок 100|перегородк[аиу] 100|олос[аыу]? под перегородк|олос под перегородк|тверстия в перегородках|Ряды перегородок|блочн|снование перегородок|600×300×100|600 × 300 × 100|ладка перегородок|Сравнить →|в перегородке — одна')
async def main():
    async with async_playwright() as p:
        b = await p.chromium.launch(args=['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'])
        for mode in ['gkl']:
            ctx = await b.new_context(viewport={'width': 1300, 'height': 950})
            pg = await ctx.new_page()
            errs = []; pg.on('pageerror', lambda e: errs.append(str(e)))
            await pg.goto('http://127.0.0.1:8772/index.html'); await pg.wait_for_timeout(1500)
            body = await pg.evaluate("document.body.innerText + (document.querySelector('#partSeg, [data-part], #esPart') ? ' ЕСТЬ ПЕРЕКЛЮЧАТЕЛЬ' : '')")
            issues0 = [m.group(0) for m in BAD.finditer(body)] + (['ЕСТЬ ПЕРЕКЛЮЧАТЕЛЬ'] if 'ЕСТЬ ПЕРЕКЛЮЧАТЕЛЬ' in body else [])
            tabs = await pg.evaluate("[...document.querySelectorAll('#drawMenu [data-tab]')].map(b => b.dataset.tab)")
            issues = [('home', i) for i in issues0]
            for t in tabs:
                await pg.evaluate(f"document.querySelector('#drawMenu [data-tab=\"{t}\"]').click()"); await pg.wait_for_timeout(500)
                txt = await pg.evaluate("document.querySelector('#sheetBody').innerText")
                for m in BAD.finditer(txt): issues.append((t, txt[max(0, m.start() - 60):m.end() + 30].replace('\n', ' ')))
            await pg.evaluate("document.getElementById('sheetClose').click()"); await pg.wait_for_timeout(300)
            apps = await pg.evaluate("[...document.querySelectorAll('#drawMenu [aria-controls]')].map(b => [b.id, b.getAttribute('aria-controls')]).filter(([id]) => id)")
            apps += [['estBtn', 'esApp'], ['planBtn', 'plApp']]
            nv = 0
            for bid, aid in apps:
                if bid in ('estBtn', 'planBtn'): await pg.click('#' + bid)
                else: await pg.evaluate(f"document.getElementById('{bid}').click()")
                await pg.wait_for_timeout(700)
                views = await pg.evaluate(f"[...document.querySelectorAll('#{aid} .fp-nav [data-view]')].filter(b => !b.hidden).map(b => b.dataset.view)")
                for v in views:
                    await pg.evaluate(f"document.querySelector('#{aid} .fp-nav [data-view=\"{v}\"]').click()"); await pg.wait_for_timeout(350); nv += 1
                    txt = await pg.evaluate(f"document.getElementById('{aid}').innerText")
                    for m in BAD.finditer(txt): issues.append((aid + ':' + v, txt[max(0, m.start() - 60):m.end() + 30].replace('\n', ' ')))
                    if aid == 'msApp' and v == 'el':
                        opts = await pg.evaluate("[...document.querySelectorAll('#msWall option')].map(o => o.value)")
                        for o in opts:
                            await pg.select_option('#msWall', o); await pg.wait_for_timeout(150)
                            txt = await pg.evaluate("document.getElementById('msApp').innerText + document.getElementById('msSvg').innerHTML")
                            for m in BAD.finditer(txt): issues.append(('ms:el:' + o, txt[max(0, m.start() - 60):m.end() + 30].replace('\n', ' ')))
                await pg.keyboard.press('Escape'); await pg.wait_for_timeout(300)
            print(mode, 'tabs', len(tabs), 'app views', nv, 'issues', len(issues))
            for i in issues[:12]: print('  ', i)
            print(mode, 'errors', errs[:5])
            assert not issues, f'{mode}: запрещённые фразы ({len(issues)}), первая — {issues[0]}'
            assert not errs, f'{mode}: ошибки страницы {errs[:3]}'
            assert nv > 50, f'{mode}: обошли только {nv} видов — меню изменилось?'
            await ctx.close()
        await b.close()
asyncio.run(main())
