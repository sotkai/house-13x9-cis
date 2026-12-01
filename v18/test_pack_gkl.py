import asyncio, json, sys
from playwright.async_api import async_playwright
async def main():
    async with async_playwright() as p:
        b = await p.chromium.launch(args=['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'])
        for vw, vh, sch, tag in [(1280, 900, 'light', 'd'), (390, 844, 'dark', 'p')]:
            ctx = await b.new_context(viewport={'width': vw, 'height': vh}, device_scale_factor=1.5 if vw > 700 else 2, color_scheme=sch, is_mobile=vw < 700, has_touch=vw < 700)
            await ctx.add_init_script("window.__prints = 0; window.print = () => { window.__prints++; };")
            await ctx.add_init_script("localStorage.setItem('dom13x9:part', JSON.stringify('gkl'))")
            pg = await ctx.new_page()
            errs = []; pg.on('pageerror', lambda e: errs.append(str(e)))
            await pg.goto('http://127.0.0.1:8772/index.html'); await pg.wait_for_timeout(1400)
            # состояние листов до печати: кладка — ряд 4, стена LW
            if tag == 'd':
                await pg.click('#drawBtn'); await pg.click('#msBtn'); await pg.wait_for_timeout(400)
                await pg.select_option('#msRow', '4'); await pg.wait_for_timeout(200)
                await pg.keyboard.press('Escape'); await pg.wait_for_timeout(300)
            await pg.click('#drawBtn'); await pg.wait_for_timeout(200)
            await pg.click('#packBtn'); await pg.wait_for_timeout(500)
            print(tag, 'dialog', await pg.evaluate("!document.getElementById('pkDlg').hidden"), 'focus', await pg.evaluate("document.activeElement && document.activeElement.dataset.pk"))
            print(tag, 'items', await pg.evaluate("[...document.querySelectorAll('#pkList .pk-item')].map(l => l.querySelector('span').firstChild.textContent + ':' + l.querySelector('b').textContent + (l.querySelector('input').checked ? '+' : '-'))"))
            cnt = await pg.evaluate("document.getElementById('pkN').textContent"); print(tag, 'count', cnt)
            assert cnt.startswith('34 '), f'{tag}: в комплекте по умолчанию ожидалось 34 листа, а {cnt}'
            await pg.screenshot(path=f's18_pack_dlg_{tag}.png')
            if tag == 'p':
                # Escape закрывает окно и не трогает остальное
                await pg.keyboard.press('Escape'); await pg.wait_for_timeout(200)
                print(tag, 'closed by esc', await pg.evaluate("document.getElementById('pkDlg').hidden"))
                await ctx.close(); continue
            t0 = await pg.evaluate("performance.now()")
            await pg.click('#pkGo'); await pg.wait_for_timeout(2500)
            np_ = await pg.evaluate("window.__prints"); print(tag, 'prints', np_, 'msg', await pg.evaluate("document.getElementById('pkMsg').textContent"))
            assert np_ == 1, f'{tag}: окно печати вызвано {np_} раз'
            info = await pg.evaluate("""(() => { const p = document.getElementById('printPack'); if (!p) return null;
              return { n: p.children.length, cls: document.body.className, titles: [...p.querySelectorAll('.pk-stamp .t')].map(e => e.textContent),
                svgs: [...p.querySelectorAll('.pk-sheet')].map(s => s.querySelectorAll('.pk-svg').length), size: p.innerHTML.length,
                badUrl: [...p.querySelectorAll('[style*="url("]')].filter(e => { const m = e.getAttribute('style').match(/url\\(#([^)]+)\\)/g) || []; return m.some(u => !document.getElementById(u.slice(5, -1))); }).length,
                theme: document.documentElement.getAttribute('data-theme') }; })()""")
            print(tag, json.dumps(info, ensure_ascii=False)[:3000])
            # листы вернулись как были
            print(tag, 'sheets open after', await pg.evaluate("[...document.querySelectorAll('.fp-app')].filter(e => !e.hidden).map(e => e.id)"))
            await pg.emulate_media(media='print')
            await pg.pdf(path='pack_d.pdf', prefer_css_page_size=True, print_background=True)
            await pg.emulate_media(media='screen')
            await pg.keyboard.press('Escape'); await pg.wait_for_timeout(200)
            await pg.mouse.click(5, 300); await pg.wait_for_timeout(300)
            print(tag, 'pack removed after pointerdown', await pg.evaluate("!document.getElementById('printPack') && !document.body.classList.contains('pack-print')"))
            await pg.click('#drawBtn'); await pg.click('#msBtn'); await pg.wait_for_timeout(400)
            print(tag, 'ms row kept', await pg.evaluate("document.getElementById('msRow').value"), 'view', await pg.evaluate("document.querySelector('#msApp .fp-nav [aria-pressed=\"true\"]').dataset.view"))
            print(tag, 'errors', errs)
            assert not errs, f'{tag}: ошибки страницы {errs[:3]}'
            await ctx.close()
        await b.close()
asyncio.run(main())
