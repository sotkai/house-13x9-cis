import subprocess, json, os
# ред. 81: чердак и кровля в объёме — трубы вентблока, дымоход и фановая мимо балок, стропил, прогонов и воздуховодов;
# каналы вентблока внутри блока и под просветами стропил; решётки чердаков выше утеплителя; вентблок — в смете и плане работ
r = subprocess.run(['node', 'chk_attic81.js', os.path.abspath('engine.js')], capture_output=True, text=True)
print(r.stdout.strip())
assert r.returncode == 0, r.stdout
d = json.loads(r.stdout.splitlines()[0])
assert not d['bad'] and d['gW']['z'] >= d['zIns'] + 10
js = r"""
const E=require(process.argv[1]);const L=E.buildLayout(E.WALL_T,E.FOUND.W,E.FOUND.H,'fbs');
const vb=E.ventBlockMas(L,null);console.log(JSON.stringify({v:vb.v,pcs:vb.pcs,ch:vb.ch,len:vb.len}));
"""
r = subprocess.run(['node', '-e', js, os.path.abspath('engine.js')], capture_output=True, text=True)
print(r.stdout.strip(), r.stderr.strip()[:300])
v = json.loads(r.stdout)
assert v['ch'] == 3 and 0.8 < v['v'] < 1.4 and v['pcs'] >= 18
src = open('dom-13x9.html', encoding='utf-8').read()
assert 'blockDuct' in src and 'blockPipe' in src
print('ok')
