import subprocess, json, os, asyncio
# ред. 84: котельная — бак отопления (заполнение и запас), водонагреватель напольный, сброс клапанов трубой 32, разметка вентблока,
# подпитка на схеме 2 у бака, таблица позиций на телефоне без прокрутки вбок, карточки оборудования на прогулке
js = r"""
const vm=require('vm'),fs=require('fs');const s=fs.readFileSync(process.argv[1],'utf8');const c={console,module:{},require};vm.createContext(c);
vm.runInContext(s+';globalThis.R=(()=>{const L=buildLayout(WALL_T,FOUND.W,FOUND.H,"fbs");const fd=foundFbs(L,{f:100,g:500,rows:2},{});const e=estimateAll(L,fd,{});'+
 'const B=boilerRoom(L);const q=k=>e.rows.filter(r=>r.key===k);return {B:{pFill:B.pFill,pT:B.pT,rT:B.rT,rIn:B.rIn,pInHot:B.pInHot,vwr:B.vwr,pe:B.pe,tankH:B.tankH,p8:B.p8},'+
 'relief:L.utils.relief,vb:L.sys.vent.block,ek:L.furniture.find(f=>f.t==="ek"),wh:L.furniture.find(f=>f.t==="heater"),dk:L.furniture.find(f=>f.t==="dhwkit"),mk:L.furniture.find(f=>f.t==="vbmark"),'+
 'rows:{relief:q("relief32").map(r=>r.qty),valve:q("valveBall").map(r=>r.qty),dhw:q("dhw").map(r=>r.name+"|"+r.note)},dhwName:ESTP.dhw.name}})()',c);
console.log(JSON.stringify(c.R));
"""
r = subprocess.run(['node', '-e', js, os.path.abspath('engine.js')], capture_output=True, text=True)
print(r.stderr.strip()[:300])
d = json.loads(r.stdout)
B = d['B']
print('B', B)
# заполнение даёт запас не меньше нормы, горячее — не выше pe
assert abs(B['rT'] - B['vwr']) < 0.3 and B['rT'] >= B['vwr'] - 1e-6 and B['pT'] <= B['pe'] + 1e-6 and 1.7 <= B['pFill'] <= 2.1, B
assert B['pInHot'] <= B['pe'] + 1e-6 and 2.0 < B['rIn'] < B['vwr'] and B.get('p8') is None, B
# водонагреватель — напольный, у вентблока, не на нём; котёл — между каналами зонта и котельной с зазором
vb, ek, wh = d['vb'], d['ek'], d['wh']
assert 'напольный' in d['dhwName'] and 'напольный' in wh['label'] and all('напольный' in s for s in d['rows']['dhw']), d['rows']
keep = 62.5 + 50
assert ek['x0'] > vb['x']['h'] + 62.5 and ek['x1'] < vb['x']['b'] - 62.5, (ek, vb)
# сброс клапанов: две воронки, труба в трап; в смете — метраж с запасом; краны — по схемам
rl = d['relief']
assert rl and len(rl['funnels']) == 2 and rl['d'] == 32 and 1500 < rl['len'] < 4000, rl
assert d['rows']['relief'] and d['rows']['relief'][0] >= rl['len'] / 1000 and d['rows']['valve'] == [5], d['rows']
f0 = rl['funnels'][0]
assert abs(f0['x'] - vb['x']['b']) >= keep - 1, ('воронка котла — вне зоны канала', f0)
# группа безопасности бака — не в фильтрах ввода (по y — севернее их)
assert d['dk']['y1'] <= 7780 and d['dk']['heater'] and d['mk'] and len(d['mk']['ch']) == 3, d['dk']
src = open('dom-13x9.html', encoding='utf-8').read()
assert 'насос и бак внутри' not in src and 'Встроенного в котёл бака 6–8' not in src and 'фильтр с обводом' not in src
print('engine ok')

URL = 'http://127.0.0.1:8772/index.html'
async def main():
    from playwright.async_api import async_playwright
    async with async_playwright() as p:
        b = await p.chromium.launch(args=['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'])
        pg = await (await b.new_context(viewport={'width': 390, 'height': 844}, has_touch=True, is_mobile=True)).new_page(); errs = []
        pg.on('pageerror', lambda e: errs.append(str(e)))
        await pg.goto(URL); await pg.wait_for_timeout(2000)
        ev = pg.evaluate
        await pg.click('#drawBtn'); await pg.wait_for_timeout(200); await pg.click('#drawMenu [data-tab="boiler"]'); await pg.wait_for_timeout(900)
        r = await ev("""(()=>{const t=document.querySelector('#sheetBody table.t.bp');const w=t.parentElement;
          const svg=[...document.querySelectorAll('#sheetBody svg.bp-fig')];const s2=svg[1].innerHTML;
          return {tw:t.scrollWidth,pw:w.clientWidth,figs:svg.length,vb:!!svg.find(s=>/Вентблок со стороны котельной/.test(s.getAttribute('aria-label'))),
            txt:document.getElementById('sheetBody').innerText.includes('напольный'), fill:/Заполнить холодную систему/.test(document.getElementById('sheetBody').innerText)}})()""")
        print('sheet', r)
        assert r['tw'] <= r['pw'] + 1 and r['figs'] == 4 and r['vb'] and r['txt'] and r['fill'], r
        await pg.keyboard.press('Escape'); await pg.wait_for_timeout(300)
        await ev("document.getElementById('vwalk').click()"); await pg.wait_for_timeout(1200)
        # на прогулке в котельной: нажатие на котёл — карточка; вне котельной — карточки нет
        await ev("(()=>{const w=__walk.s; w.x=1.6; w.z=8.5; w.yaw=0; w.pitch=0.08; __walk.fov(75); __rr();})()"); await pg.wait_for_timeout(1200)
        await pg.touchscreen.tap(150, 330); await pg.wait_for_timeout(700)
        c = await ev("(()=>{const c=document.getElementById('wkCard');return c.hidden?'':c.innerText})()")
        print('card', c[:80].replace('\n', ' '))
        assert 'Электрокотёл' in c and 'между каналами' in c, c
        await ev("document.querySelector('#wkCard [data-wc=\"x\"]').click()"); await pg.wait_for_timeout(200)
        assert await ev("document.getElementById('wkCard').hidden")
        print('errors', errs); assert not errs
        await b.close()
asyncio.run(main())
print('ok')
