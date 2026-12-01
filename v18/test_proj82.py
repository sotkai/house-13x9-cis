import subprocess, json, os
# ред. 82: потолки комнат — натяжные: в смете нет ГКЛ-потолка, есть полотно, закладные, монтаж и обрешётка под балками; потолок на 60 мм ниже балок
js = r"""
const E=require(process.argv[1]);const L=E.buildLayout(E.WALL_T,E.FOUND.W,E.FOUND.H,'fbs');const fd=E.foundFbs(L,{f:100,g:500,rows:2},{});
const e=E.estimateAll(L,fd,{});const q=k=>e.rows.filter(r=>r.key===k).reduce((s,r)=>s+r.qty,0);const rf=L.sys.roof;
console.log(JSON.stringify({s:q('stretchR'),w:q('wStretchR'),emb:q('stretchEmb'),old:e.rows.filter(r=>/ceilBoard|ceilPaint|wCeil/.test(r.key)).length,
 cb:{rows:rf.ceilBat.rows.length,m:rf.ceilBat.m},lin:(rf.mat.prof.cut.lin.find(l=>/обрешётка под балками/.test(l.name))||{}).m,dz:rf.z.ml-rf.z.ceil,keys:Object.keys(E.ESTP).filter(k=>/^ceil|wCeil/.test(k))}));
"""
r = subprocess.run(['node', '-e', js, os.path.abspath('engine.js')], capture_output=True, text=True)
print(r.stdout.strip(), r.stderr.strip()[:300])
d = json.loads(r.stdout)
assert d['s'] == d['w'] >= 70 and d['emb'] >= 15 and d['old'] == 0 and not d['keys']
assert d['dz'] == 60 and d['cb']['rows'] >= 25 and 150 < d['cb']['m'] < 260 and d['lin'] == d['cb']['m'], d
src = open('dom-13x9.html', encoding='utf-8').read()
assert 'ГКЛ или вагонка' not in src and 'потолок ГКЛ на профиле' not in src
print('ok')
