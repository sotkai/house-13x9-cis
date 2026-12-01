import asyncio, io
from PIL import Image
from playwright.async_api import async_playwright
# ред. 69: прогулка — скаты свода кухни-гостиной не сливаются с фронтонами (светлая и тёмная тема)
URL = 'http://127.0.0.1:8772/index.html'
async def main():
    async with async_playwright() as p:
        b = await p.chromium.launch(args=['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'])
        for theme in ('light', 'dark'):
            pg = await (await b.new_context(viewport={'width': 390, 'height': 844}, has_touch=True, is_mobile=True, color_scheme=theme, device_scale_factor=1)).new_page(); errs = []; pg.on('pageerror', lambda e: errs.append(str(e)))
            await pg.goto(URL); await pg.wait_for_timeout(1500)
            ev = pg.evaluate
            await ev("document.getElementById('vwalk').click()"); await pg.wait_for_timeout(700)
            for x, yaw in ((4.5, -1.5708), (1.5, 1.5708)):   # к западному фронтону и к стене у холла
                await ev(f"(()=>{{const s=__walk.s; s.x={x}; s.z=4.3; s.yaw={yaw}; s.pitch=0.45; __rr();}})()"); await pg.wait_for_timeout(400)
                hits = [await ev(f"__ray({nx}, {ny})") for nx, ny in ((-0.8, 0.85), (0.8, 0.85), (0, 0.1))]
                kinds = [h[0] for h in hits]; print(theme, x, kinds); assert kinds[0] != kinds[1] and kinds[2] not in kinds[:2], 'два ската и фронтон — разные'
                im = Image.open(io.BytesIO(await pg.screenshot())).convert('L')
                px = [im.getpixel((int((nx + 1) * 195), int((1 - ny) * 422))) for nx, ny in ((-0.8, 0.85), (0.8, 0.85), (0, 0.1))]
                print(' px', px); assert min(abs(px[0] - px[1]), abs(px[0] - px[2]), abs(px[1] - px[2])) >= 8, 'тона различимы'
            print('errors', errs); assert not errs
        await b.close()
asyncio.run(main())
print('ok')
