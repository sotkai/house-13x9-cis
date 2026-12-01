import asyncio, json, subprocess
from playwright.async_api import async_playwright
# ред. 55: вентиляция с рекуператором (забор и выброс во фронтоне, приток через потолок)
URL = 'http://127.0.0.1:8772/index.html'
JS = r"""
const E=require('./engine.js');const L=E.buildLayout(400,E.FOUND.W,E.FOUND.H,'fbs');const V=L.sys.vent;
const fd=E.foundFbs(L,{f:100,g:500,rows:2},{base:'sand'});const e=E.estimateAll(L,fd,{});
const k=t=>V.points.filter(p=>p.kind===t);
console.log(JSON.stringify({old:k('in').length+k('fan').length+k('roof').length, unit:k('unit').length, gab:[...k('gIn'),...k('gOut')].map(p=>[p.x,p.y]),
 sup:k('sup').length, supW:k('supW').length, ext:k('ext').length, extW:k('extW').length, duk:V.duk, nd:V.ducts.length, tSup:V.tSup, bal:V.exhSum-V.supSum,
 rows:e.rows.filter(r=>r.grp==='Вентиляция').map(r=>r.key), roofRows:e.rows.filter(r=>r.st==='roof').map(r=>r.key), q:L.sys.heat.qTotal, vs:L.sys.roof.pens.map(p=>p.id),
 grp:L.sys.elec.groups.filter(g=>g.key==='mvhr').length, fans:L.sys.elec.devices.filter(d=>d.k==='fan').length,
 marks:L.mark?L.mark.items?0:0:0}));
"""
async def main():
    eng = json.loads(subprocess.run(['node', '-e', JS], capture_output=True, text=True, check=True).stdout)
    print('engine', json.dumps(eng, ensure_ascii=False))
    assert eng['old'] == 0 and eng['unit'] == 1 and eng['sup'] == 3 and eng['supW'] == 2 and eng['ext'] == 2 and eng['extW'] == 1, 'точки вентиляции'
    assert all(x == 13000 for x, y in eng['gab']) and abs(eng['gab'][0][1] - eng['gab'][1][1]) >= 1500, 'решётки во фронтоне, разнесены'
    assert len(eng['duk']) == eng['nd'] and eng['duk'][0] == 'hood', 'виды воздуховодов'
    assert 5 < eng['tSup'] < 15 and abs(eng['bal']) <= 10, 'приток после рекуператора, баланс'
    assert 'mvhr' in eng['rows'] and 'wMvhr' in eng['rows'] and 'kiv' not in eng['rows'] and 'fanBath' not in eng['rows'], 'смета'
    assert all(k in eng['roofRows'] for k in ['ventMesh', 'eaveSeal', 'ventCap', 'sparkCap', 'meshSteel', 'leafGuard']), 'птицы и грызуны (ред. 56)'
    assert eng['q'] < 7000 and 'vs' not in eng['vs'] and eng['grp'] == 1 and eng['fans'] == 0, 'теплопотери, кровля, щит'
    async with async_playwright() as p:
        b = await p.chromium.launch(args=['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'])
        ctx = await b.new_context(viewport={'width': 1300, 'height': 900})
        pg = await ctx.new_page(); errs = []; pg.on('pageerror', lambda e: errs.append(str(e)))
        await pg.goto(URL); await pg.wait_for_timeout(1500)
        ev = pg.evaluate; r = {}
        await pg.click('.vb-main .seg button:nth-child(3)'); await pg.wait_for_timeout(600)
        await pg.click('[data-n="v"]'); await pg.wait_for_timeout(900)
        t = await ev("document.getElementById('labels').textContent")
        r['nets'] = [k for k in ['Рекуператор', 'С улицы', 'На улицу', 'Приток 35', 'Вытяжка 50', 'Вытяжка 90'] if k in t]
        r['netsOld'] = 'Вентилятор' in t or 'На кровлю' in t
        await pg.click('#drawBtn'); await pg.wait_for_timeout(150); await pg.click('#drawMenu [data-tab="vent"]'); await pg.wait_for_timeout(800)
        t = await ev("document.getElementById('sheetBody').innerText")
        r['sheet'] = [k for k in ['через рекуператор', 'потолочный диффузор', 'фронтоне', 'резерв'] if k in t]
        r['sheetOld'] = 'приточный клапан' in t.lower() or 'вентилятор с обратным' in t.lower()
        print(json.dumps(r, ensure_ascii=False), errs)
        assert len(r['nets']) == 6 and not r['netsOld'], 'схема вентиляции'
        assert len(r['sheet']) == 4 and not r['sheetOld'], 'лист вентиляции'
        assert not errs
        await b.close()
asyncio.run(main())
