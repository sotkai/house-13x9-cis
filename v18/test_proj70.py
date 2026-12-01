import asyncio, json, subprocess
from playwright.async_api import async_playwright
# ред. 70: вариант щита без генератора (весь проект пересчитывается), дренаж выключен, Пурал, тонкая штукатурка, всё сами
URL = 'http://127.0.0.1:8772/index.html'
JS = r"""
const E=require('./engine.js');
const run=g=>{E.ELV.gen=g;const L=E.buildLayout(E.WALL_T,E.FOUND.W,E.FOUND.H,'fbs');const P=E.elecPanel(L);
 const fd=E.foundFbs(L,{f:100,g:500,rows:2},{drain:false});const e=E.estimateAll(L,fd,{});const k=x=>e.rows.filter(r=>r.key===x);
 return {vkey:L.vkey,gen:!!L.sys.elec.gen,res:P.lines.filter(l=>l.bus==='res').length,sa:P.dev.some(d=>d.id==='SA1'),wg:P.feeds.some(f=>f.W==='WG'),
  genDev:L.sys.elec.devices.some(d=>d.k==='gen'),bom:P.bom.map(b=>b[0]),rails:P.rails.filter(r=>r.sec!=='spare').length,rows:P.box.rows,
  over:P.rails.filter(r=>r.used+(r.lead||0)>P.box.per).length,used:P.used,I:P.checks.I.length,U:P.checks.U.length,ph:P.checks.ph.ok,
  chkGen:P.checks.gen,kzGen:P.checks.kz.gen,scen:L.sys.elec.scen.map(s=>s.id),
  drain:e.rows.some(r=>r.grp==='Дренаж'),prof:k('profSheet').map(r=>r.name),plaster:k('plasterM2').map(r=>r.name+'|'+r.note),wPl:k('wPlaster').map(r=>r.name)}};
console.log(JSON.stringify({on:run(true),off:run(false)}));
"""
async def main():
    eng = json.loads(subprocess.run(['node', '-e', JS], capture_output=True, text=True, check=True).stdout)
    on, off = eng['on'], eng['off']
    print('engine', json.dumps(eng, ensure_ascii=False)[:1500])
    assert on['gen'] and on['sa'] and on['wg'] and on['genDev'] and on['res'] > 0 and 'gen' in on['scen'], 'с генератором — как было'
    assert not off['gen'] and not off['sa'] and not off['wg'] and not off['genDev'] and off['res'] == 0 and 'gen' not in off['scen'], 'без генератора: ни резерва, ни SA1, ни вилки'
    assert 'genSwitch' not in off['bom'] and 'genInlet' not in off['bom'] and off['chkGen'] is None and off['kzGen'] is None
    assert off['vkey'] != on['vkey'], 'листы пересобираются при смене варианта'
    for v in (on, off):
        assert v['rails'] <= v['rows'] and v['over'] == 0 and not v['I'] and not v['U'] and v['ph'], 'щит в корпусе, сечения, ΔU и фазы'
        assert not v['drain'], 'дренаж выключен'
        assert 'Пурал' in v['prof'][0], v['prof']
        assert 'тонкослойная' in v['plaster'][0] and 'маяк' not in v['wPl'][0].replace('без маяков', ''), v['plaster']
    assert off['used'] < on['used']
    async with async_playwright() as p:
        b = await p.chromium.launch(args=['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'])
        r = {}
        for W, H in ((390, 844), (1400, 900)):
            ctx = await b.new_context(viewport={'width': W, 'height': H}, has_touch=W < 700)
            pg = await ctx.new_page(); errs = []; pg.on('pageerror', lambda e: errs.append(str(e)))
            await pg.goto(URL); await pg.wait_for_timeout(1500)
            ev = pg.evaluate
            await ev("document.getElementById('estBtn').click()"); await pg.wait_for_timeout(800)
            est0 = await ev("document.getElementById('esApp').innerText")
            await ev("document.getElementById('esBack').click()"); await pg.wait_for_timeout(300)
            await ev("document.getElementById('elBtn').click()"); await pg.wait_for_timeout(700)
            await ev("document.querySelector('#elApp [data-gen=\"0\"]').click()"); await pg.wait_for_timeout(1200)
            sub = await ev("document.getElementById('elSubtitle').textContent")
            diff = await ev("document.getElementById('elVarDiff').textContent")
            sch = await ev("document.querySelector('#elApp .el-main').textContent")
            await ev("document.querySelector('#elApp .fp-nav [data-view=\"din\"]').click()"); await pg.wait_for_timeout(500)
            din = await ev("document.getElementById('elTables').innerText")
            await ev("document.querySelector('#elApp .fp-nav [data-view=\"wire\"]').click()"); await pg.wait_for_timeout(800)
            wire = await ev("document.getElementById('elTables').innerText")
            sw = await ev("document.documentElement.scrollWidth")
            stored = await ev("localStorage.getItem('dom13x9:elv')")
            await ev("document.getElementById('elBack').click()"); await pg.wait_for_timeout(300)
            await ev("document.getElementById('estBtn').click()"); await pg.wait_for_timeout(800)
            est1 = await ev("document.getElementById('esApp').innerText")
            await ev("document.getElementById('esBack').click()"); await pg.wait_for_timeout(300)
            await pg.reload(); await pg.wait_for_timeout(1500)
            await ev("document.getElementById('elBtn').click()"); await pg.wait_for_timeout(700)
            after = await ev("document.getElementById('elSubtitle').textContent")
            await ev("document.querySelector('#elApp [data-gen=\"1\"]').click()"); await pg.wait_for_timeout(1000)
            back = await ev("document.getElementById('elSubtitle').textContent")
            r[W] = dict(sub=sub, diff=diff, sa='SA1' in sch, din='Ввод — на первой рейке, кросс-модуль — на второй' in din, wireGen='генератор' in wire.lower(), sw=sw, stored=stored,
                        estSami='своими силами' in est0 or 'сами' in est0, estChanged=est0 != est1, after=after, back=back, errs=errs)
            await ctx.close()
        print(json.dumps(r, ensure_ascii=False))
        for W, v in r.items():
            assert 'без генератора' in v['sub'] and 'с генератором: +' in v['diff'], v
            assert not v['sa'] and v['din'] and not v['wireGen'], f'{W}: в листах без генератора нет SA1 и генератора'
            assert v['sw'] <= W, f'{W}: прокрутка вбок'
            assert v['stored'] == '"off"' and 'без генератора' in v['after'] and 'с резервом' in v['back'], 'вариант запоминается'
            assert v['estSami'] and v['estChanged'], 'смета: всё сами, меняется с вариантом'
            assert not v['errs'], v['errs']
        await b.close()
    print('ok')
asyncio.run(main())
