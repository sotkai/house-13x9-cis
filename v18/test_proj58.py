import asyncio, json
from playwright.async_api import async_playwright
# ред. 58: этапы как на стройке — на каждом видно всё, что построено до него; «Отделка» после «Пола»
URL = 'http://127.0.0.1:8772/index.html'
async def main():
    async with async_playwright() as p:
        b = await p.chromium.launch(args=['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'])
        pg = await (await b.new_context(viewport={'width': 1300, 'height': 900})).new_page(); errs = []; pg.on('pageerror', lambda e: errs.append(str(e)))
        await pg.goto(URL); await pg.wait_for_timeout(1500)
        ev = pg.evaluate; r = {}
        for st in ['walls', 'pie', 'open', 'vent', 'floor', 'fin', 'out']:
            await pg.click(f'#stSeg [data-stage="{st}"]'); await pg.wait_for_timeout(500)
            first = await ev("window.__mats()")
            await ev("(()=>{const d=document.querySelectorAll('#pieDots button'); d[d.length-1].click()})()"); await pg.wait_for_timeout(500)
            r[st] = [first, await ev("window.__mats()"), await ev("document.getElementById('pieTxt').textContent.split(' · ')[0]")]
        print(json.dumps(r, ensure_ascii=False), errs)
        assert r['vent'][1]['nv'] > 0 and r['vent'][1]['ventG'] == 0, 'на «Вентиляции» — вентиляция обычная'
        for st in ['floor', 'fin']:
            assert r[st][0]['ventG'] > 0 and r[st][0]['nv'] == 0, f'{st}: вентиляция полупрозрачная'
        assert r['walls'][1]['roof'] == 0 and r['walls'][1]['roofG'] == 0, 'на коробке кровли нет'
        assert r['open'][0]['roof'] > 0 and r['out'][0]['roof'] > 0, 'на окнах и снаружи кровля уже стоит'
        for st in ['vent', 'floor', 'fin']:
            assert r[st][0]['roofG'] > 0 and r[st][0]['roof'] == 0, f'{st}: внутри — кровля прозрачная'
        assert r['floor'][1]['wallIn'] == 0 and r['fin'][0]['wallIn'] > 0 and r['out'][0]['wallIn'] > 0, 'перегородки ГКЛ — с «Отделки»'
        assert r['fin'][2].startswith('Межкомнатные') and r['open'][2].startswith('Входная'), 'двери — в конце отделки'
        assert not errs
        await b.close()
asyncio.run(main())
