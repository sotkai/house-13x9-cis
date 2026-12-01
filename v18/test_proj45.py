import asyncio, json
from playwright.async_api import async_playwright
# ред. 45: на этапе «Кровля» нажатие на доску в 3D — карточка: сечение, готовый размер, раскрой, как крепить, ссылки на листы
URL = 'http://127.0.0.1:8772/index.html'
DS = "[{k:'raft',x:25,s:0},{k:'raft',x:-675,s:1},{k:'hdr',i:0},{k:'joist',i:0},{k:'joist',i:30},{k:'jB',i:1},{k:'out',i:3},{k:'ml',id:'N'},{k:'ml',id:'LW'},{k:'pur',id:'V',i:1},{k:'pur',id:'S',i:3},{k:'purE'},{k:'post',i:1},{k:'lezh'},{k:'cl',w:'stud',i:1,n:8},{k:'gp',id:'BT'},{k:'gb',id:'P3',i:0,len:540},{k:'cb',x:25,s:1},{k:'bat',i:0,s:0,n:17}]"
async def stage(pg, st):
    # ред. 47: на телефоне этапы спрятаны за кнопкой #stPick
    if await pg.evaluate("(() => { const b = document.getElementById('stPick'); return !!b && b.offsetParent !== null && !document.getElementById('viewbar').classList.contains('st-open'); })()"):
        await pg.click('#stPick'); await pg.wait_for_timeout(150)
        if not await pg.evaluate("document.getElementById('viewbar').classList.contains('st-open')"): await pg.click('#stPick'); await pg.wait_for_timeout(300)  # ред. 57: из «Дома» кнопка сразу открывает фундамент
    await pg.click(f'#stSeg [data-stage="{st}"]')
async def main():
    async with async_playwright() as p:
        b = await p.chromium.launch(args=['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'])
        ctx = await b.new_context(viewport={'width': 390, 'height': 844}, has_touch=True, is_mobile=True)
        pg = await ctx.new_page(); errs = []; pg.on('pageerror', lambda e: errs.append(str(e)))
        await pg.goto(URL); await pg.wait_for_timeout(1500)
        ev = pg.evaluate; r = {}
        await stage(pg, 'pie'); await pg.wait_for_timeout(1500)
        # ред. 53: этап открывается с первого шага; каркас целиком — 7-й
        await pg.click('#pieDots [data-pie="6"]'); await pg.wait_for_timeout(1200)
        bad = await ev(f"({DS}).map(d => {{ try {{ const o = window.__part.info(d); return o && o.title && o.kv.length && o.join.length && !/undefined|NaN/.test(JSON.stringify(o)) ? null : JSON.stringify(d); }} catch (e) {{ return JSON.stringify(d) + ' ' + e.message; }} }}).filter(Boolean)")
        r['infoBad'] = bad
        pt = await ev("""() => { const c = document.getElementById('scene').getBoundingClientRect();
          for (let y = c.top + c.height * 0.25; y < c.top + c.height * 0.7; y += 9) for (let x = c.left + 20; x < c.right - 20; x += 9) {
            window.__part.pick(x, y); const s = window.__part.sel(); if (s) { const k = s.d.k; window.__part.clear(); if (k === 'raft') return [x, y]; } }
          return null; }""")
        r['found'] = bool(pt)
        await pg.touchscreen.tap(pt[0], pt[1]); await pg.wait_for_timeout(700)
        r['tap'] = await ev("({ k: window.__part.sel() && window.__part.sel().d.k, card: !document.getElementById('partCard').hidden, pie: document.getElementById('pieRow').hidden, t: document.getElementById('partCard').innerText })")
        t = r['tap'].pop('t'); r['cardText'] = [k for k in ['Стропило', 'Сечение', '50 × 200', 'Заготовка', 'Раскрой', 'Как ставить'] if k.lower() in t.lower()]
        r['fits'] = await ev("(() => { const q = document.getElementById('partCard').getBoundingClientRect(); return q.left >= 0 && q.right <= innerWidth && document.documentElement.scrollWidth <= innerWidth; })()")
        # повторное нажатие на ту же доску — снять выбор
        await pg.touchscreen.tap(pt[0], pt[1]); await pg.wait_for_timeout(600)
        r['untap'] = await ev("!window.__part.sel() && document.getElementById('partCard').hidden && !document.getElementById('pieRow').hidden")
        # «Раскрой» — лист кровли, вид «Раскрой», куски детали выделены
        await ev("window.__part.show({k:'ml', id:'S'})"); await pg.wait_for_timeout(300)
        await pg.click('#partCard [data-pl="0"]'); await pg.wait_for_timeout(1000)
        r['cut'] = await ev("document.querySelector('#roofApp .fp-nav [aria-pressed=\"true\"]').dataset.view + ' ' + document.querySelectorAll('#roofApp .ct-p.ct-hit').length")
        await pg.keyboard.press('Escape'); await pg.wait_for_timeout(400); await pg.keyboard.press('Escape'); await pg.wait_for_timeout(300)
        r['esc'] = await ev("document.getElementById('partCard').hidden")
        await ev("window.__part.show({k:'raft', x:25, s:0})"); await stage(pg, 'ready'); await pg.wait_for_timeout(700)
        r['stageOff'] = await ev("document.getElementById('partCard').hidden && !window.__part.sel()")
        print(json.dumps(r, ensure_ascii=False)); print('errors', errs)
        assert not bad and r['found'] and r['tap'] == {'k': 'raft', 'card': True, 'pie': True} and len(r['cardText']) == 6 and r['fits'] and r['untap']
        assert r['cut'] == 'cut 3' and r['esc'] and r['stageOff'] and not errs
        await b.close()
asyncio.run(main())
