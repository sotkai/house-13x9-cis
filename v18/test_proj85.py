import subprocess, json, os, asyncio
# ред. 85: проверка всех разделов — плёнка под подбетонку в смете, метизы стропил, ночью в мороз котёл помещается в каждую фазу,
# годовой расход на листе сходится с итогом, блоки «по порядовке» на листе стен, подпись шва стяжки не ложится на отметки
js = r"""
const vm=require('vm'),fs=require('fs');const s=fs.readFileSync(process.argv[1],'utf8');const c={console,module:{},require};vm.createContext(c);
vm.runInContext(s+';globalThis.R=(()=>{const L=buildLayout(WALL_T,FOUND.W,FOUND.H,"fbs");const fd=foundFbs(L,{f:100,g:500,rows:2},{});const e=estimateAll(L,fd,{});'+
 'const E=L.sys.elec;return {film:e.rows.filter(r=>r.key==="film").map(r=>[r.qty,r.note]),br:e.rows.filter(r=>r.key==="raftBr").map(r=>r.qty),'+
 'ek:E.ek,phLim:E.phLim,scen:E.scen.filter(s=>s.id!=="gen").map(s=>({id:s.id,on:s.ekOn,ph:s.ph}))}})()',c);
console.log(JSON.stringify(c.R));
"""
r = subprocess.run(['node', '-e', js, os.path.abspath('engine.js')], capture_output=True, text=True)
print(r.stderr.strip()[:300])
d = json.loads(r.stdout)
print(d)
# плёнка по песку под подбетонку есть в смете и по площади близка к площади пола
under = [q for q, n in d['film'] if 'подбетонку' in (n or '')]
assert len(under) == 1 and 95 <= under[0] <= 115, d['film']
# уголки: к Мауэрлату и коньку у каждой ноги, плюс свод, свесы и пластины
assert d['br'] == [170], d['br']
# ночью в мороз котёл включён и его треть помещается в каждую фазу
night = [s for s in d['scen'] if s['id'] == 'night'][0]
assert night['on'] is True and max(night['ph'].values()) + d['ek'] / 3 <= d['phLim'] + 1e-6, (night, d['ek'], d['phLim'])
for s in d['scen']:
    assert max(s['ph'].values()) <= d['phLim'] + 1e-6, s
src = open('dom-13x9.html', encoding='utf-8').read()
assert 'yr.heat / 0.99' in src and 'yr.dhw / 0.95' in src
print('engine ok')

URL = 'http://127.0.0.1:8772/index.html'
async def main():
    from playwright.async_api import async_playwright
    async with async_playwright() as p:
        b = await p.chromium.launch(args=['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'])
        pg = await (await b.new_context(viewport={'width': 1280, 'height': 800})).new_page(); errs = []
        pg.on('pageerror', lambda e: errs.append(str(e)))
        await pg.goto(URL); await pg.wait_for_timeout(2000)
        ev = pg.evaluate
        async def sheet(t):
            await pg.click('#drawBtn'); await pg.wait_for_timeout(200); await pg.click(f'#drawMenu [data-tab="{t}"]'); await pg.wait_for_timeout(900)
            s = await ev("document.getElementById('sheetBody').innerText")
            await pg.keyboard.press('Escape'); await pg.wait_for_timeout(300)
            return s.replace(' ', ' ').replace(' ', ' ')
        est = await sheet('est')
        assert 'по порядовке' in est and '881 блоков' in est, 'нет заметки про порядовку'
        heat = await sheet('heat')
        assert 'без буферной' in heat and 'без бака' not in heat and 'больше суммы' in heat
        elec = await sheet('elec')
        assert 'ночью в мороз, с котлом' in elec, elec[:400]
        vent = await sheet('vent')
        assert '−18' in vent and '-18' not in vent
        # уровни пола: подпись шва не пересекает подписи комнат
        await pg.click('#drawBtn'); await pg.wait_for_timeout(200)
        await ev("""(()=>{const b=[...document.querySelectorAll('#drawMenu button')].find(x=>x.getAttribute('aria-controls')==='fdApp');b.click()})()"""); await pg.wait_for_timeout(700)
        await ev("document.querySelector('#fdApp [data-view=\"lv\"]').click()"); await pg.wait_for_timeout(600)
        ov = await ev("""(()=>{const t=[...document.querySelectorAll('#fdApp svg text')].filter(e=>e.getBoundingClientRect().width>0);
          const s=t.filter(e=>/шов стяжки/.test(e.textContent)), o=t.filter(e=>!/шов стяжки/.test(e.textContent)); let bad=[];
          for(const a of s){const A=a.getBoundingClientRect();for(const c of o){const B=c.getBoundingClientRect();
            const w=Math.min(A.right,B.right)-Math.max(A.left,B.left),h=Math.min(A.bottom,B.bottom)-Math.max(A.top,B.top);if(w>2&&h>3)bad.push(c.textContent)}}
          return {n:s.length,bad}})()""")
        print('seam', ov)
        assert ov['n'] >= 1 and not ov['bad'], ov
        assert not errs, errs
        await b.close()
asyncio.run(main())
print('ok 85')
