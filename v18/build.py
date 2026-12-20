import base64, re, sys, pathlib
base = pathlib.Path(__file__).parent
eng = (base / 'engine.js').read_text(encoding='utf-8')
m = re.search(r'// ==ENGINE START==\n(.*?)// ==ENGINE END==', eng, re.S)
tpl = (base / 'page.tpl.html').read_text(encoding='utf-8')
out = tpl.replace('/*__ENGINE__*/', m.group(1).strip())
# шрифты — внутри страницы (fonts.css, woff2 в base64): без интернета вид тот же
fonts = (base / 'fonts.css').read_text(encoding='utf-8')
assert out.count('/*__FONTS__*/') == 1 and '</style' not in fonts
out = out.replace('/*__FONTS__*/', fonts.strip())
assert '/*__ENGINE__*/' not in out
# 3D-движок three.js r128 — внутри страницы: файл открывается без интернета и без CDN (тот же файл, что в npm three@0.128.0)
three = (base.parent / 'three' / 'package' / 'build' / 'three.min.js').read_text(encoding='utf-8')
assert '</script' not in three
cdn = '<script src="https://cdnjs.cloudflare.com/ajax/libs/three.js/r128/three.min.js"></script>'
assert out.count(cdn) == 1
out = out.replace(cdn, '<script id="three-r128">\n' + three.strip() + '\n</script>')
cover = (base.parent / 'assets' / 'house-exterior.webp').read_bytes()
assert out.count('__GUIDE_HOUSE__') == 1
out = out.replace('__GUIDE_HOUSE__', 'data:image/webp;base64,' + base64.b64encode(cover).decode('ascii'))
notices = ('LICENSE', 'licenses/Three-MIT.txt', 'licenses/Golos-Text-OFL.txt', 'licenses/Jura-OFL.txt')
terms = '\n\n'.join((base.parent / name).read_text(encoding='utf-8').strip() for name in notices)
assert '</script' not in terms.lower()
out = '<script type="text/plain" id="licence-text">\n' + terms + '\n</script>\n' + out
dst = base / 'dom-13x9.html'
dst.write_text(out, encoding='utf-8')
# Existing interaction tests enter the viewer directly. The production entry opens the guide.
test = out.replace('\nshowInitialHouseGuide();\n', '\n', 1)
# На тестовой странице доступен диагностический лист.
test = test.replace('data-tab="chk" data-menu-hidden hidden', 'data-tab="chk"', 1)
# отладочные ручки только для локальной копии
test = test.replace('const view = {', 'const view = window.__view = {', 1).replace('\n})();\n</script>', '\nwindow.__rr = requestRender; window.__bp = { model: () => bpModel(layout), pick: () => bpPick, sel: () => (bpSel ? bpSel.children.length : 0), scr: p => { const v = new THREE.Vector3(p[0] * MM, p[2] * MM, p[1] * MM).project(persp), r = canvas.getBoundingClientRect(); return [r.left + (v.x + 1) / 2 * r.width, r.top + (1 - v.y) / 2 * r.height, v.z]; } }; window.__fit = fit; window.__stageBuild = (st) => buildStage(layout, st); window.__house = () => house; window.__matKeys = () => { const m = new Map(); for (const [k, v] of Object.entries(mats)) m.set(v, k); for (const [k, v] of Object.entries(fm)) if (!m.has(v)) m.set(v, "fm." + k); return m; }; window.__rg = rebuildGeometry; window.__bf = () => buildFurniture(layout, 1.5); window.__fd = stageFd; window.__st = state; window.__walk = { s: walk, move: walkMove, tap: walkTap, look: walkLook, room: walkRoom, fov: walkSetFov, vfov: walkVFov, panels: () => panelItems(layout), edges: () => { let n = 0; house.traverse(o => { if (o.isLineSegments && o.material === fm.wEdge) n += o.geometry.attributes.position.count / 2; }); return n; }, cam: () => persp.fov }; window.__mats = () => { const n = { roof: 0, roofG: 0, wallIn: 0, ventG: 0, nv: 0 }; house.traverse(o => { if (o.isMesh && o.visible) for (const k of Object.keys(n)) if (o.material === mats[k]) n[k]++; }); return n; }; window.__ray = (nx, ny) => { const rc = new THREE.Raycaster(); rc.setFromCamera({ x: nx, y: ny }, persp); const h = rc.intersectObject(house, true).find(q => q.object.isMesh && q.object.visible); return h ? [Object.keys(mats).find(k => mats[k] === h.object.material) || h.object.material.type + ":" + (h.object.material.color ? h.object.material.color.getHexString() : ""), h.point.toArray().map(v => +v.toFixed(2))] : null; }; window.__part = { pick: partPick, show: partShow, info: d => partInfo(layout, d), sel: () => partSel, clear: () => partClear() };\n})();\n</script>', 1)
assert 'window.__view' in test and 'window.__rr' in test
# ред. 90: для проверки пересечений (clash3d.js) — каждая сетка из ящиков помнит свои ящики
test = test.replace('const m = new THREE.Mesh(geo, mat); m.castShadow = opts.cast !== false; m.receiveShadow = true;', 'const m = new THREE.Mesh(geo, mat); m.castShadow = opts.cast !== false; m.receiveShadow = true; if (!m.userData.boxes) m.userData.boxes0 = list;', 1)
assert 'm.userData.boxes0 = list' in test
test = test.replace('const elApp = initPanel();', 'const elApp = window.__el = initPanel();', 1)
assert 'window.__el' in test
test = test.replace('const lvApp = initLvPanel();', 'const lvApp = window.__lv = initLvPanel();', 1)
assert 'window.__lv' in test
# новые листы: window.__odApp и т. п.
test = re.sub(r'const (odApp|wzApp|stApp) = (init\w+)\(\);', r'const \1 = window.__\1 = \2();', test)
(base / 'test').mkdir(exist_ok=True)
(base / 'test' / 'index.html').write_text('<!doctype html><html><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1,viewport-fit=cover"><style>body{margin:0}</style></head><body>' + test + '</body></html>', encoding='utf-8')
print('built', dst, len(out), 'bytes')
