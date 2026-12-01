# вставить (или заменить) код комплекта печати в page.tpl.html — перед three.js, чтобы работал и без 3D
import os, sys
d = sys.argv[1]
p = os.path.join(d, 'page.tpl.html')
t = open(p, encoding='utf-8').read()
code = open(os.path.join(d, 'pack18.js'), encoding='utf-8').read().rstrip('\n') + '\n'
A, B = '// ---------- комплект чертежей на печать', '// ---------- конец комплекта ----------\n'
if A in t:
    i = t.index(A); j = t.index(B, i) + len(B)
    t = t[:i] + code + t[j:]
else:
    k = '// ---------- three.js ----------\nlet renderer;'
    assert t.count(k) == 1
    t = t.replace(k, code + '\n' + k)
open(p, 'w', encoding='utf-8').write(t)
print('pack ok')
