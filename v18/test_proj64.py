import asyncio, json
from playwright.async_api import async_playwright
# ред. 64: прогулка от первого лица — вход, стены, проходы, нажатие на пол, джойстик, выход
URL = 'http://127.0.0.1:8772/index.html'
async def main():
    async with async_playwright() as p:
        b = await p.chromium.launch(args=['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'])
        pg = await (await b.new_context(viewport={'width': 390, 'height': 844}, has_touch=True, is_mobile=True)).new_page(); errs = []; pg.on('pageerror', lambda e: errs.append(str(e)))
        await pg.goto(URL); await pg.wait_for_timeout(1500)
        ev = pg.evaluate
        await ev("document.getElementById('vwalk').click()"); await pg.wait_for_timeout(600)
        st = await ev("[__st.walk, !document.getElementById('walkUI').hidden, getComputedStyle(document.getElementById('viewbar')).display, document.getElementById('wkRoom').textContent]")
        print('start', st)
        assert st[0] and st[1] and st[2] == 'none' and st[3] == 'Снаружи', 'вход в прогулку'
        r = await ev("(()=>{const w=__walk; let z=[]; for(let i=0;i<240;i++) w.move(0,-0.05); z.push(+w.s.z.toFixed(2)); w.room(); z.push(document.getElementById('wkRoom').textContent); return z;})()")
        print('north', r)
        assert 3.6 < r[0] < 3.9 and r[1].startswith('Холл'), 'через входную дверь и проём — до стены холла'
        r = await ev("(()=>{const w=__walk, s=w.s; s.x=3.0; s.z=6.0; let n=0; for(let i=0;i<100;i++) if(w.move(0.05,0)) n++; return [+s.x.toFixed(2)];})()")
        print('east from kitchen', r)
        assert r[0] < 4.5, 'стена кухни не пускает'
        await ev("(()=>{const s=__walk.s; s.x=5.67; s.z=8.0; s.yaw=0; s.pitch=-0.3; __rr();})()"); await pg.wait_for_timeout(400)
        await pg.mouse.click(195, 650); await pg.wait_for_timeout(2500)
        z = await ev("__walk.s.z"); print('tap', z); assert z < 7.9, 'нажатие на пол — идём'
        await ev("document.getElementById('wkExit').click()"); await pg.wait_for_timeout(500)
        en = await ev("[__st.walk, document.getElementById('walkUI').hidden]"); assert not en[0] and en[1], 'выход'
        print('errors', errs); assert not errs
        await b.close()
asyncio.run(main())
print('ok')
