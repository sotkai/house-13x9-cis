import asyncio, json
from playwright.async_api import async_playwright
# ред. 87: на карточках составных и запиленных досок — схема «Форма и запилы»; в 3D щита зубцы гребёнок входят в клеммы,
# гребёнок из одного аппарата нет, у кросс-модуля клеммы с винтами на шинах
URL = 'http://127.0.0.1:8772/index.html'
exec(open('test_proj45.py', encoding='utf-8').read().split('async def main')[0])
async def main():
    async with async_playwright() as p:
        b = await p.chromium.launch(args=['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'])
        pg = await b.new_page(viewport={'width': 390, 'height': 844}); errs = []; pg.on('pageerror', lambda e: errs.append(str(e)))
        await pg.goto(URL); await pg.wait_for_timeout(2000)
        await stage(pg, 'pie'); await pg.wait_for_timeout(800)
        ev = pg.evaluate
        GET = "(()=>{const c=document.getElementById('partCard'),s=c.querySelector('.pc-shape svg');return {has:!!s,cut:s?s.querySelectorAll('.ct').length:0,txt:s?[...s.querySelectorAll('text')].map(t=>t.textContent).join('|').replace(/[\u00a0\u202f]/g,' '):'',cap:(c.querySelector('.pc-cap')||{}).textContent||'',bad:/undefined|NaN/.test(c.innerHTML),w:s?s.getBoundingClientRect().width:0,fit:c.getBoundingClientRect().right<=innerWidth}})()"
        async def card(d):
            await ev(f"window.__part.show({d})"); await pg.wait_for_timeout(250); return await ev(GET)
        ml = await card("{k:'ml', id:'S'}")
        assert ml['has'] and ml['cut'] >= 3 and 'стык 5 830' in ml['txt'] and 'стык 11 510' in ml['txt'] and 'нахлёст 300' in ml['txt'] and 'вполдерева' in ml['cap'] and not ml['bad'] and ml['fit'] and ml['w'] > 200, ml
        rf = await card("{k:'raft', x:25, s:0}")
        assert rf['has'] and 'заготовка 5 640' in rf['txt'] and 'упор 65' in rf['txt'] and 'площадка 160' in rf['txt'] and '804' in rf['txt'] and '976' in rf['txt'] and not rf['bad'], rf
        jo = await card("{k:'joist', i:3}")
        assert jo['has'] and '60 по торцу' in jo['txt'] and not jo['bad'], jo
        pe = await card("{k:'purE'}")
        assert pe['has'] and 'стык 1 900' in pe['txt'] and 'встык' in pe['cap'], pe
        lz = await card("{k:'lezh'}")
        assert lz['has'] and not lz['bad'], lz
        # цельные без запилов — схемы нет
        for d in ("{k:'post', i:0}", "{k:'hdr', i:0}", "{k:'pur', id:'V', i:0}"):
            q = await card(d); assert not q['has'] and not q['bad'], (d, q)
        await ev("window.__part.clear()")
        # щит 3D
        await ev("window.__el.open()"); await pg.click('#elApp [data-view="d3"]'); await pg.wait_for_timeout(1800)
        for name in ('С генератором', 'Без генератора'):
            if name == 'Без генератора':
                await pg.get_by_role('button', name=name).click(); await pg.wait_for_timeout(2000)
                if await ev("document.querySelector('#elApp [data-view=\"d3\"]').getAttribute('aria-pressed')") != 'true':
                    await pg.click('#elApp [data-view="d3"]'); await pg.wait_for_timeout(1500)
            c = await ev("(()=>{const c=window.__p3dElChk;return {fails:c.fails,nh:c.hits.length,ni:c.inside.length,xd:c.xdTerms,sens:c.sens,ctl:c.ctl,hits:c.hits.slice(0,3)}})()")
            print(name, c)
            assert not c['fails'] and c['nh'] == 0 and c['ni'] == 0 and c['xd'] >= 5 and c['sens'] == 3 and c['ctl'] == 1, (name, c)
        await pg.get_by_role('button', name='С генератором').click(); await pg.wait_for_timeout(800)
        src = open('dom-13x9.html', encoding='utf-8').read()
        assert 'if (o0.length < 2) return;' in src and 'zTerm - 2.8' in src
        assert not errs, errs
        await b.close()
    print('ok 87')
asyncio.run(main())
