import subprocess, json
# ред. 61: досчитаны опоры кровли, тяга дымохода, аэродинамика вентиляции; ред. 60: питание и пульт рекуператора
js = r"""
const E=require('./engine.js');const L=E.buildLayout(E.WALL_T,E.FOUND.W,E.FOUND.H,'fbs');
const c=L.sys.roof.calc.prof, a=E.ventAero(L), st=E.stPlan(L), el=L.sys.elec;
const J=id=>c.joints.rows.find(r=>r.id===id);
console.log(JSON.stringify({ stud:[J('stud').F,J('stud').T], seat:J('seat').ok, padS:J('padS').ok, purUp:J('purUp').ok, jok:c.joints.ok,
  need:a.need, vS:a.S.vTrunk, ok:a.ok, nS:a.S.paths.length, nX:a.X.paths.length, draft:st.draft,
  mvhr:el.groups.find(g=>g.key==='mvhr'), gen:el.gen.load, mvc:L.sys.smart.devices.filter(d=>d.k==='mvc').length,
  scen:el.scen.map(s=>s.items.some(i=>i[2]==='mvhr')) }));
"""
r = json.loads(subprocess.check_output(['node', '-e', js], cwd='.').decode())
print(r)
assert r['jok'] and r['seat'] and r['padS'] and r['purUp'], 'опоры кровли'
assert r['stud'][1] > r['stud'][0] > 0, 'шпилька Мауэрлата'
assert 30 < r['need']['sup'] < 150 and 30 < r['need']['ext'] < 150 and r['ok'], 'напор рекуператора'
assert r['nS'] == 5 and r['nX'] == 3 and r['vS'] <= 4, 'сеть вентиляции'
assert r['draft']['ok'] and r['draft']['p'] > 12, 'тяга'
assert r['mvhr']['cable'] == '3×1,5' and 'C10' in r['mvhr']['prot'] and r['mvc'] == 1, 'питание и пульт рекуператора'
assert all(r['scen']) and r['gen'] <= 5, 'рекуператор в часах нагрузки'
print('ok')
