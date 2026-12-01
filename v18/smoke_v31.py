import asyncio, re, sys
from playwright.async_api import async_playwright
URL = 'http://127.0.0.1:8772/index.html'
BAD = [r'стена 500', r'500 мм стен', r'стены 500', r'ФБС 3', r'3 ряда', r'три ряда', r'Расчёты →', r'«Расчёты', r'Расчётах', r'Чертежи →', r'«Чертежи',
       r'Палец —', r'Мышь —', r'\bundefined\b', r'\bNaN\b', r'Infinity', r'\[object']
PAGES = ['fdBtn', 'msBtn', 'odBtn', 'roofBtn', 'stBtn', 'floorBtn', 'elBtn', 'lvBtn', 'wzBtn']
TABS = ['sec', 'site', 'est', 'mark', 'heat', 'vent', 'water', 'elec', 'smart', 'chk']
async def stage(pg, st):
    # ред. 47: на телефоне этапы спрятаны за кнопкой #stPick
    if await pg.evaluate("(() => { const b = document.getElementById('stPick'); return !!b && b.offsetParent !== null && !document.getElementById('viewbar').classList.contains('st-open'); })()"):
        await pg.click('#stPick'); await pg.wait_for_timeout(150)
        if not await pg.evaluate("document.getElementById('viewbar').classList.contains('st-open')"): await pg.click('#stPick'); await pg.wait_for_timeout(300)  # ред. 57: из «Дома» кнопка сразу открывает фундамент
    await pg.click(f'#stSeg [data-stage="{st}"]')
async def main():
    only = sys.argv[1] if len(sys.argv) > 1 else ''
    async with async_playwright() as p:
        b = await p.chromium.launch(args=['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'])
        errs, bad, probs = [], [], []
        for vw, vh in [(390, 844), (1280, 800)]:
            if only and only != str(vw): continue
            ctx = await b.new_context(viewport={'width': vw, 'height': vh}, has_touch=vw < 700, is_mobile=vw < 700)
            pg = await ctx.new_page()
            pg.on('pageerror', lambda e, vw=vw: errs.append(f'{vw} PAGEERROR {e}'))
            pg.on('console', lambda m, vw=vw: errs.append(f'{vw} console {m.text}') if m.type == 'error' and 'Failed to load resource' not in m.text else None)
            await pg.goto(URL); await pg.wait_for_timeout(1300)
            ev = pg.evaluate
            wide = "document.documentElement.scrollWidth <= innerWidth + 1"
            def audit(where, text):
                for pat in BAD:
                    for m in re.finditer(pat, text):
                        bad.append(f'{vw} {where}: «{text[max(0, m.start() - 50):m.end() + 30]}»')
            audit('home', await ev("document.querySelector('.top').innerText + document.getElementById('viewbar').innerText"))
            # ---- листы-чертежи: все виды ----
            for bid in PAGES:
                await pg.click('#drawBtn'); await pg.wait_for_timeout(150); await pg.click('#' + bid); await pg.wait_for_timeout(600)
                root = await ev(f"document.getElementById('{bid}').getAttribute('aria-controls')")
                views = await ev(f"[...new Set([...document.querySelectorAll('#{root} .fp-nav [data-view], #{root} .fp-toolbar [data-view], #{root} .fp-head [data-view]')].map(b => b.dataset.view))]")
                if not views: views = await ev(f"[...new Set([...document.querySelectorAll('#{root} [data-view]')].map(b => b.dataset.view))]")
                res = []
                for v in views:
                    ok = await ev(f"(() => {{ const b = [...document.querySelectorAll('#{root} [data-view=\"{v}\"]')].find(x => x.offsetParent); if (!b) return false; b.click(); return true; }})()")
                    await pg.wait_for_timeout(350)
                    txt = await ev(f"document.getElementById('{root}').innerText")
                    audit(f'{root}:{v}', txt)
                    res.append(f"{v}{'' if ok else '?'}{'' if await ev(wide) else '!OVERFLOW'}")
                    if not ok or not res[-1].endswith(v): probs.append(f'{vw} {root}:{v} {res[-1]}')
                print(vw, root, 'views', ' '.join(res), '|', await ev(f"(document.querySelector('#{root} .fp-title p') || {{}}).textContent || ''"))
                await pg.keyboard.press('Escape'); await pg.wait_for_timeout(250)
                if not await ev(f"document.getElementById('{root}').hidden"): print(vw, root, 'NOT CLOSED'); probs.append(f'{vw} {root} не закрылся по Escape'); await pg.keyboard.press('Escape'); await pg.wait_for_timeout(250)
            # ---- расчёты в листе ----
            for t in TABS:
                await pg.click('#drawBtn'); await pg.wait_for_timeout(150); await pg.click(f'#drawMenu [data-tab="{t}"]'); await pg.wait_for_timeout(450)
                title = await ev("document.getElementById('sheetTitle').textContent")
                txt = await ev("document.getElementById('sheetBody').innerText")
                audit(f'sheet:{t}', txt)
                print(vw, 'sheet', t, title, len(txt), 'chars', '' if await ev(wide) else '!OVERFLOW')
                await pg.keyboard.press('Escape'); await pg.wait_for_timeout(250)
            # ---- смета и план работ ----
            for bid, root in [('estBtn', 'esApp'), ('planBtn', 'plApp')]:
                await pg.click('#' + bid); await pg.wait_for_timeout(600)
                views = await ev(f"[...new Set([...document.querySelectorAll('#{root} .fp-nav [data-view]')].map(b => b.dataset.view))]")
                for v in views:
                    await ev(f"(() => {{ const b = [...document.querySelectorAll('#{root} .fp-nav [data-view=\"{v}\"]')].find(x => x.offsetParent) || document.querySelector('#{root} .fp-nav [data-view=\"{v}\"]'); if (b) b.click(); }})()")
                    await pg.wait_for_timeout(250)
                    audit(f'{root}:{v}', await ev(f"document.getElementById('{root}').innerText"))
                print(vw, root, 'views', len(views), '' if await ev(wide) else '!OVERFLOW')
                await pg.keyboard.press('Escape'); await pg.wait_for_timeout(250)
            # ---- этапы и пирог кровли ----
            for st in ['fnd', 'walls', 'pie', 'ready']:
                await stage(pg, st); await pg.wait_for_timeout(700)
                if st == 'pie':
                    n = 0
                    while not await ev("document.getElementById('pieNext').disabled") and n < 10:
                        await pg.click('#pieNext'); await pg.wait_for_timeout(350); n += 1
                    print(vw, 'pie steps', n + 1, await ev("document.getElementById('pieTxt').textContent"))
                    while not await ev("document.getElementById('piePrev').disabled"):
                        await pg.click('#piePrev'); await pg.wait_for_timeout(200)
            # кровля — только профнастил (ред. 44): слои от стропил до покрытия
            await stage(pg, 'pie'); await pg.wait_for_timeout(700)
            n = 0
            while not await ev("document.getElementById('pieNext').disabled") and n < 10:
                await pg.click('#pieNext'); await pg.wait_for_timeout(350); n += 1
            print(vw, 'prof pie steps', n + 1, await ev("document.getElementById('pieTxt').textContent"))
            await pg.screenshot(path=f'sm31_{vw}_prof_pie.png')
            await stage(pg, 'ready'); await pg.wait_for_timeout(500)
            # ---- комплект на печать ----
            await pg.click('#drawBtn'); await pg.click('#packBtn'); await pg.wait_for_timeout(600)
            print(vw, 'pack dialog', await ev("!!document.querySelector('dialog[open], .pk-dlg:not([hidden])')"))
            await pg.keyboard.press('Escape'); await pg.wait_for_timeout(300)
            # ---- клавиатура в меню ----
            await pg.click('#drawBtn'); await pg.wait_for_timeout(150)
            await pg.keyboard.press('ArrowDown'); await pg.keyboard.press('ArrowDown')
            print(vw, 'menu focus', await ev("document.activeElement.textContent"))
            await pg.keyboard.press('Escape'); await pg.wait_for_timeout(150)
            print(vw, 'menu closed', await ev("document.getElementById('drawMenu').hidden"), 'focus back', await ev("document.activeElement.id"))
            await ctx.close()
        print('errors:', errs or 'none')
        print('text issues:', len(bad))
        for x in bad[:60]: print('  ', x)
        for x in probs: print('  ПРОБЛЕМА', x)
        assert not errs, f'ошибки страницы: {errs[:5]}'
        assert not bad, f'запрещённые фразы в текстах: {len(bad)}, первая — {bad[:1]}'
        assert not probs, f'вид не открылся, прокрутка вбок или лист не закрылся: {probs[:5]}'
        await b.close()
asyncio.run(main())
