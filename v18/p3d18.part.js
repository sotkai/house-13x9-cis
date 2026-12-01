// ---------- щиты в 3D: общий просмотрщик (электрощит и слаботочный шкаф) ----------
// Размеры — в миллиметрах: x вправо, y вверх, z от стены к зрителю. Вращение — пальцем или мышью, масштаб — двумя пальцами
// или колесом. Нажатие на аппарат подсвечивает его и пишет, что это. Рендер — только когда что-то изменилось.
function p3dTex(w, h, draw) {
  const c = document.createElement('canvas'); c.width = Math.max(2, Math.round(w)); c.height = Math.max(2, Math.round(h));
  const g = c.getContext('2d'); draw(g, c.width, c.height);
  const t = new THREE.CanvasTexture(c); t.anisotropy = 4; t.encoding = THREE.sRGBEncoding; return t;
}
const P3D_FONT = '"Golos Text", system-ui, sans-serif';
// текст в canvas: по центру, ужимается по ширине
function p3dText(g, s, x, y, size, maxW, color = '#1d2124', weight = 600) {
  g.fillStyle = color; g.textAlign = 'center'; g.textBaseline = 'middle';
  let f = size; g.font = `${weight} ${f}px ${P3D_FONT}`;
  while (f > 6 && g.measureText(s).width > maxW) { f -= 1; g.font = `${weight} ${f}px ${P3D_FONT}`; }
  g.fillText(s, x, y);
}
function p3dMount(host, spec) {
  host.innerHTML = '';
  let R = null;
  try { R = new THREE.WebGLRenderer({ antialias: true }); } catch (e) { R = null; }
  if (!R || !R.getContext()) {
    host.innerHTML = '<p class="p3d-no">3D не открылось: браузер не даёт WebGL. Раскладка та же — во вкладке «Сборка».</p>';
    return { dispose() {}, reset() {} };
  }
  R.setPixelRatio(Math.min(2, window.devicePixelRatio || 1));
  R.outputEncoding = THREE.sRGBEncoding;
  const cv = R.domElement; cv.className = 'p3d-cv'; cv.setAttribute('aria-label', spec.label || '3D-вид щита'); cv.tabIndex = 0;
  host.appendChild(cv);
  const scene = new THREE.Scene();
  const css = getComputedStyle(host), bg = (css.getPropertyValue('--p3d-bg') || '').trim() || '#eef0ec';
  scene.background = new THREE.Color(bg);
  const cam = new THREE.PerspectiveCamera(30, 1, 20, 30000);
  scene.add(new THREE.HemisphereLight(0xffffff, 0x9aa0a6, 0.78));
  const d1 = new THREE.DirectionalLight(0xffffff, 0.62); d1.position.set(-500, 900, 1100); scene.add(d1);
  const d2 = new THREE.DirectionalLight(0xffffff, 0.22); d2.position.set(800, -300, 500); scene.add(d2);
  const group = new THREE.Group(); scene.add(group);
  const mats = new Map(), picks = [], owned = [];
  const mat = (c, o = {}) => {
    const k = c + JSON.stringify(o);
    if (!mats.has(k)) mats.set(k, new THREE.MeshStandardMaterial(Object.assign({ color: new THREE.Color(c), roughness: 0.62, metalness: 0 }, o)));
    return mats.get(k);
  };
  // коробка по центру (x, y, z), размеры (w, h, d); front — текстура на переднюю грань
  const box = (w, h, d, x, y, z, c, front = null, info = null, par = group) => {
    const geo = new THREE.BoxGeometry(w, h, d);
    let m = typeof c === 'string' ? mat(c) : c;
    if (front) { const fm = new THREE.MeshStandardMaterial({ map: front, roughness: 0.55 }); owned.push(fm, front); m = [m, m, m, m, fm, m]; }
    const mesh = new THREE.Mesh(geo, m); mesh.position.set(x, y, z); par.add(mesh); owned.push(geo);
    if (info) { mesh.userData.info = info; picks.push(mesh); }
    return mesh;
  };
  const cyl = (r, l, x, y, z, c, axis = 'z', info = null, par = group) => {
    const geo = new THREE.CylinderGeometry(r, r, l, 18); owned.push(geo);
    const mesh = new THREE.Mesh(geo, typeof c === 'string' ? mat(c) : c);
    if (axis === 'z') mesh.rotation.x = Math.PI / 2; else if (axis === 'x') mesh.rotation.z = Math.PI / 2;
    mesh.position.set(x, y, z); par.add(mesh);
    if (info) { mesh.userData.info = info; picks.push(mesh); }
    return mesh;
  };
  const tube = (path, segs, r, c, info = null, par = group, wire = null) => {
    const geo = new THREE.TubeGeometry(path, segs, r, 6, false); owned.push(geo);
    const mesh = new THREE.Mesh(geo, mat(c, { roughness: 0.45 })); par.add(mesh);
    if (info) { mesh.userData.info = info; picks.push(mesh); }
    if (wire != null) { mesh.userData.wire = wire; mesh.userData.samples = path.getSpacedPoints(Math.max(4, Math.min(60, Math.round(path.getLength() / 12)))); }
    return mesh;
  };
  // провод по ломаной [[x,y,z],…]: углы скруглены, сечение — кольцо из 8 точек (без скручивания по пути)
  const wire = (pts, r, c, info = null, id = null, par = group) => {
    const V3 = THREE.Vector3, Q = [];
    for (const p of pts) { const v = new V3(p[0], p[1], p[2]); if (!Q.length || v.distanceTo(Q[Q.length - 1]) > 0.05) Q.push(v); }
    if (Q.length < 2) return null;
    const P = [Q[0]];
    for (let i = 1; i < Q.length - 1; i++) {
      const a = Q[i - 1], b = Q[i], e = Q[i + 1], d1 = b.distanceTo(a), d2 = e.distanceTo(b), rr = Math.min(Math.max(2.2, r * 1.6), d1 / 2, d2 / 2);
      if (rr < 0.3) { P.push(b); continue; }
      const p0 = b.clone().lerp(a, rr / d1), p2 = b.clone().lerp(e, rr / d2);
      for (let k = 0; k <= 4; k++) { const t = k / 4; P.push(p0.clone().multiplyScalar((1 - t) * (1 - t)).addScaledVector(b, 2 * (1 - t) * t).addScaledVector(p2, t * t)); }
    }
    P.push(Q[Q.length - 1]);
    const n = P.length, RS = 8, pos = new Float32Array(n * RS * 3), nor = new Float32Array(n * RS * 3), idx = [];
    let N = null;
    for (let i = 0; i < n; i++) {
      const T = P[Math.min(n - 1, i + 1)].clone().sub(P[Math.max(0, i - 1)]).normalize();
      if (!N) { N = Math.abs(T.y) < 0.9 ? new V3(0, 1, 0) : new V3(1, 0, 0); }
      N = N.clone().addScaledVector(T, -N.dot(T)).normalize();
      const B = new V3().crossVectors(T, N);
      for (let j = 0; j < RS; j++) {
        const a = j / RS * Math.PI * 2, cx = Math.cos(a), sx = Math.sin(a), k = (i * RS + j) * 3;
        const nx = N.x * cx + B.x * sx, ny = N.y * cx + B.y * sx, nz = N.z * cx + B.z * sx;
        nor[k] = nx; nor[k + 1] = ny; nor[k + 2] = nz; pos[k] = P[i].x + nx * r; pos[k + 1] = P[i].y + ny * r; pos[k + 2] = P[i].z + nz * r;
      }
      if (i) for (let j = 0; j < RS; j++) { const a = (i - 1) * RS + j, b = (i - 1) * RS + (j + 1) % RS, c2 = i * RS + j, d = i * RS + (j + 1) % RS; idx.push(a, c2, b, b, c2, d); }
    }
    const geo = new THREE.BufferGeometry(); owned.push(geo);
    geo.setAttribute('position', new THREE.BufferAttribute(pos, 3)); geo.setAttribute('normal', new THREE.BufferAttribute(nor, 3)); geo.setIndex(idx);
    const mesh = new THREE.Mesh(geo, mat(c, { roughness: 0.45, side: THREE.DoubleSide })); par.add(mesh);
    if (info) { mesh.userData.info = info; picks.push(mesh); }
    if (id != null) { mesh.userData.wire = id; mesh.userData.samples = P; }
    return mesh;
  };
  // общий объект: щелчок по любой его части — одна подсказка, рамка — вокруг всего
  const unit = (info, par = group) => { const g = new THREE.Group(); g.userData.info = info; par.add(g); return g; };
  const size = spec.build({ THREE, group, box, cyl, tube, wire, mat, unit, tex: p3dTex, text: p3dText });
  // ---- камера: вращение вокруг центра, сдвиг, масштаб ----
  const ctr0 = new THREE.Vector3(0, size.cy || 0, size.d / 2), ctr = ctr0.clone();
  const V0 = { yaw: spec.yaw ?? 0.42, pitch: spec.pitch ?? 0.16, zoom: 1 };
  let V = Object.assign({}, V0), fitD = 1000, raf = 0, panMode = false;
  const fit = () => {
    const w = host.clientWidth || 300, h = host.clientHeight || 300;
    R.setSize(w, h, false); cam.aspect = w / h;
    const vf = cam.fov * Math.PI / 180, hf = 2 * Math.atan(Math.tan(vf / 2) * cam.aspect);
    fitD = Math.max(size.w / 2 / Math.tan(hf / 2), size.h / 2 / Math.tan(vf / 2)) * 1.12 + size.d / 2;
  };
  const place = () => {
    const dist = fitD * V.zoom, cp = Math.cos(V.pitch);
    cam.position.set(ctr.x + dist * Math.sin(V.yaw) * cp, ctr.y + dist * Math.sin(V.pitch), ctr.z + dist * Math.cos(V.yaw) * cp);
    cam.lookAt(ctr); cam.updateProjectionMatrix(); cam.updateMatrixWorld();
  };
  const draw = () => { raf = 0; place(); R.render(scene, cam); };
  const ask = () => { if (!raf) raf = requestAnimationFrame(draw); };
  // сдвиг на dx, dy пикселей экрана — щит идёт за пальцем; не дальше края щита
  const pan = (dx, dy) => {
    const h = host.clientHeight || 300, k = 2 * fitD * V.zoom * Math.tan(cam.fov * Math.PI / 360) / h;
    const rt = new THREE.Vector3().setFromMatrixColumn(cam.matrixWorld, 0), upv = new THREE.Vector3().setFromMatrixColumn(cam.matrixWorld, 1);
    ctr.addScaledVector(rt, -dx * k).addScaledVector(upv, dy * k);
    ctr.x = Math.max(ctr0.x - size.w * 0.6, Math.min(ctr0.x + size.w * 0.6, ctr.x));
    ctr.y = Math.max(ctr0.y - size.h * 0.6, Math.min(ctr0.y + size.h * 0.6, ctr.y));
    ctr.z = Math.max(-size.d, Math.min(size.d * 2, ctr.z));
  };
  fit(); draw();
  const ro = typeof ResizeObserver !== 'undefined' ? new ResizeObserver(() => { fit(); ask(); }) : null;
  if (ro) ro.observe(host);
  // ---- выбор: выбранное — оранжевым; если это провод — остальные провода бледнеют ----
  const wires = [];
  group.traverse(q => { if (q.isMesh && q.userData.wire != null) wires.push(q); });
  const hiMats = new Map(), dim = new THREE.MeshStandardMaterial({ color: 0xb9bec2, transparent: true, opacity: 0.18, depthWrite: false });
  const hi = m => { if (!hiMats.has(m)) { const c = m.clone(); c.emissive = new THREE.Color(0xe0661a); c.emissiveIntensity = 0.55; hiMats.set(m, c); } return hiMats.get(m); };
  const wireHi = new THREE.MeshStandardMaterial({ color: 0xff7a1a, emissive: 0xff5a00, emissiveIntensity: 0.55, roughness: 0.4 });
  let lit = [];
  const clearSel = () => { for (const [o, m] of lit) o.material = m; lit = []; };
  const select = obj => {
    clearSel();
    if (!obj) { if (spec.onPick) spec.onPick(null); ask(); return; }
    const on = new Set();
    if (obj.userData.wire != null) for (const w of wires) { if (w.userData.wire === obj.userData.wire) on.add(w); }
    else obj.traverse(q => { if (q.isMesh) on.add(q); });
    const isW = obj.userData.wire != null;
    for (const o of on) { lit.push([o, o.material]); o.material = isW ? wireHi : Array.isArray(o.material) ? o.material.map(hi) : hi(o.material); }
    if (obj.userData.wire != null) for (const w of wires) if (!on.has(w)) { lit.push([w, w.material]); w.material = dim; }
    if (spec.onPick) spec.onPick(obj.userData.info);
    ask();
  };
  // провод тонкий: если палец попал в корпус, рейку или мимо — берём ближайший провод на экране в пределах 18 px
  const ray = new THREE.Raycaster();
  const v3 = new THREE.Vector3();
  const nearWire = (sx, sy, r) => {
    let best = null, bd = 18;
    for (const w of wires) {
      const P = w.userData.samples; if (!P) continue;
      let prev = null;
      for (const q of P) {
        v3.copy(q).project(cam); const x = (v3.x + 1) / 2 * r.width, y = (1 - v3.y) / 2 * r.height;
        if (prev) {
          const ax = prev[0], ay = prev[1], ddx = x - ax, ddy = y - ay, L2 = ddx * ddx + ddy * ddy;
          const t = L2 ? Math.max(0, Math.min(1, ((sx - ax) * ddx + (sy - ay) * ddy) / L2)) : 0;
          const d = Math.hypot(sx - ax - t * ddx, sy - ay - t * ddy);
          if (d < bd) { bd = d; best = w; }
        }
        prev = [x, y];
      }
    }
    return best;
  };
  const pickAt = (cx, cy) => {
    const r = cv.getBoundingClientRect(), sx = cx - r.left, sy = cy - r.top;
    ray.setFromCamera(new THREE.Vector2(sx / r.width * 2 - 1, -(sy / r.height) * 2 + 1), cam);
    const hit = ray.intersectObjects(group.children, true).find(h => { let o = h.object; while (o && !o.userData.info) o = o.parent; return !!o; });
    let o = hit ? hit.object : null;
    while (o && !o.userData.info) o = o.parent;
    if (!o || (o.userData.info && o.userData.info.bg)) { const w = nearWire(sx, sy, r); if (w) o = w; }
    select(o);
  };
  // ---- жесты: один палец — крутить (или двигать в режиме «Двигать»), два — двигать и приближать; мышь: правая кнопка или Shift — двигать ----
  const pts = new Map();
  let moved = 0, pinch0 = 0, zoom0 = 1, mid = null, btnPan = false;
  const clampV = () => { V.yaw = Math.max(-1.35, Math.min(1.35, V.yaw)); V.pitch = Math.max(-0.6, Math.min(1.1, V.pitch)); V.zoom = Math.max(0.12, Math.min(2.2, V.zoom)); };
  const midOf = () => { const [a, b] = [...pts.values()]; return { x: (a.x + b.x) / 2, y: (a.y + b.y) / 2, d: Math.hypot(a.x - b.x, a.y - b.y) }; };
  cv.addEventListener('contextmenu', e => e.preventDefault());
  cv.addEventListener('pointerdown', e => {
    cv.setPointerCapture(e.pointerId); pts.set(e.pointerId, { x: e.clientX, y: e.clientY }); moved = 0;
    btnPan = e.button === 2 || e.shiftKey;
    if (pts.size === 2) { mid = midOf(); pinch0 = mid.d; zoom0 = V.zoom; }
  });
  cv.addEventListener('pointermove', e => {
    const p = pts.get(e.pointerId); if (!p) return;
    const dx = e.clientX - p.x, dy = e.clientY - p.y; p.x = e.clientX; p.y = e.clientY; moved += Math.abs(dx) + Math.abs(dy);
    if (pts.size === 1) { if (panMode || btnPan) pan(dx, dy); else { V.yaw -= dx * 0.008; V.pitch += dy * 0.008; } }
    else if (pts.size === 2 && pinch0) { const m = midOf(); V.zoom = zoom0 * pinch0 / Math.max(10, m.d); pan(m.x - mid.x, m.y - mid.y); mid = m; }
    clampV(); ask();
  });
  const up = e => {
    const was = pts.size; pts.delete(e.pointerId);
    if (was === 1 && moved < 8 && e.type === 'pointerup') pickAt(e.clientX, e.clientY);
    if (pts.size < 2) { pinch0 = 0; mid = null; }
    if (pts.size === 1) moved = 99;   // второй палец отпущен — не считать это нажатием
  };
  cv.addEventListener('pointerup', up); cv.addEventListener('pointercancel', up);
  cv.addEventListener('wheel', e => { e.preventDefault(); V.zoom *= Math.exp(e.deltaY * 0.0012); clampV(); ask(); }, { passive: false });
  cv.addEventListener('keydown', e => {
    const k = { ArrowLeft: [0.12, 0], ArrowRight: [-0.12, 0], ArrowUp: [0, -0.1], ArrowDown: [0, 0.1] }[e.key];
    if (k && e.shiftKey) { e.preventDefault(); pan(-k[0] * 300, k[1] * 300); ask(); }
    else if (k) { e.preventDefault(); V.yaw += k[0]; V.pitch += k[1]; clampV(); ask(); }
    else if (e.key === '+' || e.key === '=') { V.zoom /= 1.15; clampV(); ask(); } else if (e.key === '-') { V.zoom *= 1.15; clampV(); ask(); }
  });
  return {
    reset() { V = Object.assign({}, V0); ctr.copy(ctr0); select(null); },
    setPan: on => { panMode = !!on; },
    zoomBy: f => { V.zoom *= f; clampV(); ask(); },
    pickXY: (x, y) => { const r = cv.getBoundingClientRect(); pickAt(r.left + x, r.top + y); },
    select: id => { const o = []; group.traverse(q => { if (q.userData.info && q.userData.info.id === id) o.push(q); }); select(o[0] || null); },
    view: () => Object.assign({}, V, { picks: picks.length }),
    look: (x, y, z, o = {}) => { ctr.set(x, y, z); Object.assign(V, o); clampV(); ask(); },
    dispose() {
      if (raf) cancelAnimationFrame(raf); if (ro) ro.disconnect();
      clearSel(); for (const m of hiMats.values()) m.dispose(); dim.dispose(); wireHi.dispose();
      for (const o of owned) o.dispose(); for (const m of mats.values()) m.dispose();
      R.dispose(); if (R.forceContextLoss) R.forceContextLoss(); cv.remove();
    }
  };
}

// ---- электрощит: корпус, рейки, аппараты как в «Сборке щита», провода — заново по правилам щита ----
// Провода не копируют лист «Подключение», а прокладываются заново: из клеммы — коротко вверх или вниз в канал между рейками,
// по каналу — на своей высоте и своей глубине, между каналами — по боковым коробам, к шинам N и PE — по правому коробу вниз.
// Кабели линий — снизу, за рейками, у каждого ряда свой слой по глубине; PE кабеля — сразу на шину PE внизу.
const P3D_EL = { mod: 17.5, bodyH: 90, body: 50, nose: 16, noseH: 45, LS: 4.4, rw: 1.7, step: 4.5 };
const P3D_PH = { L1: ['#7a4a2a', 'L1 — коричневый'], L2: ['#232629', 'L2 — чёрный'], L3: ['#8f969b', 'L3 — серый'], N: ['#2f6fd1', 'N — синий'], PE: ['#4fa83a', 'PE — жёлто-зелёный'], S: ['#e0a100', 'датчика тока — тонкий, жёлтый'] };
const P3D_XD = [['#2f6fd1', 'N'], ['#7a4a2a', 'L1'], ['#25282b', 'L2'], ['#8f969b', 'L3']];
const p3dHH = k => (k === 'pet' ? 25 : k === 'xd' ? 35 : 45);
// что с чем соединено — по клеммам «Подключения»; аппараты под гребёнкой питаются зубцами, провод — только в крайний
function p3dElNet(WR) {
  const { M, G } = WR, devs = new Map(M.all.map(o => [o.d.id, o]));
  const wires = [], cables = [], fails = [];
  const near = (a, b) => Math.abs(a[0] - b[0]) < 0.6 && Math.abs(a[1] - b[1]) < 0.6;
  const cand = G.polys.filter(q => !q.bar && !q.hub && !q.stripe && q.pts.length >= 2);
  const key = p => `${Math.round(p[0] * 2)}:${Math.round(p[1] * 2)}`;
  const par = cand.map((_, i) => i), root = i => (par[i] === i ? i : (par[i] = root(par[i])));
  const at = new Map();
  cand.forEach((q, i) => { for (const p of [q.pts[0], q.pts[q.pts.length - 1]]) { const k = key(p); if (at.has(k)) { const j = at.get(k); if (cand[j].ph === q.ph) par[root(i)] = root(j); } else at.set(k, i); } });
  const chainOf = t => { const i = at.get(key([t.x, t.y])); return i == null ? null : root(i); };
  const phOf = t => {
    const n = t.net;
    if (/^(w0|q|t):L\d$/.test(n)) return n.split(':')[1];
    if (n === 'nM' || n === 'rN' || n === 'g:N') return 'N';
    if (n === 'pe') return 'PE';
    if (n === 'g:L') return 'L1';
    const q = cand.find(q => near(q.pts[0], [t.x, t.y]) || near(q.pts[q.pts.length - 1], [t.x, t.y]));
    return q && q.ph in P3D_PH ? q.ph : 'L1';
  };
  const tk = t => `${t.d}.${t.side}${t.i}`;
  const teeth = new Set();
  for (const u of G.combs || []) for (const o of u.items) if (o !== u.fd) { teeth.add(o.d.id + '.top0'); if (u.p === 2) teeth.add(o.d.id + '.top1'); }
  const T = G.terms.filter(t => !teeth.has(tk(t)) && devs.has(t.d));
  const dv = t => ({ t: 'dev', id: t.d, side: t.side, i: t.i, x: t.x });
  const add = (a, b, ph, o = {}) => wires.push(Object.assign({ a, b, ph, r: P3D_EL.rw }, o));
  const cab = c => { c.idx = cables.length; cables.push(c); return c; };
  const core = c => ({ t: 'core', c: c.idx });
  const done = new Set(['ctl']);
  // ввод W0 — снизу: фазы в QS1, N — на шину N, PE — сразу на шину PE
  const w0t = T.filter(t => t.net.startsWith('w0:'));
  if (w0t.length) {
    const c = cab({ id: 'W0', from: 'bot', k: devs.get(w0t[0].d).k, r: 5, col: '#2a2e32', pe: true,
      info: { t: 'Кабель ввода W0', s: 'от щита учёта: L1–L3 — в QS1 снизу, N — на шину N, PE — на шину PE' } });
    for (const t of w0t) add(core(c), dv(t), phOf(t));
    add(core(c), { t: 'bus', bus: 'N' }, 'N');
    for (const t of w0t) done.add(t.net);
  }
  // кабели линий: жилы — в нижние клеммы своего аппарата
  for (const tg of G.tags || []) {
    if (!tg.cable || !tg.l) continue;
    const c = cab({ id: tg.l.W, from: 'bot', k: tg.k, r: 3.6, col: '#d9d9d4', pe: !!tg.peStart,
      info: { t: `Кабель ${tg.l.W} · ${tg.l.cable}`, s: `${tg.l.name}; ${tg.l.len} м; в щите — ${tg.dev}` } });
    for (const cs of tg.cs) {
      const t = G.terms.find(q => q.d === tg.dev && q.side === 'bot' && Math.abs(q.x - cs.x) < 0.6);
      if (t) add(core(c), dv(t), cs.ph); else fails.push(`жила ${cs.ph} кабеля ${tg.l.W}: нет клеммы`);
    }
    if (tg.nStart) {
      const q = G.polys.find(q => q.ncore && q.tag === tg.dev), e = q && q.pts[q.pts.length - 1], t = e && G.terms.find(t => near([t.x, t.y], e));
      if (t) add(core(c), dv(t), 'N'); else fails.push(`N кабеля ${tg.l.W}: нет клеммы`);
    }
    done.add(tg.net);
  }
  // кабель генератора WG — сверху, по правому коробу
  const gt = T.filter(t => t.net === 'g:L' || t.net === 'g:N');
  if (gt.length) {
    const c = cab({ id: 'WG', from: 'top', k: devs.get(gt[0].d).k, r: 3.8, col: '#2a2e32',
      info: { t: 'Кабель генератора WG · 3×4', s: 'от вилки XP1 на фасаде: L и N — в переключатель SA1 сверху, PE — на шину PE' } });
    for (const t of gt) add(core(c), dv(t), phOf(t));
    add(core(c), { t: 'bus', bus: 'PE' }, 'PE');
    done.add('g:L'); done.add('g:N');
  }
  // заземление: контур — на XT1, УЗИП — на XT1, XT1 — перемычкой на шину PE
  const pt = T.filter(t => t.net === 'pe'), xt = pt.find(t => devs.get(t.d).d.kind === 'pet');
  for (const t of pt) {
    const kd = devs.get(t.d).d.kind;
    if (kd === 'pet') { if (t.side === 'top') add({ t: 'gnd' }, dv(t), 'PE', { r: 2.4 }); else if (t.i === 1) add(dv(t), { t: 'bus', bus: 'PE' }, 'PE', { r: 2.4 }); }
    else if (kd === 'spd' && xt) { const b = pt.find(q => q.d === xt.d && q.side === 'bot' && q.i === 0); add(dv(t), b ? dv(b) : { t: 'bus', bus: 'PE' }, 'PE'); }
    else add(dv(t), { t: 'bus', bus: 'PE' }, 'PE');
  }
  if (!xt) { const c = cab({ id: 'GND', from: 'top', k: 0, r: 2.6, col: P3D_PH.PE[0], info: { t: 'Заземление ПуГВ 1×16', s: 'от контура заземления — на шину PE' } }); add(core(c), { t: 'bus', bus: 'PE' }, 'PE', { r: 2.4 }); }
  done.add('pe');
  // нули — каждый своим проводом на шину N
  for (const t of T.filter(t => t.net === 'nM')) add(dv(t), { t: 'bus', bus: 'N' }, 'N');
  done.add('nM');
  const byNet = new Map();
  for (const t of T) { if (done.has(t.net)) continue; if (!byNet.has(t.net)) byNet.set(t.net, []); byNet.get(t.net).push(t); }
  for (const [net, ts] of byNet) {
    // через кросс-модуль: вход шины — от источника, выходы — к нагрузкам; пары — по цепочкам листа
    if (ts.some(t => t.d === G.xd)) {
      const xs = ts.filter(t => t.d === G.xd), os = ts.filter(t => t.d !== G.xd), used = new Set();
      for (const x of xs) {
        const ch = chainOf(x);
        let m = os.find(t => !used.has(t) && ch != null && chainOf(t) === ch);
        if (!m) m = os.find(t => !used.has(t) && (x.role === 'in' ? t.role === 'out' : t.role !== 'out'));
        if (m) { used.add(m); add(m.role === 'out' ? dv(m) : dv(x), m.role === 'out' ? dv(x) : dv(m), phOf(m)); }
        else fails.push(`${tk(x)}: не с чем соединить`);
      }
      for (const t of os) if (!used.has(t)) fails.push(`${tk(t)}: нет пары на ${G.xd}`);
      continue;
    }
    const outs = ts.filter(t => t.role === 'out'), ins = ts.filter(t => t.role !== 'out');
    if (!outs.length || !ins.length) { if (ts.length > 1) fails.push(`${net}: нет источника`); continue; }
    if (outs.length === 1) for (const t of ins) add(dv(outs[0]), dv(t), phOf(t));
    else ins.forEach((t, i) => { if (outs[i]) add(dv(outs[i]), dv(t), phOf(t)); else fails.push(`${tk(t)}: нет пары`); });
  }
  // реле приоритета: на проводе каждой фазы от реле напряжения — датчик тока (кольцо), от него тонкий провод в KA1 снизу;
  // сверху из KA1 — кабель управления 2×0,75 к электрокотлу
  const ka = M.all.find(o => o.d.kind === 'pw'), sens = [];
  if (ka) {
    const src = G.terms.filter(t => /^t:L\d$/.test(t.net) && t.role === 'out' && t.side === 'bot' && devs.has(t.d) && devs.get(t.d).d.kind === 'vr').sort((a, b) => a.x - b.x);
    src.forEach((t, j) => { const e = { t: 'dev', id: ka.d.id, side: 'bot', i: j, x: ka.x + ka.w * (j + 1) / (src.length + 1) }; sens.push({ src: t, at: e, ph: t.net.split(':')[1] }); add(dv(t), e, 'S', { r: 0.8, sens: true }); });
    const ct = G.terms.find(t => t.d === ka.d.id && t.net === 'ctl');
    if (ct) add({ t: 'out' }, dv(ct), 'S', { r: 1.4 });
  }
  return { wires, cables, devs, fails, combs: G.combs || [], sens, ka: ka ? ka.d.id : null };
}
function p3dElBuild(P, S, WR) {
  const D = P3D_EL, per = P.box.per, nR = P.rails.length, Wp = per * D.mod, LS = D.LS;
  const NET = WR ? p3dElNet(WR) : { wires: [], cables: [], devs: new Map(), fails: [], combs: [] };
  const rail = Math.max(50, Math.ceil(12 + 8.4 * Math.max(0, nR - 1) + 3.6 + 3));
  const zDev = rail + 7.5, zTerm = zDev + D.body - 10, zH = zDev + 22.5, zR = zDev + 10.5, zDuct = 30;
  const zFront = zDev + D.body + D.nose + 18, depth = zFront + 14, zHead = zH - 9;
  const zCab = k => 12 + 8.4 * k;
  const rel = sx => (sx - WR.WX0) * D.mod / WR.WM;
  // ---- концы проводов ----
  const tCount = new Map(), tSeen = new Map();
  const tKey = e => `${e.id}.${e.side}${e.i}`;
  for (const w of NET.wires) for (const e of [w.a, w.b]) if (e.t === 'dev') tCount.set(tKey(e), (tCount.get(tKey(e)) || 0) + 1);
  const cabs = NET.cables;
  for (const c of cabs) { c.cores = []; c.z = c.from === 'bot' ? zCab(c.k) : zDuct; c.ch = c.from === 'bot' ? c.k + 1 : c.k; }
  NET.wires.forEach((w, wi) => { w.wi = wi; for (const e of [w.a, w.b]) if (e.t === 'core') cabs[e.c].cores.push(w); });
  const endOf = (w, e) => {
    if (e.t === 'dev') {
      const o = NET.devs.get(e.id), k2 = tKey(e), n = tCount.get(k2) || 1, j = tSeen.get(k2) || 0; tSeen.set(k2, j + 1);
      const off = n === 1 ? (e.side === 'top' ? 2.2 : -2.2) : (j - (n - 1) / 2) * 3.6;
      return { kind: e.side === 'top' ? 'up' : 'down', ch: e.side === 'top' ? o.k : o.k + 1, x: rel(e.x) + off, o, row: o.k, name: e.id };
    }
    if (e.t === 'core') { const c = cabs[e.c]; return { kind: c.from === 'bot' ? 'core' : 'duct', ch: c.k + (c.from === 'bot' ? 1 : 0), c, name: `кабель ${c.id}` }; }
    if (e.t === 'bus') return { kind: 'bus', bus: e.bus, name: e.bus === 'N' ? 'шина N' : 'шина PE' };
    return { kind: 'gnd', name: e.t === 'out' ? 'вход управления электрокотла, кабель 2×0,75' : 'контур заземления' };
  };
  for (const w of NET.wires) { w.A = endOf(w, w.a); w.B = endOf(w, w.b); }
  // ---- кабели снизу: место по x — под своим аппаратом, но не ближе соседей (по глубине у каждого ряда свой слой) ----
  const devX = w => { const e = w.A.kind === 'core' || w.A.kind === 'duct' ? w.B : w.A; return e.kind === 'up' || e.kind === 'down' ? e.x : null; };
  const placed = [];
  const order = cabs.filter(c => c.from === 'bot').map(c => {
    const xs = c.cores.map(devX).filter(x => x != null), n = c.cores.length, spread = (n - 1) / 2 * 3.6 + 1.5;
    const lo = Math.min(...xs) + spread, hi = Math.max(...xs) - spread, mid = xs.reduce((a, b) => a + b, 0) / Math.max(1, xs.length);
    return { c, lo: Math.min(lo, mid), hi: Math.max(hi, mid), mid };
  }).sort((a, b) => (a.hi - a.lo) - (b.hi - b.lo));
  for (const q of order) {
    const { c } = q;
    // сначала — чтобы и отвод PE шёл прямо (x не совпадает ни с одним кабелем), потом — хотя бы оболочки не касались
    const ok = (x, strict) => placed.every(p => { const dx = Math.abs(p.x - x), dz = Math.abs(p.z - c.z), need = p.r + c.r + 0.8; return (dz >= need || dx >= need) && (!strict || !(p.pe && c.pe) || dx >= Math.max(p.r, c.r) + 2.2); });
    let best = null;
    for (const strict of [true, false]) {
      for (let d = 0; d <= 40 && best == null; d += 0.5) {
        const xa = q.mid - d, xb = q.mid + d;
        if (xa >= q.lo - 6 && ok(xa, strict)) best = xa;
        else if (xb <= q.hi + 6 && ok(xb, strict)) best = xb;
      }
      if (best != null) break;
    }
    if (best == null) best = q.mid;
    c.x = Math.max(6, Math.min(Wp - 6, best)); placed.push(c);
  }
  // отвод PE внизу: от оболочки вперёд к шине PE; если впереди чужой кабель — сначала вбок
  const tapsX = [];
  for (const c of placed.filter(c => c.pe).sort((a, b) => b.z - a.z)) {
    let pick = null, sc = -1;
    for (const t of [0, 5, -5, 7.5, -7.5, 10, -10, 12.5, -12.5, 15, -15, 17.5, -17.5]) {
      const xt = c.x + t, lo = Math.min(c.x, xt), hi = Math.max(c.x, xt);
      const front = placed.every(s => s === c || s.z <= c.z + 0.1 || Math.abs(xt - s.x) >= s.r + 1.8);
      const side = placed.every(s => s === c || Math.abs(s.z - c.z) >= s.r + 1.8 || s.x < lo - s.r - 1.8 || s.x > hi + s.r + 1.8);
      const v = (tapsX.every(x => Math.abs(x - xt) >= 3.6) ? 4 : 0) + (front ? 2 : 0) + (side ? 1 : 0);
      if (v > sc) { sc = v; pick = t; } if (v === 7) break;
    }
    c.tx = c.x + pick; tapsX.push(c.tx);
  }
  // жилы у конца кабеля — по порядку клемм, к шине — справа
  for (const c of cabs) {
    const k = w => { const x = devX(w); return x == null ? 1e6 : x; };
    c.cores.sort((a, b) => k(a) - k(b));
    const n = c.cores.length;
    c.cores.forEach((w, i) => { const e = w.A.c === c ? w.A : w.B; e.dx = (i - (n - 1) / 2) * 3.6; });
  }
  // ---- куски в каналах и стояки в коробах ----
  const left = [], right = [], busN = [], busP = [], ductDrop = [], pieces = [];
  for (const w of NET.wires) {
    const A = w.A, B = w.B;
    if (A.kind === 'gnd' || B.kind === 'gnd') { w.route = 'gnd'; continue; }
    if (A.kind === 'bus' || B.kind === 'bus') {
      const E = A.kind === 'bus' ? B : A, bus = (A.kind === 'bus' ? A : B).bus;
      if (E.kind === 'duct') { w.route = 'drop'; w.E = E; w.bus = bus; ductDrop.push(w); continue; }
      w.route = 'bus'; w.E = E; w.bus = bus; (bus === 'N' ? busN : busP).push(w);
      pieces.push(w.pa = { w, ch: E.ch, ends: [E], riser: true }); continue;
    }
    if (A.ch === B.ch) { w.route = 'chan'; pieces.push(w.pa = { w, ch: A.ch, ends: [A, B] }); continue; }
    w.route = 'riser';
    pieces.push(w.pa = { w, ch: A.ch, ends: [A], riser: true }, w.pb = { w, ch: B.ch, ends: [B], riser: true });
    const xa = A.x != null ? A.x : Wp / 2, xb = B.x != null ? B.x : Wp / 2;
    (xa + xb < Wp ? left : right).push(w);
  }
  const span = w => w.route === 'riser' ? Math.abs(w.A.ch - w.B.ch) : nR + 1 - w.E.ch;
  left.sort((a, b) => span(a) - span(b)); right.sort((a, b) => span(a) - span(b));
  busN.sort((a, b) => b.E.ch - a.E.ch); busP.sort((a, b) => b.E.ch - a.E.ch);
  left.forEach((w, i) => { w.xr = -16 - i * D.step; });
  let ri = 0;
  for (const w of right) w.xr = Wp + 16 + (ri++) * D.step;
  const nx0 = Wp + 16 + ri * D.step; for (const w of busN) w.xr = Wp + 16 + (ri++) * D.step; const nx1 = Wp + 16 + (ri - 1) * D.step;
  ri += 1.5;
  for (const w of busP) w.xr = Wp + 16 + (ri++) * D.step;
  ri += 1.5;
  const xDuct = Wp + 16 + ri * D.step + 4;
  for (const c of cabs) if (c.from === 'top') c.x = xDuct;
  const nDuctCores = Math.max(0, ...cabs.filter(c => c.from === 'top').map(c => c.cores.length));
  const padL = 16 + left.length * D.step + 22, padR = (xDuct - Wp) + nDuctCores * 2 + 26;
  for (const c of cabs) for (const w of c.cores) { const e = w.A.c === c ? w.A : w.B; e.x = c.x + e.dx; }
  for (const p of pieces) {
    p.xs = p.ends.map(e => e.x); if (p.riser) p.xs.push(p.w.xr);
    p.lo = Math.min(...p.xs) - 2; p.hi = Math.max(...p.xs) + 2;
    p.ups = p.ends.filter(e => e.kind === 'up').map(e => e.x); p.downs = p.ends.filter(e => e.kind === 'down').map(e => e.x);
    p.r = p.w.r;
  }
  // ---- высоты в канале: провод сверху (в нижнюю клемму верхнего ряда) — выше провода снизу, если они рядом по x ----
  const chans = Array.from({ length: nR + 1 }, (_, c) => ({ c, ps: pieces.filter(p => p.ch === c), n: 0 }));
  for (const C of chans) {
    const ps = C.ps, below = new Map(ps.map(p => [p, new Set()]));
    for (const a of ps) for (const b of ps) if (a !== b && a.downs.some(x => b.ups.some(y => Math.abs(x - y) < a.r + b.r + 0.6))) below.get(a).add(b);
    const lv = new Map(), byL = [];
    const free = (p, L) => !(byL[L] || []).some(q => q.lo < p.hi && p.lo < q.hi);
    while (lv.size < ps.length) {
      let ready = ps.filter(p => !lv.has(p) && [...below.get(p)].every(b => lv.has(b)));
      if (!ready.length) { const p = ps.find(p => !lv.has(p)); below.set(p, new Set([...below.get(p)].filter(b => lv.has(b)))); ready = [p]; }
      ready.sort((a, b) => a.lo - b.lo);
      for (const p of ready) {
        let L = Math.max(-1, ...[...below.get(p)].map(b => lv.get(b))) + 1;
        while (!free(p, L)) L++;
        lv.set(p, L); (byL[L] = byL[L] || []).push(p); p.L = L;
      }
    }
    C.n = byL.length;
  }
  // ---- по высоте: канал, ряд, канал… внизу — шины N и PE и сальники ----
  const combRow = new Set(NET.combs.map(u => u.k));
  const combH = c => (combRow.has(c) ? 12 : 3);
  const yt = [], yb = [], yc = [];
  let y = -16;
  for (let c = 0; c <= nR; c++) {
    const h = Math.max(c === 0 ? 30 : 34, combH(c) + 4 + Math.max(0, chans[c].n - 1) * LS + 12);
    yt[c] = y; yb[c] = y - h;
    if (c < nR) { yc[c] = yb[c] - D.bodyH / 2; y = yc[c] - D.bodyH / 2; }
  }
  const yN = yb[nR] - 14, yPE = yN - 20, yTap = k => yPE - 11 - k * 3.5, yBot = yTap(nR - 1) - 16, H = -yBot;
  const W = padL + Wp + padR, x0 = -W / 2 + padL, X = x => x0 + x;
  const lvY = (c, L) => yb[c] + combH(c) + 4 + L * LS;
  const headY = c => yb[c] + combH(c) + 1;
  // ---- корпус ----
  const cy = -H / 2, st = '#cfd3d6', st2 = '#b9bec2';
  const mmR = v => Math.round(v / 10) * 10;
  S.box(W, H, 1.5, 0, cy, 0.75, st, null, { bg: 1, t: 'Корпус щита', s: `на ${P.box.m} модулей: ${nR} ${nR === 1 ? 'рейка' : nR < 5 ? 'рейки' : 'реек'} по ${per}. В 3D каналы между рейками раздвинуты, чтобы провода было видно; настоящий корпус — около ${mmR(per * D.mod + 150)} × ${mmR(nR * 125 + 190)} мм` });
  S.box(1.5, H, depth, -W / 2, cy, depth / 2, st2); S.box(1.5, H, depth, W / 2, cy, depth / 2, st2);
  S.box(W, 1.5, depth, 0, 0, depth / 2, st2); S.box(W, 1.5, depth, 0, yBot, depth / 2, st2);
  for (const [w, h, x, yy] of [[W, 12, 0, -6], [W, 12, 0, yBot + 6], [12, H, -W / 2 + 6, cy], [12, H, W / 2 - 6, cy]]) S.box(w, h, 2, x, yy, depth - 1, '#dfe2e4');
  const lineOf = n => P.lines.find(l => l.n === n);
  const boxes = [];
  P.rails.forEach((r, i) => {
    const yy = yc[i];
    S.box(Wp + 20, 35, 7.5, X(Wp / 2), yy, rail + 3.75, '#aeb4b8');
    S.box(12, 35, rail, X(-4), yy, rail / 2, '#8f969b'); S.box(12, 35, rail, X(Wp + 4), yy, rail / 2, '#8f969b');
    boxes.push({ n: `рейка ${i + 1}`, a: [X(-10), yy - 17.5, rail], b: [X(Wp + 10), yy + 17.5, rail + 7.5] }, { n: `стойка рейки ${i + 1}`, a: [X(-10), yy - 17.5, 0], b: [X(2), yy + 17.5, rail] }, { n: `стойка рейки ${i + 1}`, a: [X(Wp - 2), yy - 17.5, 0], b: [X(Wp + 10), yy + 17.5, rail] });
    const nt = S.tex(64, 64, (g, w, h) => { g.fillStyle = '#ffffff'; g.fillRect(0, 0, w, h); S.text(g, String(i + 1), w / 2, h / 2 + 2, 44, w - 6, '#1d2124', 700); });
    S.box(14, 14, 2, X(-4), yy, rail + 9, '#ffffff', nt, { t: `Рейка ${i + 1}`, s: `${r.used} из ${per} модулей` });
    let x = (r.lead || 0) * D.mod;
    for (const d of r.items) {
      const w = d.mod * D.mod, l = d.line ? lineOf(d.line) : null, hh = p3dHH(d.kind);
      p3dDev(S, d, l, X(x + w / 2), yy, w, r.sec === 'res' || d.sec === 'res', zDev);
      const zt = d.kind === 'xd' ? zDev + 50 : d.kind === 'pet' ? zDev + 43 : zDev + D.body + D.nose + 12;
      boxes.push({ n: d.id, a: [X(x) + 0.4, yy - hh, zDev], b: [X(x + w) - 0.4, yy + hh, zt] });
      x += w;
    }
  });
  if (!WR) { for (let i = 0; i < 7; i++) S.cyl(6, 10, -W / 2 + 70 + i * (W - 140) / 6, yBot - 2, 30, '#3a3f44', 'y'); return { w: W, h: H, d: depth, cy }; }
  // винты клемм на лице аппарата и гнёзда на торце — там, куда входит провод
  // у кросс-модуля клемма — на своей шине: гнездо в торце, цветная втулка фазы и винт на шине этой фазы
  const xdPh = new Map();
  for (const w of NET.wires) for (const e of [w.a, w.b]) if (e.t === 'dev' && NET.devs.get(e.id) && NET.devs.get(e.id).d.kind === 'xd') xdPh.set(tKey(e), w.ph);
  const xdSeen = [];
  for (const t of WR.G.terms) {
    const o = NET.devs.get(t.d); if (!o) continue;
    if (o.d.kind === 'xd') {
      const ph = xdPh.get(`${t.d}.${t.side}${t.i}`); if (!ph) continue;
      const top = t.side === 'top', x = X(rel(t.x)), yy = yc[o.k] + (top ? 35 : -35), row = P3D_XD.findIndex(q => q[1] === ph), yr = yc[o.k] + 24 - Math.max(0, row) * 16;
      S.box(6.4, 0.8, 7, x, yy + (top ? 0.2 : -0.2), zTerm, '#2a2e32');
      S.box(6.2, 2.4, 8, x, yy + (top ? 1.3 : -1.3), zTerm, (P3D_PH[ph] || P3D_PH.L1)[0]);
      // винт — на шине своей фазы, под своей клеммой; левее шины (там подпись фазы) не ставим
      const xsc = Math.max(x, X(rel(o.x)) + 19);
      if (!xdSeen.some(q => Math.abs(q[0] - xsc) < 4 && q[1] === row)) { xdSeen.push([xsc, row]); S.cyl(2.3, 1.8, xsc, yr, zDev + 48.4, '#8c8f92', 'z'); S.box(3.4, 0.7, 0.5, xsc, yr, zDev + 49.4, '#4a4f54'); }
      continue;
    }
    const hh = p3dHH(o.d.kind), top = t.side === 'top', x = X(rel(t.x)), yy = yc[o.k] + (top ? hh : -hh), zf = o.d.kind === 'pet' ? zDev + 43 : zDev + D.body;
    S.cyl(2.4, 1.6, x, yy + (top ? -6 : 6), zf + 0.8, '#7d8287', 'z');
    S.box(6, 0.8, 7, x, yy + (top ? 0.2 : -0.2), zTerm, '#2a2e32');
  }
  // ---- ломаные проводов ----
  const edgeY = e => e.kind === 'up' ? yc[e.row] + p3dHH(e.o.d.kind) : yc[e.row] - p3dHH(e.o.d.kind);
  const ductHead = new Map();
  for (const c of cabs) if (c.from === 'top') { const ls = c.cores.filter(w => w.pa).map(w => lvY(w.pa.ch, w.pa.L)); ductHead.set(c, (ls.length ? Math.max(...ls) : yb[c.k] + 20) + 5); }
  const seq = (e, yl) => {
    const x = X(e.x);
    if (e.kind === 'up' || e.kind === 'down') return [[x, edgeY(e), zTerm], [x, yl, zTerm], [x, yl, zH]];
    if (e.kind === 'core') return [[x, headY(e.ch), zHead], [x, yl, zHead], [x, yl, zH]];
    return [[x, ductHead.get(e.c), zDuct], [x, yl, zDuct], [x, yl, zH]];
  };
  const routes = [];
  const busTop = b => (b === 'N' ? yN : yPE) + 4;
  for (const w of NET.wires) {
    let pts = null;
    if (w.route === 'chan') { const yl = lvY(w.pa.ch, w.pa.L); pts = seq(w.A, yl).concat(seq(w.B, yl).reverse()); }
    else if (w.route === 'riser') { const ya = lvY(w.pa.ch, w.pa.L), yb2 = lvY(w.pb.ch, w.pb.L), xr = X(w.xr); pts = seq(w.A, ya).concat([[xr, ya, zH], [xr, ya, zR], [xr, yb2, zR], [xr, yb2, zH]], seq(w.B, yb2).reverse()); }
    else if (w.route === 'bus') { const yl = lvY(w.pa.ch, w.pa.L), xr = X(w.xr); pts = seq(w.E, yl).concat([[xr, yl, zH], [xr, yl, zR], [xr, busTop(w.bus), zR]]); if (w.E === w.B) pts.reverse(); }
    else if (w.route === 'drop') { const x = X(w.E.x), yh = ductHead.get(w.E.c); pts = [[x, yh, zDuct], [x, yh - 2.5, zDuct], [x, yh - 2.5, zR], [x, busTop(w.bus), zR]]; w.xr = w.E.x; (w.bus === 'N' ? busN : busP).push(w); }
    else if (w.route === 'gnd') { const e = w.A.kind === 'gnd' ? w.B : w.A, x = X(e.x); pts = [[x, 60, zTerm], [x, edgeY(e), zTerm]]; }
    w.pts = pts;
  }
  // ---- рисуем: провода, кабели, гребёнки, шины ----
  const nm = (w, e) => e.name;
  const segs = [];
  const put = (pts, r, col, info, id, own = null, kind = 'w') => { if (!pts) return; S.wire(pts, r, col, info, id); for (let i = 1; i < pts.length; i++) segs.push({ a: pts[i - 1], b: pts[i], r, id: id + (kind === 'w' ? '' : ':' + kind), own, info: info.s || info.t }); };
  for (const w of NET.wires) {
    if (!w.pts) continue;
    const ph = w.ph in P3D_PH ? w.ph : 'L1';
    const cA = w.A.c || w.B.c;
    if (cA) {
      const c = cA, list = c.cores.map(q => { const e = q.A.c === c ? q.B : q.A; return `${q.ph} → ${e.name}`; }).join(', ');
      put(w.pts, w.r, P3D_PH[ph][0], { t: c.info.t, s: `${c.info.s}. Жилы: ${list}${c.pe ? ', PE → шина PE' : ''}` }, 'k' + c.idx, c.idx);
    } else put(w.pts, w.r, P3D_PH[ph][0], { t: `Провод ${P3D_PH[ph][1]}`, s: `${nm(w, w.A)} → ${nm(w, w.B)}` }, 'w' + w.wi);
  }
  for (const c of cabs) {
    const list = c.cores.map(q => { const e = q.A.c === c ? q.B : q.A; return `${q.ph} → ${e.name}`; }).join(', ');
    const info = { t: c.info.t, s: `${c.info.s}. Жилы: ${list}${c.pe ? ', PE → шина PE' : ''}` };
    const x = X(c.x);
    if (c.from === 'bot') {
      put([[x, yBot - 70, c.z], [x, headY(c.ch), c.z], [x, headY(c.ch), zHead]], c.r, c.col, info, 'k' + c.idx, c.idx, 'sh');
      S.cyl(c.r + 0.5, 3, x, headY(c.ch), zHead - 1.5, '#9a9d98', 'z');
      S.cyl(c.r + 1.2, 8, x, yBot + 3, c.z, '#3a3f44', 'y');
      if (c.pe) put([[x, yTap(c.k), c.z], [X(c.tx), yTap(c.k), c.z], [X(c.tx), yTap(c.k), zR], [X(c.tx), yPE - 4, zR]], 1.5, P3D_PH.PE[0], info, 'k' + c.idx, c.idx, 'pe');
    } else {
      put([[x, 70, zDuct], [x, ductHead.get(c), zDuct]], c.r, c.col, info, 'k' + c.idx, c.idx, 'sh');
      S.cyl(c.r + 1.2, 8, x, -3, zDuct, '#3a3f44', 'y');
    }
  }
  for (const w of NET.wires.filter(w => w.route === 'gnd')) S.cyl(4, 8, w.pts[0][0], -3, zTerm, '#3a3f44', 'y');
  // датчики тока реле приоритета: кольцо на проводе фазы под реле напряжения; гнёзда KA1 снизу — под провода датчиков
  for (const q of NET.sens || []) {
    const o = NET.devs.get(q.src.d), x = X(rel(q.src.x)), yy = yc[o.k] - p3dHH(o.d.kind);
    S.cyl(5.2, 4.5, x, yy - 3.4, zTerm, '#2a2e32', 'y', { t: `Датчик тока ${q.ph} реле приоритета ${NET.ka}`, s: `кольцо на проводе ${q.ph} от ${q.src.d} к кросс-модулю; тонкий провод — в ${NET.ka} снизу` });
    const k = NET.devs.get(q.at.id), xk = X(rel(q.at.x)), yk = yc[k.k] - p3dHH(k.d.kind);
    S.cyl(2.4, 1.6, xk, yk + 6, zDev + D.body + 0.8, '#7d8287', 'z'); S.box(6, 0.8, 7, xk, yk - 0.2, zTerm, '#2a2e32');
  }
  // гребёнки: шина поверх клемм ряда, зубцы — в клеммы; фаза ближе к лицу, N — глубже и чуть выше
  NET.combs.forEach((u, ci) => {
    const o0 = u.items, ph = u.ph in P3D_PH ? u.ph : 'L1', y0 = yb[u.k];
    if (o0.length < 2) return;   // один аппарат — гребёнки нет: его питает провод
    const info = { t: `Гребёнка ${u.p === 2 ? '2P' : '1P'}, ряд ${u.k + 1}`, s: `${o0.map(o => o.d.id).join(', ')}: фаза ${ph}${u.p === 2 ? ' и N' : ''} — зубцами в верхние клеммы; питание — проводом в ${u.fd.d.id}` };
    const bars = [[0, ph, zTerm - 6, y0 + 4.5, 2.1]];
    if (u.p === 2) bars.push([1, 'N', zTerm - 11.5, y0 + 9, 1.9]);
    for (const [ti, p2, z, yy, r] of bars) {
      const xs = o0.map(o => { const t = WR.G.terms.find(t => t.d === o.d.id && t.side === 'top' && t.i === ti); return t ? X(rel(t.x)) : null; }).filter(x => x != null);
      if (!xs.length) continue;
      put([[Math.min(...xs) - 2.5, yy, z], [Math.max(...xs) + 2.5, yy, z]], r, P3D_PH[p2][0], info, 'c' + ci);
      // зубец: от шины вперёд к гнезду клеммы и вниз в него — рядом с проводом питания, не сквозь него
      for (const x of xs) put([[x, yy, z], [x, yy, zTerm - 2.8], [x, y0, zTerm - 2.8]], 1.0, P3D_PH[p2][0], info, 'c' + ci);
    }
  });
  // шины: N — справа внизу, у каждого провода свой винт; PE — во всю ширину под ней: сверху — провода, снизу — PE кабелей
  const bus = (xa, xb, yy, pe, xsScr, info) => {
    const g = S.unit(info), col = pe ? '#4fa83a' : '#2f6fd1';
    S.box(xb - xa, 8, 8, (xa + xb) / 2, yy, zR, '#c9a24a', null, null, g);
    for (const xx of [xa - 5, xb + 5]) S.box(10, 16, zR - 4, xx, yy, (zR - 4) / 2, col, null, null, g);
    for (const xx of xsScr) S.cyl(1.9, 2, xx, yy, zR + 5, '#8c8f92', 'z', null, g);
    boxes.push({ n: pe ? 'шина PE' : 'шина N', a: [xa, yy - 4, zR - 4], b: [xb, yy + 4, zR + 4] });
  };
  const xsN = busN.map(w => X(w.xr)), tapX = cabs.filter(c => c.from === 'bot' && c.pe).map(c => X(c.tx)), xsP = busP.map(w => X(w.xr)).concat(tapX);
  if (xsN.length) bus(Math.min(...xsN) - 6, Math.max(...xsN) + 6, yN, false, xsN, { t: 'Шина N', s: `нули: ${busN.map(w => (w.E.kind === 'core' || w.E.kind === 'duct' ? `кабель ${w.E.c.id}` : w.E.name)).join(', ')} — каждый в свой винт` });
  if (xsP.length) bus(Math.min(X(4), ...xsP) - 6, Math.max(...xsP) + 6, yPE, true, xsP, { t: 'Шина PE', s: `сверху: ${busP.map(w => (w.E.kind === 'core' || w.E.kind === 'duct' ? `кабель ${w.E.c.id}` : w.E.name)).join(', ')}; снизу — PE кабелей линий и ввода, каждый в свой винт. Корпус и дверь — сюда же` });
  // ---- проверка: провода не касаются друг друга и не проходят сквозь аппараты ----
  const chk = p3dElCheck(segs, boxes);
  chk.fails = NET.fails.slice();
  for (const w of NET.wires) if (!w.pts) chk.fails.push(`провод ${w.A.name} → ${w.B.name}: не проложен`);
  chk.yc = yc.map(Math.round); chk.yb = yb.map(Math.round); chk.x0 = Math.round(x0); chk.Wp = Wp;
  for (const g of segs) if (![...g.a, ...g.b].every(Number.isFinite)) { chk.fails.push('точка провода не задана: ' + g.info); break; }
  chk.wires = NET.wires.length; chk.cables = cabs.length; chk.size = [Math.round(W), Math.round(H)];
  chk.chans = chans.map(C => C.n); chk.cx = cabs.map(c => [c.id, c.k, Math.round(c.x * 10) / 10, c.z]);
  chk.sens = (NET.sens || []).length; chk.ctl = NET.wires.filter(w => w.a.t === 'out').length;
  chk.combs1 = NET.combs.filter(u => u.items.length < 2).length; chk.xdTerms = xdSeen.length;
  if (typeof window !== 'undefined') window.__p3dElChk = chk;
  return { w: W, h: H, d: depth, cy };
}
// расстояние между отрезками в 3D
function p3dSegD(p1, q1, p2, q2) {
  const d1 = [q1[0] - p1[0], q1[1] - p1[1], q1[2] - p1[2]], d2 = [q2[0] - p2[0], q2[1] - p2[1], q2[2] - p2[2]], r = [p1[0] - p2[0], p1[1] - p2[1], p1[2] - p2[2]];
  const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
  const a = dot(d1, d1), e = dot(d2, d2), f = dot(d2, r);
  let s, t;
  if (a < 1e-9 && e < 1e-9) return Math.sqrt(dot(r, r));
  if (a < 1e-9) { s = 0; t = Math.max(0, Math.min(1, f / e)); }
  else {
    const c = dot(d1, r);
    if (e < 1e-9) { t = 0; s = Math.max(0, Math.min(1, -c / a)); }
    else {
      const b = dot(d1, d2), den = a * e - b * b;
      s = den > 1e-9 ? Math.max(0, Math.min(1, (b * f - c * e) / den)) : 0;
      t = (b * s + f) / e;
      if (t < 0) { t = 0; s = Math.max(0, Math.min(1, -c / a)); } else if (t > 1) { t = 1; s = Math.max(0, Math.min(1, (b - c) / a)); }
    }
  }
  const dx = r[0] + d1[0] * s - d2[0] * t, dy = r[1] + d1[1] * s - d2[1] * t, dz = r[2] + d1[2] * s - d2[2] * t;
  return Math.sqrt(dx * dx + dy * dy + dz * dz);
}
function p3dElCheck(segs, boxes) {
  const hits = [], inside = [];
  const bb = s => [Math.min(s.a[0], s.b[0]) - s.r, Math.max(s.a[0], s.b[0]) + s.r, Math.min(s.a[1], s.b[1]) - s.r, Math.max(s.a[1], s.b[1]) + s.r, Math.min(s.a[2], s.b[2]) - s.r, Math.max(s.a[2], s.b[2]) + s.r];
  const B = segs.map(bb);
  const base = id => id.split(':')[0];
  for (let i = 0; i < segs.length; i++) for (let j = i + 1; j < segs.length; j++) {
    const a = segs[i], b = segs[j];
    if (a.id === b.id) continue;
    // жилы внутри своего кабеля и его отвод PE не проверяем с оболочкой
    if (base(a.id) === base(b.id) && (a.id.endsWith(':sh') || b.id.endsWith(':sh'))) continue;
    if (base(a.id) === base(b.id) && a.id[0] === 'c') continue;
    const p = B[i], q = B[j];
    if (p[1] < q[0] || q[1] < p[0] || p[3] < q[2] || q[3] < p[2] || p[5] < q[4] || q[5] < p[4]) continue;
    const d = p3dSegD(a.a, a.b, b.a, b.b), need = a.r + b.r - 0.05;
    if (d < need) hits.push({ a: a.info, b: b.info, d: Math.round(d * 10) / 10, need: Math.round(need * 10) / 10, at: a.a.map(v => Math.round(v)) });
  }
  // сквозь корпус аппарата: отрезок заходит внутрь коробки, уменьшенной на 1 мм со всех сторон
  for (const s of segs) for (const x of boxes) {
    let t0 = 0, t1 = 1, ok = true;
    for (let k = 0; k < 3 && ok; k++) {
      const lo = x.a[k] + 1, hi = x.b[k] - 1, p = s.a[k], d = s.b[k] - s.a[k];
      if (Math.abs(d) < 1e-9) { if (p <= lo || p >= hi) ok = false; }
      else { let u0 = (lo - p) / d, u1 = (hi - p) / d; if (u0 > u1) [u0, u1] = [u1, u0]; t0 = Math.max(t0, u0); t1 = Math.min(t1, u1); if (t0 >= t1) ok = false; }
    }
    if (ok) inside.push({ w: s.info, box: x.n, at: s.a.map(v => Math.round(v)) });
  }
  return { hits, inside, segs: segs.length };
}
const P3D_KIND = { in: '#e7e5df', qf: '#dfe8f3', qfd: '#dcefe0', rcd: '#ece2f1' };
const P3D_KC = { qs: 'in', spd: 'in', pet: 'in', vr: 'in', pw: 'in', sa: 'in', kl: 'in', kt: 'in', xd: 'in', qf1: 'qf', qf2: 'qf', qf3: 'qf', qfd: 'qfd', rcd2: 'rcd', rcd4: 'rcd' };
function p3dDev(S, d, l, cx, cy, w, res, z0) {
  const D = P3D_EL, k = d.kind, col = P3D_KIND[P3D_KC[k] || 'in'];
  const sub = l ? `${l.W} · ${l.name}` : d.sub || '';
  const g = S.unit({ id: d.id, t: `${d.id} — ${d.name}`, s: `${d.rating}${l ? `; линия ${l.W}: ${l.name}` : d.sub ? `; ${d.sub}` : ''}${res ? '; резервная шина' : ''}` });
  const pxm = 6;
  if (k === 'xd') {
    // кросс-модуль: четыре шины N, L1, L2, L3 под прозрачной крышкой
    // корпус, четыре латунные шины с винтами (винты ставит p3dElBuild по клеммам), цветные вставки и подписи фаз
    S.box(w - 1, 70, 44, cx, cy, z0 + 22, '#d9d9d4', null, null, g);
    S.box(w - 1, 3, 46, cx, cy + 33.5, z0 + 23, '#c4c6c1', null, null, g); S.box(w - 1, 3, 46, cx, cy - 33.5, z0 + 23, '#c4c6c1', null, null, g);
    P3D_XD.forEach(([c, n], i) => {
      const yr = cy + 24 - i * 16;
      S.box(w - 20, 7, 3.4, cx + 5, yr, z0 + 45.7, '#c9a24a', null, null, g);                    // шина
      S.box(w - 20, 1.6, 4.2, cx + 5, yr + 5.2, z0 + 46.1, c, null, null, g);                    // цветная вставка над шиной
      S.box(w - 20, 1.6, 4.2, cx + 5, yr - 5.2, z0 + 46.1, '#eceee9', null, null, g);            // перегородка между шинами
      const lt = S.tex(96, 60, (q, W2, H2) => { q.fillStyle = c; q.fillRect(0, 0, W2, H2); S.text(q, n, W2 / 2, H2 / 2 + 2, 40, W2 - 6, n === 'L3' ? '#1d2124' : '#ffffff', 700); });
      S.box(12, 9, 3.6, cx - w / 2 + 8, yr, z0 + 45.8, c, lt, null, g);                           // подпись фазы слева
    });
    S.box(4, 66, 5, cx + w / 2 - 3, cy, z0 + 46.5, '#b9bec2', null, null, g);                    // защёлка крышки
    return;
  }
  if (k === 'pet') { S.box(w - 1, 50, 42, cx, cy, z0 + 21, '#3d9a3d', null, null, g); S.box(w - 1, 6, 43, cx, cy + 8, z0 + 21.5, '#e5c12b', null, null, g); return; }
  const top = S.tex(w * pxm, D.bodyH * pxm, (c, W2, H2) => {
    c.fillStyle = col; c.fillRect(0, 0, W2, H2);
    if (res) { c.fillStyle = '#d07a2c'; c.fillRect(0, 0, W2, 4 * pxm); }
    S.text(c, d.id, W2 / 2, 12 * pxm, 8.5 * pxm, W2 - 6, '#1d2124', 700);
    const s2 = sub.length > 18 ? sub.slice(0, 17) + '…' : sub;
    if (s2) S.text(c, s2, W2 / 2, H2 - 11 * pxm, 5.2 * pxm, W2 - 6, '#3c4247', 500);
  });
  S.box(w - 0.8, D.bodyH, D.body, cx, cy, z0 + D.body / 2, col, top, null, g);
  const nose = S.tex(w * pxm, D.noseH * pxm, (c, W2, H2) => {
    c.fillStyle = col; c.fillRect(0, 0, W2, H2);
    S.text(c, d.rating, W2 / 2, H2 - 7 * pxm, 6 * pxm, W2 - 6, '#1d2124', 600);
  });
  const zN = z0 + D.body + D.nose / 2;
  S.box(w - 0.8, D.noseH, D.nose, cx, cy, zN, col, nose, null, g);
  // рычаг: автоматы — тёмный, выключатель нагрузки — красный; у УЗО и дифавтоматов — кнопка «Тест»
  const lever = k === 'qs' ? '#c0392b' : k === 'sa' ? '#25282b' : (k === 'spd' || k === 'vr' || k === 'pw' || k === 'kl' || k === 'kt') ? null : '#25282b';
  if (lever) S.box(Math.min(w * 0.55, 34), 13, 11, cx, cy + 8, zN + D.nose / 2 + 5, lever, null, null, g);
  if (k === 'qfd' || k === 'rcd2' || k === 'rcd4') S.cyl(3.2, 4, cx + w / 2 - 6, cy - 4, zN + D.nose / 2 + 2, '#e5c12b', 'z', null, g);
  if (k === 'vr' || k === 'pw') S.box(w - 8, 10, 1.5, cx, cy + 9, zN + D.nose / 2 + 0.8, '#1f3a2a', null, null, g);
  if (k === 'spd') for (let i = 0; i < 4; i++) S.box(w / 4 - 2, 32, 4, cx - w / 2 + (i + 0.5) * w / 4, cy + 4, zN + D.nose / 2 + 2, i === 3 ? '#d9d9d4' : '#e9e9e4', null, null, g);
  if (k === 'kl' || k === 'kt') S.cyl(3, 4, cx, cy + 9, zN + D.nose / 2 + 2, '#8f969b', 'z', null, g);
}

// ---- слаботочный шкаф 19" 6U ----
const P3D_LV = { U: 44.45, W: 600, D: 350, pad: 46, ear: 482.6 };
function p3dLvBuild(P, S) {
  const L = P3D_LV, Hc = 6 * L.U + 2 * L.pad, Z = L.D - 30;
  const uy = i => Hc / 2 - L.pad - (i - 0.5) * L.U;   // центр юнита i (1 — верхний)
  const st = '#3b4045', st2 = '#2f3337';
  const R = P.runs, KC = { cam: '#c2412d', ap: '#2f6fd1', door: '#8a4fb8', mon: '#8a4fb8', lan: '#3d9a3d' };
  S.box(L.W, Hc, 1.5, 0, 0, 0.75, st, null, { bg: 1, t: 'Шкаф 19" настенный 6U', s: 'глубина 350 мм; на стену — на 4 анкера, корпус — проводом 1×6 на шину PE электрощита' });
  S.box(1.5, Hc, L.D, -L.W / 2, 0, L.D / 2, st2); S.box(1.5, Hc, L.D, L.W / 2, 0, L.D / 2, st2);
  S.box(L.W, 1.5, L.D, 0, Hc / 2, L.D / 2, st2); S.box(L.W, 1.5, L.D, 0, -Hc / 2, L.D / 2, st2);
  // вертикальные профили 19" с отверстиями
  for (const sx of [-1, 1]) {
    S.box(16, 6 * L.U + 20, 2, sx * (L.ear / 2 - 8), 0, Z - 1, '#8f969b');
  }
  // кабели из дома — пучком через ввод сверху
  const cg = S.unit({ t: `Кабели из дома — ${R.length} шт.`, s: 'сверху через кабельный ввод; у шкафа — запас 1,5–2 м петлёй, на каждом бирка' });
  R.forEach((r, i) => S.cyl(3, 160, -60 + (i % 6) * 9, Hc / 2 + 80, 60 + Math.floor(i / 6) * 9, '#d9d9d4', 'y', null, cg));
  S.cyl(32, 6, -38, Hc / 2 + 2, 66, '#25282b', 'y', null, cg);
  // юнит 1 — патч-панель: каждый порт — свой кабель
  const pp = S.unit({ t: 'Патч-панель 24 × RJ45', s: `кабели ${R[0].id}–${R[R.length - 1].id} по порядку; ${24 - R.length} портов свободны` });
  S.box(L.ear, L.U - 1, 3, 0, uy(1), Z + 1.5, '#25282b', S.tex(L.ear * 3, L.U * 3, (g, w, h) => {
    g.fillStyle = '#25282b'; g.fillRect(0, 0, w, h);
    for (let i = 1; i <= 24; i++) { const x = (i <= 12 ? 60 + (i - 1) * 15.5 : 254 + (i - 13) * 15.5) * 3; S.text(g, String(i), x, 9 * 3, 6 * 3, 14 * 3, '#d9d9d4', 600); }
  }), null, pp);
  S.box(L.ear - 30, L.U - 6, 60, 0, uy(1), Z - 30, '#2f3337', null, null, pp);
  for (let i = 1; i <= 24; i++) {
    const x = -L.ear / 2 + (i <= 12 ? 60 + (i - 1) * 15.5 : 254 + (i - 13) * 15.5), r = R[i - 1];
    S.box(11, 9, 2, x, uy(1) - 6, Z + 3.2, '#101214', null, null, pp);
    if (r) {
      const dest = r.to ? `${r.to.dev === 'NVR' ? 'регистратор' : 'коммутатор'}, порт ${r.to.port}` : 'не подключён';
      S.box(10, 8, 16, x, uy(1) - 6, Z + 11, KC[r.k] || '#d9d9d4', null, { id: r.id, t: `Порт ${i} — ${r.id}`, s: `${LVP.what[r.k]}: ${r.where}; ${F1v(r.len)} м кабеля; патч-корд — в ${dest}` });
    }
  }
  // юниты 2–3: полка, регистратор, на нём коммутатор
  const shelf = (u, info) => { S.box(L.ear - 10, 2, 250, 0, uy(u) - L.U / 2 + 1, Z - 125, '#4a5055', null, info); S.box(L.ear, L.U * 0.35, 2, 0, uy(u) - L.U / 2 + L.U * 0.17, Z + 1, '#4a5055'); };
  shelf(3, { t: 'Полка', s: 'юниты 2–3: регистратор, на нём коммутатор' });
  const devTex = (w, h, title, sub, bg = '#2a2e32', ports = 0, portC = '#101214') => S.tex(w * 3, h * 3, (g, W2, H2) => {
    g.fillStyle = bg; g.fillRect(0, 0, W2, H2);
    S.text(g, title, W2 * (ports ? 0.22 : 0.5), H2 * 0.38, 9 * 3, W2 * (ports ? 0.4 : 0.9), '#eef0ec', 700);
    if (sub) S.text(g, sub, W2 * (ports ? 0.22 : 0.5), H2 * 0.72, 5.5 * 3, W2 * (ports ? 0.4 : 0.9), '#aeb4b8', 500);
    for (let i = 0; i < ports; i++) { g.fillStyle = portC; g.fillRect(W2 * 0.46 + i * (W2 * 0.5 / ports), H2 * 0.3, W2 * 0.5 / ports - 6, H2 * 0.4); }
  });
  const yS1 = uy(3) - L.U / 2 + 2;
  S.box(300, 46, 230, -60, yS1 + 23, Z - 130, '#2a2e32', devTex(300, 46, 'NVR', `${P.cams} камеры · диск 2 ТБ`, '#2a2e32', 8), { t: 'Видеорегистратор', s: `8 каналов, 8 портов PoE; ${P.cams} камеры, PoE ${P.poeNvr} из ${LVP.nvrBudget} Вт; запись ≈ ${P.recDays} суток` });
  S.box(260, 30, 150, -60, yS1 + 46 + 15, Z - 90, '#33383d', devTex(260, 30, 'SW', `${P.swUsed} из 9 портов`, '#33383d', 9), { t: 'Коммутатор, 9 портов, 8 PoE+', s: `занято ${P.swUsed}; PoE ${P.poeSw} из ${LVP.swBudget} Вт` });
  // юниты 4–5: контроллер, роутер, ONT
  shelf(5, { t: 'Полка', s: 'юниты 4–5: контроллер, роутер, ONT' });
  const yS2 = uy(5) - L.U / 2 + 2;
  S.box(110, 32, 110, -165, yS2 + 16, Z - 70, '#eef0ec', devTex(110, 32, 'Контроллер', 'умный дом', '#eef0ec'), { t: 'Контроллер умного дома', s: 'в роутер патч-кордом' });
  // подписи на светлом корпусе — тёмные
  S.box(210, 36, 140, 10, yS2 + 18, Z - 80, '#25282b', devTex(210, 36, 'Роутер', '1 WAN + 3 LAN', '#25282b', 4), { t: 'Роутер', s: 'Wi-Fi в нём выключить — сеть раздают точки доступа' });
  S.box(130, 30, 100, 175, yS2 + 15, Z - 60, '#f4f4f1', null, { t: 'ONT оператора', s: 'оптика с улицы; обычно ставит оператор' });
  // юнит 6 — блок розеток
  S.box(L.ear, L.U - 1, 3, 0, uy(6), Z + 1.5, '#25282b', S.tex(L.ear * 3, L.U * 3, (g, w, h) => {
    g.fillStyle = '#25282b'; g.fillRect(0, 0, w, h);
    for (let i = 0; i < 6; i++) { g.fillStyle = '#101214'; g.beginPath(); g.arc((110 + i * 52) * 3, h / 2, 15 * 3, 0, 7); g.fill(); g.fillStyle = '#3b4045'; g.beginPath(); g.arc((110 + i * 52 - 6) * 3, h / 2, 2.6 * 3, 0, 7); g.arc((110 + i * 52 + 6) * 3, h / 2, 2.6 * 3, 0, 7); g.fill(); }
    S.text(g, '230 V', 50 * 3, h / 2, 8 * 3, 60 * 3, '#d9d9d4', 600);
  }), { t: 'Блок розеток, 6 шт.', s: 'питается от ИБП; в него — блоки питания устройств' });
  // под шкафом: полка с ИБП и розетка линии
  const yU = -Hc / 2 - 170;
  S.box(420, 3, 300, 40, yU, 150, '#8f969b', null, { t: 'Полка под шкафом', s: 'на ней ИБП' });
  S.box(100, 140, 280, 90, yU + 71.5, 150, '#25282b', devTex(100, 140, 'ИБП', '850 ВА', '#25282b'), { t: 'ИБП 850 ВА / 480 Вт', s: `нагрузка ≈ ${P.ups.load} Вт — без сети ≈ ${P.ups.min} мин` });
  S.box(80, 80, 40, -150, yU + 70, 20, '#f4f4f1', S.tex(240, 240, (g, w, h) => {
    g.fillStyle = '#f4f4f1'; g.fillRect(0, 0, w, h); g.fillStyle = '#d9d9d4'; g.beginPath(); g.arc(w / 2, h / 2, 80, 0, 7); g.fill();
    g.fillStyle = '#3b4045'; g.beginPath(); g.arc(w / 2 - 28, h / 2, 10, 0, 7); g.arc(w / 2 + 28, h / 2, 10, 0, 7); g.fill();
  }), { t: `Розетка ${P.feed.W}`, s: `своя линия из электрощита${P.feed.dev ? `, ${P.feed.dev} ${P.feed.rating}` : ''}; в ней — только ИБП` });
  // ---- патч-корды и питание ----
  const T = S.THREE, V = (x, y, z) => new T.Vector3(x, y, z);
  const port = (cx, w, y, zf, ports, i) => V(cx - w / 2 + w * (0.46 + (i + 0.5) * 0.5 / ports), y, zf);
  const yNvr = yS1 + 23, ySw = yS1 + 46 + 15, yRt = yS2 + 18;
  const nvrP = i => port(-60, 300, yNvr, Z - 15, 8, i), swP = i => port(-60, 260, ySw, Z - 15, 9, i), rtP = i => port(10, 210, yRt, Z - 10, 4, i);
  let cordN = 0;
  const cord = (a, b, c, info, sag = 30) => {
    const plug = (p) => S.box(9, 8, 14, p.x, p.y, p.z + 7, c);
    plug(a); plug(b);
    const mid = V((a.x + b.x) / 2, Math.min(a.y, b.y) - sag, Math.max(a.z, b.z) + 55);
    const path = new T.CatmullRomCurve3([V(a.x, a.y, a.z + 14), V(a.x, a.y - 4, a.z + 40), mid, V(b.x, b.y - 4, b.z + 40), V(b.x, b.y, b.z + 14)]);
    S.tube(path, 40, 2.4, c, info, undefined, 'p' + (cordN++));
  };
  R.forEach((r, i) => {
    if (!r.to) return;
    const x = -L.ear / 2 + (i + 1 <= 12 ? 60 + i * 15.5 : 254 + (i - 12) * 15.5);
    const a = V(x, uy(1) - 6, Z + 12), b = r.to.dev === 'NVR' ? nvrP(r.to.port - 1) : swP(r.to.port - 1);
    cord(a, b, KC[r.k] || '#d9d9d4', { id: r.id, t: `Патч-корд ${r.id}`, s: `порт ${i + 1} патч-панели → ${r.to.dev === 'NVR' ? 'регистратор' : 'коммутатор'}, порт ${r.to.port}` }, 10 + (i % 4) * 6);
  });
  const up = '#e8e8e3';
  cord(swP(8), rtP(1), up, { t: 'Патч-корд: коммутатор → роутер', s: 'последний порт коммутатора — в LAN роутера' }, 12);
  cord(V(-60 + 150 - 14, yNvr, Z - 15), rtP(2), up, { t: 'Патч-корд: регистратор → роутер', s: 'сетевой порт регистратора — в LAN роутера: записи видно с телефона' }, 16);
  cord(V(-165, yS2 + 16, Z - 15), rtP(3), up, { t: 'Патч-корд: контроллер → роутер', s: 'контроллер умного дома — в LAN роутера' }, 10);
  cord(V(175, yS2 + 15, Z - 10), rtP(0), '#e5c12b', { t: 'Патч-корд: ONT → роутер', s: 'LAN терминала оператора — в WAN роутера' }, 10);
  // питание: блок розеток — от ИБП, ИБП — в розетку линии
  const pw = '#1a1c1e';
  S.tube(new T.CatmullRomCurve3([V(L.ear / 2 - 40, uy(6), Z - 40), V(L.ear / 2 - 60, -Hc / 2 + 12, Z - 80), V(140, -Hc / 2 - 30, 200), V(90, yU + 145, 200)]), 40, 3, pw, { t: 'Шнур блока розеток', s: 'из шкафа вниз — в ИБП' });
  S.tube(new T.CatmullRomCurve3([V(60, yU + 40, 12), V(0, yU - 10, 20), V(-110, yU + 30, 30), V(-150, yU + 70, 42)]), 30, 3, pw, { t: 'Вилка ИБП', s: `в розетку ${P.feed.W}` });
  return { w: L.W + 40, h: Hc + 440, d: L.D, cy: -100 };
}
const F1v = v => String(Math.round(v * 10) / 10).replace('.', ',');
