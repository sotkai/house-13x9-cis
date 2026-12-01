import subprocess, json, os, asyncio
# ред. 89: обвязка котельной в 3D — одна модель труб и арматуры (boilerPipes): стыки, пересечения, позиции таблицы, карточки по нажатию
r = subprocess.run(['node', 'chk_bp89.js'], capture_output=True, text=True)
print(r.stderr.strip()[:300]); d = json.loads(r.stdout)
print({k: d[k] for k in ('pipes', 'items', 'eqs', 'traces', 'len')})
assert d['fails'] == [] and d['clash'] == [], (d['fails'], d['clash'])
want = [f'1.{i}' for i in range(1, 11)] + [f'2.{i}' for i in range(1, 13)] + [f'3.{i}' for i in range(1, 11)]
assert d['pos'] == want, d['pos']
assert d['pipes'] >= 55 and d['items'] >= 60 and 8 < d['len']['water'] < 11 and 7.5 < d['len']['heat'] < 10, d['len']
print('model ok')
URL = 'http://127.0.0.1:8772/index.html'
async def main():
    from playwright.async_api import async_playwright
    async with async_playwright() as p:
        b = await p.chromium.launch(args=['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'])
        pg = await (await b.new_context(viewport={'width': 390, 'height': 844}, has_touch=True, is_mobile=True)).new_page(); errs = []
        pg.on('pageerror', lambda e: errs.append(str(e)))
        await pg.goto(URL); await pg.wait_for_timeout(2500); ev = pg.evaluate
        # лист «Котельная»: таблица на 32 позиции, новый раздел, чертёж вентблока рисует трубы из модели
        await pg.click('#drawBtn'); await pg.wait_for_timeout(200); await pg.click('#drawMenu [data-tab="boiler"]'); await pg.wait_for_timeout(900)
        s = await ev("(()=>{const b=document.getElementById('sheetBody');return {rows:b.querySelectorAll('table.t.bp tbody tr').length,txt:b.textContent.includes('Где что проходит в котельной')&&b.textContent.includes('Подпитка отопления'),w:b.scrollWidth-b.clientWidth,bad:/undefined|NaN/.test(b.innerText)}})()")
        print('sheet', s); assert s['rows'] == 32 and s['txt'] and s['w'] <= 1 and not s['bad'], s
        await pg.keyboard.press('Escape'); await pg.wait_for_timeout(300)
        await ev("document.getElementById('vwalk').click()"); await pg.wait_for_timeout(1500)
        n = await ev("(()=>{const k=__bp.pick();return [k.segs.length,k.pts.length,k.boxes.length]})()"); print('pick', n)
        assert n[0] > 100 and n[1] >= 60 and n[2] >= 15, n
        async def tap(tgt, st, want, word):
            await ev(f"(()=>{{const w=__walk.s; w.x={st[0]}; w.z={st[1]}; w.y=1.6; const dx={tgt[0]}/1000-w.x, dz={tgt[1]}/1000-w.z, dy={tgt[2]}/1000-w.y; w.yaw=Math.atan2(dx,-dz); w.pitch=Math.atan2(dy,Math.hypot(dx,dz)); __walk.fov(60); __rr();}})()"); await pg.wait_for_timeout(400)
            sc = await ev(f"__bp.scr({json.dumps(tgt)})"); await ev("document.getElementById('wkCard').hidden=true")
            await pg.touchscreen.tap(sc[0], sc[1]); await pg.wait_for_timeout(300)
            c = await ev("(()=>{const c=document.getElementById('wkCard');return c.hidden?null:{ref:JSON.parse(c.dataset.ref),txt:c.innerText,sel:__bp.sel(),w:c.scrollWidth-c.clientWidth}})()")
            print(want, c and c['txt'][:60].replace('\n', ' '))
            assert c and c['ref'] == want and word in c['txt'] and c['sel'] > 0 and c['w'] <= 1 and 'undefined' not in c['txt'], (want, c)
        M = await ev("(()=>{const m=__bp.model();return Object.fromEntries(m.items.map(i=>[i.id,i.at]))})()")
        await tap(M['1.2'], (1.4, M['1.2'][1] / 1000), {'item': '1.2'}, 'поз. 1.2')
        await tap(M['1.8'], (1.36, 7.74), {'item': '1.8'}, 'Кран подпитки')
        await tap(M['2.10'], (M['2.10'][0] / 1000, 8.4), {'item': '2.10'}, 'Насос')
        await tap(M['2.8'], (M['2.8'][0] / 1000, 7.9), {'item': '2.8'}, 'рукомойник')
        await tap(M['fm3'], (M['fm3'][0] / 1000, 7.8), {'item': 'fm3'}, 'ТП4')
        await tap([360, 7400, 1800], (1.3, 7.9), {'pipe': 'c4'}, 'Подпитка отопления')
        await tap([2600, 6848, 1880], (2.6, 7.9), {'pipe': 's1'}, 'Гребёнка подачи')
        await tap([1205, 7250, 2300], (1.2, 8.5), {'eq': 'tank'}, 'бар')
        # закрытие карточки снимает подсветку; вне котельной карточки нет
        await ev("document.querySelector('#wkCard [data-wc=\"x\"]').click()"); assert await ev("__bp.sel()") == 0
        await ev("(()=>{const w=__walk.s; w.x=6.5; w.z=7.6; w.yaw=0; w.pitch=0; __rr();})()"); await pg.wait_for_timeout(300)
        await pg.touchscreen.tap(195, 400); await pg.wait_for_timeout(300); assert await ev("document.getElementById('wkCard').hidden")
        assert not errs, errs
        await b.close()
asyncio.run(main())
print('OK 89')
