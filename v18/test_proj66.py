import asyncio
from playwright.async_api import async_playwright
# ред. 66: прогулка — контуры стен, стенка свода над котельной, щиты, поворот, скорость, угол обзора
URL = 'http://127.0.0.1:8772/index.html'
async def main():
    async with async_playwright() as p:
        b = await p.chromium.launch(args=['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'])
        pg = await (await b.new_context(viewport={'width': 390, 'height': 844}, has_touch=True, is_mobile=True)).new_page(); errs = []; pg.on('pageerror', lambda e: errs.append(str(e)))
        await pg.goto(URL); await pg.wait_for_timeout(1500)
        ev = pg.evaluate
        await ev("localStorage.removeItem('dom13x9.walkFov')")
        await ev("document.getElementById('vwalk').click()"); await pg.wait_for_timeout(700)
        n = await ev("__walk.edges()"); print('edges', n); assert n > 400, 'контуры стен'
        pn = await ev("__walk.panels().map(q => q.t)"); print('panels', pn); assert pn == ['epanel', 'lvbox'], 'щиты'
        # поворот: палец вправо — взгляд вправо (yaw растёт), вниз — взгляд вниз
        r = await ev("(()=>{const s=__walk.s; s.yaw=0; s.pitch=0; __walk.look(40, 30); return [s.yaw, s.pitch];})()")
        print('look', r); assert r[0] > 0 and r[1] < 0, 'поворот как у пальца'
        # угол обзора: по умолчанию 65° по ширине, на телефоне вертикаль шире; кнопка — по кругу
        f = await ev("[__walk.s.fov, __walk.vfov(), document.getElementById('wkFov').textContent]"); print('fov', f)
        assert f[0] == 65 and f[1] > 90 and f[2].endswith('65°'), 'обзор шире'
        seq = []
        for _ in range(3):
            await ev("document.getElementById('wkFov').click()"); seq.append(await ev("__walk.s.fov"))
        print('steps', seq); assert seq == [75, 55, 65], 'кнопка «Обзор»'
        await ev("__walk.fov(200)"); assert await ev("__walk.s.fov") == 90
        await ev("__walk.fov(65)")
        # скорость: 2 м/с — за секунду по свободному холлу больше 1,7 м
        await ev("(()=>{const s=__walk.s; s.x=5.2; s.z=4.1; s.yaw=Math.PI/2; s.pitch=0;})()")
        await pg.keyboard.down('KeyW'); await pg.wait_for_timeout(1000); await pg.keyboard.up('KeyW'); await pg.wait_for_timeout(150)
        x = await ev("__walk.s.x"); print('walked', x - 5.2); assert x - 5.2 > 1.6, 'быстрее'
        # широкий экран: угол — по высоте, как задан
        await pg.set_viewport_size({'width': 1300, 'height': 800}); await pg.wait_for_timeout(400)
        assert abs(await ev("__walk.vfov()") - 65) < 0.01
        sw = await ev("document.documentElement.scrollWidth"); assert sw <= 1300
        await ev("document.getElementById('wkExit').click()"); await pg.wait_for_timeout(500)
        assert await ev("__walk.edges()") == 0, 'вне прогулки контуров нет'
        print('errors', errs); assert not errs
        await b.close()
asyncio.run(main())
print('ok')
