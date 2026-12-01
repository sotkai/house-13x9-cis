import subprocess, json
# ред. 63: наружные стены и фронтоны — блок 300 D500 (было 400)
js = r"""
const E=require('./engine.js');const L=E.buildLayout(E.WALL_T,E.FOUND.W,E.FOUND.H,'fbs');
const fd=E.foundFbs(L,{f:100,g:500,rows:2},{drain:true}), M=E.msPlanCached(L,fd), est=E.estimateAll(L,fd,{});
const lc=E.lintelCheck(L), mc=E.masonryCheck(L), h=L.sys.heat, k=key=>est.rows.filter(r=>r.key===key).reduce((a,r)=>a+r.qty,0);
console.log(JSON.stringify({ T:L.T, n:E.lintN(L.T), lintOk:lc.rows.every(r=>r.ok), mas:mc.ok, last:M.rowsW[M.rowsW.length-1].h,
  w:M.blocks.map(b=>b.w), gab:L.sys.roof.gables.map(g=>g.th), rW:h.rWall, rMin:h.rMin, kob:h.kob, psi:E.floorPsi(100),
  xps60:k('xps60'), xps40:k('xps40'), posts:L.sys.roof.posts.length, wMas:[k('wMas400'),k('wMas250')], b:[k('block400'),k('block250')] }));
"""
r = json.loads(subprocess.check_output(['node', '-e', js], cwd='.').decode())
print(r)
assert r['T'] == 300 and r['n'] == 2 and r['w'] == [300, 250] and r['gab'] == [300, 250, 300], 'стена 300'
assert r['lintOk'] and r['mas'] and r['posts'] == 3, 'перемычки, кладка, стойки чердака не над дверями'
assert r['last'] == 147, 'доборный ряд в полблока'
assert r['rW'] >= r['rMin'] and r['kob']['ok'], 'теплозащита'
assert abs(r['psi'] - 0.135) < 1e-6, 'ψ узла у пола для стены 300'
assert r['xps60'] > 0 and r['xps40'] == 0, 'ЭППС 60 перед перемычками'
assert r['wMas'][1] < 12 and abs(r['wMas'][0] + r['wMas'][1] - (r['b'][0] + r['b'][1])) < 6, 'кладка 300 — в своей строке работ'
print('ok')
