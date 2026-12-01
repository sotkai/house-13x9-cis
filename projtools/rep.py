# замены в файле: rep(path, [(old, new, count)])
import sys
def rep(path, pairs):
    t = open(path, encoding='utf-8').read()
    for i, pr in enumerate(pairs):
        old, new = pr[0], pr[1]
        n = pr[2] if len(pr) > 2 else 1
        c = t.count(old)
        if c != n:
            raise SystemExit(f'{path}: замена {i}: найдено {c}, ожидалось {n}\n--- {old[:200]}')
        t = t.replace(old, new)
    open(path, 'w', encoding='utf-8').write(t)
    print(path, 'ok', len(pairs))
