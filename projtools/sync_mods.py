# engine.js — главный: разделы между маркерами переписать в файлы модулей
import sys, os
d = sys.argv[1]
t = open(os.path.join(d, 'engine.js'), encoding='utf-8').read()
M = {'FOUND': 'found15.engine.js', 'EST': 'est16.engine.js', 'PLAN': 'plan17.engine.js', 'MS': 'ms18.engine.js', 'EL': 'el18.engine.js', 'LV': 'lv18.engine.js', 'OD': 'od18.engine.js', 'WZ': 'wz18.engine.js', 'ST': 'st18.engine.js', 'GKL': 'gkl18.engine.js', 'BP': 'bp18.engine.js'}
for tag, fn in M.items():
    A, B = f'// =={tag} START==\n', f'\n// =={tag} END=='
    if A not in t: continue
    i = t.index(A) + len(A); j = t.index(B)
    p = os.path.join(d, fn)
    old = open(p, encoding='utf-8').read() if os.path.exists(p) else ''
    if old.rstrip() != t[i:j].rstrip():
        open(p, 'w', encoding='utf-8').write(t[i:j] + '\n'); print('synced', fn)
