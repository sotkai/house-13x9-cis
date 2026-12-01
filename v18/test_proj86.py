import subprocess, json, os, asyncio
# ред. 86: глубокая проверка — цоколь не уходит в минус при низкой земле; ригели у дымохода в расчёте, раскрое и метизах;
# уравнивание потенциалов санузлов в смете и плане; лист проверок и щит не падают без генератора; запас по прогибу при E × 0,75
js = r"""
const vm=require('vm'),fs=require('fs');const s=fs.readFileSync(process.argv[1],'utf8');const c={console,module:{},require};vm.createContext(c);
vm.runInContext(s+';globalThis.R=(()=>{const L=buildLayout(WALL_T,FOUND.W,FOUND.H,"fbs");const rf=L.sys.roof,C=rf.calc.prof;const neg=[];'+
 'for(const g of [100,150,200,300,500])for(const f of [0,100,400]){const fd=foundFbs(L,{f,g,rows:2},{drain:false});for(const r of foundMaterials(fd,L).rows)if(!(r.qty>0))neg.push([g,f,r.name,r.qty]);'+
 'const e=estimateAll(L,fd,{cover:"prof",sewer:"bio"});for(const r of e.rows)if(!(r.qty>0))neg.push([g,f,r.key,r.qty]);}'+
 'const fd=foundFbs(L,{f:100,g:500,rows:2},{drain:false}),e=estimateAll(L,fd,{cover:"prof",sewer:"bio"}),q=k=>e.rows.filter(r=>r.key===k).map(r=>r.qty);'+
 'const cut=roofCut(rf,COVERS.prof).secs[0].items.find(i=>i.el==="hdr");const st=planStages(L,fd,{cover:"prof",sewer:"bio"});'+
 'return {neg,trim:C.res.find(r=>r.id==="trim"),jt:C.joints.rows.find(r=>r.id==="trim"),jok:C.joints.ok,ok:C.ok,cut,kup:q("kup"),pugv4:q("pugv4"),'+
 'bond:st.some(s=>s.steps.some(p=>p.id==="mep.bond")),earth:fd.earth.R,gab:C.gab.use,f75:Math.max(...C.res.filter(r=>r.f!=null).map(r=>r.f/0.75/r.lim)),'+
 'hang:rf.mat.prof.rows.find(r=>/Опора бруса/.test(r.name)).qty,bj:rf.boilerJ.length,'+
 'wzk:wzPlan(L).rooms.map(r=>[r.id,r.walls.flatMap(w=>w.pts).filter(p=>p.k==="kup").map(p=>p.v)])}})()',c);
console.log(JSON.stringify(c.R));
"""
r = subprocess.run(['node', '-e', js, os.path.abspath('engine.js')], capture_output=True, text=True)
print(r.stderr.strip()[:400])
d = json.loads(r.stdout)
print({k: v for k, v in d.items() if k not in ('trim', 'jt')})
assert not d['neg'], d['neg'][:5]
t = d['trim']
assert t and t['ok'] and 0 < t['use'] < 0.5 and 0.5 < t['P'] < 2 and 1000 < t['Lr'] < 1300, t
assert d['jt'] and d['jt']['ok'] and d['jok'] and d['ok']
assert d['cut'] and d['cut']['n'] == 2 and 1100 <= d['cut']['len'] <= 1200, d['cut']
assert d['hang'] == d['bj'] * 2 + 4, (d['hang'], d['bj'])
assert d['kup'] == [2] and d['pugv4'] and 20 <= d['pugv4'][0] <= 80 and d['bond'], (d['kup'], d['pugv4'], d['bond'])
assert 9 < d['earth'] < 30 and d['gab'] <= 1 and d['f75'] <= 1, (d['earth'], d['gab'], d['f75'])
src = open('dom-13x9.html', encoding='utf-8').read()
# коробка уравнивания потенциалов — на развёртках обоих санузлов, у пола; на кухне её нет
assert dict(d['wzk']).get('bath1') == [300] and dict(d['wzk']).get('bath2') == [300] and not dict(d['wzk']).get('kitchen'), d['wzk']
assert 'k<sub>об</sub>${NB}${fmtN(kb.k, 2)} при допустимых' not in src and 'снегозадержатели над входом.' not in src
print('engine ok')

URL = 'http://127.0.0.1:8772/index.html'
async def main():
    from playwright.async_api import async_playwright
    async with async_playwright() as p:
        b = await p.chromium.launch(args=['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'])
        for elv in ('off', 'on'):
            ctx = await b.new_context(viewport={'width': 1280, 'height': 800})
            await ctx.add_init_script("try { localStorage.setItem('dom13x9:elv', '%s') } catch (e) {}" % ('"off"' if elv == 'off' else '"on"'))
            pg = await ctx.new_page(); errs = []
            pg.on('pageerror', lambda e: errs.append(str(e)))
            await pg.goto(URL); await pg.wait_for_timeout(2000)
            async def sheet(t):
                await pg.click('#drawBtn'); await pg.wait_for_timeout(200); await pg.click(f'#drawMenu [data-tab="{t}"]'); await pg.wait_for_timeout(900)
                s = await pg.evaluate("document.getElementById('sheetBody').innerText")
                await pg.keyboard.press('Escape'); await pg.wait_for_timeout(300)
                return s.replace(' ', ' ')
            chk = await sheet('chk')
            assert 'Электрощит' in chk and 'Слаботочный щит' in chk, 'лист проверок оборван'
            assert ('генератора нет' in chk) == (elv == 'off'), elv
            el = await sheet('elec')
            assert 'уравнивание потенциалов' in el.lower() and 'ПУЭ 7.1.88' in el
            # щит: вкладка с проверками
            await pg.click('#drawBtn'); await pg.wait_for_timeout(200); await pg.click('#elBtn'); await pg.wait_for_timeout(700)
            for v in await pg.evaluate("[...new Set([...document.querySelectorAll('#elApp [data-view]')].map(b=>b.dataset.view))]"):
                await pg.evaluate("v=>{const b=document.querySelector(`#elApp [data-view=\"${v}\"]`);b&&b.click()}", v); await pg.wait_for_timeout(400)
            txt = await pg.evaluate("document.getElementById('elApp').innerText")
            assert len(txt) > 500
            await pg.keyboard.press('Escape'); await pg.wait_for_timeout(300)
            if elv == 'on':
                await pg.click('#drawBtn'); await pg.wait_for_timeout(200); await pg.click('#roofBtn'); await pg.wait_for_timeout(700)
                await pg.evaluate("document.querySelector('#roofApp [data-view=\"calc\"]').click()"); await pg.wait_for_timeout(600)
                rt = (await pg.evaluate("document.getElementById('roofApp').innerText")).replace(' ', ' ')
                assert 'модуле на четверть ниже' in rt and 'Стропила и ригели у дымохода' in rt and 'Ригель у дымохода к стропилам' in rt, 'нет строк расчёта'
            print(elv, 'errors', errs)
            assert not errs, errs
            await ctx.close()
        await b.close()
asyncio.run(main())
print('ok 86')
