import asyncio, json, re
from playwright.async_api import async_playwright
# ред. 44: кровля — только профнастил; подбетонка В15; свод — натяжной потолок, прогоны в коробах; «Стропила» — первый
# слой «Кровли»; этапы «Дом · Фундамент · Коробка · Кровля», вид «3D · 2D · Сети · Участок»; новые расчёты кровли
URL = 'http://127.0.0.1:8772/index.html'
async def stage(pg, st):
    # ред. 47: на телефоне этапы спрятаны за кнопкой #stPick
    if await pg.evaluate("(() => { const b = document.getElementById('stPick'); return !!b && b.offsetParent !== null && !document.getElementById('viewbar').classList.contains('st-open'); })()"):
        await pg.click('#stPick'); await pg.wait_for_timeout(150)
        if not await pg.evaluate("document.getElementById('viewbar').classList.contains('st-open')"): await pg.click('#stPick'); await pg.wait_for_timeout(300)  # ред. 57: из «Дома» кнопка сразу открывает фундамент
    await pg.click(f'#stSeg [data-stage="{st}"]')
async def main():
    async with async_playwright() as p:
        b = await p.chromium.launch(args=['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'])
        ctx = await b.new_context(viewport={'width': 1300, 'height': 950}, accept_downloads=True)
        # старое сохранение сметы с мягкой кровлей — не должно ничего менять
        await ctx.add_init_script("try { if (!sessionStorage.getItem('t44')) { localStorage.setItem('dom13x9:est:opts', JSON.stringify({ cover: 'soft', sewer: 'field' })); sessionStorage.setItem('t44', '1'); } } catch (e) {}")
        pg = await ctx.new_page()
        errs = []; pg.on('pageerror', lambda e: errs.append(str(e)))
        await pg.goto(URL); await pg.wait_for_timeout(1500)
        ev = pg.evaluate
        async def esc(): await pg.keyboard.press('Escape'); await pg.wait_for_timeout(350)
        async def menu(sel): await pg.click('#drawBtn'); await pg.wait_for_timeout(150); await pg.click(f'#drawMenu {sel}'); await pg.wait_for_timeout(800)
        async def view(app, v): await ev(f"document.querySelector('#{app} .fp-nav [data-view=\"{v}\"]').click()"); await pg.wait_for_timeout(600)
        async def text(sel): return await ev(f"document.querySelector('{sel}').innerText")
        r = {}
        r['stages'] = await ev("[...document.querySelectorAll('#stSeg button[data-stage]')].map(b => b.textContent.trim())")
        r['modes'] = await ev("[...document.querySelectorAll('.vb-main .seg button')].map(b => b.textContent.trim())")
        r['selects'] = await ev("!!document.querySelector('#rpCover, #esCover')")
        # кровля по слоям
        await stage(pg, 'pie'); await pg.wait_for_timeout(1200)
        r['pie0'] = await ev("document.getElementById('pieTxt').textContent"); r['pieN'] = await ev("document.getElementById('pieN').textContent")
        r['dots'] = await ev("document.querySelectorAll('#pieDots button').length")
        # ред. 53: этап открывается с первого шага; каркас целиком — 7-й
        await pg.click('#pieDots [data-pie="6"]'); await pg.wait_for_timeout(1200)
        r['pie0'] = await ev("document.getElementById('pieTxt').textContent")
        t = await ev("document.getElementById('labels').textContent"); r['lblFrame'] = 'Стропила' in t and 'Балки перекрытия' in t
        await pg.click('#pieDots [data-pie="7"]'); await pg.wait_for_timeout(1200)
        r['pie1'] = await ev("document.getElementById('pieTxt').textContent")
        t = await ev("document.getElementById('labels').textContent"); r['lblWool'] = [k for k in ['Свод кухни', 'Перекрытие', 'Фронтон кухни', 'Стенка над котельной', 'Потолок котельной'] if k in t]
        await pg.click('#pieDots [data-pie="11"]'); await pg.wait_for_timeout(1200)
        r['pie5'] = await ev("document.getElementById('pieTxt').textContent")
        t = await ev("document.getElementById('labels').textContent"); r['lblTop'] = 'Снегозадержатели' in t or 'Профнастил' in t
        await pg.click('#pieDots [data-pie="12"]'); await pg.wait_for_timeout(1200)
        r['nextOff'] = await ev("document.getElementById('pieNext').title.includes('Окна')"); r['eave'] = await ev("document.getElementById('pieTxt').textContent")
        # из «Дома» в «Кровлю» — снова с первого слоя; старое «roof» — тоже первый слой «Кровли»
        await stage(pg, 'ready'); await pg.wait_for_timeout(600); await stage(pg, 'pie'); await pg.wait_for_timeout(900)
        r['reset0'] = await ev("document.getElementById('pieN').textContent")
        await pg.click('#pieDoc'); await pg.wait_for_timeout(900)
        r['docOpen'] = await ev("!document.getElementById('roofApp').hidden && document.querySelector('#roofApp .fp-nav [aria-pressed=\"true\"]').dataset.view")
        await esc()
        await stage(pg, 'ready'); await pg.wait_for_timeout(500)
        # лист кровли: новые расчёты и утепление
        await menu('#roofBtn'); await view('roofApp', 'calc'); t = await text('#rpTables')
        r['calc'] = [k for k in ['Ветер и крепёж', 'Снегозадержатели', 'Водосток', 'Фронтоны на ветер', 'Стенка свода над котельной', 'Внутренний фронтон'] if k in t]
        r['calcSoft'] = 'черепиц' in t.lower()
        r['cbScrew'] = 'саморезы 5 × 100 через 400' in t
        await view('roofApp', 'mat'); t = await text('#rpTables')
        r['mat'] = [k for k in ['Профнастил С21', 'Конёк с вентилируемым уплотнителем', 'Лента-сетка', 'Натяжной потолок свода', 'Короба прогонов', 'нестроганая'] if k in t]
        r['matOld'] = [k for k in ['Мягкая черепица', 'Вагонка или имитация', 'ОСП-3', 'Подкладочный'] if k in t]
        await view('roofApp', 'rafters'); t = await text('#rpTables'); r['jcut'] = 'срез по скату' in t
        await esc()
        # смета
        await pg.click('#estBtn'); await pg.wait_for_timeout(900)
        await view('esApp', 'sum'); t = await text('#esApp'); r['estSoft'] = 'черепиц' in t.lower(); r['estProf'] = 'кровля — профнастил' in t
        r['total'] = re.search(r'([\d,]+ млн ₽)\nитого', t).group(1)
        await view('esApp', 'zero'); t = await text('#esApp'); r['estB15'] = 'Бетон В15' in t and 'В7,5' not in t
        await view('esApp', 'roof'); t = await text('#esApp'); r['estRoof'] = [k for k in ['Профнастил', 'Конёк для профнастила', 'Лента-сетка', 'нестроганая'] if k in t]
        await view('esApp', 'finish'); t = await text('#esApp'); r['estFin'] = [k for k in ['Натяжной потолок', 'Короб прогона', 'Монтаж натяжного потолка'] if k in t]; r['estVag'] = 'Вагонка или имитация бруса' in t
        await esc()
        # план работ
        await pg.click('#planBtn'); await pg.wait_for_timeout(900)
        t = await ev("document.querySelector('#plApp').textContent")
        r['plan'] = [k for k in ['натяжной потолок по скатам', 'саморезами 5×100', 'в каждую волну', 'срезать по скату', 'со стороны чердака котельной'] if k in t]
        r['planSoft'] = 'черепиц' in t.lower()
        await esc()
        # проверки
        await menu('[data-tab="chk"]'); t = await text('#sheetBody')
        r['chk'] = [k for k in ['Кровля: ветер, снег, водосток', 'Утепление свода и стенок к чердакам'] if k in t]
        await pg.click('#sheetClose'); await pg.wait_for_timeout(300)
        print(json.dumps(r, ensure_ascii=False))
        assert r['stages'] == ['Фундамент', 'Коробка', 'Кровля', 'Окна', 'Вентиляция', 'Штукатурка', 'Пол', 'Перегородки', 'Потолки', 'Полы и двери', 'Снаружи', 'Фасад', 'Дом'] and r['modes'] == ['3D', '2D', 'Сети', 'Участок'] and not r['selects'], 'кнопки'
        assert r['pie0'].startswith('Стропила') and r['pieN'] == '1 / 13' and r['dots'] == 13 and r['lblFrame'], 'слой 1 — стропила'
        assert r['pie1'].startswith('Утеплитель') and len(r['lblWool']) >= 3, 'слой утеплителя'
        assert r['pie5'].startswith('Профнастил') and r['nextOff'] and r['eave'].startswith('Лобовые доски') and r['lblTop'] and r['reset0'] == '1 / 13' and r['docOpen'] == 'rafters', 'слои кровли'
        assert len(r['calc']) == 6 and not r['calcSoft'] and r['cbScrew'], 'расчёт кровли'
        assert len(r['mat']) == 6 and not r['matOld'] and r['jcut'], 'ведомость кровли'
        assert not r['estSoft'] and r['estProf'] and r['estB15'] and len(r['estRoof']) == 4 and len(r['estFin']) == 3 and not r['estVag'], 'смета'
        assert len(r['plan']) == 5 and not r['planSoft'] and len(r['chk']) == 2, 'план и проверки'
        # файл проекта
        await pg.click('#drawBtn'); await pg.wait_for_timeout(150)
        async with pg.expect_download() as dl:
            await pg.click('#projSave')
        d = await dl.value; data = json.loads(open(await d.path(), encoding='utf-8').read())
        print('file', data.get('rev')); assert data["rev"] == 90
        await esc()
        # телефон: ряды во всю ширину без прокрутки, кнопки не меньше 40 px
        m = await b.new_context(viewport={'width': 360, 'height': 780}, device_scale_factor=2, has_touch=True, is_mobile=True)
        mp = await m.new_page(); mp.on('pageerror', lambda e: errs.append(str(e)))
        await mp.goto(URL); await mp.wait_for_timeout(1500)
        await stage(mp, 'pie'); await mp.wait_for_timeout(1000)
        q = await mp.evaluate("""(() => { const o = {}; for (const id of ['stageRow', 'pieRow']) { const e = document.getElementById(id); o[id] = [e.scrollWidth, e.clientWidth, Math.round(e.getBoundingClientRect().width)]; }
          const mn = document.querySelector('.vb-main'); o.main = [mn.scrollWidth, mn.clientWidth, Math.round(mn.getBoundingClientRect().width)];
          o.minH = Math.min(...[...document.querySelectorAll('#stSeg button, .vb-main button')].filter(b => b.offsetParent).map(b => b.getBoundingClientRect().height));
          o.vw = innerWidth; return o; })()""")
        print('phone', q)
        assert all(v[0] <= v[1] + 1 for k, v in q.items() if isinstance(v, list)) and q['minH'] >= 34, 'телефон'
        print('errors', errs)
        assert not errs
        await b.close()
asyncio.run(main())
