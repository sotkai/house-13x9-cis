import asyncio, json, re, subprocess
from playwright.async_api import async_playwright
# ред. 49: этапы по шагам (фундамент, коробка, новый «Пол»), ЭППС и петли тёплого пола в 3D, стяжка под ламинатом толще;
# станция биоочистки вместо септика, подбетонка без выбора, стояк в стене санузлов, фронтоны без мелких обрезков
URL = 'http://127.0.0.1:8772/index.html'
JS = r"""
const E=require('./engine.js');const L=E.buildLayout(400,E.FOUND.W,E.FOUND.H,'fbs');const fd=E.foundFbs(L,{f:100,g:500,rows:2},{base:'sand'});
const M=E.msPlan(L,fd);const small=[];
for(const G of M.gables)for(const r of G.rows)for(const k in r.wy)for(const p of r.wy[k].pieces){const w=p.b-p.a;if(w<100||p.h<100||(p.area&&p.area<6000)||(w>E.MS.L+1))small.push([G.id,r.i,p.t,Math.round(p.a),Math.round(w),Math.round(p.h)])}
const bm=L.walls.find(w=>w.id==='BM'),rs=L.utils.riser;
const e=E.estimateAll(L,fd,{sewer:'field'});
console.log(JSON.stringify({small,base:fd.o.base,drain:!!fd.drain,riserIn:rs.y>bm.y0&&rs.y<bm.y1&&rs.x>bm.x0&&rs.x<bm.x1,bmT:bm.y1-bm.y0,
 bio:e.rows.filter(r=>/Станция/.test(r.grp)).length,septic:e.rows.filter(r=>/Септик|поля фильтрации/.test(r.name+r.grp)).length,
 glu:e.rows.filter(r=>/клеён/i.test(r.name)).length,wood:E.FND.fin.wood,stone:E.FND.fin.stone,
 ward:L.rooms.find(r=>r.id==='wardrobe').floor,bioGrp:!!L.sys.elec.groups.find(g=>g.key==='bio'),pick:E.bioPick(L,fd.sec)}));
"""
async def main():
    eng = json.loads(subprocess.run(['node', '-e', JS], capture_output=True, text=True, check=True).stdout)
    print('engine', json.dumps(eng, ensure_ascii=False))
    assert not eng['small'], 'мелкие куски во фронтонах'
    assert eng['base'] == 'prep' and not eng['drain'], 'подбетонка всегда; дренаж по умолчанию выключен (решение ред. 70, в движке — с ред. 90)'
    assert eng['riserIn'] and eng['bmT'] == 200, 'стояк в стене санузлов 200 мм'
    assert eng['bio'] >= 6 and eng['septic'] == 0 and eng['glu'] == 0, 'смета: станция, без септика и клеёного'
    assert eng['stone'] - eng['wood'] == 5 and eng['ward'] == 'stone' and eng['bioGrp'], 'пол и щит'
    assert eng['pick']['mod'] in ('Миди', 'Лонг') and eng['pick']['cem'] > 0
    async with async_playwright() as p:
        b = await p.chromium.launch(args=['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'])
        res = {}
        for w, h in [(1300, 900), (390, 844)]:
            ctx = await b.new_context(viewport={'width': w, 'height': h}, has_touch=w < 600)
            pg = await ctx.new_page(); errs = []; pg.on('pageerror', lambda e: errs.append(str(e)))
            await pg.goto(URL); await pg.wait_for_timeout(1500)
            ev = pg.evaluate
            async def stage(st):
                if await ev("!!document.querySelector('#stPick') && document.querySelector('#stPick').offsetParent !== null"):
                    await pg.click('#stPick'); await pg.wait_for_timeout(300)
                    if not await pg.evaluate("document.getElementById('viewbar').classList.contains('st-open')"): await pg.click('#stPick'); await pg.wait_for_timeout(300)  # ред. 57: из «Дома» кнопка сразу открывает фундамент
                await pg.click(f'[data-stage="{st}"]'); await pg.wait_for_timeout(1200)
            r = {}
            for st in ['fnd', 'walls', 'floor']:
                await stage(st)
                r[st] = await ev("({ n: document.getElementById('pieN').textContent, row: !document.getElementById('pieRow').hidden, t: document.getElementById('pieTxt').textContent, dots: document.querySelectorAll('#pieDots button').length })")
            # пол: шаги по одному
            steps = {}
            for i in range(8):
                await ev(f"document.querySelector('#pieDots [data-pie=\"{i}\"]').click()"); await pg.wait_for_timeout(700)
                steps[i] = [await ev("document.getElementById('pieTxt').textContent"), await ev("document.getElementById('labels').textContent")]
            r['xps'] = 'ЭППС' in steps[1][0] and '2 × 50' in steps[1][1]
            r['ufh'] = all('ТП' in steps[i][1] for i in (4, 5, 6))
            r['scr'] = 'на 5 мм толще' in steps[7][1] and 'стяжка 75 мм' in steps[7][1] and 'стяжка 70 мм' in steps[7][1]
            # шаг назад и чертёж шага
            await pg.click('#piePrev'); await pg.wait_for_timeout(600); r['prev'] = await ev("document.getElementById('pieN').textContent")
            await pg.click('#pieDoc'); await pg.wait_for_timeout(900); r['doc'] = await ev("[...document.querySelectorAll('.fp-app')].some(a => !a.hidden)")
            await pg.keyboard.press('Escape'); await pg.wait_for_timeout(400)
            # ред. 58: покрытие пола — на «Отделке», после перегородок
            await stage('fin'); await pg.wait_for_timeout(700)
            t = await ev("document.getElementById('labels').textContent")
            r['fin'] = 'ламинат 10 мм' in t and ('плитка 15 мм' in t or 'керамогранит 15 мм' in t)
            # кровля — по-прежнему с 7-го слоя
            await stage('pie'); r['pie'] = await ev("document.getElementById('pieN').textContent")
            await stage('ready'); r['readyRow'] = await ev("document.getElementById('pieRow').hidden")
            # участок
            await pg.click('#vsite'); await pg.wait_for_timeout(1200)
            t = await ev("document.getElementById('labels').textContent"); r['siteBio'] = 'Станция биоочистки' in t; r['siteSep'] = 'Септик' in t or 'Поле фильтрации' in t
            r['errs'] = errs
            res[w] = r
            print(w, json.dumps(r, ensure_ascii=False))
            assert r['fnd']['row'] and r['fnd']['n'] == '1 / 5' and r['walls']['n'] == '1 / 5' and r['floor']['n'] == '1 / 8', 'шаги этапов'
            assert r['xps'] and r['ufh'] and r['scr'] and r['fin'], 'пол по шагам'
            assert r['prev'] == '7 / 8' and r['doc'] and r['pie'] == '1 / 13' and r['readyRow'], 'навигация'
            assert r['siteBio'] and not r['siteSep'], 'участок'
            assert not errs
            await ctx.close()
        await b.close()
asyncio.run(main())
