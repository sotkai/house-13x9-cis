import asyncio, json, subprocess
from playwright.async_api import async_playwright
# ред. 68: электрощит помещается в корпус (рейки ≤ рядов), кросс-модуль справа, провода не идут сквозь аппараты рейки 2;
# стиль чертежа тёплого пола не протекает на другие листы; подписи фронтонов; потолки — работа без запаса
URL = 'http://127.0.0.1:8772/index.html'
JS = r"""
const E=require('./engine.js');const L=E.buildLayout(E.WALL_T,E.FOUND.W,E.FOUND.H,'fbs');const P=E.elecPanel(L);
const fd=E.foundFbs(L,{f:100,g:500,rows:2},{});const e=E.estimateAll(L,fd,{});const q=k=>(e.rows.find(r=>r.key===k)||{}).qty;
console.log(JSON.stringify({rows:P.box.rows, rails:P.rails.filter(r=>r.sec!=='spare').length, per:P.box.per, over:P.rails.filter(r=>r.used+(r.lead||0)>P.box.per).length,
 xd:P.rails.filter(r=>r.items.some(d=>d.kind==='xd')).map(r=>[r.lead||0,r.used]), cab34:P.cab['3×4']||0, ceil:[q('stretchR'),q('wStretchR'),q('stretchEmb')],
 heave: fd.checks.map(c=>c.short).find(s=>/пучение/.test(s))}));
"""
async def main():
    eng = json.loads(subprocess.run(['node', '-e', JS], capture_output=True, text=True, check=True).stdout)
    print('engine', eng)
    assert eng['rails'] <= eng['rows'] and eng['over'] == 0, 'щит помещается в корпус'
    assert eng['xd'] and eng['xd'][0][0] + eng['xd'][0][1] == eng['per'], 'кросс-модуль — к правому краю'
    assert eng['ceil'][0] == eng['ceil'][1] > 0 and eng['ceil'][2] > 10, 'потолки комнат — натяжные, с закладными'
    assert '×1,' in eng['heave'], 'запас по пучению — с сотыми'
    async with async_playwright() as p:
        b = await p.chromium.launch(args=['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'])
        r = {}
        for W, H in ((390, 844), (1400, 900)):
            ctx = await b.new_context(viewport={'width': W, 'height': H}, has_touch=W < 700)
            pg = await ctx.new_page(); errs = []; pg.on('pageerror', lambda e: errs.append(str(e)))
            await pg.goto(URL); await pg.wait_for_timeout(1500)
            ev = pg.evaluate
            # тёплый пол, потом план работ: шрифт шагов обычный
            await ev("document.getElementById('floorBtn').click()"); await pg.wait_for_timeout(700)
            await ev("document.getElementById('fpBack').click()"); await pg.wait_for_timeout(300)
            await ev("document.getElementById('planBtn').click()"); await pg.wait_for_timeout(700)
            await ev("document.querySelector('#plApp .fp-nav [data-view=\"docs\"]').click()"); await pg.wait_for_timeout(500)
            fs = await ev("Math.max(...[...document.querySelectorAll('#plApp .pl-step .t')].map(e=>parseFloat(getComputedStyle(e).fontSize)))")
            await ev("document.getElementById('plBack').click()"); await pg.wait_for_timeout(300)
            # щит: сборка и подключение
            await ev("document.getElementById('elBtn').click()"); await pg.wait_for_timeout(700)
            await ev("document.querySelector('#elApp .fp-nav [data-view=\"din\"]').click()"); await pg.wait_for_timeout(500)
            din = await ev("[document.querySelectorAll('#elApp .el-rail').length, document.querySelector('#elApp .el-din').parentElement.querySelector('p').textContent]")
            side = await ev("document.getElementById('elSummary').innerText")
            await ev("document.querySelector('#elApp .fp-nav [data-view=\"wire\"]').click()"); await pg.wait_for_timeout(800)
            cross = await ev("""(()=>{const svg=[...document.querySelectorAll('#elApp svg')].find(s=>s.querySelector('[data-k^="d:QFD1"]'));
              const box=id=>{const g=svg.querySelector('g[data-k="d:'+id+'"]');return g&&g.getBBox()};
              const devs=['QFD1','QFD2','QFD8','QFD24','QFD28','QFD29'].map(box).filter(Boolean);
              const bad=[];
              for(const pth of svg.querySelectorAll('path.wr')){const n=pth.getAttribute('d').slice(1).split('L').map(s=>s.trim().split(' ').map(Number));
                for(let i=1;i<n.length;i++){const [x0,y0]=n[i-1],[x1,y1]=n[i]; if(Math.abs(x0-x1)>0.5) continue;
                  for(const b of devs) if(x0>b.x+3&&x0<b.x+b.width-3&&Math.max(y0,y1)>b.y+b.height*0.3&&Math.min(y0,y1)<b.y+b.height*0.7) bad.push(x0)}}
              return bad.length})()""")
            r[W] = {'fs': fs, 'din': din, 'cross': cross, 'side34': 'Кабель 3×4' in side, 'errs': errs}
            await ctx.close()
        print(json.dumps(r, ensure_ascii=False))
        for W, v in r.items():
            assert v['fs'] < 30, f'{W}: шрифт шагов плана после тёплого пола'
            assert v['din'][0] == eng['rows'] and 'реек по 24 модуля' in v['din'][1].replace(' ', ' ') or 'рейк' in v['din'][1], 'реек в корпусе'
            assert v['cross'] == 0, f'{W}: провода сквозь аппараты рейки 2'
            assert v['side34'], 'кабель 3×4 в сводке'
            assert not v['errs'], v['errs']
        await b.close()
    print('ok')
asyncio.run(main())
