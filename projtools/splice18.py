# собрать page.tpl.html из частей: CSS и JS листов
import os, sys
d = sys.argv[1]
t = open(os.path.join(d, 'page.tpl.html'), encoding='utf-8').read()
rd = lambda n: open(os.path.join(d, n), encoding='utf-8').read()
CSS = ['floor14.css', 'roof14.css', 'found15.css', 'ms18.css', 'p3d18.css', 'el18.css', 'lv18.css', 'od18.css', 'wz18.css', 'st18.css', 'est16.css', 'plan17.css', 'pack18.css', 'ui47.css']
JS = ['floor14.part.js', 'roof14.part.js', 'found15.part.js', 'ms18.part.js', 'p3d18.part.js', 'el18.part.js', 'lv18.part.js', 'od18.part.js', 'wz18.part.js', 'st18.part.js', 'est16.part.js', 'plan17.part.js']
CSS = [n for n in CSS if os.path.exists(os.path.join(d, n))]
JS = [n for n in JS if os.path.exists(os.path.join(d, n))]
i = t.index('/* ---------- чертежи тёплого пола ---------- */'); j = t.index('</style>', i)
t = t[:i] + '\n'.join(rd(n) for n in CSS) + '\n' + t[j:]
i = t.index('// ---------- чертежи тёплого пола: лист поверх модели'); j = t.index('const $ = s => document.getElementById(s);')
t = t[:i] + '\n'.join(rd(n) for n in JS) + '\n' + t[j:]
open(os.path.join(d, 'page.tpl.html'), 'w', encoding='utf-8').write(t)
print('spliced', CSS, JS)
