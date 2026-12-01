import asyncio, json, os, re
from playwright.async_api import async_playwright
# ред. 39: вода и канализация, котёл вкл/выкл, КЗ, стальные трубы, ψ-отчёт, чердак, фановая труба, импорт > 2000 расходов
URL = 'http://127.0.0.1:8772/index.html'
async def main():
    async with async_playwright() as p:
        b = await p.chromium.launch(args=['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'])
        ctx = await b.new_context(viewport={'width': 1280, 'height': 900}, accept_downloads=True)
        pg = await ctx.new_page()
        errs = []; pg.on('pageerror', lambda e: errs.append(str(e)))
        await pg.goto(URL); await pg.wait_for_timeout(1300)
        await pg.evaluate("localStorage.clear()"); await pg.reload(); await pg.wait_for_timeout(1300)
        ev = pg.evaluate
        res = {}
        # раздел «Вода и канализация»
        await pg.click('#drawBtn'); await pg.wait_for_timeout(150); await pg.click('#drawMenu [data-tab="water"]'); await pg.wait_for_timeout(600)
        t = await ev("document.getElementById('sheetBody').innerText")
        res['water'] = {k: (k in t) for k in ['Коллектор санузлов', 'Коллектор котельной', 'PEX 25', 'Горячая вода', 'группа безопасности', 'П1', 'П3', 'Р1', 'бак 200']}
        res['water_svg'] = await ev("document.querySelectorAll('#sheetBody svg').length")
        res['water_bad'] = re.findall(r'undefined|NaN|Infinity|\[object', t)
        # проверки
        await pg.keyboard.press('Escape'); await pg.wait_for_timeout(300); await pg.click('#drawBtn'); await pg.wait_for_timeout(150); await pg.click('#drawMenu [data-tab="chk"]'); await pg.wait_for_timeout(600)
        t = await ev("document.getElementById('sheetBody').innerText")
        res['chk'] = {k: (k in t) for k in ['Вода и канализация', 'Фановая труба', 'Проветривание чердака', 'Отключение при КЗ', 'Зимовка недостроя', 'вкл/выкл']}
        res['chk_bad'] = re.findall(r'undefined|NaN|Infinity|\[object', t)
        await pg.keyboard.press('Escape'); await pg.wait_for_timeout(300)
        # фундамент: расчёт — ψ-отчёт и зимовка
        await pg.click('#drawBtn'); await pg.wait_for_timeout(150); await pg.click('#fdBtn'); await pg.wait_for_timeout(700)
        await pg.click('#fdApp .fp-nav [data-view="calc"]'); await pg.wait_for_timeout(600)
        t = await ev("document.getElementById('fdApp').innerText")
        res['fd'] = {k: (k in t) for k in ['Расчёт ψ узла', 'Зимовка недостроя', 'точка росы', 'Точка росы', 'L2D']}
        res['fd_rects'] = await ev("Math.max(0, ...[...document.querySelectorAll('#fdApp svg.secfig')].map(s => s.querySelectorAll('rect').length))")
        await pg.click('#fdApp .fp-nav [data-view="lv"]'); await pg.wait_for_timeout(600)
        t = await ev("document.getElementById('fdApp').innerText")
        res['fd_joint'] = 'шов стяжки' in t or 'Шов: кухня' in t or 'шов: кухня' in t
        await pg.keyboard.press('Escape'); await pg.wait_for_timeout(300)
        # электрощит: кабельный журнал
        await pg.click('#drawBtn'); await pg.wait_for_timeout(150); await pg.click('#elBtn'); await pg.wait_for_timeout(700)
        await pg.click('#elApp .fp-nav [data-view="cab"]'); await pg.wait_for_timeout(600)
        t = await ev("document.getElementById('elApp').innerText")
        res['el'] = {k: (k in t) for k in ['КЗ: сеть ≤', 'Как прокладывать', 'стальной', 'Отключение при коротком замыкании', 'худшем допустимом перекосе', 'стоит']}
        res['el_w24'] = re.findall(r'W24[^\n]*\n[^\n]*\n?[^\n]*3×4', t)[:1]
        res['el_bad'] = re.findall(r'undefined|NaN|Infinity|\[object', t)
        await pg.keyboard.press('Escape'); await pg.wait_for_timeout(300)
        # кровля: расчёт — проветривание и фановая
        await pg.click('#drawBtn'); await pg.wait_for_timeout(150); await pg.click('#roofBtn'); await pg.wait_for_timeout(700)
        await pg.click('#roofApp .fp-nav [data-view="calc"]'); await pg.wait_for_timeout(600)
        t = await ev("document.getElementById('roofApp').innerText")
        res['roof'] = {k: (k in t) for k in ['Проветривание холодных чердаков', 'ОК-02', 'свой вес бруса', 'п. 18.18']}
        await pg.click('#roofApp .fp-nav [data-view="gables"]'); await pg.wait_for_timeout(600)
        t = await ev("document.getElementById('roofApp').innerText")
        res['roof_step'] = 'ступень' in t
        await pg.keyboard.press('Escape'); await pg.wait_for_timeout(300)
        # импорт: 2001 разная операция и повтор
        await pg.click('#drawBtn'); await pg.wait_for_timeout(200)
        async with pg.expect_download() as dl:
            await pg.click('#projSave')
        d = await dl.value
        path = os.path.abspath('proj39.json'); await d.save_as(path)
        js = json.load(open(path, encoding='utf-8'))
        js['est']['facts'] = [{'id': f'imp{i:05d}', 'at': f'2026-10-01T10:{i // 60 % 60:02d}:{i % 60:02d}.000Z', 'd': '2026-10-01', 'st': 'zero', 't': f'Покупка {i}', 'shop': 'М', 'kind': 'mat', 's': 100 + i} for i in range(2001)]
        big = os.path.abspath('proj39_big.json'); json.dump(js, open(big, 'w', encoding='utf-8'), ensure_ascii=False)
        await ev("localStorage.clear()"); await pg.reload(); await pg.wait_for_timeout(1300)
        await pg.set_input_files('#projFile', big); await pg.wait_for_timeout(5000)
        f1 = await ev("JSON.parse(localStorage.getItem('dom13x9:est:fact') || '[]').length")
        await pg.set_input_files('#projFile', big); await pg.wait_for_timeout(5000)
        f2 = await ev("JSON.parse(localStorage.getItem('dom13x9:est:fact') || '[]').length")
        res['import'] = [f1, f2]
        print(json.dumps(res, ensure_ascii=False, indent=1))
        print('errors', errs)
        assert not errs, f'ошибки страницы: {errs[:3]}'
        assert res['import'][0] == res['import'][1] and res['import'][0] > 2000, f'большой файл: {res["import"]} (повтор не должен задваивать)'
        await ctx.close(); await b.close()
asyncio.run(main())
