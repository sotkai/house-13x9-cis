import subprocess, json, os
# ред. 80: воздуховоды рекуператора в объёме — три яруса; разные сети не касаются, стояки между балками, всё под стропилами, мимо лежня и стоек
r = subprocess.run(['node', 'chk_vent80.js', os.path.abspath('engine.js')], capture_output=True, text=True)
print(r.stdout.strip())
assert r.returncode == 0, r.stdout
d = json.loads(r.stdout.splitlines()[0])
assert not d['bad'] and d['ok'] and d['nS'] == 5 and d['nX'] == 3
assert d['lev']['sup'] < d['lev']['ext'] < d['lev']['out']
print('ok')
