import asyncio, json, subprocess
from playwright.async_api import async_playwright
# ред. 57: доборный ряд в полблока, заземление кровли и лестница к трубе, этапы по порядку, масштаб широких листов
URL = 'http://127.0.0.1:8772/index.html'
JS = r"""
const E=require('./engine.js');const L=E.buildLayout(400,E.FOUND.W,E.FOUND.H,'fbs');
const fd=E.foundFbs(L,{f:100,g:500,rows:2},{base:'sand'});const e=E.estimateAll(L,fd,{});const M=E.msPlan(L,fd);
const lr=M.rowsW[M.rowsW.length-1];const b4=M.blocks.find(b=>b.w===400);
console.log(JSON.stringify({rows:M.rowsW.length, last:lr.h, cut:lr.cut, ceil:L.sys.roof.z.ceil, b4:[b4.cutH,b4.need,b4.full,b4.cutL],
 gables:M.gables.length, roof:e.rows.filter(r=>r.st==='roof').map(r=>r.key), steps:E.planStages(L,fd).flatMap(s=>s.steps||[]).map(s=>s.id)}));
"""
async def main():
    eng = json.loads(subprocess.run(['node', '-e', JS], capture_output=True, text=True, check=True).stdout)
    print('engine', json.dumps({k: v for k, v in eng.items() if k not in ('roof', 'steps')}, ensure_ascii=False))
    assert eng['rows'] == 9 and eng['last'] == 147 and eng['cut'], 'доборный ряд — в полблока'
    assert 2815 <= eng['ceil'] <= 2830, 'потолок комнат (ред. 82: натяжной, на 60 мм ниже балок)'
    cutH, need, full, cutL = eng['b4']
    assert need - full < cutL + cutH * 0.55, 'половинки доборного ряда — две из блока'
    assert eng['gables'] >= 3, 'фронтоны в порядовке'
    assert all(k in eng['roof'] for k in ['dnWire', 'dnHolder', 'dnClampR', 'earthRod', 'ladderWall', 'ladderRoof', 'walkway', 'wRoofEarth', 'wLadder']), 'заземление и лестницы'
    assert 'roof.safe' in eng['steps'], 'шаг плана'
    async with async_playwright() as p:
        b = await p.chromium.launch(args=['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'])
        ctx = await b.new_context(viewport={'width': 390, 'height': 844}, has_touch=True)
        pg = await ctx.new_page(); errs = []; pg.on('pageerror', lambda e: errs.append(str(e)))
        await pg.goto(URL); await pg.wait_for_timeout(1500)
        ev = pg.evaluate; r = {}
        r['order'] = await ev("[...document.querySelectorAll('#stSeg button[data-stage]')].map(b=>b.dataset.stage).join(',')")
        await pg.click('#stPick'); await pg.wait_for_timeout(400)
        r['start'] = await ev("[__st.stage, document.getElementById('pieN').textContent]")
        # пройти все этапы стрелкой «›» до готового дома
        seen = []
        for _ in range(120):
            st = await ev("__st.stage")
            if not seen or seen[-1] != st: seen.append(st)
            if st == 'ready': break
            await pg.click('#pieNext'); await pg.wait_for_timeout(120)
        r['seen'] = ','.join(seen)
        await pg.click('#stPick'); await pg.wait_for_timeout(300)
        r['again'] = await ev("__st.stage")
        await pg.click('#stPick'); await pg.wait_for_timeout(300)
        await pg.click('#stSeg [data-stage="walls"]'); await pg.wait_for_timeout(300)
        await pg.click('#piePrev'); await pg.wait_for_timeout(300)
        r['back'] = await ev("[__st.stage, document.getElementById('pieN').textContent]")
        # широкий лист: по ширине, «+» и два пальца
        await ev("document.getElementById('elBtn').click()"); await pg.wait_for_timeout(900)
        r['fit'] = await ev("(()=>{const w=document.getElementById('elSheet');return [w.scrollWidth<=w.clientWidth+2, !w.previousElementSibling.hidden, +getComputedStyle(w).getPropertyValue('--zw')]})()")
        await pg.click('.zw-bar [data-z="+"]'); await pg.wait_for_timeout(200)
        r['plus'] = await ev("+getComputedStyle(document.getElementById('elSheet')).getPropertyValue('--zw')")
        r['pinch'] = await ev("""(()=>{const w=document.getElementById('elSheet'), rc=w.getBoundingClientRect(), y=rc.top+40;
          const T=(id,x)=>new Touch({identifier:id,target:w,clientX:x,clientY:y});
          const fire=(type,ts)=>w.dispatchEvent(new TouchEvent(type,{touches:ts,targetTouches:ts,changedTouches:ts,bubbles:true,cancelable:true}));
          fire('touchstart',[T(1,150),T(2,200)]); fire('touchmove',[T(1,100),T(2,250)]); fire('touchend',[]);
          return +getComputedStyle(w).getPropertyValue('--zw')})()""")
        await ev("document.getElementById('elBack').click()"); await pg.wait_for_timeout(400)
        await ev("document.querySelector('#drawMenu [data-tab=\"site\"]').click()"); await pg.wait_for_timeout(700)
        r['site'] = await ev("document.getElementById('sheetBody').innerText.includes('Станция биоочистки')")
        print(json.dumps(r, ensure_ascii=False), errs)
        assert r['order'] == 'fnd,walls,pie,open,vent,plast,floor,part,ceil,fin,out,fac,ready', 'порядок этапов'
        assert r['start'] == ['fnd', '1 / 5'], 'из дома — сразу фундамент'
        assert r['seen'] == 'fnd,walls,pie,open,vent,plast,floor,part,ceil,fin,out,fac,ready', 'стрелкой — по всем этапам'
        assert r['again'] == 'fnd', 'из дома снова — фундамент'
        assert r['back'][0] == 'fnd' and r['back'][1] == '5 / 5', 'назад — последний шаг прошлого этапа'
        assert r['fit'][0] and r['fit'][1] and r['fit'][2] < 0.5, 'по ширине'
        assert abs(r['plus'] - r['fit'][2] * 1.25) < 0.01 and r['pinch'] > r['plus'] * 1.5, 'масштаб'
        assert r['site'] and not errs, 'лист участка'
        await b.close()
asyncio.run(main())
