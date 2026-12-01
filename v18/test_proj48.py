import asyncio, json
from playwright.async_api import async_playwright
# ред. 48: сборка кровли по шагам, длины на складе и список в магазин, поиск по разделам
URL = 'http://127.0.0.1:8772/index.html'
async def stage(pg, st):
    if await pg.evaluate("(() => { const b = document.getElementById('stPick'); return !!b && b.offsetParent !== null && !document.getElementById('viewbar').classList.contains('st-open'); })()"):
        await pg.click('#stPick'); await pg.wait_for_timeout(150)
        if not await pg.evaluate("document.getElementById('viewbar').classList.contains('st-open')"): await pg.click('#stPick'); await pg.wait_for_timeout(300)  # ред. 57: из «Дома» кнопка сразу открывает фундамент
    await pg.click(f'#stSeg [data-stage="{st}"]')
async def main():
    async with async_playwright() as p:
        b = await p.chromium.launch(args=['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'])
        errs = []; r = {}
        ctx = await b.new_context(viewport={'width': 390, 'height': 844}, has_touch=True, is_mobile=True)
        pg = await ctx.new_page(); pg.on('pageerror', lambda e: errs.append(str(e)))
        ev = pg.evaluate
        await pg.goto(URL); await pg.wait_for_timeout(1500)
        await stage(pg, 'pie'); await pg.wait_for_timeout(1200)
        r['start'] = await ev("document.getElementById('pieN').textContent")
        # шаги сборки: детали добавляются по видам
        kinds = []
        for i in range(7):
            await ev(f"document.querySelector('[data-pie=\"{i}\"]').click()"); await pg.wait_for_timeout(500)
            kinds.append(await ev("(() => { const s = new Set(); window.__three && 0; for (const el of document.querySelectorAll('#labels .lb')) {} return document.getElementById('pieTxt').textContent; })()"))
        r['names'] = kinds
        await ev("document.querySelector('[data-pie=\"0\"]').click()"); await pg.wait_for_timeout(500)
        r['lbl0'] = await ev("[...document.querySelectorAll('#labels .lb .n')].filter(e => e.closest('.lb').style.visibility === 'visible').map(e => e.textContent)")
        r['prevOff'] = await ev("document.getElementById('piePrev').title.includes('Коробка')  // ред. 57: с первого шага — назад в «Коробку»")
        await ev("document.querySelector('[data-pie=\"4\"]').click()"); await pg.wait_for_timeout(500)
        r['lbl4'] = await ev("[...document.querySelectorAll('#labels .lb .n')].filter(e => e.closest('.lb').style.visibility === 'visible').map(e => e.textContent)")
        r['pick4'] = await ev("window.__part.info({k:'raft', x:25, s:0}) ? 1 : 0")
        r['meta'] = await ev("(() => { const m = document.querySelector('.pie-meta'); return m.getBoundingClientRect().height; })()")
        # раскрой: длины на складе и список
        await pg.click('#drawBtn'); await pg.wait_for_timeout(150)
        await ev("(() => { const q = document.getElementById('drawQ'); q.value = 'водосток'; q.dispatchEvent(new Event('input')); })()")
        r['search'] = await ev("[...document.querySelectorAll('#drawMenu .mg button')].filter(b => b.offsetParent).map(b => b.textContent.trim())")
        await ev("(() => { const q = document.getElementById('drawQ'); q.value = 'смета'; q.dispatchEvent(new Event('input')); })()")
        r['search2'] = await ev("[...document.querySelectorAll('#drawMenu .mg button')].filter(b => b.offsetParent).map(b => b.textContent.trim())")
        await ev("(() => { const q = document.getElementById('drawQ'); q.value = 'щщщ'; q.dispatchEvent(new Event('input')); })()")
        r['none'] = await ev("!document.getElementById('drawNone').hidden")
        await ev("(() => { const q = document.getElementById('drawQ'); q.value = 'стропила'; q.dispatchEvent(new Event('input')); })()")
        await pg.focus('#drawQ'); await pg.keyboard.press('Enter'); await pg.wait_for_timeout(800)
        r['opened'] = await ev("!document.getElementById('roofApp').hidden")
        await ev("document.querySelector('#roofApp .fp-nav [data-view=\"cut\"]').click()"); await pg.wait_for_timeout(500)
        tot = lambda: ev("(() => { const t = [...document.querySelectorAll('#rpTables tr')].find(tr => tr.textContent.includes('Всего')); return t ? t.innerText.replace(/\\s+/g, ' ') : ''; })()")
        r['std'] = await tot()
        await ev("document.querySelector('[data-stock=\"s6\"]').click()"); await pg.wait_for_timeout(300)
        r['s6'] = await tot(); r['s6p'] = await ev("document.querySelector('[data-stock=\"s6\"]').getAttribute('aria-pressed')")
        await ev("document.querySelector('[data-stock=\"any\"]').click()"); await pg.wait_for_timeout(300)
        r['any'] = await tot()
        r['purRow'] = await ev("document.getElementById('rpTables').innerText.includes('камерной сушки')")
        await ev("document.getElementById('ctCopy').click()"); await pg.wait_for_timeout(400)
        r['copy'] = await ev("document.getElementById('ctCopy').textContent + ' | ' + (document.getElementById('ctShop').hidden ? '' : document.getElementById('ctShop').textContent.split('\\n')[0])")
        r['wide'] = await ev("document.documentElement.scrollWidth <= innerWidth + 1")
        print(json.dumps(r, ensure_ascii=False))
        assert r['start'] == '1 / 13' and r['prevOff'] is True and r['names'][0].startswith('Сборка 1 из 7 · Мауэрлат') and r['names'][6].startswith('Стропила'), 'шаги'
        assert 'Мауэрлат' in r['lbl0'] and 'Стропила' not in r['lbl0'] and 'Стропила' in r['lbl4'] and r['pick4'] and r['meta'] < 30, 'сборка'
        assert r['search'] == ['Кровля и разрезы'] and r['search2'] == ['Смета'] and r['none'] and r['opened'], 'поиск'
        assert r['std'] and r['s6'] and r['any'] and r['std'] != r['s6'] and r['s6p'] == 'true' and r['purRow'] and r['copy'] and r['wide'], 'закупка'
        print('errors', errs); assert not errs
        await b.close()
asyncio.run(main())
